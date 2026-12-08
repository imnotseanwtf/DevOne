/**
 * DevOne ⇄ Paseo frame bridge, frame side. Web only; embedded mode turns on only after an
 * allowed parent posts `{ source: "devone", type: "hello" }`.
 *
 * Trust: answer only `window.parent`, only from an allowed origin, post only to that exact
 * origin, never `"*"`. Opened directly, or framed by anyone else, Paseo behaves as normal
 * and sends nothing.
 */

export const PARENT_SOURCE = "devone";
export const FRAME_SOURCE = "paseo";

export const OPEN_NEW = "new";
export const OPEN_ADD_PROJECT = "add-project";
export const OPEN_SCHEDULES = "schedules";
export const OPEN_SETTINGS = "settings";
export const OPEN_HISTORY = "history";

export const CHAT_STATUSES = ["needs-input", "working", "done", "idle"] as const;
export type ChatStatus = (typeof CHAT_STATUSES)[number];

export const MAX_CHATS = 50;

/** localStorage key (under the `@paseo:` namespace) holding `{ parents: string[] }`. */
export const ALLOWED_PARENTS_STORAGE_KEY = "@paseo:embedded-parents";

/** JSON file next to the web page listing allowed parent origins. */
export const ALLOWED_PARENTS_FILE = "devone.json";

export interface BridgeChat {
  key: string;
  title: string;
  project: string;
  branch: string;
  provider: string;
  /** `remote:host/owner/repo`, only for a chat in a repository with a Git remote. */
  repo?: string;
  status: ChatStatus;
  /** ISO 8601. */
  updatedAt: string;
}

export interface ParentHelloMessage {
  source: typeof PARENT_SOURCE;
  type: "hello";
}

export interface ParentOpenMessage {
  source: typeof PARENT_SOURCE;
  type: "open";
  target: string;
}

export type ParentMessage = ParentHelloMessage | ParentOpenMessage;

export interface FrameStateMessage {
  source: typeof FRAME_SOURCE;
  type: "state";
  connected: boolean;
  activeKey: string | null;
  chats: BridgeChat[];
}

export type OpenTarget = string;

/** Serialized origin, lowercase scheme+host, no trailing slash, no `*`/`null`, http(s) only. */
export function normalizeOrigin(origin: string): string | null {
  if (typeof origin !== "string") return null;
  const trimmed = origin.trim();
  if (!trimmed || trimmed === "*" || trimmed === "null") return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname) return null;
    return url.origin.toLowerCase();
  } catch {
    return null;
  }
}

/** Exact-origin match after {@link normalizeOrigin}. `*` never matches. */
export function isAllowedOrigin(origin: string, allowedOrigins: readonly string[]): boolean {
  const candidate = normalizeOrigin(origin);
  if (!candidate) return false;
  return allowedOrigins.some((allowed) => normalizeOrigin(allowed) === candidate);
}

/** Validate `{ parents: string[] }`, returning cleaned origins. Never throws. */
export function parseAllowedParents(data: unknown): string[] {
  if (typeof data !== "object" || data === null) return [];
  const parents = (data as { parents?: unknown }).parents;
  if (!Array.isArray(parents)) return [];
  const out: string[] = [];
  for (const entry of parents) {
    if (typeof entry !== "string") continue;
    const origin = normalizeOrigin(entry);
    if (origin && !out.includes(origin)) out.push(origin);
  }
  return out;
}

/** Validate a message from `window.parent`. Returns null; never throws. */
export function parseParentMessage(
  data: unknown,
  origin: string,
  allowedOrigins: readonly string[],
): ParentMessage | null {
  if (typeof data !== "object" || data === null) return null;
  if (!isAllowedOrigin(origin, allowedOrigins)) return null;
  const message = data as Record<string, unknown>;
  if (message.source !== PARENT_SOURCE) return null;
  if (message.type === "hello") return { source: PARENT_SOURCE, type: "hello" };
  if (message.type === "open") {
    if (typeof message.target !== "string" || message.target.trim().length === 0) return null;
    if (message.target.length > 2048) return null;
    return { source: PARENT_SOURCE, type: "open", target: message.target };
  }
  return null;
}

/**
 * `new:<keys>` asks for a new chat in the project whose workspace remote matches one of the
 * space-separated repository keys. Returns the keys, or null for any other target.
 */
export function newChatRepositoryKeys(target: string): string[] | null {
  if (!target.startsWith(`${OPEN_NEW}:`)) return null;
  return target
    .slice(OPEN_NEW.length + 1)
    .split(" ")
    .map((key) => key.trim().toLowerCase())
    .filter(Boolean);
}

export function isOpenTarget(target: string): boolean {
  return typeof target === "string" && target.trim().length > 0;
}

export function frameStateMessage(input: {
  connected: boolean;
  activeKey: string | null;
  chats: readonly BridgeChat[];
}): FrameStateMessage {
  return {
    source: FRAME_SOURCE,
    type: "state",
    connected: input.connected,
    activeKey: input.activeKey,
    chats: input.chats.slice(0, MAX_CHATS),
  };
}
