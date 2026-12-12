import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type XYZ = [number, number, number];

export function at<T extends THREE.Object3D>(parent: THREE.Object3D, child: T, x = 0, y = 0, z = 0) {
  child.position.set(x, y, z);
  parent.add(child);
  return child;
}

export function group(parent: THREE.Object3D, x = 0, y = 0, z = 0) {
  return at(parent, new THREE.Group(), x, y, z);
}

export function box(parent: THREE.Object3D, mat: THREE.Material, size: XYZ, pos: XYZ, radius = 0) {
  const shape = radius ? new RoundedBoxGeometry(...size, 1, radius) : new THREE.BoxGeometry(...size);
  return at(parent, new THREE.Mesh(shape, mat), ...pos);
}

export function sphere(parent: THREE.Object3D, mat: THREE.Material, r: number, pos: XYZ, n = 14) {
  return at(parent, new THREE.Mesh(new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), mat), ...pos);
}

export function cylinder(
  parent: THREE.Object3D,
  mat: THREE.Material,
  r: number,
  h: number,
  pos: XYZ,
  r2 = r,
) {
  return at(parent, new THREE.Mesh(new THREE.CylinderGeometry(r, r2, h, 24), mat), ...pos);
}

export function rod(parent: THREE.Object3D, mat: THREE.Material, a: XYZ, b: XYZ, r: number) {
  const start = new THREE.Vector3(...a),
    end = new THREE.Vector3(...b);
  const shaft = at(
    parent,
    new THREE.Mesh(new THREE.CylinderGeometry(r, r, start.distanceTo(end), 8), mat),
  );
  shaft.position.lerpVectors(start, end, 0.5);
  shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize());
  return shaft;
}

export function ring(
  parent: THREE.Object3D,
  mat: THREE.Material,
  r: number,
  wire: number,
  pos: XYZ,
  arc = Math.PI * 2,
) {
  return at(parent, new THREE.Mesh(new THREE.TorusGeometry(r, wire, 8, 40, arc), mat), ...pos);
}

export function paint(color: number, metalness = 0, roughness = 0.68) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

export function canvasMap(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function radial() {
  return canvasMap(128, 128, (ctx) => {
    const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [n, a] of [
      [0, 1],
      [0.1, 0.78],
      [0.28, 0.32],
      [0.55, 0.1],
      [1, 0],
    ])
      fade.addColorStop(n, `rgba(255,255,255,${a})`);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
  });
}

export function halo(
  parent: THREE.Object3D,
  map: THREE.Texture,
  color: number,
  size: number,
  pos: XYZ,
  opacity = 0.6,
) {
  const glow = at(
    parent,
    new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color,
        opacity,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
    ...pos,
  );
  glow.scale.setScalar(size);
  return glow;
}

// Batch only rigid parts. Lights, sprites, articulated joints and hit targets stay separate.
export function batch(root: THREE.Group) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || Array.isArray(obj.material)) return;
    const mat = obj.material;
    const geometry = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, obj.matrixWorld));
    const list = parts.get(mat) ?? [];
    list.push(geometry);
    parts.set(mat, list);
    meshes.push(obj);
  });
  for (const mesh of meshes) mesh.removeFromParent();
  parts.forEach((list, mat) => {
    const geometry = mergeGeometries(list)!;
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = mat instanceof THREE.MeshStandardMaterial && !mat.transparent;
    root.add(mesh);
  });
}

export type YardImages = Record<"study" | "fir" | "snowfir", HTMLImageElement>;

export function palette(images: YardImages) {
  function texture(name: keyof YardImages) {
    const map = new THREE.Texture(images[name]);
    map.needsUpdate = true;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  const leaves = (name: keyof YardImages) =>
    new THREE.MeshStandardMaterial({
      map: texture(name),
      side: THREE.DoubleSide,
      alphaTest: 0.46,
      roughness: 0.9,
    });
  const woodGrain = canvasMap(256, 256, (c) => {
    c.fillStyle = "#eee0d1";
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 640; i++) {
      c.fillStyle = i % 2 ? "#a8724f44" : "#41271622";
      c.fillRect(hash2(i, 1) * 256, hash2(i, 4) * 256, hash2(i, 8) * 120, 0.82);
    }
  });
  const timber = (color: number) =>
    new THREE.MeshStandardMaterial({
      color,
      map: woodGrain,
      bumpMap: woodGrain,
      bumpScale: 0.018,
      roughness: 0.66,
    });
  const brass = paint(0xffb957, 0.78, 0.21);
  const reflection = canvasMap(256, 128, (c) => {
    const wash = c.createLinearGradient(0, 0, 0, 128);
    for (const [i, color] of [
      "#41566f",
      "#eedaad",
      "#34271e",
      "#a97b3a",
      "#17203f",
      "#454d6c",
    ].entries())
      wash.addColorStop(i / 5, color);
    c.fillStyle = wash;
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = "#ffe7a8";
    for (const x of [15, 27, 39, 134, 146, 158]) c.fillRect(x, 39, 9, 28);
  });
  reflection.mapping = THREE.EquirectangularReflectionMapping;
  brass.envMap = reflection;
  return {
    brass,
    bronze: paint(0xaf5826, 0.67, 0.35),
    iron: paint(0x253040, 0.55, 0.33),
    velvet: paint(0xc20d23, 0.26, 0.34),
    cream: paint(0xffdda5, 0.08),
    snow: paint(0xe4efff, 0, 0.85),
    wall: timber(0xbb392a),
    pine: timber(0x19514c),
    oak: timber(0x793716),
    dark: timber(0x391713),
    light: new THREE.MeshBasicMaterial({ color: 0xffe29c }),
    pane: new THREE.MeshBasicMaterial({
      map: texture("study"),
      color: new THREE.Color(1.95, 1.39, 0.95),
    }),
    needles: leaves("fir"),
    frosted: leaves("snowfir"),
    haze: radial(),
    stone: new THREE.MeshStandardMaterial({ ...createDressedStoneTextures(1.4, 1), bumpScale: 0.07 }),
    brick: new THREE.MeshStandardMaterial({ ...createBrickTextures(1.4, 0.62), bumpScale: 0.05 }),
  };
}

