import React from "react";
import { AbsoluteFill } from "remotion";

export interface CustomSceneProps {
  timings?: Array<{
    words: Array<{ word: string; start_ms: number; end_ms: number }>;
  }>;
  durationInFrames?: number;
  aspect_ratio?: string;
}

export const CustomGeneratedScene: React.FC<CustomSceneProps> = () => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0B0B0E",
        color: "#F8FAFC",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 44,
        fontWeight: 700,
      }}
    >
      Run Code-Gen Mode to generate bespoke scenes
    </AbsoluteFill>
  );
};
