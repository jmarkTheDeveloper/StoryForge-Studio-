import React from "react";

export type CharacterAnimState =
  | "idle"
  | "walk"
  | "point"
  | "explain"
  | "think"
  | "surprised"
  | "celebrate"
  | "inspect";

export interface CharacterRig2DProps {
  state: CharacterAnimState;
  frame: number;
  isSpeaking: boolean;
  lookX?: number;
  lookY?: number;
}

/**
 * Reusable 8-state SVG Stickman Rig (Rick Clips aesthetic):
 * - Large round white head with bold dark ink outline (#18181B)
 * - Small expressive black eyes, eyebrows, and speech-synced mouths
 * - Thin black articulated arms & legs with deterministic state transitions
 */
export const CharacterRig2D: React.FC<CharacterRig2DProps> = ({
  state,
  frame,
  isSpeaking,
  lookX = 4,
  lookY = 0,
}) => {
  const t = frame * 0.16;
  const isBlink = frame % 86 > 82;
  const bob = state === "celebrate" ? -Math.abs(Math.sin(t * 1.4)) * 18 : Math.sin(t * 0.8) * 3;
  const walkSwing = state === "walk" ? Math.sin(t * 2.2) * 26 : 0;
  const crouch = state === "inspect" ? 26 : 0;
  const lean = state === "inspect" ? 12 : state === "point" ? 8 : 0;

  const cx = 140;
  const headY = 92 + bob + crouch;
  const neckY = 140 + bob + crouch;
  const hipY = 232 + bob + crouch;
  const footY = 328;

  const wave = Math.sin(t * 1.6) * 18;
  let leftArm = `M ${cx} ${neckY + 14} Q ${cx - 32} ${neckY + 46} ${cx - 42} ${neckY + 84}`;
  let rightArm = `M ${cx} ${neckY + 14} Q ${cx + 34} ${neckY + 42} ${cx + 46} ${neckY + 78}`;

  switch (state) {
    case "walk":
      leftArm = `M ${cx} ${neckY + 14} L ${cx - 28 - walkSwing} ${neckY + 72}`;
      rightArm = `M ${cx} ${neckY + 14} L ${cx + 28 + walkSwing} ${neckY + 72}`;
      break;
    case "point":
      leftArm = `M ${cx} ${neckY + 14} L ${cx - 34} ${neckY + 62} L ${cx - 18} ${neckY + 86}`;
      rightArm = `M ${cx} ${neckY + 14} L ${cx + 56} ${neckY - 6} L ${cx + 96} ${neckY - 22 + wave * 0.25}`;
      break;
    case "explain":
      leftArm = `M ${cx} ${neckY + 14} L ${cx - 44} ${neckY + 38 + wave * 0.4} L ${cx - 64} ${neckY + 10 + wave * 0.6}`;
      rightArm = `M ${cx} ${neckY + 14} L ${cx + 46} ${neckY + 34 - wave * 0.4} L ${cx + 72} ${neckY + 8 - wave * 0.6}`;
      break;
    case "think":
      leftArm = `M ${cx} ${neckY + 14} L ${cx - 34} ${neckY + 66}`;
      rightArm = `M ${cx} ${neckY + 14} L ${cx + 42} ${neckY + 36} L ${cx + 16} ${headY + 32}`;
      break;
    case "surprised":
      leftArm = `M ${cx} ${neckY + 14} L ${cx - 56} ${neckY - 8}`;
      rightArm = `M ${cx} ${neckY + 14} L ${cx + 56} ${neckY - 8}`;
      break;
    case "celebrate":
      leftArm = `M ${cx} ${neckY + 14} L ${cx - 52} ${neckY - 36 + wave * 0.3}`;
      rightArm = `M ${cx} ${neckY + 14} L ${cx + 52} ${neckY - 36 - wave * 0.3}`;
      break;
    case "inspect":
      leftArm = `M ${cx} ${neckY + 14} L ${cx - 36} ${neckY + 58}`;
      rightArm = `M ${cx} ${neckY + 14} L ${cx + 62} ${neckY + 56} L ${cx + 92} ${neckY + 76}`;
      break;
    default:
      break;
  }

  const mouthStep = Math.floor(frame / 3) % 3;
  const browY = state === "surprised" || state === "celebrate" ? headY - 22 : headY - 16;

  return (
    <svg width={280} height={360} viewBox="0 0 280 360">
      {/* Ground shadow */}
      <ellipse cx={cx} cy={footY + 6} rx={48} ry={10} fill="rgba(15,23,42,0.28)" />

      {/* Thin articulated black legs */}
      <path
        d={
          state === "inspect"
            ? `M ${cx} ${hipY} L ${cx - 32} ${hipY + 42} L ${cx - 22} ${footY} M ${cx} ${hipY} L ${cx + 34} ${hipY + 42} L ${cx + 26} ${footY}`
            : `M ${cx} ${hipY} L ${cx - 24 + walkSwing} ${footY} M ${cx} ${hipY} L ${cx + 24 - walkSwing} ${footY}`
        }
        stroke="#18181B"
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Torso */}
      <line
        x1={cx + lean * 0.4}
        y1={neckY}
        x2={cx}
        y2={hipY}
        stroke="#18181B"
        strokeWidth={8}
        strokeLinecap="round"
      />

      {/* Articulated arms */}
      <path d={leftArm} stroke="#18181B" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={rightArm} stroke="#18181B" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />

      {/* Large Round White Head */}
      <circle
        cx={cx + lean}
        cy={headY}
        r={46}
        fill="#FFFFFF"
        stroke="#18181B"
        strokeWidth={6}
      />

      {/* Eyebrows */}
      <path
        d={`M ${cx + lean - 22} ${browY} Q ${cx + lean - 14} ${browY - 5} ${cx + lean - 6} ${browY} M ${cx + lean + 6} ${browY} Q ${cx + lean + 14} ${browY - 5} ${cx + lean + 22} ${browY}`}
        stroke="#18181B"
        strokeWidth={3.5}
        strokeLinecap="round"
        fill="none"
      />

      {/* Eyes */}
      {isBlink ? (
        <path
          d={`M ${cx + lean - 20} ${headY - 4} L ${cx + lean - 8} ${headY - 4} M ${cx + lean + 8} ${headY - 4} L ${cx + lean + 20} ${headY - 4}`}
          stroke="#18181B"
          strokeWidth={4}
          strokeLinecap="round"
        />
      ) : (
        <>
          <circle cx={cx + lean - 14 + lookX} cy={headY - 4 + lookY} r={5} fill="#18181B" />
          <circle cx={cx + lean + 14 + lookX} cy={headY - 4 + lookY} r={5} fill="#18181B" />
        </>
      )}

      {/* Expressive Mouth */}
      {state === "surprised" ? (
        <circle cx={cx + lean + 2} cy={headY + 18} r={9} fill="#18181B" />
      ) : isSpeaking && mouthStep !== 2 ? (
        <ellipse
          cx={cx + lean + 2}
          cy={headY + 18}
          rx={mouthStep === 0 ? 11 : 8}
          ry={mouthStep === 0 ? 7 : 4}
          fill="#18181B"
        />
      ) : (
        <path
          d={`M ${cx + lean - 10} ${headY + 16} Q ${cx + lean + 2} ${headY + 26} ${cx + lean + 14} ${headY + 16}`}
          stroke="#18181B"
          strokeWidth={4}
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
};
