'use client';

import Link from 'next/link';
import { useSelectedProject } from '@/features/projects/use-selected-project';
import { useT } from '@/i18n/client';
import { cn } from '@/lib/utils';

interface SettingsNavProps {
  /** `general`, `account`, or the `section` in the address. */
  active: string;
  isAdmin: boolean;
  agents: boolean;
  projects: { id: string; name: string }[];
  /** The project in the address, when its settings are open. */
  projectId?: string;
  /** In the dialog a choice replaces the history entry, so closing returns to the page below. */
  modal: boolean;
}

/** Every setting in DevOne, listed in one place. */
export function SettingsNav({
  active,
  isAdmin,
  agents,
  projects,
  projectId,
  modal
}: SettingsNavProps) {
  const t = useT();
  const selected = useSelectedProject(null);
  const project = projects.find((p) => p.id === (projectId ?? selected)) ?? projects[0];
  const items = [
    { id: 'general', label: t('account.simple.general'), query: 'tab=preferences' },
    { id: 'account', label: t('account.simple.account'), query: 'tab=profile' },
    ...(project
      ? [
          {
            id: 'project',
            label: t('account.simple.project'),
            query: `section=project&project=${encodeURIComponent(project.id)}`
          }
        ]
      : []),
    ...(agents
      ? [{ id: 'agents', label: t('account.simple.agents'), query: 'section=agents' }]
      : []),
    { id: 'router', label: t('account.simple.router'), query: 'section=router' },
    ...(isAdmin ? [{ id: 'admin', label: t('userMenu.admin'), query: 'section=admin' }] : [])
  ];

  return (
    <nav aria-label={t('nav.settings')} className='min-h-0 shrink-0 sm:w-36 sm:overflow-y-auto'>
      <ul className='flex gap-0.5 overflow-x-auto px-4 sm:flex-col sm:px-2'>
        {items.map((item) => (
          <li key={item.id} className='shrink-0'>
            <Link
              href={`/settings?${item.query}`}
              replace={modal}
              scroll={false}
              // Preloaded, Next shows one section's content for another: they share a path.
              prefetch={false}
              aria-current={active === item.id ? 'page' : undefined}
              className={cn(
                'text-muted-foreground hover:bg-muted hover:text-foreground block truncate rounded-md px-2 py-1.5 text-sm whitespace-nowrap',
                active === item.id && 'bg-muted text-foreground font-medium'
              )}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
