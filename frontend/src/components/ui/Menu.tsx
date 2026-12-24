"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import Icon from "@/components/ui/Icon";

export interface MenuItem {
  label: string;
  icon?: string;
  onSelect: () => void;
  /** "query" for a destructive item such as Sign out */
  tone?: "neutral" | "query";
  /** a count shown at the end of the item, such as reports waiting for review */
  badge?: string;
  /** a line drawn above the item, to start a new group */
  separated?: boolean;
}

interface MenuProps {
  /** the trigger's accessible name */
  label: string;
  /** the trigger's own text is its name; the label then only names the list */
  triggerSpeaks?: boolean;
  /** what the trigger shows */
  trigger: ReactNode;
  triggerClassName?: string;
  /** shown above the items, such as the signed-in email */
  header?: ReactNode;
  items: MenuItem[];
  /** where the list opens from the trigger */
  placement?: "below-end" | "above-start";
}

/**
 * A button that opens a list of actions: on click or Enter (never hover), arrow
 * keys move between items, Escape closes and returns focus to the button.
 */
export default function Menu({ label, triggerSpeaks, trigger, triggerClassName = "", header, items, placement = "below-end" }: MenuProps) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    itemRefs.current[0]?.focus();
    const outside = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", keys);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", keys);
    };
  }, [open]);

  const move = (from: number, step: number) => {
    const n = items.length;
    itemRefs.current[(from + step + n) % n]?.focus();
  };

  return (
    <div className="relative" ref={box}>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={triggerSpeaks ? undefined : label}
        onClick={() => setOpen((v) => !v)}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          aria-label={label}
          className={`absolute z-50 min-w-55 rounded-lg bg-sheet p-1.5 shadow-dialog ${
            placement === "below-end" ? "right-0 top-full mt-2" : "left-0 bottom-full mb-2"
          }`}
        >
          {header && <div className="px-2.5 py-2 mb-1 border-b border-rule">{header}</div>}
          {items.map((item, i) => (
            <button
              key={item.label}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  move(i, 1);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  move(i, -1);
                }
              }}
              className={`w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-small hover:bg-well focus:bg-well ${
                item.tone === "query" ? "text-query" : "text-ink"
              } ${item.separated ? "mt-1.5 border-t border-rule pt-2.5" : ""}`}
            >
              {item.icon && <Icon name={item.icon} size={18} />}
              <span className="flex-1">{item.label}</span>
              {item.badge && <span className="rounded-full bg-query-wash px-1.5 text-caption font-bold text-query">{item.badge}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
