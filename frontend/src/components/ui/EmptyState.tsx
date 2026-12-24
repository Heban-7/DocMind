import type { ReactNode } from "react";

import Icon from "@/components/ui/Icon";

interface EmptyStateProps {
  icon?: string;
  title: string;
  children?: ReactNode;
  /** the one thing to do next */
  action?: ReactNode;
}

/** An empty screen is an invitation to act: say what is missing and how to add it. */
export default function EmptyState({ icon = "description", title, children, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-2 py-8 max-w-prose">
      <Icon name={icon} size={24} className="text-graphite" />
      <h2 className="text-title font-bold text-ink">{title}</h2>
      {children && <div className="text-body text-graphite">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
