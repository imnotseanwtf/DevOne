import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ClerkButton } from '@/features/auth/components/clerk-button';
import { getT } from '@/i18n/server';

export async function ClerkLinkCard({ linked, status }: { linked: boolean; status?: string }) {
  const t = await getT();
  const message =
    status && status !== 'linked'
      ? t(
          status === 'link-conflict'
            ? 'auth.clerk.conflict'
            : status === 'email'
              ? 'auth.clerk.email'
              : 'auth.clerk.unavailable'
        )
      : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.clerk.title')}</CardTitle>
        <CardDescription>
          {t(linked ? 'account.clerk.linked' : 'account.clerk.description')}
        </CardDescription>
      </CardHeader>
      {(!linked || message) && (
        <CardContent className='flex flex-col items-start gap-3'>
          {message && (
            <Alert variant='destructive'>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          {!linked && <ClerkButton intent='link' />}
        </CardContent>
      )}
    </Card>
  );
}
