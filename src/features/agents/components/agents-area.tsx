'use client';

import PageContainer from '@/components/layout/page-container';
import { Spinner } from '@/components/ui/spinner';
import { useAgentFrame } from '@/features/agents/components/agent-frame-provider';
import { AddDevice } from '@/features/agents/components/agents-devices';
import { useT } from '@/i18n/client';

/** What `/agents` shows while there is no frame; the shell's frame covers it once there is. */
export default function AgentsArea() {
  const t = useT();
  const { setup, status, addWebDevice, showWebDevices } = useAgentFrame();

  if (status === 'none') {
    return (
      <PageContainer pageTitle={t('agents.notSetUpTitle')} pageDescription={t('agents.notSetUp')}>
        {null}
      </PageContainer>
    );
  }
  if (status === 'add-device' && setup.mode === 'web') {
    return <AddDevice webUrl={setup.webUrl} onAdd={addWebDevice} onShowDevices={showWebDevices} />;
  }
  if (status === 'checking') {
    return (
      <div className='flex h-full items-center justify-center p-12'>
        <Spinner aria-label={t('agents.checking')} />
      </div>
    );
  }
  if (status === 'down') {
    return <p className='mx-auto max-w-xl p-6'>{t('agents.desktopDown')}</p>;
  }
  return null;
}
