import Link from "next/link";

import ReadingSteps from "@/components/landing/ReadingSteps";
import SampleAnswer from "@/components/landing/SampleAnswer";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import BrandIcon from "@/components/ui/BrandIcon";
import { ButtonLink } from "@/components/ui/Button";
import data from "@/lib/benchmarks.json";

const REPO = "https://github.com/Heban-7/DocMind";

type Milestone = (typeof data.milestones)[number] & Record<string, unknown>;
const scored = (data.milestones as Milestone[]).filter((m) => typeof m.correct_pct === "number");
const first = scored[0];
const now = scored[scored.length - 1];

const pct = (v: unknown) => (typeof v === "number" ? `${v.toFixed(1)}%` : "not measured");
const secs = (v: unknown) => (typeof v === "number" ? `${v.toFixed(1)} s` : "not measured");
const usd = (v: unknown) => (typeof v === "number" ? `$${v.toFixed(5)}` : "not measured");
const count = (v: unknown) => (typeof v === "number" ? v.toLocaleString("en-US") : "not measured");

const RESULTS: { label: string; key: string; fmt: (v: unknown) => string }[] = [
  { label: "Questions answered right", key: "correct_pct", fmt: pct },
  { label: "Said “not found” when the answer was there", key: "false_refusal_pct", fmt: pct },
  { label: "Citation box on the printed figure", key: "box_on_figure_pct", fmt: pct },
  { label: "Pages lost without a warning", key: "pages_silently_missing", fmt: count },
  { label: "First words of an answer (median)", key: "first_token_p50_s", fmt: secs },
  { label: "Cost per question", key: "cost_per_question_usd", fmt: usd },
];

export default function LandingPage() {
  return (
    <>
      <Navbar />

      <main className="w-full pt-16">
        <section aria-labelledby="hero-title" className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-2 lg:py-20">
          <div>
            <h1 id="hero-title" className="text-heading font-bold text-ink sm:text-display">
              Ask a financial report a question. Check the answer on its page.
            </h1>
            <p className="mt-6 max-w-prose text-title text-graphite">
              DocMind reads annual reports, audited statements and scanned filings, answers in plain language, and boxes every figure it cites on the
              page that prints it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/demo" icon="arrow_forward">
                See the demo
              </ButtonLink>
              <ButtonLink href="/login?mode=register" variant="secondary">
                Create an account
              </ButtonLink>
            </div>
            <p className="mt-4 text-small text-graphite">
              The demo needs no account. DocMind is{" "}
              <a href={REPO} className="font-bold text-ink underline underline-offset-2">
                open source on GitHub
              </a>
              .
            </p>
          </div>
          <SampleAnswer />
        </section>

        <section aria-labelledby="how-title" id="how-it-works" className="scroll-mt-20 border-t border-rule bg-sheet">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 id="how-title" className="text-heading font-bold text-ink">
              How a report is read
            </h2>
            <p className="mt-2 mb-10 max-w-prose text-body text-graphite">
              Four steps run on every upload. The line under each shows what the step left behind for the sample report above.
            </p>
            <ReadingSteps headingId="how-title" />
          </div>
        </section>

        <section aria-labelledby="results-title" className="border-t border-rule">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 id="results-title" className="text-heading font-bold text-ink">
              How well it works
            </h2>
            <p className="mt-2 mb-8 max-w-prose text-body text-graphite">
              Every version is scored on the same {data.golden_set.questions} questions about {data.golden_set.documents} Ethiopian annual reports,
              audited statements, scans and Amharic forms. No model judges the answers, so each pass or fail can be traced to a page.
            </p>
            <div className="max-w-3xl overflow-x-auto rounded-md border border-rule">
              <table className="w-full text-small">
                <caption className="sr-only">The first version of DocMind against the current one, on {data.golden_set.questions} questions</caption>
                <thead className="bg-well">
                  <tr>
                    <th scope="col" className="p-3 text-left font-bold">
                      Measure
                    </th>
                    <th scope="col" className="p-3 text-right font-bold">
                      First version ({first.milestone})
                    </th>
                    <th scope="col" className="p-3 text-right font-bold">
                      Now ({now.milestone})
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {RESULTS.map((r) => (
                    <tr key={r.key} className="border-t border-rule">
                      <th scope="row" className="p-3 text-left font-normal">
                        {r.label}
                      </th>
                      <td className="p-3 text-right tabular-nums text-graphite">{r.fmt(first[r.key])}</td>
                      <td className="p-3 text-right font-bold tabular-nums">{r.fmt(now[r.key])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-small text-graphite">
              The question set is a draft until a person has confirmed each item. Cost per question went up as answers got checked.{" "}
              <Link href="/benchmarks" className="font-bold text-ink underline underline-offset-2">
                See every milestone
              </Link>
              .
            </p>
          </div>
        </section>

        <section aria-labelledby="source-title" className="border-t border-rule bg-sheet">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-16 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="source-title" className="text-heading font-bold text-ink">
                Read the code, or run it yourself
              </h2>
              <p className="mt-2 max-w-prose text-body text-graphite">
                The pipeline, the scoring and every milestone report are on GitHub, with the script that builds the sample report.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a href={REPO} className="inline-flex h-10 items-center gap-2 rounded-md bg-ink px-4 text-body font-bold text-on-ink hover:bg-ink/85">
                <BrandIcon name="github" size={18} />
                DocMind on GitHub
              </a>
              <ButtonLink href="/about" variant="secondary" icon="info">
                About the project
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
