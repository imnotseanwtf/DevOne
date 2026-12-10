'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'devone-sidebar-closed';
const listeners = new Set<() => void>();

function readClosed(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether a sidebar section is open, remembered in this browser. Open until folded. */
export function useSectionOpen(id: string): [boolean, () => void] {
  const closed = useSyncExternalStore(subscribe, readClosed, () => '');
  const open = !closed.split(' ').includes(id);
  const toggle = useCallback(() => {
    const ids = readClosed().split(' ').filter(Boolean);
    const next = ids.includes(id) ? ids.filter((existing) => existing !== id) : [...ids, id];
    try {
      localStorage.setItem(STORAGE_KEY, next.join(' '));
    } catch {}
    for (const listener of listeners) listener();
  }, [id]);
  return [open, toggle];
}

/**
 * A section title that folds its section. Hidden in the sidebar collapsed to icons, where the
 * section always shows.
 */
export function SectionToggle({
  open,
  onToggle,
  controls,
  label,
  detail
}: {
  open: boolean;
  onToggle: () => void;
  controls: string;
  label: string;
  /** Shown beside the title while folded, e.g. the chosen project. */
  detail?: string;
}) {
  const Chevron = open ? Icons.chevronDown : Icons.chevronRight;
  return (
    <button
      type='button'
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className={cn(
        'text-sidebar-foreground/70 hover:text-sidebar-foreground focus-visible:ring-sidebar-ring flex h-7 w-full min-w-0 items-center gap-1 rounded-md px-2 text-left text-xs font-medium outline-hidden focus-visible:ring-2',
        'group-data-[collapsible=icon]:hidden'
      )}
    >
      <span className='shrink-0'>{label}</span>
      {!open && detail && (
        <span className='text-sidebar-foreground/50 min-w-0 truncate font-normal'>· {detail}</span>
      )}
      <Chevron aria-hidden='true' className='ml-auto size-3.5 shrink-0' />
    </button>
  );
}
