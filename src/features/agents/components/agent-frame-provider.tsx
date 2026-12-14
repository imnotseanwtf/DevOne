'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { useSelectedLayoutSegment, useRouter } from 'next/navigation';
import { useRegisterActions } from 'kbar';
import { useTheme } from 'next-themes';
import { SIDEBAR_COLLAPSE_REM, SIDEBAR_DURATION_MS, useSidebar } from '@/components/ui/sidebar';
import { useT } from '@/i18n/client';
import { cn } from '@/lib/utils';
import { agentsAvailable, type AgentsSetup } from '@/features/agents/agents-setup';
import { PASEO_OPEN_HISTORY } from '@/features/agents/bridge';
import { probePaseo } from '@/features/agents/probe';
import {
  EMPTY_PANEL,
  PANEL_STORAGE_KEY,
  activatePanelTab,
  activePanelHref,
  closePanelTab,
  openPanelTab,
  parseStoredPanel,
  updatePanelTab,
  type PanelState
} from '@/features/agents/side-panel';
import { AgentSidePanel } from '@/features/agents/components/side-panel';
import { useInPanel } from '@/features/agents/use-in-panel';
import { NO_CHATS, usePaseoBridge, type PaseoBridge } from '@/features/agents/use-paseo-bridge';
import { useProjectPages } from '@/hooks/use-project-pages';

// Only remembers that a device was added; Paseo's page keeps the devices themselves.
const WEB_DEVICE_STORAGE_KEY = 'devone-paseo-device';
const AGENTS_ROUTE = '/agents';

/** The DevOne pages beside the chat (side-panel.ts). */
export interface SidePanel {
  state: PanelState;
  /** The active tab's page while the panel is open. */
  activeHref: string | null;
  open: (href: string) => void;
  close: (id: string) => void;
  activate: (id: string) => void;
  update: (id: string, change: { href?: string; title?: string }) => void;
  setWidth: (width: number) => void;
  hide: () => void;
}

/** `add-device` is web only; `checking` and `down` describe getting to a frame. */
export type FrameStatus = 'none' | 'add-device' | 'checking' | 'down' | 'ready';

interface AgentFrameValue {
  setup: AgentsSetup;
  agentsAvailable: boolean;
  /** What the frame shows (a web device link keeps its `#offer`/`#connect` part). */
  frameSrc: string | null;
  status: FrameStatus;
  onAgents: boolean;
  bridge: PaseoBridge;
  /** Go to `/agents` and open a chat key, or `'new'`, `'schedules'`, … in Paseo. */
  goOpen: (target: string) => void;
  /** Desktop: the app's Remote access dialog. Web: Add a device, in Settings. */
  remoteAccess: () => void;
  addWebDevice: (url: string) => void;
  showWebDevices: () => void;
  frame: HTMLIFrameElement | null;
  setFrame: (frame: HTMLIFrameElement | null) => void;
  panel: SidePanel;
}

const noop = () => {};

const NO_PANEL: SidePanel = {
  state: EMPTY_PANEL,
  activeHref: null,
  open: noop,
  close: noop,
  activate: noop,
  update: noop,
  setWidth: noop,
  hide: noop
};

const Context = createContext<AgentFrameValue>({
  setup: { mode: 'none' },
  agentsAvailable: false,
  frameSrc: null,
  status: 'none',
  onAgents: false,
  bridge: { ...NO_CHATS, open: noop, archive: noop },
  goOpen: noop,
  remoteAccess: noop,
  addWebDevice: noop,
  showWebDevices: noop,
  frame: null,
  setFrame: noop,
  panel: NO_PANEL
});

export function useAgentFrame() {
  return useContext(Context);
}

