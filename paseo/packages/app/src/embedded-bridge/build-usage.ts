import type { TFunction } from "i18next";
import { formatProviderUsageLabel } from "@/usage/format";
import { resolveUsageSnapshot, usedPercent } from "@/usage/model";
import type { UsageReportEntry } from "@/usage/types";
import { MAX_USAGE_WINDOWS, type BridgeUsage } from "./protocol";

/**
 * One usage report as DevOne's sidebar shows it: the source, the signed-in account and plan, and
 * the latest successful windows. A failed refresh keeps the last values and says why.
 */
export function reportToUsage(entry: UsageReportEntry, t?: TFunction): BridgeUsage {
  const snapshot = resolveUsageSnapshot(entry);
  const windows = (snapshot?.report.windows ?? []).slice(0, MAX_USAGE_WINDOWS).map((window) => {
    const used = usedPercent(window);
    return {
      label: formatProviderUsageLabel(window.id, window.label, t),
      usedPct: used == null ? null : Math.max(0, Math.min(100, Math.round(used))),
      resetsAt: window.resetsAt ?? null,
    };
  });
  const usage: BridgeUsage = {
    id: entry.id,
    source: entry.sourceLabel,
    account: entry.account.label ?? null,
    plan: snapshot?.report.planLabel ?? null,
    status: "ok",
    windows,
    updatedAt: snapshot?.successfulAt ?? null,
  };
  const { report } = entry;
  if (report.status === "error") return { ...usage, status: "error", message: report.error };
  if (report.status === "unavailable") {
    const { problem } = report;
    if (problem.kind === "no_quota") return { ...usage, status: "error", message: problem.detail };
    return { ...usage, status: "signed-out" };
  }
  return usage;
}
