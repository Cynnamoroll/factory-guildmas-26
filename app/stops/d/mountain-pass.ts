import * as THREE from "three";
import { gauge, lap, rail, stationEnd } from "./circuit";
import { at, batch, box, fir, group, halo, hash2, paint, sphere, type Palette } from "./world-geometry";

// Sweep a closed profile on both rails instead of joining dozens of tangent boxes at the bends.
function strip(
  parent: THREE.Group,
  material: THREE.Material,
  start: number,
  end: number,
  profile: number[][],
) {
  const steps = Math.ceil((end - start) * 3);
  const n = profile.length;
  const positions = [],
    uv = [],
    indices = [];
  for (let i = 0; i <= steps; i++) {
    const d = start + ((end - start) * i) / steps;
    for (let j = 0; j < n; j++) {
      const [side, height] = profile[j];
      const { x, z } = rail(d, side);
      positions.push(x, height, z);
      uv.push(d * 0.28, j * 0.7);
      if (i > 0 && j > 0) {
        const k = i * n + j;
        indices.push(k - n - 1, k, k - n, k - n - 1, k - 1, k);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return at(parent, new THREE.Mesh(geometry, material));
}

function forest(track: THREE.Group, m: Palette) {
  const model = group(track);
  fir(model, m, 0, 0, 0, 1);
  batch(model);
  const transforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  function plant(x: number, z: number, h: number, y: number) {
    dummy.position.set(x, y, z);
    dummy.rotation.y = hash2(x, z) * Math.PI * 2;
    dummy.scale.setScalar(h);
    dummy.updateMatrix();
    transforms.push(dummy.matrix.clone());
  }
  for (let i = 0; i < 94; i++) {
    const d = (lap * i) / 94;
    const p = rail(d, -(6.1 + hash2(i, 4) * 4.9));
    const clearing = (p.x > -0.5 && p.x < 10 && p.z > -12) || (p.x > -14 && p.x < 17 && p.z < -14);
    plant(p.x, p.z, 4.8 + hash2(i, 5) * (clearing ? 1.25 : 7.1), -5.3);
  }
  for (let i = 0; i < 142; i++) {
    const p = rail((i * lap) / 142, 19 + hash2(i, 9) * 11);
    if (p.x < -3 && p.z > 12) continue;
    plant(p.x, p.z, 6 + hash2(i, 19) * 10, -5.3);
  }
  for (const mesh of model.children) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    const trees = new THREE.InstancedMesh(mesh.geometry, mesh.material, transforms.length);
    transforms.forEach((matrix, i) => trees.setMatrixAt(i, matrix));
    track.add(trees);
  }
  model.removeFromParent();
}

function chalet(root: THREE.Group, m: Palette, x: number, z: number, angle: number) {
  const hut = group(root, x, -4.62, z);
  hut.rotation.y = angle;
  box(hut, m.wall, [4.16, 3.38, 3.61], [0, 1.68, 0]);
  for (const s of [-1, 1]) {
    const roof = group(hut, s * 1.16, 4.01, 0);
    roof.rotation.z = -s * 0.61;
    box(roof, m.pine, [2.98, 0.28, 4.37], [0, 0, 0]);
    box(roof, m.snow, [3, 0.38, 4.47], [0, 0.24, 0], 0.14);
    for (const j of [-1, 0, 1]) {
      box(hut, m.light, [0.78, 0.92, 0.02], [j * 1.22, 2.1, s * 1.82]);
      box(hut, m.iron, [0.052, 0.94, 0.04], [j * 1.22, 2.1, s * 1.83]);
      halo(hut, m.haze, 0xffa64a, 2.9, [j * 1.22, 2.1, s * 1.88], 0.53);
    }
  }
  box(hut, m.oak, [2.62, 2.62, 3.58], [0, 3.04, 0]).rotation.z = Math.PI / 4;
  box(hut, m.brick, [0.58, 2, 0.6], [1.19, 4.67, -1.3]);
}

export function mountainPass(track: THREE.Group, m: Palette) {
  const pass = group(track);
  const end = lap - 28.8;
  for (const side of [-1, 1]) {
    const s = (side * gauge) / 2;
    strip(pass, m.iron, 0, lap, [
      [s - 0.06, 0],
      [s - 0.06, 0.088],
      [s + 0.06, 0.088],
      [s + 0.06, 0],
    ]);
    const edge = side * 1.14;
    strip(pass, m.snow, stationEnd, end, [
      [edge - 0.36, -0.21],
      [edge - 0.31, 0.014],
      [edge, 0.11],
      [edge + 0.31, 0.014],
      [edge + 0.36, -0.21],
    ]);
  }
  strip(pass, m.stone, stationEnd, end, [
    [-1.68, -6.1],
    [-1.33, -0.12],
    [1.33, -0.12],
    [1.68, -6.1],
  ]);
  strip(pass, m.iron, stationEnd, end, [
    [-1.41, -0.31],
    [-1.41, -0.065],
    [1.41, -0.065],
    [1.41, -0.31],
  ]);
  const count = Math.round(lap / 0.49);
  for (let i = 0; i < count; i++) {
    const { x, z, nx, nz } = rail((i * lap) / count);
    box(pass, m.oak, [0.18, 0.075, 1.94], [x, -0.036, z]).rotation.y = Math.atan2(nx, nz);
  }
  for (let i = 0; i < 17; i++) {
    const { x, z, nx, nz } = rail(stationEnd + 1 + i * 7.72, -1.23);
    const lamp = group(pass, x, 0, z);
    lamp.rotation.y = Math.atan2(nx, nz);
    box(lamp, m.iron, [0.09, 1.65, 0.09], [0, 0.79, 0]);
    box(lamp, m.brass, [0.34, 0.12, 0.34], [0, 1.47, 0]);
    box(lamp, m.light, [0.24, 0.41, 0.24], [0, 1.73, 0]);
    box(lamp, m.iron, [0.36, 0.14, 0.36], [0, 1.99, 0]);
    halo(lamp, m.haze, 0xffa332, 1.99, [0, 1.74, 0.13], 0.77);
  }
  const ice = paint(0x35658c, 0.28, 0.26);
  box(pass, ice, [164, 0.45, 164], [6, -5.83, -13]);
  for (let j = 0; j < 64; j++) {
    const { x, z } = rail((lap * j) / 64, -8.45);
    sphere(pass, m.snow, 1, [x, -5.48, z], 10).scale.set(5.83, 0.83 + hash2(j, 7), 4.37);
    const shore = rail((lap * j) / 64, 24);
    sphere(pass, m.snow, 1, [shore.x, -5.68, shore.z], 10).scale.set(
      11.4,
      1.1 + hash2(j, 6) * 3.4,
      11.6,
    );
  }
  for (let i = 0; i < 8; i++) chalet(pass, m, -18 + i * 6, -13.5 + Math.cos(i * 4) * 3, i * 0.26);
  batch(pass);
  forest(track, m);
}
