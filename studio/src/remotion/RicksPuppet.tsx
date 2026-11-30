import React from "react";
import { spring, useVideoConfig } from "remotion";
import type { WordTimingItem } from "./MotionKit";

export type PuppetExpression = "skeptical" | "shocked" | "smirk" | "happy" | "annoyed" | "talking";
export type PuppetHat = "captain" | "goggles" | "messy_hair" | "beanie" | "lab_hair" | "none";
export type PuppetPose = "explaining" | "pointing" | "shocked" | "crossed" | "holding";
export type PuppetProp = "magnet" | "clipboard" | "drink" | "beaker" | "magnifying" | "none";

export interface RicksCharacterSpec {
  name?: string;
  shirtColor: string;
  hat?: PuppetHat;
  expression?: PuppetExpression;
  pose?: PuppetPose;
  prop?: PuppetProp;
  badge?: string;
  /** Horizontal position in % of frame width (e.g. 24, 50, 76) */
  xPercent: number;
  /** Vertical baseline in % from top (default 68) */
  yPercent?: number;
  scale?: number;
  speaking?: boolean;
  delay?: number;
}

/**
 * Authentic @RicksClips3000-style 2.5D cartoon character puppet:
 * - Bold #111116 ink outlines, oversized circular white head, pill-shaped colored uniform
 * - Comic micro-expressions (skeptical half-lids, eye-roll, wide-eyed shock, smirk)
 * - Distinct hats/hair, badges, held props, grounded shadow, and TTS lip-sync
 */
