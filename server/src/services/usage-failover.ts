import type { Db } from "@paperclipai/db";
import type { ProviderQuotaResult, QuotaWindow } from "@paperclipai/shared";
import { findServerAdapter } from "../adapters/registry.js";
import { logger } from "../middleware/logger.js";
import { logActivity } from "./activity-log.js";
import { agentService } from "./agents.js";
import { subscribeAllCompanyLiveEvents } from "./live-events.js";

/**
 * Usage failover moves an agent from its primary subscription model to a backup
 * model once the primary provider's 5-hour window passes a threshold, and moves
 * it back once the window has dropped below it again.
 *
 * It is opt-in per agent through `metadata.usageFailover`. The check runs only
 * when one of that agent's runs ends (an event), so it never polls while idle.
 * Switching between runs, not during one, keeps each run on a single model.
 */

export interface UsageFailoverMode {
  adapterType: string;
  /** Mode-specific adapter keys, such as model, command and fallbackModels. */
  adapterConfig: Record<string, unknown>;
}

export interface UsageFailoverSettings {
  thresholdPercent: number;
  primary: UsageFailoverMode;
  backup: UsageFailoverMode;
  active: "primary" | "backup";
  switchedAt?: string | null;
  lastUsedPercent?: number | null;
  lastResetsAt?: string | null;
}

const TERMINAL_RUN_STATUSES = new Set(["succeeded", "failed", "timed_out", "cancelled", "interrupted"]);
const QUOTA_CACHE_MS = 2 * 60_000;
const DEFAULT_THRESHOLD_PERCENT = 60;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readMode(value: unknown): UsageFailoverMode | null {
  if (!isRecord(value) || typeof value.adapterType !== "string" || !value.adapterType.trim()) return null;
  return { adapterType: value.adapterType, adapterConfig: isRecord(value.adapterConfig) ? value.adapterConfig : {} };
}

export function readUsageFailoverSettings(metadata: unknown): UsageFailoverSettings | null {
  if (!isRecord(metadata) || !isRecord(metadata.usageFailover)) return null;
  const raw = metadata.usageFailover;
  if (raw.enabled === false) return null;
  const primary = readMode(raw.primary);
  const backup = readMode(raw.backup);
  if (!primary || !backup) return null;
  const threshold = typeof raw.thresholdPercent === "number" && raw.thresholdPercent > 0 && raw.thresholdPercent <= 100
    ? raw.thresholdPercent
    : DEFAULT_THRESHOLD_PERCENT;
  return {
    thresholdPercent: threshold,
    primary,
    backup,
    active: raw.active === "backup" ? "backup" : "primary",
    switchedAt: typeof raw.switchedAt === "string" ? raw.switchedAt : null,
    lastUsedPercent: typeof raw.lastUsedPercent === "number" ? raw.lastUsedPercent : null,
    lastResetsAt: typeof raw.lastResetsAt === "string" ? raw.lastResetsAt : null,
  };
}

/** The rolling 5-hour window: Claude calls it "Current session", Codex "5h limit". */
export function findFiveHourWindow(windows: QuotaWindow[]): QuotaWindow | null {
  return windows.find(window => /current session|\b5\s*h\b|5-hour|five.hour/i.test(window.label)) ?? null;
}

export type UsageFailoverDecision =
  | { action: "switch"; to: "primary" | "backup"; usedPercent: number | null; resetsAt: string | null; reason: string }
  | { action: "stay"; reason: string };

export function decideUsageFailover(
  settings: UsageFailoverSettings,
  quota: ProviderQuotaResult | null,
  now: Date = new Date(),
): UsageFailoverDecision {
  const window = quota?.ok ? findFiveHourWindow(quota.windows) : null;
  const usedPercent = window?.usedPercent ?? null;
  const resetsAt = window?.resetsAt ?? null;
  if (settings.active === "primary") {
    if (usedPercent === null) return { action: "stay", reason: "primary 5-hour usage is not available" };
    if (usedPercent >= settings.thresholdPercent) {
      return { action: "switch", to: "backup", usedPercent, resetsAt,
        reason: `primary 5-hour usage ${usedPercent}% reached the ${settings.thresholdPercent}% threshold` };
    }
    return { action: "stay", reason: `primary 5-hour usage ${usedPercent}% is under the threshold` };
  }
  if (usedPercent !== null) {
    if (usedPercent < settings.thresholdPercent) {
      return { action: "switch", to: "primary", usedPercent, resetsAt,
        reason: `primary 5-hour usage dropped to ${usedPercent}%` };
    }
    return { action: "stay", reason: `primary 5-hour usage ${usedPercent}% is still at or above the threshold` };
  }
  // Usage unreadable while on backup: return once the window recorded at the switch has reset.
  const recordedReset = settings.lastResetsAt ? Date.parse(settings.lastResetsAt) : Number.NaN;
  if (Number.isFinite(recordedReset) && recordedReset <= now.getTime()) {
    return { action: "switch", to: "primary", usedPercent: null, resetsAt: null,
      reason: "the primary 5-hour window recorded at the switch has reset" };
  }
  return { action: "stay", reason: "primary 5-hour usage is not available" };
}

