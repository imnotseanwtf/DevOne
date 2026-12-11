'use client';

import { useKBar } from 'kbar';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Icons } from '@/components/icons';
import { DesktopUpdateButton } from '@/components/layout/desktop-update-button';
import { ProjectSwitcherMenu, type FabProject } from '@/components/layout/project-switcher-fab';
import { SectionToggle, useSectionOpen } from '@/components/layout/sidebar-section';
import { UserMenu } from '@/components/layout/user-menu';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar
} from '@/components/ui/sidebar';
import { useAttachedFolders, useMovedChats } from '@/features/agents/attached-folders';
import {
  chatsInProject,
  PASEO_OPEN_ADD_PROJECT,
  newChatTarget,
  PASEO_OPEN_SCHEDULES,
  PASEO_OPEN_USAGE
} from '@/features/agents/bridge';
import { useAgentFrame } from '@/features/agents/components/agent-frame-provider';
import { AgentUsage } from '@/features/agents/components/agent-usage';
import { ChatList } from '@/features/agents/components/chat-list';
import { useSelectedProject } from '@/features/projects/use-selected-project';
import { useProjectPages } from '@/hooks/use-project-pages';
import { useT } from '@/i18n/client';
import { cn } from '@/lib/utils';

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
  const { query } = useKBar();
  const { setOpenMobile } = useSidebar();
  const t = useT();
  const frame = useAgentFrame();
  const pages = useProjectPages(projects, agents);

  const routeProjectId =
    typeof params.projectId === 'string' ? decodeURIComponent(params.projectId) : null;
  const selectedId = useSelectedProject(routeProjectId);
  const selected = projects.find((project) => project.id === selectedId) ?? null;
  const [projectOpen, toggleProject] = useSectionOpen('project');
  const attachedFolders = useAttachedFolders().all;
  const selectedFolders = selected ? (attachedFolders[selected.id] ?? []) : [];
  const movedChats = useMovedChats().moved;
  const ownChats = selected
    ? chatsInProject(frame.bridge.chats, selected.repositoryUrls, selectedFolders, {
        chats: movedChats,
        projectId: selected.id
      })
    : [];

  // Choosing another DevOne project on the Agents page opens that project's latest chat, unless
  // the open chat already belongs to it.
  const shownProject = useRef(selected?.id ?? null);
  const latestOwnChat = ownChats[0]?.key ?? null;
  const ownsActiveChat = ownChats.some((chat) => chat.key === frame.bridge.activeKey);
  useEffect(() => {
    const id = selected?.id ?? null;
    if (shownProject.current === id) return;
    shownProject.current = id;
    if (!frame.onAgents || !frame.bridge.listed || !latestOwnChat || ownsActiveChat) return;
    frame.goOpen(latestOwnChat);
  }, [selected?.id, frame, latestOwnChat, ownsActiveChat]);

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
                onClick={() =>
                  openInPaseo(newChatTarget(selected?.repositoryUrls ?? [], selectedFolders))
                }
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
          <SidebarGroup className='no-scrollbar min-h-24 flex-1 overflow-y-auto py-0'>
            {/* Keyed so that Show all ends when another project is chosen. */}
            <ChatList
              key={selected?.id ?? ''}
              project={selected}
              projects={projects}
              onOpen={openInPaseo}
            />
          </SidebarGroup>
        )}

        {/* The current project's DevOne pages. */}
        <SidebarGroup
          className={cn(
            'border-sidebar-border overflow-y-auto border-t group-data-[collapsible=icon]:shrink-0',
            projectOpen ? 'min-h-24' : 'shrink-0 group-data-[collapsible=icon]:min-h-24'
          )}
        >
          <SectionToggle
            open={projectOpen}
            onToggle={toggleProject}
            controls='sidebar-project'
            label={t('agents.projectGrid')}
            detail={selected?.name}
          />
          <div
            id='sidebar-project'
            className={cn(!projectOpen && 'hidden group-data-[collapsible=icon]:block')}
          >
            <ProjectSwitcherMenu projects={projects} selectedId={selected?.id} />
            <SidebarMenu className='grid grid-cols-2 gap-0.5 group-data-[collapsible=icon]:grid-cols-1'>
              {pages.map((page) => {
                const Icon = page.icon ? Icons[page.icon] : Icons.logo;
                const { href, title } = page;
                // On the Agents page a DevOne page opens beside the chat; a modified click or the
                // tab's "Open as full page" still goes there.
                const beside = frame.onAgents && frame.status === 'ready' && page.url !== '/agents';
                return (
                  <SidebarMenuItem key={page.url}>
                    <SidebarMenuButton
                      render={
                        <Link
                          href={href}
                          aria-label={title}
                          onClick={(event) => {
                            if (!beside || event.metaKey || event.ctrlKey || event.shiftKey) return;
                            event.preventDefault();
                            setOpenMobile(false);
                            frame.panel.open(href);
                          }}
                        />
                      }
                      tooltip={beside ? t('agents.panel.openBeside', { title }) : title}
                      isActive={beside ? frame.panel.activeHref === href : page.isActive}
                      className='text-muted-foreground gap-1.5 px-1.5 text-[12.5px]'
                    >
                      <Icon aria-hidden='true' />
                      <span>{title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </div>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className='border-sidebar-border border-t'>
        {frame.agentsAvailable && frame.bridge.usage && (
          <AgentUsage usage={frame.bridge.usage} onOpen={() => openInPaseo(PASEO_OPEN_USAGE)} />
        )}
        <DesktopUpdateButton />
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
