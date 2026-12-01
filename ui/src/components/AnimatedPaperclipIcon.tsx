import type { SVGProps } from "react";
import { cn } from "../lib/utils";
import { useBlockingPageGate } from "../hooks/usePageContentReady";
import { AGENT_WESOL_MARK_PATH } from "./PaperclipLockup";

export function AnimatedPaperclipIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 65 125"
      className={cn("paperclip-thinking-icon", className)}
      aria-hidden="true"
      {...props}
    >
      <path className="paperclip-thinking-icon-path" d={AGENT_WESOL_MARK_PATH} fill="currentColor" />
    </svg>
  );
}

/** Full-page loading state: a large, centered Agent-Wesol mark. */
export function PaperclipLoading({ className }: { className?: string }) {
  // While a full-page loading state is on screen the page has not loaded.
  useBlockingPageGate();
  return (
    <div
      role="status"
      className={cn("flex min-h-dvh w-full items-center justify-center", className)}
    >
      <AnimatedPaperclipIcon className="h-24 w-24 text-muted-foreground" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
