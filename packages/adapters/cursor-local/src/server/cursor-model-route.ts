/**
 * Cursor runs in this project may use only the models the account is allowed
 * to spend: Grok 4.7 Extra High, Grok 4.6 Extra High, and Composer 2.5.
 * Extra High is the full model, not the Fast variant, so the run keeps the
 * largest context window those models offer.
 */
export const CURSOR_GROK_47_EXTRA_HIGH = "grok-4.7-xhigh";
export const CURSOR_GROK_46_EXTRA_HIGH = "cursor-grok-4.6-xhigh";
export const CURSOR_COMPOSER_25 = "composer-2.5";

export const CURSOR_ALLOWED_MODELS = [
  CURSOR_GROK_47_EXTRA_HIGH,
  CURSOR_GROK_46_EXTRA_HIGH,
  CURSOR_COMPOSER_25,
] as const;

export type CursorAllowedModel = (typeof CURSOR_ALLOWED_MODELS)[number];

const USAGE_LIMIT_RE =
  /you(?:'|’)ve hit your|usage limit|rate limit|too many requests|\b429\b|quota exceeded|resource[_ ]exhausted|model is at capacity|spend limit/i;

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

/** Map a requested Cursor id onto the allowed Extra High / Composer set. */
export function normalizeCursorModel(raw: string): CursorAllowedModel | null {
  const id = raw.trim().toLowerCase().replace(/\[.*\]$/s, "").trim();
  if (!id || id === "auto") return null;
  if (id === CURSOR_COMPOSER_25 || id.startsWith("composer-2.5")) return CURSOR_COMPOSER_25;
  if (id.includes("grok-4.6") || id.includes("grok-4-6")) return CURSOR_GROK_46_EXTRA_HIGH;
  if (id.startsWith("grok-4.7") || id === "grok" || id.startsWith("grok-4")) return CURSOR_GROK_47_EXTRA_HIGH;
  if ((CURSOR_ALLOWED_MODELS as readonly string[]).includes(id)) return id as CursorAllowedModel;
  return null;
}

/** Order the allowed models for the kind of work this agent does. */
export function defaultCursorModelChain(agentName: string): CursorAllowedModel[] {
  const name = agentName.toLowerCase();
  if (/qa|tester|\btest\b/.test(name)) {
    return [CURSOR_COMPOSER_25, CURSOR_GROK_47_EXTRA_HIGH, CURSOR_GROK_46_EXTRA_HIGH];
  }
  if (/developer|shopify|wordpress|engineer|theme/.test(name)) {
    return [CURSOR_GROK_47_EXTRA_HIGH, CURSOR_COMPOSER_25, CURSOR_GROK_46_EXTRA_HIGH];
  }
  return [CURSOR_GROK_47_EXTRA_HIGH, CURSOR_GROK_46_EXTRA_HIGH, CURSOR_COMPOSER_25];
}

export function resolveCursorModelChain(config: Record<string, unknown>, agentName: string): CursorAllowedModel[] {
  const requested = typeof config.model === "string" ? config.model : "";
  const chain: CursorAllowedModel[] = [];
  for (const raw of [requested, ...asStringList(config.fallbackModels), ...defaultCursorModelChain(agentName)]) {
    const model = normalizeCursorModel(raw);
    if (model && !chain.includes(model)) chain.push(model);
  }
  return chain.length > 0 ? chain : [...defaultCursorModelChain(agentName)];
}

/** A note when the saved model is outside the allowed set. Null when it already matches. */
export function cursorModelSubstitutionNote(configured: string, chain: readonly string[]): string | null {
  const requested = configured.trim();
  if (!requested || requested.toLowerCase() === "auto") return null;
  if (normalizeCursorModel(requested) === requested) return null;
  return `[paperclip] Cursor model "${requested}" is outside the allowed set. Using ${chain.join(" → ")}.\n`;
}

export function isCursorUsageLimitText(text: string): boolean {
  return USAGE_LIMIT_RE.test(text);
}

export function cursorAttemptNeedsModelSwitch(input: {
  exitCode: number | null;
  timedOut: boolean;
  stdout: string;
  stderr: string;
  errorMessage: string | null;
  summary: string | null;
}): boolean {
  if (input.timedOut) return false;
  const summary = (input.summary ?? "").trim();
  const errorMessage = (input.errorMessage ?? "").trim();
  const failed = (input.exitCode ?? 1) !== 0 || errorMessage.length > 0;
  if (!failed && summary.length > 0 && !isCursorUsageLimitText(summary)) return false;
  const focused = [errorMessage, summary, input.stderr].filter(Boolean).join("\n");
  if (isCursorUsageLimitText(focused) && (failed || (summary.length > 0 && summary.length <= 500))) return true;
  return failed && input.stdout.length > 0 && input.stdout.length < 8_000 && isCursorUsageLimitText(input.stdout);
}
