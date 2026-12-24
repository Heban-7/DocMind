"use client";

import { useEffect } from "react";

/** Tells every panel marked `data-edge` where the pointer is, so its gold edge can follow. */
export default function GoldEdge() {
  useEffect(() => {
    const panels = [...document.querySelectorAll<HTMLElement>("[data-edge]")];
    let frame = 0;
    const onPointer = (e: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        for (const p of panels) {
          const r = p.getBoundingClientRect();
          if (r.bottom < -300 || r.top > window.innerHeight + 300) continue;
          p.style.setProperty("--mx", `${e.clientX - r.left}px`);
          p.style.setProperty("--my", `${e.clientY - r.top}px`);
        }
      });
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);
  return null;
}
