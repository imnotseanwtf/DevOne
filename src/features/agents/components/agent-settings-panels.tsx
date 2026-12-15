'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  SettingsBack,
  SettingsRow,
  SettingsRowLink
} from '@/features/account/components/settings-rows';
import { useAgentFrame } from '@/features/agents/components/agent-frame-provider';
import { AddDevice } from '@/features/agents/components/agents-devices';
import { usePaseoBridge } from '@/features/agents/use-paseo-bridge';
import { useT } from '@/i18n/client';
import { cn } from '@/lib/utils';

/**
 * Paseo's settings pages, each shown in DevOne's settings. Paseo sends a page without a computer
 * (`/settings/providers`) to this computer's. Its own Sidebar page is left out: DevOne draws the
 * sidebar, and Hosts is Remote access here.
 */
export const AGENT_PAGES = [
  'general',
  'appearance',
  'chat',
  'shortcuts',
  'notifications',
  'providers',
  'agent-profiles',
  'tools',
  'projects',
  'workspaces',
  'terminals',
  'voice',
  'usage',
  'plugins',
  'devices',
  'daemon',
  'about'
] as const;
export type AgentPage = (typeof AGENT_PAGES)[number];

/**
 * Agents in Settings: Paseo's settings page straight away (General when none is chosen), with
 * remote access above General. Settings' own list names every page.
 */
export function AgentSettingsPanel({ page }: { page?: string }) {
  const t = useT();
  const { setup, frameSrc, status, remoteAccess } = useAgentFrame();
  const open = AGENT_PAGES.find((id) => id === page) ?? 'general';

  const why =
    status === 'none'
      ? t('agents.notSetUp')
      : status === 'down'
        ? t('agents.desktopDown')
        : status === 'checking'
          ? t('agents.checking')
          : t('agents.chatsNotConnected');
  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      {open === 'general' && setup.mode === 'desktop' && (
        <SettingsRow label={t('account.simple.fromWeb')}>
          <Button variant='outline' size='sm' onClick={remoteAccess}>
            {t('agents.remoteAccess')}
          </Button>
        </SettingsRow>
      )}
      {open === 'general' && setup.mode === 'web' && (
        <SettingsRow label={t('agents.device.title')}>
          <SettingsRowLink query='section=remote'>{t('account.simple.open')}</SettingsRowLink>
        </SettingsRow>
      )}
      {frameSrc ? (
        <AgentSettingsPage key={open} page={open} frameSrc={frameSrc} />
      ) : (
        <p className='text-muted-foreground border-t py-3 text-sm' role='status'>
          {why}
        </p>
      )}
    </div>
  );
}

/** Time for Paseo to repaint with DevOne's look, which it is sent when it first answers. */
const REPAINT_MS = 150;

/**
 * One Paseo settings page, drawn in place. It is embedded like the agents frame, so it takes
 * DevOne's colours and fonts, and `devone=settings` hides Paseo's own list of settings pages.
 * Covered until it has that look, so Paseo's own never shows.
 */
function AgentSettingsPage({ page, frameSrc }: { page: AgentPage; frameSrc: string }) {
  const t = useT();
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const { listed, listTimedOut } = usePaseoBridge(frame, frameSrc);
  const answered = listed || listTimedOut;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!answered) return;
    const timer = setTimeout(() => setShown(true), REPAINT_MS);
    return () => clearTimeout(timer);
  }, [answered]);
  const src = new URL(`/settings/${page}`, frameSrc);
  src.searchParams.set('devone', 'settings');
  return (
    <div className='relative -mx-4 flex min-h-96 flex-1 md:-mx-6'>
      {/* Paseo needs its full application capabilities. */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox */}
      <iframe
        ref={setFrame}
        className={cn('block w-full flex-1', !shown && 'opacity-0')}
        inert={!shown}
        title={t(`account.agentPages.${page}`)}
        src={src.href}
        allow='clipboard-read; clipboard-write; microphone; local-network-access; loopback-network'
      />
      {!shown && (
        <div
          className='absolute inset-0 space-y-3 p-4 md:p-6'
          role='status'
          aria-label={t('common.loading')}
        >
          <Skeleton className='h-7 w-40' />
          <Skeleton className='h-16' />
          <Skeleton className='h-16' />
        </div>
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
