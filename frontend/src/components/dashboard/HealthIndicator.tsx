"use client";

import { useHealth } from "@/hooks/useHealth";

export default function HealthIndicator() {
  const { isOnline, version } = useHealth();

  return (
    <div
      role="status"
      className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-full bg-well border border-rule"
    >
      <span aria-hidden="true" className={`w-2 h-2 rounded-full ${isOnline ? "bg-tick animate-pulse" : "bg-query"}`} />
      <span className="text-small text-graphite sr-only sm:not-sr-only">
        {isOnline ? "Engine Online" : "Engine Offline"}
      </span>
      {isOnline && version && (
        <span className="text-caption text-graphite hidden sm:inline">v{version}</span>
      )}
    </div>
  );
}
