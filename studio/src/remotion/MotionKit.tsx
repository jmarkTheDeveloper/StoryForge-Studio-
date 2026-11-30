import React from "react";
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
export {
  RicksCastStage,
  RicksPuppet,
  type PuppetExpression,
  type PuppetHat,
  type PuppetPose,
  type PuppetProp,
  type RicksCharacterSpec,
} from "./RicksPuppet";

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

export type RoomTheme = "spacecraft" | "workshop" | "science_lab" | "nature" | "microscopic";

/**
 * Full-bleed AI-illustrated backdrop OR built-in glossy 3D-shaded @RicksClips3000 room set
 * with smooth 2.5D Ken Burns parallax motion (never fails on external API rate limits!).
 */
export const IllustratedSceneBackdrop: React.FC<{
  imageUrl?: string;
  localFrame: number;
  durFrames: number;
  cameraMove?: "zoom_in" | "zoom_out" | "pan_left" | "pan_right";
  gradientFallback?: [string, string];
  roomTheme?: RoomTheme;
}> = ({
  imageUrl,
  localFrame,
  durFrames,
  cameraMove = "zoom_in",
  gradientFallback = ["#172033", "#0b1120"],
  roomTheme = "spacecraft",
}) => {
  const progress = Math.min(1, Math.max(0, localFrame / Math.max(1, durFrames)));

  // Smooth ease-in-out
  const eased = progress * progress * (3 - 2 * progress);

  let scale = 1.06;
  let tx = 0;
  let ty = 0;

  if (cameraMove === "zoom_in") {
    scale = interpolate(eased, [0, 1], [1.04, 1.15]);
    ty = interpolate(eased, [0, 1], [0, -16]);
  } else if (cameraMove === "zoom_out") {
    scale = interpolate(eased, [0, 1], [1.16, 1.05]);
    ty = interpolate(eased, [0, 1], [-14, 4]);
  } else if (cameraMove === "pan_left") {
    scale = 1.12;
    tx = interpolate(eased, [0, 1], [24, -24]);
  } else if (cameraMove === "pan_right") {
    scale = 1.12;
    tx = interpolate(eased, [0, 1], [-24, 24]);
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
      ) : (
        <div
          style={{
            width: "100%",
            height: "100%",
            transform: `scale(${scale}) translate3d(${tx}px, ${ty}px, 0)`,
          }}
        >
          <BuiltIn3DRoom theme={roomTheme} />
        </div>
      )}

      {/* Subtle vignette for depth without darkening the bright 3D room */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 45%, rgba(0,0,0,0) 58%, rgba(8,12,22,0.42) 100%)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};

