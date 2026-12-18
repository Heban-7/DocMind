import type { ReactNode } from "react";

interface PanelProps {
  title?: string;
  /** controls at the right of the title */
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A sheet on the paper: one bordered surface per job, no shadow. */
export default function Panel({ title, actions, className = "", children }: PanelProps) {
  return (
    <section className={`bg-sheet border border-rule rounded-md p-4 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          {title && <h2 className="text-small font-bold text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
