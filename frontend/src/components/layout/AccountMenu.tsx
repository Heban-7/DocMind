"use client";

import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";

/**
 * The account button at the top right: opens on click or Enter (not hover),
 * so keyboard and touch users can reach Sign out too.
 */
export default function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!user) return null;

  return (
    <div className="relative" ref={box}>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${user.email}`}
        className="w-9 h-9 rounded-full bg-primary text-on-primary font-bold text-sm flex items-center justify-center shadow-sm cursor-pointer"
      >
        {user.email.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-11 min-w-[220px] bg-white dark:bg-[#0c1021] border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xl z-50 fade-in"
        >
          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[200px]">{user.email}</p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">Signed in</p>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logout();
            }}
            className="w-full flex items-center justify-center gap-1.5 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 py-1.5 px-3 rounded-lg font-medium"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">logout</span>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
