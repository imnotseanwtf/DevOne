/**
 * DevOne ⇄ Paseo frame bridge. Pure functions; no DOM, no React.
 *
 * DevOne (parent) → frame: `{ source: 'devone', type: 'hello' }`,
 * `{ source: 'devone', type: 'appearance', appearance }` (DevOne's colours and fonts, which Paseo
 * uses instead of its own; {@link PaseoAppearance}) and `{ source: 'devone', type: 'open', target }`, where `target` is a chat key from the
 * list or `'new'`, `'add-project'`, `'schedules'`, `'settings'`, `'history'`. `'new:<keys>'`
 * starts the chat in the workspace whose remote matches one of the space-separated
 * {@link repositoryKey}s, falling back to a plain new chat.
 *
 * Frame (Paseo) → DevOne: `{ source: 'paseo', type: 'state', connected, activeKey, chats, usage? }`,
 * each chat `{ key, title, project, branch, provider, status, updatedAt }`, sent on hello
 * and on change, capped at {@link MAX_CHATS}. `usage` lists each agent login's limits
 * ({@link PaseoUsage}); it is absent when Paseo doesn't report usage. `'usage'` as an `open`
 * target shows Paseo's Usage dialog.
 */

export const DEVONE_SOURCE = 'devone';
export const PASEO_SOURCE = 'paseo';

/** Targets for `open` that are not a chat key. */
export const PASEO_OPEN_NEW = 'new';
/** `new-folder:<path>`: a new chat in the Paseo project whose folder is `path`. */
export const PASEO_OPEN_NEW_IN_FOLDER = 'new-folder';
export const PASEO_OPEN_ADD_PROJECT = 'add-project';
export const PASEO_OPEN_SCHEDULES = 'schedules';
export const PASEO_OPEN_SETTINGS = 'settings';
export const PASEO_OPEN_HISTORY = 'history';
export const PASEO_OPEN_USAGE = 'usage';

export const PASEO_OPEN_SPECIAL_TARGETS = [
  PASEO_OPEN_NEW,
  PASEO_OPEN_ADD_PROJECT,
  PASEO_OPEN_SCHEDULES,
  PASEO_OPEN_SETTINGS,
  PASEO_OPEN_HISTORY,
  PASEO_OPEN_USAGE
] as const;

export const PASEO_CHAT_STATUSES = ['needs-input', 'working', 'done', 'idle'] as const;
export type PaseoChatStatus = (typeof PASEO_CHAT_STATUSES)[number];

export interface PaseoChat {
  key: string;
  title: string;
  project: string;
  branch: string;
  provider: string;
  /** Paseo's key for the chat's Git remote, `remote:host/owner/repo`; absent without one. */
  repo?: string;
  /** The Paseo project's folder on its computer; DevOne projects can attach it. */
  folder?: string;
  status: PaseoChatStatus;
  /** ISO 8601 timestamp. */
  updatedAt: string;
}

export interface PaseoUsageWindow {
  /** "Session", "Weekly", … */
  label: string;
  /** 0-100, or null when the provider gives no percent. */
  usedPct: number | null;
  /** ISO 8601. */
  resetsAt: string | null;
}

/** One agent login's limits: Claude for you@example.com on Max, with its Session and Weekly use. */
export interface PaseoUsage {
  id: string;
  source: string;
  account: string | null;
  plan: string | null;
  /** `signed-out`: the login expired or was rejected. `error`: the last read failed. */
  status: 'ok' | 'signed-out' | 'error';
  message?: string;
  windows: PaseoUsageWindow[];
  /** ISO 8601 of the last successful read. */
  updatedAt: string | null;
}

export const MAX_USAGE = 12;
export const MAX_USAGE_WINDOWS = 4;
const USAGE_STATUSES = ['ok', 'signed-out', 'error'] as const;

export type PaseoOpenTarget = string;

export interface DevOneHelloMessage {
  source: typeof DEVONE_SOURCE;
  type: 'hello';
}

export interface DevOneOpenMessage {
  source: typeof DEVONE_SOURCE;
  type: 'open';
  target: PaseoOpenTarget;
}

/** Archive a chat, as Paseo's own list does: it leaves the list and stays in History. */
export interface DevOneArchiveMessage {
  source: typeof DEVONE_SOURCE;
  type: 'archive';
  key: string;
}

/** DevOne's theme, in the colour names of a Paseo theme plugin, as hex. */
export interface PaseoAppearanceColors {
  background: string;
  foreground: string;
  raised: string;
  control: string;
  border: string;
  accent: string;
  mutedForeground: string;
  ring: string;
  sidebar: string;
  sidebarSelected: string;
}

/** A font file DevOne serves; Paseo accepts only files from DevOne's own origin. */
export interface PaseoFontFace {
  family: string;
  src: string;
  weight: string;
  style: string;
  unicodeRange?: string;
}

