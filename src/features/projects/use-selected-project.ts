'use client';

import { useEffect, useState } from 'react';

const STORAGE_KEY = 'devone-project';

/**
 * The project last opened in this browser, so it stays chosen on pages whose address names no
 * project, such as Agents.
 */
export function useSelectedProject(routeProjectId: string | null): string | null {
  const [remembered, setRemembered] = useState<string | null>(null);
  useEffect(() => {
    try {
      if (routeProjectId) localStorage.setItem(STORAGE_KEY, routeProjectId);
      setRemembered(localStorage.getItem(STORAGE_KEY));
    } catch {
      if (routeProjectId) setRemembered(routeProjectId);
    }
  }, [routeProjectId]);
  return routeProjectId ?? remembered;
}
