// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ComposerMicButton } from "./ComposerMicButton";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class FakeRecognition {
  static instances: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((event: unknown) => void) | null = null;
  onsoundstart: (() => void) | null = null;
  onsoundend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn();
  constructor() { FakeRecognition.instances.push(this); }
  say(text: string, isFinal = true) {
    this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal })] });
  }
}

let host: HTMLDivElement;
let root: Root;
const mic = () => host.querySelector<HTMLButtonElement>('[data-testid="task-chat-composer-mic"]');

beforeEach(() => {
  FakeRecognition.instances = [];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  delete (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
});

describe("ComposerMicButton", () => {
  it("renders nothing where the browser has no speech recognition", () => {
    act(() => root.render(<ComposerMicButton onText={vi.fn()} />));
    expect(mic()).toBeNull();
  });

  it("listens, passes finished phrases on trimmed, and stops on a second click", () => {
    (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
    const onText = vi.fn();
    act(() => root.render(<ComposerMicButton onText={onText} />));
    act(() => mic()!.click());
    const recognition = FakeRecognition.instances[0]!;
    expect(recognition.start).toHaveBeenCalledOnce();
    expect(recognition.continuous).toBe(true);
    expect(mic()!.getAttribute("aria-pressed")).toBe("true");
    expect(mic()!.getAttribute("aria-label")).toBe("Stop voice input");

    const status = () => host.querySelector('[data-testid="task-chat-composer-mic-status"]')?.textContent;
    expect(status()).toBe("Listening…");
    act(() => recognition.say("still talking", false));
    expect(status()).toBe("still talking");
    expect(onText).not.toHaveBeenCalled();
    act(() => recognition.say("  plan a toy store  "));
    expect(onText).toHaveBeenCalledExactlyOnceWith("plan a toy store");
    expect(status()).toBe("Listening…");

    act(() => mic()!.click());
    expect(recognition.stop).toHaveBeenCalled();
    expect(mic()!.getAttribute("aria-pressed")).toBe("false");
  });

  it("shows a clear message when the microphone is blocked and stops listening", () => {
    (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
    act(() => root.render(<ComposerMicButton onText={vi.fn()} />));
    act(() => mic()!.click());
    const recognition = FakeRecognition.instances[0]!;
    act(() => { recognition.onerror?.({ error: "not-allowed" }); recognition.onend?.(); });
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Microphone blocked");
    expect(mic()!.getAttribute("aria-pressed")).toBe("false");
  });

  it("says it is hearing you once sound is detected", () => {
    (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
    act(() => root.render(<ComposerMicButton onText={vi.fn()} />));
    act(() => mic()!.click());
    const status = () => host.querySelector('[data-testid="task-chat-composer-mic-status"]')?.textContent;
    expect(status()).toBe("Listening…");
    act(() => FakeRecognition.instances[0]!.onsoundstart?.());
    expect(status()).toBe("Hearing you…");
    act(() => FakeRecognition.instances[0]!.onsoundend?.());
    expect(status()).toBe("Listening…");
  });

  it("keeps listening through one silent stretch, then explains a silent microphone and stops", () => {
    vi.useFakeTimers();
    try {
      (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
      act(() => root.render(<ComposerMicButton onText={vi.fn()} />));
      act(() => mic()!.click());

      act(() => {
        vi.advanceTimersByTime(8000);
        FakeRecognition.instances[0]!.onerror?.({ error: "no-speech" });
        FakeRecognition.instances[0]!.onend?.();
      });
      expect(FakeRecognition.instances).toHaveLength(2);
      expect(mic()!.getAttribute("aria-pressed")).toBe("true");
      expect(host.querySelector('[role="alert"]')).toBeNull();

      act(() => {
        vi.advanceTimersByTime(8000);
        FakeRecognition.instances[1]!.onerror?.({ error: "no-speech" });
        FakeRecognition.instances[1]!.onend?.();
      });
      expect(FakeRecognition.instances).toHaveLength(2);
      expect(host.querySelector('[role="alert"]')?.textContent).toContain("No sound heard");
      expect(mic()!.getAttribute("aria-pressed")).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops an active session when the composer becomes disabled", () => {
    (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
    act(() => root.render(<ComposerMicButton onText={vi.fn()} />));
    act(() => mic()!.click());
    act(() => root.render(<ComposerMicButton onText={vi.fn()} disabled />));
    expect(FakeRecognition.instances[0]!.stop).toHaveBeenCalled();
  });
});
