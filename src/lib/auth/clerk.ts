import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { getAllowedEmails } from '@/lib/auth/email-policy';
import { isDemoMode } from '@/lib/demo';
import { decryptSecret, encryptSecret, getEncryptionKey } from '@/lib/encryption/secrets';

interface ClerkConfig {
  issuer: string;
  clientId: string;
  /** Unset for a public (PKCE-only) client, such as the one the desktop app ships with. */
  clientSecret?: string;
}

export interface ClerkIdentity {
  issuer: string;
  sub: string;
  username: string | null;
  name: string | null;
  avatarUrl: string | null;
  /** Null unless Clerk has verified it. Only requested when DEVONE_ALLOWED_EMAILS is set. */
  email: string | null;
}

export const clerkIntents = ['signin', 'register', 'link'] as const;
export type ClerkIntent = (typeof clerkIntents)[number];

export const CLERK_STATE_COOKIE = 'devone_clerk_state';
export const clerkStateCookieOptions = {
  path: '/api/auth/clerk',
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 10 * 60
} as const;

const stateSchema = z.object({
  state: z.string().regex(/^[\w-]{43}$/),
  verifier: z.string().regex(/^[\w-]{43}$/),
  intent: z.enum(clerkIntents),
  userId: z.string().min(1).nullable(),
  expiresAt: z.number(),
  issuer: z.string()
});
type ClerkState = z.infer<typeof stateSchema>;

function origin(value: string, allowLoopbackHttp: boolean): string | null {
  if (!/^https?:\/\/[^\s/?#\\@]+\/?$/i.test(value)) return null;
  try {
    const url = new URL(value);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(allowLoopbackHttp && loopback && url.protocol === 'http:')) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export function getClerkConfig(
  env: Record<string, string | undefined> = process.env
): ClerkConfig | null {
  if (isDemoMode(env)) return null;
  const issuer = origin(env.DEVONE_CLERK_ISSUER?.trim() ?? '', env.NODE_ENV !== 'production');
  const appUrl = origin(env.DEVONE_APP_URL?.trim() ?? '', true);
  const clientId = env.DEVONE_CLERK_CLIENT_ID?.trim();
  const clientSecret = env.DEVONE_CLERK_CLIENT_SECRET?.trim() || undefined;
  return issuer && appUrl && clientId ? { issuer, clientId, clientSecret } : null;
}

export function createClerkState(
  config: ClerkConfig,
  intent: ClerkIntent,
  userId: string | null = null
): ClerkState {
  return {
    state: randomBytes(32).toString('base64url'),
    verifier: randomBytes(32).toString('base64url'),
    intent,
    userId,
    issuer: config.issuer,
    expiresAt: Date.now() + clerkStateCookieOptions.maxAge * 1000
  };
}

export function sealClerkState(state: ClerkState): string {
  return encryptSecret(JSON.stringify(state), getEncryptionKey());
}

export function readClerkState(cookie: string | undefined, config: ClerkConfig): ClerkState | null {
  if (!cookie) return null;
  try {
    const state = stateSchema.parse(JSON.parse(decryptSecret(cookie, getEncryptionKey())));
    return state.expiresAt > Date.now() &&
      state.issuer === config.issuer &&
      (state.intent === 'link') === Boolean(state.userId)
      ? state
      : null;
  } catch {
    return null;
  }
}

export function clerkStateMatches(expected: string, supplied: string): boolean {
  return (
    /^[\w-]{43}$/.test(supplied) && timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))
  );
}

export function buildClerkAuthorizeUrl(
  config: ClerkConfig,
  redirectUri: string,
  { state, verifier }: ClerkState
): string {
  const url = new URL('/oauth/authorize', config.issuer);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    // Clerk refuses scopes its OAuth application does not allow, so ask only when it is needed.
    scope: getAllowedEmails().length > 0 ? 'openid profile email' : 'openid profile',
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256'
  }).toString();
  return url.href;
}

export const clerkCallbackUrl = (appUrl: string): string =>
  new URL('/api/auth/clerk/callback', appUrl).href;

const tokenSchema = z.object({
  access_token: z
    .string()
    .min(1)
    .max(32_768)
    .regex(/^[\x21-\x7e]+$/)
});
const userinfoSchema = z.object({
  sub: z.string().min(1).max(256),
  preferred_username: z.string().max(256).nullish(),
  name: z.string().max(256).nullish(),
  picture: z
    .url({ protocol: /^https?$/ })
    .max(2048)
    .nullish(),
  email: z.string().max(320).nullish(),
  email_verified: z.boolean().nullish()
});

async function boundedJson(response: Response): Promise<unknown> {
  const maxBytes = 64 * 1024;
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxBytes) {
    await response.body?.cancel();
    throw new Error('Clerk response was refused');
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new Error('Clerk response exceeded the size limit');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const formEncode = (value: string): string => new URLSearchParams({ v: value }).toString().slice(2);

export async function exchangeClerkCode(
  config: ClerkConfig,
  { code, verifier, redirectUri }: { code: string; verifier: string; redirectUri: string },
  fetcher: (url: string, init?: RequestInit) => Promise<Response> = fetch
): Promise<ClerkIdentity> {
  const options = {
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000)
  } as const;
  // A confidential client signs in with its secret. A public client has none and relies on PKCE.
  const headers: Record<string, string> = { Accept: 'application/json' };
  const clientFields: Record<string, string> = {};
  if (config.clientSecret) {
    headers.Authorization = `Basic ${Buffer.from(
      `${formEncode(config.clientId)}:${formEncode(config.clientSecret)}`
    ).toString('base64')}`;
  } else {
    clientFields.client_id = config.clientId;
  }
  const token = tokenSchema.parse(
    await boundedJson(
      await fetcher(`${config.issuer}/oauth/token`, {
        ...options,
        method: 'POST',
        headers,
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          code_verifier: verifier,
          redirect_uri: redirectUri,
          ...clientFields
        })
      })
    )
  );
  const info = userinfoSchema.parse(
    await boundedJson(
      await fetcher(`${config.issuer}/oauth/userinfo`, {
        ...options,
        headers: { Authorization: `Bearer ${token.access_token}`, Accept: 'application/json' }
      })
    )
  );
  return {
    issuer: config.issuer,
    sub: info.sub,
    username: info.preferred_username ?? null,
    name: info.name ?? null,
    avatarUrl: info.picture ?? null,
    email: info.email_verified ? (info.email ?? null) : null
  };
}
