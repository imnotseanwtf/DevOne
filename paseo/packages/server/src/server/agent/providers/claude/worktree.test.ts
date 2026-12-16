import { describe, expect, test } from "vitest";

import { nextWorktreePath } from "./worktree.js";

const root = "/work/project";
const entered = {
  tool_name: "EnterWorktree",
  cwd: root,
  tool_response: { worktreePath: "/work/project-issue-2" },
};

describe("nextWorktreePath", () => {
  test("follows EnterWorktree and ExitWorktree", () => {
    const path = nextWorktreePath(null, entered, root);
    expect(path).toBe("/work/project-issue-2");
    expect(nextWorktreePath(path, { tool_name: "ExitWorktree", cwd: path }, root)).toBeNull();
  });

  test("ignores cd inside the starting folder and a helper's worktree", () => {
    expect(nextWorktreePath(null, { tool_name: "Bash", cwd: `${root}/src` }, root)).toBeNull();
    expect(nextWorktreePath(null, { ...entered, agent_id: "helper" }, root)).toBeNull();
  });

  test("notices a resumed session that is already outside", () => {
    const input = { tool_name: "Bash", cwd: "/work/project-issue-2" };
    expect(nextWorktreePath(null, input, root)).toBe("/work/project-issue-2");
  });
});
