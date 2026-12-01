import { describe, expect, it } from "vitest";
import { speechTextFromMarkdown, splitForSpeech } from "./speak";

describe("speechTextFromMarkdown", () => {
  it("drops formatting and reads links as the word link", () => {
    expect(speechTextFromMarkdown("**Done.** See https://example.com/a?b=1 and the `plan`.")).toBe(
      "Done. See link and the plan.",
    );
  });

  it("flattens lists and headings into one line", () => {
    expect(speechTextFromMarkdown("# Update\n\n- First step\n- Second step")).toBe("Update First step Second step");
  });
});

describe("splitForSpeech", () => {
  it("keeps short text as one piece", () => {
    expect(splitForSpeech("Yes, I hear you.")).toEqual(["Yes, I hear you."]);
  });

  it("splits on sentences so no piece is longer than the limit", () => {
    const text = "First sentence here. Second sentence follows it. Third one ends the reply!";
    const chunks = splitForSpeech(text, 40);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 40)).toBe(true);
    expect(chunks.join(" ")).toBe(text);
  });

  it("breaks a very long sentence on word boundaries", () => {
    const text = Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ");
    const chunks = splitForSpeech(text, 50);
    expect(chunks.every((chunk) => chunk.length <= 50)).toBe(true);
    expect(chunks.join(" ")).toBe(text);
  });
});
