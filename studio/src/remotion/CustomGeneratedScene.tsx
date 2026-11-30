import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import {
  AnimatedFlowDiagram,
  CalloutBadge,
  IllustratedSceneBackdrop,
  KaraokeSubtitleBar,
  KineticHeader,
  ParticleField,
  SceneTransitionVeil,
  useSceneClock,
  type HybridSceneProps,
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

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B1120", fontFamily: "system-ui, sans-serif" }}>
      <IllustratedSceneBackdrop
        imageUrl={sceneImages[activeIdx]}
        localFrame={localFrame}
        durFrames={activeDurFrames}
        cameraMove={activeIdx % 2 === 0 ? "zoom_in" : "pan_right"}
        gradientFallback={["#1E293B", "#0F172A"]}
      />
      <ParticleField localFrame={localFrame} color="#FACC15" direction="up" count={16} />
      <KineticHeader
        beat={activeIdx === 0 ? "HOOK" : "MECHANISM"}
        title={activeIdx === 0 ? "Why Cutting a Magnet Fails" : "Inside Magnetic Domains"}
        localFrame={localFrame}
        accent="#FACC15"
      />
      {activeIdx === 0 ? (
        <CalloutBadge
          label="Two Complete Magnets"
          sublabel="North & South never separate"
          x="50%"
          y="54%"
          localFrame={localFrame}
          delay={10}
          color="#38BDF8"
        />
      ) : (
        <AnimatedFlowDiagram
          steps={["Trillions of atomic compasses", "Domains snap into alignment", "Cut faces form new poles"]}
          localFrame={localFrame}
          durFrames={activeDurFrames}
          accent="#38BDF8"
        />
      )}
      <KaraokeSubtitleBar
        words={timings[activeIdx]?.words || []}
        localFrame={localFrame}
        accent="#FACC15"
      />
      <SceneTransitionVeil activeIdx={activeIdx} localFrame={localFrame} />
    </AbsoluteFill>
  );
};
