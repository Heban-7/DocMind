"use client";

import Link from "next/link";
import HealthIndicator from "@/components/dashboard/HealthIndicator";
import AccountMenu from "@/components/layout/AccountMenu";
import Icon from "@/components/ui/Icon";

interface DashboardHeaderProps {
  federatedSearch: boolean;
  onToggleFederated: () => void;
  auditMode: boolean;
  onToggleAudit: () => void;
  /** opens the sidebar as a drawer on small screens */
  onOpenMenu: () => void;
}

const siteLink = "text-caption text-ink hover:text-ink transition-colors";

function ModeToggle({ on, onClick, icon, label, help }: { on: boolean; onClick: () => void; icon: string; label: string; help: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      title={help}
      className={`flex items-center gap-1 h-9 px-3 rounded-full text-small  font-bold transition-all border ${
        on
          ? "bg-ink text-on-ink border-ink"
          : "bg-well text-ink border-line hover:border-ink"
      }`}
    >
      <Icon name={icon} size={16} />
      {/* the word stays in the accessibility tree on small screens, where only the icon shows */}
      <span className="text-small sr-only sm:not-sr-only">{label}</span>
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
    <header className="h-16 shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 bg-sheet border-b border-rule z-30 sticky top-0 text-ink transition-colors">
      <div className="flex items-center gap-4 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open the menu: chats, documents and upload"
          className="md:hidden w-10 h-10 -ml-2 rounded-full hover:bg-ink/5 flex items-center justify-center"
        >
          <Icon name="menu" />
        </button>

        <nav aria-label="Site" className="hidden lg:flex items-center gap-4">
          <Link href="/" className={`flex items-center gap-1 ${siteLink}`}>
            <Icon name="home" size={18} />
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

      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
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
