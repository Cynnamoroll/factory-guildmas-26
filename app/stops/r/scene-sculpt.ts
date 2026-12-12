import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CHANNELS, MAX_FREQ, MIN_FREQ } from "./stations-data";

type Parent = THREE.Object3D;
type Surface = THREE.Material;
const { PI } = Math;

export function mesh<G extends THREE.BufferGeometry, M extends Surface>(
  parent: Parent,
  geometry: G,
  material: M,
  x = 0,
  y = 0,
  z = 0,
) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

export function box(
  parent: Parent,
  material: Surface,
  w: number,
  h: number,
  d: number,
  r: number,
  x: number,
  y: number,
  z: number,
) {
  return mesh(
    parent,
    r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d),
    material,
    x,
    y,
    z,
  );
}

export function line(parent: Parent, material: Surface, points: number[][], radius: number, segments = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return mesh(parent, new THREE.TubeGeometry(curve, segments, radius, 8), material);
}

export function canvasMap(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function materials(loader: THREE.TextureLoader) {
  const load = (name: string) => {
    const map = loader.load(`/radio/${name}.webp`);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
    map.anisotropy = 4;
    return map;
  };
  const map = load("walnut");
  const cloth = load("jacquard");
  const walnut = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.003, roughness: 0.34 });
  const dark = walnut.clone();
  dark.color.set(0x813d29);
  return {
    walnut,
    dark,
    brass: new THREE.MeshStandardMaterial({ color: 0xffc266, metalness: 0.84, roughness: 0.26 }),
    gilt: new THREE.MeshStandardMaterial({ color: 0xffd484, metalness: 0.65, roughness: 0.22 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x9b5727, metalness: 0.8, roughness: 0.35 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b0e0a, metalness: 0.2, roughness: 0.22 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xa3171a, roughness: 0.26, clearcoat: 1 }),
    grille: new THREE.MeshStandardMaterial({
      map: cloth,
      bumpMap: cloth,
      bumpScale: 0.018,
      roughness: 0.8,
      metalness: 0.14,
    }),
    velvet: new THREE.MeshPhysicalMaterial({
      color: 0x790f23,
      roughness: 0.98,
      sheen: 0.68,
      sheenColor: 0xb52a38,
      side: THREE.DoubleSide,
    }),
    cream: new THREE.MeshStandardMaterial({ color: 0xffdc9b, roughness: 0.35 }),
  };
}

export type Finishes = ReturnType<typeof materials>;

function arch(w: number, h: number, r: number, rise: number) {
  const s = new THREE.Shape();
  const x = w / 2,
    y = h - rise;
  s.moveTo(-x + r, 0);
  s.lineTo(x - r, 0);
  s.quadraticCurveTo(x, 0, x, r);
  s.lineTo(x, y);
  s.bezierCurveTo(x, y + rise * 0.72, x * 0.62, h, 0, h);
  s.bezierCurveTo(-x * 0.62, h, -x, y + rise * 0.72, -x, y);
  s.lineTo(-x, r);
  s.quadraticCurveTo(-x, 0, -x + r, 0);
  return s;
}

function relief(
  parent: Parent,
  mat: Surface,
  shape: THREE.Shape,
  thickness: number,
  bevel: number,
  y: number,
  z: number,
) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 24,
  });
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) - min.x) / (max.x - min.x), (uv.getY(i) - min.y) / (max.y - min.y));
  }
  return mesh(parent, geo, mat, 0, y, z - thickness - bevel);
}

const fraction = (frequency: number) => (frequency - MIN_FREQ) / (MAX_FREQ - MIN_FREQ);
export const needlePosition = (frequency: number) => (fraction(frequency) - 0.5) * 1.6;

function dialMap() {
  const map = canvasMap(1440, 288, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 288);
    for (const [y, color] of [
      [0, "#8b3a0a"],
      [0.14, "#ffb03c"],
      [0.4, "#fff0a1"],
      [0.7, "#ffd876"],
      [1, "#c46622"],
    ] as const) {
      grad.addColorStop(y, color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1440, 288);
    ctx.fillStyle = "#4a1e08";
    ctx.textAlign = "center";
    for (let tick = 0; tick <= 100; tick++) {
      const x = 80 + tick * 12.8;
      const major = tick % 10 === 0;
      const height = major ? 46 : tick % 5 === 0 ? 35 : 22;
      ctx.fillRect(x - 1.5, 28, major ? 5 : 3, height);
      ctx.fillRect(x - 1.5, 239 - height / 2, 3, height / 2);
      if (major) {
        ctx.font = "bold 50px Georgia, serif";
        ctx.fillText(String(MIN_FREQ + tick / 5), x, 125);
      }
    }
    ctx.fillRect(50, 143, 1340, 3);
    ctx.font = "bold 29px Georgia, serif";
    for (const channel of CHANNELS) {
      const x = 80 + fraction(channel.frequency) * 1280;
      ctx.fillText(channel.shortLabel.toUpperCase(), THREE.MathUtils.clamp(x, 140, 1310), 193);
      ctx.fillRect(x - 4, 140, 8, 16);
    }
    ctx.fillRect(50, 245, 1340, 3);
  });
  map.anisotropy = 8;
  return map;
}

