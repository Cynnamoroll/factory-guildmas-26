import * as THREE from "three";

// ============================================================================
// Deterministic pseudo-random & fBm noise helpers for organic sculpting
// ============================================================================
export function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function smoothNoise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2(x: number, y: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise2(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

export function ridgedFbm2(x: number, y: number, octaves = 5): number {
  let value = 0;
  let amp = 0.55;
  let freq = 1;
  let weight = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(smoothNoise2(x * freq, y * freq) * 2 - 1);
    n = n * n * weight;
    weight = Math.min(1, Math.max(0.25, n * 1.4));
    value += n * amp;
    freq *= 2.1;
    amp *= 0.48;
  }
  return value;
}

// ============================================================================
// Procedural PBR Canvas Textures (Color + Bump) — No Flat Plastic Surfaces
// ============================================================================
export interface PBRTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  return tex;
}

export function createPlankedWoodTextures(
  baseRgb: [number, number, number],
  plankCount = 16,
  frostTop = true
): PBRTexturePair {
  const w = 512;
  const h = 256;
  const colCanvas = document.createElement("canvas");
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && bCtx) {
    const pw = w / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const px = i * pw;
      const shade = 0.84 + hash2(i, 3.1) * 0.3;
      const r = Math.min(255, Math.round(baseRgb[0] * shade));
      const g = Math.min(255, Math.round(baseRgb[1] * shade));
      const b = Math.min(255, Math.round(baseRgb[2] * shade));

      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(px, 0, pw, h);

      const bVal = Math.round(165 + hash2(i, 7.7) * 38);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(px, 0, pw, h);

      // Subtle vertical wood grain streaks
      for (let s = 0; s < 10; s++) {
        const gx = px + hash2(i * 11 + s, 1.3) * (pw - 2);
        const alpha = 0.06 + hash2(s, i) * 0.1;
        cCtx.fillStyle = s % 2 === 0 ? `rgba(18,10,6,${alpha})` : `rgba(210,175,140,${alpha * 0.6})`;
        cCtx.fillRect(gx, 0, 1.5, h);
        bCtx.fillStyle = s % 2 === 0 ? "rgba(110,110,110,0.22)" : "rgba(220,220,220,0.18)";
        bCtx.fillRect(gx, 0, 1.4, h);
      }

      // Beveled plank seam shadow
      cCtx.fillStyle = "rgba(12,7,5,0.72)";
      cCtx.fillRect(px, 0, 2.2, h);
      cCtx.fillStyle = "rgba(255,230,200,0.11)";
      cCtx.fillRect(px + 2.2, 0, 1.4, h);

      bCtx.fillStyle = "rgb(28,28,28)";
      bCtx.fillRect(px, 0, 2.5, h);
      bCtx.fillStyle = "rgb(235,235,235)";
      bCtx.fillRect(px + 2.5, 0, 1.5, h);

      // Iron bolt/nail heads along top, mid, and bottom rails
      for (const ny of [22, h / 2, h - 22]) {
        cCtx.fillStyle = "rgba(20,16,14,0.65)";
        cCtx.beginPath();
        cCtx.arc(px + pw * 0.5, ny, 2.1, 0, Math.PI * 2);
        cCtx.fill();

        bCtx.fillStyle = "rgb(245,245,245)";
        bCtx.beginPath();
        bCtx.arc(px + pw * 0.5, ny, 2.2, 0, Math.PI * 2);
        bCtx.fill();
      }
    }

    // Subtle hoarfrost & lower road-grime weathering
    if (frostTop) {
      const frostGrad = cCtx.createLinearGradient(0, 0, 0, 48);
      frostGrad.addColorStop(0, "rgba(224,238,245,0.42)");
      frostGrad.addColorStop(0.55, "rgba(210,228,238,0.12)");
      frostGrad.addColorStop(1, "rgba(210,228,238,0)");
      cCtx.fillStyle = frostGrad;
      cCtx.fillRect(0, 0, w, 48);
    }
    const grimeGrad = cCtx.createLinearGradient(0, h - 42, 0, h);
    grimeGrad.addColorStop(0, "rgba(12,10,8,0)");
    grimeGrad.addColorStop(1, "rgba(12,10,8,0.42)");
    cCtx.fillStyle = grimeGrad;
    cCtx.fillRect(0, h - 42, w, 42);
  }

  return {
    map: finalizeTexture(colCanvas, 1, 1, true),
    bumpMap: finalizeTexture(bumpCanvas, 1, 1, false),
  };
}

