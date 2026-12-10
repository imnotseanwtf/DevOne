import { deriveSidebarStateBucket } from "@/utils/sidebar-agent-state";
import type { Agent } from "@/stores/session-store";
import { parseGitRemoteLocation } from "@getpaseo/protocol/git-remote";
import type { WorkspaceDescriptor } from "@/stores/session-store";
import type { BridgeChat, ChatStatus } from "./protocol";

/** Stable chat key: `${serverId}:${agentId}`. */
export function chatKey(serverId: string, agentId: string): string {
  return `${serverId}:${agentId}`;
}

/** Split a chat key back into `[serverId, agentId]`, or null. */
export function parseChatKey(key: string): { serverId: string; agentId: string } | null {
  const at = key.indexOf(":");
  if (at <= 0 || at >= key.length - 1) return null;
  return { serverId: key.slice(0, at), agentId: key.slice(at + 1) };
}

/** Map Paseo's sidebar bucket to the bridge status. "done" is finished and not yet read. */
export function chatStatus(agent: Agent): ChatStatus {
  if (agent.status === "closed") return "idle";
  const bucket = deriveSidebarStateBucket({
    status: agent.status,
    pendingPermissionCount: agent.pendingPermissions?.length ?? 0,
    requiresAttention: agent.requiresAttention ?? false,
    attentionReason: agent.attentionReason ?? null,
    backgroundWork: agent.backgroundWork ?? null,
  });
  if (bucket === "needs_input" || bucket === "failed") return "needs-input";
  if (bucket === "running" || agent.status === "initializing" || agent.turn?.phase === "open") {
    return "working";
  }
  return bucket === "attention" ? "done" : "idle";
}

function iso(date: Date | null | undefined): string {
  if (!date) return new Date(0).toISOString();
  const time = date instanceof Date ? date.getTime() : Date.parse(String(date));
  return Number.isFinite(time) ? new Date(time).toISOString() : new Date(0).toISOString();
}

/** The checkout's name, else the workspace's, else the folder's. */
function projectName(agent: Agent, workspace: WorkspaceDescriptor | null): string {
  const folder = agent.cwd?.split(/[\\/]/).findLast((part) => part.length > 0);
  return agent.projectPlacement?.projectName ?? workspace?.projectDisplayName ?? folder ?? "";
}

/**
 * The chat's Git remote as `remote:host/path`, so DevOne can match it to a project. Built from
 * the parsed address, which drops any user name or token in it.
 */
function remoteKey(agent: Agent, workspace: WorkspaceDescriptor | null): { repo?: string } {
  const checkout = agent.projectPlacement?.checkout ?? workspace?.project?.checkout;
  const address = workspace?.gitRuntime?.remoteUrl ?? checkout?.remoteUrl;
  const remote = address ? parseGitRemoteLocation(address) : null;
  return remote ? { repo: `remote:${remote.host}/${remote.path}` } : {};
}

/**
 * The workspace's remote as DevOne's repository key: `host/path`, lower-case, no `.git`. Must
 * match `repositoryKey` in DevOne's src/features/agents/bridge.ts.
 */
export function workspaceRepositoryKey(workspace: WorkspaceDescriptor): string | null {
  const address = workspace.gitRuntime?.remoteUrl ?? workspace.project?.checkout?.remoteUrl;
  const remote = address ? parseGitRemoteLocation(address) : null;
  if (!remote) return null;
  const path = remote.path.replace(/^\/+|\/+$/g, "").replace(/\.git$/i, "");
  return path ? `${remote.host}/${path}`.toLowerCase() : null;
}

/** Build one bridge chat from an agent; `workspace` supplies branch, project and remote. */
export function agentToChat(agent: Agent, workspace: WorkspaceDescriptor | null): BridgeChat {
  const checkout = agent.projectPlacement?.checkout;
  const branchFromPlacement =
    checkout && "isGit" in checkout && checkout.isGit ? checkout.currentBranch : null;
  return {
    key: chatKey(agent.serverId, agent.id),
    title: agent.title ?? "",
    project: projectName(agent, workspace),
    branch: workspace?.gitRuntime?.currentBranch ?? branchFromPlacement ?? "",
    provider: typeof agent.provider === "string" ? agent.provider : "",
    ...remoteKey(agent, workspace),
    ...(workspace?.projectRootPath ? { folder: workspace.projectRootPath } : {}),
    status: chatStatus(agent),
    updatedAt: iso(agent.lastActivityAt ?? agent.updatedAt ?? agent.createdAt),
  };
}
