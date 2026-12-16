import { isPathInsideRoot } from "../../../../utils/path.js";

/**
 * The folder a session has moved to with EnterWorktree, or null while it works where it started.
 * Read from a PostToolUse (or any) hook input of the main agent; a helper's folder is its own.
 */
export function nextWorktreePath(current: string | null, input: unknown, root: string) {
  const hook = input as {
    agent_id?: string;
    cwd?: string;
    tool_name?: string;
    tool_response?: { worktreePath?: unknown };
  };
  if (hook.agent_id) return current;
  if (hook.tool_name === "ExitWorktree") return null;
  if (hook.tool_name === "EnterWorktree") {
    const path = hook.tool_response?.worktreePath;
    if (typeof path === "string") return path;
    return current;
  }
  // A resumed session is already in its worktree and makes no EnterWorktree call. `cd` cannot
  // leave the starting folder, so a folder outside it means the session moved.
  if (!current && hook.cwd && !isPathInsideRoot(root, hook.cwd)) return hook.cwd;
  return current;
}
