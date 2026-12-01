'use server';

import { deleteCurrentSession, getCurrentUser } from '@/lib/auth/session';
import { loginSchema, type LoginInput, type LoginResult } from '@/features/auth/schema';
import { providerIsEnabled, signInWithToken } from '@/features/auth/service';
import { redirect } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { authRateLimitKey, clearAuthAttempts, consumeAuthAttempt } from '@/lib/auth/rate-limit';
import {
  CLERK_STATE_COOKIE,
  clerkStateCookieOptions,
  createClerkState,
  getClerkConfig,
  sealClerkState
} from '@/lib/auth/clerk';
import {
  afterSignInPath,
  DESKTOP_LOGIN_COOKIE,
  issueDesktopCode,
  pendingDesktopLogin
} from '@/lib/auth/desktop-login';
import { getAppUrl } from '@/lib/auth/oauth';

export async function loginAction(input: LoginInput): Promise<LoginResult> {
  if (getClerkConfig()) return { ok: false, error: 'Sign in with Clerk.' };
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid login' };

  const { provider, token, gitlabBaseUrl } = parsed.data;
  if (!providerIsEnabled(provider)) return { ok: false, error: 'This provider is disabled' };

  const requestHeaders = await headers();
  const rateLimitKey = authRateLimitKey(provider, requestHeaders.get('x-forwarded-for'), token);
  if (!(await consumeAuthAttempt(rateLimitKey))) {
    return { ok: false, error: 'Too many sign-in attempts. Try again in 15 minutes.' };
  }

  const result = await signInWithToken({ provider, token, gitlabBaseUrl });
  if (!result.ok) return result;
  await clearAuthAttempts(rateLimitKey);
  return { ok: true, redirectTo: await afterSignInPath() };
}

export async function startClerkAction(intent: 'register' | 'link'): Promise<string | null> {
  const config = getClerkConfig();
  const appUrl = getAppUrl();
  if (!config || !appUrl || (intent !== 'register' && intent !== 'link')) return null;
  if ((await headers()).get('origin') !== new URL(appUrl).origin) return null;
  const user = intent === 'link' ? await getCurrentUser() : null;
  if (intent === 'link' && !user) return null;
  const state = createClerkState(config, intent, user?.id);
  (await cookies()).set(CLERK_STATE_COOKIE, sealClerkState(state), clerkStateCookieOptions);
  return '/api/auth/clerk?continue=1';
}

export async function respondToDesktopAction(approve: boolean): Promise<never> {
  if (typeof approve !== 'boolean') redirect('/login/desktop');
  const pending = await pendingDesktopLogin();
  if (!pending) redirect('/');
  const user = approve ? await getCurrentUser() : null;
  if (approve && !user) redirect('/login');
  (await cookies()).delete(DESKTOP_LOGIN_COOKIE);
  const callback = new URL(`http://127.0.0.1:${pending.port}/callback`);
  callback.searchParams.set('state', pending.state);
  if (user) callback.searchParams.set('code', await issueDesktopCode(user.id, pending.challenge));
  else callback.searchParams.set('error', 'access_denied');
  redirect(callback.href);
}

export async function logoutAction(): Promise<never> {
  await deleteCurrentSession();
  redirect('/login');
}
