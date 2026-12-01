import { chatKey } from "./build-chats";

/**
 * The open chat's key, or null. A chat is shown inside its workspace, so there the route names
 * only the computer and Paseo's focused agent says which chat it is.
 */
export function activeChatKey(
  pathname: string,
  focusedAgentId: (serverId: string) => string | null | undefined,
): string | null {
  const match = /^\/h\/([^/]+)\/(agent|workspace)\/([^/]+)/.exec(pathname);
  if (!match) return null;
  const serverId = decodeURIComponent(match[1]!);
  const agentId = match[2] === "agent" ? decodeURIComponent(match[3]!) : focusedAgentId(serverId);
  return agentId ? chatKey(serverId, agentId) : null;
}
