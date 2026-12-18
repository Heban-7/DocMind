"use client";

import { useId } from "react";

interface ToggleProps {
  label: string;
  /** one line on what turning it on does */
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** An on/off setting that takes effect at once (a switch, not a checkbox in a form). */
export default function Toggle({ label, description, checked, onChange, disabled }: ToggleProps) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-help` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-10 shrink-0 rounded-full border transition-colors disabled:opacity-40 ${
          checked ? "bg-ink border-ink" : "bg-well border-line"
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute left-0 top-0.5 h-4.5 w-4.5 rounded-full transition-[translate] ${
            checked ? "translate-x-4.5 bg-on-ink" : "translate-x-0.5 bg-graphite"
          }`}
        />
      </button>
      <span className="min-w-0">
        <span id={`${id}-label`} className="block text-small font-bold text-ink">
          {label}
        </span>
        {description && (
          <span id={`${id}-help`} className="block text-caption text-graphite">
            {description}
          </span>
        )}
      </span>
    </div>
  );
}
