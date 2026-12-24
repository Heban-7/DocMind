"use client";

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

interface AppShellProps {
  /** the page's h1 */
  title: string;
  /** keep the h1 for screen readers but do not show it (the chat names itself in its content) */
  hideTitle?: boolean;
  /** controls above the page content, at the right */
  actions?: React.ReactNode;
  /** the page manages its own scrolling and padding (the chat) */
  fullBleed?: boolean;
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
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace("/login");
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-paper text-graphite" role="status">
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

function Frame({ title, hideTitle, actions, fullBleed, rail, children }: AppShellProps) {
  const [drawer, setDrawer] = useState(false);

  return (
    <div className="flex h-screen bg-paper text-ink">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-70 flex-col border-r border-rule bg-sheet py-4 md:flex">
        <Rail handlers={rail} />
      </aside>

      <Modal open={drawer} onClose={() => setDrawer(false)} title="Menu" hideTitle variant="drawer" className="relative flex flex-col bg-sheet py-4">
        <div className="absolute right-2 top-2">
          <IconButton icon="close" label="Close the menu" onClick={() => setDrawer(false)} />
        </div>
        <Rail handlers={rail} onNavigate={() => setDrawer(false)} />
      </Modal>

      <div className="flex h-screen min-w-0 flex-1 flex-col md:ml-70">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-rule bg-sheet px-2 sm:px-4">
          <div className="md:hidden">
            <IconButton icon="menu" label="Open the menu: pages, library and account" onClick={() => setDrawer(true)} />
          </div>
          <h1 className={hideTitle ? "sr-only" : "min-w-0 flex-1 truncate text-title font-bold"}>{title}</h1>
        </header>
        <OfflineBanner />
        {fullBleed ? (
          <main className="relative flex min-h-0 flex-1 flex-col">{children}</main>
        ) : (
          <main className="relative min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-7xl px-4 py-6">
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
    <p role="alert" className="mb-4 rounded-md border border-query/40 bg-query-wash px-3 py-2 text-small text-query">
      {message}
    </p>
  );
}