export interface PaseoAppearance {
  mode: 'light' | 'dark';
  colors: PaseoAppearanceColors;
  fonts: { ui: string; mono: string; faces: PaseoFontFace[] };
}

export interface DevOneAppearanceMessage {
  source: typeof DEVONE_SOURCE;
  type: 'appearance';
  appearance: PaseoAppearance;
}

/** What the desktop app can do for Paseo, for workspaces on host `serverId` (this computer). */
export interface PaseoHostCapabilities {
  serverId: string;
  editors: boolean;
  pickDirectory: boolean;
}

export interface DevOneCapabilitiesMessage {
  source: typeof DEVONE_SOURCE;
  type: 'capabilities';
  capabilities: PaseoHostCapabilities | null;
}

export interface DevOneResponseMessage {
  source: typeof DEVONE_SOURCE;
  type: 'response';
  id: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}

export type DevOneToPaseoMessage =
  | DevOneHelloMessage
  | DevOneOpenMessage
  | DevOneAppearanceMessage
  | DevOneCapabilitiesMessage
  | DevOneResponseMessage;

export const PASEO_HOST_METHODS = ['editors.list', 'editors.open', 'pick-directory'] as const;
export type PaseoHostMethod = (typeof PASEO_HOST_METHODS)[number];

/** Paseo asking the desktop app to list editors, open one, or show a folder picker. */
export interface PaseoRequestMessage {
  source: typeof PASEO_SOURCE;
  type: 'request';
  id: string;
  method: PaseoHostMethod;
  params: unknown;
}

export function capabilitiesMessage(
  capabilities: PaseoHostCapabilities | null
): DevOneCapabilitiesMessage {
  return { source: DEVONE_SOURCE, type: 'capabilities', capabilities };
}

export function responseMessage(
  id: string,
  outcome: { ok: true; result: unknown } | { ok: false; error: string }
): DevOneResponseMessage {
  return { source: DEVONE_SOURCE, type: 'response', id, ...outcome };
}

/** Validate a `request` from the frame (same checks as {@link parseFrameMessage}). */
export function parseFrameRequest(
  event: FrameMessageEvent,
  frame: FrameIdentity
): PaseoRequestMessage | null {
  if (!isFromFrame(event, frame)) return null;
  const data = event.data;
  if (typeof data !== 'object' || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message.source !== PASEO_SOURCE || message.type !== 'request') return null;
  if (!isNonEmptyString(message.id, 64)) return null;
  const method = message.method;
  if (!PASEO_HOST_METHODS.some((known) => known === method)) return null;
  return {
    source: PASEO_SOURCE,
    type: 'request',
    id: message.id,
    method: method as PaseoHostMethod,
    params: message.params
  };
}

/** `{ source: 'devone', type: 'appearance', appearance }`. */
export function appearanceMessage(appearance: PaseoAppearance): DevOneAppearanceMessage {
  return { source: DEVONE_SOURCE, type: 'appearance', appearance };
}

export interface PaseoStateMessage {
  source: typeof PASEO_SOURCE;
  type: 'state';
  connected: boolean;
  activeKey: string | null;
  chats: PaseoChat[];
  /** Null when Paseo doesn't report usage (usage off, an older Paseo, or a malformed list). */
  usage: PaseoUsage[] | null;
}

/** Maximum number of chats in one `state` message. */
export const MAX_CHATS = 50;