export function AgentFrameProvider({
  setup,
  children
}: {
  setup: AgentsSetup;
  children: React.ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  const onAgents = useSelectedLayoutSegment() === 'agents';
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const pendingTarget = useRef<string | null>(null);
  // A page in a side panel tab is already beside the agents; it never starts its own.
  const inPanel = useInPanel();

  const mode = setup.mode;
  const address = setup.mode === 'desktop' && !inPanel ? setup.address : null;
  const webUrl = setup.mode === 'web' && !inPanel ? setup.webUrl : null;

  // Desktop: check the built-in Paseo is up before showing it.
  const [desktop, setDesktop] = useState<'checking' | 'ready' | 'down'>('checking');
  useEffect(() => {
    if (!address) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let active = true;
    void probePaseo(address, controller.signal).then((state) => {
      clearTimeout(timeout);
      if (active) setDesktop(state === 'ready' ? 'ready' : 'down');
    });
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [address]);

  // Web: undefined until storage is read, null while the Add a device screen is wanted.
  const [webSrc, setWebSrc] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!webUrl) return;
    let added = false;
    try {
      added = localStorage.getItem(WEB_DEVICE_STORAGE_KEY) !== null;
    } catch {}
    setWebSrc(added ? webUrl : null);
  }, [webUrl]);

  const frameSrc = address && desktop === 'ready' ? address : webUrl ? (webSrc ?? null) : null;
  const status: FrameStatus = frameSrc
    ? 'ready'
    : mode === 'desktop'
      ? desktop === 'down'
        ? 'down'
        : 'checking'
      : mode === 'web'
        ? webSrc === null
          ? 'add-device'
          : 'checking'
        : 'none';

  const bridge = usePaseoBridge(frame, frameSrc);
  const panel = useSidePanel();
  const { listed, open } = bridge;

  const goOpen = useCallback(
    (target: string) => {
      router.push(AGENTS_ROUTE);
      if (listed) open(target);
      else pendingTarget.current = target;
    },
    [router, listed, open]
  );

  // Anything asked for before Paseo answered opens once it does.
  useEffect(() => {
    if (!listed || !pendingTarget.current) return;
    open(pendingTarget.current);
    pendingTarget.current = null;
  }, [listed, open]);

  const addWebDevice = useCallback((url: string) => {
    try {
      localStorage.setItem(WEB_DEVICE_STORAGE_KEY, 'added');
    } catch {}
    setWebSrc(url);
  }, []);

  const showWebDevices = useCallback(() => setWebSrc(webUrl), [webUrl]);

  const remoteAccess = useCallback(() => {
    // The desktop app catches this address and shows its Remote access dialog.
    if (mode === 'desktop') {
      window.open('devone-desktop:remote-access');
      return;
    }
    router.push('/settings?section=remote', { scroll: false });
  }, [mode, router]);

  const available = agentsAvailable(setup);
  useRegisterActions(
    available
      ? [
          {
            id: 'agentsRemoteAccess',
            name: mode === 'web' ? t('agents.device.title') : t('agents.remoteAccess'),
            section: t('nav.agents'),
            perform: remoteAccess
          },
          {
            id: 'agentsSettings',
            name: t('agents.settings'),
            section: t('nav.agents'),
            perform: () => router.push('/settings?section=agents', { scroll: false })
          },
          {
            id: 'agentsHistory',
            name: t('agents.history'),
            section: t('nav.agents'),
            perform: () => goOpen(PASEO_OPEN_HISTORY)
          }
        ]
      : [],
    [available, mode, remoteAccess, goOpen, router, t]
  );

  return (
    <Context.Provider
      value={{
        setup,
        agentsAvailable: available,
        frameSrc,
        status,
        onAgents,
        bridge,
        goOpen,
        remoteAccess,
        addWebDevice,
        showWebDevices,
        frame,
        setFrame,
        panel
      }}
    >
      {children}
    </Context.Provider>
  );
}

let panelTabCount = 0;
const newTabId = () => `${Date.now().toString(36)}-${(panelTabCount++).toString(36)}`;

