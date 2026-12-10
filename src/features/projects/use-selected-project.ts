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
  useEffect(() => {
    const onChosen = (event: Event) => setRemembered((event as CustomEvent<string>).detail);
    window.addEventListener(CHOSEN_EVENT, onChosen);
    return () => window.removeEventListener(CHOSEN_EVENT, onChosen);
  }, []);
  return routeProjectId ?? remembered;
}

const CHOSEN_EVENT = 'devone-project-chosen';

/** Chooses a project without leaving the page, for pages whose address names none (Agents). */
export function chooseProject(projectId: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, projectId);
  } catch {}
  window.dispatchEvent(new CustomEvent(CHOSEN_EVENT, { detail: projectId }));
}