export function createDressedStoneTextures(repeatX = 3, repeatY = 2): PBRTexturePair {
  const w = 512;
  const h = 512;
  const colCanvas = document.createElement("canvas");
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && bCtx) {
    cCtx.fillStyle = "#243036";
    cCtx.fillRect(0, 0, w, h);
    bCtx.fillStyle = "rgb(25,25,25)";
    bCtx.fillRect(0, 0, w, h);

    const rows = 8;
    const cols = 4;
    const rh = h / rows;
    const cw = w / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + offset;
        const by = r * rh;
        const seed = hash2(c + 10, r * 3.7);
        const cr = Math.round(64 + seed * 32);
        const cg = Math.round(78 + seed * 32);
        const cb = Math.round(86 + seed * 30);

        const pad = 3.5;
        cCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
        cCtx.fillRect(bx + pad, by + pad, cw - pad * 2, rh - pad * 2);

        // Chiseled granite bevel highlight on top & left
        cCtx.fillStyle = "rgba(220,235,244,0.16)";
        cCtx.fillRect(bx + pad, by + pad, cw - pad * 2, 3);
        cCtx.fillStyle = "rgba(12,18,22,0.28)";
        cCtx.fillRect(bx + pad, by + rh - pad - 3, cw - pad * 2, 3);

        // Stone mineral speckles
        for (let k = 0; k < 22; k++) {
          const sx = bx + pad + hash2(k + c * 7, r * 13) * (cw - pad * 2);
          const sy = by + pad + hash2(k * 3, r * 19 + c) * (rh - pad * 2);
          cCtx.fillStyle = k % 2 === 0 ? "rgba(220,234,240,0.12)" : "rgba(16,24,28,0.18)";
          cCtx.fillRect(sx, sy, 3, 2);
        }

        // Bump block elevation
        const bv = Math.round(165 + seed * 55);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(bx + pad + 2, by + pad + 2, cw - (pad + 2) * 2, rh - (pad + 2) * 2);
      }
      // Subtle frost line along horizontal mortar ledges
      cCtx.fillStyle = "rgba(215,232,240,0.14)";
      cCtx.fillRect(0, r * rh, w, 2);
    }
  }

  return {
    map: finalizeTexture(colCanvas, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bumpCanvas, repeatX, repeatY, false),
  };
}

export function createBrickTextures(repeatX = 2.4, repeatY = 1.8): PBRTexturePair {
  const w = 512;
  const h = 512;
  const colCanvas = document.createElement("canvas");
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && bCtx) {
    cCtx.fillStyle = "#5b554e";
    cCtx.fillRect(0, 0, w, h);
    bCtx.fillStyle = "rgb(35,35,35)";
    bCtx.fillRect(0, 0, w, h);

    const rows = 16;
    const cols = 8;
    const rh = h / rows;
    const cw = w / cols;

    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + off;
        const by = r * rh;
        const s = hash2(c * 4.1 + 3, r * 2.9);
        const rr = Math.round(92 + s * 44);
        const gg = Math.round(42 + s * 22);
        const bb = Math.round(38 + s * 16);

        cCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
        cCtx.fillRect(bx + 2.5, by + 2.5, cw - 5, rh - 5);

        const bv = Math.round(170 + s * 55);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(bx + 3, by + 3, cw - 6, rh - 6);
      }
    }
  }

  return {
    map: finalizeTexture(colCanvas, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bumpCanvas, repeatX, repeatY, false),
  };
}

export function createClapboardTextures(
  baseRgb: [number, number, number] = [62, 42, 31],
  repeatX = 2,
  repeatY = 1.6
): PBRTexturePair {
  const w = 256;
  const h = 256;
  const colCanvas = document.createElement("canvas");
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && bCtx) {
    const slats = 10;
    const sh = h / slats;
    for (let i = 0; i < slats; i++) {
      const y = i * sh;
      const grad = cCtx.createLinearGradient(0, y, 0, y + sh);
      const t = 0.9 + hash2(i, 4.2) * 0.18;
      grad.addColorStop(
        0,
        `rgb(${Math.round(baseRgb[0] * t * 1.15)},${Math.round(baseRgb[1] * t * 1.15)},${Math.round(baseRgb[2] * t * 1.15)})`
      );
      grad.addColorStop(
        0.82,
        `rgb(${Math.round(baseRgb[0] * t * 0.88)},${Math.round(baseRgb[1] * t * 0.88)},${Math.round(baseRgb[2] * t * 0.88)})`
      );
      grad.addColorStop(1, "rgb(20,12,8)");
      cCtx.fillStyle = grad;
      cCtx.fillRect(0, y, w, sh);

      const bGrad = bCtx.createLinearGradient(0, y, 0, y + sh);
      bGrad.addColorStop(0, "rgb(145,145,145)");
      bGrad.addColorStop(0.85, "rgb(235,235,235)");
      bGrad.addColorStop(1, "rgb(25,25,25)");
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(0, y, w, sh);
    }
  }

  return {
    map: finalizeTexture(colCanvas, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bumpCanvas, repeatX, repeatY, false),
  };
}

