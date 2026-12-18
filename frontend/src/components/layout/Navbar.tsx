"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "@/components/ThemeProvider";
import AccountMenu from "@/components/layout/AccountMenu";
import Modal from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";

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
    <header className="fixed top-0 w-full z-50 flex justify-between items-center gap-sm px-md sm:px-lg h-16 bg-white/90 dark:bg-[#03050f]/80 backdrop-blur-xl border-b border-black/5 dark:border-white/10 transition-colors">
      <div className="flex items-center gap-xl min-w-0">
        <Link href="/" className="flex items-center gap-sm shrink-0">
          <Image alt="" className="w-8 h-8 rounded-lg object-cover" src="/logo.jpg" width={32} height={32} />
          <span className="font-headline-lg text-lg font-bold text-primary dark:text-white tracking-tight">DocMind</span>
        </Link>

        <nav aria-label="Main" className="hidden md:flex gap-lg">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={link.onClick || undefined}
              aria-current={pathname === link.href ? "page" : undefined}
              className={`font-label-md text-label-md transition-colors ${
                pathname === link.href
                  ? "text-slate-900 dark:text-white font-bold border-b-2 border-primary pb-1"
                  : "text-slate-700 dark:text-slate-300 hover:text-primary dark:hover:text-white font-medium"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-sm sm:gap-md shrink-0">
        {pathname !== "/about" && pathname !== "/contact" && (
          <button
            type="button"
            onClick={toggle}
            aria-label={themeLabel}
            title={themeLabel}
            className="w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center transition-all text-slate-800 dark:text-white"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
              {theme === "light" ? "dark_mode" : "light_mode"}
            </span>
          </button>
        )}

        {isAuthenticated && user ? (
          <AccountMenu />
        ) : (
          <Link
            href="/login"
            className="hidden sm:inline font-label-md text-label-md text-slate-700 dark:text-slate-300 hover:text-primary dark:hover:text-white font-medium transition-colors"
          >
            Sign In
          </Link>
        )}

        <Link
          href="/dashboard"
          onClick={handleDashboardClick}
          className="hidden sm:inline-flex bg-primary text-on-primary px-lg py-sm rounded-lg font-label-md text-label-md whitespace-nowrap hover:opacity-90 transition-opacity"
        >
          Launch Dashboard
        </Link>

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open the menu"
          aria-expanded={menuOpen}
          className="md:hidden w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-slate-800 dark:text-white"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[22px]">menu</span>
        </button>
      </div>

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" hideTitle variant="drawer" className="p-md flex flex-col gap-xs">
        <div className="flex items-center justify-between mb-sm">
          <span className="font-bold text-slate-900 dark:text-white">DocMind</span>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close the menu"
            className="w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-slate-800 dark:text-white"
          >
            <span aria-hidden="true" className="material-symbols-outlined">close</span>
          </button>
        </div>
        <nav aria-label="Main" className="flex flex-col gap-xs">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={link.onClick || (() => setMenuOpen(false))}
              aria-current={pathname === link.href ? "page" : undefined}
              className={`px-md py-sm rounded-lg text-base ${
                pathname === link.href
                  ? "bg-primary/10 text-primary font-bold"
                  : "text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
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
            className="mt-md px-md py-sm rounded-lg border border-slate-300 dark:border-slate-700 text-center text-slate-800 dark:text-slate-200"
          >
            Sign In
          </Link>
        )}
        <Link
          href="/dashboard"
          onClick={handleDashboardClick}
          className="mt-sm px-md py-sm rounded-lg bg-primary text-on-primary text-center font-bold"
        >
          Launch Dashboard
        </Link>
      </Modal>
    </header>
  );
}
