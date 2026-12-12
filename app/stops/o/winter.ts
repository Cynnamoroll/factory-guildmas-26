import * as T from "three";
import { createScallopedBoughGeometry } from "./sculpted";

const tau = Math.PI * 2;

function stamps(parent: T.Group, geometry: T.BufferGeometry, material: T.Material, count: number) {
  const batch = new T.InstancedMesh(geometry, material, count);
  const stamp = new T.Object3D();
  let i = 0;
  parent.add(batch);
  return (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    azimuth = 0,
    tilt = 0
  ) => {
    stamp.position.set(x, y, z);
    stamp.scale.set(sx, sy, sz);
    stamp.rotation.set(tilt, azimuth, 0, "YXZ");
    stamp.updateMatrix();
    batch.setMatrixAt(i++, stamp.matrix);
    batch.count = i;
  };
}

// A bank of firs closes the gap between the modeled village and the distant peaks.
export function winterValley(root: T.Group, snow: T.Material, height: (x: number, z: number) => number) {
  let seed = 11875;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shape = createScallopedBoughGeometry(1, 1, 7, 3.2, 20, 4);
  const fir = stamps(root, shape, new T.MeshStandardMaterial({ color: 0x132c3d }), 540);
  const canopy = stamps(root, shape, new T.MeshStandardMaterial({ color: 0x506f99 }), 540);
  const drift = stamps(root, new T.SphereGeometry(1, 18, 10), snow, 200);
  for (let i = 0; i < 180; i++) {
    const a = i * 2.39996;
    const r = 13 + rand() * 14;
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    if (z > 5 || r < 14) continue;
    const floor = height(x, z);
    const h = 1.35 + 2.75 * rand();
    for (let j = 0; j < 3; j++) {
      const w = h * (0.207 - 0.04 * j);
      const y = floor + h * (0.34 + 0.23 * j);
      fir(x, y, z, w, h * 0.46, w, a);
      canopy(x, y + h * 0.058, z, w * 0.87, h * 0.41, w * 0.87, a);
    }
    if (i % 3 === 0) drift(x, floor, z, 3 + rand(), 0.43 + rand() * 0.9, 2 + rand(), a);
  }
  for (let i = 0; i < 55; i++) {
    const a = (tau * i) / 55;
    const r = 8.3 + Math.sin(a * 6) * 0.51;
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    if (z > 0 && x > -2.8 && x < 1.5) continue;
    drift(x, height(x, z) - 0.05, z, 0.73 + rand() * 0.49, 0.21 + rand() * 0.55, 1 + rand() * 0.66, a);
  }
  for (const [x, z] of [
    [-6.8, 1.21],
    [-4.9, -1.8],
    [6.68, 2.25],
    [4.12, -6.23],
    [-3.28, 4.2],
    [4.5, 5.3],
  ]) {
    for (let i = 0; i < 5; i++) {
      const dx = x + rand() * 1.13 - 0.56,
        dz = z + rand() * 0.75 - 0.38;
      drift(
        dx,
        height(dx, dz),
        dz,
        0.43 + rand() * 0.57,
        0.11 + rand() * 0.25,
        0.28 + rand() * 0.34,
        i * 1.05
      );
    }
  }
}

export function winterBoughs(
  parent: T.Group,
  tiers: { r: number; y: number; h: number }[],
  snow: T.Material
) {
  const ellipsoid = new T.SphereGeometry(1, 10, 7);
  const bough = stamps(parent, ellipsoid, new T.MeshStandardMaterial({ color: 0x10412e }), 440);
  const mantle = stamps(parent, ellipsoid, snow, 260);
  for (const [layer, t] of tiers.entries()) {
    const count = 13 + Math.floor(t.r * 9);
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count + layer * 0.501;
      const tip = 0.732 + 0.074 * Math.cos(a * 11) + 0.033 * Math.sin(a * 17);
      const x = t.r * tip * Math.sin(a),
        z = t.r * tip * Math.cos(a);
      const y = t.y - t.h * 0.22 + 0.046 * Math.cos(a * 9);
      bough(x, y, z, t.r * 0.136, t.h * 0.126, t.r * 0.395, a, 0.51);
      for (const side of [-1, 1]) {
        bough(
          x * 1.14,
          y - 0.046,
          z * 1.14,
          t.r * 0.071,
          t.h * 0.075,
          t.r * 0.205,
          a + 0.46 * side,
          0.52
        );
      }
      if (i % 4 !== 1) {
        mantle(x * 0.91, y + t.h * 0.106, z * 0.91, t.r * 0.112, t.h * 0.076, t.r * 0.312, a, 0.51);
        mantle(x * 1.086, y + t.h * 0.023, z * 1.086, t.r * 0.097, t.h * 0.096, t.r * 0.167, a, 0.41);
      }
    }
  }
}

export function pipedGable(parent: T.Group, icing: T.Material, lodge: boolean) {
  const z = lodge ? 1.55 : 1.37;
  const y0 = lodge ? 1.72 : 1.82;
  const y1 = lodge ? 3.11 : 3.31;
  const width = lodge ? 1.66 : 1.49;
  const pearls = stamps(parent, new T.SphereGeometry(1, 9, 6), icing, 100);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const u = i / 18;
      const size = 0.088 + 0.01 * Math.cos(i * 3.8);
      pearls(s * width * (1 - u), T.MathUtils.lerp(y0, y1, u), z, size, size * 1.37, size);
    }
    for (let i = 0; i < 11; i++) {
      pearls(s * (lodge ? 1.39 : 1.32), 0.29 + i * 0.14, lodge ? 1.25 : 1.14, 0.08, 0.097, 0.077);
    }
  }
  for (let i = 0; i < 25; i++) {
    pearls(
      (i - 12) * 0.11,
      y0 + 0.048 * Math.sin(i * Math.PI * 0.5),
      lodge ? 1.146 : 1.127,
      0.075,
      0.069,
      0.067
    );
  }
  if (!lodge) return;
  for (const s of [-1, 1]) {
    const points = [
      [0, 2.086],
      [0.244, 2.44],
      [0.137, 2.584],
      [0, 2.437],
    ];
    const scroll = [
      [0, 2.086],
      [0.295, 2.28],
      [0.405, 2.177],
      [0.319, 2.11],
      [0.296, 2.156],
    ];
    for (const profile of [points, scroll]) {
      const path = new T.CatmullRomCurve3(profile.map(([x, y]) => new T.Vector3(s * x, y, 1.139)));
      parent.add(new T.Mesh(new T.TubeGeometry(path, 28, 0.034, 7), icing));
    }
  }
}
