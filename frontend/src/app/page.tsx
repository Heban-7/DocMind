import Image from "next/image";
import Link from "next/link";

import DocTypes from "@/components/landing/DocTypes";
import HeroWindow from "@/components/landing/HeroWindow";
import ProgressChart from "@/components/landing/ProgressChart";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import BrandIcon from "@/components/ui/BrandIcon";
import { ButtonLink } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import data from "@/lib/benchmarks.json";

const REPO = "https://github.com/Heban-7/DocMind";

type Milestone = (typeof data.milestones)[number] & Record<string, unknown>;
const now = (data.milestones as Milestone[]).filter((m) => typeof m.correct_pct === "number").at(-1)!;

const FEATURES = [
  {
    title: "Ask the way you would ask a colleague",
    text: "Type a question about revenue, a loan book or a tax note. DocMind answers in a sentence or two and numbers every figure it used, so you know exactly what to check.",
    points: ["Answers stream in as they are written", "Ask about one report or your whole library", "Pick the model, and see what each answer cost"],
    image: "/landing/feature-chat.webp",
    alt: "The DocMind chat: an answer about revenue, with evidence 2 open beside it and the cell boxed on page 2",
  },
  {
    title: "Every figure opens on its page",
    text: "Choose a number and the page opens beside the answer with the cell or paragraph highlighted, and a line saying whether the figure matched what the page prints.",
    points: ["The exact cell, with its row label", "Numbers that do not match are removed", "Works on scans as well as digital PDFs"],
    image: "/landing/feature-evidence.webp",
    alt: "A page of the sample report with the revenue cell highlighted and marked 2",
  },
  {
    title: "Tables become data you can review",
    text: "Revenue, profit, total assets and the other headline fields are pulled out of each report with their period and scale, and anything DocMind was unsure of waits for your review.",
    points: ["Each field boxed on the page it came from", "Low-confidence values sent to review", "See how every page was read"],
    image: "/landing/feature-fields.webp",
    alt: "The fields read from the sample report: revenue, profit and total assets for 2025 and 2024",
  },
];

const STEPS = [
  { icon: "upload_file", title: "Upload a report", text: "A PDF of any length: digital, scanned, or both." },
  { icon: "layers", title: "Every page is read", text: "Text layer, layout model, OCR or vision, whichever reads the page best." },
  { icon: "chat", title: "Ask anything", text: "Plain questions, answered from the report's own tables and text." },
  { icon: "verified", title: "Each number is checked", text: "Matched against its page and highlighted there before you see it." },
];

const TRUST = [
  {
    icon: "verified_user",
    title: "Your documents stay yours",
    text: "Each account sees only its own reports and chats; the database itself enforces it, not just the app.",
  },
  {
    icon: "database",
    title: "Run it on your own server",
    text: "The files and the database stay where you put them. Only a question and the evidence it needs go to the model you choose.",
  },
  {
    icon: "code",
    title: "Open source",
    text: "Read every line, the scoring included, and every milestone report on GitHub.",
  },
];

const GLOW = {
  backgroundImage:
    "radial-gradient(60rem 34rem at 78% 8%, rgb(59 75 219 / 0.5), transparent 65%), radial-gradient(36rem 24rem at 5% 95%, rgb(245 197 24 / 0.10), transparent 60%)",
};

