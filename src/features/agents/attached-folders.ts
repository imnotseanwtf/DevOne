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

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: AttachedFolders = {};
const EMPTY: AttachedFolders = {};

function read(): AttachedFolders {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(ATTACHED_FOLDERS_STORAGE_KEY);
  } catch {}
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseAttachedFolders(raw);
  }
  return cached;
}

function write(next: AttachedFolders) {
  try {
    localStorage.setItem(ATTACHED_FOLDERS_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed them.
  const onStorage = (event: StorageEvent) => {
    if (event.key === ATTACHED_FOLDERS_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Every attachment, with actions to change them. */
export function useAttachedFolders() {
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  const attach = useCallback(
    (projectId: string, folder: string) => write(attachFolder(read(), projectId, folder)),
    []
  );
  const detach = useCallback((folder: string) => write(detachFolder(read(), folder)), []);
  return { all, attach, detach };
}
