"use client";

import { useRef } from "react";

import Icon from "@/components/ui/Icon";

export interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: string;
}

interface SegmentedControlProps<T extends string> {
  /** names the group for screen readers, such as "Search" */
  label: string;
  options: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
}

/** One choice among two to four: a radio group drawn as joined buttons. Arrow keys move the choice. */
export default function SegmentedControl<T extends string>({ label, options, value, onChange, size = "md" }: SegmentedControlProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (i: number) => {
    const next = options[(i + options.length) % options.length];
    onChange(next.value);
    refs.current[(i + options.length) % options.length]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full p-0.5 ring-1 ring-line/60">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                pick(i + 1);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                pick(i - 1);
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-full font-bold transition-colors ${
              size === "sm" ? "h-7 px-2.5 text-caption" : "h-8 px-3 text-small"
            } ${on ? "bg-highlight-wash text-brand-strong" : "text-graphite hover:bg-line/20 hover:text-ink"}`}
          >
            {o.icon && <Icon name={o.icon} size={size === "sm" ? 14 : 16} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
