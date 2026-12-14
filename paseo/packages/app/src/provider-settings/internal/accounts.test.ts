import { describe, expect, it } from "vitest";
import { buildAccountPatch, readAccountBase, readAccountSignIn } from "./accounts";

describe("provider accounts", () => {
  const providers = {
    "claude-2": { extends: "claude", env: { CLAUDE_CONFIG_DIR: "~/.claude-accounts/claude-2" } },
    "codex-2": { extends: "codex", env: { CODEX_HOME: "~/.codex-accounts/codex-2" } },
    "my-acp": { extends: "acp" },
  };

  it("finds the built-in provider an account belongs to", () => {
    expect(readAccountBase("claude", providers)).toBe("claude");
    expect(readAccountBase("claude-2", providers)).toBe("claude");
    expect(readAccountBase("codex-2", providers)).toBe("codex");
    expect(readAccountBase("my-acp", providers)).toBeNull();
    expect(readAccountBase("opencode", providers)).toBeNull();
    expect(readAccountBase("constructor", providers)).toBeNull();
  });

  it("shows how to sign in to added accounts only", () => {
    expect(readAccountSignIn("claude", providers)).toBeNull();
    expect(readAccountSignIn("claude-2", providers)).toEqual({
      command: "CLAUDE_CONFIG_DIR=~/.claude-accounts/claude-2 claude",
      thenLogin: true,
    });
    expect(readAccountSignIn("codex-2", providers)).toEqual({
      command:
        "mkdir -p ~/.codex-accounts/codex-2 && CODEX_HOME=~/.codex-accounts/codex-2 codex login",
      thenLogin: false,
    });
    expect(readAccountSignIn("claude-3", { "claude-3": { extends: "claude" } })).toBeNull();
  });

  it("adds the next free account with its own login folder", () => {
    expect(buildAccountPatch("claude", "Claude", new Set(["claude", "claude-2"]))).toEqual({
      id: "claude-3",
      label: "Claude 3",
      patch: {
        providers: {
          "claude-3": {
            extends: "claude",
            label: "Claude 3",
            env: { CLAUDE_CONFIG_DIR: "~/.claude-accounts/claude-3" },
          },
        },
      },
    });
  });
});
