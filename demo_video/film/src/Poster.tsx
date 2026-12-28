import React from "react";
import { AbsoluteFill, Img } from "remotion";
import type { FilmProps } from "./Film";
import { asset, C, display, sans } from "./kit";

/** The picture shown before the video plays. */
export function Poster({ clips }: FilmProps) {
  const c = clips.ask;
  const at = c.marks.boxed1 + 900;
  const still = [...c.frames].reverse().find((f) => f[0] <= at)![1];
  const z = 2.05;
  return (
    <AbsoluteFill>
      <Img src={asset(`capture/out/sky/${clips.sky.frames[200][1]}`)} style={{ position: "absolute", width: 1920, height: 1080, transform: "scale(1.42)", transformOrigin: "50% 100%" }} />
      <div style={{ position: "absolute", left: 860, top: 150, width: 1180, height: 780, borderRadius: 30, overflow: "hidden", boxShadow: "0 50px 130px rgba(2,8,30,.7), 0 0 0 2px rgba(120,155,235,.5)" }}>
        <Img src={asset(`capture/out/ask/${still}`)} style={{ position: "absolute", width: 1600 * z, height: 900 * z, left: -930 * z, top: -178 * z }} />
      </div>
      <div style={{ position: "absolute", left: 110, top: 170, display: "flex", alignItems: "center", gap: 20 }}>
        <Img src={asset("film/public/logo.jpg")} style={{ width: 84, height: 84, borderRadius: 20 }} />
        <span style={{ font: `700 64px ${display}`, letterSpacing: "-0.03em", color: C.ink }}>DocMind</span>
      </div>
      <div style={{ position: "absolute", left: 110, top: 330, width: 760, font: `700 104px/1.08 ${display}`, letterSpacing: "-0.035em", color: C.ink }}>
        Ask a report. <span style={{ color: C.gold }}>See the proof.</span>
      </div>
      <div style={{ position: "absolute", left: 114, top: 700, width: 620, font: `500 38px/1.4 ${sans}`, color: C.graphite }}>Every answer shows the exact place on the page it came from.</div>
    </AbsoluteFill>
  );
}
