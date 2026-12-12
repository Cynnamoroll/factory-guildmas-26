"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  ORNAMENT_GIFT_TAGS,
  createBrandOrnament3D,
  createFactoryTreeTopper3D,
} from "./three-ornaments";
import styles from "../home.module.css";
import type { OrnamentBrand } from "./BrandOrnaments";

export type HeroCameraPreset = "viaduct" | "ornaments" | "locomotive";

export interface HeroTrainSceneProps {
  cameraPreset?: HeroCameraPreset;
  presetTick?: number;
  burstSignal?: number;
  onOrnamentClick?: (brand: OrnamentBrand) => void;
  onReady?: () => void;
  onUnavailable?: () => void;
  onTrainClick?: () => void;
}

function createSoftGlowTexture(
  innerColor: string,
  midColor: string,
  outerColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.38, midColor);
    grad.addColorStop(1, outerColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Reflected strips of moonlight and lantern light keep the curved metal legible as the train turns.
function createReflectionMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [at, color] of [
    [0, "#09142a"], [.31, "#5791bf"], [.36, "#e2f4ff"], [.41, "#133251"],
    [.52, "#081023"], [.57, "#8896ad"], [.62, "#182638"], [1, "#020816"],
  ] as const) sky.addColorStop(at, color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#ffda92";
  for (const x of [24, 42, 192, 324, 353, 426]) ctx.fillRect(x, 65, 13, 69);
  const map = new THREE.CanvasTexture(canvas);
  map.mapping = THREE.EquirectangularReflectionMapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function createCloudTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  for (let i = 0; i < 85; i++) {
    const angle = i * 2.4;
    const radius = 69 * Math.sqrt(i / 85);
    const x = 128 + Math.cos(angle) * radius;
    const y = 128 + Math.sin(angle) * radius;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, 20 + (37 * i) % 40);
    grad.addColorStop(0, "rgba(243,249,255,.40)");
    grad.addColorStop(.48, "rgba(192,215,240,.25)");
    grad.addColorStop(1, "rgba(156,186,221,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - 60, y - 60, 120, 120);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function makeLivery(text: string, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 288;
  const ctx = canvas.getContext("2d")!;
  ctx.strokeStyle = "#e0aa54";
  for (const margin of [8, 22]) {
    ctx.lineWidth = margin === 8 ? 9 : 3;
    ctx.beginPath();
    ctx.roundRect(margin, margin, 768 - margin * 2, 288 - margin * 2, 42);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffdc87";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = text.length > 5 ? "bold 76px Georgia,serif" : "bold 134px Georgia,serif";
  ctx.fillText(text, 384, 148, 646);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  );
}

function archShape(w: number, h: number): THREE.Shape {
  const r = w / 2;
  const yTop = h / 2 - r;
  const s = new THREE.Shape();
  s.moveTo(-r, -h / 2);
  s.lineTo(-r, yTop);
  s.absarc(0, yTop, r, Math.PI, 0, true);
  s.lineTo(r, -h / 2);
  s.closePath();
  return s;
}

function archHole(w: number, h: number): THREE.Path {
  const r = w / 2;
  const yTop = h / 2 - r;
  const p = new THREE.Path();
  p.moveTo(-r, -h / 2);
  p.lineTo(-r, yTop);
  p.absarc(0, yTop, r, Math.PI, 0, true);
  p.lineTo(r, -h / 2);
  p.closePath();
  return p;
}

/**
 * Organic bough cone: a high-segment cone whose vertices droop and scallop
 * radially, giving a ruffled snow-laden fir silhouette.
 */
function ruffledConeGeometry(
  radius: number,
  height: number,
  petals: number,
  droop: number,
  seed: number
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 24, 5, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = pos.getY(i);
    const theta = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const rn = radius > 0 ? r / radius : 0;
    const ripple = 1 + Math.sin(theta * petals + seed + (y / height) * 3.0) * 0.11 * rn;
    const ny = y - droop * rn * rn * (0.8 + 0.35 * Math.sin(theta * petals + seed));
    pos.setX(i, Math.cos(theta) * r * ripple);
    pos.setZ(i, Math.sin(theta) * r * ripple);
    pos.setY(i, ny);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Displaced coal lump with a pillowy, heaped look. */
function coalLump(radius: number, seed: number, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const j = 0.88 + 0.24 * Math.abs(Math.sin(i * 12.3 + seed));
    pos.setXYZ(i, pos.getX(i) * j, pos.getY(i) * j * 0.72, pos.getZ(i) * j);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function buildAlpineRange(
  width: number,
  depth: number,
  maxHeight: number,
  seed: number,
  rockHex: number,
  snowHex: number
): THREE.Mesh {
  const segX = 128;
  const segZ = 34;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rockColor = new THREE.Color(rockHex);
  const midColor = new THREE.Color(rockHex).lerp(new THREE.Color(0x294b58), 0.46);
  const snowColor = new THREE.Color(snowHex);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const zNorm = 1 - Math.min(1, Math.abs(z) / (depth * 0.5));
    const zEnvelope = Math.pow(zNorm, 1.35);

    // Multi-octave ridged noise: broad massifs, sharp ridgelines, crag detail
    const n1 = Math.sin(x * 0.13 + seed) * 0.5 + 0.5;
    const n2 = Math.abs(Math.sin(x * 0.25 - seed * 1.4 + z * 0.17));
    const n3 = Math.abs(Math.cos(x * 0.52 + z * 0.3 + seed * 2.1)) * 0.35;
    const n4 = Math.sin(x * 1.12 - z * 0.65 + seed) * 0.12;
    const n5 = Math.abs(Math.sin(x * 2.35 + z * 1.15 + seed * 3.7)) * 0.09;
    const n6 = Math.sin(x * 4.6 - z * 2.2 + seed * 5.3) * 0.035;
    const ridgeMask =
      0.56 +
      0.44 * Math.sin((x + 6) * 0.16 + seed * 0.7) +
      0.26 * Math.cos((x - 10) * 0.22);

    const h = Math.max(
      0,
      (Math.pow(n1 * 0.55 + n2 * 0.45, 1.45) + n3 + n4 + n5 + n6) *
        Math.max(0.22, ridgeMask) *
        maxHeight *
        zEnvelope
    );
    pos.setY(i, h);

    const snowRatio = THREE.MathUtils.clamp(
      (h / maxHeight - 0.34) * 2.3 + n4 * 0.7 + n5 * 0.5,
      0,
      1
    );
    if (snowRatio < 0.25) {
      tmpColor.copy(rockColor).lerp(midColor, snowRatio * 4);
    } else {
      tmpColor.copy(midColor).lerp(snowColor, (snowRatio - 0.25) / 0.75);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.05,
      flatShading: false,
    })
  );
}

function plantGorgeForest() {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 400;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#091321";
  ctx.fillRect(94, 12, 4, 388);
  ctx.lineCap = "round";
  for (let n = 0; n < 85; n++) {
    const y = 363 - n * 4;
    const length = (y * .2 + 6) * (.91 + .24 * Math.cos(n * 2.1));
    for (const dir of [-1, 1]) {
      const end = 96 + dir * length;
      ctx.strokeStyle = n % 3 ? "#061e26" : "#102f3c";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(96, y - length * .38);
      ctx.quadraticCurveTo(end, y + 11, end, y + 4);
      ctx.stroke();
      for (let j = 1; j <= 11; j++) {
        const x = 96 + dir * j * length / 11;
        const by = y + 6 - length * .4 * (1 - j / 11);
        ctx.lineWidth = 2 + (n + j) % 4;
        ctx.beginPath();
        ctx.moveTo(x, by);
        ctx.lineTo(x - 3 * dir, by + ((n * j) % 13));
        ctx.stroke();
      }
      if (n % 5 === 0 || n > 77) {
        ctx.strokeStyle = "#b7d2ea";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(96, y - length * .38 - 3);
        ctx.quadraticCurveTo(end - 6 * dir, y + 7, end, y);
        ctx.stroke();
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const firs = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(.54, 1).translate(0, .5, 0),
    new THREE.MeshBasicMaterial({ map, alphaTest: .45, side: THREE.DoubleSide }),
    600
  );
  const tree = new THREE.Object3D();
  let count = 0;
  for (let i = 0; i < 300; i++) {
    const x = 44 * Math.sin(i * 4.71191 + i * i * .44);
    const z = i % 2 ? 6.6 + 10 * Math.sin(i * 13.7) ** 2 : -5.7 - 10 * Math.cos(i * 11.3) ** 2;
    if (x < 1.6 && x > -6.2 || Math.abs(x) > 21 && z < 0) continue;
    tree.position.set(x, -4.93, z);
    tree.scale.setScalar(1.65 + 2.7 * Math.cos(i * 2.2) ** 2);
    for (const angle of [0, Math.PI / 2]) {
      tree.rotation.y = i * .28 + angle;
      tree.updateMatrix();
      firs.setMatrixAt(count++, tree.matrix);
    }
  }
  firs.count = count;
  return firs;
}

function createSnowSpruce(scale = 1, withLights = false): THREE.Group {
  const tree = new THREE.Group();

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3a2517, roughness: 0.95 });
  const deepPineMat = new THREE.MeshStandardMaterial({
    color: 0x10362a,
    roughness: 0.86,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xe5f0f4,
    roughness: 0.72,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.035, .18, 4, 10), barkMat);
  trunk.position.y = 2;
  tree.add(trunk);

  const needleCount = 22 * 13;
  const needles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 6), deepPineMat, needleCount);
  const frost = new THREE.InstancedMesh(needles.geometry, snowCapMat, needleCount);
  const branch = new THREE.Object3D();
  for (let i = 0; i < needleCount; i++) {
    const tier = Math.floor(i / 13);
    const height = tier / 22;
    const radius = (1.24 - height * 1.16) * (.9 + .12 * Math.cos(i * 8.03));
    const angle = i * 2.4;
    branch.position.set(
      Math.cos(angle) * radius * .47,
      .65 + 3.32 * height + .085 * Math.sin(i * 1.77),
      -Math.sin(angle) * radius * .47
    );
    branch.rotation.set(0, angle, -.42 - .19 * Math.cos(i * 1.8), "YXZ");
    branch.scale.set(radius * .59, .085 + .056 * radius, .068 + .11 * radius);
    branch.updateMatrix();
    needles.setMatrixAt(i, branch.matrix);
    branch.position.y += .08 + radius * .034;
    branch.scale.x *= .72 + .19 * Math.sin(i * 2.5);
    branch.scale.y *= .7;
    branch.scale.z *= .84;
    branch.updateMatrix();
    frost.setMatrixAt(i, branch.matrix);
  }
  tree.add(needles, frost);

  if (withLights) {
    const warmMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffba52,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    });
    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xffd78c,
      emissive: 0xf08c32,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    });
    for (let i = 0; i < 22; i++) {
      const t = i / 21;
      const angle = i * 1.45;
      const y = 0.85 + t * 2.95;
      const r = (1.0 - t * 0.78) * 1.04;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 8, 8),
        i % 3 === 0 ? amberMat : warmMat
      );
      bulb.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      tree.add(bulb);
    }
  }

  tree.scale.setScalar(scale);
  return tree;
}

interface HangingOrnamentController {
  brand: OrnamentBrand;
  pivot: THREE.Group;
  ornament: THREE.Group;
  worldCenter: THREE.Vector3;
  basePhase: number;
  swingAmp: number;
  swingAge: number;
  spinBoost: number;
}

const ORNAMENT_CROWN_Y: Record<OrnamentBrand, number> = {
  vercel: 0.54,
  factory: 0.55,
  e2e: 0.52,
  omarchy: 0.5,
};