export function createSnowBumpTexture(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = fbm2(x * 0.045, y * 0.045, 3);
        const sparkle = hash2(x * 1.7, y * 1.9) > 0.985 ? 0.3 : 0;
        const v = Math.min(255, Math.round((n * 0.72 + sparkle + 0.14) * 255));
        const idx = (y * size + x) * 4;
        img.data[idx] = v;
        img.data[idx + 1] = v;
        img.data[idx + 2] = v;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  return finalizeTexture(canvas, repeatX, repeatY, false);
}

// ============================================================================
// Sculpted Pillowy Overhanging Snow Blanket + Hanging Icicles (NO Flat Slabs!)
// ============================================================================
export function createDrapedSnowBlanket(
  width: number,
  depth: number,
  archRise: number,
  thickness: number,
  seed: number,
  snowMat: THREE.Material,
  icicleMat?: THREE.Material,
  withIcicles = true
): THREE.Group {
  const group = new THREE.Group();

  // Build a smoothly rounded, pillowy snow drift with drooping overhanging eaves
  const segX = 28;
  const segZ = 14;
  const geo = new THREE.BoxGeometry(width, thickness, depth, segX, 3, segZ);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = x / (width * 0.5); // -1..1
    const nz = z / (depth * 0.5); // -1..1

    // Curved railway roof arch along Z
    const roofArch = archRise * (1 - nz * nz);

    // Organic wind-sculpted pillow drift billows
    const pillow =
      (fbm2(x * 0.95 + seed * 3.7, z * 1.1 + seed * 1.9, 3) - 0.35) * thickness * 1.25;

    // Softly rounded edges + gentle gravity overhang droop along eaves (zero corner pinching)
    const edgeX = THREE.MathUtils.smoothstep(Math.abs(nx), 0.72, 1.0);
    const edgeZ = THREE.MathUtils.smoothstep(Math.abs(nz), 0.68, 1.0);
    const edgeFactor = Math.min(1, Math.hypot(edgeX, edgeZ));
    const droop = -edgeFactor * edgeFactor * (thickness * 0.58 + archRise * 0.16);

    // Smoothly pillow the top surface while keeping bottom clean above roof
    const isTop = y > 0;
    const roundPinch = isTop
      ? (1 - edgeFactor * edgeFactor * 0.62) * y
      : y * (1 - edgeFactor * 0.22);

    // Subtle wavy scalloped eave edge along the long side (fade to 0 at corners)
    const endCalm = 1 - edgeX;
    const edgeWave =
      (Math.sin(x * 3.0 + seed * 2.1) * 0.026 + Math.cos(x * 5.4 - seed) * 0.014) * endCalm;

    const finalZ = z + Math.sign(nz) * edgeZ * edgeWave;
    const finalY = roofArch + roundPinch + (isTop ? pillow * (1 - edgeFactor * 0.45) : pillow * 0.18) + droop;

    pos.setXYZ(i, x, finalY, finalZ);
  }
  geo.computeVertexNormals();

  const snowMesh = new THREE.Mesh(geo, snowMat);
  snowMesh.castShadow = true;
  snowMesh.receiveShadow = true;
  group.add(snowMesh);

  // Translucent faceted hanging icicles along the snow eaves
  if (withIcicles && icicleMat) {
    const icicleCount = Math.max(5, Math.floor(width * 3.2));
    for (const side of [-1, 1]) {
      for (let k = 0; k < icicleCount; k++) {
        const u = (k + 0.5) / icicleCount;
        const ix = -width * 0.45 + u * width * 0.9 + (hash2(k, side + seed) - 0.5) * 0.1;
        if (hash2(k * 2.3 + seed, side * 5.1) < 0.34) continue;
        const len = 0.12 + hash2(k + seed * 3, side * 2.7) * 0.22;
        const rad = 0.018 + len * 0.08;
        const icicle = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 5), icicleMat);
        icicle.rotation.x = Math.PI;
        icicle.position.set(ix, -thickness * 0.42 - len * 0.48, side * (depth * 0.48));
        group.add(icicle);
      }
    }
  }

  return group;
}

// ============================================================================
// Spoked Railway Wheel & 4-Wheel Bogie Truck + Brass Coupler
// ============================================================================
export function createSpokedWheel(
  radius: number,
  tireMat: THREE.Material,
  spokeMat: THREE.Material,
  spokeCount = 8
): THREE.Group {
  const wheel = new THREE.Group();

  // Outer flanged rim
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.9, radius * 0.14, 10, 22),
    tireMat
  );
  wheel.add(rim);

  // Inner flange lip
  const flange = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.01, radius * 0.055, 8, 20),
    tireMat
  );
  flange.position.z = -radius * 0.14;
  wheel.add(flange);

  // Central axle hub
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.24, radius * 0.26, radius * 0.32, 12),
    spokeMat
  );
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);

  // Radial forged spokes
  const spokeGeo = new THREE.CylinderGeometry(radius * 0.048, radius * 0.055, radius * 1.66, 6);
  for (let i = 0; i < spokeCount / 2; i++) {
    const spoke = new THREE.Mesh(spokeGeo, spokeMat);
    spoke.rotation.z = (i / (spokeCount / 2)) * Math.PI;
    wheel.add(spoke);
  }

  return wheel;
}

