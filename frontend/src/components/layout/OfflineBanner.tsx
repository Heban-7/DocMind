"use client";

import Icon from "@/components/ui/Icon";
import { useHealth } from "@/hooks/useHealth";

/** Says so only when the engine cannot be reached; nothing while it works. */
export default function OfflineBanner() {
  const { isOnline, checked } = useHealth();
  if (!checked || isOnline) return null;
  return (
    <div role="alert" className="flex items-center gap-2 border-b border-query/40 bg-query-wash px-4 py-2 text-small text-query">
      <Icon name="error" size={18} />
      The DocMind engine cannot be reached, so answers and uploads will fail until it is back. This page keeps checking.
    </div>
  );
}