const BuiltIn3DRoom: React.FC<{ theme: RoomTheme }> = ({ theme }) => {
  if (theme === "workshop") {
    return (
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        <defs>
          <linearGradient id="wsWall" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3B2718" />
            <stop offset="65%" stopColor="#5C3D24" />
            <stop offset="100%" stopColor="#2A1B10" />
          </linearGradient>
          <radialGradient id="wsLampGlow" cx="50%" cy="22%" r="55%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1080" height="1920" fill="url(#wsWall)" />
        {/* Wood paneling lines */}
        {[180, 360, 540, 720, 900].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="1320" stroke="#2A1A0E" strokeWidth="5" opacity="0.5" />
        ))}
        {/* Hanging vintage brass lamp */}
        <line x1="540" y1="0" x2="540" y2="290" stroke="#1E1B18" strokeWidth="14" />
        <path d="M 420 350 Q 540 250 660 350 Z" fill="#B45309" stroke="#111116" strokeWidth="8" />
        <ellipse cx="540" cy="360" rx="54" ry="30" fill="#FEF9C3" />
        <rect width="1080" height="1920" fill="url(#wsLampGlow)" />
        {/* Wall shelves with brass instruments */}
        <rect x="80" y="540" width="320" height="24" rx="6" fill="#78350F" stroke="#111116" strokeWidth="6" />
        <rect x="120" y="450" width="54" height="90" rx="8" fill="#D97706" stroke="#111116" strokeWidth="6" />
        <rect x="200" y="470" width="90" height="70" rx="8" fill="#94A3B8" stroke="#111116" strokeWidth="6" />
        <rect x="680" y="540" width="320" height="24" rx="6" fill="#78350F" stroke="#111116" strokeWidth="6" />
        <circle cx="770" cy="490" r="46" fill="#EAB308" stroke="#111116" strokeWidth="6" />
        <rect x="850" y="460" width="110" height="80" rx="8" fill="#334155" stroke="#111116" strokeWidth="6" />
        {/* Heavy wooden workbench foreground */}
        <rect x="0" y="1320" width="1080" height="600" fill="#452815" />
        <rect x="0" y="1300" width="1080" height="46" fill="#92400E" stroke="#111116" strokeWidth="8" />
      </svg>
    );
  }

  if (theme === "science_lab") {
    return (
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        <defs>
          <linearGradient id="labWall" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
        </defs>
        <rect width="1080" height="1920" fill="url(#labWall)" />
        {/* Glossy lab wall grid */}
        {[180, 360, 540, 720, 900].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="1320" stroke="#94A3B8" strokeWidth="4" opacity="0.6" />
        ))}
        {[240, 480, 720, 960, 1200].map((y) => (
          <line key={y} x1="0" y1={y} x2="1080" y2={y} stroke="#94A3B8" strokeWidth="4" opacity="0.6" />
        ))}
        {/* Mounted glowing data display */}
        <rect x="270" y="210" width="540" height="340" rx="22" fill="#0F172A" stroke="#1E293B" strokeWidth="14" />
        <rect x="305" y="250" width="470" height="90" rx="12" fill="#0284C7" opacity="0.85" />
        <rect x="305" y="365" width="210" height="140" rx="12" fill="#1E293B" />
        <rect x="545" y="365" width="230" height="140" rx="12" fill="#1E293B" />
        {/* Lab counter & floor */}
        <rect x="0" y="1280" width="1080" height="640" fill="#64748B" />
        <rect x="0" y="1250" width="1080" height="44" fill="#334155" stroke="#111116" strokeWidth="8" />
      </svg>
    );
  }

  if (theme === "nature") {
    return (
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        <defs>
          <linearGradient id="natSky" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="65%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#E0F2FE" />
          </linearGradient>
        </defs>
        <rect width="1080" height="1920" fill="url(#natSky)" />
        <circle cx="860" cy="260" r="110" fill="#FEF08A" opacity="0.95" />
        <path d="M 0 1120 Q 300 940 620 1080 Q 860 1180 1080 1020 L 1080 1920 L 0 1920 Z" fill="#22C55E" stroke="#15803D" strokeWidth="8" />
        <path d="M 0 1320 Q 420 1190 780 1310 Q 940 1360 1080 1280 L 1080 1920 L 0 1920 Z" fill="#16A34A" />
      </svg>
    );
  }

  if (theme === "microscopic") {
    return (
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        <defs>
          <radialGradient id="microBg" cx="50%" cy="45%" r="70%">
            <stop offset="0%" stopColor="#1E3A8A" />
            <stop offset="60%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#020617" />
          </radialGradient>
        </defs>
        <rect width="1080" height="1920" fill="url(#microBg)" />
        {[180, 420, 740, 920].map((cx, i) => (
          <circle
            key={i}
            cx={cx}
            cy={320 + i * 310}
            r={95 + i * 25}
            fill="#38BDF8"
            opacity="0.14"
            stroke="#7DD3FC"
            strokeWidth="4"
          />
        ))}
      </svg>
    );
  }

  // Default: Authentic @RicksClips3000 bright glossy 3D spacecraft cabin!
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%">
      <defs>
        <linearGradient id="cabinWall" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="65%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <pattern id="quilted" width="90" height="90" patternUnits="userSpaceOnUse">
          <path d="M 45 0 L 90 45 L 45 90 L 0 45 Z" fill="#B6C2D1" stroke="#64748B" strokeWidth="3" />
        </pattern>
      </defs>
      {/* Upper glossy metallic bulkhead panels */}
      <rect width="1080" height="1920" fill="url(#cabinWall)" />
      {[180, 360, 540, 720, 900].map((x) => (
        <line key={x} x1={x} y1="0" x2={x} y2="1080" stroke="#94A3B8" strokeWidth="4" />
      ))}
      {[260, 520, 780].map((y) => (
        <line key={y} x1="0" y1={y} x2="1080" y2={y} stroke="#94A3B8" strokeWidth="4" />
      ))}
      {/* Overhead colorful 3D stowage bags (blue & orange like @RicksClips3000!) */}
      <rect x="40" y="-20" width="210" height="150" rx="28" fill="#2563EB" stroke="#111116" strokeWidth="8" />
      <rect x="820" y="-20" width="210" height="150" rx="28" fill="#F97316" stroke="#111116" strokeWidth="8" />
      {/* Back-wall glowing Mission Control monitor */}
      <rect x="300" y="130" width="480" height="620" rx="18" fill="#0F172A" stroke="#1E293B" strokeWidth="14" />
      <rect x="332" y="170" width="416" height="110" rx="10" fill="#DC2626" opacity="0.9" />
      <rect x="332" y="305" width="416" height="410" rx="10" fill="#1E293B" />
      <circle cx="440" cy="480" r="44" fill="#38BDF8" opacity="0.25" />
      <circle cx="630" cy="480" r="44" fill="#FACC15" opacity="0.25" />
      {/* Padded quilted lower bulkhead */}
      <rect x="0" y="1080" width="1080" height="460" fill="url(#quilted)" />
      <rect x="0" y="1064" width="1080" height="28" fill="#0EA5E9" stroke="#111116" strokeWidth="6" />
      {/* Glossy spacecraft deck floor */}
      <rect x="0" y="1540" width="1080" height="380" fill="#CBD5E1" />
      <line x1="0" y1="1540" x2="1080" y2="1540" stroke="#475569" strokeWidth="8" />
    </svg>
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
 * Authentic @RicksClips3000 captions:
 * Heavy white sans-serif with thick black outline, 1–3 words at a time,
 * positioned in the lower-middle safe zone (no bulky dark box).
 */
