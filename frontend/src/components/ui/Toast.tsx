"use client";

import { useEffect } from "react";

import Icon from "@/components/ui/Icon";

interface ToastProps {
  /** what just happened, in the past tense of the action ("Message sent") */
  message: string | null;
  tone?: "neutral" | "tick" | "query";
  onDone: () => void;
  /** milliseconds on screen; errors stay until dismissed */
  duration?: number;
}

/** A short confirmation at the bottom of the screen, announced to screen readers. */
export default function Toast({ message, tone = "neutral", onDone, duration = 4000 }: ToastProps) {
  useEffect(() => {
    if (!message || tone === "query") return;
    const t = setTimeout(onDone, duration);
    return () => clearTimeout(t);
  }, [message, tone, duration, onDone]);

  return (
    <div
      role={tone === "query" ? "alert" : "status"}
      className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 flex justify-end pointer-events-none"
    >
      {message && (
        <div className="pointer-events-auto flex items-center gap-2 rounded-md border border-rule bg-sheet text-ink shadow-dialog px-4 py-3 text-small max-w-md">
          <Icon
            name={tone === "query" ? "error" : tone === "tick" ? "check_circle" : "info"}
            className={tone === "query" ? "text-query" : tone === "tick" ? "text-tick" : "text-graphite"}
          />
          <span className="min-w-0">{message}</span>
          <button type="button" onClick={onDone} aria-label="Dismiss" className="ml-2 rounded-sm p-1 text-graphite hover:bg-well">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
