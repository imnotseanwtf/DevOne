'use client';

import { useMemo } from 'react';
import type { NavItem, NavGroup } from '@/types';

export function useFilteredNavItems(items: NavItem[]) {
  return items;
}

export function useFilteredNavGroups(groups: NavGroup[], { agents }: { agents: boolean }) {
  return useMemo(
    () =>
      agents
        ? groups
        : groups.map((group) => ({
            ...group,
            items: group.items.filter((item) => item.url !== '/agents')
          })),
    [groups, agents]
  );
}
