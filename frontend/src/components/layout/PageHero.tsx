import type { ReactNode } from "react";

const GLOW = {
  backgroundImage:
    "radial-gradient(50rem 28rem at 85% -10%, rgb(59 75 219 / 0.5), transparent 65%), radial-gradient(30rem 20rem at 0% 120%, rgb(245 197 24 / 0.08), transparent 60%)",
};

/**
 * The night band that opens a public page under the header: the page's
 * title and a sentence on what it holds, with anything the page wants beside
 * them (a portrait, a figure).
 */
export default function PageHero({ title, lead, children, aside }: { title: string; lead: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby="page-title" className="night pt-16" style={GLOW}>
      <div className="mx-auto grid max-w-page gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
        <div className={aside ? "lg:col-span-7" : "lg:col-span-9"}>
          <h1 id="page-title" className="font-display text-display font-bold text-on-night sm:text-hero">
            {title}
          </h1>
          <div className="mt-5 max-w-2xl text-lead text-on-night-muted">{lead}</div>
          {children}
        </div>
        {aside && <div className="lg:col-span-5">{aside}</div>}
      </div>
    </section>
  );
}
