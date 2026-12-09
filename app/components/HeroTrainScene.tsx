"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  createBrandOrnament3D,
  createFactoryTreeTopper3D,
} from "./three-ornaments";
import type { OrnamentBrand } from "./BrandOrnaments";

export type HeroCameraPreset = "viaduct" | "ornaments" | "locomotive";

export interface HeroTrainSceneProps {
  cameraPreset?: HeroCameraPreset;
  presetTick?: number;
  burstSignal?: number;
  onOrnamentClick?: (brand: OrnamentBrand) => void;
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

function createSkyBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, "#02060B");
    sky.addColorStop(0.32, "#061320");
    sky.addColorStop(0.62, "#0D2430");
    sky.addColorStop(0.88, "#18373F");
    sky.addColorStop(1, "#08151C");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    const horizonGlow = ctx.createRadialGradient(540, 390, 20, 540, 390, 360);
    horizonGlow.addColorStop(0, "rgba(245, 166, 75, 0.14)");
    horizonGlow.addColorStop(1, "rgba(245, 166, 75, 0)");
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, 1024, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAuroraCurtain(
  width: number,
  height: number,
  phaseOffset: number
): { mesh: THREE.Mesh; uniforms: { uTime: { value: number } } } {
  const geo = new THREE.PlaneGeometry(width, height, 64, 16);
  // Gently bow the curtain into an alpine sky arc
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const norm = x / (width * 0.5);
    pos.setZ(i, Math.cos(norm * Math.PI * 0.55) * 4.5);
  }
  geo.computeVertexNormals();

  const uniforms = {
    uTime: { value: 0 },
    uPhase: { value: phaseOffset },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(p.x * 0.14 + uTime * 0.45 + uPhase) * 1.15
                   + cos(p.x * 0.07 - uTime * 0.3 + uPhase) * 0.9;
        p.z += wave * (0.4 + uv.y * 0.8);
        p.y += sin(p.x * 0.1 + uTime * 0.28 + uPhase) * 0.65;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        float xFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float yFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
        float ribbons = 0.52
          + 0.28 * sin(vUv.x * 22.0 + uTime * 0.65 + uPhase)
          + 0.20 * sin(vUv.x * 38.0 - uTime * 0.42 + vUv.y * 2.5);
        float shimmer = smoothstep(0.18, 0.95, ribbons);
        vec3 colBottom = vec3(0.24, 0.92, 0.66);
        vec3 colMid = vec3(0.16, 0.72, 0.78);
        vec3 colTop = vec3(0.36, 0.45, 0.88);
        vec3 col = mix(colBottom, colMid, smoothstep(0.05, 0.55, vUv.y));
        col = mix(col, colTop, smoothstep(0.5, 0.95, vUv.y));
        float alpha = xFade * yFade * shimmer * 0.42;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, uniforms };
}

/** Arched window/door profile: rectangle with a semicircular top. */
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

