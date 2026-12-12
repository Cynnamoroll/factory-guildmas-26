import * as THREE from "three";
import { createBrandOrnament3D, type BrandOrnamentKind } from "../../components/three-ornaments";
import {
  box,
  buildCocoaSet,
  buildPullmanLamp,
  canvasMap,
  createCandyCaneTexture,
  line,
  mesh,
  type Finishes,
} from "./scene-sculpt";

const { PI, sin, cos } = Math;
const tau = 2 * PI;

function randomSequence() {
  let seed = 127;
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

export function roomLight() {
  const map = canvasMap(512, 256, (ctx) => {
    ctx.fillStyle = "#34211a";
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#ac7143";
    ctx.fillRect(0, 0, 512, 62);
    ctx.fillStyle = "#8aadf5";
    ctx.fillRect(99, 67, 84, 78);
    ctx.fillRect(194, 67, 88, 78);
    ctx.fillStyle = "#fff4cd";
    for (const x of [23, 42, 309, 401, 462]) ctx.fillRect(x, 69, 11, 87);
    ctx.fillRect(310, 76, 96, 12);
    ctx.fillRect(0, 175, 512, 6);
  });
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}

export function hazeMap() {
  return canvasMap(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#fff");
    gradient.addColorStop(0.16, "#ffffff9c");
    gradient.addColorStop(0.43, "#ffffff3d");
    gradient.addColorStop(1, "#ffffff00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

function glow(
  parent: THREE.Object3D,
  map: THREE.Texture,
  x: number,
  y: number,
  z: number,
  size: number,
  opacity: number,
) {
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      color: 0xff9e36,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity,
      toneMapped: false,
    }),
  );
  halo.position.set(x, y, z);
  halo.scale.setScalar(size);
  parent.add(halo);
  return halo;
}

function shadow(parent: THREE.Object3D, x: number, z: number, w: number, d: number) {
  const map = canvasMap(256, 128, (ctx) => {
    ctx.filter = "blur(10px)";
    ctx.fillRect(30, 30, 196, 68);
  });
  const patch = mesh(
    parent,
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({
      map,
      color: 0x0b0402,
      transparent: true,
      opacity: 0.93,
      depthWrite: false,
    }),
    x,
    0.005,
    z,
  );
  patch.rotation.x = -PI / 2;
  return patch;
}

function garland(scene: THREE.Scene, m: Finishes, haze: THREE.Texture, loader: THREE.TextureLoader) {
  const random = randomSequence();
  const sprigMap = loader.load("/radio/sprig.webp");
  sprigMap.colorSpace = THREE.SRGBColorSpace;
  const leafy = new THREE.MeshStandardMaterial({ map: sprigMap, alphaTest: 0.32, side: THREE.DoubleSide });
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffefd0, toneMapped: false });
  const pine = new THREE.PlaneGeometry(1, 0.4);
  const globes = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 23; i++) {
      const u = i / 23;
      const x = 1 + side * (4.8 - u * 4.8);
      const y = 3.31 + 0.71 * u * u + 0.1 * sin(8 * u) + random() * 0.14;
      const sprig = mesh(scene, pine, leafy, x, y, -1.48 + random() * 0.26);
      sprig.rotation.set(
        random() * 0.6,
        random() * 0.5,
        side * (0.58 - random() * 0.97) + (side === 1 ? PI : 0),
      );
      sprig.scale.setScalar(1.1 + 0.4 * random());
      if (i % 2 === 0) {
        mesh(scene, new THREE.SphereGeometry(0.043, 12, 8), bulb, x, y - 0.13, -1.17);
        globes.push(glow(scene, haze, x, y - 0.13, -1.1, 0.68, 0.85));
      } else {
        mesh(
          scene,
          new THREE.SphereGeometry(0.076, 14, 10),
          i % 4 === 1 ? m.red : m.brass,
          x,
          y - 0.02,
          -1.25,
        );
      }
    }
  }
  for (const [x, z, angle, size] of [
    [-2.41, 1.4, -0.3, 2.18],
    [-2.5, 1.82, 0.33, 1.71],
    [2.81, 1.46, 0.24, 2.21],
    [2.45, 1.76, -0.37, 1.82],
  ]) {
    const spray = mesh(scene, pine, leafy, x, 0.135, z);
    spray.rotation.order = "YXZ";
    spray.rotation.set(-0.94, angle, x > 0 ? PI : 0);
    spray.scale.setScalar(size);
    shadow(scene, x, z, 2.4, 1.4);
    mesh(scene, new THREE.SphereGeometry(0.134, 28, 20), m.red, x - 0.28, 0.161, z);
    mesh(scene, new THREE.SphereGeometry(0.082, 28, 20), m.brass, x - 0.47, 0.123, z + 0.05);
    mesh(scene, new THREE.SphereGeometry(0.041, 14, 10), bulb, x - 0.06, 0.23, z + 0.18);
    globes.push(glow(scene, haze, x - 0.06, 0.24, z + 0.26, 0.65, 0.85));
  }
  const ornaments = (["vercel", "factory", "e2e", "omarchy"] as BrandOrnamentKind[]).map((brand, i) => {
    const pivot = new THREE.Group();
    const length = [0.89, 1.12, 1.04, 0.83][i];
    const charm = createBrandOrnament3D(brand, { scale: 0.385, withString: false });
    charm.position.y = -length;
    pivot.add(charm);
    const thread = mesh(
      pivot,
      new THREE.CylinderGeometry(0.006, 0.006, length - 0.21, 6),
      m.gilt,
      0,
      -(length - 0.21) / 2,
    );
    thread.position.y += 0.03;
    scene.add(pivot);
    pivot.userData = { brand };
    return { brand, pivot, impulse: 0 };
  });
  return { ornaments, globes };
}

