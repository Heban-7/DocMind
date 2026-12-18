"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/context/AuthContext";
import Icon from "@/components/ui/Icon";

export const APP_LINKS = [
  { href: "/dashboard", label: "Chat", icon: "chat" },
  { href: "/review", label: "Review", icon: "fact_check" },
  { href: "/usage", label: "Usage", icon: "payments" },
  { href: "/benchmarks", label: "Benchmarks", icon: "monitoring" },
];

/** The frame of the signed-in pages other than the chat: a top bar and the page. */
export default function AppShell({ title, actions, children }: { title: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading, logout } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace("/login");
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper text-graphite" role="status">
        <Icon name="progress_activity" className="animate-spin mr-2" />
        Checking your sign-in…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-30 bg-sheet border-b border-rule">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4">
          <Link href="/dashboard" className="flex items-center gap-2 shrink-0" aria-label="DocMind, back to the chat">
            <Image src="/logo.jpg" alt="" width={28} height={28} className="w-7 h-7 rounded-md object-cover" />
            <span className="font-bold hidden sm:inline">DocMind</span>
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 overflow-x-auto">
            {APP_LINKS.map((l) => {
              const active = pathname === l.href || (l.href !== "/dashboard" && pathname.startsWith(l.href));
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-small whitespace-nowrap ${
                    active ? "bg-ink/8 text-ink font-bold" : "text-ink hover:bg-well"
                  }`}
                >
                  <Icon name={l.icon} size={18} />
                  {/* icons only on phones; the word stays for screen readers */}
                  <span className="sr-only sm:not-sr-only">{l.label}</span>
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            className="ml-auto text-small text-graphite hover:text-query flex items-center gap-1 shrink-0 p-1.5 rounded-md"
          >
            <Icon name="logout" size={18} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h1 className="text-heading font-bold min-w-0 [overflow-wrap:anywhere]">{title}</h1>
          {actions}
        </div>
        {children}
      </main>
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-sheet border border-rule rounded-md p-4 ${className}`}>
      {title && <h2 className="text-small font-bold text-ink mb-3">{title}</h2>}
      {children}
    </section>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 px-3 py-2 rounded-md bg-query-wash border border-query/40 text-small text-query">
      {message}
    </p>
  );
}
