"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { useTheme } from "@/components/ThemeProvider";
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
 * The header of the public pages. On the landing page it sits on the night
 * hero; elsewhere on a white bar. "Chat" and "Open DocMind" go straight to the
 * app (through sign-in when needed).
 */
export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const { user, isAuthenticated } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const night = pathname === "/";

  const openApp = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    router.push(isAuthenticated ? "/dashboard" : "/login?redirect=/dashboard");
  };

  const themeLabel = theme === "light" ? "Switch to dark theme" : "Switch to light theme";
  const text = night ? "text-on-night" : "text-ink";
  const hover = night ? "hover:bg-night-raised" : "hover:bg-well";

  return (
    <header className={`fixed top-0 z-50 w-full border-b ${night ? "night border-night-rule" : "border-rule bg-sheet/95 backdrop-blur"}`}>
      <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-2 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-10">
          <Link href="/" className="flex shrink-0 items-center gap-2 rounded-md">
            <Image alt="" className="h-8 w-8 rounded-md object-cover" src="/logo.jpg" width={32} height={32} />
            <span className={`font-display text-title font-bold ${text}`}>DocMind</span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {LINKS.map((link) => {
              const current = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={link.app ? openApp : undefined}
                  aria-current={current ? "page" : undefined}
                  className={`inline-flex h-9 items-center rounded-full px-3 text-small font-bold transition-colors ${
                    current
                      ? night
                        ? "bg-night-raised text-on-night"
                        : "bg-brand-wash text-brand"
                      : `${night ? "text-on-night-muted hover:text-on-night" : "text-graphite hover:text-ink"} ${hover}`
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {pathname !== "/about" && pathname !== "/contact" && (
            <button
              type="button"
              onClick={toggle}
              aria-label={themeLabel}
              title={themeLabel}
              className={`flex h-10 w-10 items-center justify-center rounded-full ${text} ${hover}`}
            >
              <Icon name={theme === "light" ? "dark_mode" : "light_mode"} />
            </button>
          )}

          {isAuthenticated && user ? (
            <AccountMenu />
          ) : (
            <Link href="/login" className={`hidden min-h-10 items-center rounded-full px-3 text-small font-bold sm:inline-flex ${text} ${hover}`}>
              Sign in
            </Link>
          )}

          <Link
            href="/dashboard"
            onClick={openApp}
            className="hidden h-10 items-center rounded-full bg-brand px-5 text-small font-bold whitespace-nowrap text-on-brand hover:bg-brand-strong sm:inline-flex"
          >
            Open DocMind
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open the menu"
            aria-expanded={menuOpen}
            className={`flex h-10 w-10 items-center justify-center rounded-full lg:hidden ${text} ${hover}`}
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
              onClick={link.app ? openApp : () => setMenuOpen(false)}
              aria-current={pathname === link.href ? "page" : undefined}
              className={`rounded-md px-4 py-2 text-body ${pathname === link.href ? "bg-brand-wash font-bold text-brand" : "text-ink hover:bg-well"}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        {!isAuthenticated && (
          <Link href="/login" onClick={() => setMenuOpen(false)} className="mt-4 rounded-md border border-line px-4 py-2 text-center text-ink">
            Sign in
          </Link>
        )}
        <Link href="/dashboard" onClick={openApp} className="mt-2 rounded-md bg-brand px-4 py-2 text-center font-bold text-on-brand">
          Open DocMind
        </Link>
      </Modal>
    </header>
  );
}
