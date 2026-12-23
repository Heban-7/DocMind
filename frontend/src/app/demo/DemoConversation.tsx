"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import ChatMessage from "@/components/chat/ChatMessage";
import { EvidenceDock, EvidenceProvider, type PageRead } from "@/components/chat/EvidenceView";
import Navbar from "@/components/layout/Navbar";
import { ButtonLink } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import StatusTag from "@/components/ui/StatusTag";
import type { AnswerUsage, ChatMessageUI, ProvenanceCitation } from "@/lib/types";

import demo from "./demo-answers.json";

interface Saved {
  question: string;
  answer: string;
  marked: string;
  status: string;
  provenance: ProvenanceCitation[];
  usage: AnswerUsage | null;
}

const ANSWERS = demo.answers as unknown as Saved[];
const PAGES = new Map<number, PageRead>(demo.pages.map((p) => [p.page, { engine: p.engine, confidence: p.confidence }]));
const fileUrlFor = () => demo.document.url;
const pageReadFor = (c: ProvenanceCitation) => PAGES.get(c.page_number ?? 1);

function turn(i: number): ChatMessageUI[] {
  const a = ANSWERS[i];
  return [
    { id: `q${i}`, role: "user", content: a.question, timestamp: 0 },
    {
      id: `a${i}`,
      role: "ai",
      content: a.answer,
      marked: a.marked,
      provenance: a.provenance,
      status: a.status,
      usage: a.usage ?? undefined,
      timestamp: 0,
    },
  ];
}

/**
 * The public demo: answers DocMind gave about the sample report, saved with
 * their citations and boxes. Nothing here calls a model or needs an account.
 */
export default function DemoConversation() {
  const [shown, setShown] = useState<number[]>([0]);
  const end = useRef<HTMLDivElement>(null);
  const left = ANSWERS.map((_, i) => i).filter((i) => !shown.includes(i));

  useEffect(() => {
    if (shown.length > 1) end.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [shown]);

  return (
    <EvidenceProvider fileUrlFor={fileUrlFor} pageReadFor={pageReadFor}>
      <Navbar />
      <div className="flex h-dvh pt-16">
        <main id="main" className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-reading px-4 py-8 sm:px-6 sm:py-12">
            <header className="mb-8 max-w-prose">
              <h1 className="mb-3 font-display text-heading font-bold text-ink sm:text-display">See DocMind answer a report</h1>
              <p className="text-lead text-graphite">
                These are real answers DocMind gave about a four-page annual report of a fictional company, saved on {demo.captured_at}. Open a
                numbered mark to see the figure boxed on the page that prints it. No account needed.
              </p>
            </header>

            <div className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-rule bg-sheet px-4 py-3 shadow-lift">
              <Icon name="description" size={18} className="hidden text-graphite sm:block" />
              <span className="min-w-0 basis-full truncate text-small font-bold text-ink sm:flex-1 sm:basis-auto">
                Abay Office Supplies PLC, annual report 2025
              </span>
              <span className="text-caption text-graphite tabular-nums">{demo.document.page_count} pages</span>
              <StatusTag tone="tick" icon="check_circle">
                Ready
              </StatusTag>
              <a
                href={demo.document.url}
                target="_blank"
                rel="noreferrer"
                className="text-small font-bold text-brand underline underline-offset-2 hover:no-underline"
              >
                Open the PDF
              </a>
            </div>

            <div className="space-y-10">
              {shown.map((i, k) => (
                <div key={i} ref={k === shown.length - 1 ? end : undefined} className="scroll-mt-4 space-y-10">
                  {turn(i).map((m) => (
                    <ChatMessage key={m.id} message={m} />
                  ))}
                </div>
              ))}
            </div>

            <section aria-labelledby="more-title" className="mt-12 space-y-3 border-t border-rule pt-8">
              {left.length > 0 && (
                <>
                  <h2 id="more-title" className="text-title font-bold text-ink">
                    Ask another
                  </h2>
                  <ul className="space-y-2">
                    {left.map((i) => (
                      <li key={i}>
                        <button
                          type="button"
                          onClick={() => setShown((s) => [...s, i])}
                          className="flex w-full items-center gap-3 rounded-lg border border-rule bg-sheet px-4 py-3 text-left text-ink transition-colors hover:border-brand hover:bg-brand-wash"
                        >
                          <Icon name="chat_bubble" size={18} className="shrink-0 text-brand" />
                          <span>{ANSWERS[i].question}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className="rounded-xl bg-brand-wash p-6">
                <h2 id={left.length ? undefined : "more-title"} className="mb-1 font-display text-title font-bold text-ink">
                  Ask your own questions about your own reports
                </h2>
                <p className="mb-3 text-small text-ink">
                  Upload a PDF and DocMind reads every page, answers in plain words and boxes each figure on its page. The sample report is one click
                  away once you have an account.
                </p>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href="/login?mode=register">Create an account</ButtonLink>
                  <ButtonLink href="/benchmarks" variant="secondary">
                    How accurate is it?
                  </ButtonLink>
                </div>
              </div>
              <p className="text-caption text-graphite">
                The figures are made up and add up: the report was generated for this demo (
                <Link href="https://github.com/Heban-7/DocMind/blob/main/evaluation/demo/sample_report.py" className="underline underline-offset-2">
                  how
                </Link>
                ).
              </p>
            </section>
          </div>
        </main>
        <EvidenceDock />
      </div>
    </EvidenceProvider>
  );
}
