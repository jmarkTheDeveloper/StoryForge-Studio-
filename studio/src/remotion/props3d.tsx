import React, { useMemo } from "react";
import * as THREE from "three";
import { spring } from "remotion";
import type { Prop3D } from "./types";

/**
 * Real grounded 3D multi-part meshes that sit inside the 3D world,
 * cast & receive shadows, and react to warm sunlight—zero 2D label pills.
 */

function createVeinedLeafTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, "#15803D");
  g.addColorStop(0.5, "#22C55E");
  g.addColorStop(1, "#4ADE80");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(187, 247, 208, 0.75)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(12, 128);
  ctx.lineTo(244, 128);
  for (let x = 44; x <= 204; x += 36) {
    ctx.moveTo(x, 128);
    ctx.lineTo(x + 26, 62);
    ctx.moveTo(x, 128);
    ctx.lineTo(x + 26, 194);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTerracottaTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#C2410C";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 2 === 0 ? "rgba(251, 146, 60, 0.22)" : "rgba(124, 45, 18, 0.25)";
    ctx.fillRect(x, y, 4, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Grounded 3D potted plant with sculpted terracotta pot, curved TubeGeometry stem, and 6 veined 3D leaves. */
export const Plant3D: React.FC<{
  position: [number, number, number];
  scale: number;
  frame: number;
}> = ({ position, scale, frame }) => {
  const leafTex = useMemo(() => createVeinedLeafTexture(), []);
  const potTex = useMemo(() => createTerracottaTexture(), []);

  const potGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.58, 0.0),
      new THREE.Vector2(0.74, 0.78),
      new THREE.Vector2(0.84, 0.82),
      new THREE.Vector2(0.84, 0.98),
      new THREE.Vector2(0.68, 0.98),
      new THREE.Vector2(0.66, 0.86),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  const stemGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.85, 0),
      new THREE.Vector3(-0.08, 1.45, 0.06),
      new THREE.Vector3(0.06, 2.05, -0.04),
      new THREE.Vector3(0.02, 2.55, 0.02),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.075, 10, false);
  }, []);

  const leafGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.28, 0.22, 0.78, 0.26, 1.05, 0);
    shape.bezierCurveTo(0.78, -0.26, 0.28, -0.22, 0, 0);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    geo.computeVertexNormals();
    return geo;
  }, []);

  const sway = Math.sin(frame * 0.06) * 0.06;

  const leaves = [
    { pos: [0.02, 1.42, 0.04], rot: [0.35, 0.25, 0.25 + sway], s: 1.05 },
    { pos: [-0.04, 1.55, -0.02], rot: [0.3, 2.85, 0.3 - sway], s: 0.98 },
    { pos: [0.04, 1.92, 0.08], rot: [0.25, 1.15, 0.2 + sway], s: 0.92 },
    { pos: [-0.02, 2.02, -0.06], rot: [0.28, -1.35, 0.25 - sway], s: 0.88 },
    { pos: [0.03, 2.35, 0.02], rot: [0.18, 0.4, 0.45 + sway], s: 0.76 },
    { pos: [0.0, 2.42, -0.02], rot: [0.22, 2.6, 0.42 - sway], s: 0.72 },
  ];

  return (
    <group position={position} scale={[scale, scale, scale]}>
      <mesh geometry={potGeo} castShadow receiveShadow>
        <meshStandardMaterial map={potTex} roughness={0.82} metalness={0.04} />
      </mesh>
      {/* Rich soil surface */}
      <mesh position={[0, 0.88, 0]} receiveShadow>
        <cylinderGeometry args={[0.68, 0.68, 0.08, 24]} />
        <meshStandardMaterial color="#451A03" roughness={0.96} />
      </mesh>
      {/* Curved organic stem */}
      <mesh geometry={stemGeo} castShadow>
        <meshStandardMaterial color="#15803D" roughness={0.62} />
      </mesh>
      {/* 6 sculpted 3D veined leaves */}
      {leaves.map((lf, i) => (
        <mesh
          key={i}
          geometry={leafGeo}
          position={lf.pos as [number, number, number]}
          rotation={lf.rot as [number, number, number]}
          scale={[lf.s, lf.s, lf.s]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial map={leafTex} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

/** Directional volumetric golden sunbeams streaming diagonally onto the scene. */
export const SunBeams3D: React.FC<{
  position: [number, number, number];
  scale: number;
  frame: number;
}> = ({ position, scale, frame }) => {
  const pulse = 1 + Math.sin(frame * 0.08) * 0.06;
  return (
    <group position={position} scale={[scale, scale, scale]}>
      {/* Warm radiant solar core */}
      <mesh scale={[pulse, pulse, pulse]}>
        <dodecahedronGeometry args={[0.62, 2]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#F59E0B"
          emissiveIntensity={1.25}
          roughness={0.3}
        />
      </mesh>
      {/* Soft diagonal volumetric light shafts */}
      {[-0.35, 0, 0.35].map((offset, i) => (
        <mesh
          key={i}
          position={[-0.9 + offset, -2.2, 0.1 * i]}
          rotation={[0, 0, -0.42]}
        >
          <cylinderGeometry args={[0.16, 0.65, 4.8, 16, 1, true]} />
          <meshBasicMaterial
            color="#FEF3C7"
            transparent
            opacity={0.14 + (i === 1 ? 0.06 : 0)}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
};

/** Animated 3D glossy teardrop stream flowing downward/upward with splash rings. */
export const WaterFlow3D: React.FC<{
  position: [number, number, number];
  scale: number;
  frame: number;
}> = ({ position, scale, frame }) => {
  const dropGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, -0.22),
      new THREE.Vector2(0.16, -0.15),
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.09, 0.18),
      new THREE.Vector2(0.0, 0.32),
    ];
    return new THREE.LatheGeometry(pts, 18);
  }, []);

  const drops = [0, 1, 2, 3, 4];
  return (
    <group position={position} scale={[scale, scale, scale]}>
      {drops.map((i) => {
        const cycle = ((frame * 0.035 + i * 0.2) % 1);
        const y = 1.6 - cycle * 2.4;
        const x = Math.sin(i * 2.2) * 0.38;
        const z = Math.cos(i * 1.9) * 0.28;
        const s = 0.75 + Math.sin(cycle * Math.PI) * 0.35;
        return (
          <mesh
            key={i}
            geometry={dropGeo}
            position={[x, y, z]}
            scale={[s, s, s]}
            castShadow
          >
            <meshStandardMaterial
              color="#38BDF8"
              emissive="#0284C7"
              emissiveIntensity={0.25}
              roughness={0.12}
              metalness={0.15}
            />
          </mesh>
        );
      })}
    </group>
  );
};

/** Multi-part 3D molecular / hexagonal glucose model casting & receiving light. */
export const Molecule3D: React.FC<{
  kind: "molecule" | "crystal";
  position: [number, number, number];
  scale: number;
  color: string;
  frame: number;
}> = ({ kind, position, scale, color, frame }) => {
  const rotY = frame * 0.025;
  const rotX = Math.sin(frame * 0.02) * 0.25;

  if (kind === "crystal") {
    // 6-carbon hexagonal 3D Glucose ring with glowing golden energy bonds
    const ringNodes = Array.from({ length: 6 }).map((_, i) => {
      const a = (i * Math.PI) / 3;
      return [Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0] as [number, number, number];
    });
    return (
      <group position={position} scale={[scale, scale, scale]} rotation={[rotX, rotY, 0]}>
        {ringNodes.map((pos, i) => {
          const next = ringNodes[(i + 1) % 6];
          const mid: [number, number, number] = [
            (pos[0] + next[0]) / 2,
            (pos[1] + next[1]) / 2,
            0,
          ];
          const angle = Math.atan2(next[1] - pos[1], next[0] - pos[0]) - Math.PI / 2;
          return (
            <React.Fragment key={i}>
              <mesh position={pos} castShadow>
                <dodecahedronGeometry args={[0.17, 1]} />
                <meshStandardMaterial
                  color="#FACC15"
                  emissive="#D97706"
                  emissiveIntensity={0.35}
                  roughness={0.25}
                  metalness={0.3}
                />
              </mesh>
              <mesh position={mid} rotation={[0, 0, angle]} castShadow>
                <cylinderGeometry args={[0.045, 0.045, 0.65, 10]} />
                <meshStandardMaterial color="#FEF08A" roughness={0.3} metalness={0.2} />
              </mesh>
            </React.Fragment>
          );
        })}
      </group>
    );
  }

  // 3D triatomic bonded molecule (CO2 / O2)
  return (
    <group position={position} scale={[scale, scale, scale]} rotation={[rotX, rotY, 0]}>
      <mesh castShadow>
        <dodecahedronGeometry args={[0.26, 2]} />
        <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.35} />
      </mesh>
      {[-0.58, 0.58].map((ox, i) => (
        <React.Fragment key={i}>
          <mesh position={[ox, 0, 0]} castShadow>
            <dodecahedronGeometry args={[0.22, 2]} />
            <meshStandardMaterial
              color={color || "#38BDF8"}
              emissive={color || "#0284C7"}
              emissiveIntensity={0.2}
              roughness={0.22}
              metalness={0.25}
            />
          </mesh>
          <mesh position={[ox * 0.5, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, 0.5, 8]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.35} />
          </mesh>
          <mesh position={[ox * 0.5, -0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, 0.5, 8]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.35} />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
};

export const SceneProp3D: React.FC<{
  prop: Prop3D;
  idx: number;
  frame: number;
  fps: number;
  triggerFrame: number;
  isPortrait: boolean;
}> = ({ prop, idx, frame, fps, triggerFrame, isPortrait }) => {
  const pop = spring({
    frame: Math.max(0, frame - triggerFrame),
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const baseScale = (isPortrait ? 0.92 : 1.05) * Math.min(1.15, prop.scale ?? 1.0) * pop;
  const floatY = Math.sin(frame * 0.07 + idx * 1.4) * 0.1;

  if (prop.kind === "plant") {
    return (
      <Plant3D
        position={[isPortrait ? 0.95 : 1.55, -1.25, 0.1]}
        scale={baseScale}
        frame={frame}
      />
    );
  }
  if (prop.kind === "sun") {
    return (
      <SunBeams3D
        position={[isPortrait ? 1.4 : 2.5, 2.75, -0.8]}
        scale={baseScale}
        frame={frame}
      />
    );
  }
  if (prop.kind === "water") {
    return (
      <WaterFlow3D
        position={[isPortrait ? 0.95 : 1.55, 0.35, 0.35]}
        scale={baseScale}
        frame={frame}
      />
    );
  }
  if (prop.kind === "rocket") {
    const lift = Math.sin(frame * 0.08) * 0.18;
    return (
      <group
        position={[isPortrait ? 1.05 : 1.7, 0.35 + lift, 0.25]}
        scale={[baseScale, baseScale, baseScale]}
        rotation={[0, frame * 0.02, -0.18]}
      >
        <mesh castShadow>
          <cylinderGeometry args={[0.32, 0.36, 1.45, 20]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh position={[0, 1.02, 0]} castShadow>
          <coneGeometry args={[0.32, 0.62, 20]} />
          <meshStandardMaterial color="#EF4444" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.2, 0.31]}>
          <cylinderGeometry args={[0.14, 0.14, 0.05, 16]} />
          <meshStandardMaterial color="#38BDF8" emissive="#0284C7" emissiveIntensity={0.5} />
        </mesh>
        <mesh position={[0, -0.95, 0]}>
          <coneGeometry args={[0.24, 0.55, 16]} />
          <meshStandardMaterial color="#FACC15" emissive="#F97316" emissiveIntensity={1.1} />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "planet") {
    return (
      <group
        position={[isPortrait ? 1.0 : 1.75, 0.95 + floatY, 0.2]}
        scale={[baseScale, baseScale, baseScale]}
        rotation={[0.28, frame * 0.015, 0.12]}
      >
        <mesh castShadow>
          <dodecahedronGeometry args={[0.68, 3]} />
          <meshStandardMaterial color={prop.color ?? "#38BDF8"} roughness={0.55} />
        </mesh>
        <mesh rotation={[Math.PI / 2.2, 0, 0]}>
          <torusGeometry args={[1.05, 0.09, 10, 40]} />
          <meshStandardMaterial color="#FDE68A" roughness={0.45} />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "coffee" || prop.kind === "mug") {
    return (
      <group
        position={[isPortrait ? 1.0 : 1.65, -0.55, 0.3]}
        scale={[baseScale, baseScale, baseScale]}
        rotation={[0, frame * 0.018, 0]}
      >
        <mesh castShadow>
          <cylinderGeometry args={[0.48, 0.42, 0.95, 24]} />
          <meshStandardMaterial color={prop.color ?? "#F8FAFC"} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.44, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.08, 24]} />
          <meshStandardMaterial color="#451A03" roughness={0.25} />
        </mesh>
        <mesh position={[0.48, 0.02, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <torusGeometry args={[0.24, 0.06, 12, 24, Math.PI]} />
          <meshStandardMaterial color={prop.color ?? "#F8FAFC"} roughness={0.35} />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "clock" || prop.kind === "coin") {
    return (
      <group
        position={[isPortrait ? 1.0 : 1.65, 0.8 + floatY, 0.35]}
        scale={[baseScale, baseScale, baseScale]}
        rotation={[0, frame * 0.03, 0]}
      >
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.68, 0.68, 0.16, 28]} />
          <meshStandardMaterial
            color={prop.color ?? "#FACC15"}
            roughness={0.28}
            metalness={0.55}
          />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "screen" || prop.kind === "book") {
    return (
      <group
        position={[isPortrait ? 1.0 : 1.65, 0.65 + floatY, 0.3]}
        scale={[baseScale, baseScale, baseScale]}
        rotation={[0, -0.3 + Math.sin(frame * 0.03) * 0.15, 0]}
      >
        <mesh castShadow>
          <boxGeometry args={[1.35, 0.9, 0.12]} />
          <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.07]}>
          <planeGeometry args={[1.2, 0.75]} />
          <meshStandardMaterial
            color={prop.color ?? "#38BDF8"}
            emissive={prop.color ?? "#0284C7"}
            emissiveIntensity={0.45}
          />
        </mesh>
      </group>
    );
  }
  return (
    <Molecule3D
      kind={prop.kind === "crystal" ? "crystal" : "molecule"}
      position={[isPortrait ? 0.9 + idx * 0.25 : 1.6 + idx * 0.6, 0.9 + floatY, 0.45]}
      scale={baseScale}
      color={prop.color ?? "#38BDF8"}
      frame={frame}
    />
  );
};
