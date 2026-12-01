'use client';

import { z } from 'zod';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n/client';
import { useAppForm } from '@/lib/form';
import { deviceUrl } from '@/features/agents/pairing';
import { probePaseo } from '@/features/agents/probe';
import { useEffect, useState } from 'react';

/** Hosted DevOne: add a computer with its pairing link, then use it from Paseo's web page. */
export function AddDevice({
  webUrl,
  onAdd,
  onShowDevices
}: {
  webUrl: string;
  onAdd: (url: string) => void;
  onShowDevices: () => void;
}) {
  const t = useT();
  const [down, setDown] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 15000);
    void probePaseo(webUrl, controller.signal).then((state) => {
      clearTimeout(timeout);
      if (active) setDown(state !== 'ready');
    });
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [webUrl]);

  const form = useAppForm({
    defaultValues: { link: '', password: '' },
    validators: {
      onSubmit: z.object({
        link: z
          .string()
          .refine((value) => deviceUrl(webUrl, value, '') !== null, t('agents.device.linkInvalid')),
        password: z.string()
      })
    },
    onSubmit: async ({ value }) => {
      const url = deviceUrl(webUrl, value.link, value.password);
      if (url) onAdd(url);
    }
  });

  return (
    <div className='mx-auto flex max-w-md flex-col gap-4 p-6'>
      <div className='bg-muted flex size-12 items-center justify-center rounded-lg'>
        <Icons.sparkles />
      </div>
      <h1 className='text-2xl font-semibold'>{t('agents.device.title')}</h1>
      <p className='text-muted-foreground'>{t('agents.device.intro')}</p>
      {down && <p className='text-destructive'>{t('agents.device.webDown', { url: webUrl })}</p>}
      <form
        className='flex flex-col gap-4'
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.AppField
          name='link'
          children={(field) => (
            <field.TextField
              label={t('agents.device.link')}
              description={t('agents.device.linkHint')}
              autoComplete='off'
              spellCheck={false}
            />
          )}
        />
        <form.AppField
          name='password'
          children={(field) => (
            <field.TextField
              type='password'
              label={t('agents.device.password')}
              description={t('agents.device.passwordHint')}
              autoComplete='off'
            />
          )}
        />
        <form.AppForm>
          <form.SubmitButton>{t('agents.device.add')}</form.SubmitButton>
        </form.AppForm>
      </form>
      <Button type='button' variant='ghost' onClick={onShowDevices}>
        {t('agents.device.mine')}
      </Button>
    </div>
  );
}
