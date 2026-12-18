"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { AnswerUsage, ChatMessageUI } from "@/lib/types";
import ProvenanceBadge from "./ProvenanceBadge";
import Icon from "@/components/ui/Icon";

interface ChatMessageProps {
  message: ChatMessageUI;
  selectedModel?: string;
}

export default function ChatMessage({ message, selectedModel }: ChatMessageProps) {
  if (message.role === "user") {
    return (
      <div className="flex flex-col items-end">
        <div className="bg-ink/8 border border-ink/20 px-6 py-4 rounded-md rounded-tr-none max-w-[80%]">
          <p className="text-ink whitespace-pre-wrap leading-relaxed">{message.content}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start">
      <div className="max-w-[90%] space-y-4">
        {/* AI Header */}
        <div className="flex items-center gap-2 mb-1">
          <div className="w-6 h-6 bg-ink rounded-sm flex items-center justify-center">
            <Icon name="auto_awesome" size={16} className="text-on-ink" />
          </div>
          <span className="text-small font-bold text-ink">
            DocMind AI {message.usage?.model ? `(${message.usage.model})` : selectedModel ? `(${selectedModel})` : ""}
          </span>
        </div>

        {/* AI Response Content or Analysis Loading Spinner */}
        <div className="text-ink space-y-4 leading-relaxed prose max-w-none">
          {!message.content ? (
            <div className="flex items-center gap-2 text-graphite py-1.5">
              <Icon name="progress_activity" size={16} className="animate-spin" />
              <span className="text-small font-medium">Analyzing documents...</span>
            </div>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                p: ({ children }) => <p className="mb-4 last:mb-0 leading-relaxed text-ink">{children}</p>,
                ul: ({ children }) => <ul className="list-disc pl-6 space-y-1 my-4">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal pl-6 space-y-1 my-4">{children}</ol>,
                li: ({ children }) => <li className="text-ink">{children}</li>,
                h1: ({ children }) => <h1 className="text-heading font-bold my-4 text-ink">{children}</h1>,
                h2: ({ children }) => <h2 className="text-title font-bold my-2 text-ink">{children}</h2>,
                h3: ({ children }) => <h3 className="text-body font-bold my-1 text-ink">{children}</h3>,
                code: ({ children }) => (
                  <code className="bg-well px-1.5 py-0.5 rounded-sm font-mono text-caption text-ink border border-rule">
                    {children}
                  </code>
                ),
                pre: ({ children }) => (
                  <pre className="bg-well p-4 rounded-md font-mono text-caption overflow-x-auto my-4 border border-rule text-ink">
                    {children}
                  </pre>
                ),
                table: ({ children }) => (
                  <div className="overflow-x-auto my-4">
                    <table className="w-full text-left border-collapse border border-rule rounded-md overflow-hidden">
                      {children}
                    </table>
                  </div>
                ),
                th: ({ children }) => (
                  <th className="bg-well px-4 py-2 text-caption font-bold border-b border-rule text-ink">
                    {children}
                  </th>
                ),
                td: ({ children }) => (
                  <td className="px-4 py-2 border-b border-rule text-small text-ink">
                    {children}
                  </td>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
          )}

          {/* Provenance Badges — Structured in 2 Columns */}
          {message.provenance && message.provenance.length > 0 && (
            <div className="pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-full">
                {message.provenance.map((citation, i) => (
                  <ProvenanceBadge key={i} citation={citation} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Answer footer: model, time, tokens, cost; the split on hover or focus */}
        {message.usage && <AnswerFooter usage={message.usage} notFound={message.status === "not_found"} />}

        {message.content && (
          <div className="flex items-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(message.content)}
              className="flex items-center justify-center w-8 h-8 -ml-1.5 rounded-md text-graphite hover:text-ink hover:bg-well transition-colors"
              aria-label="Copy the answer"
              title="Copy the answer"
            >
              <Icon name="content_copy" size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const STAGES: [string, string][] = [
  ["understand", "Reading the question"],
  ["retrieve", "Finding evidence"],
  ["answer", "Writing the answer"],
  ["check", "Checking numbers and boxes"],
];
const PURPOSES: Record<string, string> = { plan: "planning", embed: "search", answer: "answer", other: "other" };

function money(v: number): string {
  return v < 0.001 ? `$${v.toFixed(5)}` : `$${v.toFixed(4)}`;
}

function AnswerFooter({ usage, notFound }: { usage: AnswerUsage; notFound: boolean }) {
  const stages = usage.stages || {};
  const costs = usage.cost_by_purpose || {};
  const hasSplit = Object.keys(stages).length > 0 || Object.keys(costs).length > 0;
  return (
    <div className="relative group/footer inline-block">
      <p
        tabIndex={hasSplit ? 0 : undefined}
        className="text-caption text-graphite rounded-sm"
      >
        {usage.model} · {usage.seconds.toFixed(1)} s
        {usage.first_token_s != null ? ` (first words ${usage.first_token_s.toFixed(1)} s)` : ""} ·{" "}
        {(usage.input_tokens + usage.output_tokens).toLocaleString()} tokens · {money(usage.cost_usd)}
        {notFound ? " · not found in the document" : ""}
      </p>
      {hasSplit && (
        <div
          role="tooltip"
          className="hidden group-hover/footer:block group-focus-within/footer:block absolute left-0 bottom-full mb-1 z-20 w-64 p-3 rounded-md bg-sheet border border-rule shadow-dialog text-caption text-graphite"
        >
          {Object.keys(stages).length > 0 && (
            <table className="w-full mb-2">
              <tbody>
                {STAGES.filter(([k]) => stages[k] != null).map(([k, label]) => (
                  <tr key={k}>
                    <td className="py-0.5">{label}</td>
                    <td className="py-0.5 text-right tabular-nums">{stages[k].toFixed(2)} s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {Object.keys(costs).length > 0 && (
            <table className="w-full border-t border-rule">
              <tbody>
                {Object.entries(costs).map(([k, v]) => (
                  <tr key={k}>
                    <td className="py-0.5">Cost, {PURPOSES[k] || k}</td>
                    <td className="py-0.5 text-right tabular-nums">{money(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-1 text-graphite">
            {usage.llm_calls} model call{usage.llm_calls === 1 ? "" : "s"}: {usage.input_tokens.toLocaleString()} in,{" "}
            {usage.output_tokens.toLocaleString()} out
          </p>
        </div>
      )}
    </div>
  );
}
