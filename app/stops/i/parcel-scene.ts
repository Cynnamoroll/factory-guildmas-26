import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createBrandOrnament3D } from "../../components/three-ornaments";
import type { OrnamentBrand } from "../../components/BrandOrnaments";

export type DispatchPhase = "ready" | "dispatching" | "arrived";
export type CameraPreset = "workshop" | "ornaments" | "parcel" | "chute";
export type LightingMood = "hearth" | "frost";
export type WorkshopEvent = "parcel-rock" | "lamp-toggle" | "ornament-chime" | "snow-flurry";

export interface WorkshopSceneHandle {
  dispatch: () => void;
  reset: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setLightingMood: (mood: LightingMood) => void;
  triggerSnowFlurry: () => void;
  rockParcel: () => void;
  setReducedMotion: (reduced: boolean) => void;
  dispose: () => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  workshop: { pos: [0.18, 2.38, 8.85], target: [0.22, 1.48, -0.1] },
  ornaments: { pos: [-0.08, 2.74, 5.15], target: [-0.08, 2.58, 0.44] },
  parcel: { pos: [-0.82, 1.44, 3.05], target: [-0.34, 0.62, 0.16] },
  chute: { pos: [1.32, 1.88, 5.55], target: [3.15, 1.18, 0.12] },
};

const PARCEL_START_X = -0.42;
const PARCEL_END_X = 3.95;
const DISPATCH_DURATION = 2.65;

function createWalnutTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, "#2f1b12");
    grad.addColorStop(0.5, "#422618");
    grad.addColorStop(1, "#2a1710");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 160; i++) {
      const y = (i / 160) * 512;
      ctx.strokeStyle = i % 3 === 0 ? "rgba(18, 9, 5, 0.34)" : "rgba(128, 82, 48, 0.15)";
      ctx.lineWidth = 1 + (i % 4) * 0.7;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 64) {
        ctx.lineTo(x, y + Math.sin(x * 0.015 + i * 0.45) * 3.5);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(10, 5, 3, 0.45)";
    ctx.lineWidth = 2;
    for (const seam of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(0, seam);
      ctx.lineTo(512, seam);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function createWainscotTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#0f211f";
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = x % 128 === 0 ? "#132926" : "#0e1e1c";
      ctx.fillRect(x, 0, 64, 512);
      ctx.fillStyle = "rgba(4, 10, 10, 0.58)";
      ctx.fillRect(x, 0, 3, 512);
      ctx.fillStyle = "rgba(140, 184, 168, 0.07)";
      ctx.fillRect(x + 3, 0, 2, 512);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function createBrickTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#261a16"; // recessed mortar
    ctx.fillRect(0, 0, 512, 512);
    const rows = 12;
    const cols = 6;
    const bh = 512 / rows;
    const bw = 512 / cols;
    const brickTones = ["#6e2e24", "#7b3428", "#5b241c", "#743125", "#64281f", "#53221a"];
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const bx = col * bw + offset + 3;
        const by = r * bh + 3;
        const w = bw - 6;
        const h = bh - 6;
        const tone = brickTones[Math.abs(r * 7 + col * 3 + r * col) % brickTones.length];
        ctx.fillStyle = tone;
        ctx.fillRect(bx, by, w, h);
        // Subtle top bevel highlight & bottom mortar shadow
        ctx.fillStyle = "rgba(255, 212, 176, 0.09)";
        ctx.fillRect(bx, by, w, 3);
        ctx.fillStyle = "rgba(12, 5, 3, 0.24)";
        ctx.fillRect(bx, by + h - 3, w, 3);
        // Fine kiln-fired speckle grain
        for (let g = 0; g < 10; g++) {
          const gx = bx + (((Math.sin((r * 31 + col * 17 + g * 13) * 12.9898) * 43758.5453) % 1) + 1) % 1 * (w - 4);
          const gy = by + (((Math.cos((r * 19 + col * 23 + g * 7) * 78.233) * 19341.123) % 1) + 1) % 1 * (h - 4);
          ctx.fillStyle = g % 2 === 0 ? "rgba(22, 8, 5, 0.22)" : "rgba(218, 148, 108, 0.11)";
          ctx.fillRect(gx, gy, 3 + (g % 3), 2);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.2, 2.2);
  return tex;
}

function createCarvedStoneTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, "#7f776a");
    grad.addColorStop(0.5, "#6f685c");
    grad.addColorStop(1, "#7b7367");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle limestone mineral speckles and chiseled ashlar grain
    for (let i = 0; i < 1600; i++) {
      const x = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 * 512;
      const y = (((Math.sin(i * 78.233) * 19341.123) % 1) + 1) % 1 * 512;
      const sz = 1.5 + (i % 4);
      ctx.fillStyle = i % 3 === 0 ? "rgba(38, 34, 28, 0.16)" : "rgba(235, 224, 202, 0.11)";
      ctx.fillRect(x, y, sz, sz * 0.7);
    }
    // Faint horizontal tooling marks
    for (let y = 0; y < 512; y += 24) {
      ctx.fillStyle = y % 48 === 0 ? "rgba(255, 245, 225, 0.04)" : "rgba(25, 22, 18, 0.06)";
      ctx.fillRect(0, y, 512, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createFirebrickTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#17110e"; // soot-darkened mortar
    ctx.fillRect(0, 0, 512, 512);
    const rows = 14;
    const cols = 6;
    const bh = 512 / rows;
    const bw = 512 / cols;
    const tones = ["#4a3529", "#553d2e", "#3f2c22", "#4e382b", "#453024"];
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw * 0.5);
      for (let col = -1; col <= cols; col++) {
        ctx.fillStyle = tones[Math.abs(r * 5 + col * 3) % tones.length];
        ctx.fillRect(col * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
    // Heavy authentic hearth soot arch darkening near the upper flue + subtle ember warmth at bottom
    const soot = ctx.createRadialGradient(256, 430, 50, 256, 210, 390);
    soot.addColorStop(0, "rgba(185, 76, 24, 0.14)");
    soot.addColorStop(0.42, "rgba(24, 15, 11, 0.45)");
    soot.addColorStop(1, "rgba(10, 7, 6, 0.88)");
    ctx.fillStyle = soot;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCharredBarkTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#221610";
    ctx.fillRect(0, 0, 256, 256);
    // Deep organic wood bark furrows
    for (let x = 0; x < 256; x += 5) {
      const dark = x % 10 === 0;
      ctx.fillStyle = dark ? "#120b08" : "#2f1e15";
      ctx.fillRect(x, 0, 3 + (x % 3), 256);
    }
    for (let i = 0; i < 240; i++) {
      const x = (((Math.sin(i * 41.3) * 13579.2) % 1) + 1) % 1 * 256;
      const y = (((Math.cos(i * 19.7) * 9876.5) % 1) + 1) % 1 * 256;
      ctx.fillStyle = i % 4 === 0 ? "rgba(10, 6, 4, 0.65)" : "rgba(86, 58, 38, 0.25)";
      ctx.fillRect(x, y, 3, 14 + (i % 16));
    }
    // Charred glowing ember fissures tucked along the bottom/underside band
    for (let e = 0; e < 26; e++) {
      const ex = (((Math.sin(e * 67.1) * 43758.5) % 1) + 1) % 1 * 240;
      const ey = 178 + (((Math.cos(e * 29.3) * 19341.1) % 1) + 1) % 1 * 68;
      ctx.fillStyle = e % 3 === 0 ? "rgba(255, 130, 28, 0.42)" : "rgba(210, 52, 10, 0.34)";
      ctx.fillRect(ex, ey, 2.5, 10 + (e % 12));
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createFlameTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 128, 256);

    // Paint a feathered S-curved licking flame tongue using layered bezier flame silhouettes
    const drawFlameShape = (
      cx: number,
      bottomY: number,
      topY: number,
      halfW: number,
      sway: number,
      gradStops: Array<[number, string]>,
      blurPx: number,
    ) => {
      ctx.save();
      ctx.filter = `blur(${blurPx}px)`;
      const grad = ctx.createLinearGradient(cx, bottomY, cx, topY);
      for (const [stop, color] of gradStops) grad.addColorStop(stop, color);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, bottomY);
      ctx.bezierCurveTo(
        cx - halfW * 1.18, bottomY - (bottomY - topY) * 0.16,
        cx - halfW * 0.85 + sway * 0.5, bottomY - (bottomY - topY) * 0.58,
        cx + sway, topY,
      );
      ctx.bezierCurveTo(
        cx + halfW * 0.65 + sway * 0.6, bottomY - (bottomY - topY) * 0.54,
        cx + halfW * 1.15, bottomY - (bottomY - topY) * 0.16,
        cx, bottomY,
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // Soft deep-orange outer envelope
    drawFlameShape(64, 232, 34, 42, 6, [
      [0.0, "rgba(255, 118, 20, 0.0)"],
      [0.14, "rgba(255, 126, 22, 0.62)"],
      [0.52, "rgba(248, 86, 12, 0.42)"],
      [0.85, "rgba(210, 40, 4, 0.14)"],
      [1.0, "rgba(180, 20, 0, 0.0)"],
    ], 9);

    // Primary golden-amber dancing tongue
    drawFlameShape(64, 226, 52, 30, -5, [
      [0.0, "rgba(255, 196, 68, 0.0)"],
      [0.16, "rgba(255, 204, 82, 0.88)"],
      [0.55, "rgba(255, 146, 32, 0.68)"],
      [0.88, "rgba(235, 70, 10, 0.18)"],
      [1.0, "rgba(200, 35, 0, 0.0)"],
    ], 5);

    // Secondary slender curling tip lick
    drawFlameShape(68, 198, 26, 16, 10, [
      [0.0, "rgba(255, 178, 52, 0.0)"],
      [0.22, "rgba(255, 164, 42, 0.64)"],
      [0.72, "rgba(245, 92, 14, 0.28)"],
      [1.0, "rgba(210, 36, 0, 0.0)"],
    ], 4);

    // Incandescent pale-gold inner flame core
    drawFlameShape(64, 220, 118, 17, 2, [
      [0.0, "rgba(255, 252, 224, 0.0)"],
      [0.24, "rgba(255, 254, 234, 0.98)"],
      [0.68, "rgba(255, 224, 124, 0.72)"],
      [1.0, "rgba(255, 150, 34, 0.0)"],
    ], 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCandleFlameTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 64, 128);
    // Warm amber outer halo
    const halo = ctx.createRadialGradient(32, 74, 2, 32, 68, 30);
    halo.addColorStop(0, "rgba(255, 222, 130, 0.88)");
    halo.addColorStop(0.45, "rgba(255, 152, 48, 0.36)");
    halo.addColorStop(1, "rgba(255, 110, 20, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 64, 128);
    // Slender teardrop heart
    ctx.save();
    ctx.scale(0.55, 1.35);
    const tear = ctx.createRadialGradient(58, 56, 1, 58, 52, 24);
    tear.addColorStop(0, "rgba(255, 254, 240, 1)");
    tear.addColorStop(0.42, "rgba(255, 220, 115, 0.82)");
    tear.addColorStop(1, "rgba(255, 120, 20, 0)");
    ctx.fillStyle = tear;
    ctx.beginPath();
    ctx.arc(58, 52, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrateTexture(stamp: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#5c3b22";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 42) {
      ctx.fillStyle = y % 84 === 0 ? "#654227" : "#55361f";
      ctx.fillRect(0, y, 256, 40);
      ctx.fillStyle = "rgba(20, 10, 4, 0.45)";
      ctx.fillRect(0, y + 40, 256, 2);
    }
    ctx.strokeStyle = "#3f2614";
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, 238, 238);
    ctx.strokeStyle = "rgba(235, 198, 126, 0.65)";
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 86, 192, 84);
    ctx.fillStyle = "rgba(244, 218, 160, 0.85)";
    ctx.font = "700 22px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("NORTH POLE", 128, 114);
    ctx.font = "700 18px monospace";
    ctx.fillText(stamp, 128, 144);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKraftLabelTexture(showFullManifest: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#c79458";
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 750; i++) {
      const x = (Math.sin(i * 78.233) * 0.5 + 0.5) * 512;
      const y = (Math.cos(i * 45.164) * 0.5 + 0.5) * 512;
      ctx.fillStyle = i % 2 === 0 ? "rgba(96, 61, 28, 0.14)" : "rgba(245, 224, 184, 0.14)";
      ctx.fillRect(x, y, 4 + (i % 7), 1.5);
    }

    ctx.strokeStyle = "rgba(86, 52, 24, 0.32)";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 502);

    if (showFullManifest) {
      ctx.save();
      ctx.translate(22, 52);
      ctx.fillStyle = "#f4e6c7";
      ctx.fillRect(0, 0, 186, 154);
      ctx.strokeStyle = "#8c2c38";
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, 174, 142);

      for (let s = 0; s < 10; s++) {
        ctx.fillStyle = s % 2 === 0 ? "#a02a36" : "#1c5441";
        ctx.fillRect(11 + s * 16.4, 12, 11, 7);
      }

      ctx.fillStyle = "#182926";
      ctx.font = "700 11px monospace";
      ctx.fillText("DROID EXPRESS · STOP I", 14, 38);

      ctx.fillStyle = "#8c2c38";
      ctx.font = "700 16px Georgia, serif";
      ctx.fillText("OMARCHY #16481", 14, 65);

      ctx.fillStyle = "#2b3b36";
      ctx.font = "600 10.5px monospace";
      ctx.fillText("ALL-TIME MODEL USAGE", 14, 89);
      ctx.fillText("LOCAL PATCH v2 · 199 OK", 14, 107);

      ctx.strokeStyle = "#1c5441";
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 118, 132, 20);
      ctx.fillStyle = "#1c5441";
      ctx.font = "700 10px monospace";
      ctx.fillText("BAY 05 · PRACTICE", 22, 132);
      ctx.restore();

      ctx.save();
      ctx.translate(390, 388);
      ctx.rotate(-0.18);
      ctx.strokeStyle = "rgba(136, 36, 48, 0.62)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(136, 36, 48, 0.72)";
      ctx.font = "700 12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("NIGHT SHIFT", 0, -8);
      ctx.fillText("DEC · 2026", 0, 12);
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBaySignTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#132320";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#d9a952";
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.strokeStyle = "#8a682e";
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 476, 92);

    ctx.fillStyle = "#f4dca0";
    ctx.font = "700 34px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("BAY 05 · NIGHT EXPRESS", 256, 65);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNightSkyTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#040915");
    grad.addColorStop(0.36, "#0a1b34");
    grad.addColorStop(0.72, "#13354b");
    grad.addColorStop(1, "#204c5c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 768, 512);

    // Sweeping emerald-teal northern aurora curtain
    const aurora1 = ctx.createRadialGradient(460, 160, 20, 460, 160, 290);
    aurora1.addColorStop(0, "rgba(76, 224, 184, 0.42)");
    aurora1.addColorStop(0.45, "rgba(54, 168, 164, 0.18)");
    aurora1.addColorStop(1, "rgba(10, 27, 52, 0)");
    ctx.fillStyle = aurora1;
    ctx.fillRect(0, 0, 768, 380);

    const aurora2 = ctx.createRadialGradient(240, 200, 12, 240, 200, 210);
    aurora2.addColorStop(0, "rgba(116, 178, 255, 0.28)");
    aurora2.addColorStop(0.55, "rgba(62, 152, 178, 0.12)");
    aurora2.addColorStop(1, "rgba(10, 27, 52, 0)");
    ctx.fillStyle = aurora2;
    ctx.fillRect(0, 0, 768, 380);

    for (let i = 0; i < 140; i++) {
      const x = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 * 768;
      const y = (((Math.sin(i * 78.233) * 19341.123) % 1) + 1) % 1 * 320;
      const r = i % 7 === 0 ? 2.1 : 1.05;
      ctx.fillStyle = i % 5 === 0 ? "rgba(255, 232, 178, 0.92)" : "rgba(232, 244, 255, 0.78)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAuroraRibbonTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 128);
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, "rgba(79, 226, 184, 0)");
    grad.addColorStop(0.25, "rgba(79, 226, 184, 0.45)");
    grad.addColorStop(0.55, "rgba(116, 200, 255, 0.40)");
    grad.addColorStop(0.8, "rgba(92, 235, 170, 0.35)");
    grad.addColorStop(1, "rgba(79, 226, 184, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 95);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, 38 + Math.sin(x * 0.018) * 20);
    }
    ctx.lineTo(512, 118);
    ctx.lineTo(0, 118);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFrostedPaneTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 60, 128, 128, 165);
    grad.addColorStop(0, "rgba(225, 242, 255, 0.02)");
    grad.addColorStop(0.68, "rgba(225, 242, 255, 0.08)");
    grad.addColorStop(1, "rgba(235, 248, 255, 0.44)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftParticleTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.45, outer);
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function mountScene(
  canvas: HTMLCanvasElement,
  options: {
    initialReducedMotion: boolean;
    onPhaseChange: (phase: DispatchPhase) => void;
    onMoodChange?: (mood: LightingMood) => void;
    onFlurryChange?: (active: boolean) => void;
    onWorkshopEvent?: (event: WorkshopEvent, detail?: string) => void;
    onUserOrbit?: () => void;
  },
): WorkshopSceneHandle | undefined {
  const context = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
  if (!context) return undefined;

  const initW = Math.max(1, canvas.clientWidth || window.innerWidth);
  const initH = Math.max(1, canvas.clientHeight || window.innerHeight);
  const initDpr = Math.min(window.devicePixelRatio || 1, 2);

  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  renderer.setPixelRatio(initDpr);
  renderer.setSize(initW, initH, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#071118");
  scene.fog = new THREE.FogExp2("#071118", 0.025);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.26;

  const camera = new THREE.PerspectiveCamera(37, initW / initH, 0.1, 70);
  camera.aspect = initW / initH;
  camera.updateProjectionMatrix();
  camera.position.set(...CAMERA_PRESETS.workshop.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 2.6;
  controls.maxDistance = 12.2;
  controls.minPolarAngle = Math.PI * 0.22;
  controls.maxPolarAngle = Math.PI * 0.51;
  controls.minAzimuthAngle = -Math.PI * 0.38;
  controls.maxAzimuthAngle = Math.PI * 0.38;
  controls.target.set(...CAMERA_PRESETS.workshop.target);
  controls.update();

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.22, 0.44, 0.85);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  composer.setPixelRatio(initDpr);
  composer.setSize(initW, initH);

  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const trackTex = <T extends THREE.Texture>(t: T, sharp = false) => {
    if (sharp) t.anisotropy = maxAniso;
    textures.push(t);
    return t;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T) => { geometries.push(g); return g; };
  const trackMat = <T extends THREE.Material>(m: T) => { materials.push(m); return m; };

  // Procedural textures
  const walnutTex = trackTex(createWalnutTexture(), true);
  const wainscotTex = trackTex(createWainscotTexture(), true);
  const brickTex = trackTex(createBrickTexture(), true);
  const carvedStoneTex = trackTex(createCarvedStoneTexture(), true);
  const firebrickTex = trackTex(createFirebrickTexture(), true);
  const charredBarkTex = trackTex(createCharredBarkTexture(), true);
  const flameTex = trackTex(createFlameTexture());
  const candleFlameTex = trackTex(createCandleFlameTexture());
  const crateTexA = trackTex(createCrateTexture("BAY 05 · EXPRESS"), true);
  const crateTexB = trackTex(createCrateTexture("GUILDMAS · 2026"), true);
  const kraftHeroTex = trackTex(createKraftLabelTexture(true), true);
  const kraftPlainTex = trackTex(createKraftLabelTexture(false), true);
  const baySignTex = trackTex(createBaySignTexture(), true);
  const nightSkyTex = trackTex(createNightSkyTexture(), true);
  const auroraTex = trackTex(createAuroraRibbonTexture());
  const frostTex = trackTex(createFrostedPaneTexture(), true);
  const snowTex = trackTex(createSoftParticleTexture("rgba(245, 251, 255, 0.95)", "rgba(210, 232, 252, 0.45)"));
  const sparkleTex = trackTex(createSoftParticleTexture("rgba(255, 245, 200, 1)", "rgba(255, 176, 68, 0.62)"));

  // Shared PBR Materials
  const walnutMat = trackMat(new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.36, metalness: 0.06 }));
  const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: walnutTex, color: "#6e4e3a", roughness: 0.56, metalness: 0.04 }));
  const darkTimberMat = trackMat(new THREE.MeshStandardMaterial({ color: "#1c120d", roughness: 0.62, metalness: 0.05 }));
  const wainscotMat = trackMat(new THREE.MeshStandardMaterial({ map: wainscotTex, roughness: 0.72, metalness: 0.05 }));
  const brickMat = trackMat(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.02 }));
  const stoneHearthMat = trackMat(new THREE.MeshStandardMaterial({ map: carvedStoneTex, color: "#9c9488", roughness: 0.82, metalness: 0.04 }));
  const stoneTrimMat = trackMat(new THREE.MeshStandardMaterial({ map: carvedStoneTex, color: "#847c70", roughness: 0.86, metalness: 0.05 }));
  const firebrickMat = trackMat(new THREE.MeshStandardMaterial({ map: firebrickTex, roughness: 0.94, metalness: 0.02 }));
  const charredBarkMat = trackMat(new THREE.MeshStandardMaterial({
    map: charredBarkTex,
    roughness: 0.92,
    metalness: 0.03,
    emissive: new THREE.Color("#7a2104"),
    emissiveIntensity: 0.24,
  }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: "#d8a852", roughness: 0.24, metalness: 0.86 }));
  const darkBrassMat = trackMat(new THREE.MeshStandardMaterial({ color: "#8c6930", roughness: 0.36, metalness: 0.78 }));
  const castIronMat = trackMat(new THREE.MeshStandardMaterial({ color: "#232a2d", roughness: 0.56, metalness: 0.62 }));
  const crimsonRibbonMat = trackMat(new THREE.MeshPhysicalMaterial({ color: "#a41f31", roughness: 0.32, metalness: 0.06, clearcoat: 0.55, clearcoatRoughness: 0.42 }));
  const goldRibbonMat = trackMat(new THREE.MeshStandardMaterial({ color: "#e5b85c", roughness: 0.28, metalness: 0.62 }));
  const pineNeedleMat = trackMat(new THREE.MeshStandardMaterial({ color: "#184735", roughness: 0.78, metalness: 0.02 }));
  const pineLightMat = trackMat(new THREE.MeshStandardMaterial({ color: "#245f46", roughness: 0.74, metalness: 0.02 }));
  const hollyBerryMat = trackMat(new THREE.MeshStandardMaterial({ color: "#cc2233", roughness: 0.2, metalness: 0.08 }));
  const snowCapMat = trackMat(new THREE.MeshStandardMaterial({ color: "#eaf2f8", roughness: 0.86, metalness: 0.02 }));
  const creamParchmentMat = trackMat(new THREE.MeshStandardMaterial({ color: "#f3e5c5", roughness: 0.78, metalness: 0.02 }));
  const coachGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: "#133c2e", roughness: 0.38, metalness: 0.16 }));
  const giftGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: "#1b5640", roughness: 0.55, metalness: 0.06 }));
  const pineconeMat = trackMat(new THREE.MeshStandardMaterial({ color: "#4a2e1a", roughness: 0.82, metalness: 0.05 }));
  const giftBurgundyMat = trackMat(new THREE.MeshStandardMaterial({ color: "#7c1e2e", roughness: 0.52, metalness: 0.08 }));
  const giftNavyMat = trackMat(new THREE.MeshStandardMaterial({ color: "#1b3654", roughness: 0.54, metalness: 0.08 }));
  const crateMatA = trackMat(new THREE.MeshStandardMaterial({ map: crateTexA, roughness: 0.76, metalness: 0.04 }));
  const crateMatB = trackMat(new THREE.MeshStandardMaterial({ map: crateTexB, roughness: 0.76, metalness: 0.04 }));
  const emeraldShadeMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: "#0f6e49",
    roughness: 0.18,
    metalness: 0.05,
    transmission: 0.28,
    emissive: new THREE.Color("#145938"),
    emissiveIntensity: 0.45,
  }));

  // Organic vertex jitter — sculpts primitives into hand-made, non-blocky forms
  function jitterGeometry(geo: THREE.BufferGeometry, amount: number, seed: number) {
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n =
        Math.sin(v.x * 12.9898 + seed * 3.7) * Math.cos(v.y * 78.233 + seed * 1.3) +
        Math.sin((v.x + v.z) * 24.7 + seed * 5.1) * 0.5;
      const m = 1 + n * amount;
      pos.setXYZ(i, v.x * m, v.y * (1 + n * amount * 0.55), v.z * m);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  // Rounded-rectangle satin ribbon loop hugging the parcel snugly
  function makeRibbonLoop(width: number, height: number, cornerR: number, tubeR: number): THREE.Mesh {
    const w = width / 2;
    const h = height / 2;
    const r = Math.min(cornerR, w - 0.01, h - 0.01);
    const shape = new THREE.Shape();
    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h);
    shape.absarc(w - r, -h + r, r, -Math.PI / 2, 0);
    shape.lineTo(w, h - r);
    shape.absarc(w - r, h - r, r, 0, Math.PI / 2);
    shape.lineTo(-w + r, h);
    shape.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI);
    shape.lineTo(-w, -h + r);
    shape.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
    const pts = shape.getPoints(72).map((p) => new THREE.Vector3(p.x, p.y, 0));
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const geo = trackGeo(new THREE.TubeGeometry(curve, 128, tubeR, 10, true));
    return new THREE.Mesh(geo, crimsonRibbonMat);
  }

  // Sculpted organic snow-laden pine — tapered overlapping tiers, visible trunk, bright snow
  function makeOrganicPine(scale: number): THREE.Group {
    const pine = new THREE.Group();
    // drifted snow mound grounding the tree + a clearly visible trunk
    const mound = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.16 * scale, 1)), vistaSnowMat);
    mound.scale.set(1.5, 0.32, 1.5);
    mound.position.y = 0.02 * scale;
    pine.add(mound);
    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.042 * scale, 0.070 * scale, 0.70 * scale, 8)),
      vistaTrunkMat,
    );
    trunk.position.y = 0.35 * scale;
    pine.add(trunk);

    // five tapered, overlapping ruffled tiers: a clear evergreen silhouette
    const tierCount = 5;
    for (let t = 0; t < tierCount; t++) {
      const f = t / (tierCount - 1);
      const r = (0.60 - 0.46 * f) * scale;
      const tierGeo = trackGeo(new THREE.IcosahedronGeometry(r, 1));
      jitterGeometry(tierGeo, 0.15, t * 7.3 + scale * 3);
      const tier = new THREE.Mesh(tierGeo, pineSilMat);
      tier.scale.set(1.06, 0.80, 1.06);
      tier.position.y = (0.66 + t * 0.28) * scale;
      pine.add(tier);

      // bright snow-dusted ridge resting on every tier
      const capGeo = trackGeo(new THREE.IcosahedronGeometry(r * 0.74, 1));
      jitterGeometry(capGeo, 0.12, t * 11.7 + 2);
      const cap = new THREE.Mesh(capGeo, vistaSnowMat);
      cap.scale.set(1.08, 0.34, 1.08);
      cap.position.y = tier.position.y + r * 0.44;
      pine.add(cap);
    }
    return pine;
  }

  // =========================================================================
  // LIGHTING — Cozy Hearth vs. Starlight Frost Interactive Lighting Moods
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight("#c9dcff", "#342014", 0.54);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight("#a8ccff", 1.25);
  moonLight.position.set(-2.5, 4.6, -6.5);
  scene.add(moonLight);

  const deskSpot = new THREE.SpotLight("#ffbc64", 11.5, 13, Math.PI * 0.39, 0.62, 1.4);
  deskSpot.position.set(-1.68, 1.54, -0.14);
  deskSpot.target.position.set(-0.12, 0.22, 0.18);
  deskSpot.castShadow = true;
  deskSpot.shadow.mapSize.set(1024, 1024);
  deskSpot.shadow.bias = -0.0005;
  scene.add(deskSpot, deskSpot.target);

  const lampFill = new THREE.PointLight("#ffad4e", 2.7, 5.8, 1.7);
  lampFill.position.set(-1.62, 1.25, -0.05);
  scene.add(lampFill);

  // Crackling hearth fire point light on the left workshop wall!
  const hearthLight = new THREE.PointLight("#ff8430", 8.6, 9.2, 1.5);
  hearthLight.position.set(-3.95, 1.05, -0.85);
  scene.add(hearthLight);

  const ornamentKey = new THREE.SpotLight("#ffe2b4", 8.6, 11, Math.PI * 0.48, 0.68, 1.28);
  ornamentKey.position.set(0.0, 3.25, 4.4);
  ornamentKey.target.position.set(0.0, 2.58, 0.44);
  scene.add(ornamentKey, ornamentKey.target);

  const candleLight = new THREE.PointLight("#ff9e3d", 2.75, 5.5, 1.8);
  candleLight.position.set(-1.1, 1.18, -1.78);
  scene.add(candleLight);

  const mailCarLight = new THREE.PointLight("#ffb65c", 6.2, 6.2, 1.55);
  mailCarLight.position.set(3.85, 1.48, 0.16);
  scene.add(mailCarLight);

  const arrivalLampLight = new THREE.PointLight("#ffae42", 1.4, 7.6, 1.5);
  arrivalLampLight.position.set(2.45, 2.24, 0.45);
  scene.add(arrivalLampLight);

  // =========================================================================
  // WORKSHOP ARCHITECTURE, FLOOR, GLOWING BRICK HEARTH & ARCHED WINDOW
  // =========================================================================
  const wallZ = -2.28;
  const addBox = (
    parent: THREE.Object3D,
    w: number, h: number, d: number,
    x: number, y: number, z: number,
    mat: THREE.Material,
    cast = false,
    receive = true,
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  };

  // Softly beveled boxes — nothing in the workshop keeps razor-sharp cube edges
  const addRoundedBox = (
    parent: THREE.Object3D,
    w: number, h: number, d: number, radius: number,
    x: number, y: number, z: number,
    mat: THREE.Material,
    cast = false,
    receive = true,
  ) => {
    const r = Math.max(0.004, Math.min(radius, Math.min(w, h, d) / 2 - 0.004));
    const mesh = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(w, h, d, 3, r)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  };

  // Hardwood sorting hall floor
  const floorMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 14)), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0.5, -2.14, 0.8);
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  // Back wainscot wall surrounding the arched workshop window
  addBox(scene, 20.0, 3.0, 0.18, 0.4, -0.72, wallZ, wainscotMat);
  addBox(scene, 7.2, 3.6, 0.18, -6.28, 2.48, wallZ, wainscotMat);
  addBox(scene, 7.6, 3.6, 0.18, 6.02, 2.48, wallZ, wainscotMat);
  addBox(scene, 20.0, 2.2, 0.18, 0.4, 4.78, wallZ, wainscotMat);
  addBox(scene, 19.0, 0.055, 0.24, 0.4, 0.72, wallZ + 0.04, darkBrassMat);

  // =========================================================================
  // VICTORIAN CARVED-STONE & BRICK HEARTH FIREPLACE (Left Workshop Wall, clickable!)
  // =========================================================================
  const hearthGroup = new THREE.Group();
  hearthGroup.position.set(-4.35, -2.14, -1.52);
  hearthGroup.rotation.y = 0.26;
  scene.add(hearthGroup);

  // 1. Split Brick Chimney Breast (creating a true 3D recessed masonry firebox cavity)
  addBox(hearthGroup, 2.26, 6.8, 0.64, 0, 3.4, -0.16, brickMat, true, true);
  addBox(hearthGroup, 2.48, 2.16, 1.38, 0, 1.08, 0.24, brickMat, true, true);
  // Left & right brick piers flanking the recessed firebox opening
  addBox(hearthGroup, 0.46, 1.56, 0.38, -0.90, 3.00, 0.32, brickMat, true, true);
  addBox(hearthGroup, 0.46, 1.56, 0.38, 0.90, 3.00, 0.32, brickMat, true, true);
  // Upper brick chimney breast above the walnut mantel
  addBox(hearthGroup, 2.26, 3.06, 0.96, 0, 5.27, 0.02, brickMat, true, true);

  // Beveled carved-stone hearth skirt + thick raised limestone hearth slab
  addRoundedBox(hearthGroup, 2.54, 0.07, 1.46, 0.02, 0, 2.145, 0.27, stoneTrimMat, false, true);
  addRoundedBox(hearthGroup, 2.66, 0.15, 1.56, 0.036, 0, 2.24, 0.30, stoneHearthMat, true, true);

  // 2. Deep Recessed Soot-Darkened Firebrick Interior + Cast-Iron Arched Fireback
  const fireboxBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.18, 1.24)), firebrickMat);
  fireboxBack.position.set(0, 2.93, 0.205);
  fireboxBack.rotation.x = 0.06;
  fireboxBack.receiveShadow = true;
  hearthGroup.add(fireboxBack);

  const cheekGeo = trackGeo(new THREE.PlaneGeometry(0.60, 1.24));
  for (const side of [-1, 1] as const) {
    const cheek = new THREE.Mesh(cheekGeo, firebrickMat);
    cheek.position.set(side * 0.59, 2.93, 0.46);
    cheek.rotation.y = -side * (Math.PI / 2 - 0.26);
    cheek.receiveShadow = true;
    hearthGroup.add(cheek);
  }

  // Dark soot-lined hearth floor stone & sloped flue throat ceiling
  const sootMat = trackMat(new THREE.MeshStandardMaterial({ color: "#15100e", roughness: 0.97, metalness: 0.02 }));
  addBox(hearthGroup, 1.32, 0.02, 0.62, 0, 2.32, 0.46, sootMat, false, true);
  const flueCeiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.32, 0.62)), sootMat);
  flueCeiling.rotation.x = Math.PI / 2 + 0.14;
  flueCeiling.position.set(0, 3.50, 0.46);
  hearthGroup.add(flueCeiling);

  // Decorative cast-iron arched fireback relief plate centered on the rear firebrick wall
  const firebackShape = new THREE.Shape();
  firebackShape.moveTo(-0.34, 0);
  firebackShape.lineTo(0.34, 0);
  firebackShape.lineTo(0.34, 0.54);
  firebackShape.absarc(0, 0.54, 0.34, 0, Math.PI, false);
  firebackShape.closePath();
  const firebackGeo = trackGeo(
    new THREE.ExtrudeGeometry(firebackShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }),
  );
  const firebackPlate = new THREE.Mesh(firebackGeo, castIronMat);
  firebackPlate.position.set(0, 2.34, 0.215);
  firebackPlate.rotation.x = 0.06;
  hearthGroup.add(firebackPlate);
  // Subtle bronze relief medallion on the fireback catching warm glow
  const firebackCrest = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.014, 8, 20)), darkBrassMat);
  firebackCrest.position.set(0, 2.90, 0.265);
  hearthGroup.add(firebackCrest);

  // 3. Sculpted Carved-Stone Fireplace Surround: Jamb Pilasters, Beveled Lintel & Central Keystone
  for (const side of [-1, 1] as const) {
    const px = side * 0.76;
    // Stepped stone plinth foot
    addRoundedBox(hearthGroup, 0.34, 0.16, 0.34, 0.024, px, 2.39, 0.62, stoneTrimMat, true, true);
    addRoundedBox(hearthGroup, 0.30, 0.05, 0.31, 0.014, px, 2.49, 0.62, stoneHearthMat, false, true);
    // Main carved stone pilaster shaft
    addRoundedBox(hearthGroup, 0.28, 0.96, 0.28, 0.024, px, 2.98, 0.62, stoneHearthMat, true, true);
    // Recessed decorative vertical stone reveal on pilaster face
    addRoundedBox(hearthGroup, 0.12, 0.78, 0.032, 0.01, px, 2.98, 0.755, stoneTrimMat, false, true);
    // Stepped stone pilaster capital
    addRoundedBox(hearthGroup, 0.33, 0.09, 0.33, 0.02, px, 3.49, 0.63, stoneTrimMat, true, true);
  }

  // Beveled carved stone lintel spanning the firebox + inner soffit trim
  addRoundedBox(hearthGroup, 1.92, 0.21, 0.31, 0.028, 0, 3.60, 0.63, stoneHearthMat, true, true);
  addRoundedBox(hearthGroup, 1.32, 0.055, 0.24, 0.014, 0, 3.485, 0.64, stoneTrimMat, false, true);

  // Raised sculpted central trapezoidal stone keystone proud on the lintel
  const keystoneShape = new THREE.Shape();
  keystoneShape.moveTo(-0.085, -0.145);
  keystoneShape.lineTo(0.085, -0.145);
  keystoneShape.lineTo(0.135, 0.145);
  keystoneShape.lineTo(-0.135, 0.145);
  keystoneShape.closePath();
  const keystoneGeo = trackGeo(
    new THREE.ExtrudeGeometry(keystoneShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 3,
    }),
  );
  const keystoneMesh = new THREE.Mesh(keystoneGeo, stoneHearthMat);
  keystoneMesh.position.set(0, 3.60, 0.755);
  keystoneMesh.castShadow = true;
  keystoneMesh.receiveShadow = true;
  hearthGroup.add(keystoneMesh);

  // 4. Routed Walnut Mantel Shelf + Carved S-Scroll Corbel Brackets + Antique Brass Trim
  addRoundedBox(hearthGroup, 2.38, 0.09, 0.76, 0.022, 0, 3.745, 0.43, walnutMat, true, true);
  addRoundedBox(hearthGroup, 2.66, 0.14, 0.90, 0.034, 0, 3.85, 0.46, walnutMat, true, true);
  addRoundedBox(hearthGroup, 2.68, 0.026, 0.028, 0.008, 0, 3.912, 0.912, brassMat);
  addRoundedBox(hearthGroup, 2.42, 0.022, 0.024, 0.006, 0, 3.715, 0.815, darkBrassMat);

  // Carved walnut S-scroll corbel brackets supporting left & right underside of the mantel
  const corbelShape = new THREE.Shape();
  corbelShape.moveTo(0, 0.28);
  corbelShape.lineTo(0.28, 0.28);
  corbelShape.bezierCurveTo(0.28, 0.14, 0.14, 0.12, 0.12, 0.02);
  corbelShape.bezierCurveTo(0.10, -0.09, 0.16, -0.16, 0.05, -0.22);
  corbelShape.lineTo(0, -0.22);
  corbelShape.closePath();
  const corbelGeo = trackGeo(
    new THREE.ExtrudeGeometry(corbelShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2,
    }),
  );
  corbelGeo.rotateY(-Math.PI / 2);
  for (const cx of [-0.94, 0.94]) {
    const corbel = new THREE.Mesh(corbelGeo, walnutMat);
    corbel.position.set(cx + 0.065, 3.49, 0.56);
    corbel.castShadow = true;
    corbel.receiveShadow = true;
    hearthGroup.add(corbel);
  }

  // Sleek low open antique-brass hearth fender curb along the front stone lip
  const fenderY = 2.365;
  const fenderZ = 0.98;
  for (const side of [-1, 1] as const) {
    // Corner post + turned brass ball finial
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.12, 12)), darkBrassMat);
    post.position.set(side * 0.92, fenderY, fenderZ);
    hearthGroup.add(post);
    const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 12, 12)), brassMat);
    finial.position.set(side * 0.92, fenderY + 0.075, fenderZ);
    hearthGroup.add(finial);
    // Side return rail back to the stone pilasters
    const sideRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.30, 10)), brassMat);
    sideRail.rotation.x = Math.PI / 2;
    sideRail.position.set(side * 0.92, fenderY + 0.02, fenderZ - 0.15);
    hearthGroup.add(sideRail);
  }
  const frontFenderBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 1.84, 12)), brassMat);
  frontFenderBar.rotation.z = Math.PI / 2;
  frontFenderBar.position.set(0, fenderY + 0.015, fenderZ);
  hearthGroup.add(frontFenderBar);

  // 5. Black Cast-Iron Curved Fire Grate Basket + Pair of Turned Brass Finial Andirons
  const grateGroup = new THREE.Group();
  grateGroup.position.set(0, 2.32, 0.50);
  hearthGroup.add(grateGroup);

  const grateFootGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.08, 10));
  for (const gx of [-0.42, 0.42]) {
    for (const gz of [-0.15, 0.14]) {
      const foot = new THREE.Mesh(grateFootGeo, castIronMat);
      foot.position.set(gx, 0.04, gz);
      grateGroup.add(foot);
    }
  }
  const grateBarGeo = trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.88, 10));
  grateBarGeo.rotateZ(Math.PI / 2);
  for (let b = 0; b < 5; b++) {
    const bar = new THREE.Mesh(grateBarGeo, castIronMat);
    bar.position.set(0, 0.08, -0.15 + b * 0.072);
    grateGroup.add(bar);
  }
  // Curved upward cast-iron front basket ribs cradling the split logs
  const ribCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08, -0.16),
    new THREE.Vector3(0, 0.075, 0.08),
    new THREE.Vector3(0, 0.13, 0.18),
    new THREE.Vector3(0, 0.25, 0.22),
  ]);
  const ribGeo = trackGeo(new THREE.TubeGeometry(ribCurve, 14, 0.012, 8, false));
  for (let r = 0; r < 6; r++) {
    const rx = THREE.MathUtils.lerp(-0.39, 0.39, r / 5);
    const rib = new THREE.Mesh(ribGeo, castIronMat);
    rib.position.x = rx;
    grateGroup.add(rib);
  }
  const frontGrateRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.86, 10)), castIronMat);
  frontGrateRim.rotation.z = Math.PI / 2;
  frontGrateRim.position.set(0, 0.23, 0.215);
  grateGroup.add(frontGrateRim);

  // Pair of Turned LatheGeometry Antique-Brass Finial Andirons flanking the fire grate
  const andironProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.042, 0.0),
    new THREE.Vector2(0.048, 0.025),
    new THREE.Vector2(0.030, 0.055),
    new THREE.Vector2(0.024, 0.13),
    new THREE.Vector2(0.044, 0.18),
    new THREE.Vector2(0.036, 0.23),
    new THREE.Vector2(0.020, 0.28),
    new THREE.Vector2(0.032, 0.33),
    new THREE.Vector2(0.018, 0.365),
    new THREE.Vector2(0.052, 0.42),
    new THREE.Vector2(0.050, 0.475),
    new THREE.Vector2(0.018, 0.515),
    new THREE.Vector2(0.022, 0.54),
    new THREE.Vector2(0.001, 0.56),
  ];
  const andironLatheGeo = trackGeo(new THREE.LatheGeometry(andironProfile, 22));
  const clawArchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.085, 0.01, 0.02),
    new THREE.Vector3(-0.045, 0.07, 0.0),
    new THREE.Vector3(0.0, 0.09, 0.0),
    new THREE.Vector3(0.045, 0.07, 0.0),
    new THREE.Vector3(0.085, 0.01, 0.02),
  ]);
  const clawArchGeo = trackGeo(new THREE.TubeGeometry(clawArchCurve, 16, 0.014, 8, false));
  for (const side of [-1, 1] as const) {
    const andiron = new THREE.Group();
    andiron.position.set(side * 0.49, 2.32, 0.74);
    const feet = new THREE.Mesh(clawArchGeo, castIronMat);
    andiron.add(feet);
    const billet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.032, 0.44)), castIronMat);
    billet.position.set(0, 0.075, -0.22);
    andiron.add(billet);
    const column = new THREE.Mesh(andironLatheGeo, brassMat);
    column.position.y = 0.07;
    column.castShadow = true;
    andiron.add(column);
    hearthGroup.add(andiron);
  }

  // 6. Mounded Ash Bed + 22 Irregular Jittered Glowing Charcoal Chunks + 5 Rugged Split Logs
  const ashGeo = trackGeo(new THREE.IcosahedronGeometry(0.45, 2));
  jitterGeometry(ashGeo, 0.14, 3.7);
  const ashBed = new THREE.Mesh(ashGeo, sootMat);
  ashBed.scale.set(1.12, 0.22, 0.62);
  ashBed.position.set(0, 2.35, 0.49);
  hearthGroup.add(ashBed);

  const emberCoreMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#3d1208",
    emissive: new THREE.Color("#ff8e24"),
    emissiveIntensity: 2.35,
    roughness: 0.85,
  }));
  const emberMidMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#2b0d06",
    emissive: new THREE.Color("#ff4c0c"),
    emissiveIntensity: 1.95,
    roughness: 0.9,
  }));
  const emberDeepMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#200b07",
    emissive: new THREE.Color("#b81e06"),
    emissiveIntensity: 1.35,
    roughness: 0.94,
  }));
  const emberMats = [emberCoreMat, emberMidMat, emberDeepMat];

  const coalBaseGeo = trackGeo(new THREE.IcosahedronGeometry(0.068, 1));
  jitterGeometry(coalBaseGeo, 0.26, 8.3);
  for (let c = 0; c < 22; c++) {
    const angle = (c / 22) * Math.PI * 2 + (c % 3) * 0.45;
    const radial = c < 7 ? 0.12 + (c % 3) * 0.05 : 0.24 + (c % 4) * 0.055;
    const cx = Math.cos(angle) * radial * 1.18;
    const cz = 0.50 + Math.sin(angle) * radial * 0.52;
    const cy = 2.38 + (c < 9 ? 0.045 : 0.018) + (c % 3) * 0.012;
    const coal = new THREE.Mesh(coalBaseGeo, emberMats[c % 3]);
    coal.scale.set(0.82 + (c % 4) * 0.22, 0.55 + (c % 3) * 0.18, 0.78 + (c % 5) * 0.16);
    coal.rotation.set(c * 0.7, c * 1.3, c * 0.5);
    coal.position.set(cx, cy, cz);
    hearthGroup.add(coal);
  }

  // 5 rugged bark-textured charred split firewood logs stacked in a natural crisscrossed pyramid
  const logSpecs: Array<{ len: number; rTop: number; rBot: number; pos: [number, number, number]; rot: [number, number, number]; seed: number }> = [
    { len: 0.76, rTop: 0.072, rBot: 0.084, pos: [-0.06, 2.47, 0.46], rot: [0.06, 0.16, Math.PI / 2 - 0.06], seed: 1.4 },
    { len: 0.72, rTop: 0.068, rBot: 0.078, pos: [0.08, 2.48, 0.58], rot: [-0.05, -0.22, Math.PI / 2 + 0.08], seed: 2.9 },
    { len: 0.66, rTop: 0.060, rBot: 0.070, pos: [-0.14, 2.57, 0.53], rot: [0.22, 0.42, Math.PI / 2 - 0.34], seed: 4.3 },
    { len: 0.64, rTop: 0.058, rBot: 0.068, pos: [0.15, 2.58, 0.50], rot: [-0.18, -0.46, Math.PI / 2 + 0.36], seed: 5.7 },
    { len: 0.56, rTop: 0.050, rBot: 0.058, pos: [0.01, 2.65, 0.49], rot: [0.14, 0.12, Math.PI / 2 - 0.18], seed: 7.1 },
  ];
  for (const spec of logSpecs) {
    const logGeo = trackGeo(new THREE.CylinderGeometry(spec.rTop, spec.rBot, spec.len, 12, 5));
    jitterGeometry(logGeo, 0.11, spec.seed);
    const logMesh = new THREE.Mesh(logGeo, charredBarkMat);
    logMesh.position.set(...spec.pos);
    logMesh.rotation.set(...spec.rot);
    logMesh.castShadow = true;
    logMesh.receiveShadow = true;
    hearthGroup.add(logMesh);
  }

  // Dedicated warm inner firebox point light illuminating firebrick cheeks, grate, andirons & keystone
  const fireboxLight = new THREE.PointLight("#ff7420", 5.2, 3.2, 1.55);
  fireboxLight.position.set(0, 2.76, 0.54);
  hearthGroup.add(fireboxLight);

  // 7. Volumetric Layered Animated Fire (soft painted additive flame sprites — zero hard cones!)
  interface HearthFlameLayer {
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    baseX: number;
    baseY: number;
    baseW: number;
    baseH: number;
    baseOpacity: number;
    phase: number;
    speed: number;
    swayAmp: number;
  }
  const hearthFlameLayers: HearthFlameLayer[] = [];

  // Broad warm inner-firebox enveloping glow halo behind the logs
  const hearthGlowMat = trackMat(new THREE.SpriteMaterial({
    map: sparkleTex,
    color: "#ff6e1c",
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  const hearthGlowSprite = new THREE.Sprite(hearthGlowMat);
  hearthGlowSprite.position.set(0, 2.82, 0.44);
  hearthGlowSprite.scale.set(1.22, 0.98, 1);
  hearthGroup.add(hearthGlowSprite);

  const flameSpecs: Array<{
    x: number; y: number; z: number; w: number; h: number;
    color: string; opacity: number; phase: number; speed: number; sway: number;
  }> = [
    // Outer translucent amber-orange flame tongues
    { x: -0.25, y: 2.76, z: 0.48, w: 0.36, h: 0.62, color: "#ff721c", opacity: 0.72, phase: 0.4, speed: 6.4, sway: 0.026 },
    { x: 0.25, y: 2.75, z: 0.49, w: 0.34, h: 0.58, color: "#ff7820", opacity: 0.70, phase: 2.1, speed: 6.8, sway: 0.025 },
    { x: -0.11, y: 2.84, z: 0.50, w: 0.42, h: 0.78, color: "#ff8c26", opacity: 0.78, phase: 1.2, speed: 5.9, sway: 0.032 },
    { x: 0.12, y: 2.82, z: 0.51, w: 0.40, h: 0.74, color: "#ff8624", opacity: 0.76, phase: 3.6, speed: 6.2, sway: 0.030 },
    { x: 0.0, y: 2.91, z: 0.48, w: 0.46, h: 0.90, color: "#ff9830", opacity: 0.80, phase: 4.8, speed: 5.5, sway: 0.036 },
    { x: 0.02, y: 3.04, z: 0.46, w: 0.30, h: 0.62, color: "#ff6214", opacity: 0.52, phase: 5.7, speed: 7.4, sway: 0.042 },
    // Luminous golden-white incandescent inner flame cores nestled between logs
    { x: -0.15, y: 2.67, z: 0.54, w: 0.24, h: 0.42, color: "#ffe18c", opacity: 0.86, phase: 0.9, speed: 7.6, sway: 0.016 },
    { x: 0.01, y: 2.72, z: 0.56, w: 0.30, h: 0.52, color: "#fff0b8", opacity: 0.92, phase: 2.8, speed: 7.1, sway: 0.018 },
    { x: 0.15, y: 2.66, z: 0.55, w: 0.24, h: 0.40, color: "#ffe086", opacity: 0.84, phase: 4.3, speed: 7.9, sway: 0.016 },
  ];
  for (const fs of flameSpecs) {
    const fMat = trackMat(new THREE.SpriteMaterial({
      map: flameTex,
      color: fs.color,
      transparent: true,
      opacity: fs.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const sp = new THREE.Sprite(fMat);
    sp.position.set(fs.x, fs.y, fs.z);
    sp.scale.set(fs.w, fs.h, 1);
    hearthGroup.add(sp);
    hearthFlameLayers.push({
      sprite: sp,
      mat: fMat,
      baseX: fs.x,
      baseY: fs.y,
      baseW: fs.w,
      baseH: fs.h,
      baseOpacity: fs.opacity,
      phase: fs.phase,
      speed: fs.speed,
      swayAmp: fs.sway,
    });
  }

  // 8. 20 Continuous Rising Glowing Fireplace Sparks / Embers Drifting into the Flue
  const hearthSparkCount = 20;
  const hearthSparkPos = new Float32Array(hearthSparkCount * 3);
  const hearthSparkCol = new Float32Array(hearthSparkCount * 3);
  const hearthSparkPhase = new Float32Array(hearthSparkCount);
  const hearthSparkSpeed = new Float32Array(hearthSparkCount);
  const hearthSparkBaseX = new Float32Array(hearthSparkCount);
  const hearthSparkBaseZ = new Float32Array(hearthSparkCount);
  for (let i = 0; i < hearthSparkCount; i++) {
    const frac = i / hearthSparkCount;
    hearthSparkBaseX[i] = -0.32 + (((Math.sin(i * 47.3) * 43758.5) % 1) + 1) % 1 * 0.64;
    hearthSparkBaseZ[i] = 0.40 + (((Math.cos(i * 23.1) * 19341.1) % 1) + 1) % 1 * 0.20;
    hearthSparkPhase[i] = frac;
    hearthSparkSpeed[i] = 0.34 + (i % 5) * 0.075;
    hearthSparkPos[i * 3] = hearthSparkBaseX[i];
    hearthSparkPos[i * 3 + 1] = 2.54 + frac * 0.94;
    hearthSparkPos[i * 3 + 2] = hearthSparkBaseZ[i];
    hearthSparkCol[i * 3] = 1.0;
    hearthSparkCol[i * 3 + 1] = 0.84 - frac * 0.46;
    hearthSparkCol[i * 3 + 2] = 0.42 - frac * 0.34;
  }
  const hearthSparkGeo = trackGeo(new THREE.BufferGeometry());
  hearthSparkGeo.setAttribute("position", new THREE.BufferAttribute(hearthSparkPos, 3));
  hearthSparkGeo.setAttribute("color", new THREE.BufferAttribute(hearthSparkCol, 3));
  const hearthSparkMat = trackMat(new THREE.PointsMaterial({
    map: sparkleTex,
    size: 0.115,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  const hearthSparkPoints = new THREE.Points(hearthSparkGeo, hearthSparkMat);
  hearthGroup.add(hearthSparkPoints);

  // 9. Lush Draped Mantel Pine-and-Holly Garland + Micro-Lights + Brass Candlesticks + Crimson Stocking
  const mantelTuftGeo = trackGeo(new THREE.IcosahedronGeometry(0.095, 1));
  jitterGeometry(mantelTuftGeo, 0.24, 9.1);
  const mantelBerryGeo = trackGeo(new THREE.SphereGeometry(0.022, 10, 10));
  const mantelBulbGeo = trackGeo(new THREE.SphereGeometry(0.022, 10, 10));
  const mantelBulbMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#fff4cf",
    emissive: new THREE.Color("#ffc35c"),
    emissiveIntensity: 2.35,
    roughness: 0.18,
  }));
  const mantelConeGeo = trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.015, 0.005),
    new THREE.Vector2(0.036, 0.028),
    new THREE.Vector2(0.044, 0.064),
    new THREE.Vector2(0.034, 0.105),
    new THREE.Vector2(0.001, 0.148),
  ], 12));
  jitterGeometry(mantelConeGeo, 0.09, 5.1);

  const mantelSwagCount = 44;
  for (let m = 0; m < mantelSwagCount; m++) {
    const u = m / (mantelSwagCount - 1);
    const mx = THREE.MathUtils.lerp(-1.18, 1.18, u);
    // Double-catenary swag draping slightly along the walnut mantel lip
    const swagDip = Math.abs(Math.sin(u * Math.PI * 2)) * 0.075 + Math.sin(u * Math.PI) * 0.03;
    const my = 3.935 - swagDip;
    const mz = 0.84 + Math.sin(m * 1.9) * 0.04;

    const tuft = new THREE.Mesh(mantelTuftGeo, m % 3 === 0 ? pineLightMat : pineNeedleMat);
    tuft.scale.set(1.25 + (m % 3) * 0.14, 0.56, 0.92 + (m % 4) * 0.08);
    tuft.position.set(mx, my, mz);
    tuft.rotation.set(0.45 + (m % 3) * 0.14, m * 0.85, (m % 2 === 0 ? 1 : -1) * 0.65);
    hearthGroup.add(tuft);

    // Occasional snow-dusted pine tips
    if (m % 7 === 3) {
      const tipSnow = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 8, 8)), snowCapMat);
      tipSnow.scale.set(1.3, 0.45, 0.85);
      tipSnow.position.set(mx, my + 0.035, mz + 0.055);
      hearthGroup.add(tipSnow);
    }
    // Clustered crimson holly berries
    if (m % 5 === 2) {
      for (const [bx, by] of [[-0.02, 0.0], [0.02, -0.015]] as const) {
        const berry = new THREE.Mesh(mantelBerryGeo, hollyBerryMat);
        berry.position.set(mx + bx, my - 0.018 + by, mz + 0.082);
        hearthGroup.add(berry);
      }
    }
    // 9 warm golden twinkling fairy micro-lights matching the overhead beam garland
    if (m % 5 === 1) {
      const bulb = new THREE.Mesh(mantelBulbGeo, mantelBulbMat);
      bulb.position.set(mx, my - 0.038, mz + 0.085);
      hearthGroup.add(bulb);
      const bulbHalo = new THREE.Sprite(trackMat(new THREE.SpriteMaterial({
        map: sparkleTex,
        color: "#ffd178",
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })));
      bulbHalo.position.set(mx, my - 0.038, mz + 0.10);
      bulbHalo.scale.set(0.20, 0.20, 1);
      hearthGroup.add(bulbHalo);
    }
    // Petite pinecones nestled into the garland
    if (m === 10 || m === 22 || m === 34) {
      const pCone = new THREE.Mesh(mantelConeGeo, pineconeMat);
      pCone.rotation.x = Math.PI + 0.25;
      pCone.position.set(mx, my - 0.02, mz + 0.075);
      hearthGroup.add(pCone);
    }
  }

  // Pair of Turned Brass Candlesticks with Cream Wax Tapers & Soft Volumetric Teardrop Flames
  const candlestickProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.098, 0.016),
    new THREE.Vector2(0.068, 0.034),
    new THREE.Vector2(0.032, 0.062),
    new THREE.Vector2(0.022, 0.135),
    new THREE.Vector2(0.038, 0.165),
    new THREE.Vector2(0.020, 0.195),
    new THREE.Vector2(0.056, 0.228),
    new THREE.Vector2(0.052, 0.244),
    new THREE.Vector2(0.032, 0.242),
    new THREE.Vector2(0.001, 0.232),
  ];
  const candlestickGeo = trackGeo(new THREE.LatheGeometry(candlestickProfile, 22));
  const mantelWaxMat = trackMat(new THREE.MeshStandardMaterial({ color: "#f6ebd4", roughness: 0.58 }));
  const mantelCandleFlames: Array<{ sprite: THREE.Sprite; halo: THREE.Sprite; baseH: number; phase: number }> = [];

  for (const [cx, taperH, phase] of [[-0.96, 0.28, 0.5], [0.96, 0.23, 2.6]] as const) {
    const holder = new THREE.Mesh(candlestickGeo, brassMat);
    holder.position.set(cx, 3.92, 0.62);
    holder.castShadow = true;
    hearthGroup.add(holder);

    const taper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.030, taperH, 14)), mantelWaxMat);
    taper.position.set(cx, 4.155 + taperH / 2, 0.62);
    hearthGroup.add(taper);

    const wick = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 6)), darkTimberMat);
    wick.position.set(cx, 4.155 + taperH + 0.009, 0.62);
    hearthGroup.add(wick);

    const fSprite = new THREE.Sprite(trackMat(new THREE.SpriteMaterial({
      map: candleFlameTex,
      color: "#ffeaad",
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })));
    fSprite.position.set(cx, 4.155 + taperH + 0.062, 0.62);
    fSprite.scale.set(0.095, 0.165, 1);
    hearthGroup.add(fSprite);

    const fHalo = new THREE.Sprite(trackMat(new THREE.SpriteMaterial({
      map: sparkleTex,
      color: "#ffbe5e",
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })));
    fHalo.position.set(cx, 4.155 + taperH + 0.055, 0.62);
    fHalo.scale.set(0.36, 0.36, 1);
    hearthGroup.add(fHalo);
    mantelCandleFlames.push({ sprite: fSprite, halo: fHalo, baseH: 0.165, phase });
  }

  // Festive Sculpted Crimson Wool Stocking with Cream Knitted Cuff hanging from a brass hook
  const stockingGroup = new THREE.Group();
  stockingGroup.position.set(0.75, 3.85, 0.905);
  stockingGroup.rotation.z = -0.06;
  hearthGroup.add(stockingGroup);

  const stockingWoolMat = trackMat(new THREE.MeshStandardMaterial({ color: "#9c1b2c", roughness: 0.88, metalness: 0.02 }));
  const stockingCuffMat = trackMat(new THREE.MeshStandardMaterial({ color: "#f3e7ce", roughness: 0.92, metalness: 0.01 }));

  // Brass mantel hook gripping the shelf edge
  const hookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.07, -0.05),
    new THREE.Vector3(0, 0.075, 0.02),
    new THREE.Vector3(0, 0.02, 0.032),
    new THREE.Vector3(0, -0.035, 0.012),
    new THREE.Vector3(0, -0.025, 0.042),
  ]);
  stockingGroup.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(hookCurve, 14, 0.009, 8, false)), brassMat));

  // Hanging red ribbon loop
  const hangLoop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.028, 0.007, 8, 16)), crimsonRibbonMat);
  hangLoop.position.set(-0.04, -0.04, 0.015);
  stockingGroup.add(hangLoop);

  // Plush cream knitted cuff with ribbed trim
  const cuffGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.090, 0.135, 18, 3));
  jitterGeometry(cuffGeo, 0.045, 2.2);
  const cuff = new THREE.Mesh(cuffGeo, stockingCuffMat);
  cuff.scale.set(1.08, 1.0, 0.72);
  cuff.position.set(0, -0.115, 0.01);
  cuff.castShadow = true;
  stockingGroup.add(cuff);
  const cuffRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.092, 0.016, 8, 18)), stockingCuffMat);
  cuffRim.rotation.x = Math.PI / 2;
  cuffRim.scale.set(1.08, 0.72, 1);
  cuffRim.position.set(0, -0.18, 0.01);
  stockingGroup.add(cuffRim);

  // Sculpted curved crimson stocking leg & rounded upturned foot
  const stockingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.16, 0.01),
    new THREE.Vector3(0.005, -0.34, 0.014),
    new THREE.Vector3(0.025, -0.49, 0.018),
    new THREE.Vector3(0.11, -0.56, 0.022),
    new THREE.Vector3(0.21, -0.54, 0.024),
  ]);
  const stockingLeg = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(stockingCurve, 22, 0.076, 14, false)), stockingWoolMat);
  stockingLeg.scale.set(1, 1, 0.70);
  stockingLeg.castShadow = true;
  stockingGroup.add(stockingLeg);

  // Cream rounded toe & heel patches + tiny gleaming brass bell on the cuff
  const toeCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.076, 14, 14)), stockingCuffMat);
  toeCap.scale.set(1.05, 0.96, 0.70);
  toeCap.position.set(0.215, -0.538, 0.024);
  stockingGroup.add(toeCap);
  const heelPatch = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 12, 12)), stockingCuffMat);
  heelPatch.scale.set(0.95, 0.95, 0.72);
  heelPatch.position.set(-0.005, -0.515, 0.016);
  stockingGroup.add(heelPatch);
  const cuffBell = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.020, 10, 10)), brassMat);
  cuffBell.position.set(0.072, -0.165, 0.072);
  stockingGroup.add(cuffBell);

  // =========================================================================
  // ARCHED FROSTED WORKSHOP WINDOW + AURORA + MOONLIT ALPINE PINES + 3D SNOW
  // =========================================================================
  const winCenterX = -0.22;
  const winW = 4.9;
  const winH = 2.62;
  const winY = 2.09;

  // Deep timber windowsill & arched casing with softly molded edges
  addRoundedBox(scene, winW + 0.36, 0.12, 0.46, 0.045, winCenterX, 0.78, wallZ + 0.14, walnutMat, true, true);
  addRoundedBox(scene, 0.18, winH + 0.22, 0.30, 0.05, winCenterX - winW / 2 - 0.05, winY, wallZ + 0.08, darkTimberMat);
  addRoundedBox(scene, 0.18, winH + 0.22, 0.30, 0.05, winCenterX + winW / 2 + 0.05, winY, wallZ + 0.08, darkTimberMat);
  addRoundedBox(scene, winW + 0.32, 0.14, 0.32, 0.05, winCenterX, 3.44, wallZ + 0.08, darkTimberMat);

  // Decorative arched brow molding framing the upper window
  const archFrame = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(winW * 0.505, 0.085, 10, 36, Math.PI)),
    darkTimberMat,
  );
  archFrame.scale.set(1, 0.28, 1);
  archFrame.position.set(winCenterX, 3.36, wallZ + 0.12);
  scene.add(archFrame);

  const archBrassTrim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(winW * 0.505, 0.025, 8, 36, Math.PI)),
    darkBrassMat,
  );
  archBrassTrim.scale.set(1, 0.28, 1);
  archBrassTrim.position.set(winCenterX, 3.36, wallZ + 0.20);
  scene.add(archBrassTrim);

  // Molded muntins with softly rounded edges + brass rosette bosses at the crossings
  for (const offset of [-winW / 6, winW / 6]) {
    const muntin = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.065, winH, 0.12, 2, 0.028)), darkTimberMat);
    muntin.position.set(winCenterX + offset, winY, wallZ + 0.05);
    scene.add(muntin);
  }
  const crossMuntin = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(winW, 0.07, 0.12, 2, 0.03)), darkTimberMat);
  crossMuntin.position.set(winCenterX, winY + 0.06, wallZ + 0.05);
  scene.add(crossMuntin);
  addBox(scene, 0.12, 0.045, 0.05, winCenterX, winY + 0.06, wallZ + 0.13, brassMat);
  const rosetteGeo = trackGeo(new THREE.SphereGeometry(0.038, 12, 10));
  for (const offset of [-winW / 6, 0, winW / 6]) {
    const rosette = new THREE.Mesh(rosetteGeo, brassMat);
    rosette.scale.set(1, 1, 0.5);
    rosette.position.set(winCenterX + offset, winY + 0.06, wallZ + 0.09);
    scene.add(rosette);
  }

  const paneW = winW / 3;
  const paneH = winH / 2;
  const frostPaneMat = trackMat(new THREE.MeshBasicMaterial({
    map: frostTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  }));
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 2; row++) {
      const px = winCenterX - winW / 2 + paneW * (col + 0.5);
      const py = 0.78 + paneH * (row + 0.5);
      const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(paneW - 0.05, paneH - 0.05)), frostPaneMat);
      pane.position.set(px, py, wallZ + 0.02);
      scene.add(pane);
    }
  }

  // Night Sky, Shimmering Aurora Curtain & Moonlit Alpine Pines Outside
  const skyPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(22, 11)),
    trackMat(new THREE.MeshBasicMaterial({ map: nightSkyTex, fog: false })),
  );
  skyPlane.position.set(0.0, 2.9, -11.2);
  scene.add(skyPlane);

  const auroraRibbonMat = trackMat(new THREE.MeshBasicMaterial({
    map: auroraTex,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  }));
  const auroraRibbon = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, 2.4)), auroraRibbonMat);
  auroraRibbon.position.set(0.35, 3.18, -9.6);
  scene.add(auroraRibbon);

  const moonMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.46, 24, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: "#f6e7c4", fog: false })),
  );
  moonMesh.position.set(-1.72, 2.86, -8.8);
  scene.add(moonMesh);

  const moonHalo = new THREE.Sprite(
    trackMat(new THREE.SpriteMaterial({
      map: sparkleTex,
      color: "#f4d79e",
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })),
  );
  moonHalo.position.set(-1.72, 2.86, -8.9);
  moonHalo.scale.set(2.5, 2.5, 1);
  scene.add(moonHalo);

  const hillMatFar = trackMat(new THREE.MeshStandardMaterial({ color: "#1a3145", roughness: 0.92 }));
  const hillMatNear = trackMat(new THREE.MeshStandardMaterial({ color: "#7f9fb3", roughness: 0.88 }));
  const farHillGeo = trackGeo(new THREE.SphereGeometry(7.2, 48, 24));
  jitterGeometry(farHillGeo, 0.055, 1.9);
  const farHill = new THREE.Mesh(farHillGeo, hillMatFar);
  farHill.scale.set(1.75, 0.34, 0.45);
  farHill.position.set(-0.6, 0.18, -9.2);
  scene.add(farHill);

  const nearHillGeo = trackGeo(new THREE.SphereGeometry(5.8, 48, 24));
  jitterGeometry(nearHillGeo, 0.07, 5.4);
  const nearHill = new THREE.Mesh(nearHillGeo, hillMatNear);
  nearHill.scale.set(1.85, 0.24, 0.36);
  nearHill.position.set(0.4, 0.05, -6.25);
  scene.add(nearHill);

  const pineSilMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#16302e",
    emissive: new THREE.Color("#0c201e"),
    emissiveIntensity: 0.5,
    roughness: 0.9,
  }));
  // Bright vista-only snow & trunk materials so the pines read against the aurora sky
  const vistaSnowMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#e8f1f8",
    emissive: new THREE.Color("#a9c6de"),
    emissiveIntensity: 0.42,
    roughness: 0.82,
  }));
  const vistaTrunkMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#2c2016",
    emissive: new THREE.Color("#1a120b"),
    emissiveIntensity: 0.5,
    roughness: 0.9,
  }));
  const pinePositions: Array<[number, number, number, number]> = [
    [-3.15, 0.82, -4.4, 1.05],
    [-2.25, 0.86, -5.6, 1.28],
    [-1.4, 0.78, -4.1, 0.82],
    [-0.55, 0.92, -6.2, 1.45],
    [0.32, 0.85, -4.7, 1.12],
    [1.15, 0.90, -5.9, 1.32],
    [1.92, 0.80, -4.2, 0.96],
    [2.75, 0.88, -5.4, 1.20],
  ];
  // Sculpted organic ruffled pines with snow-laden boughs — zero pyramid cones
  for (const [px, py, pz, s] of pinePositions) {
    const pine = makeOrganicPine(s);
    pine.position.set(px, py - 0.12 * s, pz);
    scene.add(pine);
  }

  // Drifting 3D winter snow outside the window (+ Snow Flurry burst pool!)
  const baseSnowCount = 140;
  const snowCount = 340;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = -3.7 + (((i * 73.13) % 100) / 100) * 7.4;
    snowPositions[i * 3 + 1] = i < baseSnowCount ? 0.75 + (((i * 37.71) % 100) / 100) * 3.15 : 4.2 + (i % 25) * 0.16;
    snowPositions[i * 3 + 2] = -2.52 - (i % 10) * 0.38;
    snowSpeeds[i] = 0.24 + (i % 5) * 0.075;
  }
  const snowGeo = trackGeo(new THREE.BufferGeometry());
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = trackMat(new THREE.PointsMaterial({
    map: snowTex,
    color: "#edf6ff",
    size: 0.12,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  }));
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  scene.add(snowPoints);

  // =========================================================================
  // WINDOWSILL CANDLES
  // =========================================================================
  const flameMeshes: THREE.Mesh[] = [];
  const candleWaxMat = trackMat(new THREE.MeshStandardMaterial({ color: "#f6ebd4", roughness: 0.62 }));
  const flameMat = trackMat(new THREE.MeshBasicMaterial({ color: "#ffd884" }));
  for (const [cx, ch] of [[-1.42, 0.30], [-1.08, 0.21], [1.38, 0.26]] as const) {
    const saucer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.025, 16)), brassMat);
    saucer.position.set(cx, 0.855, wallZ + 0.22);
    scene.add(saucer);

    const wax = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.058, ch, 14)), candleWaxMat);
    wax.position.set(cx, 0.868 + ch / 2, wallZ + 0.22);
    scene.add(wax);

    const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.026, 0.085, 10)), flameMat);
    flame.position.set(cx, 0.87 + ch + 0.045, wallZ + 0.22);
    scene.add(flame);
    flameMeshes.push(flame);
  }

  // =========================================================================
  // DARK-WALNUT & ANTIQUE-BRASS SORTING WORKBENCH + BRASS ROLLER CONVEYOR
  // =========================================================================
  // Routed walnut bench top with softly rounded edges + carved ogee front molding
  const benchTop = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(7.1, 0.22, 2.38, 4, 0.055)),
    walnutMat,
  );
  benchTop.position.set(0.05, -0.11, 0.14);
  benchTop.castShadow = true;
  benchTop.receiveShadow = true;
  scene.add(benchTop);

  const moldingShape = new THREE.Shape();
  moldingShape.moveTo(0, 0.01);
  moldingShape.bezierCurveTo(0.018, -0.012, 0.035, -0.018, 0.042, -0.042);
  moldingShape.bezierCurveTo(0.047, -0.06, 0.032, -0.072, 0.012, -0.078);
  moldingShape.lineTo(0, -0.078);
  moldingShape.closePath();
  const moldingGeo = trackGeo(new THREE.ExtrudeGeometry(moldingShape, { depth: 7.14, bevelEnabled: false, curveSegments: 10 }));
  moldingGeo.rotateY(Math.PI / 2);
  const frontMolding = new THREE.Mesh(moldingGeo, walnutMat);
  frontMolding.position.set(0.05 - 3.57, -0.015, 1.345);
  frontMolding.castShadow = true;
  scene.add(frontMolding);

  addBox(scene, 7.14, 0.045, 0.05, 0.05, -0.02, 1.34, brassMat);
  addBox(scene, 7.14, 0.035, 0.04, 0.05, -0.20, 1.34, darkBrassMat);

  // Recessed apron with softened edges
  const apron = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(6.5, 0.34, 1.9, 3, 0.05)), darkTimberMat);
  apron.position.set(0.05, -0.39, 0.14);
  apron.receiveShadow = true;
  scene.add(apron);

  // Hand-turned lathed bench legs with bulb & collar turnings + brass corner brackets
  const legProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.105, 0.0),
    new THREE.Vector2(0.118, 0.035),
    new THREE.Vector2(0.070, 0.075),
    new THREE.Vector2(0.098, 0.17),
    new THREE.Vector2(0.112, 0.29),
    new THREE.Vector2(0.072, 0.44),
    new THREE.Vector2(0.060, 0.95),
    new THREE.Vector2(0.092, 1.10),
    new THREE.Vector2(0.096, 1.16),
    new THREE.Vector2(0.062, 1.26),
    new THREE.Vector2(0.060, 1.70),
    new THREE.Vector2(0.102, 1.80),
    new THREE.Vector2(0.102, 1.92),
    new THREE.Vector2(0.001, 1.92),
  ];
  const legGeo = trackGeo(new THREE.LatheGeometry(legProfile, 20));
  const legBracketGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.128, 0.075, 20));
  for (const lx of [-2.98, 3.08]) {
    for (const lz of [-0.72, 1.0]) {
      const leg = new THREE.Mesh(legGeo, darkTimberMat);
      leg.position.set(lx, -2.14, lz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      scene.add(leg);
      // polished brass corner bracket collar where the leg meets the bench top
      const bracket = new THREE.Mesh(legBracketGeo, brassMat);
      bracket.position.set(lx, -0.26, lz);
      bracket.castShadow = true;
      scene.add(bracket);
    }
  }

  const conveyorZ = 0.16;
  const conveyorLen = 6.75;
  const conveyorCenterX = 0.70;
  // Cast-iron side rails (softened) + bolted brass top rails with dome rivet heads
  for (const dz of [-0.56, 0.56]) {
    const rail = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(conveyorLen, 0.16, 0.065, 3, 0.028)), castIronMat);
    rail.position.set(conveyorCenterX, 0.08, conveyorZ + dz);
    rail.castShadow = true;
    rail.receiveShadow = true;
    scene.add(rail);
    addBox(scene, conveyorLen, 0.025, 0.075, conveyorCenterX, 0.168, conveyorZ + dz, brassMat);
    // evenly spaced dome-headed brass bolts fastening the brass rail
    for (let b = 0; b < 13; b++) {
      const boltX = conveyorCenterX - conveyorLen / 2 + 0.18 + b * ((conveyorLen - 0.36) / 12);
      const bolt = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.021, 10, 8)), darkBrassMat);
      bolt.scale.set(1, 0.62, 1);
      bolt.position.set(boltX, 0.172, conveyorZ + dz + (dz > 0 ? 0.026 : -0.026));
      scene.add(bolt);
    }
  }

  const rollers: THREE.Group[] = [];
  // Finely grooved brass roller: lathed profile with delicate ring grooves + end journals
  const rollerProfilePts: THREE.Vector2[] = [];
  rollerProfilePts.push(new THREE.Vector2(0.0, -0.545));
  rollerProfilePts.push(new THREE.Vector2(0.023, -0.545));
  rollerProfilePts.push(new THREE.Vector2(0.023, -0.52));
  rollerProfilePts.push(new THREE.Vector2(0.067, -0.515));
  const grooveSteps = 13;
  for (let gI = 0; gI <= grooveSteps * 2; gI++) {
    const gy = -0.5 + (gI / (grooveSteps * 2)) * 1.0;
    const gr = gI % 2 === 0 ? 0.064 : 0.0585;
    rollerProfilePts.push(new THREE.Vector2(gr, gy));
  }
  rollerProfilePts.push(new THREE.Vector2(0.067, 0.515));
  rollerProfilePts.push(new THREE.Vector2(0.023, 0.52));
  rollerProfilePts.push(new THREE.Vector2(0.023, 0.545));
  rollerProfilePts.push(new THREE.Vector2(0.0, 0.545));
  const rollerBodyGeo = trackGeo(new THREE.LatheGeometry(rollerProfilePts, 20));
  rollerBodyGeo.rotateX(Math.PI / 2);
  const rollerMarkerGeo = trackGeo(new RoundedBoxGeometry(0.02, 0.014, 0.96, 2, 0.006));
  const rollerBearingGeo = trackGeo(new THREE.SphereGeometry(0.045, 12, 10));

  for (let i = 0; i < 21; i++) {
    const rx = -2.42 + i * 0.295;
    const roller = new THREE.Group();
    roller.position.set(rx, 0.105, conveyorZ);

    const body = new THREE.Mesh(rollerBodyGeo, brassMat);
    body.castShadow = true;
    body.receiveShadow = true;
    roller.add(body);

    const flute = new THREE.Mesh(rollerMarkerGeo, darkBrassMat);
    flute.position.y = 0.058;
    roller.add(flute);

    scene.add(roller);
    rollers.push(roller);

    // domed bearing housings cradling each roller journal on both side rails
    for (const dz of [-0.56, 0.56]) {
      const bearing = new THREE.Mesh(rollerBearingGeo, darkBrassMat);
      bearing.scale.set(1, 0.72, 1);
      bearing.position.set(rx, 0.105, conveyorZ + dz);
      scene.add(bearing);
    }
  }

  // =========================================================================
  // STACKED HOLIDAY GIFT CRATES & WRAPPED PRESENTS (Workshop Depth & Joy!)
  // =========================================================================
  const addMiniGift = (
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    rotY: number,
    wrapMat: THREE.Material,
    ribMat: THREE.Material,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y + h / 2, z);
    g.rotation.y = rotY;
    addRoundedBox(g, w, h, d, 0.03, 0, 0, 0, wrapMat, true, true);
    addBox(g, 0.07, h + 0.014, d + 0.014, 0, 0, 0, ribMat);
    addBox(g, w + 0.014, h + 0.014, 0.07, 0, 0, 0, ribMat);
    const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 10)), ribMat);
    knot.position.y = h / 2 + 0.03;
    g.add(knot);
    scene.add(g);
  };

  // Left floor stack near the brick hearth
  const crateL1 = addRoundedBox(scene, 0.95, 0.85, 0.88, 0.035, -3.95, -1.71, 0.35, crateMatA, true, true);
  crateL1.rotation.y = 0.18;
  const crateL2 = addRoundedBox(scene, 0.72, 0.68, 0.70, 0.03, -4.15, -0.94, 0.25, crateMatB, true, true);
  crateL2.rotation.y = -0.14;
  addMiniGift(-3.75, -0.60, 0.42, 0.46, 0.36, 0.40, 0.32, giftBurgundyMat, goldRibbonMat);
  addMiniGift(-3.28, -2.14, 0.96, 0.56, 0.44, 0.48, -0.22, giftGreenMat, crimsonRibbonMat);

  // Under-bench gift crates waiting for the next Night Express run
  const crateU1 = addRoundedBox(scene, 0.92, 0.76, 0.82, 0.035, -1.25, -1.76, 0.22, crateMatB, true, true);
  crateU1.rotation.y = 0.06;
  addMiniGift(-0.28, -2.14, 0.45, 0.62, 0.48, 0.54, 0.14, giftNavyMat, goldRibbonMat);
  addMiniGift(0.55, -2.14, 0.28, 0.54, 0.42, 0.50, -0.18, giftBurgundyMat, goldRibbonMat);
  addMiniGift(-0.22, -1.66, 0.42, 0.40, 0.32, 0.38, -0.28, giftGreenMat, crimsonRibbonMat);

  // Back-left workbench corner festive gift stack
  addMiniGift(-3.12, 0.0, -0.42, 0.52, 0.42, 0.46, 0.22, giftGreenMat, goldRibbonMat);
  addMiniGift(-3.08, 0.42, -0.44, 0.36, 0.30, 0.34, -0.18, giftBurgundyMat, goldRibbonMat);

  // =========================================================================
  // VINTAGE EMERALD-GLASS BRASS BANKER'S LAMP (Clickable to Toggle Mood!)
  // =========================================================================
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-2.36, 0.0, -0.44);
  scene.add(lampGroup);

  // Sculpted brass pedestal: one flowing lathe profile (foot, bead, stem)
  const lampPedestal = new THREE.Mesh(trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.27, 0.0),
    new THREE.Vector2(0.29, 0.018),
    new THREE.Vector2(0.245, 0.048),
    new THREE.Vector2(0.175, 0.070),
    new THREE.Vector2(0.148, 0.095),
    new THREE.Vector2(0.172, 0.125),
    new THREE.Vector2(0.125, 0.150),
    new THREE.Vector2(0.072, 0.175),
    new THREE.Vector2(0.055, 0.205),
    new THREE.Vector2(0.001, 0.215),
  ], 28)), brassMat);
  lampPedestal.castShadow = true;
  lampGroup.add(lampPedestal);
  const pedestalBead = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.085, 0.016, 10, 24)), darkBrassMat);
  pedestalBead.rotation.x = Math.PI / 2;
  pedestalBead.position.y = 0.165;
  lampGroup.add(pedestalBead);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.12, 0),
    new THREE.Vector3(-0.04, 0.95, 0.02),
    new THREE.Vector3(0.22, 1.56, 0.14),
    new THREE.Vector3(0.58, 1.48, 0.26),
  ]);
  const neckMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(neckCurve, 24, 0.032, 12, false)), brassMat);
  neckMesh.castShadow = true;
  lampGroup.add(neckMesh);

  const shadeGroup = new THREE.Group();
  shadeGroup.position.set(0.62, 1.44, 0.28);
  shadeGroup.rotation.set(0.22, -0.32, -0.36);
  lampGroup.add(shadeGroup);

  // Curved emerald banker's shade: lathed flowing silhouette, half-shell + rolled brass rim
  const shadeGeo = trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.155, 0.22),
    new THREE.Vector2(0.205, 0.17),
    new THREE.Vector2(0.252, 0.06),
    new THREE.Vector2(0.285, -0.06),
    new THREE.Vector2(0.298, -0.16),
    new THREE.Vector2(0.278, -0.21),
  ], 28, 0, Math.PI));
  const shadeShell = new THREE.Mesh(shadeGeo, emeraldShadeMat);
  shadeShell.rotation.z = Math.PI / 2;
  shadeShell.rotation.y = Math.PI / 2;
  shadeGroup.add(shadeShell);

  const shadeRimGeo = trackGeo(new THREE.TorusGeometry(0.282, 0.013, 8, 28, Math.PI));
  shadeRimGeo.rotateX(Math.PI / 2);
  shadeRimGeo.rotateY(Math.PI / 2);
  shadeRimGeo.translate(0, -0.19, 0);
  const shadeRim = new THREE.Mesh(shadeRimGeo, brassMat);
  shadeRim.rotation.z = Math.PI / 2;
  shadeRim.rotation.y = Math.PI / 2;
  shadeGroup.add(shadeRim);

  for (const sx of [-0.22, 0.22]) {
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14)), brassMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(sx, 0, 0);
    shadeGroup.add(cap);
  }

  const bulbMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#fff5d6",
    emissive: new THREE.Color("#ffc96e"),
    emissiveIntensity: 2.35,
    roughness: 0.15,
  }));
  const bulbMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 16, 16)), bulbMat);
  bulbMesh.position.set(0, -0.05, 0.02);
  shadeGroup.add(bulbMesh);

  // =========================================================================
  // WORKBENCH PROPS (Wax Seal Stamp, Spool of Ribbon, Parchment Tally)
  // =========================================================================
  const propGroup = new THREE.Group();
  propGroup.position.set(-2.48, 0.0, 0.86);
  scene.add(propGroup);

  // Turned brass wax-seal stamp: lathed foot + lathed walnut grip
  const stampFoot = new THREE.Mesh(trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.072, 0.0),
    new THREE.Vector2(0.078, 0.018),
    new THREE.Vector2(0.060, 0.042),
    new THREE.Vector2(0.038, 0.052),
    new THREE.Vector2(0.001, 0.055),
  ], 20)), brassMat);
  stampFoot.castShadow = true;
  propGroup.add(stampFoot);
  const stampHandle = new THREE.Mesh(trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.05),
    new THREE.Vector2(0.034, 0.055),
    new THREE.Vector2(0.026, 0.10),
    new THREE.Vector2(0.020, 0.15),
    new THREE.Vector2(0.030, 0.19),
    new THREE.Vector2(0.024, 0.225),
    new THREE.Vector2(0.001, 0.235),
  ], 18)), walnutMat);
  stampHandle.castShadow = true;
  propGroup.add(stampHandle);

  // Lathed twine spool: flanged dark-timber profile with crimson twine wound at the waist
  const spool = new THREE.Mesh(trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.104, 0.0),
    new THREE.Vector2(0.108, 0.012),
    new THREE.Vector2(0.096, 0.022),
    new THREE.Vector2(0.080, 0.030),
    new THREE.Vector2(0.080, 0.115),
    new THREE.Vector2(0.096, 0.125),
    new THREE.Vector2(0.108, 0.135),
    new THREE.Vector2(0.104, 0.147),
    new THREE.Vector2(0.001, 0.147),
  ], 22)), darkTimberMat);
  spool.position.set(0.28, 0.0, -0.06);
  spool.castShadow = true;
  propGroup.add(spool);
  const twine = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.083, 0.083, 0.082, 22)), crimsonRibbonMat);
  twine.position.set(0.28, 0.0735, -0.06);
  twine.castShadow = true;
  propGroup.add(twine);
  // loose twine tail draping off the spool across the bench
  const twineTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.28, 0.11, 0.02),
    new THREE.Vector3(0.38, 0.045, 0.10),
    new THREE.Vector3(0.50, 0.012, 0.05),
    new THREE.Vector3(0.60, 0.008, 0.14),
  ]);
  const twineTail = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(twineTailCurve, 20, 0.009, 8, false)), crimsonRibbonMat);
  propGroup.add(twineTail);

  // Brass-point packing awl resting beside the parchment tally
  const awl = new THREE.Group();
  awl.position.set(-0.52, 0.02, -0.10);
  awl.rotation.y = 0.55;
  const awlHandle = new THREE.Mesh(trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.026, 0.004),
    new THREE.Vector2(0.032, 0.05),
    new THREE.Vector2(0.022, 0.10),
    new THREE.Vector2(0.012, 0.115),
    new THREE.Vector2(0.001, 0.12),
  ], 14)), walnutMat);
  awlHandle.rotation.z = -Math.PI / 2;
  awlHandle.castShadow = true;
  awl.add(awlHandle);
  const awlNeedle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0035, 0.009, 0.19, 8)), brassMat);
  awlNeedle.rotation.z = -Math.PI / 2;
  awlNeedle.position.x = 0.215;
  awl.add(awlNeedle);
  propGroup.add(awl);

  const tally = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.012, 0.30)), creamParchmentMat);
  tally.position.set(-0.22, 0.006, 0.08);
  tally.rotation.y = 0.22;
  propGroup.add(tally);

  // =========================================================================
  // BAY 05 ARCHWAY + WARM ARRIVAL BEACON + SNOWY NIGHT EXPRESS MAIL CAR
  // =========================================================================
  const archX = 2.48;
  const archGroup = new THREE.Group();
  archGroup.position.set(archX, 0.0, conveyorZ);
  scene.add(archGroup);

  for (const pz of [-0.74, 0.74]) {
    addBox(archGroup, 0.22, 2.04, 0.22, 0, 1.02, pz, darkTimberMat, true, true);
    addBox(archGroup, 0.26, 0.08, 0.26, 0, 0.04, pz, brassMat);
    addBox(archGroup, 0.26, 0.08, 0.26, 0, 2.00, pz, brassMat);
  }
  addBox(archGroup, 0.28, 0.32, 1.76, 0, 2.10, 0, darkTimberMat, true, true);
  addBox(archGroup, 0.30, 0.05, 1.82, 0, 2.27, 0, brassMat);

  const signPlate = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.42, 0.34)),
    trackMat(new THREE.MeshStandardMaterial({ map: baySignTex, roughness: 0.35, metalness: 0.25 })),
  );
  signPlate.rotation.y = -Math.PI / 2;
  signPlate.position.set(-0.145, 2.10, 0);
  archGroup.add(signPlate);

  const frontSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.96, 0.24)),
    trackMat(new THREE.MeshStandardMaterial({ map: baySignTex, roughness: 0.35, metalness: 0.25 })),
  );
  frontSign.position.set(-0.08, 2.10, 0.90);
  archGroup.add(frontSign);

  const beaconMount = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.11, 0.12, 16)), brassMat);
  beaconMount.position.set(0, 2.33, 0.28);
  archGroup.add(beaconMount);

  const arrivalBeaconMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#ffd98c",
    emissive: new THREE.Color("#ff9d2e"),
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.1,
  }));
  const beaconGlobe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 20, 20)), arrivalBeaconMat);
  beaconGlobe.position.set(0, 2.48, 0.28);
  archGroup.add(beaconGlobe);

  const beaconCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.17, 0.13, 18)), brassMat);
  beaconCap.position.set(0, 2.63, 0.28);
  archGroup.add(beaconCap);

  const beaconHaloMat = trackMat(new THREE.SpriteMaterial({
    map: sparkleTex,
    color: "#ffb649",
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  const beaconHalo = new THREE.Sprite(beaconHaloMat);
  beaconHalo.position.set(0, 2.48, 0.28);
  beaconHalo.scale.set(1.25, 1.25, 1);
  archGroup.add(beaconHalo);

  // Waiting Illuminated Snowy Night Express Mail Car
  const carGroup = new THREE.Group();
  carGroup.position.set(4.18, 0.0, conveyorZ);
  scene.add(carGroup);

  addBox(carGroup, 2.25, 0.18, 1.80, 0, 0.06, 0, walnutMat, false, true);
  addBox(carGroup, 2.25, 2.10, 0.12, 0, 1.14, -0.84, coachGreenMat);
  addBox(carGroup, 0.12, 2.10, 1.80, 1.08, 1.14, 0, coachGreenMat);
  addBox(carGroup, 0.38, 2.10, 0.12, -0.92, 1.14, 0.84, coachGreenMat);
  addBox(carGroup, 0.42, 2.10, 0.12, 0.90, 1.14, 0.84, coachGreenMat);
  addBox(carGroup, 2.32, 0.06, 1.86, 0, 0.24, 0, brassMat);

  // Arched coach roof: rolled steel shell with end caps + a soft snow crown
  const carRoofGeo = trackGeo(new THREE.CylinderGeometry(1.0, 1.0, 2.42, 28, 1, true, 0, Math.PI));
  carRoofGeo.rotateZ(Math.PI / 2);
  const carRoof = new THREE.Mesh(carRoofGeo, coachGreenMat);
  carRoof.scale.set(1, 0.42, 0.94);
  carRoof.position.set(0, 2.18, 0);
  carRoof.castShadow = true;
  carGroup.add(carRoof);

  const roofEndMat = trackMat(new THREE.MeshStandardMaterial({ color: "#133c2e", roughness: 0.38, metalness: 0.16, side: THREE.DoubleSide }));
  const roofEndGeo = trackGeo(new THREE.CircleGeometry(1.0, 24, 0, Math.PI));
  for (const ex of [-1.21, 1.21]) {
    const cap = new THREE.Mesh(roofEndGeo, roofEndMat);
    cap.rotation.y = Math.PI / 2;
    cap.scale.set(1, 0.42, 0.94);
    cap.position.set(ex, 2.18, 0);
    carGroup.add(cap);
  }

  const roofSnowGeo = trackGeo(new THREE.CylinderGeometry(1.045, 1.045, 2.46, 28, 1, true, Math.PI * 0.2, Math.PI * 0.6));
  roofSnowGeo.rotateZ(Math.PI / 2);
  const roofSnow = new THREE.Mesh(roofSnowGeo, snowCapMat);
  roofSnow.scale.set(1, 0.42, 0.94);
  roofSnow.position.set(0, 2.185, 0);
  carGroup.add(roofSnow);
  // Coach chassis + brass railway wheels resting on iron rails
  addBox(carGroup, 2.30, 0.34, 1.65, 0, -0.22, 0, castIronMat);
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 20));
  wheelGeo.rotateX(Math.PI / 2);
  for (const wx of [-0.68, 0.68]) {
    for (const wz of [-0.74, 0.74]) {
      const wheel = new THREE.Mesh(wheelGeo, darkBrassMat);
      wheel.position.set(wx, -0.58, wz);
      carGroup.add(wheel);
    }
  }
  // Hanging brass interior coach lantern
  const lanternStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 10)), brassMat);
  lanternStem.position.set(-0.08, 2.04, 0.0);
  carGroup.add(lanternStem);
  const lanternCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.08, 14)), brassMat);
  lanternCap.position.set(-0.08, 1.93, 0.0);
  carGroup.add(lanternCap);
  const carLantern = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.068, 14, 14)),
    trackMat(new THREE.MeshStandardMaterial({
      color: "#fff0c4",
      emissive: new THREE.Color("#ffb852"),
      emissiveIntensity: 1.8,
      roughness: 0.25,
    })),
  );
  carLantern.position.set(-0.08, 1.85, 0.0);
  carGroup.add(carLantern);

  // =========================================================================
  // HERO CENTERPIECE: WRAPPED CHRISTMAS PARCEL ("OMARCHY #16481", clickable!)
  // =========================================================================
  const parcelGroup = new THREE.Group();
  parcelGroup.position.set(PARCEL_START_X, 0.173, conveyorZ);
  scene.add(parcelGroup);

  const parcelW = 1.32;
  const parcelH = 0.84;
  const parcelD = 1.02;

  const kraftHeroMat = trackMat(new THREE.MeshStandardMaterial({ map: kraftHeroTex, roughness: 0.78, metalness: 0.02 }));
  const kraftPlainMat = trackMat(new THREE.MeshStandardMaterial({ map: kraftPlainTex, roughness: 0.82, metalness: 0.02 }));

  // Softly beveled kraft parcel body — no razor-sharp cube edges
  const parcelBox = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(parcelW, parcelH, parcelD, 4, 0.07)),
    kraftPlainMat,
  );
  parcelBox.position.y = parcelH / 2;
  parcelBox.castShadow = true;
  parcelBox.receiveShadow = true;
  parcelGroup.add(parcelBox);

  // Manifest face inlays so the hero label rides the top & front softly
  const topInlay = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(parcelW - 0.06, parcelD - 0.06)), kraftHeroMat);
  topInlay.rotation.x = -Math.PI / 2;
  topInlay.position.y = parcelH + 0.002;
  parcelGroup.add(topInlay);
  const frontInlay = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(parcelW - 0.08, parcelH - 0.08)), kraftHeroMat);
  frontInlay.position.set(0, parcelH / 2, parcelD / 2 + 0.002);
  parcelGroup.add(frontInlay);

  // Snug satin crimson ribbon tubes hugging the parcel on both axes
  const ribbonWrapA = makeRibbonLoop(parcelW + 0.055, parcelH + 0.055, 0.16, 0.042);
  ribbonWrapA.position.set(0, parcelH / 2, 0);
  ribbonWrapA.castShadow = true;
  parcelGroup.add(ribbonWrapA);
  const ribbonWrapB = makeRibbonLoop(parcelD + 0.055, parcelH + 0.055, 0.16, 0.042);
  ribbonWrapB.rotation.y = Math.PI / 2;
  ribbonWrapB.position.set(0.06, parcelH / 2, 0);
  ribbonWrapB.castShadow = true;
  parcelGroup.add(ribbonWrapB);

  const bowGroup = new THREE.Group();
  bowGroup.position.set(0.06, parcelH + 0.03, 0);
  parcelGroup.add(bowGroup);

  // Multi-loop sculptural satin bow: two tiers of puffed ribbon loops + curling tails
  const bowLoopSpecs: Array<[number, number, number, number, number]> = [
    // [yaw, tiltX, scale, lift, twist]
    [0.35, 0.42, 1.30, 0.095, 0.30],
    [Math.PI - 0.35, 0.42, 1.30, 0.095, -0.30],
    [0.95, 0.55, 1.02, 0.125, 0.42],
    [Math.PI - 0.95, 0.55, 1.02, 0.125, -0.42],
    [1.65, 0.50, 0.88, 0.145, 0.36],
    [Math.PI - 1.65, 0.50, 0.88, 0.145, -0.36],
  ];
  for (const [yaw, tiltX, ls, lift, twist] of bowLoopSpecs) {
    const loop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.15, 0.043, 12, 28)), crimsonRibbonMat);
    loop.scale.set(ls * 1.22, ls * 0.62, ls * 0.82);
    loop.rotation.set(tiltX, yaw, twist);
    loop.position.set(Math.cos(yaw) * 0.13 * ls, lift, Math.sin(yaw) * 0.11 * ls);
    loop.castShadow = true;
    bowGroup.add(loop);
  }

  const bowKnot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.078, 18, 16)), crimsonRibbonMat);
  bowKnot.scale.set(1.18, 0.80, 1.05);
  bowKnot.position.y = 0.06;
  bowKnot.castShadow = true;
  bowGroup.add(bowKnot);

  // Softly curling ribbon tails spilling over the parcel's front edge
  for (const side of [-1, 1]) {
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.05, 0.05, 0.05),
      new THREE.Vector3(side * 0.18, 0.02, 0.30),
      new THREE.Vector3(side * 0.24, -0.08, 0.50),
      new THREE.Vector3(side * 0.18, -0.24, 0.58),
    ]);
    const tail = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(tailCurve, 24, 0.030, 8, false)), crimsonRibbonMat);
    tail.castShadow = true;
    bowGroup.add(tail);
  }

  const sprigGroup = new THREE.Group();
  sprigGroup.position.set(-0.08, parcelH + 0.025, 0.10);
  parcelGroup.add(sprigGroup);
  // Curved organic pine sprig: arcing stem with soft capsule needles
  const sprigStemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.30, 0.02, 0.02),
    new THREE.Vector3(-0.16, 0.045, 0.06),
    new THREE.Vector3(0.0, 0.055, 0.10),
    new THREE.Vector3(0.14, 0.045, 0.13),
  ]);
  const sprigStem = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(sprigStemCurve, 16, 0.011, 8, false)), darkTimberMat);
  sprigGroup.add(sprigStem);
  const needleGeo = trackGeo(new THREE.CapsuleGeometry(0.009, 0.085, 3, 8));
  for (let n = 0; n < 11; n++) {
    const u = n / 10;
    const p = sprigStemCurve.getPoint(u);
    const needle = new THREE.Mesh(needleGeo, n % 2 === 0 ? pineNeedleMat : pineLightMat);
    needle.position.set(p.x, p.y + 0.028, p.z + ((n % 2) - 0.5) * 0.03);
    needle.rotation.set(0.55 + (n % 3) * 0.2, (n % 2 === 0 ? 1 : -1) * 0.9, 0.5 + (n - 5) * 0.12);
    sprigGroup.add(needle);
  }
  const berryGeo = trackGeo(new THREE.SphereGeometry(0.032, 12, 12));
  for (const [bx, by, bz] of [[-0.03, 0.05, 0.09], [0.03, 0.06, 0.12], [0.0, 0.04, 0.15]] as const) {
    const berry = new THREE.Mesh(berryGeo, hollyBerryMat);
    berry.position.set(bx, by, bz);
    sprigGroup.add(berry);
  }

  // Embossed Crimson & Gold Wax Seal (flashes & bursts sparkles when parcel clicked!)
  const waxSealGroup = new THREE.Group();
  waxSealGroup.position.set(0.06, parcelH / 2, parcelD / 2 + 0.078);
  parcelGroup.add(waxSealGroup);

  // Sculpted wax puddle with an organic melted rim (lathed, then hand-jittered)
  const waxMat = trackMat(new THREE.MeshStandardMaterial({ color: "#8c1622", roughness: 0.30, metalness: 0.1 }));
  const waxGeo = trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, -0.006),
    new THREE.Vector2(0.128, -0.006),
    new THREE.Vector2(0.140, -0.002),
    new THREE.Vector2(0.136, 0.006),
    new THREE.Vector2(0.118, 0.011),
    new THREE.Vector2(0.090, 0.016),
    new THREE.Vector2(0.052, 0.020),
    new THREE.Vector2(0.001, 0.022),
  ], 28));
  jitterGeometry(waxGeo, 0.035, 4.2);
  const waxDisc = new THREE.Mesh(waxGeo, waxMat);
  waxDisc.rotation.x = Math.PI / 2;
  waxSealGroup.add(waxDisc);

  // Embossed multi-ring antique-gold stamp impression
  const waxSealBrassMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#e2b25c",
    emissive: new THREE.Color("#ffbf52"),
    emissiveIntensity: 0.14,
    roughness: 0.22,
    metalness: 0.86,
  }));
  for (const [ringR, ringTube] of [[0.100, 0.0085], [0.072, 0.0075], [0.047, 0.0065]] as const) {
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(ringR, ringTube, 10, 28)), waxSealBrassMat);
    ring.position.z = 0.014;
    waxSealGroup.add(ring);
  }
  const brassCrest = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.034, 1)), waxSealBrassMat);
  brassCrest.scale.set(1, 1, 0.42);
  brassCrest.position.z = 0.018;
  waxSealGroup.add(brassCrest);

  // =========================================================================
  // OVERHEAD SNOW-FLOCKED SPRUCE TIMBER BEAM + 4 GLEAMING 3D BRAND ORNAMENTS
  // =========================================================================
  const beamY = 3.56;
  const beamZ = 0.44;
  addRoundedBox(scene, 11.4, 0.24, 0.30, 0.07, 0.15, beamY, beamZ, walnutMat, true, true);
  // Delicate snow-flocked trim resting atop the overhead timber beam
  addRoundedBox(scene, 11.2, 0.055, 0.26, 0.024, 0.15, beamY + 0.14, beamZ, snowCapMat);
  for (const bx of [-3.2, 2.8]) {
    addBox(scene, 0.14, 0.28, 0.34, bx, beamY, beamZ, darkBrassMat);
  }

  const swagGroup = new THREE.Group();
  scene.add(swagGroup);
  // Ruffled organic spruce tufts (jittered icosahedra — no cone primitives)
  const swagTuftGeo = trackGeo(new THREE.IcosahedronGeometry(0.15, 1));
  jitterGeometry(swagTuftGeo, 0.24, 2.6);
  const fairyBulbGeo = trackGeo(new THREE.SphereGeometry(0.030, 10, 10));
  const fairyBulbMat = trackMat(new THREE.MeshStandardMaterial({
    color: "#fff3cc",
    emissive: new THREE.Color("#ffc35c"),
    emissiveIntensity: 2.25,
    roughness: 0.2,
  }));

  // Lathed pinecone profile: plump base tapering to a curled tip
  const pineconeGeo = trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.020, 0.006),
    new THREE.Vector2(0.052, 0.035),
    new THREE.Vector2(0.068, 0.085),
    new THREE.Vector2(0.058, 0.145),
    new THREE.Vector2(0.030, 0.20),
    new THREE.Vector2(0.001, 0.235),
  ], 14));
  jitterGeometry(pineconeGeo, 0.10, 6.3);

  const swagCount = 72;
  for (let i = 0; i < swagCount; i++) {
    const u = i / (swagCount - 1);
    const x = THREE.MathUtils.lerp(-3.25, 2.85, u);
    const sag = Math.sin(u * Math.PI) * 0.18 + Math.sin(u * Math.PI * 3) * 0.03;
    const y = beamY - 0.14 - sag;
    const z = beamZ + 0.05 + Math.sin(i * 1.7) * 0.05;

    const tuft = new THREE.Mesh(swagTuftGeo, i % 3 === 0 ? pineLightMat : pineNeedleMat);
    tuft.position.set(x, y, z);
    tuft.rotation.set(0.35 + (i % 3) * 0.18, i * 0.9, (i % 2 === 0 ? 1 : -1) * 0.82);
    tuft.scale.set(1.35 + (i % 4) * 0.12, 0.60, 1.0 + (i % 3) * 0.1);
    swagGroup.add(tuft);

    // Subtle snow-flocked tips on the spruce boughs
    if (i % 5 === 2) {
      const flock = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 8)), snowCapMat);
      flock.scale.set(1.3, 0.55, 0.9);
      flock.position.set(x, y + 0.05, z + 0.09);
      swagGroup.add(flock);
    }

    if (i % 3 === 1) {
      const bulb = new THREE.Mesh(fairyBulbGeo, fairyBulbMat);
      bulb.position.set(x, y - 0.07, z + 0.12);
      swagGroup.add(bulb);
    }

    if (i % 7 === 3) {
      const berry = new THREE.Mesh(berryGeo, hollyBerryMat);
      berry.position.set(x + 0.04, y - 0.05, z + 0.14);
      swagGroup.add(berry);
    }

    // Lathed pinecones dangling beneath the boughs
    if (i % 9 === 5) {
      const cone = new THREE.Mesh(pineconeGeo, pineconeMat);
      cone.rotation.x = Math.PI;
      cone.position.set(x - 0.03, y - 0.05, z + 0.10);
      cone.castShadow = true;
      swagGroup.add(cone);
    }

    // Petite crimson satin bows nestled along the garland
    if (i % 12 === 8) {
      const miniBow = new THREE.Group();
      miniBow.position.set(x + 0.05, y - 0.03, z + 0.15);
      const miniLoopGeo = trackGeo(new THREE.TorusGeometry(0.045, 0.014, 8, 16));
      for (const side of [-1, 1]) {
        const ml = new THREE.Mesh(miniLoopGeo, crimsonRibbonMat);
        ml.scale.set(1.15, 0.62, 0.8);
        ml.rotation.set(0.25, side * 0.55, side * 0.45);
        ml.position.x = side * 0.045;
        miniBow.add(ml);
      }
      const miniKnot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 10, 8)), crimsonRibbonMat);
      miniKnot.scale.set(1.1, 0.8, 1);
      miniBow.add(miniKnot);
      swagGroup.add(miniBow);
    }
  }

  // 4 Custom Sculpted 3D Branded Ornaments (clickable to chime & twirl!)
  const ornamentSpecs: Array<{
    brand: OrnamentBrand;
    x: number;
    stringLen: number;
    phase: number;
  }> = [
    { brand: "vercel", x: -1.68, stringLen: 0.44, phase: 0.0 },
    { brand: "factory", x: -0.62, stringLen: 0.56, phase: 1.45 },
    { brand: "e2e", x: 0.44, stringLen: 0.56, phase: 2.9 },
    { brand: "omarchy", x: 1.50, stringLen: 0.44, phase: 4.35 },
  ];

  const hangingOrnaments: Array<{
    brand: OrnamentBrand;
    pivot: THREE.Group;
    phase: number;
    speed: number;
    swayImpulse: number;
    spinImpulse: number;
  }> = [];

  for (const spec of ornamentSpecs) {
    const u = (spec.x + 3.25) / 6.1;
    const sag = Math.sin(u * Math.PI) * 0.18 + Math.sin(u * Math.PI * 3) * 0.03;
    const anchorY = beamY - 0.16 - sag;

    const pivot = new THREE.Group();
    pivot.position.set(spec.x, anchorY, beamZ + 0.12);

    const ornament = createBrandOrnament3D(spec.brand, {
      scale: 0.52,
      withString: true,
      stringLength: spec.stringLen,
    });

    const bounds = new THREE.Box3().setFromObject(ornament);
    if (Number.isFinite(bounds.max.y)) {
      ornament.position.y -= bounds.max.y;
    }

    pivot.add(ornament);
    scene.add(pivot);
    hangingOrnaments.push({
      brand: spec.brand,
      pivot,
      phase: spec.phase,
      speed: 1.05 + (spec.phase % 0.4),
      swayImpulse: 0,
      spinImpulse: 0,
    });
  }

  // =========================================================================
  // GOLDEN & FESTIVE CONFETTI SPARKLES
  // =========================================================================
  const sparkleCount = 150;
  const sparklePos = new Float32Array(sparkleCount * 3);
  const sparkleColors = new Float32Array(sparkleCount * 3);
  const sparkleVel = new Float32Array(sparkleCount * 3);
  const sparkleLife = new Float32Array(sparkleCount);
  for (let i = 0; i < sparkleCount; i++) {
    sparklePos[i * 3 + 1] = -20;
    sparkleColors[i * 3] = 1;
    sparkleColors[i * 3 + 1] = 0.85;
    sparkleColors[i * 3 + 2] = 0.45;
    sparkleLife[i] = 0;
  }
  const sparkleGeo = trackGeo(new THREE.BufferGeometry());
  sparkleGeo.setAttribute("position", new THREE.BufferAttribute(sparklePos, 3));
  sparkleGeo.setAttribute("color", new THREE.BufferAttribute(sparkleColors, 3));
  const sparklePointsMat = trackMat(new THREE.PointsMaterial({
    map: sparkleTex,
    size: 0.25,
    vertexColors: true,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  const sparklePoints = new THREE.Points(sparkleGeo, sparklePointsMat);
  scene.add(sparklePoints);

  const CONFETTI_PALETTE = [
    new THREE.Color("#ffd978"),
    new THREE.Color("#fff3c2"),
    new THREE.Color("#ff9b42"),
    new THREE.Color("#ff5268"),
    new THREE.Color("#52e5a8"),
  ];

  let nextSparkle = 0;
  function spawnSparkle(ox: number, oy: number, oz: number, burst = false, festive = false) {
    const idx = nextSparkle % sparkleCount;
    nextSparkle++;
    sparklePos[idx * 3] = ox + (Math.random() - 0.5) * (burst ? 0.5 : 0.34);
    sparklePos[idx * 3 + 1] = oy + (Math.random() - 0.5) * (burst ? 0.38 : 0.24);
    sparklePos[idx * 3 + 2] = oz + (Math.random() - 0.5) * (burst ? 0.5 : 0.34);
    sparkleVel[idx * 3] = (Math.random() - 0.5) * (burst ? 1.9 : 0.55) - (burst ? 0 : 0.38);
    sparkleVel[idx * 3 + 1] = 0.55 + Math.random() * (burst ? 1.7 : 0.72);
    sparkleVel[idx * 3 + 2] = (Math.random() - 0.5) * (burst ? 1.5 : 0.4);
    const col = festive
      ? CONFETTI_PALETTE[idx % CONFETTI_PALETTE.length]
      : CONFETTI_PALETTE[idx % 3];
    sparkleColors[idx * 3] = col.r;
    sparkleColors[idx * 3 + 1] = col.g;
    sparkleColors[idx * 3 + 2] = col.b;
    sparkleLife[idx] = 0.8 + Math.random() * 0.75;
    (sparkleGeo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  }

  // =========================================================================
  // INTERACTION STATE, RAYCASTING & ANIMATION LOOP
  // =========================================================================
  let reducedMotion = options.initialReducedMotion;
  let phase: DispatchPhase = "ready";
  let lightingMood: LightingMood = "hearth";
  let moodBlend = 0;
  let flurryEndMs = 0;
  let flurryActive = false;
  let parcelRockAngle = 0;
  let parcelRockVel = 0;
  let parcelHop = 0;
  let waxFlash = 0;
  let dispatchStartMs = 0;
  let arrivalGlow = 0;
  let sparkTimer = 0;
  let disposed = false;
  let rafId = 0;
  let lastTime = performance.now();

  let cameraLerpTargetPos: THREE.Vector3 | null = null;
  let cameraLerpTargetLook: THREE.Vector3 | null = null;

  const HEARTH_BG = new THREE.Color("#071118");
  const FROST_BG = new THREE.Color("#051226");
  const HEARTH_SPOT = new THREE.Color("#ffbc64");
  const FROST_SPOT = new THREE.Color("#8ed4ff");
  const HEARTH_FILL = new THREE.Color("#ffad4e");
  const FROST_FILL = new THREE.Color("#6bb9ff");
  const HEARTH_MOON = new THREE.Color("#a8ccff");
  const FROST_MOON = new THREE.Color("#d5ecff");
  const HEARTH_BULB = new THREE.Color("#ffc96e");
  const FROST_BULB = new THREE.Color("#a8e2ff");
  const HEARTH_SHADE = new THREE.Color("#145938");
  const FROST_SHADE = new THREE.Color("#1e829c");

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let pointerDownX = 0;
  let pointerDownY = 0;

  function setPointerFromEvent(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function hitTestWorkshop():
    | { kind: "parcel" }
    | { kind: "lamp" }
    | { kind: "ornament"; index: number }
    | null {
    raycaster.setFromCamera(pointerNdc, camera);
    let bestDist = Infinity;
    let best: { kind: "parcel" } | { kind: "lamp" } | { kind: "ornament"; index: number } | null = null;

    const parcelHits = raycaster.intersectObject(parcelGroup, true);
    if (parcelHits.length && parcelHits[0].distance < bestDist) {
      bestDist = parcelHits[0].distance;
      best = { kind: "parcel" };
    }
    const lampHits = raycaster.intersectObject(lampGroup, true);
    if (lampHits.length && lampHits[0].distance < bestDist) {
      bestDist = lampHits[0].distance;
      best = { kind: "lamp" };
    }
    const hearthHits = raycaster.intersectObject(hearthGroup, true);
    if (hearthHits.length && hearthHits[0].distance < bestDist) {
      bestDist = hearthHits[0].distance;
      best = { kind: "lamp" };
    }
    for (let i = 0; i < hangingOrnaments.length; i++) {
      const hits = raycaster.intersectObject(hangingOrnaments[i].pivot, true);
      if (hits.length && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        best = { kind: "ornament", index: i };
      }
    }
    return best;
  }

  function triggerParcelRock() {
    waxFlash = 1.0;
    if (!reducedMotion) {
      parcelRockVel = (parcelRockVel >= 0 ? -1 : 1) * 3.1;
      parcelHop = 0.085;
      const sealWorld = new THREE.Vector3();
      waxSealGroup.getWorldPosition(sealWorld);
      for (let i = 0; i < 28; i++) {
        spawnSparkle(sealWorld.x, sealWorld.y + 0.05, sealWorld.z + 0.08, true, i % 3 === 0);
      }
    }
    options.onWorkshopEvent?.("parcel-rock");
  }

  function applyLightingMood(next: LightingMood, notify = true) {
    if (lightingMood === next) return;
    lightingMood = next;
    if (reducedMotion) {
      moodBlend = next === "frost" ? 1 : 0;
    }
    if (!reducedMotion) {
      const shadeWorld = new THREE.Vector3();
      bulbMesh.getWorldPosition(shadeWorld);
      for (let i = 0; i < 18; i++) {
        spawnSparkle(shadeWorld.x, shadeWorld.y, shadeWorld.z, true, false);
      }
    }
    if (notify) {
      options.onMoodChange?.(next);
      options.onWorkshopEvent?.("lamp-toggle", next);
    }
  }

  function startSnowFlurry() {
    if (reducedMotion) {
      options.onWorkshopEvent?.("snow-flurry", "still");
      return;
    }
    flurryEndMs = performance.now() + 4600;
    if (!flurryActive) {
      flurryActive = true;
      options.onFlurryChange?.(true);
    }
    options.onWorkshopEvent?.("snow-flurry");
  }

  const onPointerDown = (e: PointerEvent) => {
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.buttons !== 0) return;
    setPointerFromEvent(e);
    const hit = hitTestWorkshop();
    canvas.style.cursor = hit ? "pointer" : "";
  };

  const onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (moved > 6) return;
    setPointerFromEvent(e);
    const hit = hitTestWorkshop();
    if (!hit) return;
    if (hit.kind === "parcel") {
      triggerParcelRock();
    } else if (hit.kind === "lamp") {
      applyLightingMood(lightingMood === "hearth" ? "frost" : "hearth");
    } else if (hit.kind === "ornament") {
      const item = hangingOrnaments[hit.index];
      if (!reducedMotion) {
        item.swayImpulse = (Math.random() > 0.5 ? 1 : -1) * 0.28;
        item.spinImpulse = 2.6;
        const p = new THREE.Vector3();
        item.pivot.getWorldPosition(p);
        for (let i = 0; i < 18; i++) {
          spawnSparkle(p.x, p.y - 0.55, p.z, true, true);
        }
      }
      options.onWorkshopEvent?.("ornament-chime", item.brand);
    }
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);

  const onControlsStart = () => {
    cameraLerpTargetPos = null;
    cameraLerpTargetLook = null;
    options.onUserOrbit?.();
  };
  controls.addEventListener("start", onControlsStart);

  function setPhase(next: DispatchPhase) {
    if (phase === next) return;
    phase = next;
    options.onPhaseChange(next);
  }

  function applyVisualState(dt: number, nowMs: number) {
    const elapsedSec = nowMs * 0.001;

    // 1. Wall-clock parcel conveyor travel
    let rollerDeltaAngle = 0;
    if (phase === "dispatching") {
      const dispatchSec = reducedMotion ? DISPATCH_DURATION : Math.max(0, (nowMs - dispatchStartMs) / 1000);
      const rawT = Math.min(1, dispatchSec / DISPATCH_DURATION);
      const eased = easeInOutCubic(rawT);
      const prevX = parcelGroup.position.x;
      parcelGroup.position.x = THREE.MathUtils.lerp(PARCEL_START_X, PARCEL_END_X, eased);
      const deltaX = parcelGroup.position.x - prevX;
      rollerDeltaAngle = -deltaX / 0.064;
      parcelGroup.position.y = 0.173 + (reducedMotion ? 0 : Math.abs(Math.sin(rawT * Math.PI * 10)) * 0.014);

      if (!reducedMotion) {
        sparkTimer += dt;
        while (sparkTimer > 0.022) {
          sparkTimer -= 0.022;
          spawnSparkle(parcelGroup.position.x - 0.34, 0.58, conveyorZ, false, true);
        }
      }

      if (rawT >= 1) {
        parcelGroup.position.set(PARCEL_END_X, 0.173, conveyorZ);
        setPhase("arrived");
        if (!reducedMotion) {
          for (let b = 0; b < 48; b++) {
            spawnSparkle(archX + (b % 2 === 0 ? 0 : 1.0), b % 2 === 0 ? 2.48 : 1.15, conveyorZ + 0.24, true, true);
          }
          hangingOrnaments.forEach((item, idx) => {
            item.swayImpulse = (idx % 2 === 0 ? 1 : -1) * 0.22;
          });
        }
      }
    } else if (phase === "arrived") {
      parcelGroup.position.set(PARCEL_END_X, 0.173, conveyorZ);
    } else {
      parcelGroup.position.set(PARCEL_START_X, 0.173, conveyorZ);
    }

    if (rollerDeltaAngle !== 0 && !reducedMotion) {
      for (const roller of rollers) {
        roller.rotation.z += rollerDeltaAngle;
      }
    }

    // 2. Arrival Beacon Lamp warm glow swell
    const targetGlow = phase === "arrived" ? 1 : 0;
    arrivalGlow = reducedMotion ? targetGlow : THREE.MathUtils.lerp(arrivalGlow, targetGlow, Math.min(1, dt * 4.5));
    const pulse = !reducedMotion && phase === "arrived" ? Math.sin(elapsedSec * 3.2) * 0.18 : 0;
    arrivalBeaconMat.emissiveIntensity = 0.72 + arrivalGlow * 3.05 + pulse;
    arrivalLampLight.intensity = 1.3 + arrivalGlow * 10.8 + pulse * 1.6;
    beaconHaloMat.opacity = 0.2 + arrivalGlow * 0.52 + pulse * 0.08;
    const haloScale = 1.15 + arrivalGlow * 0.85;
    beaconHalo.scale.set(haloScale, haloScale, 1);

    // 3. Playful parcel rock spring & wax-seal shimmer
    if (!reducedMotion) {
      parcelRockVel += (-52 * parcelRockAngle - 5.4 * parcelRockVel) * dt;
      parcelRockAngle += parcelRockVel * dt;
      parcelHop = Math.max(0, parcelHop - dt * 0.42);
      parcelGroup.rotation.z = parcelRockAngle;
      if (phase !== "dispatching") {
        parcelGroup.position.y = 0.173 + Math.sin(parcelHop * Math.PI * 10) * parcelHop * 0.75;
      }
    } else {
      parcelGroup.rotation.z = 0;
    }
    waxFlash = Math.max(0, waxFlash - dt * 2.1);
    waxSealBrassMat.emissiveIntensity = 0.14 + waxFlash * 2.8;

    // 4. Smooth Cozy Hearth <-> Starlight Frost crossfade
    const targetMood = lightingMood === "frost" ? 1 : 0;
    moodBlend = reducedMotion ? targetMood : THREE.MathUtils.lerp(moodBlend, targetMood, Math.min(1, dt * 4.2));
    (scene.background as THREE.Color).lerpColors(HEARTH_BG, FROST_BG, moodBlend);
    (scene.fog as THREE.FogExp2).color.lerpColors(HEARTH_BG, FROST_BG, moodBlend);
    deskSpot.color.lerpColors(HEARTH_SPOT, FROST_SPOT, moodBlend);
    deskSpot.intensity = THREE.MathUtils.lerp(11.5, 9.4, moodBlend);
    lampFill.color.lerpColors(HEARTH_FILL, FROST_FILL, moodBlend);
    lampFill.intensity = THREE.MathUtils.lerp(2.7, 3.2, moodBlend);
    moonLight.color.lerpColors(HEARTH_MOON, FROST_MOON, moodBlend);
    moonLight.intensity = THREE.MathUtils.lerp(1.25, 2.85, moodBlend);
    hemiLight.intensity = THREE.MathUtils.lerp(0.54, 0.76, moodBlend);
    bulbMat.emissive.lerpColors(HEARTH_BULB, FROST_BULB, moodBlend);
    emeraldShadeMat.emissive.lerpColors(HEARTH_SHADE, FROST_SHADE, moodBlend);
    auroraRibbonMat.opacity = 0.48 + moodBlend * 0.36 + (reducedMotion ? 0 : Math.sin(elapsedSec * 0.9) * 0.08);
    if (!reducedMotion) {
      auroraRibbon.position.x = 0.35 + Math.sin(elapsedSec * 0.32) * 0.45;
    }

    // 5. Gentle sway + celebratory impulses on the 4 custom 3D brand ornaments
    for (const item of hangingOrnaments) {
      if (reducedMotion) {
        item.pivot.rotation.set(0, 0, 0);
      } else {
        item.swayImpulse *= Math.exp(-dt * 2.1);
        item.spinImpulse *= Math.exp(-dt * 2.4);
        const dispatchBoost = phase === "dispatching" ? 1.85 : 1.0;
        item.pivot.rotation.z =
          Math.sin(elapsedSec * item.speed + item.phase) * 0.046 * dispatchBoost +
          Math.sin(elapsedSec * 6.5 + item.phase) * item.swayImpulse;
        item.pivot.rotation.y = Math.sin(elapsedSec * 0.56 + item.phase) * 0.25 + item.spinImpulse;
      }
    }

    // 6. Crackling Victorian brick hearth, volumetric flames, glowing coals, rising sparks & candle flicker
    const moodScale = THREE.MathUtils.lerp(1.0, 0.56, moodBlend);
    if (!reducedMotion) {
      const flicker = Math.sin(elapsedSec * 7.5) * 0.16 + Math.sin(elapsedSec * 13.2) * 0.08;
      candleLight.intensity = THREE.MathUtils.lerp(2.75, 1.85, moodBlend) + flicker;
      const hearthFlicker = Math.sin(elapsedSec * 9.3) * 0.95 + Math.sin(elapsedSec * 16.4) * 0.55;
      hearthLight.intensity = THREE.MathUtils.lerp(7.8, 3.2, moodBlend) + hearthFlicker;
      fireboxLight.intensity = THREE.MathUtils.lerp(5.4, 2.2, moodBlend) + hearthFlicker * 0.58;
      emberCoreMat.emissiveIntensity = THREE.MathUtils.lerp(2.4, 1.05, moodBlend) + Math.sin(elapsedSec * 5.8) * 0.32;
      emberMidMat.emissiveIntensity = THREE.MathUtils.lerp(1.95, 0.85, moodBlend) + Math.sin(elapsedSec * 7.3 + 1.4) * 0.25;
      emberDeepMat.emissiveIntensity = THREE.MathUtils.lerp(1.35, 0.6, moodBlend) + Math.sin(elapsedSec * 4.6 + 2.7) * 0.18;
      charredBarkMat.emissiveIntensity = THREE.MathUtils.lerp(0.28, 0.10, moodBlend) + Math.sin(elapsedSec * 6.2) * 0.05;
      hearthGlowMat.opacity = (0.24 + Math.sin(elapsedSec * 8.4) * 0.04) * moodScale;

      for (let f = 0; f < flameMeshes.length; f++) {
        flameMeshes[f].scale.y = 1 + Math.sin(elapsedSec * 9.1 + f * 2.1) * 0.12;
      }

      // Layered volumetric flame tongues: independent vertical stretch, horizontal sway & shimmer
      for (let hf = 0; hf < hearthFlameLayers.length; hf++) {
        const layer = hearthFlameLayers[hf];
        const t = elapsedSec * layer.speed + layer.phase;
        const stretchY = 1 + Math.sin(t) * 0.16 + Math.sin(t * 1.9 + 0.7) * 0.08;
        const pulseX = 1 + Math.cos(t * 1.15) * 0.10;
        const curH = layer.baseH * moodScale * stretchY;
        layer.sprite.scale.set(layer.baseW * moodScale * pulseX, curH, 1);
        layer.sprite.position.x = layer.baseX + Math.sin(t * 0.75) * layer.swayAmp;
        layer.sprite.position.y = layer.baseY + (curH - layer.baseH * moodScale) * 0.34;
        layer.mat.opacity = Math.min(1, layer.baseOpacity * (0.86 + Math.sin(t * 1.35) * 0.14) * THREE.MathUtils.lerp(1.0, 0.68, moodBlend));
      }

      // Continuous rising glowing fireplace sparks curling up into the dark flue
      const hsPos = hearthSparkGeo.getAttribute("position") as THREE.BufferAttribute;
      const hsCol = hearthSparkGeo.getAttribute("color") as THREE.BufferAttribute;
      for (let i = 0; i < hearthSparkCount; i++) {
        hearthSparkPhase[i] = (hearthSparkPhase[i] + dt * hearthSparkSpeed[i]) % 1;
        const p = hearthSparkPhase[i];
        const swirl = Math.sin(elapsedSec * 3.4 + i * 2.1 + p * 6.0) * (0.04 + p * 0.09);
        const sy = 2.54 + p * 0.96;
        const sx = hearthSparkBaseX[i] * (1 - p * 0.38) + swirl;
        const sz = hearthSparkBaseZ[i] - p * 0.08 + Math.cos(elapsedSec * 2.8 + i) * 0.025;
        hsPos.setXYZ(i, sx, sy, sz);
        const fade = Math.sin(p * Math.PI);
        hsCol.setXYZ(i, fade * 1.0, fade * (0.88 - p * 0.52), fade * (0.45 - p * 0.38));
      }
      hsPos.needsUpdate = true;
      hsCol.needsUpdate = true;
      hearthSparkMat.opacity = THREE.MathUtils.lerp(0.95, 0.45, moodBlend);

      // Soft mantel brass candlestick flames
      for (const mc of mantelCandleFlames) {
        const tf = elapsedSec * 8.2 + mc.phase;
        mc.sprite.scale.set(0.095 * (1 + Math.sin(tf * 1.3) * 0.07), mc.baseH * (1 + Math.sin(tf) * 0.12), 1);
        mc.halo.scale.setScalar(0.36 + Math.sin(tf * 1.1) * 0.035);
      }
    } else {
      candleLight.intensity = THREE.MathUtils.lerp(2.75, 1.85, moodBlend);
      hearthLight.intensity = THREE.MathUtils.lerp(7.8, 3.2, moodBlend);
      fireboxLight.intensity = THREE.MathUtils.lerp(5.4, 2.2, moodBlend);
      emberCoreMat.emissiveIntensity = THREE.MathUtils.lerp(2.4, 1.05, moodBlend);
      emberMidMat.emissiveIntensity = THREE.MathUtils.lerp(1.95, 0.85, moodBlend);
      emberDeepMat.emissiveIntensity = THREE.MathUtils.lerp(1.35, 0.6, moodBlend);
      hearthGlowMat.opacity = 0.24 * moodScale;
      for (const layer of hearthFlameLayers) {
        layer.sprite.scale.set(layer.baseW * moodScale, layer.baseH * moodScale, 1);
        layer.sprite.position.set(layer.baseX, layer.baseY, layer.sprite.position.z);
        layer.mat.opacity = layer.baseOpacity * THREE.MathUtils.lerp(1.0, 0.68, moodBlend);
      }
      hearthSparkMat.opacity = THREE.MathUtils.lerp(0.75, 0.35, moodBlend);
    }

    // 7. Drifting 3D snow outside the arched frosted window (+ Snow Flurry burst!)
    const isFlurryNow = !reducedMotion && nowMs < flurryEndMs;
    if (flurryActive !== isFlurryNow) {
      flurryActive = isFlurryNow;
      options.onFlurryChange?.(isFlurryNow);
    }
    const flurryFactor = isFlurryNow ? Math.min(1, (flurryEndMs - nowMs) / 700) : 0;
    frostPaneMat.opacity = 0.78 + moodBlend * 0.14 + flurryFactor * 0.18;
    snowMat.size = 0.12 + flurryFactor * 0.055;

    if (!reducedMotion) {
      const posAttr = snowGeo.getAttribute("position") as THREE.BufferAttribute;
      const speedMult = 1 + flurryFactor * 3.1;
      const windX = flurryFactor * 1.65;
      for (let i = 0; i < snowCount; i++) {
        if (i >= baseSnowCount && flurryFactor <= 0.01 && posAttr.getY(i) > 4.0) continue;
        let sy = posAttr.getY(i) - snowSpeeds[i] * speedMult * dt;
        let sx = posAttr.getX(i) + (Math.sin(elapsedSec * (0.7 + flurryFactor * 2.2) + i) * (0.09 + flurryFactor * 0.35) + windX) * dt;
        if (sx > 3.8) sx = -3.8;
        if (sy < 0.65) {
          if (i >= baseSnowCount && flurryFactor <= 0.01) {
            sy = 4.4;
          } else {
            sy = 3.9 + (i % 7) * 0.08;
            sx = -3.7 + (((i * 73.13 + elapsedSec * 19) % 100) / 100) * 7.4;
          }
        }
        posAttr.setXYZ(i, sx, sy, posAttr.getZ(i));
      }
      posAttr.needsUpdate = true;
    }

    // 8. Update golden & festive confetti sparkle particles
    const spAttr = sparkleGeo.getAttribute("position") as THREE.BufferAttribute;
    let anySparkle = false;
    for (let i = 0; i < sparkleCount; i++) {
      if (sparkleLife[i] > 0) {
        anySparkle = true;
        sparkleLife[i] -= dt;
        if (sparkleLife[i] <= 0) {
          spAttr.setXYZ(i, 0, -20, 0);
        } else {
          sparkleVel[i * 3 + 1] -= 0.42 * dt;
          spAttr.setXYZ(
            i,
            spAttr.getX(i) + sparkleVel[i * 3] * dt,
            spAttr.getY(i) + sparkleVel[i * 3 + 1] * dt,
            spAttr.getZ(i) + sparkleVel[i * 3 + 2] * dt,
          );
        }
      }
    }
    if (anySparkle) spAttr.needsUpdate = true;

    // 9. Smooth camera preset transitions (cancelled if user orbits)
    if (cameraLerpTargetPos && cameraLerpTargetLook) {
      const alpha = reducedMotion ? 1 : Math.min(1, dt * 5.2);
      camera.position.lerp(cameraLerpTargetPos, alpha);
      controls.target.lerp(cameraLerpTargetLook, alpha);
      if (camera.position.distanceTo(cameraLerpTargetPos) < 0.015) {
        camera.position.copy(cameraLerpTargetPos);
        controls.target.copy(cameraLerpTargetLook);
        cameraLerpTargetPos = null;
        cameraLerpTargetLook = null;
      }
    }
    controls.update();
  }

  function renderFrame(now: number) {
    if (disposed) return;
    rafId = requestAnimationFrame(renderFrame);
    const dt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    applyVisualState(dt, now);
    composer.render();
  }

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    bloomPass.resolution.set(width, height);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();
  const initialNow = performance.now();
  lastTime = initialNow;
  applyVisualState(0.016, initialNow);
  composer.render();
  rafId = requestAnimationFrame(renderFrame);

  return {
    dispatch() {
      if (phase === "dispatching") return;
      dispatchStartMs = performance.now();
      sparkTimer = 0;
      if (reducedMotion) {
        parcelGroup.position.set(PARCEL_END_X, 0.173, conveyorZ);
        setPhase("arrived");
      } else {
        setPhase("dispatching");
        hangingOrnaments.forEach((item, idx) => {
          item.swayImpulse = (idx % 2 === 0 ? 1 : -1) * 0.18;
        });
        for (let i = 0; i < 22; i++) {
          spawnSparkle(PARCEL_START_X, 0.56, conveyorZ, true, true);
        }
      }
    },
    reset() {
      dispatchStartMs = 0;
      parcelGroup.position.set(PARCEL_START_X, 0.173, conveyorZ);
      setPhase("ready");
    },
    setCameraPreset(preset: CameraPreset) {
      const cfg = CAMERA_PRESETS[preset];
      cameraLerpTargetPos = new THREE.Vector3(...cfg.pos);
      cameraLerpTargetLook = new THREE.Vector3(...cfg.target);
    },
    setLightingMood(mood: LightingMood) {
      applyLightingMood(mood, true);
    },
    triggerSnowFlurry() {
      startSnowFlurry();
    },
    rockParcel() {
      triggerParcelRock();
    },
    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
      if (reduced && phase === "dispatching") {
        parcelGroup.position.set(PARCEL_END_X, 0.173, conveyorZ);
        setPhase("arrived");
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      controls.removeEventListener("start", onControlsStart);
      controls.dispose();
      composer.dispose();
      envTarget.dispose();
      pmrem.dispose();
      for (const { pivot } of hangingOrnaments) {
        pivot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => m.dispose());
          }
        });
      }
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
