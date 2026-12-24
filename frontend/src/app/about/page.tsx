import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import ReadingSteps from "@/components/landing/ReadingSteps";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import BrandIcon from "@/components/ui/BrandIcon";
import Icon from "@/components/ui/Icon";
import data from "@/lib/benchmarks.json";

export const metadata: Metadata = {
  title: "About | DocMind",
  description: "Who builds DocMind, why every figure it cites is boxed on its page, and what it is built with.",
};

const nightLink =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-night-rule px-3 text-small font-bold text-on-night hover:bg-night-rule";

const STACK = [
  {
    term: "Reading pages",
    icon: "layers",
    detail:
      "pdfplumber for the text layer, Docling's layout model for tables, Tesseract OCR with Amharic for scans, and a vision model for the pages those miss.",
  },
  {
    term: "Answering",
    icon: "account_tree",
    detail: "A LangGraph graph that understands the question, gathers evidence, answers in one streamed model call and checks every number.",
  },
  {
    term: "Storage and search",
    icon: "database",
    detail: "Postgres with pgvector: documents, facts, passages and vectors in one database, each account kept apart by row-level security.",
  },
  { term: "API and app", icon: "code", detail: "FastAPI, and Next.js 16 with React 19." },
  {
    term: "Scoring",
    icon: "monitoring",
    detail: `${data.golden_set.questions} questions over ${data.golden_set.documents} documents, scored by rules rather than by a model, after every milestone.`,
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />

      <main>
        <PageHero
          title="About DocMind"
          lead="DocMind turns long financial reports into answers you can check: every figure it gives you is highlighted on the page that prints it."
          aside={
            <div className="flex items-center gap-5 rounded-xl border border-night-rule bg-night-raised p-5 sm:p-6">
              <Image
                src="/about/liul-teshome.webp"
                alt="Liul Teshome"
                width={112}
                height={112}
                loading="eager"
                className="h-24 w-24 shrink-0 rounded-full object-cover ring-4 ring-night-rule sm:h-28 sm:w-28"
              />
              <div className="min-w-0">
                <p className="font-display text-title font-bold text-on-night">Liul Teshome</p>
                <p className="text-small text-on-night-muted">Builds DocMind</p>
                <ul className="mt-3 flex flex-wrap gap-2" aria-label="Contact">
                  <li>
                    <a className={nightLink} href="mailto:liuljima1896@gmail.com">
                      <Icon name="mail" size={16} />
                      Email
                    </a>
                  </li>
                  <li>
                    <a className={nightLink} href="https://www.linkedin.com/in/liul-j-teshome" target="_blank" rel="noreferrer">
                      <BrandIcon name="linkedin" size={16} />
                      LinkedIn
                    </a>
                  </li>
                  <li>
                    <a className={nightLink} href="https://github.com/Heban-7" target="_blank" rel="noreferrer">
                      <BrandIcon name="github" size={16} />
                      GitHub
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          }
        />

        <section aria-labelledby="why-title" className="mx-auto grid max-w-page gap-8 px-4 py-20 sm:px-6 lg:grid-cols-12">
          <h2 id="why-title" className="font-display text-display font-bold lg:col-span-5">
            Why it exists
          </h2>
          <div className="space-y-4 text-lead text-graphite lg:col-span-7">
            <p>
              DocMind started with Ethiopian financial documents: bank annual reports, audited statements, scanned filings and Amharic forms. Finding
              one figure in them takes time, and an answer from a chatbot only helps if you can see where its numbers came from.
            </p>
            <p>
              So DocMind keeps one rule: every figure in an answer is checked against the evidence it cites and highlighted on the page that prints
              it. A reader can confirm it in a second, or see that it could not be confirmed.
            </p>
          </div>
        </section>

        <section aria-labelledby="pipeline-title" id="pipeline" className="scroll-mt-20 bg-sheet py-20">
          <div className="mx-auto max-w-page px-4 sm:px-6">
            <h2 id="pipeline-title" className="font-display text-display font-bold">
              How a report is read
            </h2>
            <p className="mt-3 mb-10 max-w-2xl text-lead text-graphite">
              The line under each step comes from the sample report in the{" "}
              <Link href="/demo" className="font-bold text-brand underline-offset-4 hover:underline">
                demo
              </Link>
              .
            </p>
            <ReadingSteps headingId="pipeline-title" />
          </div>
        </section>

        <section aria-labelledby="stack-title" className="mx-auto max-w-page px-4 py-20 sm:px-6">
          <h2 id="stack-title" className="font-display text-display font-bold">
            What it is built with
          </h2>
          <ul className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {STACK.map((s) => (
              <li key={s.term} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-brand-wash text-brand">
                  <Icon name={s.icon} size={22} />
                </span>
                <div>
                  <h3 className="text-title font-bold">{s.term}</h3>
                  <p className="mt-1 text-body text-graphite">{s.detail}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-16 flex flex-col items-start justify-between gap-6 rounded-xl bg-brand-wash p-8 sm:flex-row sm:items-center">
            <div>
              <p className="font-display text-heading font-bold text-ink">Questions, or a demo for your team?</p>
              <p className="mt-1 text-body text-graphite">The code and every milestone report are on GitHub; the results are on Benchmarks.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/contact"
                className="inline-flex h-11 items-center rounded-full bg-brand px-5 font-bold text-on-brand hover:bg-brand-strong"
              >
                Talk to us
              </Link>
              <a
                href="https://github.com/Heban-7/DocMind"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-sheet px-5 font-bold text-ink hover:bg-well"
              >
                <BrandIcon name="github" size={18} />
                GitHub
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
