"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import Icon from "@/components/ui/Icon";
import { fetchModels, fetchUsage } from "@/lib/api";
import type { ModelCatalog, ModelInfo, UsageReport } from "@/lib/types";

interface ModelPickerProps {
  value: string;
  onChange: (modelId: string) => void;
}

/** Who made a model, from its name: what people know it by, not the server that runs it. */
function makerOf(m: ModelInfo): string {
  const s = `${m.id} ${m.label}`.toLowerCase();
  if (/gemini|gemma/.test(s)) return "Google";
  if (/llama/.test(s)) return "Meta";
  if (/deepseek/.test(s)) return "DeepSeek";
  if (/qwen/.test(s)) return "Qwen";
  if (/mistral|mixtral/.test(s)) return "Mistral";
  if (/claude/.test(s)) return "Anthropic";
  if (/gpt|\bo\d/.test(s)) return "OpenAI";
  return m.provider;
}

const ROUTE: Record<string, string> = { groq: "Groq", openrouter: "OpenRouter", gemini: "Google", openai: "OpenAI" };

/** "gpt-oss-20b (Groq)" -> "GPT-OSS 20B"; "GPT-4o mini (OpenRouter)" -> "GPT-4o mini". */
function nameOf(m: ModelInfo): string {
  const base = m.label.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const oss = /^gpt-oss-(\d+)b$/i.exec(base);
  return oss ? `GPT-OSS ${oss[1]}B` : base;
}

function perMillion(v: number | null | undefined): string {
  if (v == null) return "?";
  const s = v.toFixed(3);
  return `$${s.endsWith("0") ? s.slice(0, -1) : s}`;
}

function perAnswer(m: ModelInfo): string | null {
  if (!m.estimate) return null;
  const usd = m.estimate.usd;
  return `about ${usd < 0.01 ? `$${usd.toFixed(5)}` : `$${usd.toFixed(3)}`} per answer${m.estimate.basis === "measured" ? "" : " (estimated)"}`;
}

function priceLine(m: ModelInfo): string {
  if (m.price.input_per_m == null || m.price.output_per_m == null) return m.price.note || "Price not published";
  return `${perMillion(m.price.input_per_m)} in, ${perMillion(m.price.output_per_m)} out per 1M tokens`;
}

/** Why a model cannot be picked, in the reader's words. */
function lockReason(m: ModelInfo, budgetReached: boolean): string | null {
  if (budgetReached) return "This month's budget is spent";
  if (m.available) return null;
  if (m.configured === false) return "Needs an API key on the server";
  if (/limited to/.test(m.unavailable_reason || "")) return "Not switched on for this server";
  return m.unavailable_reason || "Not available on this server";
}

/**
 * One entry per model people know: the same model offered through two
 * services is shown once, through the one that works here (or its maker's own).
 */
function dedupe(models: ModelInfo[]): ModelInfo[] {
  const byName = new Map<string, ModelInfo>();
  for (const m of models) {
    const key = nameOf(m).toLowerCase();
    const seen = byName.get(key);
    const better =
      !seen || (m.available && !seen.available) || (m.available === seen.available && seen.provider === "openrouter" && m.provider !== "openrouter");
    if (better) byName.set(key, m);
  }
  return [...byName.values()];
}

/**
 * The model menu, in the manner of other chat apps: each model's name and
 * what it is good for; its price, cost per answer and test score show when
 * the pointer rests on it (or it has keyboard focus). Models this server
 * cannot use wait under "More models".
 */
