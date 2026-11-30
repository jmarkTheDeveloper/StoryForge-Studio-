import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import {
  CalloutBadge,
  IllustratedSceneBackdrop,
  ParticleField,
  RicksCaptionBar,
  RicksCastStage,
  SceneTransitionVeil,
  useSceneClock,
  type HybridSceneProps,
  type RicksCharacterSpec,
} from "./MotionKit";

export const CustomGeneratedScene: React.FC<HybridSceneProps> = ({
  timings = [],
  sceneImages = [],
  sceneDurations = [],
}) => {
  const { fps } = useVideoConfig();
  const { activeIdx, localFrame, activeDurFrames } = useSceneClock(
    sceneDurations.length ? sceneDurations : [6, 6],
    fps
  );

  const cast: RicksCharacterSpec[] = [
    {
      name: "Captain",
      shirtColor: "#DC2626",
      hat: "captain",
      expression: "skeptical",
      pose: "crossed",
      xPercent: 22,
      yPercent: 66,
      scale: 1.08,
    },
    {
      name: "NewGuy",
      shirtColor: "#EAB308",
      hat: "messy_hair",
      badge: "NEW GUY",
      expression: "shocked",
      pose: "holding",
      prop: "drink",
      xPercent: 51,
      yPercent: 70,
      scale: 1.0,
      speaking: true,
    },
    {
      name: "Scientist",
      shirtColor: "#7C3AED",
      hat: "goggles",
      expression: "smirk",
      pose: "holding",
      prop: "clipboard",
      xPercent: 79,
      yPercent: 66,
      scale: 1.04,
    },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B1120", fontFamily: "system-ui, sans-serif" }}>
      <IllustratedSceneBackdrop
        imageUrl={sceneImages[activeIdx]}
        localFrame={localFrame}
        durFrames={activeDurFrames}
        cameraMove={activeIdx % 2 === 0 ? "zoom_in" : "pan_right"}
        gradientFallback={["#1E293B", "#0F172A"]}
      />
      <ParticleField localFrame={localFrame} color="#E0F2FE" direction="float" count={10} />
      <CalloutBadge
        label="NO FLUSHING TONIGHT"
        sublabel="Houston Flight Link Active"
        x="50%"
        y="24%"
        localFrame={localFrame}
        delay={8}
        color="#EF4444"
      />
      <RicksCastStage
        characters={cast}
        localFrame={localFrame}
        words={timings[activeIdx]?.words || []}
      />
      <RicksCaptionBar
        words={timings[activeIdx]?.words || []}
        localFrame={localFrame}
      />
      <SceneTransitionVeil activeIdx={activeIdx} localFrame={localFrame} />
    </AbsoluteFill>
  );
};