function rosette(parent: Parent, m: Finishes) {
  const medallion = new THREE.Group();
  parent.add(medallion);
  medallion.position.set(0, 1.33, 0.699);
  for (const [size, mat, z] of [
    [0.21, m.bronze, 0],
    [0.193, m.gilt, 0.025],
    [0.165, m.red, 0.046],
  ] as const) {
    mesh(medallion, new THREE.CylinderGeometry(size, size, 0.03, 48), mat, 0, 0, z).rotation.x = PI / 2;
  }
  const star = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8;
    const radius = i % 2 ? 0.039 : i % 4 ? 0.09 : 0.136;
    star[i ? "lineTo" : "moveTo"](radius * Math.cos(a), radius * Math.sin(a));
  }
  star.closePath();
  relief(medallion, m.gilt, star, 0.018, 0.007, 0, 0.092);
}

function tuningKnob(m: Finishes) {
  const group = new THREE.Group();
  const profile = [
    [0, 0],
    [0.201, 0],
    [0.212, 0.009],
    [0.207, 0.025],
    [0.173, 0.042],
    [0.162, 0.068],
    [0.176, 0.13],
    [0.165, 0.153],
    [0.13, 0.166],
    [0, 0.166],
  ];
  const body = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    120,
  );
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0.06 || pos.getY(i) > 0.14) continue;
    const scale = 1 + 0.032 * Math.cos(Math.atan2(pos.getZ(i), pos.getX(i)) * 40);
    pos.setXYZ(i, pos.getX(i) * scale, pos.getY(i), pos.getZ(i) * scale);
  }
  body.computeVertexNormals();
  mesh(group, body, m.black).rotation.x = PI / 2;
  for (const [radius, z] of [
    [0.21, 0.01],
    [0.168, 0.058],
    [0.159, 0.151],
    [0.109, 0.17],
    [0.086, 0.175],
  ]) {
    mesh(group, new THREE.TorusGeometry(radius, 0.008, 8, 56), m.brass, 0, 0, z);
  }
  mesh(group, new THREE.SphereGeometry(0.085, 32, 16), m.brass, 0, 0, 0.172).scale.z = 0.27;
  box(group, m.cream, 0.018, 0.056, 0.018, 0.006, 0, 0.136, 0.17);
  return group;
}

