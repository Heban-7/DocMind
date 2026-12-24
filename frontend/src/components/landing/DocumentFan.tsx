"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import styles from "./Landing.module.css";
import { onPointerMoved } from "./motion";

const Line = ({ width }: { width?: string }) => <span className={styles.line} style={width ? { width } : undefined} />;

const KINDS: { title: string; text: string; card: ReactNode }[] = [
  {
    title: "Annual reports, hundreds of pages long.",
    text: "Statements, notes and the chair's letter, with every table kept as a table.",
    card: (
      <>
        <span className={styles.band} />
        <b>Annual report 2025</b>
        <Line />
        <Line />
        <Line width="60%" />
      </>
    ),
  },
  {
    title: "Audited statements, line by line.",
    text: "Each line keeps its period, its sign and its scale, so a loss in brackets never turns into a gain.",
    card: (
      <>
        <b>Statement of profit or loss</b>
        <span>
          Revenue
          <br />
          412,650
        </span>
        <span>
          Cost of sales
          <br />
          (268,220)
        </span>
        <span>
          Gross profit
          <br />
          144,430
        </span>
      </>
    ),
  },
  {
    title: "Scans, even crooked ones.",
    text: "Pages without text are read with OCR, or by a vision model when OCR struggles. Every page gets a confidence score.",
    card: (
      <span className={styles.scan}>
        <b>Scanned filing</b>
        <Line />
        <Line />
        <Line />
        <Line width="70%" />
        <Line />
        <Line width="40%" />
      </span>
    ),
  },
  {
    title: "Amharic and English on one page.",
    text: "Both languages are read as written, side by side.",
    card: (
      <>
        <b lang="am">ዓመታዊ ሪፖርት</b>
        <span>Annual report</span>
        <span lang="am" className={styles.marked}>
          ገቢ 412,650
        </span>
        <Line />
        <Line width="70%" />
      </>
    ),
  },
];

/** Four kinds of document, held like a hand of cards: the one you touch comes up and says what it is. */
export default function DocumentFan() {
  const [shown, setShown] = useState(0);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const stops = cards.current.map((el, i) => (el ? onPointerMoved(el, () => setShown(i)) : undefined));
    return () => stops.forEach((stop) => stop?.());
  }, []);

  return (
    <div className={styles.say}>
      <div className={styles.fan}>
        {KINDS.map((k, i) => (
          <button
            key={k.title}
            ref={(el) => {
              cards.current[i] = el;
            }}
            type="button"
            style={{ "--i": i } as CSSProperties}
            aria-pressed={shown === i}
            onClick={() => setShown(i)}
            onFocus={() => setShown(i)}
          >
            <span className="sr-only">{k.title}</span>
            <span aria-hidden="true" className="contents">
              {k.card}
            </span>
          </button>
        ))}
      </div>
      <div className={styles.kinds}>
        {KINDS.map((k, i) => (
          <div key={k.title} data-on={shown === i || undefined}>
            <h2>{k.title}</h2>
            <p>{k.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
