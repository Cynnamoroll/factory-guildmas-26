import * as THREE from "three";
import { MERGED_TOTAL, STALE_TOTAL } from "./dispatch-data";
import {
  at,
  batch,
  box,
  canvasMap,
  createChimneyPot,
  createDrapedSnowBlanket,
  createTurnedFinial,
  createVelvetRibbonBow,
  cylinder,
  group,
  halo,
  hash2,
  ring,
  rod,
  sphere,
  sprig,
  type Palette,
  type XYZ,
} from "./world-geometry";

function clock(parent: THREE.Group, m: Palette) {
  const dial = group(parent, 0, 4.69, 1.66);
  cylinder(dial, m.dark, 0.54, 0.18, [0, 0, 0]).rotation.x = Math.PI / 2;
  ring(dial, m.brass, 0.496, 0.047, [0, 0, 0.109]);
  const map = canvasMap(384, 384, (ctx) => {
    const g = ctx.createRadialGradient(192, 192, 42, 192, 192, 192);
    g.addColorStop(0, "#fff4c7");
    g.addColorStop(0.8, "#ffdb86");
    g.addColorStop(1, "#b35b1a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 384, 384);
    ctx.translate(192, 192);
    ctx.fillStyle = "#2b1210";
    ctx.font = "bold 34px Georgia, serif";
    ctx.textAlign = "center";
    for (let i = 0; i < 60; i++) {
      ctx.fillRect(-2, -177, 4, i % 5 === 0 ? 17 : 7);
      if (i % 5 === 0) {
        ctx.save();
        ctx.translate(0, -132);
        ctx.rotate((-i * Math.PI) / 30);
        ctx.fillText(String(i / 5 || 12), 0, 11);
        ctx.restore();
      }
      ctx.rotate(Math.PI / 30);
    }
  });
  at(
    dial,
    new THREE.Mesh(new THREE.CircleGeometry(0.46, 48), new THREE.MeshBasicMaterial({ map })),
    0,
    0,
    0.109,
  );
  rod(dial, m.iron, [0, -0.05, 0.12], [-0.095, 0.36, 0.12], 0.018);
  rod(dial, m.iron, [0, -0.05, 0.12], [0, 0.235, 0.12], 0.025);
  sphere(dial, m.brass, 0.044, [0, 0, 0.145]);
  halo(dial, m.haze, 0xff9822, 2.3, [0, 0, 0.25], 0.2);
}

function departureBoard(parent: THREE.Group, m: Palette) {
  const sign = group(parent, 0.72, 1.15, 1.66);
  box(sign, m.dark, [2.34, 1.22, 0.17], [0, 0, 0], 0.055);
  box(sign, m.brass, [2.26, 1.15, 0.085], [0, 0, 0.08], 0.03);
  const map = canvasMap(880, 412, (c) => {
    c.fillStyle = "#0d1d20";
    c.fillRect(0, 0, 880, 412);
    c.textAlign = "center";
    c.fillStyle = "#ffe2a4";
    c.font = "bold 58px Georgia, serif";
    c.fillText("O M A R C H Y", 440, 79);
    c.fillStyle = "#c69a61";
    c.fillRect(25, 105, 830, 4);
    c.font = "bold 52px monospace";
    c.textAlign = "left";
    c.fillStyle = "#bbebce";
    c.fillText("MERGED PRs", 46, 196);
    c.fillStyle = "#ffda94";
    c.fillText("STALE ISSUES", 46, 306);
    c.textAlign = "right";
    c.font = "bold 76px monospace";
    c.fillText(String(MERGED_TOTAL), 832, 200);
    c.fillText(STALE_TOTAL.toLocaleString("en-US"), 832, 308);
    c.font = "32px monospace";
    c.textAlign = "center";
    c.fillText("9 DEC 2026   ·   DISPATCH", 440, 382);
  });
  at(
    sign,
    new THREE.Mesh(new THREE.PlaneGeometry(2.18, 1.065), new THREE.MeshBasicMaterial({ map })),
    0,
    0,
    0.125,
  );
  for (const x of [-1, 1]) for (const y of [-0.55, 0.55]) sphere(sign, m.brass, 0.023, [x, y, 0.133]);
  return sign;
}

export function lantern(root: THREE.Group, m: Palette, pos: XYZ, size = 1) {
  const lamp = group(root, ...pos);
  lamp.scale.setScalar(size);
  cylinder(lamp, m.iron, 0.18, 0.065, [0, -0.18, 0], 0.12);
  cylinder(lamp, m.brass, 0.205, 0.05, [0, 0.185, 0]);
  cylinder(lamp, m.iron, 0.04, 0.17, [0, 0.285, 0], 0.237);
  sphere(lamp, m.brass, 0.063, [0, 0.39, 0]);
  cylinder(lamp, m.light, 0.15, 0.35, [0, 0, 0], 0.111);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      rod(lamp, m.bronze, [x * 0.09, -0.19, z * 0.09], [x * 0.13, 0.19, z * 0.13], 0.016);
    }
  halo(lamp, m.haze, 0xff8d28, 1.65, [0, 0, 0.15], 0.9);
  return lamp;
}

