import { DevOneMark } from '@/components/brand/devone-mark';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LoginForm } from '@/features/auth/components/login-form';
import { ClerkButton } from '@/features/auth/components/clerk-button';
import { clerkRegistrationDecision } from '@/features/auth/clerk-service';
import { getClerkConfig } from '@/lib/auth/clerk';
import { afterSignInPath } from '@/lib/auth/desktop-login';
import { getT } from '@/i18n/server';
import { oauthSignInProviders } from '@/features/auth/service';
import { StartDemoCard } from '@/features/demo/components/start-demo-card';
import { isDemoMode } from '@/lib/demo';
import { getCurrentUser } from '@/lib/auth/session';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = { title: 'Sign in' };

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  if (await getCurrentUser()) redirect(await afterSignInPath());
  const { error, clerk: clerkStatus } = await searchParams;
  if (isDemoMode()) {
    return (
      <main className='bg-background text-foreground flex min-h-svh items-center justify-center p-4'>
        <StartDemoCard error={typeof error === 'string' ? error.slice(0, 300) : undefined} />
      </main>
    );
  }
  const clerk = getClerkConfig();
  const t = await getT();
  const initialError = typeof error === 'string' ? error.slice(0, 300) : undefined;
  const knownError = {
    unknown: 'auth.clerk.unknown',
    cancelled: 'auth.clerk.cancelled',
    expired: 'auth.clerk.expired',
    disabled: 'auth.clerk.disabled',
    organization: 'auth.clerk.organization',
    'bootstrap-disabled': 'auth.clerk.registrationDisabled',
    'registration-disabled': 'auth.clerk.registrationDisabled',
    'rate-limit': 'auth.clerk.rateLimit'
  } as const;
  const clerkError =
    typeof clerkStatus === 'string' && clerkStatus
      ? Object.hasOwn(knownError, clerkStatus)
        ? knownError[clerkStatus as keyof typeof knownError]
        : 'auth.clerk.unavailable'
      : null;
  const registration =
    clerkStatus === 'unknown' && clerk ? await clerkRegistrationDecision() : null;

  return (
    <main className='bg-background text-foreground flex min-h-svh items-center justify-center p-4'>
      <Card className='w-full max-w-md shadow-sm'>
        <CardHeader className='items-center text-center'>
          <span className='bg-primary text-primary-foreground mx-auto mb-2 flex size-11 items-center justify-center rounded-xl'>
            <DevOneMark blink aria-hidden='true' className='size-7' />
          </span>
          <CardTitle className='text-2xl' translate='no'>
            DevOne
          </CardTitle>
          <CardDescription>Connect your self-hosted developer workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          {clerk ? (
            <div className='flex flex-col gap-4'>
              <form action='/api/auth/clerk' method='get'>
                <Button type='submit' size='lg' className='w-full'>
                  {t('auth.clerk.continue')}
                </Button>
              </form>
              {clerkError && (
                <Alert variant={clerkStatus === 'unknown' ? 'default' : 'destructive'}>
                  <AlertDescription>
                    {t(clerkError)}
                    {registration === 'organization' && ' ' + t('auth.clerk.organization')}
                    {(registration === 'bootstrap-disabled' ||
                      registration === 'registration-disabled') &&
                      ' ' + t('auth.clerk.registrationDisabled')}
                  </AlertDescription>
                </Alert>
              )}
              {(registration === 'admin' || registration === 'member') && (
                <ClerkButton intent='register' />
              )}
            </div>
          ) : (
            <LoginForm oauthProviders={oauthSignInProviders()} initialError={initialError} />
          )}
          {!clerk && (
            <p className='text-muted-foreground mt-5 text-center text-xs leading-relaxed'>
              Either way, the provider token is validated server-side and encrypted before storage.
              It is never used as your browser session.
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
