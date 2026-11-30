import React, { useEffect, useMemo, useRef, useState } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { interpolate, spring, useVideoConfig } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { PresenterSpec, Prop3D, StoryScene, WordTiming } from "./types";
import {
  createDaytimeSkyTexture,
  createFoliageClusterTexture,
  createMeadowGroundTexture,
} from "./artSprites";
import { SceneProp3D } from "./props3d";

interface ThreeStageProps {
  scene: StoryScene;
  sceneIndex: number;
  localFrame: number;
  words: WordTiming[];
  durFrames: number;
  width: number;
  height: number;
  bgColor: string;
  accentColor: string;
}

/**
 * Single persistent 3D/2.5D Three.js stage:
 * Never unmounts across scene cuts (eliminates WebGL blank-frame flashes).
 */
export const ThreeStage: React.FC<ThreeStageProps> = ({
  scene,
  sceneIndex,
  localFrame,
  words,
  durFrames,
  width,
  height,
}) => {
  const frame = localFrame;
  const { fps } = useVideoConfig();

  const cutFrame = useMemo(() => {
    if (!scene.trigger_word || words.length === 0) return Math.floor(durFrames * 0.45);
    const needle = scene.trigger_word.toLowerCase();
    const hit = words.find((w) => w.word.toLowerCase().includes(needle));
    const leadFrames = Math.round(0.1 * fps);
    return hit
      ? Math.max(4, Math.round((hit.start_ms / 1000) * fps) - leadFrames)
      : Math.floor(durFrames * 0.45);
  }, [scene.trigger_word, words, durFrames, fps]);

  const elapsedMs = (frame / fps) * 1000;
  const isSpeaking = words.some((w) => elapsedMs >= w.start_ms && elapsedMs <= w.end_ms);
  const isPortrait = height > width;

  const skyTex = useMemo(() => createDaytimeSkyTexture(), []);
  const meadowTex = useMemo(() => createMeadowGroundTexture(), []);
  const foliageTex = useMemo(() => createFoliageClusterTexture(), []);

  // Sculpted 3D rolling hill ridges (real 3D geometry for unmistakable camera orbit parallax)
  const nearRidgeGeo = useMemo(() => createSculptedRidgeGeometry(34, 10, 2.4, 0.35), []);
  const farRidgeGeo = useMemo(() => createSculptedRidgeGeometry(48, 14, 4.2, 0.22), []);

  // Explicitly dispose GPU textures & geometries on unmount to prevent VRAM leaks
  useEffect(() => {
    return () => {
      skyTex.dispose();
      meadowTex.dispose();
      foliageTex.dispose();
      nearRidgeGeo.dispose();
      farRidgeGeo.dispose();
    };
  }, [skyTex, meadowTex, foliageTex, nearRidgeGeo, farRidgeGeo]);

  const breeze = Math.sin(frame * 0.05) * 0.04;

  const propsList: Prop3D[] = scene.props_3d ?? [];

  const envTheme = useMemo(() => {
    switch (scene.environment) {
      case "space_station":
        return { bg: "#0F172A", fog: "#1E293B", hillFar: "#1E3A8A", hillNear: "#334155", ground: "#334155", outdoor: false };
      case "science_lab":
        return { bg: "#CBD5E1", fog: "#E2E8F0", hillFar: "#94A3B8", hillNear: "#64748B", ground: "#475569", outdoor: false };
      case "modern_office":
        return { bg: "#E2E8F0", fog: "#F1F5F9", hillFar: "#CBD5E1", hillNear: "#94A3B8", ground: "#9A6B43", outdoor: false };
      case "forest":
        return { bg: "#38BDF8", fog: "#BAE6FD", hillFar: "#15803D", hillNear: "#166534", ground: "#166534", outdoor: true };
      default:
        return { bg: "#93C5FD", fog: "#DBEAFE", hillFar: "#34D399", hillNear: "#22C55E", ground: "#5A9216", outdoor: true };
    }
  }, [scene.environment]);

  return (
    <ThreeCanvas
      width={width}
      height={height}
      shadows
      gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.04 }}
      style={{ position: "absolute", inset: 0 }}
    >
      <color attach="background" args={[envTheme.bg]} />
      <fog attach="fog" args={[envTheme.fog, 15, 36]} />

      {/* Warm Golden-Hour Sunlight + Sky Hemisphere Fill */}
      <hemisphereLight args={["#E0F2FE", "#3F6212", 1.1]} />
      <directionalLight
        position={[7, 11, 6]}
        intensity={1.75}
        color="#FFF5D6"
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
      />
      <directionalLight position={[-6, 5, -5]} intensity={0.7} color="#BAE6FD" />

      <ChoreographedCamera
        sceneIndex={sceneIndex}
        frame={frame}
        durFrames={durFrames}
        cutFrame={cutFrame}
        isPortrait={isPortrait}
      />

      {/* Luminous Sky Backdrop (shown in outdoor environments) */}
      {envTheme.outdoor && (
        <mesh position={[0, 5.5, -20]}>
          <planeGeometry args={[58, 34]} />
          <meshBasicMaterial map={skyTex} />
        </mesh>
      )}

      {/* Real 3D Sculpted Rolling Hills / Backdrop Geometry */}
      <mesh geometry={farRidgeGeo} position={[0, -0.8, -14]} receiveShadow>
        <meshStandardMaterial color={envTheme.hillFar} roughness={0.95} />
      </mesh>
      <mesh geometry={nearRidgeGeo} position={[0, -1.1, -8.5]} receiveShadow>
        <meshStandardMaterial color={envTheme.hillNear} roughness={0.92} />
      </mesh>

      {/* Textured Ground Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.25, 0]} receiveShadow>
        <planeGeometry args={[42, 42]} />
        {envTheme.outdoor ? (
          <meshStandardMaterial map={meadowTex} roughness={0.92} metalness={0.02} />
        ) : (
          <meshStandardMaterial color={envTheme.ground} roughness={0.85} metalness={0.08} />
        )}
      </mesh>

      {/* Mid-ground & Foreground Parallax Foliage Blades */}
      <mesh position={[-3.4, -0.5, -2.8]} rotation={[0, 0.25, breeze]}>
        <planeGeometry args={[3.2, 1.6]} />
        <meshStandardMaterial map={foliageTex} transparent alphaTest={0.08} roughness={0.85} />
      </mesh>
      <mesh position={[3.5, -0.5, -3.1]} rotation={[0, -0.25, -breeze]}>
        <planeGeometry args={[3.4, 1.7]} />
        <meshStandardMaterial map={foliageTex} transparent alphaTest={0.08} roughness={0.85} />
      </mesh>
      {/* Close Foreground Parallax Grass near camera plane */}
      <mesh position={[-1.4, -1.0, 3.6]} rotation={[0, 0.15, breeze * 1.6]}>
        <planeGeometry args={[2.0, 0.95]} />
        <meshStandardMaterial map={foliageTex} transparent alphaTest={0.08} roughness={0.85} />
      </mesh>
      <mesh position={[1.45, -1.0, 3.4]} rotation={[0, -0.15, -breeze * 1.6]}>
        <planeGeometry args={[2.0, 0.95]} />
        <meshStandardMaterial map={foliageTex} transparent alphaTest={0.08} roughness={0.85} />
      </mesh>

      {/* Story-Driven Animated 2.5D Character Rig */}
      {scene.presenter?.enabled !== false && (
        <InkCharacterRig
          sceneIndex={sceneIndex}
          frame={frame}
          fps={fps}
          isSpeaking={isSpeaking}
          targetX={isPortrait ? -1.0 : -1.9}
          scaleFactor={isPortrait ? 3.4 : 3.15}
          spec={scene.presenter ?? { enabled: true, pose: "pointing", expression: "happy" }}
        />
      )}

      {/* Real 3D Multi-Part Scene Props (topic-driven, never hardcoded) */}
      {propsList.slice(0, 3).map((prop, idx) => {
        const needle = (prop.trigger_word || "").toLowerCase();
        const hit = needle ? words.find((w) => w.word.toLowerCase().includes(needle)) : undefined;
        const trig = hit ? Math.max(0, Math.round((hit.start_ms / 1000) * fps) - 3) : idx * 8;
        return (
          <SceneProp3D
            key={`${prop.kind}-${idx}`}
            prop={prop}
            idx={idx}
            frame={frame}
            fps={fps}
            triggerFrame={trig}
            isPortrait={isPortrait}
          />
        );
      })}

      {/* Environment-Matched CC0 3D Prop (only when it fits the scene's environment) */}
      {scene.environment === "modern_office" && (
        <Cc0GltfProp
          url="/cc0-props/kaykit/lamp_table.gltf"
          position={[isPortrait ? 2.1 : 3.4, -1.25, -2.2]}
          scale={1.0}
        />
      )}
      {scene.environment === "science_lab" && (
        <Cc0GltfProp
          url="/cc0-props/kaykit/book_set.gltf"
          position={[isPortrait ? 2.0 : 3.3, -1.25, -2.0]}
          scale={1.1}
        />
      )}
    </ThreeCanvas>
  );
};

