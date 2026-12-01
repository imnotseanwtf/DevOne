import {
  buildClerkAuthorizeUrl,
  clerkCallbackUrl,
  CLERK_STATE_COOKIE,
  clerkStateCookieOptions,
  createClerkState,
  getClerkConfig,
  readClerkState,
  sealClerkState
} from '@/lib/auth/clerk';
import { getAppUrl } from '@/lib/auth/oauth';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET(request: Request): Promise<Response> {
  const config = getClerkConfig();
  const appUrl = getAppUrl();
  if (!config || !appUrl) return new Response(null, { status: 404 });

  const continuing = new URL(request.url).searchParams.get('continue') === '1';
  const state = continuing
    ? readClerkState((await cookies()).get(CLERK_STATE_COOKIE)?.value, config)
    : createClerkState(config, 'signin');
  if (!state || (continuing && state.intent === 'signin')) {
    return NextResponse.redirect(new URL('/login?clerk=expired', appUrl));
  }

  const response = NextResponse.redirect(
    buildClerkAuthorizeUrl(config, clerkCallbackUrl(appUrl), state),
    {
      headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }
    }
  );
  if (!continuing)
    response.cookies.set(CLERK_STATE_COOKIE, sealClerkState(state), clerkStateCookieOptions);
  return response;
}
