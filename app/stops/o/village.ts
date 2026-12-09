import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { OrnamentBrand } from "../../components/BrandOrnaments";
import {
  createBrandOrnament3D,
  createFactoryTreeTopper3D,
} from "../../components/three-ornaments";
import {
  CAMERA_PRESETS,
  ROUTES,
  TIMINGS,
  routeIndexById,
  type CameraPresetId,
  type RouteStop,
  type SwitchId,
} from "./routes";
import { createVillageTextures, type VillageTextures } from "./textures";
import {
  createAlpineMountainMesh,
  createBeadedGoldGarland,
  createBeveledBoxGeometry,
  createCrystalIcicleMaterial,
  createCrystalIcicleRow,
  createFlockedSnowMantleGeometry,
  createGumdrop,
  createOrganicSnowPine,
  createPeppermintDisc,
  createPillowySnowRoof,
  createPipedFrostingSwirl,
  createPipedIcingScallop,
  createRiverStoneChimney,
  createSatinRibbonBow,
  createScallopedBoughGeometry,
  createScrolledIronBracket,
  createSculptedPinecone,
  createSculptedWrappedGift,
  createSculptedWreath,
  createSpokedRailwayWheel,
  createTurnedPeppermintColumn,
  createVictorianLamppost,
  createVictorianLanternHead,
} from "./sculpted";

export interface ScreenMarker {
  id: SwitchId;
  code: "A" | "B" | "C";
  x: number;
  y: number;
  visible: boolean;
}

export interface VillageCallbacks {
  onMarkers?: (markers: ScreenMarker[]) => void;
  onContextLost?: () => void;
  onCameraPresetChange?: (preset: CameraPresetId | null) => void;
  onLandmarkClick?: (id: SwitchId) => void;
  onOrnamentClick?: (brand: OrnamentBrand, source: "tree" | "archway" | "topper") => void;
}

export interface VillageSceneHandle {
  setSwitch: (id: SwitchId) => void;
  setDelivered: (delivered: readonly boolean[]) => void;
  startTrip: (id: SwitchId, willDeliver: boolean) => void;
  cancelTrip: () => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  setReducedMotion: (reduced: boolean) => void;
  setActiveConsignmentColor: (accentHex: string) => void;
  triggerSnowFlurry: () => void;
  triggerLandmarkEffect: (id: SwitchId) => void;
  triggerOrnamentSpotlight: (brand: OrnamentBrand) => void;
  dispose: () => void;
}

interface LandmarkVisuals {
  id: SwitchId;
  group: THREE.Group;
  windowMats: THREE.MeshStandardMaterial[];
  porchLight: THREE.PointLight;
  porchLanternMat: THREE.MeshStandardMaterial;
  deliveredParcel: THREE.Group;
  chimneyTop?: THREE.Vector3;
  belfryPos?: THREE.Vector3;
  clockHourHands?: THREE.Object3D[];
  clockMinuteHands?: THREE.Object3D[];
  baseIntensity: number;
  pulseTimer: number;
  baseY: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  age: number;
  life: number;
  driftX: number;
  driftZ: number;
  scale0: number;
  active: boolean;
}

interface SparkleParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  life: number;
  active: boolean;
}

interface SwayItem {
  object: THREE.Object3D;
  brand?: OrnamentBrand;
  source?: "tree" | "archway" | "topper";
  phase: number;
  amp: number;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
  spinBoost: number;
}

interface FairyBulb {
  mat: THREE.MeshStandardMaterial;
  phase: number;
  baseIntensity: number;
}

interface TripState {
  routeIndex: number;
  willDeliver: boolean;
  startTime: number;
  sparkleFired: boolean;
  parcelDeliveredVisual: boolean;
}

type InteractiveTag =
  | { kind: "landmark"; id: SwitchId }
  | { kind: "ornament"; brand: OrnamentBrand; source: "tree" | "archway" | "topper"; swayIdx: number }
  | { kind: "tree" };

const BRAND_ORDER: readonly OrnamentBrand[] = ["vercel", "factory", "e2e", "omarchy"];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function tagInteractive(obj: THREE.Object3D, tag: InteractiveTag): void {
  obj.traverse((child) => {
    child.userData.interactive = tag;
  });
}

function groundY(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const edgeMask = clamp01((10.15 - r) / 1.35);

  const hillBase =
    (Math.sin(x * 0.42 + 0.6) * Math.cos(z * 0.38 - 0.3) * 0.16 +
      Math.sin((x + z) * 0.28) * 0.12 +
      Math.max(0, -z - 3.6) * 0.08 +
      Math.max(0, r - 6.8) * 0.14) *
    edgeMask;

  const flatZones: Array<[number, number, number]> = [
    [0, -1.35, 2.75],
    [0, 5.6, 2.75],
    [0, 2.8, 2.2],
    [-5.85, -0.35, 2.5],
    [3.95, -4.45, 2.4],
    [5.85, 0.75, 2.5],
    [-3.95, -4.35, 2.1],
    [-2.5, 1.3, 1.8],
    [2.3, -1.0, 2.0],
    [2.7, 1.5, 1.8],
  ];

  let flatFactor = 1;
  for (const [fx, fz, rad] of flatZones) {
    const d = Math.hypot(x - fx, z - fz);
    if (d < rad + 1.1) {
      const k = clamp01((d - rad * 0.55) / (rad * 0.45 + 1.1));
      flatFactor = Math.min(flatFactor, k * k * (3 - 2 * k));
    }
  }

  return 0.12 * edgeMask + Math.max(0, hillBase) * flatFactor;
}

const createWrappedGift = createSculptedWrappedGift;
const createSnowFlockedPine = createOrganicSnowPine;
const createWreath = createSculptedWreath;

function createCandyCane(height: number, peppermintMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, height * 0.74, 0),
    new THREE.Vector3(0.06 * height, height * 0.95, 0),
    new THREE.Vector3(0.22 * height, height * 0.96, 0),
    new THREE.Vector3(0.28 * height, height * 0.82, 0),
  ]);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 18, height * 0.055, 8, false),
    peppermintMat
  );
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

