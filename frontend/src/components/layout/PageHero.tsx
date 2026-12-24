import type { ReactNode } from "react";

/** The opening of a public page: its title and a sentence on what it holds, with anything the page wants beside them. */
export default function PageHero({ title, lead, children, aside }: { title: string; lead: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby="page-title" className="grid gap-12 lg:grid-cols-12 lg:items-center">
      <div className={aside ? "lg:col-span-6" : "lg:col-span-9"}>
        <h1 id="page-title" className="font-display text-hero font-semibold">
          {title}
        </h1>
        <div className="mt-6 max-w-2xl text-lead text-graphite">{lead}</div>
        {children}
      </div>
      {aside && <div className="min-w-0 lg:col-span-6">{aside}</div>}
    </section>
  );
}