function windowFrame(scene: THREE.Scene, m: Finishes) {
  for (const [width, height, radius, z, mat] of [
    [6.64, 3.72, 0.63, -2.26, m.dark],
    [6.42, 3.5, 0.53, -2.28, m.walnut],
    [6.3, 3.38, 0.5, -2.29, m.brass],
    [6.24, 3.32, 0.48, -2.31, m.dark],
    [6.08, 3.16, 0.42, -2.33, m.brass],
  ] as const) {
    const shape = new THREE.Shape();
    shape.moveTo(-12, -9);
    shape.lineTo(12, -9);
    shape.lineTo(12, 9);
    shape.lineTo(-12, 9);
    shape.closePath();
    const x = width / 2,
      y = height / 2,
      r = radius;
    const opening = new THREE.Path();
    opening.moveTo(-x + r, -y);
    opening.lineTo(x - r, -y);
    opening.quadraticCurveTo(x, -y, x, -y + r);
    opening.lineTo(x, y - r);
    opening.quadraticCurveTo(x, y, x - r, y);
    opening.lineTo(-x + r, y);
    opening.quadraticCurveTo(-x, y, -x, y - r);
    opening.lineTo(-x, -y + r);
    opening.quadraticCurveTo(-x, -y, -x + r, -y);
    shape.holes.push(opening);
    mesh(
      scene,
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.1,
        bevelSegments: 4,
        bevelSize: 0.019,
        bevelThickness: 0.02,
      }),
      mat,
      1,
      2.23,
      z,
    );
  }
  for (const side of [-1, 1]) {
    const fabric = new THREE.PlaneGeometry(1.9, 6, 96, 48);
    const p = fabric.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i);
      const pull = Math.exp(-((v + 0.69) ** 2) * 0.72);
      p.setXYZ(
        i,
        u * (1 - pull * 0.31) + side * pull * 0.41,
        v,
        0.098 * sin(25 * u + 0.67 * v) + 0.03 * cos(13 * u - v),
      );
    }
    fabric.computeVertexNormals();
    const x = 1 + side * 3.63;
    mesh(scene, fabric, m.velvet, x, 2.04, -1.92);
    for (let j = 0; j < 3; j++) {
      const y = 1.45 + j * 0.034;
      line(
        scene,
        m.brass,
        [
          [x + side * 1, y + 0.13, -1.95],
          [x + side * 0.36, y, -1.74],
          [x - side * 0.28, y + 0.04, -1.75],
          [x - side * 0.28, y + 0.11, -2.12],
        ],
        0.023,
      );
    }
  }
  const reflections = canvasMap(1024, 512, (ctx) => {
    for (const x of [44, 63, 120, 728, 860, 950]) {
      const g = ctx.createLinearGradient(x, 0, x + 96, 0);
      g.addColorStop(0, "#ffdf93aa");
      g.addColorStop(0.08, "#ffd78e55");
      g.addColorStop(1, "#e9fff800");
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 96, 512);
    }
    ctx.filter = "blur(9px)";
    ctx.fillStyle = "#ffbe68";
    for (let i = 0; i < 25; i++) {
      ctx.beginPath();
      ctx.arc(50 + i * 46, 52 + 25 * cos(i), 5 + (i % 6), 0, tau);
      ctx.fill();
    }
  });
  return mesh(
    scene,
    new THREE.PlaneGeometry(6.1, 3.2),
    new THREE.MeshBasicMaterial({
      map: reflections,
      transparent: true,
      depthWrite: false,
      opacity: 0.19,
      blending: THREE.AdditiveBlending,
    }),
    1,
    2.23,
    -2.36,
  );
}

