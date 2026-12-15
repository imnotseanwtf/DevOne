'use client';

import { useState } from 'react';
import { Icons } from '@/components/icons';
import type { FabProject } from '@/components/layout/project-switcher-fab';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger
} from '@/components/ui/context-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar
} from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { useAttachedFolders, useMovedChats } from '@/features/agents/attached-folders';
import { chatAge, chatsInProject, type PaseoChat } from '@/features/agents/bridge';
import { useAgentFrame } from '@/features/agents/components/agent-frame-provider';
import { useT } from '@/i18n/client';
import { cn } from '@/lib/utils';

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

/** Two letters for a project tile, as JetBrains IDEs draw them: `felco-app` → `FA`. */
function initials(name: string): string {
  const words = name.split(/[\s._-]+/).filter(Boolean);
  const letters = words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? '').slice(0, 2);
  return letters.toUpperCase() || '·';
}

/** The chosen project's chats as Paseo reports them, or why there are none to show. */
export function ChatList({
  project,
  projects,
  onOpen
}: {
  project: FabProject | null;
  /** Every project a chat can be moved to. */
  projects: readonly FabProject[];
  onOpen: (key: string) => void;
}) {
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  const { bridge, status, onAgents } = useAgentFrame();
  const { listed, listTimedOut, connected, chats, activeKey, archive } = bridge;
  const attached = useAttachedFolders();
  const folders = project ? (attached.all[project.id] ?? []) : [];
  const { moved, move } = useMovedChats();
  const movedHere = project ? { chats: moved, projectId: project.id } : null;
  const ownKeys = new Set(
    project
      ? chatsInProject(chats, project.repositoryUrls, folders, movedHere).map((chat) => chat.key)
      : []
  );
  // A running chat asks first, as in Paseo: archiving stops it.
  const [archiving, setArchiving] = useState<PaseoChat | null>(null);
  const folderAction = (chat: PaseoChat): FolderMenuAction | null => {
    const folder = chat.folder;
    if (!project || !folder) return null;
    if (folders.includes(folder)) {
      return {
        label: t('agents.detachFolder', { folder: chat.project, project: project.name }),
        run: () => attached.detach(folder)
      };
    }
    // Matched by its Git remote: there is nothing to attach.
    if (ownKeys.has(chat.key)) return null;
    return {
      label: t('agents.attachFolder', { project: project.name }),
      run: () => attached.attach(project.id, folder)
    };
  };
  const withMenu = (chat: PaseoChat, row: React.ReactElement) => (
    <ChatMenu
      chat={chat}
      projects={projects}
      movedTo={Object.hasOwn(moved, chat.key) ? moved[chat.key] : undefined}
      folderAction={folderAction(chat)}
      onOpen={() => onOpen(chat.key)}
      onMove={(projectId) => move(chat.key, projectId)}
      onArchive={() => (chat.status === 'working' ? setArchiving(chat) : archive(chat.key))}
    >
      {row}
    </ChatMenu>
  );
  const archiveDialog = (
    <AlertDialog open={!!archiving} onOpenChange={(open) => !open && setArchiving(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('agents.chatMenu.archiveTitle', {
              title: archiving?.title || t('agents.newChat')
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>{t('agents.chatMenu.archiveRunning')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant='destructive'
            onClick={() => {
              if (archiving) archive(archiving.key);
              setArchiving(null);
            }}
          >
            {t('agents.chatMenu.archive')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  const sidebar = useSidebar();
  // Collapsed to icons: each chat is its project's initial, its title on hover.
  const collapsed = sidebar.state === 'collapsed' && !sidebar.isMobile;

  if (collapsed) {
    if (!listed) return null;
    const list =
      project && !showAll
        ? chatsInProject(chats, project.repositoryUrls, folders, movedHere)
        : chats;
    return (
      <>
        {archiveDialog}
        <SidebarMenu className='gap-0.5'>
          {list.map((chat) => (
            <SidebarMenuItem key={chat.key}>
              {withMenu(
                chat,
                <CompactChatRow
                  chat={chat}
                  active={onAgents && chat.key === activeKey}
                  onClick={() => onOpen(chat.key)}
                />
              )}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </>
    );
  }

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

  const own = project ? chats.filter((chat) => ownKeys.has(chat.key)) : chats;
  const others = chats.length - own.length;
  const renderRows = (list: readonly PaseoChat[]) => (
    <SidebarMenu className='gap-0.5'>
      {list.map((chat) => (
        <SidebarMenuItem key={chat.key}>
          {withMenu(
            chat,
            <ChatRow
              chat={chat}
              active={onAgents && chat.key === activeKey}
              onClick={() => onOpen(chat.key)}
            />
          )}
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );

  return (
    <>
      {archiveDialog}
      {!connected && <Note>{t('agents.chatsNotConnected')}</Note>}
      {connected && chats.length === 0 && <Note>{t('agents.chatsEmpty')}</Note>}
      {project && chats.length > 0 && own.length === 0 && !showAll && (
        <Note>
          {t('agents.chatsNoneInProject')}. {t('agents.chatsAttachHint')}
        </Note>
      )}
      {project && !showAll ? (
        renderRows(own)
      ) : (
        <div className='space-y-3'>
          {groupByProject(chats, project ? own : []).map((group) => (
            <section key={group.key} aria-label={group.name}>
              <div className='text-muted-foreground flex items-center gap-1 px-2 pb-1 text-[11px] font-medium'>
                <span className='min-w-0 flex-1 truncate' title={group.folder}>
                  {group.name}
                </span>
                {project && group.folder && (
                  <FolderAction
                    project={project.name}
                    group={group}
                    attachedHere={folders.includes(group.folder)}
                    onAttach={() => attached.attach(project.id, group.folder!)}
                    onDetach={() => attached.detach(group.folder!)}
                  />
                )}
              </div>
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

interface ChatGroup {
  key: string;
  name: string;
  /** The Paseo project's folder, when Paseo reports it. */
  folder?: string;
  own: boolean;
  chats: PaseoChat[];
}

/** Chats split by their Paseo project (by folder when known), the selected project's own first. */
function groupByProject(chats: readonly PaseoChat[], own: readonly PaseoChat[]): ChatGroup[] {
  const ownKeys = new Set(own.map((chat) => chat.key));
  const groups = new Map<string, ChatGroup>();
  for (const chat of chats) {
    const name = chat.project.trim() || '·';
    const isOwn = ownKeys.has(chat.key);
    const key = `${isOwn ? 0 : 1}${chat.folder ?? name}`;
    const group = groups.get(key) ?? { key, name, folder: chat.folder, own: isOwn, chats: [] };
    group.chats.push(chat);
    groups.set(key, group);
  }
  return [...groups.values()].toSorted((a, b) => Number(a.own === false) - Number(b.own === false));
}

/** Attach a Paseo project's folder to the selected DevOne project, or detach it again. */
function FolderAction({
  project,
  group,
  attachedHere,
  onAttach,
  onDetach
}: {
  project: string;
  group: ChatGroup;
  attachedHere: boolean;
  onAttach: () => void;
  onDetach: () => void;
}) {
  const t = useT();
  // Chats matched by their Git remote stay without an action: there is nothing attached to undo.
  if (group.own && !attachedHere) return null;
  const detach = group.own && attachedHere;
  return (
    <Button
      variant='ghost'
      size='sm'
      className='text-muted-foreground hover:text-foreground h-5 shrink-0 gap-1 px-1.5 text-[11px] font-normal'
      aria-label={
        detach
          ? t('agents.detachFolder', { folder: group.name, project })
          : t('agents.attachFolder', { project })
      }
      title={group.folder}
      onClick={detach ? onDetach : onAttach}
    >
      {!detach && <Icons.link aria-hidden='true' className='size-3!' />}
      {detach ? t('agents.detachFolderShort') : t('agents.attachFolderShort')}
    </Button>
  );
}

interface FolderMenuAction {
  label: string;
  run: () => void;
}

/**
 * Right-click a chat to open it, move it to another DevOne project, attach or detach its folder,
 * or archive it.
 */
function ChatMenu({
  chat,
  projects,
  movedTo,
  folderAction,
  onOpen,
  onMove,
  onArchive,
  children
}: {
  chat: PaseoChat;
  projects: readonly FabProject[];
  /** The project it was moved to by hand, if any. */
  movedTo: string | undefined;
  /** Attach its Paseo folder to the selected project, or detach it; null when neither applies. */
  folderAction: FolderMenuAction | null;
  onOpen: () => void;
  onMove: (projectId: string | null) => void;
  onArchive: () => void;
  children: React.ReactElement;
}) {
  const t = useT();
  return (
    <ContextMenu>
      <ContextMenuTrigger render={children} />
      <ContextMenuContent className='w-56'>
        <ContextMenuItem onClick={onOpen}>
          <Icons.externalLink aria-hidden='true' />
          {t('agents.chatMenu.open')}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            <Icons.folder aria-hidden='true' />
            {t('agents.chatMenu.moveTo')}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent className='max-h-72 w-52'>
            {projects.length === 0 && (
              <ContextMenuItem disabled>{t('agents.chatMenu.noProjects')}</ContextMenuItem>
            )}
            {projects.map((target) => (
              <ContextMenuItem
                key={target.id}
                disabled={target.id === movedTo}
                onClick={() => onMove(target.id)}
              >
                <span className='min-w-0 flex-1 truncate'>{target.name}</span>
                {target.id === movedTo && <Icons.check aria-hidden='true' className='ml-auto' />}
              </ContextMenuItem>
            ))}
          </ContextMenuSubContent>
        </ContextMenuSub>
        {movedTo && (
          <ContextMenuItem onClick={() => onMove(null)}>
            <Icons.refresh aria-hidden='true' />
            <span className='min-w-0 flex-1 truncate' title={chat.project}>
              {t('agents.chatMenu.automatic')}
            </span>
          </ContextMenuItem>
        )}
        {folderAction && (
          <ContextMenuItem onClick={folderAction.run}>
            <Icons.link aria-hidden='true' />
            <span className='min-w-0 flex-1 truncate' title={chat.folder}>
              {folderAction.label}
            </span>
          </ContextMenuItem>
        )}
        <ContextMenuSeparator />
        <ContextMenuItem variant='destructive' onClick={onArchive}>
          <Icons.archive aria-hidden='true' />
          {t('agents.chatMenu.archive')}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className='text-muted-foreground px-2 py-2 text-xs' role='status'>
      {children}
    </p>
  );
}

/**
 * The rest of the props come from the context menu trigger wrapping the row, which needs its
 * handlers and ref on the button: without them a right-click does nothing.
 */
type ChatRowProps = Omit<React.ComponentProps<typeof SidebarMenuButton>, 'children'> & {
  chat: PaseoChat;
  active: boolean;
};

function ChatRow({ chat, active, className, ...props }: ChatRowProps) {
  const t = useT();
  const project = chat.project.trim();
  return (
    <SidebarMenuButton
      {...props}
      isActive={active}
      aria-current={active ? 'page' : undefined}
      className={cn('h-auto flex-col items-stretch gap-0.5 py-1.5', className)}
    >
      <span className='text-muted-foreground flex items-center gap-2 text-[11.5px] font-normal'>
        <span
          className='flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-sm px-0.5 text-[8.5px] leading-none font-semibold tracking-tight text-white'
          style={{ background: chipColor(project || chat.key) }}
          aria-hidden='true'
        >
          {initials(project)}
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

/** One chat in the sidebar collapsed to icons. */
function CompactChatRow({ chat, active, ...props }: ChatRowProps) {
  const t = useT();
  const project = chat.project.trim();
  const title = chat.title || t('agents.newChat');
  const state = {
    'needs-input': {
      color: 'var(--devone-warn, var(--foreground))',
      label: t('agents.state.needsInput')
    },
    working: { color: 'var(--primary)', label: t('agents.state.working') },
    done: { color: 'var(--devone-ok, var(--foreground))', label: t('agents.state.done') },
    idle: null
  }[chat.status];
  const label = [project, title, state?.label].filter(Boolean).join(' · ');
  return (
    <SidebarMenuButton
      {...props}
      isActive={active}
      aria-current={active ? 'page' : undefined}
      aria-label={label}
      tooltip={label}
    >
      <span
        className='relative flex size-4 shrink-0 items-center justify-center rounded-[4px] text-[9px] font-semibold text-white'
        style={{ background: chipColor(project || chat.key) }}
        aria-hidden='true'
      >
        {project.slice(0, 1).toUpperCase() || '·'}
        {state && (
          <span
            className={`ring-sidebar absolute -top-1 -right-1 size-2 rounded-full ring-2 ${chat.status === 'working' ? 'motion-safe:animate-pulse' : ''}`}
            style={{ background: state.color }}
          />
        )}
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
