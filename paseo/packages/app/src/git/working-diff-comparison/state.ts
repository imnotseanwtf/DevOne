export type WorkingDiffComparison = "uncommitted" | "base" | "all";

export interface WorkingDiffComparisonOverride {
  comparison?: WorkingDiffComparison;
  /** A branch picked to compare against; absent uses the checkout's own base. */
  baseRef?: string;
}

export interface WorkingDiffComparisonState {
  overrides: Record<string, WorkingDiffComparisonOverride>;
}

export interface WorkingDiffCheckoutIdentity {
  serverId: string;
  workspaceId?: string | null;
  cwd: string;
}

function normalizeCwd(cwd: string): string {
  const trimmed = cwd.trim();
  return trimmed === "/" ? trimmed : trimmed.replace(/\/+$/, "");
}

export function workingDiffComparisonKey(input: WorkingDiffCheckoutIdentity): string {
  const workspaceId = input.workspaceId?.trim();
  const checkout = workspaceId
    ? `workspace=${encodeURIComponent(workspaceId)}`
    : `cwd=${encodeURIComponent(normalizeCwd(input.cwd))}`;
  return `working-diff:server=${encodeURIComponent(input.serverId.trim())}:${checkout}`;
}

export function selectWorkingDiffComparisonInState(
  state: WorkingDiffComparisonState,
  input: WorkingDiffCheckoutIdentity & {
    comparison: WorkingDiffComparison;
  },
): WorkingDiffComparisonState {
  return {
    overrides: {
      ...state.overrides,
      [workingDiffComparisonKey(input)]: {
        ...state.overrides[workingDiffComparisonKey(input)],
        comparison: input.comparison,
      },
    },
  };
}

export function resolveWorkingDiffComparisonFromState(
  state: WorkingDiffComparisonState,
  input: WorkingDiffCheckoutIdentity,
): WorkingDiffComparison {
  return state.overrides[workingDiffComparisonKey(input)]?.comparison ?? "all";
}

/** Picks the branch to compare against, or `null` for the checkout's own base. */
export function selectWorkingDiffBaseRefInState(
  state: WorkingDiffComparisonState,
  input: WorkingDiffCheckoutIdentity & { baseRef: string | null },
): WorkingDiffComparisonState {
  const key = workingDiffComparisonKey(input);
  const { baseRef: _previous, ...rest } = state.overrides[key] ?? {};
  const baseRef = input.baseRef?.trim();
  return {
    overrides: { ...state.overrides, [key]: baseRef ? { ...rest, baseRef } : rest },
  };
}

export function resolveWorkingDiffBaseRefFromState(
  state: WorkingDiffComparisonState,
  input: WorkingDiffCheckoutIdentity,
): string | null {
  return state.overrides[workingDiffComparisonKey(input)]?.baseRef ?? null;
}
