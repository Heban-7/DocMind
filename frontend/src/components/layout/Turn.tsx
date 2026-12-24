import type { ReactNode } from "react";

interface TurnProps {
  id: string;
  /** what a visitor would ask, shown as their message */
  question: string;
  /** the answer in one line */
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
}

/** One section of a public page. The homepage is a conversation, and the other pages go on with it: a question, then its answer. */
export default function Turn({ id, question, title, lead, children }: TurnProps) {
  return (
    <section aria-labelledby={id} className="mt-24 scroll-mt-24 sm:mt-36">
      <p className="bubble ml-auto">{question}</p>
      <h2 id={id} className="mt-8 max-w-3xl font-display text-display font-semibold">
        {title}
      </h2>
      {lead && <div className="mt-4 max-w-2xl text-lead text-graphite">{lead}</div>}
      {children}
    </section>
  );
}
