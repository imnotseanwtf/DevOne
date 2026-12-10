/**
 * The Agents page's side panel: DevOne pages in tabs beside the chat. Pure state; no DOM, no React.
 * Each tab is a frame showing a DevOne path on this origin (side-panel.tsx).
 */

export interface PanelTab {
  id: string;
  /** A path on this DevOne, e.g. `/projects/abc/issues?view=board`. */
  href: string;
  /** The page's title once it has loaded; empty until then. */
  title: string;
}

export interface PanelState {
  open: boolean;
  /** In pixels; see {@link clampPanelWidth}. */
  width: number;
  tabs: PanelTab[];
  activeId: string | null;
}

export const MAX_PANEL_TABS = 8;
export const MIN_PANEL_WIDTH = 320;
export const DEFAULT_PANEL_WIDTH = 560;
/** The chat keeps at least this much of the width. */
export const MIN_CHAT_WIDTH = 360;
/** `window.name` of a panel frame; the page inside hides DevOne's sidebar when it sees it. */
export const PANEL_FRAME_NAME = 'devone-panel';
export const PANEL_STORAGE_KEY = 'devone-agents-panel';
/** Set on <html> before the first paint (src/app/layout.tsx) for a page in a side panel tab. */
export const PANEL_ATTRIBUTE = 'data-panel';

/**
 * Marks the page as a side panel tab when it is in one of the side panel's frames: a frame keeps
 * its name across navigations and reloads. Inlined into the page head, so plain ES5.
 */
export const PANEL_DETECT_SCRIPT = `try{if(window.self!==window.top&&window.name===${JSON.stringify(
  PANEL_FRAME_NAME
)})document.documentElement.setAttribute(${JSON.stringify(PANEL_ATTRIBUTE)},'')}catch(e){}`;

export const EMPTY_PANEL: PanelState = {
  open: false,
  width: DEFAULT_PANEL_WIDTH,
  tabs: [],
  activeId: null
};

/** A path on this origin; never another site (`//host`, `https:`) or a script URL. */
export function isPanelHref(href: unknown): href is string {
  return (
    typeof href === 'string' &&
    href.length <= 2048 &&
    href.startsWith('/') &&
    !href.startsWith('//') &&
    !href.startsWith('/\\')
  );
}

/** Shows `href`: its tab if one is open on that page, else a new tab, dropping the oldest. */
export function openPanelTab(state: PanelState, href: string, newId: () => string): PanelState {
  if (!isPanelHref(href)) return state;
  const existing = state.tabs.find((tab) => samePage(tab.href, href));
  if (existing) return { ...state, open: true, activeId: existing.id };
  const tab: PanelTab = { id: newId(), href, title: '' };
  const tabs = [...state.tabs, tab];
  while (tabs.length > MAX_PANEL_TABS) tabs.shift();
  return { ...state, open: true, tabs, activeId: tab.id };
}

/** Closes a tab; its neighbour becomes active, and the panel closes with the last tab. */
export function closePanelTab(state: PanelState, id: string): PanelState {
  const index = state.tabs.findIndex((tab) => tab.id === id);
  if (index === -1) return state;
  const tabs = state.tabs.filter((tab) => tab.id !== id);
  if (tabs.length === 0) return { ...state, open: false, tabs, activeId: null };
  const activeId =
    state.activeId === id ? (tabs[Math.min(index, tabs.length - 1)]?.id ?? null) : state.activeId;
  return { ...state, tabs, activeId };
}

export function activatePanelTab(state: PanelState, id: string): PanelState {
  return state.tabs.some((tab) => tab.id === id) ? { ...state, open: true, activeId: id } : state;
}

/** Where a tab's page went (links inside it) and its title. */
export function updatePanelTab(
  state: PanelState,
  id: string,
  change: { href?: string; title?: string }
): PanelState {
  let changed = false;
  const tabs = state.tabs.map((tab) => {
    if (tab.id !== id) return tab;
    const href = change.href !== undefined && isPanelHref(change.href) ? change.href : tab.href;
    const title = change.title !== undefined ? change.title.slice(0, 200) : tab.title;
    if (href === tab.href && title === tab.title) return tab;
    changed = true;
    return { ...tab, href, title };
  });
  return changed ? { ...state, tabs } : state;
}

/** Keeps the panel and the chat both usable in a container this wide. */
export function clampPanelWidth(width: number, containerWidth: number): number {
  const max = Math.max(MIN_PANEL_WIDTH, containerWidth - MIN_CHAT_WIDTH);
  return Math.round(Math.min(Math.max(width, MIN_PANEL_WIDTH), max));
}

/** The active tab's page while the panel is open. */
export function activePanelHref(state: PanelState): string | null {
  if (!state.open) return null;
  return state.tabs.find((tab) => tab.id === state.activeId)?.href ?? null;
}

/** A saved panel, checked; anything unexpected starts empty. */
export function parseStoredPanel(raw: string | null): PanelState {
  if (!raw) return EMPTY_PANEL;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_PANEL;
  }
  if (typeof data !== 'object' || data === null) return EMPTY_PANEL;
  const input = data as Record<string, unknown>;
  const tabs: PanelTab[] = [];
  for (const value of Array.isArray(input.tabs) ? input.tabs.slice(0, MAX_PANEL_TABS) : []) {
    if (typeof value !== 'object' || value === null) continue;
    const tab = value as Record<string, unknown>;
    if (typeof tab.id !== 'string' || !tab.id || !isPanelHref(tab.href)) continue;
    tabs.push({
      id: tab.id.slice(0, 64),
      href: tab.href,
      title: typeof tab.title === 'string' ? tab.title.slice(0, 200) : ''
    });
  }
  const activeId =
    typeof input.activeId === 'string' && tabs.some((tab) => tab.id === input.activeId)
      ? input.activeId
      : (tabs[0]?.id ?? null);
  const width =
    typeof input.width === 'number' && Number.isFinite(input.width)
      ? Math.max(MIN_PANEL_WIDTH, Math.round(input.width))
      : DEFAULT_PANEL_WIDTH;
  return { open: input.open === true && tabs.length > 0, width, tabs, activeId };
}

/** Same page, ignoring the query and hash: Board with a filter is still Board. */
function samePage(a: string, b: string): boolean {
  return a.split(/[?#]/)[0] === b.split(/[?#]/)[0];
}

/** A DevOne page title without the app name: "Board · DevOne" → "Board". */
export function tabTitle(documentTitle: string): string {
  const parts = documentTitle
    .split(/\s[|·–-]\s/)
    .map((part) => part.trim())
    .filter((part) => part && part.toLowerCase() !== 'devone');
  return parts[0] ?? documentTitle.trim();
}