export function createBogieTruck(
  wheelRadius: number,
  ironMat: THREE.Material,
  spokeMat: THREE.Material,
  gauge = 1.24
): THREE.Group {
  const bogie = new THREE.Group();
  const halfG = gauge * 0.5;
  const wheelBase = 0.72;

  for (const ax of [-wheelBase * 0.5, wheelBase * 0.5]) {
    // Steel axle
    const axle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, gauge + 0.16, 8),
      ironMat
    );
    axle.rotation.x = Math.PI / 2;
    axle.position.set(ax, wheelRadius, 0);
    bogie.add(axle);

    for (const side of [-1, 1]) {
      const wheel = createSpokedWheel(wheelRadius, ironMat, spokeMat, 8);
      wheel.position.set(ax, wheelRadius, side * halfG);
      if (side < 0) wheel.rotation.y = Math.PI;
      bogie.add(wheel);

      // Journal axle box
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.1), ironMat);
      box.position.set(ax, wheelRadius, side * (halfG + 0.1));
      bogie.add(box);
    }
  }

  // Twin side arch-bar truck frames + leaf spring bolster
  for (const side of [-1, 1]) {
    const sideFrame = new THREE.Mesh(
      new THREE.BoxGeometry(wheelBase + 0.34, 0.1, 0.07),
      ironMat
    );
    sideFrame.position.set(0, wheelRadius + 0.06, side * (halfG + 0.09));
    bogie.add(sideFrame);

    // Leaf spring pack
    const spring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8),
      spokeMat
    );
    spring.position.set(0, wheelRadius + 0.04, side * (halfG + 0.09));
    bogie.add(spring);
  }

  // Center bolster beam
  const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, gauge + 0.18), ironMat);
  bolster.position.set(0, wheelRadius + 0.14, 0);
  bogie.add(bolster);

  return bogie;
}

// ============================================================================
// Museum-Grade Vintage Wooden Railway Boxcar (Waiting Siding Hero!)
// ============================================================================
export interface BoxcarMaterials {
  woodMat: THREE.Material;
  doorWoodMat: THREE.Material;
  trimWoodMat: THREE.Material;
  ironMat: THREE.Material;
  brassMat: THREE.Material;
  snowMat: THREE.Material;
  icicleMat: THREE.Material;
  amberLampMat: THREE.Material;
}

