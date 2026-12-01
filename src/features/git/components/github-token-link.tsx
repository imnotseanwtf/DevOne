'use client';

import { useT } from '@/i18n/client';

export function GithubTokenLink() {
  const t = useT();
  return (
    <a
      href='https://github.com/settings/tokens/new?description=DevOne&amp;scopes=repo,read:org'
      target='_blank'
      rel='noopener noreferrer'
      className='text-sm underline'
    >
      {t('account.connections.generateGithub')}
    </a>
  );
}