export function carriage(
  scene: THREE.Scene,
  m: Finishes,
  haze: THREE.Texture,
  loader: THREE.TextureLoader,
) {
  const pane = windowFrame(scene, m);
  const decorations = garland(scene, m, haze, loader);
  box(scene, m.walnut, 12, 0.19, 0.6, 0.065, 0, 0.52, -1.98);
  box(scene, m.brass, 12, 0.035, 0.62, 0.017, 0, 0.52, -1.98);
  const table = m.walnut.clone();
  table.roughness = 0.34;
  table.color.set(0xcca784);
  box(scene, table, 18, 0.22, 8, 0.06, 0, -0.11, 2.5);
  for (const z of [-0.95, 1.69, 1.74]) box(scene, m.brass, 18, 0.006, 0.014, 0, 0, 0, z);

  const lamp = buildPullmanLamp(m.brass);
  lamp.position.set(3.11, 0, -0.82);
  lamp.scale.setScalar(3.32);
  scene.add(lamp);
  shadow(scene, 3.11, -0.82, 1.48, 1.63);
  glow(scene, haze, 3.11, 1.32, -0.14, 2.21, 0.68);

  const cocoa = new THREE.Group();
  scene.add(cocoa);
  const cup = buildCocoaSet(m.brass, createCandyCaneTexture());
  cup.rotation.y = -0.32;
  cocoa.add(cup);
  shadow(cocoa, 0, 0, 0.5, 0.48);
  const steam = Array.from({ length: 12 }, () => {
    const puff = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: haze, depthWrite: false, opacity: 0.06 }),
    );
    cup.add(puff);
    return puff;
  });
  const contact = shadow(scene, 1.06, 0, 4.75, 2.25);
  contact.rotation.order = "YXZ";
  contact.rotation.y = -0.26;
  const spill = mesh(
    scene,
    new THREE.PlaneGeometry(2.5, 1.68),
    new THREE.MeshBasicMaterial({
      color: 0xff9033,
      map: haze,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.32,
    }),
    0.84,
    0.012,
    1.03,
  );
  spill.rotation.x = -PI / 2;

  // The banquette extends past the crop so the orbit view has a continuous upholstered wall.
  for (const side of [-1, 1]) {
    const x = 1 + side * 4.33;
    box(scene, m.dark, 3.55, 2.32, 0.45, 0.21, x, 0.62, -1.26);
    box(scene, m.brass, 3.48, 2.25, 0.42, 0.21, x, 0.62, -1.22);
    box(scene, m.velvet, 3.38, 2.17, 0.46, 0.22, x, 0.61, -1.15);
    for (let i = -3; i <= 3; i++) {
      box(scene, m.velvet, 0.47, 2.09, 0.33, 0.16, x + i * 0.46, 0.61, -0.96);
      for (const y of [0.54, 1.02])
        mesh(scene, new THREE.SphereGeometry(0.029, 12, 8), m.bronze, x + i * 0.46, y, -0.79);
    }
  }
  return { pane, steam, cocoa, ...decorations };
}

export function night(scene: THREE.Scene, loader: THREE.TextureLoader, haze: THREE.Texture) {
  const random = randomSequence();
  const sky = loader.load("/radio/alps.webp");
  sky.colorSpace = THREE.SRGBColorSpace;
  sky.wrapS = THREE.MirroredRepeatWrapping;
  const alps = mesh(
    scene,
    new THREE.PlaneGeometry(45, 10),
    new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }),
    0,
    2.4,
    -16,
  );
  sky.repeat.x = 1.8;
  sky.offset.x = -0.32;
  const forest = loader.load("/radio/spruce.webp");
  forest.colorSpace = THREE.SRGBColorSpace;
  forest.wrapS = THREE.RepeatWrapping;
  forest.repeat.x = 2;
  mesh(
    scene,
    new THREE.PlaneGeometry(25.2, 4.2),
    new THREE.MeshBasicMaterial({
      map: forest,
      transparent: true,
      depthWrite: false,
      opacity: 0.89,
      toneMapped: false,
    }),
    0,
    0.84,
    -6.2,
  );
  const positions = new Float32Array(720 * 3);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = random() * 14 - 6;
    positions[i + 1] = random() * 7 - 1;
    positions[i + 2] = -2.5 - random() * 6;
  }
  const flakes = new THREE.BufferAttribute(positions, 3);
  const snow = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", flakes),
    new THREE.PointsMaterial({
      map: haze,
      size: 0.13,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
  );
  scene.add(snow);
  const streak = canvasMap(256, 32, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, "#fff6d8");
    g.addColorStop(1, "#ffffff00");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(256, 16);
    ctx.lineTo(0, 22);
    ctx.fill();
  });
  const star = new THREE.Group();
  star.visible = false;
  star.rotation.z = 0.3;
  mesh(
    star,
    new THREE.PlaneGeometry(2, 0.065),
    new THREE.MeshBasicMaterial({ map: streak, transparent: true, depthWrite: false, toneMapped: false }),
    1,
  );
  glow(star, haze, 0, 0, 0, 0.56, 1);
  mesh(star, new THREE.SphereGeometry(0.034), new THREE.MeshBasicMaterial({ toneMapped: false }));
  scene.add(star);
  return { sky, forest, flakes, star, alps };
}
