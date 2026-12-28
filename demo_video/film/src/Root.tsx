import React from "react";
import { Composition, Still } from "remotion";
import { Film, type FilmProps, FPS, plan } from "./Film";
import { Poster } from "./Poster";

const empty = { order: [], timing: {}, clips: {}, music: false } as FilmProps;

export const Root: React.FC = () => (
  <>
  <Still id="Poster" component={Poster} width={1920} height={1080} defaultProps={empty} />
  <Composition
    id="Demo"
    component={Film}
    width={1920}
    height={1080}
    fps={FPS}
    durationInFrames={FPS}
    defaultProps={empty}
    calculateMetadata={({ props }) => {
      const s = plan(props);
      const end = s.length ? s[s.length - 1].from + s[s.length - 1].dur : 1;
      return { durationInFrames: Math.max(1, Math.round(end * FPS)) };
    }}
  />
  </>
);