/** How long ago, as short as the sidebar needs: "5m", "3h", "2d". */
export function chatAge(updatedAt: string, now: number): string {
  const minutes = Math.max(1, Math.floor((now - Date.parse(updatedAt)) / 60000) || 1);
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / (60 * 24))}d`;
}

/**
 * `host/owner/repo` in lower case, from a repository's web address or Paseo's `remote:` project
 * key, so the two can be compared. Null for anything else. Ports and `.git` are ignored.
 */
export function repositoryKey(value: string): string | null {
  const address = value.startsWith('remote:')
    ? `https://${value.slice('remote:'.length).split('#')[0]}`
    : value;
  if (!/^https?:\/\//i.test(address)) return null;
  try {
    const { hostname, pathname } = new URL(address);
    const path = pathname.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
    return path ? `${hostname}/${path}`.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** A new chat in the project's repository when it has one, else a plain new chat. */
export function newChatTarget(webUrls: readonly string[], folders: readonly string[] = []): string {
  // A folder attached by hand is the person's own choice, so it goes first.
  if (folders[0]) return `${PASEO_OPEN_NEW_IN_FOLDER}:${folders[0]}`;
  const keys = [...new Set(webUrls.map(repositoryKey).filter(Boolean))];
  return keys.length > 0 ? `${PASEO_OPEN_NEW}:${keys.join(' ')}` : PASEO_OPEN_NEW;
}

/**
 * A project's chats: those in one of its repositories or in a folder attached to it. A chat moved
 * by hand belongs to the project it was moved to and no other.
 */
export function chatsInProject(
  chats: readonly PaseoChat[],
  webUrls: readonly string[],
  folders: readonly string[],
  /** Chats moved by hand (`{ [chatKey]: projectId }`) and the project being shown. */
  moved: { chats: Readonly<Record<string, string>>; projectId: string } | null = null
): PaseoChat[] {
  const inRepository = new Set(chatsInRepositories(chats, webUrls).map((chat) => chat.key));
  const attached = new Set(folders);
  return chats.filter((chat) => {
    const movedTo = moved && Object.hasOwn(moved.chats, chat.key) ? moved.chats[chat.key] : null;
    if (movedTo) return movedTo === moved!.projectId;
    return inRepository.has(chat.key) || (chat.folder !== undefined && attached.has(chat.folder));
  });
}

/** The chats working in one of a project's repositories. */
export function chatsInRepositories(
  chats: readonly PaseoChat[],
  webUrls: readonly string[]
): PaseoChat[] {
  const wanted = new Set(webUrls.map(repositoryKey).filter(Boolean));
  return chats.filter((chat) => chat.repo && wanted.has(repositoryKey(chat.repo)));
}

/** `{ source: 'devone', type: 'hello' }`. */
export function helloMessage(): DevOneHelloMessage {
  return { source: DEVONE_SOURCE, type: 'hello' };
}

/** `{ source: 'devone', type: 'open', target }`, or null for an invalid target. */
export function openMessage(target: unknown): DevOneOpenMessage | null {
  if (!isPaseoOpenTarget(target)) return null;
  return { source: DEVONE_SOURCE, type: 'open', target };
}

/** `{ source: 'devone', type: 'archive', key }` for a chat key (`serverId:agentId`). */
export function archiveMessage(key: unknown): DevOneArchiveMessage | null {
  if (!isPaseoOpenTarget(key)) return null;
  const at = key.indexOf(':');
  if (at <= 0 || at >= key.length - 1) return null;
  return { source: DEVONE_SOURCE, type: 'archive', key };
}

/** A chat key, or one of {@link PASEO_OPEN_SPECIAL_TARGETS}. */
export function isPaseoOpenTarget(target: unknown): target is PaseoOpenTarget {
  return typeof target === 'string' && target.trim().length > 0 && target.length <= 2048;
}

/** One of {@link PASEO_OPEN_SPECIAL_TARGETS}, or a key from `chats`. */
export function isKnownOpenTarget(target: unknown, chats: readonly PaseoChat[]): boolean {
  if (!isPaseoOpenTarget(target)) return false;
  if ((PASEO_OPEN_SPECIAL_TARGETS as readonly string[]).includes(target)) return true;
  return chats.some((chat) => chat.key === target);
}

/**
 * Exact-origin match. `origin` is a serialized origin (`scheme://host[:port]`); `'*'` and
 * `'null'` never match. Compared after {@link normalizeOrigin}.
 */
export function isAllowedOrigin(origin: string, allowedOrigins: readonly string[]): boolean {
  const candidate = normalizeOrigin(origin);
  if (!candidate) return false;
  return allowedOrigins.some((allowed) => normalizeOrigin(allowed) === candidate);
}

/** Serialized origin, lowercase scheme+host, no trailing slash, no `'*'`, or null. */
export function normalizeOrigin(origin: string): string | null {
  if (typeof origin !== 'string') return null;
  const trimmed = origin.trim();
  if (!trimmed || trimmed === '*' || trimmed === 'null') return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname) return null;
    return url.origin.toLowerCase();
  } catch {
    return null;
  }
}

/** A minimal `MessageEvent` shape, kept pure for tests. */
export interface FrameMessageEvent {
  origin: string;
  /** `event.source`; must be the frame's `contentWindow`. */
  source: unknown;
  data: unknown;
}

/** The frame a DevOne page listens to. */
export interface FrameIdentity {
  /** `frame.contentWindow`. */
  source: unknown;
  /** The frame's origin. */
  origin: string;
}

/**
 * Validate a message received by DevOne from its frame. Rejects a bad origin, a `source`
 * that isn't the frame, and any malformed payload. Returns null; never throws.
 */
export function parseFrameMessage(
  event: FrameMessageEvent,
  frame: FrameIdentity
): PaseoStateMessage | null {
  if (!isFromFrame(event, frame)) return null;
  return parsePaseoStateMessage(event.data);
}

/** The message comes from the frame itself, from the frame's exact origin. */
function isFromFrame(event: FrameMessageEvent, frame: FrameIdentity): boolean {
  if (event == null || frame == null) return false;
  if (event.source == null || event.source !== frame.source) return false;
  const frameOrigin = normalizeOrigin(frame.origin);
  if (!frameOrigin) return false;
  return normalizeOrigin(event.origin) === frameOrigin;
}

