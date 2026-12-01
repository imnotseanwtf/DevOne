'use client';

import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { useAgentFrame } from '@/features/agents/components/agent-frame-provider';
import { PASEO_OPEN_HISTORY } from '@/features/agents/bridge';
import { logoutAction } from '@/features/auth/actions';
import { useT } from '@/i18n/client';

interface UserMenuProps {
  username: string;
}

export function UserMenu({ username }: UserMenuProps) {
  const t = useT();
  const { agentsAvailable, goOpen } = useAgentFrame();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant='ghost' size='sm' className='max-w-full' />}
        aria-label={t('userMenu.signedInAs', { username })}
      >
        <Icons.user className='hidden group-data-[collapsible=icon]:block' />
        <span className='truncate group-data-[collapsible=icon]:hidden'>@{username}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='start' side='top' className='w-56'>
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('userMenu.signedInAs', { username })}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {agentsAvailable && (
          <DropdownMenuItem onClick={() => goOpen(PASEO_OPEN_HISTORY)}>
            <Icons.clock /> {t('agents.history')}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void logoutAction()}>
          <Icons.logout /> {t('userMenu.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
