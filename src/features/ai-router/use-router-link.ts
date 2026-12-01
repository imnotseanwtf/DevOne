'use client';

import { useSearchParams } from 'next/navigation';

/** Links within the AI router, whether it is shown as its own page or inside Settings. */
export function useRouterLink() {
  const inSettings = useSearchParams().get('section') === 'router';
  const base = inSettings ? '/settings?section=router&' : '/router?';
  // Inside Settings every link shares one path, which Next's preloading confuses.
  return {
    replace: inSettings,
    prefetch: inSettings ? false : undefined,
    href: (query: string) => base + query
  };
}
