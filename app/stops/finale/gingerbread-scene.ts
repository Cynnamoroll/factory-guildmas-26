import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  createBrandOrnament3D,
  type BrandOrnamentKind,
} from "../../components/three-ornaments";
import { createVillageTextures } from "../o/textures";
import {
  createAlpineMountainMesh,
  createBeveledBoxGeometry,
  createCrystalIcicleMaterial,
  createCrystalIcicleRow,
  createFlockedSnowMantleGeometry,
  createGumdrop,
  createOrganicSnowPine,
  createPeppermintDisc,
  createPillowySnowRoof,
  createPipedFrostingSwirl,
  createPipedIcingScallop,
  createRiverStoneChimney,
  createSatinRibbonBow,
  createScallopedBoughGeometry,
  createSculptedWrappedGift,
  createSculptedWreath,
  createTurnedPeppermintColumn,
  createVictorianLamppost,
  createVictorianLanternHead,
} from "../o/sculpted";

export type SceneMode = "exterior" | "entering" | "interior" | "exiting";

export type ExhibitId =
  | "overview"
  | "stop-d"
  | "stop-r"
  | "stop-o"
  | "stop-i"
  | "ornaments";

export interface SceneCallbacks {
  initialReducedMotion: boolean;
  onModeChange?: (mode: SceneMode) => void;
  onExhibitSelect?: (id: ExhibitId | null) => void;
  onOrnamentClick?: (brand: BrandOrnamentKind) => void;
  onDoorTransition?: (entering: boolean) => void;
  onSnowGlobeShake?: () => void;
  onTelegraphTap?: () => void;
  onRadioSweep?: () => void;
  onParcelSparkle?: () => void;
  onHoverChange?: (hoverLabel: string | null) => void;
  onUserOrbit?: () => void;
}

export interface GingerbreadSceneHandle {
  enterHouse: () => void;
  stepOutside: () => void;
  focusExhibit: (id: ExhibitId) => void;
  shakeSnowGlobe: () => void;
  triggerExhibitEffect: (id: "stop-d" | "stop-r" | "stop-o" | "stop-i") => void;
  setReducedMotion: (reduced: boolean) => void;
  dispose: () => void;
}

type InteractiveTag =
  | { kind: "door"; label: string }
  | { kind: "exhibit"; id: "stop-d" | "stop-r" | "stop-o" | "stop-i"; label: string }
  | { kind: "ornament"; brand: BrandOrnamentKind; index: number; label: string };

const EXTERIOR_CAMERA = {
  pos: new THREE.Vector3(2.4, 4.15, 20.8),
  target: new THREE.Vector3(0.0, 2.95, 2.4),
};

const INTERIOR_PRESETS: Record<
  ExhibitId,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  overview: {
    pos: new THREE.Vector3(0.0, 2.52, 4.22),
    target: new THREE.Vector3(0.0, 1.44, -1.7),
  },
  "stop-d": {
    pos: new THREE.Vector3(-0.92, 1.74, 0.72),
    target: new THREE.Vector3(-2.85, 1.08, -1.18),
  },
  "stop-r": {
    pos: new THREE.Vector3(0.95, 1.76, 0.72),
    target: new THREE.Vector3(2.85, 1.2, -1.18),
  },
  "stop-o": {
    pos: new THREE.Vector3(0.16, 2.02, 2.28),
    target: new THREE.Vector3(0.04, 1.32, 0.06),
  },
  "stop-i": {
    pos: new THREE.Vector3(1.12, 1.54, -0.88),
    target: new THREE.Vector3(2.42, 0.84, -2.82),
  },
  ornaments: {
    pos: new THREE.Vector3(0.0, 2.95, -0.15),
    target: new THREE.Vector3(0.0, 2.95, -3.52),
  },
};

const ORNAMENT_LABELS: Record<BrandOrnamentKind, string> = {
  vercel: "Vercel Thank-You Ornament",
  factory: "Factory Thank-You Ornament",
  e2e: "E2E Thank-You Ornament",
  omarchy: "Omarchy Thank-You Ornament",
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function tagInteractive(obj: THREE.Object3D, tag: InteractiveTag): void {
  obj.userData.interactive = tag;
  for (const child of obj.children) {
    tagInteractive(child, tag);
  }
}

function findInteractiveTag(obj: THREE.Object3D | null): InteractiveTag | null {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.userData && cur.userData.interactive) {
      return cur.userData.interactive as InteractiveTag;
    }
    cur = cur.parent;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Procedural textures (all tracked and disposed on unmount)
// ---------------------------------------------------------------------------

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function createInteriorWainscotTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Upper warm honey-spiced gingerbread plaster
  const topGrad = ctx.createLinearGradient(0, 0, 0, 330);
  topGrad.addColorStop(0, "#7b4322");
  topGrad.addColorStop(0.55, "#8f5129");
  topGrad.addColorStop(1, "#7d4522");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, 512, 340);

  // Subtle baked biscuit warmth grain
  for (let i = 0; i < 950; i++) {
    const x = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 * 512;
    const y = (((Math.sin(i * 78.233) * 19341.123) % 1) + 1) % 1 * 336;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255, 224, 178, 0.08)" : "rgba(44, 18, 6, 0.12)";
    ctx.fillRect(x, y, 2 + (i % 3), 2);
  }

  // Piped cream royal-icing chair rail
  ctx.fillStyle = "#f4ead7";
  ctx.fillRect(0, 332, 512, 16);
  ctx.fillStyle = "#d9c29c";
  ctx.fillRect(0, 346, 512, 4);

  // Lower warm cream & spiced wainscoting panels
  ctx.fillStyle = "#5c2e16";
  ctx.fillRect(0, 350, 512, 162);
  for (let col = 0; col < 4; col++) {
    const px = col * 128 + 14;
    ctx.fillStyle = "#6c381c";
    ctx.fillRect(px, 366, 100, 124);
    ctx.strokeStyle = "#f2e7d2";
    ctx.lineWidth = 4;
    ctx.strokeRect(px + 2, 368, 96, 120);
    ctx.strokeStyle = "rgba(216, 168, 82, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 10, 376, 80, 104);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2.5, 1);
  return tex;
}

function createFloorPlankTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = "#3a2113";
  ctx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const ph = 512 / planks;
  const tones = ["#4a2a17", "#53311b", "#432514", "#4f2e19", "#462816"];
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    ctx.fillStyle = tones[p % tones.length];
    ctx.fillRect(0, y + 1, 512, ph - 2);
    for (let g = 0; g < 16; g++) {
      ctx.strokeStyle =
        g % 2 === 0 ? "rgba(22, 10, 4, 0.24)" : "rgba(164, 108, 62, 0.14)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y + 4 + (g / 16) * (ph - 8));
      ctx.bezierCurveTo(
        170,
        y + 4 + ((g + 1) / 16) * (ph - 8),
        340,
        y + 4 + ((g - 0.5) / 16) * (ph - 8),
        512,
        y + 4 + (g / 16) * (ph - 8),
      );
      ctx.stroke();
    }
    // Plank seam
    ctx.fillStyle = "rgba(15, 7, 3, 0.6)";
    ctx.fillRect(0, y, 512, 2.5);
    // Vertical butt joint
    const jx = ((p * 173 + 90) % 420) + 46;
    ctx.fillRect(jx, y, 2, ph);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 3.0);
  return tex;
}

function createBraidedRugTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 256;
  const rings: Array<{ r: number; color: string }> = [
    { r: 244, color: "#7f1924" },
    { r: 222, color: "#1c4b37" },
    { r: 202, color: "#d8a852" },
    { r: 186, color: "#9c222e" },
    { r: 162, color: "#f0e3c9" },
    { r: 142, color: "#235a42" },
    { r: 118, color: "#8c1e2a" },
    { r: 94, color: "#d49f4c" },
    { r: 72, color: "#1e4d3a" },
    { r: 46, color: "#9f2430" },
    { r: 24, color: "#efe1c6" },
  ];

  for (const ring of rings) {
    ctx.fillStyle = ring.color;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fill();

    // Braided yarn texture dashes
    ctx.save();
    ctx.strokeStyle = "rgba(255, 245, 224, 0.18)";
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r - 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(18, 8, 6, 0.28)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFireplaceStoneTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = "#3a251b";
  ctx.fillRect(0, 0, 512, 512);

  const rows = 10;
  const cols = 5;
  const bh = 512 / rows;
  const bw = 512 / cols;
  const tones = ["#7d4c32", "#8b5639", "#6e412a", "#945f3f", "#76462e"];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * bw + offset + 4;
      const by = r * bh + 4;
      const w = bw - 8;
      const h = bh - 8;
      ctx.fillStyle = tones[Math.abs(r * 7 + col * 3) % tones.length];
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 8);
      ctx.fill();

      // Subtle icing-mortar highlight
      ctx.strokeStyle = "rgba(246, 232, 206, 0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createLedgerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 340);
  ctx.fillStyle = "#f4e8ce";
  ctx.fillRect(0, 0, 512, 340);

  // Center book crease shadow
  const crease = ctx.createLinearGradient(236, 0, 276, 0);
  crease.addColorStop(0, "rgba(60, 35, 18, 0)");
  crease.addColorStop(0.5, "rgba(60, 35, 18, 0.32)");
  crease.addColorStop(1, "rgba(60, 35, 18, 0)");
  ctx.fillStyle = crease;
  ctx.fillRect(236, 0, 40, 340);

  // Ruled ledger lines
  ctx.strokeStyle = "rgba(130, 96, 58, 0.25)";
  ctx.lineWidth = 1.5;
  for (let y = 74; y < 320; y += 26) {
    ctx.beginPath();
    ctx.moveTo(22, y);
    ctx.lineTo(234, y);
    ctx.moveTo(278, y);
    ctx.lineTo(490, y);
    ctx.stroke();
  }

  // Left page heading & stats
  ctx.fillStyle = "#3c1e12";
  ctx.font = "700 22px Georgia, serif";
  ctx.fillText("STOP D · DISPATCH", 26, 46);
  ctx.fillStyle = "#8a2224";
  ctx.font = "700 18px monospace";
  ctx.fillText("214 MERGED PRs", 26, 108);
  ctx.fillStyle = "#2b4638";
  ctx.fillText("1,699 STALE ISSUES", 26, 146);
  ctx.fillStyle = "#5a4029";
  ctx.font = "600 15px Georgia, serif";
  ctx.fillText("Midnight Shift Cleared", 26, 198);
  ctx.fillText("All signals green", 26, 234);

  // Right page tally
  ctx.fillStyle = "#3c1e12";
  ctx.font = "700 20px Georgia, serif";
  ctx.fillText("NIGHT LOG", 286, 46);
  ctx.fillStyle = "#553b26";
  ctx.font = "600 15px monospace";
  ctx.fillText("00:00  DEPARTURE", 286, 102);
  ctx.fillText("00:15  PR QUEUE OK", 286, 134);
  ctx.fillText("00:42  TRIAGE DONE", 286, 166);
  ctx.fillText("01:00  NEXT STOP R", 286, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDepartureBoardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 220);
  ctx.fillStyle = "#101e1c";
  ctx.fillRect(0, 0, 512, 220);
  ctx.strokeStyle = "#d8a852";
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 204);

  ctx.fillStyle = "#f7dc92";
  ctx.font = "700 28px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("MIDNIGHT DISPATCH", 256, 56);

  ctx.fillStyle = "#f5a64b";
  ctx.font = "700 20px monospace";
  ctx.fillText("DROID EXPRESS · 00:00", 256, 108);

  ctx.fillStyle = "#95e2be";
  ctx.font = "700 18px monospace";
  ctx.fillText("214 PRs · 1,699 ISSUES · ON TIME", 256, 162);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadioDialTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createRadialGradient(256, 220, 20, 256, 180, 280);
  grad.addColorStop(0, "#fff2c2");
  grad.addColorStop(0.5, "#f0a944");
  grad.addColorStop(1, "#7b3910");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Curved frequency arc
  ctx.strokeStyle = "#2b1206";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 252, 186, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Ticks & frequencies (strictly cozy radio bands — zero secret words)
  const freqs = ["88", "92", "96", "100", "104", "108"];
  ctx.fillStyle = "#2a1106";
  ctx.font = "700 26px monospace";
  ctx.textAlign = "center";
  freqs.forEach((f, idx) => {
    const a = Math.PI * (1.18 + (idx / (freqs.length - 1)) * 0.64);
    const tx = 256 + Math.cos(a) * 150;
    const ty = 252 + Math.sin(a) * 150;
    ctx.fillText(f, tx, ty);

    const x1 = 256 + Math.cos(a) * 176;
    const y1 = 252 + Math.sin(a) * 176;
    const x2 = 256 + Math.cos(a) * 196;
    const y2 = 252 + Math.sin(a) * 196;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });

  ctx.fillStyle = "#3a1608";
  ctx.font = "700 22px Georgia, serif";
  ctx.fillText("STOP R · RADIO CAR", 256, 206);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createParcelLabelTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 300);
  ctx.fillStyle = "#f2e4c4";
  ctx.fillRect(0, 0, 512, 300);
  ctx.strokeStyle = "#8a272a";
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 272);
  ctx.strokeStyle = "#c99642";
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 456, 244);

  ctx.fillStyle = "#8a2224";
  ctx.font = "700 24px monospace";
  ctx.textAlign = "center";
  ctx.fillText("DROID EXPRESS · STOP I", 256, 78);

  ctx.fillStyle = "#26160e";
  ctx.font = "700 38px Georgia, serif";
  ctx.fillText("BAY 05", 256, 142);

  ctx.fillStyle = "#1d4d3e";
  ctx.font = "700 32px monospace";
  ctx.fillText("OMARCHY #16481", 256, 202);

  ctx.fillStyle = "#6c5234";
  ctx.font = "600 18px monospace";
  ctx.fillText("LAST PARCEL · WAX SEALED", 256, 248);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlobePlaqueTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(640, 112);
  const grad = ctx.createLinearGradient(0, 0, 640, 0);
  grad.addColorStop(0, "#9b6f29");
  grad.addColorStop(0.5, "#f0c975");
  grad.addColorStop(1, "#9b6f29");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 112);

  ctx.strokeStyle = "#4d320f";
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 620, 92);

  ctx.fillStyle = "#261607";
  ctx.font = "700 22px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("STOP O · GINGERBREAD JUNCTION", 320, 57, 460);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftGlowSpriteTexture(
  inner: string,
  mid: string,
  outer: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  g.addColorStop(0, inner);
  g.addColorStop(0.38, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFlameSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 192);
  ctx.clearRect(0, 0, 128, 192);
  const grad = ctx.createRadialGradient(64, 128, 8, 64, 108, 72);
  grad.addColorStop(0, "rgba(255, 250, 214, 1)");
  grad.addColorStop(0.32, "rgba(255, 196, 78, 0.94)");
  grad.addColorStop(0.68, "rgba(235, 92, 22, 0.62)");
  grad.addColorStop(1, "rgba(180, 35, 10, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(64, 14);
  ctx.bezierCurveTo(108, 78, 118, 146, 64, 180);
  ctx.bezierCurveTo(10, 146, 20, 78, 64, 14);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAuroraRibbonTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.clearRect(0, 0, 512, 160);
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, "rgba(74, 224, 184, 0)");
  grad.addColorStop(0.24, "rgba(74, 224, 184, 0.44)");
  grad.addColorStop(0.52, "rgba(104, 192, 255, 0.42)");
  grad.addColorStop(0.78, "rgba(96, 232, 174, 0.36)");
  grad.addColorStop(1, "rgba(74, 224, 184, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 130);
  for (let x = 0; x <= 512; x += 32) {
    ctx.lineTo(x, 42 + Math.sin(x * 0.017) * 24);
  }
  ctx.lineTo(512, 148);
  ctx.lineTo(0, 148);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKraftPaperTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = "#b98c57";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const x = (((Math.sin(i * 17.3) * 43758.5) % 1) + 1) % 1 * 256;
    const y = (((Math.cos(i * 31.7) * 19341.1) % 1) + 1) % 1 * 256;
    ctx.fillStyle =
      i % 2 === 0 ? "rgba(96, 62, 30, 0.14)" : "rgba(246, 222, 182, 0.14)";
    ctx.fillRect(x, y, 2.2, 1.4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ---------------------------------------------------------------------------
// Mount the continuous Exterior + Interior Gingerbread House 3D Scene
// ---------------------------------------------------------------------------

export function mountGingerbreadScene(
  canvas: HTMLCanvasElement,
  callbacks: SceneCallbacks,
): GingerbreadSceneHandle | undefined {
  const context = canvas.getContext("webgl2", {
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!context) return undefined;

  const initW = Math.max(1, canvas.clientWidth || window.innerWidth);
  const initH = Math.max(1, canvas.clientHeight || window.innerHeight);
  const initDpr = Math.min(window.devicePixelRatio || 1, 2);

  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  renderer.setPixelRatio(initDpr);
  renderer.setSize(initW, initH, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#06101d");
  scene.fog = new THREE.FogExp2("#081424", 0.012);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.24;

  const camera = new THREE.PerspectiveCamera(50, initW / initH, 0.1, 160);
  camera.position.copy(EXTERIOR_CAMERA.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.target.copy(EXTERIOR_CAMERA.target);
  controls.minDistance = 7.5;
  controls.maxDistance = 28.0;
  controls.minPolarAngle = 0.32;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.update();

  // Initialize post-processing composer at full DPR & canvas size before adding passes
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(initDpr);
  composer.setSize(initW, initH);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(initW, initH),
    0.2,
    0.42,
    1.12,
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // Track procedural textures created here
  const extraTextures: THREE.Texture[] = [];
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    extraTextures.push(t);
    return t;
  };

  const villageTex = createVillageTextures();
  const interiorWallTex = trackTex(createInteriorWainscotTexture());
  const floorPlankTex = trackTex(createFloorPlankTexture());
  const rugTex = trackTex(createBraidedRugTexture());
  const hearthStoneTex = trackTex(createFireplaceStoneTexture());
  const ledgerTex = trackTex(createLedgerTexture());
  const departureTex = trackTex(createDepartureBoardTexture());
  const radioDialTex = trackTex(createRadioDialTexture());
  const parcelLabelTex = trackTex(createParcelLabelTexture());
  const globePlaqueTex = trackTex(createGlobePlaqueTexture());
  const kraftTex = trackTex(createKraftPaperTexture());
  const flameTex = trackTex(createFlameSpriteTexture());
  const auroraTex = trackTex(createAuroraRibbonTexture());
  const glowTex = trackTex(
    createSoftGlowSpriteTexture(
      "rgba(255, 246, 212, 1)",
      "rgba(255, 196, 102, 0.42)",
      "rgba(255, 165, 64, 0)",
    ),
  );
  const snowSpriteTex = trackTex(
    createSoftGlowSpriteTexture(
      "rgba(255, 255, 255, 1)",
      "rgba(225, 242, 255, 0.72)",
      "rgba(200, 230, 255, 0)",
    ),
  );

  // Shared core materials
  const gingerbreadMat = new THREE.MeshStandardMaterial({
    map: villageTex.gingerbreadMap,
    bumpMap: villageTex.gingerbreadBump,
    bumpScale: 0.04,
    roughness: 0.84,
    metalness: 0.04,
  });
  const gingerbreadDarkMat = new THREE.MeshStandardMaterial({
    color: "#6b381b",
    map: villageTex.gingerbreadMap,
    bumpMap: villageTex.gingerbreadBump,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.04,
  });
  const gingerbreadRoofMat = new THREE.MeshStandardMaterial({
    map: villageTex.gingerbreadRoofMap,
    roughness: 0.82,
    metalness: 0.05,
  });
  const icingMat = new THREE.MeshStandardMaterial({
    color: "#efe2ca",
    map: villageTex.icingMap,
    bumpMap: villageTex.icingBump,
    bumpScale: 0.03,
    roughness: 0.52,
    metalness: 0.03,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: "#c6d6ea",
    map: villageTex.snowMap,
    bumpMap: villageTex.snowBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.02,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    map: villageTex.walnutMap,
    bumpMap: villageTex.walnutBump,
    bumpScale: 0.02,
    roughness: 0.44,
    metalness: 0.08,
  });
  const peppermintMat = new THREE.MeshStandardMaterial({
    map: villageTex.peppermintMap,
    roughness: 0.25,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: "#d9a94e",
    metalness: 0.88,
    roughness: 0.24,
    emissive: "#241604",
    emissiveIntensity: 0.28,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: "#22262b",
    metalness: 0.72,
    roughness: 0.44,
  });
  const crimsonVelvetMat = new THREE.MeshStandardMaterial({
    color: "#9a1b2a",
    roughness: 0.72,
    metalness: 0.06,
  });
  const pineGreenMat = new THREE.MeshStandardMaterial({
    color: "#1b4f3a",
    roughness: 0.82,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: "#f2b85e",
    emissive: "#e38122",
    emissiveIntensity: 0.92,
    roughness: 0.24,
    metalness: 0.05,
  });
  const lanternGlobeMat = new THREE.MeshStandardMaterial({
    color: "#ffe6a6",
    emissive: "#f59b2e",
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const icicleMat = createCrystalIcicleMaterial();

  // =========================================================================
  // 1. LIGHTING RIG (Moonlit Exterior + Warm Cozy Golden Interior)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight("#4b72a8", "#241710", 0.34);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight("#8cb8f0", 0.82);
  moonLight.position.set(14, 20, 18);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 52;
  moonLight.shadow.camera.left = -18;
  moonLight.shadow.camera.right = 18;
  moonLight.shadow.camera.top = 18;
  moonLight.shadow.camera.bottom = -14;
  moonLight.shadow.bias = -0.0005;
  scene.add(moonLight);

  const rimAuroraLight = new THREE.DirectionalLight("#42bfa8", 0.36);
  rimAuroraLight.position.set(-14, 14, -16);
  scene.add(rimAuroraLight);

  // Exterior warm porch lanterns
  const porchLightLeft = new THREE.PointLight("#ff9e3d", 1.75, 8.5, 1.6);
  porchLightLeft.position.set(-1.62, 2.35, 5.45);
  scene.add(porchLightLeft);

  const porchLightRight = new THREE.PointLight("#ff9e3d", 1.75, 8.5, 1.6);
  porchLightRight.position.set(1.62, 2.35, 5.45);
  scene.add(porchLightRight);

  // Warm golden spill across the front doorway threshold
  const doorwaySpillLight = new THREE.PointLight("#ffa442", 1.15, 7.5, 1.7);
  doorwaySpillLight.position.set(0, 1.5, 5.15);
  scene.add(doorwaySpillLight);

  // Interior fireplace crackling hearth light
  const hearthLight = new THREE.PointLight("#ff8028", 4.6, 11.5, 1.45);
  hearthLight.position.set(0.0, 1.15, -3.15);
  scene.add(hearthLight);

  // Interior overhead cozy golden ceiling glow
  const roomCeilingLight = new THREE.PointLight("#ffd094", 2.35, 14, 1.35);
  roomCeilingLight.position.set(0.0, 3.85, 0.35);
  scene.add(roomCeilingLight);

  // Dedicated warm jewel fill over the centerpiece Stop O Snow Globe
  const globeAccentLight = new THREE.PointLight("#ffebd0", 1.85, 4.4, 1.5);
  globeAccentLight.position.set(0.15, 2.32, 0.65);
  scene.add(globeAccentLight);

  // Accent light for Stop D Dispatch desk (left)
  const stopDLight = new THREE.PointLight("#ffb454", 1.9, 5.2, 1.5);
  stopDLight.position.set(-2.65, 1.72, -0.95);
  scene.add(stopDLight);

  // Accent light for Stop R Radio & moonlight from right frosted bay window
  const stopRLight = new THREE.PointLight("#ffa84a", 1.75, 4.8, 1.5);
  stopRLight.position.set(2.65, 1.62, -0.95);
  scene.add(stopRLight);

  const bayWindowMoonLight = new THREE.PointLight("#7ab6f5", 1.2, 5.2, 1.5);
  bayWindowMoonLight.position.set(4.9, 2.25, -0.65);
  scene.add(bayWindowMoonLight);

  // Accent light for Stop I Hearthside Parcel & Brand Ornaments gallery
  const stopILight = new THREE.PointLight("#ffbb68", 1.75, 4.6, 1.5);
  stopILight.position.set(2.25, 1.52, -2.42);
  scene.add(stopILight);

  const ornamentGalleryLight = new THREE.PointLight("#ffdba4", 2.1, 5.8, 1.45);
  ornamentGalleryLight.position.set(0.0, 3.35, -2.35);
  scene.add(ornamentGalleryLight);

  // =========================================================================
  // 2. MOONLIT SNOWY ALPINE CLEARING, SKY DOME, AURORA & PINES
  // =========================================================================
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(72, 32, 24),
    new THREE.MeshBasicMaterial({
      map: villageTex.skyDomeMap,
      side: THREE.BackSide,
      fog: false,
    }),
  );
  scene.add(skyDome);

  // Glowing full winter moon
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 24, 24),
    new THREE.MeshBasicMaterial({ color: "#fff6dc", fog: false }),
  );
  moonMesh.position.set(16, 22, -32);
  scene.add(moonMesh);

  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: "#c8e3ff",
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  moonHalo.position.copy(moonMesh.position);
  moonHalo.scale.set(16, 16, 1);
  scene.add(moonHalo);

  // Gentle northern aurora curtains
  const auroraRibbons: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const ribbon = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 11, 24, 4),
      new THREE.MeshBasicMaterial({
        map: auroraTex,
        transparent: true,
        opacity: i === 0 ? 0.42 : 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    ribbon.position.set(i === 0 ? -4 : 8, 17 + i * 2.4, -36 - i * 4);
    ribbon.rotation.y = i === 0 ? 0.14 : -0.18;
    scene.add(ribbon);
    auroraRibbons.push(ribbon);
  }

  // Sculpted snow clearing ground plane (dipped softly around cottage base)
  const groundGeo = new THREE.PlaneGeometry(96, 96, 64, 64);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gPos.count; i++) {
    const gx = gPos.getX(i);
    const gz = gPos.getZ(i);
    const distFromHouse = Math.hypot(gx * 0.85, gz * 0.9);
    const flatClearing = clamp((distFromHouse - 7.5) / 8.5, 0, 1);
    const hill =
      (Math.sin(gx * 0.14) * Math.cos(gz * 0.12) * 0.9 +
        Math.sin(gx * 0.07 + gz * 0.09) * 1.15) *
      flatClearing;
    // Keep strictly below cottage floor (y = -0.06) inside footprint
    const baseY = distFromHouse < 6.4 ? -0.08 : -0.05 + Math.max(0, hill * 0.72);
    gPos.setY(i, baseY);
  }
  groundGeo.computeVertexNormals();
  const snowGround = new THREE.Mesh(groundGeo, snowMat);
  snowGround.receiveShadow = true;
  scene.add(snowGround);

  // Distant moonlit alpine mountain ring
  const mountainSpecs: Array<[number, number, number, number, number]> = [
    [-26, -24, 14, 15, 1],
    [-8, -32, 16, 18, 2],
    [14, -30, 15, 16, 3],
    [29, -20, 13, 14, 4],
    [-31, -4, 12, 12, 5],
    [32, -2, 12, 13, 6],
  ];
  for (const [mx, mz, rad, h, seed] of mountainSpecs) {
    const m = createAlpineMountainMesh(rad, h, seed);
    m.position.set(mx, -0.4, mz);
    scene.add(m);
  }

  // Snow-laden evergreen pine trees ringing the cottage clearing well outside the house walls
  const pinePositions: Array<[number, number, number, number]> = [
    [-9.8, 2.4, 1.35, 11],
    [-11.4, -2.6, 1.55, 12],
    [-9.6, -8.2, 1.42, 13],
    [-3.4, -10.4, 1.65, 14],
    [4.6, -10.0, 1.55, 15],
    [10.2, -6.0, 1.48, 16],
    [9.8, -0.8, 1.25, 17], // visible cleanly outside the frosted interior bay window
    [10.8, 2.6, 1.45, 18],
    [-9.6, 8.4, 1.18, 19],
    [9.8, 7.8, 1.22, 20],
    [-13.0, 5.4, 1.52, 21],
    [12.8, 5.2, 1.5, 22],
    [9.6, -3.4, 1.05, 23], // secondary pine cleanly outside bay window
  ];
  for (const [px, pz, scale, seed] of pinePositions) {
    const pine = createOrganicSnowPine(scale, seed, snowMat);
    pine.position.set(px, -0.06, pz);
    scene.add(pine);
  }

  // Curved frosted stone & candy stepping path leading up to the porch
  const pathStoneMat = new THREE.MeshStandardMaterial({
    color: "#9aa5b1",
    roughness: 0.78,
    metalness: 0.08,
  });
  const gumdropPalette = [0xd63644, 0x2f9b66, 0xf2b53c, 0x5ca4e6, 0xd85aa2];
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const pz = 6.65 + t * 6.8;
    const px = Math.sin(t * Math.PI * 1.15) * 0.65;
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66 - t * 0.08, 0.72 - t * 0.08, 0.1, 14),
      pathStoneMat,
    );
    stone.scale.set(1.25, 1, 0.78);
    stone.position.set(px, 0.01, pz);
    stone.rotation.y = (i % 3 - 1) * 0.15;
    stone.receiveShadow = true;
    scene.add(stone);

    // Subtle snow frosting rim around stepping stone
    const frostRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.56 - t * 0.06, 0.045, 8, 16),
      snowMat,
    );
    frostRim.rotation.x = Math.PI / 2;
    frostRim.scale.set(1.25, 0.78, 1);
    frostRim.position.set(px, 0.04, pz);
    scene.add(frostRim);

    // Alternating candy-cane path markers & glowing gumdrops flanking the path
    if (i % 2 === 1) {
      for (const side of [-1, 1]) {
        const cx = px + side * 1.65;
        const post = createTurnedPeppermintColumn(0.82, 0.065, peppermintMat, icingMat);
        post.position.set(cx, 0, pz);
        scene.add(post);

        const gd = createGumdrop(0.75, gumdropPalette[(i + (side > 0 ? 2 : 0)) % gumdropPalette.length]);
        gd.position.set(cx + side * 0.24, 0.0, pz + 0.14);
        scene.add(gd);
      }
    }
  }

  // Pair of Victorian snow-dusted lampposts framing the front path
  for (const side of [-1, 1]) {
    const lamp = createVictorianLamppost(
      3.55,
      ironMat,
      brassMat,
      lanternGlobeMat,
      snowMat,
    );
    lamp.position.set(side * 3.15, -0.05, 8.65);
    scene.add(lamp);

    const lampGlow = new THREE.PointLight("#ffa23e", 1.15, 8.5, 1.7);
    lampGlow.position.set(side * 3.15, 3.2, 8.65);
    scene.add(lampGlow);
  }

  // =========================================================================
  // 3. GINGERBREAD COTTAGE ARCHITECTURE (Unified Exterior + Cozy Interior)
  // =========================================================================
  const cottageGroup = new THREE.Group();
  scene.add(cottageGroup);

  const W = 11.2; // X: -5.6 .. +5.6
  const D = 9.2;  // Z: -4.6 .. +4.6
  const WALL_H = 4.25;
  const RIDGE_H = 7.45;
  const WALL_T = 0.42;

  // Stone-and-gingerbread snow-dusted foundation plinth
  const foundation = new THREE.Mesh(
    createBeveledBoxGeometry(W + 0.45, 0.34, D + 0.45, 0.06),
    gingerbreadDarkMat,
  );
  foundation.position.set(0, -0.17, 0);
  foundation.receiveShadow = true;
  cottageGroup.add(foundation);

  // Interior warm wide-plank timber floor
  const interiorFloor = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.15, 0.08, D - 0.15),
    new THREE.MeshStandardMaterial({
      map: floorPlankTex,
      roughness: 0.56,
      metalness: 0.06,
    }),
  );
  interiorFloor.position.set(0, -0.04, 0);
  interiorFloor.receiveShadow = true;
  cottageGroup.add(interiorFloor);

  // Braided crimson-and-pine hearth rug right in the center of the cottage
  const hearthRug = new THREE.Mesh(
    new THREE.CylinderGeometry(2.55, 2.58, 0.032, 48),
    new THREE.MeshStandardMaterial({
      map: rugTex,
      roughness: 0.92,
      metalness: 0.02,
      transparent: true,
    }),
  );
  hearthRug.scale.set(1.22, 1, 0.96);
  hearthRug.position.set(0, 0.016, 0.12);
  hearthRug.receiveShadow = true;
  cottageGroup.add(hearthRug);

  const interiorWallMat = new THREE.MeshStandardMaterial({
    map: interiorWallTex,
    roughness: 0.78,
    metalness: 0.03,
  });

  // Helper to add a double-sided gingerbread wall segment (baked gingerbread exterior, wainscot interior)
  function addWallPanel(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    innerFace: "front" | "back" | "left" | "right",
  ) {
    const mats = [
      gingerbreadMat, // +X
      gingerbreadMat, // -X
      gingerbreadDarkMat, // +Y
      gingerbreadDarkMat, // -Y
      gingerbreadMat, // +Z
      gingerbreadMat, // -Z
    ];
    if (innerFace === "front") mats[4] = interiorWallMat; // back wall's +Z faces interior
    if (innerFace === "back") mats[5] = interiorWallMat;  // front wall's -Z faces interior
    if (innerFace === "right") mats[0] = interiorWallMat; // left wall's +X faces interior
    if (innerFace === "left") mats[1] = interiorWallMat;  // right wall's -X faces interior

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cottageGroup.add(mesh);
  }

  // --- Back wall (Z = -4.6) ---
  addWallPanel(W, WALL_H, WALL_T, 0, WALL_H / 2, -D / 2, "front");

  // --- Left wall (X = -5.6) ---
  addWallPanel(WALL_T, WALL_H, D, -W / 2, WALL_H / 2, 0, "right");

  // --- Right wall (X = +5.6) with a genuine open frosted bay window cutout (Z: -2.15 .. +0.85, Y: 1.05 .. 3.25) ---
  addWallPanel(WALL_T, WALL_H, 2.45, W / 2, WALL_H / 2, -3.375, "left"); // back pier
  addWallPanel(WALL_T, WALL_H, 3.75, W / 2, WALL_H / 2, 2.725, "left");  // front pier
  addWallPanel(WALL_T, 1.05, 3.0, W / 2, 0.525, -0.65, "left");          // under window sill
  addWallPanel(WALL_T, 1.0, 3.0, W / 2, 3.75, -0.65, "left");            // above window lintel

  // Right Bay Window framing, mullions & crystal-frosted glass panes (real transparency looking onto outdoor pines!)
  const bayWinGroup = new THREE.Group();
  bayWinGroup.position.set(W / 2, 2.15, -0.65);
  cottageGroup.add(bayWinGroup);

  const bayGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 2.16, 2.94),
    new THREE.MeshPhysicalMaterial({
      color: "#d9eeff",
      transparent: true,
      opacity: 0.22,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 0.9,
      depthWrite: false,
    }),
  );
  bayWinGroup.add(bayGlass);

  // Icing window frame + cross mullions
  const frameDepth = 0.54;
  for (const fy of [-1.08, 1.08]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(frameDepth, 0.14, 3.12), icingMat);
    sill.position.y = fy;
    bayWinGroup.add(sill);
  }
  for (const fz of [-1.48, 0, 1.48]) {
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.11), icingMat);
    mullionV.position.z = fz;
    bayWinGroup.add(mullionV);
  }
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 2.96), icingMat);
  mullionH.position.y = 0.12;
  bayWinGroup.add(mullionH);

  // Snow sill outside the bay window
  const baySnowSill = new THREE.Mesh(
    createBeveledBoxGeometry(0.32, 0.16, 3.15, 0.06),
    snowMat,
  );
  baySnowSill.position.set(0.24, -1.04, 0);
  bayWinGroup.add(baySnowSill);

  // --- Front wall (Z = +4.6) with genuine doorway cutout (X: -1.16 .. +1.16, Y: 0 .. 2.86) ---
  const frontSideW = (W - 2.32) / 2; // 4.44
  addWallPanel(frontSideW, WALL_H, WALL_T, -(1.16 + frontSideW / 2), WALL_H / 2, D / 2, "back");
  addWallPanel(frontSideW, WALL_H, WALL_T, 1.16 + frontSideW / 2, WALL_H / 2, D / 2, "back");
  addWallPanel(2.36, WALL_H - 2.86, WALL_T, 0, 2.86 + (WALL_H - 2.86) / 2, D / 2, "back");

  // Front & Back Gable Triangles (Extruded cleanly so interior attic is warm and seamless)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-W / 2, 0);
  gableShape.lineTo(W / 2, 0);
  gableShape.lineTo(0, RIDGE_H - WALL_H);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: WALL_T,
    bevelEnabled: false,
  });
  gableGeo.translate(0, 0, -WALL_T / 2);

  const frontGable = new THREE.Mesh(gableGeo, [gingerbreadMat, gingerbreadDarkMat]);
  frontGable.position.set(0, WALL_H, D / 2);
  frontGable.castShadow = true;
  cottageGroup.add(frontGable);

  const backGable = new THREE.Mesh(gableGeo, [gingerbreadMat, gingerbreadDarkMat]);
  backGable.position.set(0, WALL_H, -D / 2);
  backGable.castShadow = true;
  cottageGroup.add(backGable);

  // Glowing decorative attic rosette window on front gable
  const gableWindow = new THREE.Group();
  gableWindow.position.set(0, WALL_H + 1.32, D / 2 + 0.24);
  cottageGroup.add(gableWindow);

  const gableGlass = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), warmWindowMat);
  gableWindow.add(gableGlass);
  const gableRim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.085, 10, 28), icingMat);
  gableWindow.add(gableRim);
  for (let a = 0; a < 4; a++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.07, 0.08), icingMat);
    bar.rotation.z = (a * Math.PI) / 4;
    bar.position.z = 0.02;
    gableWindow.add(bar);
  }
  const gableSwirl = createPipedFrostingSwirl(0.32, icingMat);
  gableSwirl.position.set(0, 1.05, 0.06);
  gableWindow.add(gableSwirl);

  // Corner piped royal-icing quoins on all 4 exterior corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cornerIcing = createPipedIcingScallop(
        new THREE.Vector3(sx * (W / 2 + 0.04), 0.15, sz * (D / 2 + 0.04)),
        new THREE.Vector3(sx * (W / 2 + 0.04), WALL_H - 0.1, sz * (D / 2 + 0.04)),
        0.095,
        0.055,
        9,
        new THREE.Vector3(sx, 0, sz),
        icingMat,
      );
      cottageGroup.add(cornerIcing);
    }
  }

  // --- Exterior Front Mullioned Sugar-Glass Windows (Left & Right of Porch) ---
  for (const side of [-1, 1]) {
    const winX = side * 3.45;
    const winGroup = new THREE.Group();
    winGroup.position.set(winX, 2.05, D / 2 + 0.22);
    cottageGroup.add(winGroup);

    const backing = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 1.56), warmWindowMat);
    winGroup.add(backing);

    // Outer royal-icing frame
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 0.18), icingMat);
    topBar.position.y = 0.84;
    winGroup.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 0.28), icingMat);
    botBar.position.set(0, -0.84, 0.05);
    winGroup.add(botBar);
    for (const mx of [-0.86, 0, 0.86]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.72, 0.16), icingMat);
      post.position.x = mx;
      winGroup.add(post);
    }
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.11, 0.14), icingMat);
    midBar.position.y = 0.05;
    winGroup.add(midBar);

    // Gingerbread shutters with gumdrops
    for (const shSide of [-1, 1]) {
      const shutter = new THREE.Mesh(
        createBeveledBoxGeometry(0.46, 1.66, 0.12, 0.03),
        gingerbreadDarkMat,
      );
      shutter.position.set(shSide * 1.15, 0, -0.02);
      winGroup.add(shutter);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.44, 0.04), icingMat);
      trim.position.set(shSide * 1.15, 0, 0.045);
      winGroup.add(trim);

      const gd = createGumdrop(0.62, gumdropPalette[shSide > 0 ? 0 : 1]);
      gd.position.set(shSide * 1.15, 0.88, 0.02);
      winGroup.add(gd);
    }

    // Snow-topped window box with holly berries
    const snowSill = new THREE.Mesh(
      createBeveledBoxGeometry(1.94, 0.16, 0.34, 0.06),
      snowMat,
    );
    snowSill.position.set(0, -0.74, 0.12);
    winGroup.add(snowSill);

    // Subtle exterior amber window light spill
    const winLight = new THREE.PointLight("#ff9a32", 0.9, 5.5, 1.8);
    winLight.position.set(winX, 2.0, D / 2 + 1.0);
    scene.add(winLight);
  }

  // --- Pitched Gable Roof + Thick Snow Blanket + Scalloped Icing + Icicles + Chimney ---
  const roofRise = RIDGE_H - WALL_H; // 3.2
  const roofRun = W / 2 + 0.92;      // 6.52 (with generous overhang!)
  const slopeLen = Math.hypot(roofRise, roofRun);
  const slopeAngle = Math.atan2(roofRise, roofRun);
  const roofDepth = D + 1.85;

  for (const side of [-1, 1]) {
    const roofPivot = new THREE.Group();
    roofPivot.position.set(0, RIDGE_H + 0.12, 0);
    roofPivot.rotation.z = side * -slopeAngle;
    cottageGroup.add(roofPivot);

    // Gingerbread shingle roof slab (visible from interior ceiling too as warm timber-lined roof)
    const roofSlab = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen, 0.28, roofDepth),
      [
        gingerbreadRoofMat,
        gingerbreadRoofMat,
        gingerbreadRoofMat,
        walnutMat, // underside facing interior rafters!
        gingerbreadRoofMat,
        gingerbreadRoofMat,
      ],
    );
    roofSlab.position.set(side * (slopeLen / 2), 0, 0);
    roofSlab.castShadow = true;
    roofSlab.receiveShadow = true;
    roofPivot.add(roofSlab);

    // Thick pillowy snow blanket draped over the roof slope
    const snowRoof = createPillowySnowRoof(slopeLen + 0.28, roofDepth + 0.28, 0.36, snowMat, side > 0 ? 3 : 7);
    snowRoof.position.set(side * (slopeLen / 2), 0.24, 0);
    roofPivot.add(snowRoof);

    // Front gable scalloped icing bargeboard + gumdrops along the diagonal roof edge
    const bargeStart = new THREE.Vector3(0, 0.12, roofDepth / 2 + 0.06);
    const bargeEnd = new THREE.Vector3(side * slopeLen, 0.12, roofDepth / 2 + 0.06);
    roofPivot.add(
      createPipedIcingScallop(
        bargeStart,
        bargeEnd,
        0.11,
        0.13,
        11,
        new THREE.Vector3(0, -1, 0),
        icingMat,
      ),
    );

    // Glittering crystal icicles hanging along the front eaves
    roofPivot.add(
      createCrystalIcicleRow(
        new THREE.Vector3(side * 0.55, -0.1, roofDepth / 2 + 0.04),
        new THREE.Vector3(side * (slopeLen - 0.18), -0.1, roofDepth / 2 + 0.04),
        12,
        icicleMat,
        side > 0 ? 4 : 9,
        0.34,
      ),
    );

    // Candy peppermint wheels & gumdrops perched up the front roof edge
    for (let g = 1; g <= 6; g++) {
      const u = g / 7;
      if (g % 2 === 0) {
        const disc = createPeppermintDisc(0.24, 0.08, peppermintMat, icingMat);
        disc.position.set(side * slopeLen * u, 0.26, roofDepth / 2 + 0.08);
        disc.rotation.x = Math.PI / 2;
        roofPivot.add(disc);
      } else {
        const gd = createGumdrop(1.15, gumdropPalette[(g + (side > 0 ? 1 : 0)) % gumdropPalette.length]);
        gd.position.set(side * slopeLen * u, 0.28, roofDepth / 2 + 0.04);
        roofPivot.add(gd);
      }
    }
  }

  // Piped icing ridge beam along the roof peak
  const ridgeIcing = createPipedIcingScallop(
    new THREE.Vector3(0, RIDGE_H + 0.44, -roofDepth / 2),
    new THREE.Vector3(0, RIDGE_H + 0.44, roofDepth / 2),
    0.16,
    0.09,
    14,
    new THREE.Vector3(0, 1, 0),
    icingMat,
  );
  cottageGroup.add(ridgeIcing);

  // Smoking gingerbread-and-river-stone chimney rising from back roof
  const chimney = createRiverStoneChimney(
    1.15,
    3.6,
    1.15,
    snowMat,
    gingerbreadDarkMat,
    9,
  );
  chimney.position.set(0.0, 6.9, -4.15);
  cottageGroup.add(chimney);

  const chimneyTop = new THREE.Vector3(0.0, 8.95, -4.15);

  // --- Candy-Cane Porch Canopy & Glowing Threshold ---
  const porchGroup = new THREE.Group();
  cottageGroup.add(porchGroup);

  // Snow-dusted timber porch deck & step
  const porchDeck = new THREE.Mesh(
    createBeveledBoxGeometry(4.2, 0.22, 1.95, 0.04),
    walnutMat,
  );
  porchDeck.position.set(0, -0.05, D / 2 + 0.95);
  porchDeck.receiveShadow = true;
  porchGroup.add(porchDeck);

  const porchStep = new THREE.Mesh(
    createBeveledBoxGeometry(3.1, 0.14, 0.65, 0.03),
    walnutMat,
  );
  porchStep.position.set(0, -0.1, D / 2 + 2.15);
  porchStep.receiveShadow = true;
  porchGroup.add(porchStep);

  // Twisted red-and-white peppermint candy-cane porch pillars
  for (const side of [-1, 1]) {
    const col = createTurnedPeppermintColumn(2.92, 0.14, peppermintMat, icingMat);
    col.position.set(side * 1.72, 0.04, D / 2 + 1.68);
    porchGroup.add(col);

    // Warm glowing Victorian brass porch lantern beside the doorway
    const lantern = createVictorianLanternHead(
      brassMat,
      ironMat,
      lanternGlobeMat,
      snowMat,
      0.82,
    );
    lantern.position.set(side * 1.56, 2.42, D / 2 + 0.56);
    porchGroup.add(lantern);
  }

  // Miniature pitched gingerbread porch awning roof + snow + scalloped icing + icicles
  for (const side of [-1, 1]) {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 0.16, 2.25),
      gingerbreadRoofMat,
    );
    awning.position.set(side * 1.02, 3.24, D / 2 + 0.95);
    awning.rotation.z = side * -0.44;
    awning.castShadow = true;
    porchGroup.add(awning);

    const awningSnow = createPillowySnowRoof(2.45, 2.32, 0.2, snowMat, side > 0 ? 11 : 13);
    awningSnow.position.set(side * 1.02, 3.38, D / 2 + 0.95);
    awningSnow.rotation.z = side * -0.44;
    porchGroup.add(awningSnow);
  }
  porchGroup.add(
    createPipedIcingScallop(
      new THREE.Vector3(-2.05, 2.75, D / 2 + 2.08),
      new THREE.Vector3(0, 3.68, D / 2 + 2.08),
      0.08,
      0.09,
      6,
      new THREE.Vector3(0, -1, 0),
      icingMat,
    ),
  );
  porchGroup.add(
    createPipedIcingScallop(
      new THREE.Vector3(0, 3.68, D / 2 + 2.08),
      new THREE.Vector3(2.05, 2.75, D / 2 + 2.08),
      0.08,
      0.09,
      6,
      new THREE.Vector3(0, -1, 0),
      icingMat,
    ),
  );
  porchGroup.add(
    createCrystalIcicleRow(
      new THREE.Vector3(-1.92, 2.66, D / 2 + 2.04),
      new THREE.Vector3(1.92, 2.66, D / 2 + 2.04),
      9,
      icicleMat,
      21,
      0.22,
    ),
  );

  // Decorative peppermint wreath crest at the porch gable peak
  const porchCrest = createPeppermintDisc(0.28, 0.08, peppermintMat, icingMat);
  porchCrest.rotation.x = Math.PI / 2;
  porchCrest.position.set(0, 3.32, D / 2 + 2.02);
  porchGroup.add(porchCrest);

  // --- Door Frame & Glowing Golden Threshold Seam ---
  const doorFrameGroup = new THREE.Group();
  doorFrameGroup.position.set(0, 0, D / 2);
  cottageGroup.add(doorFrameGroup);

  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.94, 0.54), icingMat);
    jamb.position.set(side * 1.18, 1.47, 0);
    doorFrameGroup.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.22, 0.58), icingMat);
  lintel.position.set(0, 2.92, 0);
  doorFrameGroup.add(lintel);

  const thresholdGlowMat = new THREE.MeshStandardMaterial({
    color: "#f8d482",
    emissive: "#eb9428",
    emissiveIntensity: 1.05,
    roughness: 0.28,
  });
  const thresholdStrip = new THREE.Mesh(
    new THREE.BoxGeometry(2.26, 0.05, 0.52),
    thresholdGlowMat,
  );
  thresholdStrip.position.set(0, 0.025, 0.06);
  doorFrameGroup.add(thresholdStrip);

  // --- HINGED CLICKABLE FRONT DOOR (Swings smoothly inward ~105°!) ---
  const doorPivot = new THREE.Group();
  // Hinge sits at the inner-left edge of the doorway so rotating -Y swings cleanly INTO the room
  doorPivot.position.set(-1.12, 0, D / 2 - 0.04);
  cottageGroup.add(doorPivot);

  const doorPanelMat = new THREE.MeshStandardMaterial({
    color: "#7b3f1e",
    map: villageTex.gingerbreadMap,
    bumpMap: villageTex.gingerbreadBump,
    bumpScale: 0.03,
    roughness: 0.62,
    metalness: 0.06,
    emissive: "#000000",
    emissiveIntensity: 0.0,
  });

  const doorSlab = new THREE.Mesh(
    new RoundedBoxGeometry(2.22, 2.82, 0.16, 4, 0.03),
    doorPanelMat,
  );
  doorSlab.position.set(1.11, 1.41, 0);
  doorSlab.castShadow = true;
  doorSlab.receiveShadow = true;
  doorPivot.add(doorSlab);

  // Piped royal-icing arch moulding on BOTH sides of the door
  const doorTrimMat = new THREE.MeshStandardMaterial({
    color: "#fbf3e3",
    roughness: 0.36,
    emissive: "#4d3210",
    emissiveIntensity: 0.0,
  });
  for (const faceZ of [0.095, -0.095]) {
    const outerRect = new THREE.Mesh(new THREE.BoxGeometry(1.88, 2.48, 0.03), doorTrimMat);
    outerRect.position.set(1.11, 1.41, faceZ);
    // Inset gingerbread panel so icing reads as crisp raised border
    const innerInset = new THREE.Mesh(new THREE.BoxGeometry(1.66, 2.26, 0.036), doorPanelMat);
    innerInset.position.set(1.11, 1.41, faceZ);
    doorPivot.add(outerRect, innerInset);

    // Lower decorative icing panel box
    const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.82, 0.045), doorTrimMat);
    lowerTrim.position.set(1.11, 0.72, faceZ);
    const lowerInner = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.66, 0.052), doorPanelMat);
    lowerInner.position.set(1.11, 0.72, faceZ);
    doorPivot.add(lowerTrim, lowerInner);

    // Antique brass doorknob & escutcheon plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.03), brassMat);
    plate.position.set(1.94, 1.24, faceZ + (faceZ > 0 ? 0.02 : -0.02));
    doorPivot.add(plate);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 14), brassMat);
    knob.position.set(1.94, 1.28, faceZ + (faceZ > 0 ? 0.11 : -0.11));
    doorPivot.add(knob);
  }

  // Warm glowing diamond sugar-glass window near top of the door
  const doorWindowGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.46, 0.22),
    warmWindowMat,
  );
  doorWindowGlow.rotation.z = Math.PI / 4;
  doorWindowGlow.position.set(1.11, 2.12, 0);
  doorPivot.add(doorWindowGlow);

  // Festive sculpted holly wreath mounted on the exterior face of the door!
  const doorWreath = createSculptedWreath(0.42);
  doorWreath.position.set(1.11, 1.88, 0.18);
  doorPivot.add(doorWreath);

  // Generous invisible raycast hit box covering the full door + wreath for effortless clicking
  const doorHitBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 3.05, 0.72),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  doorHitBox.position.set(1.11, 1.48, 0.08);
  doorPivot.add(doorHitBox);

  tagInteractive(doorPivot, { kind: "door", label: "Gingerbread Front Door" });

  // =========================================================================
  // 4. COZY INTERIOR ARCHITECTURE: RAFTERS, FAIRY LIGHTS, FIREPLACE & ORNAMENTS
  // =========================================================================
  const interiorGroup = new THREE.Group();
  cottageGroup.add(interiorGroup);

  // Exposed dark walnut & icing-trimmed overhead ceiling beams / rafters
  const beamZs = [-3.4, -1.7, 0.0, 1.7, 3.4];
  for (const bz of beamZs) {
    const tieBeam = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.5, 0.24, 0.24),
      walnutMat,
    );
    tieBeam.position.set(0, WALL_H - 0.06, bz);
    interiorGroup.add(tieBeam);

    // King post connecting tie beam to roof ridge
    const kingPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, RIDGE_H - WALL_H - 0.25, 0.22),
      walnutMat,
    );
    kingPost.position.set(0, WALL_H + (RIDGE_H - WALL_H) / 2 - 0.1, bz);
    interiorGroup.add(kingPost);
  }

  // Twinkling fairy light garlands draped between the overhead rafters
  const fairyBulbs: Array<{ mat: THREE.MeshStandardMaterial; phase: number; base: number }> = [];
  const fairyBulbGeo = new THREE.SphereGeometry(0.045, 8, 8);
  const fairyWireMat = new THREE.MeshStandardMaterial({ color: "#2d241b", roughness: 0.9 });
  const bulbColors = ["#ffdf96", "#ffc86b", "#ffe9b8", "#ff9b5e"];

  for (let s = 0; s < beamZs.length - 1; s++) {
    const z1 = beamZs[s];
    const z2 = beamZs[s + 1];
    for (const laneX of [-3.3, -1.1, 1.1, 3.3]) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        const sag = Math.sin(u * Math.PI) * 0.34;
        pts.push(new THREE.Vector3(laneX, WALL_H - 0.18 - sag, z1 + (z2 - z1) * u));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      interiorGroup.add(
        new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.01, 5, false), fairyWireMat),
      );
      for (let b = 1; b < 8; b += 2) {
        const p = curve.getPoint(b / 8);
        const col = bulbColors[(s + b) % bulbColors.length];
        const bMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 2.0,
          roughness: 0.2,
        });
        const bulb = new THREE.Mesh(fairyBulbGeo, bMat);
        bulb.position.set(p.x, p.y - 0.045, p.z);
        interiorGroup.add(bulb);
        fairyBulbs.push({ mat: bMat, phase: s * 1.7 + b * 0.9 + laneX, base: 1.9 });
      }
    }
  }

  // --- Sculpted Gingerbread-Stone Victorian Fireplace (Back Center: X=0, Z=-4.02) ---
  const hearthGroup = new THREE.Group();
  hearthGroup.position.set(0, 0, -4.02);
  interiorGroup.add(hearthGroup);

  const hearthStoneMat = new THREE.MeshStandardMaterial({
    map: hearthStoneTex,
    roughness: 0.82,
    metalness: 0.04,
  });

  // Raised hearth apron slab
  const hearthApron = new THREE.Mesh(
    createBeveledBoxGeometry(3.25, 0.18, 1.25, 0.04),
    hearthStoneMat,
  );
  hearthApron.position.set(0, 0.09, 0.36);
  hearthApron.receiveShadow = true;
  hearthGroup.add(hearthApron);

  // Left & right fireplace piers + lintel + tapered chimney breast rising to the ceiling
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(
      createBeveledBoxGeometry(0.76, 2.24, 0.94, 0.04),
      hearthStoneMat,
    );
    pier.position.set(side * 1.12, 1.18, 0.02);
    pier.castShadow = true;
    hearthGroup.add(pier);
  }
  const hearthHeader = new THREE.Mesh(
    createBeveledBoxGeometry(3.04, 0.62, 0.96, 0.04),
    hearthStoneMat,
  );
  hearthHeader.position.set(0, 2.18, 0.02);
  hearthGroup.add(hearthHeader);

  const chimneyBreast = new THREE.Mesh(
    createBeveledBoxGeometry(2.35, 3.6, 0.84, 0.05),
    hearthStoneMat,
  );
  chimneyBreast.position.set(0, 4.35, -0.04);
  hearthGroup.add(chimneyBreast);

  // Carved walnut & piped-icing mantel shelf
  const mantelShelf = new THREE.Mesh(
    createBeveledBoxGeometry(3.48, 0.2, 1.16, 0.04),
    walnutMat,
  );
  mantelShelf.position.set(0, 2.54, 0.12);
  mantelShelf.castShadow = true;
  hearthGroup.add(mantelShelf);

  hearthGroup.add(
    createPipedIcingScallop(
      new THREE.Vector3(-1.68, 2.42, 0.72),
      new THREE.Vector3(1.68, 2.42, 0.72),
      0.042,
      0.055,
      12,
      new THREE.Vector3(0, -1, 0),
      icingMat,
    ),
  );

  // Dark recessed firebox interior
  const fireboxBack = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 1.72, 0.16),
    new THREE.MeshStandardMaterial({ color: "#1c120e", roughness: 0.95 }),
  );
  fireboxBack.position.set(0, 1.0, -0.34);
  hearthGroup.add(fireboxBack);

  // Glowing coal & ember bed
  const coalBedMat = new THREE.MeshStandardMaterial({
    color: "#381208",
    emissive: "#ff5514",
    emissiveIntensity: 2.2,
    roughness: 0.88,
  });
  const coalBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.72, 0.16, 16),
    coalBedMat,
  );
  coalBed.scale.set(1.15, 0.65, 0.72);
  coalBed.position.set(0, 0.22, 0.02);
  hearthGroup.add(coalBed);

  // Brass andirons + charred split firewood logs
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.046, 0.48, 12), brassMat);
    post.position.set(side * 0.56, 0.42, 0.32);
    hearthGroup.add(post);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), brassMat);
    finial.position.set(side * 0.56, 0.68, 0.32);
    hearthGroup.add(finial);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.62), ironMat);
    bar.position.set(side * 0.56, 0.26, 0.04);
    hearthGroup.add(bar);
  }

  const logMat = new THREE.MeshStandardMaterial({
    color: "#3c2315",
    emissive: "#4f1604",
    emissiveIntensity: 0.55,
    roughness: 0.92,
  });
  const logSpecs: Array<[number, number, number, number, number, number]> = [
    [-0.08, 0.34, 0.08, 0.12, 0.16, 1.48],
    [0.12, 0.42, -0.02, -0.18, -0.22, 1.62],
    [0.0, 0.52, 0.05, 0.24, 0.32, 1.42],
  ];
  for (const [lx, ly, lz, rx, ry, rz] of logSpecs) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 1.06, 10), logMat);
    log.position.set(lx, ly, lz);
    log.rotation.set(rx, ry, rz);
    hearthGroup.add(log);
  }

  // Layered additive volumetric flickering hearth flames
  const hearthFlames: Array<{
    sprite: THREE.Sprite;
    baseX: number;
    baseY: number;
    baseSX: number;
    baseSY: number;
    phase: number;
  }> = [];
  const flameLayout: Array<[number, number, number, number, number, number]> = [
    [0.0, 0.88, 0.06, 0.72, 1.18, 0.0],
    [-0.24, 0.78, 0.1, 0.52, 0.88, 1.4],
    [0.24, 0.76, 0.08, 0.5, 0.84, 2.7],
    [-0.1, 0.94, 0.02, 0.46, 0.95, 4.1],
    [0.12, 0.84, 0.12, 0.42, 0.76, 5.2],
  ];
  for (const [fx, fy, fz, sx, sy, phase] of flameLayout) {
    const fSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flameTex,
        color: "#ffdc94",
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    fSprite.position.set(fx, fy, fz);
    fSprite.scale.set(sx, sy, 1);
    hearthGroup.add(fSprite);
    hearthFlames.push({ sprite: fSprite, baseX: fx, baseY: fy, baseSX: sx, baseSY: sy, phase });
  }

  // Rising fireplace ember sparks
  const emberCount = 26;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSeeds: Array<{ speed: number; drift: number; phase: number }> = [];
  for (let i = 0; i < emberCount; i++) {
    emberPositions[i * 3] = (Math.random() - 0.5) * 0.85;
    emberPositions[i * 3 + 1] = 0.35 + Math.random() * 1.4;
    emberPositions[i * 3 + 2] = (Math.random() - 0.5) * 0.36;
    emberSeeds.push({
      speed: 0.45 + Math.random() * 0.65,
      drift: (Math.random() - 0.5) * 0.4,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPositions, 3));
  const emberPoints = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      map: glowTex,
      color: "#ffaa44",
      size: 0.11,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  hearthGroup.add(emberPoints);

  // Brass candlesticks & festive crimson stocking on the fireplace mantel
  const waxMat = new THREE.MeshStandardMaterial({ color: "#f6ebd4", roughness: 0.55 });
  for (const side of [-1, 1]) {
    const holder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.088, 0.24, 14),
      brassMat,
    );
    holder.position.set(side * 1.44, 2.76, 0.42);
    hearthGroup.add(holder);

    const taper = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.26, 12), waxMat);
    taper.position.set(side * 1.44, 3.01, 0.42);
    hearthGroup.add(taper);

    const cFlame = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flameTex,
        color: "#ffeaad",
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    cFlame.position.set(side * 1.44, 3.21, 0.42);
    cFlame.scale.set(0.11, 0.18, 1);
    hearthGroup.add(cFlame);
  }

  // Lush evergreen pine garland arched above the mantel holding the 4 SCULPTED BRAND ORNAMENTS!
  const garlandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.35, 3.68, 0.58),
    new THREE.Vector3(-1.25, 3.44, 0.64),
    new THREE.Vector3(0.0, 3.36, 0.66),
    new THREE.Vector3(1.25, 3.44, 0.64),
    new THREE.Vector3(2.35, 3.68, 0.58),
  ]);
  hearthGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(garlandCurve, 36, 0.095, 10, false), pineGreenMat),
  );
  // Pine needle tufts & warm fairy dots along the overmantel garland
  for (let i = 0; i <= 28; i++) {
    const p = garlandCurve.getPoint(i / 28);
    const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), pineGreenMat);
    tuft.position.set(
      p.x + Math.sin(i * 2.1) * 0.05,
      p.y + Math.cos(i * 1.9) * 0.05,
      p.z + 0.04,
    );
    tuft.scale.set(1.2, 0.85, 0.85);
    hearthGroup.add(tuft);

    if (i % 3 === 1) {
      const bMat = new THREE.MeshStandardMaterial({
        color: "#ffdf96",
        emissive: "#ffc45a",
        emissiveIntensity: 2.1,
        roughness: 0.2,
      });
      const b = new THREE.Mesh(fairyBulbGeo, bMat);
      b.position.set(p.x, p.y - 0.06, p.z + 0.12);
      hearthGroup.add(b);
      fairyBulbs.push({ mat: bMat, phase: i * 0.7, base: 2.0 });
    }
  }

  // Hang the 4 sculpted 3D brand thank-you ornaments along the garland!
  const brandOrder: BrandOrnamentKind[] = ["vercel", "factory", "e2e", "omarchy"];
  const ornamentSwayList: Array<{
    group: THREE.Group;
    phase: number;
    spinBoost: number;
  }> = [];

  brandOrder.forEach((brand, idx) => {
    const u = 0.16 + idx * 0.226;
    const anchor = garlandCurve.getPoint(u);
    const holder = new THREE.Group();
    holder.position.set(anchor.x, anchor.y - 0.02, anchor.z + 0.06);
    hearthGroup.add(holder);

    const orn = createBrandOrnament3D(brand, {
      scale: 0.44,
      withString: true,
      stringLength: 0.52,
    });
    // Position so the top of the string attaches cleanly to the garland
    orn.position.y = -0.58;
    holder.add(orn);

    // Generous click hit sphere around each ornament
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 10, 10),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = -0.58;
    holder.add(hit);

    tagInteractive(holder, {
      kind: "ornament",
      brand,
      index: idx,
      label: ORNAMENT_LABELS[brand],
    });
    ornamentSwayList.push({ group: holder, phase: idx * 1.55, spinBoost: 0 });
  });

  // =========================================================================
  // 5. COZY FIRESIDE ARMCHAIR & READING CORNER (Back-Left: X=-2.85, Z=-2.85)
  // =========================================================================
  const cornerGroup = new THREE.Group();
  cornerGroup.position.set(-2.45, 0, -3.12);
  cornerGroup.rotation.y = 0.48;
  interiorGroup.add(cornerGroup);

  // Plush crimson velvet wingback armchair
  const seatBase = new THREE.Mesh(
    new RoundedBoxGeometry(1.18, 0.42, 1.05, 4, 0.12),
    crimsonVelvetMat,
  );
  seatBase.position.set(0, 0.42, 0);
  seatBase.castShadow = true;
  cornerGroup.add(seatBase);

  const chairBack = new THREE.Mesh(
    new RoundedBoxGeometry(1.12, 1.15, 0.34, 4, 0.12),
    crimsonVelvetMat,
  );
  chairBack.position.set(0, 0.96, -0.4);
  chairBack.rotation.x = -0.1;
  chairBack.castShadow = true;
  cornerGroup.add(chairBack);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(
      new RoundedBoxGeometry(0.24, 0.46, 0.96, 4, 0.08),
      crimsonVelvetMat,
    );
    arm.position.set(side * 0.56, 0.68, 0.02);
    cornerGroup.add(arm);

    for (const lz of [-0.38, 0.38]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.03, 0.24, 10), walnutMat);
      leg.position.set(side * 0.48, 0.12, lz);
      cornerGroup.add(leg);
    }
  }

  // Cream knitted throw pillow on the chair
  const pillow = new THREE.Mesh(
    new RoundedBoxGeometry(0.46, 0.42, 0.16, 4, 0.07),
    new THREE.MeshStandardMaterial({ color: "#f3e5c8", roughness: 0.9 }),
  );
  pillow.position.set(0.16, 0.78, -0.14);
  pillow.rotation.set(-0.22, -0.2, 0.12);
  cornerGroup.add(pillow);

  // Cozy vintage brass fireside floor lamp beside the crimson armchair
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, 0.08, 18),
    brassMat,
  );
  lampBase.position.set(-0.98, 0.04, -0.32);
  cornerGroup.add(lampBase);

  const lampPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.032, 1.62, 12),
    brassMat,
  );
  lampPole.position.set(-0.98, 0.85, -0.32);
  cornerGroup.add(lampPole);

  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.3, 0.34, 18, 1, true),
    new THREE.MeshStandardMaterial({
      color: "#f5e3be",
      emissive: "#ffbe62",
      emissiveIntensity: 0.72,
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  lampShade.position.set(-0.98, 1.66, -0.32);
  cornerGroup.add(lampShade);

  // =========================================================================
  // 6. ALL 4 PRIOR DAYS INSIDE THE GINGERBREAD HOUSE (Clickable 3D Exhibits!)
  // =========================================================================

  // -------------------------------------------------------------------------
  // EXHIBIT 1 — STOP D: MIDNIGHT DISPATCH DESK (Left Nook: X=-3.35, Z=-0.65)
  // -------------------------------------------------------------------------
  const stopDGroup = new THREE.Group();
  stopDGroup.position.set(-2.85, 0, -1.18);
  stopDGroup.rotation.y = 0.54;
  interiorGroup.add(stopDGroup);

  // Carved walnut dispatch desk
  const deskTop = new THREE.Mesh(
    createBeveledBoxGeometry(1.92, 0.11, 1.02, 0.03),
    walnutMat,
  );
  deskTop.position.set(0, 0.9, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  stopDGroup.add(deskTop);

  for (const sx of [-0.82, 0.82]) {
    for (const sz of [-0.4, 0.4]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.88, 12), walnutMat);
      leg.position.set(sx, 0.44, sz);
      leg.castShadow = true;
      stopDGroup.add(leg);
    }
  }
  const deskModesty = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.46, 0.08), walnutMat);
  deskModesty.position.set(0, 0.62, -0.38);
  stopDGroup.add(deskModesty);

  // Open Conductor's Ledger (214 merged PRs · 1,699 stale issues)
  const ledgerBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.05, 0.5),
    [walnutMat, walnutMat, new THREE.MeshStandardMaterial({ map: ledgerTex, roughness: 0.72 }), walnutMat, walnutMat, walnutMat],
  );
  ledgerBook.position.set(-0.32, 0.98, 0.12);
  ledgerBook.rotation.y = 0.14;
  stopDGroup.add(ledgerBook);

  // Miniature Brass & Slate Departure Board standing at rear of desk
  const boardFrame = new THREE.Mesh(
    createBeveledBoxGeometry(0.92, 0.46, 0.07, 0.02),
    brassMat,
  );
  boardFrame.position.set(-0.22, 1.24, -0.32);
  boardFrame.rotation.x = -0.08;
  stopDGroup.add(boardFrame);

  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.38),
    new THREE.MeshStandardMaterial({
      map: departureTex,
      emissiveMap: departureTex,
      emissive: "#ffd592",
      emissiveIntensity: 0.45,
      roughness: 0.4,
    }),
  );
  boardFace.position.set(-0.22, 1.24, -0.28);
  boardFace.rotation.x = -0.08;
  stopDGroup.add(boardFace);

  // Sculpted Brass Telegraph Key (animates tapping down when clicked!)
  const telegraphBase = new THREE.Mesh(
    createBeveledBoxGeometry(0.32, 0.055, 0.46, 0.015),
    walnutMat,
  );
  telegraphBase.position.set(0.36, 0.985, 0.16);
  stopDGroup.add(telegraphBase);

  const telegraphArmPivot = new THREE.Group();
  telegraphArmPivot.position.set(0.36, 1.05, 0.04);
  stopDGroup.add(telegraphArmPivot);

  const keyBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.028, 0.34), brassMat);
  keyBar.position.set(0, 0, 0.11);
  telegraphArmPivot.add(keyBar);

  const keyKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.048, 0.032, 16),
    new THREE.MeshStandardMaterial({ color: "#f6ebd4", roughness: 0.32 }),
  );
  keyKnob.position.set(0, 0.032, 0.25);
  telegraphArmPivot.add(keyKnob);

  // Glowing Amber Railway Signal Lantern on the right corner of the desk
  const signalLanternMat = new THREE.MeshStandardMaterial({
    color: "#ffe8a6",
    emissive: "#ffaa33",
    emissiveIntensity: 2.2,
    roughness: 0.18,
  });
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.08, 16), brassMat);
  lanternBase.position.set(0.62, 0.99, -0.18);
  stopDGroup.add(lanternBase);

  const lanternCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.26, 16),
    signalLanternMat,
  );
  lanternCore.position.set(0.62, 1.16, -0.18);
  stopDGroup.add(lanternCore);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 16), brassMat);
  lanternCap.position.set(0.62, 1.35, -0.18);
  stopDGroup.add(lanternCap);

  const lanternHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: "#ffb44d",
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lanternHalo.position.set(0.62, 1.16, -0.18);
  lanternHalo.scale.set(0.85, 0.85, 1);
  stopDGroup.add(lanternHalo);

  // Hitbox for Stop D
  const stopDHit = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 1.65, 1.25),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  stopDHit.position.set(0, 0.85, 0);
  stopDGroup.add(stopDHit);
  tagInteractive(stopDGroup, {
    kind: "exhibit",
    id: "stop-d",
    label: "Stop D · Midnight Dispatch",
  });

  // -------------------------------------------------------------------------
  // EXHIBIT 2 — STOP R: VINTAGE CATHEDRAL TUBE RADIO (Right Window Nook: X=+3.35, Z=-0.68)
  // -------------------------------------------------------------------------
  const stopRGroup = new THREE.Group();
  stopRGroup.position.set(2.85, 0, -1.18);
  stopRGroup.rotation.y = -0.56;
  interiorGroup.add(stopRGroup);

  // Piped gingerbread & walnut side table
  const sideTableTop = new THREE.Mesh(
    createBeveledBoxGeometry(1.48, 0.11, 0.92, 0.03),
    walnutMat,
  );
  sideTableTop.position.set(0, 0.86, 0);
  sideTableTop.castShadow = true;
  sideTableTop.receiveShadow = true;
  stopRGroup.add(sideTableTop);

  // Piped royal-icing lace trim around the side table edge
  stopRGroup.add(
    createPipedIcingScallop(
      new THREE.Vector3(-0.72, 0.8, 0.46),
      new THREE.Vector3(0.72, 0.8, 0.46),
      0.028,
      0.035,
      8,
      new THREE.Vector3(0, -1, 0),
      icingMat,
    ),
  );
  for (const sx of [-0.6, 0.6]) {
    for (const sz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.034, 0.84, 12), walnutMat);
      leg.position.set(sx, 0.42, sz);
      stopRGroup.add(leg);
    }
  }

  // Sculpted Arch-Topped Vintage Cathedral Tube Radio Cabinet
  const radioShape = new THREE.Shape();
  radioShape.moveTo(-0.42, 0);
  radioShape.lineTo(0.42, 0);
  radioShape.lineTo(0.42, 0.56);
  radioShape.absarc(0, 0.56, 0.42, 0, Math.PI, false);
  radioShape.closePath();

  const radioGeo = new THREE.ExtrudeGeometry(radioShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  radioGeo.translate(0, 0, -0.22);

  const radioBody = new THREE.Mesh(radioGeo, walnutMat);
  radioBody.position.set(0, 0.92, -0.02);
  radioBody.castShadow = true;
  stopRGroup.add(radioBody);

  // Brass speaker fretwork cloth & arch ribs
  const speakerCloth = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 24),
    new THREE.MeshStandardMaterial({ color: "#8c6d42", roughness: 0.88 }),
  );
  speakerCloth.position.set(0, 1.48, 0.24);
  stopRGroup.add(speakerCloth);

  const speakerRim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.022, 8, 28), brassMat);
  speakerRim.position.set(0, 1.48, 0.245);
  stopRGroup.add(speakerRim);

  for (let b = -2; b <= 2; b++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.52 - Math.abs(b) * 0.08, 0.018), brassMat);
    rib.position.set(b * 0.082, 1.48, 0.252);
    stopRGroup.add(rib);
  }

  // Warm glowing amber tuning dial + animated tuning needle!
  const radioDialMat = new THREE.MeshStandardMaterial({
    map: radioDialTex,
    emissiveMap: radioDialTex,
    emissive: "#ffb854",
    emissiveIntensity: 1.45,
    roughness: 0.22,
  });
  const radioDial = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.24), radioDialMat);
  radioDial.position.set(0, 1.14, 0.242);
  stopRGroup.add(radioDial);

  const dialBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.28, 0.02),
    brassMat,
  );
  dialBezel.position.set(0, 1.14, 0.23);
  stopRGroup.add(dialBezel);

  // Pivoting animated tuning needle
  const radioNeedlePivot = new THREE.Group();
  radioNeedlePivot.position.set(0, 1.03, 0.255);
  stopRGroup.add(radioNeedlePivot);

  const radioNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.2, 0.014),
    new THREE.MeshStandardMaterial({
      color: "#ff4433",
      emissive: "#ff4422",
      emissiveIntensity: 1.1,
    }),
  );
  radioNeedle.position.y = 0.1;
  radioNeedlePivot.add(radioNeedle);

  // Pair of knurled bakelite & brass knobs
  for (const kx of [-0.24, 0.24]) {
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.058, 0.055, 16),
      ironMat,
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, 0.99, 0.255);
    stopRGroup.add(knob);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.062, 12), brassMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(kx, 0.99, 0.258);
    stopRGroup.add(cap);
  }

  // Hitbox for Stop R
  const stopRHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.58, 1.92, 1.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  stopRHit.position.set(0, 1.02, 0);
  stopRGroup.add(stopRHit);
  tagInteractive(stopRGroup, {
    kind: "exhibit",
    id: "stop-r",
    label: "Stop R · Radio Car",
  });

  // -------------------------------------------------------------------------
  // EXHIBIT 3 — STOP O: 3D GLASS SNOW GLOBE CENTERPIECE (Center Table: X=0, Z=0.08)
  // -------------------------------------------------------------------------
  const centerTableGroup = new THREE.Group();
  centerTableGroup.position.set(0, 0, 0.08);
  interiorGroup.add(centerTableGroup);

  // Carved round gingerbread-and-walnut low coffee table
  const tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.18, 0.11, 36),
    walnutMat,
  );
  tableTop.position.y = 0.68;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  centerTableGroup.add(tableTop);

  const tableRimIcing = new THREE.Mesh(
    new THREE.TorusGeometry(1.21, 0.034, 8, 42),
    icingMat,
  );
  tableRimIcing.rotation.x = Math.PI / 2;
  tableRimIcing.position.y = 0.68;
  centerTableGroup.add(tableRimIcing);

  // Turned central pedestal & 4 curved feet
  const tablePedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.34, 0.62, 20),
    walnutMat,
  );
  tablePedestal.position.y = 0.34;
  centerTableGroup.add(tablePedestal);
  const tableFootRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.74, 0.08, 24),
    walnutMat,
  );
  tableFootRing.position.y = 0.04;
  centerTableGroup.add(tableFootRing);

  // Steaming hot cocoa mugs on a brass tray tucked beside the snow globe!
  const cocoaTray = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.29, 0.025, 24),
    brassMat,
  );
  cocoaTray.position.set(-0.78, 0.75, 0.34);
  centerTableGroup.add(cocoaTray);

  const mugMatA = new THREE.MeshStandardMaterial({ color: "#b62430", roughness: 0.26 });
  const mugMatB = new THREE.MeshStandardMaterial({ color: "#1d5c44", roughness: 0.26 });
  const cocoaMat = new THREE.MeshStandardMaterial({ color: "#3d1e10", roughness: 0.2 });
  const steamSprites: Array<{ sprite: THREE.Sprite; baseY: number; phase: number }> = [];

  for (const [mx, mz, mat, ph] of [
    [-0.86, 0.28, mugMatA, 0.0],
    [-0.68, 0.42, mugMatB, 2.3],
  ] as const) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.16, 16), mat);
    mug.position.set(mx, 0.84, mz);
    centerTableGroup.add(mug);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.013, 8, 14), mat);
    handle.position.set(mx + 0.085, 0.84, mz);
    centerTableGroup.add(handle);

    const cocoa = new THREE.Mesh(new THREE.CircleGeometry(0.078, 14), cocoaMat);
    cocoa.rotation.x = -Math.PI / 2;
    cocoa.position.set(mx, 0.912, mz);
    centerTableGroup.add(cocoa);

    // Tiny marshmallows floating on the cocoa
    for (let m = 0; m < 3; m++) {
      const mm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 8), icingMat);
      mm.position.set(mx + Math.cos(m * 2.1) * 0.032, 0.922, mz + Math.sin(m * 2.1) * 0.032);
      centerTableGroup.add(mm);
    }

    // Soft rising steam wisp
    const steam = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: snowSpriteTex,
        color: "#fff8ec",
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    steam.position.set(mx, 1.04, mz);
    steam.scale.set(0.16, 0.24, 1);
    centerTableGroup.add(steam);
    steamSprites.push({ sprite: steam, baseY: 1.02, phase: ph });
  }

  // --- THE HERO STOP O 3D GLASS SNOW GLOBE! ---
  const snowGlobePivot = new THREE.Group();
  snowGlobePivot.position.set(0.04, 0.74, -0.02);
  centerTableGroup.add(snowGlobePivot);

  // Turned antique-brass & dark-walnut pedestal base (LatheGeometry)
  const pedestalProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.62, 0.0),
    new THREE.Vector2(0.64, 0.04),
    new THREE.Vector2(0.58, 0.09),
    new THREE.Vector2(0.54, 0.2),
    new THREE.Vector2(0.58, 0.26),
    new THREE.Vector2(0.55, 0.31),
    new THREE.Vector2(0.52, 0.33),
    new THREE.Vector2(0.0, 0.33),
  ];
  const globeBase = new THREE.Mesh(new THREE.LatheGeometry(pedestalProfile, 36), walnutMat);
  globeBase.castShadow = true;
  snowGlobePivot.add(globeBase);

  // Brass collar rings around the pedestal
  const baseBrassRingLow = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.02, 10, 36), brassMat);
  baseBrassRingLow.rotation.x = Math.PI / 2;
  baseBrassRingLow.position.y = 0.05;
  snowGlobePivot.add(baseBrassRingLow);

  const baseBrassRingHigh = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.024, 10, 36), brassMat);
  baseBrassRingHigh.rotation.x = Math.PI / 2;
  baseBrassRingHigh.position.y = 0.31;
  snowGlobePivot.add(baseBrassRingHigh);

  // Curved brass nameplate reading "STOP O · GINGERBREAD JUNCTION" on the front of the base
  const plaqueGeo = new THREE.CylinderGeometry(
    0.575,
    0.59,
    0.13,
    28,
    1,
    true,
    -Math.PI * 0.28,
    Math.PI * 0.56,
  );
  const plaqueMesh = new THREE.Mesh(
    plaqueGeo,
    new THREE.MeshStandardMaterial({
      map: globePlaqueTex,
      metalness: 0.55,
      roughness: 0.32,
    }),
  );
  plaqueMesh.position.y = 0.16;
  snowGlobePivot.add(plaqueMesh);

  // Interior snow-mounded miniature diorama terrain inside the glass sphere
  const GLOBE_CENTER_Y = 0.76;
  const GLOBE_RADIUS = 0.64;

  const miniSnowBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.52, 0.09, 32),
    snowMat,
  );
  miniSnowBase.position.y = 0.36;
  snowGlobePivot.add(miniSnowBase);

  // Gentle snow mound in center of village
  const miniMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    snowMat,
  );
  miniMound.scale.set(1.25, 0.28, 1.25);
  miniMound.position.y = 0.38;
  snowGlobePivot.add(miniMound);

  // Miniature Grand Christmas Tree right at the heart of the snow globe!
  const miniTreeGroup = new THREE.Group();
  miniTreeGroup.position.set(0, 0.44, -0.02);
  snowGlobePivot.add(miniTreeGroup);

  const miniTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.036, 0.1, 8),
    walnutMat,
  );
  miniTrunk.position.y = 0.04;
  miniTreeGroup.add(miniTrunk);

  const miniTreeTiers = [
    { y: 0.15, r: 0.175, h: 0.18, seed: 1 },
    { y: 0.28, r: 0.135, h: 0.16, seed: 2 },
    { y: 0.39, r: 0.095, h: 0.14, seed: 3 },
    { y: 0.48, r: 0.056, h: 0.11, seed: 4 },
  ];
  for (const tier of miniTreeTiers) {
    const bough = new THREE.Mesh(
      createScallopedBoughGeometry(tier.r, tier.h, 8, tier.seed, 16, 4),
      pineGreenMat,
    );
    bough.position.y = tier.y;
    miniTreeGroup.add(bough);

    const mantle = new THREE.Mesh(
      createFlockedSnowMantleGeometry(tier.r * 0.94, tier.h * 0.55, 8, tier.seed, 16),
      snowMat,
    );
    mantle.position.y = tier.y + tier.h * 0.12;
    miniTreeGroup.add(mantle);
  }

  // Golden miniature star topper on the snow globe's Grand Tree
  const miniStar = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.048, 0),
    new THREE.MeshStandardMaterial({
      color: "#fff2a8",
      emissive: "#ffbe44",
      emissiveIntensity: 2.6,
      metalness: 0.4,
      roughness: 0.15,
    }),
  );
  miniStar.position.y = 0.57;
  miniTreeGroup.add(miniStar);

  // Colorful micro-lights spiraling up the miniature Grand Tree
  const microLightCols = ["#ffdf7e", "#ff5e6c", "#66e8b8", "#7ec4ff"];
  for (let l = 0; l < 18; l++) {
    const u = l / 17;
    const angle = u * Math.PI * 6.5;
    const rad = (1 - u) * 0.165 + 0.025;
    const col = microLightCols[l % microLightCols.length];
    const mBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 6, 6),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 2.4,
      }),
    );
    mBulb.position.set(Math.cos(angle) * rad, 0.11 + u * 0.41, Math.sin(angle) * rad);
    miniTreeGroup.add(mBulb);
  }

  // 3 Miniature Sculpted Gingerbread Village Cottages inside the snow globe (Bakery, Clocktower, Lodge)
  function addMiniCottage(
    x: number,
    z: number,
    rotY: number,
    w: number,
    h: number,
    d: number,
    hasTower = false,
  ) {
    const cGrp = new THREE.Group();
    cGrp.position.set(x, 0.405, z);
    cGrp.rotation.y = rotY;
    snowGlobePivot.add(cGrp);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), gingerbreadMat);
    body.position.y = h / 2;
    cGrp.add(body);

    // Steep snow-frosted roof
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.84, h * 0.85, 4),
      snowMat,
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h + h * 0.4;
    cGrp.add(roof);

    // Warm glowing micro-windows
    for (const wx of [-w * 0.24, w * 0.24]) {
      const mw = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.22, h * 0.34), warmWindowMat);
      mw.position.set(wx, h * 0.52, d / 2 + 0.004);
      cGrp.add(mw);
    }

    if (hasTower) {
      const spire = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, h * 0.95, d * 0.52), gingerbreadDarkMat);
      spire.position.set(0, h + h * 0.32, 0);
      cGrp.add(spire);
      const clock = new THREE.Mesh(new THREE.CircleGeometry(w * 0.16, 12), lanternGlobeMat);
      clock.position.set(0, h + h * 0.45, d * 0.27);
      cGrp.add(clock);
      const spireCap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.42, h * 0.65, 4), snowMat);
      spireCap.rotation.y = Math.PI / 4;
      spireCap.position.set(0, h + h * 1.1, 0);
      cGrp.add(spireCap);
    }
  }

  addMiniCottage(-0.22, -0.17, 0.55, 0.15, 0.12, 0.12, false); // Mini Gingerbread Bakery
  addMiniCottage(0.22, -0.15, -0.5, 0.13, 0.14, 0.12, true);   // Mini Clocktower Station
  addMiniCottage(0.02, 0.21, 0.12, 0.14, 0.11, 0.11, false);   // Mini Alpine Lodge facing viewer

  // Circular Miniature Railway Track Loop inside the snow globe
  const MINI_TRACK_R = 0.415;
  const trackOuter = new THREE.Mesh(
    new THREE.TorusGeometry(MINI_TRACK_R + 0.016, 0.006, 6, 48),
    brassMat,
  );
  trackOuter.rotation.x = Math.PI / 2;
  trackOuter.position.y = 0.415;
  snowGlobePivot.add(trackOuter);

  const trackInner = new THREE.Mesh(
    new THREE.TorusGeometry(MINI_TRACK_R - 0.016, 0.006, 6, 48),
    brassMat,
  );
  trackInner.rotation.x = Math.PI / 2;
  trackInner.position.y = 0.415;
  snowGlobePivot.add(trackInner);

  for (let tie = 0; tie < 28; tie++) {
    const a = (tie / 28) * Math.PI * 2;
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.007, 0.014), walnutMat);
    sleeper.position.set(Math.cos(a) * MINI_TRACK_R, 0.41, Math.sin(a) * MINI_TRACK_R);
    sleeper.rotation.y = -a;
    snowGlobePivot.add(sleeper);
  }

  // Tiny Animated Steam Locomotive + Passenger Coach circling continuously inside the Snow Globe!
  const miniTrainPivot = new THREE.Group();
  miniTrainPivot.position.y = 0.42;
  snowGlobePivot.add(miniTrainPivot);

  const miniLoco = new THREE.Group();
  miniLoco.position.set(MINI_TRACK_R, 0, 0);
  miniTrainPivot.add(miniLoco);

  // Locomotive boiler, cab, funnel & warm golden headlamp
  const boiler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.095, 12),
    crimsonVelvetMat,
  );
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.042, 0.015);
  miniLoco.add(boiler);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.064, 0.054), pineGreenMat);
  cab.position.set(0, 0.054, -0.044);
  miniLoco.add(cab);

  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, 0.036, 8), brassMat);
  funnel.position.set(0, 0.078, 0.042);
  miniLoco.add(funnel);

  const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), lanternGlobeMat);
  headlamp.position.set(0, 0.046, 0.066);
  miniLoco.add(headlamp);

  // Trailing illuminated holiday passenger coach
  const miniCoach = new THREE.Group();
  const coachAngle = -0.34;
  miniCoach.position.set(
    Math.cos(coachAngle) * MINI_TRACK_R,
    0,
    Math.sin(coachAngle) * MINI_TRACK_R,
  );
  miniCoach.rotation.y = -coachAngle;
  miniTrainPivot.add(miniCoach);

  const coachBody = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.056, 0.105), crimsonVelvetMat);
  coachBody.position.y = 0.048;
  miniCoach.add(coachBody);
  const coachRoof = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.014, 0.112), snowMat);
  coachRoof.position.y = 0.08;
  miniCoach.add(coachRoof);
  for (const side of [-1, 1]) {
    const cw = new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.022), warmWindowMat);
    cw.rotation.y = side * (Math.PI / 2);
    cw.position.set(side * 0.028, 0.052, 0);
    miniCoach.add(cw);
  }

  // Swirling 3D Snow Particles strictly inside the Snow Globe Glass Dome!
  const GLOBE_SNOW_COUNT = 260;
  const globeSnowPos = new Float32Array(GLOBE_SNOW_COUNT * 3);
  const globeSnowData: Array<{
    angle: number;
    radius: number;
    y: number;
    speed: number;
    swirlSpeed: number;
    phase: number;
  }> = [];

  for (let i = 0; i < GLOBE_SNOW_COUNT; i++) {
    // Sample uniformly within inner sphere of radius 0.56 centered at y = GLOBE_CENTER_Y
    const u = Math.random();
    const yRel = -0.3 + Math.random() * 0.84; // from just above diorama floor to dome apex
    const maxR = Math.sqrt(Math.max(0.01, 0.57 * 0.57 - yRel * yRel));
    const r = Math.sqrt(u) * maxR * 0.94;
    const angle = Math.random() * Math.PI * 2;
    const y = GLOBE_CENTER_Y + yRel;

    globeSnowPos[i * 3] = Math.cos(angle) * r;
    globeSnowPos[i * 3 + 1] = y;
    globeSnowPos[i * 3 + 2] = Math.sin(angle) * r;
    globeSnowData.push({
      angle,
      radius: r,
      y,
      speed: 0.08 + Math.random() * 0.14,
      swirlSpeed: (0.45 + Math.random() * 0.9) * (i % 2 === 0 ? 1 : -1),
      phase: Math.random() * Math.PI * 2,
    });
  }

  const globeSnowGeo = new THREE.BufferGeometry();
  globeSnowGeo.setAttribute("position", new THREE.BufferAttribute(globeSnowPos, 3));
  const globeSnowMat = new THREE.PointsMaterial({
    map: snowSpriteTex,
    color: "#ffffff",
    size: 0.042,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const globeSnowPoints = new THREE.Points(globeSnowGeo, globeSnowMat);
  snowGlobePivot.add(globeSnowPoints);

  // Crystal-Clear Physical Glass Dome (high specular clearcoat + inner Fresnel rim, keeping swirling snow 100% visible!)
  const glassDomeMat = new THREE.MeshPhysicalMaterial({
    color: "#c8e4ff",
    transparent: true,
    opacity: 0.14,
    roughness: 0.03,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    ior: 1.52,
    envMapIntensity: 2.1,
    depthWrite: false,
  });
  const glassDome = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE_RADIUS, 48, 36),
    glassDomeMat,
  );
  glassDome.position.y = GLOBE_CENTER_Y;
  glassDome.renderOrder = 4;
  snowGlobePivot.add(glassDome);

  // Subtle crystal rim glint ring to emphasize the spherical glass silhouette
  const glassGlint = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE_RADIUS * 0.992, 32, 24),
    new THREE.MeshBasicMaterial({
      color: "#d8f0ff",
      transparent: true,
      opacity: 0.07,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  glassGlint.position.y = GLOBE_CENTER_Y;
  snowGlobePivot.add(glassGlint);

  // Subtle specular highlight crescent arc on upper-left of dome
  const specularHighlight = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: snowSpriteTex,
      color: "#ffffff",
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  specularHighlight.position.set(-0.26, GLOBE_CENTER_Y + 0.34, 0.44);
  specularHighlight.scale.set(0.28, 0.16, 1);
  snowGlobePivot.add(specularHighlight);

  // Hitbox for Stop O Snow Globe
  const stopOHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.76, 1.55, 16),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  stopOHit.position.y = 0.72;
  snowGlobePivot.add(stopOHit);
  tagInteractive(snowGlobePivot, {
    kind: "exhibit",
    id: "stop-o",
    label: "Stop O · Gingerbread Junction Snow Globe",
  });

  // -------------------------------------------------------------------------
  // EXHIBIT 4 — STOP I: WAX-SEALED HEARTHSIDE PARCEL (Right-Back: X=+2.42, Z=-2.82)
  // -------------------------------------------------------------------------
  const stopIGroup = new THREE.Group();
  stopIGroup.position.set(2.42, 0, -2.82);
  stopIGroup.rotation.y = -0.38;
  interiorGroup.add(stopIGroup);

  // Low timber hearthside gift bench / freight crate
  const giftBench = new THREE.Mesh(
    createBeveledBoxGeometry(1.48, 0.46, 1.04, 0.03),
    walnutMat,
  );
  giftBench.position.y = 0.23;
  giftBench.castShadow = true;
  giftBench.receiveShadow = true;
  stopIGroup.add(giftBench);

  // Hero kraft-wrapped parcel with crimson velvet ribbon, bow, gold-rimmed wax seal & BAY 05 label
  const heroParcelPivot = new THREE.Group();
  heroParcelPivot.position.set(0, 0.46, 0);
  stopIGroup.add(heroParcelPivot);

  const parcelBox = new THREE.Mesh(
    new RoundedBoxGeometry(0.98, 0.56, 0.78, 4, 0.03),
    new THREE.MeshStandardMaterial({
      map: kraftTex,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );
  parcelBox.position.y = 0.28;
  parcelBox.castShadow = true;
  heroParcelPivot.add(parcelBox);

  // Sculpted crimson velvet ribbon straps around all 4 sides
  const ribbonA = new THREE.Mesh(new THREE.BoxGeometry(1.01, 0.585, 0.13), crimsonVelvetMat);
  ribbonA.position.y = 0.28;
  heroParcelPivot.add(ribbonA);
  const ribbonB = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.585, 0.81), crimsonVelvetMat);
  ribbonB.position.y = 0.28;
  heroParcelPivot.add(ribbonB);

  const parcelBow = createSatinRibbonBow(1.45, crimsonVelvetMat);
  parcelBow.position.set(0, 0.58, 0);
  heroParcelPivot.add(parcelBow);

  // Gold-rimmed crimson wax seal right on the top-front corner
  const waxSealRim = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.028, 22), brassMat);
  waxSealRim.position.set(0.24, 0.575, 0.18);
  heroParcelPivot.add(waxSealRim);
  const waxSealCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.098, 0.036, 22),
    new THREE.MeshStandardMaterial({
      color: "#a81828",
      emissive: "#4f0810",
      emissiveIntensity: 0.4,
      roughness: 0.34,
      metalness: 0.15,
    }),
  );
  waxSealCore.position.set(0.24, 0.578, 0.18);
  heroParcelPivot.add(waxSealCore);

  // Stamped parchment shipping label ("BAY 05 · OMARCHY #16481") on front face & top
  const labelMat = new THREE.MeshStandardMaterial({
    map: parcelLabelTex,
    roughness: 0.72,
  });
  const frontLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), labelMat);
  frontLabel.position.set(0, 0.28, 0.412);
  heroParcelPivot.add(frontLabel);

  const topLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24), labelMat);
  topLabel.rotation.x = -Math.PI / 2;
  topLabel.rotation.z = -0.14;
  topLabel.position.set(-0.22, 0.566, 0.16);
  heroParcelPivot.add(topLabel);

  // Two smaller festive wrapped gifts stacked beside the hero parcel
  const sideGiftA = createSculptedWrappedGift([0.38, 0.32, 0.34], 0x1e5a42, 0xd8a852);
  sideGiftA.position.set(0.86, 0.0, 0.22);
  sideGiftA.rotation.y = 0.32;
  stopIGroup.add(sideGiftA);

  const sideGiftB = createSculptedWrappedGift([0.32, 0.24, 0.32], 0x9b222e, 0xf2e4c4);
  sideGiftB.position.set(-0.84, 0.0, 0.32);
  sideGiftB.rotation.y = -0.26;
  stopIGroup.add(sideGiftB);

  // Celebratory golden sparkles bursting from the wax seal on click
  const SEAL_SPARK_COUNT = 28;
  const sealSparkMeshes: Array<{
    sprite: THREE.Sprite;
    vel: THREE.Vector3;
    age: number;
    life: number;
    active: boolean;
  }> = [];
  for (let i = 0; i < SEAL_SPARK_COUNT; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: i % 2 === 0 ? "#ffe28a" : "#ffae42",
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sp.scale.set(0.14, 0.14, 1);
    sp.visible = false;
    heroParcelPivot.add(sp);
    sealSparkMeshes.push({
      sprite: sp,
      vel: new THREE.Vector3(),
      age: 0,
      life: 1,
      active: false,
    });
  }

  // Hitbox for Stop I
  const stopIHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 1.38, 1.25),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  stopIHit.position.set(0, 0.68, 0);
  stopIGroup.add(stopIHit);
  tagInteractive(stopIGroup, {
    kind: "exhibit",
    id: "stop-i",
    label: "Stop I · Last Parcel (Omarchy #16481)",
  });

  // =========================================================================
  // 7. OUTDOOR FALLING 3D SNOW & CHIMNEY SMOKE PUFFS
  // =========================================================================
  const OUTDOOR_SNOW_COUNT = 520;
  const outdoorSnowPos = new Float32Array(OUTDOOR_SNOW_COUNT * 3);
  const outdoorSnowVel: Array<{ vy: number; vx: number; phase: number }> = [];

  for (let i = 0; i < OUTDOOR_SNOW_COUNT; i++) {
    let sx = (Math.random() - 0.5) * 34;
    let sz = (Math.random() - 0.5) * 30 + 3;
    // Keep outdoor snow outside the cottage footprint so snow never falls through the cozy ceiling!
    if (Math.abs(sx) < 6.0 && Math.abs(sz) < 5.0) {
      sx = sx < 0 ? -6.2 - Math.random() * 8 : 6.2 + Math.random() * 8;
    }
    outdoorSnowPos[i * 3] = sx;
    outdoorSnowPos[i * 3 + 1] = Math.random() * 14 + 0.2;
    outdoorSnowPos[i * 3 + 2] = sz;
    outdoorSnowVel.push({
      vy: 0.75 + Math.random() * 0.85,
      vx: (Math.random() - 0.5) * 0.4,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const outdoorSnowGeo = new THREE.BufferGeometry();
  outdoorSnowGeo.setAttribute("position", new THREE.BufferAttribute(outdoorSnowPos, 3));
  const outdoorSnowPoints = new THREE.Points(
    outdoorSnowGeo,
    new THREE.PointsMaterial({
      map: snowSpriteTex,
      color: "#f2f8ff",
      size: 0.22,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(outdoorSnowPoints);

  // Softly curling chimney smoke puffs rising from the gingerbread chimney
  const smokePuffs: Array<{
    sprite: THREE.Sprite;
    age: number;
    life: number;
    driftX: number;
    driftZ: number;
  }> = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: snowSpriteTex,
        color: "#e6eef8",
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    sp.position.copy(chimneyTop);
    scene.add(sp);
    smokePuffs.push({
      sprite: sp,
      age: (i / 12) * 5.2,
      life: 5.2,
      driftX: 0.35 + (i % 3) * 0.12,
      driftZ: -0.18 + (i % 2) * 0.14,
    });
  }

  // =========================================================================
  // 8. INTERACTION, CAMERA FLY-THROUGH & MICRO-ANIMATION STATE
  // =========================================================================
  let mode: SceneMode = "exterior";
  let reducedMotion = callbacks.initialReducedMotion;
  let hoveredTag: InteractiveTag | null = null;
  let doorHoverGlow = 0;

  // Door swing state
  let doorAngle = 0;
  let targetDoorAngle = 0;

  // Camera transition state using real wall-clock timing so transitions finish crisply on every device
  interface CameraFlight {
    startMs: number;
    duration: number;
    posCurve: THREE.CatmullRomCurve3;
    targetCurve: THREE.CatmullRomCurve3;
    onComplete?: () => void;
  }
  let activeFlight: CameraFlight | null = null;

  // Exhibit micro-interaction timers
  let globeShakeTimer = 0;
  let globeSwirlEnergy = 0;
  let telegraphTimer = 0;
  let radioSweepTimer = 0;
  let radioNeedleAngle = -0.35;
  let radioNeedleTarget = -0.35;
  let parcelBounceTimer = 0;

  function applyOrbitBounds(indoors: boolean) {
    if (indoors) {
      controls.minDistance = 1.15;
      controls.maxDistance = 5.6;
      controls.minPolarAngle = 0.42;
      controls.maxPolarAngle = Math.PI * 0.56;
    } else {
      controls.minDistance = 7.5;
      controls.maxDistance = 28.0;
      controls.minPolarAngle = 0.32;
      controls.maxPolarAngle = Math.PI * 0.485;
    }
  }

  function setMode(next: SceneMode) {
    if (mode === next) return;
    mode = next;
    callbacks.onModeChange?.(next);
  }

  function triggerSealSparkles() {
    parcelBounceTimer = 0.85;
    for (const sp of sealSparkMeshes) {
      sp.active = true;
      sp.age = 0;
      sp.life = 0.75 + Math.random() * 0.55;
      sp.sprite.visible = true;
      sp.sprite.position.set(0.24, 0.62, 0.18);
      const a = Math.random() * Math.PI * 2;
      const spd = 0.45 + Math.random() * 0.95;
      sp.vel.set(Math.cos(a) * spd, 1.05 + Math.random() * 1.1, Math.sin(a) * spd);
    }
    callbacks.onParcelSparkle?.();
  }

  function triggerSnowGlobeShake() {
    globeShakeTimer = 1.45;
    globeSwirlEnergy = 1.0;
    callbacks.onSnowGlobeShake?.();
  }

  function triggerTelegraph() {
    telegraphTimer = 1.1;
    callbacks.onTelegraphTap?.();
  }

  function triggerRadioSweep() {
    radioSweepTimer = 1.3;
    radioNeedleTarget = radioNeedleTarget > 0 ? -0.52 : 0.54;
    callbacks.onRadioSweep?.();
  }

  function triggerExhibitEffect(id: "stop-d" | "stop-r" | "stop-o" | "stop-i") {
    if (id === "stop-d") triggerTelegraph();
    else if (id === "stop-r") triggerRadioSweep();
    else if (id === "stop-o") triggerSnowGlobeShake();
    else if (id === "stop-i") triggerSealSparkles();
  }

  function enterHouse() {
    if (mode === "interior" || mode === "entering") return;
    callbacks.onDoorTransition?.(true);
    callbacks.onExhibitSelect?.(null);

    if (reducedMotion) {
      doorAngle = 0;
      targetDoorAngle = 0;
      camera.position.copy(INTERIOR_PRESETS.overview.pos);
      controls.target.copy(INTERIOR_PRESETS.overview.target);
      applyOrbitBounds(true);
      controls.update();
      setMode("interior");
      return;
    }

    setMode("entering");
    targetDoorAngle = -1.84; // Swing smoothly inward ~105 deg!

    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const endPos = INTERIOR_PRESETS.overview.pos.clone();
    const endTarget = INTERIOR_PRESETS.overview.target.clone();

    // Smooth curve right up the porch, through the open front doorway, into the cozy parlor
    const posCurve = new THREE.CatmullRomCurve3([
      startPos,
      new THREE.Vector3(startPos.x * 0.25, 2.05, 8.2),
      new THREE.Vector3(0.0, 1.88, 5.25),
      new THREE.Vector3(0.0, 2.12, 4.15),
      endPos,
    ]);
    const targetCurve = new THREE.CatmullRomCurve3([
      startTarget,
      new THREE.Vector3(0.0, 1.75, 2.8),
      new THREE.Vector3(0.0, 1.52, -0.4),
      endTarget,
    ]);

    activeFlight = {
      startMs: performance.now(),
      duration: 1.9,
      posCurve,
      targetCurve,
      onComplete: () => {
        targetDoorAngle = 0; // Gently close the cozy door behind you
        applyOrbitBounds(true);
        setMode("interior");
      },
    };
  }

  function stepOutside() {
    if (mode === "exterior" || mode === "exiting") return;
    callbacks.onDoorTransition?.(false);
    callbacks.onExhibitSelect?.(null);

    if (reducedMotion) {
      doorAngle = 0;
      targetDoorAngle = 0;
      camera.position.copy(EXTERIOR_CAMERA.pos);
      controls.target.copy(EXTERIOR_CAMERA.target);
      applyOrbitBounds(false);
      controls.update();
      setMode("exterior");
      return;
    }

    setMode("exiting");
    targetDoorAngle = -1.84;

    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const posCurve = new THREE.CatmullRomCurve3([
      startPos,
      new THREE.Vector3(0.0, 2.0, 3.9),
      new THREE.Vector3(0.0, 1.92, 5.6),
      new THREE.Vector3(0.0, 2.45, 9.6),
      EXTERIOR_CAMERA.pos.clone(),
    ]);
    const targetCurve = new THREE.CatmullRomCurve3([
      startTarget,
      new THREE.Vector3(0.0, 1.8, 4.4),
      EXTERIOR_CAMERA.target.clone(),
    ]);

    activeFlight = {
      startMs: performance.now(),
      duration: 1.8,
      posCurve,
      targetCurve,
      onComplete: () => {
        targetDoorAngle = 0;
        applyOrbitBounds(false);
        setMode("exterior");
      },
    };
  }

  function focusExhibit(id: ExhibitId) {
    if (mode === "exterior" || mode === "exiting") {
      enterHouse();
      return;
    }
    const preset = INTERIOR_PRESETS[id];
    if (!preset) return;

    if (mode === "entering") {
      targetDoorAngle = 0;
      applyOrbitBounds(true);
      setMode("interior");
    }

    callbacks.onExhibitSelect?.(id === "overview" ? null : id);

    if (reducedMotion) {
      activeFlight = null;
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      controls.update();
      return;
    }

    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const midPos = startPos.clone().lerp(preset.pos, 0.5);
    midPos.y = Math.max(midPos.y, 1.78);

    activeFlight = {
      startMs: performance.now(),
      duration: 0.9,
      posCurve: new THREE.CatmullRomCurve3([startPos, midPos, preset.pos.clone()]),
      targetCurve: new THREE.CatmullRomCurve3([
        startTarget,
        startTarget.clone().lerp(preset.target, 0.5),
        preset.target.clone(),
      ]),
    };
  }

  // Pointer raycasting for clicking the door, 4 prior stop exhibits, and 4 brand ornaments
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos: { x: number; y: number } | null = null;

  const interactiveRoots: THREE.Object3D[] = [
    doorPivot,
    stopDGroup,
    stopRGroup,
    snowGlobePivot,
    stopIGroup,
    ...ornamentSwayList.map((o) => o.group),
  ];

  function pickInteractive(clientX: number, clientY: number): InteractiveTag | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const targets = mode === "exterior" ? [doorPivot] : interactiveRoots;
    const hits = raycaster.intersectObjects(targets, true);
    for (const hit of hits) {
      const tag = findInteractiveTag(hit.object);
      if (tag) return tag;
    }
    return null;
  }

  const onPointerMove = (e: PointerEvent) => {
    if (mode === "entering" || mode === "exiting") return;
    const tag = pickInteractive(e.clientX, e.clientY);
    const prevLabel = hoveredTag?.label ?? null;
    const nextLabel = tag?.label ?? null;
    hoveredTag = tag;
    canvas.style.cursor = tag ? "pointer" : "grab";
    if (prevLabel !== nextLabel) {
      callbacks.onHoverChange?.(nextLabel);
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!pointerDownPos) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    if (dist > 8) return; // User was dragging OrbitControls

    const tag = pickInteractive(e.clientX, e.clientY);
    if (!tag) return;

    if (tag.kind === "door") {
      if (mode === "exterior") enterHouse();
      else if (mode === "interior") stepOutside();
    } else if (tag.kind === "exhibit") {
      focusExhibit(tag.id);
      triggerExhibitEffect(tag.id);
    } else if (tag.kind === "ornament") {
      const item = ornamentSwayList[tag.index];
      if (item) item.spinBoost = 6.2;
      callbacks.onOrnamentClick?.(tag.brand);
    }
  };

  const onOrbitStart = () => {
    if (activeFlight && (mode === "exterior" || mode === "interior")) {
      activeFlight = null;
      callbacks.onUserOrbit?.();
    }
  };

  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  controls.addEventListener("start", onOrbitStart);

  // Resize handling
  const handleResize = () => {
    const w = Math.max(1, canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, canvas.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  };
  window.addEventListener("resize", handleResize);

  // =========================================================================
  // 9. ANIMATION LOOP + SYNCHRONOUS CRISP FIRST FRAME
  // =========================================================================
  let rafId = 0;
  let disposed = false;
  let lastNow = performance.now();
  let elapsed = 0;

  function stepAnimation(dt: number) {
    elapsed += dt;
    const motionScale = reducedMotion ? 0.0 : 1.0;

    // 1. Door swing interpolation & hover emissive highlight
    const doorLerp = 1 - Math.exp(-dt * 4.8);
    doorAngle += (targetDoorAngle - doorAngle) * doorLerp;
    doorPivot.rotation.y = doorAngle;

    const hoverTarget = hoveredTag?.kind === "door" ? 1 : 0;
    doorHoverGlow += (hoverTarget - doorHoverGlow) * (1 - Math.exp(-dt * 8));
    doorPanelMat.emissive.setHex(0xffa438);
    doorPanelMat.emissiveIntensity = doorHoverGlow * 0.24;
    doorTrimMat.emissiveIntensity = doorHoverGlow * 0.55;
    thresholdGlowMat.emissiveIntensity = 0.95 + doorHoverGlow * 0.85 + Math.sin(elapsed * 2.4) * 0.16;
    doorwaySpillLight.intensity = 1.1 + Math.abs(doorAngle) * 1.45 + doorHoverGlow * 0.65;

    // 2. Active camera flight (door entry / exit / exhibit focus) using real wall-clock elapsed time
    if (activeFlight) {
      const flightSec = (performance.now() - activeFlight.startMs) / 1000;
      const u = clamp(flightSec / activeFlight.duration, 0, 1);
      const eased = easeInOutCubic(u);
      camera.position.copy(activeFlight.posCurve.getPoint(eased));
      controls.target.copy(activeFlight.targetCurve.getPoint(eased));
      if (u >= 1) {
        const done = activeFlight.onComplete;
        activeFlight = null;
        done?.();
      }
    }

    controls.update();

    // Clamp interior camera strictly inside the gingerbread room bounds so dragging never clips behind walls!
    if (mode === "interior" && !activeFlight) {
      camera.position.x = clamp(camera.position.x, -4.75, 4.75);
      camera.position.y = clamp(camera.position.y, 0.72, 3.85);
      camera.position.z = clamp(camera.position.z, -3.45, 4.26);
      controls.target.x = clamp(controls.target.x, -3.9, 3.9);
      controls.target.y = clamp(controls.target.y, 0.45, 3.3);
      controls.target.z = clamp(controls.target.z, -3.7, 2.2);
    }

    // 3. Fireplace flicker, flames & rising embers
    const flicker =
      Math.sin(elapsed * 9.3) * 0.35 +
      Math.sin(elapsed * 16.7) * 0.22 +
      Math.cos(elapsed * 5.1) * 0.25;
    hearthLight.intensity = 4.6 + flicker * 0.8 * motionScale;
    coalBedMat.emissiveIntensity = 2.0 + flicker * 0.35 * motionScale;

    for (const fl of hearthFlames) {
      const wave = Math.sin(elapsed * 7.5 + fl.phase) * motionScale;
      const wave2 = Math.cos(elapsed * 12.2 + fl.phase * 1.7) * motionScale;
      fl.sprite.scale.set(
        fl.baseSX * (1 + wave2 * 0.11),
        fl.baseSY * (1 + wave * 0.16),
        1,
      );
      fl.sprite.position.x = fl.baseX + wave2 * 0.045;
      fl.sprite.position.y = fl.baseY + wave * 0.04;
    }

    if (motionScale > 0) {
      const ePos = emberGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        const s = emberSeeds[i];
        let ey = ePos.getY(i) + s.speed * dt;
        let ex = ePos.getX(i) + Math.sin(elapsed * 3.1 + s.phase) * 0.12 * dt + s.drift * 0.12 * dt;
        if (ey > 1.85) {
          ey = 0.28 + Math.random() * 0.2;
          ex = (Math.random() - 0.5) * 0.72;
        }
        ePos.setXYZ(i, ex, ey, ePos.getZ(i));
      }
      ePos.needsUpdate = true;
    }

    // 4. Twinkling fairy lights & hanging brand ornaments gentle sway
    for (const b of fairyBulbs) {
      b.mat.emissiveIntensity =
        b.base + Math.sin(elapsed * 2.6 + b.phase) * 0.42 * motionScale;
    }

    for (const item of ornamentSwayList) {
      item.group.rotation.z = Math.sin(elapsed * 1.15 + item.phase) * 0.045 * motionScale;
      if (item.spinBoost > 0.01) {
        item.group.rotation.y += item.spinBoost * dt;
        item.spinBoost *= Math.exp(-dt * 2.4);
      } else {
        item.group.rotation.y = Math.sin(elapsed * 0.75 + item.phase) * 0.22 * motionScale;
      }
    }

    // 5. Stop O Snow Globe: circling miniature train, swirling internal snow & shake oscillation!
    if (motionScale > 0) {
      miniTrainPivot.rotation.y -= dt * 0.58;
      miniStar.rotation.y += dt * 0.9;
    }

    if (globeShakeTimer > 0) {
      globeShakeTimer = Math.max(0, globeShakeTimer - dt);
      const decay = globeShakeTimer / 1.45;
      const osc = Math.sin(elapsed * 28) * decay * 0.16 * motionScale;
      snowGlobePivot.rotation.z = osc;
      snowGlobePivot.rotation.x = Math.cos(elapsed * 22) * decay * 0.07 * motionScale;
      snowGlobePivot.position.y = 0.74 + Math.abs(osc) * 0.16;
    } else {
      snowGlobePivot.rotation.z *= 0.85;
      snowGlobePivot.rotation.x *= 0.85;
      snowGlobePivot.position.y = 0.74;
    }

    globeSwirlEnergy = Math.max(0, globeSwirlEnergy - dt * 0.28);
    globeSnowMat.size = 0.042 + globeSwirlEnergy * 0.022;

    if (motionScale > 0) {
      const gsp = globeSnowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < GLOBE_SNOW_COUNT; i++) {
        const d = globeSnowData[i];
        // Swirl angularly and drift down (or lift upward vigorously when shaken!)
        d.angle += d.swirlSpeed * (0.45 + globeSwirlEnergy * 3.8) * dt;
        if (globeSwirlEnergy > 0.28) {
          d.y += (0.28 + Math.sin(elapsed * 4 + d.phase) * 0.22) * globeSwirlEnergy * dt;
        } else {
          d.y -= d.speed * dt;
        }
        // Keep strictly inside the spherical glass dome volume!
        const minY = GLOBE_CENTER_Y - 0.31;
        const maxY = GLOBE_CENTER_Y + 0.54;
        if (d.y < minY) d.y = maxY - Math.random() * 0.14;
        if (d.y > maxY) d.y = minY + Math.random() * 0.2;

        const yRel = d.y - GLOBE_CENTER_Y;
        const maxR = Math.sqrt(Math.max(0.015, 0.575 * 0.575 - yRel * yRel)) * 0.94;
        const r = Math.min(d.radius, maxR);
        gsp.setXYZ(i, Math.cos(d.angle) * r, d.y, Math.sin(d.angle) * r);
      }
      gsp.needsUpdate = true;
    }

    // 6. Stop D Telegraph tap & glowing signal lantern pulse
    if (telegraphTimer > 0) {
      telegraphTimer = Math.max(0, telegraphTimer - dt);
      const tap = Math.max(0, Math.sin((1.1 - telegraphTimer) * 24));
      telegraphArmPivot.rotation.x = tap * 0.18;
      signalLanternMat.emissiveIntensity = 2.2 + tap * 2.4;
      lanternHalo.scale.setScalar(0.85 + tap * 0.45);
    } else {
      telegraphArmPivot.rotation.x *= 0.85;
      signalLanternMat.emissiveIntensity = 2.0 + Math.sin(elapsed * 2.2) * 0.25 * motionScale;
      lanternHalo.scale.setScalar(0.85);
    }

    // 7. Stop R Vintage Cathedral Tube Radio dial needle sweep
    if (radioSweepTimer > 0) {
      radioSweepTimer = Math.max(0, radioSweepTimer - dt);
      radioDialMat.emissiveIntensity = 1.45 + Math.sin(radioSweepTimer * 8) * 0.35;
    } else {
      radioDialMat.emissiveIntensity = 1.38 + Math.sin(elapsed * 1.8) * 0.12 * motionScale;
    }
    radioNeedleAngle += (radioNeedleTarget - radioNeedleAngle) * (1 - Math.exp(-dt * 4.5));
    radioNeedlePivot.rotation.z = radioNeedleAngle + Math.sin(elapsed * 0.9) * 0.04 * motionScale;

    // 8. Stop I Hearthside Parcel gentle hop & golden wax-seal sparkles
    if (parcelBounceTimer > 0) {
      parcelBounceTimer = Math.max(0, parcelBounceTimer - dt);
      const u = 1 - parcelBounceTimer / 0.85;
      heroParcelPivot.position.y = 0.46 + Math.sin(u * Math.PI) * 0.11 * motionScale;
      heroParcelPivot.rotation.z = Math.sin(u * Math.PI * 3) * 0.045 * (1 - u) * motionScale;
    } else {
      heroParcelPivot.position.y = 0.46;
      heroParcelPivot.rotation.z = 0;
    }

    for (const sp of sealSparkMeshes) {
      if (!sp.active) continue;
      sp.age += dt;
      if (sp.age >= sp.life) {
        sp.active = false;
        sp.sprite.visible = false;
        continue;
      }
      const t = sp.age / sp.life;
      sp.sprite.position.addScaledVector(sp.vel, dt);
      sp.vel.y -= 2.1 * dt;
      (sp.sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.95;
      sp.sprite.scale.setScalar(0.14 * (1 - t * 0.45));
    }

    // 9. Hot cocoa steam wisps
    for (const st of steamSprites) {
      const cycle = ((elapsed * 0.42 + st.phase) % 1) * motionScale;
      st.sprite.position.y = st.baseY + cycle * 0.34;
      (st.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(cycle * Math.PI) * 0.34;
    }

    // 10. Outdoor falling snow & curling chimney smoke puffs & aurora shimmer
    if (motionScale > 0) {
      const osp = outdoorSnowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < OUTDOOR_SNOW_COUNT; i++) {
        const v = outdoorSnowVel[i];
        let y = osp.getY(i) - v.vy * dt;
        let x = osp.getX(i) + (v.vx + Math.sin(elapsed * 0.8 + v.phase) * 0.25) * dt;
        let z = osp.getZ(i);
        if (y < 0.05) {
          y = 13.8 + Math.random() * 1.5;
          x = (Math.random() - 0.5) * 34;
          z = (Math.random() - 0.5) * 30 + 3;
          if (Math.abs(x) < 6.0 && Math.abs(z) < 5.0) {
            x = x < 0 ? -6.2 - Math.random() * 8 : 6.2 + Math.random() * 8;
          }
        }
        osp.setXYZ(i, x, y, z);
      }
      osp.needsUpdate = true;

      for (const puff of smokePuffs) {
        puff.age = (puff.age + dt) % puff.life;
        const u = puff.age / puff.life;
        puff.sprite.position.set(
          chimneyTop.x + puff.driftX * u * 3.8 + Math.sin(elapsed + u * 5) * 0.22,
          chimneyTop.y + u * 4.4,
          chimneyTop.z + puff.driftZ * u * 3.2,
        );
        const s = 0.48 + u * 1.45;
        puff.sprite.scale.set(s, s, 1);
        (puff.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(u * Math.PI) * 0.32;
      }

      auroraRibbons.forEach((r, idx) => {
        r.position.x = (idx === 0 ? -4 : 8) + Math.sin(elapsed * 0.25 + idx) * 2.2;
      });
    }
  }

  // Render crisp full-DPR first frame synchronously before scheduling loop
  stepAnimation(0.016);
  composer.render();

  const animate = (now: number) => {
    if (disposed) return;
    rafId = window.requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    stepAnimation(dt);
    composer.render();
  };
  rafId = window.requestAnimationFrame(animate);

  return {
    enterHouse,
    stepOutside,
    focusExhibit,
    shakeSnowGlobe: triggerSnowGlobeShake,
    triggerExhibitEffect,
    setReducedMotion: (reduced: boolean) => {
      reducedMotion = reduced;
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      controls.removeEventListener("start", onOrbitStart);
      controls.dispose();

      // Dispose all geometries and materials cleanly
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => {
            if (!disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        } else if (mat && !disposedMats.has(mat)) {
          disposedMats.add(mat);
          mat.dispose();
        }
      });

      extraTextures.forEach((t) => t.dispose());
      villageTex.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
