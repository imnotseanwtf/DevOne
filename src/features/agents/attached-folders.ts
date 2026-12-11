'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Paseo project folders attached to DevOne projects, kept in this browser: a folder is a path on
 * one computer, so it means nothing to a teammate. `{ [devoneProjectId]: folder[] }`.
 */
export const ATTACHED_FOLDERS_STORAGE_KEY = 'devone-agents-folders';
const MAX_FOLDERS = 50;

export type AttachedFolders = Record<string, string[]>;

/** Reads the stored value, dropping anything malformed. Never throws. */
export function parseAttachedFolders(raw: string | null): AttachedFolders {
  if (!raw) return {};
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
    const out: AttachedFolders = {};
    for (const [projectId, folders] of Object.entries(data)) {
      if (!Array.isArray(folders)) continue;
      const valid = folders.filter(
        (folder): folder is string =>
          typeof folder === 'string' && folder.length > 0 && folder.length <= 4096
      );
      if (valid.length > 0) out[projectId] = [...new Set(valid)].slice(0, MAX_FOLDERS);
    }
    return out;
  } catch {
    return {};
  }
}

/** Attaches `folder` to one project; a folder belongs to one project at a time. */
export function attachFolder(
  all: AttachedFolders,
  projectId: string,
  folder: string
): AttachedFolders {
  const out = detachFolder(all, folder);
  out[projectId] = [folder, ...(out[projectId] ?? [])].slice(0, MAX_FOLDERS);
  return out;
}

/** Detaches `folder` from whichever project has it. */
export function detachFolder(all: AttachedFolders, folder: string): AttachedFolders {
  const out: AttachedFolders = {};
  for (const [projectId, folders] of Object.entries(all)) {
    const kept = folders.filter((existing) => existing !== folder);
    if (kept.length > 0) out[projectId] = kept;
  }
  return out;
}

/**
 * Chats moved to a DevOne project by hand, kept in this browser like folders:
 * `{ [chatKey]: devoneProjectId }`. A moved chat shows under that project only.
 */
export const MOVED_CHATS_STORAGE_KEY = 'devone-agents-chat-projects';
const MAX_MOVED_CHATS = 500;

export type MovedChats = Record<string, string>;

/** Reads the stored value, dropping anything malformed. Never throws. */
export function parseMovedChats(raw: string | null): MovedChats {
  if (!raw) return {};
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
    const out: MovedChats = {};
    for (const [chatKey, projectId] of Object.entries(data).slice(-MAX_MOVED_CHATS)) {
      if (typeof projectId === 'string' && projectId && chatKey.length <= 1024) {
        out[chatKey] = projectId;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** Moves one chat to `projectId`, or back to automatic matching with null. */
export function moveChat(all: MovedChats, chatKey: string, projectId: string | null): MovedChats {
  const { [chatKey]: _previous, ...rest } = all;
  if (!projectId) return rest;
  return { ...rest, [chatKey]: projectId };
}

/** One value in localStorage, shared by every component and kept in step across tabs. */
function storedValue<T>(key: string, parse: (raw: string | null) => T, empty: T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cached = empty;

  function read(): T {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {}
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cached = parse(raw);
    }
    return cached;
  }

  function write(next: T) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
    for (const listener of listeners) listener();
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    // Another tab changed it.
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) listener();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  }

  return { read, write, subscribe, server: () => empty };
}

const EMPTY_FOLDERS: AttachedFolders = {};
const EMPTY_MOVED: MovedChats = {};
const folderStore = storedValue(ATTACHED_FOLDERS_STORAGE_KEY, parseAttachedFolders, EMPTY_FOLDERS);
const movedStore = storedValue(MOVED_CHATS_STORAGE_KEY, parseMovedChats, EMPTY_MOVED);

/** Every attachment, with actions to change them. */
export function useAttachedFolders() {
  const all = useSyncExternalStore(folderStore.subscribe, folderStore.read, folderStore.server);
  const attach = useCallback(
    (projectId: string, folder: string) =>
      folderStore.write(attachFolder(folderStore.read(), projectId, folder)),
    []
  );
  const detach = useCallback(
    (folder: string) => folderStore.write(detachFolder(folderStore.read(), folder)),
    []
  );
  return { all, attach, detach };
}

/** Chats moved by hand, with an action to move one. */
export function useMovedChats() {
  const moved = useSyncExternalStore(movedStore.subscribe, movedStore.read, movedStore.server);
  const move = useCallback(
    (chatKey: string, projectId: string | null) =>
      movedStore.write(moveChat(movedStore.read(), chatKey, projectId)),
    []
  );
  return { moved, move };
}
