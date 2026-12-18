"use client";

import { useHealth } from "@/hooks/useHealth";

export default function HealthIndicator() {
  const { isOnline, version } = useHealth();

  return (
    <div
      role="status"
      className="flex items-center gap-xs px-2 sm:px-3 py-1.5 rounded-full bg-surface-container border border-outline-variant/30"
    >
      <span aria-hidden="true" className={`w-2 h-2 rounded-full ${isOnline ? "bg-green-600 animate-pulse" : "bg-red-600"}`} />
      <span className="font-label-md text-[12px] text-on-surface-variant sr-only sm:not-sr-only">
        {isOnline ? "Engine Online" : "Engine Offline"}
      </span>
      {isOnline && version && (
        <span className="font-label-md text-[11px] text-on-surface-variant hidden sm:inline">v{version}</span>
      )}
    </div>
  );
}
