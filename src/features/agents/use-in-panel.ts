'use client';

import { useSyncExternalStore } from 'react';
import { PANEL_ATTRIBUTE } from '@/features/agents/side-panel';

const noSubscription = () => () => {};

/** True for a DevOne page shown in a side panel tab. False on the server and while hydrating. */
export function useInPanel(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => document.documentElement.hasAttribute(PANEL_ATTRIBUTE),
    () => false
  );
}
