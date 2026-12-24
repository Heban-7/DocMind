"use client";

import { useEffect, useRef, useState } from "react";

import styles from "./Landing.module.css";
import { ASK_ID, clamp, ease, prefersReducedMotion, REFINERY_ID, span } from "./motion";
import type { Scene } from "./refinery-scene";

/** When each caption fades in and out, as a share of the way through the scene. */
const WINDOWS = [
  [0.06, 0.13, 0.36, 0.43],
  [0.44, 0.51, 0.59, 0.65],
  [0.66, 0.72, 0.8, 0.85],
  [0.86, 0.92, 2, 3],
];

/**
 * What happens to a report, as a 3D scene the scroll moves through: loose blue
 * pages go into the ring and come out in order, their figures marked in gold.
 * It waits under the first screen and rises as that one lifts away. The 3D code
 * loads after the page has, so opening the page stays quick.
 */
export default function Refinery() {
  const ride = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const readout = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  // without WebGL the captions still tell the story, but there is nothing to feed
  const [works, setWorks] = useState(true);

  useEffect(() => {
    const track = ride.current;
    if (!track || !canvas.current || !readout.current) return;
    const surface = canvas.current;
    const label = readout.current;
    const captions = track.querySelectorAll<HTMLElement>("[data-caption]");
    const still = prefersReducedMotion();
    /** Where the scroll says the scene should be, and where it is: it eases after the scroll. */
    let goal = 0;
    let at = 0;
    let last = 0;
    let frame = 0;
    let timer = 0;
    let stopped = false;
    const shown = [0, 0, 0, 0];

    const read = () => {
      const r = track.getBoundingClientRect();
      goal = clamp(-r.top / (r.height - window.innerHeight));
    };

    const caption = (el: HTMLElement, i: number, dt: number) => {
      const [inFrom, inTo, outFrom, outTo] = WINDOWS[i];
      let below = 0; // the first caption stays clear of the question box as that scrolls away
      let want = 1 - ease(span(at, outFrom, outTo));
      if (i === 0) {
        const ask = document.getElementById(ASK_ID)?.getBoundingClientRect().bottom ?? 0;
        below = Math.max(0, ask + window.innerHeight * 0.05 - el.offsetTop);
        want *= 1 - ease(span(below / window.innerHeight, 0.16, 0.46));
      } else {
        want *= ease(span(at, inFrom, inTo));
      }
      // even a fast scroll fades the words gently
      const o = (shown[i] = still ? want : shown[i] + (want - shown[i]) * (1 - Math.exp(-dt * 6)));
      const shift = i === 0 ? below - (at > outFrom ? (1 - o) * 54 : 0) : (at < inTo ? 1 - o : o - 1) * 54;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o < 0.02 ? "hidden" : "visible";
      el.style.transform = `translateY(${shift.toFixed(1)}px)`;
    };

    const step = (ms: number) => {
      const dt = Math.min(0.05, (ms - last) / 1000 || 0);
      last = ms;
      at = still ? goal : at + (goal - at) * (1 - Math.exp(-dt * 4.2));
      const r = track.getBoundingClientRect();
      if (r.top >= window.innerHeight || r.bottom <= 0) return;
      captions.forEach((el, i) => caption(el, i, dt));
      if (r.top < -1) scene.current?.frame(dt, at);
    };
    const loop = (ms: number) => {
      step(ms);
      frame = requestAnimationFrame(loop);
    };
    const onScroll = () => {
      read();
      if (still) step(0);
    };

    const load = async () => {
      const { buildScene } = await import("./refinery-scene");
      if (stopped) return;
      scene.current = buildScene(surface, label, still);
      if (!scene.current) setWorks(false);
      else if (still) step(0);
    };
    const soon = () => {
      timer = window.setTimeout(() => void load().catch(() => setWorks(false)), 200);
    };

    read();
    if (still) step(0);
    else frame = requestAnimationFrame(loop);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    if (document.readyState === "complete") soon();
    else window.addEventListener("load", soon);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("load", soon);
      scene.current?.stop();
      scene.current = null;
    };
  }, []);

  return (
    <section ref={ride} id={REFINERY_ID} className={styles.ride} aria-label="What happens to a report">
      <div className={styles.stick}>
        <canvas ref={canvas} className={styles.scene} aria-hidden="true" />
        <div data-caption className={`${styles.caption} ${styles.front}`}>
          <p className={styles.you}>What happens to my report?</p>
          <h2>It goes through the refinery.</h2>
          {works && (
            <button type="button" className={styles.feed} onClick={() => scene.current?.feed()}>
              Feed it a page
            </button>
          )}
        </div>
        <div data-caption className={`${styles.caption} ${styles.step} ${styles.atLeft}`}>
          <h2>Pages arrive as they are.</h2>
          <p>Dense, crooked, scanned, in English or Amharic, and hundreds at a time.</p>
        </div>
        <div data-caption className={`${styles.caption} ${styles.step} ${styles.atRight}`}>
          <h2>Every page goes through.</h2>
          <p>A text layer, a layout model, OCR or vision. DocMind uses the cheapest reader that works, then scores how sure it was.</p>
        </div>
        <div data-caption className={`${styles.caption} ${styles.step} ${styles.atLeft}`}>
          <h2>Figures come out in order.</h2>
          <p>Each one keeps its value, sign, scale and year, with a box around the exact place it was printed.</p>
        </div>
        <div ref={readout} className={styles.readout} role="status" />
      </div>
    </section>
  );
}
