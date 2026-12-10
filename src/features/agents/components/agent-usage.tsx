'use client';

import { useEffect, useState } from 'react';
import { SectionToggle, useSectionOpen } from '@/components/layout/sidebar-section';
import { useLocale, useT } from '@/i18n/client';
import { cn } from '@/lib/utils';
import type { PaseoUsage, PaseoUsageWindow } from '@/features/agents/bridge';

/** Windows the sidebar has room for; Paseo's Usage dialog shows the rest. */
const SHOWN_WINDOWS = 2;
/** At or above this, a window reads as close to its limit. */
const NEAR_LIMIT_PCT = 90;

/**
 * Each agent login Paseo reports, the account it is signed in as, and how much of its limits is
 * used. Pressing a login opens Paseo's Usage dialog with every window and when each resets.
 */
export function AgentUsage({ usage, onOpen }: { usage: PaseoUsage[]; onOpen: () => void }) {
  const t = useT();
  const now = useMinuteClock();
  const [open, toggle] = useSectionOpen('usage');
  if (usage.length === 0) return null;

  return (
    <section
      aria-label={t('agents.usage.title')}
      className='no-scrollbar -mx-1 max-h-56 overflow-y-auto px-1 group-data-[collapsible=icon]:hidden'
    >
      <h2>
        <SectionToggle
          open={open}
          onToggle={toggle}
          controls='sidebar-usage'
          label={t('agents.usage.title')}
          detail={usage.map((entry) => entry.source).join(', ')}
        />
      </h2>
      <ul id='sidebar-usage' className={cn('flex flex-col gap-0.5', !open && 'hidden')}>
        {usage.map((entry) => (
          <li key={entry.id}>
            <UsageRow entry={entry} now={now} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function UsageRow({ entry, now, onOpen }: { entry: PaseoUsage; now: number; onOpen: () => void }) {
  const t = useT();
  const windows = entry.windows.slice(0, SHOWN_WINDOWS);
  const status =
    entry.status === 'signed-out'
      ? t('agents.usage.signedOut')
      : entry.status === 'error'
        ? t('agents.usage.failed')
        : null;

  return (
    <button
      type='button'
      onClick={onOpen}
      title={entry.message}
      aria-label={t('agents.usage.details', { source: entry.source })}
      className='hover:bg-sidebar-accent focus-visible:ring-sidebar-ring flex w-full flex-col gap-1.5 rounded-md px-3 py-2 text-left outline-none focus-visible:ring-2 active:scale-[0.99]'
    >
      <span className='flex min-w-0 flex-col'>
        <span className='flex min-w-0 items-baseline gap-1.5'>
          <span className='truncate text-[12.5px] font-medium'>{entry.source}</span>
          {entry.plan && (
            <span className='text-muted-foreground truncate text-[11px]'>{entry.plan}</span>
          )}
        </span>
        <span
          className={cn(
            'truncate text-[11px]',
            entry.status === 'signed-out' ? 'text-destructive' : 'text-muted-foreground'
          )}
        >
          {status ?? entry.account ?? t('agents.usage.noAccount')}
        </span>
      </span>
      {windows.length > 0 && (
        <span className='grid grid-cols-2 gap-x-3'>
          {windows.map((window) => (
            <UsageMeter key={window.label} window={window} now={now} />
          ))}
        </span>
      )}
    </button>
  );
}

function UsageMeter({ window, now }: { window: PaseoUsageWindow; now: number }) {
  const t = useT();
  const locale = useLocale();
  const used = window.usedPct;
  const near = used !== null && used >= NEAR_LIMIT_PCT;
  const resets = window.resetsAt ? resetLabel(window.resetsAt, now, locale) : null;

  return (
    <span
      className='flex min-w-0 flex-col gap-1'
      title={resets ? t('agents.usage.resets', { when: resets }) : undefined}
    >
      <span className='flex items-baseline justify-between gap-1 text-[11px]'>
        <span className='text-muted-foreground truncate'>{window.label}</span>
        <span className={cn('tabular-nums', near ? 'text-destructive' : 'text-foreground/80')}>
          {used === null ? t('agents.usage.noPercent') : `${used}%`}
        </span>
      </span>
      <span
        role='meter'
        aria-label={window.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={used ?? undefined}
        className='bg-sidebar-border h-[3px] overflow-hidden rounded-full'
      >
        <span
          className={cn(
            'block h-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none',
            near ? 'bg-destructive' : 'bg-foreground/60'
          )}
          style={{ transform: `scaleX(${(used ?? 0) / 100})` }}
        />
      </span>
    </span>
  );
}

/** "in 2 hours", "in 3 days": the largest whole unit until the reset. */
function resetLabel(resetsAt: string, now: number, locale: string): string | null {
  const seconds = (Date.parse(resetsAt) - now) / 1000;
  if (!Number.isFinite(seconds)) return null;
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const abs = Math.abs(seconds);
  if (abs < 3600) return format.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return format.format(Math.round(seconds / 3600), 'hour');
  return format.format(Math.round(seconds / 86400), 'day');
}

/** The current time, updated every minute so reset times stay current. */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
