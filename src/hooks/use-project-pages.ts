'use client';

import { useParams, usePathname } from 'next/navigation';
import type { Icons } from '@/components/icons';
import { navGroups } from '@/config/nav-config';
import { useSelectedProject } from '@/features/projects/use-selected-project';
import { useFilteredNavGroups } from '@/hooks/use-nav';
import { useT } from '@/i18n/client';

const PROJECT_SLUG_PREFIX = '/projects/';

export interface ProjectPage {
  /** The nav item's own URL, e.g. `/dashboard/issues`; stable across projects. */
  url: string;
  title: string;
  icon: keyof typeof Icons | undefined;
  /** Where it goes for the chosen project, e.g. `/projects/abc/issues`. */
  href: string;
  isActive: boolean;
}

/** The DevOne pages of the chosen project, as the sidebar lists them. */
export function useProjectPages(
  projects: readonly { id: string }[],
  agents: boolean
): ProjectPage[] {
  const params = useParams();
  const pathname = usePathname();
  const t = useT();
  const groups = useFilteredNavGroups(navGroups, { agents });

  const routeProjectId =
    typeof params.projectId === 'string' ? decodeURIComponent(params.projectId) : null;
  const selectedId = useSelectedProject(routeProjectId);
  const selected = projects.find((project) => project.id === selectedId) ?? null;
  // With none chosen, module links point at the first project so every tab works.
  const linkProjectId = routeProjectId ?? selected?.id ?? projects[0]?.id ?? null;

  function hrefFor(url: string): string {
    if (!linkProjectId || !url.startsWith('/dashboard/')) return url;
    // Dashboard goes to the project's own landing page.
    if (url === '/dashboard/overview') return `${PROJECT_SLUG_PREFIX}${linkProjectId}`;
    const slug = url.slice('/dashboard/'.length);
    // /dashboard/projects is the project list itself, not a per-project view.
    if (slug === 'projects') return url;
    return `${PROJECT_SLUG_PREFIX}${linkProjectId}/${slug}`;
  }

  /** "/dashboard/devops" → the translated "DevOps"; unknown entries keep their own title. */
  const titleOf = (url: string, fallback: string) =>
    t.maybe(`nav.${url.split('/').filter(Boolean).at(-1)}`) ?? fallback;

  return groups
    .flatMap((group) =>
      linkProjectId
        ? group.items
        : group.items.filter((item) => !item.url.startsWith('/dashboard/'))
    )
    .map((item) => {
      const href = hrefFor(item.url);
      const isDashboard = item.url === '/dashboard/overview';
      return {
        url: item.url,
        title: isDashboard ? t('nav.dashboard') : titleOf(item.url, item.title),
        icon: item.icon,
        href,
        isActive: isDashboard
          ? pathname === href
          : [item.url, ...(item.activeFor ?? [])].some((url) => {
              const target = hrefFor(url);
              return pathname === target || pathname.startsWith(`${target}/`);
            })
      };
    });
}
