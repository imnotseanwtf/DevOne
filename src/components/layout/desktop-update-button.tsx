'use client';

import { useEffect, useState } from 'react';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n/client';

/** The desktop app's update state (desktop/updater.js). */
interface DesktopUpdateState {
  status:
    | 'idle'
    | 'checking'
    | 'current'
    | 'available'
    | 'downloading'
    | 'ready'
    | 'installing'
    | 'error';
  current: string;
  version: string | null;
  percent: number;
  error: string;
}

/** Exposed by desktop/splash-preload.js to the DevOne page inside DevOne Desktop. */
interface DesktopUpdates {
  get(): Promise<DesktopUpdateState | null>;
  install(): Promise<void>;
  onState(callback: (state: DesktopUpdateState) => void): () => void;
}

declare global {
  interface Window {
    devoneUpdates?: DesktopUpdates;
  }
}

/**
 * Shown in DevOne Desktop when a new version is downloading or ready. Clicking it restarts the
 * app on the new version; on a Mac build that can't update itself it opens the release page.
 * Renders nothing in a browser.
 */
export function DesktopUpdateButton() {
  const t = useT();
  const [state, setState] = useState<DesktopUpdateState | null>(null);

  useEffect(() => {
    const updates = window.devoneUpdates;
    if (!updates) return;
    let active = true;
    void updates.get().then((initial) => {
      if (active && initial) setState(initial);
    });
    const stop = updates.onState(setState);
    return () => {
      active = false;
      stop();
    };
  }, []);

  if (!state?.version) return null;
  const version = state.version;

  if (state.status === 'downloading') {
    const label = t('desktopUpdate.downloading', { version, percent: state.percent });
    return (
      <p
        className='text-muted-foreground flex items-center gap-1.5 px-2 text-xs group-data-[collapsible=icon]:hidden'
        aria-live='polite'
      >
        <Icons.spinner className='size-3.5 animate-spin' aria-hidden='true' />
        {label}
      </p>
    );
  }

  const ready = state.status === 'ready';
  const installing = state.status === 'installing';
  if (!ready && !installing && state.status !== 'available') return null;

  const label = installing
    ? t('desktopUpdate.installing')
    : ready
      ? t('desktopUpdate.ready')
      : t('desktopUpdate.download', { version });
  const title = ready
    ? t('desktopUpdate.readyTitle', { version })
    : t('desktopUpdate.downloadTitle', { version });

  // Set when the password prompt was closed ("cancelled") or the install failed (its reason).
  const failure =
    ready && state.error
      ? state.error === 'cancelled'
        ? t('desktopUpdate.cancelled')
        : t('desktopUpdate.failed', { reason: state.error })
      : null;

  return (
    <div className='flex flex-col gap-1'>
      {failure && (
        <p
          className='text-muted-foreground px-2 text-xs group-data-[collapsible=icon]:hidden'
          role='status'
        >
          {failure}
        </p>
      )}
      <Button
        size='sm'
        className='w-full group-data-[collapsible=icon]:size-7 group-data-[collapsible=icon]:p-0'
        title={title}
        aria-label={installing ? label : title}
        disabled={installing}
        onClick={() => void window.devoneUpdates?.install()}
      >
        {installing ? (
          <Icons.spinner className='animate-spin' aria-hidden='true' />
        ) : (
          <Icons.download aria-hidden='true' />
        )}
        <span className='group-data-[collapsible=icon]:hidden'>{label}</span>
      </Button>
    </div>
  );
}
