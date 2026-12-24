import ProgressChart from "@/components/landing/ProgressChart";
import { Closing } from "@/components/layout/Footer";
import PageHero from "@/components/layout/PageHero";
import PublicPage from "@/components/layout/PublicPage";
import Turn from "@/components/layout/Turn";
import { ButtonLink } from "@/components/ui/Button";
import data from "@/lib/benchmarks.json";

export const metadata = {
  title: "Benchmarks | DocMind",
  description: "How DocMind scores on its golden set, milestone by milestone.",
};

const REPO = "https://github.com/Heban-7/DocMind/blob/main/";

type Milestone = (typeof data.milestones)[number] & Record<string, unknown>;

function pct(v: unknown): string {
  return typeof v === "number" ? `${v}%` : "—";
}
function num(v: unknown, digits = 2): string {
  return typeof v === "number" ? v.toFixed(digits) : "—";
}
function count(v: unknown): string {
  return typeof v === "number" ? v.toLocaleString("en-US") : "—";
}
function usd(v: unknown): string {
  return typeof v === "number" ? `$${v.toFixed(5)}` : "—";
}

const ROWS: { key: string; label: string; fmt: (v: unknown) => string; better: "up" | "down" }[] = [
  { key: "correct_pct", label: "Questions answered right", fmt: pct, better: "up" },
  { key: "false_refusal_pct", label: "Said “not found” when it was there", fmt: pct, better: "down" },
  { key: "unanswerable_refused_pct", label: "Refused questions the document can't answer", fmt: pct, better: "up" },
  { key: "citation_precision_mean", label: "Citations on the right page", fmt: (v) => num(v), better: "up" },
  { key: "citation_support_mean", label: "Citations on a page that prints the answer", fmt: (v) => num(v), better: "up" },
  { key: "box_on_figure_pct", label: "Citation box on the printed figure", fmt: pct, better: "up" },
  { key: "retrieval_hit_at_5_pct", label: "Right page in the top 5 search results", fmt: pct, better: "up" },
  { key: "figures_intact_pct", label: "Key figures read intact", fmt: pct, better: "up" },
  { key: "fact_correct_pct", label: "Facts stored with the right value", fmt: pct, better: "up" },
  { key: "pages_silently_missing", label: "Pages lost without a warning", fmt: (v) => (typeof v === "number" ? String(v) : "—"), better: "down" },
  { key: "first_token_p50_s", label: "First words of an answer (median, s)", fmt: (v) => num(v, 1), better: "down" },
  { key: "llm_calls_mean", label: "Model calls per question", fmt: (v) => num(v, 0), better: "down" },
  { key: "input_tokens_mean", label: "Tokens sent to the model per question (mean)", fmt: count, better: "down" },
  { key: "output_tokens_mean", label: "Tokens written by the model per question (mean)", fmt: count, better: "down" },
  { key: "cost_per_question_usd", label: "Cost per question", fmt: usd, better: "down" },
];