export function createVintageWoodenBoxcar(
  seed: number,
  mats: BoxcarMaterials,
  lanternSide: "left" | "right" | "none" = "none"
): THREE.Group {
  const car = new THREE.Group();
  const len = 3.24;
  const bodyH = 1.38;
  const bodyW = 1.42;
  const floorY = 0.56;

  // 1. Detailed underframe: steel center sill, side sills, truss rods, bogies & couplers
  const centerSill = new THREE.Mesh(new THREE.BoxGeometry(len + 0.16, 0.14, 0.36), mats.ironMat);
  centerSill.position.y = floorY - 0.06;
  car.add(centerSill);

  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.08, bodyW + 0.06), mats.trimWoodMat);
  deckBase.position.y = floorY;
  deckBase.castShadow = true;
  car.add(deckBase);

  // Two detailed 4-wheel spoked bogie trucks
  for (const bx of [-0.98, 0.98]) {
    const bogie = createBogieTruck(0.21, mats.ironMat, mats.brassMat, 1.18);
    bogie.position.set(bx, 0, 0);
    car.add(bogie);
  }

  // Underframe queen-post truss rods & brake cylinder
  const brakeTank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 10), mats.ironMat);
  brakeTank.rotation.z = Math.PI / 2;
  brakeTank.position.set(0, floorY - 0.2, 0.25);
  car.add(brakeTank);

  // Cast-iron end buffers & knuckle couplers
  for (const ex of [-1, 1]) {
    const couplerShank = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.12), mats.ironMat);
    couplerShank.position.set(ex * (len * 0.5 + 0.14), floorY - 0.07, 0);
    car.add(couplerShank);
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.18), mats.ironMat);
    knuckle.position.set(ex * (len * 0.5 + 0.27), floorY - 0.07, 0.02);
    car.add(knuckle);

    for (const bz of [-0.46, 0.46]) {
      const bufStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 8), mats.ironMat);
      bufStem.rotation.z = Math.PI / 2;
      bufStem.position.set(ex * (len * 0.5 + 0.08), floorY - 0.05, bz);
      car.add(bufStem);
      const bufHead = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 10), mats.ironMat);
      bufHead.rotation.z = Math.PI / 2;
      bufHead.position.set(ex * (len * 0.5 + 0.16), floorY - 0.05, bz);
      car.add(bufHead);
    }
  }

  // 2. Planked Wooden Boxcar Body with recessed side bays & Howe-truss external bracing
  const coreBody = new THREE.Mesh(new THREE.BoxGeometry(len, bodyH, bodyW), mats.woodMat);
  coreBody.position.y = floorY + bodyH * 0.5 + 0.02;
  coreBody.castShadow = true;
  coreBody.receiveShadow = true;
  car.add(coreBody);

  // Top eave fascia rails & bottom belt rails on both sides
  for (const sz of [-1, 1]) {
    const topFascia = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.11, 0.06), mats.trimWoodMat);
    topFascia.position.set(0, floorY + bodyH, sz * (bodyW * 0.5 + 0.015));
    car.add(topFascia);

    const botFascia = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.09, 0.06), mats.trimWoodMat);
    botFascia.position.set(0, floorY + 0.08, sz * (bodyW * 0.5 + 0.015));
    car.add(botFascia);

    // Vertical framing posts (corners + door jambs + intermediate bays)
    for (const px of [-len * 0.5 + 0.04, -1.06, -0.58, 0.58, 1.06, len * 0.5 - 0.04]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.075, bodyH + 0.02, 0.065), mats.trimWoodMat);
      post.position.set(px, floorY + bodyH * 0.5 + 0.02, sz * (bodyW * 0.5 + 0.015));
      car.add(post);
    }

    // Diagonal Howe-truss wooden braces on left and right side bays
    const diagLen = Math.hypot(0.48, bodyH - 0.18);
    const diagAngle = Math.atan2(bodyH - 0.18, 0.48);
    const baySpecs: Array<[number, number]> = [
      [-1.32, 1],
      [-0.82, -1],
      [0.82, 1],
      [1.32, -1],
    ];
    for (const [bx, dir] of baySpecs) {
      const diag = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.055, 0.045), mats.trimWoodMat);
      diag.position.set(bx, floorY + bodyH * 0.5 + 0.02, sz * (bodyW * 0.5 + 0.018));
      diag.rotation.z = dir * diagAngle;
      car.add(diag);
    }

    // Recessed framed sliding freight door + iron overhead rail + rollers + latch
    const doorOffset = (hash2(seed, sz + 4) - 0.5) * 0.16; // slightly ajar character
    const doorGroup = new THREE.Group();
    doorGroup.position.set(doorOffset, floorY + bodyH * 0.5, sz * (bodyW * 0.5 + 0.036));

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.06, bodyH - 0.16, 0.045), mats.doorWoodMat);
    doorGroup.add(doorPanel);

    // Perimeter door frame & X-bracing bars
    const hRailGeo = new THREE.BoxGeometry(1.08, 0.07, 0.06);
    for (const dy of [-(bodyH * 0.5 - 0.12), 0, bodyH * 0.5 - 0.12]) {
      const bar = new THREE.Mesh(hRailGeo, mats.trimWoodMat);
      bar.position.y = dy;
      doorGroup.add(bar);
    }
    for (const dx of [-0.51, 0.51]) {
      const stile = new THREE.Mesh(new THREE.BoxGeometry(0.07, bodyH - 0.14, 0.06), mats.trimWoodMat);
      stile.position.x = dx;
      doorGroup.add(stile);
    }
    // Iron rollers & brass door handle/hasp
    for (const rx of [-0.36, 0.36]) {
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.05), mats.ironMat);
      hanger.position.set(rx, bodyH * 0.5 - 0.05, sz * 0.02);
      doorGroup.add(hanger);
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 10), mats.brassMat);
      roller.rotation.x = Math.PI / 2;
      roller.position.set(rx, bodyH * 0.5 + 0.04, sz * 0.025);
      doorGroup.add(roller);
    }
    const hasp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.04), mats.brassMat);
    hasp.position.set(0.4, -0.08, sz * 0.035);
    doorGroup.add(hasp);

    car.add(doorGroup);

    // Iron overhead Z-bar slide rail spanning across the side
    const slideTrack = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.045, 0.05), mats.ironMat);
    slideTrack.position.set(0, floorY + bodyH - 0.04, sz * (bodyW * 0.5 + 0.065));
    car.add(slideTrack);
  }

  // 3. True Curved Arched Boxcar Roof (`ExtrudeGeometry`) + Iron Roof-Walk Catwalk
  const roofArchRise = 0.24;
  const roofHalfW = bodyW * 0.5 + 0.08;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-roofHalfW, 0);
  roofShape.quadraticCurveTo(0, roofArchRise * 1.9, roofHalfW, 0);
  roofShape.lineTo(roofHalfW, -0.05);
  roofShape.quadraticCurveTo(0, roofArchRise * 1.9 - 0.06, -roofHalfW, -0.05);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: len + 0.14,
    bevelEnabled: false,
    curveSegments: 16,
  });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-(len + 0.14) * 0.5, floorY + bodyH + 0.04, 0);
  const roofMesh = new THREE.Mesh(roofGeo, mats.ironMat);
  roofMesh.castShadow = true;
  car.add(roofMesh);

  // Wooden slatted roof-walk catwalk on iron brackets
  const catwalkY = floorY + bodyH + roofArchRise + 0.08;
  for (const cz of [-0.14, 0, 0.14]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.03, 0.095), mats.trimWoodMat);
    plank.position.set(0, catwalkY, cz);
    car.add(plank);
  }

  // 4. Softly Sculpted Curved Overhanging Snow Pillow + Hanging Icicles (NO Flat Slab!)
  const snowPillow = createDrapedSnowBlanket(
    len + 0.24,
    bodyW + 0.26,
    roofArchRise * 0.92,
    0.19,
    seed * 4.3,
    mats.snowMat,
    mats.icicleMat,
    true
  );
  snowPillow.position.y = floorY + bodyH + 0.14;
  car.add(snowPillow);

  // 5. Brass End Ladders + Grab Irons + Brake Wheel
  for (const ex of [-1, 1]) {
    const ladderX = ex * (len * 0.5 + 0.045);
    const ladderZ = ex > 0 ? 0.42 : -0.42;
    for (const lz of [-0.14, 0.14]) {
      const stile = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, bodyH + 0.18, 6), mats.brassMat);
      stile.position.set(ladderX, floorY + bodyH * 0.5 + 0.08, ladderZ + lz);
      car.add(stile);
    }
    for (let r = 0; r < 6; r++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.29, 6), mats.brassMat);
      rung.rotation.x = Math.PI / 2;
      rung.position.set(ladderX, floorY + 0.18 + r * 0.23, ladderZ);
      car.add(rung);
    }
  }
  // Vertical hand-brake staff & spoked brass brake wheel on one end
  const brakeStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, bodyH + 0.52, 6), mats.ironMat);
  brakeStaff.position.set(len * 0.5 + 0.08, floorY + bodyH * 0.5 + 0.25, -0.35);
  car.add(brakeStaff);
  const brakeWheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 16), mats.brassMat);
  brakeWheel.rotation.x = Math.PI / 2;
  brakeWheel.position.set(len * 0.5 + 0.08, floorY + bodyH + 0.5, -0.35);
  car.add(brakeWheel);

  // 6. Sculpted Miniature Brass Marker Lantern on end cars
  if (lanternSide !== "none") {
    const lx = lanternSide === "left" ? -(len * 0.5 + 0.11) : len * 0.5 + 0.11;
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(lx, floorY + 0.92, bodyW * 0.42);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), mats.ironMat);
    bracket.position.x = lanternSide === "left" ? 0.06 : -0.06;
    lanternGroup.add(bracket);
    const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.2, 10), mats.brassMat);
    lanternGroup.add(lampBody);
    const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 10), mats.ironMat);
    lampCap.position.y = 0.14;
    lanternGroup.add(lampCap);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), mats.amberLampMat);
    lens.position.set(lanternSide === "left" ? -0.04 : 0.04, 0, 0.04);
    lanternGroup.add(lens);
    car.add(lanternGroup);
  }

  return car;
}