export default function ModelPicker({ value, onChange }: ModelPickerProps) {
  const [catalog, setCatalog] = useState<ModelCatalog | null>(null);
  const [usage, setUsage] = useState<UsageReport | null>(null);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    fetchModels()
      .then((c) => {
        setCatalog(c);
        if (!value && c.default) onChange(c.default);
      })
      .catch(() => setCatalog({ default: null, prices_checked_on: null, models: [] }));
    fetchUsage()
      .then(setUsage)
      .catch(() => setUsage(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const rows = [...(box.current?.querySelectorAll<HTMLButtonElement>("[data-model-row]:not([disabled])") ?? [])];
        if (!rows.length) return;
        e.preventDefault();
        const i = rows.indexOf(document.activeElement as HTMLButtonElement);
        rows[(i + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length].focus();
      }
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", keys);
    (box.current?.querySelector<HTMLElement>("[aria-pressed=true]") ?? box.current?.querySelector<HTMLElement>("[data-model-row]"))?.focus();
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", keys);
    };
  }, [open]);

  const all = useMemo(() => dedupe(catalog?.models ?? []), [catalog]);
  const budgetReached = !!usage && (usage.spent_usd >= usage.cap_usd || usage.service_spent_usd >= usage.service_cap_usd);
  const ready = all.filter((m) => m.available);
  const locked = all.filter((m) => !m.available);

  // what each model is good for, from the test results and the price list
  const notes = useMemo(() => {
    const ran = ready.filter((m) => m.benchmark?.correct_pct != null);
    const best = ran.length > 1 ? ran.reduce((a, b) => (b.benchmark!.correct_pct! > a.benchmark!.correct_pct! ? b : a)).id : null;
    const priced = ready.filter((m) => m.estimate);
    const cheapest = priced.length > 1 ? priced.reduce((a, b) => (b.estimate!.usd < a.estimate!.usd ? b : a)).id : null;
    const out = new Map<string, string>();
    for (const m of all) {
      const say: string[] = [];
      const score = m.benchmark?.correct_pct;
      if (m.default) say.push(score != null ? `Recommended, ${score}% right in our tests` : "Recommended");
      else if (m.id === best) say.push(`Best score in our tests, ${score}%`);
      else if (score != null) say.push(`${score}% right in our tests`);
      if (m.id === cheapest) say.push("cheapest per answer");
      if ((m.capabilities.context_window ?? 0) >= 1_000_000) say.push("reads very long reports");
      if (m.capabilities.reasoning && say.length < 2) say.push("thinks before it answers");
      if (m.free_tier && say.length < 2) say.push("free tier");
      const line = say.slice(0, 2).join(", ");
      out.set(m.id, line ? line.charAt(0).toUpperCase() + line.slice(1) : makerOf(m));
    }
    return out;
  }, [all, ready]);

  const active = all.find((m) => m.id === value) ?? catalog?.models.find((m) => m.id === value);
  const shown = all.find((m) => m.id === hover);

  const pick = (m: ModelInfo) => {
    onChange(m.id);
    setOpen(false);
    button.current?.focus();
  };

  // a plain function, not a component: a component made here would be new on
  // every render, and the row under the pointer would lose focus and hover
  const row = (m: ModelInfo) => {
    const lock = lockReason(m, budgetReached);
    const selected = value === m.id;
    return (
      <li key={m.id}>
        <button
          type="button"
          data-model-row=""
          disabled={!!lock}
          aria-pressed={selected}
          aria-describedby={`model-detail-${m.id}`}
          onMouseEnter={() => setHover(m.id)}
          onFocus={() => setHover(m.id)}
          onClick={() => pick(m)}
          className={`flex w-full items-start gap-3 rounded-md px-3 py-2 text-left transition-colors ${
            selected ? "bg-brand-wash" : lock ? "cursor-not-allowed opacity-55" : "hover:bg-well focus:bg-well"
          }`}
        >
          <span className="min-w-0 flex-1">
            <span className={`block text-small font-bold ${selected ? "text-brand" : "text-ink"}`}>{nameOf(m)}</span>
            <span className="block text-caption text-graphite">{lock ?? notes.get(m.id)}</span>
            {/* no hover on a phone: the cost shows on the row */}
            {!lock && perAnswer(m) && <span className="block text-caption text-graphite sm:hidden">{perAnswer(m)}</span>}
          </span>
          {selected && <Icon name="check" size={18} className="mt-0.5 text-brand" />}
          <span id={`model-detail-${m.id}`} className="sr-only">
            {`By ${makerOf(m)}. ${priceLine(m)}. ${perAnswer(m) ?? ""}`}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="relative shrink-0">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Model: ${active ? nameOf(active) : "default"}. Change the model`}
        title="Choose the model that writes the answer"
        className="flex h-9 items-center gap-1.5 rounded-full border border-rule bg-sheet pr-2.5 pl-3 text-ink transition-colors hover:border-line hover:bg-well"
      >
        <Icon name="sparkles" size={15} className="text-brand" />
        <span className="max-w-36 truncate text-small font-bold">{active ? nameOf(active) : "Default model"}</span>
        <Icon name={open ? "expand_less" : "expand_more"} size={16} className="text-graphite" />
      </button>

      {open && (
        <div
          ref={box}
          role="dialog"
          aria-label="Choose a model"
          className="fixed inset-x-3 bottom-28 z-50 sm:absolute sm:inset-x-auto sm:bottom-12 sm:left-0 sm:w-80"
          onMouseLeave={() => setHover(null)}
        >
          <div className="max-h-[60vh] overflow-y-auto rounded-lg border border-rule bg-sheet p-1.5 shadow-dialog">
            <p className="px-3 pt-2 pb-1.5 text-caption font-bold text-graphite">Model for answers</p>
            {budgetReached && usage && (
              <p className="mx-3 mb-2 rounded-md bg-query-wash px-2.5 py-2 text-caption text-query">
                This month&apos;s spending (${usage.spent_usd.toFixed(2)} of ${usage.cap_usd.toFixed(2)}) has reached its cap. Answers resume next
                month.
              </p>
            )}
            {all.length === 0 && <p className="px-3 pb-2 text-caption text-graphite">Using the server&apos;s default model.</p>}
            <ul className="space-y-0.5">{ready.map(row)}</ul>
            {locked.length > 0 && (
              <div className="mt-1 border-t border-rule pt-1">
                <button
                  type="button"
                  aria-expanded={more}
                  onClick={() => setMore((v) => !v)}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-small text-graphite hover:bg-well"
                >
                  <span>More models ({locked.length})</span>
                  <Icon name={more ? "expand_less" : "expand_more"} size={16} />
                </button>
                {more && <ul className="space-y-0.5">{locked.map(row)}</ul>}
              </div>
            )}
          </div>

          {/* the details of the model under the pointer, beside the menu */}
          {shown && (
            <div
              aria-hidden="true"
              className="absolute bottom-0 left-full ml-2 hidden w-72 rounded-lg border border-rule bg-sheet p-4 text-caption shadow-dialog sm:block"
            >
              <p className="text-small font-bold text-ink">{nameOf(shown)}</p>
              <p className="text-graphite">
                By {makerOf(shown)}
                {ROUTE[shown.provider] && ROUTE[shown.provider] !== makerOf(shown) ? `, served by ${ROUTE[shown.provider]}` : ""}
              </p>
              <dl className="mt-3 space-y-2">
                <div>
                  <dt className="text-graphite">Price</dt>
                  <dd className="font-bold text-ink">{priceLine(shown)}</dd>
                </div>
                {perAnswer(shown) && (
                  <div>
                    <dt className="text-graphite">A typical answer</dt>
                    <dd className="font-bold text-ink">{perAnswer(shown)!.replace(/^about/, "About")}</dd>
                  </div>
                )}
                {shown.benchmark?.correct_pct != null && (
                  <div>
                    <dt className="text-graphite">In our tests</dt>
                    <dd className="font-bold text-ink">
                      {shown.benchmark.correct_pct}% of 142 questions right
                      {shown.benchmark.first_token_p50_s != null ? `, first words in ${shown.benchmark.first_token_p50_s} s` : ""}
                    </dd>
                  </div>
                )}
                {shown.capabilities.context_window && (
                  <div>
                    <dt className="text-graphite">Reads at once</dt>
                    <dd className="font-bold text-ink">{Math.round(shown.capabilities.context_window / 1000).toLocaleString()}k tokens</dd>
                  </div>
                )}
              </dl>
              {shown.free_tier && shown.data_use && <p className="mt-3 text-graphite">Free tier: {shown.data_use}</p>}
              {catalog?.prices_checked_on && (
                <p className="mt-3 text-graphite">Prices from each provider&apos;s page, {catalog.prices_checked_on}.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