function buildEvergreenTimberArch(glowTex: THREE.Texture): {
  archGroup: THREE.Group;
  ornaments: HangingOrnamentController[];
  fairyBulbs: THREE.Mesh[];
} {
  const archGroup = new THREE.Group();
  const ornaments: HangingOrnamentController[] = [];
  const fairyBulbs: THREE.Mesh[] = [];

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x3b271a,
    roughness: 0.88,
    metalness: 0.06,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeaf3f7,
    roughness: 0.72,
  });
  const pineDarkMat = new THREE.MeshStandardMaterial({
    color: 0x134232,
    roughness: 0.82,
  });
  const pineBrightMat = new THREE.MeshStandardMaterial({
    color: 0x1f6249,
    roughness: 0.78,
  });
  const berryMat = new THREE.MeshStandardMaterial({
    color: 0xc9353b,
    roughness: 0.28,
    emissive: 0x450b0e,
    emissiveIntensity: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe3b452,
    metalness: 0.88,
    roughness: 0.22,
  });
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x9c1a28,
    roughness: 0.38,
    metalness: 0.05,
    clearcoat: 0.6,
    clearcoatRoughness: 0.4,
  });
  const pineconeMat = new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.85 });

  // Grand overhead alpine timber beam spanning the upper foreground vista
  // Wide 16.8 span keeps both side posts cleanly outside hero & Locomotive camera corridors
  const beamSpan = 16.8;
  const beamY = 6.32;

  const topBeam = new THREE.Mesh(
    new RoundedBoxGeometry(beamSpan, 0.34, 0.36, 3, 0.07),
    timberMat
  );
  topBeam.position.set(0, beamY, 0);
  archGroup.add(topBeam);

  // Pillow snow drifts resting along the timber beam
  const beamSnow = new THREE.Mesh(
    new RoundedBoxGeometry(beamSpan + 0.12, 0.12, 0.4, 2, 0.05),
    snowMat
  );
  beamSnow.position.set(0, beamY + 0.2, 0);
  archGroup.add(beamSnow);
  for (let i = 0; i < 7; i++) {
    const drift = new THREE.Mesh(new THREE.SphereGeometry(0.24 + (i % 3) * 0.05, 10, 8), snowMat);
    drift.scale.set(1.5, 0.5, 0.95);
    drift.position.set(-beamSpan * 0.42 + i * (beamSpan * 0.14), beamY + 0.3, (i % 2) * 0.06 - 0.03);
    archGroup.add(drift);
  }

  // Sculpted side timber posts & carved knee-brace corbels framing the edges
  for (const dir of [-1, 1]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 10.5, 12),
      timberMat
    );
    post.position.set(dir * (beamSpan * 0.5 - 0.15), beamY - 5.1, 0);
    archGroup.add(post);

    // Turned collar ring around each post
    const postCollar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.045, 8, 16), timberMat);
    postCollar.rotation.x = Math.PI / 2;
    postCollar.position.set(dir * (beamSpan * 0.5 - 0.15), beamY - 1.7, 0);
    archGroup.add(postCollar);

    // Carved knee brace with a ball finial
    const brace = new THREE.Mesh(
      new RoundedBoxGeometry(1.5, 0.2, 0.22, 2, 0.06),
      timberMat
    );
    brace.position.set(dir * (beamSpan * 0.5 - 0.65), beamY - 0.65, 0);
    brace.rotation.z = dir * 0.78;
    archGroup.add(brace);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), brassMat);
    finial.position.set(dir * (beamSpan * 0.5 - 1.12), beamY - 1.12, 0);
    archGroup.add(finial);

    // Ornate brass station bracket lantern hanging from each arch pillar
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.11, 0.3, 6),
      new THREE.MeshStandardMaterial({
        color: 0xfff2c6,
        emissive: 0xffb348,
        emissiveIntensity: 2.3,
        roughness: 0.15,
      })
    );
    lantern.position.set(dir * (beamSpan * 0.5 - 0.85), beamY - 1.35, 0.12);
    archGroup.add(lantern);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.15, 6), brassMat);
    cap.position.set(dir * (beamSpan * 0.5 - 0.85), beamY - 1.15, 0.12);
    archGroup.add(cap);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffbe60,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(1.75, 1.75, 1);
    halo.position.set(dir * (beamSpan * 0.5 - 0.85), beamY - 1.35, 0.18);
    archGroup.add(halo);
  }

  // Lush multi-strand evergreen garland swag beneath the timber beam
  const swagCount = 56;
  const swagY = (t: number) =>
    beamY - 0.28 - Math.sin(t * Math.PI) * 0.55 - Math.sin(t * Math.PI * 3) * 0.08;

  for (let i = 0; i <= swagCount; i++) {
    const t = i / swagCount;
    const x = (t - 0.5) * (beamSpan - 0.9);
    const y = swagY(t);

    // Triple-clustered ruffled spruce fronds
    for (let j = 0; j < 3; j++) {
      const frond = new THREE.Mesh(
        ruffledConeGeometry(0.19 + (j === 1 ? 0.05 : 0), 0.56, 5, 0.3, i * 0.7 + j * 1.9),
        j === 1 ? pineBrightMat : pineDarkMat
      );
      frond.position.set(
        x + (j - 1) * 0.09,
        y + (j === 1 ? 0.05 : -0.02),
        (j - 1) * 0.13
      );
      frond.rotation.z = Math.PI * 0.5 + ((i + j) % 3 - 1) * 0.58;
      frond.rotation.x = ((i * 7 + j) % 5 - 2) * 0.25;
      archGroup.add(frond);
    }

    // Snow frost puff on alternating sprigs
    if (i % 3 === 0) {
      const frost = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), snowMat);
      frost.scale.set(1.3, 0.55, 1.0);
      frost.position.set(x, y + 0.16, 0.12);
      archGroup.add(frost);
    }

    // Sculpted pinecones tucked into the garland
    if (i % 6 === 3) {
      for (let c = 0; c < 2; c++) {
        const cone = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), pineconeMat);
        body.scale.set(1, 1.5, 1);
        cone.add(body);
        const coneTip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 8), pineconeMat);
        coneTip.rotation.x = Math.PI;
        coneTip.position.y = -0.13;
        cone.add(coneTip);
        const coneCap = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 12), pineconeMat);
        coneCap.rotation.x = Math.PI / 2;
        coneCap.position.y = 0.05;
        cone.add(coneCap);
        cone.position.set(x + (c - 0.5) * 0.14, y - 0.2, 0.16 + c * 0.06);
        cone.rotation.z = (c - 0.5) * 0.4;
        archGroup.add(cone);
      }
    }

    // Satin crimson bows tied across the garland
    if (i === 8 || i === 23 || i === 38) {
      const bow = new THREE.Group();
      for (const side of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 8, 18), ribbonMat);
        loop.position.set(side * 0.14, 0, 0);
        loop.rotation.set(0.3, side * 0.6, side * 0.25);
        bow.add(loop);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.02), ribbonMat);
        tail.position.set(side * 0.09, -0.19, -0.02);
        tail.rotation.z = side * 0.3;
        bow.add(tail);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), ribbonMat);
      bow.add(knot);
      bow.position.set(x, y - 0.05, 0.28);
      archGroup.add(bow);
    }

    // Crimson winter berries
    if (i % 5 === 2) {
      for (let b = 0; b < 3; b++) {
        const berry = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 8, 8),
          berryMat
        );
        berry.position.set(
          x + (b - 1) * 0.06,
          y - 0.06 + (b % 2) * 0.05,
          0.22
        );
        archGroup.add(berry);
      }
    }

    // Glowing golden 3D fairy-light bulbs strung along the garland
    if (i % 2 === 1 && i > 1 && i < swagCount - 1) {
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfff6d2,
        emissive: 0xffb94d,
        emissiveIntensity: 2.3,
        roughness: 0.15,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), bulbMat);
      bulb.position.set(x, y - 0.14, 0.24);
      archGroup.add(bulb);
      fairyBulbs.push(bulb);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffc668,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.scale.set(0.62, 0.62, 1);
      halo.position.set(x, y - 0.14, 0.26);
      archGroup.add(halo);
    }
  }

  // Hang the 4 gleaming sculpted 3D brand ornaments cleanly balanced across the evergreen arch
  const specs: Array<{
    brand: OrnamentBrand;
    x: number;
    drop: number;
    scale: number;
    phase: number;
  }> = [
    { brand: "vercel", x: -3.45, drop: 1.02, scale: .88, phase: .3 },
    { brand: "factory", x: -1.15, drop: 1.3, scale: .93, phase: 1.4 },
    { brand: "e2e", x: 1.15, drop: 1.3, scale: .92, phase: 2.5 },
    { brand: "omarchy", x: 3.45, drop: 1.02, scale: .88, phase: 3.6 },
  ];

  for (const s of specs) {
    const t = (s.x / (beamSpan - 0.9)) + 0.5;
    const anchorY = swagY(t) - 0.08;

    // Pivot sits at the garland attachment point so pendulum swings naturally!
    const pivot = new THREE.Group();
    pivot.position.set(s.x, anchorY, 0.22);

    const orn = createBrandOrnament3D(s.brand, {
      scale: s.scale,
      withString: true,
      stringLength: s.drop / s.scale - ORNAMENT_CROWN_Y[s.brand] - 0.3,
    });
    orn.position.y = -s.drop;
    pivot.add(orn);
    archGroup.add(pivot);

    ornaments.push({
      brand: s.brand,
      pivot,
      ornament: orn,
      worldCenter: new THREE.Vector3(),
      basePhase: s.phase,
      swingAmp: 0,
      swingAge: 0,
      spinBoost: 0,
    });
  }

  return { archGroup, ornaments, fairyBulbs };
}

interface TrainConsist {
  trainGroup: THREE.Group;
  cars: Array<{
    group: THREE.Group;
    arcOffset: number;
    halfWheelbase: number;
  }>;
  loco: THREE.Group;
  wheels: THREE.Object3D[];
  connectingRods: THREE.Object3D[];
  headlampLight: THREE.SpotLight;
  headlampTarget: THREE.Object3D;
  chimneyLocalOrigin: THREE.Vector3;
}

