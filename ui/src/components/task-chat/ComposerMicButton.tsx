import { useCallback, useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onsoundstart: (() => void) | null;
  onsoundend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => RecognitionInstance;

export function getSpeechRecognition(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed": "Microphone blocked. Allow it from the address bar, then try again.",
  "service-not-allowed": "Speech recognition is not allowed in this browser.",
  "audio-capture": "No microphone found.",
  network: "Speech service unreachable. Check your connection.",
};

const NO_SOUND_MESSAGE =
  "No sound heard. Choose your microphone in Chrome (the mic icon in the address bar) and in Windows Sound settings.";
// Chrome reports "no-speech" after about eight silent seconds; two in a row means the wrong or a muted microphone.
const MAX_SILENT_RUNS = 2;

// A restart this soon after a start means recognition is failing, not just idling.
const MIN_RUN_BEFORE_RESTART_MS = 800;

interface ComposerMicButtonProps {
  /** Receives each finished phrase, already trimmed. */
  onText: (text: string) => void;
  disabled?: boolean;
  className?: string;
}

/** Dictation through the browser's built-in speech recognition. Renders nothing where it is unsupported. */
export function ComposerMicButton({ onText, disabled, className }: ComposerMicButtonProps) {
  const Recognition = getSpeechRecognition();
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [interim, setInterim] = useState("");
  const [hearing, setHearing] = useState(false);
  const silentRunsRef = useRef(0);
  const recognitionRef = useRef<RecognitionInstance | null>(null);
  const wantedRef = useRef(false);
  const startedAtRef = useRef(0);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const stop = useCallback(() => {
    wantedRef.current = false;
    recognitionRef.current?.stop();
    setListening(false);
    setInterim("");
    setHearing(false);
  }, []);

  const start = useCallback(() => {
    if (!Recognition) return;
    const recognition = new Recognition();
    recognition.lang = (typeof navigator !== "undefined" && navigator.language) || "en-AU";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onsoundstart = () => {
      silentRunsRef.current = 0;
      setHearing(true);
    };
    recognition.onsoundend = () => setHearing(false);
    recognition.onresult = (event) => {
      silentRunsRef.current = 0;
      let pending = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0].transcript.trim();
        if (!result.isFinal) {
          pending = `${pending} ${text}`.trim();
          continue;
        }
        if (text) onTextRef.current(text);
      }
      // Show what is being heard so a pause before the words land does not look like silence.
      setInterim(pending);
    };
    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      if (event.error === "no-speech") {
        silentRunsRef.current += 1;
        if (silentRunsRef.current >= MAX_SILENT_RUNS) {
          wantedRef.current = false;
          setError(NO_SOUND_MESSAGE);
        }
        return;
      }
      wantedRef.current = false;
      setError(ERROR_MESSAGES[event.error] ?? `Voice input stopped (${event.error}).`);
    };
    recognition.onend = () => {
      const ranLongEnough = Date.now() - startedAtRef.current > MIN_RUN_BEFORE_RESTART_MS;
      if (wantedRef.current && ranLongEnough) {
        // The browser ends a session after a pause; keep listening until the user stops.
        start();
        return;
      }
      wantedRef.current = false;
      setListening(false);
      setInterim("");
      setHearing(false);
    };
    recognitionRef.current = recognition;
    wantedRef.current = true;
    startedAtRef.current = Date.now();
    try {
      recognition.start();
      setError(null);
      setListening(true);
    } catch {
      wantedRef.current = false;
      setListening(false);
    }
  }, [Recognition]);

  useEffect(() => () => {
    wantedRef.current = false;
    recognitionRef.current?.abort();
  }, []);

  useEffect(() => {
    if (disabled && wantedRef.current) stop();
  }, [disabled, stop]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 8000);
    return () => clearTimeout(timer);
  }, [error]);

  if (!Recognition) return null;

  return (
    <>
      {error ? (
        <span role="alert" className="max-w-48 truncate text-xs text-destructive" title={error}>
          {error}
        </span>
      ) : listening ? (
        <span
          role="status"
          data-testid="task-chat-composer-mic-status"
          className="max-w-56 truncate text-xs italic text-muted-foreground"
          title={interim || (hearing ? "Hearing you" : "Listening")}
        >
          {interim || (hearing ? "Hearing you…" : "Listening…")}
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => {
          if (listening) {
            stop();
            return;
          }
          silentRunsRef.current = 0;
          start();
        }}
        disabled={disabled && !listening}
        aria-pressed={listening}
        aria-label={listening ? "Stop voice input" : "Start voice input"}
        title={listening ? "Stop voice input" : "Speak your message"}
        data-testid="task-chat-composer-mic"
        data-slot="icon-button"
        className={cn(
          "flex size-8 min-h-8 min-w-8 shrink-0 aspect-square items-center justify-center rounded-full transition-colors disabled:opacity-50",
          listening
            ? "animate-pulse bg-destructive/15 text-destructive"
            : "text-muted-foreground hover:bg-accent hover:text-foreground",
          className,
        )}
      >
        <Mic className="h-4 w-4" aria-hidden />
      </button>
    </>
  );
}
