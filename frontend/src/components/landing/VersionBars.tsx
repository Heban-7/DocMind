"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import styles from "./Landing.module.css";
import { clamp, ease, lerp, onceSeen, onPointerMoved, prefersReducedMotion } from "./motion";

export interface Version {
  id: string;
  name: string;
  /** Share of the test questions answered right, in percent. */
  right: number;
}

/** Every version's score as a bar; choosing one counts the big number to it. */
export default function VersionBars({ versions }: { versions: Version[] }) {
  const last = versions.length - 1;
  const [chosen, setChosen] = useState(last);
  const [value, setValue] = useState(versions[last].right);
  const bars = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  /** What the number shows right now, for the next count to start from. */
  const showing = useRef(versions[last].right);
  const touched = useRef(false);

  const choose = (i: number) => {
    touched.current = true;
    setChosen(i);
  };

  // count from what is shown to the chosen score
  useEffect(() => {
    const to = versions[chosen].right;
    const from = showing.current;
    if (from === to) return;
    const start = performance.now();
    const length = prefersReducedMotion() ? 0 : 700;
    let frame = 0;
    const tick = (now: number) => {
      const t = length ? clamp((now - start) / length) : 1;
      showing.current = t < 1 ? lerp(from, to, ease(t)) : to;
      setValue(showing.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [chosen, versions]);

  // the first time it is seen, climb from the first version to the current one
  useEffect(() => {
    if (!bars.current || prefersReducedMotion()) return;
    let frame = 0;
    const stop = onceSeen(bars.current, () => {
      if (touched.current) return;
      setChosen(0);
      showing.current = versions[0].right;
      setValue(versions[0].right);
      frame = requestAnimationFrame(() => {
        if (!touched.current) setChosen(last);
      });
    });
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [versions, last]);

  useEffect(() => {
    const stops = buttons.current.map((el, i) => (el ? onPointerMoved(el, () => choose(i)) : undefined));
    return () => stops.forEach((stop) => stop?.());
  }, []);

  return (
    <div className={styles.versions} data-edge>
      <p className="sr-only">
        {versions[chosen].name}: {versions[chosen].right}% right
      </p>
      <div aria-hidden="true">
        <div className={styles.count}>
          {[...value.toFixed(1)].map((d, i) => (
            <i key={i} data-point={d === "." || undefined}>
              {d}
            </i>
          ))}
          <i data-unit="">%</i>
        </div>
        <div className={styles.versionName}>{versions[chosen].name}</div>
      </div>
      <div ref={bars} className={styles.bars}>
        {versions.map((v, i) => (
          <button
            key={v.id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            aria-label={`${v.name}: ${v.right}% right`}
            aria-pressed={chosen === i}
            onClick={() => choose(i)}
            onFocus={() => choose(i)}
          >
            <i style={{ "--value": v.right } as CSSProperties} />
          </button>
        ))}
      </div>
    </div>
  );
}