function wreath(parent: THREE.Group, m: Palette) {
  const w = group(parent, -1.15, 1.35, 1.8);
  ring(w, m.pine, 0.306, 0.064, [0, 0, 0]);
  for (let j = 0; j < 26; j++) {
    const a = (j * Math.PI) / 13;
    const b = sprig(w, m.needles, 0.315, [0.288 * Math.cos(a), 0.288 * Math.sin(a), 0.066]);
    b.rotation.z = a + 1.59;
    if (j % 3 === 0)
      sphere(w, j % 2 === 0 ? m.velvet : m.brass, 0.042, [
        0.321 * Math.cos(a),
        0.321 * Math.sin(a),
        0.135,
      ]);
  }
  at(w, createVelvetRibbonBow(m.velvet, m.brass, 0.83), 0, 0.31, 0.175);
}

function windowBay(
  root: THREE.Group,
  m: Palette,
  position: XYZ,
  width: number,
  angle: number,
  n: number,
) {
  const bay = group(root, ...position);
  bay.rotation.y = angle;
  box(bay, m.dark, [width + 0.19, 1.61, 0.16], [0, 0, 0.035], 0.035);
  at(bay, new THREE.Mesh(new THREE.PlaneGeometry(width, 1.45), m.pane), 0, 0, 0.123);
  for (let i = 0; i <= n; i++) {
    const x = width * (i / n - 0.5);
    box(bay, m.oak, [i % 2 === 0 ? 0.088 : 0.049, 1.52, 0.094], [x, 0, 0.16]);
    if (i % 2 === 0) box(bay, m.cream, [0.035, 1.49, 0.037], [x, 0, 0.204]);
  }
  box(bay, m.oak, [width, 0.057, 0.068], [0, 0.29, 0.162]);
  for (const y of [-0.76, 0.76]) {
    box(bay, m.cream, [width + 0.22, 0.08, 0.18], [0, y, 0.153], 0.022);
    box(bay, m.pine, [width + 0.37, 0.105, 0.26], [0, y * 1.13, 0.135], 0.02);
  }
  halo(bay, m.haze, 0xff9424, width * 1.17, [0, 0.02, 0.3], 0.28);
}

