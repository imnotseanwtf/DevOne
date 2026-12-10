import { describe, expect, test } from "vitest";
import type { UsageReportEntry } from "@/usage/types";
import { reportToUsage } from "./build-usage";
import { frameStateMessage, MAX_USAGE } from "./protocol";

const window = {
  id: "session",
  label: "Session",
  usedPct: 31.6,
  resetsAt: "2026-12-10T18:00:00.000Z",
};

function entry(report: UsageReportEntry["report"], extra: Partial<UsageReportEntry> = {}) {
  return {
    id: "claude:work",
    account: { label: "dev@example.com" },
    fetchedAt: "2026-12-10T13:00:00.000Z",
    sourceId: "claude",
    sourceLabel: "Claude",
    report,
    ...extra,
  } satisfies UsageReportEntry;
}

describe("reportToUsage", () => {
  test("names the account and plan and rounds the windows", () => {
    const usage = reportToUsage(
      entry({ status: "available", planLabel: "Max 20x", windows: [window] }),
    );
    expect(usage).toEqual({
      id: "claude:work",
      source: "Claude",
      account: "dev@example.com",
      plan: "Max 20x",
      status: "ok",
      windows: [{ label: "Session", usedPct: 32, resetsAt: "2026-12-10T18:00:00.000Z" }],
      updatedAt: "2026-12-10T13:00:00.000Z",
    });
  });

  test("reads remaining percent as used", () => {
    const usage = reportToUsage(
      entry({
        status: "available",
        windows: [{ id: "weekly", label: "Weekly", remainingPct: 80 }],
      }),
    );
    expect(usage.windows[0]?.usedPct).toBe(20);
  });

  test("an expired login is signed out and keeps the last values", () => {
    const usage = reportToUsage(
      entry(
        { status: "unavailable", problem: { kind: "expired", expiresAt: "2026-12-10T12:00:00Z" } },
        {
          lastSuccessful: {
            fetchedAt: "2026-12-10T11:00:00.000Z",
            report: { status: "available", windows: [window] },
          },
        },
      ),
    );
    expect(usage.status).toBe("signed-out");
    expect(usage.windows).toHaveLength(1);
    expect(usage.updatedAt).toBe("2026-12-10T11:00:00.000Z");
  });

  test("an error carries its message and no windows without history", () => {
    const usage = reportToUsage(entry({ status: "error", error: "HTTP 500" }));
    expect(usage).toMatchObject({ status: "error", message: "HTTP 500", windows: [] });
  });
});

describe("frameStateMessage usage", () => {
  const base = { connected: true, activeKey: null, chats: [] };

  test("leaves usage out when the host doesn't report it", () => {
    expect(frameStateMessage({ ...base, usage: null })).not.toHaveProperty("usage");
  });

  test("caps the sources", () => {
    const one = reportToUsage(entry({ status: "available", windows: [] }));
    const usage = Array.from({ length: MAX_USAGE + 3 }, (_, i) => ({ ...one, id: `s${i}` }));
    expect(frameStateMessage({ ...base, usage }).usage).toHaveLength(MAX_USAGE);
  });
});
