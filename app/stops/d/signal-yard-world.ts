import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createBrandOrnament3D } from "../../components/three-ornaments";
import type { OrnamentBrand } from "../../components/BrandOrnaments";
import {
  createAlpineMountainRange,
  createBogieTruck,
  createBrickTextures,
  createChimneyPot,
  createClapboardTextures,
  createDrapedSnowBlanket,
  createDressedStoneTextures,
  createPinecone,
  createPlankedWoodTextures,
  createRuffledSnowSpruce,
  createSnowBumpTexture,
  createSpokedWheel,
  createTurnedFinial,
  createVelvetRibbonBow,
  createVictorianSmokestack,
  createVintageWoodenBoxcar,
  fbm2,
  hash2,
} from "./world-geometry";

export type CameraPreset = "overview" | "tower" | "gantry" | "viaduct";
export type SignalAspect = "clear" | "caution";

export interface SignalYardCallbacks {
  onOrnamentClick: (brand: OrnamentBrand) => void;
  onSemaphoreToggle: (nextAspect: SignalAspect) => void;
  onStatusPulse: (message: string) => void;
}

export interface SignalYardHandle {
  setCameraPreset: (preset: CameraPreset) => void;
  setSignalAspect: (aspect: SignalAspect) => void;
  dispatchExpress: () => void;
  triggerSnowFlurry: () => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [12.4, 7.8, 19.8], target: [-0.4, 3.8, -2.4] },
  tower: { pos: [-11.8, 5.4, 11.8], target: [-4.6, 3.8, 2.6] },
  gantry: { pos: [2.2, 4.8, 9.4], target: [2.2, 4.5, 1.4] },
  viaduct: { pos: [10.8, 7.6, -2.6], target: [0.0, 5.4, -10.5] },
};

