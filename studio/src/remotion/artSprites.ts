import * as THREE from "three";

/**
 * Generates rich, illustrated 2D painterly canvas textures with shading,
 * highlights, and crisp dark ink outlines (Paper-Mario 2.5D style).
 * Zero raw primitive sphere/cone/torus placeholders.
 */

export function createDaytimeSkyTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d")!;

  // Luminous golden-hour / bright daytime sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0.0, "#3B82F6");
  grad.addColorStop(0.38, "#7DD3FC");
  grad.addColorStop(0.72, "#E0F2FE");
  grad.addColorStop(0.88, "#FEF3C7");
  grad.addColorStop(1.0, "#FDE68A");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Warm sun atmospheric glow in upper right
  const sunGlow = ctx.createRadialGradient(780, 220, 20, 780, 220, 320);
  sunGlow.addColorStop(0, "rgba(255, 251, 235, 0.85)");
  sunGlow.addColorStop(0.45, "rgba(254, 240, 138, 0.35)");
  sunGlow.addColorStop(1, "rgba(254, 240, 138, 0)");
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 1024, 1024);

  // Soft painted clouds
  const drawCloud = (cx: number, cy: number, s: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(-48, 8, 32, 0, Math.PI * 2);
    ctx.arc(-12, -10, 44, 0, Math.PI * 2);
    ctx.arc(34, -4, 38, 0, Math.PI * 2);
    ctx.arc(64, 12, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawCloud(210, 240, 1.35, 0.82);
  drawCloud(610, 175, 1.1, 0.72);
  drawCloud(830, 330, 1.2, 0.65);
  drawCloud(360, 410, 0.9, 0.55);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMeadowGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  // Seamless sunlit warm grass base (uniform fill prevents visible tile seams)
  ctx.fillStyle = "#5A9216";
  ctx.fillRect(0, 0, 512, 512);

  // Painted grass tufts, soil flecks, and warm sunlit highlights
  for (let i = 0; i < 900; i++) {
    const x = (i * 83) % 512;
    const y = (i * 149) % 512;
    ctx.strokeStyle =
      i % 3 === 0 ? "rgba(190, 242, 100, 0.45)" : "rgba(54, 83, 20, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + ((i % 5) - 2) * 3, y - 8, x + ((i % 3) - 1) * 4, y - 14);
    ctx.stroke();
  }

  // Subtle wildflower & pebble dots
  for (let i = 0; i < 45; i++) {
    const x = (i * 197 + 29) % 512;
    const y = (i * 113 + 41) % 512;
    ctx.fillStyle = i % 2 === 0 ? "rgba(254, 249, 195, 0.75)" : "rgba(217, 119, 6, 0.35)";
    ctx.beginPath();
    ctx.arc(x, y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}

export function createRollingHillsTexture(
  fillTop: string,
  fillBottom: string,
  ridgeColor: string
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 1024, 512);

  const grad = ctx.createLinearGradient(0, 140, 0, 512);
  grad.addColorStop(0, fillTop);
  grad.addColorStop(1, fillBottom);

  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(0, 300);
  ctx.bezierCurveTo(180, 180, 340, 210, 520, 285);
  ctx.bezierCurveTo(690, 355, 830, 155, 1024, 260);
  ctx.lineTo(1024, 512);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Soft sunlit ridge highlight
  ctx.beginPath();
  ctx.moveTo(0, 300);
  ctx.bezierCurveTo(180, 180, 340, 210, 520, 285);
  ctx.bezierCurveTo(690, 355, 830, 155, 1024, 260);
  ctx.strokeStyle = ridgeColor;
  ctx.lineWidth = 6;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFoliageClusterTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 256);

  // Layered painterly bush / grass blades with dark ink outlines
  const drawLeafBlade = (x: number, baseY: number, h: number, tilt: number, col: string) => {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.quadraticCurveTo(-22, -h * 0.55, 0, -h);
    ctx.quadraticCurveTo(22, -h * 0.55, 16, 0);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#14532D";
    ctx.stroke();
    ctx.restore();
  };

  const blades = [
    [90, 245, 130, -0.35, "#15803D"],
    [140, 248, 165, -0.15, "#16A34A"],
    [205, 248, 145, 0.12, "#22C55E"],
    [275, 248, 175, -0.08, "#16A34A"],
    [340, 246, 150, 0.22, "#22C55E"],
    [405, 245, 125, 0.38, "#15803D"],
  ] as const;

  for (const [x, y, h, tilt, col] of blades) {
    drawLeafBlade(x, y, h, tilt, col);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPropSpriteTexture(
  kind: string,
  color = "#4ADE80",
  label?: string
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 512);

  const ink = "#1E293B";

  if (kind === "plant") {
    // Ground shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
    ctx.beginPath();
    ctx.ellipse(256, 448, 115, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Terracotta pot body with warm shading gradient
    const potGrad = ctx.createLinearGradient(165, 310, 345, 445);
    potGrad.addColorStop(0, "#EA580C");
    potGrad.addColorStop(0.55, "#C2410C");
    potGrad.addColorStop(1, "#9A3412");
    ctx.beginPath();
    ctx.moveTo(168, 322);
    ctx.lineTo(344, 322);
    ctx.lineTo(318, 440);
    ctx.lineTo(194, 440);
    ctx.closePath();
    ctx.fillStyle = potGrad;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Pot rim with specular highlight
    ctx.beginPath();
    ctx.roundRect(150, 294, 212, 34, 12);
    ctx.fillStyle = "#F97316";
    ctx.fill();
    ctx.stroke();

    // Soil oval
    ctx.beginPath();
    ctx.ellipse(256, 298, 86, 16, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#5C3A21";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.stroke();

    // Curved organic stem
    ctx.beginPath();
    ctx.moveTo(256, 298);
    ctx.bezierCurveTo(250, 230, 266, 175, 256, 115);
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#16A34A";
    ctx.stroke();

    // Detailed veined leaves
    const drawLeaf = (x: number, y: number, angle: number, s: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(s, s);
      const lGrad = ctx.createLinearGradient(0, 0, 120, -40);
      lGrad.addColorStop(0, "#15803D");
      lGrad.addColorStop(0.5, "#22C55E");
      lGrad.addColorStop(1, "#86EFAC");
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(35, -55, 105, -45, 130, -5);
      ctx.bezierCurveTo(95, 42, 35, 36, 0, 0);
      ctx.closePath();
      ctx.fillStyle = lGrad;
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = ink;
      ctx.stroke();

      // Central vein
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.quadraticCurveTo(62, -6, 112, -4);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#BBF7D0";
      ctx.stroke();
      ctx.restore();
    };

    drawLeaf(256, 245, -2.55, 0.92);
    drawLeaf(258, 225, -0.45, 1.0);
    drawLeaf(256, 165, -2.4, 0.85);
    drawLeaf(258, 150, -0.55, 0.9);
    drawLeaf(256, 118, -1.55, 0.78);
  } else if (kind === "sun") {
    // Soft radiant aura
    const aura = ctx.createRadialGradient(256, 256, 55, 256, 256, 235);
    aura.addColorStop(0, "rgba(254, 240, 138, 0.9)");
    aura.addColorStop(0.55, "rgba(251, 191, 36, 0.35)");
    aura.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, 512, 512);

    // Stylized illustrated sun rays
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.translate(256, 256);
      ctx.rotate((i * Math.PI * 2) / 12);
      ctx.beginPath();
      ctx.moveTo(-18, -112);
      ctx.lineTo(0, -182);
      ctx.lineTo(18, -112);
      ctx.closePath();
      ctx.fillStyle = "#F59E0B";
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.restore();
    }

    // Core sun disc with warm gradient & glossy crescent highlight
    const core = ctx.createRadialGradient(225, 220, 15, 256, 256, 102);
    core.addColorStop(0, "#FEF9C3");
    core.addColorStop(0.55, "#FACC15");
    core.addColorStop(1, "#EA580C");
    ctx.beginPath();
    ctx.arc(256, 256, 98, 0, Math.PI * 2);
    ctx.fillStyle = core;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = ink;
    ctx.stroke();
  } else if (kind === "water") {
    // Illustrated glossy water droplets with splash rings
    const drawDrop = (cx: number, cy: number, s: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      const dGrad = ctx.createRadialGradient(-18, 12, 6, 0, 18, 86);
      dGrad.addColorStop(0, "#E0F2FE");
      dGrad.addColorStop(0.4, "#38BDF8");
      dGrad.addColorStop(1, "#0284C7");
      ctx.beginPath();
      ctx.moveTo(0, -92);
      ctx.bezierCurveTo(58, -12, 74, 48, 0, 82);
      ctx.bezierCurveTo(-74, 48, -58, -12, 0, -92);
      ctx.closePath();
      ctx.fillStyle = dGrad;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = ink;
      ctx.stroke();

      // Glossy specular highlight
      ctx.beginPath();
      ctx.ellipse(-22, 16, 11, 24, -0.35, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fill();
      ctx.restore();
    };

    drawDrop(256, 238, 1.15);
    drawDrop(145, 330, 0.55);
    drawDrop(365, 315, 0.48);
  } else if (kind === "molecule") {
    // Stylized illustrated cloud/gas badge with soft bubbles
    const drawBubble = (x: number, y: number, r: number, c1: string, c2: string) => {
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = ink;
      ctx.stroke();
    };
    drawBubble(175, 270, 62, "#E0F2FE", "#60A5FA");
    drawBubble(337, 270, 62, "#E0F2FE", "#60A5FA");
    drawBubble(256, 225, 82, "#F8FAFC", color || "#38BDF8");

    ctx.fillStyle = ink;
    ctx.font = "900 44px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label || "CO₂ / O₂", 256, 228);
  } else {
    // Faceted glowing energy / glucose hexagon crystal with sparkle stars
    const drawHex = (cx: number, cy: number, r: number, col1: string, col2: string) => {
      const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      g.addColorStop(0, col1);
      g.addColorStop(1, col2);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = ink;
      ctx.stroke();
    };
    drawHex(256, 256, 118, "#FEF08A", color || "#F59E0B");
    drawHex(256, 256, 68, "rgba(255,255,255,0.6)", "rgba(255,255,255,0.1)");
  }

  // Crisp caption tag below prop if label provided
  if (label && kind !== "molecule") {
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.beginPath();
    ctx.roundRect(126, 442, 260, 52, 26);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 28px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label.slice(0, 14), 256, 469);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
