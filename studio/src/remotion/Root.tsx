import React from "react";
import { Composition } from "remotion";
import { StoryComposition } from "./StoryComposition";
import type { StoryCompositionProps } from "./types";

const defaultProps: StoryCompositionProps = {
  plan: {
    title: "StoryForge Preview",
    aspect_ratio: "16:9",
    style: "stickman_story",
    palette: {
      bg: "#101622",
      surface: "#1A2233",
      accent: "#F4C430",
      secondary: "#4ADE80",
      text: "#F8FAFC",
    },
    fps: 30,
    scenes: [
      {
        id: "preview_1",
        beat: "INTRO",
        duration_sec: 5,
        heading: "Meet Your Science Teacher",
        narration: "Enter a prompt to generate a 2D animated story.",
        presenter: { enabled: true, pose: "waving", expression: "happy" },
        camera: "steady",
      },
    ],
  },
  timings: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="StoryComposition"
      component={StoryComposition}
      durationInFrames={150}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => {
        const fps = props.plan.fps || 30;
        const isLandscape = props.plan.aspect_ratio === "16:9";
        const totalFrames = props.plan.scenes.reduce(
          (acc, s) => acc + Math.max(15, Math.round((s.duration_sec || 5) * fps)),
          0
        );
        return {
          durationInFrames: Math.max(30, totalFrames),
          fps,
          width: isLandscape ? 1920 : 1080,
          height: isLandscape ? 1080 : 1920,
        };
      }}
    />
  );
};
