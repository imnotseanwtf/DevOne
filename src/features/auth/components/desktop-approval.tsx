import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { respondToDesktopAction } from '@/features/auth/actions';
import { getT } from '@/i18n/server';

export async function DesktopApproval({ username, server }: { username: string; server: string }) {
  const t = await getT();
  return (
    <Card className='w-full max-w-md shadow-sm'>
      <CardHeader>
        <CardTitle>{t('auth.desktop.open')}</CardTitle>
        <CardDescription>{t('auth.desktop.description', { username, server })}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={respondToDesktopAction.bind(null, true)} className='flex flex-wrap gap-2'>
          <Button type='submit'>{t('auth.desktop.open')}</Button>
          <Button
            type='submit'
            variant='outline'
            formAction={respondToDesktopAction.bind(null, false)}
          >
            {t('common.cancel')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
