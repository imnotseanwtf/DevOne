'use client';

import { useEffect } from 'react';
import { useInPanel } from '@/features/agents/use-in-panel';

/**
 * In a side panel tab, follows the DevOne page around it: its colour theme, font and light/dark.
 * Light/dark already follows through next-themes' storage; the theme and font are per page.
 */
export function PanelAppearanceFollower() {
  const inPanel = useInPanel();
  useEffect(() => {
    if (!inPanel) return;
    let outer: HTMLElement;
    try {
      outer = window.parent.document.documentElement;
    } catch {
      return; // not inside DevOne after all
    }
    const root = document.documentElement;
    const copy = () => {
      for (const name of ['data-theme', 'data-font']) {
        const value = outer.getAttribute(name);
        if (value === null) root.removeAttribute(name);
        else if (root.getAttribute(name) !== value) root.setAttribute(name, value);
      }
      const dark = outer.classList.contains('dark');
      root.classList.toggle('dark', dark);
      root.classList.toggle('light', !dark);
      root.style.colorScheme = dark ? 'dark' : 'light';
    };
    copy();
    const observer = new MutationObserver(copy);
    observer.observe(outer, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-font']
    });
    return () => observer.disconnect();
  }, [inPanel]);
  return null;
}
