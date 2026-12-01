import { markdownToPlainText } from "./markdown-plain-text";

// Long replies are read in full only up to this length; the rest stays on screen.
const MAX_SPOKEN_CHARS = 1200;
// Chrome silently stops utterances that run past about fifteen seconds, so speak in short pieces.
const CHUNK_CHARS = 140;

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

// Neural / cloud voices sound far more human than the classic offline ones (David, Zira, eSpeak).
const NATURAL_HINTS = [/natural/i, /neural/i, /online/i, /premium/i, /enhanced/i, /google/i, /siri/i, /samantha|ava|allison|aria|jenny|guy|libby|sonia|natasha|emma|brian/i];
const ROBOTIC_HINTS = [/espeak/i, /\bdavid\b/i, /\bzira\b/i, /\bmark\b/i, /compact/i, /fred|junior|ralph|albert|bad news|bells|boing|cellos|trinoids|whisper/i];

function voiceScore(voice: SpeechSynthesisVoice, lang: string): number {
  const voiceLang = voice.lang.replace("_", "-").toLowerCase();
  const wanted = lang.toLowerCase();
  const base = wanted.split("-")[0]!;
  let score = 0;
  if (voiceLang === wanted) score += 50;
  else if (voiceLang.startsWith(base)) score += 30;
  else return -1;
  NATURAL_HINTS.forEach((hint, index) => {
    if (hint.test(voice.name)) score += index < 6 ? 40 : 20;
  });
  if (ROBOTIC_HINTS.some((hint) => hint.test(voice.name))) score -= 40;
  if (voice.localService === false) score += 10;
  return score;
}

export function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = 0;
  for (const voice of voices) {
    const score = voiceScore(voice, lang);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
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
    utterance.rate = 1.03;
    if (index === chunks.length - 1) utterance.onend = done;
    utterance.onerror = (event) => {
      // A cancel from newer speech is not a failure of the reply the user is waiting for.
      if (event.error === "canceled" || event.error === "interrupted") return;
      done();
    };
    synth.speak(utterance);
  });
}
