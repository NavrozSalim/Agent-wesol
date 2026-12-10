import { describe, expect, it } from "vitest";
import type { ProviderQuotaResult } from "@paperclipai/shared";
import {
  buildFailoverAdapterConfig,
  decideUsageFailover,
  findFiveHourWindow,
  readUsageFailoverSettings,
  type UsageFailoverSettings,
} from "./usage-failover.js";

const settings = (active: "primary" | "backup", extra: Partial<UsageFailoverSettings> = {}): UsageFailoverSettings => ({
  thresholdPercent: 60,
  primary: { adapterType: "claude_local", adapterConfig: { model: "claude-opus-5-5" } },
  backup: {
    adapterType: "cursor",
    adapterConfig: { model: "grok-4.7-xhigh", command: "/paperclip/.local/bin/agent", fallbackModels: ["composer-2.5"] },
  },
  active,
  ...extra,
});

const quota = (usedPercent: number | null, label = "Current session"): ProviderQuotaResult => ({
  provider: "anthropic",
  ok: true,
  windows: [
    { label, usedPercent, resetsAt: "2026-12-10T18:00:00.000Z", valueLabel: null },
    { label: "Current week (all models)", usedPercent: 95, resetsAt: null, valueLabel: null },
  ],
});

describe("usage failover", () => {
  it("finds the Claude and Codex 5-hour windows", () => {
    expect(findFiveHourWindow(quota(10).windows)?.label).toBe("Current session");
    expect(findFiveHourWindow(quota(10, "5h limit").windows)?.label).toBe("5h limit");
  });

  it("stays on primary under the threshold, using the 5-hour window and not the weekly one", () => {
    expect(decideUsageFailover(settings("primary"), quota(59)).action).toBe("stay");
  });

  it("switches to backup at the threshold", () => {
    const decision = decideUsageFailover(settings("primary"), quota(60));
    expect(decision).toMatchObject({ action: "switch", to: "backup", usedPercent: 60 });
  });

  it("stays on backup while usage is still high, and returns once it drops", () => {
    expect(decideUsageFailover(settings("backup"), quota(75)).action).toBe("stay");
    expect(decideUsageFailover(settings("backup"), quota(12))).toMatchObject({ action: "switch", to: "primary" });
  });

  it("does not switch on unreadable usage, except back after the recorded reset", () => {
    const unreadable: ProviderQuotaResult = { provider: "anthropic", ok: false, windows: [] };
    expect(decideUsageFailover(settings("primary"), unreadable).action).toBe("stay");
    const onBackup = settings("backup", { lastResetsAt: "2026-12-10T18:00:00.000Z" });
    expect(decideUsageFailover(onBackup, unreadable, new Date("2026-12-10T17:00:00Z")).action).toBe("stay");
    expect(decideUsageFailover(onBackup, unreadable, new Date("2026-12-10T18:01:00Z")))
      .toMatchObject({ action: "switch", to: "primary" });
  });

  it("swaps only the mode keys and keeps env, instructions and timeouts", () => {
    const current = {
      model: "claude-opus-5-5",
      env: { CURSOR_API_KEY: "kept" },
      instructionsFilePath: "/x/AGENTS.md",
      timeoutSec: 1800,
    };
    const toBackup = buildFailoverAdapterConfig(current, settings("primary"), "backup");
    expect(toBackup).toEqual({
      env: { CURSOR_API_KEY: "kept" },
      instructionsFilePath: "/x/AGENTS.md",
      timeoutSec: 1800,
      model: "grok-4.7-xhigh",
      command: "/paperclip/.local/bin/agent",
      fallbackModels: ["composer-2.5"],
    });
    const back = buildFailoverAdapterConfig(toBackup, settings("backup"), "primary");
    expect(back).toEqual(current);
  });

  it("reads settings from agent metadata and defaults the threshold", () => {
    const parsed = readUsageFailoverSettings({ usageFailover: {
      primary: { adapterType: "codex_local", adapterConfig: { model: "gpt-6.1-sol" } },
      backup: { adapterType: "cursor", adapterConfig: { model: "grok-4.7-xhigh" } },
    } });
    expect(parsed).toMatchObject({ thresholdPercent: 60, active: "primary" });
    expect(readUsageFailoverSettings({ usageFailover: { enabled: false } })).toBeNull();
    expect(readUsageFailoverSettings(null)).toBeNull();
  });
});
