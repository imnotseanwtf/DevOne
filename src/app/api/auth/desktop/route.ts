import {
  DESKTOP_APPROVAL_PATH,
  DESKTOP_LOGIN_COOKIE,
  desktopCookieOptions,
  sealDesktopLogin
} from '@/lib/auth/desktop-login';
import { getAppUrl } from '@/lib/auth/oauth';
import { isDemoMode } from '@/lib/demo';
import { NextResponse } from 'next/server';

export function GET(request: Request): Response {
  if (isDemoMode()) return new Response(null, { status: 400 });
  const cookie = sealDesktopLogin(new URL(request.url).searchParams);
  if (!cookie) return new Response(null, { status: 400 });
  const response = NextResponse.redirect(
    new URL(DESKTOP_APPROVAL_PATH, getAppUrl() ?? request.url),
    {
      headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }
    }
  );
  response.cookies.set(DESKTOP_LOGIN_COOKIE, cookie, desktopCookieOptions);
  return response;
}
