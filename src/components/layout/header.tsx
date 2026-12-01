import React from 'react';
import { SidebarTrigger } from '../ui/sidebar';
import { Separator } from '../ui/separator';
import { Breadcrumbs } from '../breadcrumbs';
import { ThemeSelector } from '../themes/theme-selector';

/** Search, light/dark and the account menu live in the sidebar. */
export default function Header({ projects }: { projects: { id: string; name: string }[] }) {
  return (
    <header className='app-titlebar bg-background/60 sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-2 backdrop-blur-md md:h-14'>
      <div className='flex min-w-0 items-center gap-2 px-4'>
        <SidebarTrigger className='-ml-1' />
        <Separator orientation='vertical' className='mr-2 h-4 data-vertical:self-center' />
        <Breadcrumbs projects={projects} />
      </div>
      <div className='flex items-center gap-2 px-4'>
        <ThemeSelector />
      </div>
    </header>
  );
}