export function mountVillageScene(
  container: HTMLElement,
  callbacks: VillageCallbacks = {}
): VillageSceneHandle {
  const textures: VillageTextures = createVillageTextures();

  // Renderer — Crisp, balanced twilight exposure
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050e17);
  scene.fog = new THREE.FogExp2(0x071420, 0.0135);

  // Subtle environment reflections so brass, obsidian glass, and custom ornaments gleam
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.34;
  pmrem.dispose();

  // Camera + OrbitControls
  const initPreset = CAMERA_PRESETS[0];
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.15, 160);
  camera.position.set(...initPreset.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...initPreset.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = true;
  controls.panSpeed = 0.65;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 3.1;
  controls.maxDistance = 28.0;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI * 0.465;
  controls.update();

  // Subtle, crisp UnrealBloomPass — threshold 1.06 keeps snow crisp while fairy lights & topper glow!
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1024, 640), 0.21, 0.36, 1.06);
  composer.addPass(bloomPass);
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Shared PBR Materials (rich twilight contrast, never washed out!)
  const gingerbreadMat = new THREE.MeshStandardMaterial({
    map: textures.gingerbreadMap,
    bumpMap: textures.gingerbreadBump,
    bumpScale: 0.055,
    roughness: 0.82,
    metalness: 0.02,
  });
  const gingerbreadDarkMat = new THREE.MeshStandardMaterial({
    map: textures.gingerbreadMap,
    bumpMap: textures.gingerbreadBump,
    bumpScale: 0.06,
    color: 0xb88968,
    roughness: 0.86,
  });
  const gingerbreadRoofMat = new THREE.MeshStandardMaterial({
    map: textures.gingerbreadRoofMap,
    bumpMap: textures.gingerbreadBump,
    bumpScale: 0.045,
    roughness: 0.78,
  });
  const icingMat = new THREE.MeshStandardMaterial({
    map: textures.icingMap,
    bumpMap: textures.icingBump,
    bumpScale: 0.035,
    color: 0xe8d9c0,
    roughness: 0.62,
    metalness: 0.02,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    map: textures.snowMap,
    bumpMap: textures.snowBump,
    bumpScale: 0.045,
    color: 0xc2d5e8,
    roughness: 0.74,
    metalness: 0.03,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    map: textures.walnutMap,
    bumpMap: textures.walnutBump,
    bumpScale: 0.04,
    roughness: 0.5,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdca84c,
    roughness: 0.24,
    metalness: 0.88,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1a2428,
    roughness: 0.45,
    metalness: 0.72,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xb6c5d4,
    roughness: 0.26,
    metalness: 0.9,
  });
  const peppermintMat = new THREE.MeshStandardMaterial({
    map: textures.peppermintMap,
    roughness: 0.32,
    metalness: 0.05,
  });
  const timberLogMat = new THREE.MeshStandardMaterial({
    map: textures.timberLogMap,
    bumpMap: textures.timberLogBump,
    bumpScale: 0.07,
    roughness: 0.82,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2112,
    roughness: 0.84,
  });

  // =========================================================================
  // LIGHTING — Rich Midnight-Alpine Moonlight + Cozy Warm Hearth Pools
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x6e9ed0, 0x221610, 0.44);
  scene.add(hemiLight);

  const moonKey = new THREE.DirectionalLight(0xb8d4f5, 0.92);
  moonKey.position.set(-10.5, 16.5, 11.5);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(2048, 2048);
  moonKey.shadow.camera.near = 2;
  moonKey.shadow.camera.far = 46;
  const sc = 13.2;
  moonKey.shadow.camera.left = -sc;
  moonKey.shadow.camera.right = sc;
  moonKey.shadow.camera.top = sc;
  moonKey.shadow.camera.bottom = -sc;
  moonKey.shadow.bias = -0.0005;
  moonKey.shadow.normalBias = 0.025;
  scene.add(moonKey);

  const warmRim = new THREE.DirectionalLight(0xffaa5c, 0.46);
  warmRim.position.set(11.0, 8.2, -9.5);
  scene.add(warmRim);

  const plazaWarmLight = new THREE.PointLight(0xffa44c, 1.95, 14, 1.6);
  plazaWarmLight.position.set(0.0, 3.4, 1.1);
  scene.add(plazaWarmLight);

  // Subtle focused sparkle light directly illuminating the 4 front hero ornaments on the Grand Tree
  const ornamentFrontFill = new THREE.PointLight(0xffe1b5, 1.35, 6.8, 1.5);
  ornamentFrontFill.position.set(0.0, 3.1, 2.0);
  scene.add(ornamentFrontFill);

  // =========================================================================
  // NIGHT SKY DOME, ALPINE HORIZON PEAKS & DANCING AURORA BOREALIS
  // =========================================================================
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(84, 40, 24),
    new THREE.MeshBasicMaterial({ map: textures.skyDomeMap, side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  const icicleMat = createCrystalIcicleMaterial();

  const mountainGroup = new THREE.Group();
  const peakCount = 20;
  for (let i = 0; i < peakCount; i++) {
    const angle = (i / peakCount) * Math.PI * 2 + 0.12;
    const dist = 34 + ((i * 7) % 11);
    const isNorthBackdrop = Math.sin(angle) < -0.35;
    const radius = 9.2 + ((i * 5) % 5) * 1.45;
    // Multi-ridge sculpted fBm alpine peaks — slightly lower on north horizon so aurora shines above!
    const height = (isNorthBackdrop ? 7.4 : 9.8) + ((i * 11) % 6) * 1.15;

    const peak = createAlpineMountainMesh(radius, height, i * 1.73 + 2.1);
    peak.position.set(Math.cos(angle) * dist, -4.4, Math.sin(angle) * dist);
    peak.rotation.y = i * 1.15;
    mountainGroup.add(peak);
  }
  scene.add(mountainGroup);

  // Shimmering Northern Aurora Borealis Ribbons clearly visible behind the village skyline!
  interface AuroraRibbon {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseZ: Float32Array;
    baseY: Float32Array;
    phase: number;
  }
  const auroraRibbons: AuroraRibbon[] = [];
  const auroraConfigs = [
    { z: -28, y: 10.2, width: 44, height: 5.8, colorA: 0x36e0b8, colorB: 0x7af5c4, phase: 0.0 },
    { z: -33, y: 12.8, width: 52, height: 6.8, colorA: 0x4bc2e8, colorB: 0xf7cf74, phase: 2.1 },
  ];
  for (const cfg of auroraConfigs) {
    const geo = new THREE.PlaneGeometry(cfg.width, cfg.height, 44, 6);
    const pos = geo.attributes.position;
    const baseZ = new Float32Array(pos.count);
    const baseY = new Float32Array(pos.count);
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(cfg.colorA);
    const cB = new THREE.Color(cfg.colorB);
    const cMix = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const nx = (px + cfg.width * 0.5) / cfg.width;
      const ny = (py + cfg.height * 0.5) / cfg.height;
      const curveZ = Math.pow(nx - 0.5, 2) * 15;
      pos.setZ(i, curveZ);
      baseZ[i] = curveZ;
      baseY[i] = py;

      const edgeFade = Math.sin(nx * Math.PI) * Math.sin(ny * Math.PI);
      cMix.lerpColors(cA, cB, ny * 0.55);
      colors[i * 3] = cMix.r * edgeFade;
      colors[i * 3 + 1] = cMix.g * edgeFade;
      colors[i * 3 + 2] = cMix.b * edgeFade;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.20,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, cfg.y, cfg.z);
    scene.add(mesh);
    auroraRibbons.push({ mesh, mat, baseZ, baseY, phase: cfg.phase });
  }

  // =========================================================================
  // DIORAMA TURNTABLE ROOT (lets Shake Snowglobe do a subtle joyful wobble!)
  // =========================================================================
  const dioramaRoot = new THREE.Group();
  scene.add(dioramaRoot);

  // Heirloom Walnut & Antique Brass Turntable Plinth
  const plinthGroup = new THREE.Group();
  const plinthBody = new THREE.Mesh(
    new THREE.CylinderGeometry(10.45, 10.75, 0.96, 72),
    walnutMat
  );
  plinthBody.position.y = -0.44;
  plinthBody.receiveShadow = true;
  plinthGroup.add(plinthBody);

  const plinthFoot = new THREE.Mesh(
    new THREE.CylinderGeometry(10.95, 11.22, 0.34, 72),
    walnutMat
  );
  plinthFoot.position.y = -1.06;
  plinthGroup.add(plinthFoot);

  const upperBrassRing = new THREE.Mesh(
    new THREE.TorusGeometry(10.47, 0.085, 16, 96),
    brassMat
  );
  upperBrassRing.rotation.x = Math.PI / 2;
  upperBrassRing.position.y = 0.05;
  plinthGroup.add(upperBrassRing);

  const lowerBrassRing = new THREE.Mesh(
    new THREE.TorusGeometry(10.96, 0.068, 14, 96),
    brassMat
  );
  lowerBrassRing.rotation.x = Math.PI / 2;
  lowerBrassRing.position.y = -0.89;
  plinthGroup.add(lowerBrassRing);

  const studGeo = new THREE.SphereGeometry(0.11, 10, 8);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const stud = new THREE.Mesh(studGeo, brassMat);
    stud.position.set(Math.cos(a) * 10.62, -0.42, Math.sin(a) * 10.62);
    stud.scale.set(1, 0.85, 1);
    plinthGroup.add(stud);
  }
  dioramaRoot.add(plinthGroup);

  // Sculpted radial snow plateau
  const radialSegs = 72;
  const ringSegs = 28;
  const snowVerts: number[] = [];
  const snowUvs: number[] = [];
  const snowIndices: number[] = [];
  snowVerts.push(0, groundY(0, 0), 0);
  snowUvs.push(0.5, 0.5);

  for (let ring = 1; ring <= ringSegs; ring++) {
    const frac = ring / ringSegs;
    const rad = frac * 10.35;
    for (let seg = 0; seg < radialSegs; seg++) {
      const a = (seg / radialSegs) * Math.PI * 2;
      const vx = Math.cos(a) * rad;
      const vz = Math.sin(a) * rad;
      const vy = groundY(vx, vz);
      snowVerts.push(vx, vy, vz);
      snowUvs.push(0.5 + vx / 21, 0.5 + vz / 21);
    }
  }
  for (let seg = 0; seg < radialSegs; seg++) {
    const next = (seg + 1) % radialSegs;
    snowIndices.push(0, 1 + next, 1 + seg);
  }
  for (let ring = 1; ring < ringSegs; ring++) {
    const rowA = 1 + (ring - 1) * radialSegs;
    const rowB = 1 + ring * radialSegs;
    for (let seg = 0; seg < radialSegs; seg++) {
      const next = (seg + 1) % radialSegs;
      snowIndices.push(rowA + seg, rowA + next, rowB + next);
      snowIndices.push(rowA + seg, rowB + next, rowB + seg);
    }
  }
  const sculptedSnowGeo = new THREE.BufferGeometry();
  sculptedSnowGeo.setAttribute("position", new THREE.Float32BufferAttribute(snowVerts, 3));
  sculptedSnowGeo.setAttribute("uv", new THREE.Float32BufferAttribute(snowUvs, 2));
  sculptedSnowGeo.setIndex(snowIndices);
  sculptedSnowGeo.computeVertexNormals();

  const snowPlateau = new THREE.Mesh(sculptedSnowGeo, snowMat);
  snowPlateau.receiveShadow = true;
  dioramaRoot.add(snowPlateau);

  // Raised circular cobblestone & frosted-icing central plaza around the Grand Tree
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.58, 2.75, 0.14, 48),
    new THREE.MeshStandardMaterial({
      map: textures.plazaStoneMap,
      roughness: 0.72,
      metalness: 0.05,
    })
  );
  plazaBase.position.set(0, 0.12, -1.35);
  plazaBase.receiveShadow = true;
  dioramaRoot.add(plazaBase);

  const plazaCurb = new THREE.Mesh(new THREE.TorusGeometry(2.64, 0.09, 10, 48), icingMat);
  plazaCurb.rotation.x = Math.PI / 2;
  plazaCurb.position.set(0, 0.18, -1.35);
  plazaCurb.receiveShadow = true;
  dioramaRoot.add(plazaCurb);

  // Frozen Village Millpond on Back-Left (-3.95, -4.35) + Cheerful Snowman
  const pondGroup = new THREE.Group();
  pondGroup.position.set(-3.95, 0.145, -4.35);
  const iceSurface = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 32),
    new THREE.MeshStandardMaterial({
      color: 0x225a70,
      roughness: 0.08,
      metalness: 0.34,
      emissive: 0x0a222e,
      emissiveIntensity: 0.25,
    })
  );
  iceSurface.rotation.x = -Math.PI / 2;
  iceSurface.scale.set(1.18, 0.85, 1);
  iceSurface.receiveShadow = true;
  pondGroup.add(iceSurface);

  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rx = Math.cos(a) * 2.02;
    const rz = Math.sin(a) * 1.48;
    const drift = new THREE.Mesh(
      new THREE.SphereGeometry(0.24 + (i % 3) * 0.08, 10, 8),
      snowMat
    );
    drift.position.set(rx, 0.03, rz);
    drift.scale.set(1.4, 0.55, 1.15);
    drift.receiveShadow = true;
    pondGroup.add(drift);
  }

  const snowman = new THREE.Group();
  snowman.position.set(1.55, 0.04, 1.05);
  const sm1 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), snowMat);
  sm1.scale.set(1.06, 0.92, 1.04);
  sm1.position.y = 0.21;
  const sm2 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), snowMat);
  sm2.scale.set(1.03, 0.95, 1.0);
  sm2.position.y = 0.52;
  const sm3 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), snowMat);
  sm3.position.y = 0.78;
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xc22a38, roughness: 0.72 });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.038, 10, 20), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.65;
  const scarfTail = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.08, 0.65, 0.10),
        new THREE.Vector3(0.14, 0.55, 0.16),
        new THREE.Vector3(0.19, 0.44, 0.15),
      ]),
      10,
      0.026,
      7,
      false
    ),
    scarfMat
  );
  const nose = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0.14),
        new THREE.Vector2(0.015, 0.09),
        new THREE.Vector2(0.028, 0.03),
        new THREE.Vector2(0.032, 0.0),
      ],
      10
    ),
    new THREE.MeshStandardMaterial({ color: 0xf27d28, roughness: 0.48 })
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.78, 0.12);
  // Coal eyes & buttons
  const coalGeo = new THREE.SphereGeometry(0.018, 8, 6);
  for (const [cx, cy, cz] of [
    [-0.048, 0.82, 0.12],
    [0.048, 0.82, 0.12],
    [0, 0.58, 0.185],
    [0, 0.50, 0.19],
    [0, 0.42, 0.175],
  ]) {
    const coal = new THREE.Mesh(coalGeo, ironMat);
    coal.position.set(cx, cy, cz);
    snowman.add(coal);
  }
  // Curved LatheGeometry top hat with crimson ribbon band
  const hatPts = [
    new THREE.Vector2(0.19, 0.0),
    new THREE.Vector2(0.18, 0.025),
    new THREE.Vector2(0.11, 0.03),
    new THREE.Vector2(0.105, 0.12),
    new THREE.Vector2(0.122, 0.21),
    new THREE.Vector2(0.001, 0.215),
  ];
  const topHat = new THREE.Mesh(new THREE.LatheGeometry(hatPts, 16), ironMat);
  topHat.position.set(0.01, 0.88, -0.01);
  topHat.rotation.z = -0.10;
  const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.018, 8, 16), scarfMat);
  hatBand.rotation.x = Math.PI / 2;
  hatBand.position.set(0.01, 0.925, -0.01);
  hatBand.rotation.z = -0.10;
  // Twig arms
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.16, 0.56, 0),
          new THREE.Vector3(s * 0.30, 0.62, 0.05),
          new THREE.Vector3(s * 0.39, 0.70, 0.06),
        ]),
        8,
        0.014,
        6,
        false
      ),
      darkWoodMat
    );
    snowman.add(arm);
  }
  snowman.add(sm1, sm2, sm3, scarf, scarfTail, nose, topHat, hatBand);
  snowman.rotation.y = 0.45;
  pondGroup.add(snowman);
  dioramaRoot.add(pondGroup);

  // =========================================================================
  // CURVED RAILWAY TRACKS, SWITCH LANTERN & SLEEK DEPOT PLATFORM
  // =========================================================================
  const trackCurves: THREE.CatmullRomCurve3[] = ROUTES.map(
    (route) =>
      new THREE.CatmullRomCurve3(
        route.trackPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        false,
        "catmullrom",
        0.45
      )
  );

  const trackGroup = new THREE.Group();
  const railGaugeHalf = 0.25;
  const sleeperGeo = new THREE.BoxGeometry(0.76, 0.055, 0.13);
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x2e3740, roughness: 0.95 });

  trackCurves.forEach((curve, branchIdx) => {
    const samples = 56;
    const pts = curve.getPoints(samples);
    const leftRailPts: THREE.Vector3[] = [];
    const rightRailPts: THREE.Vector3[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const p = pts[i];
      const tan = curve.getTangent(u).normalize();
      const side = new THREE.Vector3().crossVectors(tan, up).normalize();
      leftRailPts.push(p.clone().addScaledVector(side, -railGaugeHalf).setY(p.y + 0.055));
      rightRailPts.push(p.clone().addScaledVector(side, railGaugeHalf).setY(p.y + 0.055));
    }

    const startSlice = branchIdx === 0 ? 0 : 18;
    const leftCurve = new THREE.CatmullRomCurve3(leftRailPts.slice(startSlice));
    const rightCurve = new THREE.CatmullRomCurve3(rightRailPts.slice(startSlice));
    const centerSub = new THREE.CatmullRomCurve3(pts.slice(startSlice));

    const ballast = new THREE.Mesh(
      new THREE.TubeGeometry(centerSub, 44, 0.44, 6, false),
      ballastMat
    );
    ballast.scale.set(1, 0.16, 1);
    ballast.position.y = 0.11;
    ballast.receiveShadow = true;
    trackGroup.add(ballast);

    const railL = new THREE.Mesh(new THREE.TubeGeometry(leftCurve, 56, 0.026, 7, false), steelMat);
    const railR = new THREE.Mesh(new THREE.TubeGeometry(rightCurve, 56, 0.026, 7, false), steelMat);
    railL.castShadow = true;
    railR.castShadow = true;
    trackGroup.add(railL, railR);

    const len = curve.getLength();
    const tieCount = Math.floor(len / 0.34);
    for (let t = 0; t <= tieCount; t++) {
      const u = t / tieCount;
      const p = curve.getPointAt(u);
      if (branchIdx > 0 && p.z > 2.92) continue;
      const tan = curve.getTangentAt(u);
      const sleeper = new THREE.Mesh(sleeperGeo, darkWoodMat);
      sleeper.position.set(p.x, p.y + 0.02, p.z);
      sleeper.rotation.y = Math.atan2(tan.x, tan.z);
      sleeper.receiveShadow = true;
      trackGroup.add(sleeper);
    }

    const endPt = curve.getPointAt(1);
    const endTan = curve.getTangentAt(1);
    const bumper = new THREE.Group();
    bumper.position.set(endPt.x, endPt.y, endPt.z);
    bumper.rotation.y = Math.atan2(endTan.x, endTan.z);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.12), darkWoodMat);
    bar.position.set(0, 0.24, 0.14);
    const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), brassMat);
    capL.rotation.x = Math.PI / 2;
    capL.position.set(-0.24, 0.24, 0.08);
    const capR = capL.clone();
    capR.position.x = 0.24;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.1), darkWoodMat);
    postL.position.set(-0.28, 0.16, 0.16);
    const postR = postL.clone();
    postR.position.x = 0.28;
    bumper.add(bar, capL, capR, postL, postR);
    trackGroup.add(bumper);
  });
  dioramaRoot.add(trackGroup);

  // Brass Junction Switch Stand + Glowing Signal Lantern
  const switchStand = new THREE.Group();
  switchStand.position.set(0.84, 0.14, 2.82);
  const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.92, 10), ironMat);
  standPost.position.y = 0.46;
  standPost.castShadow = true;
  switchStand.add(standPost);

  const switchLeverPivot = new THREE.Group();
  switchLeverPivot.position.y = 0.36;
  const leverArm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), brassMat);
  leverArm.position.y = 0.24;
  const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), brassMat);
  leverKnob.position.y = 0.52;
  switchLeverPivot.add(leverArm, leverKnob);
  switchStand.add(switchLeverPivot);

  const switchLampMat = new THREE.MeshStandardMaterial({
    color: 0xffd57a,
    emissive: 0xff9b42,
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });
  const switchLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), switchLampMat);
  switchLantern.position.y = 1.02;
  const switchCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), brassMat);
  switchCap.position.y = 1.22;
  switchStand.add(switchLantern, switchCap);
  dioramaRoot.add(switchStand);

  // Cozy Gingerbread Depot Boarding Platform — beveled timber deck, turned posts & pillowy snow canopy
  const depotGroup = new THREE.Group();
  depotGroup.position.set(-2.15, 0.12, 6.75);
  const deck = new THREE.Mesh(createBeveledBoxGeometry(1.28, 0.20, 2.28, 0.038), gingerbreadDarkMat);
  deck.position.y = 0.10;
  deck.castShadow = true;
  deck.receiveShadow = true;
  depotGroup.add(deck);

  const deckTrim = new THREE.Mesh(createBeveledBoxGeometry(1.34, 0.06, 2.34, 0.02), icingMat);
  deckTrim.position.y = 0.21;
  depotGroup.add(deckTrim);

  const depotPostPts = [
    new THREE.Vector2(0.075, 0),
    new THREE.Vector2(0.065, 0.12),
    new THREE.Vector2(0.048, 0.24),
    new THREE.Vector2(0.045, 1.12),
    new THREE.Vector2(0.068, 1.24),
    new THREE.Vector2(0.072, 1.32),
  ];
  const depotPostGeo = new THREE.LatheGeometry(depotPostPts, 10);
  for (const [px, pz] of [
    [-0.44, -0.82],
    [0.42, -0.82],
    [-0.44, 0.82],
    [0.42, 0.82],
  ]) {
    const post = new THREE.Mesh(depotPostGeo, darkWoodMat);
    post.position.set(px, 0.22, pz);
    post.castShadow = true;
    depotGroup.add(post);
  }
  const canopyRoof = new THREE.Mesh(
    createBeveledBoxGeometry(1.44, 0.11, 2.46, 0.032),
    gingerbreadRoofMat
  );
  canopyRoof.position.set(0, 1.54, 0);
  canopyRoof.rotation.z = 0.12;
  canopyRoof.castShadow = true;
  depotGroup.add(canopyRoof);

  const canopySnow = createPillowySnowRoof(1.52, 2.54, 0.14, snowMat, 14);
  canopySnow.position.set(0, 1.63, 0);
  canopySnow.rotation.z = 0.12;
  depotGroup.add(canopySnow);

  depotGroup.add(
    createPipedIcingScallop(
      new THREE.Vector3(0.70, 1.60, -1.20),
      new THREE.Vector3(0.70, 1.60, 1.20),
      0.032,
      0.055,
      10,
      new THREE.Vector3(0, -1, 0),
      icingMat
    )
  );
  depotGroup.add(
    createCrystalIcicleRow(
      new THREE.Vector3(0.72, 1.56, -1.12),
      new THREE.Vector3(0.72, 1.56, 1.12),
      9,
      icicleMat,
      4,
      0.22
    )
  );

  const depotGift1 = createWrappedGift([0.38, 0.30, 0.38], 0xb82c38, 0xf2c665);
  depotGift1.position.set(-0.18, 0.24, -0.42);
  depotGift1.rotation.y = 0.25;
  const depotGift2 = createWrappedGift([0.32, 0.26, 0.32], 0x1c6950, 0xf2d38a);
  depotGift2.position.set(0.18, 0.24, 0.42);
  depotGift2.rotation.y = -0.3;
  depotGroup.add(depotGift1, depotGift2);
  dioramaRoot.add(depotGroup);

  // =========================================================================
  // COLLECTIBLE ANIMATION & INTERACTION ARRAYS
  // =========================================================================
  const swayItems: SwayItem[] = [];
  const fairyBulbs: FairyBulb[] = [];
  const smokePuffs: SmokePuff[] = [];
  const sparkleParticles: SparkleParticle[] = [];
  const clickableRoots: THREE.Object3D[] = [];

  // =========================================================================
  // FESTIVE GINGERBREAD STATION ARCHWAY + 4 CUSTOM 3D BRAND ORNAMENTS
  // =========================================================================
  const archway = new THREE.Group();
  archway.position.set(0, 0.12, 5.78);

  const pierSpan = 1.92;
  const pierHeight = 2.85;
  const archBowMat = new THREE.MeshStandardMaterial({
    color: 0xc22838,
    roughness: 0.32,
    metalness: 0.18,
  });

  for (const side of [-1, 1]) {
    const x = side * pierSpan;
    // Chamfered/beveled gingerbread timber pier with molded base, cornice & frosting swirls
    const pier = new THREE.Mesh(
      createBeveledBoxGeometry(0.64, pierHeight, 0.64, 0.055),
      gingerbreadMat
    );
    pier.position.set(x, pierHeight * 0.5, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    archway.add(pier);

    // Molded stepped frosting plinth & capital with pillowy snow cap
    const base = new THREE.Mesh(createBeveledBoxGeometry(0.84, 0.28, 0.84, 0.05), icingMat);
    base.position.set(x, 0.14, 0);
    const midBand = new THREE.Mesh(createBeveledBoxGeometry(0.74, 0.11, 0.74, 0.03), icingMat);
    midBand.position.set(x, pierHeight * 0.45, 0);
    const cap = new THREE.Mesh(createBeveledBoxGeometry(0.86, 0.22, 0.86, 0.05), icingMat);
    cap.position.set(x, pierHeight + 0.06, 0);
    const capSnow = createPillowySnowRoof(0.88, 0.88, 0.13, snowMat, side + 5);
    capSnow.position.set(x, pierHeight + 0.20, 0);
    archway.add(base, midBand, cap, capSnow);

    // Turned spiral peppermint candy columns flanking each gingerbread pier!
    for (const colOff of [-0.34, 0.34]) {
      const pepCol = createTurnedPeppermintColumn(pierHeight - 0.18, 0.072, peppermintMat, icingMat);
      pepCol.position.set(x + colOff, 0.20, 0.24);
      archway.add(pepCol);
    }

    // Piped royal-icing frosting swirl medallion centered in the lower gingerbread panel
    const swirl = createPipedFrostingSwirl(0.14, icingMat);
    swirl.position.set(x, 0.80, 0.325);
    archway.add(swirl);

    const cane = createCandyCane(0.86, peppermintMat);
    cane.position.set(x, pierHeight + 0.22, 0);
    cane.rotation.y = side > 0 ? Math.PI : 0;
    archway.add(cane);

    // Scrolled wrought-iron wall bracket + curved LatheGeometry Victorian glass lantern!
    const bracket = createScrolledIronBracket(ironMat, 0.92);
    bracket.position.set(x, 2.02, 0.31);
    archway.add(bracket);

    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xffe6a8,
      emissive: 0xffa83e,
      emissiveIntensity: 1.95,
      roughness: 0.16,
    });
    const lanternHead = createVictorianLanternHead(brassMat, ironMat, globeMat, snowMat, 0.88);
    lanternHead.position.set(x, 1.72, 0.72);
    archway.add(lanternHead);
    fairyBulbs.push({ mat: globeMat, phase: side * 1.1, baseIntensity: 1.95 });
  }

  const archBeamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-pierSpan, pierHeight, 0),
    new THREE.Vector3(-pierSpan * 0.5, pierHeight + 0.58, 0),
    new THREE.Vector3(0, pierHeight + 0.74, 0),
    new THREE.Vector3(pierSpan * 0.5, pierHeight + 0.58, 0),
    new THREE.Vector3(pierSpan, pierHeight, 0),
  ]);
  const archBeam = new THREE.Mesh(
    new THREE.TubeGeometry(archBeamCurve, 36, 0.22, 14, false),
    gingerbreadDarkMat
  );
  archBeam.castShadow = true;
  archway.add(archBeam);

  // Scalloped piped royal-icing scrollwork ribbon draping along the archway face
  const archScallopPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    const p = archBeamCurve.getPointAt(u);
    const wave = Math.abs(Math.sin(u * Math.PI * 10)) * 0.085;
    archScallopPts.push(new THREE.Vector3(p.x, p.y - 0.10 - wave, 0.23));
  }
  archway.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archScallopPts), 64, 0.032, 8, false),
      icingMat
    )
  );

  // Pillowy undulating snow crest along top of arch beam
  const archSnowPts = archBeamCurve
    .getPoints(32)
    .map((p, i) => p.clone().add(new THREE.Vector3(0, 0.18 + Math.sin(i * 0.6) * 0.025, 0)));
  const archSnow = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archSnowPts), 36, 0.135, 10, false),
    snowMat
  );
  archway.add(archSnow);

  // Center peppermint candy wheel crest + frosting swirl at the archway keystone!
  const keyDisc = createPeppermintDisc(0.24, 0.09, peppermintMat, icingMat);
  keyDisc.position.set(0, pierHeight + 0.80, 0.16);
  archway.add(keyDisc);

  // Glistening crystal icicles suspended from underside of the archway span
  const archIcicleGroup = new THREE.Group();
  for (let i = 1; i <= 11; i++) {
    const u = i / 12;
    const p = archBeamCurve.getPointAt(u);
    const singleIcicle = createCrystalIcicleRow(
      new THREE.Vector3(p.x, p.y - 0.20, 0.14),
      new THREE.Vector3(p.x, p.y - 0.20, 0.14),
      1,
      icicleMat,
      i + 20,
      0.22
    );
    archIcicleGroup.add(singleIcicle);
  }
  archway.add(archIcicleGroup);

  const garlandPineMat = new THREE.MeshStandardMaterial({ color: 0x164a36, roughness: 0.84 });
  const garlandPineMat2 = new THREE.MeshStandardMaterial({ color: 0x1e5c42, roughness: 0.82 });
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const p = archBeamCurve.getPointAt(u);
    const tuft = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.18, 1),
      i % 2 === 0 ? garlandPineMat : garlandPineMat2
    );
    tuft.position.set(p.x, p.y - 0.11, 0.16);
    tuft.scale.set(1.25, 0.72, 0.82);
    tuft.rotation.set(i * 0.5, i * 0.8, i * 0.4);
    archway.add(tuft);

    if (i === 2 || i === 8 || i === 14) {
      const miniBow = createSatinRibbonBow(0.55, archBowMat);
      miniBow.position.set(p.x, p.y - 0.13, 0.29);
      archway.add(miniBow);
    }

    if (i > 0 && i < 16) {
      const bMat = new THREE.MeshStandardMaterial({
        color: 0xfff0c4,
        emissive: i % 3 === 0 ? 0xff7b54 : 0xffc663,
        emissiveIntensity: 1.75,
        roughness: 0.2,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), bMat);
      bulb.position.set(p.x, p.y - 0.23, 0.29);
      archway.add(bulb);
      fairyBulbs.push({ mat: bMat, phase: i * 0.65, baseIntensity: 1.75 });
    }
  }

  // Hang all 4 custom 3D branded ornaments across the Station Archway over the rails!
  const archUs = [0.22, 0.41, 0.59, 0.78];
  BRAND_ORDER.forEach((brand, idx) => {
    const anchor = archBeamCurve.getPointAt(archUs[idx]);
    const pivot = new THREE.Group();
    pivot.position.set(anchor.x, anchor.y - 0.16, 0.16);
    const ornament = createBrandOrnament3D(brand, {
      scale: 0.54,
      withString: true,
      stringLength: 0.32,
    });
    const bbox = new THREE.Box3().setFromObject(ornament);
    ornament.position.y -= bbox.max.y;
    pivot.add(ornament);
    archway.add(pivot);

    const swayIdx = swayItems.length;
    swayItems.push({
      object: pivot,
      brand,
      source: "archway",
      phase: idx * 1.45 + 0.3,
      amp: 0.08,
      baseRotX: 0,
      baseRotY: 0,
      baseRotZ: 0,
      spinBoost: 0,
    });
    tagInteractive(pivot, { kind: "ornament", brand, source: "archway", swayIdx });
    clickableRoots.push(pivot);
  });

  const archLight = new THREE.PointLight(0xffb454, 1.35, 6.5, 1.7);
  archLight.position.set(0, 2.6, 5.6);
  dioramaRoot.add(archLight);
  dioramaRoot.add(archway);

  // =========================================================================
  // GRAND CENTRAL VILLAGE SPRUCE TREE + FACTORY TOPPER + 4 HERO 3D ORNAMENTS
  // =========================================================================
  const treeGroup = new THREE.Group();
  treeGroup.position.set(0, 0.18, -1.35);

  const treeFoliageGroup = new THREE.Group();
  const trunkPts = [
    new THREE.Vector2(0.52, 0),
    new THREE.Vector2(0.42, 0.22),
    new THREE.Vector2(0.34, 0.65),
    new THREE.Vector2(0.28, 1.15),
  ];
  const treeTrunk = new THREE.Mesh(
    new THREE.LatheGeometry(trunkPts, 14),
    new THREE.MeshStandardMaterial({ color: 0x3b2315, roughness: 0.92 })
  );
  treeTrunk.castShadow = true;
  treeFoliageGroup.add(treeTrunk);

  // Draped ruffled crimson velvet tree skirt with antique gold border trim
  const skirtGeo = new THREE.CylinderGeometry(1.08, 1.62, 0.14, 40, 3);
  const skirtPos = skirtGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < skirtPos.count; i++) {
    const sx = skirtPos.getX(i);
    const sy = skirtPos.getY(i);
    const sz = skirtPos.getZ(i);
    const rad = Math.hypot(sx, sz);
    if (rad > 0.2) {
      const ang = Math.atan2(sz, sx);
      const fold = Math.sin(ang * 14) * 0.028 * clamp01((rad - 0.8) / 0.8);
      skirtPos.setY(i, sy + fold);
    }
  }
  skirtGeo.computeVertexNormals();
  const treeSkirt = new THREE.Mesh(
    skirtGeo,
    new THREE.MeshStandardMaterial({ color: 0x8f2230, roughness: 0.74 })
  );
  treeSkirt.position.y = 0.06;
  treeSkirt.receiveShadow = true;
  treeFoliageGroup.add(treeSkirt);

  const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(1.59, 0.032, 8, 48), brassMat);
  skirtTrim.rotation.x = Math.PI / 2;
  skirtTrim.position.y = 0.03;
  treeFoliageGroup.add(skirtTrim);

  const skirtGifts: Array<[number, number, number, [number, number, number], number, number]> = [
    [-1.12, 0.06, 0.78, [0.48, 0.38, 0.44], 0xb82b3a, 0xf2c86b],
    [1.15, 0.06, 0.84, [0.44, 0.42, 0.42], 0x1c6950, 0xf3d48c],
    [0.18, 0.06, 1.32, [0.54, 0.32, 0.38], 0xd99636, 0x99202e],
    [-0.95, 0.06, -0.92, [0.46, 0.40, 0.46], 0x224c78, 0xf4dca0],
    [0.98, 0.06, -0.88, [0.42, 0.36, 0.42], 0xa83244, 0x74e8b6],
  ];
  for (const [gx, gy, gz, sz, wCol, rCol] of skirtGifts) {
    const gift = createWrappedGift(sz, wCol, rCol);
    gift.position.set(gx, gy, gz);
    gift.rotation.y = gx * 0.8 + gz * 0.5;
    treeFoliageGroup.add(gift);
  }

  // 6 sculpted overlapping evergreen bough skirts (32 radial segments, ZERO smooth cones!)
  const grandTiers = [
    { y: 1.32, r: 2.18, h: 1.38, boughs: 11 },
    { y: 2.04, r: 1.82, h: 1.28, boughs: 10 },
    { y: 2.72, r: 1.48, h: 1.18, boughs: 9 },
    { y: 3.32, r: 1.14, h: 1.04, boughs: 8 },
    { y: 3.86, r: 0.82, h: 0.92, boughs: 7 },
    { y: 4.32, r: 0.49, h: 0.80, boughs: 6 },
  ];
  const grandPineMatA = new THREE.MeshStandardMaterial({
    color: 0x133c2c,
    roughness: 0.84,
    metalness: 0.04,
  });
  const grandPineMatB = new THREE.MeshStandardMaterial({
    color: 0x194935,
    roughness: 0.82,
    metalness: 0.04,
  });
  const treeRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xc42636,
    roughness: 0.32,
    metalness: 0.16,
  });

  grandTiers.forEach((tier, i) => {
    const boughGeo = createScallopedBoughGeometry(
      tier.r,
      tier.h,
      tier.boughs,
      i * 2.17 + 0.5,
      32,
      9
    );
    const bough = new THREE.Mesh(boughGeo, i % 2 === 0 ? grandPineMatA : grandPineMatB);
    bough.position.y = tier.y;
    bough.rotation.y = i * 0.52;
    bough.castShadow = true;
    bough.receiveShadow = true;
    treeFoliageGroup.add(bough);

    const mantleGeo = createFlockedSnowMantleGeometry(
      tier.r,
      tier.h,
      tier.boughs,
      i * 2.17 + 0.5,
      32
    );
    const mantle = new THREE.Mesh(mantleGeo, snowMat);
    mantle.position.y = tier.y + tier.h * 0.21;
    mantle.rotation.y = bough.rotation.y;
    mantle.receiveShadow = true;
    treeFoliageGroup.add(mantle);

    // Tucked-in organic snow tufts, sculpted pinecones & crimson velvet bows along ruffled bough rims
    const detailCount = Math.max(5, tier.boughs - 2);
    for (let k = 0; k < detailCount; k++) {
      const a = (k / detailCount) * Math.PI * 2 + i * 0.65;
      const pr = tier.r * 0.90;
      const py = tier.y - tier.h * 0.39;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.115 - i * 0.01, 10, 8), snowMat);
      puff.position.set(Math.cos(a) * pr, py, Math.sin(a) * pr);
      puff.scale.set(1.35, 0.52, 1.15);
      puff.rotation.y = -a;
      treeFoliageGroup.add(puff);

      // Hang delicate sculpted pinecones beneath outer boughs (avoid crowding the 4 hero front ornaments)
      if (i < 4 && k % 2 === 0) {
        const coneMesh = createSculptedPinecone(0.88 - i * 0.08);
        coneMesh.position.set(
          Math.cos(a + 0.25) * (tier.r * 0.86),
          py - 0.08,
          Math.sin(a + 0.25) * (tier.r * 0.86)
        );
        coneMesh.rotation.z = 0.14;
        treeFoliageGroup.add(coneMesh);
      }

      // Tie miniature satin crimson bows at bough scallops on lower & upper tiers
      if ((i === 0 || i === 4) && k % 2 === 1) {
        const bow = createSatinRibbonBow(0.55 - i * 0.04, treeRibbonMat);
        bow.position.set(
          Math.cos(a) * (tier.r * 0.93),
          py + 0.05,
          Math.sin(a) * (tier.r * 0.93)
        );
        bow.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI * 0.5;
        treeFoliageGroup.add(bow);
      }
    }
  });
  tagInteractive(treeFoliageGroup, { kind: "tree" });
  clickableRoots.push(treeFoliageGroup);
  treeGroup.add(treeFoliageGroup);

  // Gently undulating beaded gold tinsel garland & twinkling fairy lights!
  const spiralPts: THREE.Vector3[] = [];
  const spiralSteps = 104;
  for (let i = 0; i <= spiralSteps; i++) {
    const u = i / spiralSteps;
    const scallopSag = Math.abs(Math.sin(u * Math.PI * 18)) * 0.11 * (1 - u * 0.5);
    const y = 0.86 + u * 3.58 - scallopSag;
    const r = 2.10 * (1 - u * 0.78) + 0.10;
    const a = u * Math.PI * 7.5;
    spiralPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const beadedGarland = createBeadedGoldGarland(spiralPts, brassMat);
  treeGroup.add(beadedGarland);

  const bulbColors = [0xffd87a, 0xfff3cf, 0xff8b54, 0xffc66d];
  for (let i = 2; i < spiralPts.length - 1; i += 2) {
    const p = spiralPts[i];
    const col = bulbColors[i % bulbColors.length];
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: col,
      emissiveIntensity: 1.75,
      roughness: 0.18,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), bMat);
    bulb.position.copy(p).add(new THREE.Vector3(0, -0.045, 0));
    treeGroup.add(bulb);
    fairyBulbs.push({ mat: bMat, phase: i * 0.43, baseIntensity: 1.75 });
  }

  // Subtle miniature crimson/gold companion baubles around non-front faces
  const miniGoldMat = new THREE.MeshStandardMaterial({ color: 0xe6b450, roughness: 0.2, metalness: 0.88 });
  const miniRubyMat = new THREE.MeshStandardMaterial({ color: 0xb52436, roughness: 0.22, metalness: 0.55 });
  for (let i = 0; i < 16; i++) {
    const u = 0.14 + (i / 16) * 0.72;
    const y = 0.92 + u * 3.40;
    const r = 2.00 * (1 - u * 0.78) + 0.09;
    const a = i * 2.39996;
    const normA = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(normA - Math.PI * 0.5) < 0.82 && y > 1.8 && y < 3.9) continue;
    const bauble = new THREE.Mesh(
      new THREE.SphereGeometry(0.10, 10, 8),
      i % 2 === 0 ? miniGoldMat : miniRubyMat
    );
    bauble.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    treeGroup.add(bauble);
  }

  // CROWN THE GRAND TREE WITH FACTORY'S CUSTOM 3D STARBURST TREE-TOPPER!
  const treeTopper = createFactoryTreeTopper3D(0.72);
  treeTopper.position.set(0, 5.18, 0);
  treeGroup.add(treeTopper);

  const topperSwayIdx = swayItems.length;
  swayItems.push({
    object: treeTopper,
    brand: "factory",
    source: "topper",
    phase: 0,
    amp: 0.02,
    baseRotX: 0,
    baseRotY: 0,
    baseRotZ: 0,
    spinBoost: 0,
  });
  tagInteractive(treeTopper, {
    kind: "ornament",
    brand: "factory",
    source: "topper",
    swayIdx: topperSwayIdx,
  });
  clickableRoots.push(treeTopper);

  const topperLight = new THREE.PointLight(0xffad48, 2.5, 9.5, 1.5);
  topperLight.position.set(0, 5.3, 0.45);
  treeGroup.add(topperLight);

  // HANG THE 4 PROMINENT HERO CUSTOM 3D BRANDED ORNAMENTS ON THE GRAND TREE!
  // Positioned cleanly in the front showcase arc (y = 2.42..3.38) well above the bottom HUD bar!
  interface TreeOrnamentPlacement {
    brand: OrnamentBrand;
    angle: number;
    y: number;
    r: number;
    scale: number;
  }
  const treeOrnamentPlacements: TreeOrnamentPlacement[] = [
    // Front Hero Quartet — suspended cleanly beyond the scalloped snow-flocked boughs (zero clipping!)
    { brand: "vercel", angle: -0.48, y: 3.44, r: 1.48, scale: 0.76 },
    { brand: "factory", angle: 0.48, y: 3.44, r: 1.48, scale: 0.76 },
    { brand: "e2e", angle: -0.38, y: 2.54, r: 1.94, scale: 0.78 },
    { brand: "omarchy", angle: 0.38, y: 2.54, r: 1.94, scale: 0.78 },
    // Back & Side Quartet (for 360° OrbitControls delight!)
    { brand: "omarchy", angle: -1.85, y: 2.90, r: 1.76, scale: 0.76 },
    { brand: "e2e", angle: 1.85, y: 2.90, r: 1.76, scale: 0.76 },
    { brand: "factory", angle: -2.65, y: 2.25, r: 2.08, scale: 0.76 },
    { brand: "vercel", angle: 2.65, y: 2.25, r: 2.08, scale: 0.76 },
  ];

  treeOrnamentPlacements.forEach((p, idx) => {
    const pivot = new THREE.Group();
    const ox = Math.sin(p.angle) * p.r;
    const oz = Math.cos(p.angle) * p.r;
    pivot.position.set(ox, p.y, oz);
    pivot.rotation.y = p.angle;

    const ornament = createBrandOrnament3D(p.brand, {
      scale: p.scale,
      withString: true,
      stringLength: 0.22,
    });
    const bbox = new THREE.Box3().setFromObject(ornament);
    ornament.position.y -= bbox.max.y * 0.72;
    pivot.add(ornament);
    treeGroup.add(pivot);

    const swayIdx = swayItems.length;
    swayItems.push({
      object: pivot,
      brand: p.brand,
      source: "tree",
      phase: idx * 0.92,
      amp: 0.048,
      baseRotX: 0,
      baseRotY: p.angle,
      baseRotZ: 0,
      spinBoost: 0,
    });
    tagInteractive(pivot, { kind: "ornament", brand: p.brand, source: "tree", swayIdx });
    clickableRoots.push(pivot);
  });

  dioramaRoot.add(treeGroup);

  // =========================================================================
  // THREE BESPOKE ARCHITECTURAL LANDMARKS (CLICKABLE & ANIMATED!)
  // =========================================================================
  const landmarks: LandmarkVisuals[] = [];

  function makeWindowMaterial(isBakery: boolean): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      map: isBakery ? textures.bakeryWindowMap : textures.windowGlowMap,
      emissiveMap: isBakery ? textures.bakeryWindowMap : textures.windowGlowMap,
      emissive: new THREE.Color(0xffac44),
      emissiveIntensity: 0.72,
      roughness: 0.28,
    });
  }

  function makePorchLantern(): {
    group: THREE.Group;
    mat: THREE.MeshStandardMaterial;
    light: THREE.PointLight;
  } {
    const g = new THREE.Group();
    const postPts = [
      new THREE.Vector2(0.10, 0),
      new THREE.Vector2(0.085, 0.08),
      new THREE.Vector2(0.055, 0.16),
      new THREE.Vector2(0.04, 0.82),
      new THREE.Vector2(0.068, 0.90),
      new THREE.Vector2(0.048, 0.95),
    ];
    const post = new THREE.Mesh(new THREE.LatheGeometry(postPts, 12), ironMat);
    post.castShadow = true;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffe8b5,
      emissive: 0xffa638,
      emissiveIntensity: 1.4,
      roughness: 0.16,
    });
    const head = createVictorianLanternHead(brassMat, ironMat, mat, snowMat, 0.78);
    head.position.y = 0.93;
    const light = new THREE.PointLight(0xffaa48, 0.95, 6.8, 1.65);
    light.position.y = 1.12;
    g.add(post, head, light);
    return { group: g, mat, light };
  }

  // Helper: arched timber doorway with piped royal-icing arch surround
  function createArchedDoorway(w: number, h: number): THREE.Group {
    const dg = new THREE.Group();
    const archR = w * 0.5;
    const straightH = Math.max(0.2, h - archR);
    const doorShape = new THREE.Shape();
    doorShape.moveTo(-archR, 0);
    doorShape.lineTo(archR, 0);
    doorShape.lineTo(archR, straightH);
    doorShape.absarc(0, straightH, archR, 0, Math.PI, false);
    doorShape.closePath();

    const doorGeo = new THREE.ExtrudeGeometry(doorShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
      curveSegments: 14,
    });
    const doorMesh = new THREE.Mesh(doorGeo, darkWoodMat);
    dg.add(doorMesh);

    // Piped royal-icing arch trim wrapping the door frame
    const framePts: THREE.Vector3[] = [
      new THREE.Vector3(-archR - 0.04, 0.02, 0.06),
      new THREE.Vector3(-archR - 0.04, straightH, 0.06),
    ];
    for (let i = 1; i <= 11; i++) {
      const a = Math.PI - (i / 12) * Math.PI;
      framePts.push(
        new THREE.Vector3(
          Math.cos(a) * (archR + 0.045),
          straightH + Math.sin(a) * (archR + 0.045),
          0.06
        )
      );
    }
    framePts.push(
      new THREE.Vector3(archR + 0.04, straightH, 0.06),
      new THREE.Vector3(archR + 0.04, 0.02, 0.06)
    );
    const frameTube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(framePts), 32, 0.042, 8, false),
      icingMat
    );
    dg.add(frameTube);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), brassMat);
    knob.position.set(archR * 0.55, straightH * 0.62, 0.12);
    dg.add(knob);
    return dg;
  }

  // --- LANDMARK A: SUGARPLUM BAKERY (HAND-CRAFTED GINGERBREAD & CONFECTIONERY POLISH) ---
  {
    const route = ROUTES[0];
    const g = new THREE.Group();
    g.position.set(...route.buildingPos);
    g.rotation.y = route.buildingRotY;

    const windowMats: THREE.MeshStandardMaterial[] = [];
    const bakeryWinMat = makeWindowMaterial(true);
    const cozyWinMat = makeWindowMaterial(false);
    windowMats.push(bakeryWinMat, cozyWinMat);

    // Softly beveled frosting plinth & baked gingerbread walls (zero sharp box corners!)
    const plinth = new THREE.Mesh(createBeveledBoxGeometry(2.98, 0.24, 2.58, 0.055), icingMat);
    plinth.position.y = 0.12;
    plinth.receiveShadow = true;
    g.add(plinth);

    const body = new THREE.Mesh(createBeveledBoxGeometry(2.68, 1.66, 2.26, 0.07), gingerbreadMat);
    body.position.y = 1.05;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Turned spiral peppermint-and-icing corner columns with piped frosting collars
    for (const [cx, cz] of [
      [-1.33, 1.12],
      [1.33, 1.12],
      [-1.33, -1.12],
      [1.33, -1.12],
    ]) {
      const col = createTurnedPeppermintColumn(1.68, 0.075, peppermintMat, icingMat);
      col.position.set(cx, 0.22, cz);
      g.add(col);
    }

    // Beveled Bavarian gable wall
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.32, 0);
    gableShape.lineTo(1.32, 0);
    gableShape.lineTo(0, 1.38);
    gableShape.closePath();
    const gableMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(gableShape, {
        depth: 2.20,
        bevelEnabled: true,
        bevelThickness: 0.045,
        bevelSize: 0.04,
        bevelSegments: 2,
      }),
      gingerbreadMat
    );
    gableMesh.position.set(0, 1.88, -1.10);
    gableMesh.castShadow = true;
    g.add(gableMesh);

    // Beveled roof slopes + pillowy curved snow blankets + piped scalloped icing + crystal icicles!
    for (const side of [-1, 1]) {
      const slopeLen = 2.12;
      const slope = new THREE.Mesh(
        createBeveledBoxGeometry(slopeLen, 0.13, 2.72, 0.032),
        gingerbreadRoofMat
      );
      slope.position.set(side * 0.78, 2.54, 0);
      slope.rotation.z = -side * 0.81;
      slope.castShadow = true;
      g.add(slope);

      const snowBlanket = createPillowySnowRoof(slopeLen + 0.16, 2.82, 0.19, snowMat, side + 11);
      snowBlanket.position.set(side * 0.84, 2.66, 0);
      snowBlanket.rotation.z = -side * 0.81;
      g.add(snowBlanket);

      // Piped scalloped royal-icing trim running up the front & back gable rakes
      const eaveX = side * 1.48;
      const eaveY = 1.80;
      const peakY = 3.28;
      for (const rz of [1.34, -1.34]) {
        g.add(
          createPipedIcingScallop(
            new THREE.Vector3(eaveX, eaveY, rz),
            new THREE.Vector3(0, peakY, rz),
            0.038,
            0.068,
            7,
            new THREE.Vector3(-side * 0.55, -0.82, 0),
            icingMat
          )
        );
      }

      // Piped icing scallop + glistening crystal icicles along each side roof eave!
      g.add(
        createPipedIcingScallop(
          new THREE.Vector3(side * 1.54, 1.82, -1.32),
          new THREE.Vector3(side * 1.54, 1.82, 1.32),
          0.036,
          0.055,
          9,
          new THREE.Vector3(0, -1, 0),
          icingMat
        )
      );
      g.add(
        createCrystalIcicleRow(
          new THREE.Vector3(side * 1.55, 1.78, -1.24),
          new THREE.Vector3(side * 1.55, 1.78, 1.24),
          10,
          icicleMat,
          side + 3,
          0.25
        )
      );
    }

    // Sculpted LatheGeometry bell-domed gumdrops & swirled peppermint discs crowning the ridge!
    const gumColors = [0xd63646, 0x3eb87e, 0xf2be42, 0xe86c8c, 0x4ca8d8];
    for (let i = 0; i < 9; i++) {
      const zPos = -1.16 + i * 0.29;
      if (i % 2 === 0) {
        const gd = createGumdrop(1.12, gumColors[i % gumColors.length]);
        gd.position.set(0, 3.30, zPos);
        g.add(gd);
      } else {
        const disc = createPeppermintDisc(0.13, 0.055, peppermintMat, icingMat);
        disc.position.set(0, 3.43, zPos);
        disc.rotation.y = Math.PI / 2;
        g.add(disc);
      }
    }

    // Swirled peppermint candy wheel & frosting rosettes on the front gable!
    const gablePep = createPeppermintDisc(0.24, 0.07, peppermintMat, icingMat);
    gablePep.position.set(0, 2.95, 1.17);
    g.add(gablePep);
    for (const sx of [-0.62, 0.62]) {
      const swirl = createPipedFrostingSwirl(0.13, icingMat);
      swirl.position.set(sx, 2.16, 1.15);
      g.add(swirl);
    }

    // Arched bakery doorway with piped royal-icing arch & lush holly wreath
    const archedDoor = createArchedDoorway(0.62, 1.08);
    archedDoor.position.set(-0.66, 0.24, 1.10);
    const wreath = createWreath(0.19);
    wreath.position.set(-0.66, 0.90, 1.22);
    g.add(archedDoor, wreath);

    // Molded rounded bay pastry window with visible 3D baked tarts & cupcakes on the frosted shelf!
    const bayGroup = new THREE.Group();
    bayGroup.position.set(0.45, 0.96, 1.12);
    const bayWindow = new THREE.Mesh(
      createBeveledBoxGeometry(1.14, 0.78, 0.14, 0.03),
      bakeryWinMat
    );
    const bayFrameOuter = new THREE.Mesh(
      createBeveledBoxGeometry(1.26, 0.90, 0.10, 0.03),
      icingMat
    );
    bayFrameOuter.position.z = -0.02;
    const baySill = new THREE.Mesh(createBeveledBoxGeometry(1.34, 0.11, 0.34, 0.032), icingMat);
    baySill.position.set(0, -0.43, 0.11);
    const sillSnow = createPillowySnowRoof(1.32, 0.30, 0.08, snowMat, 22);
    sillSnow.position.set(0, -0.36, 0.13);
    bayGroup.add(bayFrameOuter, bayWindow, baySill, sillSnow);

    // Miniature 3D baked pastry tarts & frosted cupcakes displayed right on the bakery window sill!
    const crustMat = new THREE.MeshStandardMaterial({ color: 0xc97b38, roughness: 0.7 });
    const pastryColors = [0xd63a4e, 0xf2c258, 0x56b888];
    for (let p = 0; p < 3; p++) {
      const px = -0.34 + p * 0.34;
      const tartBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.06, 12), crustMat);
      tartBase.position.set(px, -0.30, 0.14);
      const icingDome = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), icingMat);
      icingDome.scale.set(1, 0.65, 1);
      icingDome.position.set(px, -0.25, 0.14);
      const cherry = new THREE.Mesh(
        new THREE.SphereGeometry(0.034, 8, 8),
        new THREE.MeshStandardMaterial({ color: pastryColors[p], roughness: 0.25 })
      );
      cherry.position.set(px, -0.19, 0.14);
      bayGroup.add(tartBase, icingDome, cherry);
    }
    g.add(bayGroup);

    // Curved scalloped fluted candy-cane awning (individual arched ribs, never a flat slab!)
    const awningGroup = new THREE.Group();
    awningGroup.position.set(0.45, 1.56, 1.14);
    const fluteCount = 7;
    const awningW = 1.44;
    const redAwningMat = new THREE.MeshStandardMaterial({ color: 0xc82838, roughness: 0.42 });
    const creamAwningMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d2, roughness: 0.48 });
    for (let f = 0; f < fluteCount; f++) {
      const fx = -awningW * 0.5 + (f + 0.5) * (awningW / fluteCount);
      const fluteCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(fx, 0.16, 0.0),
        new THREE.Vector3(fx, 0.11, 0.36),
        new THREE.Vector3(fx, -0.10, 0.66),
        new THREE.Vector3(fx, -0.24, 0.70),
      ]);
      const fluteMesh = new THREE.Mesh(
        new THREE.TubeGeometry(fluteCurve, 14, (awningW / fluteCount) * 0.56, 10, false),
        f % 2 === 0 ? redAwningMat : creamAwningMat
      );
      fluteMesh.castShadow = true;
      awningGroup.add(fluteMesh);
    }
    // Piped icing scallop + tiny icicles along the curved awning lip!
    awningGroup.add(
      createPipedIcingScallop(
        new THREE.Vector3(-awningW * 0.5, -0.22, 0.72),
        new THREE.Vector3(awningW * 0.5, -0.22, 0.72),
        0.026,
        0.042,
        7,
        new THREE.Vector3(0, -1, 0),
        icingMat
      )
    );
    awningGroup.add(
      createCrystalIcicleRow(
        new THREE.Vector3(-awningW * 0.46, -0.24, 0.71),
        new THREE.Vector3(awningW * 0.46, -0.24, 0.71),
        6,
        icicleMat,
        19,
        0.18
      )
    );
    g.add(awningGroup);

    // Turned peppermint awning support posts
    for (const ax of [-0.18, 1.08]) {
      const pole = createTurnedPeppermintColumn(1.22, 0.036, peppermintMat, icingMat);
      pole.position.set(ax, 0.18, 1.76);
      g.add(pole);
    }

    // Round gable attic window with piped icing bezel & brass muntin cross
    const gableWin = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), cozyWinMat);
    gableWin.position.set(0, 2.38, 1.15);
    const gableRing = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.048, 10, 22), icingMat);
    gableRing.position.set(0, 2.38, 1.16);
    const mV = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 6), icingMat);
    mV.position.set(0, 2.38, 1.17);
    const mH = mV.clone();
    mH.rotation.z = Math.PI / 2;
    g.add(gableWin, gableRing, mV, mH);

    // Molded side windows with snow sills
    for (const sx of [-1.35, 1.35]) {
      const sideWin = new THREE.Mesh(createBeveledBoxGeometry(0.10, 0.66, 0.70, 0.025), cozyWinMat);
      sideWin.position.set(sx, 1.08, 0);
      const sideFrame = new THREE.Mesh(createBeveledBoxGeometry(0.08, 0.78, 0.82, 0.025), icingMat);
      sideFrame.position.set(sx * 0.99, 1.08, 0);
      g.add(sideFrame, sideWin);
    }

    // Tapered baked-brick chimney with piped icing collar + curved LatheGeometry chimney pot!
    const chimPts = [
      new THREE.Vector2(0.34, 0),
      new THREE.Vector2(0.30, 0.85),
      new THREE.Vector2(0.26, 1.30),
      new THREE.Vector2(0.32, 1.36),
      new THREE.Vector2(0.32, 1.44),
      new THREE.Vector2(0.24, 1.46),
    ];
    const chimney = new THREE.Mesh(new THREE.LatheGeometry(chimPts, 4), gingerbreadDarkMat);
    chimney.rotation.y = Math.PI / 4;
    chimney.position.set(-0.74, 2.24, -0.45);
    chimney.castShadow = true;
    const chimCollar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.048, 8, 16), icingMat);
    chimCollar.rotation.x = Math.PI / 2;
    chimCollar.position.set(-0.74, 3.60, -0.45);
    const potPts = [
      new THREE.Vector2(0.11, 0),
      new THREE.Vector2(0.095, 0.16),
      new THREE.Vector2(0.125, 0.22),
      new THREE.Vector2(0.11, 0.28),
    ];
    const chimPot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 12), brassMat);
    chimPot.position.set(-0.74, 3.66, -0.45);
    g.add(chimney, chimCollar, chimPot);

    const porchDeck = new THREE.Mesh(createBeveledBoxGeometry(1.18, 0.16, 0.94, 0.04), icingMat);
    porchDeck.position.set(0.45, 0.12, 1.65);
    g.add(porchDeck);

    const lantern = makePorchLantern();
    lantern.group.position.set(-1.18, 0.16, 1.56);
    g.add(lantern.group);

    const deliveredParcel = createWrappedGift([0.44, 0.34, 0.40], 0xd95b66, 0xf6cf74);
    deliveredParcel.position.set(0.45, 0.20, 1.68);
    deliveredParcel.visible = false;
    g.add(deliveredParcel);

    tagInteractive(g, { kind: "landmark", id: "a" });
    clickableRoots.push(g);
    dioramaRoot.add(g);
    g.updateMatrixWorld(true);
    const chimneyTop = new THREE.Vector3(-0.74, 3.98, -0.45).applyMatrix4(g.matrixWorld);

    landmarks.push({
      id: "a",
      group: g,
      windowMats,
      porchLight: lantern.light,
      porchLanternMat: lantern.mat,
      deliveredParcel,
      chimneyTop,
      baseIntensity: 0.72,
      pulseTimer: 0,
      baseY: route.buildingPos[1],
    });
  }

  // --- LANDMARK B: CLOCKTOWER POST (QUOINS, ARCHED BELFRY, FILIGREE BEZELS & OGEE SPIRE) ---
  {
    const route = ROUTES[1];
    const g = new THREE.Group();
    g.position.set(...route.buildingPos);
    g.rotation.y = route.buildingRotY;

    const windowMats: THREE.MeshStandardMaterial[] = [];
    const postWinMat = makeWindowMaterial(false);
    const clockMat = new THREE.MeshStandardMaterial({
      map: textures.clockFaceMap,
      emissiveMap: textures.clockFaceMap,
      emissive: new THREE.Color(0xffe19c),
      emissiveIntensity: 0.62,
      roughness: 0.28,
    });
    windowMats.push(postWinMat, clockMat);

    // Beveled stepped plinth & tower stages
    const basePlinth = new THREE.Mesh(createBeveledBoxGeometry(2.50, 0.26, 2.50, 0.055), icingMat);
    basePlinth.position.y = 0.13;
    basePlinth.receiveShadow = true;
    g.add(basePlinth);

    const lowerStage = new THREE.Mesh(
      createBeveledBoxGeometry(2.12, 2.08, 2.12, 0.06),
      gingerbreadMat
    );
    lowerStage.position.y = 1.26;
    lowerStage.castShadow = true;
    lowerStage.receiveShadow = true;
    g.add(lowerStage);

    // Molded mid-cornice with pillowy snow drift & icicles
    const midCornice = new THREE.Mesh(createBeveledBoxGeometry(2.44, 0.20, 2.44, 0.048), icingMat);
    midCornice.position.y = 2.34;
    g.add(midCornice);
    const midSnow = createPillowySnowRoof(2.46, 2.46, 0.11, snowMat, 31);
    midSnow.position.y = 2.46;
    g.add(midSnow);

    const upperStage = new THREE.Mesh(
      createBeveledBoxGeometry(1.74, 1.76, 1.74, 0.055),
      gingerbreadMat
    );
    upperStage.position.y = 3.30;
    upperStage.castShadow = true;
    g.add(upperStage);

    const upperCornice = new THREE.Mesh(createBeveledBoxGeometry(2.08, 0.20, 2.08, 0.048), icingMat);
    upperCornice.position.y = 4.22;
    g.add(upperCornice);
    const upperSnow = createPillowySnowRoof(2.12, 2.12, 0.11, snowMat, 37);
    upperSnow.position.y = 4.33;
    g.add(upperSnow);

    // Crystal icicles dangling from upper & mid cornice faces
    for (const faceRot of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const icGrp = new THREE.Group();
      icGrp.rotation.y = faceRot;
      icGrp.add(
        createCrystalIcicleRow(
          new THREE.Vector3(-0.94, 4.14, 1.03),
          new THREE.Vector3(0.94, 4.14, 1.03),
          7,
          icicleMat,
          Math.round(faceRot * 10) + 41,
          0.22
        )
      );
      g.add(icGrp);
    }

    // Beveled alternating ashlar stone/icing corner quoins up all 4 corners of both tower stages!
    const quoinWideGeo = createBeveledBoxGeometry(0.28, 0.19, 0.19, 0.035);
    const quoinTallGeo = createBeveledBoxGeometry(0.19, 0.19, 0.28, 0.035);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let r = 0; r < 8; r++) {
          const q = new THREE.Mesh(r % 2 === 0 ? quoinWideGeo : quoinTallGeo, icingMat);
          q.position.set(sx * 1.04, 0.38 + r * 0.24, sz * 1.04);
          g.add(q);
        }
        for (let r = 0; r < 7; r++) {
          const q = new THREE.Mesh(r % 2 === 0 ? quoinTallGeo : quoinWideGeo, icingMat);
          q.scale.setScalar(0.84);
          q.position.set(sx * 0.85, 2.54 + r * 0.23, sz * 0.85);
          g.add(q);
        }
      }
    }

    // Ornate molded brass clock bezels with filigree bead ring & tapered cathedral clock hands!
    const clockHourHands: THREE.Object3D[] = [];
    const clockMinuteHands: THREE.Object3D[] = [];
    const faceConfigs: Array<{ pos: [number, number, number]; rotY: number }> = [
      { pos: [0, 3.32, 0.89], rotY: 0 },
      { pos: [-0.89, 3.32, 0], rotY: -Math.PI / 2 },
      { pos: [0.89, 3.32, 0], rotY: Math.PI / 2 },
    ];
    const filigreeStudGeo = new THREE.SphereGeometry(0.032, 8, 6);
    for (const fc of faceConfigs) {
      const dialGroup = new THREE.Group();
      dialGroup.position.set(...fc.pos);
      dialGroup.rotation.y = fc.rotY;

      const outerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 12, 32), brassMat);
      const innerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 28), icingMat);
      innerBezel.position.z = 0.015;
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.57, 32), clockMat);
      dialGroup.add(outerBezel, innerBezel, face);

      // 12 decorative brass bezel filigree pearls
      for (let m = 0; m < 12; m++) {
        const ma = (m / 12) * Math.PI * 2;
        const stud = new THREE.Mesh(filigreeStudGeo, brassMat);
        stud.position.set(Math.cos(ma) * 0.65, Math.sin(ma) * 0.65, 0.025);
        dialGroup.add(stud);
      }

      // Tapered cathedral hour & minute hands with counterweights
      const hourPivot = new THREE.Group();
      hourPivot.position.z = 0.032;
      const hourShape = new THREE.Shape();
      hourShape.moveTo(-0.024, -0.07);
      hourShape.lineTo(0.024, -0.07);
      hourShape.lineTo(0.034, 0.16);
      hourShape.lineTo(0, 0.30);
      hourShape.lineTo(-0.034, 0.16);
      hourShape.closePath();
      const hourHand = new THREE.Mesh(
        new THREE.ExtrudeGeometry(hourShape, { depth: 0.022, bevelEnabled: false }),
        ironMat
      );
      hourPivot.add(hourHand);

      const minPivot = new THREE.Group();
      minPivot.position.z = 0.052;
      const minShape = new THREE.Shape();
      minShape.moveTo(-0.016, -0.09);
      minShape.lineTo(0.016, -0.09);
      minShape.lineTo(0.024, 0.26);
      minShape.lineTo(0, 0.44);
      minShape.lineTo(-0.024, 0.26);
      minShape.closePath();
      const minHand = new THREE.Mesh(
        new THREE.ExtrudeGeometry(minShape, { depth: 0.02, bevelEnabled: false }),
        ironMat
      );
      minPivot.add(minHand);

      const centerPin = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), brassMat);
      centerPin.position.z = 0.07;

      dialGroup.add(hourPivot, minPivot, centerPin);
      g.add(dialGroup);
      clockHourHands.push(hourPivot);
      clockMinuteHands.push(minPivot);
    }

    // Ornate Arched Belfry Stage: 4 turned LatheGeometry columns + 4 arched openings + brass bell!
    const belfryColPts = [
      new THREE.Vector2(0.125, 0),
      new THREE.Vector2(0.115, 0.09),
      new THREE.Vector2(0.078, 0.18),
      new THREE.Vector2(0.088, 0.45),
      new THREE.Vector2(0.072, 0.78),
      new THREE.Vector2(0.115, 0.86),
      new THREE.Vector2(0.125, 0.94),
    ];
    const belfryColGeo = new THREE.LatheGeometry(belfryColPts, 14);
    for (const [bx, bz] of [
      [-0.64, 0.64],
      [0.64, 0.64],
      [-0.64, -0.64],
      [0.64, -0.64],
    ]) {
      const col = new THREE.Mesh(belfryColGeo, icingMat);
      col.position.set(bx, 4.32, bz);
      g.add(col);
    }
    // 4 curved gothic/romanesque belfry arches joining the turned columns
    for (const rotY of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const archGrp = new THREE.Group();
      archGrp.rotation.y = rotY;
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.62, 4.86, 0.64),
        new THREE.Vector3(-0.34, 5.18, 0.64),
        new THREE.Vector3(0, 5.26, 0.64),
        new THREE.Vector3(0.34, 5.18, 0.64),
        new THREE.Vector3(0.62, 4.86, 0.64),
      ]);
      archGrp.add(new THREE.Mesh(new THREE.TubeGeometry(archCurve, 20, 0.068, 8, false), icingMat));
      g.add(archGrp);
    }

    const belfryLanternMat = new THREE.MeshStandardMaterial({
      color: 0xffeab8,
      emissive: 0xffb342,
      emissiveIntensity: 1.7,
      roughness: 0.2,
    });
    // True LatheGeometry flared brass cathedral bell with overhead yoke & clapper!
    const bellPts = [
      new THREE.Vector2(0.30, 0.0),
      new THREE.Vector2(0.24, 0.08),
      new THREE.Vector2(0.19, 0.22),
      new THREE.Vector2(0.16, 0.36),
      new THREE.Vector2(0.08, 0.43),
      new THREE.Vector2(0.001, 0.45),
    ];
    const bell = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 18), brassMat);
    bell.position.set(0, 4.56, 0);
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), brassMat);
    clapper.position.set(0, 4.54, 0);
    const yoke = new THREE.Mesh(createBeveledBoxGeometry(0.56, 0.08, 0.12, 0.02), darkWoodMat);
    yoke.position.set(0, 5.04, 0);
    const belfryCore = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), belfryLanternMat);
    belfryCore.position.set(0, 4.78, 0);
    g.add(bell, clapper, yoke, belfryCore);

    // Curved concave Victorian ogee spire (LatheGeometry) with piped icing hips & brass finial!
    const spirePts = [
      new THREE.Vector2(1.16, 0.0),
      new THREE.Vector2(0.92, 0.22),
      new THREE.Vector2(0.68, 0.62),
      new THREE.Vector2(0.45, 1.08),
      new THREE.Vector2(0.22, 1.56),
      new THREE.Vector2(0.06, 1.92),
      new THREE.Vector2(0.001, 2.02),
    ];
    const spire = new THREE.Mesh(new THREE.LatheGeometry(spirePts, 8), gingerbreadRoofMat);
    spire.position.y = 5.20;
    spire.rotation.y = Math.PI / 8;
    spire.castShadow = true;
    g.add(spire);

    // Sculpted overhanging snow mantle riding high on the curved spire
    const spireSnowPts = [
      new THREE.Vector2(1.06, 0.10),
      new THREE.Vector2(0.84, 0.36),
      new THREE.Vector2(0.58, 0.78),
      new THREE.Vector2(0.36, 1.24),
      new THREE.Vector2(0.16, 1.68),
      new THREE.Vector2(0.001, 1.96),
    ];
    const spireSnow = new THREE.Mesh(new THREE.LatheGeometry(spireSnowPts, 8), snowMat);
    spireSnow.position.y = 5.24;
    spireSnow.rotation.y = Math.PI / 8;
    g.add(spireSnow);

    // Turned ornate brass spire finial & weathervane orb
    const finialPts = [
      new THREE.Vector2(0.10, 0),
      new THREE.Vector2(0.055, 0.10),
      new THREE.Vector2(0.032, 0.26),
      new THREE.Vector2(0.11, 0.38),
      new THREE.Vector2(0.11, 0.46),
      new THREE.Vector2(0.032, 0.56),
      new THREE.Vector2(0.008, 0.76),
    ];
    const spireFinial = new THREE.Mesh(new THREE.LatheGeometry(finialPts, 14), brassMat);
    spireFinial.position.y = 7.12;
    g.add(spireFinial);

    // Sculpted arched parcel porch with curved snow canopy, turned posts & crystal icicles!
    const porchRoof = new THREE.Mesh(
      createBeveledBoxGeometry(1.44, 0.13, 0.94, 0.035),
      gingerbreadRoofMat
    );
    porchRoof.position.set(0, 1.62, 1.44);
    porchRoof.rotation.x = 0.24;
    const porchSnow = createPillowySnowRoof(1.50, 0.98, 0.15, snowMat, 47);
    porchSnow.position.set(0, 1.72, 1.44);
    porchSnow.rotation.x = 0.24;
    g.add(porchRoof, porchSnow);
    g.add(
      createPipedIcingScallop(
        new THREE.Vector3(-0.72, 1.50, 1.90),
        new THREE.Vector3(0.72, 1.50, 1.90),
        0.028,
        0.048,
        6,
        new THREE.Vector3(0, -1, 0),
        icingMat
      )
    );
    g.add(
      createCrystalIcicleRow(
        new THREE.Vector3(-0.66, 1.48, 1.88),
        new THREE.Vector3(0.66, 1.48, 1.88),
        6,
        icicleMat,
        49,
        0.19
      )
    );
    for (const px of [-0.58, 0.58]) {
      const pPost = new THREE.Mesh(belfryColGeo, icingMat);
      pPost.scale.set(0.55, 1.38, 0.55);
      pPost.position.set(px, 0.24, 1.74);
      g.add(pPost);
    }

    const archedPostDoor = createArchedDoorway(0.66, 1.18);
    archedPostDoor.position.set(0, 0.24, 1.03);
    const mailWreath = createWreath(0.18);
    mailWreath.position.set(0, 0.98, 1.15);
    g.add(archedPostDoor, mailWreath);

    for (const sx of [-1.07, 1.07]) {
      const sw = new THREE.Mesh(createBeveledBoxGeometry(0.10, 0.78, 0.64, 0.025), postWinMat);
      sw.position.set(sx, 1.24, 0);
      const swFrame = new THREE.Mesh(createBeveledBoxGeometry(0.08, 0.90, 0.76, 0.025), icingMat);
      swFrame.position.set(sx * 0.99, 1.24, 0);
      g.add(swFrame, sw);
    }

    // Turned LatheGeometry Victorian red Royal Mail postbox with brass mail slot & snow cap!
    const postboxMat = new THREE.MeshStandardMaterial({
      color: 0xb82432,
      roughness: 0.34,
      metalness: 0.24,
    });
    const pbPts = [
      new THREE.Vector2(0.175, 0),
      new THREE.Vector2(0.165, 0.08),
      new THREE.Vector2(0.145, 0.12),
      new THREE.Vector2(0.142, 0.56),
      new THREE.Vector2(0.172, 0.60),
      new THREE.Vector2(0.155, 0.66),
      new THREE.Vector2(0.10, 0.72),
      new THREE.Vector2(0.001, 0.75),
    ];
    const postbox = new THREE.Mesh(new THREE.LatheGeometry(pbPts, 16), postboxMat);
    postbox.position.set(0.88, 0.20, 1.48);
    postbox.castShadow = true;
    const mailSlot = new THREE.Mesh(createBeveledBoxGeometry(0.14, 0.04, 0.05, 0.01), brassMat);
    mailSlot.position.set(0.88, 0.64, 1.62);
    const postboxCap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), snowMat);
    postboxCap.position.set(0.88, 0.94, 1.48);
    postboxCap.scale.set(1.06, 0.45, 1.06);
    g.add(postbox, mailSlot, postboxCap);

    const lantern = makePorchLantern();
    lantern.group.position.set(-0.92, 0.16, 1.52);
    g.add(lantern.group);

    const deliveredParcel = createWrappedGift([0.46, 0.34, 0.38], 0xe3b354, 0x9e2230);
    deliveredParcel.position.set(0, 0.22, 1.54);
    deliveredParcel.visible = false;
    g.add(deliveredParcel);

    tagInteractive(g, { kind: "landmark", id: "b" });
    clickableRoots.push(g);
    dioramaRoot.add(g);
    g.updateMatrixWorld(true);
    const belfryPos = new THREE.Vector3(0, 4.78, 0).applyMatrix4(g.matrixWorld);

    landmarks.push({
      id: "b",
      group: g,
      windowMats,
      porchLight: lantern.light,
      porchLanternMat: belfryLanternMat,
      deliveredParcel,
      belfryPos,
      clockHourHands,
      clockMinuteHands,
      baseIntensity: 0.68,
      pulseTimer: 0,
      baseY: route.buildingPos[1],
    });
  }

  // --- LANDMARK C: EVERGREEN LODGE (NOTCHED LOG JOINERY, SHUTTERED DORMERS & RIVER-STONE HEARTH) ---
  {
    const route = ROUTES[2];
    const g = new THREE.Group();
    g.position.set(...route.buildingPos);
    g.rotation.y = route.buildingRotY;

    const windowMats: THREE.MeshStandardMaterial[] = [];
    const lodgeWinMat = makeWindowMaterial(false);
    windowMats.push(lodgeWinMat);

    const base = new THREE.Mesh(createBeveledBoxGeometry(3.22, 0.24, 2.58, 0.055), icingMat);
    base.position.y = 0.12;
    base.receiveShadow = true;
    g.add(base);

    // Warm cream icing mortar core slightly recessed behind the interlocking cedar logs
    const chinkCore = new THREE.Mesh(createBeveledBoxGeometry(2.74, 1.54, 2.08, 0.04), icingMat);
    chinkCore.position.y = 1.01;
    g.add(chinkCore);

    // AUTHENTIC STACKED INTERLOCKING NOTCHED HORIZONTAL CEDAR LOGS AT ALL 4 CORNERS!
    const cabinLogMat = new THREE.MeshStandardMaterial({
      map: textures.timberLogMap,
      bumpMap: textures.timberLogBump,
      bumpScale: 0.06,
      color: 0xb67d50,
      roughness: 0.84,
    });
    const logEndMat = new THREE.MeshStandardMaterial({ color: 0xdfb98a, roughness: 0.78 });
    const logR = 0.115;
    const frontLogGeo = new THREE.CylinderGeometry(logR, logR, 3.16, 12);
    frontLogGeo.rotateZ(Math.PI / 2);
    const sideLogGeo = new THREE.CylinderGeometry(logR, logR, 2.48, 12);
    sideLogGeo.rotateX(Math.PI / 2);
    const logCapGeo = new THREE.CircleGeometry(logR * 0.92, 10);

    const logCourses = 7;
    for (let row = 0; row < logCourses; row++) {
      const yF = 0.34 + row * 0.22;
      // Front & Back horizontal cedar logs protruding past the corners
      for (const lz of [1.06, -1.06]) {
        const logF = new THREE.Mesh(frontLogGeo, cabinLogMat);
        logF.position.set(0, yF, lz);
        logF.castShadow = true;
        logF.receiveShadow = true;
        g.add(logF);
        for (const side of [-1, 1]) {
          const cap = new THREE.Mesh(logCapGeo, logEndMat);
          cap.position.set(side * 1.585, yF, lz);
          cap.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
          g.add(cap);
        }
      }
      // Left & Right cross-logs offset vertically by half a log diameter (real saddle-notch joinery!)
      const yS = yF + 0.11;
      if (row < logCourses - 1) {
        for (const lx of [-1.40, 1.40]) {
          const logS = new THREE.Mesh(sideLogGeo, cabinLogMat);
          logS.position.set(lx, yS, 0);
          logS.castShadow = true;
          logS.receiveShadow = true;
          g.add(logS);
          for (const side of [-1, 1]) {
            const cap = new THREE.Mesh(logCapGeo, logEndMat);
            cap.position.set(lx, yS, side * 1.245);
            cap.rotation.y = side > 0 ? 0 : Math.PI;
            g.add(cap);
          }
        }
      }
    }

    // Beveled timber gable
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.44, 0);
    gableShape.lineTo(1.44, 0);
    gableShape.lineTo(0, 1.18);
    gableShape.closePath();
    const gable = new THREE.Mesh(
      new THREE.ExtrudeGeometry(gableShape, {
        depth: 2.12,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
      }),
      gingerbreadMat
    );
    gable.position.set(0, 1.80, -1.06);
    gable.castShadow = true;
    g.add(gable);

    // Pillowy alpine overhanging snow roof + scalloped piped icing + crystal icicles!
    for (const side of [-1, 1]) {
      const rLen = 2.14;
      const slope = new THREE.Mesh(
        createBeveledBoxGeometry(rLen, 0.13, 2.90, 0.032),
        gingerbreadRoofMat
      );
      slope.position.set(side * 0.84, 2.38, 0.08);
      slope.rotation.z = -side * 0.68;
      slope.castShadow = true;
      g.add(slope);

      const snowBlanket = createPillowySnowRoof(rLen + 0.18, 3.00, 0.22, snowMat, side + 61);
      snowBlanket.position.set(side * 0.89, 2.51, 0.08);
      snowBlanket.rotation.z = -side * 0.68;
      g.add(snowBlanket);

      g.add(
        createPipedIcingScallop(
          new THREE.Vector3(side * 1.66, 1.72, -1.34),
          new THREE.Vector3(side * 1.66, 1.72, 1.50),
          0.036,
          0.056,
          10,
          new THREE.Vector3(0, -1, 0),
          icingMat
        )
      );
      g.add(
        createCrystalIcicleRow(
          new THREE.Vector3(side * 1.67, 1.69, -1.24),
          new THREE.Vector3(side * 1.67, 1.69, 1.42),
          10,
          icicleMat,
          side + 65,
          0.25
        )
      );
    }

    // Recessed alpine dormer windows with sculpted timber frames, wooden shutters & pillowy snow roofs!
    const shutterMat = new THREE.MeshStandardMaterial({ color: 0x194d38, roughness: 0.72 });
    for (const side of [-1, 1]) {
      const dormer = new THREE.Group();
      dormer.position.set(side * 0.66, 2.36, 0.94);

      const dBox = new THREE.Mesh(
        createBeveledBoxGeometry(0.60, 0.56, 0.66, 0.03),
        gingerbreadMat
      );
      const dFrame = new THREE.Mesh(createBeveledBoxGeometry(0.46, 0.42, 0.08, 0.018), icingMat);
      dFrame.position.set(0, 0.01, 0.31);
      const dWin = new THREE.Mesh(createBeveledBoxGeometry(0.36, 0.32, 0.06, 0.012), lodgeWinMat);
      dWin.position.set(0, 0.01, 0.33);
      // Hinged timber shutters flanking each dormer window
      for (const shSide of [-1, 1]) {
        const shutter = new THREE.Mesh(
          createBeveledBoxGeometry(0.11, 0.38, 0.035, 0.01),
          shutterMat
        );
        shutter.position.set(shSide * 0.27, 0.01, 0.34);
        shutter.rotation.y = -shSide * 0.25;
        dormer.add(shutter);
      }
      // Pitched pillowy snow dormer roof + mini icicles
      for (const rSide of [-1, 1]) {
        const dRoof = createPillowySnowRoof(0.46, 0.80, 0.11, snowMat, side * 3 + rSide);
        dRoof.position.set(rSide * 0.19, 0.39, 0.04);
        dRoof.rotation.z = -rSide * 0.62;
        dormer.add(dRoof);
      }
      dormer.add(
        createCrystalIcicleRow(
          new THREE.Vector3(-0.34, 0.26, 0.42),
          new THREE.Vector3(0.34, 0.26, 0.42),
          4,
          icicleMat,
          side + 73,
          0.14
        )
      );
      dormer.add(dBox, dFrame, dWin);
      g.add(dormer);
    }

    // Arched timber doorway with piped icing surround & sculpted holly wreath
    const archedLodgeDoor = createArchedDoorway(0.60, 1.06);
    archedLodgeDoor.position.set(0, 0.24, 1.12);
    const lodgeWreath = createWreath(0.18);
    lodgeWreath.position.set(0, 0.92, 1.24);
    g.add(archedLodgeDoor, lodgeWreath);

    // Molded timber-and-icing front bay windows with shutters & pillowy snow sills
    for (const wx of [-0.88, 0.88]) {
      const frame = new THREE.Mesh(createBeveledBoxGeometry(0.82, 0.76, 0.12, 0.025), icingMat);
      frame.position.set(wx, 0.96, 1.13);
      const bay = new THREE.Mesh(createBeveledBoxGeometry(0.68, 0.64, 0.14, 0.02), lodgeWinMat);
      bay.position.set(wx, 0.96, 1.15);
      const sill = createPillowySnowRoof(0.88, 0.28, 0.10, snowMat, wx > 0 ? 81 : 82);
      sill.position.set(wx, 0.58, 1.22);
      g.add(frame, bay, sill);
    }

    // IRREGULAR SCULPTED RIVER-STONE HEARTH CHIMNEY with clay chimney pots!
    const stoneChimney = createRiverStoneChimney(0.64, 2.98, 0.64, snowMat, gingerbreadDarkMat, 17);
    stoneChimney.position.set(1.56, 0.14, -0.24);
    g.add(stoneChimney);

    // Split cedar firewood stack tucked beneath a snowy timber lean-to
    const logMat = new THREE.MeshStandardMaterial({ color: 0x6b3d1e, roughness: 0.9 });
    const logGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.54, 9);
    logGeo.rotateZ(Math.PI / 2);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4 - row; col++) {
        const log = new THREE.Mesh(logGeo, logMat);
        log.position.set(-1.12, 0.28 + row * 0.11, 1.38 + (col + row * 0.5) * 0.13);
        g.add(log);
      }
    }

    const lodgeGift1 = createWrappedGift([0.36, 0.30, 0.36], 0x207058, 0xf2ca68);
    lodgeGift1.position.set(0.92, 0.22, 1.50);
    lodgeGift1.rotation.y = -0.35;
    const lodgeGift2 = createWrappedGift([0.28, 0.24, 0.28], 0xc4303e, 0xf6e6c2);
    lodgeGift2.position.set(1.26, 0.22, 1.40);
    lodgeGift2.rotation.y = 0.4;
    g.add(lodgeGift1, lodgeGift2);

    const lantern = makePorchLantern();
    lantern.group.position.set(-0.56, 0.16, 1.50);
    g.add(lantern.group);

    const deliveredParcel = createWrappedGift([0.46, 0.34, 0.40], 0x58b892, 0xf4cf72);
    deliveredParcel.position.set(0.18, 0.22, 1.58);
    deliveredParcel.visible = false;
    g.add(deliveredParcel);

    tagInteractive(g, { kind: "landmark", id: "c" });
    clickableRoots.push(g);
    dioramaRoot.add(g);
    g.updateMatrixWorld(true);
    const chimneyTop = new THREE.Vector3(1.56, 3.55, -0.24).applyMatrix4(g.matrixWorld);

    landmarks.push({
      id: "c",
      group: g,
      windowMats,
      porchLight: lantern.light,
      porchLanternMat: lantern.mat,
      deliveredParcel,
      chimneyTop,
      baseIntensity: 0.7,
      pulseTimer: 0,
      baseY: route.buildingPos[1],
    });
  }

  // =========================================================================
  // VICTORIAN BRASS & WROUGHT-IRON LAMPPOSTS + CATENARY FAIRY STRING LIGHTS
  // =========================================================================
  const lamppostCoords: Array<[number, number]> = [
    [-2.75, 1.75],
    [2.75, 1.75],
    [-3.15, -2.35],
    [3.05, -2.15],
    [-2.45, 4.95],
    [2.45, 4.95],
  ];
  const lampTops: THREE.Vector3[] = [];
  const lamppostLights: THREE.PointLight[] = [];

  lamppostCoords.forEach(([lx, lz], idx) => {
    const gy = groundY(lx, lz);
    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xffefc4,
      emissive: 0xffad42,
      emissiveIntensity: 1.85,
      roughness: 0.16,
    });
    const lamp = createVictorianLamppost(2.26, ironMat, brassMat, globeMat, snowMat);
    lamp.position.set(lx, gy, lz);
    lamp.rotation.y = idx * 0.8;

    if (idx < 4) {
      const pl = new THREE.PointLight(0xffb454, 1.1, 7.6, 1.7);
      pl.position.y = 2.52;
      lamp.add(pl);
      lamppostLights.push(pl);
    }

    fairyBulbs.push({ mat: globeMat, phase: idx * 0.85, baseIntensity: 1.85 });
    dioramaRoot.add(lamp);
    lampTops.push(new THREE.Vector3(lx, gy + 2.30, lz));
  });

  const wirePairs: Array<[THREE.Vector3, THREE.Vector3]> = [
    [lampTops[4], lampTops[0]],
    [lampTops[5], lampTops[1]],
    [lampTops[0], lampTops[2]],
    [lampTops[1], lampTops[3]],
    [lampTops[0], lampTops[1]],
    [lampTops[2], lampTops[3]],
  ];
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e2528, roughness: 0.8 });

  wirePairs.forEach(([a, b], pairIdx) => {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.42;
    const cat = new THREE.CatmullRomCurve3([a, mid, b]);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(cat, 18, 0.014, 5, false), wireMat);
    dioramaRoot.add(wire);

    const bulbsOnSpan = 7;
    for (let i = 1; i < bulbsOnSpan; i++) {
      const u = i / bulbsOnSpan;
      const p = cat.getPointAt(u);
      const bMat = new THREE.MeshStandardMaterial({
        color: 0xfff4d6,
        emissive: (i + pairIdx) % 3 === 0 ? 0xff8d48 : 0xffc663,
        emissiveIntensity: 1.7,
        roughness: 0.2,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), bMat);
      bulb.position.set(p.x, p.y - 0.05, p.z);
      dioramaRoot.add(bulb);
      fairyBulbs.push({ mat: bMat, phase: pairIdx * 1.1 + i * 0.55, baseIntensity: 1.7 });
    }
  });

  // =========================================================================
  // OUTER ALPINE EVERGREENS & CANDY-CANE ACCENTS
  // =========================================================================
  const evergreenPlacements: Array<[number, number, number]> = [
    [-8.4, -2.8, 1.32],
    [-7.8, -5.0, 1.48],
    [-6.1, -6.9, 1.38],
    [-3.6, -7.8, 1.25],
    [-1.2, -8.2, 1.52],
    [1.4, -8.3, 1.42],
    [4.4, -7.4, 1.36],
    [6.8, -5.8, 1.42],
    [8.2, -3.4, 1.28],
    [8.7, -0.8, 1.18],
    [8.4, 3.2, 1.22],
    [6.9, 5.4, 1.08],
    [4.5, 6.9, 0.96],
    [-8.6, 2.3, 1.24],
    [-7.4, 4.9, 1.12],
    [-5.1, 6.6, 0.98],
    [-1.9, -6.2, 1.14],
    [1.3, -6.3, 1.18],
    [-6.6, -3.4, 1.06],
    [6.6, -2.5, 1.10],
  ];
  evergreenPlacements.forEach(([tx, tz, scVal], i) => {
    const pine = createSnowFlockedPine(scVal, i + 1, snowMat);
    pine.position.set(tx, groundY(tx, tz) - 0.04, tz);
    pine.rotation.y = i * 1.15;
    dioramaRoot.add(pine);
  });

  for (const [cx, cz, ry] of [
    [-2.85, 7.65, 0.2],
    [1.75, 7.65, Math.PI - 0.2],
    [-3.1, 3.6, 0.5],
    [3.1, 3.6, Math.PI - 0.5],
  ]) {
    const cane = createCandyCane(0.92, peppermintMat);
    cane.position.set(cx, groundY(cx, cz), cz);
    cane.rotation.y = ry;
    dioramaRoot.add(cane);
  }

  // =========================================================================
  // HERO BRASS & CRIMSON STEAM TRAIN (LATHE STACK, HANDRAILS, SPOKED WHEELS & ARCHED CAB)
  // =========================================================================
  const locoGroup = new THREE.Group();
  const crimsonTrainMat = new THREE.MeshStandardMaterial({
    color: 0xa21e2e,
    roughness: 0.30,
    metalness: 0.28,
  });
  const blackIronMat = new THREE.MeshStandardMaterial({
    color: 0x161d22,
    roughness: 0.38,
    metalness: 0.76,
  });

  // Beveled locomotive frame chassis + brass running boards & front buffer beam
  const chassis = new THREE.Mesh(createBeveledBoxGeometry(0.76, 0.18, 1.76, 0.03), blackIronMat);
  chassis.position.set(0, 0.24, 0);
  chassis.castShadow = true;
  locoGroup.add(chassis);

  for (const side of [-1, 1]) {
    const runningBoard = new THREE.Mesh(
      createBeveledBoxGeometry(0.10, 0.04, 1.18, 0.012),
      brassMat
    );
    runningBoard.position.set(side * 0.39, 0.36, 0.16);
    locoGroup.add(runningBoard);
  }
  const frontBufferBeam = new THREE.Mesh(
    createBeveledBoxGeometry(0.86, 0.15, 0.10, 0.02),
    crimsonTrainMat
  );
  frontBufferBeam.position.set(0, 0.26, 0.90);
  locoGroup.add(frontBufferBeam);
  for (const bx of [-0.28, 0.28]) {
    const buf = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.14, 10), brassMat);
    buf.rotation.x = Math.PI / 2;
    buf.position.set(bx, 0.26, 0.98);
    locoGroup.add(buf);
  }

  // Smooth crimson boiler barrel + riveted dark-iron smokebox + domed front door
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.06, 24), crimsonTrainMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.62, 0.22);
  boiler.castShadow = true;
  locoGroup.add(boiler);

  const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.26, 24), blackIronMat);
  smokebox.rotation.x = Math.PI / 2;
  smokebox.position.set(0, 0.62, 0.77);
  locoGroup.add(smokebox);

  const smokeDoor = new THREE.Mesh(new THREE.SphereGeometry(0.30, 18, 12), blackIronMat);
  smokeDoor.scale.set(1, 1, 0.26);
  smokeDoor.position.set(0, 0.62, 0.89);
  locoGroup.add(smokeDoor);

  for (const bz of [-0.14, 0.22, 0.56]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.022, 10, 26), brassMat);
    band.position.set(0, 0.62, bz);
    locoGroup.add(band);
  }

  // Curved TubeGeometry brass boiler handrails & turned stanchions along both sides!
  for (const side of [-1, 1]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.36, 0.72, -0.22),
      new THREE.Vector3(side * 0.36, 0.72, 0.30),
      new THREE.Vector3(side * 0.36, 0.72, 0.80),
      new THREE.Vector3(side * 0.26, 0.72, 0.90),
    ]);
    locoGroup.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 20, 0.015, 7, false), brassMat));
    for (const sz of [-0.12, 0.32, 0.74]) {
      const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.12, 6), brassMat);
      stanchion.rotation.z = Math.PI / 2;
      stanchion.position.set(side * 0.31, 0.72, sz);
      locoGroup.add(stanchion);
    }
  }

  // Flared LatheGeometry vintage diamond/balloon smokestack with brass crown rim!
  const stackBodyPts = [
    new THREE.Vector2(0.125, 0.0),
    new THREE.Vector2(0.088, 0.08),
    new THREE.Vector2(0.078, 0.28),
    new THREE.Vector2(0.115, 0.40),
    new THREE.Vector2(0.175, 0.50),
    new THREE.Vector2(0.145, 0.54),
  ];
  const stackMesh = new THREE.Mesh(new THREE.LatheGeometry(stackBodyPts, 18), blackIronMat);
  stackMesh.position.set(0, 0.88, 0.68);
  stackMesh.castShadow = true;
  const stackBrassCrown = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.026, 10, 20), brassMat);
  stackBrassCrown.rotation.x = Math.PI / 2;
  stackBrassCrown.position.set(0, 1.39, 0.68);
  locoGroup.add(stackMesh, stackBrassCrown);

  // Turned LatheGeometry rounded brass steam dome & sand dome + tiny brass locomotive bell!
  const steamDomePts = [
    new THREE.Vector2(0.165, 0.0),
    new THREE.Vector2(0.14, 0.05),
    new THREE.Vector2(0.135, 0.16),
    new THREE.Vector2(0.115, 0.24),
    new THREE.Vector2(0.065, 0.29),
    new THREE.Vector2(0.001, 0.31),
  ];
  const steamDome = new THREE.Mesh(new THREE.LatheGeometry(steamDomePts, 16), brassMat);
  steamDome.position.set(0, 0.88, 0.22);
  const sandDome = new THREE.Mesh(new THREE.LatheGeometry(steamDomePts, 16), brassMat);
  sandDome.scale.set(0.76, 0.74, 0.76);
  sandDome.position.set(0, 0.88, -0.06);
  const locoBell = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.068, 0),
        new THREE.Vector2(0.048, 0.05),
        new THREE.Vector2(0.036, 0.10),
        new THREE.Vector2(0.001, 0.115),
      ],
      12
    ),
    brassMat
  );
  locoBell.position.set(0, 0.96, 0.44);
  locoGroup.add(steamDome, sandDome, locoBell);

  // Engineer cab with beveled walls, brass-trimmed windows & CURVED ARCHED CAB ROOF!
  const cabBody = new THREE.Mesh(
    createBeveledBoxGeometry(0.84, 0.76, 0.66, 0.032),
    crimsonTrainMat
  );
  cabBody.position.set(0, 0.70, -0.52);
  cabBody.castShadow = true;
  locoGroup.add(cabBody);

  const cabGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: 0xffb347,
    emissiveIntensity: 1.75,
    roughness: 0.2,
  });
  const cabWinL = new THREE.Mesh(createBeveledBoxGeometry(0.87, 0.30, 0.34, 0.015), cabGlowMat);
  cabWinL.position.set(0, 0.80, -0.52);
  const cabWinFrameL = new THREE.Mesh(createBeveledBoxGeometry(0.855, 0.35, 0.39, 0.015), brassMat);
  cabWinFrameL.position.set(0, 0.80, -0.52);
  const cabWinFront = new THREE.Mesh(createBeveledBoxGeometry(0.54, 0.28, 0.69, 0.015), cabGlowMat);
  cabWinFront.position.set(0, 0.82, -0.52);

  // Curved arched cab roof profile (ExtrudeGeometry)
  const archRoofShape = new THREE.Shape();
  archRoofShape.moveTo(-0.50, 0);
  archRoofShape.quadraticCurveTo(0, 0.20, 0.50, 0);
  archRoofShape.lineTo(0.47, -0.055);
  archRoofShape.quadraticCurveTo(0, 0.13, -0.47, -0.055);
  archRoofShape.closePath();
  const cabRoofGeo = new THREE.ExtrudeGeometry(archRoofShape, {
    depth: 0.86,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 14,
  });
  cabRoofGeo.translate(0, 0, -0.43);
  const cabRoof = new THREE.Mesh(cabRoofGeo, brassMat);
  cabRoof.position.set(0, 1.09, -0.52);
  cabRoof.castShadow = true;

  const cabSnow = createPillowySnowRoof(0.86, 0.78, 0.08, snowMat, 91);
  cabSnow.position.set(0, 1.20, -0.52);
  locoGroup.add(cabWinFrameL, cabWinL, cabWinFront, cabRoof, cabSnow);

  // Sculpted ribbed brass cowcatcher (sloping V-frame + diagonal fender bars, zero cone!)
  const cowGroup = new THREE.Group();
  cowGroup.position.set(0, 0.10, 0.94);
  const cowBase = new THREE.Mesh(createBeveledBoxGeometry(0.76, 0.04, 0.06, 0.01), brassMat);
  cowBase.position.set(0, 0, 0);
  cowGroup.add(cowBase);
  for (let i = -3; i <= 3; i++) {
    const xBase = i * 0.105;
    const zTip = 0.34 - Math.abs(i) * 0.055;
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xBase * 0.65, 0.22, -0.04),
      new THREE.Vector3(xBase, 0.02, zTip),
    ]);
    cowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(barCurve, 4, 0.016, 6, false), brassMat));
  }
  const cowRimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, 0.02, 0.12),
    new THREE.Vector3(0, 0.02, 0.35),
    new THREE.Vector3(0.36, 0.02, 0.12),
  ]);
  cowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cowRimCurve, 12, 0.02, 6, false), brassMat));
  locoGroup.add(cowGroup);

  const locoWreath = createWreath(0.18);
  locoWreath.position.set(0, 0.60, 0.96);
  locoGroup.add(locoWreath);

  // Turned brass headlamp housing with upper sun-visor & glowing warm lens
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.19, 16), brassMat);
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 0.96, 0.88);
  const lampRim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 8, 18), brassMat);
  lampRim.position.set(0, 0.96, 0.98);
  const lampLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.102, 16),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe49e,
      emissiveIntensity: 2.6,
    })
  );
  lampLens.position.set(0, 0.96, 0.985);
  const headLight = new THREE.PointLight(0xffd27a, 1.85, 7.2, 1.6);
  headLight.position.set(0, 0.85, 1.75);
  locoGroup.add(lampHousing, lampRim, lampLens, headLight);

  // True spoked railway driving wheels + animated steel coupling rods on both sides!
  const locoWheels: THREE.Object3D[] = [];
  for (const wz of [-0.52, 0.04, 0.56]) {
    for (const side of [-1, 1]) {
      const wheel = createSpokedRailwayWheel(0.19, 0.075, 8, brassMat, steelMat, crimsonTrainMat);
      wheel.position.set(side * 0.36, 0.18, wz);
      locoGroup.add(wheel);
      locoWheels.push(wheel);
    }
  }
  const locoRods: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const rod = new THREE.Mesh(createBeveledBoxGeometry(0.026, 0.042, 1.18, 0.008), steelMat);
    rod.position.set(side * 0.415, 0.12, 0.02);
    locoGroup.add(rod);
    locoRods.push(rod);
  }
  dioramaRoot.add(locoGroup);

  const flatcarGroup = new THREE.Group();
  const flatDeck = new THREE.Mesh(createBeveledBoxGeometry(0.80, 0.14, 1.20, 0.025), walnutMat);
  flatDeck.position.y = 0.25;
  flatDeck.castShadow = true;
  const flatTrim = new THREE.Mesh(createBeveledBoxGeometry(0.84, 0.055, 1.24, 0.015), brassMat);
  flatTrim.position.y = 0.31;
  flatcarGroup.add(flatDeck, flatTrim);

  // Brass coupler link at front of flatcar
  const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8), brassMat);
  coupler.rotation.x = Math.PI / 2;
  coupler.position.set(0, 0.24, 0.72);
  flatcarGroup.add(coupler);

  const stakePts = [
    new THREE.Vector2(0.042, 0),
    new THREE.Vector2(0.028, 0.08),
    new THREE.Vector2(0.026, 0.32),
    new THREE.Vector2(0.042, 0.36),
    new THREE.Vector2(0.001, 0.39),
  ];
  const stakeGeo = new THREE.LatheGeometry(stakePts, 10);
  for (const [px, pz] of [
    [-0.36, -0.52],
    [0.36, -0.52],
    [-0.36, 0.52],
    [0.36, 0.52],
  ]) {
    const stake = new THREE.Mesh(stakeGeo, brassMat);
    stake.position.set(px, 0.32, pz);
    flatcarGroup.add(stake);
  }
  const flatWheels: THREE.Object3D[] = [];
  for (const wz of [-0.36, 0.36]) {
    for (const side of [-1, 1]) {
      const w = createSpokedRailwayWheel(0.145, 0.065, 6, brassMat, steelMat, crimsonTrainMat);
      w.position.set(side * 0.35, 0.145, wz);
      flatcarGroup.add(w);
      flatWheels.push(w);
    }
  }

  const activeParcelWrapMat = new THREE.MeshStandardMaterial({ color: 0x58b892, roughness: 0.36 });
  const activeParcelRibMat = new THREE.MeshStandardMaterial({
    color: 0xf4cf72,
    roughness: 0.22,
    metalness: 0.65,
    emissive: 0xc28a24,
    emissiveIntensity: 0.22,
  });
  const activeParcel = new THREE.Group();
  const pBox = new THREE.Mesh(
    createBeveledBoxGeometry(0.46, 0.36, 0.44, 0.032),
    activeParcelWrapMat
  );
  pBox.position.y = 0.18;
  pBox.castShadow = true;
  const pRibA = new THREE.Mesh(
    createBeveledBoxGeometry(0.49, 0.38, 0.095, 0.012),
    activeParcelRibMat
  );
  pRibA.position.y = 0.18;
  const pRibB = new THREE.Mesh(
    createBeveledBoxGeometry(0.095, 0.38, 0.47, 0.012),
    activeParcelRibMat
  );
  pRibB.position.y = 0.18;
  const pBow = createSatinRibbonBow(0.68, activeParcelRibMat);
  pBow.position.y = 0.38;
  activeParcel.add(pBox, pRibA, pRibB, pBow);
  dioramaRoot.add(flatcarGroup);
  dioramaRoot.add(activeParcel);

  // =========================================================================
  // SMOKE PUFFS & GOLDEN SPARKLE BURST POOL
  // =========================================================================
  const puffGeo = new THREE.SphereGeometry(0.16, 10, 8);
  for (let i = 0; i < 48; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xdce8f5,
      roughness: 0.95,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    smokePuffs.push({
      mesh,
      origin: new THREE.Vector3(),
      age: 0,
      life: 1.8,
      driftX: 0,
      driftZ: 0,
      scale0: 0.6,
      active: false,
    });
  }

  let nextSmokeIdx = 0;
  function spawnSmoke(origin: THREE.Vector3, scale0: number, life: number) {
    const p = smokePuffs[nextSmokeIdx];
    nextSmokeIdx = (nextSmokeIdx + 1) % smokePuffs.length;
    p.origin.copy(origin);
    p.age = 0;
    p.life = life;
    p.scale0 = scale0;
    p.driftX = (Math.random() - 0.5) * 0.45 + 0.14;
    p.driftZ = (Math.random() - 0.5) * 0.45 - 0.08;
    p.active = true;
    p.mesh.visible = true;
    p.mesh.position.copy(origin);
  }

  const sparkleGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (let i = 0; i < 44; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffe484 : 0xffb347,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(sparkleGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    sparkleParticles.push({
      mesh,
      vel: new THREE.Vector3(),
      age: 0,
      life: 1.2,
      active: false,
    });
  }

  let nextSparkleCursor = 0;
  function triggerSparkleBurst(pos: THREE.Vector3, count = 22) {
    for (let i = 0; i < count; i++) {
      const sp = sparkleParticles[(nextSparkleCursor + i) % sparkleParticles.length];
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.45;
      const spd = 0.85 + Math.random() * 1.95;
      sp.vel.set(Math.cos(a) * spd, 1.4 + Math.random() * 2.1, Math.sin(a) * spd);
      sp.age = 0;
      sp.life = 0.85 + Math.random() * 0.65;
      sp.active = true;
      sp.mesh.visible = true;
      sp.mesh.position.copy(pos);
      sp.mesh.scale.setScalar(1.05);
    }
    nextSparkleCursor = (nextSparkleCursor + count) % sparkleParticles.length;
  }

  // Dazzling 3D Golden & Holiday Finale Fireworks Pool (erupting over the valley at 3/3!)
  interface FireworkSpark {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    age: number;
    life: number;
    active: boolean;
  }
  const fireworkSparks: FireworkSpark[] = [];
  const fwGeo = new THREE.SphereGeometry(0.15, 7, 7);
  const fwPalette = [0xffe88c, 0xffb347, 0x74f2c0, 0xff7888, 0xfff8dc];
  for (let i = 0; i < 160; i++) {
    const fwMat = new THREE.MeshBasicMaterial({
      color: fwPalette[i % fwPalette.length],
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(fwGeo, fwMat);
    mesh.visible = false;
    scene.add(mesh);
    fireworkSparks.push({
      mesh,
      vel: new THREE.Vector3(),
      age: 0,
      life: 1.8,
      active: false,
    });
  }
  let fwCursor = 0;
  let fwLaunchTimer = 0;
  const fwZones: Array<[number, number, number]> = [
    [-5.2, 7.2, -7.8],
    [0.0, 8.2, -8.5],
    [5.2, 7.1, -7.6],
    [-2.6, 8.0, -8.8],
    [2.8, 7.8, -8.2],
  ];
  let fwZoneIdx = 0;

  function launchFireworkBurst() {
    const [fx, fy, fz] = fwZones[fwZoneIdx % fwZones.length];
    fwZoneIdx += 1;
    const burstColor = fwPalette[fwZoneIdx % fwPalette.length];
    const origin = new THREE.Vector3(
      fx + (Math.random() - 0.5) * 1.4,
      fy + (Math.random() - 0.5) * 1.1,
      fz + (Math.random() - 0.5) * 1.2
    );
    const count = 28;
    for (let i = 0; i < count; i++) {
      const sp = fireworkSparks[(fwCursor + i) % fireworkSparks.length];
      // Spherical golden chrysanthemum burst!
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 2.1 + Math.random() * 2.4;
      sp.vel.set(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 0.85,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      sp.age = 0;
      sp.life = 1.45 + Math.random() * 0.75;
      sp.active = true;
      sp.mesh.visible = true;
      sp.mesh.position.copy(origin);
      sp.mesh.scale.setScalar(1.25);
      (sp.mesh.material as THREE.MeshBasicMaterial).color.setHex(
        i % 4 === 0 ? 0xfff7dc : burstColor
      );
    }
    fwCursor = (fwCursor + count) % fireworkSparks.length;
  }

  // =========================================================================
  // 3D SNOWFALL + SWIRLING SNOW FLURRY + FINALE GOLDEN STARDUST
  // =========================================================================
  const snowCount = 520;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 28;
    snowPos[i * 3 + 1] = Math.random() * 14.5 + 0.5;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 28;
    snowVel[i * 3] = (Math.random() - 0.5) * 0.35;
    snowVel[i * 3 + 1] = -(0.55 + Math.random() * 0.65);
    snowVel[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
  }
  const snowPointsGeo = new THREE.BufferGeometry();
  snowPointsGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snowPointsMat = new THREE.PointsMaterial({
    map: textures.snowflakeMap,
    color: 0xe6f2ff,
    size: 0.24,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const snowPoints = new THREE.Points(snowPointsGeo, snowPointsMat);
  scene.add(snowPoints);

  const goldCount = 170;
  const goldPos = new Float32Array(goldCount * 3);
  const goldPhase = new Float32Array(goldCount);
  for (let i = 0; i < goldCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 0.6 + Math.random() * 8.5;
    goldPos[i * 3] = Math.cos(a) * rad;
    goldPos[i * 3 + 1] = Math.random() * 8.8 + 0.6;
    goldPos[i * 3 + 2] = Math.sin(a) * rad;
    goldPhase[i] = Math.random() * Math.PI * 2;
  }
  const goldGeo = new THREE.BufferGeometry();
  goldGeo.setAttribute("position", new THREE.BufferAttribute(goldPos, 3));
  const goldMat = new THREE.PointsMaterial({
    map: textures.softGlowMap,
    color: 0xffd670,
    size: 0.34,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const goldPoints = new THREE.Points(goldGeo, goldMat);
  scene.add(goldPoints);

  // =========================================================================
  // INTERACTIVE STATE, RAYCASTING, PLAYFUL TRIGGERS & TRAIN POSITIONING
  // =========================================================================
  let selectedSwitchIdx = 0;
  let deliveredState: boolean[] = [false, false, false];
  let reducedMotion = false;
  let trip: TripState | null = null;
  const idleTrainU = 0.14;
  let currentTrainU = idleTrainU;
  let currentTrainBranch = 0;
  let wheelAngle = 0;
  let smokeTimer = 0;
  let chimneyTimer = 0;
  let finaleMix = 0;
  let flurryTimer = 0;
  let clockSpinBoost = 0;
  let clockAngleAccum = 0;
  let treeCycleIdx = 0;

  let activeCameraPreset: CameraPresetId | null = "overview";
  let camTransition: {
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    startTime: number;
    durationMs: number;
  } | null = null;

  controls.addEventListener("start", () => {
    camTransition = null;
    if (activeCameraPreset !== null) {
      activeCameraPreset = null;
      callbacks.onCameraPresetChange?.(null);
    }
  });

  function triggerLandmarkPlayfulEffect(id: SwitchId) {
    const idx = routeIndexById(id);
    const lm = landmarks[idx];
    if (!lm) return;
    lm.pulseTimer = 2.4;

    if (id === "a" && lm.chimneyTop) {
      // Sugarplum Bakery puffs a joyful volley of sweet chimney smoke + warm sparkles!
      for (let i = 0; i < 6; i++) {
        const offset = new THREE.Vector3(
          (Math.random() - 0.5) * 0.22,
          i * 0.14,
          (Math.random() - 0.5) * 0.22
        );
        spawnSmoke(lm.chimneyTop.clone().add(offset), 0.72 + i * 0.08, 2.2 + i * 0.22);
      }
      triggerSparkleBurst(new THREE.Vector3(...ROUTES[0].dropPos).add(new THREE.Vector3(0, 0.9, 0)), 16);
    } else if (id === "b") {
      // Clocktower Post spins hands merrily and flashes a golden belfry chime burst!
      clockSpinBoost = 2.6;
      if (lm.belfryPos) {
        triggerSparkleBurst(lm.belfryPos, 24);
      }
    } else if (id === "c" && lm.chimneyTop) {
      // Evergreen Lodge stokes its cedar hearth with warm amber flare + hearth smoke!
      for (let i = 0; i < 6; i++) {
        const offset = new THREE.Vector3(
          (Math.random() - 0.5) * 0.22,
          i * 0.14,
          (Math.random() - 0.5) * 0.22
        );
        spawnSmoke(lm.chimneyTop.clone().add(offset), 0.75 + i * 0.08, 2.3 + i * 0.22);
      }
      triggerSparkleBurst(new THREE.Vector3(...ROUTES[2].dropPos).add(new THREE.Vector3(0, 0.85, 0)), 18);
    }
  }

  function triggerOrnamentPlayfulEffect(brand: OrnamentBrand, preferredSwayIdx?: number) {
    const targetItem =
      preferredSwayIdx !== undefined
        ? swayItems[preferredSwayIdx]
        : swayItems.find((s) => s.brand === brand && s.source === "tree") ??
          swayItems.find((s) => s.brand === brand);
    if (!targetItem) return;
    targetItem.spinBoost = 2.2;
    const worldPos = new THREE.Vector3();
    targetItem.object.getWorldPosition(worldPos);
    triggerSparkleBurst(worldPos, 24);
  }

  // Raycasting for direct playful clicks & pointer hover feedback
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDownTime = 0;

  function findInteractiveHit(clientX: number, clientY: number): InteractiveTag | null {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(clickableRoots, true);
    for (const hit of hits) {
      const tag = hit.object.userData?.interactive as InteractiveTag | undefined;
      if (tag) return tag;
    }
    return null;
  }

  const onPointerDown = (e: PointerEvent) => {
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    pointerDownTime = performance.now();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.buttons !== 0) return;
    const hit = findInteractiveHit(e.clientX, e.clientY);
    renderer.domElement.style.cursor = hit ? "pointer" : "grab";
  };

  const onPointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    void pointerDownTime;
    if (dist > 9) return;

    const hit = findInteractiveHit(e.clientX, e.clientY);
    if (!hit) return;

    if (hit.kind === "landmark") {
      triggerLandmarkPlayfulEffect(hit.id);
      callbacks.onLandmarkClick?.(hit.id);
    } else if (hit.kind === "ornament") {
      triggerOrnamentPlayfulEffect(hit.brand, hit.swayIdx);
      callbacks.onOrnamentClick?.(hit.brand, hit.source);
    } else if (hit.kind === "tree") {
      const brand = BRAND_ORDER[treeCycleIdx % BRAND_ORDER.length];
      treeCycleIdx += 1;
      triggerOrnamentPlayfulEffect(brand);
      callbacks.onOrnamentClick?.(brand, "tree");
    }
  };

  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerup", onPointerUp);

  function placeTrainAt(branchIdx: number, u: number) {
    const curve = trackCurves[branchIdx] ?? trackCurves[0];
    const clampedU = Math.max(0.08, Math.min(0.96, u));
    const pos = curve.getPointAt(clampedU);
    const tan = curve.getTangentAt(clampedU).normalize();

    locoGroup.position.set(pos.x, pos.y + 0.04, pos.z);
    locoGroup.rotation.y = Math.atan2(tan.x, tan.z);

    const carU = Math.max(0.005, clampedU - 0.135);
    const carPos = curve.getPointAt(carU);
    const carTan = curve.getTangentAt(carU).normalize();
    flatcarGroup.position.set(carPos.x, carPos.y + 0.04, carPos.z);
    flatcarGroup.rotation.y = Math.atan2(carTan.x, carTan.z);
  }

  function updateSwitchVisuals() {
    const route = ROUTES[selectedSwitchIdx] ?? ROUTES[0];
    switchLampMat.emissive.set(route.accent);
    switchLampMat.color.set(route.accent);
    const leverTargets = [-0.46, 0.0, 0.46];
    switchLeverPivot.rotation.z = leverTargets[selectedSwitchIdx] ?? 0;
  }

  function updateLandmarkLights(nowSec: number, dt: number) {
    const allDone = deliveredState.every(Boolean);
    if (clockSpinBoost > 0) {
      clockSpinBoost = Math.max(0, clockSpinBoost - dt);
    }
    const clockSpeed = (deliveredState[1] ? 0.36 : 0.16) + (reducedMotion ? 0 : clockSpinBoost * 2.8);
    clockAngleAccum += dt * clockSpeed;

    landmarks.forEach((lm, idx) => {
      const done = deliveredState[idx];
      if (lm.pulseTimer > 0) {
        lm.pulseTimer = Math.max(0, lm.pulseTimer - dt);
      }
      const clickFlash = lm.pulseTimer > 0 ? Math.sin(lm.pulseTimer * Math.PI * 3.0) * 0.5 + 0.5 : 0;
      const pulse = Math.sin(nowSec * 2.1 + idx * 1.4) * 0.06;

      const targetWin =
        (done ? 1.52 + (allDone ? 0.25 : 0) : lm.baseIntensity) +
        pulse +
        clickFlash * 0.85;
      for (const wm of lm.windowMats) {
        wm.emissiveIntensity = targetWin;
      }

      lm.porchLight.intensity =
        (done ? 2.6 + (allDone ? 0.55 : 0) : 0.95) + clickFlash * 2.2;
      lm.porchLanternMat.emissiveIntensity =
        (done ? 2.45 : 1.45) + clickFlash * 1.85;
      lm.deliveredParcel.visible = done;

      // Subtle playful celebratory bounce when clicked!
      if (!reducedMotion && lm.pulseTimer > 1.85) {
        const b = (lm.pulseTimer - 1.85) / 0.55;
        lm.group.position.y = lm.baseY + Math.sin(b * Math.PI) * 0.12;
      } else {
        lm.group.position.y = lm.baseY;
      }

      if (lm.clockHourHands && lm.clockMinuteHands) {
        const minAngle = -clockAngleAccum;
        const hourAngle = -(Math.PI * 1.85 + clockAngleAccum * 0.083);
        for (const h of lm.clockHourHands) h.rotation.z = hourAngle;
        for (const m of lm.clockMinuteHands) m.rotation.z = minAngle;
      }
    });
  }

  placeTrainAt(0, idleTrainU);
  updateSwitchVisuals();
  activeParcel.position.set(
    flatcarGroup.position.x,
    flatcarGroup.position.y + 0.34,
    flatcarGroup.position.z
  );

  // =========================================================================
  // RESIZE & CONTEXT LOSS HANDLING
  // =========================================================================
  let width = Math.max(1, container.clientWidth);
  let height = Math.max(1, container.clientHeight);

  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloomPass.resolution.set(width, height);
  }
  resize();

  const ro = new ResizeObserver(() => resize());
  ro.observe(container);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    callbacks.onContextLost?.();
  };
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);

  // =========================================================================
  // SCREEN-SPACE MARKER PROJECTION
  // =========================================================================
  const projVec = new THREE.Vector3();
  let lastMarkerPush = 0;

  function emitMarkers(nowMs: number) {
    if (!callbacks.onMarkers) return;
    if (nowMs - lastMarkerPush < 48) return;
    lastMarkerPush = nowMs;

    const out: ScreenMarker[] = ROUTES.map((route: RouteStop) => {
      projVec.set(...route.pinPos).project(camera);
      const visible =
        projVec.z > -1 &&
        projVec.z < 1 &&
        Math.abs(projVec.x) <= 1.05 &&
        Math.abs(projVec.y) <= 1.05;
      return {
        id: route.id,
        code: route.code,
        x: (projVec.x * 0.5 + 0.5) * width,
        y: (-projVec.y * 0.5 + 0.5) * height,
        visible,
      };
    });
    callbacks.onMarkers(out);
  }

  // =========================================================================
  // MAIN ANIMATION LOOP
  // =========================================================================
  let rafId = 0;
  let lastFrameMs = performance.now();
  let disposed = false;

  const stackWorld = new THREE.Vector3();
  const parcelDropVec = new THREE.Vector3();
  const followDesiredPos = new THREE.Vector3();
  const followDesiredTarget = new THREE.Vector3();

  function animate(nowMs: number) {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    const nowSec = nowMs * 0.001;
    const allDone = deliveredState.every(Boolean);

    const targetFinale = allDone ? 1 : 0;
    finaleMix += (targetFinale - finaleMix) * Math.min(1, dt * 2.2);

    if (flurryTimer > 0) {
      flurryTimer = Math.max(0, flurryTimer - dt);
    }
    const flurryMix = clamp01(flurryTimer / 1.2);

    // Subtle festive snowglobe wobble during initial shake of a Snow Flurry!
    if (!reducedMotion && flurryTimer > 3.6) {
      const shakePhase = (flurryTimer - 3.6) / 1.0;
      dioramaRoot.rotation.z = Math.sin(nowSec * 22) * 0.016 * shakePhase;
      dioramaRoot.rotation.x = Math.cos(nowSec * 19) * 0.012 * shakePhase;
    } else {
      dioramaRoot.rotation.z *= 0.85;
      dioramaRoot.rotation.x *= 0.85;
    }

    // 1. Update Train Trip & Parcel Delivery Arc
    let trainSpeed = 0;
    const allConsignmentsDone = allDone && !trip;

    if (trip) {
      const elapsed = nowMs - trip.startTime;
      const route = ROUTES[trip.routeIndex];
      currentTrainBranch = trip.routeIndex;

      if (trip.willDeliver) {
        if (elapsed < TIMINGS.arrivalMs) {
          const p = easeInOutCubic(elapsed / TIMINGS.arrivalMs);
          const nextU = idleTrainU + p * (0.94 - idleTrainU);
          trainSpeed = Math.abs(nextU - currentTrainU) / dt;
          currentTrainU = nextU;
          placeTrainAt(currentTrainBranch, currentTrainU);
          activeParcel.visible = true;
          activeParcel.position.set(
            flatcarGroup.position.x,
            flatcarGroup.position.y + 0.34,
            flatcarGroup.position.z
          );
          activeParcel.rotation.y = flatcarGroup.rotation.y;
        } else if (elapsed < TIMINGS.arrivalMs + TIMINGS.transferMs) {
          currentTrainU = 0.94;
          placeTrainAt(currentTrainBranch, currentTrainU);
          const p = easeOutCubic((elapsed - TIMINGS.arrivalMs) / TIMINGS.transferMs);
          parcelDropVec.set(...route.dropPos);

          activeParcel.visible = true;
          activeParcel.position.lerpVectors(
            new THREE.Vector3(
              flatcarGroup.position.x,
              flatcarGroup.position.y + 0.36,
              flatcarGroup.position.z
            ),
            parcelDropVec,
            p
          );
          activeParcel.position.y += Math.sin(p * Math.PI) * 1.45;
          activeParcel.rotation.y += dt * 4.2;

          if (p > 0.85 && !trip.sparkleFired) {
            trip.sparkleFired = true;
            triggerSparkleBurst(parcelDropVec, 28);
          }
        } else if (elapsed < TIMINGS.deliveryMs) {
          if (!trip.parcelDeliveredVisual) {
            trip.parcelDeliveredVisual = true;
            landmarks[trip.routeIndex].deliveredParcel.visible = true;
          }
          activeParcel.visible = false;
          const returnDur = TIMINGS.deliveryMs - (TIMINGS.arrivalMs + TIMINGS.transferMs);
          const p = easeInOutCubic((elapsed - (TIMINGS.arrivalMs + TIMINGS.transferMs)) / returnDur);
          const nextU = 0.94 - p * (0.94 - idleTrainU);
          trainSpeed = Math.abs(nextU - currentTrainU) / dt;
          currentTrainU = nextU;
          placeTrainAt(currentTrainBranch, currentTrainU);
        } else {
          currentTrainU = idleTrainU;
          placeTrainAt(selectedSwitchIdx, currentTrainU);
          trip = null;
        }
      } else {
        const half = TIMINGS.tripMs * 0.5;
        if (elapsed < half) {
          const p = easeInOutCubic(elapsed / half);
          const nextU = idleTrainU + p * (0.90 - idleTrainU);
          trainSpeed = Math.abs(nextU - currentTrainU) / dt;
          currentTrainU = nextU;
        } else if (elapsed < TIMINGS.tripMs) {
          const p = easeInOutCubic((elapsed - half) / half);
          const nextU = 0.90 - p * (0.90 - idleTrainU);
          trainSpeed = Math.abs(nextU - currentTrainU) / dt;
          currentTrainU = nextU;
        } else {
          currentTrainU = idleTrainU;
          trip = null;
        }
        placeTrainAt(currentTrainBranch, currentTrainU);
        activeParcel.visible = !allDone;
        activeParcel.position.set(
          flatcarGroup.position.x,
          flatcarGroup.position.y + 0.34,
          flatcarGroup.position.z
        );
        activeParcel.rotation.y = flatcarGroup.rotation.y;
      }
    } else {
      placeTrainAt(selectedSwitchIdx, idleTrainU);
      activeParcel.visible = !allConsignmentsDone;
      activeParcel.position.set(
        flatcarGroup.position.x,
        flatcarGroup.position.y + 0.34,
        flatcarGroup.position.z
      );
      activeParcel.rotation.y = flatcarGroup.rotation.y;
    }

    if (!reducedMotion) {
      wheelAngle += trainSpeed * dt * 11.0;
      for (const w of locoWheels) w.rotation.x = wheelAngle;
      for (const w of flatWheels) w.rotation.x = wheelAngle * 1.25;
      for (const rod of locoRods) {
        rod.position.y = 0.18 - Math.cos(wheelAngle) * 0.075;
        rod.position.z = 0.02 - Math.sin(wheelAngle) * 0.075;
      }

      smokeTimer += dt * (trainSpeed > 0.05 ? 5.2 : 1.5);
      if (smokeTimer >= 1) {
        smokeTimer = 0;
        stackWorld.set(0, 1.42, 0.68).applyMatrix4(locoGroup.matrixWorld);
        spawnSmoke(stackWorld, 0.55, 1.65);
      }

      chimneyTimer += dt * 1.65;
      if (chimneyTimer >= 1) {
        chimneyTimer = 0;
        for (const lm of landmarks) {
          if (lm.chimneyTop) {
            spawnSmoke(lm.chimneyTop, 0.65, 2.5);
          }
        }
      }
    }

    // 2. Update Smoke Puffs & Sparkles
    for (const p of smokePuffs) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const u = p.age / p.life;
      p.mesh.position.set(
        p.origin.x + p.driftX * p.age,
        p.origin.y + p.age * 0.85,
        p.origin.z + p.driftZ * p.age
      );
      p.mesh.scale.setScalar(p.scale0 + u * 1.45);
      (p.mesh.material as THREE.MeshStandardMaterial).opacity = Math.sin(u * Math.PI) * 0.38;
    }

    for (const sp of sparkleParticles) {
      if (!sp.active) continue;
      sp.age += dt;
      if (sp.age >= sp.life) {
        sp.active = false;
        sp.mesh.visible = false;
        continue;
      }
      const u = sp.age / sp.life;
      sp.vel.y -= 3.6 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.mesh.rotation.y += dt * 6;
      sp.mesh.scale.setScalar(Math.max(0.01, 1 - u));
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - u;
    }

    // 3. Ornament Sway + Click Twirls, Factory Topper Glow, Fairy Twinkle & Aurora
    if (!reducedMotion) {
      for (const s of swayItems) {
        if (s.spinBoost > 0) {
          s.spinBoost = Math.max(0, s.spinBoost - dt * 1.15);
        }
        const breezeMult = 1 + flurryMix * 2.1;
        s.object.rotation.z = s.baseRotZ + Math.sin(nowSec * 1.4 + s.phase) * s.amp * breezeMult;
        s.object.rotation.x =
          s.baseRotX + Math.cos(nowSec * 0.95 + s.phase) * s.amp * 0.45 * breezeMult;
        if (s.source === "topper") {
          s.object.rotation.y = Math.sin(nowSec * 0.55) * 0.35 + s.spinBoost * Math.PI * 1.4;
        } else {
          s.object.rotation.y = s.baseRotY + s.spinBoost * Math.PI * 1.5;
        }
      }

      topperLight.intensity =
        2.5 + finaleMix * 2.4 + flurryMix * 0.9 + Math.sin(nowSec * (allDone ? 4.2 : 1.9)) * 0.4;

      const twinkleFreq = 2.4 + finaleMix * 3.6 + flurryMix * 2.5;
      for (const b of fairyBulbs) {
        b.mat.emissiveIntensity =
          b.baseIntensity +
          finaleMix * 0.95 +
          flurryMix * 0.45 +
          Math.sin(nowSec * twinkleFreq + b.phase) * (0.35 + finaleMix * 0.35);
      }

      for (const pl of lamppostLights) {
        pl.intensity = 1.1 + finaleMix * 1.15;
      }

      for (const ar of auroraRibbons) {
        const posAttr = ar.mesh.geometry.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const px = posAttr.getX(i);
          const wave = Math.sin(px * 0.14 + nowSec * 0.78 + ar.phase) * 1.45;
          const lift = Math.cos(px * 0.11 + nowSec * 0.52 + ar.phase) * 0.55;
          posAttr.setZ(i, ar.baseZ[i] + wave);
          posAttr.setY(i, ar.baseY[i] + lift);
        }
        posAttr.needsUpdate = true;
        ar.mat.opacity = 0.22 + finaleMix * 0.34 + flurryMix * 0.12 + Math.sin(nowSec * 0.9 + ar.phase) * 0.04;
      }

      // 3D Snowfall + Swirling Snow Flurry Vortex!
      snowPointsMat.size = 0.24 + flurryMix * 0.14;
      snowPointsMat.opacity = 0.78 + flurryMix * 0.2;
      const spAttr = snowPointsGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let sx = spAttr.getX(i);
        let sy = spAttr.getY(i);
        let sz = spAttr.getZ(i);

        if (flurryMix > 0.02) {
          // Swirl snowflakes in a magical snowglobe vortex around the village!
          const swirlAngle = dt * 1.85 * flurryMix;
          const cosA = Math.cos(swirlAngle);
          const sinA = Math.sin(swirlAngle);
          const rx = sx * cosA - sz * sinA;
          const rz = sx * sinA + sz * cosA;
          sx = rx + Math.sin(nowSec * 3.1 + i) * 1.1 * flurryMix * dt;
          sz = rz + Math.cos(nowSec * 2.8 + i) * 1.1 * flurryMix * dt;
          sy += (snowVel[i * 3 + 1] * (1 + flurryMix * 1.4) + Math.sin(nowSec * 4 + i) * 0.9 * flurryMix) * dt;
        } else {
          sx += (snowVel[i * 3] + Math.sin(nowSec * 0.6 + i) * 0.15) * dt;
          sy += snowVel[i * 3 + 1] * dt;
          sz += (snowVel[i * 3 + 2] + Math.cos(nowSec * 0.5 + i) * 0.12) * dt;
        }

        if (sy < 0.15) {
          sy = 14.5;
          sx = (Math.random() - 0.5) * 28;
          sz = (Math.random() - 0.5) * 28;
        } else if (sy > 15.2) {
          sy = 1.2;
        }
        spAttr.setXYZ(i, sx, sy, sz);
      }
      spAttr.needsUpdate = true;

      // Dazzling 3D Finale Fireworks erupting over the alpine valley!
      if (allDone) {
        fwLaunchTimer -= dt;
        if (fwLaunchTimer <= 0) {
          launchFireworkBurst();
          if (Math.random() > 0.45) launchFireworkBurst();
          fwLaunchTimer = 0.85 + Math.random() * 0.45;
        }
      }
      for (const fw of fireworkSparks) {
        if (!fw.active) continue;
        fw.age += dt;
        if (fw.age >= fw.life) {
          fw.active = false;
          fw.mesh.visible = false;
          continue;
        }
        const u = fw.age / fw.life;
        fw.vel.multiplyScalar(Math.max(0.92, 1 - dt * 1.35));
        fw.vel.y -= 2.4 * dt;
        fw.mesh.position.addScaledVector(fw.vel, dt);
        fw.mesh.scale.setScalar(Math.max(0.05, (1 - u * 0.85) * 1.25));
        (fw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * (1 - u);
      }

      // Golden Finale & Snow Flurry stardust shimmer
      const dustMix = Math.max(finaleMix, flurryMix * 0.72);
      goldMat.opacity = dustMix * 0.85;
      if (dustMix > 0.02) {
        const gpAttr = goldGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < goldCount; i++) {
          let gy = gpAttr.getY(i) + (0.42 + flurryMix * 0.9) * dt;
          if (gy > 9.4) gy = 0.5;
          const gx = gpAttr.getX(i) + Math.sin(nowSec * 1.6 + goldPhase[i]) * (0.24 + flurryMix * 0.7) * dt;
          const gz = gpAttr.getZ(i) + Math.cos(nowSec * 1.4 + goldPhase[i]) * (0.24 + flurryMix * 0.7) * dt;
          gpAttr.setXYZ(i, gx, gy, gz);
        }
        gpAttr.needsUpdate = true;
      }
    } else {
      goldMat.opacity = Math.max(finaleMix * 0.65, flurryMix * 0.55);
      for (const ar of auroraRibbons) {
        ar.mat.opacity = 0.22 + finaleMix * 0.28 + flurryMix * 0.12;
      }
    }

    updateLandmarkLights(nowSec, dt);

    // 4. Camera Preset Easing or Dynamic Follow-Train Tracking
    if (camTransition) {
      const p = reducedMotion
        ? 1
        : easeInOutCubic((nowMs - camTransition.startTime) / camTransition.durationMs);
      camera.position.lerpVectors(camTransition.fromPos, camTransition.toPos, p);
      controls.target.lerpVectors(camTransition.fromTarget, camTransition.toTarget, p);
      if (p >= 1) {
        camTransition = null;
      }
    } else if (activeCameraPreset === "train") {
      const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(locoGroup.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(locoGroup.quaternion);
      followDesiredTarget.copy(locoGroup.position).add(new THREE.Vector3(0, 0.78, 0));
      followDesiredPos
        .copy(locoGroup.position)
        .addScaledVector(forward, -3.4)
        .addScaledVector(right, 2.8)
        .add(new THREE.Vector3(0, 2.5, 0));
      const lerpAlpha = reducedMotion ? 1 : Math.min(1, dt * 4.2);
      camera.position.lerp(followDesiredPos, lerpAlpha);
      controls.target.lerp(followDesiredTarget, lerpAlpha);
    } else if (activeCameraPreset === "cab") {
      // First-person Engineer Cab Ride perched above the brass locomotive looking forward down the tracks!
      const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(locoGroup.quaternion);
      followDesiredPos
        .copy(locoGroup.position)
        .addScaledVector(forward, -0.55)
        .add(new THREE.Vector3(0, 1.56, 0));
      followDesiredTarget
        .copy(locoGroup.position)
        .addScaledVector(forward, 5.2)
        .add(new THREE.Vector3(0, 1.35, 0));
      const lerpAlpha = reducedMotion ? 1 : Math.min(1, dt * 6.0);
      camera.position.lerp(followDesiredPos, lerpAlpha);
      controls.target.lerp(followDesiredTarget, lerpAlpha);
    }

    controls.target.x = Math.max(-7.5, Math.min(7.5, controls.target.x));
    controls.target.y = Math.max(0.2, Math.min(6.2, controls.target.y));
    controls.target.z = Math.max(-7.5, Math.min(7.5, controls.target.z));

    controls.update();
    composer.render();
    emitMarkers(nowMs);
  }

  rafId = requestAnimationFrame(animate);

  return {
    setSwitch(id: SwitchId) {
      selectedSwitchIdx = routeIndexById(id);
      updateSwitchVisuals();
    },
    setDelivered(delivered: readonly boolean[]) {
      deliveredState = [Boolean(delivered[0]), Boolean(delivered[1]), Boolean(delivered[2])];
    },
    startTrip(id: SwitchId, willDeliver: boolean) {
      const idx = routeIndexById(id);
      selectedSwitchIdx = idx;
      updateSwitchVisuals();
      if (reducedMotion) {
        if (willDeliver) {
          landmarks[idx].deliveredParcel.visible = true;
          triggerSparkleBurst(new THREE.Vector3(...ROUTES[idx].dropPos));
        }
        trip = null;
        return;
      }
      trip = {
        routeIndex: idx,
        willDeliver,
        startTime: performance.now(),
        sparkleFired: false,
        parcelDeliveredVisual: false,
      };
    },
    cancelTrip() {
      trip = null;
      currentTrainU = idleTrainU;
      placeTrainAt(selectedSwitchIdx, idleTrainU);
    },
    setCameraPreset(presetId: CameraPresetId) {
      activeCameraPreset = presetId;
      callbacks.onCameraPresetChange?.(presetId);
      const preset = CAMERA_PRESETS.find((p) => p.id === presetId) ?? CAMERA_PRESETS[0];
      camTransition = {
        fromPos: camera.position.clone(),
        toPos: new THREE.Vector3(...preset.position),
        fromTarget: controls.target.clone(),
        toTarget: new THREE.Vector3(...preset.target),
        startTime: performance.now(),
        durationMs: 850,
      };
    },
    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
    },
    setActiveConsignmentColor(accentHex: string) {
      activeParcelWrapMat.color.set(accentHex);
    },
    triggerSnowFlurry() {
      flurryTimer = 4.6;
      triggerSparkleBurst(new THREE.Vector3(0, 3.6, -1.35), 26);
    },
    triggerLandmarkEffect(id: SwitchId) {
      triggerLandmarkPlayfulEffect(id);
    },
    triggerOrnamentSpotlight(brand: OrnamentBrand) {
      triggerOrnamentPlayfulEffect(brand);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      controls.dispose();
      composer.dispose();
      envRT.dispose();
      textures.dispose();
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          if (obj.geometry) geos.add(obj.geometry);
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => mats.add(m));
          } else if (obj.material) {
            mats.add(obj.material);
          }
        }
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
