'use client';

import { useState } from 'react';
import { Icons } from '@/components/icons';
import type { FabProject } from '@/components/layout/project-switcher-fab';
import { Button } from '@/components/ui/button';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { chatAge, chatsInRepositories, type PaseoChat } from '@/features/agents/bridge';
import { useAgentFrame } from '@/features/agents/components/agent-frame-provider';
import { useT } from '@/i18n/client';

/** Dark enough for the white initial on each. */
const CHIP_COLORS = [
  '#3f6fe6',
  '#5b5fc7',
  '#b4535a',
  '#1f7a56',
  '#8a5a00',
  '#7c4dab',
  '#0f766e',
  '#a34a14'
];

function chipColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return CHIP_COLORS[hash % CHIP_COLORS.length]!;
}

/** The chosen project's chats as Paseo reports them, or why there are none to show. */
export function ChatList({
  project,
  onOpen
}: {
  project: FabProject | null;
  onOpen: (key: string) => void;
}) {
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  const { bridge, status, onAgents } = useAgentFrame();
  const { listed, listTimedOut, connected, chats, activeKey } = bridge;

  if (!listed) {
    if (status === 'add-device' || status === 'down' || status === 'none') {
      return <Note>{t('agents.chatsNotConnected')}</Note>;
    }
    if (listTimedOut) return <Note>{t('agents.chatsUnavailable')}</Note>;
    return (
      <div className='space-y-2 p-2' role='status' aria-label={t('agents.chatsLoading')}>
        <Skeleton className='h-11' />
        <Skeleton className='h-11' />
        <Skeleton className='h-11' />
      </div>
    );
  }

  const own = project ? chatsInRepositories(chats, project.repositoryUrls) : chats;
  const others = chats.length - own.length;
  const renderRows = (list: readonly PaseoChat[]) => (
    <SidebarMenu className='gap-0.5'>
      {list.map((chat) => (
        <SidebarMenuItem key={chat.key}>
          <ChatRow
            chat={chat}
            active={onAgents && chat.key === activeKey}
            onClick={() => onOpen(chat.key)}
          />
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );

  return (
    <>
      {!connected && <Note>{t('agents.chatsNotConnected')}</Note>}
      {connected && chats.length === 0 && <Note>{t('agents.chatsEmpty')}</Note>}
      {project && chats.length > 0 && own.length === 0 && !showAll && (
        <Note>{t('agents.chatsNoneInProject')}</Note>
      )}
      {project && !showAll ? (
        renderRows(own)
      ) : (
        <div className='space-y-3'>
          {groupByProject(chats, project ? own : []).map((group) => (
            <section key={group.key} aria-label={group.name}>
              <p className='text-muted-foreground px-2 pb-1 text-[11px] font-medium'>
                {group.name}
              </p>
              {renderRows(group.chats)}
            </section>
          ))}
        </div>
      )}
      {project && others > 0 && (
        <Button
          variant='ghost'
          size='sm'
          className='text-muted-foreground mt-1 w-full shrink-0 justify-start px-2 text-xs'
          onClick={() => setShowAll(!showAll)}
        >
          <span className='truncate'>
            {showAll
              ? t('agents.chatsShowProject', { project: project.name })
              : t('agents.chatsShowAll', { count: others })}
          </span>
        </Button>
      )}
    </>
  );
}

/** Chats split by their Paseo project, the selected project's own chats first. */
function groupByProject(chats: readonly PaseoChat[], own: readonly PaseoChat[]) {
  const ownKeys = new Set(own.map((chat) => chat.key));
  const groups = new Map<string, PaseoChat[]>();
  for (const chat of chats) {
    const name = chat.project.trim() || '·';
    const key = ownKeys.has(chat.key) ? `0${name}` : `1${name}`;
    groups.set(key, [...(groups.get(key) ?? []), chat]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a[0] === b[0] ? 0 : a < b ? -1 : 1))
    .map(([key, list]) => ({ key, name: key.slice(1), chats: list }));
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className='text-muted-foreground px-2 py-2 text-xs' role='status'>
      {children}
    </p>
  );
}

function ChatRow({
  chat,
  active,
  onClick
}: {
  chat: PaseoChat;
  active: boolean;
  onClick: () => void;
}) {
  const t = useT();
  const project = chat.project.trim();
  return (
    <SidebarMenuButton
      isActive={active}
      aria-current={active ? 'page' : undefined}
      className='h-auto flex-col items-stretch gap-0.5 py-1.5'
      onClick={onClick}
    >
      <span className='text-muted-foreground flex items-center gap-2 text-[11.5px] font-normal'>
        <span
          className='flex size-[15px] shrink-0 items-center justify-center rounded-[4px] text-[8.5px] font-semibold text-white'
          style={{ background: chipColor(project || chat.key) }}
          aria-hidden='true'
        >
          {project.slice(0, 1).toUpperCase() || '·'}
        </span>
        <span className='min-w-0 flex-1 truncate'>{project}</span>
        <ChatState chat={chat} />
      </span>
      <span className='truncate text-[13px] font-medium'>{chat.title || t('agents.newChat')}</span>
      <span className='text-muted-foreground flex items-center gap-1.5 text-[11.5px] font-normal'>
        <span className='min-w-0 flex-1 truncate font-mono'>{chat.branch}</span>
        <Provider name={chat.provider} />
      </span>
    </SidebarMenuButton>
  );
}

function ChatState({ chat }: { chat: PaseoChat }) {
  const t = useT();
  if (chat.status === 'idle') {
    return (
      <span className='shrink-0 whitespace-nowrap'>{chatAge(chat.updatedAt, Date.now())}</span>
    );
  }
  const state = {
    'needs-input': {
      Icon: Icons.alertCircle,
      color: 'var(--devone-warn, var(--foreground))',
      label: t('agents.state.needsInput')
    },
    working: { Icon: Icons.spinner, color: 'var(--primary)', label: t('agents.state.working') },
    done: {
      Icon: Icons.circleCheck,
      color: 'var(--devone-ok, var(--foreground))',
      label: t('agents.state.done')
    }
  }[chat.status];
  return (
    <span
      className='inline-flex shrink-0 items-center gap-1 whitespace-nowrap'
      style={{ color: state.color }}
    >
      <state.Icon
        aria-hidden='true'
        className={chat.status === 'working' ? 'size-3! motion-safe:animate-spin' : 'size-3!'}
      />
      {state.label}
    </span>
  );
}

function Provider({ name }: { name: string }) {
  const id = name.toLowerCase();
  const Icon = id.includes('claude')
    ? Icons.asterisk
    : id.includes('codex')
      ? Icons.openai
      : Icons.robot;
  return (
    <span title={name} className='flex shrink-0'>
      <Icon
        aria-hidden='true'
        className='size-3!'
        style={id.includes('claude') ? { color: '#d97757' } : undefined}
      />
      <span className='sr-only'>{name}</span>
    </span>
  );
}