export function signalBox(root: THREE.Group, m: Palette) {
  const house = group(root, 2.45, 0.08, -0.25);
  house.rotation.y = -0.28;
  const walls = group(house);
  box(walls, m.stone, [4.36, 0.48, 3.35], [0, 0.21, 0], 0.05);
  box(walls, m.brick, [4.16, 1.72, 3.12], [0, 1.18, 0]);
  box(walls, m.wall, [4.22, 1.95, 3.15], [0, 3, 0]);
  for (const x of [-2.08, 2.08])
    for (const z of [-1.53, 1.53]) {
      box(walls, m.pine, [0.2, 3.87, 0.2], [x, 2.05, z], 0.015);
      box(walls, m.cream, [0.16, 1.85, 0.165], [x * 1.02, 3, z * 1.03], 0.02);
    }
  for (const h of [0.36, 1.99, 3.96]) {
    box(walls, m.oak, [4.52, 0.17, 3.52], [0, h, 0], 0.03);
    box(walls, m.cream, [4.54, 0.035, 3.54], [0, h + 0.062, 0]);
  }
  for (const x of [-1.95, -0.46, 1.96]) {
    rod(walls, m.oak, [x, 1.59, 1.58], [x, 1.96, 1.88], 0.067);
  }
  box(walls, m.cream, [1.24, 1.88, 0.12], [-1.15, 1.12, 1.602], 0.04);
  box(walls, m.pine, [1.06, 1.84, 0.12], [-1.15, 1.074, 1.676], 0.02);
  for (const x of [-1.4, -0.9]) box(walls, m.dark, [0.38, 0.59, 0.04], [x, 0.608, 1.745], 0.02);
  sphere(walls, m.brass, 0.06, [-0.75, 1.02, 1.79]);
  wreath(walls, m);
  for (let i = 0; i < 3; i++) {
    box(
      walls,
      m.stone,
      [1.58 - i * 0.07, 0.135, 0.35],
      [-1.15, 0.055 + i * 0.12, 2.49 - 0.32 * i],
      0.022,
    );
    box(
      walls,
      m.snow,
      [1.57 - i * 0.07, 0.05, 0.353],
      [-1.15, 0.138 + i * 0.12, 2.49 - 0.32 * i],
      0.022,
    );
  }
  windowBay(walls, m, [0, 3, 1.575], 3.69, 0, 6);
  for (const x of [-1, 1]) windowBay(walls, m, [2.11 * x, 3, 0], 2.63, (x * Math.PI) / 2, 4);
  windowBay(walls, m, [0, 3, -1.58], 3.69, Math.PI, 6);
  windowBay(walls, m, [2.09, 1.16, 0], 2.28, Math.PI / 2, 4);

  const gable = new THREE.Shape();
  gable.moveTo(-2.18, 0);
  gable.lineTo(0, 2.17);
  gable.lineTo(2.18, 0);
  gable.closePath();
  at(
    walls,
    new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 3.14, bevelEnabled: false }), m.wall),
    0,
    3.95,
    -1.57,
  );
  for (let i = 0; i < 14; i++)
    box(
      walls,
      m.oak,
      [0.022, 2.14 - Math.abs(i - 6.5) * 0.305, 0.028],
      [(i - 6.5) * 0.305, 5.02 - Math.abs(i - 6.5) * 0.1525, 1.579],
    );
  clock(walls, m);

  const ice = new THREE.MeshStandardMaterial({
    color: 0xb2dcff,
    transparent: true,
    opacity: 0.72,
    roughness: 0.15,
  });
  for (const side of [-1, 1]) {
    const roof = group(walls, side * 1.29, 4.95, 0);
    roof.rotation.z = -side * 0.728;
    box(roof, m.pine, [3.52, 0.2, 4.22], [0, 0, 0], 0.06);
    box(roof, m.cream, [3.51, 0.05, 4.24], [0, -0.037, 0.006], 0.012);
    at(
      roof,
      createDrapedSnowBlanket(4.39, 3.7, 0.07, 0.35, side * 7, m.snow, ice, false),
      0,
      0.238,
      0,
    ).rotation.y = Math.PI / 2;
    for (let k = 0; k <= 12; k++) {
      const x = side * ((k / 12 - 0.5) * 3.42);
      const p: XYZ = [x, 0.16, 2.13];
      sphere(roof, m.snow, 0.15 + hash2(k, side) * 0.088, p).scale.set(1.45, 0.85, 0.72);
      const length = 0.13 + hash2(k, 5 * side) * 0.32;
      const icicle = cylinder(
        roof,
        ice,
        0.033,
        length,
        [x + length * 0.35 * side, 0.039 - length * 0.35, 2.17],
        0.002,
      );
      icicle.rotation.z = side * 0.728;
      if (k % 2 === 0) {
        sphere(roof, m.light, 0.052, [x, -0.1, 2.18]);
        halo(roof, m.haze, 0xff9127, 0.63, [x, -0.095, 2.22], 0.85);
      }
    }
    for (let k = 0; k < 12; k++) {
      const z = (k - 5.5) * 0.36;
      sphere(roof, m.snow, 0.192, [side * 1.714, 0.143, z]).scale.set(0.95, 0.87, 1.5);
      const length = 0.15 + hash2(k, side) * 0.35;
      cylinder(
        roof,
        ice,
        0.041,
        length,
        [side * (1.825 + 0.32 * length), 0.043 - length * 0.35, z],
        0.004,
      ).rotation.z = side * 0.728;
    }
  }
  at(walls, createTurnedFinial(m.brass, 0.69), 0, 6.18, 1.98);
  const chimney = group(walls, 1.23, 5.53, -0.92);
  box(chimney, m.brick, [0.57, 1.57, 0.55], [0, 0, 0], 0.025);
  box(chimney, m.oak, [0.7, 0.13, 0.66], [0, 0.67, 0], 0.023);
  box(chimney, m.snow, [0.72, 0.14, 0.71], [0, 0.79, 0], 0.066);
  at(chimney, createChimneyPot(m.bronze), 0, 0.8, 0);

  for (let k = 0; k < 34; k++) {
    const x = (k - 16.5) * 0.132,
      y = 2.037 - 0.15 * Math.cos(x * 3);
    sprig(walls, m.needles, 0.516, [x - 0.22, y + 0.065, 1.86]).rotation.z = 0.18 * Math.cos(k);
    sphere(walls, k % 3 ? m.velvet : m.brass, 0.041, [x, y - 0.02, 1.995]);
    if (k % 3 === 1) {
      sphere(walls, m.light, 0.033, [x, y + 0.027, 1.99]);
      halo(walls, m.haze, 0xff9826, 0.52, [x, y + 0.02, 2.03], 0.73);
    }
  }
  for (const x of [-2.04, -0.39, 1.99]) {
    rod(walls, m.iron, [x, 1.84, 1.62], [x, 1.84, 2], 0.029);
    lantern(walls, m, [x, 1.543, 1.98], 0.79);
  }
  at(walls, new THREE.PointLight(0xff8b34, 3.7, 5), -0.74, 1.6, 2.49);
  at(walls, new THREE.PointLight(0xffb24a, 2.85, 4), 0.01, 4.51, 2.55);
  const board = departureBoard(house, m);
  batch(walls);
  return { board, chimney, house };
}

