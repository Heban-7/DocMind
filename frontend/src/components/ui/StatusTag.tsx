import type { ReactNode } from "react";

import Icon from "@/components/ui/Icon";

export type StatusTone = "neutral" | "tick" | "query" | "evidence";

const TONES: Record<StatusTone, string> = {
  neutral: "bg-well text-ink border-rule",
  tick: "bg-tick-wash text-tick border-tick/40",
  query: "bg-query-wash text-query border-query/40",
  evidence: "bg-highlight-wash text-ink border-highlight-line/50",
};

/** A short status with a word, never colour alone: "Ready", "Needs review", "Checked". */
export default function StatusTag({ tone = "neutral", icon, children }: { tone?: StatusTone; icon?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-caption font-bold ${TONES[tone]}`}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}