function createSnowSpruce(scale = 1, withLights = false): THREE.Group {
  const tree = new THREE.Group();

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3a2517, roughness: 0.95 });
  const deepPineMat = new THREE.MeshStandardMaterial({
    color: 0x10362a,
    roughness: 0.86,
  });
  const midPineMat = new THREE.MeshStandardMaterial({
    color: 0x1a4f3e,
    roughness: 0.84,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xe5f0f4,
    roughness: 0.72,
  });

  // Visible bark trunk with a slight taper
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 1.15, 10), barkMat);
  trunk.position.y = 0.55;
  tree.add(trunk);

  // Soft snow mound around the roots
  const rootSnow = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), snowCapMat);
  rootSnow.scale.set(1.15, 0.38, 1.15);
  rootSnow.position.y = 0.05;
  tree.add(rootSnow);

  const tiers = [
    { y: 1.12, r: 1.12, h: 1.25 },
    { y: 1.88, r: 0.92, h: 1.15 },
    { y: 2.58, r: 0.7, h: 1.05 },
    { y: 3.22, r: 0.48, h: 0.9 },
    { y: 3.74, r: 0.26, h: 0.65 },
  ];

  tiers.forEach((tier, idx) => {
    // Ruffled, drooping bough tier with scalloped edges
    const bough = new THREE.Mesh(
      ruffledConeGeometry(tier.r, tier.h, 6 + (idx % 3), 0.27 - idx * 0.035, idx * 1.7 + 0.4),
      idx % 2 === 0 ? deepPineMat : midPineMat
    );
    bough.position.y = tier.y;
    bough.rotation.y = idx * 0.55;
    tree.add(bough);

    // Irregular snow blanket hugging the bough tops
    const snow = new THREE.Mesh(
      ruffledConeGeometry(tier.r * 0.74, tier.h * 0.46, 5 + (idx % 2), 0.17, idx * 2.3 + 1.1),
      snowCapMat
    );
    snow.position.y = tier.y + tier.h * 0.3;
    snow.rotation.y = idx * 0.55 + 0.22;
    tree.add(snow);

    // Pillow snow lumps resting on the lower boughs
    if (idx < 3) {
      for (let j = 0; j < 2; j++) {
        const a = idx * 2.1 + j * 2.4 + 0.6;
        const lump = new THREE.Mesh(new THREE.SphereGeometry(0.15 + (j % 2) * 0.05, 8, 6), snowCapMat);
        lump.scale.set(1.35, 0.42, 1.1);
        lump.position.set(
          Math.cos(a) * tier.r * 0.62,
          tier.y - tier.h * 0.22,
          Math.sin(a) * tier.r * 0.62
        );
        lump.rotation.y = a;
        tree.add(lump);
      }
    }
  });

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
  const beamSpan = 13.8;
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
  const swagCount = 46;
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
    { brand: "vercel", x: -3.45, drop: 0.95, scale: 0.68, phase: 0.3 },
    { brand: "factory", x: -1.15, drop: 1.12, scale: 0.72, phase: 1.4 },
    { brand: "e2e", x: 1.15, drop: 1.1, scale: 0.7, phase: 2.5 },
    { brand: "omarchy", x: 3.45, drop: 0.95, scale: 0.68, phase: 3.6 },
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