export const RicksCaptionBar: React.FC<{
  words: WordTimingItem[];
  localFrame: number;
  highlightColor?: string;
}> = ({ words, localFrame, highlightColor = "#FACC15" }) => {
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

  const start = Math.floor(activeIdx / 2) * 2;
  const windowWords = words.slice(start, start + 2);

  return (
    <div
      style={{
        position: "absolute",
        bottom: 210,
        left: 48,
        right: 48,
        display: "flex",
        justifyContent: "center",
        gap: 18,
        flexWrap: "wrap",
        zIndex: 90,
        pointerEvents: "none",
      }}
    >
      {windowWords.map((w, idx) => {
        const isCurrent = start + idx === activeIdx;
        return (
          <span
            key={`${start + idx}-${w.word}`}
            style={{
              fontSize: 68,
              fontWeight: 900,
              letterSpacing: "-0.02em",
              color: isCurrent ? "#FFFFFF" : highlightColor,
              WebkitTextStroke: "5px #111116",
              paintOrder: "stroke fill",
              textShadow: "0 8px 20px rgba(0,0,0,0.75)",
              transform: isCurrent ? "scale(1.08)" : "scale(0.98)",
              display: "inline-block",
              lineHeight: 1.05,
            }}
          >
            {w.word}
          </span>
        );
      })}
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