export type Palette = ReturnType<typeof palette>;

export function sprig(parent: THREE.Object3D, mat: THREE.Material, length: number, pos: XYZ) {
  const geo = new THREE.PlaneGeometry(length, length * 0.5, 4, 2);
  geo.translate(length * 0.5, -length * 0.085, 0);
  const v = geo.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const f = v.getX(i) / length;
    v.setZ(i, Math.sin(f * Math.PI) * length * 0.1);
    v.setY(i, v.getY(i) - length * f * f * 0.11);
  }
  geo.computeVertexNormals();
  return at(parent, new THREE.Mesh(geo, mat), ...pos);
}

export function fir(
  parent: THREE.Group,
  m: Palette,
  x: number,
  y: number,
  z: number,
  h: number,
  decorated = false,
) {
  const tree = group(parent, x, y, z);
  cylinder(tree, m.dark, 0.004 * h, 0.96 * h, [0, 0.48 * h, 0], 0.036 * h);
  const tiers = decorated ? 24 : 15;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const radius = h * (0.366 - 0.323 * t);
    for (let j = 0; j < 10; j++) {
      const seed = hash2(i + j, x + j);
      const b = sprig(tree, (i + j) % 3 === 0 ? m.needles : m.frosted, radius * (0.9 + 0.22 * seed), [
        0,
        h * (0.19 + 0.81 * t + seed * 0.026),
        0,
      ]);
      b.rotation.order = "YZX";
      b.rotation.y = (j * Math.PI) / 5 + i * 1.6;
      b.rotation.x = 0.2 + seed * 0.75;
      b.rotation.z = 0.36 * t - seed * 0.14;
    }
  }
  if (decorated) {
    let last: XYZ | undefined;
    for (let i = 0; i < 98; i++) {
      const t = i / 98,
        a = t * 9 * Math.PI,
        r = h * (0.36 - 0.304 * t);
      const p: XYZ = [r * Math.sin(a), h * (0.16 + t * 0.8) - 0.075 * Math.cos(a * 2), r * Math.cos(a)];
      if (last) rod(tree, m.bronze, last, p, 0.011);
      sphere(tree, m.light, 0.035, p, 8);
      if (i % 3 === 0) halo(tree, m.haze, 0xff9b32, 0.48, p, 0.7);
      if (i % 4 === 1) sphere(tree, i % 8 === 1 ? m.velvet : m.brass, 0.091, [p[0], p[1] - 0.1, p[2]]);
      last = p;
    }
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 0.118 : 0.265;
      star[i ? "lineTo" : "moveTo"](r * Math.sin(a), r * Math.cos(a));
    }
    star.closePath();
    at(
      tree,
      new THREE.Mesh(
        new THREE.ExtrudeGeometry(star, {
          depth: 0.045,
          bevelSize: 0.014,
          bevelThickness: 0.014,
          bevelSegments: 2,
        }),
        m.brass,
      ),
      0,
      h,
    );
    halo(tree, m.haze, 0xffb140, 1, [0, h, 0.1]);
  }
  return tree;
}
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

export interface PBRTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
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

        cCtx.fillStyle = "rgba(220,235,244,0.16)";
        cCtx.fillRect(bx + pad, by + pad, cw - pad * 2, 3);
        cCtx.fillStyle = "rgba(12,18,22,0.28)";
        cCtx.fillRect(bx + pad, by + rh - pad - 3, cw - pad * 2, 3);

        for (let k = 0; k < 22; k++) {
          const sx = bx + pad + hash2(k + c * 7, r * 13) * (cw - pad * 2);
          const sy = by + pad + hash2(k * 3, r * 19 + c) * (rh - pad * 2);
          cCtx.fillStyle = k % 2 === 0 ? "rgba(220,234,240,0.12)" : "rgba(16,24,28,0.18)";
          cCtx.fillRect(sx, sy, 3, 2);
        }

        const bv = Math.round(165 + seed * 55);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(bx + pad + 2, by + pad + 2, cw - (pad + 2) * 2, rh - (pad + 2) * 2);
      }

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

