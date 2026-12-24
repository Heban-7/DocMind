"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useId, useRef, useState } from "react";

import { startFigures } from "./drifting-figures";
import styles from "./Landing.module.css";
import { ASK_ID, clamp, GO_HOME, isSmall, prefersReducedMotion, readLift, span } from "./motion";
import ReportPage from "./ReportPage";
import type { SavedAnswer } from "./saved-answers";
import { startSky, type Live } from "./sky-scene";

const PAGE_NUMBERS = [1, 2, 3, 4];

type Stage = "wait" | "read" | "write" | "check" | "done";

interface Turn {
  id: number;
  question: string;
  /** null when none of the saved answers fits the question. */
  answer: SavedAnswer | null;
  stage: Stage;
  /** How many words of the answer are written so far. */
  written: number;
}

/** A word or a mark; `group` numbers the pieces that must stay on one line. */
type Piece = { word: string; group: number } | { mark: number; group: number };

/** "ETB 412,650 thousand[[1]]. It" as words and marks. */
function pieces(marked: string): Piece[] {
  return marked
    .replace(/\s+(?=\[\[)/g, "")
    .split(/\s+/)
    .flatMap((chunk, group) =>
      chunk
        .split(/(\[\[\d+\]\])/)
        .filter(Boolean)
        .map((part) => {
          const m = part.match(/^\[\[(\d+)\]\]$/);
          return m ? { mark: Number(m[1]), group } : { word: part, group };
        }),
    );
}

const plain = (marked: string) => marked.replace(/\s*\[\[\d+\]\]/g, "");

/** The saved answer a typed question means, by the words they share. */
function match(question: string, answers: SavedAnswer[]): SavedAnswer | null {
  const asked = question.trim().toLowerCase();
  let best: SavedAnswer | null = null;
  let most = 0;
  for (const a of answers) {
    const same = asked === a.question.toLowerCase() || asked === a.short.toLowerCase();
    const score = (same ? 9 : 0) + a.words.filter((w) => asked.includes(w)).length;
    if (score > most) {
      most = score;
      best = a;
    }
  }
  return best;
}

/** The four pages, drawn once: what is highlighted changes on the elements themselves. */
const Pages = memo(function Pages() {
  return PAGE_NUMBERS.map((n) => <ReportPage key={n} n={n} />);
});

function Answer({ marked, written, evidence, selected, onSelect }: {
  marked: string;
  written: number;
  evidence: SavedAnswer["evidence"];
  selected: number | null;
  onSelect: (n: number) => void;
}) {
  const groups: Piece[][] = [];
  for (const piece of pieces(marked).slice(0, written)) (groups[piece.group] ??= []).push(piece);
  return (
    <p className={styles.answer}>
      {groups.map((group, g) => (
        <span key={g}>
          <span className={styles.together}>
            {group.map((piece, i) =>
              "mark" in piece ? (
                <button
                  key={i}
                  type="button"
                  className={styles.mark}
                  aria-label={`Evidence ${piece.mark}, page ${evidence[piece.mark - 1].page}`}
                  aria-pressed={selected === piece.mark}
                  onClick={() => onSelect(piece.mark)}
                >
                  {piece.mark}
                </button>
              ) : (
                <span key={i} className={styles.word}>
                  {piece.word}
                </span>
              ),
            )}
          </span>{" "}
        </span>
      ))}
    </p>
  );
}

/** Which model wrote the answers here, and that the app lets you choose. */
function ModelNote({ model }: { model: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  return (
    <div
      className={styles.model}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button ref={button} type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((v) => !v)}>
        <span className="sr-only">Model: </span>Auto
      </button>
      {open && (
        <div id={id} className={styles.modelNote}>
          <p>The answers on this page were written by {model}. In the app you choose the model and see its price before you ask.</p>
          <Link href="/login?mode=register" className={styles.textLink}>
            Create an account
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * The first screen is a question box. Asking turns the screen into the
 * conversation: the answer is written on the left, and the page that prints
 * each figure opens on the right with a line drawn to the exact cell.
 */
export default function Opening({ answers }: { answers: SavedAnswer[] }) {
  const [turn, setTurn] = useState<Turn | null>(null);
  const [selected, setSelected] = useState<{ n: number; quick: boolean } | null>(null);
  const [wire, setWire] = useState<{ id: string; d: string; x: number; y: number } | null>(null);
  const [question, setQuestion] = useState("");

  const hero = useRef<HTMLElement>(null);
  const opening = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const figures = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const talk = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const reel = useRef<HTMLDivElement>(null);
  /** The question the box is suggesting, asked when it is sent empty. */
  const suggested = useRef(0);
  const run = useRef(0);
  /** Asking adds one step to the browser's history, so Back returns to the first screen. */
  const stepped = useRef(false);
  const live = useRef<Live>({ lift: 0, target: 0, energy: 0, pointer: [0.5, 0.4] });

  const chat = turn !== null;
  const evidence = turn?.answer && selected ? turn.answer.evidence[selected.n - 1] : null;

  // the sky, the drifting figures, and the words that fade as the page scrolls
  useEffect(() => {
    const box = hero.current;
    if (!box || !sky.current || !figures.current) return;
    const now = live.current;
    const still = prefersReducedMotion();
    const onScroll = () => {
      now.lift = readLift();
      opening.current?.style.setProperty("--fade", (1 - span(now.lift, 0.06, 0.5)).toFixed(3));
    };
    const onPointer = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      now.pointer = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };
    onScroll();
    const stopSky = startSky(sky.current, now, still);
    if (stopSky) box.dataset.sky = "";
    const stopFigures = startFigures(figures.current, now, still);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      stopSky?.();
      stopFigures();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  // the box types the saved questions, one after another, until one is asked
  useEffect(() => {
    const field = input.current;
    if (!field) return;
    if (chat) {
      field.placeholder = "Ask a follow-up";
      return;
    }
    if (prefersReducedMotion()) {
      field.placeholder = answers[0].question;
      return;
    }
    let timer = 0;
    const type = (k: number, n: number) => {
      const text = answers[k].question;
      suggested.current = k;
      field.placeholder = text.slice(0, n);
      timer = n < text.length ? window.setTimeout(type, 34, k, n + 1) : window.setTimeout(type, 2600, (k + 1) % answers.length, 1);
    };
    type(0, 1);
    return () => window.clearTimeout(timer);
  }, [chat, answers]);

  /** Back to the first screen, as it was before anything was asked. */
  const clear = useCallback(() => {
    run.current++; // an answer still being written stops
    live.current.target = 0;
    setTurn(null);
    setSelected(null);
    setWire(null);
    setQuestion("");
  }, []);

  /** Ends the conversation; the step it added to the history goes too, and Back is what clears the screen. */
  const leave = useCallback(() => {
    if (stepped.current) window.history.back();
    else clear();
  }, [clear]);

  // the logo and Home (in the header) and the browser's Back lead here
  useEffect(() => {
    const onHome = () => {
      leave();
      window.scrollTo({ top: 0 });
    };
    const onBack = () => {
      stepped.current = false;
      clear();
    };
    window.addEventListener(GO_HOME, onHome);
    window.addEventListener("popstate", onBack);
    return () => {
      window.removeEventListener(GO_HOME, onHome);
      window.removeEventListener("popstate", onBack);
    };
  }, [clear, leave]);

  // leaving the page stops an answer that is still being written
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );

  /** The line from the selected mark to its cell, in the hero's own coordinates. */
  const drawWire = useCallback((id: string, cell: HTMLElement) => {
    const from = talk.current?.querySelector<HTMLElement>(`[aria-pressed="true"]`);
    if (!from || !hero.current || !view.current || isSmall()) return;
    const o = hero.current.getBoundingClientRect();
    const a = from.getBoundingClientRect();
    const z = cell.getBoundingClientRect();
    const v = view.current.getBoundingClientRect();
    const x1 = a.left + a.width / 2 - o.left;
    const y1 = a.bottom - o.top + 2;
    const xm = v.left - o.left + v.width * 0.09;
    const x2 = z.right - o.left;
    const y2 = z.bottom - o.top - 1;
    const bend = Math.max(50, (xm - x1) * 0.5);
    setWire({ id, d: `M${x1} ${y1}C${x1} ${y1 + 34} ${xm - bend} ${y2} ${xm} ${y2}L${x2} ${y2}`, x: x2, y: y2 });
  }, []);

  // bring the selected evidence to the middle of the report, then sweep the highlighter over it
  useEffect(() => {
    const strip = reel.current;
    const frame = view.current;
    if (!strip || !frame || !evidence || !selected || !turn) return;
    const cells = evidence.cells
      .map((c) => strip.querySelector<HTMLElement>(`[data-cell="${evidence.page}.${c}"]`))
      .filter((el): el is HTMLElement => el !== null);
    if (!cells.length) return;
    let y = 0;
    for (let el: HTMLElement | null = cells[0]; el && el !== strip; el = el.offsetParent as HTMLElement | null) y += el.offsetTop;
    const most = strip.offsetHeight - frame.clientHeight;
    strip.style.transform = `translateY(${-clamp(y - frame.clientHeight * 0.42, -28, most)}px)`;
    const id = `${turn.id}-${selected.n}`;
    const timer = window.setTimeout(
      () => {
        cells.forEach((c) => c.toggleAttribute("data-hit", true));
        drawWire(id, cells[0]);
      },
      prefersReducedMotion() ? 50 : selected.quick ? 250 : 1000,
    );
    // the line keeps hold of both ends while the report settles and the conversation is scrolled
    const list = talk.current;
    const follow = () => {
      if (cells[0].hasAttribute("data-hit")) drawWire(id, cells[0]);
    };
    list?.addEventListener("scroll", follow, { passive: true });
    strip.addEventListener("transitionend", follow);
    return () => {
      window.clearTimeout(timer);
      list?.removeEventListener("scroll", follow);
      strip.removeEventListener("transitionend", follow);
      cells.forEach((c) => c.toggleAttribute("data-hit", false));
    };
    // turn changes with every word; only its id matters here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evidence, selected, turn?.id, drawWire]);

  // a new window size moves the cell: measure again once it settles
  useEffect(() => {
    let timer = 0;
    const onResize = () => {
      setWire(null);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setSelected((s) => s && { ...s, quick: true }), 300);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const select = (n: number) => {
    setWire(null);
    setSelected({ n, quick: false });
  };

  const ask = async (text: string) => {
    const id = ++run.current;
    const still = prefersReducedMotion();
    const first = turn === null;
    const answer = match(text, answers);
    const pause = (ms: number) => new Promise((done) => setTimeout(done, still ? 0 : ms));
    const update = (change: Partial<Turn>) => setTurn((t) => (t?.id === id ? { ...t, ...change } : t));

    setQuestion("");
    setWire(null);
    setSelected(null);
    setTurn({ id, question: text, answer, stage: "wait", written: 0 });
    if (reel.current) reel.current.style.transform = "";
    if (!stepped.current) {
      stepped.current = true;
      window.history.pushState(null, "");
    }
    if (isSmall()) input.current?.blur(); // put the phone's keyboard away
    talk.current?.scrollTo({ top: 0 });
    if (!answer) return;

    live.current.target = 1;
    await pause(first ? 900 : 200);
    if (run.current !== id) return;
    update({ stage: "read" });
    await pause(900);
    if (run.current !== id) return;
    const count = pieces(answer.marked).length;
    for (let n = still ? count : 1; n <= count; n++) {
      update({ stage: "write", written: n });
      await pause(46);
      if (run.current !== id) return;
    }
    update({ stage: "check" });
    await pause(700);
    if (run.current !== id) return;
    live.current.target = 0;
    update({ stage: "done" });
    setSelected({ n: 1, quick: false });
  };

  /** Asks from a button that disappears, so the keyboard's place moves to the conversation. */
  const askFromButton = (text: string) => {
    void ask(text);
    talk.current?.focus({ preventScroll: true });
  };

  const startOver = () => {
    leave();
    if (!isSmall()) input.current?.focus({ preventScroll: true });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = question.trim();
    if (text) void ask(text);
    else if (!chat) void ask(answers[suggested.current].question);
    else input.current?.focus();
  };

  const answer = turn?.answer ?? null;
  const stageText = !turn || !answer
    ? ""
    : {
        wait: "",
        read: `Reading ${PAGE_NUMBERS.length} pages`,
        write: "Writing from the evidence",
        check: "Looking up each number",
        done: `${answer.evidence.length === 1 ? "The figure matches its page" : "Every figure matches its page"}. ${answer.seconds.toFixed(1)} s, $${answer.cost.toFixed(4)}.`,
      }[turn.stage];

  return (
    <section ref={hero} className={styles.hero} aria-label="Ask DocMind" data-chat={chat || undefined}>
      <canvas ref={sky} className={styles.sky} aria-hidden="true" />
      <canvas ref={figures} className={styles.figures} aria-hidden="true" />

      <div ref={opening} className={styles.open}>
        <h1>
          Hand over the report.
          <br />
          Ask what you want to know.
        </h1>
        <p>DocMind answers from the pages themselves and shows you the exact cell behind every figure.</p>
      </div>

      <div ref={talk} className={styles.talk} tabIndex={-1} role="group" aria-label="Conversation">
        {turn && (
          <>
            <p key={turn.id} className={styles.you}>
              {turn.question}
            </p>
            {answer ? (
              <>
                <p className={styles.stage} data-done={turn.stage === "done" || undefined}>
                  {stageText && (
                    <>
                      <i aria-hidden="true" />
                      {stageText}
                    </>
                  )}
                </p>
                <Answer
                  key={`answer-${turn.id}`}
                  marked={answer.marked}
                  written={turn.written}
                  evidence={answer.evidence}
                  selected={selected?.n ?? null}
                  onSelect={select}
                />
              </>
            ) : (
              <div className={styles.answer}>
                <p>
                  This page only holds {answers.length} saved answers about a sample report. With an account you can ask DocMind anything about your
                  own.
                </p>
                <Link href="/login?mode=register" className={styles.textLink}>
                  Create an account
                </Link>
              </div>
            )}
            {(turn.stage === "done" || !answer) && (
              <>
                <div className={styles.chips}>
                  {answers
                    .filter((a) => a !== answer)
                    .map((a) => (
                      <button key={a.question} type="button" onClick={() => askFromButton(a.question)}>
                        {a.short}
                      </button>
                    ))}
                </div>
                <button type="button" className={styles.again} onClick={startOver}>
                  Start over
                </button>
              </>
            )}
          </>
        )}
      </div>
      {/* read out once per step, not word by word */}
      <p role="status" className="sr-only">
        {turn?.stage === "done" && answer ? `${plain(answer.marked)} ${stageText}` : stageText}
      </p>

      <div ref={view} className={styles.view} role="group" aria-label="The report">
        <div ref={reel} className={styles.reel}>
          <Pages />
        </div>
        <div className={styles.rail} aria-hidden="true">
          {PAGE_NUMBERS.map((n) => (
            <b key={n} data-on={evidence?.page === n || undefined}>
              {n}
            </b>
          ))}
        </div>
      </div>

      <form id={ASK_ID} className={styles.compose} onSubmit={submit}>
        <div className={styles.box}>
          <label htmlFor="question" className="sr-only">
            Your question
          </label>
          <input id="question" ref={input} value={question} onChange={(e) => setQuestion(e.target.value)} autoComplete="off" maxLength={300} />
          <div className={styles.tools}>
            <span className={styles.file}>
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="#f8dfa4" strokeWidth="1.6">
                <rect x="4" y="2" width="14" height="18" rx="3" />
                <path d="M7.5 8h7M7.5 11.5h7M7.5 15h4" strokeLinecap="round" />
              </svg>
              Abay annual report 2025
            </span>
            <ModelNote model={answers[0].model} />
            <button type="submit" className={styles.send} aria-label="Ask">
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" />
              </svg>
            </button>
          </div>
        </div>
        <div className={styles.chips}>
          {answers.map((a) => (
            <button key={a.question} type="button" onClick={() => askFromButton(a.question)}>
              {a.short}
            </button>
          ))}
        </div>
      </form>

      <svg className={styles.wire} aria-hidden="true">
        {wire && (
          <g key={wire.id}>
            <path d={wire.d} pathLength={1} />
            <circle cx={wire.x} cy={wire.y} r={4.5} />
          </g>
        )}
      </svg>
    </section>
  );
}
