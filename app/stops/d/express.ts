import * as THREE from "three";
import {
  at,
  batch,
  box,
  createBogieTruck,
  createDrapedSnowBlanket,
  createSpokedWheel,
  createVictorianSmokestack,
  cylinder,
  group,
  halo,
  paint,
  ring,
  rod,
  sphere,
  type Palette,
} from "./world-geometry";
import { lantern } from "./station";
import { carriage, coachOffsets, gauge } from "./circuit";
import { mountainPass } from "./mountain-pass";

function viaduct(root: THREE.Group, m: Palette) {
  const bed = group(root);
  const arch = new THREE.Shape();
  arch.moveTo(-3.2, 0);
  arch.lineTo(-2.57, 0);
  arch.absarc(0, 0, 2.57, Math.PI, 0, true);
  arch.lineTo(3.2, 0);
  arch.lineTo(3.2, 3.15);
  arch.lineTo(-3.2, 3.15);
  arch.closePath();
  const stone = new THREE.ExtrudeGeometry(arch, {
    depth: 2.7,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  for (let i = -2; i < 5; i++) {
    at(bed, new THREE.Mesh(stone, m.stone), i * 6.4, -3.42, -1.35);
    box(bed, m.stone, [1.24, 5, 2.7], [i * 6.4 - 3.2, -5.84, 0], 0.042);
    box(bed, m.iron, [1.45, 0.19, 2.91], [i * 6.4 - 3.2, -3.44, 0], 0.029);
    ring(bed, m.iron, 2.68, 0.151, [i * 6.4, -3.42, 1.355], Math.PI).scale.z = 0.55;
    for (let j = 0; j < 11; j++) {
      const a = ((j + 0.5) * Math.PI) / 11;
      box(
        bed,
        m.stone,
        [0.66, 0.265, 2.93],
        [i * 6.4 + 2.687 * Math.cos(a), -3.42 + 2.687 * Math.sin(a), 0],
        0.034,
      ).rotation.z = a - Math.PI / 2;
    }
    box(bed, m.iron, [6.4, 0.31, 2.83], [i * 6.4, -0.22, 0]);
    for (const z of [-1.15, 1.15]) {
      at(bed, createDrapedSnowBlanket(6.48, 0.74, 0.032, 0.215, i + z, m.snow), i * 6.4, -0.015, z);
    }
    const x = i * 6.4 + 0.24;
    cylinder(bed, m.iron, 0.033, 1.71, [x, 0.83, -1.23], 0.073);
    lantern(bed, m, [x, 1.8, -1.23], 0.79);
  }
  batch(bed);
}

export function railway(parent: THREE.Group, m: Palette) {
  const track = group(parent, -3.42, 0, 0.23);
  track.rotation.y = 0.895;
  viaduct(track, m);
  mountainPass(track, m);
  const express = group(track, 0, 0.094, 0);
  const engine = group(express);
  const red = paint(0xb01624, 0.36, 0.33);
  const black = paint(0x17172a, 0.46, 0.32);
  const cab = group(engine, 1.16, 0, 0);
  box(cab, red, [1.27, 1.44, 1.47], [0, 1.237, 0], 0.06);
  box(cab, m.brass, [1.32, 0.06, 1.52], [0, 0.992, 0]);
  box(cab, m.pane, [0.89, 0.685, 1.489], [0, 1.446, 0], 0.047);
  for (const x of [-0.47, 0, 0.47]) box(cab, m.brass, [0.046, 0.77, 1.535], [x, 1.445, 0]);
  box(cab, black, [1.55, 0.123, 1.74], [0, 1.974, 0], 0.049);
  at(cab, createDrapedSnowBlanket(1.63, 1.78, 0.146, 0.197, 2, m.snow), 0, 2.129, 0);
  box(engine, black, [3.93, 0.255, 1.29], [0, 0.523, 0], 0.045);
  cylinder(engine, red, 0.58, 2.41, [-0.534, 1.268, 0]).rotation.z = Math.PI / 2;
  cylinder(engine, black, 0.612, 0.67, [-1.423, 1.268, 0]).rotation.z = Math.PI / 2;
  cylinder(engine, m.iron, 0.519, 0.077, [-1.785, 1.268, 0]).rotation.z = Math.PI / 2;
  for (const x of [-1.76, -1.12, -0.5, 0.128, 0.48]) {
    ring(engine, m.brass, 0.599, 0.035, [x, 1.268, 0]).rotation.y = Math.PI / 2;
  }
  for (const z of [-0.683, 0.683]) {
    box(engine, m.brass, [3.79, 0.067, 0.17], [0, 0.72, z], 0.014);
    rod(engine, m.brass, [-1.62, 1.434, z * 0.929], [0.73, 1.434, z * 0.929], 0.026);
    for (const x of [-1.52, -0.42, 0.42])
      rod(engine, m.brass, [x, 1.432, z * 0.93], [x, 1.432, z * 0.74], 0.022);
  }
  cylinder(engine, m.brass, 0.222, 0.387, [-0.34, 1.89, 0], 0.277);
  sphere(engine, m.brass, 0.222, [-0.34, 2.08, 0]).scale.y = 0.78;
  const stack = at(engine, createVictorianSmokestack(black, m.brass), -1.32, 1.787, 0);
  cylinder(engine, m.brass, 0.301, 0.27, [-1.943, 1.335, 0]).rotation.z = Math.PI / 2;
  sphere(engine, m.light, 0.245, [-2.08, 1.335, 0]).scale.x = 0.45;
  halo(engine, m.haze, 0xffb133, 2.84, [-2.218, 1.335, 0], 1);
  halo(engine, m.haze, 0xffeab3, 1.69, [-2.22, 1.335, 0], 0.87);
  at(engine, new THREE.PointLight(0xffaf41, 6.4, 4.3), -2.62, 1.25, 0.16);
  box(engine, red, [0.23, 0.201, 1.85], [-1.941, 0.617, 0], 0.023);
  for (let i = -6; i <= 6; i++) {
    rod(
      engine,
      m.brass,
      [-2.01, 0.556, i * 0.119],
      [-2.64 + Math.abs(i) * 0.058, 0.131, i * 0.152],
      0.029,
    );
  }
  for (const sign of [-1, 1]) {
    rod(engine, red, [-2.64, 0.124, 0], [-2.29, 0.124, sign * 0.94], 0.059);
    cylinder(engine, black, 0.111, 0.218, [-2.116, 0.622, 0.777 * sign]).rotation.z = Math.PI / 2;
    const lead = at(engine, createSpokedWheel(0.246, m.iron, m.brass), -1.587, 0.25, gauge * 0.5 * sign);
    lead.rotation.z = 0.25;
  }
  const amber = new THREE.MeshBasicMaterial({ color: 0xffc561 });
  const cars = [express];
  const trucks: { truck: THREE.Group; offset: number }[] = [];
  const links: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const car = group(track, 0, 0.094, 0);
    cars.push(car);
    links.push(box(track, m.iron, [1, 0.11, 0.15], [0, 0.599, 0]));
    box(car, i % 2 ? red : m.pine, [3.856, 1.365, 1.44], [0, 1.098, 0], 0.083);
    box(car, m.brass, [3.87, 0.066, 1.47], [0, 0.817, 0]);
    box(car, black, [4.014, 0.179, 1.617], [0, 1.776, 0], 0.08);
    at(car, createDrapedSnowBlanket(4.076, 1.701, 0.172, 0.19, i + 5, m.snow), 0, 1.968, 0);
    for (let w = 0; w < 5; w++) {
      const x = (w - 2) * 0.695;
      box(car, m.brass, [0.584, 0.772, 1.461], [x, 1.29, 0], 0.041);
      box(car, w % 2 ? m.pane : amber, [0.489, 0.682, 1.499], [x, 1.29, 0], 0.032);
      box(car, m.oak, [0.494, 0.036, 1.522], [x, 1.44, 0]);
      halo(car, m.haze, 0xff8927, 1.84, [x, 1.244, 0.814], 0.35);
    }
    for (const x of [-1.16, 1.16]) {
      const truck = at(track, createBogieTruck(0.214, black, m.brass, gauge), 0, 0.094);
      trucks.push({ truck, offset: coachOffsets[i + 1] + x });
      batch(truck);
    }
    batch(car);
  }
  batch(engine);
  const wheels: THREE.Group[] = [],
    rods: THREE.Mesh[] = [];
  for (const z of [-gauge / 2, gauge / 2]) {
    for (const x of [-0.864, 0.046, 0.956]) {
      const wheel = at(express, createSpokedWheel(0.408, black, m.brass, 12), x, 0.433, z);
      ring(wheel, red, 0.36, 0.041, [0, 0, 0.043]);
      sphere(wheel, m.brass, 0.075, [0.22, 0, 0.085]);
      batch(wheel);
      wheels.push(wheel);
    }
    rods.push(box(express, m.brass, [1.98, 0.061, 0.047], [0, 0.431, z * 1.29], 0.019));
  }
  const a = new THREE.Vector3(),
    b = new THREE.Vector3();
  function move(distance: number, mileage: number) {
    cars.forEach((car, i) => {
      const pose = carriage(distance - coachOffsets[i], i ? 1.16 : 0.91);
      car.position.set(pose.x, 0.094, pose.z);
      car.rotation.y = pose.yaw;
      if (!i) return;
      const previous = cars[i - 1],
        link = links[i - 1];
      a.set(1.85, 0.5, 0).applyQuaternion(previous.quaternion).add(previous.position);
      b.set(-1.85, 0.5, 0).applyQuaternion(car.quaternion).add(car.position);
      link.position.lerpVectors(a, b, 0.5);
      link.scale.x = a.distanceTo(b);
      link.rotation.y = Math.atan2(a.z - b.z, b.x - a.x);
    });
    trucks.forEach(({ truck, offset }) => {
      const pose = carriage(distance - offset, 0.36);
      truck.position.set(pose.x, 0.094, pose.z);
      truck.rotation.y = pose.yaw;
    });
    const angle = mileage / 0.433;
    for (const wheel of wheels) wheel.rotation.z = angle;
    for (const bar of rods) {
      bar.position.x = 0.046 + Math.cos(angle) * 0.22;
      bar.position.y = 0.433 + Math.sin(angle) * 0.22;
    }
  }
  return { move, stack, track, cars };
}
