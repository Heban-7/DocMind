// The film's building blocks: colours, timing helpers, the app window with its camera and pointer, captions.
import { loadFont as loadDisplay } from "@remotion/google-fonts/WixMadeforDisplay";
import { loadFont as loadText } from "@remotion/google-fonts/WixMadeforText";
import React, { createContext, useContext } from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";

export const display = loadDisplay("normal", { weights: ["500", "600", "700"], subsets: ["latin"] }).fontFamily;
export const sans = loadText("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily;

export const C = {
  night: "#050f30",
  paper: "#07143c",
  sheet: "#0c2263",
  well: "#15368f",
  ask: "#1d47b5",
  ink: "#fff6e0",
  graphite: "#b9caf5",
  line: "#5f86e0",
  gold: "#f5c04e",
  pale: "#ffe7ae",
  highlight: "#ffd25c",
  tick: "#74dcb0",
  alert: "#ffb4a8",
};

export const BASE = "http://127.0.0.1:4100";
export const asset = (p: string) => `${BASE}/${p}`;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const out = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
/** How far t has got from a to b, 0 to 1. */
export const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
/** 1 between a and b, fading over f seconds at both ends. */
export const during = (t: number, a: number, b: number, f = 0.35) => Math.min(ease(span(t, a, a + f)), 1 - ease(span(t, b - f, b)));

export interface Line {
  text: string;
  start: number;
  end: number;
}
export interface Clip {
  name: string;
  frames: [number, string][];
  cursor: [number, number, number][];
  marks: Record<string, number>;
  boxes: Record<string, [number, number, number, number]>;
}

/** When things happen in a scene, in seconds from its start: the caption lines carry the scene. */
export interface SceneTime {
  dur: number;
  lines: Line[];
  /** start and end of line i */
  s: (i: number) => number;
  e: (i: number) => number;
}
export const SceneContext = createContext<SceneTime>(null as unknown as SceneTime);
export const useScene = () => useContext(SceneContext);
export const useT = () => {
  const { fps } = useVideoConfig();
  return useCurrentFrame() / fps;
};

/** Piecewise straight line through [scene seconds, value] points; flat outside them. */
export function through(points: [number, number][], t: number): number {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [b, vb] = points[i];
    const [a, va] = points[i - 1];
    if (t <= b) return b === a ? vb : lerp(va, vb, (t - a) / (b - a));
  }
  return points[points.length - 1][1];
}
/** The scene second at which the points first reach a value. */
export function when(points: [number, number][], value: number): number {
  for (let i = 1; i < points.length; i++) {
    const [b, vb] = points[i];
    const [a, va] = points[i - 1];
    if (vb >= value && vb > va) return a + ((value - va) / (vb - va)) * (b - a);
  }
  return Infinity;
}

const lastAt = <T extends [number, ...unknown[]]>(list: T[], v: number): number => {
  let lo = 0;
  let hi = list.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (list[mid][0] <= v) lo = mid;
    else hi = mid - 1;
  }
  return lo;
};

export interface Shot {
  at: number;
  /** what the camera looks at, in the app's own pixels (1600 x 900), and how close */
  x: number;
  y: number;
  z: number;
  dur?: number;
}
/** While the camera rests it keeps closing in, very slowly, so no picture stands dead still. */
const CREEP = 0.004;
export function camera(shots: Shot[], t: number) {
  let now = { x: shots[0].x, y: shots[0].y, z: shots[0].z };
  let rests = 0;
  shots.slice(1).forEach((s, i) => {
    if (t <= s.at) return;
    now.z *= 1 + CREEP * Math.max(0, s.at - rests);
    const u = ease(span(t, s.at, s.at + (s.dur ?? 1.1)));
    now = { x: lerp(now.x, s.x, u), y: lerp(now.y, s.y, u), z: Math.exp(lerp(Math.log(now.z), Math.log(s.z), u)) };
    rests = shots[i + 1].at + (s.dur ?? 1.1);
  });
  return { ...now, z: now.z * (1 + CREEP * Math.max(0, t - rests)) };
}
/** Look at a recorded box, with the zoom chosen so that it fills `fill` of the width or height. */
export function lookAt(box: [number, number, number, number], z: number): { x: number; y: number; z: number } {
  return { x: box[0] + box[2] / 2, y: box[1] + box[3] / 2, z };
}

export const VIEW = { w: 1600, h: 900 };

function Pointer({ size }: { size: number }) {
  return (
    <svg width={size} height={size * 1.32} viewBox="0 0 25 33" style={{ display: "block", filter: "drop-shadow(0 3px 5px rgba(0,0,0,.45))" }}>
      <path d="M2 2 L2 26 L8.2 20.4 L12.4 30.4 L16.8 28.5 L12.6 18.8 L21 18.4 Z" fill="#fff" stroke="#0a0f1f" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  );
}

