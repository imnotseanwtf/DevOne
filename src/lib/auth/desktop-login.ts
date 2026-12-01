import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { Prisma } from '@/generated/prisma/client';
import { getPrisma } from '@/lib/db/prisma';
import { isDemoMode } from '@/lib/demo';
import { decryptSecret, encryptSecret, getEncryptionKey } from '@/lib/encryption/secrets';

export const DESKTOP_LOGIN_COOKIE = 'devone_desktop_login';
export const DESKTOP_APPROVAL_PATH = '/login/desktop';
export const desktopCookieOptions = {
  path: '/',
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 10 * 60
} as const;

const encodedBytes = z
  .string()
  .length(43)
  .regex(/^[A-Za-z0-9_-]+$/);
const desktopRequest = z.object({
  state: encodedBytes,
  challenge: encodedBytes,
  port: z.number().int().min(1024).max(65535)
});
const desktopLogin = desktopRequest.extend({ expiresAt: z.number() });

export function sealDesktopLogin(params: URLSearchParams): string | null {
  const parsed = desktopRequest.safeParse({
    state: params.get('state'),
    challenge: params.get('challenge'),
    port: Number(params.get('port'))
  });
  if (!parsed.success) return null;
  return encryptSecret(
    JSON.stringify({
      ...parsed.data,
      expiresAt: Date.now() + desktopCookieOptions.maxAge * 1000
    }),
    getEncryptionKey()
  );
}

export async function pendingDesktopLogin(): Promise<z.infer<typeof desktopLogin> | null> {
  if (isDemoMode()) return null;
  const cookie = (await cookies()).get(DESKTOP_LOGIN_COOKIE)?.value;
  if (!cookie) return null;
  try {
    const parsed = desktopLogin.parse(JSON.parse(decryptSecret(cookie, getEncryptionKey())));
    return parsed.expiresAt > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

export async function afterSignInPath(): Promise<'/' | typeof DESKTOP_APPROVAL_PATH> {
  return (await pendingDesktopLogin()) ? DESKTOP_APPROVAL_PATH : '/';
}

const codeHash = (code: string): string => createHash('sha256').update(code).digest('hex');

export async function issueDesktopCode(userId: string, codeChallenge: string): Promise<string> {
  if (isDemoMode()) throw new Error('Desktop sign-in is unavailable');
  const code = randomBytes(32).toString('base64url');
  const now = new Date();
  const prisma = getPrisma();
  await prisma.$transaction([
    prisma.desktopLoginCode.deleteMany({ where: { expiresAt: { lte: now } } }),
    prisma.desktopLoginCode.create({
      data: {
        userId,
        codeChallenge,
        codeHash: codeHash(code),
        expiresAt: new Date(now.getTime() + 60_000)
      }
    })
  ]);
  return code;
}

export async function consumeDesktopCode(code: unknown, verifier: unknown): Promise<string | null> {
  if (isDemoMode() || !encodedBytes.safeParse(code).success || typeof code !== 'string')
    return null;
  const prisma = getPrisma();
  let issued;
  try {
    issued = await prisma.desktopLoginCode.delete({ where: { codeHash: codeHash(code) } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025')
      return null;
    throw error;
  }
  const now = new Date();
  if (
    issued.expiresAt <= now ||
    typeof verifier !== 'string' ||
    !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)
  )
    return null;
  const actual = createHash('sha256').update(verifier).digest('base64url');
  if (
    issued.codeChallenge.length !== actual.length ||
    !timingSafeEqual(Buffer.from(issued.codeChallenge), Buffer.from(actual))
  )
    return null;

  const user = await prisma.user.findFirst({
    where: {
      id: issued.userId,
      disabledAt: null,
      OR: [{ demoExpiresAt: null }, { demoExpiresAt: { gt: now } }]
    },
    select: { id: true }
  });
  return user?.id ?? null;
}
