'use client';

import { LoadingButton } from '@/components/ui/loading-button';
import { startClerkAction } from '@/features/auth/actions';
import { useT } from '@/i18n/client';
import { useState, useTransition } from 'react';

export function ClerkButton({ intent }: { intent: 'register' | 'link' }) {
  const t = useT();
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <div className='flex flex-col items-start gap-2'>
      <LoadingButton
        variant='outline'
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            setFailed(false);
            try {
              const next = await startClerkAction(intent);
              if (next) window.location.assign(next);
              else setFailed(true);
            } catch {
              setFailed(true);
            }
          })
        }
      >
        {t(intent === 'link' ? 'account.clerk.link' : 'auth.clerk.register')}
      </LoadingButton>
      {failed && (
        <p className='text-destructive text-sm' role='alert'>
          {t('auth.clerk.unavailable')}
        </p>
      )}
    </div>
  );
}
