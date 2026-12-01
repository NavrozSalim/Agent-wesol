import { useSyncExternalStore } from "react";

const STORAGE_KEY = "agent-wesol.voice";

export interface VoicePrefs {
  /** Read each new agent reply aloud. */
  speakReplies: boolean;
  /** Hands-free: listen, send after a pause, read the reply, listen again. Implies speakReplies. */
  conversation: boolean;
}

const DEFAULTS: VoicePrefs = { speakReplies: false, conversation: false };

function readStored(): VoicePrefs {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<VoicePrefs>;
    const conversation = parsed.conversation === true;
    return { conversation, speakReplies: conversation || parsed.speakReplies === true };
  } catch {
    return DEFAULTS;
  }
}

let current: VoicePrefs = typeof window === "undefined" ? DEFAULTS : readStored();
const listeners = new Set<() => void>();

export function getVoicePrefs(): VoicePrefs {
  return current;
}

export function setVoicePrefs(patch: Partial<VoicePrefs>): void {
  const merged = { ...current, ...patch };
  const next: VoicePrefs = {
    conversation: merged.conversation,
    // A hands-free conversation needs the replies read out, so turning it on turns reading on.
    speakReplies: merged.conversation || merged.speakReplies,
  };
  if (next.conversation === current.conversation && next.speakReplies === current.speakReplies) return;
  current = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private mode or blocked storage: the setting still applies for this tab.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useVoicePrefs(): VoicePrefs {
  return useSyncExternalStore(subscribe, getVoicePrefs, getVoicePrefs);
}

/** Fired on window once a spoken reply has been read to the end (or could not be). */
export const VOICE_REPLY_FINISHED_EVENT = "agent-wesol:voice-reply-finished";
