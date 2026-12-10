'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import Header from '@/components/layout/header';
import { SidebarTrigger } from '@/components/ui/sidebar';

/** `/agents` has no DevOne header (Paseo's is the chat header); other pages keep a slim one. */
export function ShellHeader({ projects }: { projects: { id: string; name: string }[] }) {
  // `data-shell`: hidden in a side panel tab, which is already inside DevOne (globals.css).
  if (useSelectedLayoutSegment() !== 'agents') {
    return (
      <div data-shell='header' className='contents'>
        <Header projects={projects} />
      </div>
    );
  }
  // Above the frame: on a narrow window this is the only way to the sidebar.
  return <SidebarTrigger data-shell='header' className='absolute top-2 left-2 z-20 md:hidden' />;
}
