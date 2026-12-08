import { DevOneMark } from '@/components/brand/devone-mark';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { respondToDesktopAction } from '@/features/auth/actions';
import { getT } from '@/i18n/server';

interface DesktopApprovalProps {
  user: { username: string; name: string | null; avatarUrl: string | null };
  server: string;
}

export async function DesktopApproval({ user, server }: DesktopApprovalProps) {
  const t = await getT();
  return (
    <div className='bg-card w-full max-w-sm rounded-xl border p-6 shadow-sm'>
      <span className='bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-lg'>
        <DevOneMark aria-hidden='true' className='size-6' />
      </span>
      <h1 className='mt-5 text-xl font-semibold tracking-tight'>{t('auth.desktop.title')}</h1>
      <p className='text-muted-foreground mt-1.5 text-sm'>{t('auth.desktop.hint')}</p>

      <div className='bg-muted/40 mt-5 flex items-center gap-3 rounded-lg border p-3'>
        <Avatar className='size-9'>
          {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt='' />}
          <AvatarFallback>{user.username.slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className='min-w-0 flex-1'>
          <p className='truncate text-sm font-medium'>{user.name ?? user.username}</p>
          <p className='text-muted-foreground truncate text-xs'>
            @{user.username} on {server}
          </p>
        </div>
      </div>

      <form
        action={respondToDesktopAction.bind(null, true)}
        className='mt-6 grid grid-cols-2 gap-2'
      >
        <Button type='submit' className='order-2'>
          {t('auth.desktop.open')}
        </Button>
        <Button
          type='submit'
          variant='outline'
          formAction={respondToDesktopAction.bind(null, false)}
        >
          {t('common.cancel')}
        </Button>
      </form>
    </div>
  );
}
