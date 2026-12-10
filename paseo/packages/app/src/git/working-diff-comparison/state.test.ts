import { describe, expect, it } from "vitest";
import {
  resolveWorkingDiffComparisonFromState,
  selectWorkingDiffComparisonInState,
  type WorkingDiffComparisonState,
  workingDiffComparisonKey,
  selectWorkingDiffBaseRefInState,
  resolveWorkingDiffBaseRefFromState,
} from "./state";

const checkout = { serverId: "server-1", workspaceId: "workspace-1", cwd: "/repo" };

function emptyState(): WorkingDiffComparisonState {
  return { overrides: {} };
}

describe("working diff comparison", () => {
  it("scopes selection to the workspace checkout rather than a panel", () => {
    expect(workingDiffComparisonKey(checkout)).toBe(
      "working-diff:server=server-1:workspace=workspace-1",
    );
    expect(workingDiffComparisonKey({ ...checkout, workspaceId: "workspace-2" })).not.toBe(
      workingDiffComparisonKey(checkout),
    );
    expect(workingDiffComparisonKey({ ...checkout, workspaceId: null, cwd: "/repo/" })).toBe(
      "working-diff:server=server-1:cwd=%2Frepo",
    );
  });

  it.each([true, false])("defaults to All changes when checkout dirtiness is %s", (isDirty) => {
    const status = { ...checkout, isDirty };
    expect(resolveWorkingDiffComparisonFromState(emptyState(), status)).toBe("all");
  });

  it.each(["all", "base", "uncommitted"] as const)(
    "keeps the selected %s comparison",
    (comparison) => {
      const selected = selectWorkingDiffComparisonInState(emptyState(), {
        ...checkout,
        comparison,
      });
      expect(resolveWorkingDiffComparisonFromState(selected, checkout)).toBe(comparison);
      expect(
        resolveWorkingDiffComparisonFromState(selected, { ...checkout, workspaceId: "other" }),
      ).toBe("all");
    },
  );
});

describe("chosen base branch", () => {
  const checkout = { serverId: "srv", workspaceId: "ws", cwd: "/repo" };

  it("keeps a picked branch, and the mode beside it", () => {
    let state = selectWorkingDiffBaseRefInState(
      { overrides: {} },
      { ...checkout, baseRef: " dev " },
    );
    expect(resolveWorkingDiffBaseRefFromState(state, checkout)).toBe("dev");
    expect(resolveWorkingDiffComparisonFromState(state, checkout)).toBe("all");
    state = selectWorkingDiffComparisonInState(state, { ...checkout, comparison: "base" });
    expect(resolveWorkingDiffBaseRefFromState(state, checkout)).toBe("dev");
    expect(resolveWorkingDiffComparisonFromState(state, checkout)).toBe("base");
  });

  it("goes back to the checkout's own base", () => {
    let state = selectWorkingDiffBaseRefInState({ overrides: {} }, { ...checkout, baseRef: "dev" });
    state = selectWorkingDiffBaseRefInState(state, { ...checkout, baseRef: null });
    expect(resolveWorkingDiffBaseRefFromState(state, checkout)).toBeNull();
    expect(
      resolveWorkingDiffBaseRefFromState(state, { ...checkout, workspaceId: "other" }),
    ).toBeNull();
  });
});
