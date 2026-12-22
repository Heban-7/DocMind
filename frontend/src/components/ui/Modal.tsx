"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** visually hide the title (it still names the dialog for screen readers) */
  hideTitle?: boolean;
  className?: string;
  /**
   * "dialog" is centred; "drawer" comes in full height from the left (menus on
   * small screens); "sheet" fills a phone screen and is a centred dialog from sm up
   */
  variant?: "dialog" | "drawer" | "sheet";
  children: React.ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A dialog that behaves like one: focus moves into it, Tab stays inside it,
 * Escape closes it, and focus goes back to what opened it.
 */
export default function Modal({ open, onClose, title, hideTitle, className = "", variant = "dialog", children }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const box = ref.current;
    const first = box?.querySelector<HTMLElement>(FOCUSABLE);
    (first || box)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !box) return;
      const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const head = items[0];
      const tail = items[items.length - 1];
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  const drawer = variant === "drawer";
  const sheet = variant === "sheet";
  // on document.body: a parent with a backdrop filter would otherwise become
  // the frame of this fixed overlay and clip it
  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex bg-black/60 ${
        drawer ? "items-stretch justify-start" : sheet ? "items-stretch justify-center sm:items-center sm:p-4" : "items-center justify-center p-4"
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`bg-sheet border-rule shadow-dialog outline-none ${
          drawer ? "h-full w-75 max-w-[85vw] border-r overflow-y-auto" : sheet ? "sm:border sm:rounded-md" : "border rounded-md"
        } ${className}`}
      >
        <h2 id={titleId} className={hideTitle ? "sr-only" : "text-title font-bold text-ink"}>
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}
