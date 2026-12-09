"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createBrandOrnament3D } from "../../components/three-ornaments";
import type { OrnamentBrand } from "../../components/BrandOrnaments";
import {
  buildAlpineMountainRange,
  buildArtDecoSconce,
  buildCocoaSet,
  buildExteriorLandmarks,
  buildPinecone,
  buildPullmanLamp,
  buildRuffledSnowPine,
  buildVacuumTubeRadio,
  buildVelvetBow,
  buildVelvetCurtain,
  createCandyCaneTexture,
  createFrostGlassTexture,
  createMahoganyTexture,
  createSoftParticleTexture,
  createWovenGoldClothTexture,
} from "./scene-sculpt";
import { CHANNELS, MAX_FREQ, MIN_FREQ, type RadioChannel } from "./stations-data";
import styles from "./radio.module.css";

export type CameraPresetId = "lounge" | "ornaments" | "radio";

export interface OrnamentClickPayload {
  brand: OrnamentBrand;
  title: string;
  note: string;
}

interface RadioCarSceneProps {
  channel: RadioChannel;
  channelIndex: number;
  cameraPreset: CameraPresetId;
  reducedMotion: boolean;
  audioOn: boolean;
  skyActionTick: number;
  onSelectChannel: (nextIndex: number) => void;
  onOrnamentClick: (payload: OrnamentClickPayload) => void;
  onWindowMagic: () => void;
  onWebGLFallback: () => void;
}

