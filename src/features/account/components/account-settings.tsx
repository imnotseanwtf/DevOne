import AdminPage from '@/app/(shell)/admin/page';
import ProjectSettingsPage from '@/app/(shell)/projects/[projectId]/settings/page';
import RouterPage from '@/app/router/page';
import { SettingsNav } from '@/features/account/components/settings-nav';
import { ACCOUNT_TABS } from '@/features/account/tabs';
import {
  AgentSettingsPanel,
  RemoteAccessPanel
} from '@/features/agents/components/agent-settings-panels';
import { listProjectsForUser } from '@/features/projects/service';
import PageContainer from '@/components/layout/page-container';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ClerkLinkCard } from '@/features/account/components/clerk-link-card';
import { ConnectionsSettings } from '@/features/account/components/connections-settings';
import { PreferencesForm } from '@/features/account/components/preferences-form';
import { SessionsSettings } from '@/features/account/components/sessions-settings';
import { SshServersSettings } from '@/features/account/components/ssh-servers-settings';
import { getProfile, listConnections, listSessions } from '@/features/account/service';
import { listAllSshHosts } from '@/features/devops/ssh-service';
import {
  SettingsBack,
  SettingsRow,
  SettingsRowLink
} from '@/features/account/components/settings-rows';
import { logoutAction } from '@/features/auth/actions';
import { getT } from '@/i18n/server';
import { getCurrentSessionId, requireUser } from '@/lib/auth/session';
import { getClerkConfig } from '@/lib/auth/clerk';
import { isDemoMode } from '@/lib/demo';
import { redirect } from 'next/navigation';

const SECTIONS = ['project', 'agents', 'remote', 'router', 'admin'] as const;
type Section = (typeof SECTIONS)[number];
type AccountTab = (typeof ACCOUNT_TABS)[number];

interface SettingsParams {
  tab?: string;
  clerk?: string;
  setup?: string;
  section?: string;
  project?: string;
  provider?: string;
  aiOAuth?: string;
  page?: string;
}

interface AccountPageProps {
  searchParams: Promise<SettingsParams>;
}

/** Every setting in DevOne: the person's own, then the project, agents, router and admin. */
export async function AccountSettings({
  searchParams,
  modal = false
}: AccountPageProps & { modal?: boolean }) {
  const user = await requireUser();
  const t = await getT();
  const params = await searchParams;
  if (params.tab === 'ai') redirect('/settings?section=router&tab=endpoint');
  const section = SECTIONS.find((id) => id === params.section);
  const tab: AccountTab = ACCOUNT_TABS.find((id) => id === params.tab) ?? 'preferences';
  const projects = (await listProjectsForUser(user.id)).map(({ id, name }) => ({
    id,
    name
  }));

  const content = (
    <div className='flex min-h-0 flex-1 flex-col gap-4 sm:flex-row'>
      <SettingsNav
        active={
          section === 'remote'
            ? 'agents'
            : (section ?? (tab === 'preferences' ? 'general' : 'account'))
        }
        isAdmin={user.role === 'ADMIN'}
        agents={!isDemoMode()}
        projects={projects}
        projectId={params.project}
        agentPage={section === 'agents' ? params.page : undefined}
        modal={modal}
      />
      <div className='settings-content flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto'>
        {section ? (
          <SectionContent
            section={section}
            params={params}
            project={projects.find((p) => p.id === params.project) ?? projects[0]}
          />
        ) : (
          <AccountContent
            userId={user.id}
            tab={tab}
            clerkStatus={params.clerk}
            setup={params.setup}
          />
        )}
      </div>
    </div>
  );
  // The dialog has its own title and fixed height; a page would stretch past it.
  if (modal) return content;
  return <PageContainer pageTitle={t('nav.settings')}>{content}</PageContainer>;
}

/** The other settings pages, shown here with `section` kept in their own links. */
async function SectionContent({
  section,
  params,
  project
}: {
  section: Section;
  params: SettingsParams;
  project?: { id: string; name: string };
}) {
  const t = await getT();
  const searchParams = Promise.resolve({ ...params, section });
  if (section === 'remote')
    return (
      <Section
        title={t('account.simple.agents')}
        body={
          <Padded>
            <RemoteAccessPanel />
          </Padded>
        }
      />
    );
  if (section === 'agents') {
    return (
      <Section
        title={t('account.simple.agents')}
        body={
          <Padded>
            <AgentSettingsPanel page={params.page} />
          </Padded>
        }
      />
    );
  }
  if (section === 'router') {
    return (
      <Section
        title={t('account.simple.router')}
        body={<RouterPage searchParams={searchParams} />}
      />
    );
  }
  if (section === 'admin') {
    return <Section title={t('userMenu.admin')} body={<AdminPage searchParams={searchParams} />} />;
  }
  if (!project) return null;
  return (
    <Section
      title={project.name}
      body={
        <ProjectSettingsPage
          params={Promise.resolve({ projectId: project.id })}
          searchParams={searchParams}
        />
      }
    />
  );
}

