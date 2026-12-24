"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import styles from "./Landing.module.css";
import { onceSeen } from "./motion";

/** Gold for writing and checking, which make the answer; blue for the work before it. */
const TONES = ["var(--azure)", "var(--azure)", "var(--pale)", "var(--gold)"];

/** The steps of one answer as bars on a shared time line, played at half speed when first seen. */
export default function AnswerTiming({ steps }: { steps: { name: string; seconds: number }[] }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = list.current;
    return el ? onceSeen(el, () => (el.dataset.play = "")) : undefined;
  }, []);

  const total = steps.reduce((sum, s) => sum + s.seconds, 0);
  return (
    <ol ref={list} className={styles.time}>
      {steps.map((s, i) => {
        const before = steps.slice(0, i).reduce((sum, x) => sum + x.seconds, 0);
        const bar = {
          "--from": (before / total) * 100,
          "--part": (s.seconds / total) * 100,
          "--after": `${before * 0.55}s`,
          "--for": `${s.seconds * 0.55}s`,
          "--tone": TONES[i % TONES.length],
        } as CSSProperties;
        return (
          <li key={s.name}>
            <span>{s.name}</span>
            <span>{s.seconds < 0.1 ? s.seconds.toFixed(2) : s.seconds.toFixed(1)} s</span>
            <i aria-hidden="true" style={bar} />
          </li>
        );
      })}
    </ol>
  );
}
