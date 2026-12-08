'use client';

import { useKBar } from 'kbar';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Icons } from '@/components/icons';
import { ProjectSwitcherMenu, type FabProject } from '@/components/layout/project-switcher-fab';
import { UserMenu } from '@/components/layout/user-menu';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar
} from '@/components/ui/sidebar';
import { navGroups } from '@/config/nav-config';
import {
  PASEO_OPEN_ADD_PROJECT,
  newChatTarget,
  PASEO_OPEN_SCHEDULES
} from '@/features/agents/bridge';
import { useAgentFrame } from '@/features/agents/components/agent-frame-provider';
import { ChatList } from '@/features/agents/components/chat-list';
import { useSelectedProject } from '@/features/projects/use-selected-project';
import { useFilteredNavGroups } from '@/hooks/use-nav';
import { useT } from '@/i18n/client';

const PROJECT_SLUG_PREFIX = '/projects/';

export default function AppSidebar({
  projects,
  agents,
  username
}: {
  projects: FabProject[];
  agents: boolean;
  username: string;
}) {
  const pathname = usePathname();
  const params = useParams();
  const filteredGroups = useFilteredNavGroups(navGroups, { agents });
  const { query } = useKBar();
  const { setOpenMobile } = useSidebar();
  const t = useT();
  const frame = useAgentFrame();
  /** "/dashboard/devops" → the translated "DevOps"; unknown entries keep their own title. */
  const titleOf = (url: string, fallback: string) =>
    t.maybe(`nav.${url.split('/').filter(Boolean).at(-1)}`) ?? fallback;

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

  const items = filteredGroups.flatMap((group) =>
    linkProjectId ? group.items : group.items.filter((item) => !item.url.startsWith('/dashboard/'))
  );

  // On a narrow window the sidebar is a sheet: close it once the person has gone somewhere.
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);

  function openInPaseo(target: string) {
    setOpenMobile(false);
    frame.goOpen(target);
  }

  return (
    <Sidebar collapsible='icon'>
      <SidebarHeader className='app-drag'>
        <div className='flex items-center gap-0.5 group-data-[collapsible=icon]:flex-col'>
          <Link
            href='/dashboard/overview'
            aria-label='DevOne home'
            className='focus-visible:ring-sidebar-ring flex min-w-0 flex-1 items-center gap-2 rounded-md p-1 outline-hidden focus-visible:ring-2 group-data-[collapsible=icon]:p-0'
          >
            <span className='bg-foreground text-background flex size-6 shrink-0 items-center justify-center rounded-md'>
              <Icons.logo aria-hidden='true' className='size-4' />
            </span>
            <span
              className='truncate text-sm font-semibold group-data-[collapsible=icon]:hidden'
              translate='no'
            >
              DevOne
            </span>
          </Link>
          {frame.agentsAvailable && (
            <>
              <IconAction
                label={t('agents.addProject')}
                onClick={() => openInPaseo(PASEO_OPEN_ADD_PROJECT)}
              >
                <Icons.folderPlus aria-hidden='true' />
              </IconAction>
              <IconAction
                label={t('agents.newChat')}
                onClick={() => openInPaseo(newChatTarget(selected?.repositoryUrls ?? []))}
              >
                <Icons.edit aria-hidden='true' />
              </IconAction>
            </>
          )}
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={t('common.search')}
              className='text-muted-foreground'
              onClick={() => query.toggle()}
            >
              <Icons.search aria-hidden='true' />
              <span className='flex-1 group-data-[collapsible=icon]:hidden'>
                {t('common.search')}
              </span>
              <kbd className='font-mono text-[11px] group-data-[collapsible=icon]:hidden'>
                Ctrl K
              </kbd>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className='overflow-hidden'>
        {frame.agentsAvailable && (
          <SidebarGroup className='no-scrollbar min-h-24 flex-1 overflow-y-auto py-0 group-data-[collapsible=icon]:invisible'>
            {/* Keyed so that Show all ends when another project is chosen. */}
            <ChatList key={selected?.id ?? ''} project={selected} onOpen={openInPaseo} />
          </SidebarGroup>
        )}

        {/* The current project's DevOne pages. */}
        <SidebarGroup className='border-sidebar-border min-h-24 overflow-y-auto border-t group-data-[collapsible=icon]:shrink-0'>
          <SidebarGroupLabel>{t('agents.projectGrid')}</SidebarGroupLabel>
          <ProjectSwitcherMenu projects={projects} selectedId={selected?.id} />
          <SidebarMenu className='grid grid-cols-2 gap-0.5 group-data-[collapsible=icon]:grid-cols-1'>
            {items.map((item) => {
              const Icon = item.icon ? Icons[item.icon] : Icons.logo;
              const href = hrefFor(item.url);
              const isDashboard = item.url === '/dashboard/overview';
              const title = isDashboard ? t('nav.dashboard') : titleOf(item.url, item.title);
              const isActive = isDashboard
                ? pathname === href
                : [item.url, ...(item.activeFor ?? [])].some((url) => {
                    const target = hrefFor(url);
                    return pathname === target || pathname.startsWith(`${target}/`);
                  });
              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    render={<Link href={href} aria-label={title} />}
                    tooltip={title}
                    isActive={isActive}
                    className='text-muted-foreground gap-1.5 px-1.5 text-[12.5px]'
                  >
                    <Icon aria-hidden='true' />
                    <span>{title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className='border-sidebar-border border-t'>
        <div className='flex items-center gap-0.5 group-data-[collapsible=icon]:flex-col'>
          <div className='flex min-w-0 flex-1'>
            <UserMenu username={username} />
          </div>
          {frame.agentsAvailable && (
            <>
              <IconAction
                label={t('agents.schedules')}
                onClick={() => openInPaseo(PASEO_OPEN_SCHEDULES)}
              >
                <Icons.calendarTime aria-hidden='true' />
              </IconAction>
            </>
          )}
          <Button
            variant='ghost'
            size='icon'
            className='text-muted-foreground size-7'
            title={t('nav.settings')}
            nativeButton={false}
            render={
              <Link
                href='/settings'
                scroll={false}
                prefetch={false}
                aria-label={t('nav.settings')}
              />
            }
          >
            <Icons.settings aria-hidden='true' />
          </Button>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function IconAction({
  label,
  onClick,
  children
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant='ghost'
      size='icon'
      className='text-muted-foreground size-7 shrink-0'
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