// ============================================================================
// Organic Ruffled Snow-Laden Alpine Spruce (NO Smooth 8-Sided Cones!)
// ============================================================================
export function createRuffledSnowSpruce(
  scale: number,
  seed: number,
  trunkMat: THREE.Material,
  pineMat: THREE.Material,
  snowMat: THREE.Material
): THREE.Group {
  const tree = new THREE.Group();

  // Slightly tapered organic trunk with root flare
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, 1.3, 10), trunkMat);
  trunk.position.y = 0.62;
  trunk.castShadow = true;
  tree.add(trunk);

  const tiers = 5;
  const radialSegs = 26;
  const heightSegs = 4;

  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const radius = 1.38 - t * 0.86;
    const height = 1.52 - t * 0.42;
    const y = 1.05 + i * 0.82;
    const lobes = 7 + (i % 3);
    const phase = seed * 1.7 + i * 2.13;

    // Sculpt drooping scalloped evergreen boughs
    const boughGeo = new THREE.ConeGeometry(radius, height, radialSegs, heightSegs, true);
    const pos = boughGeo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v);
      const vy = pos.getY(v);
      const vz = pos.getZ(v);
      const r = Math.hypot(vx, vz);
      if (r < 0.001) continue;

      const angle = Math.atan2(vz, vx);
      // 0 at tip, 1 at skirt rim
      const downFrac = Math.min(1, Math.max(0, (height * 0.5 - vy) / height));
      // Scalloped radiating pine fronds + fine sub-twigs
      const frondWave =
        Math.sin(angle * lobes + phase) * 0.19 +
        Math.cos(angle * (lobes * 2 - 1) - phase * 0.7) * 0.075 +
        (hash2(Math.round(angle * 8) + seed, i * 5) - 0.5) * 0.06;

      const scaleR = 1 + frondWave * Math.pow(downFrac, 0.85);
      // Natural snow-weighted branch droop near outer tips
      const droopY =
        -Math.pow(downFrac, 1.55) * (0.24 + Math.max(0, frondWave) * 0.55) * (1 - t * 0.35);

      pos.setXYZ(v, vx * scaleR, vy + droopY, vz * scaleR);
    }
    boughGeo.computeVertexNormals();

    const boughMesh = new THREE.Mesh(boughGeo, pineMat);
    boughMesh.position.y = y;
    boughMesh.castShadow = true;
    boughMesh.receiveShadow = true;
    tree.add(boughMesh);

    // Matching ruffled uneven snow-laden bough mantle clinging to upper fronds
    const snowH = height * 0.56;
    const snowGeo = new THREE.ConeGeometry(radius * 0.86, snowH, radialSegs, 3, true);
    const sPos = snowGeo.attributes.position;
    for (let v = 0; v < sPos.count; v++) {
      const vx = sPos.getX(v);
      const vy = sPos.getY(v);
      const vz = sPos.getZ(v);
      const r = Math.hypot(vx, vz);
      if (r < 0.001) continue;
      const angle = Math.atan2(vz, vx);
      const downFrac = Math.min(1, Math.max(0, (snowH * 0.5 - vy) / snowH));
      const frondWave =
        Math.sin(angle * lobes + phase) * 0.21 +
        Math.cos(angle * (lobes * 2 - 1) - phase * 0.7) * 0.08;
      const scaleR = 1 + frondWave * Math.pow(downFrac, 0.85);
      const droopY = -Math.pow(downFrac, 1.4) * (0.16 + Math.max(0, frondWave) * 0.32);
      sPos.setXYZ(v, vx * scaleR, vy + droopY, vz * scaleR);
    }
    snowGeo.computeVertexNormals();

    const snowCap = new THREE.Mesh(snowGeo, snowMat);
    snowCap.position.y = y + height * 0.24;
    snowCap.receiveShadow = true;
    tree.add(snowCap);
  }

  // Slight organic tilt so no two forest trees look copy-pasted
  tree.rotation.z = (hash2(seed, 9.1) - 0.5) * 0.06;
  tree.rotation.x = (hash2(seed, 4.4) - 0.5) * 0.05;
  tree.scale.setScalar(scale);
  return tree;
}

