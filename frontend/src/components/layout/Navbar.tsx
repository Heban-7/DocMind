"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "@/components/ThemeProvider";
import AccountMenu from "@/components/layout/AccountMenu";
import Modal from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";
import Icon from "@/components/ui/Icon";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const { user, isAuthenticated } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleDashboardClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    if (isAuthenticated) {
      router.push("/dashboard");
    } else {
      router.push("/login?redirect=/dashboard");
    }
  };

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/dashboard", label: "Dashboard", onClick: handleDashboardClick },
    { href: "/benchmarks", label: "Benchmarks" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ];

  const themeLabel = theme === "light" ? "Switch to dark theme" : "Switch to light theme";

  return (
    <header className="fixed top-0 w-full z-50 flex justify-between items-center gap-2 px-4 sm:px-6 h-16 bg-sheet border-b border-rule transition-colors">
      <div className="flex items-center gap-12 min-w-0">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <Image alt="" className="w-8 h-8 rounded-md object-cover" src="/logo.jpg" width={32} height={32} />
          <span className="text-title font-bold text-ink tracking-tight">DocMind</span>
        </Link>

        <nav aria-label="Main" className="hidden md:flex gap-6">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={link.onClick || undefined}
              aria-current={pathname === link.href ? "page" : undefined}
              className={` text-small transition-colors ${
                pathname === link.href
                  ? "text-ink font-bold border-b-2 border-ink pb-1"
                  : "text-ink hover:text-ink font-medium"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {pathname !== "/about" && pathname !== "/contact" && (
          <button
            type="button"
            onClick={toggle}
            aria-label={themeLabel}
            title={themeLabel}
            className="w-10 h-10 rounded-full hover:bg-ink/5 flex items-center justify-center transition-all text-ink"
          >
            <Icon name={theme === "light" ? "dark_mode" : "light_mode"} />
          </button>
        )}

        {isAuthenticated && user ? (
          <AccountMenu />
        ) : (
          <Link
            href="/login"
            className="hidden sm:inline text-small text-ink hover:text-ink font-medium transition-colors"
          >
            Sign In
          </Link>
        )}

        <Link
          href="/dashboard"
          onClick={handleDashboardClick}
          className="hidden sm:inline-flex bg-ink text-on-ink px-6 py-2 rounded-md text-small whitespace-nowrap hover:opacity-90 transition-opacity"
        >
          Launch Dashboard
        </Link>

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open the menu"
          aria-expanded={menuOpen}
          className="md:hidden w-10 h-10 rounded-full hover:bg-ink/5 flex items-center justify-center text-ink"
        >
          <Icon name="menu" size={22} />
        </button>
      </div>

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" hideTitle variant="drawer" className="p-4 flex flex-col gap-1">
        <div className="flex items-center justify-between mb-2">
          <span className="font-bold text-ink">DocMind</span>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close the menu"
            className="w-10 h-10 rounded-full hover:bg-ink/5 flex items-center justify-center text-ink"
          >
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={link.onClick || (() => setMenuOpen(false))}
              aria-current={pathname === link.href ? "page" : undefined}
              className={`px-4 py-2 rounded-md text-body ${
                pathname === link.href
                  ? "bg-ink/8 text-ink font-bold"
                  : "text-ink hover:bg-well"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        {!isAuthenticated && (
          <Link
            href="/login"
            onClick={() => setMenuOpen(false)}
            className="mt-4 px-4 py-2 rounded-md border border-line text-center text-ink"
          >
            Sign In
          </Link>
        )}
        <Link
          href="/dashboard"
          onClick={handleDashboardClick}
          className="mt-2 px-4 py-2 rounded-md bg-ink text-on-ink text-center font-bold"
        >
          Launch Dashboard
        </Link>
      </Modal>
    </header>
  );
}
