import { DesktopApproval } from '@/features/auth/components/desktop-approval';
import { pendingDesktopLogin } from '@/lib/auth/desktop-login';
import { getAppUrl } from '@/lib/auth/oauth';
import { requireUser } from '@/lib/auth/session';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function DesktopLoginPage() {
  if (!(await pendingDesktopLogin())) redirect('/');
  const user = await requireUser();
  const appUrl = getAppUrl();
  const server = appUrl ? new URL(appUrl).host : ((await headers()).get('host') ?? 'DevOne');
  return (
    <main className='bg-background text-foreground flex min-h-svh items-center justify-center p-4'>
      <DesktopApproval username={user.username} server={server} />
    </main>
  );
}
