// The drawn scenes: the wall of pages, the problem, the results and the closing card.
import React from "react";
import { AbsoluteFill, Img, random } from "remotion";
import { asset, C, type Clip, clamp, display, during, ease, lerp, out, sans, Sky, span, useScene, useT } from "./kit";

const page = (n: number) => asset(`film/public/pages/cbe-${String(n).padStart(3, "0")}.jpg`);

/* ── The opening: all 161 pages, then the one that matters ── */

const COLS = 23;
const W = 80;
const H = (W * 842) / 595;
const GAP = 8;
const TARGET = 32; // the income statement
const cell = (n: number) => ({ x: ((n - 1) % COLS) * (W + GAP), y: Math.floor((n - 1) / COLS) * (H + GAP) });
const WALL = { w: COLS * (W + GAP) - GAP, h: 7 * (H + GAP) - GAP };

export function Hook() {
  const t = useT();
  const { s, e, dur } = useScene();
  const lit = span(t, 0, 1.5);
  const count = Math.round(lerp(12, 161, out(span(t, 0, 1.6))));
  const dive = ease(span(t, s(2) - 0.35, s(2) + 1.75));
  const search = span(t, s(1), s(2));

  // the camera: from the whole wall down to one row of one page
  const c = cell(TARGET);
  const z0 = 0.95 + 0.05 * span(t, 0, s(2));
  const z1 = 15.2 * (1 + 0.05 * span(t, s(2) + 1.7, dur));
  const z = Math.exp(lerp(Math.log(z0), Math.log(z1), dive));
  const k = dive === 0 ? 0 : (1 / z0 - 1 / z) / (1 / z0 - 1 / z1);
  const cx = lerp(WALL.w / 2, c.x + W * 0.53, k);
  const cy = lerp(WALL.h / 2 + 30, c.y + H * 0.45, k);
  const box = ease(span(t, s(3) + 0.15, s(3) + 0.85));

  const hops = 9;
  const hop = Math.floor(search * hops);
  const looked = 1 + Math.floor(random(`hop${hop}`) * 160);

  return (
    <AbsoluteFill style={{ background: C.night, overflow: "hidden" }}>
      <Sky warm={0.35} />
      <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${960 - cx * z}px, ${500 - cy * z}px) scale(${z})`, width: WALL.w, height: WALL.h }}>
        {Array.from({ length: 161 }, (_, i) => i + 1).map((n) => {
          const p = cell(n);
          const wave = clamp(lit * 1.35 - (n / 161) * 1.0, 0, 0.35) / 0.35;
          const dim = n === TARGET ? 1 : lerp(1, 0.4, Math.max(ease(span(t, s(1) - 0.2, s(1) + 0.5)), dive));
          return (
            <Img
              key={n}
              src={page(n)}
              style={{ position: "absolute", left: p.x, top: p.y, width: W, height: H, borderRadius: 1.5, opacity: (0.22 + 0.78 * wave) * dim, transform: `scale(${0.92 + 0.08 * wave})` }}
            />
          );
        })}
        {search > 0 && search < 0.94 && dive < 0.05 && (
          <div style={{ position: "absolute", left: cell(looked).x - 3, top: cell(looked).y - 3, width: W + 6, height: H + 6, borderRadius: 4, boxShadow: `0 0 0 3px ${C.gold}, 0 0 34px ${C.gold}` }} />
        )}
        {dive > 0 && (
          <div style={{ position: "absolute", left: c.x, top: c.y, width: W, height: H }}>
            <Img src={asset("film/public/pages/cbe-032-big.jpg")} style={{ width: W, height: H, borderRadius: 1.5, display: "block" }} />
            {box > 0 && (
              // drawn as SVG: a CSS border cannot be thinner than a pixel before the zoom
              <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
                <rect x={W * 0.105} y={H * 0.4215} width={W * 0.655 * box} height={H * 0.0285} rx={0.35} fill="rgba(255,210,92,.4)" style={{ mixBlendMode: "multiply" }} />
                <rect x={W * 0.105} y={H * 0.4215} width={W * 0.655 * box} height={H * 0.0285} rx={0.35} fill="none" stroke="#8a6400" strokeWidth={0.22} />
                <g opacity={box}>
                  <rect x={W * 0.105 - 3.5} y={H * 0.4215 + 0.1} width={2.9} height={3} rx={0.5} fill={C.highlight} />
                  <text x={W * 0.105 - 2.05} y={H * 0.4215 + 2.36} textAnchor="middle" fill="#000" style={{ font: `700 2.1px ${sans}` }}>
                    1
                  </text>
                </g>
              </svg>
            )}
          </div>
        )}
      </div>
      <div style={{ position: "absolute", inset: 0, opacity: 1 - ease(span(t, e(0) + 0.05, s(1) + 0.35)), background: "radial-gradient(900px 420px at 50% 46%, rgba(4,11,36,.94), rgba(4,11,36,.55) 70%, rgba(4,11,36,.12))" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center", color: C.ink, fontFamily: display }}>
          <div style={{ font: `700 230px/1 ${display}`, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>{count}</div>
          <div style={{ font: `600 64px/1.2 ${display}`, color: C.graphite, letterSpacing: "-0.02em" }}>pages</div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

/* ── The problem ── */

const COLUMNS = [
  { x: 60, speed: 150, from: 33 },
  { x: 480, speed: 235, from: 62 },
  { x: 900, speed: 120, from: 88 },
  { x: 1320, speed: 200, from: 112 },
];

function Word({ children, at, until }: { children: React.ReactNode; at: number; until: number }) {
  const t = useT();
  const o = during(t, at, until, 0.28);
  return (
    <div style={{ opacity: o, transform: `translateY(${(1 - ease(span(t, at, at + 0.4))) * 34}px)`, font: `700 104px/1.16 ${display}`, letterSpacing: "-0.03em", color: C.ink }}>{children}</div>
  );
}

export function Problem() {
  const t = useT();
  const { s, e, dur } = useScene();
  const turn = ease(span(t, s(5) - 0.45, s(5) + 0.35)); // from the pages to the chatbot
  const listEnd = s(5) - 0.15;
  const third = (e(2) - s(2)) / 3;
  return (
    <AbsoluteFill style={{ background: C.night, overflow: "hidden" }}>
      <AbsoluteFill style={{ opacity: 0.85 * (1 - turn), filter: "saturate(.9)" }}>
        {COLUMNS.map((c, k) => (
          <div key={k} style={{ position: "absolute", left: c.x, top: 0, transform: `translateY(${-((t * c.speed) % 5000) - 60}px)` }}>
            {Array.from({ length: 7 }, (_, i) => (
              <Img key={i} src={page(((c.from + i * 2 - 1) % 160) + 1)} style={{ width: 390, height: (390 * 842) / 595, marginBottom: 30, borderRadius: 6, display: "block" }} />
            ))}
          </div>
        ))}
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: 1 - turn, background: "linear-gradient(90deg, rgba(5,15,48,.97) 0%, rgba(5,15,48,.9) 42%, rgba(5,15,48,.28) 78%, rgba(5,15,48,.18) 100%)" }} />

      <div style={{ position: "absolute", left: 150, top: 330, opacity: 1 - turn }}>
        <div style={{ position: "absolute", top: 40, width: 1500 }}>
          <Word at={s(0)} until={s(2) - 0.05}>
            Finance. Audit. Research.
          </Word>
        </div>
        <div style={{ position: "absolute", top: -90, width: 1500 }}>
          <Word at={s(2)} until={listEnd}>
            Long reports.
          </Word>
          <Word at={s(2) + third} until={listEnd}>
            Dense tables.
          </Word>
          <Word at={s(2) + 2 * third} until={listEnd}>
            Scanned pages.
          </Word>
          <Word at={s(3)} until={listEnd}>
            <span style={{ color: C.gold }}>Hours of copying by hand.</span>
          </Word>
        </div>
      </div>

      {turn > 0 && (
        <AbsoluteFill style={{ opacity: turn }}>
          <Sky warm={0.25} />
          <div style={{ position: "absolute", left: 360, top: 120, width: 1200, transform: `translateY(${(1 - turn) * 60}px)` }}>
            <div style={{ borderRadius: 34, background: "#eef1f6", padding: "44px 52px 48px", boxShadow: "0 40px 110px rgba(2,8,30,.6)", fontFamily: sans, color: "#1b2333" }}>
              <div style={{ font: `600 25px ${sans}`, color: "#6a7386", marginBottom: 34 }}>Any chatbot (illustration)</div>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <div style={{ background: "#d5dbe6", borderRadius: "26px 26px 6px 26px", padding: "20px 30px", font: `500 36px/1.3 ${sans}` }}>What was profit before tax last year?</div>
              </div>
              <div style={{ marginTop: 30, opacity: ease(span(t, s(6) - 0.1, s(6) + 0.3)), transform: `translateY(${(1 - ease(span(t, s(6) - 0.1, s(6) + 0.3))) * 20}px)` }}>
                <div style={{ display: "inline-block", background: "#fff", borderRadius: "26px 26px 26px 6px", padding: "24px 32px", font: `600 44px/1.35 ${sans}` }}>Profit before tax was 24.9 billion.</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 26, marginTop: 38, justifyContent: "center" }}>
              {["Which page?", "Which year?", "Is it even right?"].map((q, i) => {
                const at = s(6) + 0.55 + ((e(6) - s(6) - 0.3) / 3) * i;
                const u = ease(span(t, at, at + 0.35));
                return (
                  <div key={q} style={{ opacity: u, transform: `scale(${0.86 + 0.14 * u})`, padding: "18px 34px", borderRadius: 999, background: "#4a1f3a", color: C.alert, font: `700 36px ${sans}`, boxShadow: "0 0 0 2px rgba(255,180,168,.45)" }}>
                    {q}
                  </div>
                );
              })}
            </div>
            <div style={{ textAlign: "center", marginTop: 46, opacity: during(t, s(7), dur + 2, 0.35), font: `700 66px/1.1 ${display}`, letterSpacing: "-0.025em", color: C.ink }}>
              One wrong number is <span style={{ color: C.alert }}>expensive.</span>
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}

/* ── The results: measured, on the same 142 questions ── */

const STEPS = [
  { label: "First version", v: 21.8 },
  { label: "", v: 26.1 },
  { label: "", v: 54.9 },
  { label: "", v: 76.8 },
  { label: "", v: 85.2 },
  { label: "Today", v: 85.9 },
];

export function Results() {
  const t = useT();
  const { s, e } = useScene();
  const swap = ease(span(t, s(5) - 0.4, s(5) + 0.25));
  const X = (i: number) => 90 + i * 252;
  const Y = (v: number) => 440 - v * 4.2;
  // the line stays at the first version until the voice says "Today"
  const go = ease(span(t, s(3) - 0.5, s(3) + 1.5)) * (STEPS.length - 1);
  const at = Math.min(Math.floor(go), STEPS.length - 2);
  const hx = lerp(X(at), X(at + 1), go - at);
  const hy = lerp(Y(STEPS[at].v), Y(STEPS[at + 1].v), go - at);
  const value = lerp(STEPS[at].v, STEPS[at + 1].v, go - at);
  const path = [...STEPS.slice(0, at + 1).map((p, i) => `${X(i)},${Y(p.v)}`), `${hx},${hy}`];
  const first = ease(span(t, s(0) + 0.1, s(0) + 0.8));
  return (
    <AbsoluteFill>
      <Sky warm={0.35} />
      <AbsoluteFill style={{ background: "rgba(5,15,48,.55)" }} />
      <div style={{ position: "absolute", left: 160, top: 76, color: C.ink, font: `700 66px/1.1 ${display}`, letterSpacing: "-0.025em", opacity: ease(span(t, 0.1, 0.6)) }}>
        {swap < 0.5 ? "Questions answered correctly" : "When the answer isn't in the report"}
      </div>

      <div style={{ opacity: first * (1 - swap) }}>
        <div style={{ position: "absolute", left: 160, top: 170, display: "flex", alignItems: "baseline", gap: 26, color: C.ink }}>
          <span style={{ font: `700 210px/1 ${display}`, letterSpacing: "-0.045em", fontVariantNumeric: "tabular-nums" }}>{Math.round(value)}%</span>
          <span style={{ font: `500 36px ${sans}`, color: C.graphite, opacity: ease(span(t, s(4) - 0.1, s(4) + 0.4)) }}>
            of 142 questions about
            <br />
            25 real reports
          </span>
        </div>
        <svg width={1600} height={600} viewBox="0 0 1600 600" style={{ position: "absolute", left: 160, top: 330, overflow: "visible" }}>
          <line x1={40} x2={1500} y1={Y(0)} y2={Y(0)} stroke="rgba(185,202,245,.4)" strokeWidth={2} />
          <polygon points={`${X(0)},${Y(0)} ${path.join(" ")} ${hx},${Y(0)}`} fill="rgba(245,192,78,.12)" />
          <polyline points={path.join(" ")} fill="none" stroke={C.gold} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
          {STEPS.map((p, i) => (go >= i - 0.02 ? <circle key={i} cx={X(i)} cy={Y(p.v)} r={12} fill={C.gold} stroke={C.paper} strokeWidth={4} /> : null))}
          <text x={X(0)} y={Y(21.8) - 32} fill={C.ink} textAnchor="middle" style={{ font: `700 38px ${sans}` }}>
            22%
          </text>
          <text x={X(0)} y={Y(0) + 46} fill={C.graphite} textAnchor="middle" style={{ font: `500 30px ${sans}` }}>
            First version
          </text>
          <g opacity={span(go, 4.7, 5)}>
            <text x={X(5)} y={Y(85.9) - 34} fill={C.ink} textAnchor="middle" style={{ font: `700 38px ${sans}` }}>
              86%
            </text>
            <text x={X(5)} y={Y(0) + 46} fill={C.graphite} textAnchor="middle" style={{ font: `500 30px ${sans}` }}>
              Today
            </text>
          </g>
        </svg>
      </div>

      {swap > 0 && (
        <div style={{ opacity: swap }}>
          <div style={{ position: "absolute", left: 160, top: 200, color: C.ink, font: `700 210px/1 ${display}`, letterSpacing: "-0.045em" }}>
            {Math.min(24, Math.round(24 * out(span(t, s(5), s(6) + 0.7))))}
            <span style={{ color: C.graphite, font: `600 92px ${display}`, letterSpacing: "-0.02em" }}> of 25</span>
          </div>
          <div style={{ position: "absolute", left: 164, top: 430, color: C.graphite, font: `500 40px/1.35 ${sans}` }}>times it said so, instead of guessing</div>
          <div style={{ position: "absolute", left: 980, top: 210, display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 26 }}>
            {Array.from({ length: 25 }, (_, i) => {
              const u = ease(span(t, s(5) + i * 0.075, s(5) + i * 0.075 + 0.3));
              const good = i < 24;
              return (
                <div key={i} style={{ width: 100, height: 100, borderRadius: 24, opacity: 0.15 + 0.85 * u, transform: `scale(${0.8 + 0.2 * u})`, background: good ? C.gold : "transparent", boxShadow: good ? "none" : `inset 0 0 0 4px ${C.graphite}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {good ? (
                    <svg width={52} height={52} viewBox="0 0 24 24" fill="none" stroke={C.night} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5 L10 17.5 L19 7" />
                    </svg>
                  ) : (
                    <svg width={44} height={44} viewBox="0 0 24 24" fill="none" stroke={C.graphite} strokeWidth={3} strokeLinecap="round">
                      <path d="M6 6 L18 18 M18 6 L6 18" />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div style={{ position: "absolute", left: 160, bottom: 146, color: C.graphite, font: `400 21px ${sans}`, opacity: ease(span(t, s(0) + 0.6, s(0) + 1.2)) }}>
        Both versions were measured on the same 25 public reports (1,237 pages). Scored by fixed rules; the answer key was drafted with software.
      </div>
    </AbsoluteFill>
  );
}

/* ── The close ── */

export function Close({ clips }: { clips: Record<string, Clip> }) {
  const t = useT();
  const { s } = useScene();
  const a = ease(span(t, 0.05, 0.7));
  const gone = ease(span(t, s(3) - 0.6, s(3) - 0.2));
  const card = ease(span(t, s(3) - 0.25, s(3) + 0.5));
  const sky = clips.sky.frames;
  return (
    <AbsoluteFill style={{ background: C.night }}>
      {/* the homepage's own sky, without its words */}
      <Img src={asset(`capture/out/sky/${sky[Math.min(sky.length - 1, Math.floor(t * 30))][1]}`)} style={{ position: "absolute", width: 1920, height: 1080 }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 285, textAlign: "center", opacity: a * (1 - gone), transform: `translateY(${(1 - a) * 30 - gone * 24}px)`, color: C.ink, font: `700 118px/1.12 ${display}`, letterSpacing: "-0.035em" }}>
        <div>Hours given back.</div>
        <div style={{ opacity: ease(span(t, s(2) - 0.1, s(2) + 0.35)), color: C.gold }}>Proof behind every number.</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 230, opacity: card, transform: `translateY(${(1 - card) * 36}px)`, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 34 }}>
          <Img src={asset("film/public/logo.jpg")} style={{ width: 150, height: 150, borderRadius: 36, boxShadow: "0 20px 60px rgba(2,8,30,.5)" }} />
          <div style={{ font: `700 150px/1 ${display}`, letterSpacing: "-0.04em", color: C.ink }}>DocMind</div>
        </div>
        <div style={{ marginTop: 44, font: `600 52px/1.25 ${display}`, letterSpacing: "-0.02em", color: C.ink }}>Hand over the report. Ask what you want to know.</div>
        <div style={{ marginTop: 56, padding: "16px 36px", borderRadius: 999, background: "rgba(5,15,48,.78)", color: C.ink, font: `600 34px ${sans}` }}>Designed and built by Liul Teshome</div>
      </div>
    </AbsoluteFill>
  );
}
