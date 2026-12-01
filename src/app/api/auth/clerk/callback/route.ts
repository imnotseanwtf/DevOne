import { resolveClerkSignIn } from '@/features/auth/clerk-service';
import {
  clerkCallbackUrl,
  CLERK_STATE_COOKIE,
  clerkStateCookieOptions,
  clerkStateMatches,
  exchangeClerkCode,
  getClerkConfig,
  readClerkState
} from '@/lib/auth/clerk';
import { afterSignInPath } from '@/lib/auth/desktop-login';
import { getAppUrl } from '@/lib/auth/oauth';
import { authRateLimitKey, clearAuthAttempts, consumeAuthAttempt } from '@/lib/auth/rate-limit';
import { createSession, getCurrentUser } from '@/lib/auth/session';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET(request: Request): Promise<Response> {
  const store = await cookies();
  const cookie = store.get(CLERK_STATE_COOKIE)?.value;
  store.set(CLERK_STATE_COOKIE, '', { ...clerkStateCookieOptions, maxAge: 0 });

  const config = getClerkConfig();
  const appUrl = getAppUrl();
  if (!config || !appUrl) return new Response(null, { status: 404 });
  const state = readClerkState(cookie, config);
  const destination = state?.intent === 'link' ? '/account' : '/login';
  const go = (path: string) =>
    NextResponse.redirect(new URL(path, appUrl), {
      headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }
    });
  const back = (reason: string) => go(`${destination}?clerk=${reason}`);
  const query = new URL(request.url).searchParams;
  if (!state || !clerkStateMatches(state.state, query.get('state') ?? '')) return back('expired');
  if (query.has('error')) return back('cancelled');
  const code = query.get('code');
  if (!code || code.length > 8192) return back('expired');

  try {
    const address = request.headers.get('x-forwarded-for');
    const key =
      process.env.DEVONE_TRUST_PROXY === 'true' && address?.split(',')[0]?.trim()
        ? authRateLimitKey('clerk', address, '')
        : null;
    if (key && !(await consumeAuthAttempt(key))) return back('rate-limit');
    const linkUser = state.intent === 'link' ? await getCurrentUser() : null;
    if (state.intent === 'link' && linkUser?.id !== state.userId) return back('link-session');
    const identity = await exchangeClerkCode(config, {
      code,
      verifier: state.verifier,
      redirectUri: clerkCallbackUrl(appUrl)
    });
    const result = await resolveClerkSignIn(identity, state.intent, linkUser?.id);
    if (!result.ok) return back(result.reason);
    if (key) await clearAuthAttempts(key);
    if (state.intent === 'link') return go('/account?clerk=linked');
    await createSession(result.userId);
    return go(await afterSignInPath());
  } catch {
    return back('unavailable');
  }
}
