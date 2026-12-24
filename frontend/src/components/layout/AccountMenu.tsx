"use client";

import Menu from "@/components/ui/Menu";
import { useAuth } from "@/context/AuthContext";

/** The account button at the top right: opens on click or Enter, so keyboard and touch users reach Sign out. */
export default function AccountMenu() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <Menu
      label={`Account: ${user.email}`}
      trigger={user.email.charAt(0).toUpperCase()}
      triggerClassName="w-9 h-9 rounded-full bg-action text-on-action font-bold text-small flex items-center justify-center"
      header={
        <>
          <p className="text-caption font-bold text-ink truncate max-w-50">{user.email}</p>
          <p className="text-caption text-graphite">Signed in</p>
        </>
      }
      items={[{ label: "Sign out", icon: "logout", tone: "query", onSelect: logout }]}
    />
  );
}
