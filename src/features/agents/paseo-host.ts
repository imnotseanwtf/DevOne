'use client';

import {
  capabilitiesMessage,
  responseMessage,
  type PaseoHostCapabilities,
  type PaseoRequestMessage
} from '@/features/agents/bridge';

/** What the desktop app's preload offers the DevOne page (desktop/splash-preload.js). */
interface DesktopHost {
  capabilities: () => Promise<PaseoHostCapabilities | null>;
  listEditors: () => Promise<unknown>;
  openEditor: (input: unknown) => Promise<void>;
  pickDirectory: () => Promise<string | null>;
}

declare global {
  interface Window {
    devoneHost?: DesktopHost;
  }
}

/** Tells Paseo what the desktop app can do for it; nothing in a browser. */
export async function sendCapabilities(post: (message: unknown) => void): Promise<void> {
  const host = window.devoneHost;
  if (!host) return;
  const capabilities = await host.capabilities().catch(() => null);
  post(capabilitiesMessage(capabilities));
}

/** Answers one request from Paseo through the desktop app. */
export async function answerRequest(
  request: PaseoRequestMessage,
  post: (message: unknown) => void
): Promise<void> {
  const host = window.devoneHost;
  try {
    if (!host) throw new Error('Only the desktop app can do this.');
    let result: unknown = null;
    if (request.method === 'editors.list') result = await host.listEditors();
    else if (request.method === 'editors.open') await host.openEditor(request.params);
    else result = await host.pickDirectory();
    post(responseMessage(request.id, { ok: true, result }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Electron prefixes errors from the main process; Paseo shows the reason only.
    const reason = message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    post(responseMessage(request.id, { ok: false, error: reason.slice(0, 500) }));
  }
}