/** The pages bring their own side padding; the agent lists need it added. */
function Padded({ children }: { children: React.ReactNode }) {
  return <div className='flex min-h-0 flex-1 flex-col px-4 pb-4 md:px-6'>{children}</div>;
}

/** One small heading, then the section. */
function Section({ title, body }: { title: string; body: React.ReactNode }) {
  return (
    <>
      <h2 className='px-4 pb-2 text-base font-semibold md:px-6'>{title}</h2>
      {body}
    </>
  );
}

async function AccountContent({
  userId,
  tab,
  clerkStatus,
  setup
}: {
  userId: string;
  tab: AccountTab;
  clerkStatus?: string;
  setup?: string;
}) {
  const t = await getT();
  if (tab === 'preferences') {
    return (
      <Section
        title={t('account.simple.general')}
        body={
          <Padded>
            <PreferencesForm
              agents={!isDemoMode()}
              preferences={(await getProfile(userId)).preferences}
            />
          </Padded>
        }
      />
    );
  }
  if (tab === 'profile') {
    return (
      <Section
        title={t('account.simple.account')}
        body={
          <Padded>
            <AccountOverview userId={userId} clerkStatus={clerkStatus} />
          </Padded>
        }
      />
    );
  }
  const clerk = getClerkConfig();
  return (
    <div className='flex flex-col gap-3 px-4 pb-4 md:px-6'>
      <SettingsBack query='tab=profile'>{t('account.simple.account')}</SettingsBack>
      {tab === 'connections' && (
        <ConnectionsSettings
          clerkOnly={Boolean(clerk)}
          promptForToken={setup === 'token'}
          connections={await listConnections(userId)}
        />
      )}
      {tab === 'ssh' && <SshServersSettings servers={await listAllSshHosts(userId)} />}
      {tab === 'sessions' && (
        <SessionsSettings
          sessions={await listSessions(userId)}
          currentSessionId={await getCurrentSessionId()}
        />
      )}
    </div>
  );
}

/** Who is signed in, and a way into each list that belongs to them. */
async function AccountOverview({ userId, clerkStatus }: { userId: string; clerkStatus?: string }) {
  const user = await requireUser();
  const t = await getT();
  const [profile, connections, servers, sessions] = await Promise.all([
    getProfile(userId),
    listConnections(userId),
    listAllSshHosts(userId),
    listSessions(userId)
  ]);
  const clerk = getClerkConfig();
  const clerkLinked = Boolean(clerk && user.clerkIssuer === clerk.issuer && user.clerkUserId);
  const lists = [
    {
      tab: 'connections',
      label: t('account.simple.git'),
      count: connections.length
    },
    { tab: 'ssh', label: t('account.tabs.ssh'), count: servers.length },
    {
      tab: 'sessions',
      label: t('account.simple.devices'),
      count: sessions.length
    }
  ];

  return (
    <div>
      <SettingsRow
        label={
          <>
            <Avatar className='size-8'>
              {profile.avatarUrl && <AvatarImage src={profile.avatarUrl} alt='' />}
              <AvatarFallback className='text-xs'>
                {profile.username.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className='truncate font-medium'>{profile.name ?? profile.username}</span>
            {profile.demoExpiresAt && <Badge variant='secondary'>{t('demo.account.badge')}</Badge>}
          </>
        }
      >
        <form action={logoutAction}>
          <Button type='submit' variant='outline' size='sm'>
            {t('userMenu.signOut')}
          </Button>
        </form>
      </SettingsRow>
      {lists.map((list) => (
        <SettingsRow key={list.tab} label={list.label} detail={list.count}>
          <SettingsRowLink query={`tab=${list.tab}`}>{t('account.simple.manage')}</SettingsRowLink>
        </SettingsRow>
      ))}
      {clerk && (!clerkLinked || (clerkStatus && clerkStatus !== 'linked')) && (
        <div className='border-t pt-4'>
          <ClerkLinkCard linked={clerkLinked} status={clerkStatus} />
        </div>
      )}
    </div>
  );
}