function buildSteamExpress(glowTex: THREE.Texture): {
  trainGroup: THREE.Group;
  wheels: THREE.Object3D[];
  connectingRods: THREE.Object3D[];
  headlampLight: THREE.SpotLight;
  headlampTarget: THREE.Object3D;
  chimneyLocalOrigin: THREE.Vector3;
} {
  const trainGroup = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const connectingRods: THREE.Object3D[] = [];

  const crimsonMat = new THREE.MeshPhysicalMaterial({
    color: 0x9c2226,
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
    color: 0xe6ba5c,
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
    color: 0xffe9b5,
    emissive: 0xffb347,
    emissiveIntensity: 2.25,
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
      new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, 0.07, 24),
      wheelRimMat
    );
    rim.rotation.x = Math.PI / 2;
    wg.add(rim);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, 0.16, 14),
      brassMat
    );
    hub.rotation.x = Math.PI / 2;
    wg.add(hub);
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(radius * 0.86, 0.042, 0.07),
        ironMat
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
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.04, h * 0.92, 0.03), ironMat);
    mullion.position.z = 0.045;
    win.add(mullion);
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

  const wreathBow = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.18, 0.26),
    crimsonMat
  );
  wreathBow.position.set(3.08, 1.3, 0);
  loco.add(wreathBow);

  // Brass headlamp + real SpotLight + volumetric beam cone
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
  lampHalo.scale.set(2.9, 2.9, 1);
  lampHalo.position.set(3.28, 2.38, 0);
  loco.add(lampHalo);

  const beamGeo = new THREE.ConeGeometry(2.6, 13.0, 24, 1, true);
  beamGeo.translate(0, -6.5, 0);
  beamGeo.rotateZ(Math.PI / 2);
  const beamCone = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffc66e,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  beamCone.position.set(3.2, 2.38, 0);
  beamCone.rotation.z = -0.09;
  loco.add(beamCone);

  const innerBeamGeo = new THREE.ConeGeometry(1.15, 8.6, 20, 1, true);
  innerBeamGeo.translate(0, -4.3, 0);
  innerBeamGeo.rotateZ(Math.PI / 2);
  const innerBeam = new THREE.Mesh(
    innerBeamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffe8a8,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  innerBeam.position.set(3.2, 2.38, 0);
  innerBeam.rotation.z = -0.09;
  loco.add(innerBeam);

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
    cabWin.position.set(-1.86, 2.14, z > 0 ? 0.9 : -0.96);
    if (z < 0) cabWin.rotation.y = Math.PI;
    loco.add(cabWin);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.05), brassMat);
    sill.position.set(-1.86, 1.6, z);
    loco.add(sill);
  }

  // Curved arched cab roof (extruded arch prism) with pillowy snow
  const cabRoofGeo = new THREE.ExtrudeGeometry(archShape(2.2, 0.55), {
    depth: 2.4,
    bevelEnabled: false,
  });
  const cabRoof = new THREE.Mesh(cabRoofGeo, ironMat);
  cabRoof.rotation.y = Math.PI / 2;
  cabRoof.position.set(-3.12, 2.86, 0);
  loco.add(cabRoof);
  for (const sx of [-2.6, -1.92, -1.24]) {
    const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), snowRoofMat);
    pillow.scale.set(1.15, 0.34, 0.98);
    pillow.position.set(sx, 3.34, 0);
    loco.add(pillow);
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

    const rod = new THREE.Mesh(new RoundedBoxGeometry(2.75, 0.09, 0.06, 2, 0.03), brassMat);
    rod.position.set(-0.35, 0.56, z + (z > 0 ? 0.09 : -0.09));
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

  // === 3. THREE ILLUMINATED PULLMAN PASSENGER CARRIAGES ===
  const carriageXs = [-7.05, -12.75, -18.45];
  for (let idx = 0; idx < carriageXs.length; idx++) {
    const cx = carriageXs[idx];
    const car = new THREE.Group();
    car.position.x = cx;

    const carChassis = new THREE.Mesh(new RoundedBoxGeometry(5.1, 0.34, 1.76, 2, 0.05), ironMat);
    carChassis.position.y = 0.58;
    car.add(carChassis);
    const carBody = new THREE.Mesh(new RoundedBoxGeometry(4.85, 1.78, 1.84, 4, 0.09), spruceCarMat);
    carBody.position.y = 1.64;
    car.add(carBody);
    const waist = new THREE.Mesh(new THREE.BoxGeometry(4.92, 0.08, 1.88), brassMat);
    waist.position.y = 1.15;
    car.add(waist);

    // Curved arched clerestory roof (extruded arch prism)
    const roofGeo = new THREE.ExtrudeGeometry(archShape(2.0, 0.62), {
      depth: 4.9,
      bevelEnabled: false,
    });
    const clerestoryRoof = new THREE.Mesh(roofGeo, ironMat);
    clerestoryRoof.rotation.y = Math.PI / 2;
    clerestoryRoof.position.set(-2.45, 2.52, 0);
    car.add(clerestoryRoof);

    // Pillow snow drifts along the roof ridge
    for (let s = 0; s < 5; s++) {
      const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), snowRoofMat);
      pillow.scale.set(1.35, 0.32, 0.9);
      pillow.position.set(-1.9 + s * 0.95, 3.12, (s % 2) * 0.08 - 0.04);
      car.add(pillow);
    }

    for (const z of [-0.935, 0.935]) {
      // Molded brass arched windows with warm glass
      for (const wx of [-1.62, -0.54, 0.54, 1.62]) {
        const win = makeArchedWindow(0.64, 0.88);
        win.position.set(wx, 1.7, z > 0 ? 0.9 : -0.95);
        if (z < 0) win.rotation.y = Math.PI;
        car.add(win);

        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.05), brassMat);
        sill.position.set(wx, 1.16, z);
        car.add(sill);
      }
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
      for (let b = 0; b < 7; b++) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), bulbMat);
        bulb.position.set(-2.1 + b * 0.7, 2.52, z + (z > 0 ? 0.04 : -0.04));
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

  const chimneyLocalOrigin = new THREE.Vector3(2.8 + 2.35, 3.66, 0);
  return {
    trainGroup,
    wheels,
    connectingRods,
    headlampLight,
    headlampTarget,
    chimneyLocalOrigin,
  };
}

