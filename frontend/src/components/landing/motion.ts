/** Small helpers shared by the moving parts of the homepage. */

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Slow at both ends. */
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** How far v has got from a to b, 0 to 1. */
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a));

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The width at which the homepage switches to one column; the same as in Landing.module.css. */
export const isSmall = () => window.innerWidth <= 860;

export const REFINERY_ID = "refinery";
export const ASK_ID = "ask";
/** Sent on window when the logo or Home is pressed while already on the homepage. */
export const GO_HOME = "docmind-go-home";

/** How far the first screen has scrolled away, in screens: 0 at the top, 1 once it is gone. */
export function readLift(): number {
  const ride = document.getElementById(REFINERY_ID);
  return ride ? clamp(-ride.getBoundingClientRect().top / window.innerHeight, 0, 1.3) : 0;
}

/**
 * Calls fn when the pointer itself moves over el. A page that scrolls under a
 * still pointer also sends pointer events; acting on those makes the page
 * change by itself while someone reads it.
 */
export function onPointerMoved(el: HTMLElement, fn: () => void): () => void {
  let last: { x: number; y: number } | null = null;
  const move = (e: PointerEvent) => {
    if (last && (e.screenX !== last.x || e.screenY !== last.y)) fn();
    last = { x: e.screenX, y: e.screenY };
  };
  el.addEventListener("pointermove", move, { passive: true });
  return () => el.removeEventListener("pointermove", move);
}

/** Calls fn once, when el first comes into view. */
export function onceSeen(el: Element, fn: () => void, threshold = 0.35): () => void {
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      fn();
    },
    { threshold },
  );
  io.observe(el);
  return () => io.disconnect();
}
