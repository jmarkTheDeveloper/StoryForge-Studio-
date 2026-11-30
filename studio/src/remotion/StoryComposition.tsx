import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { PresenterSpec, StoryCompositionProps, StoryPlan, StoryScene, WordTiming } from "./types";
import { ThreeStage } from "./ThreeStage";

export const StoryComposition: React.FC<StoryCompositionProps> = ({ plan, timings }) => {
  const { fps, width, height } = useVideoConfig();
  const globalFrame = useCurrentFrame();

  const ranges = plan.scenes.reduce<Array<{ from: number; dur: number }>>((acc, s) => {
    const prevEnd = acc.length > 0 ? acc[acc.length - 1].from + acc[acc.length - 1].dur : 0;
    const dur = Math.max(15, Math.round((s.duration_sec || 5) * fps));
    acc.push({ from: prevEnd, dur });
    return acc;
  }, []);

  const totalFrames = ranges.reduce((acc, r) => acc + r.dur, 0);
  let activeIdx = ranges.findIndex((r) => globalFrame >= r.from && globalFrame < r.from + r.dur);
  if (activeIdx === -1) activeIdx = Math.max(0, plan.scenes.length - 1);

  const activeScene = plan.scenes[activeIdx];
  const activeRange = ranges[activeIdx] || { from: 0, dur: 150 };
  const localFrame = Math.max(0, globalFrame - activeRange.from);
  const words = timings[activeIdx]?.words ?? [];
  const isLandscape = plan.aspect_ratio === "16:9";
  const useThree =
    plan.style === "three_25d" ||
    plan.style === "hybrid" ||
    (activeScene?.props_3d?.length ?? 0) > 0;

  const isBrowserPreview =
    typeof window !== "undefined" &&
    (window.location.port === "8000" || window.location.port === "5173");

  // Crisp ClipVault-style 6-frame exposure flash transition on scene/topic cuts (no WebGL glitch)
  const transitionFlash =
    activeIdx > 0 && localFrame < 6
      ? interpolate(localFrame, [0, 5], [0.34, 0], { extrapolateRight: "clamp" })
      : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: plan.palette?.bg || "#101622",
        color: plan.palette?.text || "#F8FAFC",
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      }}
    >
      {/* Audio tracks stay sequenced independently */}
      {isBrowserPreview &&
        plan.scenes.map((scene, idx) => {
          const audioUrl = timings[idx]?.audio_url;
          if (!audioUrl) return null;
          return (
            <Sequence
              key={`audio-${scene.id || idx}`}
              from={ranges[idx].from}
              durationInFrames={ranges[idx].dur}
            >
              <Audio src={audioUrl} />
            </Sequence>
          );
        })}

      {/* Single Persistent 3D Stage (never unmounts between scenes -> zero WebGL blank flash!) */}
      {activeScene && useThree && (
        <ThreeStage
          scene={activeScene}
          sceneIndex={activeIdx}
          localFrame={localFrame}
          words={words}
          durFrames={activeRange.dur}
          width={width}
          height={height}
          bgColor={activeScene.background || plan.palette?.bg || "#101622"}
          accentColor={plan.palette?.accent || "#F4C430"}
        />
      )}

      {/* Active Scene HUD & Optional 2D SVG Layer */}
      {activeScene && (
        <SceneOverlay
          scene={activeScene}
          localFrame={localFrame}
          palette={plan.palette}
          words={words}
          durFrames={activeRange.dur}
          isLandscape={isLandscape}
          useThree={useThree}
        />
      )}

      {/* Soft 6-frame exposure transition veil on topic/scene cuts */}
      {transitionFlash > 0 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#FFFBEB",
            opacity: transitionFlash,
            pointerEvents: "none",
            zIndex: 4,
          }}
        />
      )}

      {/* Minimal top progress bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          height: 6,
          width: `${Math.min(100, (globalFrame / Math.max(1, totalFrames)) * 100)}%`,
          backgroundColor: plan.palette?.accent || "#F4C430",
          zIndex: 5,
        }}
      />
    </AbsoluteFill>
  );
};

const SceneOverlay: React.FC<{
  scene: StoryScene;
  localFrame: number;
  palette: StoryPlan["palette"];
  words: WordTiming[];
  durFrames: number;
  isLandscape: boolean;
  useThree: boolean;
}> = ({ scene, localFrame, palette, words, durFrames, isLandscape, useThree }) => {
  const frame = localFrame;
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 15, stiffness: 110 } });
  const cameraScale =
    !useThree && scene.camera === "zoom_in"
      ? interpolate(frame, [0, durFrames], [1.0, 1.05], { extrapolateRight: "clamp" })
      : 1.0;

  const elapsedMs = (frame / fps) * 1000;
  const showPresenter = scene.presenter?.enabled !== false;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: useThree ? "transparent" : scene.background || palette?.bg || "#101622",
        padding: isLandscape ? "44px 64px 120px" : "76px 56px 170px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        transform: `scale(${cameraScale})`,
        zIndex: 2,
      }}
    >
      {/* Top heading with high-contrast pill for bright daytime sky */}
      <div
        style={{
          opacity: enter,
          transform: `translateY(${(1 - enter) * 18}px)`,
          display: "inline-flex",
          alignSelf: "flex-start",
          alignItems: "center",
          gap: 16,
          padding: "12px 24px",
          borderRadius: 20,
          backgroundColor: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(255,255,255,0.16)",
          zIndex: 3,
        }}
      >
        <div
          style={{
            padding: "5px 14px",
            borderRadius: 999,
            backgroundColor: "rgba(250, 204, 21, 0.18)",
            fontSize: isLandscape ? 18 : 20,
            fontWeight: 700,
            letterSpacing: "0.1em",
            color: "#FDE047",
          }}
        >
          {scene.beat || "SCENE"}
        </div>
        <div
          style={{
            fontSize: isLandscape ? 40 : 44,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            color: "#FFFFFF",
          }}
        >
          {scene.heading}
        </div>
      </div>

      {/* Main 2D animated stage (hidden when Three.js 3D stage is active) */}
      <div
        style={{
          flex: 1,
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginTop: 12,
          zIndex: 2,
        }}
      >
        {!useThree && scene.image_url && (
          <Img
            src={scene.image_url}
            style={{
              maxWidth: "62%",
              maxHeight: "75%",
              borderRadius: 18,
              border: "2px solid rgba(255,255,255,0.18)",
              objectFit: "contain",
              marginRight: showPresenter ? -120 : 0,
              opacity: enter,
              transform: `scale(${0.92 + 0.08 * enter})`,
            }}
          />
        )}
        {!useThree && !scene.image_url && (
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 1100 700"
            preserveAspectRatio="xMidYMid meet"
            style={{ overflow: "visible" }}
          >
            {scene.svg_illustration && (
              <g
                style={{
                  opacity: enter,
                  transform: `translateY(${Math.sin(frame * 0.06) * 5}px)`,
                }}
                dangerouslySetInnerHTML={{ __html: scene.svg_illustration }}
              />
            )}
            {showPresenter && (
              <StickmanCharacter
                frame={frame}
                fps={fps}
                spec={scene.presenter || { enabled: true, pose: "pointing", expression: "happy" }}
              />
            )}
          </svg>
        )}
      </div>

      {/* Synced subtitles */}
      {words.length > 0 && <KaraokeBar words={words} elapsedMs={elapsedMs} palette={palette} />}
    </AbsoluteFill>
  );
};

