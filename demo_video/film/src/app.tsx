// The scenes that show the running app, cut to the voice.
import React from "react";
import { AbsoluteFill, Img } from "remotion";
import { asset, C, type Clip, Chip, ease, Framed, lookAt, sans, Screen, span, useScene, useT, VIEW } from "./kit";

export type Clips = Record<string, Clip>;
const wide = { x: 800, y: 450, z: 1 };

/** The homepage, full screen, then settling into the frame the app is shown in. */
export function Intro({ clips }: { clips: Clips }) {
  const t = useT();
  const { dur } = useScene();
  const c = clips.home;
  const at = 300 + t * 1000;
  let i = c.frames.findIndex((f) => f[0] > at) - 1;
  if (i < 0) i = i === -1 && c.frames[0][0] > at ? 0 : c.frames.length - 1;
  return (
    <AbsoluteFill style={{ background: C.night, overflow: "hidden" }}>
      <Img src={asset(`capture/out/home/${c.frames[i][1]}`)} style={{ width: 1920, height: 1080, transform: `scale(${1.035 - 0.035 * ease(span(t, 0, dur))})`, transformOrigin: "50% 20%" }} />
    </AbsoluteFill>
  );
}

export function Upload({ clips }: { clips: Clips }) {
  const { s, e, dur } = useScene();
  const c = clips.upload;
  const m = c.marks;
  const seen = m.searchable - m.progress;
  // the wait before the first look is shortened when it was longer than its sentence
  const times: [number, number][] = [
    [0, m.upload - 1150],
    [s(0) + 0.75, m.upload],
    [s(0) + 1.5, m.progress + 150],
    [s(2) + 0.5, m.searchable - 250],
    [s(2) + 0.8, m.searchable],
    [dur + 1, m.searchable + 1000 * (dur + 0.2 - s(2))],
  ];
  const shown = s(2) - s(0) - 0.6;
  return (
    <Framed chip={seen / 1000 > shown * 1.3 ? <Chip from={s(0) + 1.8} to={s(2) + 0.5}>Reading, sped up</Chip> : null}>
      <Screen
        clip={c}
        times={times}
        clicks={["upload"]}
        shots={[
          { ...wide, at: 0 },
          { ...lookAt(c.boxes.panel, 1.55), at: s(0) + 1.5, dur: 1.4 },
          { ...lookAt(c.boxes.panelReady, 1.75), at: s(3) - 0.5, dur: 1.2 },
          { ...wide, at: e(4) + 0.1, dur: 1.0 },
        ]}
      />
    </Framed>
  );
}

export function Ask({ clips }: { clips: Clips }) {
  const { s, e, dur } = useScene();
  const c = clips.ask;
  const m = c.marks;
  const sent = e(0) + 0.5;
  const times: [number, number][] = [
    [0, m.focus - 900],
    [s(0) + 0.1, m.focus],
    [s(0) + 0.4, m.typing],
    [e(0) + 0.1, m.typed],
    [sent, m.send],
    // the answer comes at its real speed
    [sent + (m.answered - m.send) / 1000, m.answered],
    [s(6) + 0.1, m.evidence1 - 900],
    [s(6) + 1.0, m.evidence1],
    [s(6) + 2.1, m.boxed1],
    [s(9) - 0.5, m.evidence2 - 900],
    [s(9) + 0.3, m.evidence2],
    [s(9) + 1.7, m.boxed2],
    [dur + 1, m.boxed2 + 2600],
  ];
  const [ax, ay, aw, ah] = c.boxes.answer;
  return (
    <Framed chip={<Chip from={0.2} to={s(1) + 0.6}>A public annual report, used as an example</Chip>}>
      <Screen
        clip={c}
        times={times}
        clicks={["focus", "send", "evidence1", "evidence2"]}
        shots={[
          { ...wide, at: 0 },
          { ...lookAt(c.boxes.composer, 1.45), at: s(0) + 0.1, dur: 1.3 },
          { x: ax + aw / 2, y: ay + ah / 2 + 20, z: 1.6, at: s(2) - 0.35, dur: 1.2 },
          { x: ax + aw / 2, y: ay + ah / 2 - 5, z: 2.25, at: s(4) - 0.15, dur: 1.2 },
          { ...wide, at: s(6) - 0.1, dur: 1.1 },
          { x: c.boxes.box1[0] - 105, y: c.boxes.box1[1] + 20, z: 2.15, at: s(7) - 0.1, dur: 1.5 },
          { ...wide, at: s(9) - 0.75, dur: 1.0 },
          { ...lookAt(c.boxes.box2 ?? c.boxes.box1, 1.9), at: s(9) + 1.6, dur: 1.2 },
        ]}
      />
    </Framed>
  );
}

