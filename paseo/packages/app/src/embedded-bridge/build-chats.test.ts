import { describe, expect, it } from "vitest";
import type { Agent, WorkspaceDescriptor } from "@/stores/session-store";
import { agentToChat, chatKey, chatStatus, parseChatKey } from "./build-chats";

function makeAgent(overrides: Partial<Agent> = {}): Agent {
  return {
    serverId: "srv_1",
    id: "agent_1",
    provider: "claude",
    status: "idle",
    turn: { phase: "idle", cancellationRequestId: null },
    createdAt: new Date("2026-12-01T00:00:00Z"),
    updatedAt: new Date("2026-12-01T01:00:00Z"),
    lastUserMessageAt: null,
    lastActivityAt: new Date("2026-12-01T02:00:00Z"),
    capabilities: {},
    currentModeId: null,
    availableModes: [],
    pendingPermissions: [],
    persistence: null,
    title: "Fix the sign-in redirect",
    cwd: "/work/devone",
    workspaceId: "ws_1",
    model: null,
    requiresAttention: false,
    attentionReason: null,
    archivedAt: null,
    parentAgentId: null,
    labels: {},
    ...overrides,
  } as Agent;
}

describe("chatKey / parseChatKey", () => {
  it("round trips", () => {
    expect(chatKey("srv_1", "agent_1")).toBe("srv_1:agent_1");
    expect(parseChatKey("srv_1:agent_1")).toEqual({ serverId: "srv_1", agentId: "agent_1" });
    expect(parseChatKey("srv_1:a:b")).toEqual({ serverId: "srv_1", agentId: "a:b" });
  });
  it("rejects malformed keys", () => {
    expect(parseChatKey("")).toBeNull();
    expect(parseChatKey("srv_1")).toBeNull();
    expect(parseChatKey("srv_1:")).toBeNull();
    expect(parseChatKey(":agent_1")).toBeNull();
  });
});

describe("chatStatus", () => {
  it("maps Paseo state to bridge status", () => {
    expect(chatStatus(makeAgent({ status: "idle" }))).toBe("idle");
    expect(chatStatus(makeAgent({ requiresAttention: true, attentionReason: "finished" }))).toBe(
      "done",
    );
    expect(chatStatus(makeAgent({ requiresAttention: true, attentionReason: "error" }))).toBe(
      "needs-input",
    );
    expect(chatStatus(makeAgent({ status: "closed" }))).toBe("idle");
    expect(chatStatus(makeAgent({ status: "running" }))).toBe("working");
    expect(
      chatStatus(
        makeAgent({
          status: "idle",
          turn: { phase: "open", turnId: null, startedAt: null } as Agent["turn"],
        }),
      ),
    ).toBe("working");
    expect(chatStatus(makeAgent({ pendingPermissions: [{} as never] }))).toBe("needs-input");
    expect(
      chatStatus(
        makeAgent({
          status: "running",
          turn: { phase: "open", turnId: null, startedAt: null } as Agent["turn"],
          pendingPermissions: [{} as never],
        }),
      ),
    ).toBe("needs-input");
  });
});

describe("agentToChat", () => {
  it("builds a bridge chat", () => {
    const workspace = {
      id: "ws_1",
      projectDisplayName: "DevOne",
      gitRuntime: { currentBranch: "fix/sign-in-redirect" },
    } as unknown as WorkspaceDescriptor;
    const chat = agentToChat(makeAgent(), workspace);
    expect(chat).toEqual({
      key: "srv_1:agent_1",
      title: "Fix the sign-in redirect",
      project: "DevOne",
      branch: "fix/sign-in-redirect",
      provider: "claude",
      status: chatStatus(makeAgent()),
      updatedAt: "2026-12-01T02:00:00.000Z",
    });
  });

  it("names the Git remote without its credentials, never a local path", () => {
    const repoOf = (remoteUrl: string | null) =>
      agentToChat(makeAgent(), {
        gitRuntime: { remoteUrl },
      } as unknown as WorkspaceDescriptor).repo;
    expect(repoOf("https://someone:token@github.com/acme/shop.git")).toBe(
      "remote:github.com/acme/shop",
    );
    expect(repoOf("git@github.com:acme/shop.git")).toBe("remote:github.com/acme/shop");
    expect(repoOf("/home/someone/shop")).toBeUndefined();
    expect(repoOf(null)).toBeUndefined();
  });

  it("names the project's folder, for DevOne to attach", () => {
    const chat = agentToChat(makeAgent(), {
      projectRootPath: "/work/shop",
    } as unknown as WorkspaceDescriptor);
    expect(chat.folder).toBe("/work/shop");
    expect(agentToChat(makeAgent(), null).folder).toBeUndefined();
  });

  it("falls back gracefully", () => {
    const chat = agentToChat(
      makeAgent({ title: null, cwd: "/work/devone", workspaceId: undefined }),
      null,
    );
    expect(chat.title).toBe("");
    expect(chat.project).toBe("devone");
    expect(chat.branch).toBe("");
    expect(chat.updatedAt).toBe("2026-12-01T02:00:00.000Z");
  });
});
