import { markdownToPlainText } from "./markdown-plain-text";

// Long replies are read in full only up to this length; the rest stays on screen.
const MAX_SPOKEN_CHARS = 1200;
// Chrome silently stops utterances that run past about fifteen seconds, so speak in short pieces.
const CHUNK_CHARS = 220;

export function speechOutputSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

/** Plain, speakable text from an agent's markdown reply. */
export function speechTextFromMarkdown(markdown: string): string {
  return markdownToPlainText(markdown)
    .replace(/https?:\/\/\S+/g, "link")
    .replace(/\s+/g, " ")
    .trim();
}

/** Split into sentence-sized pieces, none longer than `limit` unless a single word is. */
export function splitForSpeech(text: string, limit = CHUNK_CHARS): string[] {
  const sentences = text.match(/[^.!?…]+[.!?…]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let line = "";
  const flush = () => {
    if (line.trim()) chunks.push(line.trim());
    line = "";
  };
  for (const sentence of sentences) {
    if (line && line.length + sentence.length > limit) flush();
    if (sentence.length <= limit) {
      line += sentence;
      continue;
    }
    for (const word of sentence.split(/\s+/)) {
      if (line && line.length + word.length + 1 > limit) flush();
      line += `${line ? " " : ""}${word}`;
    }
  }
  flush();
  return chunks;
}

let speakingText: string | null = null;
const speakingListeners = new Set<() => void>();
function setSpeakingText(text: string | null) {
  if (speakingText === text) return;
  speakingText = text;
  speakingListeners.forEach((listener) => listener());
}
/** The text currently being read aloud, or null. For showing which reply is playing. */
export function getSpeakingText(): string | null {
  return speakingText;
}
export function subscribeSpeaking(listener: () => void): () => void {
  speakingListeners.add(listener);
  return () => {
    speakingListeners.delete(listener);
  };
}

export function stopSpeaking(): void {
  if (!speechOutputSupported()) return;
  // Cancelling is deliberate here, so the interrupted speech must not report "finished".
  generation += 1;
  window.speechSynthesis.cancel();
  setSpeakingText(null);
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const base = lang.split("-")[0]!.toLowerCase();
  return (
    voices.find((voice) => voice.lang.toLowerCase() === lang.toLowerCase()) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(base))
  );
}

let generation = 0;

/** Reads the text aloud, replacing anything already being read. `onDone` runs once, even on failure, but not if newer speech replaced this. */
export function speak(text: string, onDone?: () => void): void {
  const spoken = text.slice(0, MAX_SPOKEN_CHARS);
  if (!speechOutputSupported() || !spoken.trim()) {
    onDone?.();
    return;
  }
  const mine = ++generation;
  const synth = window.speechSynthesis;
  synth.cancel();
  const chunks = splitForSpeech(spoken);
  const lang = (typeof navigator !== "undefined" && navigator.language) || "en-AU";
  const voice = pickVoice(lang);
  let finished = false;
  setSpeakingText(text);
  const done = () => {
    if (finished || mine !== generation) return;
    finished = true;
    setSpeakingText(null);
    onDone?.();
  };
  chunks.forEach((chunk, index) => {
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = lang;
    if (voice) utterance.voice = voice;
    if (index === chunks.length - 1) utterance.onend = done;
    utterance.onerror = (event) => {
      // A cancel from newer speech is not a failure of the reply the user is waiting for.
      if (event.error === "canceled" || event.error === "interrupted") return;
      done();
    };
    synth.speak(utterance);
  });
}
