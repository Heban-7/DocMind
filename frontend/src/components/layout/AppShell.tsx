"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { LibraryProvider } from "@/components/layout/Library";
import OfflineBanner from "@/components/layout/OfflineBanner";
import Rail, { type RailHandlers } from "@/components/layout/Rail";
import Icon from "@/components/ui/Icon";
import IconButton from "@/components/ui/IconButton";
import Modal from "@/components/ui/Modal";
import Panel from "@/components/ui/Panel";
import { useAuth } from "@/context/AuthContext";
import { API_IS_LOCAL } from "@/lib/api";

interface AppShellProps {
  /** the page's h1 */
  title: string;
  /** keep the h1 for screen readers but do not show it (the chat names itself in its content) */
  hideTitle?: boolean;
  /** controls above the page content, at the right */
  actions?: React.ReactNode;
  /** the page manages its own scrolling and padding (the chat) */
  fullBleed?: boolean;
  /** an X at the top right that leaves this page for the one it was opened from */
  close?: { href: string; label: string };
  /** fills the space behind the page and its title (the sky of a new chat) */
  backdrop?: React.ReactNode;
  /** what the chat wires into the rail */
  rail?: RailHandlers;
  children: React.ReactNode;
}

/**
 * The frame of every signed-in page: the rail (pages, library, upload,
 * account) at the left, or in a drawer on phones, and the page beside it.
 */
export default function AppShell(props: AppShellProps) {
  const router = useRouter();
  const { isAuthenticated, isLoading, isOffline } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !isOffline) router.replace("/login");
  }, [isLoading, isAuthenticated, isOffline, router]);

  // still signed in on this device: wait for the server instead of asking for the password again
  if (isOffline && !isAuthenticated) {
    return (
      <main className="ground flex min-h-dvh flex-col items-center justify-center px-6 text-center text-ink">
        <h1 className="font-display text-display font-semibold">DocMind&apos;s server isn&apos;t answering</h1>
        <p role="status" className="mt-4 max-w-xl text-lead text-graphite">
          {API_IS_LOCAL ? (
            <>
              Open a terminal in the DocMind folder and run <code className="font-mono whitespace-nowrap text-ink">uv run python run_dev.py</code>. This page opens by
              itself once the server is up.
            </>
          ) : (
            "This page opens by itself once it is back. You are still signed in."
          )}
        </p>
      </main>
    );
  }

  if (isLoading || !isAuthenticated) {
    return (
      <div className="ground flex min-h-dvh items-center justify-center gap-2 text-graphite" role="status">
        <Icon name="progress_activity" className="animate-spin" />
        Checking your sign-in…
      </div>
    );
  }

  return (
    <LibraryProvider>
      <Frame {...props} />
    </LibraryProvider>
  );
}

function Frame({ title, hideTitle, actions, close, fullBleed, backdrop, rail, children }: AppShellProps) {
  const [drawer, setDrawer] = useState(false);

  return (
    <div className="ground flex h-dvh text-ink">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-70 flex-col border-r border-rule/60 bg-paper/60 py-4 md:flex">
        <Rail handlers={rail} />
      </aside>

      <Modal open={drawer} onClose={() => setDrawer(false)} title="Menu" hideTitle variant="drawer" className="relative flex flex-col py-4">
        <div className="absolute right-2 top-2">
          <IconButton icon="close" label="Close the menu" onClick={() => setDrawer(false)} />
        </div>
        <Rail handlers={rail} onNavigate={() => setDrawer(false)} />
      </Modal>

      <div className="relative isolate flex h-dvh min-w-0 flex-1 flex-col md:ml-70">
        {backdrop}
        <header className="flex h-16 shrink-0 items-center gap-2 px-2 sm:px-6">
          <div className="md:hidden">
            <IconButton icon="menu" label="Open the menu: pages, library and account" onClick={() => setDrawer(true)} />
          </div>
          <h1 className={hideTitle ? "sr-only" : "min-w-0 flex-1 truncate text-title font-semibold"}>{title}</h1>
          {close && (
            <Link
              href={close.href}
              aria-label={close.label}
              title={close.label}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-glass text-ink hover:bg-well"
            >
              <Icon name="close" size={22} />
            </Link>
          )}
        </header>
        <OfflineBanner />
        {fullBleed ? (
          <main className="relative flex min-h-0 flex-1 flex-col">{children}</main>
        ) : (
          <main className="relative min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-7xl px-4 pt-2 pb-10 sm:px-6">
              {actions && <div className="mb-4 flex flex-wrap items-center justify-end gap-2">{actions}</div>}
              {children}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}

/** A titled sheet; kept as the name the pages already use. */
export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <Panel title={title} className={className}>
      {children}
    </Panel>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 rounded-md bg-query-wash px-4 py-3 text-small text-query">
      {message}
    </p>
  );
}