/**
 * Distinct, continuous 3D camera choreography per beat so real parallax
 * (foreground grass vs character vs 3D plant vs hills) is clearly visible.
 */
const ChoreographedCamera: React.FC<{
  sceneIndex: number;
  frame: number;
  durFrames: number;
  cutFrame: number;
  isPortrait: boolean;
}> = ({ sceneIndex, frame, durFrames, cutFrame, isPortrait }) => {
  const { camera } = useThree();

  const zBoost = isPortrait ? 1.8 : 0.0;
  const presets: Array<{
    from: [number, number, number];
    to: [number, number, number];
    look: [number, number, number];
  }> = [
    // Beat 0: Wide establishing dolly-in + left-to-right orbit
    {
      from: [-2.1, 2.2, 8.6 + zBoost],
      to: [0.9, 1.4, 6.4 + zBoost],
      look: [0.0, 0.45, 0.0],
    },
    // Beat 1: Low-angle upward arc looking toward sunbeams & plant
    {
      from: [-1.4, 0.65, 6.8 + zBoost],
      to: [1.5, 1.85, 5.7 + zBoost],
      look: [0.35, 0.95, -0.2],
    },
    // Beat 2: Elevated crane-down orbit toward pot & water stream
    {
      from: [2.0, 3.1, 7.6 + zBoost],
      to: [-0.8, 1.15, 6.0 + zBoost],
      look: [0.25, 0.15, 0.1],
    },
    // Beat 3: Tighter side-arc dolly for molecular mechanism
    {
      from: [-1.8, 1.5, 6.5 + zBoost],
      to: [1.3, 1.35, 5.6 + zBoost],
      look: [0.2, 0.65, 0.2],
    },
    // Beat 4+: Celebratory sweeping pullback orbit
    {
      from: [0.7, 1.1, 5.8 + zBoost],
      to: [-1.6, 2.1, 8.2 + zBoost],
      look: [0.0, 0.5, 0.0],
    },
  ];

  const shot = presets[sceneIndex % presets.length];

  useFrame(() => {
    const rawT = Math.min(1, frame / Math.max(1, durFrames));
    // Smootherstep easing with subtle anticipatory snap at cutFrame
    const s = rawT * rawT * rawT * (rawT * (rawT * 6 - 15) + 10);
    const snapOffset = frame >= cutFrame ? 0.08 : 0.0;
    const t = Math.min(1, s + snapOffset * (1 - s));

    const cx = interpolate(t, [0, 1], [shot.from[0], shot.to[0]]);
    const cy = interpolate(t, [0, 1], [shot.from[1], shot.to[1]]);
    const cz = interpolate(t, [0, 1], [shot.from[2], shot.to[2]]);

    camera.position.set(cx, cy, cz);
    camera.lookAt(shot.look[0], shot.look[1], shot.look[2]);
  });

  return null;
};

