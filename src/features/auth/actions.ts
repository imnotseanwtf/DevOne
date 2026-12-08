'use server';

import { deleteCurrentSession, getCurrentUser } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import {
  CLERK_STATE_COOKIE,
  clerkStateCookieOptions,
  createClerkState,
  getClerkConfig,
  sealClerkState
} from '@/lib/auth/clerk';
import {
  DESKTOP_LOGIN_COOKIE,
  issueDesktopCode,
  pendingDesktopLogin
} from '@/lib/auth/desktop-login';
import { getAppUrl } from '@/lib/auth/oauth';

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
