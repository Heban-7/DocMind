import type { ReactNode } from "react";

import Icon from "@/components/ui/Icon";

export type StatusTone = "neutral" | "tick" | "query" | "evidence";

const TONES: Record<StatusTone, string> = {
  neutral: "bg-line/25 text-ink",
  tick: "bg-tick-wash text-tick",
  query: "bg-query-wash text-query",
  evidence: "bg-highlight-wash text-brand-strong",
};

/** A short status with a word, never colour alone: "Ready", "Needs review", "Checked". */
export default function StatusTag({ tone = "neutral", icon, children }: { tone?: StatusTone; icon?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-bold ${TONES[tone]}`}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}