function createSculptedRidgeGeometry(
  width: number,
  height: number,
  amp: number,
  freq: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 48, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (y > 0) {
      const hill =
        Math.sin(x * freq) * amp + Math.cos(x * freq * 0.55 + 1.2) * (amp * 0.65);
      pos.setY(i, y + hill);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

const Cc0GltfProp: React.FC<{
  url: string;
  position: [number, number, number];
  scale: number;
}> = ({ url, position, scale }) => {
  const [sceneObj, setSceneObj] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let active = true;
    let loadedRoot: THREE.Group | null = null;
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        if (!active) return;
        loadedRoot = gltf.scene;
        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        setSceneObj(gltf.scene);
      },
      undefined,
      () => {}
    );
    return () => {
      active = false;
      if (loadedRoot) {
        loadedRoot.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.geometry?.dispose();
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => m?.dispose?.());
          }
        });
      }
    };
  }, [url]);

  if (!sceneObj) return null;
  return <primitive object={sceneObj} position={position} scale={[scale, scale, scale]} />;
};

/**
 * Varied, story-driven 2.5D character rig:
 * Each beat performs distinct body mechanics (walk-in wave, look-up at sun,
 * crouch-inspect roots, conversational explain, celebratory hop).
 */
const InkCharacterRig: React.FC<{
  sceneIndex: number;
  frame: number;
  fps: number;
  isSpeaking: boolean;
  targetX: number;
  scaleFactor: number;
  spec: PresenterSpec;
}> = ({ sceneIndex, frame, fps, isSpeaking, targetX, scaleFactor, spec }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const { camera } = useThree();

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.quaternion.copy(camera.quaternion);
    }
  });

  const beatMode = sceneIndex % 5;
  const walkProgress = Math.min(1, frame / 18);
  const currentX =
    beatMode === 0
      ? interpolate(walkProgress, [0, 1], [targetX - 1.4, targetX])
      : beatMode === 1
      ? interpolate(walkProgress, [0, 1], [targetX - 0.35, targetX + 0.15])
      : targetX;
  const isWalking = walkProgress < 1 && (beatMode === 0 || beatMode === 1);

  const animStep = Math.floor(frame / 2);
  const isBlink = frame % 84 > 80;
  const mouthState: "closed" | "mid" | "open" | "wide" = !isSpeaking
    ? "closed"
    : animStep % 4 === 0
    ? "open"
    : animStep % 4 === 1
    ? "wide"
    : animStep % 4 === 2
    ? "mid"
    : "closed";

  // Reuse ONE persistent canvas + ONE GPU texture across all frames (prevents ~1GB VRAM leak!)
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 768;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useMemo(() => {
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 512, 768);

    const t = animStep * 0.24;
    const sway = Math.sin(t) * 10;
    const crouchY = beatMode === 2 ? 48 : 0;
    const hopY = beatMode === 4 ? Math.abs(Math.sin(t * 1.5)) * -30 : 0;
    const lean = beatMode === 2 ? 22 : beatMode === 1 ? -10 : Math.sin(t) * 8;
    const walkSwing = isWalking ? Math.sin(t * 2.5) * 34 : 0;
    const headTilt =
      beatMode === 1
        ? -0.22
        : beatMode === 2
        ? 0.2
        : Math.sin(t * 0.9) * 0.08;

    const cx = 256 + sway * 0.5;
    const cy = 240 + crouchY + hopY;

    const strokeInkAndFill = (draw: () => void, fill = "#FFFFFF", lw = 22) => {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#241726";
      ctx.lineWidth = lw + 12;
      draw();
      ctx.stroke();
      ctx.strokeStyle = fill;
      ctx.lineWidth = lw;
      draw();
      ctx.stroke();
    };

    // Ground shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
    ctx.beginPath();
    ctx.ellipse(cx, 692, 86, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Articulated Legs (bent knees when crouching in Beat 2!)
    strokeInkAndFill(() => {
      ctx.beginPath();
      if (beatMode === 2) {
        ctx.moveTo(cx - 12, cy + 195);
        ctx.lineTo(cx - 65, cy + 285);
        ctx.lineTo(cx - 48, 675);
        ctx.moveTo(cx + 12, cy + 195);
        ctx.lineTo(cx + 75, cy + 285);
        ctx.lineTo(cx + 56, 675);
      } else {
        ctx.moveTo(cx - 12, cy + 200);
        ctx.lineTo(cx - 46 + walkSwing, cy + 315);
        ctx.lineTo(cx - 58 + walkSwing * 1.2, cy + 415);
        ctx.moveTo(cx + 12, cy + 200);
        ctx.lineTo(cx + 48 - walkSwing, cy + 315);
        ctx.lineTo(cx + 62 - walkSwing * 1.2, cy + 415);
      }
    });

    // Stylized Torso with beat-driven lean
    ctx.save();
    ctx.translate(cx + lean * 0.45, cy + 125);
    ctx.rotate(lean * 0.006);
    ctx.beginPath();
    ctx.roundRect(-34, -78, 68, 162, 28);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#241726";
    ctx.stroke();
    ctx.restore();

    // Distinct Beat-Driven Arm Acting
    const wave = Math.sin(t * 1.7) * 26;
    strokeInkAndFill(() => {
      ctx.beginPath();
      if (beatMode === 0) {
        // Enthusiastic wave
        ctx.moveTo(cx - 28, cy + 72);
        ctx.lineTo(cx - 82, cy + 142);
        ctx.lineTo(cx - 60, cy + 190);
        ctx.moveTo(cx + 28, cy + 72);
        ctx.lineTo(cx + 98, cy + 10);
        ctx.lineTo(cx + 126 + wave, cy - 62);
      } else if (beatMode === 1) {
        // Looking up & pointing toward the sky / sunbeams
        ctx.moveTo(cx - 28, cy + 72);
        ctx.lineTo(cx - 62, cy + 125);
        ctx.lineTo(cx - 32, cy + 168);
        ctx.moveTo(cx + 28, cy + 72);
        ctx.lineTo(cx + 92, cy - 18);
        ctx.lineTo(cx + 148, cy - 95 + wave * 0.35);
      } else if (beatMode === 2) {
        // Crouching & gesturing downward toward roots/water
        ctx.moveTo(cx - 28, cy + 72);
        ctx.lineTo(cx - 75, cy + 135);
        ctx.lineTo(cx - 48, cy + 180);
        ctx.moveTo(cx + 32, cy + 72);
        ctx.lineTo(cx + 115, cy + 128);
        ctx.lineTo(cx + 168, cy + 162 + wave * 0.3);
      } else if (beatMode === 4) {
        // Joyful celebration sweep
        ctx.moveTo(cx - 28, cy + 72);
        ctx.lineTo(cx - 96, cy + 4 + wave * 0.4);
        ctx.lineTo(cx - 122, cy - 64 - wave * 0.5);
        ctx.moveTo(cx + 28, cy + 72);
        ctx.lineTo(cx + 96, cy + 4 - wave * 0.4);
        ctx.lineTo(cx + 122, cy - 64 + wave * 0.5);
      } else {
        // Conversational two-hand explaining
        ctx.moveTo(cx - 28, cy + 72);
        ctx.lineTo(cx - 88, cy + 110 + wave * 0.6);
        ctx.lineTo(cx - 116, cy + 64 + wave * 0.8);
        ctx.moveTo(cx + 28, cy + 72);
        ctx.lineTo(cx + 96, cy + 102 - wave * 0.6);
        ctx.lineTo(cx + 140, cy + 54 - wave * 0.8);
      }
    });

    // Head with beat-specific gaze & tilt
    ctx.save();
    ctx.translate(cx + lean * 0.8, cy - 28);
    ctx.rotate(headTilt);

    ctx.beginPath();
    ctx.arc(0, 0, 84, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 11;
    ctx.strokeStyle = "#241726";
    ctx.stroke();

    const eyeY = beatMode === 1 ? -16 : beatMode === 2 ? 4 : -6;
    const browLift = beatMode === 4 || beatMode === 1 ? -9 : isSpeaking ? -4 : 0;

    ctx.lineWidth = 6;
    ctx.strokeStyle = "#241726";
    ctx.beginPath();
    ctx.moveTo(-42, eyeY - 26 + browLift);
    ctx.quadraticCurveTo(-26, eyeY - 36 + browLift, -12, eyeY - 26 + browLift);
    ctx.moveTo(12, eyeY - 26 + browLift);
    ctx.quadraticCurveTo(26, eyeY - 36 + browLift, 42, eyeY - 26 + browLift);
    ctx.stroke();

    if (isBlink) {
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-40, eyeY);
      ctx.lineTo(-14, eyeY);
      ctx.moveTo(14, eyeY);
      ctx.lineTo(40, eyeY);
      ctx.stroke();
    } else {
      for (const ex of [-22, 30]) {
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 12, 16, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#241726";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 3, eyeY - 6, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
      }
    }

    if (mouthState === "wide") {
      ctx.beginPath();
      ctx.ellipse(2, 34, 22, 16, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#241726";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(2, 42, 12, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#FB7185";
      ctx.fill();
    } else if (mouthState === "open") {
      ctx.beginPath();
      ctx.ellipse(2, 34, 16, 12, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#241726";
      ctx.fill();
    } else if (mouthState === "mid") {
      ctx.beginPath();
      ctx.ellipse(2, 34, 15, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#241726";
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(2, 24, 22, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#241726";
      ctx.stroke();
    }

    ctx.restore();

    texture.needsUpdate = true;
  }, [canvas, texture, beatMode, animStep, isWalking, isBlink, mouthState, spec.pose, spec.expression]);

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });

  return (
    <mesh
      ref={meshRef}
      position={[currentX, 0.45, 0.8]}
      scale={[scaleFactor * 0.66 * enter, scaleFactor * enter, 1]}
      castShadow
    >
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial
        map={texture}
        transparent
        alphaTest={0.05}
        roughness={0.8}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};
