"use client";

import { useEffect, useRef } from "react";

import { prefersReducedMotion } from "./motion";
import { startSky } from "./sky-scene";

/**
 * The homepage's sky, for another screen that opens with a question or a form:
 * it fills its parent and follows the pointer a little. Before it is drawn, and
 * without WebGL, a gradient of the same colours shows. In the light app theme it
 * is a plain morning sky.
 */
export default function Sky({ className = "" }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const live = { lift: 0, target: 0, energy: 0, pointer: [0.5, 0.4] as [number, number] };
    const stop = startSky(el, live, prefersReducedMotion());
    const onPointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      live.pointer = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      stop?.();
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  return (
    <div aria-hidden="true" className={`sky absolute inset-0 overflow-hidden ${className}`}>
      <canvas ref={canvas} className="h-full w-full" />
    </div>
  );
}
