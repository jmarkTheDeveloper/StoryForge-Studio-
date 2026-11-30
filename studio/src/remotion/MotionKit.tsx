import React from "react";
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface WordTimingItem {
  word: string;
  start_ms: number;
  end_ms: number;
}

export interface SceneTimingItem {
  words?: WordTimingItem[];
}

export interface HybridSceneProps {
  timings?: SceneTimingItem[];
  sceneImages?: string[];
  sceneDurations?: number[];
  durationInFrames?: number;
  aspect_ratio?: string;
}

/**
 * Helper to resolve active scene index & local frame from actual speech-synced durations.
 */
export function useSceneClock(sceneDurations: number[], fps: number) {
  const globalFrame = useCurrentFrame();
  const durations = sceneDurations.length > 0 ? sceneDurations : [6, 6, 6, 6, 6];
  let acc = 0;
  let activeIdx = 0;
  let localFrame = globalFrame;
  let activeDurFrames = Math.max(30, Math.round(durations[0] * fps));

  for (let i = 0; i < durations.length; i++) {
    const dur = Math.max(30, Math.round(durations[i] * fps));
    if (globalFrame >= acc && globalFrame < acc + dur) {
      activeIdx = i;
      localFrame = globalFrame - acc;
      activeDurFrames = dur;
      break;
    }
    acc += dur;
    if (i === durations.length - 1) {
      activeIdx = i;
      localFrame = Math.max(0, globalFrame - (acc - dur));
      activeDurFrames = dur;
    }
  }

  return { globalFrame, activeIdx, localFrame, activeDurFrames };
}

/**
 * Full-bleed AI-illustrated backdrop with smooth 2.5D Ken Burns parallax motion,
 * automatic 6% edge crop (clean borderless framing), and cinematic readability scrims.
 */
export const IllustratedSceneBackdrop: React.FC<{
  imageUrl?: string;
  localFrame: number;
  durFrames: number;
  cameraMove?: "zoom_in" | "zoom_out" | "pan_left" | "pan_right";
  gradientFallback?: [string, string];
}> = ({
  imageUrl,
  localFrame,
  durFrames,
  cameraMove = "zoom_in",
  gradientFallback = ["#172033", "#0b1120"],
}) => {
  const progress = Math.min(1, Math.max(0, localFrame / Math.max(1, durFrames)));

  // Smooth ease-in-out
  const eased = progress * progress * (3 - 2 * progress);

  let scale = 1.1;
  let tx = 0;
  let ty = 0;

  if (cameraMove === "zoom_in") {
    scale = interpolate(eased, [0, 1], [1.08, 1.2]);
    ty = interpolate(eased, [0, 1], [0, -18]);
  } else if (cameraMove === "zoom_out") {
    scale = interpolate(eased, [0, 1], [1.22, 1.09]);
    ty = interpolate(eased, [0, 1], [-16, 4]);
  } else if (cameraMove === "pan_left") {
    scale = 1.16;
    tx = interpolate(eased, [0, 1], [28, -28]);
  } else if (cameraMove === "pan_right") {
    scale = 1.16;
    tx = interpolate(eased, [0, 1], [-28, 28]);
  }

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(160deg, ${gradientFallback[0]} 0%, ${gradientFallback[1]} 100%)`,
        overflow: "hidden",
      }}
    >
      {imageUrl ? (
        <Img
          src={imageUrl}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${scale}) translate3d(${tx}px, ${ty}px, 0)`,
            filter: "contrast(1.06) saturate(1.12)",
          }}
        />
      ) : null}

      {/* Top + bottom cinematic gradient scrims for crisp editorial readability */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(8,12,22,0.72) 0%, rgba(8,12,22,0.12) 28%, rgba(8,12,22,0.10) 64%, rgba(8,12,22,0.88) 100%)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * Editorial Vox / Kurzgesagt top header badge + headline.
 */