export function createDrapedSnowBlanket(
  width: number,
  depth: number,
  archRise: number,
  thickness: number,
  seed: number,
  snowMat: THREE.Material,
  icicleMat?: THREE.Material,
  withIcicles = true,
): THREE.Group {
  const group = new THREE.Group();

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

    const roofArch = archRise * (1 - nz * nz);

    const pillow = (fbm2(x * 0.95 + seed * 3.7, z * 1.1 + seed * 1.9, 3) - 0.35) * thickness * 1.25;

    const edgeX = THREE.MathUtils.smoothstep(Math.abs(nx), 0.72, 1.0);
    const edgeZ = THREE.MathUtils.smoothstep(Math.abs(nz), 0.68, 1.0);
    const edgeFactor = Math.min(1, Math.hypot(edgeX, edgeZ));
    const droop = -edgeFactor * edgeFactor * (thickness * 0.58 + archRise * 0.16);

    const isTop = y > 0;
    const roundPinch = isTop ? (1 - edgeFactor * edgeFactor * 0.62) * y : y * (1 - edgeFactor * 0.22);

    const endCalm = 1 - edgeX;
    const edgeWave =
      (Math.sin(x * 3.0 + seed * 2.1) * 0.026 + Math.cos(x * 5.4 - seed) * 0.014) * endCalm;

    const finalZ = z + Math.sign(nz) * edgeZ * edgeWave;
    const finalY =
      roofArch + roundPinch + (isTop ? pillow * (1 - edgeFactor * 0.45) : pillow * 0.18) + droop;

    pos.setXYZ(i, x, finalY, finalZ);
  }
  geo.computeVertexNormals();

  const snowMesh = new THREE.Mesh(geo, snowMat);
  snowMesh.castShadow = true;
  snowMesh.receiveShadow = true;
  group.add(snowMesh);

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

export function createSpokedWheel(
  radius: number,
  tireMat: THREE.Material,
  spokeMat: THREE.Material,
  spokeCount = 8,
): THREE.Group {
  const wheel = new THREE.Group();

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.9, radius * 0.14, 10, 22), tireMat);
  wheel.add(rim);

  const flange = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.01, radius * 0.055, 8, 20), tireMat);
  flange.position.z = -radius * 0.14;
  wheel.add(flange);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.24, radius * 0.26, radius * 0.32, 12),
    spokeMat,
  );
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);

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
  gauge = 1.24,
): THREE.Group {
  const bogie = new THREE.Group();
  const halfG = gauge * 0.5;
  const wheelBase = 0.72;

  for (const ax of [-wheelBase * 0.5, wheelBase * 0.5]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, gauge + 0.16, 8), ironMat);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(ax, wheelRadius, 0);
    bogie.add(axle);

    for (const side of [-1, 1]) {
      const wheel = createSpokedWheel(wheelRadius, ironMat, spokeMat, 8);
      wheel.position.set(ax, wheelRadius, side * halfG);
      if (side < 0) wheel.rotation.y = Math.PI;
      bogie.add(wheel);

      const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.1), ironMat);
      box.position.set(ax, wheelRadius, side * (halfG + 0.1));
      bogie.add(box);
    }
  }

  for (const side of [-1, 1]) {
    const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(wheelBase + 0.34, 0.1, 0.07), ironMat);
    sideFrame.position.set(0, wheelRadius + 0.06, side * (halfG + 0.09));
    bogie.add(sideFrame);

    const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), spokeMat);
    spring.position.set(0, wheelRadius + 0.04, side * (halfG + 0.09));
    bogie.add(spring);
  }

  const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, gauge + 0.18), ironMat);
  bolster.position.set(0, wheelRadius + 0.14, 0);
  bogie.add(bolster);

  return bogie;
}

export function createVelvetRibbonBow(
  ribbonMat: THREE.Material,
  goldMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const bow = new THREE.Group();

  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 10, 18), ribbonMat);
    loop.scale.set(1.35, 0.78, 0.55);
    loop.position.set(side * 0.14, 0.04, 0);
    loop.rotation.z = side * -0.25;
    loop.rotation.y = side * 0.22;
    bow.add(loop);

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

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), ribbonMat);
  knot.scale.set(1.1, 0.9, 0.8);
  bow.add(knot);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), goldMat);
  bell.position.set(0, -0.09, 0.04);
  bow.add(bell);

  bow.scale.setScalar(scale);
  return bow;
}

export function createVictorianSmokestack(
  ironMat: THREE.Material,
  brassMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.15, 0.08),
    new THREE.Vector2(0.125, 0.22),
    new THREE.Vector2(0.14, 0.52),
    new THREE.Vector2(0.24, 0.72),
    new THREE.Vector2(0.26, 0.78),
    new THREE.Vector2(0.2, 0.84),
    new THREE.Vector2(0.16, 0.8),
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