const StickmanCharacter: React.FC<{
  frame: number;
  fps: number;
  spec: PresenterSpec;
}> = ({ frame, fps, spec }) => {
  const enter = spring({ frame, fps, config: { damping: 12, stiffness: 120 } });
  const bounce = Math.sin(frame * 0.14) * 5;
  const wave = Math.sin(frame * 0.22) * 18;
  const isBlink = frame % 95 > 90;

  const x = 145;
  const y = 410 + bounce;

  let leftArm = `M ${x} ${y + 35} L ${x - 45} ${y + 95}`;
  let rightArm = `M ${x} ${y + 35} L ${x + 70} ${y + 5}`;

  if (spec.pose === "waving") {
    leftArm = `M ${x} ${y + 35} L ${x - 50} ${y + 90}`;
    rightArm = `M ${x} ${y + 35} L ${x + 55} ${y - 25 + wave}`;
  } else if (spec.pose === "celebrating") {
    leftArm = `M ${x} ${y + 35} L ${x - 55} ${y - 25 + wave * 0.6}`;
    rightArm = `M ${x} ${y + 35} L ${x + 55} ${y - 25 - wave * 0.6}`;
  } else if (spec.pose === "explaining") {
    leftArm = `M ${x} ${y + 35} L ${x - 50} ${y + 45 + wave * 0.4}`;
    rightArm = `M ${x} ${y + 35} L ${x + 65} ${y + 25 - wave * 0.4}`;
  }

  return (
    <g transform={`scale(${enter})`} style={{ transformOrigin: `${x}px ${y + 80}px` }}>
      {/* Ground shadow */}
      <ellipse cx={x} cy={y + 205} rx={52} ry={10} fill="rgba(0,0,0,0.35)" />

      {/* Legs */}
      <line
        x1={x}
        y1={y + 115}
        x2={x - 32}
        y2={y + 198}
        stroke="#FFFFFF"
        strokeWidth={10}
        strokeLinecap="round"
      />
      <line
        x1={x}
        y1={y + 115}
        x2={x + 32}
        y2={y + 198}
        stroke="#FFFFFF"
        strokeWidth={10}
        strokeLinecap="round"
      />

      {/* Torso */}
      <line
        x1={x}
        y1={y + 10}
        x2={x}
        y2={y + 115}
        stroke="#FFFFFF"
        strokeWidth={11}
        strokeLinecap="round"
      />

      {/* Arms */}
      <path d={leftArm} stroke="#FFFFFF" strokeWidth={10} strokeLinecap="round" fill="none" />
      <path d={rightArm} stroke="#FFFFFF" strokeWidth={10} strokeLinecap="round" fill="none" />

      {/* Round Head */}
      <circle cx={x} cy={y - 34} r={42} fill="#FFFFFF" />

      {/* Expressive Eyes */}
      {isBlink ? (
        <>
          <line x1={x - 20} y1={y - 38} x2={x - 8} y2={y - 38} stroke="#101622" strokeWidth={4} strokeLinecap="round" />
          <line x1={x + 8} y1={y - 38} x2={x + 20} y2={y - 38} stroke="#101622" strokeWidth={4} strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx={x - 14} cy={y - 38} r={6} fill="#101622" />
          <circle cx={x + 14} cy={y - 38} r={6} fill="#101622" />
          <circle cx={x - 12} cy={y - 40} r={2} fill="#FFFFFF" />
          <circle cx={x + 16} cy={y - 40} r={2} fill="#FFFFFF" />
        </>
      )}

      {/* Smile */}
      <path
        d={`M ${x - 13} ${y - 20} Q ${x} ${y - 10} ${x + 13} ${y - 20}`}
        stroke="#101622"
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
};

const KaraokeBar: React.FC<{
  words: WordTiming[];
  elapsedMs: number;
  palette: StoryPlan["palette"];
}> = ({ words, elapsedMs, palette }) => {
  let activeIdx = words.findIndex((w) => elapsedMs >= w.start_ms && elapsedMs <= w.end_ms);
  if (activeIdx === -1) {
    for (let i = words.length - 1; i >= 0; i--) {
      if (elapsedMs >= words[i].start_ms) {
        activeIdx = i;
        break;
      }
    }
  }
  if (activeIdx === -1) activeIdx = 0;

  const start = Math.floor(activeIdx / 5) * 5;
  const windowWords = words.slice(start, start + 5);

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        zIndex: 3,
        position: "relative",
        marginBottom: 42,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(10,14,22,0.88)",
          border: "1px solid rgba(255,255,255,0.14)",
          borderRadius: 16,
          padding: "14px 28px",
          display: "flex",
          gap: 14,
          flexWrap: "wrap",
          justifyContent: "center",
        }}
      >
        {windowWords.map((w, idx) => {
          const isCurrent = start + idx === activeIdx;
          return (
            <span
              key={`${start + idx}-${w.word}`}
              style={{
                fontSize: 34,
                fontWeight: 800,
                color: isCurrent ? palette?.accent || "#F4C430" : "#F8FAFC",
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};
