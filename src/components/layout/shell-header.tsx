'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import Header from '@/components/layout/header';
import { SidebarTrigger } from '@/components/ui/sidebar';

/** `/agents` has no DevOne header (Paseo's is the chat header); other pages keep a slim one. */
export function ShellHeader({ projects }: { projects: { id: string; name: string }[] }) {
  if (useSelectedLayoutSegment() !== 'agents') return <Header projects={projects} />;
  // Above the frame: on a narrow window this is the only way to the sidebar.
  return <SidebarTrigger className='absolute top-2 left-2 z-20 md:hidden' />;
}