/** The side panel's tabs, kept in this browser so they come back after a reload. */
function useSidePanel(): SidePanel {
  const [state, setState] = useState<PanelState>(EMPTY_PANEL);
  const loaded = useRef(false);
  useEffect(() => {
    try {
      setState(parseStoredPanel(localStorage.getItem(PANEL_STORAGE_KEY)));
    } catch {}
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(PANEL_STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [state]);

  const open = useCallback((href: string) => setState((s) => openPanelTab(s, href, newTabId)), []);
  const close = useCallback((id: string) => setState((s) => closePanelTab(s, id)), []);
  const activate = useCallback((id: string) => setState((s) => activatePanelTab(s, id)), []);
  const update = useCallback(
    (id: string, change: { href?: string; title?: string }) =>
      setState((s) => updatePanelTab(s, id, change)),
    []
  );
  const setWidth = useCallback(
    (width: number) => setState((s) => (s.width === width ? s : { ...s, width })),
    []
  );
  const hide = useCallback(() => setState((s) => ({ ...s, open: false })), []);
  return useMemo(
    () => ({
      state,
      activeHref: activePanelHref(state),
      open,
      close,
      activate,
      update,
      setWidth,
      hide
    }),
    [state, open, close, activate, update, setWidth, hide]
  );
}

/**
 * The frame's width, held still while the sidebar opens or collapses. Resizing Paseo on every frame
 * of the animation makes it stutter, so it is resized once: straight to its wider size when the
 * sidebar collapses (the overflow is clipped), and only at the end when it opens.
 */
function useWidthHeldDuringSidebarMotion(container: HTMLElement | null): number | null {
  const { state, isMobile } = useSidebar();
  const [held, setHeld] = useState<number | null>(null);
  const previous = useRef(state);
  useLayoutEffect(() => {
    if (previous.current === state) return;
    previous.current = state;
    if (isMobile || !container) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // The sidebar has not moved yet, so this is the width before the change.
    const width = container.getBoundingClientRect().width;
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    setHeld(state === 'collapsed' ? width + SIDEBAR_COLLAPSE_REM * rem : width);
    const timer = setTimeout(() => setHeld(null), SIDEBAR_DURATION_MS + 40);
    return () => clearTimeout(timer);
  }, [state, isMobile, container]);
  return held;
}

/** The agent frame: loaded once, then only hidden while other pages are shown. */
export function AgentFrame({
  projects,
  agents
}: {
  projects: readonly { id: string }[];
  agents: boolean;
}) {
  const t = useT();
  const { setup, frameSrc, onAgents, frame, setFrame } = useAgentFrame();
  const { resolvedTheme } = useTheme();
  // The pages the side panel's + offers: the sidebar's, less Agents itself.
  const pages = useProjectPages(projects, agents).filter((page) => page.url !== '/agents');
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [observedWidth, setContainerWidth] = useState(0);
  const heldWidth = useWidthHeldDuringSidebarMotion(container);
  const containerWidth = heldWidth ?? observedWidth;
  useEffect(() => {
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setContainerWidth(entry.contentRect.width);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [container]);

  // Paseo focuses its message box as it loads, even while hidden, which would swallow DevOne's
  // keyboard shortcuts. A window blur is how focus moving into the frame shows up here.
  useEffect(() => {
    if (onAgents || !frame) return;
    const takeBack = () =>
      setTimeout(() => {
        if (document.activeElement === frame) frame.blur();
      });
    takeBack();
    window.addEventListener('blur', takeBack);
    return () => window.removeEventListener('blur', takeBack);
  }, [onAgents, frame]);
  if (!frameSrc) return null;
  // Desktop reloads the frame on a light/dark change, so the app can give Paseo the new colours.
  const key = setup.mode === 'desktop' ? `${frameSrc} ${resolvedTheme}` : frameSrc;
  return (
    // `invisible`, not `hidden`: the frame keeps its size, so Paseo doesn't re-lay itself out.
    <div
      ref={setContainer}
      className={cn(
        'bg-background absolute inset-x-0 top-(--titlebar-height) bottom-0 z-10 flex overflow-hidden',
        !onAgents && 'invisible'
      )}
      inert={!onAgents}
    >
      <div
        className='flex h-full min-w-0 flex-1'
        style={heldWidth ? { flex: 'none', width: heldWidth } : undefined}
      >
        <div className='min-w-0 flex-1'>
          {/* Paseo needs its full application capabilities. */}
          {/* oxlint-disable-next-line jsx-a11y/iframe-has-title, react/iframe-missing-sandbox */}
          <iframe
            ref={setFrame}
            key={key}
            className='block h-full w-full border-0'
            title={t('agents.frameTitle')}
            src={frameSrc}
            allow='clipboard-read; clipboard-write; microphone; local-network-access; loopback-network'
          />
        </div>
        {containerWidth > 0 && <AgentSidePanel pages={pages} containerWidth={containerWidth} />}
      </div>
    </div>
  );
}
