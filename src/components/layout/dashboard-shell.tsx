import KBar from '@/components/kbar';
import AppSidebar from '@/components/layout/app-sidebar';
import { InfoSidebar } from '@/components/layout/info-sidebar';
import { InfobarProvider } from '@/components/ui/infobar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { DemoBanner } from '@/features/demo/components/demo-banner';
import { listProjectsForUser } from '@/features/projects/service';
import { requireUser } from '@/lib/auth/session';
import { isDemoMode } from '@/lib/demo';
import { resolveAgentsSetup } from '@/features/agents/agents-setup';
import { AgentFrameProvider, AgentFrame } from '@/features/agents/components/agent-frame-provider';
import { PanelAppearanceFollower } from '@/features/agents/components/panel-appearance';
import { ShellHeader } from '@/components/layout/shell-header';
import { cookies } from 'next/headers';

/** Shared dashboard shell: sidebar, header, project switcher, providers, persistent agent frame. */
export default async function DashboardShell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const cookieStore = await cookies();
  const demo = isDemoMode();
  const agents = !demo;
  // Open unless the person closed it: the sidebar is where the chats are.
  const defaultOpen = cookieStore.get('sidebar_state')?.value !== 'false';
  const projects = await listProjectsForUser(user.id);
  const switcherProjects = projects.map((project) => ({
    id: project.id,
    name: project.name,
    issuePrefix: project.issuePrefix,
    memberCount: project.memberCount,
    repositoryUrls: project.repositoryUrls
  }));

  const agentsSetup = resolveAgentsSetup({
    demoMode: demo,
    builtInCookie: cookieStore.get('devone_agents_local')?.value,
    paseoWebUrl: process.env.DEVONE_PASEO_WEB_URL
  });

  return (
    <KBar agents={agents}>
      <AgentFrameProvider setup={agentsSetup}>
        <SidebarProvider
          defaultOpen={defaultOpen}
          style={{ '--sidebar-width': '15rem' } as React.CSSProperties}
        >
          <a
            href='#main-content'
            className='bg-background ring-ring sr-only rounded-md px-3 py-2 text-sm font-medium shadow focus:not-sr-only focus:absolute focus:top-2 focus:start-2 focus:z-50 focus:ring-2'
          >
            Skip to content
          </a>
          <AppSidebar projects={switcherProjects} agents={agents} username={user.username} />
          <SidebarInset id='main-content' tabIndex={-1} className='scroll-mt-16 relative'>
            {user.demoExpiresAt && <DemoBanner expiresAt={user.demoExpiresAt} />}
            <ShellHeader projects={switcherProjects} />
            <InfobarProvider defaultOpen={false}>
              {children}
              <InfoSidebar side='right' />
            </InfobarProvider>
            <AgentFrame projects={switcherProjects} agents={agents} />
            <PanelAppearanceFollower />
          </SidebarInset>
        </SidebarProvider>
      </AgentFrameProvider>
    </KBar>
  );
}