function buildSteamExpress(glowTex: THREE.Texture): TrainConsist {
  const trainGroup = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const connectingRods: THREE.Object3D[] = [];

  const crimsonMat = new THREE.MeshPhysicalMaterial({
    color: 0xbb101f,
    metalness: 0.28,
    roughness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
  });
  const spruceCarMat = new THREE.MeshPhysicalMaterial({
    color: 0x164637,
    metalness: 0.2,
    roughness: 0.25,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x182126,
    metalness: 0.74,
    roughness: 0.38,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xffbf55,
    metalness: 0.92,
    roughness: 0.19,
    emissive: 0x5c3a09,
    emissiveIntensity: 0.3,
  });
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xedf5f8,
    roughness: 0.74,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xff9a1f,
    emissive: 0xff8200,
    emissiveIntensity: 1.9,
    roughness: 0.14,
  });
  const wheelRimMat = new THREE.MeshStandardMaterial({
    color: 0xbc3838,
    metalness: 0.45,
    roughness: 0.3,
  });

  /** Spoked driving wheel with brass tire, counterweight, and hub. */
  function makeWheel(radius: number, zSide: number, xPos: number): THREE.Group {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.068, 10, 28),
      brassMat
    );
    wg.add(tire);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius * .84, .045, 8, 32),
      wheelRimMat
    );
    wg.add(rim);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, 0.16, 14),
      brassMat
    );
    hub.rotation.x = Math.PI / 2;
    wg.add(hub);
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(radius * 0.86, 0.051, 0.08),
        wheelRimMat
      );
      spoke.position.set(Math.cos(a) * radius * 0.46, Math.sin(a) * radius * 0.46, 0);
      spoke.rotation.z = a;
      wg.add(spoke);
    }
    // Counterweight chunk on the rim, rotates with the wheel
    const counterweight = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.42, radius * 0.3, 0.09),
      ironMat
    );
    counterweight.position.set(0, -radius * 0.62, 0);
    wg.add(counterweight);
    wg.userData.radius = radius;
    wg.position.set(xPos, radius, zSide);
    return wg;
  }

  /** Arched, brass-framed window for cab and Pullman coaches. */
  function makeArchedWindow(w: number, h: number): THREE.Group {
    const win = new THREE.Group();
    const frameShape = archShape(w + 0.14, h + 0.14);
    frameShape.holes.push(archHole(w, h));
    const frame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(frameShape, { depth: 0.05, bevelEnabled: false }),
      brassMat
    );
    win.add(frame);
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(archShape(w, h)), warmWindowMat);
    glass.position.z = 0.028;
    win.add(glass);
    const light = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xff9932,
      opacity: .46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    light.position.set(0, .08, .08);
    light.scale.set(w * 2.45, h * 2.3, 1);
    win.add(light);
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.04, h * 0.92, 0.03), ironMat);
    mullion.position.z = 0.045;
    win.add(mullion);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(w, .03, .03), brassMat);
    cross.position.set(0, h * .12, .05);
    win.add(cross);
    return win;
  }

  // === 1. HERO LOCOMOTIVE (centered around x = +2.8 inside trainGroup) ===
  const loco = new THREE.Group();
  loco.position.x = 2.8;

  const chassis = new THREE.Mesh(new RoundedBoxGeometry(5.8, 0.42, 1.72, 2, 0.06), ironMat);
  chassis.position.set(0, 0.65, 0);
  loco.add(chassis);

  for (const z of [-0.92, 0.92]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.08, 0.18), brassMat);
    board.position.set(0.05, 0.88, z);
    loco.add(board);
  }

  // Curved brass handrails sweeping along the boiler with stanchions
  for (const z of [-0.79, 0.79]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.55, 2.1, z),
      new THREE.Vector3(1.6, 2.2, z),
      new THREE.Vector3(0.6, 2.22, z),
      new THREE.Vector3(-0.4, 2.14, z),
      new THREE.Vector3(-0.9, 2.05, z),
    ]);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 24, 0.022, 8), brassMat);
    loco.add(rail);
    for (const sx of [2.3, 1.2, 0.1, -0.75]) {
      const stanchion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.42, 6),
        brassMat
      );
      stanchion.position.set(sx, 1.95, z);
      loco.add(stanchion);
    }
  }

  const boiler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.76, 3.0, 32),
    crimsonMat
  );
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(0.45, 1.68, 0);
  loco.add(boiler);

  const smokebox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.79, 0.79, 1.05, 32),
    ironMat
  );
  smokebox.rotation.z = Math.PI / 2;
  smokebox.position.set(2.35, 1.68, 0);
  loco.add(smokebox);

  // Dished lathe-turned smokebox door with rivet ring
  const doorProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.5, 0.02),
    new THREE.Vector2(0.68, 0.06),
    new THREE.Vector2(0.76, 0.14),
  ];
  const smokeboxDoor = new THREE.Mesh(new THREE.LatheGeometry(doorProfile, 24), ironMat);
  smokeboxDoor.rotation.z = -Math.PI / 2;
  smokeboxDoor.position.set(2.88, 1.68, 0);
  loco.add(smokeboxDoor);
  for (let ri = 0; ri < 10; ri++) {
    const a = (ri / 10) * Math.PI * 2;
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), brassMat);
    rivet.position.set(2.99, 1.68 + Math.sin(a) * 0.62, Math.cos(a) * 0.62);
    loco.add(rivet);
  }

  // Riveted brass boiler bands
  for (const bx of [-0.7, 0.15, 1.0, 1.82]) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.778, 0.038, 10, 32),
      brassMat
    );
    band.rotation.y = Math.PI / 2;
    band.position.set(bx, 1.68, 0);
    loco.add(band);
    for (let ri = 0; ri < 8; ri++) {
      const a = (ri / 8) * Math.PI * 2;
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), brassMat);
      rivet.position.set(bx, 1.68 + Math.sin(a) * 0.79, Math.cos(a) * 0.79);
      loco.add(rivet);
    }
  }

  // Lathe-turned brass steam dome
  const steamDomeProfile = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.35, 0.05),
    new THREE.Vector2(0.34, 0.16),
    new THREE.Vector2(0.28, 0.3),
    new THREE.Vector2(0.18, 0.42),
    new THREE.Vector2(0.07, 0.48),
    new THREE.Vector2(0.0, 0.5),
  ];
  const steamDome = new THREE.Mesh(new THREE.LatheGeometry(steamDomeProfile, 24), brassMat);
  steamDome.position.set(0.15, 2.4, 0);
  loco.add(steamDome);

  // Lathe-turned crimson sand dome
  const sandDomeProfile = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.27, 0.04),
    new THREE.Vector2(0.26, 0.14),
    new THREE.Vector2(0.2, 0.26),
    new THREE.Vector2(0.1, 0.34),
    new THREE.Vector2(0.0, 0.37),
  ];
  const sandDome = new THREE.Mesh(new THREE.LatheGeometry(sandDomeProfile, 22), crimsonMat);
  sandDome.position.set(1.15, 2.38, 0);
  loco.add(sandDome);

  // Curved copper steam pipes from the dome down to the running boards
  for (const zSide of [-1, 1]) {
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.15, 2.55, 0.18 * zSide),
      new THREE.Vector3(0.55, 2.44, 0.48 * zSide),
      new THREE.Vector3(0.9, 2.12, 0.66 * zSide),
      new THREE.Vector3(1.15, 1.55, 0.74 * zSide),
    ]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 20, 0.028, 8), brassMat);
    loco.add(pipe);
  }

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 14), brassMat);
  bell.position.set(1.7, 2.56, 0);
  loco.add(bell);
  const bellHanger = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 8, 14), brassMat);
  bellHanger.position.set(1.7, 2.7, 0);
  loco.add(bellHanger);

  // Flared lathe-turned smokestack with brass lip
  const stackProfile = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.2, 0.14),
    new THREE.Vector2(0.19, 0.5),
    new THREE.Vector2(0.23, 0.72),
    new THREE.Vector2(0.33, 0.88),
    new THREE.Vector2(0.46, 1.0),
    new THREE.Vector2(0.52, 1.08),
    new THREE.Vector2(0.47, 1.14),
    new THREE.Vector2(0.38, 1.16),
  ];
  const smokestack = new THREE.Mesh(new THREE.LatheGeometry(stackProfile, 24), ironMat);
  smokestack.position.set(2.35, 2.42, 0);
  loco.add(smokestack);
  const stackRim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 10, 24), brassMat);
  stackRim.rotation.x = Math.PI / 2;
  stackRim.position.set(2.35, 3.56, 0);
  loco.add(stackRim);

  // Front Christmas Wreath
  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(0.37, 0.09, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x1a5f3e, roughness: 0.8 })
  );
  wreath.rotation.y = Math.PI / 2;
  wreath.position.set(3.02, 1.66, 0);
  loco.add(wreath);

  const wreathPine = new THREE.MeshStandardMaterial({ color: 0x0d5832, roughness: .74 });
  const needles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), wreathPine, 84);
  const sprig = new THREE.Object3D();
  for (let i = 0; i < needles.count; i++) {
    const angle = i * Math.PI * 2 / needles.count;
    const dist = .39 + .052 * Math.cos(i * Math.PI);
    sprig.position.set(3.1, 1.66 + Math.cos(angle) * dist, Math.sin(angle) * dist);
    sprig.rotation.x = angle + (i % 2 ? .9 : -.9);
    sprig.scale.set(.06, .15, .044);
    sprig.updateMatrix();
    needles.setMatrixAt(i, sprig.matrix);
    if (i % 7 === 0) {
      const berry = new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 8), i % 2 ? crimsonMat : brassMat);
      berry.position.copy(sprig.position);
      berry.position.x += .05;
      loco.add(berry);
    }
  }
  loco.add(needles);
  for (const side of [-1, 1]) {
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(.11, .048, 10, 24), crimsonMat);
    ribbon.rotation.set(side * .4, Math.PI / 2, 0);
    ribbon.scale.x = 1.42;
    ribbon.position.set(3.17, 1.28, side * .14);
    loco.add(ribbon);
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.745, .032, 10, 48), brassMat);
  rim.rotation.y = Math.PI / 2;
  rim.position.set(3.02, 1.68, 0);
  loco.add(rim);

  // Brass headlamp
  const lampHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.2, 0.44, 20),
    brassMat
  );
  lampHousing.rotation.z = Math.PI / 2;
  lampHousing.position.set(2.96, 2.38, 0);
  loco.add(lampHousing);

  const lampGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.21, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff9db })
  );
  lampGlass.rotation.y = Math.PI / 2;
  lampGlass.position.set(3.19, 2.38, 0);
  loco.add(lampGlass);

  const lampHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffce78,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  lampHalo.scale.set(1.65, 1.65, 1);
  lampHalo.position.set(3.28, 2.38, 0);
  loco.add(lampHalo);

  // Real SpotLight sweeping ahead of the locomotive
  const headlampLight = new THREE.SpotLight(0xffc970, 28, 26, Math.PI / 5, 0.55, 1.2);
  headlampLight.position.set(3.25, 2.4, 0);
  const headlampTarget = new THREE.Object3D();
  headlampTarget.position.set(13.0, 0.2, 0);
  loco.add(headlampTarget);
  headlampLight.target = headlampTarget;
  loco.add(headlampLight);

  // Warm cab & boiler point light traveling with the locomotive
  const locoWarmLight = new THREE.PointLight(0xffa94c, 7.5, 12, 1.5);
  locoWarmLight.position.set(-0.6, 2.2, 2.2);
  loco.add(locoWarmLight);

  // Sculpted slanted-bar cowcatcher fanning outward in a V
  const cowFrame = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.02, 4), ironMat);
  cowFrame.rotation.z = -Math.PI / 2;
  cowFrame.rotation.x = Math.PI / 4;
  cowFrame.scale.set(0.72, 1, 1.08);
  cowFrame.position.set(3.35, 0.56, 0);
  loco.add(cowFrame);
  for (let b = -4; b <= 4; b++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.05, 8), brassMat);
    bar.position.set(3.38, 0.52, b * 0.17);
    bar.rotation.z = -0.5;
    bar.rotation.y = -b * 0.06;
    loco.add(bar);
  }
  const cowCrossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.6), ironMat);
  cowCrossBeam.position.set(3.18, 0.82, 0);
  loco.add(cowCrossBeam);

  // Engineer's Cab with arched brass-framed windows
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.9, 2.08, 1.9, 3, 0.08), crimsonMat);
  cab.position.set(-1.9, 1.92, 0);
  loco.add(cab);

  const cabBrassTrim = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 0.08, 1.96),
    brassMat
  );
  cabBrassTrim.position.set(-1.9, 1.25, 0);
  loco.add(cabBrassTrim);

  for (const z of [-0.96, 0.96]) {
    const cabWin = makeArchedWindow(0.82, 0.95);
    cabWin.position.set(-1.86, 2.14, z);
    if (z < 0) cabWin.rotation.y = Math.PI;
    loco.add(cabWin);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.05), brassMat);
    sill.position.set(-1.86, 1.6, z);
    loco.add(sill);
  }

  function coachRoof(length: number, width: number, rise: number) {
    const profile = new THREE.Shape();
    profile.moveTo(-width / 2, 0);
    profile.quadraticCurveTo(0, 2 * rise, width / 2, 0);
    profile.closePath();
    const roof = new THREE.Mesh(
      new THREE.ExtrudeGeometry(profile, {
        depth: length, bevelThickness: .04, bevelSize: .04, bevelSegments: 3,
      }),
      ironMat
    );
    roof.rotation.y = Math.PI / 2;
    const frost = new THREE.Mesh(roof.geometry, snowRoofMat);
    frost.scale.set(.98, .9, 1.004);
    frost.position.set(0, .095, -.002 * length);
    roof.add(frost);
    return roof;
  }
  const cabRoof = coachRoof(2.38, 2.25, .43);
  cabRoof.position.set(-3.12, 2.98, 0);
  loco.add(cabRoof);
  const numberPlate = makeLivery("№ 25", 1.17, .34);
  for (const side of [-1, 1]) {
    const plate = numberPlate.clone();
    plate.rotation.y = side === 1 ? 0 : Math.PI;
    plate.position.set(-1.9, 1.45, .963 * side);
    loco.add(plate);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.32, .055, .065), brassMat);
    rail.position.set(-1.92, 2.97, 1.1 * side);
    loco.add(rail);
  }

  for (const z of [-0.88, 0.88]) {
    for (const x of [-1.6, -0.35, 0.9]) {
      const w = makeWheel(0.56, z, x);
      loco.add(w);
      wheels.push(w);
    }
    const pilotW = makeWheel(0.36, z, 2.22);
    loco.add(pilotW);
    wheels.push(pilotW);

    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .85, 24), ironMat);
    cylinder.rotation.z = Math.PI / 2;
    cylinder.position.set(1.78, .82, z);
    loco.add(cylinder);
    for (const x of [1.38, 2.18]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(.205, .205, .055, 24), brassMat);
      flange.rotation.z = Math.PI / 2;
      flange.position.set(x, .82, z);
      loco.add(flange);
    }
    const steamLine = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(2.18, 1.63, z * .84),
        new THREE.Vector3(2.08, 1.43, z),
        new THREE.Vector3(1.83, 1.23, z * 1.06),
        new THREE.Vector3(1.83, .92, z * 1.06),
      ]), 14, .069, 10),
      brassMat
    );
    loco.add(steamLine);

    const rod = new THREE.Mesh(new RoundedBoxGeometry(2.75, 0.09, 0.06, 2, 0.03), brassMat);
    rod.position.set(-0.35, 0.56, z + (z > 0 ? 0.09 : -0.09));
    for (const dx of [-1.25, 0, 1.25]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .105, 12), brassMat);
      pin.rotation.x = Math.PI / 2;
      pin.position.x = dx;
      rod.add(pin);
    }
    loco.add(rod);
    connectingRods.push(rod);
  }

  trainGroup.add(loco);

  // === 2. COAL TENDER (flanged, with sculpted heaped coal) ===
  const tender = new THREE.Group();
  tender.position.x = -2.05;
  const tenderFrame = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.34, 1.72, 2, 0.05), ironMat);
  tenderFrame.position.y = 0.58;
  tender.add(tenderFrame);
  const tenderBody = new THREE.Mesh(new RoundedBoxGeometry(3.0, 1.32, 1.78, 3, 0.07), crimsonMat);
  tenderBody.position.y = 1.4;
  tender.add(tenderBody);
  const expressPlate = makeLivery("DROID EXPRESS", 2.67, .89);
  for (const side of [-1, 1]) {
    const plate = expressPlate.clone();
    plate.rotation.y = side === 1 ? 0 : Math.PI;
    plate.position.set(0, 1.4, .9 * side);
    tender.add(plate);
  }
  const tenderTrim = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.1, 1.84), brassMat);
  tenderTrim.position.y = 2.04;
  tender.add(tenderTrim);
  // Outward-flared rim flanges
  for (const z of [-0.92, 0.92]) {
    const flange = new THREE.Mesh(new THREE.BoxGeometry(3.06, 0.1, 0.16), crimsonMat);
    flange.position.set(0, 2.1, z);
    flange.rotation.x = z > 0 ? 0.35 : -0.35;
    tender.add(flange);
  }
  for (const x of [-1.52, 1.52]) {
    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 1.8), crimsonMat);
    flange.position.set(x, 2.1, 0);
    flange.rotation.z = x > 0 ? -0.35 : 0.35;
    tender.add(flange);
  }
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.92 });
  for (let i = 0; i < 9; i++) {
    const lump = coalLump(0.34 + (i % 3) * 0.07, i * 1.7, coalMat);
    lump.position.set(
      -0.95 + (i % 3) * 0.85 + Math.sin(i * 3.1) * 0.12,
      2.16 + Math.abs(Math.sin(i * 1.3)) * 0.14,
      ((Math.floor(i / 3) % 3) - 1) * 0.45 + Math.cos(i * 2.2) * 0.08
    );
    tender.add(lump);
  }
  // Snow dusting settled on the coal heap
  for (let i = 0; i < 3; i++) {
    const dust = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), snowRoofMat);
    dust.scale.set(1.3, 0.35, 1.0);
    dust.position.set(-0.8 + i * 0.8, 2.44, (i % 2) * 0.3 - 0.15);
    tender.add(dust);
  }
  for (const z of [-0.88, 0.88]) {
    for (const wx of [-0.95, 0.95]) {
      const w = makeWheel(0.4, z, wx);
      tender.add(w);
      wheels.push(w);
    }
  }
  trainGroup.add(tender);

  // Brass drawbar linking tender cleanly to locomotive cab on curves
  const tenderCoupler = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.24), brassMat);
  tenderCoupler.position.set(1.78, 0.64, 0);
  tender.add(tenderCoupler);

  // === 3. THREE ILLUMINATED PULLMAN PASSENGER CARRIAGES ===
  const carriages: THREE.Group[] = [];
  const carriageXs = [-7.05, -12.75, -18.45];
  for (let idx = 0; idx < carriageXs.length; idx++) {
    const cx = carriageXs[idx];
    const car = new THREE.Group();
    car.position.x = cx;
    carriages.push(car);

    const carChassis = new THREE.Mesh(new RoundedBoxGeometry(5.1, 0.34, 1.76, 2, 0.05), ironMat);
    carChassis.position.y = 0.58;
    car.add(carChassis);
    const carBody = new THREE.Mesh(new RoundedBoxGeometry(4.85, 1.78, 1.84, 4, 0.09), spruceCarMat);
    carBody.position.y = 1.64;
    car.add(carBody);
    const waist = new THREE.Mesh(new THREE.BoxGeometry(4.92, 0.08, 1.88), brassMat);
    waist.position.y = 1.15;
    car.add(waist);

    const roof = coachRoof(4.93, 2.06, .36);
    roof.position.set(-2.46, 2.51, 0);
    car.add(roof);

    for (const z of [-0.935, 0.935]) {
      // Molded brass arched windows with warm glass
      for (const wx of [-1.62, -0.54, 0.54, 1.62]) {
        const win = makeArchedWindow(0.64, 0.88);
        win.position.set(wx, 1.7, z);
        if (z < 0) win.rotation.y = Math.PI;
        car.add(win);

        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.05), brassMat);
        sill.position.set(wx, 1.16, z);
        car.add(sill);
      }
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffdf91 });
      const pins = Array.from({ length: 17 }, (_, i) => new THREE.Vector3(
        -2.2 + i * .275, 2.5 - Math.abs(Math.sin(i * Math.PI / 8)) * .21, z * 1.08
      ));
      const swag = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pins), 30, .054, 8),
        spruceCarMat
      );
      car.add(swag);
      for (const pin of pins) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(.038, 8, 8), bulbMat);
        bulb.position.copy(pin);
        bulb.position.z += Math.sign(z) * .056;
        car.add(bulb);
      }
    }

    // Wrought-iron vestibule railings at both carriage ends
    for (const ex of [-2.42, 2.42]) {
      for (const pz of [-0.6, 0, 0.6]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 6), ironMat);
        post.position.set(ex, 1.05, pz);
        car.add(post);
      }
      for (const ry of [1.36, 1.08]) {
        const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.32, 6), ironMat);
        railBar.rotation.x = Math.PI / 2;
        railBar.position.set(ex, ry, 0);
        car.add(railBar);
      }
    }

    if (idx === 0) {
      const carLight = new THREE.PointLight(0xffb554, 5.2, 13, 1.6);
      carLight.position.set(0, 2.0, 2.4);
      car.add(carLight);
    }

    const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.24), brassMat);
    coupler.position.set(2.75, 0.65, 0);
    car.add(coupler);

    // Bogie frames with paired spoked wheels
    for (const bogieX of [-1.5, 1.5]) {
      const bogie = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.28, 1.7, 2, 0.05), ironMat);
      bogie.position.set(bogieX, 0.52, 0);
      car.add(bogie);
      for (const z of [-0.88, 0.88]) {
        for (const off of [-0.45, 0.45]) {
          const w = makeWheel(0.38, z, bogieX + off);
          car.add(w);
          wheels.push(w);
        }
      }
    }
    trainGroup.add(car);
  }

  trainGroup.traverse((c) => {
    c.userData.isTrain = true;
  });

  const chimneyLocalOrigin = new THREE.Vector3(2.35, 3.66, 0);
  const cars: TrainConsist["cars"] = [
    { group: loco, arcOffset: 0, halfWheelbase: 1.75 },
    { group: tender, arcOffset: 4.98, halfWheelbase: 0.95 },
    { group: carriages[0], arcOffset: 10.05, halfWheelbase: 1.55 },
    { group: carriages[1], arcOffset: 15.8, halfWheelbase: 1.55 },
    { group: carriages[2], arcOffset: 21.55, halfWheelbase: 1.55 },
  ];
  return {
    trainGroup,
    cars,
    loco,
    wheels,
    connectingRods,
    headlampLight,
    headlampTarget,
    chimneyLocalOrigin,
  };
}

function makeAshlarTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#424244";
  ctx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 4; col++) {
      const x = col * 128 + (row % 2) * 64;
      const y = row * 64;
      const gradient = ctx.createLinearGradient(x, y, x, y + 64);
      const level = 69 + 9 * Math.sin(row * 43 + col * 4);
      gradient.addColorStop(0, "#f5eee2");
      gradient.addColorStop(.16, `hsl(28 8% ${level + 10}%)`);
      gradient.addColorStop(1, `hsl(35 8% ${level}%)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, 124, 60, 6);
      ctx.fill();
    }
  }
  for (let i = 0; i < 42000; i++) {
    ctx.fillStyle = i % 2 ? "#07050633" : "#ffffff22";
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function buildAlpineViaduct(glowTex: THREE.Texture): THREE.Group {
  const viaduct = new THREE.Group();

  const ashlar = makeAshlarTexture();
  ashlar.repeat.set(2, 1);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x637181,
    map: ashlar, bumpMap: ashlar, bumpScale: .12,
    roughness: 0.9,
    metalness: 0.08,
  });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0x415761,
    roughness: 0.8,
    metalness: 0.1,
  });
  const snowLedgeMat = new THREE.MeshStandardMaterial({
    color: 0xe8f2f5,
    roughness: 0.75,
  });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xc5d4db,
    metalness: 0.9,
    roughness: 0.22,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd8a852,
    metalness: 0.86,
    roughness: 0.26,
  });
  const ironDarkMat = new THREE.MeshStandardMaterial({
    color: 0x162226,
    metalness: 0.7,
    roughness: 0.4,
  });
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe4f0,
    transparent: true,
    opacity: 0.62,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    emissive: 0x24455a,
    emissiveIntensity: 0.3,
  });

  const span = 49;
  const deck = new THREE.Mesh(new RoundedBoxGeometry(span, 0.74, 3.55, 2, 0.08), stoneMat);
  deck.position.set(0, -0.37, 0);
  viaduct.add(deck);

  for (const z of [-1.62, 1.62]) {
    const parapet = new THREE.Mesh(
      new RoundedBoxGeometry(span, 0.4, 0.26, 2, 0.06),
      stoneTrimMat
    );
    parapet.position.set(0, z > 0 ? -.1 : .14, z);
    viaduct.add(parapet);

    const snowCap = new THREE.Mesh(
      new RoundedBoxGeometry(span, 0.13, 0.34, 2, 0.05),
      snowLedgeMat
    );
    snowCap.position.set(0, z > 0 ? .15 : .4, z);
    viaduct.add(snowCap);

    if (z > 0) continue;
    for (let x = -22.5; x <= 22.5; x += 2.5) {
      const fencePost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.034, 0.52, 8),
        ironDarkMat
      );
      fencePost.position.set(x, 0.72, z);
      viaduct.add(fencePost);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(46.5, 0.05, 0.06), ironDarkMat);
    topRail.position.set(0, 0.99, z);
    viaduct.add(topRail);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(46.5, 0.032, 0.05), ironDarkMat);
    midRail.position.set(0, 0.72, z);
    viaduct.add(midRail);
  }

  // Pillow snowdrifts heaped along both parapets
  for (let i = 0; i < 12; i++) {
    const drift = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), snowLedgeMat);
    drift.scale.set(1.6, 0.42, 0.8);
    drift.position.set(
      -21.5 + ((i * 3.9) % 43),
      i % 2 ? .52 : .24,
      (i % 2 === 0 ? 1.62 : -1.62) + Math.sin(i * 2.1) * 0.05
    );
    viaduct.add(drift);
  }

  // Translucent crystal icicles hanging beneath the front cornice
  for (let i = 0; i < 18; i++) {
    const h = 0.4 + Math.abs(Math.sin(i * 3.7)) * 0.65;
    const icicle = new THREE.Mesh(
      new THREE.ConeGeometry(0.05 + Math.abs(Math.sin(i * 1.9)) * 0.045, h, 8),
      icicleMat
    );
    icicle.rotation.x = Math.PI;
    icicle.position.set(-22 + i * 2.55 + Math.sin(i * 5.3) * 0.4, -0.74 - h / 2 + 0.04, 1.72);
    viaduct.add(icicle);
  }

  const pierXs = [-24.5, -17.5, -10.5, -3.5, 3.5, 10.5, 17.5, 24.5];
  for (const px of pierXs) {
    // Tapered square pier (4-sided cylinder) with beveled capital
    const pier = new THREE.Mesh(
      new THREE.CylinderGeometry(1.24, 1.62, 10.4, 4, 1),
      stoneMat
    );
    pier.rotation.y = Math.PI / 4;
    pier.position.set(px, -5.7, 0);
    viaduct.add(pier);

    const capitalLow = new THREE.Mesh(
      new RoundedBoxGeometry(2.05, 0.24, 3.55, 2, 0.06),
      stoneTrimMat
    );
    capitalLow.position.set(px, -0.95, 0);
    viaduct.add(capitalLow);
    const capitalHigh = new THREE.Mesh(
      new RoundedBoxGeometry(2.3, 0.26, 3.7, 2, 0.07),
      stoneTrimMat
    );
    capitalHigh.position.set(px, -0.7, 0);
    viaduct.add(capitalHigh);

    // Vintage lamp posts on far parapet (keep outer tunnel-portal piers clear)
    if (Math.abs(px) < 22) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.075, 2.35, 10),
        ironDarkMat
      );
      post.position.set(px, 1.48, -1.58);
      viaduct.add(post);

      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.11, 0.32, 6),
        new THREE.MeshStandardMaterial({
          color: 0xfff3c8,
          emissive: 0xffb34b,
          emissiveIntensity: 2.5,
          roughness: 0.14,
        })
      );
      lantern.position.set(px, 2.75, -1.58);
      viaduct.add(lantern);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), brassMat);
      cap.position.set(px, 2.98, -1.58);
      viaduct.add(cap);

      const lampHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffc062,
          transparent: true,
          opacity: 0.76,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      lampHalo.scale.set(2.0, 2.0, 1);
      lampHalo.position.set(px, 2.75, -1.52);
      viaduct.add(lampHalo);
    }
  }

  for (let i = 0; i < pierXs.length - 1; i++) {
    const midX = (pierXs[i] + pierXs[i + 1]) / 2;
    const archRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.75, 0.36, 10, 26, Math.PI),
      stoneTrimMat
    );
    archRing.position.set(midX, -3.5, 1.5);
    viaduct.add(archRing);

    const archInner = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.14, 8, 24, Math.PI),
      stoneMat
    );
    archInner.position.set(midX, -3.5, 1.52);
    viaduct.add(archInner);

    const archBack = archRing.clone();
    archBack.position.z = -1.5;
    viaduct.add(archBack);

    const archInnerBack = archInner.clone();
    archInnerBack.position.z = -1.52;
    viaduct.add(archInnerBack);

    // Beveled granite keystone with pyramid cap and foot
    const keystone = new THREE.Mesh(
      new RoundedBoxGeometry(0.55, 0.78, 0.48, 2, 0.05),
      stoneTrimMat
    );
    keystone.position.set(midX, -0.78, 1.56);
    viaduct.add(keystone);

    const keystoneCap = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.28, 4),
      stoneTrimMat
    );
    keystoneCap.rotation.y = Math.PI / 4;
    keystoneCap.position.set(midX, -0.28, 1.56);
    viaduct.add(keystoneCap);

    const keystoneFoot = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.16, 0.56),
      stoneTrimMat
    );
    keystoneFoot.position.set(midX, -1.22, 1.56);
    viaduct.add(keystoneFoot);

    const spandrel = new THREE.Mesh(
      new RoundedBoxGeometry(5.5, 1.25, 3.08, 2, 0.06),
      stoneMat
    );
    spandrel.position.set(midX, -1.22, 0);
    viaduct.add(spandrel);
  }

  // Continuous iron rails and timber sleepers are laid along the full closed alpine spline
  void tieMat;
  void railMat;

  return viaduct;
}

const EAST_TUNNEL_RANGE: readonly [number, number] = [0.146, 0.296];
const WEST_TUNNEL_RANGE: readonly [number, number] = [0.704, 0.854];

function wrapUnit(u: number): number {
  return ((u % 1) + 1) % 1;
}

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Smooth 0..1 proximity weight for East & West alpine stone tunnel galleries. */
function getTunnelFactor(u: number, ramp = 0.056): number {
  const w = wrapUnit(u);
  const weightFor = ([a, b]: readonly [number, number]) => {
    if (w >= a && w <= b) return 1;
    if (w < a && w > a - ramp) return smoothstep01((w - (a - ramp)) / ramp);
    if (w > b && w < b + ramp) return smoothstep01((b + ramp - w) / ramp);
    return 0;
  };
  return Math.max(weightFor(EAST_TUNNEL_RANGE), weightFor(WEST_TUNNEL_RANGE));
}

function isInsideTunnelU(u: number, pad = 0.004): boolean {
  const w = wrapUnit(u);
  return (
    (w >= EAST_TUNNEL_RANGE[0] - pad && w <= EAST_TUNNEL_RANGE[1] + pad) ||
    (w >= WEST_TUNNEL_RANGE[0] - pad && w <= WEST_TUNNEL_RANGE[1] + pad)
  );
}

/**
 * Builds the 100% physically continuous closed oval alpine railway loop:
 * - Front hero straight along z = 0 (x = -23..+23) across the stone viaduct
 * - Smooth R = 11 East & West alpine curves through vaulted stone tunnel galleries
 * - Back moonlit alpine canyon pass at z = -22 overlooking the valley & frozen river
 */
function createAlpineLoopCurve(): {
  trackCurve: THREE.CatmullRomCurve3;
  loopLength: number;
} {
  const halfStraight = 23.0;
  const radius = 11.0;
  const pts: THREE.Vector3[] = [];

  // Front straight East half: (0, 0) -> (+23, 0)
  for (let x = 0; x < halfStraight; x += 2.3) {
    pts.push(new THREE.Vector3(x, 0, 0));
  }
  // East semicircle: (+23, 0) -> (+34, -11) -> (+23, -22)
  const arcSteps = 14;
  for (let i = 0; i <= arcSteps; i++) {
    const a = (i / arcSteps) * Math.PI;
    pts.push(
      new THREE.Vector3(
        halfStraight + Math.sin(a) * radius,
        0,
        -radius + Math.cos(a) * radius
      )
    );
  }
  // Back alpine pass straight: (+23, -22) -> (-23, -22)
  for (let x = halfStraight - 2.3; x > -halfStraight; x -= 2.3) {
    pts.push(new THREE.Vector3(x, 0, -radius * 2));
  }
  // West semicircle: (-23, -22) -> (-34, -11) -> (-23, 0)
  for (let i = 0; i <= arcSteps; i++) {
    const a = (i / arcSteps) * Math.PI;
    pts.push(
      new THREE.Vector3(
        -halfStraight - Math.sin(a) * radius,
        0,
        -radius - Math.cos(a) * radius
      )
    );
  }
  // Front straight West half: (-23, 0) -> (0, 0)
  for (let x = -halfStraight + 2.3; x < -0.5; x += 2.3) {
    pts.push(new THREE.Vector3(x, 0, 0));
  }

  const trackCurve = new THREE.CatmullRomCurve3(pts, true, "centripetal");
  trackCurve.arcLengthDivisions = 640;
  const loopLength = trackCurve.getLength();
  return { trackCurve, loopLength };
}

/** Computes centerline point, unit horizontal tangent, and outward horizontal normal. */
function sampleLoopFrame(
  trackCurve: THREE.CatmullRomCurve3,
  u: number,
  posOut: THREE.Vector3,
  tanOut: THREE.Vector3,
  outNormOut: THREE.Vector3
) {
  const w = wrapUnit(u);
  trackCurve.getPointAt(w, posOut);
  trackCurve.getTangentAt(w, tanOut);
  tanOut.y = 0;
  tanOut.normalize();
  // Outward normal for the counter-clockwise oval (+X on front -> +Z outward)
  outNormOut.set(-tanOut.z, 0, tanOut.x);
}

/**
 * Builds a swept quad-strip BufferGeometry along trackCurve[uStart..uEnd] from a 2D cross-section
 * profile of [lateralOffset, y] pairs.
 */
function buildSweptStripGeometry(
  trackCurve: THREE.CatmullRomCurve3,
  uStart: number,
  uEnd: number,
  steps: number,
  profile: Array<[number, number]>,
  flipWinding = false
): THREE.BufferGeometry {
  const pCount = profile.length;
  const positions = new Float32Array((steps + 1) * pCount * 3);
  const uvs = new Float32Array((steps + 1) * pCount * 2);
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let i = 0; i <= steps; i++) {
    const u = THREE.MathUtils.lerp(uStart, uEnd, i / steps);
    sampleLoopFrame(trackCurve, u, pos, tan, norm);
    for (let k = 0; k < pCount; k++) {
      const [lat, py] = profile[k];
      const idx = (i * pCount + k) * 3;
      uvs[(i * pCount + k) * 2] = i / steps;
      uvs[(i * pCount + k) * 2 + 1] = k / (pCount - 1);
      positions[idx] = pos.x + norm.x * lat;
      positions[idx + 1] = py;
      positions[idx + 2] = pos.z + norm.z * lat;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < pCount - 1; k++) {
      const a = i * pCount + k;
      const b = (i + 1) * pCount + k;
      const c = (i + 1) * pCount + (k + 1);
      const d = i * pCount + (k + 1);
      if (flipWinding) {
        indices.push(a, c, b, a, d, c);
      } else {
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Lays continuous iron rails, instanced timber sleepers, curved alpine stone roadbed,
 * snow-capped embankments, back-river viaduct piers, and warm wayside lanterns around the loop.
 */
function buildClosedRailwayInfrastructure(
  trackCurve: THREE.CatmullRomCurve3,
  loopLength: number,
  glowTex: THREE.Texture
): THREE.Group {
  const infra = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x26363e,
    roughness: 0.9,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0x3f5560,
    roughness: 0.82,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const snowSlopeMat = new THREE.MeshStandardMaterial({
    color: 0xcfe0e7,
    roughness: 0.84,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xeaf3f6,
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xc5d4db,
    metalness: 0.9,
    roughness: 0.22,
  });
  const ironDarkMat = new THREE.MeshStandardMaterial({
    color: 0x162226,
    metalness: 0.7,
    roughness: 0.4,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd8a852,
    metalness: 0.86,
    roughness: 0.26,
  });

  // 1. Continuous closed dark-iron twin rails around the entire alpine loop
  const railSampleCount = 160;
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const norm = new THREE.Vector3();
  for (const offset of [-0.76, 0.76]) {
    const railPts: THREE.Vector3[] = [];
    for (let i = 0; i < railSampleCount; i++) {
      sampleLoopFrame(trackCurve, i / railSampleCount, pos, tan, norm);
      railPts.push(
        new THREE.Vector3(pos.x + norm.x * offset, 0.115, pos.z + norm.z * offset)
      );
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts, true, "centripetal");
    const railGeo = new THREE.TubeGeometry(railCurve, 360, 0.052, 6, true);
    infra.add(new THREE.Mesh(railGeo, railMat));
  }

  // 2. Instanced timber sleepers along the entire closed loop (1 draw call)
  const sleeperCount = Math.round(loopLength / 0.68);
  const sleeperGeo = new THREE.BoxGeometry(0.22, 0.08, 2.2);
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, tieMat, sleeperCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    sampleLoopFrame(trackCurve, i / sleeperCount, pos, tan, norm);
    dummy.position.set(pos.x, 0.04, pos.z);
    dummy.rotation.set(0, Math.atan2(-tan.z, tan.x), 0);
    dummy.updateMatrix();
    sleeperInst.setMatrixAt(i, dummy.matrix);
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  infra.add(sleeperInst);

  // 3. Continuous swept stone roadbed + ballast deck around the curves & back alpine pass
  const deckProfile: Array<[number, number]> = [
    [-2.1, -0.74],
    [-1.9, 0.0],
    [1.9, 0.0],
    [2.1, -0.74],
  ];
  const backDeckGeo = buildSweptStripGeometry(
    trackCurve,
    0.145,
    0.855,
    120,
    deckProfile
  );
  infra.add(new THREE.Mesh(backDeckGeo, stoneMat));

  // Stone ballast retaining skirts sloping to the snowy valley floor on the non-river segments
  const embankmentProfile: Array<[number, number]> = [
    [-5.6, -5.05],
    [-3.1, -2.2],
    [-1.95, -0.68],
    [1.95, -0.68],
    [3.1, -2.2],
    [5.6, -5.05],
  ];
  // East curve & East back shoulder (stops before back frozen river crossing)
  infra.add(
    new THREE.Mesh(
      buildSweptStripGeometry(trackCurve, 0.148, 0.438, 48, embankmentProfile),
      snowSlopeMat
    )
  );
  // West back shoulder & West curve (resumes after back frozen river crossing)
  infra.add(
    new THREE.Mesh(
      buildSweptStripGeometry(trackCurve, 0.562, 0.852, 48, embankmentProfile),
      snowSlopeMat
    )
  );

  // 4. Open stone viaduct piers & arches carrying the back alpine pass across the frozen river
  const backPierXs = [-10.5, -3.5, 3.5, 10.5];
  for (const px of backPierXs) {
    const pier = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.5, 9.6, 4, 1),
      stoneMat
    );
    pier.rotation.y = Math.PI / 4;
    pier.position.set(px, -5.3, -22);
    infra.add(pier);

    const cap = new THREE.Mesh(
      new RoundedBoxGeometry(2.2, 0.28, 3.85, 2, 0.06),
      stoneTrimMat
    );
    cap.position.set(px, -0.76, -22);
    infra.add(cap);
  }
  for (let i = 0; i < backPierXs.length - 1; i++) {
    const midX = (backPierXs[i] + backPierXs[i + 1]) / 2;
    for (const zOff of [-1.52, 1.52]) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(2.75, 0.34, 8, 22, Math.PI),
        stoneTrimMat
      );
      arch.position.set(midX, -3.45, -22 + zOff);
      infra.add(arch);
    }
    const spandrel = new THREE.Mesh(
      new RoundedBoxGeometry(5.5, 1.2, 3.15, 2, 0.06),
      stoneMat
    );
    spandrel.position.set(midX, -1.2, -22);
    infra.add(spandrel);
  }

  // 5. Low stone snow-capped parapets along the exposed back alpine canyon pass
  for (const side of [-1, 1]) {
    const pLat = side * 1.78;
    const parapetProfile: Array<[number, number]> = [
      [pLat - 0.14, 0.0],
      [pLat - 0.14, 0.42],
      [pLat + 0.14, 0.42],
      [pLat + 0.14, 0.0],
    ];
    infra.add(
      new THREE.Mesh(
        buildSweptStripGeometry(
          trackCurve,
          EAST_TUNNEL_RANGE[1] - 0.004,
          WEST_TUNNEL_RANGE[0] + 0.004,
          64,
          parapetProfile
        ),
        stoneTrimMat
      )
    );
    const snowRibbonProfile: Array<[number, number]> = [
      [pLat - 0.18, 0.41],
      [pLat, 0.54],
      [pLat + 0.18, 0.41],
    ];
    infra.add(
      new THREE.Mesh(
        buildSweptStripGeometry(
          trackCurve,
          EAST_TUNNEL_RANGE[1] - 0.004,
          WEST_TUNNEL_RANGE[0] + 0.004,
          64,
          snowRibbonProfile
        ),
        snowCapMat
      )
    );
  }

  // 6. Warm glowing wayside signal lanterns along the back alpine pass
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c8,
    emissive: 0xffb34b,
    emissiveIntensity: 2.5,
    roughness: 0.14,
  });
  const lanternCount = 8;
  for (let i = 0; i <= lanternCount; i++) {
    const u = THREE.MathUtils.lerp(
      EAST_TUNNEL_RANGE[1] + 0.025,
      WEST_TUNNEL_RANGE[0] - 0.025,
      i / lanternCount
    );
    sampleLoopFrame(trackCurve, u, pos, tan, norm);
    // Place on the valley-facing inner parapet so hero view & follow cam both see warm lamps
    const lat = -1.75;
    const lx = pos.x + norm.x * lat;
    const lz = pos.z + norm.z * lat;

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.075, 2.35, 8),
      ironDarkMat
    );
    post.position.set(lx, 1.48, lz);
    infra.add(post);

    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.32, 6), lanternMat);
    lamp.position.set(lx, 2.75, lz);
    infra.add(lamp);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), brassMat);
    cap.position.set(lx, 2.98, lz);
    infra.add(cap);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffc062,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(2.1, 2.1, 1);
    halo.position.set(lx, 2.75, lz);
    infra.add(halo);
  }

  return infra;
}

/**
 * Builds a generous, wide-vaulted alpine stone tunnel gallery along trackCurve[uStart..uEnd]
 * with sculpted stone portals, warm brass interior wall sconces, interior masonry arch ribs,
 * and snowy alpine crags & spruces strictly outside the 8.0-wide x 7.2-high vaulted bore.
 */
function buildVaultedStoneTunnel(
  trackCurve: THREE.CatmullRomCurve3,
  uStart: number,
  uEnd: number,
  glowTex: THREE.Texture,
  seed: number
): THREE.Group {
  const tunnel = new THREE.Group();

  const ashlar = makeAshlarTexture();
  ashlar.repeat.set(7, 6);
  const innerStoneMat = new THREE.MeshStandardMaterial({
    color: 0x5d6472,
    map: ashlar, bumpMap: ashlar, bumpScale: .15,
    roughness: 0.92,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const outerStoneMat = new THREE.MeshStandardMaterial({
    color: 0x4f626c,
    map: ashlar, bumpMap: ashlar, bumpScale: .12,
    roughness: 0.88,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0x475f6b,
    roughness: 0.78,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeaf3f6,
    roughness: 0.74,
  });
  const cragRockMat = new THREE.MeshStandardMaterial({
    color: 0x1c313b,
    roughness: 0.9,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe2b358,
    metalness: 0.9,
    roughness: 0.22,
  });
  const sconceGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d4,
    emissive: 0xffb348,
    emissiveIntensity: 2.8,
    roughness: 0.14,
  });

  // Generous horseshoe vault clearance: inner width 8.0 (±4.0), crown height 7.2
  const innerR = 4.0;
  const outerR = 5.05;
  const springY = 3.2;

  const makeVaultProfile = (r: number): Array<[number, number]> => {
    const pts: Array<[number, number]> = [
      [-r, -0.7],
      [-r, 1.3],
      [-r, springY],
    ];
    const arcSegs = 12;
    for (let k = 1; k < arcSegs; k++) {
      const a = Math.PI - (k / arcSegs) * Math.PI;
      pts.push([Math.cos(a) * r, springY + Math.sin(a) * r]);
    }
    pts.push([r, springY], [r, 1.3], [r, -0.7]);
    return pts;
  };

  const innerProfile = makeVaultProfile(innerR);
  const outerProfile = makeVaultProfile(outerR);
  const steps = 28;
  for (const side of [-1, 1]) {
    const floor = buildSweptStripGeometry(trackCurve, uStart, uEnd, steps, [
      [1.9 * side, -.015], [outerR * side, -.015], [outerR * side, -4.9],
    ]);
    tunnel.add(new THREE.Mesh(floor, innerStoneMat));
  }

  // Inner vaulted masonry tunnel lining & outer stone barrel
  tunnel.add(
    new THREE.Mesh(
      buildSweptStripGeometry(trackCurve, uStart, uEnd, steps, innerProfile, true),
      innerStoneMat
    )
  );
  tunnel.add(
    new THREE.Mesh(
      buildSweptStripGeometry(trackCurve, uStart, uEnd, steps, outerProfile, false),
      outerStoneMat
    )
  );

  // Helper to orient a local portal/rib frame along the spline
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const norm = new THREE.Vector3();
  const makeFrameGroup = (u: number): THREE.Group => {
    sampleLoopFrame(trackCurve, u, pos, tan, norm);
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    // Local +X = tangent (along rails), Local +Z = outward normal, Local +Y = up
    g.rotation.y = Math.atan2(-tan.z, tan.x);
    return g;
  };

  // Sculpted Victorian stone portal facades at BOTH ends of the tunnel gallery
  for (const [endIdx, uEndPos] of [uStart, uEnd].entries()) {
    const portal = makeFrameGroup(uEndPos);
    const faceSign = endIdx === 0 ? -1 : 1;

    // Extruded arch ring closing the gap between innerR and outerR
    const ringShape = new THREE.Shape();
    ringShape.moveTo(-outerR - 0.35, -0.8);
    ringShape.lineTo(-outerR - 0.35, springY);
    ringShape.absarc(0, springY, outerR + 0.35, Math.PI, 0, true);
    ringShape.lineTo(outerR + 0.35, -0.8);
    ringShape.lineTo(innerR, -0.8);
    ringShape.lineTo(innerR, springY);
    ringShape.absarc(0, springY, innerR, 0, Math.PI, false);
    ringShape.lineTo(-innerR, -0.8);
    ringShape.closePath();

    const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 1.05,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    ringGeo.center();
    // Shape is in XY; rotate so arch width spans local Z and thickness spans local X
    ringGeo.rotateY(Math.PI / 2);
    const portalArch = new THREE.Mesh(ringGeo, trimStoneMat);
    portalArch.position.set(faceSign * 0.18, 3.9, 0);
    portal.add(portalArch);

    // Flanking stepped masonry buttress pilasters outside the ±4.0 bore
    for (const side of [-1, 1]) {
      const buttress = new THREE.Mesh(
        new RoundedBoxGeometry(1.75, 11.4, 1.95, 2, 0.08),
        outerStoneMat
      );
      buttress.position.set(faceSign * 0.2, 2.8, side * 5.25);
      portal.add(buttress);

      const buttressCap = new THREE.Mesh(
        new RoundedBoxGeometry(2.0, 0.38, 2.25, 2, 0.06),
        trimStoneMat
      );
      buttressCap.position.set(faceSign * 0.2, 8.6, side * 5.25);
      portal.add(buttressCap);

      // Warm brass portal lantern flanking the tunnel entrance
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.08), brassMat);
      bracket.position.set(faceSign * 0.88, 4.15, side * 4.58);
      portal.add(bracket);

      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.13, 0.38, 6),
        sconceGlowMat
      );
      lamp.position.set(faceSign * 1.04, 3.92, side * 4.58);
      portal.add(lamp);

      const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.2, 6), brassMat);
      lampCap.position.set(faceSign * 1.04, 4.18, side * 4.58);
      portal.add(lampCap);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffc366,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.scale.set(2.4, 2.4, 1);
      halo.position.set(faceSign * 1.12, 3.92, side * 4.58);
      portal.add(halo);
    }

    // Crown parapet cornice, granite keystone & thick overhanging snow cornice
    const parapet = new THREE.Mesh(
      new RoundedBoxGeometry(1.6, 0.95, 12.6, 2, 0.08),
      trimStoneMat
    );
    parapet.position.set(faceSign * 0.16, 8.45, 0);
    portal.add(parapet);

    const keystone = new THREE.Mesh(
      new RoundedBoxGeometry(1.35, 1.35, 0.96, 2, 0.06),
      trimStoneMat
    );
    keystone.position.set(faceSign * 0.3, 7.65, 0);
    portal.add(keystone);

    for (let s = -4; s <= 4; s++) {
      const drift = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), snowMat);
      drift.scale.set(1.25, 0.42, 1.5);
      drift.position.set(
        faceSign * 0.18 + Math.sin(s * 1.9 + seed) * 0.15,
        9.05 + Math.abs(Math.cos(s * 0.8)) * 0.18,
        s * 1.35
      );
      portal.add(drift);
    }

    tunnel.add(portal);
  }

  // Interior architectural stone masonry ribs spaced rhythmically along the vaulted ceiling
  for (let i = 1; i <= 5; i++) {
    const u = THREE.MathUtils.lerp(uStart, uEnd, i / 6);
    const ribFrame = makeFrameGroup(u);

    const archRib = new THREE.Mesh(
      new THREE.TorusGeometry(innerR - 0.12, 0.16, 8, 22, Math.PI),
      trimStoneMat
    );
    archRib.rotation.y = Math.PI / 2;
    archRib.position.set(0, springY, 0);
    ribFrame.add(archRib);

    for (const side of [-1, 1]) {
      const pilaster = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, springY + 0.6, 0.24),
        trimStoneMat
      );
      pilaster.position.set(0, (springY - 0.6) * 0.5, side * (innerR - 0.12));
      ribFrame.add(pilaster);
    }

    tunnel.add(ribFrame);
  }

  // Warm brass interior wall sconces lining both inner tunnel walls + interior warm lights
  for (let i = 0; i < 4; i++) {
    const u = THREE.MathUtils.lerp(uStart + 0.018, uEnd - 0.018, i / 3);
    const sconceFrame = makeFrameGroup(u);

    for (const side of [-1, 1]) {
      const zWall = side * (innerR - 0.2);
      const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 0.08), brassMat);
      backplate.position.set(0, 2.85, zWall + side * 0.08);
      sconceFrame.add(backplate);

      const bulb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.1, 0.32, 8),
        sconceGlowMat
      );
      bulb.position.set(0, 2.9, zWall - side * 0.12);
      sconceFrame.add(bulb);

      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 8), brassMat);
      hood.position.set(0, 3.12, zWall - side * 0.12);
      sconceFrame.add(hood);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffc062,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.scale.set(2.1, 2.1, 1);
      halo.position.set(0, 2.9, zWall - side * 0.22);
      sconceFrame.add(halo);
    }

    // Two real warm ceiling lights per tunnel illuminating locomotive & curved vault ribs
    if (i === 1 || i === 2) {
      const tunnelLight = new THREE.PointLight(0xffb55a, 11, 18, 1.45);
      tunnelLight.position.set(0, 5.7, 0);
      sconceFrame.add(tunnelLight);
    }

    tunnel.add(sconceFrame);
  }

  // Snowy alpine mountain shoulders & spruces draped strictly OUTSIDE the stone tunnel barrel
  const ridgeSteps = 7;
  for (let i = 0; i <= ridgeSteps; i++) {
    const t = i / ridgeSteps;
    const u = THREE.MathUtils.lerp(uStart + 0.008, uEnd - 0.008, t);
    const env = Math.sin(t * Math.PI);
    const frame = makeFrameGroup(u);

    // Outer & inner rocky mountain flanks (placed strictly outside |z| >= 6.4)
    for (const side of [-1, 1]) {
      const flankR = 3.2 + env * 1.9 + Math.abs(Math.sin(i * 2.3 + seed)) * 0.9;
      const flankH = 8 + env * 4 + Math.abs(Math.cos(i * 1.7 + seed)) * 1.7;
      const crag = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1, 2),
        cragRockMat
      );
      crag.scale.set(flankR * .79, flankH * .5, flankR * .82);
      crag.position.set(0, -4.9 + flankH * 0.5, side * (outerR + flankR * 0.72 + 0.6));
      crag.rotation.y = i * 0.9 + seed;
      frame.add(crag);

      const snowCap = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1, 2),
        snowMat
      );
      snowCap.scale.set(flankR * .74, flankH * .25, flankR * .71);
      snowCap.position.set(
        0,
        -4.9 + flankH * 0.8,
        side * (outerR + flankR * 0.72 + 0.6)
      );
      snowCap.rotation.y = i * 0.9 + seed;
      frame.add(snowCap);
    }

    // Snowy alpine ridge crest sitting strictly ABOVE outer crown (lowest vertex >= 8.35)
    const crest = new THREE.Mesh(new THREE.DodecahedronGeometry(2.7 + env * 1.0, 1), snowMat);
    crest.scale.set(1.25, 0.52 + env * 0.24, 1.45);
    crest.position.set(0, outerR + springY + 2.45 + env * 0.85, 0);
    crest.rotation.y = i * 1.3 + seed;
    frame.add(crest);

    // Snow-laden alpine spruces perched on the hillside above the tunnel vault
    if (i % 2 === 1) {
      const tree = createSnowSpruce(1.25 + (i % 3) * 0.2, i === 3);
      tree.position.set(
        0,
        outerR + springY + 2.35 + env * 0.75,
        (i % 4 === 1 ? 1 : -1) * 2.4
      );
      frame.add(tree);
    }

    tunnel.add(frame);
  }

  return tunnel;
}

export function HeroTrainScene({
  cameraPreset = "viaduct",
  presetTick = 0,
  burstSignal = 0,
  onOrnamentClick,
  onTrainClick,
  onReady,
  onUnavailable,
}: HeroTrainSceneProps = {}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const redrawRef = useRef<(() => void) | null>(null);

  const engineButton = useRef<HTMLButtonElement>(null);
  const releasedEngineTouch = useRef<number | null>(null);
  const tagButtons = useRef(new Map<OrnamentBrand, HTMLButtonElement>());
  const activateTag = useRef<(brand: OrnamentBrand) => void>(() => {});
  const switchCamera = useRef<((galleryChange: boolean) => void) | null>(null);
  const burstPowerRef = useRef(0);
  const presetRef = useRef<HeroCameraPreset>(cameraPreset);
  const transitionActiveRef = useRef(false);
  const onOrnamentClickRef = useRef(onOrnamentClick);
  const onTrainClickRef = useRef(onTrainClick);

  onOrnamentClickRef.current = onOrnamentClick;
  onTrainClickRef.current = onTrainClick;

  useEffect(() => {
    const wasGallery = presetRef.current === "ornaments";
    presetRef.current = cameraPreset;
    transitionActiveRef.current = true;
    switchCamera.current?.(wasGallery !== (cameraPreset === "ornaments"));
  }, [cameraPreset, presetTick]);

  useEffect(() => {
    if (burstSignal > 0) {
      burstPowerRef.current = 1.0;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        redrawRef.current?.();
        const timer = window.setTimeout(() => {
          burstPowerRef.current = 0;
          redrawRef.current?.();
        }, 3200);
        return () => window.clearTimeout(timer);
      }
    }
  }, [burstSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2", {
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      if (!context) {
        onUnavailable?.();
        return;
      }
      renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    } catch {
      onUnavailable?.();
      return;
    }

    const background = new Image();
    background.src = "/home/silvertop.webp";
    const decoded = background.decode();
    let disposed = false;
    const unavailable = () => {
      if (!disposed) onUnavailable?.();
    };

    const width = container.clientWidth || window.innerWidth || 1440;
    const height = container.clientHeight || window.innerHeight || 900;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.07;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";

    const scene = new THREE.Scene();
    scene.environment = createReflectionMap();
    scene.environmentIntensity = .96;
    scene.fog = new THREE.FogExp2(0x0c243e, 0.036);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 210);
    camera.position.set(11, 4, 8);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !prefersReduced;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 46;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.update();

    const stopAutoPreset = () => {
      transitionActiveRef.current = false;
    };
    renderer.domElement.addEventListener("wheel", stopAutoPreset, { passive: true });
    const orbitByKey = (event: KeyboardEvent) => {
      const offset = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      switch (event.key) {
        case "ArrowLeft": offset.theta -= .15; break;
        case "ArrowRight": offset.theta += .15; break;
        case "ArrowUp": offset.phi -= .1; break;
        case "ArrowDown": offset.phi += .1; break;
        case "+": case "=": offset.radius *= .9; break;
        case "-": offset.radius *= 1.1; break;
        default: return;
      }
      event.preventDefault();
      stopAutoPreset();
      camera.position.setFromSpherical(offset).add(controls.target);
      controls.update();
    };
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute("aria-label", "Mountain railway. Arrow keys orbit, plus and minus zoom.");
    renderer.domElement.addEventListener("keydown", orbitByKey);

    // === ATMOSPHERIC LIGHTING ===
    const hemiLight = new THREE.HemisphereLight(0x92bfe9, 0x232135, 0.67);
    scene.add(hemiLight);

    const moonLight = new THREE.DirectionalLight(0xb9dcff, 1.3);
    moonLight.position.set(12, 20, 14);
    scene.add(moonLight);

    const auroraLight = new THREE.DirectionalLight(0x96d6ff, 1.7);
    auroraLight.position.set(-14, 14, -12);
    scene.add(auroraLight);

    // Dedicated warm gallery fill illuminating the 4 foreground 3D ornaments on the pine arch
    const archKeyLight = new THREE.PointLight(0xffe1a6, 8.5, 14, 1.25);
    archKeyLight.position.set(0, 5.4, 12.6);
    scene.add(archKeyLight);

    const heroTreeGlow = new THREE.PointLight(0xffd07d, 5.5, 10, 1.4);
    heroTreeGlow.position.set(12.3, 1.6, 11.8);
    scene.add(heroTreeGlow);

    const glowTex = createSoftGlowTexture(
      "rgba(255,248,220,1)",
      "rgba(255,192,98,0.5)",
      "rgba(255,160,60,0)"
    );
    const snowTex = createSoftGlowTexture(
      "rgba(255,255,255,0.96)",
      "rgba(228,242,248,0.54)",
      "rgba(220,238,246,0)"
    );

    // Low snowy alpine valley ridge nestled cleanly inside the railway oval (z = -12.5)
    // so the back canyon pass (z = -22) peeks over the snowline with glowing carriage windows!
    const innerRidge = buildAlpineRange(36, 8.5, 3.8, 7.2, 0x183440, 0xd1e3ea);
    innerRidge.position.set(-1.5, -4.85, -13.0);
    scene.add(innerRidge);

    const valleyFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(170, 125, 32, 24),
      new THREE.MeshStandardMaterial({
        color: 0x4e6681,
        roughness: 0.86,
        metalness: 0.05,
      })
    );
    valleyFloor.rotation.x = -Math.PI / 2;
    valleyFloor.position.set(0, -4.9, -12);
    scene.add(valleyFloor);

    // Moonlit frozen alpine river winding beneath both the hero viaduct and back canyon bridge
    const riverShape = new THREE.Shape();
    riverShape.moveTo(-2.6, -34);
    riverShape.bezierCurveTo(-1.2, -16, 2.8, -6, 0.8, 4);
    riverShape.bezierCurveTo(-1.4, 14, 1.5, 22, 2.2, 32);
    riverShape.lineTo(-3.2, 32);
    riverShape.bezierCurveTo(-4.4, 22, -6.2, 14, -4.2, 4);
    riverShape.bezierCurveTo(-2.2, -6, -5.8, -16, -7.2, -34);
    riverShape.closePath();

    const riverMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(riverShape),
      new THREE.MeshPhysicalMaterial({
        color: 0x163848,
        emissive: 0x0b2530,
        emissiveIntensity: 0.45,
        metalness: 0.35,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      })
    );
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.position.set(0.8, -4.82, 0);
    scene.add(riverMesh);

    // === CONTINUOUS CLOSED ALPINE RAILWAY LOOP, VIADUCT & STONE TUNNEL GALLERIES ===
    const { trackCurve, loopLength } = createAlpineLoopCurve();

    const viaduct = buildAlpineViaduct(glowTex);
    scene.add(viaduct);

    const railwayLoopInfra = buildClosedRailwayInfrastructure(
      trackCurve,
      loopLength,
      glowTex
    );
    scene.add(railwayLoopInfra);

    // East & West sculpted vaulted stone alpine tunnels (wide 8.0 x 7.2 bore, zero camera clipping)
    const eastTunnel = buildVaultedStoneTunnel(
      trackCurve,
      EAST_TUNNEL_RANGE[0],
      EAST_TUNNEL_RANGE[1],
      glowTex,
      1.4
    );
    scene.add(eastTunnel);

    const westTunnel = buildVaultedStoneTunnel(
      trackCurve,
      WEST_TUNNEL_RANGE[0],
      WEST_TUNNEL_RANGE[1],
      glowTex,
      4.7
    );
    scene.add(westTunnel);

    // === THUNDERING DROID EXPRESS (PER-CAR SPLINE ARTICULATION, ZERO TELEPORTING) ===
    const {
      trainGroup,
      cars: trainCars,
      loco,
      wheels,
      connectingRods,
      headlampLight,
      chimneyLocalOrigin,
    } = buildSteamExpress(glowTex);
    scene.add(trainGroup);
    const shadeMap = createSoftGlowTexture("#000", "#000c", "#0000");
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: shadeMap, transparent: true, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2;
    for (const car of trainCars) {
      const contact = shade.clone();
      contact.scale.set(car.group === loco ? 9.2 : 6.7, 3.2, 1);
      contact.position.y = -.035;
      contact.raycast = () => {};
      car.group.add(contact);
    }

    let locoU = wrapUnit(1.5 / loopLength);
    const carFrontPt = new THREE.Vector3();
    const carRearPt = new THREE.Vector3();
    const locoWorldPos = new THREE.Vector3();
    const locoWorldTan = new THREE.Vector3();
    const locoOutNorm = new THREE.Vector3();
    const camTrackPos = new THREE.Vector3();
    const camTrackTan = new THREE.Vector3();
    const camTrackOutNorm = new THREE.Vector3();

    const updateConsistOnSpline = (elapsed: number, burst: number) => {
      const bob = Math.sin(elapsed * (7.5 + burst * 6)) * (0.012 + burst * 0.024);
      for (const car of trainCars) {
        const carU = wrapUnit(locoU - car.arcOffset / loopLength);
        const duWheel = car.halfWheelbase / loopLength;
        trackCurve.getPointAt(wrapUnit(carU + duWheel), carFrontPt);
        trackCurve.getPointAt(wrapUnit(carU - duWheel), carRearPt);
        car.group.position.set(
          (carFrontPt.x + carRearPt.x) * 0.5,
          0.16 + bob,
          (carFrontPt.z + carRearPt.z) * 0.5
        );
        const dx = carFrontPt.x - carRearPt.x;
        const dz = carFrontPt.z - carRearPt.z;
        car.group.rotation.y = Math.atan2(-dz, dx);
      }
      loco.updateMatrixWorld(true);
      sampleLoopFrame(trackCurve, locoU, locoWorldPos, locoWorldTan, locoOutNorm);
    };
    updateConsistOnSpline(1.5, 0);

    // === ALPINE PINE CANYON & HERO WAYSIDE CHRISTMAS SPRUCE ===
    scene.add(plantGorgeForest());
    const forestLayout = [
      { x: -19.5, y: -4.8, z: -6.5, s: 1.85, lit: false },
      { x: -15.4, y: -4.8, z: -8.2, s: 2.05, lit: false },
      { x: -11.5, y: -4.8, z: -5.4, s: 1.65, lit: true },
      { x: -7.2, y: -4.8, z: -7.6, s: 1.9, lit: false },
      { x: -3.2, y: -4.8, z: -6.4, s: 1.7, lit: false },
      { x: 1.8, y: -4.8, z: -8.0, s: 2.0, lit: false },
      { x: 5.8, y: -4.8, z: -6.0, s: 1.7, lit: true },
      { x: 10.6, y: -4.8, z: -7.4, s: 1.95, lit: false },
      { x: 15.2, y: -4.8, z: -5.6, s: 1.85, lit: true },
      { x: 19.6, y: -4.8, z: -7.2, s: 1.9, lit: false },
      { x: -12.2, y: -4.8, z: 11, s: 1.45, lit: true },
      { x: -8.6, y: -4.8, z: 12, s: 1.25, lit: false },
      { x: 17, y: -4.8, z: 11, s: 1.35, lit: false },
    ];
    for (const f of forestLayout) {
      const t = createSnowSpruce(f.s, f.lit);
      t.position.set(f.x, f.y, f.z);
      scene.add(t);
    }

    // Hero Wayside Alpine Spruce crowned with radiant 3D Factory Tree Topper
    const heroSpruce = createSnowSpruce(1.55, true);
    heroSpruce.position.set(12.4, -4.6, 11.5);
    scene.add(heroSpruce);

    const treeTopper = createFactoryTreeTopper3D(0.52);
    treeTopper.position.set(12.4, 2.05, 11.5);
    scene.add(treeTopper);

    // === WAYSIDE GALLERY ===
    const {
      archGroup,
      ornaments: archOrnaments,
      fairyBulbs,
    } = buildEvergreenTimberArch(glowTex);
    archGroup.position.set(0, 0, 19);
    archGroup.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
        for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
          mat.fog = false;
        }
      }
    });
    scene.add(archGroup);
    archKeyLight.position.set(0, 5.6, 21.5);

    // === 3D GOLDEN SPARKLE BURST SYSTEM (triggered when clicking any 3D ornament) ===
    const sparklePool: Array<{
      sprite: THREE.Sprite;
      vel: THREE.Vector3;
      age: number;
      life: number;
      active: boolean;
    }> = [];
    for (let i = 0; i < 48; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: i % 2 === 0 ? 0xffe494 : 0xffffff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sp.scale.set(0.28, 0.28, 1);
      scene.add(sp);
      sparklePool.push({
        sprite: sp,
        vel: new THREE.Vector3(),
        age: 0,
        life: 0.9,
        active: false,
      });
    }

    const spawnSparkleBurst = (origin: THREE.Vector3) => {
      let spawned = 0;
      for (const p of sparklePool) {
        if (!p.active && spawned < 20) {
          p.active = true;
          p.age = 0;
          p.life = 0.75 + Math.random() * 0.45;
          p.sprite.position.copy(origin);
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = 1.4 + Math.random() * 2.1;
          p.vel.set(
            Math.sin(phi) * Math.cos(theta) * speed,
            Math.cos(phi) * speed + 0.4,
            Math.sin(phi) * Math.sin(theta) * speed
          );
          spawned++;
        }
      }
    };

    // === ANIMATED 3D CHIMNEY STEAM PLUME (WORLD-SPACE ALONG CLOSED SPLINE) ===
    const steamPuffs: Array<{
      sprite: THREE.Sprite;
      pos: THREE.Vector3;
      vel: THREE.Vector3;
      age: number;
      life: number;
      driftSide: number;
      inTunnel: boolean;
    }> = [];
    const steamTex = createCloudTexture();
    const chimneyWorldPos = new THREE.Vector3()
      .copy(chimneyLocalOrigin)
      .applyMatrix4(loco.matrixWorld);
    for (let i = 0; i < 48; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: steamTex,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        })
      );
      scene.add(sp);
      const t = i / 48;
      sp.material.rotation = i * 2.4;
      const driftSide = ((i % 5) - 2) * 0.27;
      steamPuffs.push({
        sprite: sp,
        pos: new THREE.Vector3(
          chimneyWorldPos.x - locoWorldTan.x * t * 8.5,
          chimneyWorldPos.y + Math.sqrt(t) * 2.4 + driftSide * t,
          chimneyWorldPos.z - locoWorldTan.z * t * 8.5 + driftSide * 0.8
        ),
        vel: new THREE.Vector3(
          -locoWorldTan.x * 1.3 + locoOutNorm.x * driftSide,
          1.15,
          -locoWorldTan.z * 1.3 + locoOutNorm.z * driftSide
        ),
        age: t * 3.8,
        life: 3.8,
        driftSide,
        inTunnel: false,
      });
    }

    // === 3D SWIRLING SNOW PARTICLES ===
    const snowCount = 1640;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowSpeeds = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 86;
      snowPositions[i * 3 + 1] = Math.random() * 22 - 4.5;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 58 - 6;
      snowSpeeds[i] = 0.65 + Math.random() * 1.15;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
    const snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        map: snowTex,
        color: 0xf7fbff,
        size: 0.17,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    scene.add(snowPoints);

    // === RAYCAST INTERACTION (Click/Hover 3D Ornaments or Train) ===
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let down: PointerEvent | null = null;
    let pressedPosterTrain = false;

    const targets = [...archOrnaments.map((o) => o.ornament), treeTopper, trainGroup];
    const getHitObject = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      return raycaster.intersectObjects(targets, true)[0]?.object.userData;
    };

    activateTag.current = (brand) => {
      const ctrl = archOrnaments.find((o) => o.brand === brand);
      if (ctrl && !prefersReduced) {
        ctrl.swingAmp = .52;
        ctrl.swingAge = 0;
        ctrl.spinBoost = Math.PI * 2.2;
        ctrl.ornament.getWorldPosition(ctrl.worldCenter);
        spawnSparkleBurst(ctrl.worldCenter);
      }
      onOrnamentClickRef.current?.(brand);
    };
    const handlePointerDown = (e: PointerEvent) => {
      releasedEngineTouch.current = null;
      down = e.isPrimary && e.button === 0 ? e : null;
      pressedPosterTrain = false;
      const button = engineButton.current;
      if (!down || !button || presetRef.current !== "viaduct" || !transitionActiveRef.current ||
          !container.parentElement?.querySelector("[data-scene-preview]")) return;
      // During the dissolve the visible train can differ from the live raycast.
      // Probe the same CSS silhouette without taking the drag away from OrbitControls.
      button.setAttribute("data-probe", "");
      pressedPosterTrain = document.elementFromPoint(e.clientX, e.clientY) === button;
      button.removeAttribute("data-probe");
    };
    const clearHover = () => {
      engineButton.current?.removeAttribute("data-hover");
      for (const button of tagButtons.current.values()) button.removeAttribute("data-hover");
      renderer.domElement.style.cursor = "grab";
    };
    const handlePointerMove = (e: PointerEvent) => {
      if (e.buttons) {
        if (!down || Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 7) {
          down = null;
          clearHover();
          stopAutoPreset();
        }
        return;
      }
      if (e.pointerType !== "mouse") return;
      clearHover();
      const hit = getHitObject(e);
      if (hit?.ornamentBrand || hit?.isTrain) {
        const button = hit.ornamentBrand ? tagButtons.current.get(hit.ornamentBrand) : engineButton.current;
        button?.setAttribute("data-hover", "");
        renderer.domElement.style.cursor = "pointer";
      }
    };
    const handlePointerUp = (e: PointerEvent) => {
      const press = down;
      down = null;
      if (!press || press.pointerId !== e.pointerId ||
          Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) > 7) return;
      const hit = getHitObject(e);
      if (hit?.ornamentBrand) activateTag.current(hit.ornamentBrand);
      else if (hit?.isTrain || pressedPosterTrain) onTrainClickRef.current?.();
    };
    // Touch can release on the poster button but synthesize its click on the
    // newly visible canvas. Only that matching click missed the native form.
    const handleHandoffClick = (e: PointerEvent) => {
      const released = releasedEngineTouch.current;
      releasedEngineTouch.current = null;
      if (e.pointerType === "touch" && released === e.pointerId && presetRef.current === "viaduct") {
        onTrainClickRef.current?.();
      }
    };
    const cancelPointer = () => {
      releasedEngineTouch.current = null;
      down = null;
      clearHover();
    };

    renderer.domElement.addEventListener("click", handleHandoffClick);
    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);
    renderer.domElement.addEventListener("pointerleave", clearHover);
    renderer.domElement.addEventListener("pointercancel", cancelPointer);

    const handleResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h || (renderer.domElement.clientWidth === w && renderer.domElement.clientHeight === h)) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      redrawRef.current?.();
    };


    // === CAMERA PRESET TARGETS ===
    const desiredCamPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    let travel = 0;
    const steamNormal = new THREE.Color(0xe6f2ff);
    const steamGold = new THREE.Color(0xffe09a);
    const steamMix = new THREE.Color();

    let rafId = 0;
    // A frame timestamp may precede scene setup when both share a browser tick.
    let lastTime: number | undefined;
    let elapsedTotal = 1.5;

    const marker = new THREE.Vector3();
    const project = (el: HTMLButtonElement | undefined | null) => {
      if (!el) return;
      marker.project(camera);
      const visible = Math.abs(marker.x) <= 1 && Math.abs(marker.y) <= 1 && marker.z < 1;
      el.hidden = !visible;
      if (visible) {
        el.style.left = `${(marker.x + 1) * 50}%`;
        el.style.top = `${(1 - marker.y) * 50}%`;
      }
    };

    const updateFrame = (elapsed: number, delta: number) => {
      // Smoothly decay interactive whistle & flurry burst
      if (burstPowerRef.current > 0.001) {
        burstPowerRef.current = Math.max(0, burstPowerRef.current - delta * 0.3);
      }
      const burst = burstPowerRef.current;

      // Continuously glide the Droid Express around the closed 3D alpine railway loop (zero teleporting)
      const wide = presetRef.current === "viaduct";
      const openSpan = Math.min(locoU, 1 - locoU) * loopLength;
      const cruise = wide ? THREE.MathUtils.lerp(.72, 2.5, smoothstep01((openSpan - 8) / 10)) : 2.6;
      const trainSpeed = prefersReduced ? 0 : cruise + burst * 2.4;
      locoU = wrapUnit(locoU + (trainSpeed * delta) / loopLength);
      updateConsistOnSpline(elapsed, burst);

      travel += trainSpeed * delta;
      const wheelPhase = -travel / .56;
      for (const w of wheels) w.rotation.z = -travel / w.userData.radius;
      for (const rod of connectingRods) {
        rod.position.x = -0.35 + Math.cos(wheelPhase) * 0.16;
        rod.position.y = 0.56 + Math.sin(wheelPhase) * 0.14;
      }

      const locoInTunnel = isInsideTunnelU(locoU, 0.008);
      headlampLight.intensity =
        (locoInTunnel ? 36 : 28) + Math.sin(elapsed * 5.2) * 1.5 + burst * 26;

      // Update chimney steam puffs emitted from the locomotive stack's real 3D world position
      chimneyWorldPos.copy(chimneyLocalOrigin).applyMatrix4(loco.matrixWorld);
      steamMix.copy(steamNormal).lerp(steamGold, burst * 0.85);
      for (const puff of steamPuffs) {
        puff.age += delta * (1 + burst * 1.45);
        if (puff.age >= puff.life) {
          puff.age -= puff.life;
          puff.pos.copy(chimneyWorldPos);
          const trailSpeed = 1.68 + burst * 0.9;
          puff.vel.set(
            -locoWorldTan.x * trailSpeed + locoOutNorm.x * puff.driftSide,
            .69 + puff.driftSide * .38 + burst * 1.1,
            -locoWorldTan.z * trailSpeed + locoOutNorm.z * puff.driftSide
          );
          puff.inTunnel = locoInTunnel;
        }
        const t = puff.age / puff.life;
        puff.pos.addScaledVector(puff.vel, delta);
        puff.pos.y += delta * 1.45 * Math.exp(-8 * t);
        // Keep steam billowing cleanly inside the vaulted stone ceiling while under a tunnel
        if (puff.inTunnel && puff.pos.y > 5.85) {
          puff.pos.y = 5.85;
        }
        puff.sprite.position.copy(puff.pos);
        puff.sprite.position.y += .17 * Math.sin(10 * t + puff.driftSide) * (1 + t);
        const s = .58 + Math.sqrt(t) * (puff.inTunnel ? 1.5 : 3.8 + burst * 1.5);
        puff.sprite.scale.set(s, s * 0.88, 1);
        const smat = puff.sprite.material as THREE.SpriteMaterial;
        smat.color.copy(steamMix);
        smat.opacity =
          (1 - t) ** 1.55 * (puff.inTunnel ? .17 : .25 + burst * .3);
      }

      // Gently sway + spring-damped click-swing the 4 3D brand ornaments on the pine arch
      for (const item of archOrnaments) {
        const idleZ = Math.sin(elapsed * 1.15 + item.basePhase) * 0.055;
        const idleY = Math.sin(elapsed * 0.65 + item.basePhase) * 0.28;
        let springZ = 0;
        if (item.swingAmp > 0.004) {
          item.swingAge += delta;
          const decay = Math.exp(-item.swingAge * 2.2);
          springZ = item.swingAmp * decay * Math.cos(item.swingAge * 9.5);
          if (decay < 0.02) item.swingAmp = 0;
        }
        if (item.spinBoost > 0.01) {
          item.spinBoost *= Math.exp(-delta * 2.8);
        }
        item.pivot.rotation.z = prefersReduced ? 0 : idleZ + springZ + burst * Math.sin(elapsed * 8 + item.basePhase) * 0.14;
        item.ornament.rotation.y = prefersReduced ? 0 : idleY + item.spinBoost + burst * Math.PI * 1.5;
      }

      // Subtle fairy-light twinkle pulse on the 3D evergreen arch
      for (let i = 0; i < fairyBulbs.length; i++) {
        const mat = fairyBulbs[i].material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity =
          1.85 + 0.75 * Math.sin(elapsed * 2.8 + i * 0.65) + burst * 1.4;
      }

      treeTopper.rotation.y = prefersReduced ? 0 : Math.sin(elapsed * 0.75) * 0.4 + burst * Math.PI * 1.5;

      // Update 3D sparkle burst particles
      for (const p of sparklePool) {
        if (!p.active) continue;
        p.age += delta;
        if (p.age >= p.life) {
          p.active = false;
          (p.sprite.material as THREE.SpriteMaterial).opacity = 0;
          continue;
        }
        const t = p.age / p.life;
        p.sprite.position.addScaledVector(p.vel, delta);
        p.vel.y -= 1.8 * delta;
        const smat = p.sprite.material as THREE.SpriteMaterial;
        smat.opacity = (1 - t) * 0.95;
        const sc = (1 - t * 0.6) * 0.34;
        p.sprite.scale.set(sc, sc, 1);
      }

      // Update 3D swirling snow flurry
      const posArr = snowGeo.attributes.position.array as Float32Array;
      const flurryBoost = 1 + burst * 3.4;
      for (let i = 0; i < snowCount; i++) {
        posArr[i * 3 + 1] -= snowSpeeds[i] * delta * flurryBoost;
        posArr[i * 3] -=
          (0.55 + burst * 4.2) * delta +
          Math.sin(elapsed * (1.2 + burst * 3) + i) * (0.005 + burst * 0.045);
        if (posArr[i * 3 + 1] < -4.8) {
          posArr[i * 3 + 1] = 17.5;
          posArr[i * 3] = (Math.random() - 0.5) * 86;
        }
        if (posArr[i * 3] < -43) posArr[i * 3] = 43;
      }
      snowGeo.attributes.position.needsUpdate = true;

      if (transitionActiveRef.current) {
        const portrait = THREE.MathUtils.clamp((1.32 - camera.aspect) * 1.3, 0, 1);
        const gallery = presetRef.current === "ornaments";
        let fieldOfView = 42;
        if (gallery) {
          desiredCamPos.set(0, 4.85, 19 + Math.max(9.7, 12.2 / camera.aspect));
          desiredTarget.set(0, 4.82, 19);
        } else {
          // Use the forward wheel path for the lens as well as the train: on approach
          // to a tunnel the longer establishing shot contracts before the portal.
          const lead = wide ? 8.55 + portrait * 8 : 8.15 + portrait * 5.1;
          const side = wide ? 9.28 - portrait * 3.55 : 5.3 - portrait * 2.05;
          const blendTunnel = Math.max(
            getTunnelFactor(locoU, .068),
            getTunnelFactor(wrapUnit(locoU + Math.min(lead, 9.4) / loopLength), .068),
            getTunnelFactor(wrapUnit(locoU + 5.75 / loopLength), .068)
          );
          fieldOfView += (2 + portrait * (wide ? 13 : 8)) * blendTunnel;
          const ahead = THREE.MathUtils.lerp(lead, 9.05 + portrait * 1.25, blendTunnel);
          const lateral = THREE.MathUtils.lerp(side, 1.72, blendTunnel);
          const aim = THREE.MathUtils.lerp(wide ? -2.65 + portrait * 3.95 : .58, .74, blendTunnel);
          sampleLoopFrame(trackCurve, locoU + ahead / loopLength, camTrackPos, camTrackTan, camTrackOutNorm);
          desiredTarget.copy(locoWorldPos).addScaledVector(locoWorldTan, aim);
          desiredTarget.y = THREE.MathUtils.lerp(wide ? 2.42 + portrait * .23 : 1.93, 1.92, blendTunnel);
          desiredCamPos.copy(camTrackPos).addScaledVector(camTrackOutNorm, lateral);
          desiredCamPos.y = THREE.MathUtils.lerp(wide ? 3.22 + portrait * .55 : 2.63, 2.65, blendTunnel);
        }
        const ease = prefersReduced || delta === 0 ? 1 : 1 - Math.exp(-delta * 6.5);
        if (Math.abs(camera.fov - fieldOfView) > .001) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, fieldOfView, ease);
          camera.updateProjectionMatrix();
        }
        camera.position.lerp(desiredCamPos, ease);
        controls.target.lerp(desiredTarget, ease);
      }
      controls.update();
    };

    let revealed = false;
    let crossfade: Animation | undefined;
    let still: HTMLCanvasElement | undefined;
    const clearStill = () => {
      crossfade?.cancel();
      still?.remove();
      crossfade = undefined;
      still = undefined;
    };
    const renderOrbit = () => {
      renderer.render(scene, camera);
      marker.set(0, 1.75, 0).applyMatrix4(loco.matrixWorld);
      project(engineButton.current);
      // Keep the keyboard/touch target at rest while the ornament swings.
      for (const { brand, pivot, ornament } of archOrnaments) {
        const button = tagButtons.current.get(brand);
        if (!button || !pivot.parent) continue;
        marker.copy(pivot.position).add(ornament.position).applyMatrix4(pivot.parent.matrixWorld);
        project(button);
      }
    };
    const renderPreset = () => {
      updateFrame(elapsedTotal, 0);
      renderOrbit();
    };
    switchCamera.current = (galleryChange) => {
      cancelPointer();
      if (!revealed) return;
      clearStill();
      if (galleryChange && !prefersReduced) {
        // A straight fly-through between the track and gallery intersects the timber posts
        // and tunnel walls. Dissolve between two rendered poses without resetting scene time.
        const frame = renderer.domElement;
        still = document.createElement("canvas");
        still.width = frame.width;
        still.height = frame.height;
        still.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
        renderer.render(scene, camera);
        still.getContext("2d")?.drawImage(frame, 0, 0);
        container.appendChild(still);
        crossfade = still.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-out" });
        crossfade.onfinish = clearStill;
      }
      if (galleryChange || prefersReduced) renderPreset();
    };

    const animate = (now: number) => {
      const delta = Math.min((now - (lastTime ?? now)) / 1000, .05);
      lastTime = now;
      elapsedTotal += delta;
      updateFrame(elapsedTotal, delta);
      renderOrbit();
      rafId = requestAnimationFrame(animate);
    };
    const reveal = () => {
      if (disposed || !container.clientWidth || !container.clientHeight) return;
      handleResize();
      renderPreset();
      if (renderer.getContext().isContextLost()) return unavailable();
      container.appendChild(renderer.domElement);
      revealed = true;
      onReady?.();
      if (prefersReduced) {
        redrawRef.current = renderPreset;
        controls.addEventListener("change", renderOrbit);
      } else {
        rafId = requestAnimationFrame(animate);
      }
    };
    const observer = new ResizeObserver(() => {
      if (disposed) return;
      if (revealed) handleResize();
      else reveal();
    });
    renderer.domElement.addEventListener("webglcontextlost", unavailable);
    decoded.then(() => {
      if (disposed) return;
      observer.observe(container);
      reveal();
    }).catch(unavailable);

    return () => {
      disposed = true;
      observer.disconnect();
      clearStill();
      switchCamera.current = null;
      renderer.domElement.removeEventListener("webglcontextlost", unavailable);
      renderer.domElement.removeEventListener("pointerleave", clearHover);
      renderer.domElement.removeEventListener("pointercancel", cancelPointer);
      redrawRef.current = null;
      controls.removeEventListener("change", renderOrbit);
      window.cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener("wheel", stopAutoPreset);
      renderer.domElement.removeEventListener("keydown", orbitByKey);
      controls.dispose();
      renderer.domElement.removeEventListener("click", handleHandoffClick);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      const textures = new Set<THREE.Texture>();
      if (scene.environment) textures.add(scene.environment);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
          obj.geometry.dispose();
          if (obj instanceof THREE.InstancedMesh) obj.dispose();
          for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
            if (mat.map) textures.add(mat.map);
            mat.dispose();
          }
        }
      });
      textures.forEach((map) => map.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <>
      <div
        ref={mountRef}
        style={{ position: "absolute", inset: 0 }}
        aria-label="Droid Express crossing the alpine viaduct"
        role="group"
      />
      {cameraPreset === "ornaments" ? (
        (["vercel", "factory", "e2e", "omarchy"] as const).map((brand) => (
          <button
            key={brand}
            data-scene-ui
            ref={(button) => {
              if (button) tagButtons.current.set(brand, button);
              else tagButtons.current.delete(brand);
            }}
            className={styles.hotspot}
            aria-label={ORNAMENT_GIFT_TAGS[brand].title.split(" ")[0]}
            onClick={() => activateTag.current(brand)}
          />
        ))
      ) : (
        // React can replay this local action even when the opening image beats hydration.
        <form action={onTrainClick} data-scene-ui>
          <button
            ref={engineButton}
            className={`${styles.hotspot} ${styles.engine}`}
            aria-label="Whistle and snow flurry"
            onPointerUp={(e) => {
              if (e.isPrimary && e.pointerType === "touch") releasedEngineTouch.current = e.pointerId;
            }}
            onClick={() => { releasedEngineTouch.current = null; }}
          />
        </form>
      )}
    </>
  );
}
