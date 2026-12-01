// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TaskChatItem } from "@/components/task-chat/task-chat-model";
import { setVoicePrefs, VOICE_REPLY_FINISHED_EVENT } from "@/lib/voice-prefs";
import { useSpokenReplies } from "./useSpokenReplies";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class FakeUtterance {
  static all: FakeUtterance[] = [];
  lang = "";
  voice: unknown = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  constructor(public text: string) { FakeUtterance.all.push(this); }
}

function Harness({ items, chatKey = "chat-1" }: { items: TaskChatItem[]; chatKey?: string }) {
  useSpokenReplies(items, chatKey);
  return null;
}

const now = () => new Date().toISOString();
const reply = (id: string, text: string, extra: Record<string, unknown> = {}) =>
  ({ id, kind: "message", author: "agent", text, timestamp: now(), ...extra }) as unknown as TaskChatItem;
const human = (id: string, text: string) =>
  ({ id, kind: "message", author: "human", text, timestamp: now() }) as unknown as TaskChatItem;

let host: HTMLDivElement;
let root: Root;
const speak = vi.fn();
const cancel = vi.fn();
const render = (items: TaskChatItem[], chatKey?: string) => act(() => root.render(<Harness items={items} chatKey={chatKey} />));
const spoken = () => FakeUtterance.all.map((u) => u.text);

beforeEach(() => {
  FakeUtterance.all = [];
  speak.mockClear();
  cancel.mockClear();
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  Object.defineProperty(window, "speechSynthesis", {
    value: { speak: (u: FakeUtterance) => speak(u.text), cancel, getVoices: () => [] },
    configurable: true,
    writable: true,
  });
  setVoicePrefs({ speakReplies: false, conversation: false });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  delete (window as { speechSynthesis?: unknown }).speechSynthesis;
  setVoicePrefs({ speakReplies: false, conversation: false });
});

describe("useSpokenReplies", () => {
  it("reads a new finished agent reply aloud once, as plain text", () => {
    setVoicePrefs({ speakReplies: true });
    render([human("h1", "hello")]);
    render([human("h1", "hello"), reply("a1", "**Yes** — I hear you.")]);
    render([human("h1", "hello"), reply("a1", "**Yes** — I hear you."), human("h2", "ok")]);
    expect(spoken()).toEqual(["Yes — I hear you."]);
  });

  it("never reads replies that were already in the chat when it opened", () => {
    setVoicePrefs({ speakReplies: true });
    render([human("h1", "hello"), reply("old", "An earlier answer.")]);
    render([human("h1", "hello"), reply("old", "An earlier answer."), human("h2", "next")]);
    expect(spoken()).toEqual([]);
  });

  it("skips history that loads late, because it is older than the visit", () => {
    setVoicePrefs({ speakReplies: true });
    render([human("h1", "now")]);
    const older = new Date(Date.now() - 60_000).toISOString();
    render([reply("late-old", "Loaded from history.", { timestamp: older }), human("h1", "now")]);
    expect(spoken()).toEqual([]);
  });

  it("stays quiet while read-aloud is off, and does not read the missed reply when it is turned on", () => {
    render([human("h1", "hello")]);
    render([human("h1", "hello"), reply("a1", "A silent reply.")]);
    expect(spoken()).toEqual([]);
    setVoicePrefs({ speakReplies: true });
    render([human("h1", "hello"), reply("a1", "A silent reply.")]);
    expect(spoken()).toEqual([]);
  });

  it("waits for a streaming reply to finish, and ignores progress updates and quick receipts", () => {
    setVoicePrefs({ speakReplies: true });
    render([human("h1", "hello")]);
    render([human("h1", "hello"), reply("a1", "Partial…", { streaming: true })]);
    render([human("h1", "hello"), reply("p1", "Working on it", { channel: "progress" })]);
    render([human("h1", "hello"), reply("r1", "Got it, one moment.", { origin: "fast_response" })]);
    expect(spoken()).toEqual([]);
    render([human("h1", "hello"), reply("a1", "The full answer.")]);
    expect(spoken()).toEqual(["The full answer."]);
  });

  it("announces when a reply has been read to the end", () => {
    setVoicePrefs({ speakReplies: true });
    const finished = vi.fn();
    window.addEventListener(VOICE_REPLY_FINISHED_EVENT, finished);
    render([human("h1", "hello")]);
    render([human("h1", "hello"), reply("a1", "Done.")]);
    expect(finished).not.toHaveBeenCalled();
    act(() => FakeUtterance.all.at(-1)!.onend?.());
    expect(finished).toHaveBeenCalledOnce();
    window.removeEventListener(VOICE_REPLY_FINISHED_EVENT, finished);
  });

  it("stops speaking when read-aloud is turned off", () => {
    setVoicePrefs({ speakReplies: true });
    render([human("h1", "hello")]);
    cancel.mockClear();
    act(() => setVoicePrefs({ speakReplies: false }));
    expect(cancel).toHaveBeenCalled();
  });
});