/** The recorded app: the still for this moment, seen by the camera, with the pointer drawn on top. */
export function Screen({
  clip,
  times,
  shots,
  clicks = [],
  pointer = true,
  children,
}: {
  clip: Clip;
  /** [scene seconds, clip milliseconds] */
  times: [number, number][];
  shots: Shot[];
  clicks?: string[];
  pointer?: boolean;
  children?: React.ReactNode;
}) {
  const t = useT();
  const at = through(times, t);
  const still = clip.frames[lastAt(clip.frames, at)][1];
  const { x, y, z } = camera(shots, t);
  const tx = clamp(VIEW.w / 2 - x * z, VIEW.w - VIEW.w * z, 0);
  const ty = clamp(VIEW.h / 2 - y * z, VIEW.h - VIEW.h * z, 0);
  const i = lastAt(clip.cursor, at);
  const a = clip.cursor[i];
  const b = clip.cursor[Math.min(i + 1, clip.cursor.length - 1)];
  const u = b[0] > a[0] ? clamp((at - a[0]) / (b[0] - a[0])) : 0;
  const px = lerp(a[1], b[1], u);
  const py = lerp(a[2], b[2], u);
  const k = 1 / Math.sqrt(z);
  return (
    <div style={{ position: "absolute", width: VIEW.w, height: VIEW.h, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${z})` }}>
      <Img src={asset(`capture/out/${clip.name}/${still}`)} style={{ width: VIEW.w, height: VIEW.h, display: "block" }} />
      {children}
      {pointer &&
        clicks.map((c) => {
          const since = t - when(times, clip.marks[c]);
          if (!(since >= 0 && since < 0.55)) return null;
          const r = (10 + 34 * out(since / 0.55)) * k;
          return (
            <div
              key={c}
              style={{
                position: "absolute",
                left: px - r,
                top: py - r,
                width: 2 * r,
                height: 2 * r,
                borderRadius: "50%",
                border: `${3 * k}px solid ${C.gold}`,
                background: "rgba(245,192,78,.22)",
                opacity: 1 - since / 0.55,
              }}
            />
          );
        })}
      {pointer && (
        <div style={{ position: "absolute", left: px, top: py, transform: `translate(-2px,-2px)` }}>
          <Pointer size={27 * k} />
        </div>
      )}
    </div>
  );
}

/** The night sky behind everything, with the warm light low down, as in the app. */
export function Sky({ warm = 1 }: { warm?: number }) {
  const t = useT();
  const d = Math.sin(t * 0.22) * 60;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.night} 0%, #0a1c55 46%, #1a3f9f 78%, #4a78e0 100%)`, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 1050 + d, top: 760, width: 1300, height: 760, borderRadius: "50%", background: "#c99a45", mixBlendMode: "screen", filter: "blur(150px)", opacity: warm }} />
      <div style={{ position: "absolute", left: -420 - d, top: 900, width: 1300, height: 520, borderRadius: "50%", background: "#a87f38", mixBlendMode: "screen", filter: "blur(150px)", opacity: warm }} />
      <div style={{ position: "absolute", left: 200 - d, top: 520, width: 1100, height: 560, borderRadius: "50%", background: "rgba(76,124,235,.5)", filter: "blur(140px)" }} />
    </AbsoluteFill>
  );
}

/** The app in a frame, over the sky, with room for the captions under it. */
export function Framed({ children, chip }: { children: React.ReactNode; chip?: React.ReactNode }) {
  return (
    <AbsoluteFill>
      <Sky warm={0.3} />
      <div
        style={{
          position: "absolute",
          left: 160,
          top: 36,
          width: VIEW.w,
          height: VIEW.h,
          borderRadius: 24,
          overflow: "hidden",
          background: C.paper,
          boxShadow: "0 40px 110px rgba(2,8,30,.65), 0 0 0 1.5px rgba(120,155,235,.45)",
        }}
      >
        {children}
      </div>
      {chip}
    </AbsoluteFill>
  );
}

export function Chip({ children, from, to, top = 62, right = 186 }: { children: React.ReactNode; from: number; to: number; top?: number; right?: number }) {
  const t = useT();
  const o = during(t, from, to);
  return (
    <div
      style={{
        position: "absolute",
        top,
        right,
        opacity: o,
        padding: "10px 20px",
        borderRadius: 999,
        background: "rgba(5,15,48,.88)",
        boxShadow: `0 0 0 1.5px ${C.line}`,
        color: C.graphite,
        font: `500 22px ${sans}`,
      }}
    >
      {children}
    </div>
  );
}

/** The spoken words, a short line at a time. */
export function Captions() {
  const t = useT();
  const { lines, dur } = useScene();
  const i = lines.findIndex((l, k) => t >= l.start - 0.06 && t < Math.min(lines[k + 1]?.start ?? dur, l.end + 0.7) - 0.06);
  if (i < 0) return null;
  const l = lines[i];
  const o = Math.min(1, span(t, l.start - 0.06, l.start + 0.08));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 34, display: "flex", justifyContent: "center", opacity: o }}>
      <div
        style={{
          padding: "13px 34px 15px",
          borderRadius: 20,
          background: "rgba(4,11,36,.9)",
          color: C.ink,
          font: `600 38px ${sans}`,
          letterSpacing: "-0.005em",
          whiteSpace: "nowrap",
          boxShadow: "0 10px 40px rgba(2,8,30,.4)",
        }}
      >
        {l.text}
      </div>
    </div>
  );
}
