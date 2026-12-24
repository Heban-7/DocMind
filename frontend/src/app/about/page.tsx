import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import ReadingSteps from "@/components/landing/ReadingSteps";
import { Closing } from "@/components/layout/Footer";
import PageHero from "@/components/layout/PageHero";
import PublicPage from "@/components/layout/PublicPage";
import Turn from "@/components/layout/Turn";
import BrandIcon from "@/components/ui/BrandIcon";
import { ButtonLink } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import data from "@/lib/benchmarks.json";

export const metadata: Metadata = {
  title: "About | DocMind",
  description: "Who builds DocMind, why every figure it cites is boxed on its page, and what it is built with.",
};

const CHANNELS = [
  { href: "mailto:liuljima1896@gmail.com", label: "Email", icon: <Icon name="mail" size={16} /> },
  { href: "https://www.linkedin.com/in/liul-j-teshome", label: "LinkedIn", icon: <BrandIcon name="linkedin" size={16} /> },
  { href: "https://github.com/Heban-7", label: "GitHub", icon: <BrandIcon name="github" size={16} /> },
];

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
    <PublicPage
      closing={
        <Closing title="Want to know more?">
          <ButtonLink href="/contact" size="lg">
            Talk to us
          </ButtonLink>
          <ButtonLink href="https://github.com/Heban-7/DocMind" size="lg" variant="secondary">
            Read the code
          </ButtonLink>
        </Closing>
      }
    >
      <PageHero
        title="About DocMind"
        lead="DocMind turns long financial reports into answers you can check: every figure it gives you is highlighted on the page that prints it."
        aside={
          <div data-edge className="panel flex flex-col gap-6 rounded-xl p-6 sm:flex-row sm:items-center sm:p-8">
            <Image
              src="/about/liul-teshome.webp"
              alt="Liul Teshome"
              width={168}
              height={168}
              loading="eager"
              className="h-36 w-36 shrink-0 rounded-xl object-cover sm:h-42 sm:w-42"
            />
            <div className="min-w-0">
              <p className="font-display text-heading font-semibold">Liul Teshome</p>
              <p className="text-body text-graphite">Builds DocMind</p>
              <ul className="mt-5 flex flex-wrap gap-2" aria-label="Contact">
                {CHANNELS.map((c) => (
                  <li key={c.label}>
                    <a
                      className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-small font-bold hover:bg-well"
                      href={c.href}
                      target={c.href.startsWith("http") ? "_blank" : undefined}
                      rel="noreferrer"
                    >
                      {c.icon}
                      {c.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        }
      />

      <Turn id="why" question="Why did you build this?" title="So you never have to take a number on trust.">
        <div className="mt-6 grid gap-6 text-lead text-graphite md:grid-cols-2 md:gap-12">
          <p>
            DocMind started with Ethiopian financial documents: bank annual reports, audited statements, scanned filings and Amharic forms. Finding
            one figure in them takes time, and an answer from a chatbot only helps if you can see where its numbers came from.
          </p>
          <p>
            So DocMind keeps one rule: every figure in an answer is checked against the evidence it cites and highlighted on the page that prints it.
            A reader can confirm it in a second, or see that it could not be confirmed.
          </p>
        </div>
      </Turn>

      <Turn
        id="pipeline"
        question="How do you read a report?"
        title="In four steps. Each one leaves something you can look at."
        lead={
          <p>
            The line under each step comes from the sample report in the{" "}
            <Link href="/demo" className="font-bold text-brand underline underline-offset-4 hover:no-underline">
              demo
            </Link>
            .
          </p>
        }
      >
        <ReadingSteps headingId="pipeline" />
      </Turn>

      <Turn id="stack" question="What are you built with?" title="Five parts, and all of the code is open.">
        <ul className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {STACK.map((s) => (
            <li key={s.term}>
              <Icon name={s.icon} size={28} className="text-brand" />
              <h3 className="mt-4 font-display text-title font-semibold">{s.term}</h3>
              <p className="mt-2 text-body text-graphite">{s.detail}</p>
            </li>
          ))}
        </ul>
      </Turn>
    </PublicPage>
  );
}