// ============================================================================
// Sculpted Multi-Ridge fBm Alpine Mountain Amphitheater (NO Pyramid Cones!)
// ============================================================================
export function createAlpineMountainRange(snowBump: THREE.Texture): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(165, 62, 132, 48);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cragColor = new THREE.Color(0x162b38);
  const slateColor = new THREE.Color(0x274354);
  const snowShadowColor = new THREE.Color(0x98bac9);
  const snowBrightColor = new THREE.Color(0xe3f1f6);

  // First pass: sculpt jagged multi-ridge fBm alpine peaks along the horizon
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i); // -31..+31 in local space

    // Smoothly taper front edge (z -> +31) and outer ends down into the snow valley
    const zNorm = (31 - z) / 62; // 0 at front edge, 1 at far back
    const frontFade = THREE.MathUtils.smoothstep(zNorm, 0.04, 0.42);
    const backFade = 1 - THREE.MathUtils.smoothstep(zNorm, 0.82, 1.0) * 0.45;
    const xEnvelope = 1 - Math.pow(Math.abs(x) / 92, 2.4);

    // Major sculptural alpine peaks arranged asymmetrically across the backdrop
    const ridge1 = ridgedFbm2(x * 0.036 + 2.4, z * 0.042 + 1.1, 5);
    const ridge2 = ridgedFbm2(x * 0.078 - 1.7, z * 0.07 + 3.8, 4);
    const massifWave =
      0.55 +
      0.45 * Math.sin(x * 0.068 + 0.6) * Math.cos(z * 0.055) +
      0.32 * Math.sin(x * 0.13 - 1.1);

    // Subtle valley pass in center-right so the full moon & aurora stay framed cleanly
    const moonPass = 1 - 0.28 * Math.exp(-Math.pow((x - 16) / 14, 2));

    const h =
      Math.max(0, (ridge1 * 24 + ridge2 * 6.5) * massifWave * moonPass) *
      frontFade *
      backFade *
      Math.max(0.15, xEnvelope);

    // Curve the range gently into a sweeping alpine amphitheater embracing the yard
    const curveZ = z + Math.pow(x / 52, 2) * 14;
    pos.setXYZ(i, x, h - 0.8, curveZ);
  }

  geo.computeVertexNormals();
  const norm = geo.attributes.normal;

  // Second pass: realistic elevation + slope-based glacial snow vs dark granite rock
  const tmpCol = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = norm.getY(i); // 1 = flat, 0 = sheer cliff

    // Snow clings to flatter slopes & upper ridges; sheer cliffs expose dark alpine granite
    const elevFactor = THREE.MathUtils.smoothstep(y, 2.2, 15.5);
    const slopeSnow = THREE.MathUtils.smoothstep(ny, 0.56, 0.84);
    const snowMask = THREE.MathUtils.clamp(slopeSnow * 0.78 + elevFactor * 0.48, 0, 1);

    if (snowMask < 0.42) {
      tmpCol.lerpColors(cragColor, slateColor, snowMask / 0.42);
    } else {
      const s = (snowMask - 0.42) / 0.58;
      tmpCol.lerpColors(snowShadowColor, snowBrightColor, THREE.MathUtils.smoothstep(s, 0.1, 0.95));
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.04,
    bumpMap: snowBump,
    bumpScale: 0.08,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, -48);
  mesh.receiveShadow = true;
  return mesh;
}