export function receiver(m: Finishes) {
  const group = new THREE.Group();
  const keys: THREE.Mesh[] = [];
  const knobs: THREE.Group[] = [];
  for (const [w, y, h, mat] of [
    [3.17, 0.09, 0.13, m.dark],
    [3.13, 0.168, 0.036, m.brass],
    [3.09, 0.231, 0.095, m.walnut],
  ] as const) {
    box(group, mat, w, h, 1.31, h * 0.38, 0, y, 0);
  }

  // Separate routed layers keep the thin gilt reveals continuous around the curved shoulders.
  relief(group, m.walnut, arch(2.84, 1.99, 0.07, 0.61), 0.96, 0.105, 0.292, 0.56);
  relief(group, m.bronze, arch(2.91, 2.027, 0.09, 0.65), 0.02, 0.021, 0.255, 0.585);
  relief(group, m.gilt, arch(2.866, 2.012, 0.09, 0.64), 0.014, 0.009, 0.252, 0.596);
  relief(group, m.dark, arch(2.819, 1.985, 0.075, 0.63), 0.02, 0.017, 0.261, 0.608);
  relief(group, m.walnut, arch(2.72, 1.919, 0.055, 0.6), 0.02, 0.027, 0.273, 0.627);
  relief(group, m.bronze, arch(2.51, 1.01, 0.056, 0.64), 0.01, 0.018, 1.062, 0.645);
  relief(group, m.gilt, arch(2.45, 0.976, 0.04, 0.62), 0.01, 0.01, 1.086, 0.657);
  relief(group, m.black, arch(2.407, 0.936, 0.04, 0.6), 0.01, 0.009, 1.105, 0.665);
  relief(group, m.grille, arch(2.355, 0.896, 0.034, 0.58), 0.01, 0.004, 1.128, 0.671);

  for (let i = -5; i <= 5; i++) {
    const x = i * 0.21;
    const height = 0.87 - 0.27 * x ** 2 - 0.05 * x ** 4;
    const angle = Math.atan2(x * 0.82, height);
    const length = Math.hypot(x * 0.82, height);
    const rib = box(group, m.dark, 0.064, length, 0.065, 0.02, x * 0.59, 1.135 + height / 2, 0.678);
    rib.rotation.z = -angle;
    const bead = box(group, m.brass, 0.017, length, 0.012, 0.005, x * 0.59, 1.135 + height / 2, 0.71);
    bead.rotation.z = -angle;
  }
  for (let i = 0; i < 3; i++) {
    box(group, m.dark, 2.36 - i * 0.27, 0.045, 0.045, 0.016, 0, 1.137 + i * 0.071, 0.707);
    box(group, m.brass, 2.36 - i * 0.27, 0.015, 0.012, 0.005, 0, 1.137 + i * 0.071, 0.732);
  }
  rosette(group, m);

  for (const [w, h, mat, z] of [
    [1.98, 0.52, m.dark, 0.631],
    [1.945, 0.494, m.brass, 0.654],
    [1.867, 0.405, m.black, 0.676],
  ] as const) {
    box(group, mat, w, h, 0.062, 0.03, 0, 0.771, z);
  }
  const light = new THREE.MeshBasicMaterial({ map: dialMap(), toneMapped: false });
  const dial = mesh(group, new THREE.PlaneGeometry(1.8, 0.36), light, 0, 0.771, 0.709);
  const needle = box(group, m.red, 0.019, 0.37, 0.016, 0.005, 0, 0.771, 0.723);
  const glass = mesh(
    group,
    new THREE.SphereGeometry(1, 48, 24),
    new THREE.MeshStandardMaterial({
      metalness: 0.9,
      roughness: 0.15,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    }),
    0,
    0.771,
    0.717,
  );
  glass.scale.set(0.925, 0.195, 0.043);
  glass.raycast = () => {};
  needle.raycast = () => {};
  for (const dir of [-1, 1]) {
    const knob = tuningKnob(m);
    knob.position.set(dir * 1.165, 0.648, 0.633);
    group.add(knob);
    knobs.push(knob);
    for (let j = 0; j < 3; j++) {
      box(group, m.brass, 0.245 - j * 0.054, 0.014, 0.02, 0.006, dir * 1.165, 0.908 + 0.032 * j, 0.632);
    }
  }
  box(group, m.black, 1.524, 0.203, 0.072, 0.032, 0, 0.4, 0.643);
  CHANNELS.forEach((_, i) => {
    const key = box(group, m.cream, 0.268, 0.127, 0.145, 0.027, (i - 2) * 0.295, 0.398, 0.715);
    key.rotation.x = 0.15;
    keys.push(key);
  });
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = 0.329 + i * 0.048;
      box(group, m.brass, 0.39 - i * 0.064, 0.018, 0.022, 0.006, dir * (1.15 - i * 0.032), y, 0.627);
    }
  }
  return { group, dial, needle, light, keys, knobs };
}

