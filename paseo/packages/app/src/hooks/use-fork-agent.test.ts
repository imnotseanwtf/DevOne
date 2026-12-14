import { describe, expect, it } from "vitest";
import { buildForkDraftSetup, type ForkAgentSource } from "./use-fork-agent";

const agent = {
  provider: "claude",
  cwd: "/repo",
  currentModeId: "auto",
  model: "claude-opus-5-5",
  thinkingOptionId: "high",
  runtimeInfo: undefined,
  options: { fast: true },
  projectPlacement: null,
} as unknown as ForkAgentSource;

describe("buildForkDraftSetup", () => {
  it("keeps the chat's provider, model, mode and options", () => {
    expect(buildForkDraftSetup(agent)).toEqual({
      provider: "claude",
      cwd: "/repo",
      modeId: "auto",
      model: "claude-opus-5-5",
      thinkingOptionId: "high",
      providerOptions: { fast: true },
    });
  });

  it("continues on another account or provider with its defaults", () => {
    expect(
      buildForkDraftSetup(agent, { provider: "claude-2", model: "claude-sonnet-5-5" }),
    ).toEqual({
      provider: "claude-2",
      cwd: "/repo",
      modeId: null,
      model: "claude-sonnet-5-5",
      thinkingOptionId: null,
      providerOptions: {},
    });
  });
});
