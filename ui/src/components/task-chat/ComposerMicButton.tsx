import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Phone, PhoneOff, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { speechOutputSupported, stopSpeaking } from "@/lib/speak";
import { getVoicePrefs, setVoicePrefs, useVoicePrefs, VOICE_REPLY_FINISHED_EVENT } from "@/lib/voice-prefs";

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
// In a voice conversation, this much quiet after a finished phrase sends the message.
const AUTO_SEND_PAUSE_MS = 1100;
// If a reply never finishes being read (error, no reply), listen again after this long.
const RESUME_FALLBACK_MS = 90_000;

interface ComposerMicButtonProps {
  /** Receives each finished phrase, already trimmed. */
  onText: (text: string) => void;
  /** Sends the message; called by a hands-free voice conversation after the speaker pauses. */
  onAutoSend?: () => void;
  disabled?: boolean;
  className?: string;
}

const iconButtonClasses =
  "flex size-8 min-h-8 min-w-8 shrink-0 aspect-square items-center justify-center rounded-full transition-colors disabled:opacity-50";

/** Voice for the chat box: dictation, reading replies aloud, and a hands-free conversation. Parts the browser lacks are hidden. */
export function ComposerMicButton({ onText, onAutoSend, disabled, className }: ComposerMicButtonProps) {
  const Recognition = getSpeechRecognition();
  const canSpeak = speechOutputSupported();
  const prefs = useVoicePrefs();
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [interim, setInterim] = useState("");
  const [hearing, setHearing] = useState(false);
  const silentRunsRef = useRef(0);
  const recognitionRef = useRef<RecognitionInstance | null>(null);
  const wantedRef = useRef(false);
  const startedAtRef = useRef(0);
  const autoSendTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingResumeRef = useRef(false);
  const startRef = useRef<() => void>(() => {});
  const onTextRef = useRef(onText);
  onTextRef.current = onText;
  const onAutoSendRef = useRef(onAutoSend);
  onAutoSendRef.current = onAutoSend;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const clearTimers = useCallback(() => {
    if (autoSendTimerRef.current) clearTimeout(autoSendTimerRef.current);
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    autoSendTimerRef.current = null;
    resumeTimerRef.current = null;
  }, []);

  const stop = useCallback(() => {
    wantedRef.current = false;
    pendingResumeRef.current = false;
    clearTimers();
    recognitionRef.current?.stop();
    setListening(false);
    setInterim("");
    setHearing(false);
  }, [clearTimers]);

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
      // Anything heard means the speaker is not finished yet.
      if (autoSendTimerRef.current) clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
      let pending = "";
      let gotFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0].transcript.trim();
        if (!result.isFinal) {
          pending = `${pending} ${text}`.trim();
          continue;
        }
        if (text) {
          onTextRef.current(text);
          gotFinal = true;
        }
      }
      // Show what is being heard so a pause before the words land does not look like silence.
      setInterim(pending);
      if (gotFinal && !pending && getVoicePrefs().conversation && onAutoSendRef.current) {
        autoSendTimerRef.current = setTimeout(() => {
          autoSendTimerRef.current = null;
          stop();
          onAutoSendRef.current?.();
          // If the reply is never read out, do not leave the conversation silent.
          resumeTimerRef.current = setTimeout(() => {
            resumeTimerRef.current = null;
            if (getVoicePrefs().conversation && !wantedRef.current) startRef.current();
          }, RESUME_FALLBACK_MS);
        }, AUTO_SEND_PAUSE_MS);
      }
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
  }, [Recognition, stop]);
  startRef.current = start;

  // Hands-free: when a reply has been read out, listen again.
  useEffect(() => {
    const onReplyFinished = () => {
      if (!getVoicePrefs().conversation || wantedRef.current) return;
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
      if (disabledRef.current) {
        pendingResumeRef.current = true;
        return;
      }
      silentRunsRef.current = 0;
      startRef.current();
    };
    window.addEventListener(VOICE_REPLY_FINISHED_EVENT, onReplyFinished);
    return () => window.removeEventListener(VOICE_REPLY_FINISHED_EVENT, onReplyFinished);
  }, []);

  useEffect(() => {
    if (!disabled && pendingResumeRef.current && getVoicePrefs().conversation && !wantedRef.current) {
      pendingResumeRef.current = false;
      silentRunsRef.current = 0;
      startRef.current();
    }
  }, [disabled]);

  // Turning the conversation on starts listening; turning it off stops.
  const conversationRef = useRef(prefs.conversation);
  useEffect(() => {
    const was = conversationRef.current;
    conversationRef.current = prefs.conversation;
    if (prefs.conversation && !was && Recognition && !wantedRef.current && !disabledRef.current) {
      silentRunsRef.current = 0;
      stopSpeaking();
      startRef.current();
    } else if (!prefs.conversation && was) {
      stop();
    }
  }, [prefs.conversation, Recognition, stop]);

  useEffect(() => () => {
    wantedRef.current = false;
    clearTimers();
    recognitionRef.current?.abort();
  }, [clearTimers]);

  useEffect(() => {
    if (disabled && wantedRef.current) stop();
  }, [disabled, stop]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 8000);
    return () => clearTimeout(timer);
  }, [error]);

  if (!Recognition && !canSpeak) return null;

  const statusText = interim || (hearing ? "Hearing you…" : "Listening…");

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
          title={statusText}
        >
          {statusText}
        </span>
      ) : null}
      {canSpeak ? (
        <button
          type="button"
          onClick={() => {
            if (prefs.speakReplies) stopSpeaking();
            setVoicePrefs(prefs.speakReplies ? { speakReplies: false, conversation: false } : { speakReplies: true });
          }}
          aria-pressed={prefs.speakReplies}
          aria-label={prefs.speakReplies ? "Stop reading replies aloud" : "Read replies aloud"}
          title={prefs.speakReplies ? "Replies are read aloud. Click to turn off" : "Read replies aloud"}
          data-testid="task-chat-composer-speak"
          data-slot="icon-button"
          className={cn(
            iconButtonClasses,
            prefs.speakReplies ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          {prefs.speakReplies ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
        </button>
      ) : null}
      {canSpeak && Recognition && onAutoSend ? (
        <button
          type="button"
          onClick={() => setVoicePrefs({ conversation: !prefs.conversation })}
          disabled={disabled && !prefs.conversation}
          aria-pressed={prefs.conversation}
          aria-label={prefs.conversation ? "End voice conversation" : "Start voice conversation"}
          title={
            prefs.conversation
              ? "Voice conversation is on: speak, pause to send, listen to the reply. Click to end"
              : "Voice conversation: speak, pause to send, hear the reply, repeat"
          }
          data-testid="task-chat-composer-conversation"
          data-slot="icon-button"
          className={cn(
            iconButtonClasses,
            prefs.conversation ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          {prefs.conversation ? <PhoneOff className="h-4 w-4" aria-hidden /> : <Phone className="h-4 w-4" aria-hidden />}
        </button>
      ) : null}
      {Recognition ? (
        <button
          type="button"
          onClick={() => {
            if (listening) {
              stop();
              return;
            }
            // Starting to talk interrupts a reply that is still being read.
            stopSpeaking();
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
            iconButtonClasses,
            listening
              ? "animate-pulse bg-destructive/15 text-destructive"
              : "text-muted-foreground hover:bg-accent hover:text-foreground",
            className,
          )}
        >
          <Mic className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
    </>
  );
}