export function createCandyCaneTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#fff9f5";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = -256; i < 512; i += 64) {
      ctx.strokeStyle = "#c82333";
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();

      ctx.strokeStyle = "#e04856";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(i + 20, 0);
      ctx.lineTo(i + 276, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export function buildPullmanLamp(brassMat: THREE.MeshStandardMaterial): THREE.Group {
  const lamp = new THREE.Group();

  const stemProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.145, 0.018),
    new THREE.Vector2(0.132, 0.028),
    new THREE.Vector2(0.118, 0.036),
    new THREE.Vector2(0.102, 0.055),
    new THREE.Vector2(0.068, 0.072),
    new THREE.Vector2(0.052, 0.088),
    new THREE.Vector2(0.064, 0.11), // lower collar bead
    new THREE.Vector2(0.044, 0.125),
    new THREE.Vector2(0.072, 0.178), // Victorian urn baluster belly
    new THREE.Vector2(0.066, 0.228),
    new THREE.Vector2(0.034, 0.268),
    new THREE.Vector2(0.046, 0.282), // mid brass ring
    new THREE.Vector2(0.026, 0.296),
    new THREE.Vector2(0.022, 0.395), // slender upper column
    new THREE.Vector2(0.038, 0.41), // socket cup flare
    new THREE.Vector2(0.034, 0.445),
    new THREE.Vector2(0.015, 0.455),
  ];
  const pedestal = new THREE.Mesh(new THREE.LatheGeometry(stemProfile, 36), brassMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  lamp.add(pedestal);

  const baseBead = new THREE.Mesh(new THREE.TorusGeometry(0.134, 0.008, 10, 32), brassMat);
  baseBead.rotation.x = Math.PI / 2;
  baseBead.position.y = 0.026;
  lamp.add(baseBead);

  const shadeProfile = [
    new THREE.Vector2(0.234, 0.388), // scalloped tulip bell rim
    new THREE.Vector2(0.228, 0.402),
    new THREE.Vector2(0.208, 0.442),
    new THREE.Vector2(0.175, 0.495),
    new THREE.Vector2(0.128, 0.548),
    new THREE.Vector2(0.078, 0.58),
    new THREE.Vector2(0.052, 0.585), // top crown aperture
  ];
  const shadeGeo = new THREE.LatheGeometry(shadeProfile, 128);
  const sPos = shadeGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const z = sPos.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    if (r > 0.06) {
      const t = THREE.MathUtils.clamp((0.58 - y) / 0.195, 0, 1);
      const flute = Math.cos(ang * 16) * 0.0068 * Math.sin(t * Math.PI * 0.85);
      const scale = (r + flute) / r;
      const scallopY = t > 0.88 ? Math.cos(ang * 16) * 0.0075 * ((t - 0.88) / 0.12) : 0;
      sPos.setXYZ(i, x * scale, y + scallopY, z * scale);
    }
  }
  shadeGeo.computeVertexNormals();

  const silk = canvasMap(1024, 256, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#91280a");
    gradient.addColorStop(0.41, "#ff922f");
    gradient.addColorStop(0.84, "#ffe090");
    gradient.addColorStop(1, "#ffbd54");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1024, 256);
    for (let x = 0; x < 1024; x++) {
      ctx.fillStyle = `rgba(80,21,3,${0.12 + 0.11 * Math.cos((x * PI) / 32) + 0.05 * Math.sin(x * 3)})`;
      ctx.fillRect(x, 0, 1, 256);
    }
    ctx.fillStyle = "#622904";
    for (let x = 0; x < 1024; x += 64) ctx.fillRect(x, 0, 2, 256);
    for (const y of [24, 29, 238, 243]) ctx.fillRect(0, y, 1024, 2);
  });
  const outerShade = new THREE.Mesh(
    shadeGeo,
    new THREE.MeshStandardMaterial({
      map: silk,
      emissiveMap: silk,
      emissive: 0xffffff,
      emissiveIntensity: 1.8,
      roughness: 0.76,
    }),
  );
  outerShade.castShadow = true;
  lamp.add(outerShade);

  const innerShadeGeo = shadeGeo.clone();
  innerShadeGeo.scale(0.955, 0.985, 0.955);
  const innerLinerMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xffb24c,
    emissiveIntensity: 0.92,
    roughness: 0.28,
    side: THREE.BackSide,
  });
  const innerShade = new THREE.Mesh(innerShadeGeo, innerLinerMat);
  innerShade.position.y = 0.006;
  lamp.add(innerShade);

  const finialProfile = [
    new THREE.Vector2(0.058, 0.582),
    new THREE.Vector2(0.052, 0.598),
    new THREE.Vector2(0.032, 0.612),
    new THREE.Vector2(0.016, 0.625),
    new THREE.Vector2(0.024, 0.642),
    new THREE.Vector2(0.009, 0.665),
    new THREE.Vector2(0.0, 0.682),
  ];
  const finial = new THREE.Mesh(new THREE.LatheGeometry(finialProfile, 24), brassMat);
  lamp.add(finial);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 18, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffb854,
      emissiveIntensity: 2.35,
      roughness: 0.2,
    }),
  );
  bulb.position.y = 0.425;
  lamp.add(bulb);

  for (let i = 0; i < 6; i++) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), brassMat);
    bead.position.set(0.052, 0.415 - i * 0.016, 0.032);
    lamp.add(bead);
  }
  const tasselProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.011, 0.014),
    new THREE.Vector2(0.009, 0.028),
    new THREE.Vector2(0.004, 0.036),
    new THREE.Vector2(0.0, 0.04),
  ];
  const tassel = new THREE.Mesh(new THREE.LatheGeometry(tasselProfile, 14), brassMat);
  tassel.position.set(0.052, 0.292, 0.032);
  lamp.add(tassel);

  return lamp;
}