function buildAlpineViaduct(glowTex: THREE.Texture): THREE.Group {
  const viaduct = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x26363e,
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

  const span = 62;
  const deck = new THREE.Mesh(new RoundedBoxGeometry(span, 0.74, 3.55, 2, 0.08), stoneMat);
  deck.position.set(0, -0.37, 0);
  viaduct.add(deck);

  for (const z of [-1.62, 1.62]) {
    const parapet = new THREE.Mesh(
      new RoundedBoxGeometry(span, 0.4, 0.26, 2, 0.06),
      stoneTrimMat
    );
    parapet.position.set(0, 0.14, z);
    viaduct.add(parapet);

    const snowCap = new THREE.Mesh(
      new RoundedBoxGeometry(span, 0.13, 0.34, 2, 0.05),
      snowLedgeMat
    );
    snowCap.position.set(0, 0.4, z);
    viaduct.add(snowCap);

    // Wrought-iron parapet railings
    for (let x = -30; x <= 30; x += 2.5) {
      const fencePost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.034, 0.52, 8),
        ironDarkMat
      );
      fencePost.position.set(x, 0.72, z);
      viaduct.add(fencePost);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.05, 0.06), ironDarkMat);
    topRail.position.set(0, 0.99, z);
    viaduct.add(topRail);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.032, 0.05), ironDarkMat);
    midRail.position.set(0, 0.72, z);
    viaduct.add(midRail);
  }

  // Pillow snowdrifts heaped along both parapets
  for (let i = 0; i < 14; i++) {
    const drift = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), snowLedgeMat);
    drift.scale.set(1.6, 0.42, 0.8);
    drift.position.set(
      -28 + ((i * 4.3) % 56),
      0.52,
      (i % 2 === 0 ? 1.62 : -1.62) + Math.sin(i * 2.1) * 0.05
    );
    viaduct.add(drift);
  }

  // Translucent crystal icicles hanging beneath the front cornice
  for (let i = 0; i < 22; i++) {
    const h = 0.4 + Math.abs(Math.sin(i * 3.7)) * 0.65;
    const icicle = new THREE.Mesh(
      new THREE.ConeGeometry(0.05 + Math.abs(Math.sin(i * 1.9)) * 0.045, h, 8),
      icicleMat
    );
    icicle.rotation.x = Math.PI;
    icicle.position.set(-29 + i * 2.75 + Math.sin(i * 5.3) * 0.5, -0.74 - h / 2 + 0.04, 1.72);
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

    // Vintage lamp posts on far parapet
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

  for (let x = -30; x <= 30; x += 0.68) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 2.2), tieMat);
    tie.position.set(x, 0.04, 0);
    viaduct.add(tie);
  }
  for (const rz of [-0.76, 0.76]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.1, 0.08), railMat);
    rail.position.set(0, 0.12, rz);
    viaduct.add(rail);
  }

  return viaduct;
}