function createVolumetricBeamMaterial(colorHex: number, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float lengthFade = smoothstep(0.0, 0.88, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float edgeSoft = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.35);
        float a = lengthFade * edgeSoft * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

function createSoftParticleTexture(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, outerColor);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindowGlowTexture(warm = true): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(64, 76, 10, 64, 64, 82);
    if (warm) {
      g.addColorStop(0, "#fff8db");
      g.addColorStop(0.5, "#f8b957");
      g.addColorStop(1, "#a65418");
    } else {
      g.addColorStop(0, "#e6fff4");
      g.addColorStop(0.6, "#4de6a8");
      g.addColorStop(1, "#126348");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    // Subtle interior silhouette warmth & frosted pane corners
    const frost = ctx.createRadialGradient(64, 64, 34, 64, 64, 78);
    frost.addColorStop(0, "rgba(255,255,255,0)");
    frost.addColorStop(1, "rgba(220,238,248,0.22)");
    ctx.fillStyle = frost;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStrutBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), mat);
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function createCurvedArchedRoofMesh(
  length: number,
  width: number,
  archRise: number,
  mat: THREE.Material
): THREE.Mesh {
  const halfW = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.quadraticCurveTo(0, archRise * 1.9, halfW, 0);
  shape.lineTo(halfW, -0.045);
  shape.quadraticCurveTo(0, archRise * 1.9 - 0.055, -halfW, -0.045);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-length * 0.5, 0, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function mountSignalYardWorld(
  container: HTMLElement,
  callbacks: SignalYardCallbacks
): SignalYardHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }

  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 320);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x061119);
  scene.fog = new THREE.FogExp2(0x081722, 0.0128);

  const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 220);
  camera.position.set(...CAMERA_PRESETS.overview.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.target.set(...CAMERA_PRESETS.overview.target);
  controls.minDistance = 5.5;
  controls.maxDistance = 38;
  controls.maxPolarAngle = Math.PI * 0.475;
  controls.minPolarAngle = Math.PI * 0.12;
  controls.update();

  // Subtle UnrealBloom post-processing for warm festive cinema glow
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.36,
    0.52,
    0.78
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // =========================================================================
  // Shared Tactile PBR Materials (Procedural Wood, Stone, Brick, Snow & Ice)
  // =========================================================================
  const snowBumpTex = createSnowBumpTexture(5, 5);
  const snowDriftBumpTex = createSnowBumpTexture(2, 2);
  const stoneTex = createDressedStoneTextures(4, 2);
  const towerStoneTex = createDressedStoneTextures(2, 1);
  const brickTex = createBrickTextures(2.4, 1.8);
  const clapboardTex = createClapboardTextures([66, 44, 32], 2.2, 1.4);
  const chestnutWoodTex = createPlankedWoodTextures([98, 62, 46], 18, true);
  const oxbloodWoodTex = createPlankedWoodTextures([114, 52, 40], 18, true);
  const darkDoorWoodTex = createPlankedWoodTextures([54, 34, 24], 10, false);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.06,
  });
  const towerStoneMat = new THREE.MeshStandardMaterial({
    map: towerStoneTex.map,
    bumpMap: towerStoneTex.bumpMap,
    bumpScale: 0.065,
    roughness: 0.86,
    metalness: 0.05,
  });
  const stoneDarkMat = new THREE.MeshStandardMaterial({
    color: 0x324149,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.92,
  });
  const keystoneMat = new THREE.MeshStandardMaterial({
    color: 0x6f828b,
    bumpMap: towerStoneTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.82,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: brickTex.map,
    bumpMap: brickTex.bumpMap,
    bumpScale: 0.065,
    roughness: 0.88,
  });
  const clapboardMat = new THREE.MeshStandardMaterial({
    map: clapboardTex.map,
    bumpMap: clapboardTex.bumpMap,
    bumpScale: 0.055,
    roughness: 0.82,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x452b1e,
    roughness: 0.84,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x291810,
    roughness: 0.86,
  });
  const slateRoofMat = new THREE.MeshStandardMaterial({
    color: 0x203138,
    roughness: 0.72,
    metalness: 0.1,
  });
  const snowTrimMat = new THREE.MeshStandardMaterial({
    color: 0xebf5f8,
    bumpMap: snowDriftBumpTex,
    bumpScale: 0.035,
    roughness: 0.66,
    metalness: 0.04,
  });
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8eefc,
    roughness: 0.1,
    metalness: 0.05,
    transmission: 0.62,
    transparent: true,
    opacity: 0.86,
    ior: 1.31,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdcb05c,
    metalness: 0.88,
    roughness: 0.22,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xa4b8c2,
    metalness: 0.84,
    roughness: 0.26,
  });
  const coalIronMat = new THREE.MeshStandardMaterial({
    color: 0x1b252a,
    roughness: 0.44,
    metalness: 0.68,
  });
  const velvetRedMat = new THREE.MeshStandardMaterial({
    color: 0x9e1f28,
    roughness: 0.58,
    metalness: 0.08,
  });
  const pineconeMat = new THREE.MeshStandardMaterial({
    color: 0x5c3824,
    roughness: 0.88,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0x9b543a,
    roughness: 0.84,
  });
  const sidingChestnutMat = new THREE.MeshStandardMaterial({
    map: chestnutWoodTex.map,
    bumpMap: chestnutWoodTex.bumpMap,
    bumpScale: 0.055,
    roughness: 0.84,
  });
  const sidingOxbloodMat = new THREE.MeshStandardMaterial({
    map: oxbloodWoodTex.map,
    bumpMap: oxbloodWoodTex.bumpMap,
    bumpScale: 0.055,
    roughness: 0.84,
  });
  const sidingDoorMat = new THREE.MeshStandardMaterial({
    map: darkDoorWoodTex.map,
    bumpMap: darkDoorWoodTex.bumpMap,
    bumpScale: 0.045,
    roughness: 0.82,
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffb347,
    emissiveIntensity: 2.2,
  });

  // =========================================================================
  // 1. Lighting: Alpine Moonlight + Hemisphere Sky + Warm Signal Yard Accents
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x88bdd6, 0x16262a, 0.74);
  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight(0xd9ecff, 1.28);
  moonLight.position.set(18, 28, -14);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 4;
  moonLight.shadow.camera.far = 75;
  const d = 24;
  moonLight.shadow.camera.left = -d;
  moonLight.shadow.camera.right = d;
  moonLight.shadow.camera.top = d;
  moonLight.shadow.camera.bottom = -d;
  moonLight.shadow.bias = -0.0005;
  scene.add(moonLight);

  const warmFill = new THREE.DirectionalLight(0xffb662, 0.36);
  warmFill.position.set(-14, 9, 14);
  scene.add(warmFill);

  // =========================================================================
  // 2. Midnight Sky Dome, Starfield, Glowing Full Moon & ShaderMaterial Aurora
  // =========================================================================
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x020811) },
      uMid: { value: new THREE.Color(0x091c2b) },
      uHorizon: { value: new THREE.Color(0x163644) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.26, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(122, 28, 20), skyMat));

  // Luminous full winter moon
  const moonGroup = new THREE.Group();
  moonGroup.position.set(20, 21.5, -52);
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 28, 28),
    new THREE.MeshBasicMaterial({ color: 0xfff5d8 })
  );
  moonGroup.add(moonMesh);
  const moonHaloTex = createSoftParticleTexture(
    "rgba(255, 245, 210, 0.65)",
    "rgba(160, 214, 224, 0.16)"
  );
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: moonHaloTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  moonHalo.scale.set(22, 22, 1);
  moonGroup.add(moonHalo);
  scene.add(moonGroup);

  // Twinkling starfield
  const starCount = 900;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.18 + Math.random() * 0.82);
    const radius = 85 + Math.random() * 18;
    starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = radius * Math.cos(phi);
    starPos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const tint = Math.random();
    const col =
      tint > 0.82
        ? new THREE.Color(0xffe7b8)
        : tint > 0.5
        ? new THREE.Color(0xdaf0ff)
        : new THREE.Color(0xffffff);
    starColors[i * 3] = col.r;
    starColors[i * 3 + 1] = col.g;
    starColors[i * 3 + 2] = col.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));
  const starTex = createSoftParticleTexture("rgba(255,255,255,1)", "rgba(255,255,255,0.25)");
  const starsPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      size: 1.05,
      map: starTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(starsPoints);

  // Animated ShaderMaterial Aurora Borealis Ribbons
  const auroraUniforms = {
    uTime: { value: 0 },
  };
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: auroraUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(p.x * 0.08 + uTime * 0.55) * 2.4 + cos(p.x * 0.14 - uTime * 0.38) * 1.4;
        p.z += wave;
        p.y += sin(p.x * 0.05 + uTime * 0.35) * 1.1;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float bands = 0.5 + 0.5 * sin(vUv.x * 22.0 + uTime * 0.75 + sin(vUv.x * 7.0 - uTime * 0.4) * 2.2);
        float verticalFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        vec3 emerald = vec3(0.18, 0.92, 0.68);
        vec3 teal = vec3(0.24, 0.76, 0.88);
        vec3 violet = vec3(0.45, 0.34, 0.78);
        vec3 col = mix(emerald, teal, vUv.y);
        col = mix(col, violet, smoothstep(0.55, 0.95, vUv.y) * 0.45);
        float alpha = verticalFade * edgeFade * (0.16 + 0.36 * bands);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const aurora1 = new THREE.Mesh(new THREE.PlaneGeometry(92, 16, 48, 8), auroraMat);
  aurora1.position.set(-6, 17.5, -46);
  aurora1.rotation.y = 0.14;
  scene.add(aurora1);

  const aurora2 = new THREE.Mesh(new THREE.PlaneGeometry(80, 13, 42, 6), auroraMat);
  aurora2.position.set(8, 21.5, -54);
  aurora2.rotation.y = -0.18;
  scene.add(aurora2);

  // =========================================================================
  // 3. Sculpted Alpine Snow Valley Terrain & Multi-Ridge fBm Mountain Range
  // =========================================================================
  const terrainGeo = new THREE.PlaneGeometry(124, 124, 96, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const lowSnowCol = new THREE.Color(0x9fbccc);
  const midSnowCol = new THREE.Color(0xd5e6ee);
  const crestSnowCol = new THREE.Color(0xeef6f9);
  const tmpTerrainCol = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    // Keep rail yard gently level near z in [-4, 9], sculpt organic wind-swept snow drifts outside
    const yardFlat = Math.exp(-Math.pow((z - 2.8) / 6.8, 2));
    const ridgeBack = Math.max(0, -(z + 13.5)) * 0.18;
    const sideHills =
      Math.max(0, Math.abs(x) - 16) * 0.15 * (0.55 + 0.45 * Math.sin(z * 0.15 + 0.4));
    const organicDrifts =
      ((fbm2(x * 0.09 + 4.1, z * 0.09 + 2.3, 3) - 0.45) * 1.45 +
        Math.sin(x * 0.14) * Math.cos(z * 0.15) * 0.35) *
      (1 - yardFlat * 0.93);
    const microRipple = (fbm2(x * 0.25, z * 0.25, 2) - 0.5) * 0.08 * yardFlat;
    const gorge = -1.7 * Math.exp(-Math.pow((z + 10.5) / 3.8, 2)) * Math.exp(-Math.pow(x / 19, 2));

    const y = organicDrifts + microRipple + ridgeBack + sideHills + gorge;
    tPos.setY(i, y);

    if (y < -0.25) {
      tmpTerrainCol.lerpColors(lowSnowCol, midSnowCol, THREE.MathUtils.clamp((y + 1.7) / 1.45, 0, 1));
    } else {
      tmpTerrainCol.lerpColors(midSnowCol, crestSnowCol, THREE.MathUtils.clamp((y + 0.25) / 2.2, 0, 1));
    }
    tColors[i * 3] = tmpTerrainCol.r;
    tColors[i * 3 + 1] = tmpTerrainCol.g;
    tColors[i * 3 + 2] = tmpTerrainCol.b;
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const snowTerrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: snowBumpTex,
    bumpScale: 0.06,
    roughness: 0.78,
    metalness: 0.04,
  });
  const terrain = new THREE.Mesh(terrainGeo, snowTerrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Frozen midnight river glinting gently through the viaduct gorge
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x1a4252,
    roughness: 0.14,
    metalness: 0.58,
    emissive: 0x0c2430,
    emissiveIntensity: 0.42,
  });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(48, 5.4), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -1.06, -10.5);
  scene.add(river);

  // Continuous Multi-Ridge Sculpted fBm Alpine Mountain Range (replaces pyramid cones!)
  const mountainRange = createAlpineMountainRange(snowBumpTex);
  scene.add(mountainRange);

  // =========================================================================
  // 4. Granite-Keystone Stone Viaduct & Museum-Grade Night Shift Express
  // =========================================================================
  const viaductGroup = new THREE.Group();
  const viaductY = 4.65;
  const viaductZ = -10.5;
  viaductGroup.position.set(0, 0, viaductZ);

  // Corbeled roadbed deck + dressed-stone parapets + sculpted snow coping
  const deck = new THREE.Mesh(new THREE.BoxGeometry(66, 0.72, 2.74), stoneMat);
  deck.position.y = viaductY;
  deck.castShadow = true;
  deck.receiveShadow = true;
  viaductGroup.add(deck);

  // Projecting granite stringcourse cornice ledge beneath parapet
  const corniceLedge = new THREE.Mesh(new THREE.BoxGeometry(66.2, 0.16, 2.98), keystoneMat);
  corniceLedge.position.y = viaductY + 0.28;
  viaductGroup.add(corniceLedge);

  for (const dz of [-1.26, 1.26]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(66, 0.48, 0.24), stoneDarkMat);
    parapet.position.set(0, viaductY + 0.58, dz);
    viaductGroup.add(parapet);

    // Sculpted pillowy snow drift along viaduct parapet coping
    const snowCoping = createDrapedSnowBlanket(
      66,
      0.34,
      0.04,
      0.13,
      dz > 0 ? 11.2 : 17.6,
      snowTrimMat,
      icicleMat,
      false
    );
    snowCoping.position.set(0, viaductY + 0.85, dz);
    viaductGroup.add(snowCoping);
  }

  // Viaduct sleepers & steel rails
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x302119, roughness: 0.94 });
  for (let rx = -30; rx <= 30; rx += 1.15) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 1.56), sleeperMat);
    tie.position.set(rx, viaductY + 0.39, 0);
    viaductGroup.add(tie);
  }
  for (const rz of [-0.46, 0.46]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(66, 0.1, 0.08), steelMat);
    rail.position.set(0, viaductY + 0.44, rz);
    viaductGroup.add(rail);
  }

  // Tapered battered stone piers, cutwaters, arch rings with beveled granite keystones & Victorian lamps
  const pierSpacing = 6.2;
  for (let i = -5; i <= 5; i++) {
    const px = i * pierSpacing;
    const pierH = viaductY + 2.25;

    // Tapered battered granite pier shaft (wider at base than top!)
    const pierShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.24, pierH, 4), stoneMat);
    pierShaft.rotation.y = Math.PI / 4;
    pierShaft.scale.set(0.86, 1, 1.58);
    pierShaft.position.set(px, (viaductY - 2.25) / 2, 0);
    pierShaft.castShadow = true;
    pierShaft.receiveShadow = true;
    viaductGroup.add(pierShaft);

    // Stepped stone foundation plinth & pier capital band
    const pierFoot = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.65, 3.05), stoneDarkMat);
    pierFoot.position.set(px, -1.65, 0);
    viaductGroup.add(pierFoot);

    const pierCap = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 2.74), keystoneMat);
    pierCap.position.set(px, viaductY - 2.38, 0);
    viaductGroup.add(pierCap);

    // Pointed triangular cutwater buttresses on gorge faces
    for (const side of [-1, 1]) {
      const cutwater = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.6, 3), stoneDarkMat);
      cutwater.rotation.y = side > 0 ? 0 : Math.PI;
      cutwater.position.set(px, -0.35, side * 1.48);
      viaductGroup.add(cutwater);
    }

    if (i < 5) {
      const archCenterX = px + pierSpacing * 0.5;
      const archSpringY = viaductY - 2.32;
      const innerR = pierSpacing * 0.37; // 2.294 — fits cleanly between battered piers!
      const spanHalfW = pierSpacing * 0.5;

      // Solid dressed-stone spandrel wall with clean semicircular arch cutout!
      const spandrelShape = new THREE.Shape();
      spandrelShape.moveTo(-spanHalfW, 0);
      spandrelShape.lineTo(-innerR, 0);
      spandrelShape.absarc(0, 0, innerR, Math.PI, 0, true);
      spandrelShape.lineTo(spanHalfW, 0);
      spandrelShape.lineTo(spanHalfW, 2.38);
      spandrelShape.lineTo(-spanHalfW, 2.38);
      spandrelShape.closePath();

      const spandrelGeo = new THREE.ExtrudeGeometry(spandrelShape, {
        depth: 2.44,
        bevelEnabled: false,
        curveSegments: 24,
      });
      spandrelGeo.translate(0, 0, -1.22);
      const spandrel = new THREE.Mesh(spandrelGeo, stoneMat);
      spandrel.position.set(archCenterX, archSpringY, 0);
      spandrel.castShadow = true;
      spandrel.receiveShadow = true;
      viaductGroup.add(spandrel);

      // Flush recessed granite arch ring moldings on front & back faces
      const ringShape = new THREE.Shape();
      ringShape.absarc(0, 0, innerR + 0.34, 0, Math.PI, false);
      ringShape.absarc(0, 0, innerR - 0.02, Math.PI, 0, true);
      ringShape.closePath();
      const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
        depth: 2.62,
        bevelEnabled: false,
        curveSegments: 24,
      });
      ringGeo.translate(0, 0, -1.31);
      const archRing = new THREE.Mesh(ringGeo, stoneDarkMat);
      archRing.position.set(archCenterX, archSpringY, 0);
      viaductGroup.add(archRing);

      // Prominent beveled trapezoidal granite crown keystone at the apex of each arch!
      const keyShape = new THREE.Shape();
      keyShape.moveTo(-0.22, -0.34);
      keyShape.lineTo(0.22, -0.34);
      keyShape.lineTo(0.32, 0.36);
      keyShape.lineTo(-0.32, 0.36);
      keyShape.closePath();
      const keyGeo = new THREE.ExtrudeGeometry(keyShape, {
        depth: 2.8,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2,
      });
      keyGeo.translate(0, 0, -1.4);
      const keystone = new THREE.Mesh(keyGeo, keystoneMat);
      keystone.position.set(archCenterX, archSpringY + innerR + 0.16, 0);
      viaductGroup.add(keystone);
    }

    // Victorian wrought-iron curved-neck parapet lamp posts
    if (Math.abs(i) <= 3) {
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.28, 8), coalIronMat);
      lampBase.position.set(px, viaductY + 0.94, 1.26);
      viaductGroup.add(lampBase);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.065, 1.05, 8), coalIronMat);
      post.position.set(px, viaductY + 1.54, 1.26);
      viaductGroup.add(post);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 8), coalIronMat);
      hood.position.set(px, viaductY + 2.28, 1.26);
      viaductGroup.add(hood);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 12), lampBulbMat);
      globe.position.set(px, viaductY + 2.12, 1.26);
      viaductGroup.add(globe);
    }
  }
  scene.add(viaductGroup);

  // Museum-Grade 3D Night Shift Express Train gliding across the viaduct
  const trainGroup = new THREE.Group();
  trainGroup.position.set(-14, viaductY + 0.48, viaductZ);

  const locoCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0x8f222a,
    roughness: 0.32,
    metalness: 0.34,
  });
  const coachWinMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: 0xffb84d,
    emissiveIntensity: 2.3,
    roughness: 0.15,
  });

  // Steam Locomotive (front faces +X)
  const loco = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.32, 1.32), coalIronMat);
  chassis.position.set(0.05, 0.44, 0);
  loco.add(chassis);

  // Running boards along both sides with brass trim
  for (const rz of [-0.72, 0.72]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.06, 0.22), locoCrimsonMat);
    board.position.set(0.45, 0.68, rz);
    loco.add(board);
    // Curved brass boiler handrail
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.38, 8), brassMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0.46, 1.38, rz * 0.88);
    loco.add(rail);
  }

  // Crimson boiler + dark riveted smokebox at front
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.75, 24), locoCrimsonMat);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(0.18, 1.12, 0);
  boiler.castShadow = true;
  loco.add(boiler);

  const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.82, 24), coalIronMat);
  smokebox.rotation.z = Math.PI / 2;
  smokebox.position.set(1.38, 1.12, 0);
  smokebox.castShadow = true;
  loco.add(smokebox);

  // Rounded smokebox front door + brass numberplate
  const smokeDoor = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), coalIronMat);
  smokeDoor.scale.set(0.32, 1, 1);
  smokeDoor.position.set(1.78, 1.12, 0);
  loco.add(smokeDoor);
  const numberPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16), brassMat);
  numberPlate.rotation.z = Math.PI / 2;
  numberPlate.position.set(1.94, 1.12, 0);
  loco.add(numberPlate);

  // Brass boiler bands
  for (const bx of [-0.4, 0.16, 0.72, 1.0]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.575, 0.032, 10, 24), brassMat);
    band.rotation.y = Math.PI / 2;
    band.position.set(bx, 1.12, 0);
    loco.add(band);
  }

  // LatheGeometry flared Victorian brass-rimmed smokestack + turned brass steam & sand domes!
  const smokestack = createVictorianSmokestack(coalIronMat, brassMat);
  smokestack.position.set(1.36, 1.56, 0);
  loco.add(smokestack);

  const steamDome = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.28, 0),
        new THREE.Vector2(0.22, 0.12),
        new THREE.Vector2(0.21, 0.34),
        new THREE.Vector2(0.16, 0.46),
        new THREE.Vector2(0.0, 0.5),
      ],
      18
    ),
    brassMat
  );
  steamDome.position.set(0.58, 1.6, 0);
  loco.add(steamDome);

  const sandDome = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.22, 0),
        new THREE.Vector2(0.18, 0.14),
        new THREE.Vector2(0.17, 0.28),
        new THREE.Vector2(0.0, 0.36),
      ],
      16
    ),
    locoCrimsonMat
  );
  sandDome.position.set(-0.08, 1.6, 0);
  loco.add(sandDome);

  // Engineer Cab with arched overhanging roof, pillowy snow & framed glowing windows
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.38, 1.36), locoCrimsonMat);
  cab.position.set(-1.14, 1.25, 0);
  cab.castShadow = true;
  loco.add(cab);

  const cabArchedRoof = createCurvedArchedRoofMesh(1.48, 1.54, 0.18, coalIronMat);
  cabArchedRoof.position.set(-1.14, 1.94, 0);
  loco.add(cabArchedRoof);

  const cabSnow = createDrapedSnowBlanket(1.52, 1.58, 0.16, 0.12, 3.3, snowTrimMat, icicleMat, false);
  cabSnow.position.set(-1.14, 2.04, 0);
  loco.add(cabSnow);

  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 1.4), coachWinMat);
  cabWin.position.set(-1.12, 1.44, 0);
  loco.add(cabWin);
  const cabFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.6, 1.38), brassMat);
  cabFrame.position.set(-1.12, 1.44, 0);
  loco.add(cabFrame);

  // Slatted iron cowcatcher pilot + brass front beam
  const pilotBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 1.44), locoCrimsonMat);
  pilotBeam.position.set(1.88, 0.42, 0);
  loco.add(pilotBeam);
  const catcherCore = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.68, 4), coalIronMat);
  catcherCore.rotation.z = -Math.PI / 2;
  catcherCore.rotation.x = Math.PI / 4;
  catcherCore.position.set(2.14, 0.34, 0);
  loco.add(catcherCore);

  // Spoked brass driving wheels + side steam cylinders + connecting rods!
  const driverXs = [-1.05, -0.25, 0.55];
  for (const wz of [-0.67, 0.67]) {
    for (const wx of driverXs) {
      const driver = createSpokedWheel(0.36, coalIronMat, brassMat, 10);
      driver.position.set(wx, 0.37, wz);
      if (wz < 0) driver.rotation.y = Math.PI;
      loco.add(driver);
    }
    // Leading pony wheel
    const leadWheel = createSpokedWheel(0.24, coalIronMat, brassMat, 8);
    leadWheel.position.set(1.42, 0.25, wz);
    if (wz < 0) leadWheel.rotation.y = Math.PI;
    loco.add(leadWheel);

    // Side steam cylinder + brass driving rod
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.55, 14), coalIronMat);
    cyl.rotation.z = Math.PI / 2;
    cyl.position.set(1.24, 0.46, wz * 1.12);
    loco.add(cyl);

    const rod = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.055, 0.045), brassMat);
    rod.position.set(0.05, 0.32, wz * 1.14);
    loco.add(rod);
  }

  // Brass Hooded Headlamp + Volumetric Cone + SpotLight
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.34, 14), brassMat);
  lampHousing.rotation.z = Math.PI / 2;
  lampHousing.position.set(1.88, 1.56, 0);
  loco.add(lampHousing);
  const headlampLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff8dc })
  );
  headlampLens.position.set(2.04, 1.56, 0);
  loco.add(headlampLens);

  const beamConeMat = createVolumetricBeamMaterial(0xffd782, 0.36);
  const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 10.2, 22, 1, true), beamConeMat);
  beamCone.rotation.z = Math.PI / 2;
  beamCone.position.set(7.1, 1.38, 0);
  loco.add(beamCone);

  const headlampSpot = new THREE.SpotLight(0xffcf70, 14, 24, Math.PI / 5, 0.55, 1.2);
  headlampSpot.position.set(2.06, 1.56, 0);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(11.8, -0.1, 0);
  loco.add(spotTarget);
  headlampSpot.target = spotTarget;
  loco.add(headlampSpot);

  trainGroup.add(loco);

  // 4 Vintage Pullman Carriages with Arched Clerestory Roofs, Brass Trim & Spoked Bogies
  const coachBodyMat = new THREE.MeshStandardMaterial({
    color: 0x174036,
    roughness: 0.4,
    metalness: 0.25,
  });
  for (let c = 0; c < 4; c++) {
    const coach = new THREE.Group();
    const cx = -4.2 - c * 4.18;
    coach.position.set(cx, 0, 0);

    // Underframe sill & two 4-wheel spoked bogie trucks
    const sill = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.14, 1.28), coalIronMat);
    sill.position.y = 0.44;
    coach.add(sill);
    for (const bx of [-1.22, 1.22]) {
      const bogie = createBogieTruck(0.21, coalIronMat, brassMat, 1.18);
      bogie.position.set(bx, 0, 0);
      coach.add(bogie);
    }

    // Coach carbody + brass waist belt stripe
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.52, 1.28, 1.34),
      c % 2 === 0 ? locoCrimsonMat : coachBodyMat
    );
    body.position.y = 1.12;
    body.castShadow = true;
    coach.add(body);

    const waistBrass = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.06, 1.38), brassMat);
    waistBrass.position.y = 0.84;
    coach.add(waistBrass);
    const eaveBrass = new THREE.Mesh(new THREE.BoxGeometry(3.58, 0.07, 1.38), brassMat);
    eaveBrass.position.y = 1.72;
    coach.add(eaveBrass);

    // Curved Arched Lower Roof + Raised Clerestory Monitor + Sculpted Snow Pillow
    const lowerRoof = createCurvedArchedRoofMesh(3.86, 1.5, 0.18, coalIronMat);
    lowerRoof.position.y = 1.76;
    coach.add(lowerRoof);

    const clerestory = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.2, 0.68), brassMat);
    clerestory.position.y = 1.98;
    coach.add(clerestory);
    const clerestoryRoof = createCurvedArchedRoofMesh(3.26, 0.78, 0.1, coalIronMat);
    clerestoryRoof.position.y = 2.08;
    coach.add(clerestoryRoof);

    const coachSnow = createDrapedSnowBlanket(
      3.78,
      1.52,
      0.16,
      0.11,
      c * 5.7 + 1.2,
      snowTrimMat,
      icicleMat,
      false
    );
    coachSnow.position.y = 2.06;
    coach.add(coachSnow);

    // 4 framed glowing amber Pullman windows per side
    for (let w = 0; w < 4; w++) {
      const wx = -1.14 + w * 0.76;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 1.38), brassMat);
      frame.position.set(wx, 1.22, 0);
      coach.add(frame);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 1.42), coachWinMat);
      win.position.set(wx, 1.22, 0);
      coach.add(win);
    }

    // End vestibule bellows / brass platform railings
    for (const ex of [-1.84, 1.84]) {
      const gangway = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.05, 0.72), coalIronMat);
      gangway.position.set(ex, 1.04, 0);
      coach.add(gangway);
    }

    trainGroup.add(coach);
  }

  // Warm moving carriage glow light traveling with the train
  const trainGlowLight = new THREE.PointLight(0xffb454, 4.5, 14, 1.6);
  trainGlowLight.position.set(-4.5, 1.8, 1.5);
  trainGroup.add(trainGlowLight);
  scene.add(trainGroup);

  // Rising 3D Steam Puffs for Viaduct Locomotive & Signal Tower Chimney
  interface SteamPuff {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    maxAge: number;
  }
  const steamPuffs: SteamPuff[] = [];
  const steamMat = new THREE.MeshStandardMaterial({
    color: 0xe8f2f5,
    emissive: 0xffc77a,
    emissiveIntensity: 0.22,
    transparent: true,
    opacity: 0.55,
    roughness: 1,
  });
  const steamGeo = new THREE.SphereGeometry(0.32, 10, 10);
  const spawnSteamPuff = (x: number, y: number, z: number, vx: number, vy: number, warmBoost = false) => {
    if (steamPuffs.length > 48) return;
    const mat = steamMat.clone();
    if (warmBoost) {
      mat.emissiveIntensity = 0.72;
      mat.opacity = 0.75;
    }
    const mesh = new THREE.Mesh(steamGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.55 + Math.random() * 0.45);
    scene.add(mesh);
    steamPuffs.push({
      mesh,
      vx,
      vy,
      vz: (Math.random() - 0.5) * 0.35,
      age: 0,
      maxAge: 2.2 + Math.random() * 1.2,
    });
  };

  // =========================================================================
  // 5. Sculpted Victorian Two-Story Signal Tower (x = -5.8, z = 2.2)
  // =========================================================================
  const towerGroup = new THREE.Group();
  towerGroup.position.set(-5.8, 0, 2.2);

  const warmWinTex = createWindowGlowTexture(true);
  const towerWinMat = new THREE.MeshStandardMaterial({
    map: warmWinTex,
    emissive: 0xffb347,
    emissiveMap: warmWinTex,
    emissiveIntensity: 1.55,
    roughness: 0.18,
  });

  // Beveled dressed-stone foundation plinth with molded water-table course
  const stonePlinth = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.58, 3.86), towerStoneMat);
  stonePlinth.position.y = 0.29;
  stonePlinth.receiveShadow = true;
  towerGroup.add(stonePlinth);

  const waterTable = new THREE.Mesh(new THREE.BoxGeometry(4.36, 0.14, 3.66), keystoneMat);
  waterTable.position.y = 0.62;
  towerGroup.add(waterTable);

  // Weathered Victorian railway brick lower story
  const lowerBox = new THREE.Mesh(new THREE.BoxGeometry(4.12, 2.75, 3.42), brickMat);
  lowerBox.position.y = 2.02;
  lowerBox.castShadow = true;
  lowerBox.receiveShadow = true;
  towerGroup.add(lowerBox);

  // Staggered alternating beveled stone corner quoins (long/short courses!)
  for (const qx of [-2.05, 2.05]) {
    for (const qz of [-1.7, 1.7]) {
      for (let q = 0; q < 6; q++) {
        const longX = q % 2 === 0;
        const quoin = new THREE.Mesh(
          new THREE.BoxGeometry(longX ? 0.34 : 0.22, 0.36, longX ? 0.22 : 0.34),
          keystoneMat
        );
        quoin.position.set(
          qx - Math.sign(qx) * (longX ? 0.04 : -0.02),
          0.9 + q * 0.43,
          qz - Math.sign(qz) * (longX ? -0.02 : 0.04)
        );
        towerGroup.add(quoin);
      }
    }
  }

  // Recessed paneled oak door inside stone architrave + pitched snow porch hood + wreath + lantern
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.98, 0.18), keystoneMat);
  doorFrame.position.set(0.35, 1.54, 1.72);
  towerGroup.add(doorFrame);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.82, 0.14), darkWoodMat);
  door.position.set(0.35, 1.48, 1.76);
  towerGroup.add(door);

  // Raised door panels + brass doorknob
  for (const py of [1.05, 1.84]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.04), timberMat);
    panel.position.set(0.35, py, 1.84);
    towerGroup.add(panel);
  }
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), brassMat);
  doorKnob.position.set(0.68, 1.42, 1.86);
  towerGroup.add(doorKnob);

  // Small snow-topped timber porch canopy with knee brackets above door
  const porchHood = createCurvedArchedRoofMesh(1.48, 0.72, 0.14, timberMat);
  porchHood.position.set(0.35, 2.52, 2.02);
  towerGroup.add(porchHood);
  const porchSnow = createDrapedSnowBlanket(1.56, 0.76, 0.12, 0.12, 2.1, snowTrimMat, icicleMat, true);
  porchSnow.position.set(0.35, 2.6, 2.02);
  towerGroup.add(porchSnow);

  // Ruffled Christmas wreath with sculpted velvet crimson bow & gold bell
  const wreathMat = new THREE.MeshStandardMaterial({ color: 0x165a40, roughness: 0.78 });
  const wreathGroup = new THREE.Group();
  wreathGroup.position.set(0.35, 1.84, 1.88);
  for (let w = 0; w < 12; w++) {
    const a = (w / 12) * Math.PI * 2;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 6), wreathMat);
    tuft.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0);
    tuft.rotation.z = a - Math.PI / 2;
    wreathGroup.add(tuft);
  }
  const wreathBow = createVelvetRibbonBow(velvetRedMat, brassMat, 0.58);
  wreathBow.position.set(0, 0.24, 0.05);
  wreathGroup.add(wreathBow);
  towerGroup.add(wreathGroup);

  // Bracketed Victorian brass porch lantern
  const porchArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.36), coalIronMat);
  porchArm.position.set(1.18, 2.26, 1.88);
  towerGroup.add(porchArm);
  const porchCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 8), coalIronMat);
  porchCap.position.set(1.18, 2.24, 2.04);
  towerGroup.add(porchCap);
  const porchLamp = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), lampBulbMat);
  porchLamp.position.set(1.18, 2.1, 2.04);
  towerGroup.add(porchLamp);

  // Mid-level projecting timber balcony cornice supported by carved curved knee-braces!
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(4.78, 0.24, 4.08), timberMat);
  cornice.position.y = 3.48;
  cornice.castShadow = true;
  towerGroup.add(cornice);

  // Carved timber knee-brace corbels along front, back, left & right eaves
  for (const bx of [-1.7, -0.58, 0.58, 1.7]) {
    for (const sz of [-1, 1]) {
      const brace = createStrutBetween(
        new THREE.Vector3(bx, 2.92, sz * 1.72),
        new THREE.Vector3(bx, 3.38, sz * 2.02),
        0.065,
        darkWoodMat
      );
      towerGroup.add(brace);
    }
  }
  for (const bz of [-1.3, 0, 1.3]) {
    for (const sx of [-1, 1]) {
      const brace = createStrutBetween(
        new THREE.Vector3(sx * 2.06, 2.92, bz),
        new THREE.Vector3(sx * 2.36, 3.38, bz),
        0.065,
        darkWoodMat
      );
      towerGroup.add(brace);
    }
  }

  // Upper Victorian Signal Cabin in beveled clapboard siding + recessed 3D mullioned bay windows!
  const upperFrame = new THREE.Mesh(new THREE.BoxGeometry(4.24, 2.18, 3.54), clapboardMat);
  upperFrame.position.y = 4.68;
  upperFrame.castShadow = true;
  towerGroup.add(upperFrame);

  // Corner timber pilasters framing the upper cabin
  for (const cx of [-2.12, 2.12]) {
    for (const cz of [-1.77, 1.77]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.22, 0.18), darkWoodMat);
      pilaster.position.set(cx, 4.68, cz);
      towerGroup.add(pilaster);
    }
  }

  // Helper for physically recessed 3D mullioned Victorian bay windows with projecting sills & glazing bars
  const buildSignalWindow = (
    w: number,
    h: number,
    panesX: number,
    pos: [number, number, number],
    rotY: number
  ) => {
    const wg = new THREE.Group();
    wg.position.set(...pos);
    wg.rotation.y = rotY;

    // Glowing glass recess
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), towerWinMat);
    glass.position.z = 0.02;
    wg.add(glass);

    // Molded perimeter casing + projecting sill + header cornice
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.11, 0.22), darkWoodMat);
    sill.position.set(0, -h * 0.5 - 0.04, 0.06);
    wg.add(sill);
    const header = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.12, 0.18), darkWoodMat);
    header.position.set(0, h * 0.5 + 0.04, 0.05);
    wg.add(header);
    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.1, h + 0.12, 0.14), darkWoodMat);
      jamb.position.set(side * (w * 0.5 + 0.04), 0, 0.04);
      wg.add(jamb);
    }

    // Physical 3D vertical mullions & horizontal transom bar
    const transom = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, 0.08), darkWoodMat);
    transom.position.set(0, h * 0.16, 0.045);
    wg.add(transom);
    for (let p = 1; p < panesX; p++) {
      const mx = -w * 0.5 + (p / panesX) * w;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, h, 0.08), darkWoodMat);
      mullion.position.set(mx, 0, 0.045);
      wg.add(mullion);
    }

    // Tiny snow dusting resting on each window sill!
    const sillSnow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.05, 0.14), snowTrimMat);
    sillSnow.position.set(0, -h * 0.5 + 0.03, 0.1);
    wg.add(sillSnow);

    towerGroup.add(wg);
  };

  buildSignalWindow(3.38, 1.32, 4, [0, 4.76, 1.78], 0);
  buildSignalWindow(3.38, 1.32, 4, [0, 4.76, -1.78], Math.PI);
  buildSignalWindow(2.68, 1.32, 3, [2.13, 4.76, 0], Math.PI / 2);
  buildSignalWindow(2.68, 1.32, 3, [-2.13, 4.76, 0], -Math.PI / 2);

  // Upper eave fascia & decorative carved knee-braces supporting the overhanging roof eaves
  const upperCornice = new THREE.Mesh(new THREE.BoxGeometry(4.64, 0.2, 3.96), darkWoodMat);
  upperCornice.position.y = 5.76;
  towerGroup.add(upperCornice);
  for (const bx of [-1.85, -0.62, 0.62, 1.85]) {
    for (const sz of [-1, 1]) {
      const eaveBrace = createStrutBetween(
        new THREE.Vector3(bx, 5.42, sz * 1.78),
        new THREE.Vector3(bx, 5.74, sz * 2.18),
        0.05,
        timberMat
      );
      towerGroup.add(eaveBrace);
    }
  }

  // Sculpted Pitched Victorian Slate Roof + Pillowy Overhanging Snow Blanket & Translucent Icicles!
  const roofGroup = new THREE.Group();
  roofGroup.position.y = 5.82;

  // True hipped-ridge Victorian slate roof (subdivided & gently bell-cast flared eaves!)
  const roofW = 5.25;
  const roofD = 4.55;
  const roofH = 2.38;
  const slateGeo = new THREE.BoxGeometry(roofW, roofH, roofD, 20, 8, 18);
  const sPos = slateGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i); // -roofH/2 .. +roofH/2
    const z = sPos.getZ(i);
    const t = THREE.MathUtils.clamp((y + roofH * 0.5) / roofH, 0, 1); // 0 at eaves, 1 at ridge
    // Bell-cast Victorian curve: slightly concave flare toward eaves, tapering cleanly to a short ridge
    const flare = Math.pow(Math.max(0, 1 - t), 0.84);
    const ridgeX = THREE.MathUtils.lerp(x * flare, THREE.MathUtils.clamp(x * 0.28, -0.58, 0.58), t * t);
    const ridgeZ = z * flare;
    sPos.setXYZ(i, ridgeX, y + roofH * 0.5, ridgeZ);
  }
  slateGeo.computeVertexNormals();
  const roofPitch = new THREE.Mesh(slateGeo, slateRoofMat);
  roofPitch.castShadow = true;
  roofPitch.receiveShadow = true;
  roofGroup.add(roofPitch);

  // Pillowy sculpted snow blanket hugging the curved hipped roof with overhanging eaves + icicles!
  const snowRoofGeo = new THREE.BoxGeometry(roofW + 0.28, roofH + 0.1, roofD + 0.28, 28, 10, 24);
  const srPos = snowRoofGeo.attributes.position;
  for (let i = 0; i < srPos.count; i++) {
    const x = srPos.getX(i);
    const y = srPos.getY(i);
    const z = srPos.getZ(i);
    const t = THREE.MathUtils.clamp((y + (roofH + 0.1) * 0.5) / (roofH + 0.1), 0, 1);
    const flare = Math.pow(Math.max(0, 1 - t), 0.84);
    const rx = THREE.MathUtils.lerp(x * flare, THREE.MathUtils.clamp(x * 0.28, -0.58, 0.58), t * t);
    const rz = z * flare;
    const puff =
      (fbm2(rx * 1.1 + 6.4, rz * 1.1 + 3.2, 3) - 0.32) * 0.18 * (1 - t * 0.35);
    const eaveCurl = t < 0.16 ? -(0.16 - t) * 0.48 : 0;
    srPos.setXYZ(i, rx, y + (roofH + 0.1) * 0.5 + 0.14 + puff + eaveCurl, rz);
  }
  snowRoofGeo.computeVertexNormals();
  const roofSnowMesh = new THREE.Mesh(snowRoofGeo, snowTrimMat);
  roofSnowMesh.castShadow = true;
  roofSnowMesh.receiveShadow = true;
  roofGroup.add(roofSnowMesh);

  // Translucent hanging icicles around all four overhanging tower roof eaves!
  for (let k = 0; k < 14; k++) {
    const u = -2.35 + (k / 13) * 4.7;
    for (const sz of [-2.22, 2.22]) {
      if (hash2(k * 3.1, sz) < 0.25) continue;
      const len = 0.16 + hash2(k + 5, sz * 2) * 0.28;
      const ic = new THREE.Mesh(new THREE.ConeGeometry(0.024 + len * 0.07, len, 5), icicleMat);
      ic.rotation.x = Math.PI;
      ic.position.set(u, -len * 0.45, sz);
      roofGroup.add(ic);
    }
  }
  for (let k = 0; k < 10; k++) {
    const v = -1.95 + (k / 9) * 3.9;
    for (const sx of [-2.58, 2.58]) {
      if (hash2(k * 4.3, sx) < 0.28) continue;
      const len = 0.15 + hash2(k + 9, sx) * 0.25;
      const ic = new THREE.Mesh(new THREE.ConeGeometry(0.022 + len * 0.07, len, 5), icicleMat);
      ic.rotation.x = Math.PI;
      ic.position.set(sx, -len * 0.45, v);
      roofGroup.add(ic);
    }
  }

  // Ornate brass roof cresting ridge & turned LatheGeometry finial spires
  const ridgeCrest = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.12), brassMat);
  ridgeCrest.position.y = roofH + 0.22;
  roofGroup.add(ridgeCrest);
  const centerSpire = createTurnedFinial(brassMat, 1.25);
  centerSpire.position.y = roofH + 0.22;
  roofGroup.add(centerSpire);

  // Sculpted brick chimney with corbeled brick crown, flared terracotta chimney pots & snow collar
  const chimneyGroup = new THREE.Group();
  chimneyGroup.position.set(-1.26, 1.35, -0.78);
  const chimShaft = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.65, 0.62), brickMat);
  chimShaft.position.y = 0.55;
  chimShaft.castShadow = true;
  chimneyGroup.add(chimShaft);
  const chimCorbel1 = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, 0.74), brickMat);
  chimCorbel1.position.y = 1.36;
  chimneyGroup.add(chimCorbel1);
  const chimCorbel2 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), keystoneMat);
  chimCorbel2.position.y = 1.48;
  chimneyGroup.add(chimCorbel2);
  const chimSnow = createDrapedSnowBlanket(0.88, 0.88, 0.04, 0.11, 7.1, snowTrimMat, icicleMat, false);
  chimSnow.position.y = 1.59;
  chimneyGroup.add(chimSnow);
  // Twin turned flared terracotta chimney pots!
  for (const potX of [-0.15, 0.15]) {
    const pot = createChimneyPot(terracottaMat);
    pot.position.set(potX, 1.56, 0);
    chimneyGroup.add(pot);
  }
  roofGroup.add(chimneyGroup);

  towerGroup.add(roofGroup);

  // Sculpted External Wooden Stairway with twin stringers, snow-dusted treads & turned balusters!
  const stairGroup = new THREE.Group();
  stairGroup.position.set(-2.62, 0, 0.35);

  // Upper landing deck + supporting timber posts
  const landing = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.18, 1.38), timberMat);
  landing.position.set(0, 3.42, -0.4);
  landing.castShadow = true;
  stairGroup.add(landing);
  for (const lx of [-0.52, 0.52]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.4, 0.14), darkWoodMat);
    post.position.set(lx, 1.7, -0.98);
    stairGroup.add(post);
  }

  // Twin sloped carriage stringer beams
  for (const sx of [-0.46, 0.46]) {
    const stringer = createStrutBetween(
      new THREE.Vector3(sx, 0.18, 2.75),
      new THREE.Vector3(sx, 3.32, 0.12),
      0.08,
      timberMat
    );
    stairGroup.add(stringer);
  }

  // 11 beveled wooden treads with tiny snow drifts + slender turned handrail balusters!
  for (let step = 0; step < 11; step++) {
    const t = step / 10;
    const sy = 0.32 + t * 3.0;
    const sz = 2.66 - t * 2.52;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.09, 0.3), darkWoodMat);
    tread.position.set(0, sy, sz);
    stairGroup.add(tread);

    // Subtle snow dusting on outer corner of each tread
    const treadSnow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.16), snowTrimMat);
    treadSnow.position.set(-0.26, sy + 0.055, sz + 0.04);
    stairGroup.add(treadSnow);

    // Slender turned baluster spindle along the outer stair handrail
    const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.92, 8), timberMat);
    baluster.position.set(-0.46, sy + 0.48, sz);
    stairGroup.add(baluster);
  }

  // Sloped outer handrail & turned newel posts topped with brass ball finials
  const handrail = createStrutBetween(
    new THREE.Vector3(-0.46, 1.24, 2.72),
    new THREE.Vector3(-0.46, 4.26, 0.16),
    0.045,
    darkWoodMat
  );
  stairGroup.add(handrail);

  const landingRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.24), darkWoodMat);
  landingRail.position.set(-0.46, 4.28, -0.44);
  stairGroup.add(landingRail);
  for (let b = 0; b < 4; b++) {
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.85, 8), timberMat);
    lb.position.set(-0.46, 3.85, -0.15 - b * 0.3);
    stairGroup.add(lb);
  }

  for (const [ny, nz] of [
    [0.65, 2.74],
    [3.88, 0.16],
    [3.88, -1.02],
  ]) {
    const newel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.1, 0.11), darkWoodMat);
    newel.position.set(-0.46, ny, nz);
    stairGroup.add(newel);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), brassMat);
    orb.position.set(-0.46, ny + 0.6, nz);
    stairGroup.add(orb);
  }

  towerGroup.add(stairGroup);

  // Warm interior signal-box spill light
  const towerLight = new THREE.PointLight(0xffb24f, 9.5, 19, 1.45);
  towerLight.position.set(0.6, 4.7, 2.8);
  towerGroup.add(towerLight);
  scene.add(towerGroup);

  // =========================================================================
  // 6. Open Iron-Lattice 3D Semaphore Signal Mast (x = -1.65, z = 4.0) — CLICKABLE!
  // =========================================================================
  const semaphoreGroup = new THREE.Group();
  semaphoreGroup.position.set(-1.65, 0, 4.0);
  semaphoreGroup.name = "semaphore-interactive";

  // Stepped beveled granite foundation with 4 brass anchor bolts
  const mastBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.38, 0.84), towerStoneMat);
  mastBase.position.y = 0.19;
  semaphoreGroup.add(mastBase);
  const mastBaseCap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.68), keystoneMat);
  mastBaseCap.position.y = 0.44;
  semaphoreGroup.add(mastBaseCap);

  // 4-Corner Tapered Open Iron-Lattice Mast with diagonal X-bracing!
  const mastH = 5.95;
  const baseHalf = 0.24;
  const topHalf = 0.11;
  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [cx, cz] of corners) {
    const leg = createStrutBetween(
      new THREE.Vector3(cx * baseHalf, 0.48, cz * baseHalf),
      new THREE.Vector3(cx * topHalf, 0.48 + mastH, cz * topHalf),
      0.032,
      coalIronMat
    );
    leg.castShadow = true;
    semaphoreGroup.add(leg);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 6), brassMat);
    bolt.position.set(cx * baseHalf, 0.52, cz * baseHalf);
    semaphoreGroup.add(bolt);
  }

  // Horizontal lattice bands + alternating X-bracing struts across 9 vertical bays
  const latticeBays = 9;
  for (let b = 0; b < latticeBays; b++) {
    const t0 = b / latticeBays;
    const t1 = (b + 1) / latticeBays;
    const y0 = 0.48 + t0 * mastH;
    const y1 = 0.48 + t1 * mastH;
    const h0 = THREE.MathUtils.lerp(baseHalf, topHalf, t0);
    const h1 = THREE.MathUtils.lerp(baseHalf, topHalf, t1);

    for (let f = 0; f < 4; f++) {
      const [ax, az] = corners[f];
      const [bx, bz] = corners[(f + 1) % 4];
      const pA0 = new THREE.Vector3(ax * h0, y0, az * h0);
      const pB0 = new THREE.Vector3(bx * h0, y0, bz * h0);
      const pA1 = new THREE.Vector3(ax * h1, y1, az * h1);
      const pB1 = new THREE.Vector3(bx * h1, y1, bz * h1);

      semaphoreGroup.add(createStrutBetween(pA0, pB1, 0.015, coalIronMat));
      semaphoreGroup.add(createStrutBetween(pB0, pA1, 0.015, coalIronMat));
      if (b > 0) {
        semaphoreGroup.add(createStrutBetween(pA0, pB0, 0.018, coalIronMat));
      }
    }
  }

  // Iron service ladder with twin side stringers, 13 rungs & grated service platform!
  for (const lz of [-0.11, 0.11]) {
    const stile = createStrutBetween(
      new THREE.Vector3(-0.32, 0.48, lz),
      new THREE.Vector3(-0.22, 5.25, lz),
      0.018,
      coalIronMat
    );
    semaphoreGroup.add(stile);
  }
  for (let r = 0; r < 13; r++) {
    const t = r / 12;
    const rx = THREE.MathUtils.lerp(-0.32, -0.22, t);
    const ry = 0.72 + t * 4.35;
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.23, 6), brassMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(rx, ry, 0);
    semaphoreGroup.add(rung);
  }
  // Small grated iron maintenance platform + safety hoop at signal lamp level
  const svcDeck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.62), coalIronMat);
  svcDeck.position.set(-0.26, 4.42, 0);
  semaphoreGroup.add(svcDeck);
  const svcRail = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 6, 16, Math.PI), coalIronMat);
  svcRail.rotation.x = Math.PI / 2;
  svcRail.rotation.z = Math.PI / 2;
  svcRail.position.set(-0.22, 4.95, 0);
  semaphoreGroup.add(svcRail);

  // Turned LatheGeometry brass finial tip crowning the mast!
  const mastTopPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), brassMat);
  mastTopPlate.position.y = 6.46;
  semaphoreGroup.add(mastTopPlate);
  const mastFinial = createTurnedFinial(brassMat, 0.78);
  mastFinial.position.y = 6.5;
  semaphoreGroup.add(mastFinial);

  // Swinging 3D Semaphore Blade Arm + Sculpted Spectacle Plate + Counterweight Lever!
  const bladePivot = new THREE.Group();
  bladePivot.position.set(0.06, 5.42, 0.16);

  // Tapered railway semaphore blade shape (ExtrudeGeometry)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.11);
  bladeShape.lineTo(1.78, -0.19);
  bladeShape.lineTo(1.78, 0.19);
  bladeShape.lineTo(0, 0.11);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.025);
  const bladeRed = new THREE.Mesh(
    bladeGeo,
    new THREE.MeshStandardMaterial({ color: 0xbf2d35, roughness: 0.38, metalness: 0.15 })
  );
  bladePivot.add(bladeRed);

  // Painted cream visibility stripe near blade tip
  const bladeStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.34, 0.075),
    new THREE.MeshStandardMaterial({ color: 0xf7f1e5, roughness: 0.42 })
  );
  bladeStripe.position.set(1.34, 0, 0);
  bladePivot.add(bladeStripe);

  // Riveted brass pivot collar
  const pivotCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 16), brassMat);
  pivotCollar.rotation.x = Math.PI / 2;
  bladePivot.add(pivotCollar);

  // Sculpted Curved Iron Spectacle Plate (with two round glass lens rings rotating with blade!)
  const spectacleRingGeo = new THREE.TorusGeometry(0.15, 0.036, 8, 18);
  const specPlateBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.045), coalIronMat);
  specPlateBack.position.set(-0.22, -0.14, -0.01);
  specPlateBack.rotation.z = 0.25;
  bladePivot.add(specPlateBack);

  const specGreenRing = new THREE.Mesh(spectacleRingGeo, brassMat);
  specGreenRing.position.set(-0.26, 0.06, 0.02);
  bladePivot.add(specGreenRing);
  const specGreenGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.13, 14),
    new THREE.MeshStandardMaterial({
      color: 0x3ef0a8,
      emissive: 0x1dd88a,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    })
  );
  specGreenGlass.position.set(-0.26, 0.06, 0.035);
  bladePivot.add(specGreenGlass);

  const specAmberRing = new THREE.Mesh(spectacleRingGeo, brassMat);
  specAmberRing.position.set(-0.18, -0.34, 0.02);
  bladePivot.add(specAmberRing);
  const specAmberGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.13, 14),
    new THREE.MeshStandardMaterial({
      color: 0xffb84d,
      emissive: 0xe88a1c,
      emissiveIntensity: 0.85,
      roughness: 0.15,
    })
  );
  specAmberGlass.position.set(-0.18, -0.34, 0.035);
  bladePivot.add(specAmberGlass);

  bladePivot.rotation.z = 0.62;
  semaphoreGroup.add(bladePivot);

  // Angled Iron Counterweight Lever & Vertical Operating Rod near bottom of mast (animates with blade!)
  const counterPivot = new THREE.Group();
  counterPivot.position.set(0.24, 1.35, 0.16);
  const leverArm = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.05), coalIronMat);
  leverArm.position.x = 0.28;
  counterPivot.add(leverArm);
  const counterWeight = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), coalIronMat);
  counterWeight.scale.set(1.2, 0.9, 0.7);
  counterWeight.position.x = 0.66;
  counterPivot.add(counterWeight);
  semaphoreGroup.add(counterPivot);

  const pullRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 4.15, 6), brassMat);
  pullRod.position.set(0.18, 3.38, 0.16);
  semaphoreGroup.add(pullRod);

  // Sculpted Signal Lamp Housing with Hooded Brass Bezels & Glowing Emerald/Amber Fresnel Lenses
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 1.08, 12), coalIronMat);
  housing.position.set(0, 5.1, -0.02);
  semaphoreGroup.add(housing);
  const housingDome = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 12), coalIronMat);
  housingDome.position.set(0, 5.74, -0.02);
  semaphoreGroup.add(housingDome);

  const emeraldLensMat = new THREE.MeshStandardMaterial({
    color: 0x6bffc6,
    emissive: 0x2df0a2,
    emissiveIntensity: 2.8,
    roughness: 0.15,
  });
  const amberLensMat = new THREE.MeshStandardMaterial({
    color: 0xffc870,
    emissive: 0xffa030,
    emissiveIntensity: 0.35,
    roughness: 0.15,
  });

  for (const [ly, mat] of [
    [5.34, emeraldLensMat],
    [4.86, amberLensMat],
  ] as Array<[number, THREE.Material]>) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 18), brassMat);
    bezel.position.set(0, ly, 0.25);
    semaphoreGroup.add(bezel);
    const hood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.22, 14, 1, true, -Math.PI * 0.5, Math.PI),
      coalIronMat
    );
    hood.rotation.x = Math.PI / 2;
    hood.rotation.y = Math.PI / 2;
    hood.position.set(0, ly + 0.02, 0.33);
    semaphoreGroup.add(hood);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 14), mat);
    lens.position.set(0, ly, 0.24);
    semaphoreGroup.add(lens);
  }

  // Invisible generous click hitbox for easy raycasting on the semaphore
  const semHitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 6.8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  semHitbox.position.y = 3.4;
  semHitbox.userData.interactiveType = "semaphore";
  semaphoreGroup.add(semHitbox);

  // Dynamic Semaphore Glow Light + Silky Volumetric Signal Cone
  const semLight = new THREE.PointLight(0x38f2aa, 7.5, 15, 1.5);
  semLight.position.set(0.2, 5.2, 0.9);
  semaphoreGroup.add(semLight);

  const semConeMat = createVolumetricBeamMaterial(0x38f2aa, 0.34);
  const semCone = new THREE.Mesh(new THREE.ConeGeometry(1.05, 3.8, 18, 1, true), semConeMat);
  semCone.rotation.x = -Math.PI / 2;
  semCone.position.set(0, 5.15, 2.2);
  semaphoreGroup.add(semCone);
  scene.add(semaphoreGroup);

  // =========================================================================
  // 7. 3D Visual Metaphor: Emerald Mainline (214 PRs) vs Vintage Backlog Siding (1,699 Issues)
  // =========================================================================
  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0x3b4850,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.95,
  });

  // Helper to lay beveled gravel ballast bed, sleepers & steel rails
  const buildTrack = (zPos: number, halfLen: number, tieStep: number) => {
    const bShape = new THREE.Shape();
    bShape.moveTo(-1.35, 0);
    bShape.lineTo(-0.98, 0.14);
    bShape.lineTo(0.98, 0.14);
    bShape.lineTo(1.35, 0);
    bShape.closePath();
    const bGeo = new THREE.ExtrudeGeometry(bShape, { depth: halfLen * 2 + 2, bevelEnabled: false });
    bGeo.rotateY(Math.PI / 2);
    bGeo.translate(-(halfLen + 1), -0.02, zPos);
    const ballast = new THREE.Mesh(bGeo, ballastMat);
    ballast.receiveShadow = true;
    scene.add(ballast);

    for (let x = -halfLen; x <= halfLen; x += tieStep) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 1.82), sleeperMat);
      tie.position.set(x, 0.14, zPos);
      tie.receiveShadow = true;
      scene.add(tie);
    }
    for (const rz of [-0.55, 0.55]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(halfLen * 2 + 2, 0.1, 0.085), steelMat);
      rail.position.set(0, 0.22, zPos + rz);
      scene.add(rail);
    }
  };

  // Mainline Express Track (z = 1.4)
  const mainlineZ = 1.4;
  buildTrack(mainlineZ, 22, 0.95);

  // Trackside Victorian emerald dwarf signal lamps marking the 214 Merged PR Mainline
  const emeraldLampMat = new THREE.MeshStandardMaterial({
    color: 0x7effcf,
    emissive: 0x2de89e,
    emissiveIntensity: 2.2,
  });
  for (const lx of [-8.5, 6.2, 12.2]) {
    const dwarfBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.44, 8), coalIronMat);
    dwarfBase.position.set(lx, 0.22, mainlineZ + 1.24);
    scene.add(dwarfBase);
    const dwarfCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 8), brassMat);
    dwarfCap.position.set(lx, 0.62, mainlineZ + 1.24);
    scene.add(dwarfCap);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), emeraldLampMat);
    bulb.position.set(lx, 0.5, mainlineZ + 1.24);
    scene.add(bulb);
  }

  // Sculpted Emerald Mainline Express Parcel Shuttle (representing 214 shipped PRs!)
  const mainlineCarGroup = new THREE.Group();
  mainlineCarGroup.position.set(-12, 0.26, mainlineZ);
  const emeraldTrimMat = new THREE.MeshStandardMaterial({
    color: 0x165e47,
    roughness: 0.36,
    metalness: 0.32,
  });
  const crateGlowMat = new THREE.MeshStandardMaterial({
    color: 0x72f7c4,
    emissive: 0x26d893,
    emissiveIntensity: 1.4,
    roughness: 0.28,
  });

  for (let i = 0; i < 3; i++) {
    const car = new THREE.Group();
    car.position.x = -i * 3.45;

    // Underframe sill + twin spoked bogie trucks + buffers
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.14, 1.32), coalIronMat);
    sill.position.y = 0.44;
    car.add(sill);
    for (const bx of [-0.92, 0.92]) {
      const bogie = createBogieTruck(0.2, coalIronMat, brassMat, 1.16);
      bogie.position.set(bx, 0, 0);
      car.add(bogie);
    }

    if (i === 0) {
      // Lead Emerald Rail-Motor Dispatch Van with curved arched roof & hooded brass headlamp
      const vanBody = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.05, 1.3), emeraldTrimMat);
      vanBody.position.y = 1.02;
      vanBody.castShadow = true;
      car.add(vanBody);

      const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 1.34), brassMat);
      brassTrim.position.y = 0.82;
      car.add(brassTrim);

      const vanRoof = createCurvedArchedRoofMesh(2.96, 1.44, 0.18, coalIronMat);
      vanRoof.position.y = 1.54;
      car.add(vanRoof);

      const vanSnow = createDrapedSnowBlanket(2.88, 1.42, 0.16, 0.1, 4.4, snowTrimMat, icicleMat, false);
      vanSnow.position.y = 1.64;
      car.add(vanSnow);

      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 1.35), emeraldLampMat);
      win.position.set(0.45, 1.16, 0);
      car.add(win);

      const lampHood = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 12), brassMat);
      lampHood.rotation.z = Math.PI / 2;
      lampHood.position.set(1.44, 1.08, 0);
      car.add(lampHood);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), emeraldLampMat);
      lamp.position.set(1.56, 1.08, 0);
      car.add(lamp);
    } else {
      // Vintage Stake Flatcar carrying glowing emerald dispatch parcels tied with brass & crimson bows!
      const deckWood = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.12, 1.36), timberMat);
      deckWood.position.y = 0.56;
      car.add(deckWood);

      // Side brass stake rails
      for (const sx of [-1.25, 0, 1.25]) {
        for (const sz of [-0.64, 0.64]) {
          const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), brassMat);
          stake.position.set(sx, 0.88, sz);
          car.add(stake);
        }
      }

      // Two festive glowing dispatch crates per flatcar with brass straps & velvet bows
      for (const [cx, cw, ch] of [
        [-0.64, 1.02, 0.78],
        [0.64, 0.92, 0.66],
      ]) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 1.02), crateGlowMat);
        crate.position.set(cx, 0.62 + ch * 0.5, 0);
        crate.castShadow = true;
        car.add(crate);

        const strap1 = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.04, 0.09, 1.06), brassMat);
        strap1.position.set(cx, 0.62 + ch * 0.5, 0);
        car.add(strap1);
        const strap2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, ch + 0.04, 1.06), brassMat);
        strap2.position.set(cx, 0.62 + ch * 0.5, 0);
        car.add(strap2);

        const bow = createVelvetRibbonBow(velvetRedMat, brassMat, 0.68);
        bow.position.set(cx, 0.64 + ch, 0);
        car.add(bow);
      }
    }

    mainlineCarGroup.add(car);
  }
  const mainlineGlow = new THREE.PointLight(0x36e6a0, 3.6, 9, 1.8);
  mainlineGlow.position.set(-2.2, 1.4, 0.6);
  mainlineCarGroup.add(mainlineGlow);
  scene.add(mainlineCarGroup);

  // Frosted Backlog Siding Track (z = 6.2) with Museum-Grade Vintage Wooden Boxcars (1,699 stale issues!)
  const sidingZ = 6.2;
  buildTrack(sidingZ, 15, 1.05);

  const amberLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd284,
    emissive: 0xf79c34,
    emissiveIntensity: 2.1,
  });

  const sidingXPositions = [1.4, 5.15, 8.9, 12.65];
  for (let i = 0; i < sidingXPositions.length; i++) {
    const sx = sidingXPositions[i];
    const boxcar = createVintageWoodenBoxcar(
      i + 1,
      {
        woodMat: i % 2 === 0 ? sidingChestnutMat : sidingOxbloodMat,
        doorWoodMat: sidingDoorMat,
        trimWoodMat: darkWoodMat,
        ironMat: coalIronMat,
        brassMat,
        snowMat: snowTrimMat,
        icicleMat,
        amberLampMat: amberLanternMat,
      },
      i === 0 ? "left" : i === 3 ? "right" : "none"
    );
    boxcar.position.set(sx, 0.26, sidingZ);
    scene.add(boxcar);
  }

  // Sculpted Victorian Cast-Iron Amber Siding Lantern Post beside the waiting boxcars
  const sidingLampGroup = new THREE.Group();
  sidingLampGroup.position.set(-1.1, 0, sidingZ + 1.24);
  const lampPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.55, 10), coalIronMat);
  lampPedestal.position.y = 0.275;
  sidingLampGroup.add(lampPedestal);
  const sidingPost = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.082, 2.0, 10), coalIronMat);
  sidingPost.position.y = 1.45;
  sidingLampGroup.add(sidingPost);
  const lampCrossbar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.045), brassMat);
  lampCrossbar.position.y = 2.18;
  sidingLampGroup.add(lampCrossbar);
  const lanternCage = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.28, 6), brassMat);
  lanternCage.position.y = 2.48;
  lanternCage.material = new THREE.MeshStandardMaterial({
    color: 0xd8a852,
    metalness: 0.85,
    roughness: 0.28,
    wireframe: true,
  });
  sidingLampGroup.add(lanternCage);
  const sidingBulb = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 12), amberLanternMat);
  sidingBulb.position.y = 2.48;
  sidingLampGroup.add(sidingBulb);
  const lampHat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), coalIronMat);
  lampHat.position.y = 2.7;
  sidingLampGroup.add(lampHat);
  const sidingGlow = new THREE.PointLight(0xffa43c, 4.8, 12.5, 1.5);
  sidingGlow.position.set(0, 2.55, 0);
  sidingLampGroup.add(sidingGlow);
  scene.add(sidingLampGroup);

  // Soft warm rim fill illuminating the planked wood siding, Howe-truss braces & spoked bogies along the parked boxcars
  const boxcarRimLight = new THREE.PointLight(0xffcb88, 3.8, 16, 1.55);
  boxcarRimLight.position.set(7.4, 2.35, sidingZ + 3.4);
  scene.add(boxcarRimLight);

  // =========================================================================
  // 8. Cross-Braced Victorian Ornament Signal Gantry + 4 Sculpted 3D Brand Ornaments!
  // =========================================================================
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(2.2, 0, mainlineZ);

  const gantrySpan = 7.4;
  const gantryH = 6.2;

  // Twin Victorian cross-braced timber-and-iron lattice gantry towers straddling the mainline
  for (const gx of [-gantrySpan / 2, gantrySpan / 2]) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.44, 1.06), towerStoneMat);
    plinth.position.set(gx, 0.22, 0);
    gantryGroup.add(plinth);
    const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.94), keystoneMat);
    plinthCap.position.set(gx, 0.5, 0);
    gantryGroup.add(plinthCap);

    // 4-leg cross-braced timber tower frame
    const legOffX = 0.22;
    const legOffZ = 0.22;
    for (const dx of [-legOffX, legOffX]) {
      for (const dz of [-legOffZ, legOffZ]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, gantryH - 0.4, 0.12), timberMat);
        leg.position.set(gx + dx, gantryH * 0.5 + 0.18, dz);
        leg.castShadow = true;
        gantryGroup.add(leg);
      }
    }
    // Iron diagonal X-bracing bays up each gantry tower
    const towerBays = 5;
    for (let b = 0; b < towerBays; b++) {
      const y0 = 0.65 + (b / towerBays) * (gantryH - 1.15);
      const y1 = 0.65 + ((b + 1) / towerBays) * (gantryH - 1.15);
      // Front & back X-braces
      for (const sz of [-legOffZ, legOffZ]) {
        gantryGroup.add(
          createStrutBetween(
            new THREE.Vector3(gx - legOffX, y0, sz),
            new THREE.Vector3(gx + legOffX, y1, sz),
            0.02,
            coalIronMat
          )
        );
        gantryGroup.add(
          createStrutBetween(
            new THREE.Vector3(gx + legOffX, y0, sz),
            new THREE.Vector3(gx - legOffX, y1, sz),
            0.02,
            coalIronMat
          )
        );
      }
      // Side X-braces
      for (const sx of [-legOffX, legOffX]) {
        gantryGroup.add(
          createStrutBetween(
            new THREE.Vector3(gx + sx, y0, -legOffZ),
            new THREE.Vector3(gx + sx, y1, legOffZ),
            0.02,
            coalIronMat
          )
        );
      }
    }

    // Molded brass capital & turned LatheGeometry rooftop finial!
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.68), brassMat);
    cap.position.set(gx, gantryH + 0.12, 0);
    gantryGroup.add(cap);
    const finial = createTurnedFinial(brassMat, 0.72);
    finial.position.set(gx, gantryH + 0.2, 0);
    gantryGroup.add(finial);

    // Decorative curved wrought-iron arch knee-brackets supporting the overhead signal bridge
    const inward = gx < 0 ? 1 : -1;
    const knee = createStrutBetween(
      new THREE.Vector3(gx + inward * 0.24, gantryH - 1.25, 0),
      new THREE.Vector3(gx + inward * 1.25, gantryH - 0.24, 0),
      0.045,
      coalIronMat
    );
    gantryGroup.add(knee);
    const kneeRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 16), brassMat);
    kneeRing.position.set(gx + inward * 0.56, gantryH - 0.62, 0);
    gantryGroup.add(kneeRing);
  }

  // Overhead open cross-braced timber-and-iron signal gantry bridge + sculpted snow blanket & icicles!
  const topChord = new THREE.Mesh(new THREE.BoxGeometry(gantrySpan + 0.9, 0.2, 0.54), timberMat);
  topChord.position.set(0, gantryH + 0.02, 0);
  topChord.castShadow = true;
  gantryGroup.add(topChord);

  const botChord = new THREE.Mesh(new THREE.BoxGeometry(gantrySpan + 0.6, 0.18, 0.48), timberMat);
  botChord.position.set(0, gantryH - 0.42, 0);
  botChord.castShadow = true;
  gantryGroup.add(botChord);

  // Brass/iron diagonal Warren truss web along the gantry span
  const spanBays = 10;
  for (let b = 0; b < spanBays; b++) {
    const x0 = -gantrySpan * 0.48 + (b / spanBays) * (gantrySpan * 0.96);
    const x1 = -gantrySpan * 0.48 + ((b + 1) / spanBays) * (gantrySpan * 0.96);
    for (const sz of [-0.22, 0.22]) {
      gantryGroup.add(
        createStrutBetween(
          new THREE.Vector3(x0, b % 2 === 0 ? gantryH - 0.36 : gantryH - 0.04, sz),
          new THREE.Vector3(x1, b % 2 === 0 ? gantryH - 0.04 : gantryH - 0.36, sz),
          0.02,
          brassMat
        )
      );
    }
  }

  // Sculpted pillowy snow drift with hanging icicles along the overhead gantry beam!
  const beamSnow = createDrapedSnowBlanket(
    gantrySpan + 1.0,
    0.66,
    0.09,
    0.16,
    9.4,
    snowTrimMat,
    icicleMat,
    true
  );
  beamSnow.position.set(0, gantryH + 0.16, 0);
  gantryGroup.add(beamSnow);

  // Lush Ruffled Evergreen Boughs, Sculpted Pinecones, Holly Berries, Fairy Lights & Velvet Bows!
  const garlandPineMat = new THREE.MeshStandardMaterial({ color: 0x16523d, roughness: 0.78 });
  const garlandDeepMat = new THREE.MeshStandardMaterial({ color: 0x0f3b2c, roughness: 0.84 });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xc92c34, roughness: 0.25 });
  const fairyMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffbc52,
    emissiveIntensity: 2.8,
  });

  // Draped dark garland cord following the catenary curve
  const cordPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = -gantrySpan / 2 + t * gantrySpan;
    const sag = Math.sin(t * Math.PI) * 0.42;
    cordPts.push(new THREE.Vector3(x, gantryH - 0.36 - sag, 0.26));
  }
  const cordCurve = new THREE.CatmullRomCurve3(cordPts);
  const cordTube = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 36, 0.045, 8, false),
    garlandDeepMat
  );
  gantryGroup.add(cordTube);

  const fairyBulbs: THREE.Mesh[] = [];
  const sprigGeo = new THREE.ConeGeometry(0.11, 0.36, 7);
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = -gantrySpan / 2 + t * gantrySpan;
    const sag = Math.sin(t * Math.PI) * 0.42;
    const y = gantryH - 0.36 - sag;

    // Multi-frond ruffled spruce needle tuft (replaces chunky dodecahedrons!)
    for (let s = 0; s < 4; s++) {
      const sprig = new THREE.Mesh(sprigGeo, s % 2 === 0 ? garlandPineMat : garlandDeepMat);
      const a = (s / 4) * Math.PI * 2 + i * 0.65;
      sprig.position.set(x + Math.cos(a) * 0.08, y - 0.04 + Math.sin(a) * 0.06, 0.28 + (s % 2) * 0.05);
      sprig.rotation.set(0.55 + Math.sin(a) * 0.35, i * 0.4, a + 0.8);
      gantryGroup.add(sprig);
    }

    // Holly berry trio clusters
    if (i % 3 === 1) {
      for (const [bx, by] of [
        [-0.04, 0],
        [0.04, 0.02],
        [0, -0.05],
      ]) {
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), berryMat);
        berry.position.set(x + bx, y - 0.11 + by, 0.46);
        gantryGroup.add(berry);
      }
    }

    // Sculpted hanging pinecones along the boughs
    if (i % 5 === 2) {
      const cone = createPinecone(pineconeMat, 1.1);
      cone.position.set(x, y - 0.16, 0.42);
      cone.rotation.z = (hash2(i, 2.2) - 0.5) * 0.3;
      gantryGroup.add(cone);
    }

    // Twinkling warm glass fairy bulbs
    if (i % 2 === 0 && i > 0 && i < 26) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), fairyMat);
      bulb.position.set(x, y - 0.18, 0.44);
      gantryGroup.add(bulb);
      fairyBulbs.push(bulb);
    }
  }

  // Hang our 4 Sculpted 3D Brand Ornaments (Vercel, Factory, E2E, Omarchy) with Crimson Velvet Bows!
  interface HangingOrnament {
    brand: OrnamentBrand;
    pivot: THREE.Group;
    angleZ: number;
    velZ: number;
    angleX: number;
    velX: number;
    phase: number;
    worldOrigin: THREE.Vector3;
  }

  const ornamentBrands: Array<{ brand: OrnamentBrand; x: number; stringLen: number; scale: number }> = [
    { brand: "vercel", x: -2.4, stringLen: 0.72, scale: 0.94 },
    { brand: "factory", x: -0.82, stringLen: 0.96, scale: 0.98 },
    { brand: "e2e", x: 0.82, stringLen: 0.96, scale: 0.96 },
    { brand: "omarchy", x: 2.4, stringLen: 0.72, scale: 0.94 },
  ];

  const hangingOrnaments: HangingOrnament[] = [];
  const interactiveMeshes: THREE.Object3D[] = [semHitbox];

  ornamentBrands.forEach((cfg, idx) => {
    const t = (cfg.x + gantrySpan / 2) / gantrySpan;
    const anchorY = gantryH - 0.38 - Math.sin(t * Math.PI) * 0.42;

    // Crimson velvet holiday ribbon bow tied right at each ornament's gantry anchor!
    const anchorBow = createVelvetRibbonBow(velvetRedMat, brassMat, 0.95);
    anchorBow.position.set(cfg.x, anchorY + 0.02, 0.42);
    gantryGroup.add(anchorBow);

    const pivot = new THREE.Group();
    pivot.position.set(cfg.x, anchorY, 0.32);

    const orn = createBrandOrnament3D(cfg.brand, {
      scale: cfg.scale,
      withString: true,
      stringLength: cfg.stringLen,
    });
    orn.position.y = -(cfg.stringLen + 0.65) * cfg.scale;
    pivot.add(orn);

    // Generous invisible hitbox around each 3D ornament for smooth raycast clicking
    const hitbox = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 10, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = orn.position.y;
    hitbox.userData.interactiveType = "ornament";
    hitbox.userData.brand = cfg.brand;
    pivot.add(hitbox);
    interactiveMeshes.push(hitbox);

    gantryGroup.add(pivot);
    hangingOrnaments.push({
      brand: cfg.brand,
      pivot,
      angleZ: 0,
      velZ: 0,
      angleX: 0,
      velX: 0,
      phase: idx * 1.4,
      worldOrigin: new THREE.Vector3(2.2 + cfg.x, anchorY + orn.position.y, mainlineZ + 0.32),
    });
  });

  // Dedicated warm gallery light illuminating the 4 gleaming 3D brand ornaments on the gantry
  const gantryLight = new THREE.PointLight(0xffd088, 8.8, 13.5, 1.3);
  gantryLight.position.set(0, 4.9, 2.9);
  gantryGroup.add(gantryLight);
  scene.add(gantryGroup);

  // =========================================================================
  // 9. Organic Ruffled Snow-Laden Alpine Spruce Forests (NO Smooth Cones!)
  // =========================================================================
  const spruceTrunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.94 });
  const sprucePineMat = new THREE.MeshStandardMaterial({
    color: 0x113a2d,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const spruceSnowMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2f6,
    bumpMap: snowDriftBumpTex,
    bumpScale: 0.03,
    roughness: 0.7,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const treeCoords: Array<[number, number, number]> = [
    // Behind signal tower & left ridge
    [-11.5, -2.5, 1.35],
    [-13.8, 1.2, 1.5],
    [-10.4, 5.8, 1.2],
    [-14.5, 6.6, 1.45],
    [-9.2, -5.2, 1.15],
    [-16.2, -5.8, 1.65],
    [-18.5, 2.8, 1.7],
    // Along gorge banks near viaduct
    [-12.5, -14.8, 1.55],
    [-6.4, -15.4, 1.4],
    [-1.2, -16.2, 1.65],
    [5.8, -15.6, 1.5],
    [11.8, -14.8, 1.6],
    [17.2, -14.2, 1.75],
    [-18.8, -14.6, 1.8],
    // Right embankment flanking mainline & siding
    [9.4, -3.4, 1.25],
    [12.4, -5.0, 1.45],
    [15.4, -2.2, 1.6],
    [16.8, 2.8, 1.5],
    [18.2, 6.4, 1.4],
    [14.5, -7.2, 1.3],
    // Distant alpine background treeline
    [-22, -21, 2.1],
    [-14, -23, 2.2],
    [-5, -24, 2.0],
    [4, -23, 2.15],
    [13, -22, 2.05],
    [22, -20, 2.2],
    // Foreground subtle framing trees at outer edges
    [-12.5, 11.4, 1.25],
    [14.8, 11.6, 1.3],
  ];
  treeCoords.forEach(([tx, tz, ts], i) => {
    const spruce = createRuffledSnowSpruce(ts, i + 1, spruceTrunkMat, sprucePineMat, spruceSnowMat);
    const baseLift = tz < -14 ? 0.65 : 0;
    spruce.position.set(tx, baseLift, tz);
    scene.add(spruce);
  });

  // =========================================================================
  // 10. 3D Falling Snowfield & Interactive Golden Sparkle Bursts
  // =========================================================================
  const snowCount = 1400;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  const snowPhases = new Float32Array(snowCount);

  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 58;
    snowPositions[i * 3 + 1] = Math.random() * 24;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 52;
    snowSpeeds[i] = 1.15 + Math.random() * 1.65;
    snowPhases[i] = Math.random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
  const snowTex = createSoftParticleTexture(
    "rgba(255, 255, 255, 0.98)",
    "rgba(220, 240, 248, 0.45)"
  );
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      size: 0.28,
      map: snowTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(snowPoints);

  // Interactive 3D Golden Sparkle Fountain Particles
  interface SparkleParticle {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    maxAge: number;
  }
  const sparkles: SparkleParticle[] = [];
  const sparkleGeo = new THREE.OctahedronGeometry(0.085, 0);
  const sparkleGoldMat = new THREE.MeshBasicMaterial({ color: 0xffe494 });
  const sparkleMintMat = new THREE.MeshBasicMaterial({ color: 0x9effe0 });

  const spawnSparkleBurst = (origin: THREE.Vector3, count = 20) => {
    for (let i = 0; i < count; i++) {
      if (sparkles.length > 90) break;
      const mesh = new THREE.Mesh(
        sparkleGeo,
        i % 3 === 0 ? sparkleMintMat : sparkleGoldMat
      );
      mesh.position.copy(origin);
      scene.add(mesh);
      const theta = Math.random() * Math.PI * 2;
      const up = 1.2 + Math.random() * 2.8;
      const out = 1.0 + Math.random() * 2.4;
      sparkles.push({
        mesh,
        vx: Math.cos(theta) * out,
        vy: up,
        vz: Math.sin(theta) * out,
        age: 0,
        maxAge: 0.9 + Math.random() * 0.65,
      });
    }
  };

  // =========================================================================
  // 11. Interactive State, Camera Presets & Raycasting
  // =========================================================================
  let currentAspect: SignalAspect = "clear";
  let isPaused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let signalBlinkTimer = 0;
  let flurryTimer = 0;
  let trainX = -2.5;
  let trainBoost = 0;
  let mainlineX = -5.5;
  let steamAccumulator = 0;
  let chimneyAccumulator = 0;

  let camAnim: {
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    progress: number;
  } | null = null;

  const stopCameraLerp = () => {
    camAnim = null;
  };
  controls.addEventListener("start", stopCameraLerp);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };

  const updatePointer = (ev: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerMove = (ev: PointerEvent) => {
    updatePointer(ev);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    renderer.domElement.style.cursor = hits.length > 0 ? "pointer" : "grab";
  };

  const onPointerDown = (ev: PointerEvent) => {
    pointerDownPos = { x: ev.clientX, y: ev.clientY };
  };

  const onPointerUp = (ev: PointerEvent) => {
    const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
    if (dist > 6) return;

    updatePointer(ev);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    if (hits.length === 0) return;

    const hitObj = hits[0].object;
    if (hitObj.userData.interactiveType === "semaphore") {
      currentAspect = currentAspect === "clear" ? "caution" : "clear";
      callbacks.onSemaphoreToggle(currentAspect);
      callbacks.onStatusPulse(
        currentAspect === "clear"
          ? "Semaphore swung to Emerald Clear · Mainline open"
          : "Semaphore set to Amber Caution · Siding watch"
      );
      spawnSparkleBurst(new THREE.Vector3(-1.65, 5.2, 4.35), 14);
    } else if (hitObj.userData.interactiveType === "ornament") {
      const brand = hitObj.userData.brand as OrnamentBrand;
      const target = hangingOrnaments.find((o) => o.brand === brand);
      if (target) {
        target.velZ += (Math.random() > 0.5 ? 1 : -1) * 5.2;
        target.velX += 2.6;
        spawnSparkleBurst(target.worldOrigin, 22);
      }
      callbacks.onOrnamentClick(brand);
    }
  };

  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointerup", onPointerUp);

  // =========================================================================
  // 12. Resize Handling & Animation Loop
  // =========================================================================
  const handleResize = () => {
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 320);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  };
  const ro = new ResizeObserver(handleResize);
  ro.observe(container);

  let rafId = 0;
  let lastNow = performance.now();
  let elapsed = 0;

  const animate = (now: number) => {
    rafId = window.requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;

    if (camAnim) {
      camAnim.progress = Math.min(1, camAnim.progress + dt * 1.45);
      const ease = 1 - Math.pow(1 - camAnim.progress, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (camAnim.progress >= 1) camAnim = null;
    }

    if (!isPaused) {
      elapsed += dt;
      auroraUniforms.uTime.value = elapsed;

      // 1. Move Night Shift Express along the stone viaduct
      const expressSpeed = 3.2 + trainBoost * 5.2;
      trainX += expressSpeed * dt;
      if (trainX > 34) trainX = -24;
      trainGroup.position.x = trainX;
      trainBoost = Math.max(0, trainBoost - dt * 0.72);
      headlampSpot.intensity = 14 + trainBoost * 12;
      beamConeMat.uniforms.uOpacity.value = 0.36 + trainBoost * 0.24;

      // Spawn rising steam puffs from viaduct locomotive flared smokestack
      steamAccumulator += dt * (1 + trainBoost * 1.8);
      if (steamAccumulator > 0.24) {
        steamAccumulator = 0;
        spawnSteamPuff(
          trainX + 1.36,
          viaductY + 2.95,
          viaductZ,
          -1.4 - Math.random() * 0.8,
          1.25 + Math.random() * 0.55,
          trainBoost > 0.2
        );
      }

      // Spawn cozy stove smoke from Signal Tower terracotta chimney pots
      chimneyAccumulator += dt;
      if (chimneyAccumulator > 0.55) {
        chimneyAccumulator = 0;
        spawnSteamPuff(
          -5.8 - 1.26,
          9.15,
          2.2 - 0.78,
          0.35 + Math.random() * 0.25,
          0.95 + Math.random() * 0.35,
          false
        );
      }

      // 2. Move Emerald Mainline Shuttle (214 Merged PRs metaphor)
      mainlineX += 2.35 * dt;
      if (mainlineX > 25) mainlineX = -22;
      mainlineCarGroup.position.x = mainlineX;

      // 3. Smooth Semaphore arm + counterweight swing & Emerald / Amber / Festive Blink lighting
      signalBlinkTimer = Math.max(0, signalBlinkTimer - dt);
      const targetBladeAngle =
        signalBlinkTimer > 0
          ? 0.54 + Math.sin(elapsed * 12) * 0.12
          : currentAspect === "clear"
          ? 0.62
          : 0.02;
      bladePivot.rotation.z += (targetBladeAngle - bladePivot.rotation.z) * Math.min(1, dt * 8);
      counterPivot.rotation.z = -bladePivot.rotation.z * 0.85 + 0.18;

      const blinking = signalBlinkTimer > 0;
      const blinkToggle = blinking ? Math.sin(elapsed * 14) > 0 : false;
      const emeraldOn = blinking ? blinkToggle : currentAspect === "clear";
      const amberOn = blinking ? !blinkToggle : currentAspect === "caution";
      const pulse = 0.88 + 0.12 * Math.sin(elapsed * 2.8);

      emeraldLensMat.emissiveIntensity = emeraldOn ? 2.9 * pulse : 0.18;
      amberLensMat.emissiveIntensity = amberOn ? 2.9 * pulse : 0.2;
      semLight.color.setHex(emeraldOn ? 0x38f2aa : 0xffad42);
      semLight.intensity = (blinking ? 10.5 : 7.5) * pulse;
      semConeMat.uniforms.uColor.value.setHex(emeraldOn ? 0x38f2aa : 0xffad42);
      semConeMat.uniforms.uOpacity.value = (blinking ? 0.48 : 0.32) * pulse;

      // 4. Gently sway & spring-damp the 4 sculpted 3D brand ornaments on the spruce gantry
      for (const item of hangingOrnaments) {
        const windTargetZ = Math.sin(elapsed * 1.15 + item.phase) * (0.045 + flurryTimer * 0.03);
        const springK = 22;
        const damping = 3.2;
        item.velZ += (-(item.angleZ - windTargetZ) * springK - item.velZ * damping) * dt;
        item.angleZ += item.velZ * dt;
        item.velX += (-item.angleX * springK - item.velX * damping) * dt;
        item.angleX += item.velX * dt;

        item.pivot.rotation.z = item.angleZ;
        item.pivot.rotation.x = item.angleX;
        item.pivot.rotation.y = Math.sin(elapsed * 0.75 + item.phase) * 0.24;
      }

      // 5. Twinkle gantry fairy bulbs gently
      fairyBulbs.forEach((b, idx) => {
        const s = 0.88 + 0.22 * Math.sin(elapsed * 3.1 + idx * 0.8);
        b.scale.setScalar(s);
      });

      // 6. Update 3D Snowfall + Snow Flurry gust
      flurryTimer = Math.max(0, flurryTimer - dt);
      const windX = 0.65 + flurryTimer * 2.6;
      const fallMult = 1 + flurryTimer * 0.9;
      const arr = snowGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < snowCount; i++) {
        arr[i * 3] += (windX + Math.sin(elapsed * 0.9 + snowPhases[i]) * 0.55) * dt;
        arr[i * 3 + 1] -= snowSpeeds[i] * fallMult * dt;
        arr[i * 3 + 2] += Math.cos(elapsed * 0.7 + snowPhases[i]) * 0.35 * dt;

        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 23 + Math.random() * 2;
          arr[i * 3] = (Math.random() - 0.5) * 58;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 52;
        }
        if (arr[i * 3] > 29) arr[i * 3] -= 58;
      }
      snowGeo.attributes.position.needsUpdate = true;

      // 7. Update rising steam puffs
      for (let i = steamPuffs.length - 1; i >= 0; i--) {
        const p = steamPuffs[i];
        p.age += dt;
        if (p.age >= p.maxAge) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          steamPuffs.splice(i, 1);
          continue;
        }
        const frac = p.age / p.maxAge;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(0.55 + frac * 1.85);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - frac) * 0.52;
      }

      // 8. Update golden sparkle fountain particles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.age += dt;
        if (sp.age >= sp.maxAge) {
          scene.remove(sp.mesh);
          sparkles.splice(i, 1);
          continue;
        }
        const frac = sp.age / sp.maxAge;
        sp.vy -= 4.2 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.mesh.rotation.y += 5 * dt;
        sp.mesh.scale.setScalar(1 - frac * 0.85);
      }
    }

    controls.update();
    composer.render();
  };

  rafId = window.requestAnimationFrame(animate);

  return {
    setCameraPreset(preset: CameraPreset) {
      const cfg = CAMERA_PRESETS[preset];
      camAnim = {
        startPos: camera.position.clone(),
        endPos: new THREE.Vector3(...cfg.pos),
        startTarget: controls.target.clone(),
        endTarget: new THREE.Vector3(...cfg.target),
        progress: 0,
      };
    },
    setSignalAspect(next: SignalAspect) {
      currentAspect = next;
    },
    dispatchExpress() {
      isPaused = false;
      trainX = -14.5;
      trainBoost = 1.65;
      signalBlinkTimer = 2.6;
      for (let i = 0; i < 6; i++) {
        spawnSteamPuff(
          trainX + 1.36 - i * 0.5,
          viaductY + 2.95 + i * 0.15,
          viaductZ,
          -1.8 - Math.random(),
          1.7 + Math.random() * 0.6,
          true
        );
      }
      spawnSparkleBurst(new THREE.Vector3(-1.65, 5.4, 4.2), 18);
    },
    triggerSnowFlurry() {
      isPaused = false;
      flurryTimer = 3.4;
      for (const item of hangingOrnaments) {
        item.velZ += (Math.random() > 0.5 ? 1 : -1) * 3.8;
      }
      spawnSparkleBurst(new THREE.Vector3(2.2, 4.9, mainlineZ + 0.4), 26);
    },
    setPaused(paused: boolean) {
      isPaused = paused;
    },
    dispose() {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener("start", stopCameraLerp);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
