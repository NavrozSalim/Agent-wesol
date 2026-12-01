import { describe, expect, it } from "vitest";
import {
  CURSOR_COMPOSER_25,
  CURSOR_GROK_46_EXTRA_HIGH,
  CURSOR_GROK_47_EXTRA_HIGH,
  cursorAttemptNeedsModelSwitch,
  cursorModelSubstitutionNote,
  resolveCursorModelChain,
} from "./cursor-model-route.js";

describe("cursor model routing", () => {
  it("keeps coding agents on Grok 4.7 Extra High, then Composer, then Grok 4.6 Extra High", () => {
    expect(resolveCursorModelChain({ model: "claude-opus-5-5" }, "WordPress Developer")).toEqual([
      CURSOR_GROK_47_EXTRA_HIGH,
      CURSOR_COMPOSER_25,
      CURSOR_GROK_46_EXTRA_HIGH,
    ]);
  });

  it("lifts a medium Grok selection to Extra High and keeps the saved fallback order", () => {
    expect(resolveCursorModelChain({
      model: "grok-4.7-medium",
      fallbackModels: ["composer-2.5", "cursor-grok-4.6-high"],
    }, "QA Tester")).toEqual([
      CURSOR_GROK_47_EXTRA_HIGH,
      CURSOR_COMPOSER_25,
      CURSOR_GROK_46_EXTRA_HIGH,
    ]);
  });

  it("starts QA on Composer when that model is the one saved for the work", () => {
    expect(resolveCursorModelChain({ model: "composer-2.5" }, "QA Tester")[0]).toBe(CURSOR_COMPOSER_25);
  });

  it("switches only when the attempt stopped on a usage limit", () => {
    expect(cursorAttemptNeedsModelSwitch({
      exitCode: 1, timedOut: false, stdout: "", stderr: "You've hit your 5-hour limit · resets 7:50pm",
      errorMessage: "You've hit your 5-hour limit · resets 7:50pm", summary: null,
    })).toBe(true);
    expect(cursorAttemptNeedsModelSwitch({
      exitCode: 0, timedOut: false, stdout: "theme.zip", stderr: "",
      errorMessage: null, summary: "Built the theme and wrote the hand-off.",
    })).toBe(false);
    expect(cursorModelSubstitutionNote("grok-4.7-medium", [CURSOR_GROK_47_EXTRA_HIGH])).toMatch(/outside the allowed set/);
    expect(cursorModelSubstitutionNote(CURSOR_GROK_47_EXTRA_HIGH, [CURSOR_GROK_47_EXTRA_HIGH])).toBeNull();
  });
});