export function buildCocoaSet(
  brassMat: THREE.MeshStandardMaterial,
  candyTex: THREE.CanvasTexture,
): THREE.Group {
  const cocoa = new THREE.Group();

  const porcelainMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7efe0,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const saucerProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.075, 0.0),
    new THREE.Vector2(0.082, 0.008),
    new THREE.Vector2(0.118, 0.016),
    new THREE.Vector2(0.148, 0.032),
    new THREE.Vector2(0.156, 0.036),
    new THREE.Vector2(0.152, 0.041),
    new THREE.Vector2(0.115, 0.023),
    new THREE.Vector2(0.068, 0.014),
    new THREE.Vector2(0.0, 0.014),
  ];
  const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 36), porcelainMat);
  saucer.receiveShadow = true;
  saucer.castShadow = true;
  cocoa.add(saucer);

  const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.151, 0.0022, 8, 40), brassMat);
  goldRim.rotation.x = Math.PI / 2;
  goldRim.position.y = 0.038;
  cocoa.add(goldRim);

  const mugMat = new THREE.MeshPhysicalMaterial({
    color: 0x9e1f30,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });
  const mugProfile = [
    new THREE.Vector2(0.0, 0.014),
    new THREE.Vector2(0.064, 0.014),
    new THREE.Vector2(0.068, 0.028),
    new THREE.Vector2(0.082, 0.075), // gentle cozy ceramic belly
    new THREE.Vector2(0.088, 0.135),
    new THREE.Vector2(0.092, 0.172),
    new THREE.Vector2(0.095, 0.184), // rolled lip exterior
    new THREE.Vector2(0.088, 0.192), // rolled lip crown
    new THREE.Vector2(0.08, 0.184), // rolled lip interior
    new THREE.Vector2(0.076, 0.15),
  ];
  const mug = new THREE.Mesh(new THREE.LatheGeometry(mugProfile, 36), mugMat);
  mug.castShadow = true;
  mug.receiveShadow = true;
  cocoa.add(mug);

  const mugGoldLine = new THREE.Mesh(new THREE.TorusGeometry(0.091, 0.002, 8, 32), brassMat);
  mugGoldLine.rotation.x = Math.PI / 2;
  mugGoldLine.position.y = 0.184;
  cocoa.add(mugGoldLine);

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.158, 0),
    new THREE.Vector3(0.132, 0.152, 0),
    new THREE.Vector3(0.144, 0.105, 0),
    new THREE.Vector3(0.122, 0.062, 0),
    new THREE.Vector3(0.072, 0.056, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 24, 0.0125, 12, false), mugMat);
  handle.castShadow = true;
  cocoa.add(handle);

  const cocoaLiquid = new THREE.Mesh(
    new THREE.CircleGeometry(0.079, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0x381b0f,
      roughness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    }),
  );
  cocoaLiquid.rotation.x = -Math.PI / 2;
  cocoaLiquid.position.y = 0.172;
  cocoa.add(cocoaLiquid);

  const mallowProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.013, 0.001),
    new THREE.Vector2(0.018, 0.006),
    new THREE.Vector2(0.019, 0.014),
    new THREE.Vector2(0.017, 0.021),
    new THREE.Vector2(0.012, 0.024),
    new THREE.Vector2(0.0, 0.025),
  ];
  const mallowGeo = new THREE.LatheGeometry(mallowProfile, 16);
  const mallowMat = new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.72 });
  const mallowSpots: Array<[number, number, number, number]> = [
    [-0.026, 0.016, 0.18, 0.2],
    [0.024, -0.018, -0.22, 0.14],
    [0.008, 0.03, 0.12, -0.24],
    [-0.012, -0.026, -0.15, -0.1],
  ];
  for (const [mx, mz, rx, rz] of mallowSpots) {
    const m = new THREE.Mesh(mallowGeo, mallowMat);
    m.position.set(mx, 0.165, mz);
    m.rotation.set(rx, mx * 20, rz);
    cocoa.add(m);
  }

  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.004, 0.145, -0.006),
    new THREE.Vector3(-0.024, 0.215, -0.012),
    new THREE.Vector3(-0.044, 0.278, -0.016),
    new THREE.Vector3(-0.062, 0.305, -0.016),
    new THREE.Vector3(-0.088, 0.302, -0.016),
    new THREE.Vector3(-0.098, 0.278, -0.016),
    new THREE.Vector3(-0.092, 0.256, -0.016),
  ]);
  const caneMat = new THREE.MeshPhysicalMaterial({
    map: candyTex,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const cane = new THREE.Mesh(new THREE.TubeGeometry(caneCurve, 44, 0.0105, 14, false), caneMat);
  cane.castShadow = true;
  cocoa.add(cane);

  const caneTip = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 10), caneMat);
  caneTip.position.set(-0.092, 0.256, -0.016);
  cocoa.add(caneTip);

  return cocoa;
}
