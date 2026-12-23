"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { useEvidence } from "./EvidenceView";
import ProvenanceBadge from "./ProvenanceBadge";
import { EvidenceMark } from "@/components/ui/Evidence";
import Icon from "@/components/ui/Icon";
import IconButton from "@/components/ui/IconButton";
import type { AnswerUsage, ChatMessageUI, ProvenanceCitation } from "@/lib/types";

interface ChatMessageProps {
  message: ChatMessageUI;
}

const STAGE_WORDS: Record<string, string> = {
  understand: "Reading the question",
  retrieve: "Finding the evidence",
  answer: "Writing the answer",
  check: "Checking every figure against its page",
};

/**
 * A run of [[n]] marks becomes one link the markdown renderer turns into evidence
 * marks: its target lists the numbers, its text is the punctuation after the run
 * ("+" for none), so the marks and that punctuation stay on one line.
 */
function withMarks(text: string): string {
  return text.replace(/((?:\[\[\d{1,2}\]\])+)([.,;:!?]*)/g, (_m, run: string, punct: string) => {
    const ns = [...run.matchAll(/\d{1,2}/g)].map((x) => x[0]).join(",");
    return `[${punct || "+"}](#evidence-${ns})`;
  });
}

/** Answers saved before the numbered marks say "[Page 16]": point those at the citation of that page. */
function pageMarks(text: string, cites: ProvenanceCitation[]): string {
  return text.replace(/ ?\[Page (\d+)\]/g, (whole, page) => {
    const i = cites.findIndex((c) => String(c.page_number ?? "") === page);
    return i < 0 ? whole : `[[${i + 1}]]`;
  });
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const { open } = useEvidence();

  if (message.role === "user") {
    return (
      <div className="flex flex-col items-end">
        <div className="max-w-[80%] rounded-lg rounded-br-sm bg-brand px-5 py-3 text-on-brand">
          <p className="whitespace-pre-wrap text-on-brand">{message.content}</p>
        </div>
      </div>
    );
  }

  const cites: ProvenanceCitation[] = message.provenance || [];
  const answered = message.status !== "not_found" && message.status !== "no_document";
  // while the answer streams it is plain text; the checked answer brings its marks
  const text = !answered || message.stage ? message.content : withMarks(message.marked || pageMarks(message.content, cites));
  const checking = !!message.content && message.stage === "check";

  return (
    <div className="flex flex-col items-start">
      <div className="w-full max-w-prose space-y-3">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-sm bg-brand">
            <Icon name="auto_awesome" size={16} className="text-on-ink" />
          </span>
          <span className="text-small font-bold text-ink">DocMind</span>
        </div>

        <div className="space-y-3 text-ink">
          {!message.content ? (
            <p className="flex items-center gap-2 py-1 text-small text-graphite">
              <Icon name="progress_activity" size={16} className="animate-spin" />
              {STAGE_WORDS[message.stage || ""] || "Starting"}…
            </p>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                a: ({ href, children }) => {
                  const m = /^#evidence-([\d,]+)$/.exec(href || "");
                  if (m) {
                    const punct = typeof children === "string" && children !== "+" ? children : "";
                    const ns = m[1].split(",").map(Number);
                    return (
                      // a word joiner glues the marks to the figure before them; nowrap keeps the punctuation after
                      <span className="whitespace-nowrap">
                        {"\u2060"}
                        {ns.map((n) => {
                          const c = cites[n - 1];
                          if (!c) return null;
                          return (
                            <EvidenceMark
                              key={n}
                              n={n}
                              state={(c.checked_numbers || []).length ? "checked" : "unchecked"}
                              where={`page ${c.page_number ?? 1}`}
                              onOpen={() => open(c, n)}
                            />
                          );
                        })}
                        {punct}
                      </span>
                    );
                  }
                  return (
                    <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                      {children}
                    </a>
                  );
                },
                p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
                ul: ({ children }) => <ul className="my-3 list-disc space-y-1 pl-6">{children}</ul>,
                ol: ({ children }) => <ol className="my-3 list-decimal space-y-1 pl-6">{children}</ol>,
                h1: ({ children }) => <h3 className="my-3 text-title font-bold">{children}</h3>,
                h2: ({ children }) => <h3 className="my-2 text-body font-bold">{children}</h3>,
                h3: ({ children }) => <h4 className="my-1 text-body font-bold">{children}</h4>,
                code: ({ children }) => (
                  <code className="rounded-sm border border-rule bg-well px-1.5 py-0.5 font-mono text-caption">{children}</code>
                ),
                pre: ({ children }) => (
                  <pre className="my-3 overflow-x-auto rounded-md border border-rule bg-well p-4 font-mono text-caption">{children}</pre>
                ),
                table: ({ children }) => (
                  <div className="my-3 overflow-x-auto">
                    <table className="w-full border-collapse text-left tabular-nums">{children}</table>
                  </div>
                ),
                th: ({ children }) => <th className="border-b border-line py-2 pr-3 text-caption font-bold text-graphite">{children}</th>,
                td: ({ children }) => <td className="border-b border-rule py-2 pr-3 text-small">{children}</td>,
              }}
            >
              {text}
            </ReactMarkdown>
          )}

          {checking && (
            <p className="flex items-center gap-2 text-caption text-graphite">
              <Icon name="progress_activity" size={14} className="animate-spin" />
              {STAGE_WORDS.check}…
            </p>
          )}

          {cites.length > 0 && (
            <ol aria-label="Evidence" className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
              {cites.map((citation, i) => (
                <li key={i}>
                  <ProvenanceBadge citation={citation} index={i + 1} />
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {message.content && (
            <IconButton
              icon="content_copy"
              label="Copy the answer"
              size="sm"
              className="-ml-1.5 text-graphite"
              onClick={() => navigator.clipboard.writeText(message.content)}
            />
          )}
          {message.usage && !(message.status === "not_found" && !message.usage.input_tokens) && <AnswerDetails usage={message.usage} />}
        </div>
      </div>
    </div>
  );
}

const STAGES: [string, string][] = [
  ["understand", "Reading the question"],
  ["retrieve", "Finding the evidence"],
  ["answer", "Writing the answer"],
  ["check", "Checking figures and boxes"],
];
const PURPOSES: Record<string, string> = {
  plan: "planning",
  embed: "search",
  answer: "answer",
  other: "other",
};

function money(v: number): string {
  return v < 0.001 ? `$${v.toFixed(5)}` : `$${v.toFixed(4)}`;
}

/** Model, time and cost behind one small disclosure, so they do not compete with the evidence. */
function AnswerDetails({ usage }: { usage: AnswerUsage }) {
  const stages = usage.stages || {};
  const costs = usage.cost_by_purpose || {};
  return (
    <details className="text-caption text-graphite">
      <summary className="cursor-pointer rounded-sm px-1 py-0.5 hover:text-ink">
        Details: {usage.model}, {usage.seconds.toFixed(1)} s, {money(usage.cost_usd)}
      </summary>
      <div className="mt-2 w-64 space-y-2 rounded-md border border-rule bg-sheet p-3">
        {Object.keys(stages).length > 0 && (
          <table className="w-full">
            <caption className="sr-only">Time by step</caption>
            <tbody>
              {STAGES.filter(([k]) => stages[k] != null).map(([k, label]) => (
                <tr key={k}>
                  <td className="py-0.5">{label}</td>
                  <td className="py-0.5 text-right">{stages[k].toFixed(2)} s</td>
                </tr>
              ))}
              {usage.first_token_s != null && (
                <tr>
                  <td className="py-0.5">First words after</td>
                  <td className="py-0.5 text-right">{usage.first_token_s.toFixed(1)} s</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        {Object.keys(costs).length > 0 && (
          <table className="w-full border-t border-rule">
            <caption className="sr-only">Cost by kind of call</caption>
            <tbody>
              {Object.entries(costs).map(([k, v]) => (
                <tr key={k}>
                  <td className="py-0.5">Cost, {PURPOSES[k] || k}</td>
                  <td className="py-0.5 text-right">{money(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p>
          {usage.llm_calls} model call{usage.llm_calls === 1 ? "" : "s"}, {usage.input_tokens.toLocaleString()} tokens in,{" "}
          {usage.output_tokens.toLocaleString()} out
        </p>
      </div>
    </details>
  );
}
