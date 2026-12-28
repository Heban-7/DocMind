import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { Ask, type Clips, Engine, Fields, Intro, Refuse, Upload } from "./app";
import { Close, Hook, Problem, Results } from "./graphics";
import { asset, Captions, type Line, SceneContext, type SceneTime } from "./kit";

export const FPS = 30;
const FADE = 0.4;

/** Quiet before and after each scene's voice, in seconds. */
const AIR: Record<string, [number, number]> = {
  hook: [0.7, 0.9],
  problem: [0.5, 0.9],
  intro: [0.6, 0.7],
  upload: [0.7, 0.8],
  ask: [0.7, 1.6],
  refuse: [1.2, 1.2],
  fields: [0.6, 1.4],
  engine: [1.5, 1.0],
  results: [0.6, 1.0],
  close: [0.6, 3.2],
};

const VISUALS: Record<string, React.FC<{ clips: Clips }>> = { hook: Hook, problem: Problem, intro: Intro, upload: Upload, ask: Ask, refuse: Refuse, fields: Fields, engine: Engine, results: Results, close: Close };

export type Timing = Record<string, { seconds: number; lines: Line[] }>;
export interface FilmProps extends Record<string, unknown> {
  order: string[];
  timing: Timing;
  clips: Clips;
  music: boolean;
}

export function plan({ order, timing }: Pick<FilmProps, "order" | "timing">) {
  let at = 0;
  return order.map((id) => {
    const [lead, tail] = AIR[id];
    const v = timing[id];
    const dur = lead + v.seconds + tail;
    const from = at;
    at += dur;
    const lines = v.lines.map((l) => ({ ...l, start: l.start + lead, end: l.end + lead }));
    return { id, from, dur, lead, lines };
  });
}

function Fade({ children, first }: { children: React.ReactNode; first: boolean }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return <AbsoluteFill style={{ opacity: first ? 1 : interpolate(f, [0, FADE * fps], [0, 1], { extrapolateRight: "clamp" }) }}>{children}</AbsoluteFill>;
}

export function Film({ order, timing, clips, music }: FilmProps) {
  const { fps, durationInFrames } = useVideoConfig();
  const scenes = plan({ order, timing });
  const fr = (sec: number) => Math.round(sec * fps);
  return (
    <AbsoluteFill style={{ background: "#050f30" }}>
      {scenes.map((sc, i) => {
        const V = VISUALS[sc.id];
        const time: SceneTime = { dur: sc.dur, lines: sc.lines, s: (n) => sc.lines[n].start, e: (n) => sc.lines[n].end };
        const last = i === scenes.length - 1;
        return (
          <SceneContext.Provider key={sc.id} value={time}>
            <Sequence from={fr(sc.from)} durationInFrames={fr(sc.dur + (last ? 0 : FADE))} name={sc.id}>
              <Fade first={i === 0}>
                <V clips={clips} />
              </Fade>
            </Sequence>
            <Sequence from={fr(sc.from)} durationInFrames={fr(sc.dur)} name={`${sc.id} captions`} style={{ zIndex: 10 }}>
              <Captions />
            </Sequence>
            <Sequence from={fr(sc.from + sc.lead)} durationInFrames={fr(timing[sc.id].seconds + 0.2)} name={`${sc.id} voice`}>
              <Audio src={asset(`voice/out/${sc.id}.wav`)} />
            </Sequence>
          </SceneContext.Provider>
        );
      })}
      {music && <Audio src={asset("film/public/music.wav")} volume={(f) => interpolate(f, [0, 20, durationInFrames - 75, durationInFrames - 5], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />}
    </AbsoluteFill>
  );
}
