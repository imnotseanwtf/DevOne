import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { router, usePathname } from "expo-router";
import { isWeb } from "@/constants/platform";
import { useHostRuntimeConnectionStatuses, useHosts } from "@/runtime/host-runtime";
import { useSessionStore } from "@/stores/session-store";
import { useSidebarWorkspacesList } from "@/hooks/use-sidebar-workspaces-list";
import { navigateToAgent } from "@/utils/navigate-to-agent";
import {
  buildNewWorkspaceRoute,
  buildOpenProjectRoute,
  buildSchedulesRoute,
  buildSessionsRoute,
  buildSettingsRoute,
} from "@/utils/host-routes";
import {
  ALLOWED_PARENTS_FILE,
  ALLOWED_PARENTS_STORAGE_KEY,
  MAX_CHATS,
  OPEN_ADD_PROJECT,
  OPEN_HISTORY,
  OPEN_NEW,
  OPEN_SCHEDULES,
  OPEN_SETTINGS,
  frameStateMessage,
  isAllowedOrigin,
  newChatRepositoryKeys,
  parseAllowedParents,
  parseParentMessage,
  type FrameStateMessage,
} from "./protocol";
import { agentToChat, parseChatKey, workspaceRepositoryKey } from "./build-chats";
import { activeChatKey } from "./routes";
import type { BridgeChat } from "./protocol";

export interface EmbeddedBridgeState {
  /** True once an allowed parent has said hello. */
  embedded: boolean;
  /** Origin we answer (exact), or null. */
  parentOrigin: string | null;
}

const EmbeddedBridgeContext = createContext<EmbeddedBridgeState>({
  embedded: false,
  parentOrigin: null,
});

export function useEmbeddedBridge(): EmbeddedBridgeState {
  return useContext(EmbeddedBridgeContext);
}

export function useIsEmbedded(): boolean {
  return useEmbeddedBridge().embedded;
}

/** Read allowed parent origins from localStorage. Web only. */
function readStoredParents(): string[] {
  if (!isWeb || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ALLOWED_PARENTS_STORAGE_KEY);
    if (!raw) return [];
    return parseAllowedParents(JSON.parse(raw));
  } catch {
    return [];
  }
}

/** Read `devone.json` next to the web page. Web only. */
async function readDevoneJsonParents(): Promise<string[]> {
  if (!isWeb || typeof window === "undefined" || typeof fetch !== "function") return [];
  try {
    // From the site root: the page may have been opened on a deep route.
    const url = new URL(`/${ALLOWED_PARENTS_FILE}`, window.location.origin).toString();
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return [];
    return parseAllowedParents(await response.json());
  } catch {
    return [];
  }
}

function compareIsoDesc(a: string, b: string): number {
  if (a < b) return 1;
  if (a > b) return -1;
  return 0;
}

function useConnected(): boolean {
  const hosts = useHosts();
  const serverIds = useMemo(() => hosts.map((host) => host.serverId), [hosts]);
  const statuses = useHostRuntimeConnectionStatuses(serverIds);
  return [...statuses.values()].includes("online");
}

/** The new-chat page for the first Paseo project with a workspace on one of these remotes. */
function newChatInRepository(keys: readonly string[]) {
  const wanted = new Set(keys);
  for (const [serverId, session] of Object.entries(useSessionStore.getState().sessions)) {
    for (const workspace of session.workspaces.values()) {
      const key = workspaceRepositoryKey(workspace);
      if (key && wanted.has(key)) {
        return buildNewWorkspaceRoute({ serverId, projectId: workspace.projectId });
      }
    }
  }
  return buildNewWorkspaceRoute();
}

