"use client";

import Link from "next/link";
import HealthIndicator from "@/components/dashboard/HealthIndicator";
import AccountMenu from "@/components/layout/AccountMenu";

interface DashboardHeaderProps {
  federatedSearch: boolean;
  onToggleFederated: () => void;
  auditMode: boolean;
  onToggleAudit: () => void;
  /** opens the sidebar as a drawer on small screens */
  onOpenMenu: () => void;
}

const siteLink = "font-label-md text-xs text-slate-700 dark:text-slate-300 hover:text-primary dark:hover:text-white transition-colors";

function ModeToggle({ on, onClick, icon, label, help }: { on: boolean; onClick: () => void; icon: string; label: string; help: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      title={help}
      className={`flex items-center gap-xs h-9 px-3 rounded-full text-label-md font-label-md font-bold transition-all border ${
        on
          ? "bg-primary text-on-primary border-primary shadow-sm"
          : "bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-primary"
      }`}
    >
      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">{icon}</span>
      {/* the word stays in the accessibility tree on small screens, where only the icon shows */}
      <span className="text-[12px] sr-only sm:not-sr-only">{label}</span>
    </button>
  );
}

export default function DashboardHeader({
  federatedSearch,
  onToggleFederated,
  auditMode,
  onToggleAudit,
  onOpenMenu,
}: DashboardHeaderProps) {
  return (
    <header className="h-16 shrink-0 flex items-center justify-between gap-sm px-md sm:px-lg glass-nav bg-white/90 dark:bg-[#0c1021]/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 z-30 sticky top-0 text-slate-900 dark:text-white transition-colors">
      <div className="flex items-center gap-md min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open the menu: chats, documents and upload"
          className="md:hidden w-10 h-10 -ml-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"
        >
          <span aria-hidden="true" className="material-symbols-outlined">menu</span>
        </button>

        <nav aria-label="Site" className="hidden lg:flex items-center gap-md">
          <Link href="/" className={`flex items-center gap-xs ${siteLink}`}>
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">home</span>
            <span>Home</span>
          </Link>
          <Link href="/about" className={siteLink}>
            About
          </Link>
          <Link href="/contact" className={siteLink}>
            Contact
          </Link>
        </nav>

        <HealthIndicator />
      </div>

      <div className="flex items-center gap-sm sm:gap-md shrink-0">
        <ModeToggle
          on={federatedSearch}
          onClick={onToggleFederated}
          icon="travel_explore"
          label="Federated"
          help="Search across all your documents instead of the one attached to this chat"
        />
        <ModeToggle
          on={auditMode}
          onClick={onToggleAudit}
          icon="verified_user"
          label="Audit"
          help="Audit: check a claim against the document; every sentence must cite evidence, and uncited ones are removed"
        />
        <AccountMenu />
      </div>
    </header>
  );
}