export function semaphore(root: THREE.Group, m: Palette) {
  const post = group(root, -0.84, 0.04, 1.57);
  const stand = group(post);
  const blade = group(post, 0, 4.51, 0.24);
  cylinder(stand, m.iron, 0.205, 0.82, [0, 0.41, 0], 0.31);
  cylinder(stand, m.cream, 0.106, 4.76, [0, 2.86, 0], 0.152);
  for (const y of [0.77, 0.89, 3.57, 4.49, 5.19]) {
    cylinder(stand, m.iron, 0.177, 0.15, [0, y, 0], 0.21);
    cylinder(stand, m.brass, 0.19, 0.034, [0, y + 0.07, 0]);
  }
  at(stand, createTurnedFinial(m.brass, 0.67), 0, 5.25);
  for (const x of [-0.41, -0.144]) rod(stand, m.iron, [x, 0.03, -0.11], [x, 4.58, -0.11], 0.026);
  for (let i = 0; i < 16; i++)
    rod(stand, m.iron, [-0.41, 0.32 + i * 0.28, -0.11], [-0.14, 0.32 + i * 0.28, -0.11], 0.014);
  box(blade, m.brass, [1.93, 0.39, 0.093], [-0.84, 0, 0], 0.042);
  box(blade, m.velvet, [1.873, 0.339, 0.11], [-0.84, 0, 0], 0.039);
  box(blade, m.cream, [0.31, 0.34, 0.116], [-1.36, 0, 0], 0.01);
  cylinder(blade, m.iron, 0.22, 0.235, [0, 0, 0]).rotation.x = Math.PI / 2;
  cylinder(blade, m.brass, 0.148, 0.263, [0, 0, 0]).rotation.x = Math.PI / 2;
  sphere(blade, m.bronze, 0.083, [0, 0, 0.135]);
  for (const x of [-1.7, -0.33])
    for (const y of [-0.108, 0.108]) sphere(blade, m.brass, 0.028, [x, y, 0.058]);
  rod(blade, m.iron, [0, 0, 0], [0.46, -0.095, 0], 0.066);
  sphere(blade, m.iron, 0.158, [0.45, -0.095, 0]);
  const lens = new THREE.MeshBasicMaterial();
  cylinder(stand, m.iron, 0.36, 0.399, [0, 3.78, 0.14]).rotation.x = Math.PI / 2;
  ring(stand, m.brass, 0.287, 0.043, [0, 3.78, 0.357]);
  sphere(stand, lens, 0.26, [0, 3.78, 0.33]).scale.z = 0.46;
  const shine = halo(stand, m.haze, 0xffcb4f, 1.86, [0, 3.78, 0.53], 0.96);
  batch(stand);
  batch(blade);
  return { post, blade, lens, shine };
}