function useChats(): BridgeChat[] {
  const sessions = useSessionStore((s) => s.sessions);
  // `useSidebarWorkspacesList` keeps directory demand on so workspaces/branches are fresh.
  useSidebarWorkspacesList({ enabled: isWeb });
  return useMemo(() => {
    if (!isWeb) return [];
    const out: BridgeChat[] = [];
    for (const session of Object.values(sessions)) {
      for (const agent of session.agents.values()) {
        if (agent.background || agent.archivedAt) continue;
        const workspace = agent.workspaceId
          ? (session.workspaces.get(agent.workspaceId) ?? null)
          : null;
        out.push(agentToChat(agent, workspace));
      }
    }
    out.sort((a, b) => compareIsoDesc(a.updatedAt, b.updatedAt));
    return out.slice(0, MAX_CHATS);
  }, [sessions]);
}

export function EmbeddedBridgeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<EmbeddedBridgeState>({ embedded: false, parentOrigin: null });
  const [allowedParents, setAllowedParents] = useState<string[]>([]);
  const pathname = usePathname();
  const parentOriginRef = useRef<string | null>(null);

  const connected = useConnected();
  const chats = useChats();
  const activeKey = useSessionStore((s) =>
    activeChatKey(pathname, (serverId) => s.sessions[serverId]?.focusedAgentId),
  );

  const stateRef = useRef<{ connected: boolean; activeKey: string | null; chats: BridgeChat[] }>({
    connected,
    activeKey,
    chats,
  });
  stateRef.current = { connected, activeKey, chats };

  const lastSentRef = useRef("");

  const postToParent = useCallback((message: FrameStateMessage, origin: string) => {
    if (!isWeb || typeof window === "undefined") return;
    if (window.parent === window) return; // not embedded
    lastSentRef.current = JSON.stringify(message);
    window.parent.postMessage(message, origin);
  }, []);

  const publish = useCallback(() => {
    const origin = parentOriginRef.current;
    if (origin === null) return;
    // The session store changes on every streamed message; send only real changes.
    const message = frameStateMessage(stateRef.current);
    if (JSON.stringify(message) !== lastSentRef.current) postToParent(message, origin);
  }, [postToParent]);

  const handleOpen = useCallback((target: string) => {
    const routes: Record<string, () => string> = {
      [OPEN_NEW]: buildNewWorkspaceRoute,
      [OPEN_ADD_PROJECT]: buildOpenProjectRoute,
      [OPEN_SCHEDULES]: buildSchedulesRoute,
      [OPEN_SETTINGS]: buildSettingsRoute,
      [OPEN_HISTORY]: buildSessionsRoute,
    };
    if (Object.hasOwn(routes, target)) {
      router.push(routes[target]!() as never);
      return;
    }
    const repositoryKeys = newChatRepositoryKeys(target);
    if (repositoryKeys) {
      router.push(newChatInRepository(repositoryKeys) as never);
      return;
    }
    const parsed = parseChatKey(target);
    if (parsed) navigateToAgent(parsed);
  }, []);

  // Load allowed parents (storage + devone.json).
  useEffect(() => {
    if (!isWeb) return;
    let cancelled = false;
    const stored = readStoredParents();
    void readDevoneJsonParents().then((fromFile) => {
      if (cancelled) return undefined;
      setAllowedParents([...new Set([...stored, ...fromFile])]);
      return undefined;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Listen for parent messages. Answer only `window.parent`, only from an allowed origin,
  // post only to that exact origin. Never `*`.
  useEffect(() => {
    if (!isWeb || typeof window === "undefined") return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      if (window.parent === window) return; // not framed
      if (!isAllowedOrigin(event.origin, allowedParents)) return;
      const message = parseParentMessage(event.data, event.origin, allowedParents);
      if (!message) return;
      if (message.type === "hello") {
        parentOriginRef.current = event.origin;
        setState({ embedded: true, parentOrigin: event.origin });
        postToParent(frameStateMessage(stateRef.current), event.origin);
        return;
      }
      // `open` only once embedded and from the same allowed parent we answer.
      if (parentOriginRef.current !== event.origin) return;
      handleOpen(message.target);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [allowedParents, handleOpen, postToParent]);

  // Republish on change.
  useEffect(() => {
    publish();
  }, [publish, connected, activeKey, chats, state.embedded]);

  return <EmbeddedBridgeContext.Provider value={state}>{children}</EmbeddedBridgeContext.Provider>;
}
