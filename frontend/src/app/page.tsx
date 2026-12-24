import Link from "next/link";

import AnswerTiming from "@/components/landing/AnswerTiming";
import DocumentFan from "@/components/landing/DocumentFan";
import { landingFonts } from "@/components/landing/fonts";
import GoldEdge from "@/components/landing/GoldEdge";
import styles from "@/components/landing/Landing.module.css";
import Opening from "@/components/landing/Opening";
import Refinery from "@/components/landing/Refinery";
import { ANSWERS, FIRST_STAGES } from "@/components/landing/saved-answers";
import VersionBars, { type Version } from "@/components/landing/VersionBars";
import Navbar from "@/components/layout/Navbar";
import data from "@/lib/benchmarks.json";

const REPO = "https://github.com/Heban-7/DocMind";

/** What each milestone changed, in plain words; a new one shows its own description until it has a line here. */
const PLAIN_NAMES: Record<string, string> = {
  V1: "The first version",
  M3: "A proper database",
  M5: "Figures stored with sign and scale",
  M6: "Better search over each report",
  M7: "Every number checked",
  M9: "Boxes on the exact cell",
};

const VERSIONS: Version[] = (data.milestones as { milestone: string; change: string; correct_pct?: number | null }[]).flatMap((m) =>
  typeof m.correct_pct === "number" ? [{ id: m.milestone, name: PLAIN_NAMES[m.milestone] ?? m.change, right: m.correct_pct }] : [],
);
const FIRST = VERSIONS[0];
const NOW = VERSIONS[VERSIONS.length - 1];

const STEPS = [
  { name: "Understand the question", seconds: FIRST_STAGES.understand },
  { name: "Find the pages", seconds: FIRST_STAGES.retrieve },
  { name: "Write the answer", seconds: FIRST_STAGES.answer },
  { name: "Check every number", seconds: FIRST_STAGES.check },
];

const KEEP = [
  { title: "One account, one library", text: "The database itself keeps each account's reports apart." },
  { title: "Your choice of model", text: "OpenAI, Gemini, Groq or OpenRouter, with the price shown before you ask." },
  { title: "Open source", text: "Read every line, the scoring included." },
];

/**
 * The homepage is a conversation: a question box, then a visitor's own
 * questions about DocMind, each with its answer.
 */
export default function LandingPage() {
  return (
    <div className={`dawn ${styles.page} ${landingFonts}`}>
      <Navbar />
      <main className={styles.main}>
        <Opening answers={ANSWERS} />
        <Refinery />

        <div className={styles.lower}>
          <div className={styles.thread}>
            <section className={styles.turn} aria-labelledby="ask-wait">
              <p id="ask-wait" className={styles.you}>
                What happens while I wait?
              </p>
              <div className={styles.say}>
                <div>
                  <h2>Four steps, and the last one is a check.</h2>
                  <p>
                    That first answer took {`${ANSWERS[0].seconds.toFixed(1)} seconds`}. The bars show where the time went. Before you see a sentence,
                    each number in it is looked up on the page it cites. A sentence whose number isn&apos;t there is removed.
                  </p>
                </div>
                <AnswerTiming steps={STEPS} />
              </div>
            </section>

            <section className={styles.turn} aria-labelledby="ask-kinds">
              <p id="ask-kinds" className={styles.you}>
                What can I give you to read?
              </p>
              <DocumentFan />
            </section>

            <section className={styles.turn} aria-labelledby="ask-results">
              <p id="ask-results" className={styles.you}>
                How often are you right?
              </p>
              <div className={styles.say}>
                <div>
                  <h2>
                    On {data.golden_set.questions} test questions, {NOW.right}% of the time. It started at {FIRST.right}%.
                  </h2>
                  <p>
                    Every version answers the same questions about {data.golden_set.documents} Ethiopian reports,{" "}
                    {data.golden_set.pages.toLocaleString("en-US")} pages in all. No model marks the answers. Choose a bar to go back in time.
                  </p>
                  <Link href="/benchmarks" className={styles.textLink}>
                    See every test result
                  </Link>
                </div>
                <VersionBars versions={VERSIONS} />
              </div>
            </section>

            <section className={styles.turn} aria-labelledby="ask-files">
              <p id="ask-files" className={styles.you}>
                Where do my files go?
              </p>
              <div className={styles.say}>
                <div>
                  <h2>Nowhere you didn&apos;t put them.</h2>
                  <p>
                    Run DocMind on your own server and the files and database stay there. Only your question and the evidence it needs go to the model
                    you pick.
                  </p>
                </div>
                <ul className={styles.keep}>
                  {KEEP.map((k) => (
                    <li key={k.title} data-edge>
                      <b>{k.title}</b>
                      {k.text}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          <section className={styles.end} aria-labelledby="end-title">
            <h2 id="end-title">Your turn to ask.</h2>
            <div className={styles.actions}>
              <Link href="/demo">Try the live demo</Link>
              <Link href="/login?mode=register">Create an account</Link>
            </div>
            <div className={styles.footer}>
              <nav aria-label="Footer">
                <Link href="/demo">Demo</Link>
                <Link href="/benchmarks">Benchmarks</Link>
                <Link href="/about">About</Link>
                <Link href="/contact">Contact</Link>
                <a href={REPO}>GitHub</a>
              </nav>
              <p>The report shown here is a made-up sample. © 2026 Linnet AI Solutions.</p>
            </div>
          </section>
        </div>
      </main>
      <GoldEdge />
    </div>
  );
}