export function Refuse({ clips }: { clips: Clips }) {
  const { s, e, dur } = useScene();
  const c = clips.ask;
  const m = c.marks;
  const times: [number, number][] = [
    [0, m.focus2 - 500],
    [0.5, m.focus2],
    [0.65, m.typing2],
    [s(0) + 1.35, m.typed2],
    [s(0) + 1.75, m.send2],
    // close to its real speed: the figure appears as the voice reaches it
    [Math.min(s(3) - 0.1, s(0) + 1.75 + (m.answered2 - m.send2) / 1000), m.answered2],
    [dur + 1, m.answered2 + 4000],
  ];
  return (
    <Framed>
      <Screen
        clip={c}
        times={times}
        clicks={["focus2", "send2"]}
        shots={[
          { ...wide, at: 0 },
          { ...lookAt(c.boxes.composer, 1.4), at: 0.15, dur: 1.2 },
          { ...lookAt(c.boxes.answer2, 1.75), at: s(2) + 0.35, dur: 1.3 },
        ]}
      />
    </Framed>
  );
}

export function Fields({ clips }: { clips: Clips }) {
  const { s, e, dur } = useScene();
  const c = clips.fields;
  const m = c.marks;
  const times: [number, number][] = [
    [0, m.read - 1100],
    [s(1) + 0.3, m.read],
    [s(1) + 0.9, m.reading],
    [s(2) - 0.35, m.table - 300],
    [s(2) - 0.05, m.table + 150],
    [s(3) - 0.35, m.down],
    [s(3) + 0.35, m.down + 1000],
    [Math.max(s(4) - 0.75, s(3) + 1.2), m.up],
    [Math.max(s(4) - 0.05, s(3) + 1.9), m.back],
    [s(4) + 0.95, m.doubt],
    [s(5) - 0.55, m.correct - 700],
    [s(5) + 0.15, m.correct],
    [e(5) + 0.1, m.save],
    [s(6) - 0.1, m.excel - 800],
    [s(6) + 1.0, m.excel],
    [dur + 1, m.end],
  ];
  const doubt = c.boxes.doubt;
  return (
    <Framed chip={<Chip from={s(1) + 0.8} to={s(2) - 0.05} top={520} right={420}>Reading, sped up</Chip>}>
      <Screen
        clip={c}
        times={times}
        clicks={["read", "doubt", "correct", "save", "excel"]}
        shots={[
          { ...wide, at: 0 },
          { x: 1120, y: 470, z: 1.3, at: s(2) - 0.4, dur: 1.4 },
          { x: 905, y: Math.max(300, doubt[1] - 20), z: 1.25, at: s(4) - 0.2, dur: 1.1 },
          { x: doubt[0] + doubt[2] / 2, y: doubt[1] + 30, z: 1.85, at: s(5) - 0.2, dur: 1.2 },
          { x: 1180, y: 330, z: 1.5, at: s(6) - 0.2, dur: 1.0 },
        ]}
      />
    </Framed>
  );
}

const STACK = ["Python", "FastAPI", "LangGraph", "PostgreSQL + pgvector", "Docling", "Tesseract OCR", "Next.js"];

/** The 3D scene from the homepage, full screen. */
function Refinery({ clip, times }: { clip: Clip; times: [number, number][] }) {
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <div style={{ position: "absolute", width: VIEW.w, height: VIEW.h, transform: "scale(1.2)", transformOrigin: "0 0" }}>
        <Screen clip={clip} pointer={false} times={times} shots={[{ ...wide, at: 0 }]} />
      </div>
    </AbsoluteFill>
  );
}

export function Engine({ clips }: { clips: Clips }) {
  const t = useT();
  const { s, dur } = useScene();
  // the pages go in; the list of how each one was read; the figures come out
  const list = s(2) - 0.45;
  const outcome = s(5) - 0.4;
  const u = ease(span(t, list, list + 0.5));
  const v = ease(span(t, outcome, outcome + 0.5));
  const p = clips.pages;
  return (
    <AbsoluteFill>
      {v < 1 && u < 1 && <Refinery clip={clips.refinery} times={[[0, 300], [list + 0.6, 300 + (list + 0.6) * 1000]]} />}
      {u > 0 && v < 1 && (
        <AbsoluteFill style={{ opacity: u }}>
          <Framed>
            <Screen
              clip={p}
              pointer={false}
              times={[[list, 700], [outcome + 0.6, 700 + (outcome + 0.6 - list) * 1000]]}
              shots={[{ ...wide, at: 0 }, { ...lookAt(p.boxes.ledger, 1.55), at: list + 0.15, dur: 1.4 }]}
            />
          </Framed>
        </AbsoluteFill>
      )}
      {v > 0 && (
        <AbsoluteFill style={{ opacity: v }}>
          <Refinery clip={clips.refinery} times={[[outcome, 8600], [dur + 0.5, 12900]]} />
        </AbsoluteFill>
      )}
      <div style={{ position: "absolute", left: 0, right: 0, top: 48, display: "flex", justifyContent: "center", gap: 14, opacity: v }}>
        {STACK.map((x, i) => (
          <span key={x} style={{ opacity: ease(span(t, outcome + 0.3 + i * 0.14, outcome + 0.7 + i * 0.14)), padding: "11px 24px", borderRadius: 999, background: "rgba(5,15,48,.9)", boxShadow: `0 0 0 1.5px ${C.line}`, color: C.ink, font: `600 26px ${sans}` }}>
            {x}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
}
