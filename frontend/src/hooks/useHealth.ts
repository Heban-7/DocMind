"use client";

import { useState, useEffect, useCallback } from "react";
import { checkHealth } from "@/lib/api";
import type { HealthResponse } from "@/lib/types";

/** Polls the engine; `checked` turns true after the first answer, so nothing claims "offline" before asking. */
export function useHealth(pollIntervalMs = 30_000) {
  const [isOnline, setIsOnline] = useState(false);
  const [checked, setChecked] = useState(false);
  const [version, setVersion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const poll = useCallback(async () => {
    try {
      const data: HealthResponse = await checkHealth();
      setIsOnline(data.status === "ok");
      setVersion(data.version);
      setError(null);
    } catch (err) {
      setIsOnline(false);
      setError(err instanceof Error ? err.message : "Health check failed");
    } finally {
      setChecked(true);
    }
  }, []);

  useEffect(() => {
    const id = setInterval(poll, pollIntervalMs);
    const first = setTimeout(poll, 0);
    return () => {
      clearInterval(id);
      clearTimeout(first);
    };
  }, [poll, pollIntervalMs]);

  return { isOnline, checked, version, error, refresh: poll };
}