const ORNAMENT_TAG_INFO: Record<OrnamentBrand, { title: string; note: string }> = {
  vercel: { title: "Vercel", note: "Deployed for the Night Shift" },
  factory: { title: "Factory", note: "Built in parallel with Droid" },
  e2e: { title: "E2E (e2e.com)", note: "Verified like a real rider" },
  omarchy: { title: "Omarchy", note: "Powered on Linux night & day" },
};

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  lounge: { pos: [0.0, 1.52, 2.94], target: [0.0, 1.16, -0.92] },
  ornaments: { pos: [0.0, 1.88, 1.62], target: [0.0, 1.98, -1.35] },
  radio: { pos: [-0.08, 1.24, 1.62], target: [-0.1, 0.88, 0.22] },
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawRadioDialCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  channel: RadioChannel,
  needleFreq: number,
  time: number,
  surge: number
) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#120f0b");
  bg.addColorStop(0.58, "#25180d");
  bg.addColorStop(1, "#331e0e");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const amberBloom = ctx.createRadialGradient(w * 0.5, h * 0.85, 20, w * 0.5, h * 0.65, w * 0.6);
  amberBloom.addColorStop(0, "rgba(255, 178, 82, 0.42)");
  amberBloom.addColorStop(1, "rgba(255, 178, 82, 0)");
  ctx.fillStyle = amberBloom;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(228, 180, 96, 0.55)";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.font = "700 20px monospace";
  ctx.fillStyle = "#e8bc72";
  ctx.fillText("FM · NIGHT SHIFT SHORTWAVE BAND", 32, 46);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffdf9e";
  ctx.fillText(channel.callsign, w - 32, 46);
  ctx.textAlign = "left";

  const trackLeft = 56;
  const trackRight = w - 56;
  const trackW = trackRight - trackLeft;
  const trackY = 122;

  ctx.strokeStyle = "rgba(246, 208, 134, 0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(trackLeft, trackY);
  ctx.lineTo(trackRight, trackY);
  ctx.stroke();

  ctx.font = "600 18px monospace";
  ctx.textAlign = "center";
  for (let mark = 88; mark <= 108; mark += 2) {
    const x = trackLeft + ((mark - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * trackW;
    ctx.strokeStyle = "rgba(246, 208, 134, 0.72)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, trackY - 14);
    ctx.lineTo(x, trackY + 6);
    ctx.stroke();
    ctx.fillStyle = "#ecd6b0";
    ctx.fillText(String(mark), x, trackY + 30);
  }

  for (const ch of CHANNELS) {
    const px = trackLeft + ((ch.frequency - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * trackW;
    const isCurrent = ch.id === channel.id;
    ctx.fillStyle = isCurrent ? "#ffdd91" : "rgba(245, 166, 75, 0.55)";
    ctx.beginPath();
    ctx.arc(px, trackY - 22, isCurrent ? 7 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const nx = trackLeft + ((needleFreq - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * trackW;
  ctx.save();
  ctx.shadowColor = "#ff7c3a";
  ctx.shadowBlur = 18;
  const needleGrad = ctx.createLinearGradient(nx, trackY - 38, nx, trackY + 24);
  needleGrad.addColorStop(0, "#ff4d3d");
  needleGrad.addColorStop(0.55, "#ffbd59");
  needleGrad.addColorStop(1, "#fff5cf");
  ctx.strokeStyle = needleGrad;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(nx, trackY - 36);
  ctx.lineTo(nx, trackY + 18);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.font = "700 66px monospace";
  ctx.fillStyle = "#ffe5ad";
  ctx.shadowColor = "rgba(255, 168, 72, 0.65)";
  ctx.shadowBlur = 16;
  ctx.fillText(channel.freqLabel, 34, 232);
  ctx.shadowBlur = 0;

  ctx.font = "600 22px monospace";
  ctx.fillStyle = "#d9b06e";
  ctx.fillText("MHz", 232, 230);

  ctx.font = "600 28px Georgia, serif";
  ctx.fillStyle = "#f7eee0";
  ctx.fillText(channel.name, 34, 274);

  const barBaseX = w - 210;
  const barBottom = 258;
  ctx.font = "700 15px monospace";
  ctx.fillStyle = "#d8b47c";
  ctx.fillText("SIGNAL", barBaseX, 200);
  for (let b = 0; b < 6; b++) {
    const bh = 16 + b * 8;
    const bx = barBaseX + b * 28;
    const lit = b < channel.strength;
    ctx.fillStyle = lit ? (b >= 4 ? "#ffdd88" : "#f5a64b") : "rgba(255, 224, 175, 0.14)";
    ctx.fillRect(bx, barBottom - bh, 19, bh);
  }

  const scopeTop = 296;
  const scopeH = 68;
  ctx.fillStyle = "rgba(7, 15, 14, 0.84)";
  ctx.fillRect(28, scopeTop, w - 56, scopeH);
  ctx.strokeStyle = "rgba(216, 168, 82, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, scopeTop, w - 56, scopeH);

  ctx.save();
  ctx.strokeStyle = "#ffd98c";
  ctx.lineWidth = 3;
  ctx.shadowColor = "#ffaa44";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  const midY = scopeTop + scopeH * 0.5;
  const samples = 96;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const x = 32 + u * (w - 64);
    const env = Math.sin(u * Math.PI);
    const carrier =
      Math.sin(u * 20 + time * 4.2 + channel.frequency) * 0.55 +
      Math.sin(u * 35 - time * 2.9) * 0.28 +
      Math.sin(u * 68 + time * 14) * (1 - channel.clarity + surge * 0.9) * 0.5;
    const y = midY + carrier * env * (scopeH * 0.38);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

export default function RadioCarScene({
  channel,
  channelIndex,
  cameraPreset,
  reducedMotion,
  audioOn,
  skyActionTick,
  onSelectChannel,
  onOrnamentClick,
  onWindowMagic,
  onWebGLFallback,
}: RadioCarSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);

  const channelRef = useRef(channel);
  const indexRef = useRef(channelIndex);
  const presetRef = useRef<CameraPresetId>(cameraPreset);
  const reducedRef = useRef(reducedMotion);
  const audioOnRef = useRef(audioOn);
  const callbacksRef = useRef({ onSelectChannel, onOrnamentClick, onWindowMagic, onWebGLFallback });
  const triggerSkyMagicRef = useRef<((worldPt?: THREE.Vector3) => void) | null>(null);
  const tuningSurgeRef = useRef(0);
  const cameraLerpRef = useRef(0);

  useEffect(() => {
    const changed = channelRef.current.id !== channel.id;
    channelRef.current = channel;
    indexRef.current = channelIndex;
    if (changed) {
      tuningSurgeRef.current = 1;
    }
  }, [channel, channelIndex]);

  useEffect(() => {
    presetRef.current = cameraPreset;
    cameraLerpRef.current = 1;
  }, [cameraPreset]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    audioOnRef.current = audioOn;
  }, [audioOn]);

  useEffect(() => {
    callbacksRef.current = { onSelectChannel, onOrnamentClick, onWindowMagic, onWebGLFallback };
  }, [onSelectChannel, onOrnamentClick, onWindowMagic, onWebGLFallback]);

  useEffect(() => {
    if (skyActionTick > 0) {
      triggerSkyMagicRef.current?.();
    }
  }, [skyActionTick]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      callbacksRef.current.onWebGLFallback();
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#060e19");
    scene.fog = new THREE.FogExp2("#0c1c2c", 0.015);

    const aspect = width / height;
    const camera = new THREE.PerspectiveCamera(aspect < 0.75 ? 60 : 46, aspect, 0.1, 140);
    camera.position.set(...CAMERA_PRESETS.lounge.pos);
    if (aspect < 0.75) {
      camera.position.z = 3.28;
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.lounge.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 0.9;
    controls.maxDistance = 3.55;
    controls.minAzimuthAngle = -0.82;
    controls.maxAzimuthAngle = 0.82;
    controls.minPolarAngle = 0.95;
    controls.maxPolarAngle = 1.72;
    controls.update();

    const handleControlStart = () => {
      cameraLerpRef.current = 0;
    };
    controls.addEventListener("start", handleControlStart);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.19, 0.4, 0.89);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    // =========================================================================
    // LIGHTING: Warm Pullman candlelight interior + cool alpine moonlight fill
    // =========================================================================
    const hemiLight = new THREE.HemisphereLight(0x8cb8dc, 0x3f2014, 0.76);
    scene.add(hemiLight);

    const ceilingWarm = new THREE.PointLight(0xffcb82, 2.1, 9, 1.5);
    ceilingWarm.position.set(0, 2.68, 0.7);
    scene.add(ceilingWarm);

    const lampLight = new THREE.PointLight(0xffb454, 2.25, 5.8, 1.5);
    lampLight.position.set(-1.02, 1.14, 0.42);
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(512, 512);
    scene.add(lampLight);

    // Subtle warm fill on the cocoa mug & front of radio faceplate so close-up details shine
    const tableKeyFill = new THREE.PointLight(0xffd7a0, 1.15, 4.4, 1.6);
    tableKeyFill.position.set(0.65, 1.45, 1.32);
    scene.add(tableKeyFill);

    const tubeLight = new THREE.PointLight(0xff9a38, 0.72, 2.6, 1.75);
    tubeLight.position.set(-0.14, 1.34, 0.32);
    scene.add(tubeLight);

    const moonDirLight = new THREE.DirectionalLight(0xa4cef5, 0.96);
    moonDirLight.position.set(6, 9, -12);
    scene.add(moonDirLight);

    // =========================================================================
    // SHARED SCULPTING MATERIALS & TEXTURES
    // =========================================================================
    const mahoganyTex = createMahoganyTexture();
    const clothTex = createWovenGoldClothTexture();
    const candyTex = createCandyCaneTexture();
    const frostTex = createFrostGlassTexture();
    const particleTex = createSoftParticleTexture();

    const mahoganyMat = new THREE.MeshStandardMaterial({
      map: mahoganyTex,
      roughness: 0.34,
      metalness: 0.08,
    });
    const darkWalnutMat = new THREE.MeshStandardMaterial({
      color: 0x22100a,
      roughness: 0.4,
      metalness: 0.1,
    });
    const tableTopMat = new THREE.MeshPhysicalMaterial({
      map: mahoganyTex,
      color: 0x5d2e1d,
      roughness: 0.2,
      metalness: 0.06,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9ad58,
      metalness: 0.84,
      roughness: 0.29,
      emissive: 0x321f06,
      emissiveIntensity: 0.12,
    });
    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x261a12,
      metalness: 0.72,
      roughness: 0.34,
    });
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0x681722,
      roughness: 0.88,
      metalness: 0.04,
    });

    // =========================================================================
    // 1. LIVE 3D SNOWY ALPINE WORLD OUTSIDE THE PANORAMIC WINDOWS
    // =========================================================================
    const exteriorGroup = new THREE.Group();
    scene.add(exteriorGroup);

    // 1A. Custom GLSL ShaderMaterial Aurora Borealis + Twinkling Winter Sky Backdrop
    const auroraUniforms = {
      uTime: { value: 14.0 },
      uSkyTop: { value: new THREE.Color(channelRef.current.skyTop) },
      uSkyMid: { value: new THREE.Color(channelRef.current.skyMid) },
      uSkyHorizon: { value: new THREE.Color(channelRef.current.skyHorizon) },
      uAuroraA: { value: new THREE.Color(channelRef.current.auroraPrimary) },
      uAuroraB: { value: new THREE.Color(channelRef.current.auroraSecondary) },
    };

    const auroraSkyMat = new THREE.ShaderMaterial({
      uniforms: auroraUniforms,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyMid;
        uniform vec3 uSkyHorizon;
        uniform vec3 uAuroraA;
        uniform vec3 uAuroraB;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          vec3 sky = mix(uSkyHorizon, uSkyMid, smoothstep(0.14, 0.54, vUv.y));
          sky = mix(sky, uSkyTop, smoothstep(0.52, 0.96, vUv.y));

          float waveA = sin(vUv.x * 7.5 + uTime * 0.34) * 0.055 + cos(vUv.x * 13.0 - uTime * 0.22) * 0.025;
          float bandA = exp(-pow((vUv.y - (0.64 + waveA)) / 0.11, 2.0));
          float shimmerA = 0.62 + 0.38 * sin(vUv.x * 24.0 + uTime * 0.9);
          float fadeEdge = smoothstep(0.05, 0.22, vUv.x) * smoothstep(0.95, 0.78, vUv.x);

          float waveB = sin(vUv.x * 6.2 - uTime * 0.26 + 2.1) * 0.048 + sin(vUv.x * 15.0 + uTime * 0.3) * 0.02;
          float bandB = exp(-pow((vUv.y - (0.55 + waveB)) / 0.085, 2.0));
          float shimmerB = 0.58 + 0.42 * cos(vUv.x * 19.0 - uTime * 0.75);

          sky += uAuroraA * bandA * shimmerA * fadeEdge * 0.62;
          sky += uAuroraB * bandB * shimmerB * fadeEdge * 0.42;

          vec2 grid = floor(vUv * vec2(120.0, 62.0));
          vec2 f = fract(vUv * vec2(120.0, 62.0)) - 0.5;
          float h = hash(grid);
          if (h > 0.962 && vUv.y > 0.42) {
            float d = length(f);
            float tw = 0.55 + 0.45 * sin(uTime * (2.0 + h * 4.0) + h * 60.0);
            float star = smoothstep(0.22, 0.02, d) * tw;
            sky += vec3(0.98, 0.95, 0.88) * star * 0.95;
          }

          vec2 moonPos = vec2(0.64, 0.68);
          float aspect = 2.4;
          float md = length((vUv - moonPos) * vec2(aspect, 1.0));
          float moonDisc = smoothstep(0.045, 0.036, md);
          float moonHalo = exp(-md * 9.5) * 0.48;
          sky += vec3(1.0, 0.92, 0.76) * moonHalo;
          sky = mix(sky, vec3(1.0, 0.97, 0.89), moonDisc);

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });

    const skyBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(86, 36), auroraSkyMat);
    skyBackdrop.position.set(0, 7.2, -40);
    exteriorGroup.add(skyBackdrop);

    // 1B. Two Sculpted Organic Snow-Capped Alpine Mountain Ranges (zero blocky pyramids!)
    const farTileW = 48;
    const farMountainsGroup = buildAlpineMountainRange(
      farTileW,
      -28.5,
      8.2,
      0.8,
      channelRef.current.mountainFar
    );
    exteriorGroup.add(farMountainsGroup);

    const midRidgeGroup = buildAlpineMountainRange(
      farTileW,
      -19.5,
      4.4,
      2.6,
      channelRef.current.mountainMid
    );
    exteriorGroup.add(midRidgeGroup);

    // Snow valley floor outside the train
    const snowGround = new THREE.Mesh(
      new THREE.PlaneGeometry(94, 36),
      new THREE.MeshStandardMaterial({ color: 0xd4e4f2, roughness: 0.86 })
    );
    snowGround.rotation.x = -Math.PI / 2;
    snowGround.position.set(0, -0.55, -16);
    exteriorGroup.add(snowGround);

    // 1C. Station-Specific Glowing 3D Landmarks gliding across the midground valley
    const landmarks = buildExteriorLandmarks();
    const landmarkHolder = new THREE.Group();
    landmarkHolder.position.set(0, -0.5, -12.6);
    Object.values(landmarks).forEach((lm) => landmarkHolder.add(lm));
    exteriorGroup.add(landmarkHolder);

    // 1D. Fast-Passing Ruffled Organic 3D Snow-Laden Evergreen Pines & Telegraph Poles
    const nearForestGroup = new THREE.Group();
    const nearTileW = 28;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b1513, roughness: 0.92 });
    const treeSpots: Array<[number, number, number]> = [
      [-12.6, -6.5, 1.06],
      [-9.5, -8.3, 1.22],
      [-6.4, -5.9, 0.86],
      [-3.5, -8.5, 1.08],
      [1.6, -6.3, 0.9],
      [4.7, -8.7, 1.24],
      [8.0, -5.9, 0.92],
      [11.4, -7.4, 1.12],
    ];
    for (let copy = -1; copy <= 1; copy++) {
      const ox = copy * nearTileW;
      treeSpots.forEach(([tx, tz, sc], idx) => {
        const tree = buildRuffledSnowPine(sc, idx + copy * 11);
        tree.position.set(ox + tx, -0.55, tz);
        nearForestGroup.add(tree);
      });
      for (const px of [-8.0, 6.0]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 4.4, 10), poleMat);
        pole.position.set(ox + px, 1.6, -3.7);
        nearForestGroup.add(pole);
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.075, 0.075), poleMat);
        cross.position.set(ox + px, 3.2, -3.7);
        nearForestGroup.add(cross);
      }
    }
    exteriorGroup.add(nearForestGroup);

    // 1E. 3D Drifting Snowflakes rushing past the Pullman windows
    const rand = mulberry32(20261202);
    const snowCount = 720;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowSpeeds = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (rand() - 0.5) * 24;
      snowPositions[i * 3 + 1] = rand() * 7.5 - 0.5;
      snowPositions[i * 3 + 2] = -2.2 - rand() * 14;
      snowSpeeds[i] = 0.65 + rand() * 1.15;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
    const snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        map: particleTex,
        color: 0xf4f9ff,
        size: 0.16,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      })
    );
    exteriorGroup.add(snowPoints);

    // Interactive 3D Shooting Stars & Sparkle Bursts
    interface ActiveShootingStar {
      group: THREE.Group;
      vel: THREE.Vector3;
      life: number;
      maxLife: number;
    }
    const activeShootingStars: ActiveShootingStar[] = [];
    interface SparkleBurst {
      points: THREE.Points;
      vels: Float32Array;
      life: number;
      maxLife: number;
    }
    const activeSparkles: SparkleBurst[] = [];
    let flurryBoost = 0;

    const spawnSparkleBurst = (origin: THREE.Vector3, colorHex = 0xffe094) => {
      const count = 28;
      const pos = new Float32Array(count * 3);
      const vels = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = origin.x;
        pos[i * 3 + 1] = origin.y;
        pos[i * 3 + 2] = origin.z;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const spd = 0.55 + Math.random() * 1.35;
        vels[i * 3] = Math.sin(phi) * Math.cos(theta) * spd;
        vels[i * 3 + 1] = Math.cos(phi) * spd * 0.85 + 0.35;
        vels[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * spd * 0.5;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        map: particleTex,
        color: colorHex,
        size: 0.12,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pts = new THREE.Points(geo, mat);
      scene.add(pts);
      activeSparkles.push({ points: pts, vels, life: 0, maxLife: 1.05 });
    };

    const launchShootingStar = (worldClick?: THREE.Vector3) => {
      const g = new THREE.Group();
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xfff8dc })
      );
      g.add(head);

      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 2.8, 8),
        new THREE.MeshBasicMaterial({
          color: 0xffd27a,
          transparent: true,
          opacity: 0.78,
        })
      );
      tail.rotation.z = -Math.PI / 2;
      tail.position.x = 1.4;
      g.add(tail);

      const startX = worldClick ? THREE.MathUtils.clamp(worldClick.x * 4.5 + 3.5, -4, 11) : 6.5 + Math.random() * 4;
      const startY = 4.6 + Math.random() * 2.2;
      g.position.set(startX, startY, -18);
      g.rotation.z = 0.24;
      exteriorGroup.add(g);

      activeShootingStars.push({
        group: g,
        vel: new THREE.Vector3(-15.5, -3.6, 0),
        life: 0,
        maxLife: 1.35,
      });
      flurryBoost = Math.min(2.6, flurryBoost + 1.85);
      if (worldClick) {
        spawnSparkleBurst(worldClick.clone().setZ(-1.28), 0xfff0c2);
      }
    };
    triggerSkyMagicRef.current = launchShootingStar;

    // =========================================================================
    // 2. LUXURY VICTORIAN PULLMAN SLEEPER CARRIAGE INTERIOR
    // =========================================================================
    const carriageGroup = new THREE.Group();
    scene.add(carriageGroup);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 6.2), darkWalnutMat);
    floor.position.set(0, -0.07, 0.8);
    floor.receiveShadow = true;
    carriageGroup.add(floor);

    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x4e141c, roughness: 0.94 })
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.01, 0.9);
    carriageGroup.add(carpet);

    // Lower bulkhead wainscoting with beveled brass chair rail
    const lowerBulkhead = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.94, 0.24), mahoganyMat);
    lowerBulkhead.position.set(0, 0.47, -1.38);
    carriageGroup.add(lowerBulkhead);

    const brassWainscotRail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.055, 0.28), brassMat);
    brassWainscotRail.position.set(0, 0.95, -1.36);
    carriageGroup.add(brassWainscotRail);

    const upperHeader = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.62, 0.24), mahoganyMat);
    upperHeader.position.set(0, 2.75, -1.38);
    carriageGroup.add(upperHeader);

    // Fluted mahogany pilasters + Sculpted Art-Deco Fluted Frosted-Glass Wall Sconces!
    const pilasterXs = [-2.58, -1.56, 1.56, 2.58];
    pilasterXs.forEach((px, idx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.72, 0.24), mahoganyMat);
      col.position.set(px, 1.78, -1.38);
      carriageGroup.add(col);

      // Molded brass capital & plinth collars on pilasters
      for (const cy of [1.0, 2.42]) {
        const collar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.28), brassMat);
        collar.position.set(px, cy, -1.37);
        carriageGroup.add(collar);
      }

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.48, 0.26), brassMat);
      trim.position.set(px, 1.72, -1.37);
      carriageGroup.add(trim);

      if (idx === 1 || idx === 2) {
        const sconce = buildArtDecoSconce(brassMat);
        sconce.position.set(px, 1.74, -1.24);
        carriageGroup.add(sconce);
      }
    });

    // Sculpted Molded Mahogany & Brass Victorian Arched Window Casings
    const brassArchBar = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.055, 0.14), brassMat);
    brassArchBar.position.set(0, 2.45, -1.3);
    carriageGroup.add(brassArchBar);

    const spandrelShape = new THREE.Shape();
    spandrelShape.moveTo(0, 0);
    spandrelShape.lineTo(0.46, 0);
    spandrelShape.quadraticCurveTo(0.09, -0.07, 0, -0.46);
    spandrelShape.closePath();
    const spandrelGeo = new THREE.ExtrudeGeometry(spandrelShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 3,
    });

    const archCorners: Array<[number, number]> = [
      [-1.46, 1],
      [1.46, -1],
      [-2.48, 1],
      [-1.66, -1],
      [1.66, 1],
      [2.48, -1],
    ];
    for (const [ax, dir] of archCorners) {
      const sp = new THREE.Mesh(spandrelGeo, mahoganyMat);
      sp.position.set(ax, 2.44, -1.43);
      sp.scale.x = dir * (Math.abs(ax) > 1.55 ? 0.58 : 1);
      carriageGroup.add(sp);
    }

    // Draped Pleated Crimson-Velvet Pullman Curtains with Brass Tiebacks framing the panoramic bay!
    for (const side of [-1, 1] as const) {
      const curtain = buildVelvetCurtain(side, velvetMat, brassMat);
      curtain.position.set(side * 1.32, 1.72, -1.26);
      carriageGroup.add(curtain);
    }

    // Frosted Pullman Window Glass Planes (clickable for shooting star + snow flurry!)
    const glassMat = new THREE.MeshPhysicalMaterial({
      map: frostTex,
      transparent: true,
      opacity: 0.72,
      roughness: 0.12,
      metalness: 0.05,
      depthWrite: false,
    });
    const windowClickTargets: THREE.Object3D[] = [];
    const windowPanes: Array<[number, number]> = [
      [0, 2.9],
      [-2.07, 0.84],
      [2.07, 0.84],
    ];
    for (const [wx, ww] of windowPanes) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, 1.48), glassMat);
      pane.position.set(wx, 1.7, -1.36);
      pane.userData = { kind: "window" };
      carriageGroup.add(pane);
      windowClickTargets.push(pane);
    }

    // Side & rear carriage walls + velvet banquettes + coffered ceiling
    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.05, 5.6), mahoganyMat);
      sideWall.position.set(side * 2.68, 1.5, 1.3);
      carriageGroup.add(sideWall);

      const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.42, 1.5), velvetMat);
      seatBase.position.set(side * 2.05, 0.28, 0.45);
      carriageGroup.add(seatBase);

      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 1.5), velvetMat);
      seatBack.position.set(side * 2.42, 0.85, 0.45);
      carriageGroup.add(seatBack);

      const brassArm = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 0.08), brassMat);
      brassArm.position.set(side * 2.02, 0.62, -0.26);
      carriageGroup.add(brassArm);

      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 4.4), brassMat);
      rack.position.set(side * 2.28, 2.38, 0.9);
      carriageGroup.add(rack);
    }

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.1, 0.22), mahoganyMat);
    backWall.position.set(0, 1.52, 4.0);
    carriageGroup.add(backWall);

    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 5.6), darkWalnutMat);
    ceiling.position.set(0, 2.98, 1.3);
    carriageGroup.add(ceiling);
    for (let z = -0.8; z <= 2.8; z += 1.2) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 0.09), brassMat);
      rib.position.set(0, 2.88, z);
      carriageGroup.add(rib);
    }
    const ceilingDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0xffefc8,
        emissive: 0xffb85c,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      })
    );
    ceilingDome.position.set(0, 2.86, 0.55);
    carriageGroup.add(ceilingDome);

    // =========================================================================
    // 3. FULLER RUFFLED 3D EVERGREEN PINE GARLAND + PINECONES + VELVET BOWS + 4 3D ORNAMENTS
    // =========================================================================
    const garlandGroup = new THREE.Group();
    garlandGroup.position.set(0, 2.42, -1.18);
    carriageGroup.add(garlandGroup);

    const garlandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.56, 0.06, 0.0),
      new THREE.Vector3(-0.92, -0.14, 0.04),
      new THREE.Vector3(0.0, -0.02, 0.06),
      new THREE.Vector3(0.92, -0.14, 0.04),
      new THREE.Vector3(1.56, 0.06, 0.0),
    ]);
    const garlandCore = new THREE.Mesh(
      new THREE.TubeGeometry(garlandCurve, 48, 0.056, 10, false),
      new THREE.MeshStandardMaterial({ color: 0x0f3728, roughness: 0.88 })
    );
    garlandGroup.add(garlandCore);

    const pineLightMat = new THREE.MeshStandardMaterial({ color: 0x206142, roughness: 0.76 });
    const pineDarkMat = new THREE.MeshStandardMaterial({ color: 0x12422d, roughness: 0.84 });
    const berryMat = new THREE.MeshStandardMaterial({ color: 0xc62c34, roughness: 0.22, metalness: 0.08 });

    // Dense ruffled evergreen bough clusters + sculpted 3D pinecones & holly berries
    for (let i = 0; i <= 68; i++) {
      const t = i / 68;
      const pt = garlandCurve.getPoint(t);
      for (let b = 0; b < 4; b++) {
        const sprig = new THREE.Mesh(
          new THREE.ConeGeometry(0.044, 0.175, 6),
          b % 2 === 0 ? pineLightMat : pineDarkMat
        );
        sprig.position.set(
          pt.x + (b - 1.5) * 0.012,
          pt.y + ((b % 2) - 0.5) * 0.042,
          pt.z + 0.022 + (b % 2) * 0.016
        );
        sprig.rotation.set(
          0.32 + (b - 1.5) * 0.28,
          (i % 3) * 0.35,
          (i % 2 === 0 ? 1 : -1) * (0.55 + b * 0.3)
        );
        garlandGroup.add(sprig);
      }

      if (i % 8 === 4) {
        // Triple glossy crimson holly berry cluster
        for (const [bx, by] of [
          [-0.018, 0],
          [0.018, 0],
          [0, 0.02],
        ]) {
          const berry = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), berryMat);
          berry.position.set(pt.x + bx, pt.y - 0.03 + by, pt.z + 0.072);
          garlandGroup.add(berry);
        }
      }

      if (i === 14 || i === 34 || i === 54) {
        const cone = buildPinecone();
        cone.position.set(pt.x, pt.y - 0.04, pt.z + 0.072);
        cone.rotation.z = i === 34 ? 0.1 : i < 34 ? 0.35 : -0.35;
        garlandGroup.add(cone);
      }
    }

    // Two sculpted crimson-velvet holiday ribbon bows anchoring the left & right garland corners
    for (const side of [-1, 1]) {
      const bow = buildVelvetBow(velvetMat);
      bow.position.set(side * 1.46, 0.04, 0.08);
      garlandGroup.add(bow);
    }

    // Warm twinkling 3D fairy-light bulbs woven through the garland
    const fairyBulbs: Array<{ mat: THREE.MeshStandardMaterial; phase: number }> = [];
    for (let i = 0; i < 19; i++) {
      const t = (i + 0.5) / 19;
      const pt = garlandCurve.getPoint(t);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfff1c4,
        emissive: i % 3 === 0 ? 0xffb347 : 0xffe08a,
        emissiveIntensity: 2.0,
        roughness: 0.15,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), mat);
      bulb.position.set(pt.x, pt.y - 0.055, pt.z + 0.078);
      garlandGroup.add(bulb);
      fairyBulbs.push({ mat, phase: i * 0.72 });
    }

    // Hang the 4 sculpted 3D Brand Ornaments directly from the pine arch garland!
    interface HangingOrnament {
      brand: OrnamentBrand;
      pivot: THREE.Group;
      angle: number;
      vel: number;
      spinVel: number;
      phase: number;
    }
    const hangingOrnaments: HangingOrnament[] = [];
    const ornamentClickTargets: THREE.Object3D[] = [];
    const ornamentSpecs: Array<{ brand: OrnamentBrand; t: number; drop: number }> = [
      { brand: "vercel", t: 0.14, drop: 0.34 },
      { brand: "factory", t: 0.38, drop: 0.42 },
      { brand: "e2e", t: 0.62, drop: 0.4 },
      { brand: "omarchy", t: 0.86, drop: 0.34 },
    ];

    ornamentSpecs.forEach((spec, idx) => {
      const anchor = garlandCurve.getPoint(spec.t);
      const pivot = new THREE.Group();
      pivot.position.set(anchor.x, anchor.y - 0.02, anchor.z + 0.08);

      const ornament3D = createBrandOrnament3D(spec.brand, {
        scale: 0.34,
        withString: true,
        stringLength: 0.55,
      });
      ornament3D.position.y = -spec.drop;
      ornament3D.traverse((child) => {
        child.userData = { kind: "ornament", brand: spec.brand };
      });
      pivot.add(ornament3D);
      garlandGroup.add(pivot);

      hangingOrnaments.push({
        brand: spec.brand,
        pivot,
        angle: 0,
        vel: 0,
        spinVel: 0,
        phase: idx * 1.4,
      });
      ornamentClickTargets.push(ornament3D);
    });

    // =========================================================================
    // 4. POLISHED WALNUT PARLOR TABLE + SCULPTED HERO PROPS
    // =========================================================================
    const tableGroup = new THREE.Group();
    tableGroup.position.set(0, 0, 0.32);
    carriageGroup.add(tableGroup);

    // Beveled walnut parlor tabletop with brass rail trim
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.072, 0.96), tableTopMat);
    tableTop.position.y = 0.72;
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    const tableTrim = new THREE.Mesh(new THREE.BoxGeometry(2.71, 0.024, 0.99), brassMat);
    tableTrim.position.y = 0.72;
    tableGroup.add(tableTrim);

    for (const lx of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.7, 16), darkWalnutMat);
      leg.position.set(lx, 0.35, 0);
      tableGroup.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.05, 18), brassMat);
      foot.position.set(lx, 0.025, 0);
      tableGroup.add(foot);
    }

    // 4A. SCULPTED ART-DECO VACUUM-TUBE SHORTWAVE RADIO (DROID ELECTRIC 12-R)
    const dialCanvas = document.createElement("canvas");
    dialCanvas.width = 1024;
    dialCanvas.height = 384;
    const dialCtx = dialCanvas.getContext("2d");
    const dialTex = new THREE.CanvasTexture(dialCanvas);
    dialTex.colorSpace = THREE.SRGBColorSpace;
    dialTex.anisotropy = 4;

    const radioRig = buildVacuumTubeRadio(
      {
        mahogany: mahoganyMat,
        darkWalnut: darkWalnutMat,
        brass: brassMat,
        darkBronze: darkBronzeMat,
        velvet: velvetMat,
      },
      dialTex,
      clothTex
    );
    radioRig.group.position.set(-0.14, 0.756, -0.02);
    radioRig.group.rotation.y = 0.05;
    tableGroup.add(radioRig.group);

    // 4B. SCULPTED VICTORIAN EMERALD PULLMAN TABLE LAMP
    const lampGroup = buildPullmanLamp(brassMat);
    lampGroup.position.set(-1.02, 0.756, 0.04);
    tableGroup.add(lampGroup);

    // 4C. SCULPTED CERAMIC COCOA MUG, CURVED SAUCER, MARSHMALLOWS & GLOSSY CANDY CANE
    const cocoaGroup = buildCocoaSet(brassMat, candyTex);
    cocoaGroup.position.set(0.84, 0.756, 0.11);
    tableGroup.add(cocoaGroup);

    // Animated rising 3D cocoa steam wisps (soft translucent rising vapor)
    const steamCount = 18;
    const steamPositions = new Float32Array(steamCount * 3);
    const steamPhases = new Float32Array(steamCount);
    for (let i = 0; i < steamCount; i++) {
      steamPhases[i] = i / steamCount;
    }
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute("position", new THREE.BufferAttribute(steamPositions, 3));
    const steamPoints = new THREE.Points(
      steamGeo,
      new THREE.PointsMaterial({
        map: particleTex,
        color: 0xfff6e6,
        size: 0.14,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      })
    );
    cocoaGroup.add(steamPoints);

    // =========================================================================
    // RAYCAST INTERACTION (Ornaments, Frosted Windows, 3D Knob, 3D Preset Keys)
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const interactiveTargets: THREE.Object3D[] = [
      ...ornamentClickTargets,
      ...radioRig.knobClickTargets,
      ...radioRig.presetClickTargets,
      ...windowClickTargets,
    ];

    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveTargets, true);
      if (hits.length > 0) {
        const data = hits[0].object.userData;
        renderer.domElement.style.cursor = "pointer";
        if (data.kind === "ornament") {
          const info = ORNAMENT_TAG_INFO[data.brand as OrnamentBrand];
          setHoverLabel(`✦ ${info.title} Ornament — click to swing & read gift tag`);
        } else if (data.kind === "knob") {
          setHoverLabel("Click knurled brass knob to tune next station");
        } else if (data.kind === "preset") {
          setHoverLabel(`Tune ${data.label}`);
        } else if (data.kind === "window") {
          setHoverLabel("✦ Click frosted window for a shooting star & snow flurry");
        }
      } else {
        renderer.domElement.style.cursor = "grab";
        setHoverLabel(null);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 8) return;

      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveTargets, true);
      if (hits.length === 0) return;

      const hit = hits[0];
      const data = hit.object.userData;

      if (data.kind === "ornament") {
        const brand = data.brand as OrnamentBrand;
        const found = hangingOrnaments.find((o) => o.brand === brand);
        if (found) {
          found.vel += (Math.random() > 0.5 ? 1 : -1) * 2.8;
          found.spinVel += 5.4;
          const worldPos = new THREE.Vector3();
          found.pivot.getWorldPosition(worldPos);
          worldPos.y -= 0.36;
          spawnSparkleBurst(worldPos, 0xffe08a);
        }
        const meta = ORNAMENT_TAG_INFO[brand];
        callbacksRef.current.onOrnamentClick({ brand, title: meta.title, note: meta.note });
      } else if (data.kind === "knob") {
        callbacksRef.current.onSelectChannel((indexRef.current + 1) % CHANNELS.length);
      } else if (data.kind === "preset") {
        callbacksRef.current.onSelectChannel(data.index as number);
      } else if (data.kind === "window") {
        launchShootingStar(hit.point);
        callbacksRef.current.onWindowMagic();
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    // =========================================================================
    // RESIZE HANDLING
    // =========================================================================
    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const nextAspect = w / h;
      camera.aspect = nextAspect;
      camera.fov = nextAspect < 0.75 ? 60 : 46;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    // =========================================================================
    // ANIMATION LOOP
    // =========================================================================
    const targetSkyTop = new THREE.Color();
    const targetSkyMid = new THREE.Color();
    const targetSkyHorizon = new THREE.Color();
    const targetAuroraA = new THREE.Color();
    const targetAuroraB = new THREE.Color();
    const targetCamPos = new THREE.Vector3();
    const targetCamLook = new THREE.Vector3();

    let simTime = 16.0;
    let farScroll = 0;
    let midRidgeScroll = 0;
    let midScroll = 0;
    let nearScroll = 0;
    let smoothFreq = channelRef.current.frequency;
    let smoothKnobAngle = 0;
    let smoothTrainSpeed = channelRef.current.trainSpeed;
    let dialFrameCounter = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const ch = channelRef.current;
      const reduced = reducedRef.current;
      const blend = reduced ? 1 : Math.min(1, dt * 3.4);

      if (!reduced) {
        simTime += dt;
        tuningSurgeRef.current = Math.max(0, tuningSurgeRef.current - dt * 1.45);
        flurryBoost = Math.max(0, flurryBoost - dt * 0.55);
      }

      targetSkyTop.set(ch.skyTop);
      targetSkyMid.set(ch.skyMid);
      targetSkyHorizon.set(ch.skyHorizon);
      targetAuroraA.set(ch.auroraPrimary);
      targetAuroraB.set(ch.auroraSecondary);

      auroraUniforms.uTime.value = simTime;
      auroraUniforms.uSkyTop.value.lerp(targetSkyTop, blend);
      auroraUniforms.uSkyMid.value.lerp(targetSkyMid, blend);
      auroraUniforms.uSkyHorizon.value.lerp(targetSkyHorizon, blend);
      auroraUniforms.uAuroraA.value.lerp(targetAuroraA, blend);
      auroraUniforms.uAuroraB.value.lerp(targetAuroraB, blend);

      smoothTrainSpeed = THREE.MathUtils.lerp(smoothTrainSpeed, ch.trainSpeed, blend);
      smoothFreq = THREE.MathUtils.lerp(smoothFreq, ch.frequency, reduced ? 1 : Math.min(1, dt * 7.5));

      if (!reduced) {
        farScroll = (farScroll + dt * 0.44 * smoothTrainSpeed) % farTileW;
        midRidgeScroll = (midRidgeScroll + dt * 0.92 * smoothTrainSpeed) % farTileW;
        midScroll = (midScroll + dt * 1.65 * smoothTrainSpeed) % 34;
        nearScroll = (nearScroll + dt * 6.8 * smoothTrainSpeed) % nearTileW;
      }
      farMountainsGroup.position.x = -farScroll;
      midRidgeGroup.position.x = -midRidgeScroll;
      nearForestGroup.position.x = -nearScroll;

      (Object.keys(landmarks) as Array<RadioChannel["landmark"]>).forEach((key) => {
        landmarks[key].visible = key === ch.landmark;
      });
      landmarkHolder.position.x = 12 - ((midScroll + 12) % 24);

      const swayAngle = reduced
        ? 0
        : Math.sin(simTime * (1.25 + smoothTrainSpeed * 0.55)) * 0.011 +
          Math.sin(simTime * 3.8) * 0.004 * tuningSurgeRef.current;
      const swayBob = reduced ? 0 : Math.sin(simTime * (2.5 + smoothTrainSpeed * 1.2)) * 0.018;
      exteriorGroup.rotation.z = -swayAngle;
      exteriorGroup.position.y = swayBob;

      if (!reduced) {
        const flurryMult = 1 + flurryBoost * 1.1;
        const posAttr = snowGeo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          const sp = snowSpeeds[i] * ch.snowSpeed * flurryMult;
          let x = posAttr.getX(i) - dt * (3.2 * smoothTrainSpeed + 1.4) * sp;
          let y = posAttr.getY(i) - dt * 1.45 * sp;
          if (y < -0.6) y = 6.8;
          if (x < -12) x = 12;
          posAttr.setXY(i, x, y);
        }
        posAttr.needsUpdate = true;
      }

      for (let i = activeShootingStars.length - 1; i >= 0; i--) {
        const st = activeShootingStars[i];
        st.life += dt;
        st.group.position.addScaledVector(st.vel, dt);
        if (st.life >= st.maxLife) {
          exteriorGroup.remove(st.group);
          activeShootingStars.splice(i, 1);
        }
      }

      for (let i = activeSparkles.length - 1; i >= 0; i--) {
        const sp = activeSparkles[i];
        sp.life += dt;
        const p = sp.life / sp.maxLife;
        if (p >= 1) {
          scene.remove(sp.points);
          sp.points.geometry.dispose();
          (sp.points.material as THREE.Material).dispose();
          activeSparkles.splice(i, 1);
          continue;
        }
        const attr = sp.points.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let k = 0; k < attr.count; k++) {
          attr.setXYZ(
            k,
            attr.getX(k) + sp.vels[k * 3] * dt,
            attr.getY(k) + sp.vels[k * 3 + 1] * dt,
            attr.getZ(k) + sp.vels[k * 3 + 2] * dt
          );
          sp.vels[k * 3 + 1] -= 1.6 * dt;
        }
        attr.needsUpdate = true;
        (sp.points.material as THREE.PointsMaterial).opacity = 1 - p;
      }

      const steamAttr = steamGeo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < steamCount; i++) {
        const prog = (steamPhases[i] + (reduced ? 0 : simTime * 0.28)) % 1;
        steamAttr.setXYZ(
          i,
          Math.sin(prog * 6 + i) * 0.028 * prog,
          0.19 + prog * 0.28,
          Math.cos(prog * 5 + i) * 0.02 * prog
        );
      }
      steamAttr.needsUpdate = true;

      fairyBulbs.forEach((b) => {
        b.mat.emissiveIntensity = reduced
          ? 1.9
          : 1.55 + 0.85 * Math.sin(simTime * 2.4 + b.phase);
      });

      hangingOrnaments.forEach((o) => {
        if (!reduced) {
          const drive = Math.sin(simTime * 1.45 + o.phase) * 0.055 + swayAngle * 1.8;
          const accel = -14.0 * (o.angle - drive) - 2.2 * o.vel;
          o.vel += accel * dt;
          o.angle += o.vel * dt;
          o.pivot.rotation.z = o.angle;

          o.spinVel *= Math.max(0, 1 - dt * 2.4);
          o.pivot.rotation.y +=
            (Math.sin(simTime * 0.65 + o.phase) * 0.22 - o.pivot.rotation.y) * dt * 2 + o.spinVel * dt;
        }
      });

      // Glowing 3D Helical Vacuum Tube Filaments pulsing smoothly with signal strength
      const sigNorm = ch.strength / 6;
      const pulseSpeed = 2.4 + sigNorm * 3.4;
      radioRig.tubeFilamentMats.forEach((mat, i) => {
        const pulse = reduced ? 1 : 0.8 + 0.28 * Math.sin(simTime * pulseSpeed + i * 1.35);
        mat.emissiveIntensity = (1.25 + sigNorm * 1.2 + tuningSurgeRef.current * 0.95) * pulse;
      });
      tubeLight.intensity = 0.52 + sigNorm * 0.44 + tuningSurgeRef.current * 0.34;

      const desiredKnobAngle = -(indexRef.current - 2) * 0.72;
      smoothKnobAngle = THREE.MathUtils.lerp(smoothKnobAngle, desiredKnobAngle, reduced ? 1 : Math.min(1, dt * 9));
      radioRig.knobPivot.rotation.z = smoothKnobAngle;

      radioRig.presetKeyMeshes.forEach((mesh, idx) => {
        const targetZ = idx === indexRef.current ? 0.214 : 0.228;
        mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, targetZ, Math.min(1, dt * 12));
      });

      dialFrameCounter++;
      if (dialCtx && (dialFrameCounter % 2 === 0 || dialFrameCounter <= 2)) {
        drawRadioDialCanvas(
          dialCtx,
          dialCanvas.width,
          dialCanvas.height,
          ch,
          smoothFreq,
          simTime,
          tuningSurgeRef.current
        );
        dialTex.needsUpdate = true;
      }

      if (cameraLerpRef.current > 0.01) {
        const preset = CAMERA_PRESETS[presetRef.current];
        targetCamPos.set(...preset.pos);
        targetCamLook.set(...preset.target);
        const alpha = reduced ? 1 : Math.min(1, dt * 4.5);
        camera.position.lerp(targetCamPos, alpha);
        controls.target.lerp(targetCamLook, alpha);
        if (camera.position.distanceTo(targetCamPos) < 0.015) {
          cameraLerpRef.current = 0;
        }
      }

      controls.update();
      composer.render();
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      controls.removeEventListener("start", handleControlStart);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      composer.dispose();
      dialTex.dispose();
      mahoganyTex.dispose();
      clothTex.dispose();
      frostTex.dispose();
      candyTex.dispose();
      particleTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className={styles.sceneStage}>
      <div
        ref={mountRef}
        className={styles.webglMount}
        aria-label="Interactive 3D Pullman sleeper carriage interior with sculpted glowing vacuum-tube shortwave radio, Victorian emerald Pullman lamp, steaming hot cocoa, hanging Christmas ornaments, and organic snowy alpine mountain vista"
      />
      {hoverLabel ? (
        <div className={styles.hoverPrompt} aria-live="polite">
          {hoverLabel}
        </div>
      ) : null}
    </div>
  );
}