export default function BenchmarksPage() {
  const ms = data.milestones as Milestone[];
  const fields = data.fields as Record<string, unknown>[];
  return (
    <PublicPage
      closing={
        <Closing title="Check one yourself.">
          <ButtonLink href="/demo" size="lg">
            Try the live demo
          </ButtonLink>
          <ButtonLink href="/login?mode=register" size="lg" variant="secondary">
            Create an account
          </ButtonLink>
        </Closing>
      }
    >
      <PageHero
        title="Benchmarks"
        lead={
          <>
            Every milestone is scored on the same {data.golden_set.questions} questions about {data.golden_set.documents} documents (
            {data.golden_set.pages.toLocaleString()} pages) of Ethiopian annual reports, audited statements, scans and Amharic forms. No model judges
            an answer, so every pass and fail can be traced to a page.
          </>
        }
        aside={<ProgressChart />}
      >
        <p className="mt-4 max-w-2xl text-small text-graphite">{data.golden_set.note}</p>
      </PageHero>
        <Turn id="qa" question="Are you getting better?" title="Answers, milestone by milestone">
          <div tabIndex={0} role="region" aria-labelledby="qa" className="panel mt-10 overflow-x-auto rounded-xl p-2 sm:p-4">
            <table className="w-full text-small">
              <thead className="text-graphite">
                <tr>
                  <th scope="col" className="min-w-52 text-left p-3 font-semibold">
                    Measure
                  </th>
                  {ms.map((m) => (
                    <th key={m.milestone} scope="col" className="text-right p-3 font-semibold">
                      <a href={REPO + m.report} className="text-ink underline decoration-line underline-offset-4 hover:decoration-current" title={m.change}>
                        {m.milestone}
                      </a>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.filter((r) => ms.some((m) => typeof m[r.key] === "number")).map((r) => (
                  <tr key={r.key} className="border-t border-line/25">
                    <th scope="row" className="text-left p-3 font-normal">
                      {r.label} <span className="text-graphite text-caption">({r.better === "up" ? "higher is better" : "lower is better"})</span>
                    </th>
                    {ms.map((m) => (
                      <td key={m.milestone} className="text-right p-3 tabular-nums">
                        {r.fmt(m[r.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-6 space-y-1 text-small text-graphite">
            {ms.map((m) => (
              <li key={m.milestone}>
                <a href={REPO + m.report} className="font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-current">
                  {m.milestone}
                </a>
                : {m.change}
              </li>
            ))}
          </ul>
        </Turn>

        <Turn id="fields" question="Can you fill in the same fields for every report?" title="Schema fields (M8)">
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {fields.map((f) => (
              <div key={String(f.set)} data-edge className="panel rounded-xl p-6 sm:p-8">
                <h3 className="mb-3 font-display text-title font-semibold">
                  <a href={REPO + String(f.report)} className="text-ink underline decoration-line underline-offset-4 hover:decoration-current">
                    {String(f.set)}
                  </a>
                </h3>
                <p className="font-display text-hero font-semibold tabular-nums text-brand">{pct(f.f1_pct)}</p>
                <p className="mb-4 text-small text-graphite">field F1 over {String(f.documents)} documents</p>
                <ul className="text-small space-y-0.5">
                  <li>
                    {pct(f.auto_rate_pct)} of values accepted without review, {pct(f.auto_precision_pct)} of them right
                  </li>
                  <li>
                    {typeof f.errors_flagged === "number" ? `${Math.round(f.errors_flagged * 100)}%` : "—"} of the {String(f.wrong_values ?? "—")}{" "}
                    wrong values sent to review
                  </li>
                  <li>
                    {usd(f.cost_per_document_usd)} and {num(f.seconds_p50, 1)} s per document (median)
                  </li>
                </ul>
              </div>
            ))}
          </div>
        </Turn>

        {data.models.length > 0 && (
          <Turn id="models" question="Does it matter which model I pick?" title="Answer models">
            <div tabIndex={0} role="region" aria-labelledby="models" className="panel mt-10 overflow-x-auto rounded-xl p-2 sm:p-4">
              <table className="w-full text-small">
                <thead className="text-graphite">
                  <tr>
                    <th scope="col" className="text-left p-3 font-semibold">
                      Model
                    </th>
                    <th scope="col" className="text-right p-3 font-semibold">
                      Right
                    </th>
                    <th scope="col" className="text-right p-3 font-semibold">
                      First words
                    </th>
                    <th scope="col" className="text-right p-3 font-semibold">
                      Cost per question
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(data.models as Record<string, unknown>[]).map((m) => (
                    <tr key={String(m.model)} className="border-t border-line/25">
                      <th scope="row" className="text-left p-3 font-normal">
                        <a href={REPO + String(m.report)} className="text-ink underline decoration-line underline-offset-4 hover:decoration-current">
                          {String(m.model)}
                        </a>
                      </th>
                      <td className="text-right p-3 tabular-nums">{pct(m.correct_pct)}</td>
                      <td className="text-right p-3 tabular-nums">{num(m.first_token_p50_s, 1)} s</td>
                      <td className="text-right p-3 tabular-nums">{usd(m.cost_per_question_usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Turn>
        )}

        {data.speed.length > 0 && (
          <Turn id="speed" question="How fast do you read?" title="Reading speed on 2 CPU cores (M4)">
            <div tabIndex={0} role="region" aria-labelledby="speed" className="panel mt-10 overflow-x-auto rounded-xl p-2 sm:p-4">
              <table className="w-full text-small">
                <thead className="text-graphite">
                  <tr>
                    <th scope="col" className="text-left p-3 font-semibold">
                      Document
                    </th>
                    <th scope="col" className="text-right p-3 font-semibold">
                      Pages
                    </th>
                    <th scope="col" className="text-right p-3 font-semibold">
                      Before (min)
                    </th>
                    <th scope="col" className="text-right p-3 font-semibold">
                      After (min)
                    </th>
                    <th scope="col" className="text-right p-3 font-semibold">
                      First searchable (s)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(data.speed as Record<string, unknown>[]).map((s) => (
                    <tr key={String(s.document)} className="border-t border-line/25">
                      <th scope="row" className="text-left p-3 font-normal">
                        {String(s.document)}
                      </th>
                      <td className="text-right p-3 tabular-nums">{String(s.pages)}</td>
                      <td className="text-right p-3 tabular-nums">{num(s.before_min, 1)}</td>
                      <td className="text-right p-3 tabular-nums">{num(s.after_min, 1)}</td>
                      <td className="text-right p-3 tabular-nums">{num(s.first_searchable_s, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Turn>
        )}
    </PublicPage>
  );
}
