// DevOne: inside DevOne's desktop app, Paseo has no desktop bridge of its own. DevOne's page
// relays these requests to its app instead: list and open editors, and pick a folder.
// See paseo/UPSTREAM.md.
import { create } from "zustand";
import type { DesktopEditorBridge, DesktopEditorTargetDescriptor } from "@/desktop/host";
import {
  frameRequestMessage,
  type BridgeHostCapabilities,
  type FrameRequestMessage,
  type HostMethod,
  type ParentResponseMessage,
} from "./protocol";

const LIST_TIMEOUT_MS = 15_000;
const OPEN_TIMEOUT_MS = 30_000;
// The folder picker waits for the person.
const PICK_TIMEOUT_MS = 30 * 60_000;
const MAX_TARGETS = 40;
const MAX_ICON_LENGTH = 300_000;

interface EmbeddedHostState {
  capabilities: BridgeHostCapabilities | null;
  setCapabilities: (capabilities: BridgeHostCapabilities | null) => void;
}

export const useEmbeddedHost = create<EmbeddedHostState>((set) => ({
  capabilities: null,
  setCapabilities: (capabilities) => set({ capabilities }),
}));

interface Pending {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

let send: ((message: FrameRequestMessage) => void) | null = null;
const pending = new Map<string, Pending>();
let nextId = 0;

/** Set when DevOne says hello; cleared requests fail. */
export function setEmbeddedHostSender(sender: ((message: FrameRequestMessage) => void) | null) {
  send = sender;
  if (sender) return;
  for (const [id, request] of pending) {
    clearTimeout(request.timer);
    request.reject(new Error("DevOne is no longer connected."));
    pending.delete(id);
  }
  useEmbeddedHost.getState().setCapabilities(null);
}

export function receiveEmbeddedHostResponse(response: ParentResponseMessage): void {
  const request = pending.get(response.id);
  if (!request) return;
  pending.delete(response.id);
  clearTimeout(request.timer);
  if (response.ok) request.resolve(response.result);
  else request.reject(new Error(response.error ?? "DevOne couldn’t do that."));
}

function requestHost(method: HostMethod, params: unknown, timeoutMs: number): Promise<unknown> {
  const sender = send;
  if (!sender) return Promise.reject(new Error("DevOne is not connected."));
  nextId += 1;
  const id = `${Date.now().toString(36)}-${nextId}`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("DevOne didn’t answer."));
    }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    sender(frameRequestMessage(id, method, params));
  });
}

/** Keeps only well-formed targets; DevOne's answer is not trusted blindly. */
export function parseEditorTargets(data: unknown): DesktopEditorTargetDescriptor[] {
  if (!Array.isArray(data)) return [];
  const out: DesktopEditorTargetDescriptor[] = [];
  for (const raw of data.slice(0, MAX_TARGETS)) {
    if (typeof raw !== "object" || raw === null) continue;
    const target = raw as Record<string, unknown>;
    const { id, label, kind, icon } = target;
    if (typeof id !== "string" || id.length === 0 || id.length > 100) continue;
    if (typeof label !== "string" || label.length === 0 || label.length > 100) continue;
    if (kind !== "editor" && kind !== "file-manager") continue;
    const parsedIcon = parseIcon(icon);
    if (!parsedIcon) continue;
    out.push({ id, label, kind, icon: parsedIcon });
  }
  return out;
}

function parseIcon(data: unknown): DesktopEditorTargetDescriptor["icon"] | null {
  if (typeof data !== "object" || data === null) return null;
  const icon = data as Record<string, unknown>;
  if (icon.kind === "symbol") {
    return icon.name === "folder" || icon.name === "terminal"
      ? { kind: "symbol", name: icon.name }
      : null;
  }
  if (icon.kind !== "image" || typeof icon.dataUrl !== "string") return null;
  if (icon.dataUrl.length > MAX_ICON_LENGTH) return null;
  if (!/^data:image\/(png|svg\+xml|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(icon.dataUrl)) {
    return null;
  }
  return { kind: "image", dataUrl: icon.dataUrl };
}

export const embeddedEditorBridge: Required<DesktopEditorBridge> = {
  listTargets: async () =>
    parseEditorTargets(await requestHost("editors.list", null, LIST_TIMEOUT_MS)),
  openTarget: async (input) => {
    await requestHost("editors.open", input, OPEN_TIMEOUT_MS);
  },
};

export async function embeddedPickDirectory(): Promise<string | null> {
  const result = await requestHost("pick-directory", null, PICK_TIMEOUT_MS);
  return typeof result === "string" && result.length > 0 ? result : null;
}

export function hasEmbeddedEditors(): boolean {
  return useEmbeddedHost.getState().capabilities?.editors === true;
}

export function hasEmbeddedPickDirectory(): boolean {
  return useEmbeddedHost.getState().capabilities?.pickDirectory === true;
}

/** True for the host DevOne's app runs on: its folders can open in this computer's editors. */
export function useIsEmbeddedLocalHost(serverId: string): boolean {
  return useEmbeddedHost(
    (state) =>
      state.capabilities !== null &&
      serverId.trim().length > 0 &&
      state.capabilities.serverId === serverId.trim(),
  );
}

export function useEmbeddedHostCapabilities(): BridgeHostCapabilities | null {
  return useEmbeddedHost((state) => state.capabilities);
}
