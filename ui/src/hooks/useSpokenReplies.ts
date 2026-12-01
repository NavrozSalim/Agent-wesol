import { useEffect, useRef } from "react";
import type { TaskChatItem, TaskChatMessageItem } from "@/components/task-chat/task-chat-model";
import { speak, speechTextFromMarkdown, stopSpeaking } from "@/lib/speak";
import { useVoicePrefs, VOICE_REPLY_FINISHED_EVENT } from "@/lib/voice-prefs";

// History that loads a moment after the chat opens is older than the visit; never read it out.
const HISTORY_SLACK_MS = 2000;
const BASELINE_FALLBACK_MS = 3000;

function isFinishedAgentReply(item: TaskChatItem): item is TaskChatMessageItem {
  return (
    item.kind === "message" &&
    item.author === "agent" &&
    !item.streaming &&
    !item.interstitial &&
    !item.optimistic &&
    item.origin !== "fast_response" &&
    item.channel !== "progress" &&
    item.text.trim().length > 0
  );
}

/** Reads each new finished agent reply aloud while "read replies aloud" is on. Replies already in the chat are never read. */
export function useSpokenReplies(items: readonly TaskChatItem[], chatKey: string): void {
  const { speakReplies } = useVoicePrefs();
  const seenRef = useRef(new Set<string>());
  const baselineRef = useRef(false);
  const mountedAtRef = useRef(Date.now());
  const chatKeyRef = useRef(chatKey);

  if (chatKeyRef.current !== chatKey) {
    // A different chat: start over so its history is treated as history.
    chatKeyRef.current = chatKey;
    seenRef.current = new Set();
    baselineRef.current = false;
    mountedAtRef.current = Date.now();
  }

  useEffect(() => {
    const replies = items.filter(isFinishedAgentReply);
    if (!baselineRef.current) {
      for (const reply of replies) seenRef.current.add(reply.id);
      if (items.length > 0 || Date.now() - mountedAtRef.current > BASELINE_FALLBACK_MS) baselineRef.current = true;
      return;
    }
    const fresh: string[] = [];
    for (const reply of replies) {
      if (seenRef.current.has(reply.id)) continue;
      seenRef.current.add(reply.id);
      const at = reply.timestamp ? Date.parse(reply.timestamp) : NaN;
      if (Number.isFinite(at) && at < mountedAtRef.current - HISTORY_SLACK_MS) continue;
      const text = speechTextFromMarkdown(reply.text);
      if (text) fresh.push(text);
    }
    if (!speakReplies || fresh.length === 0) return;
    speak(fresh.join(" "), () => window.dispatchEvent(new Event(VOICE_REPLY_FINISHED_EVENT)));
  }, [items, speakReplies]);

  useEffect(() => {
    if (!speakReplies) stopSpeaking();
  }, [speakReplies]);

  useEffect(() => () => stopSpeaking(), []);
}
