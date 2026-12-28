import { isSmall, span } from "./motion";
import { FIGURES } from "./sample-report";
import type { Live } from "./sky-scene";

interface Figure {
  text: string;
  x: number;
  y: number;
  /** The height it drifts back to. */
  home: number;
  /** How near it is: size, speed and strength. */
  depth: number;
  vx: number;
  vy: number;
  dy: number;
  opacity: number;
}

/**
 * Figures from the sample report drift through the sky at both sides of the
 * question box and step aside for the pointer. They sink as the page scrolls.
 * Returns a stop function.
 */
export function startFigures(canvas: HTMLCanvasElement, live: Live, still: boolean): () => void {
  const c = canvas.getContext("2d");
  if (!c) return () => {};
  const family = getComputedStyle(canvas).fontFamily;
  let width = 0;
  let height = 0;
  let figures: Figure[] = [];
  let frame = 0;

  const seed = () => {
    figures = [];
    const rows = Math.floor(height / 50);
    const perRow = Math.max(2, Math.floor(width / 330));
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < perRow; k++) {
        figures.push({
          text: FIGURES[(r * 11 + k * 7) % FIGURES.length],
          x: ((k + ((r * 0.37) % 1) + Math.random() * 0.4) * (width + 140)) / perRow - 70,
          y: 0,
          home: 30 + r * 50,
          depth: 0.4 + ((r * 37) % 10) / 16,
          vx: 0,
          vy: 0,
          dy: 0,
          opacity: 0,
        });
      }
    }
  };

  const paint = () => {
    c.clearRect(0, 0, width, height);
    const px = live.pointer[0] * width;
    const py = live.pointer[1] * height;
    const keepClear = Math.min(680, width * 0.48);
    for (const f of figures) {
      const dx = f.x - px;
      const dy = f.y - py;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 170) {
        f.vx += (dx / d) * (170 - d) * 0.0025;
        f.vy += (dy / d) * (170 - d) * 0.0025;
      }
      f.vx = f.vx * 0.95 + 0.014 * f.depth;
      f.vy = f.vy * 0.93 - f.dy * 0.002;
      f.x += f.vx * (1 + live.energy * 9);
      f.dy += f.vy;
      f.y = f.home + f.dy + live.lift * live.lift * height * (0.5 + f.depth);
      if (f.x > width + 70) f.x = -70;
      if (f.x < -80) f.x = width + 60;

      const behindWords = Math.abs(f.x + 30 - width / 2) < keepClear && f.y > height * 0.1 && f.y < height * 0.85;
      const hidden = width < 700 || f.y < 84 || behindWords;
      f.opacity += ((hidden ? 0 : 0.62 * f.depth) - f.opacity) * (still ? 1 : 0.06);
      const opacity = f.opacity * (1 - span(live.lift, 0.22, 0.5)) * (1 - span(f.y / height, 0.8, 0.97) * Math.min(1, live.lift * 8));
      if (opacity <= 0.01) continue;
      c.globalAlpha = opacity;
      c.fillStyle = f.y > height * 0.8 && live.lift < 0.05 ? "#0d2a7a" : "#ffe7ae";
      c.font = `500 ${12 + f.depth * 12}px ${family}`;
      c.fillText(f.text, f.x, f.y);
    }
    c.globalAlpha = 1;
  };
  const loop = () => {
    if (width && live.lift < 1) paint();
    frame = requestAnimationFrame(loop);
  };

  const fit = new ResizeObserver(() => {
    const ratio = Math.min(2, window.devicePixelRatio);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!figures.length || isSmall()) seed();
    if (still) paint();
  });
  fit.observe(canvas);

  const onScroll = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  };
  if (still) window.addEventListener("scroll", onScroll, { passive: true });
  else frame = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(frame);
    fit.disconnect();
    window.removeEventListener("scroll", onScroll);
  };
}
