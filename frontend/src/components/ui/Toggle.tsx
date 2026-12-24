"use client";

import { useId } from "react";

interface ToggleProps {
  label: string;
  /** one line on what turning it on does */
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** one line: the description is read by screen readers and shown as a tooltip */
  compact?: boolean;
}

/** An on/off setting that takes effect at once (a switch, not a checkbox in a form). */
export default function Toggle({ label, description, checked, onChange, disabled, compact = false }: ToggleProps) {
  const id = useId();
  return (
    <div className={`flex ${compact ? "items-center gap-2" : "items-start gap-3"}`} title={compact ? description : undefined}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-help` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-10 shrink-0 rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
          compact ? "" : "mt-0.5"
        } ${checked ? "bg-action border-action" : "border-line bg-line/20"}`}
      >
        <span
          aria-hidden="true"
          className={`absolute left-0 top-0.5 h-4.5 w-4.5 rounded-full transition-[translate] ${
            checked ? "translate-x-4.5 bg-on-action" : "translate-x-0.5 bg-graphite"
          }`}
        />
      </button>
      <span className="min-w-0">
        <span id={`${id}-label`} className={`block font-bold ${compact ? "text-caption sm:text-small" : "text-small"} ${disabled ? "text-graphite" : "text-ink"}`}>
          {label}
        </span>
        {description && (
          <span id={`${id}-help`} className={compact ? "sr-only" : "block text-caption text-graphite"}>
            {description}
          </span>
        )}
      </span>
    </div>
  );
}
