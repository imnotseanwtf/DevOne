'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  SettingsBack,
  SettingsRow,
  SettingsRowLink
} from '@/features/account/components/settings-rows';
import { useAgentFrame } from '@/features/agents/components/agent-frame-provider';
import { AddDevice } from '@/features/agents/components/agents-devices';
import { useT } from '@/i18n/client';

const PAGES = ['providers', 'appearance', 'all'] as const;

/** Agents in Settings: a short list, each opening a screen of Paseo's own settings. */
export function AgentSettingsPanel({ page }: { page?: string }) {
  const t = useT();
  const { setup, frameSrc, status, bridge, remoteAccess } = useAgentFrame();
  const open = PAGES.find((id) => id === page);

  if (open && frameSrc) {
    // Providers belong to a computer; a chat's key starts with the computer's id.
    const computer = bridge.chats[0]?.key.split(':')[0];
    const path = {
      providers: computer
        ? `/settings/hosts/${encodeURIComponent(computer)}/providers`
        : '/settings/hosts',
      appearance: '/settings/appearance',
      all: '/settings'
    }[open];
    return (
      <div className='flex min-h-0 flex-1 flex-col gap-2'>
        <SettingsBack query='section=agents'>{t('account.simple.agents')}</SettingsBack>
        {/* Paseo needs its full application capabilities. */}
        {/* oxlint-disable-next-line react/iframe-missing-sandbox */}
        <iframe
          key={open}
          className='block min-h-96 w-full flex-1 rounded-lg border'
          title={t('agents.settings')}
          src={new URL(path, frameSrc).href}
          allow='clipboard-read; clipboard-write; microphone; local-network-access; loopback-network'
        />
      </div>
    );
  }

  const why =
    status === 'none'
      ? t('agents.notSetUp')
      : status === 'down'
        ? t('agents.desktopDown')
        : status === 'checking'
          ? t('agents.checking')
          : t('agents.chatsNotConnected');
  return (
    <div>
      {setup.mode === 'desktop' && (
        <SettingsRow label={t('account.simple.fromWeb')}>
          <Button variant='outline' size='sm' onClick={remoteAccess}>
            {t('agents.remoteAccess')}
          </Button>
        </SettingsRow>
      )}
      {setup.mode === 'web' && (
        <SettingsRow label={t('agents.device.title')}>
          <SettingsRowLink query='section=remote'>{t('account.simple.open')}</SettingsRowLink>
        </SettingsRow>
      )}
      {frameSrc ? (
        PAGES.map((id) => (
          <SettingsRow key={id} label={t(`account.simple.${id}`)}>
            <SettingsRowLink query={`section=agents&page=${id}`}>
              {t('account.simple.open')}
            </SettingsRowLink>
          </SettingsRow>
        ))
      ) : (
        <p className='text-muted-foreground border-t py-3 text-sm' role='status'>
          {why}
        </p>
      )}
    </div>
  );
}

/** Web: add a computer with its pairing link. */
export function RemoteAccessPanel() {
  const t = useT();
  const router = useRouter();
  const { setup, addWebDevice, showWebDevices } = useAgentFrame();
  if (setup.mode !== 'web') return <AgentSettingsPanel />;
  // Pairing is confirmed on Paseo's own screen, so go there.
  return (
    <div className='space-y-2'>
      <SettingsBack query='section=agents'>{t('account.simple.agents')}</SettingsBack>
      <AddDevice
        webUrl={setup.webUrl}
        onAdd={(url) => {
          addWebDevice(url);
          router.push('/agents');
        }}
        onShowDevices={() => {
          showWebDevices();
          router.push('/agents');
        }}
      />
    </div>
  );
}