export const KineticHeader: React.FC<{
  beat: string;
  title: string;
  localFrame: number;
  accent?: string;
}> = ({ beat, title, localFrame, accent = "#FACC15" }) => {
  const { fps } = useVideoConfig();
  const enter = spring({ frame: localFrame, fps, config: { damping: 16, stiffness: 140 } });

  return (
    <div
      style={{
        position: "absolute",
        top: 72,
        left: 56,
        right: 56,
        opacity: enter,
        transform: `translateY(${(1 - enter) * 24}px)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 12,
        zIndex: 5,
      }}
    >
      <div
        style={{
          padding: "7px 18px",
          borderRadius: 999,
          backgroundColor: "rgba(10, 15, 28, 0.82)",
          border: `2px solid ${accent}`,
          color: accent,
          fontSize: 22,
          fontWeight: 800,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
        }}
      >
        {beat}
      </div>
      <div
        style={{
          fontSize: 54,
          fontWeight: 900,
          lineHeight: 1.08,
          letterSpacing: "-0.025em",
          color: "#FFFFFF",
          textShadow: "0 6px 28px rgba(0,0,0,0.75)",
          maxWidth: "92%",
        }}
      >
        {title}
      </div>
    </div>
  );
};

/**
 * Glowing glassmorphic callout card / annotation badge synced to narration.
 */
export const CalloutBadge: React.FC<{
  label: string;
  sublabel?: string;
  x?: string;
  y?: string;
  localFrame: number;
  delay?: number;
  color?: string;
}> = ({ label, sublabel, x = "50%", y = "52%", localFrame, delay = 10, color = "#38BDF8" }) => {
  const { fps } = useVideoConfig();
  const f = Math.max(0, localFrame - delay);
  if (localFrame < delay) return null;

  const pop = spring({ frame: f, fps, config: { damping: 14, stiffness: 160 } });
  const bob = Math.sin(f * 0.08) * 5;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%, -50%) translateY(${bob}px) scale(${pop})`,
        opacity: pop,
        padding: "16px 26px",
        borderRadius: 20,
        backgroundColor: "rgba(10, 16, 28, 0.84)",
        border: `2px solid ${color}`,
        boxShadow: `0 12px 34px rgba(0,0,0,0.55), 0 0 24px ${color}33`,
        display: "flex",
        alignItems: "center",
        gap: 14,
        zIndex: 6,
      }}
    >
      <div
        style={{
          width: 14,
          height: 14,
          borderRadius: 999,
          backgroundColor: color,
          boxShadow: `0 0 14px ${color}`,
          flexShrink: 0,
        }}
      />
      <div>
        <div style={{ fontSize: 30, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.15 }}>
          {label}
        </div>
        {sublabel ? (
          <div style={{ fontSize: 20, fontWeight: 600, color: "#CBD5E1", marginTop: 3 }}>
            {sublabel}
          </div>
        ) : null}
      </div>
    </div>
  );
};

/**
 * Clean progressive multi-step visual diagram overlay for science/tech explainers.
 */