/** Validate a `PaseoStateMessage` payload. Returns null; never throws. */
export function parsePaseoStateMessage(data: unknown): PaseoStateMessage | null {
  if (typeof data !== 'object' || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message.source !== PASEO_SOURCE) return null;
  if (message.type !== 'state') return null;
  if (typeof message.connected !== 'boolean') return null;
  const activeKey = message.activeKey;
  if (activeKey !== null && typeof activeKey !== 'string') return null;
  if (typeof activeKey === 'string' && activeKey.length > 2048) return null;
  if (!Array.isArray(message.chats)) return null;
  const chats: PaseoChat[] = [];
  for (const raw of message.chats.slice(0, MAX_CHATS)) {
    if (!isPaseoChat(raw)) return null;
    chats.push(raw);
  }
  return {
    source: PASEO_SOURCE,
    type: 'state',
    connected: message.connected,
    activeKey: activeKey ?? null,
    chats,
    usage: parseUsage(message.usage)
  };
}

/** The `usage` list, or null when absent or malformed: a bad list never hides the chats. */
export function parseUsage(value: unknown): PaseoUsage[] | null {
  if (!Array.isArray(value)) return null;
  const usage: PaseoUsage[] = [];
  for (const raw of value.slice(0, MAX_USAGE)) {
    if (!isPaseoUsage(raw)) return null;
    usage.push({
      id: raw.id,
      source: raw.source,
      account: raw.account,
      plan: raw.plan,
      status: raw.status,
      ...(raw.message === undefined ? {} : { message: raw.message.slice(0, 500) }),
      windows: raw.windows.slice(0, MAX_USAGE_WINDOWS).map((window) => ({
        label: window.label,
        usedPct: window.usedPct,
        resetsAt: window.resetsAt
      })),
      updatedAt: raw.updatedAt
    });
  }
  return usage;
}

function isPaseoUsage(value: unknown): value is PaseoUsage {
  if (typeof value !== 'object' || value === null) return false;
  const usage = value as Record<string, unknown>;
  return (
    isNonEmptyString(usage.id, 512) &&
    isNonEmptyString(usage.source, 200) &&
    isNullableString(usage.account, 320) &&
    isNullableString(usage.plan, 200) &&
    typeof usage.status === 'string' &&
    (USAGE_STATUSES as readonly string[]).includes(usage.status) &&
    (usage.message === undefined || isString(usage.message)) &&
    Array.isArray(usage.windows) &&
    usage.windows.every(isUsageWindow) &&
    (usage.updatedAt === null || isIsoTimestamp(usage.updatedAt))
  );
}

function isUsageWindow(value: unknown): value is PaseoUsageWindow {
  if (typeof value !== 'object' || value === null) return false;
  const window = value as Record<string, unknown>;
  return (
    isNonEmptyString(window.label, 200) &&
    (window.usedPct === null ||
      (typeof window.usedPct === 'number' && window.usedPct >= 0 && window.usedPct <= 100)) &&
    (window.resetsAt === null || isIsoTimestamp(window.resetsAt))
  );
}

function isNullableString(value: unknown, max: number): value is string | null {
  return value === null || (typeof value === 'string' && value.length <= max);
}

/** Validate one chat entry. */
export function isPaseoChat(value: unknown): value is PaseoChat {
  if (typeof value !== 'object' || value === null) return false;
  const chat = value as Record<string, unknown>;
  return (
    isNonEmptyString(chat.key, 2048) &&
    isString(chat.title) &&
    isString(chat.project) &&
    isString(chat.branch) &&
    isString(chat.provider) &&
    (chat.repo === undefined || isString(chat.repo)) &&
    (chat.folder === undefined || isNonEmptyString(chat.folder, 4096)) &&
    typeof chat.status === 'string' &&
    (PASEO_CHAT_STATUSES as readonly string[]).includes(chat.status) &&
    isIsoTimestamp(chat.updatedAt)
  );
}

/** Build a `state` message; caps `chats` at {@link MAX_CHATS}. */
export function paseoStateMessage(input: {
  connected: boolean;
  activeKey: string | null;
  chats: readonly PaseoChat[];
  usage?: readonly PaseoUsage[] | null;
}): PaseoStateMessage {
  return {
    source: PASEO_SOURCE,
    type: 'state',
    connected: input.connected,
    activeKey: input.activeKey,
    chats: input.chats.slice(0, MAX_CHATS),
    usage: input.usage ? input.usage.slice(0, MAX_USAGE) : null
  };
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNonEmptyString(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max;
}

function isIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64) return false;
  const time = Date.parse(value);
  return Number.isFinite(time);
}