// ============================================================================
// Sculpted Velvet Christmas Ribbon Bow + Pinecones (Gantry & Wreath Polish)
// ============================================================================
export function createVelvetRibbonBow(
  ribbonMat: THREE.Material,
  goldMat: THREE.Material,
  scale = 1
): THREE.Group {
  const bow = new THREE.Group();

  // Left & right pinched velvet loops
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 10, 18), ribbonMat);
    loop.scale.set(1.35, 0.78, 0.55);
    loop.position.set(side * 0.14, 0.04, 0);
    loop.rotation.z = side * -0.25;
    loop.rotation.y = side * 0.22;
    bow.add(loop);

    // Flowing curved ribbon tail
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(0.08, -0.02);
    tailShape.lineTo(0.11, -0.34);
    tailShape.lineTo(0.05, -0.27);
    tailShape.lineTo(0.0, -0.36);
    tailShape.closePath();
    const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.018, bevelEnabled: false });
    const tail = new THREE.Mesh(tailGeo, ribbonMat);
    tail.position.set(side * 0.02, -0.02, -0.01);
    tail.rotation.z = side * 0.24;
    if (side < 0) tail.scale.x = -1;
    bow.add(tail);
  }

  // Center velvet knot + tiny gold holiday bell
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), ribbonMat);
  knot.scale.set(1.1, 0.9, 0.8);
  bow.add(knot);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), goldMat);
  bell.position.set(0, -0.09, 0.04);
  bow.add(bell);

  bow.scale.setScalar(scale);
  return bow;
}

export function createPinecone(mat: THREE.Material, scale = 1): THREE.Group {
  const cone = new THREE.Group();
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = 0.065 * Math.sin(t * Math.PI * 0.82 + 0.35);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r, 0.055, 7), mat);
    ring.position.y = -i * 0.042;
    ring.rotation.y = i * 0.55;
    cone.add(ring);
  }
  cone.scale.setScalar(scale);
  return cone;
}

// ============================================================================
// Turned LatheGeometry Finial / Smokestack / Chimney Pot Helpers
// ============================================================================
export function createVictorianSmokestack(
  ironMat: THREE.Material,
  brassMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.15, 0.08),
    new THREE.Vector2(0.125, 0.22),
    new THREE.Vector2(0.14, 0.52),
    new THREE.Vector2(0.24, 0.72),
    new THREE.Vector2(0.26, 0.78),
    new THREE.Vector2(0.20, 0.84),
    new THREE.Vector2(0.16, 0.80),
  ];
  const stackMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), ironMat);
  stackMesh.castShadow = true;
  g.add(stackMesh);

  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.032, 10, 22), brassMat);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.y = 0.78;
  g.add(crownRing);

  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.025, 8, 18), brassMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 0.06;
  g.add(collarRing);

  return g;
}

export function createTurnedFinial(brassMat: THREE.Material, height = 1.0): THREE.Mesh {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.14, 0.0),
    new THREE.Vector2(0.09, 0.1),
    new THREE.Vector2(0.12, 0.22),
    new THREE.Vector2(0.055, 0.34),
    new THREE.Vector2(0.045, 0.62),
    new THREE.Vector2(0.11, 0.74),
    new THREE.Vector2(0.04, 0.84),
    new THREE.Vector2(0.015, 1.0),
    new THREE.Vector2(0.0, 1.0),
  ].map((p) => new THREE.Vector2(p.x * height, p.y * height));
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 16), brassMat);
}

export function createChimneyPot(terracottaMat: THREE.Material): THREE.Mesh {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.14, 0.0),
    new THREE.Vector2(0.12, 0.14),
    new THREE.Vector2(0.105, 0.34),
    new THREE.Vector2(0.155, 0.44),
    new THREE.Vector2(0.14, 0.48),
    new THREE.Vector2(0.095, 0.45),
  ];
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 14), terracottaMat);
}
