"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import Icon from "@/components/ui/Icon";
import { fetchSuggestedQuestions } from "@/lib/api";

interface StarterQuestionsProps {
  docId: string;
  onAsk: (question: string) => void;
  /** questions to show instead of asking the server (the public demo) */
  questions?: string[];
  /** hide the links to the document page (the public demo has none) */
  hideLinks?: boolean;
}

/**
 * What to do once a report is ready: three questions built from its own
 * tables and headings, and the two other things DocMind does with it.
 */
export default function StarterQuestions({ docId, onAsk, questions: given, hideLinks }: StarterQuestionsProps) {
  const [loaded, setLoaded] = useState<{ docId: string; questions: string[] } | null>(null);

  useEffect(() => {
    if (given) return;
    let live = true;
    fetchSuggestedQuestions(docId)
      .then((q) => live && setLoaded({ docId, questions: q }))
      .catch(() => live && setLoaded({ docId, questions: [] }));
    return () => {
      live = false;
    };
  }, [docId, given]);

  const questions = given ?? (loaded?.docId === docId ? loaded.questions : null);

  return (
    <section aria-labelledby="starter-title" className="mb-10 space-y-4">
      <h2 id="starter-title" className="text-title font-bold text-ink">
        Try asking
      </h2>
      {questions === null ? (
        <ul className="space-y-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-11 animate-pulse rounded-md bg-well" />
          ))}
        </ul>
      ) : (
        <ul className="space-y-2">
          {questions.map((q) => (
            <li key={q}>
              <button
                type="button"
                onClick={() => onAsk(q)}
                className="flex w-full items-center gap-3 rounded-md border border-rule bg-sheet px-4 py-3 text-left text-ink hover:border-ink"
              >
                <Icon name="chat_bubble" size={18} className="shrink-0 text-graphite" />
                <span>{q}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!hideLinks && (
        <p className="flex flex-wrap gap-x-6 gap-y-2 text-small">
          <Link href={`/documents/${docId}?tab=fields`} className="inline-flex items-center gap-1 font-bold text-ink underline underline-offset-2">
            <Icon name="table_chart" size={16} />
            Read the fields
          </Link>
          <Link href={`/documents/${docId}?tab=pages`} className="inline-flex items-center gap-1 font-bold text-ink underline underline-offset-2">
            <Icon name="layers" size={16} />
            See how each page was read
          </Link>
        </p>
      )}
    </section>
  );
}
