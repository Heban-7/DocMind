import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import ReadingSteps from "@/components/landing/ReadingSteps";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import BrandIcon from "@/components/ui/BrandIcon";
import Icon from "@/components/ui/Icon";
import data from "@/lib/benchmarks.json";

export const metadata: Metadata = {
  title: "About | DocMind",
  description: "Who builds DocMind, why every figure it cites is boxed on its page, and what it is built with.",
};

const linkClass = "inline-flex h-10 items-center gap-2 rounded-md border border-line bg-sheet px-3 text-small font-bold text-ink hover:bg-well";

const STACK = [
  {
    term: "Reading pages",
    detail:
      "pdfplumber for the text layer, Docling's layout model for tables, Tesseract OCR with Amharic for scans, and a vision model for the pages those miss.",
  },
  {
    term: "Answering",
    detail: "A LangGraph graph that understands the question, gathers evidence, answers in one streamed model call and checks every number.",
  },
  {
    term: "Storage and search",
    detail: "Postgres with pgvector: documents, facts, passages and vectors in one database, each account kept apart by row-level security.",
  },
  { term: "API and app", detail: "FastAPI, and Next.js 16 with React 19." },
  {
    term: "Scoring",
    detail: `${data.golden_set.questions} questions over ${data.golden_set.documents} documents, scored by rules rather than by a model, after every milestone.`,
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />

      <main className="mx-auto max-w-6xl px-6 pt-28 pb-16">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <Image
            src="/about/liul-teshome.webp"
            alt="Liul Teshome"
            width={144}
            height={144}
            loading="eager"
            className="h-36 w-36 shrink-0 rounded-full border border-rule object-cover"
          />
          <div>
            <h1 className="text-heading font-bold sm:text-display">About DocMind</h1>
            <p className="mt-2 max-w-prose text-title text-graphite">DocMind is built by Liul Teshome.</p>
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Contact">
              <li>
                <a className={linkClass} href="mailto:liuljima1896@gmail.com">
                  <Icon name="mail" size={18} />
                  Email
                </a>
              </li>
              <li>
                <a className={linkClass} href="https://www.linkedin.com/in/liul-j-teshome" target="_blank" rel="noreferrer">
                  <BrandIcon name="linkedin" size={18} />
                  LinkedIn
                </a>
              </li>
              <li>
                <a className={linkClass} href="https://github.com/Heban-7" target="_blank" rel="noreferrer">
                  <BrandIcon name="github" size={18} />
                  GitHub
                </a>
              </li>
            </ul>
          </div>
        </header>

        <section aria-labelledby="why-title" className="mt-16 max-w-prose">
          <h2 id="why-title" className="text-heading font-bold">
            Why it exists
          </h2>
          <p className="mt-3 text-body text-graphite">
            DocMind started with Ethiopian financial documents: bank annual reports, audited statements, scanned filings and Amharic forms. Finding
            one figure in them takes time, and an answer from a chatbot only helps if you can see where its numbers came from.
          </p>
          <p className="mt-3 text-body text-graphite">
            So DocMind has one rule: every figure in an answer is checked against the evidence it cites and boxed on the page that prints it. A reader
            can confirm it in a second, or see that it could not be confirmed.
          </p>
        </section>

        <section aria-labelledby="pipeline-title" id="pipeline" className="mt-16 scroll-mt-24">
          <h2 id="pipeline-title" className="text-heading font-bold">
            How a report is read
          </h2>
          <p className="mt-2 mb-8 max-w-prose text-body text-graphite">
            The line under each step comes from the sample report in the{" "}
            <Link href="/demo" className="font-bold text-ink underline underline-offset-2">
              demo
            </Link>
            .
          </p>
          <ReadingSteps headingId="pipeline-title" />
        </section>

        <section aria-labelledby="stack-title" className="mt-16">
          <h2 id="stack-title" className="text-heading font-bold">
            What it is built with
          </h2>
          <dl className="mt-6 max-w-3xl divide-y divide-rule rounded-md border border-rule bg-sheet">
            {STACK.map((s) => (
              <div key={s.term} className="grid gap-1 p-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                <dt className="font-bold">{s.term}</dt>
                <dd className="text-graphite">{s.detail}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-small text-graphite">
            The code, the scoring and a report for every milestone are{" "}
            <a href="https://github.com/Heban-7/DocMind" className="font-bold text-ink underline underline-offset-2">
              on GitHub
            </a>
            ; the results are on{" "}
            <Link href="/benchmarks" className="font-bold text-ink underline underline-offset-2">
              Benchmarks
            </Link>
            . Questions and ideas are welcome through the{" "}
            <Link href="/contact" className="font-bold text-ink underline underline-offset-2">
              contact page
            </Link>
            .
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