/** Replace only the mode-specific keys, keeping env, instructions and timeouts. */
export function buildFailoverAdapterConfig(
  current: Record<string, unknown>,
  settings: UsageFailoverSettings,
  target: "primary" | "backup",
): Record<string, unknown> {
  const modeKeys = new Set([...Object.keys(settings.primary.adapterConfig), ...Object.keys(settings.backup.adapterConfig)]);
  const kept = Object.fromEntries(Object.entries(current).filter(([key]) => !modeKeys.has(key)));
  return { ...kept, ...settings[target].adapterConfig };
}

export function providerAdapterTypeForMode(mode: UsageFailoverMode): string {
  return mode.adapterType;
}

type QuotaReader = (adapterType: string) => Promise<ProviderQuotaResult | null>;

function createCachedQuotaReader(): QuotaReader {
  const cache = new Map<string, { at: number; value: Promise<ProviderQuotaResult | null> }>();
  return adapterType => {
    const hit = cache.get(adapterType);
    if (hit && Date.now() - hit.at < QUOTA_CACHE_MS) return hit.value;
    const adapter = findServerAdapter(adapterType);
    const value = adapter?.getQuotaWindows
      ? Promise.resolve().then(() => adapter.getQuotaWindows!()).catch(error => {
          logger.warn({ err: error, adapterType }, "Usage failover could not read provider quota");
          return null;
        })
      : Promise.resolve(null);
    cache.set(adapterType, { at: Date.now(), value });
    return value;
  };
}

export function createUsageFailover(db: Db, readQuota: QuotaReader = createCachedQuotaReader()) {
  const agents = agentService(db);
  const inFlight = new Set<string>();

  async function evaluateAgent(agentId: string): Promise<UsageFailoverDecision | null> {
    if (inFlight.has(agentId)) return null;
    inFlight.add(agentId);
    try {
      const agent = await agents.getById(agentId);
      // A run already in progress keeps the model it started with; the change
      // applies to the next run the agent starts.
      if (!agent || agent.status === "terminated") return null;
      const settings = readUsageFailoverSettings(agent.metadata);
      if (!settings) return null;
      const quota = await readQuota(providerAdapterTypeForMode(settings.primary));
      const decision = decideUsageFailover(settings, quota);
      if (decision.action === "stay") return decision;
      const target = settings[decision.to];
      const currentConfig = isRecord(agent.adapterConfig) ? agent.adapterConfig : {};
      const metadata = isRecord(agent.metadata) ? agent.metadata : {};
      const now = new Date().toISOString();
      const updated = await agents.update(agentId, {
        adapterType: target.adapterType,
        adapterConfig: buildFailoverAdapterConfig(currentConfig, settings, decision.to),
        metadata: {
          ...metadata,
          usageFailover: {
            ...(metadata.usageFailover as Record<string, unknown>),
            active: decision.to,
            switchedAt: now,
            lastUsedPercent: decision.usedPercent,
            lastResetsAt: decision.resetsAt ?? settings.lastResetsAt ?? null,
          },
        },
      }, { recordRevision: { createdByAgentId: null, createdByUserId: null, source: "usage_failover" } });
      if (!updated) return null;
      await logActivity(db, {
        companyId: agent.companyId,
        actorType: "system",
        actorId: "usage-failover",
        action: "agent.usage_failover",
        entityType: "agent",
        entityId: agent.id,
        agentId: agent.id,
        details: {
          from: { adapterType: agent.adapterType, model: currentConfig.model ?? null },
          to: { adapterType: target.adapterType, model: target.adapterConfig.model ?? null },
          active: decision.to,
          usedPercent: decision.usedPercent,
          resetsAt: decision.resetsAt,
          reason: decision.reason,
        },
      });
      logger.info({ agentId, to: decision.to, reason: decision.reason }, "Usage failover switched agent model");
      return decision;
    } finally {
      inFlight.delete(agentId);
    }
  }

  return { evaluateAgent };
}

/** Wake on terminal run events only; idle agents cause no work. */
export function registerUsageFailover(db: Db) {
  const failover = createUsageFailover(db);
  const unsubscribe = subscribeAllCompanyLiveEvents(event => {
    if (event.type !== "heartbeat.run.status") return;
    if (!TERMINAL_RUN_STATUSES.has(String(event.payload.status))) return;
    const agentId = event.payload.agentId;
    if (typeof agentId !== "string") return;
    void failover.evaluateAgent(agentId).catch(error =>
      logger.warn({ err: error, agentId }, "Usage failover check failed"));
  });
  return { stop: unsubscribe, evaluateAgent: failover.evaluateAgent };
}
