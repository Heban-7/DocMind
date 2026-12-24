"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { GO_HOME } from "@/components/landing/motion";
import AccountMenu from "@/components/layout/AccountMenu";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Chat", app: true },
  { href: "/demo", label: "Demo" },
  { href: "/benchmarks", label: "Benchmarks" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

/**
 * The header of the public pages. On the homepage it lies on the sky and
 * scrolls away with the first screen; elsewhere it stays at the top. "Chat" and
 * "Open DocMind" go straight to the app (through sign-in when needed).
 */
export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const home = pathname === "/";

  const openApp = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    router.push(isAuthenticated ? "/dashboard" : "/login?redirect=/dashboard");
  };

  // a link to the page you are on does nothing by itself: on the homepage it
  // ends the conversation and goes back to the first screen
  const goHome = (e: React.MouseEvent) => {
    setMenuOpen(false);
    if (!home || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    window.dispatchEvent(new Event(GO_HOME));
  };
  const onLink = (link: (typeof LINKS)[number]) => (link.app ? openApp : link.href === "/" ? goHome : () => setMenuOpen(false));

  return (
    <header className={`top-0 z-50 w-full ${home ? "absolute" : "veil fixed"}`}>
      <div className={`flex items-center justify-between gap-2 px-(--gutter) sm:h-20 ${home ? "h-20" : "h-16"}`}>
        <div className="flex min-w-0 flex-1 items-center justify-between gap-10">
          <Link href="/" onClick={goHome} className="flex shrink-0 items-center gap-2 rounded-md">
            <Image alt="" className="h-8 w-8 rounded-md object-cover" src="/logo.jpg" width={32} height={32} />
            <span className="font-display text-title font-semibold text-ink">DocMind</span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {LINKS.map((link) => {
              const current = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onLink(link)}
                  aria-current={current ? "page" : undefined}
                  className={`inline-flex h-9 items-center rounded-full px-3 text-small font-bold transition-colors hover:text-ink ${
                    current ? "bg-line/30 text-ink" : "text-graphite hover:bg-line/20"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {isAuthenticated && user ? (
            <AccountMenu />
          ) : (
            <Link href="/login" className="hidden min-h-10 items-center rounded-full px-3 text-small font-bold text-ink hover:bg-line/20 sm:inline-flex">
              Sign in
            </Link>
          )}

          <Link
            href="/dashboard"
            onClick={openApp}
            className="hidden h-10 items-center rounded-full bg-action px-5 text-small font-bold whitespace-nowrap text-on-action hover:bg-action-strong sm:inline-flex"
          >
            Open DocMind
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open the menu"
            aria-expanded={menuOpen}
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-line/20 lg:hidden"
          >
            <Icon name="menu" size={22} />
          </button>
        </div>
      </div>

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" hideTitle variant="drawer" className="flex flex-col gap-1 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-display font-bold text-ink">DocMind</span>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close the menu"
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-well"
          >
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={onLink(link)}
              aria-current={pathname === link.href ? "page" : undefined}
              className={`rounded-md px-4 py-2 text-body ${pathname === link.href ? "bg-brand-wash font-bold text-brand" : "text-ink hover:bg-well"}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        {!isAuthenticated && (
          <Link href="/login" onClick={() => setMenuOpen(false)} className="mt-4 rounded-full border border-line px-4 py-2 text-center text-ink">
            Sign in
          </Link>
        )}
        <Link href="/dashboard" onClick={openApp} className="mt-2 rounded-full bg-action px-4 py-2 text-center font-bold text-on-action">
          Open DocMind
        </Link>
      </Modal>
    </header>
  );
}