export function lever(root: THREE.Group, m: Palette) {
  const base = group(root, -0.67, 0.055, 5.54);
  base.rotation.y = 0.21;
  const frame = group(base);
  box(frame, m.dark, [1.88, 0.26, 0.96], [0, 0.139, 0], 0.06);
  box(frame, m.brass, [1.79, 0.07, 0.895], [0, 0.274, 0], 0.029);
  box(frame, m.pine, [1.69, 0.179, 0.835], [0, 0.388, 0], 0.043);
  for (const x of [-0.735, 0.735])
    for (const z of [-0.297, 0.297]) cylinder(frame, m.brass, 0.056, 0.05, [x, 0.495, z]);
  for (const z of [-0.14, 0.14]) {
    ring(frame, m.brass, 0.747, 0.066, [0, 0.461, z], 1.82).rotation.z = 0.661;
    ring(frame, m.bronze, 0.606, 0.093, [0, 0.461, z], 1.82).rotation.z = 0.661;
    for (let i = 0; i < 17; i++) {
      const a = 0.685 + i * 0.11;
      rod(
        frame,
        m.brass,
        [0.56 * Math.cos(a), 0.461 + 0.56 * Math.sin(a), z + 0.09],
        [0.663 * Math.cos(a), 0.461 + 0.663 * Math.sin(a), z + 0.09],
        i % 4 ? 0.009 : 0.017,
      );
    }
    for (const x of [-0.58, 0.58]) rod(frame, m.iron, [x, 0.356, z], [x, 0.971, z], 0.069);
  }
  cylinder(frame, m.iron, 0.323, 0.651, [0, 0.532, 0]).rotation.x = Math.PI / 2;
  cylinder(frame, m.brass, 0.273, 0.688, [0, 0.532, 0]).rotation.x = Math.PI / 2;
  ring(frame, m.bronze, 0.195, 0.018, [0, 0.532, 0.35]);
  sphere(frame, m.brass, 0.115, [0, 0.532, 0.36]);
  const arm = group(base, 0, 0.532, 0);
  cylinder(arm, m.brass, 0.066, 1.53, [0, 0.765, 0], 0.107);
  cylinder(arm, m.velvet, 0.077, 0.48, [0, 1.21, 0]);
  for (const y of [0.974, 1.438, 1.537]) cylinder(arm, m.brass, 0.114, 0.061, [0, y, 0], 0.133);
  sphere(arm, m.brass, 0.21, [0, 1.716, 0], 28);
  ring(arm, m.bronze, 0.208, 0.013, [0, 1.716, 0]).rotation.x = Math.PI / 2;
  batch(frame);
  batch(arm);
  at(base, new THREE.PointLight(0xffa649, 2.1, 3), -0.8, 2.13, 0.75);
  return { base, arm };
}