export function HeroTrainScene({
  cameraPreset = "viaduct",
  presetTick = 0,
  burstSignal = 0,
  onOrnamentClick,
  onTrainClick,
}: HeroTrainSceneProps = {}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const burstPowerRef = useRef(0);
  const presetRef = useRef<HeroCameraPreset>(cameraPreset);
  const transitionActiveRef = useRef(false);
  const onOrnamentClickRef = useRef(onOrnamentClick);
  const onTrainClickRef = useRef(onTrainClick);

  onOrnamentClickRef.current = onOrnamentClick;
  onTrainClickRef.current = onTrainClick;

  useEffect(() => {
    presetRef.current = cameraPreset;
    transitionActiveRef.current = true;
  }, [cameraPreset, presetTick]);

  useEffect(() => {
    if (burstSignal > 0) {
      burstPowerRef.current = 1.0;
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
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth || 1440;
    const height = container.clientHeight || window.innerHeight || 900;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = createSkyBackdropTexture();
    scene.fog = new THREE.FogExp2(0x091821, 0.0135);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);
    // Dramatic 3/4 alpine perspective framing aurora sky, 3D ornament arch, thundering steam train,
    // stone viaduct arches, frozen river, and hero wayside spruce!
    const defaultCamPos = new THREE.Vector3(5.6, 4.25, 18.6);
    const defaultTarget = new THREE.Vector3(0.4, 2.35, 1.8);
    camera.position.copy(defaultCamPos);

    // Full OrbitControls with smooth damping
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 32;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.update();

    const stopAutoPreset = () => {
      transitionActiveRef.current = false;
    };
    controls.addEventListener("start", stopAutoPreset);

    // === ATMOSPHERIC LIGHTING ===
    const hemiLight = new THREE.HemisphereLight(0x88c2e2, 0x0f2523, 0.96);
    scene.add(hemiLight);

    const moonLight = new THREE.DirectionalLight(0xd8eeff, 1.5);
    moonLight.position.set(12, 20, 14);
    scene.add(moonLight);

    const auroraLight = new THREE.DirectionalLight(0x4ef0be, 0.72);
    auroraLight.position.set(-14, 14, -12);
    scene.add(auroraLight);

    // Dedicated warm gallery fill illuminating the 4 foreground 3D ornaments on the pine arch
    const archKeyLight = new THREE.PointLight(0xffe1a6, 8.5, 14, 1.25);
    archKeyLight.position.set(0, 5.4, 12.6);
    scene.add(archKeyLight);

    const heroTreeGlow = new THREE.PointLight(0xffd07d, 5.5, 10, 1.4);
    heroTreeGlow.position.set(9.4, 1.6, 5.4);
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

    // === ANIMATED GLSL AURORA BOREALIS CURTAINS ===
    const aurora1 = createAuroraCurtain(58, 12.5, 0.2);
    aurora1.mesh.position.set(-2, 11.2, -29);
    aurora1.mesh.rotation.y = 0.08;
    scene.add(aurora1.mesh);

    const aurora2 = createAuroraCurtain(46, 9.5, 2.6);
    aurora2.mesh.position.set(5, 9.8, -23.5);
    aurora2.mesh.rotation.y = -0.1;
    scene.add(aurora2.mesh);

    // === MOON & TWINKLING STARFIELD ===
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 28, 28),
      new THREE.MeshBasicMaterial({ color: 0xfbf2da })
    );
    moon.position.set(-11.5, 11.2, -32);
    scene.add(moon);

    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xdff0ff,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    moonHalo.scale.set(12.5, 12.5, 1);
    moonHalo.position.copy(moon.position);
    scene.add(moonHalo);

    const starCount = 420;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] =
        ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 90 - 20;
      starPositions[i * 3 + 1] =
        3.5 + Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1) * 24;
      starPositions[i * 3 + 2] = -28 - (i % 18) * 1.4;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        map: snowTex,
        color: 0xf9f1dc,
        size: 0.36,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    scene.add(stars);

    // === SCULPTED ALPINE PEAKS, SNOWY VALLEY & MOONLIT FROZEN RIVER ===
    const farRange = buildAlpineRange(92, 20, 14.5, 1.3, 0x0f242e, 0xaec8d2);
    farRange.position.set(0, -4.6, -24);
    scene.add(farRange);

    const midRange = buildAlpineRange(76, 16, 8.6, 4.1, 0x132b34, 0xc3d7de);
    midRange.position.set(-1, -4.8, -14.5);
    scene.add(midRange);

    const valleyFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 80, 32, 20),
      new THREE.MeshStandardMaterial({
        color: 0x8ea9b3,
        roughness: 0.86,
        metalness: 0.05,
      })
    );
    valleyFloor.rotation.x = -Math.PI / 2;
    valleyFloor.position.set(0, -4.9, -4);
    scene.add(valleyFloor);

    // Moonlit frozen alpine river winding beneath the stone viaduct arches
    const riverShape = new THREE.Shape();
    riverShape.moveTo(-2.6, -30);
    riverShape.bezierCurveTo(-1.2, -16, 2.8, -6, 0.8, 4);
    riverShape.bezierCurveTo(-1.4, 14, 1.5, 22, 2.2, 32);
    riverShape.lineTo(-3.2, 32);
    riverShape.bezierCurveTo(-4.4, 22, -6.2, 14, -4.2, 4);
    riverShape.bezierCurveTo(-2.2, -6, -5.8, -16, -7.2, -30);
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

    // === MULTI-ARCH STONE VIADUCT & THUNDERING DROID EXPRESS TRAIN ===
    const viaduct = buildAlpineViaduct(glowTex);
    scene.add(viaduct);

    const {
      trainGroup,
      wheels,
      connectingRods,
      headlampLight,
      chimneyLocalOrigin,
    } = buildSteamExpress(glowTex);
    // Start right in the golden hero framing (locomotive center-right, 3 lit carriages across arches)
    let trainX = 1.4;
    trainGroup.position.set(trainX, 0.16, 0);
    scene.add(trainGroup);

    // === ALPINE PINE CANYON & HERO WAYSIDE CHRISTMAS SPRUCE ===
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
      // Canyon valley spruces in front of viaduct
      { x: -12.2, y: -4.8, z: 4.5, s: 1.45, lit: true },
      { x: -8.6, y: -4.8, z: 5.8, s: 1.25, lit: false },
      { x: -5.2, y: -4.8, z: 4.6, s: 1.15, lit: false },
      { x: 5.6, y: -4.8, z: 4.8, s: 1.2, lit: false },
      { x: 12.6, y: -4.6, z: 4.2, s: 1.55, lit: true },
    ];
    for (const f of forestLayout) {
      const t = createSnowSpruce(f.s, f.lit);
      t.position.set(f.x, f.y, f.z);
      scene.add(t);
    }

    // Hero Wayside Alpine Spruce crowned with radiant 3D Factory Tree Topper
    const heroSpruce = createSnowSpruce(1.55, true);
    heroSpruce.position.set(12.4, -4.6, 5.8);
    scene.add(heroSpruce);

    const treeTopper = createFactoryTreeTopper3D(0.52);
    treeTopper.position.set(12.4, 2.05, 5.8);
    scene.add(treeTopper);

    // === FOREGROUND 3D SNOW-FLOCKED EVERGREEN TIMBER ARCH + 4 3D BRAND ORNAMENTS ===
    const {
      archGroup,
      ornaments: archOrnaments,
      fairyBulbs,
    } = buildEvergreenTimberArch(glowTex);
    archGroup.position.set(1.85, 0.42, 8.6);
    archGroup.rotation.y = 0.2;
    scene.add(archGroup);
    // Keep front gallery key light aligned with the angled ornament arch
    archKeyLight.position.set(2.6, 5.6, 12.6);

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

    // === ANIMATED 3D CHIMNEY STEAM PLUME ===
    const steamPuffs: Array<{
      sprite: THREE.Sprite;
      pos: THREE.Vector3;
      age: number;
      life: number;
      driftZ: number;
    }> = [];
    const steamTex = createSoftGlowTexture(
      "rgba(238,246,250,0.6)",
      "rgba(195,216,228,0.26)",
      "rgba(180,200,210,0)"
    );
    const chimneyWorldPos = new THREE.Vector3();
    for (let i = 0; i < 28; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: steamTex,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        })
      );
      scene.add(sp);
      const t = i / 28;
      steamPuffs.push({
        sprite: sp,
        pos: new THREE.Vector3(
          trainX + chimneyLocalOrigin.x - t * 8.5,
          0.16 + chimneyLocalOrigin.y + t * 3.2,
          ((i % 5) - 2) * 0.14
        ),
        age: t * 3.8,
        life: 3.8,
        driftZ: ((i % 5) - 2) * 0.16,
      });
    }

    // === 3D SWIRLING SNOW PARTICLES (760 soft snowflakes) ===
    const snowCount = 760;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowSpeeds = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 56;
      snowPositions[i * 3 + 1] = Math.random() * 20 - 4.5;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 38 + 4;
      snowSpeeds[i] = 0.65 + Math.random() * 1.15;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
    const snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        map: snowTex,
        color: 0xf7fbff,
        size: 0.24,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    scene.add(snowPoints);

    // === RAYCAST INTERACTION (Click/Hover 3D Ornaments or Train) ===
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getHitObject = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const targets: THREE.Object3D[] = [
        ...archOrnaments.map((o) => o.ornament),
        treeTopper,
        trainGroup,
      ];
      const hits = raycaster.intersectObjects(targets, true);
      return hits[0] ?? null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = getHitObject(e.clientX, e.clientY);
      const isInteractive = Boolean(
        hit && (hit.object.userData.ornamentBrand || hit.object.userData.isTrain)
      );
      renderer.domElement.style.cursor = isInteractive ? "pointer" : "grab";
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 8) return; // User was orbiting, not clicking

      const hit = getHitObject(e.clientX, e.clientY);
      if (!hit) return;

      const brand = hit.object.userData.ornamentBrand as OrnamentBrand | undefined;
      if (brand) {
        const ctrl = archOrnaments.find((o) => o.brand === brand);
        if (ctrl) {
          ctrl.swingAmp = 0.52;
          ctrl.swingAge = 0;
          ctrl.spinBoost = Math.PI * 2.2;
          ctrl.ornament.getWorldPosition(ctrl.worldCenter);
          spawnSparkleBurst(ctrl.worldCenter);
        } else {
          const wp = new THREE.Vector3();
          treeTopper.getWorldPosition(wp);
          spawnSparkleBurst(wp);
        }
        onOrnamentClickRef.current?.(brand);
        return;
      }

      if (hit.object.userData.isTrain) {
        burstPowerRef.current = 1.0;
        onTrainClickRef.current?.();
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth || 1440;
      const h = container.clientHeight || window.innerHeight || 900;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    // === CAMERA PRESET TARGETS ===
    const desiredCamPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    let wheelPhase = 0;
    const steamNormal = new THREE.Color(0xffffff);
    const steamGold = new THREE.Color(0xffe09a);
    const steamMix = new THREE.Color();

    let rafId = 0;
    let lastTime = performance.now();
    let elapsedTotal = 1.5;

    const updateFrame = (elapsed: number, delta: number) => {
      // Update aurora GLSL shaders
      aurora1.uniforms.uTime.value = elapsed;
      aurora2.uniforms.uTime.value = elapsed * 0.92;

      // Smoothly decay interactive whistle & flurry burst
      if (burstPowerRef.current > 0.001) {
        burstPowerRef.current = Math.max(0, burstPowerRef.current - delta * 0.3);
      }
      const burst = burstPowerRef.current;

      // Continuously glide the Droid Express across the stone viaduct
      const trainSpeed = prefersReduced ? 0 : 1.75 + burst * 2.2;
      trainX += trainSpeed * delta;
      if (trainX > 32) {
        trainX = -24;
      }
      trainGroup.position.x = trainX;
      trainGroup.position.y =
        0.16 + Math.sin(elapsed * (7.5 + burst * 6)) * (0.012 + burst * 0.024);

      wheelPhase += delta * (2.6 + burst * 4.5);
      for (const w of wheels) w.rotation.z = -wheelPhase;
      for (const rod of connectingRods) {
        rod.position.x = -0.35 + Math.cos(wheelPhase) * 0.16;
        rod.position.y = 0.56 + Math.sin(wheelPhase) * 0.14;
      }

      headlampLight.intensity = 28 + Math.sin(elapsed * 5.2) * 1.5 + burst * 26;

      // Update chimney steam puffs emitted from the moving locomotive stack
      chimneyWorldPos.set(
        trainX + chimneyLocalOrigin.x,
        trainGroup.position.y + chimneyLocalOrigin.y,
        0
      );
      steamMix.copy(steamNormal).lerp(steamGold, burst * 0.85);
      for (const puff of steamPuffs) {
        puff.age += delta * (1 + burst * 1.45);
        if (puff.age >= puff.life) {
          puff.age -= puff.life;
          puff.pos.copy(chimneyWorldPos);
        }
        const t = puff.age / puff.life;
        puff.pos.x -= (1.3 + burst * 0.9) * delta;
        puff.pos.y += (1.15 + burst * 1.1) * delta;
        puff.pos.z += puff.driftZ * delta;
        puff.sprite.position.copy(puff.pos);
        const s = 0.85 + t * (3.6 + burst * 2.2);
        puff.sprite.scale.set(s, s * 0.88, 1);
        const smat = puff.sprite.material as THREE.SpriteMaterial;
        smat.color.copy(steamMix);
        smat.opacity = Math.sin(t * Math.PI) * (0.48 + burst * 0.34);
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
        item.pivot.rotation.z = idleZ + springZ + burst * Math.sin(elapsed * 8 + item.basePhase) * 0.14;
        item.ornament.rotation.y = idleY + item.spinBoost + burst * Math.PI * 1.5;
      }

      // Subtle fairy-light twinkle pulse on the 3D evergreen arch
      for (let i = 0; i < fairyBulbs.length; i++) {
        const mat = fairyBulbs[i].material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity =
          1.85 + 0.75 * Math.sin(elapsed * 2.8 + i * 0.65) + burst * 1.4;
      }

      treeTopper.rotation.y = Math.sin(elapsed * 0.75) * 0.4 + burst * Math.PI * 1.5;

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
          posArr[i * 3 + 1] = 15.5;
          posArr[i * 3] = (Math.random() - 0.5) * 56;
        }
        if (posArr[i * 3] < -28) posArr[i * 3] = 28;
      }
      snowGeo.attributes.position.needsUpdate = true;

      // Frame-rate independent smooth camera preset transitions & live locomotive tracking
      const blend = 1 - Math.exp(-delta * 5.5);
      const activePreset = presetRef.current;
      if (activePreset === "locomotive") {
        const locoWorldX = trainX + 3.1;
        desiredTarget.set(locoWorldX + 0.4, 1.85, 0);
        desiredCamPos.set(locoWorldX + 5.2, 2.55, 6.2);
        if (transitionActiveRef.current) {
          camera.position.lerp(desiredCamPos, blend);
          controls.target.lerp(desiredTarget, blend * 1.15);
        }
      } else if (transitionActiveRef.current) {
        if (activePreset === "ornaments") {
          desiredCamPos.set(3.2, 5.15, 14.8);
          desiredTarget.set(1.85, 5.35, 8.6);
        } else {
          desiredCamPos.copy(defaultCamPos);
          desiredTarget.copy(defaultTarget);
        }
        camera.position.lerp(desiredCamPos, blend);
        controls.target.lerp(desiredTarget, blend);
        if (
          camera.position.distanceTo(desiredCamPos) < 0.06 &&
          controls.target.distanceTo(desiredTarget) < 0.06
        ) {
          transitionActiveRef.current = false;
        }
      }

      controls.update();
    };

    // Render crisp initial hero frame immediately
    updateFrame(elapsedTotal, 0.016);
    renderer.render(scene, camera);

    if (!prefersReduced) {
      const animate = (now: number) => {
        rafId = window.requestAnimationFrame(animate);
        const delta = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        elapsedTotal += delta;
        updateFrame(elapsedTotal, delta);
        renderer.render(scene, camera);
      };
      rafId = window.requestAnimationFrame(animate);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      controls.removeEventListener("start", stopAutoPreset);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 75% 60% at 62% 28%, rgba(79,181,164,0.28), transparent 60%), radial-gradient(circle at 65% 60%, rgba(245,166,75,0.25), transparent 45%), linear-gradient(180deg, #030910 0%, #0d222b 65%, #061016 100%)",
        }}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      ref={mountRef}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
      }}
      aria-label="Full-viewport interactive 3D Alpine Midnight Express world with aurora sky, stone viaduct, steam train, and four sculpted 3D brand ornaments"
      role="img"
    />
  );
}
