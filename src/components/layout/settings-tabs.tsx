import { cn } from '@/lib/utils';
import Link from 'next/link';

interface SettingsTabsProps {
  /** The page the tabs belong to, with any parameters it needs; each tab adds `tab=<id>`. */
  basePath: string;
  tabs: { id: string; label: string }[];
  active: string;
  label: string;
  replace?: boolean;
}

/** Underlined link tabs, like the project work tabs, driven by the `tab` search param. */
export function SettingsTabs({ basePath, tabs, active, label, replace }: SettingsTabsProps) {
  return (
    <nav aria-label={label} className='border-b'>
      <div className='-mb-px flex gap-5 overflow-x-auto'>
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            replace={replace}
            scroll={replace ? false : undefined}
            // Inside Settings every tab shares one path, which Next's preloading confuses.
            prefetch={replace ? false : undefined}
            href={`${basePath}${basePath.includes('?') ? '&' : '?'}tab=${tab.id}`}
            aria-current={active === tab.id ? 'page' : undefined}
            className={cn(
              'text-muted-foreground shrink-0 border-b-2 border-transparent px-1 pb-2 text-sm font-medium whitespace-nowrap hover:text-foreground',
              active === tab.id && 'border-foreground text-foreground'
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
