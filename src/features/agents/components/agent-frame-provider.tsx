'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useSelectedLayoutSegment, useRouter } from 'next/navigation';
import { useRegisterActions } from 'kbar';
import { useTheme } from 'next-themes';
import { useT } from '@/i18n/client';
import { cn } from '@/lib/utils';
import { agentsAvailable, type AgentsSetup } from '@/features/agents/agents-setup';
import { PASEO_OPEN_HISTORY } from '@/features/agents/bridge';
import { probePaseo } from '@/features/agents/probe';
import { NO_CHATS, usePaseoBridge, type PaseoBridge } from '@/features/agents/use-paseo-bridge';

// Only remembers that a device was added; Paseo's page keeps the devices themselves.
const WEB_DEVICE_STORAGE_KEY = 'devone-paseo-device';
const AGENTS_ROUTE = '/agents';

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
}

const noop = () => {};

const Context = createContext<AgentFrameValue>({
  setup: { mode: 'none' },
  agentsAvailable: false,
  frameSrc: null,
  status: 'none',
  onAgents: false,
  bridge: { ...NO_CHATS, open: noop },
  goOpen: noop,
  remoteAccess: noop,
  addWebDevice: noop,
  showWebDevices: noop,
  frame: null,
  setFrame: noop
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

  const mode = setup.mode;
  const address = setup.mode === 'desktop' ? setup.address : null;
  const webUrl = setup.mode === 'web' ? setup.webUrl : null;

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
        setFrame
      }}
    >
      {children}
    </Context.Provider>
  );
}

/** The agent frame: loaded once, then only hidden while other pages are shown. */
export function AgentFrame() {
  const t = useT();
  const { setup, frameSrc, onAgents, frame, setFrame } = useAgentFrame();
  const { resolvedTheme } = useTheme();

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
      className={cn(
        'bg-background absolute inset-x-0 top-(--titlebar-height) bottom-0 z-10',
        !onAgents && 'invisible'
      )}
      inert={!onAgents}
    >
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
  );
}