export const AnimatedFlowDiagram: React.FC<{
  steps: string[];
  localFrame: number;
  durFrames: number;
  accent?: string;
}> = ({ steps, localFrame, durFrames, accent = "#4ADE80" }) => {
  const { fps } = useVideoConfig();
  if (steps.length === 0) return null;
  const activeStep = Math.min(
    steps.length - 1,
    Math.floor((localFrame / Math.max(1, durFrames)) * steps.length)
  );

  return (
    <div
      style={{
        position: "absolute",
        left: 56,
        right: 56,
        bottom: 290,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        zIndex: 6,
      }}
    >
      {steps.slice(0, 3).map((step, i) => {
        const isActive = i <= activeStep;
        const enter = spring({
          frame: Math.max(0, localFrame - i * 10),
          fps,
          config: { damping: 16, stiffness: 140 },
        });
        return (
          <div
            key={i}
            style={{
              opacity: enter * (isActive ? 1 : 0.45),
              transform: `translateX(${(1 - enter) * -32}px) scale(${i === activeStep ? 1.02 : 1})`,
              padding: "16px 24px",
              borderRadius: 16,
              backgroundColor:
                i === activeStep ? "rgba(15, 23, 42, 0.92)" : "rgba(15, 23, 42, 0.72)",
              border: `2px solid ${i === activeStep ? accent : "rgba(255,255,255,0.16)"}`,
              display: "flex",
              alignItems: "center",
              gap: 16,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                backgroundColor: i === activeStep ? accent : "rgba(255,255,255,0.15)",
                color: i === activeStep ? "#090D16" : "#FFFFFF",
                fontWeight: 900,
                fontSize: 20,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {i + 1}
            </div>
            <div style={{ fontSize: 27, fontWeight: 700, color: "#F8FAFC" }}>{step}</div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Lightweight zero-VRAM-leak ambient particle overlay (sparks, light motes, cells, droplets).
 */
export const ParticleField: React.FC<{
  count?: number;
  color?: string;
  direction?: "up" | "float" | "flow";
  localFrame: number;
}> = ({ count = 16, color = "#FDE047", direction = "up", localFrame }) => {
  return (
    <svg
      viewBox="0 0 1080 1920"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 4,
      }}
    >
      {Array.from({ length: count }).map((_, i) => {
        const seedX = ((i * 197 + 83) % 980) + 50;
        const seedY = ((i * 313 + 120) % 1700) + 100;
        const radius = 4 + (i % 5) * 2.5;
        const speed = 1.4 + (i % 4) * 0.65;

        let x = seedX;
        let y = seedY;
        if (direction === "up") {
          y = ((seedY - localFrame * speed * 4) % 1920 + 1920) % 1920;
          x = seedX + Math.sin(localFrame * 0.05 + i) * 24;
        } else if (direction === "flow") {
          x = ((seedX + localFrame * speed * 5) % 1080 + 1080) % 1080;
          y = seedY + Math.cos(localFrame * 0.06 + i) * 22;
        } else {
          x = seedX + Math.sin(localFrame * 0.04 + i * 1.7) * 32;
          y = seedY + Math.cos(localFrame * 0.035 + i * 1.3) * 28;
        }

        const opacity = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(localFrame * 0.08 + i));
        return <circle key={i} cx={x} cy={y} r={radius} fill={color} opacity={opacity} />;
      })}
    </svg>
  );
};

/**
 * Bold viral Shorts 4-word karaoke subtitle bar synced to Edge-TTS millisecond timings.
 */
export const KaraokeSubtitleBar: React.FC<{
  words: WordTimingItem[];
  localFrame: number;
  accent?: string;
}> = ({ words, localFrame, accent = "#FACC15" }) => {
  const { fps } = useVideoConfig();
  if (!words || words.length === 0) return null;

  const elapsedMs = (localFrame / fps) * 1000;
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

  const start = Math.floor(activeIdx / 4) * 4;
  const windowWords = words.slice(start, start + 4);

  return (
    <div
      style={{
        position: "absolute",
        bottom: 92,
        left: 40,
        right: 40,
        display: "flex",
        justifyContent: "center",
        zIndex: 10,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(8, 12, 22, 0.88)",
          border: "2px solid rgba(255,255,255,0.16)",
          borderRadius: 22,
          padding: "16px 30px",
          display: "flex",
          gap: 14,
          flexWrap: "wrap",
          justifyContent: "center",
          boxShadow: "0 14px 36px rgba(0,0,0,0.6)",
        }}
      >
        {windowWords.map((w, idx) => {
          const isCurrent = start + idx === activeIdx;
          return (
            <span
              key={`${start + idx}-${w.word}`}
              style={{
                fontSize: 40,
                fontWeight: 900,
                letterSpacing: "-0.01em",
                color: isCurrent ? accent : "#FFFFFF",
                transform: isCurrent ? "scale(1.08)" : "scale(1)",
                display: "inline-block",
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

/**
 * Crisp 6-frame exposure flash transition on scene cuts.
 */
export const SceneTransitionVeil: React.FC<{ activeIdx: number; localFrame: number }> = ({
  activeIdx,
  localFrame,
}) => {
  if (activeIdx === 0 || localFrame >= 6) return null;
  const opacity = interpolate(localFrame, [0, 5], [0.38, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#FFFBEB",
        opacity,
        pointerEvents: "none",
        zIndex: 12,
      }}
    />
  );
};