export default function LandingPage() {
  return (
    <>
      <Navbar />

      <main className="w-full">
        {/* the hero: the headline, then the product itself */}
        <section aria-labelledby="hero-title" className="night pt-16" style={GLOW}>
          <div className="mx-auto max-w-page px-4 pt-14 sm:px-6 lg:pt-20">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
              <h1 id="hero-title" className="font-display text-hero font-bold tracking-tight text-on-night lg:col-span-7">
                Every number, traced to the page it came from
              </h1>
              <div className="lg:col-span-5">
                <p className="text-lead text-on-night-muted">
                  DocMind reads annual reports, audited statements and scanned filings. Ask a question in plain language and get an answer whose every
                  figure is highlighted where the report prints it.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <ButtonLink href="/demo" size="lg" className="rounded-full!">
                    Try the live demo
                  </ButtonLink>
                  <ButtonLink href="/login?mode=register" size="lg" variant="night" className="rounded-full!">
                    Create an account
                  </ButtonLink>
                </div>
                <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-small text-on-night-muted">
                  {["No sign-up for the demo", "Open source", "Runs on your own server"].map((t) => (
                    <li key={t} className="flex items-center gap-1.5">
                      <Icon name="check_circle" size={16} className="text-night-brand" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <figure aria-labelledby="hero-caption" className="relative z-10 mt-14 -mb-40 sm:-mb-52 lg:mt-16">
              <HeroWindow />
              <figcaption id="hero-caption" className="mt-3 text-center text-caption text-graphite">
                A real answer about a fictional company&apos;s report, saved from the demo. Choose a number to see its evidence.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* the documents it reads */}
        <section aria-labelledby="docs-title" className="bg-paper pt-56 pb-20 sm:pt-72">
          <div className="mx-auto max-w-page px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 id="docs-title" className="font-display text-display font-bold text-ink">
                Made for the reports finance teams actually receive
              </h2>
              <p className="mt-3 text-lead text-graphite">
                Long, dense, often scanned, sometimes in two languages. DocMind started with Ethiopian banks&apos; and companies&apos; filings, where
                all four are common.
              </p>
            </div>
            <div className="mt-12">
              <DocTypes />
            </div>
          </div>
        </section>

        {/* what it does, shown in the app */}
        <section aria-labelledby="features-title" className="bg-sheet py-20 lg:py-28">
          <div className="mx-auto max-w-page px-4 sm:px-6">
            <h2 id="features-title" className="sr-only">
              What DocMind does
            </h2>
            <div className="space-y-20 lg:space-y-28">
              {FEATURES.map((f, i) => (
                <div key={f.title} className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
                  <div className={`lg:col-span-5 ${i % 2 ? "lg:order-2" : ""}`}>
                    <h3 className="font-display text-heading font-bold text-ink sm:text-display">{f.title}</h3>
                    <p className="mt-4 text-lead text-graphite">{f.text}</p>
                    <ul className="mt-6 space-y-2.5">
                      {f.points.map((p) => (
                        <li key={p} className="flex items-start gap-2.5 text-body text-ink">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-wash text-brand">
                            <Icon name="check" size={14} />
                          </span>
                          {p}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className={`lg:col-span-7 ${i % 2 ? "lg:order-1" : ""}`}>
                    <div className="rounded-xl bg-brand-wash p-3 sm:p-5">
                      <Image
                        src={f.image}
                        alt={f.alt}
                        width={1600}
                        height={1000}
                        sizes="(min-width: 1216px) 44rem, (min-width: 1024px) 58vw, 100vw"
                        className="block h-auto w-full rounded-lg border border-rule shadow-lift"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* how it works */}
        <section aria-labelledby="how-title" id="how-it-works" className="scroll-mt-16 bg-paper py-20">
          <div className="mx-auto max-w-page px-4 sm:px-6">
            <h2 id="how-title" className="max-w-2xl font-display text-display font-bold text-ink">
              From upload to a checked answer
            </h2>
            <ol className="relative mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              <span aria-hidden="true" className="absolute top-6 right-[12%] left-[12%] hidden border-t-2 border-dashed border-line/50 lg:block" />
              {STEPS.map((s, i) => (
                <li key={s.title} className="relative">
                  <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-brand text-on-brand ring-8 ring-paper">
                    <Icon name={s.icon} size={22} />
                  </span>
                  <h3 className="mt-5 text-title font-bold text-ink">
                    <span className="sr-only">Step {i + 1}: </span>
                    {s.title}
                  </h3>
                  <p className="mt-1.5 text-body text-graphite">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* results */}
        <section aria-labelledby="results-title" className="night py-20 lg:py-24">
          <div className="mx-auto grid max-w-page items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 id="results-title" className="font-display text-display font-bold text-on-night">
                Measured, not promised
              </h2>
              <p className="mt-4 text-lead text-on-night-muted">
                Every version is scored on the same {data.golden_set.questions} questions about {data.golden_set.documents} Ethiopian reports. No
                model judges the answers, so every pass and fail can be traced to a page.
              </p>
              <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-night-rule pt-6">
                <div className="flex flex-col">
                  <dt className="text-small text-on-night-muted">Citation box on the printed figure</dt>
                  <dd className="order-first font-display text-heading font-bold text-on-night">{String(now.box_on_figure_pct)}%</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-small text-on-night-muted">To the first words of an answer</dt>
                  <dd className="order-first font-display text-heading font-bold text-on-night">{Number(now.first_token_p50_s).toFixed(1)} s</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-small text-on-night-muted">Pages lost without a warning</dt>
                  <dd className="order-first font-display text-heading font-bold text-on-night">{String(now.pages_silently_missing)}</dd>
                </div>
              </dl>
              <Link
                href="/benchmarks"
                className="mt-8 inline-flex items-center gap-1.5 font-bold text-night-brand underline-offset-4 hover:underline"
              >
                See every milestone
                <Icon name="arrow_forward" size={18} />
              </Link>
            </div>
            <div className="lg:col-span-7">
              <ProgressChart />
            </div>
          </div>
        </section>

        {/* trust */}
        <section aria-labelledby="trust-title" className="bg-paper py-20">
          <div className="mx-auto max-w-page px-4 sm:px-6">
            <h2 id="trust-title" className="max-w-2xl font-display text-display font-bold text-ink">
              Built to be trusted with financial documents
            </h2>
            <ul className="mt-12 grid gap-10 md:grid-cols-3">
              {TRUST.map((t) => (
                <li key={t.title}>
                  <span className="flex h-11 w-11 items-center justify-center rounded-md bg-brand-wash text-brand">
                    <Icon name={t.icon} size={22} />
                  </span>
                  <h3 className="mt-4 text-title font-bold text-ink">{t.title}</h3>
                  <p className="mt-1.5 text-body text-graphite">{t.text}</p>
                </li>
              ))}
            </ul>
            <a href={REPO} className="mt-10 inline-flex items-center gap-2 font-bold text-brand underline-offset-4 hover:underline">
              <BrandIcon name="github" size={18} />
              DocMind on GitHub
            </a>
          </div>
        </section>

        {/* the last ask */}
        <section aria-labelledby="cta-title" className="bg-paper pb-24">
          <div className="mx-auto max-w-page px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-xl bg-brand px-6 py-14 text-center sm:px-12">
              <h2 id="cta-title" className="font-display text-display font-bold text-on-brand">
                Try it on a real report
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-lead text-on-brand/85">
                Open the demo to see saved answers with their evidence, or create an account and upload your own PDF.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href="/demo" className="inline-flex h-12 items-center rounded-full bg-white px-6 font-bold text-night hover:bg-brand-wash">
                  Try the live demo
                </Link>
                <Link
                  href="/login?mode=register"
                  className="inline-flex h-12 items-center rounded-full border border-on-brand/50 px-6 font-bold text-on-brand hover:bg-on-brand/10"
                >
                  Create an account
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
