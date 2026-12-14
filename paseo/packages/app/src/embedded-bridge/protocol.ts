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
/** `new-folder:<path>`: a new chat in the project whose folder is `path`. */
export const OPEN_NEW_IN_FOLDER = "new-folder";
export const OPEN_ADD_PROJECT = "add-project";
export const OPEN_SCHEDULES = "schedules";
export const OPEN_SETTINGS = "settings";
export const OPEN_HISTORY = "history";
/** Opens Paseo's Usage dialog over the current page. */
export const OPEN_USAGE = "usage";

export const CHAT_STATUSES = ["needs-input", "working", "done", "idle"] as const;
export type ChatStatus = (typeof CHAT_STATUSES)[number];

export const MAX_CHATS = 50;
export const MAX_USAGE = 12;
export const MAX_USAGE_WINDOWS = 4;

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
  /** The project's folder on its host, for DevOne to attach to one of its projects. */
  folder?: string;
  status: ChatStatus;
  /** ISO 8601. */
  updatedAt: string;
}

export interface BridgeUsageWindow {
  /** "Session", "Weekly", ... */
  label: string;
  /** 0-100, rounded; null when the provider gives no percent. */
  usedPct: number | null;
  /** ISO 8601. */
  resetsAt: string | null;
}

/** One usage source and the account it reads, e.g. Claude for you@example.com on Max. */
export interface BridgeUsage {
  id: string;
  source: string;
  account: string | null;
  plan: string | null;
  /** `signed-out`: the login expired or was rejected. `error`: the last read failed. */
  status: "ok" | "signed-out" | "error";
  message?: string;
  /** The last successful values, kept through a failed refresh. */
  windows: BridgeUsageWindow[];
  /** ISO 8601 of the last successful read. */
  updatedAt: string | null;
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

/** Archive a chat (`${serverId}:${agentId}`), as Paseo's own list does. */
export interface ParentArchiveMessage {
  source: typeof PARENT_SOURCE;
  type: "archive";
  key: string;
}

/** The parent's theme colours, as hex, in the shape a theme plugin gives them. */
export interface BridgeAppearanceColors {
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

/** A font file the parent serves, loaded so its font stacks render the same here. */
export interface BridgeFontFace {
  family: string;
  /** Absolute http(s) URL on the parent's origin. */
  src: string;
  weight: string;
  style: string;
  unicodeRange?: string;
}

/** The parent's look: Paseo uses it instead of its own theme and font settings. */
export interface BridgeAppearance {
  mode: "light" | "dark";
  colors: BridgeAppearanceColors;
  fonts: { ui: string; mono: string; faces: BridgeFontFace[] };
}

export interface ParentAppearanceMessage {
  source: typeof PARENT_SOURCE;
  type: "appearance";
  appearance: BridgeAppearance;
}

/** What DevOne's desktop app does for workspaces on host `serverId`, the computer it runs on. */
export interface BridgeHostCapabilities {
  serverId: string;
  editors: boolean;
  pickDirectory: boolean;
}

export interface ParentCapabilitiesMessage {
  source: typeof PARENT_SOURCE;
  type: "capabilities";
  capabilities: BridgeHostCapabilities | null;
}

export interface ParentResponseMessage {
  source: typeof PARENT_SOURCE;
  type: "response";
  id: string;
  ok: boolean;
  result: unknown;
  error: string | null;
}

export type ParentMessage =
  | ParentHelloMessage
  | ParentOpenMessage
  | ParentArchiveMessage
  | ParentAppearanceMessage
  | ParentCapabilitiesMessage
  | ParentResponseMessage;

export const HOST_METHODS = ["editors.list", "editors.open", "pick-directory"] as const;
export type HostMethod = (typeof HOST_METHODS)[number];

/** A request to DevOne's desktop app; answered by a `response` with the same id. */
export interface FrameRequestMessage {
  source: typeof FRAME_SOURCE;
  type: "request";
  id: string;
  method: HostMethod;
  params: unknown;
}

export const MAX_FONT_FACES = 48;
const COLOR_KEYS = [
  "background",
  "foreground",
  "raised",
  "control",
  "border",
  "accent",
  "mutedForeground",
  "ring",
  "sidebar",
  "sidebarSelected",
] as const satisfies readonly (keyof BridgeAppearanceColors)[];
const HEX_COLOR = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
// A font stack or family name; nothing that could close a CSS declaration or rule.
const FONT_STACK = /^[^;{}<>\\]{1,400}$/;
const FONT_DESCRIPTOR = /^[a-zA-Z0-9 .%+,-]{1,100}$/;

export interface FrameStateMessage {
  source: typeof FRAME_SOURCE;
  type: "state";
  connected: boolean;
  activeKey: string | null;
  chats: BridgeChat[];
  /** Absent when the host doesn't report usage or usage is off. */
  usage?: BridgeUsage[];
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
  if (message.type === "appearance") {
    const appearance = parseAppearance(message.appearance, origin);
    return appearance ? { source: PARENT_SOURCE, type: "appearance", appearance } : null;
  }
  if (message.type === "capabilities") {
    if (message.capabilities === null) {
      return { source: PARENT_SOURCE, type: "capabilities", capabilities: null };
    }
    const capabilities = parseCapabilities(message.capabilities);
    return capabilities ? { source: PARENT_SOURCE, type: "capabilities", capabilities } : null;
  }
  if (message.type === "response") return parseResponse(message);
  if (message.type === "archive") return parseArchive(message.key);
  if (message.type === "open") {
    if (typeof message.target !== "string" || message.target.trim().length === 0) return null;
    if (message.target.length > 2048) return null;
    return { source: PARENT_SOURCE, type: "open", target: message.target };
  }
  return null;
}

/** An archive names one chat by its `serverId:agentId` key. */
function parseArchive(key: unknown): ParentArchiveMessage | null {
  if (typeof key !== "string" || key.length > 2048) return null;
  const at = key.indexOf(":");
  if (at <= 0 || at >= key.length - 1) return null;
  return { source: PARENT_SOURCE, type: "archive", key };
}

/**
 * Validate an appearance. Font files must come from the parent's own origin. Returns null for
 * anything malformed; never throws.
 */
export function parseAppearance(data: unknown, parentOrigin: string): BridgeAppearance | null {
  if (typeof data !== "object" || data === null) return null;
  const input = data as Record<string, unknown>;
  if (input.mode !== "light" && input.mode !== "dark") return null;
  const colors = parseColors(input.colors);
  if (!colors) return null;
  if (typeof input.fonts !== "object" || input.fonts === null) return null;
  const fonts = input.fonts as Record<string, unknown>;
  if (!isFontStack(fonts.ui) || !isFontStack(fonts.mono)) return null;
  if (!Array.isArray(fonts.faces)) return null;
  const origin = normalizeOrigin(parentOrigin);
  if (!origin) return null;
  const faces: BridgeFontFace[] = [];
  for (const raw of fonts.faces.slice(0, MAX_FONT_FACES)) {
    const face = parseFontFace(raw, origin);
    if (!face) return null;
    faces.push(face);
  }
  return { mode: input.mode, colors, fonts: { ui: fonts.ui, mono: fonts.mono, faces } };
}

function parseColors(data: unknown): BridgeAppearanceColors | null {
  if (typeof data !== "object" || data === null) return null;
  const input = data as Record<string, unknown>;
  const colors: Partial<BridgeAppearanceColors> = {};
  for (const key of COLOR_KEYS) {
    const value = input[key];
    if (typeof value !== "string" || !HEX_COLOR.test(value)) return null;
    colors[key] = value;
  }
  return colors as BridgeAppearanceColors;
}

function isFontStack(value: unknown): value is string {
  return typeof value === "string" && FONT_STACK.test(value);
}

function parseFontFace(data: unknown, origin: string): BridgeFontFace | null {
  if (typeof data !== "object" || data === null) return null;
  const face = data as Record<string, unknown>;
  if (!isFontStack(face.family) || typeof face.src !== "string") return null;
  if (typeof face.weight !== "string" || !FONT_DESCRIPTOR.test(face.weight)) return null;
  if (typeof face.style !== "string" || !FONT_DESCRIPTOR.test(face.style)) return null;
  const range = face.unicodeRange;
  if (
    range !== undefined &&
    (typeof range !== "string" || !/^[uU0-9a-fA-F+?, -]{1,2000}$/.test(range))
  ) {
    return null;
  }
  let src: URL;
  try {
    src = new URL(face.src);
  } catch {
    return null;
  }
  if (normalizeOrigin(src.origin) !== origin) return null;
  return {
    family: face.family,
    src: src.href,
    weight: face.weight,
    style: face.style,
    ...(range === undefined ? {} : { unicodeRange: range }),
  };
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

/** The folder of a `new-folder:<path>` target, or null for any other target. */
export function newChatFolder(target: string): string | null {
  if (!target.startsWith(`${OPEN_NEW_IN_FOLDER}:`)) return null;
  const folder = target.slice(OPEN_NEW_IN_FOLDER.length + 1).trim();
  return folder.length > 0 ? folder : null;
}

export function isOpenTarget(target: string): boolean {
  return typeof target === "string" && target.trim().length > 0;
}

export function frameStateMessage(input: {
  connected: boolean;
  activeKey: string | null;
  chats: readonly BridgeChat[];
  usage?: readonly BridgeUsage[] | null;
}): FrameStateMessage {
  const message: FrameStateMessage = {
    source: FRAME_SOURCE,
    type: "state",
    connected: input.connected,
    activeKey: input.activeKey,
    chats: input.chats.slice(0, MAX_CHATS),
  };
  if (input.usage) message.usage = input.usage.slice(0, MAX_USAGE);
  return message;
}

function parseResponse(message: Record<string, unknown>): ParentResponseMessage | null {
  if (typeof message.id !== "string" || message.id.length === 0 || message.id.length > 64) {
    return null;
  }
  if (typeof message.ok !== "boolean") return null;
  return {
    source: PARENT_SOURCE,
    type: "response",
    id: message.id,
    ok: message.ok,
    result: message.result,
    error: typeof message.error === "string" ? message.error.slice(0, 500) : null,
  };
}

function parseCapabilities(data: unknown): BridgeHostCapabilities | null {
  if (typeof data !== "object" || data === null) return null;
  const input = data as Record<string, unknown>;
  const serverId = input.serverId;
  if (typeof serverId !== "string" || serverId.trim().length === 0 || serverId.length > 200) {
    return null;
  }
  if (typeof input.editors !== "boolean" || typeof input.pickDirectory !== "boolean") return null;
  return { serverId: serverId.trim(), editors: input.editors, pickDirectory: input.pickDirectory };
}

export function frameRequestMessage(
  id: string,
  method: HostMethod,
  params: unknown,
): FrameRequestMessage {
  return { source: FRAME_SOURCE, type: "request", id, method, params };
}