export const RicksPuppet: React.FC<{
  spec: RicksCharacterSpec;
  localFrame: number;
  words?: WordTimingItem[];
}> = ({ spec, localFrame, words = [] }) => {
  const { fps } = useVideoConfig();
  const delay = spec.delay ?? 0;
  const f = Math.max(0, localFrame - delay);
  const enter = spring({ frame: f, fps, config: { damping: 13, stiffness: 150 } });

  const elapsedMs = (localFrame / fps) * 1000;
  const isSpeakingNow =
    Boolean(spec.speaking) &&
    words.some((w) => elapsedMs >= w.start_ms && elapsedMs <= w.end_ms);

  const bob = Math.sin(localFrame * 0.11 + spec.xPercent) * 4;
  const gesture = Math.sin(localFrame * 0.22 + spec.xPercent) * 14;
  const isBlink = (localFrame + Math.round(spec.xPercent)) % 92 > 88;
  const mouthStep = Math.floor(localFrame / 3) % 3;

  const scale = (spec.scale ?? 1.0) * (0.85 + 0.15 * enter);
  const yPct = spec.yPercent ?? 68;
  const expr = spec.expression ?? "smirk";
  const pose = spec.pose ?? "explaining";
  const hat = spec.hat ?? "none";
  const prop = spec.prop ?? "none";

  // Arm paths based on pose
  let leftArm = `M 110 218 Q 74 252 66 296`;
  let rightArm = `M 190 218 Q 226 248 234 292`;

  if (pose === "pointing") {
    leftArm = `M 110 218 Q 74 252 72 296`;
    rightArm = `M 190 218 Q 238 196 274 ${174 + gesture * 0.4}`;
  } else if (pose === "shocked") {
    leftArm = `M 110 218 Q 62 178 52 ${134 + gesture * 0.3}`;
    rightArm = `M 190 218 Q 238 178 248 ${134 - gesture * 0.3}`;
  } else if (pose === "explaining") {
    leftArm = `M 110 218 Q 66 230 56 ${192 + gesture * 0.6}`;
    rightArm = `M 190 218 Q 234 226 244 ${188 - gesture * 0.6}`;
  } else if (pose === "crossed") {
    leftArm = `M 110 218 Q 130 258 176 246`;
    rightArm = `M 190 218 Q 168 258 124 246`;
  } else if (pose === "holding") {
    leftArm = `M 110 218 Q 72 246 82 288`;
    rightArm = `M 190 218 Q 224 236 226 206`;
  }

  return (
    <div
      style={{
        position: "absolute",
        left: `${spec.xPercent}%`,
        top: `${yPct}%`,
        width: 340,
        height: 460,
        transform: `translate(-50%, -50%) translateY(${bob}px) scale(${scale})`,
        opacity: enter,
        pointerEvents: "none",
        zIndex: Math.round(yPct),
      }}
    >
      <svg viewBox="0 0 300 420" width="100%" height="100%" style={{ overflow: "visible" }}>
        {/* Grounded 3D-integrated drop shadow */}
        <ellipse cx="150" cy="396" rx="72" ry="16" fill="rgba(5, 8, 16, 0.48)" />

        {/* Stick Legs (bold dark ink) */}
        <path
          d="M 130 310 L 122 390 M 170 310 L 178 390"
          stroke="#111116"
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
        />

        {/* Pill-Shaped Colored Shirt / Uniform Torso */}
        <rect
          x="104"
          y="184"
          width="92"
          height="134"
          rx="42"
          fill={spec.shirtColor}
          stroke="#111116"
          strokeWidth="8"
        />
        {/* Subtle 2.5D shading highlight on torso */}
        <path
          d="M 122 204 Q 116 250 122 296"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
        />
        {/* Optional chest badge / nametag */}
        {spec.badge ? (
          <g transform="translate(154, 224)">
            <rect
              x="-24"
              y="-11"
              width="48"
              height="22"
              rx="4"
              fill="#F8FAFC"
              stroke="#111116"
              strokeWidth="3"
            />
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fill="#111116"
              fontFamily="system-ui, sans-serif"
            >
              {spec.badge.slice(0, 7)}
            </text>
          </g>
        ) : null}

        {/* Expressive Stick Arms */}
        <path d={leftArm} stroke="#111116" strokeWidth="11" strokeLinecap="round" fill="none" />
        <path d={rightArm} stroke="#111116" strokeWidth="11" strokeLinecap="round" fill="none" />

        {/* Optional Held Prop */}
        {prop === "magnet" && (
          <g transform="translate(216, 178) rotate(-14)">
            <rect x="0" y="0" width="38" height="26" rx="4" fill="#EF4444" stroke="#111116" strokeWidth="4" />
            <rect x="38" y="0" width="38" height="26" rx="4" fill="#3B82F6" stroke="#111116" strokeWidth="4" />
            <text x="19" y="18" textAnchor="middle" fontSize="14" fontWeight="900" fill="#FFF">N</text>
            <text x="57" y="18" textAnchor="middle" fontSize="14" fontWeight="900" fill="#FFF">S</text>
          </g>
        )}
        {prop === "clipboard" && (
          <g transform="translate(204, 198) rotate(8)">
            <rect x="0" y="0" width="48" height="62" rx="6" fill="#F8FAFC" stroke="#111116" strokeWidth="4" />
            <rect x="13" y="-6" width="22" height="12" rx="3" fill="#94A3B8" stroke="#111116" strokeWidth="3" />
            <line x1="10" y1="20" x2="38" y2="20" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
            <line x1="10" y1="34" x2="34" y2="34" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
            <line x1="10" y1="48" x2="28" y2="48" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}
        {prop === "drink" && (
          <g transform="translate(206, 194) rotate(-8)">
            <rect x="0" y="0" width="44" height="58" rx="6" fill="#38BDF8" stroke="#111116" strokeWidth="4" />
            <rect x="6" y="18" width="32" height="22" rx="3" fill="#FACC15" />
            <line x1="22" y1="0" x2="10" y2="-22" stroke="#EF4444" strokeWidth="5" strokeLinecap="round" />
          </g>
        )}
        {prop === "beaker" && (
          <g transform="translate(210, 188)">
            <path d="M 14 0 L 30 0 L 42 46 Q 44 54 36 54 L 8 54 Q 0 54 2 46 Z" fill="#E0F2FE" stroke="#111116" strokeWidth="4" />
            <path d="M 6 32 L 38 32 L 41 46 Q 42 52 36 52 L 8 52 Q 2 52 3 46 Z" fill="#4ADE80" />
          </g>
        )}
        {prop === "magnifying" && (
          <g transform="translate(216, 174)">
            <line x1="28" y1="28" x2="48" y2="52" stroke="#111116" strokeWidth="8" strokeLinecap="round" />
            <circle cx="16" cy="16" r="22" fill="rgba(186,230,253,0.65)" stroke="#111116" strokeWidth="5" />
          </g>
        )}

        {/* Oversized White Cartoon Head (Signature @RicksClips3000 silhouette) */}
        <circle cx="150" cy="118" r="68" fill="#FFFFFF" stroke="#111116" strokeWidth="8" />
        {/* Soft rim shading inside head */}
        <path
          d="M 102 152 A 56 56 0 0 0 198 152"
          stroke="rgba(148, 163, 184, 0.25)"
          strokeWidth="10"
          strokeLinecap="round"
          fill="none"
        />

        {/* Eyes & Eyebrows (Comic micro-expressions) */}
        {isBlink ? (
          <g stroke="#111116" strokeWidth="6" strokeLinecap="round">
            <line x1="118" y1="112" x2="138" y2="112" />
            <line x1="162" y1="112" x2="182" y2="112" />
          </g>
        ) : expr === "skeptical" || expr === "annoyed" ? (
          <g>
            {/* Half-lidded skeptical eyes */}
            <circle cx="128" cy="114" r="7" fill="#111116" />
            <circle cx="172" cy="114" r="7" fill="#111116" />
            <line x1="114" y1="103" x2="142" y2="105" stroke="#111116" strokeWidth="6" strokeLinecap="round" />
            <line x1="158" y1="105" x2="186" y2="101" stroke="#111116" strokeWidth="6" strokeLinecap="round" />
          </g>
        ) : expr === "shocked" ? (
          <g>
            <circle cx="128" cy="110" r="11" fill="#111116" />
            <circle cx="124" cy="106" r="3.5" fill="#FFFFFF" />
            <circle cx="172" cy="110" r="11" fill="#111116" />
            <circle cx="168" cy="106" r="3.5" fill="#FFFFFF" />
            <path d="M 114 90 Q 128 80 140 90" stroke="#111116" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M 160 90 Q 172 80 186 90" stroke="#111116" strokeWidth="5" fill="none" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <circle cx="128" cy="112" r="8" fill="#111116" />
            <circle cx="125" cy="109" r="2.5" fill="#FFFFFF" />
            <circle cx="172" cy="112" r="8" fill="#111116" />
            <circle cx="169" cy="109" r="2.5" fill="#FFFFFF" />
            <path d="M 116 95 Q 128 90 140 96" stroke="#111116" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M 160 96 Q 172 90 184 95" stroke="#111116" strokeWidth="5" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* Mouth (Lip-synced when speaking, otherwise comic expression) */}
        {isSpeakingNow ? (
          mouthStep === 0 ? (
            <ellipse cx="150" cy="145" rx="15" ry="12" fill="#111116" />
          ) : mouthStep === 1 ? (
            <g>
              <ellipse cx="150" cy="146" rx="19" ry="15" fill="#111116" />
              <ellipse cx="150" cy="154" rx="10" ry="5" fill="#FB7185" />
            </g>
          ) : (
            <ellipse cx="150" cy="145" rx="13" ry="6" fill="#111116" />
          )
        ) : expr === "shocked" ? (
          <ellipse cx="150" cy="148" rx="16" ry="19" fill="#111116" />
        ) : expr === "skeptical" || expr === "annoyed" ? (
          <path d="M 134 148 Q 150 142 168 148" stroke="#111116" strokeWidth="6" fill="none" strokeLinecap="round" />
        ) : (
          <path d="M 132 142 Q 150 158 168 142" stroke="#111116" strokeWidth="6" fill="none" strokeLinecap="round" />
        )}

        {/* Distinct Hat / Hair */}
        {hat === "captain" && (
          <g transform="translate(150, 56)">
            <ellipse cx="0" cy="14" rx="68" ry="16" fill="#1E3A8A" stroke="#111116" strokeWidth="6" />
            <path d="M -52 10 L -44 -26 Q 0 -38 44 -26 L 52 10 Z" fill="#2563EB" stroke="#111116" strokeWidth="6" />
            <circle cx="0" cy="-8" r="10" fill="#FACC15" stroke="#111116" strokeWidth="4" />
          </g>
        )}
        {hat === "goggles" && (
          <g transform="translate(150, 74)">
            <rect x="-56" y="-12" width="112" height="24" rx="10" fill="#334155" stroke="#111116" strokeWidth="5" />
            <circle cx="-24" cy="0" r="18" fill="#38BDF8" stroke="#D97706" strokeWidth="6" />
            <circle cx="24" cy="0" r="18" fill="#38BDF8" stroke="#D97706" strokeWidth="6" />
            <circle cx="-28" cy="-5" r="5" fill="rgba(255,255,255,0.75)" />
            <circle cx="20" cy="-5" r="5" fill="rgba(255,255,255,0.75)" />
          </g>
        )}
        {hat === "messy_hair" && (
          <path
            d="M 88 86 Q 94 42 128 52 Q 150 28 176 50 Q 208 42 212 86 Q 186 70 150 74 Q 114 70 88 86 Z"
            fill="#92400E"
            stroke="#111116"
            strokeWidth="6"
            strokeLinejoin="round"
          />
        )}
        {hat === "beanie" && (
          <g transform="translate(150, 62)">
            <path d="M -60 14 Q -58 -36 0 -36 Q 58 -36 60 14 Z" fill="#EA580C" stroke="#111116" strokeWidth="6" />
            <rect x="-64" y="4" width="128" height="20" rx="10" fill="#C2410C" stroke="#111116" strokeWidth="6" />
          </g>
        )}
        {hat === "lab_hair" && (
          <path
            d="M 84 94 Q 78 44 114 48 Q 148 20 184 46 Q 222 44 216 94 Q 194 68 150 70 Q 106 68 84 94 Z"
            fill="#E2E8F0"
            stroke="#111116"
            strokeWidth="6"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
};

/**
 * Convenience wrapper to stage 1–3 @RicksClips3000 characters inside any 3D room.
 */
export const RicksCastStage: React.FC<{
  characters: RicksCharacterSpec[];
  localFrame: number;
  words?: WordTimingItem[];
}> = ({ characters, localFrame, words = [] }) => {
  return (
    <>
      {characters.slice(0, 3).map((spec, idx) => (
        <RicksPuppet
          key={`${spec.name || "char"}-${idx}`}
          spec={spec}
          localFrame={localFrame}
          words={words}
        />
      ))}
    </>
  );
};
