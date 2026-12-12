import * as THREE from "three";
import { createHeirloomGlobe } from "../../components/HeirloomGlobe";
import { pipedGable, winterBoughs, winterValley } from "./winter";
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

export type TreeLightMode = "candlelight" | "aurora" | "peppermint" | "golden";
export type SkyMood = "midnight" | "starlight" | "alpenglow";

export interface VillageCallbacks {
  onMarkers?: (markers: ScreenMarker[]) => void;
  onContextLost?: () => void;
  onCameraPresetChange?: (preset: CameraPresetId | null) => void;
  onLandmarkClick?: (id: SwitchId) => void;
  onOrnamentClick?: (brand: OrnamentBrand, source: "tree" | "archway" | "topper") => void;
  onSnowmanClick?: () => void;
  onTreeLightModeChange?: (mode: TreeLightMode) => void;
  onLocomotiveWhistle?: () => void;
  onSwitchStandClick?: (nextId: SwitchId) => void;
}

export interface VillageSceneHandle {
  setInside: (value: boolean, instant?: boolean) => void;
  setSwitch: (id: SwitchId) => void;
  setDelivered: (delivered: readonly boolean[]) => void;
  startTrip: (id: SwitchId, willDeliver: boolean) => void;
  cancelTrip: () => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  setReducedMotion: (reduced: boolean) => void;
  setActiveConsignmentColor: (accentHex: string) => void;
  setSkyMood: (mood: SkyMood) => void;
  cycleTreeLightMode: () => TreeLightMode;
  playSnowman: () => void;
  triggerLocomotiveWhistle: () => void;
  triggerFireworksShow: () => void;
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
  hearthLight?: THREE.PointLight;
  bellPivot?: THREE.Group;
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
  | { kind: "tree" }
  | { kind: "snowman" }
  | { kind: "locomotive" }
  | { kind: "switch" };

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
  const innerRoll =
    Math.sin(x * 0.36 + 0.6) * Math.cos(z * 0.34 - 0.3) * 0.16 +
    Math.sin((x + z) * 0.24) * 0.11 +
    Math.max(0, -z - 4.2) * 0.06;

  // Gently rolling alpine valley beyond the village clearing, low enough to reveal distant jagged peaks & aurora
  const outerFoothill =
    r > 10.0
      ? Math.min(
          1.95,
          Math.pow((r - 10.0) / 16, 1.1) *
            (0.62 +
              Math.sin(x * 0.16 + 0.8) * Math.cos(z * 0.14 - 0.5) * 0.36 +
              Math.sin(x * 0.09 - z * 0.11) * 0.24)
        )
      : 0;

  const flatZones: Array<[number, number, number]> = [
    [0, -1.35, 2.75],
    [0, 5.6, 3.1],
    [0, 2.8, 2.2],
    [-5.85, -0.35, 2.5],
    [3.95, -4.45, 2.4],
    [5.85, 0.75, 2.5],
    [-3.95, -4.35, 2.1],
    [-2.5, 1.3, 1.8],
    [2.3, -1.0, 2.0],
    [2.7, 1.5, 1.8],
    [-1.75, 6.85, 1.9],
  ];

  let flatFactor = 1;
  for (const [fx, fz, rad] of flatZones) {
    const d = Math.hypot(x - fx, z - fz);
    if (d < rad + 1.2) {
      const k = clamp01((d - rad * 0.55) / (rad * 0.45 + 1.2));
      flatFactor = Math.min(flatFactor, k * k * (3 - 2 * k));
    }
  }

  return 0.12 + Math.max(0, innerRoll + outerFoothill) * flatFactor;
}

const createWrappedGift = createSculptedWrappedGift;
const createSnowFlockedPine = createOrganicSnowPine;
const createWreath = createSculptedWreath;

export function mountVillageScene(
  container: HTMLElement,
  callbacks: VillageCallbacks = {}
): VillageSceneHandle {
  const textures: VillageTextures = createVillageTextures();

  // Renderer — Crisp, balanced twilight exposure
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.90;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040b14);
  scene.fog = new THREE.FogExp2(0x264771, 0.0245);

  // Subtle environment reflections so brass, obsidian glass, and custom ornaments gleam without washing out shadows
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.24;
  pmrem.dispose();

  const globe = createHeirloomGlobe();
  const room = new THREE.Scene();
  room.environment = scene.environment;
  room.environmentIntensity = .22;
  room.add(globe.group);
  const lens = new THREE.OrthographicCamera(-1,1,1,-1,.1,20);
  lens.position.set(0,.94,9);
  lens.lookAt(0,0,0);
  const warm = new THREE.DirectionalLight(0xffcd8a,1.77);
  warm.position.set(-4,3,2);
  const cold = new THREE.DirectionalLight(0x8fbaff,1.73);
  cold.position.set(3,2,-3);
  const lamp = new THREE.PointLight(0xffab50,.163,1.3);
  lamp.position.set(-.25,1.4,.62);
  const trackLight = new THREE.PointLight(0xffae64,.156,1.25);
  trackLight.position.set(.52,1.37,.45);
  const softbox = new THREE.PointLight(0xffdbb0,.88,2.1);
  softbox.position.set(.44,1.02,1.67);
  room.add(warm,cold,lamp,trackLight,softbox);
  let inside = false;
  let dive = 0;
  let radius = 1, footX = 0, footY = 0;

  // Camera + OrbitControls
  const initPreset = CAMERA_PRESETS[0];
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.15, 160);
  camera.position.set(...initPreset.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = false;
  controls.target.set(...initPreset.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = true;
  controls.panSpeed = 0.65;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 3.1;
  controls.maxDistance = 26.0;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI * 0.455;
  controls.update();

  // Cinematic UnrealBloomPass — velvety dark snow with soft golden lantern & window halation
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1024, 640), 0.32, 0.47, 0.94);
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
    color: 0xffedcf,
    emissive: 0x52280d,
    emissiveIntensity: .43,
    roughness: 0.68,
    metalness: 0.02,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    map: textures.snowMap,
    bumpMap: textures.snowBump,
    bumpScale: 0.05,
    color: 0x8ea7c2,
    roughness: 0.86,
    metalness: 0.02,
  });
  const pineSnowMat = new THREE.MeshStandardMaterial({
    map: textures.snowMap,
    bumpMap: textures.snowBump,
    bumpScale: 0.04,
    color: 0x9dafdc,
    roughness: 0.88,
    metalness: 0.02,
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
  // LIGHTING — Velvety Midnight-Alpine Moonlight + Rich Golden Lantern Pools
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x4b74a8, 0x0b121b, 0.22);
  scene.add(hemiLight);

  const moonKey = new THREE.DirectionalLight(0x88b4e6, 0.56);
  moonKey.position.set(-11.5, 15.5, 10.5);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(2048, 2048);
  moonKey.shadow.camera.near = 2;
  moonKey.shadow.camera.far = 48;
  const sc = 14.0;
  moonKey.shadow.camera.left = -sc;
  moonKey.shadow.camera.right = sc;
  moonKey.shadow.camera.top = sc;
  moonKey.shadow.camera.bottom = -sc;
  moonKey.shadow.bias = -0.0005;
  moonKey.shadow.normalBias = 0.025;
  scene.add(moonKey);

  const warmRim = new THREE.DirectionalLight(0xff9c48, 0.22);
  warmRim.position.set(11.0, 7.5, -9.5);
  scene.add(warmRim);

  // Cozy golden-amber plaza glow illuminating the cobblestone square & snow around the Grand Tree
  const plazaWarmLight = new THREE.PointLight(0xff9b3e, 2.25, 11.5, 1.65);
  plazaWarmLight.position.set(0.0, 2.6, 0.5);
  scene.add(plazaWarmLight);

  // Gentle focused accent light so the 4 refined tree ornaments catch crisp specular highlights
  const ornamentFrontFill = new THREE.PointLight(0xffdfa8, 1.02, 5.4, 1.6);
  ornamentFrontFill.position.set(0.0, 2.9, 1.65);
  scene.add(ornamentFrontFill);

  // =========================================================================
  // NIGHT SKY DOME, ALPINE HORIZON PEAKS & DANCING AURORA BOREALIS
  // =========================================================================
  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: textures.skyDomeMap,
    color: new THREE.Color(0xffffff),
    side: THREE.BackSide,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(84, 40, 24), skyDomeMat);
  scene.add(skyDome);

  const moon = new THREE.Group();
  moon.position.set(-11.9,7.46,-28.5);
  const disk = new THREE.Mesh(new THREE.SphereGeometry(1.19,48,32),
    new THREE.MeshBasicMaterial({color:new THREE.Color(2.3,1.93,1.35)}));
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(9,9),
    new THREE.MeshBasicMaterial({color:0xffdb98,map:textures.softGlowMap,transparent:true,
      opacity:.45,depthWrite:false,blending:THREE.AdditiveBlending}));
  moon.add(disk,corona);
  scene.add(moon);

  const icicleMat = createCrystalIcicleMaterial();

  const mountainGroup = new THREE.Group();
  const peakCount = 20;
  for (let i = 0; i < peakCount; i++) {
    const angle = (i / peakCount) * Math.PI * 2 + 0.12;
    const dist = 34 + ((i * 7) % 11);
    const isNorthBackdrop = Math.sin(angle) < -0.35;
    const radius = 12.7 + ((i * 3) % 5) * 1.45;
    // Multi-ridge sculpted fBm alpine peaks framing the midnight horizon below the aurora
    const height = (isNorthBackdrop ? 7.3 : 10.2) + ((i * 11) % 6) * 1.08;

    const peak = createAlpineMountainMesh(radius, height, i * 1.73 + 2.1);
    peak.position.set(Math.cos(angle) * dist, -2.2, Math.sin(angle) * dist);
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
    { z: -32, y: 8.7, width: 69, height: 4.5, colorA: 0x36e0b8, colorB: 0x7af5c4, phase: 0.0 },
    { z: -35, y: 10.2, width: 77, height: 6.8, colorA: 0x4bc2e8, colorB: 0xf7cf74, phase: 2.1 },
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

  // Expansive sculpted alpine snow valley blending seamlessly into midnight-blue atmospheric fog
  const radialSegs = 80;
  const ringSegs = 40;
  const snowVerts: number[] = [];
  const snowUvs: number[] = [];
  const snowIndices: number[] = [];
  snowVerts.push(0, groundY(0, 0), 0);
  snowUvs.push(0.5, 0.5);

  for (let ring = 1; ring <= ringSegs; ring++) {
    const frac = ring / ringSegs;
    // Denser rings inside the village clearing (r <= 11), sweeping out to r = 40 into the distant peaks
    const rad = frac <= 0.62 ? (frac / 0.62) * 11.2 : 11.2 + Math.pow((frac - 0.62) / 0.38, 1.35) * 28.8;
    for (let seg = 0; seg < radialSegs; seg++) {
      const a = (seg / radialSegs) * Math.PI * 2;
      const vx = Math.cos(a) * rad;
      const vz = Math.sin(a) * rad;
      const vy = groundY(vx, vz);
      snowVerts.push(vx, vy, vz);
      snowUvs.push(0.5 + vx / 22, 0.5 + vz / 22);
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
  winterValley(dioramaRoot,snowMat,groundY);
  const shade = new THREE.MeshBasicMaterial({map:textures.softGlowMap,color:0x180e20,
    transparent:true,opacity:.74,depthWrite:false});
  for(const [x,z,size] of [...ROUTES.map(r=>[r.buildingPos[0],r.buildingPos[2],6.6]),[0,-1.35,7.2]]) {
    const patch=new THREE.Mesh(new THREE.PlaneGeometry(size,size),shade);
    patch.rotation.x=-Math.PI/2;
    patch.position.set(x,.149,z);
    dioramaRoot.add(patch);
  }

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
  const snowmanHatPivot = new THREE.Group();
  snowmanHatPivot.position.set(0.01, 0.88, -0.01);
  snowmanHatPivot.rotation.z = -0.10;
  const topHat = new THREE.Mesh(new THREE.LatheGeometry(hatPts, 16), ironMat);
  const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.018, 8, 16), scarfMat);
  hatBand.rotation.x = Math.PI / 2;
  hatBand.position.y = 0.045;
  snowmanHatPivot.add(topHat, hatBand);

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
  snowman.add(sm1, sm2, sm3, scarf, scarfTail, nose, snowmanHatPivot);
  snowman.rotation.y = 0.45;
  tagInteractive(snowman, { kind: "snowman" });
  pondGroup.add(snowman);

  // 2 charming miniature warm-lit gliding ice skaters gracefully tracing a figure-eight on the millpond
  interface PondSkater {
    group: THREE.Group;
    phase: number;
    speed: number;
    rx: number;
    rz: number;
  }
  const pondSkaters: PondSkater[] = [];
  const skaterSpecs = [
    { coatColor: 0xb82b3a, scarfColor: 0xf4dca4, phase: 0.0, speed: 0.56, rx: 1.12, rz: 0.54 },
    { coatColor: 0x1e5c52, scarfColor: 0xe66a5c, phase: Math.PI, speed: 0.56, rx: 1.04, rz: 0.50 },
  ];
  const skaterLanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff1c4,
    emissive: 0xffb347,
    emissiveIntensity: 2.1,
    roughness: 0.18,
  });
  const skaterSkinMat = new THREE.MeshStandardMaterial({ color: 0xf2cfb6, roughness: 0.65 });
  const skaterTrimMat = new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.85 });

  for (const spec of skaterSpecs) {
    const sk = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: spec.coatColor, roughness: 0.68 });
    const skScarfMat = new THREE.MeshStandardMaterial({ color: spec.scarfColor, roughness: 0.72 });

    // Flared Victorian winter skating coat skirt + torso
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.24, 12), coatMat);
    skirt.position.y = 0.15;
    skirt.castShadow = true;
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.016, 6, 14), skaterTrimMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.04;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.07, 0.13, 10), coatMat);
    torso.position.y = 0.28;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), skaterSkinMat);
    head.position.y = 0.39;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), skScarfMat);
    cap.position.y = 0.405;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), skaterTrimMat);
    pom.position.set(0, 0.465, -0.015);
    const skScarf = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.016, 6, 12), skScarfMat);
    skScarf.rotation.x = Math.PI / 2;
    skScarf.position.y = 0.335;

    // Tiny steel skate blades
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.095), steelMat);
      blade.position.set(side * 0.036, 0.012, side * 0.018);
      sk.add(blade);
    }

    // Tiny glowing brass hand-lantern held slightly forward
    const handLantern = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), skaterLanternMat);
    handLantern.position.set(0.095, 0.27, 0.095);
    sk.add(skirt, hem, torso, head, cap, pom, skScarf, handLantern);
    sk.position.y = 0.015;
    pondGroup.add(sk);
    pondSkaters.push({
      group: sk,
      phase: spec.phase,
      speed: spec.speed,
      rx: spec.rx,
      rz: spec.rz,
    });
  }

  // Soft warm reflection pool over the frozen pond for the skaters' hand lanterns
  const pondGlowLight = new THREE.PointLight(0xffb85c, 0.65, 3.8, 1.8);
  pondGlowLight.position.set(0, 0.55, 0);
  pondGroup.add(pondGlowLight);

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
  const pilotRail = new THREE.MeshStandardMaterial({
    color:0xd59734, emissive:0xffb443, emissiveIntensity:.74, roughness:.32, metalness:.58
  });
  const railPairs: THREE.Mesh<THREE.TubeGeometry,THREE.MeshStandardMaterial>[][]=[];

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
    railPairs.push([railL,railR]);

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

  // Clickable Victorian Brass Semaphore Switch Stand + Glowing Signal Lantern (A/B/C)
  const switchStand = new THREE.Group();
  switchStand.position.set(0.84, 0.14, 2.82);
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.12, 10), ironMat);
  standBase.position.y = 0.06;
  const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 1.04, 10), ironMat);
  standPost.position.y = 0.54;
  standPost.castShadow = true;
  const standCollar = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.018, 8, 14), brassMat);
  standCollar.rotation.x = Math.PI / 2;
  standCollar.position.y = 0.92;
  switchStand.add(standBase, standPost, standCollar);

  const switchLeverPivot = new THREE.Group();
  switchLeverPivot.position.y = 0.36;
  const leverArm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), brassMat);
  leverArm.position.y = 0.24;
  const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), brassMat);
  leverKnob.position.y = 0.52;
  switchLeverPivot.add(leverArm, leverKnob);
  switchStand.add(switchLeverPivot);

  const switchLampMat = new THREE.MeshStandardMaterial({
    color: 0xd95b66,
    emissive: 0xd95b66,
    emissiveIntensity: 2.0,
    roughness: 0.18,
  });

  // Raised brass semaphore blade that swings to signal Track A (crimson), B (gold), or C (emerald)
  const semaphorePivot = new THREE.Group();
  semaphorePivot.position.set(0, 0.92, 0.06);
  const semHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12), brassMat);
  semHub.rotation.x = Math.PI / 2;
  const semBlade = new THREE.Mesh(createBeveledBoxGeometry(0.56, 0.11, 0.028, 0.01), brassMat);
  semBlade.position.set(0.26, 0, 0);
  const semLens = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), switchLampMat);
  semLens.position.set(0.46, 0, 0.016);
  semaphorePivot.add(semHub, semBlade, semLens);
  switchStand.add(semaphorePivot);

  const switchLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), switchLampMat);
  switchLantern.position.y = 1.12;
  const switchCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), brassMat);
  switchCap.position.y = 1.32;
  const switchLight = new THREE.PointLight(0xd95b66, 1.35, 4.4, 1.8);
  switchLight.position.y = 1.14;
  // Subtle generous hit cylinder so clicking the track switch in 3D feels effortless
  const switchHitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 1.5, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  switchHitProxy.position.y = 0.75;
  switchStand.add(switchLantern, switchCap, switchLight, switchHitProxy);
  tagInteractive(switchStand, { kind: "switch" });
  dioramaRoot.add(switchStand);

  // Low, tidy stone-and-timber boarding siding platform tucked cleanly beside the locomotive
  const depotGroup = new THREE.Group();
  depotGroup.position.set(-1.62, 0.12, 6.85);
  const deck = new THREE.Mesh(createBeveledBoxGeometry(1.05, 0.18, 2.05, 0.035), walnutMat);
  deck.position.y = 0.09;
  deck.castShadow = true;
  deck.receiveShadow = true;
  depotGroup.add(deck);

  const deckTrim = new THREE.Mesh(createBeveledBoxGeometry(1.10, 0.045, 2.10, 0.015), brassMat);
  deckTrim.position.y = 0.19;
  depotGroup.add(deckTrim);

  // Subtle low brass freight guard rail along the outer edge (no bulky roof blocking foreground!)
  for (const rz of [-0.78, 0.0, 0.78]) {
    const railPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.36, 8), ironMat);
    railPost.position.set(-0.44, 0.36, rz);
    depotGroup.add(railPost);
  }
  const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.66, 8), brassMat);
  railBar.rotation.x = Math.PI / 2;
  railBar.position.set(-0.44, 0.50, 0);
  depotGroup.add(railBar);

  const depotGift1 = createWrappedGift([0.34, 0.26, 0.34], 0x9e2432, 0xe8be63);
  depotGift1.position.set(-0.08, 0.21, -0.40);
  depotGift1.rotation.y = 0.28;
  const depotGift2 = createWrappedGift([0.28, 0.22, 0.28], 0x1b5c46, 0xebd08c);
  depotGift2.position.set(0.12, 0.21, 0.38);
  depotGift2.rotation.y = -0.32;
  depotGroup.add(depotGift1, depotGift2);
  dioramaRoot.add(depotGroup);

  // =========================================================================
  // COLLECTIBLE ANIMATION & INTERACTION ARRAYS
  // =========================================================================
  const swayItems: SwayItem[] = [];
  const fairyBulbs: FairyBulb[] = [];
  const smokePuffs: SmokePuff[] = [];
  const sparkleParticles: SparkleParticle[] = [];
  const clickableRoots: THREE.Object3D[] = [snowman, switchStand];

  // =========================================================================
  // TWIN SLEEK VICTORIAN STATION GATEWAY LANTERNS (OPEN, UNOBSTRUCTED JUNCTION!)
  // =========================================================================
  const gatewayLights: THREE.PointLight[] = [];
  for (const side of [-1, 1]) {
    const lx = side * 2.08;
    const lz = 5.38;
    const gy = groundY(lx, lz);
    const gateGlobeMat = new THREE.MeshStandardMaterial({
      color: 0xffefc4,
      emissive: 0xffa83e,
      emissiveIntensity: 1.9,
      roughness: 0.16,
    });
    const gateLamp = createVictorianLamppost(1.52, ironMat, brassMat, gateGlobeMat, snowMat);
    gateLamp.position.set(lx, gy, lz);
    const gl = new THREE.PointLight(0xffa444, 2.0, 7.6, 1.65);
    gl.position.y = 1.88;
    gateLamp.add(gl);
    gatewayLights.push(gl);
    fairyBulbs.push({ mat: gateGlobeMat, phase: side * 0.9, baseIntensity: 1.9 });
    dioramaRoot.add(gateLamp);
  }

  // =========================================================================
  // GRAND CENTRAL VILLAGE SPRUCE TREE + GILDED FACTORY TOPPER + ONE CURATED SET OF 4 ORNAMENTS
  // =========================================================================
  const treeGroup = new THREE.Group();
  treeGroup.position.set(0, 0.18, -1.35);

  const treeFoliageGroup = new THREE.Group();
  const trunkPts = [
    new THREE.Vector2(0.46, 0),
    new THREE.Vector2(0.38, 0.22),
    new THREE.Vector2(0.30, 0.65),
    new THREE.Vector2(0.24, 1.15),
  ];
  const treeTrunk = new THREE.Mesh(
    new THREE.LatheGeometry(trunkPts, 14),
    new THREE.MeshStandardMaterial({ color: 0x2c1a11, roughness: 0.94 })
  );
  treeTrunk.castShadow = true;
  treeFoliageGroup.add(treeTrunk);

  // Draped ruffled crimson velvet tree skirt with antique gold border trim
  const skirtGeo = new THREE.CylinderGeometry(1.04, 1.54, 0.13, 40, 3);
  const skirtPos = skirtGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < skirtPos.count; i++) {
    const sx = skirtPos.getX(i);
    const sy = skirtPos.getY(i);
    const sz = skirtPos.getZ(i);
    const rad = Math.hypot(sx, sz);
    if (rad > 0.2) {
      const ang = Math.atan2(sz, sx);
      const fold = Math.sin(ang * 14) * 0.026 * clamp01((rad - 0.8) / 0.8);
      skirtPos.setY(i, sy + fold);
    }
  }
  skirtGeo.computeVertexNormals();
  const treeSkirt = new THREE.Mesh(
    skirtGeo,
    new THREE.MeshStandardMaterial({ color: 0x7a1c28, roughness: 0.78 })
  );
  treeSkirt.position.y = 0.06;
  treeSkirt.receiveShadow = true;
  treeFoliageGroup.add(treeSkirt);

  const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.028, 8, 48), brassMat);
  skirtTrim.rotation.x = Math.PI / 2;
  skirtTrim.position.y = 0.03;
  treeFoliageGroup.add(skirtTrim);

  const skirtGifts: Array<[number, number, number, [number, number, number], number, number]> = [
    [-1.08, 0.06, 0.76, [0.44, 0.34, 0.40], 0x9e2432, 0xe8be63],
    [1.10, 0.06, 0.80, [0.40, 0.38, 0.38], 0x1a5c46, 0xebd08c],
    [0.14, 0.06, 1.24, [0.48, 0.28, 0.34], 0xc4862e, 0x8a1c28],
    [-0.90, 0.06, -0.88, [0.42, 0.36, 0.42], 0x1e4066, 0xe8d094],
  ];
  for (const [gx, gy, gz, sz, wCol, rCol] of skirtGifts) {
    const gift = createWrappedGift(sz, wCol, rCol);
    gift.position.set(gx, gy, gz);
    gift.rotation.y = gx * 0.8 + gz * 0.5;
    treeFoliageGroup.add(gift);
  }

  // 6 sculpted overlapping midnight-spruce bough tiers with subtle snow dusting (rich dark backdrop!)
  const grandTiers = [
    { y: 1.30, r: 2.12, h: 1.36, boughs: 11 },
    { y: 2.02, r: 1.76, h: 1.26, boughs: 10 },
    { y: 2.68, r: 1.42, h: 1.16, boughs: 9 },
    { y: 3.26, r: 1.09, h: 1.02, boughs: 8 },
    { y: 3.78, r: 0.78, h: 0.88, boughs: 7 },
    { y: 4.22, r: 0.46, h: 0.76, boughs: 6 },
  ];
  const grandPineMatA = new THREE.MeshStandardMaterial({
    color: 0x103b2c,
    roughness: 0.88,
    metalness: 0.03,
  });
  const grandPineMatB = new THREE.MeshStandardMaterial({
    color: 0x1b463a,
    roughness: 0.86,
    metalness: 0.03,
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

    // Subtle delicate snow dusting tucked on upper scalloped crowns (no thick white stripes!)
    const mantleGeo = createFlockedSnowMantleGeometry(
      tier.r,
      tier.h,
      tier.boughs,
      i * 2.17 + 0.5,
      32
    );
    const mantle = new THREE.Mesh(mantleGeo, pineSnowMat);
    mantle.position.y = tier.y + tier.h * 0.16;
    mantle.rotation.y = bough.rotation.y;
    mantle.receiveShadow = true;
    treeFoliageGroup.add(mantle);

    // Delicate sculpted pinecones tucked sparingly beneath lower boughs
    if (i < 3) {
      const coneCount = 4;
      for (let k = 0; k < coneCount; k++) {
        const a = (k / coneCount) * Math.PI * 2 + i * 0.85 + 0.4;
        const py = tier.y - tier.h * 0.42;
        const coneMesh = createSculptedPinecone(0.76 - i * 0.08);
        coneMesh.position.set(
          Math.cos(a) * (tier.r * 0.82),
          py,
          Math.sin(a) * (tier.r * 0.82)
        );
        coneMesh.rotation.z = 0.12;
        treeFoliageGroup.add(coneMesh);
      }
    }
  });
  winterBoughs(treeFoliageGroup,grandTiers,pineSnowMat);
  tagInteractive(treeFoliageGroup, { kind: "tree" });
  clickableRoots.push(treeFoliageGroup);
  treeGroup.add(treeFoliageGroup);

  // Single delicate fine warm-white fairy-light wire spiraled gracefully around the Grand Tree
  const spiralPts: THREE.Vector3[] = [];
  const spiralSteps = 146;
  for (let i = 0; i <= spiralSteps; i++) {
    const u = i / spiralSteps;
    const sag = Math.abs(Math.sin(u * Math.PI * 16)) * 0.065 * (1 - u * 0.5);
    const y = 0.88 + u * 3.48 - sag;
    const r = 2.02 * (1 - u * 0.78) + 0.17;
    const a = u * Math.PI * 7.0;
    spiralPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const treeWireMat = new THREE.MeshStandardMaterial({
    color: 0x3b3226,
    roughness: 0.65,
    metalness: 0.45,
  });
  treeGroup.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiralPts), 120, 0.011, 5, false),
      treeWireMat
    )
  );

  interface TreeBulb {
    mat: THREE.MeshStandardMaterial;
    u: number;
    phase: number;
    index: number;
  }
  const treeBulbs: TreeBulb[] = [];
  const microBulbGeo = new THREE.SphereGeometry(0.035, 7, 7);
  const bulbColors = [0xffe4a8, 0xfff4d6, 0xffc66e, 0xffe9b8];
  let treeBulbIdx = 0;
  for (let i = 2; i < spiralPts.length - 2; i += 2) {
    const p = spiralPts[i];
    const u = i / spiralSteps;
    const col = bulbColors[treeBulbIdx % bulbColors.length];
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: col,
      emissiveIntensity: 1.42,
      roughness: 0.18,
    });
    const bulb = new THREE.Mesh(microBulbGeo, bMat);
    bulb.position.copy(p).add(new THREE.Vector3(0, -0.026, 0));
    treeGroup.add(bulb);
    treeBulbs.push({ mat: bMat, u, phase: i * 0.41, index: treeBulbIdx });
    treeBulbIdx += 1;
  }

  // Handful of understated miniature crimson & burnished-gold baubles (much smaller than the 4 brand ornaments)
  const miniGoldMat = new THREE.MeshStandardMaterial({ color: 0xc9963c, roughness: 0.24, metalness: 0.86 });
  const miniRubyMat = new THREE.MeshStandardMaterial({ color: 0x961e2c, roughness: 0.26, metalness: 0.48 });
  const miniBaubleGeo = new THREE.SphereGeometry(0.056, 10, 8);
  for (let i = 0; i < 14; i++) {
    const u = 0.14 + (i / 14) * 0.72;
    const y = 0.94 + u * 3.26;
    const r = 1.94 * (1 - u * 0.78) + 0.06;
    const a = i * 2.39996 + 0.6;
    const normA = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(normA - Math.PI * 0.5) < 0.95 && y > 1.75 && y < 3.75) continue;
    const bauble = new THREE.Mesh(miniBaubleGeo, i % 2 === 0 ? miniGoldMat : miniRubyMat);
    bauble.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    treeGroup.add(bauble);
  }

  // Refined gilded-brass Factory starburst tree-topper (scaled down ~38% & soft warm glow, never blown out!)
  const treeTopper = createFactoryTreeTopper3D(0.45);
  treeTopper.position.set(0, 4.92, 0);
  treeTopper.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
      if (child.material.emissiveIntensity > 0.7) {
        child.material.emissiveIntensity = 0.72;
      }
    }
  });
  treeGroup.add(treeTopper);

  const topperSwayIdx = swayItems.length;
  swayItems.push({
    object: treeTopper,
    brand: "factory",
    source: "topper",
    phase: 0,
    amp: 0.018,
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

  const topperLight = new THREE.PointLight(0xffb454, 1.35, 7.5, 1.6);
  topperLight.position.set(0, 5.02, 0.38);
  treeGroup.add(topperLight);

  // ONE CURATED SET OF 4 TASTEFULLY-SCALED BRAND ORNAMENTS — ONLY ON THE GRAND TREE!
  // Distributed gracefully across the front hemisphere with generous dark-spruce breathing room.
  interface TreeOrnamentPlacement {
    brand: OrnamentBrand;
    angle: number;
    y: number;
    r: number;
    scale: number;
  }
  const treeOrnamentPlacements: TreeOrnamentPlacement[] = [
    { brand: "vercel", angle: -0.50, y: 3.48, r: 1.24, scale: 0.44 },
    { brand: "factory", angle: 0.48, y: 3.24, r: 1.38, scale: 0.44 },
    { brand: "e2e", angle: -0.40, y: 2.38, r: 1.70, scale: 0.46 },
    { brand: "omarchy", angle: 0.42, y: 2.22, r: 1.76, scale: 0.46 },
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
      stringLength: 0.16,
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
      amp: 0.042,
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
    const light = new THREE.PointLight(0xff9c3c, 1.85, 8.6, 1.65);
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

    pipedGable(g,icingMat,false);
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
    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, 5.02, 0);
    const bell = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 18), brassMat);
    bell.position.set(0, -0.46, 0);
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), brassMat);
    clapper.position.set(0, -0.48, 0);
    bellPivot.add(bell, clapper);
    const yoke = new THREE.Mesh(createBeveledBoxGeometry(0.56, 0.08, 0.12, 0.02), darkWoodMat);
    yoke.position.set(0, 5.04, 0);
    const belfryCore = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), belfryLanternMat);
    belfryCore.position.set(0, 4.78, 0);
    g.add(bellPivot, yoke, belfryCore);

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
      bellPivot,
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

    const lodgeHearthLight = new THREE.PointLight(0xff6b24, 0.45, 6.2, 1.65);
    lodgeHearthLight.position.set(0.95, 1.05, 1.85);
    g.add(lodgeHearthLight);

    const deliveredParcel = createWrappedGift([0.46, 0.34, 0.40], 0x58b892, 0xf4cf72);
    deliveredParcel.position.set(0.18, 0.22, 1.58);
    deliveredParcel.visible = false;
    g.add(deliveredParcel);

    pipedGable(g,icingMat,true);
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
      hearthLight: lodgeHearthLight,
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
    [-3.42, 1.25],
    [3.42, 1.25],
    [-3.25, -2.75],
    [3.15, -2.55],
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
    const lamp = createVictorianLamppost(2.15, ironMat, brassMat, globeMat, snowMat);
    lamp.position.set(lx, gy, lz);
    lamp.rotation.y = idx * 0.8;

    const pl = new THREE.PointLight(0xffb454, 1.25, 8.2, 1.65);
    pl.position.y = 2.40;
    lamp.add(pl);
    lamppostLights.push(pl);

    fairyBulbs.push({ mat: globeMat, phase: idx * 0.85, baseIntensity: 1.85 });
    dioramaRoot.add(lamp);
    lampTops.push(new THREE.Vector3(lx, gy + 2.18, lz));
  });

  // Side & rear catenary spans only — keeping the front sightline to the Grand Tree 100% open
  const wirePairs: Array<[THREE.Vector3, THREE.Vector3]> = [
    [lampTops[0], lampTops[2]],
    [lampTops[1], lampTops[3]],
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
  // ORGANIC CLUSTERED MIDNIGHT-SPRUCE GROVES (VARIED HEIGHTS, NATURAL MOUNTAIN GAPS)
  // =========================================================================
  // Clusters leave open sightlines to the moonlit alpine peaks & aurora, with saplings & tall firs mixed naturally
  const evergreenPlacements: Array<[number, number, number, number]> = [
    // West grove behind Sugarplum Bakery
    [-9.2, -2.6, 1.44, 0.03],
    [-8.1, -3.8, 0.92, -0.04],
    [-10.4, -0.6, 1.18, 0.02],
    [-9.0, 2.2, 1.28, -0.03],
    [-7.8, 3.5, 0.68, 0.05],
    [-6.9, 5.2, 0.94, -0.02],
    [-11.2, 4.4, 1.46, 0.03],
    // Northwest pond-side cluster (gap opens to northern mountains & aurora)
    [-6.6, -6.2, 1.32, -0.03],
    [-5.2, -7.4, 0.82, 0.04],
    [-8.4, -6.9, 1.52, -0.02],
    // Subtle deep-back pine accents flanking the central valley vista
    [-2.3, -7.9, 1.05, 0.03],
    [-1.4, -8.8, 0.62, -0.04],
    [1.5, -8.6, 0.78, 0.03],
    // Northeast grove behind Clocktower Post
    [6.4, -6.4, 1.48, -0.03],
    [7.7, -5.0, 0.96, 0.04],
    [5.2, -7.8, 0.72, -0.05],
    [8.9, -3.1, 1.26, 0.02],
    // East alpine grove tucking Evergreen Lodge into the timberline
    [9.4, -0.4, 1.38, -0.03],
    [8.6, 2.8, 1.16, 0.04],
    [7.4, 4.1, 0.64, -0.04],
    [9.8, 4.6, 1.42, 0.02],
    [5.9, 6.2, 0.84, -0.03],
    // Distant valley-floor silhouettes melting into midnight fog
    [-12.8, -5.4, 1.55, 0.02],
    [12.4, -4.8, 1.50, -0.02],
    [-11.6, 7.6, 1.12, 0.03],
    [11.2, 7.2, 1.08, -0.03],
  ];
  evergreenPlacements.forEach(([tx, tz, scVal, tilt], i) => {
    const pine = createSnowFlockedPine(scVal, i + 1, pineSnowMat);
    for (const child of pine.children) {
      if(child instanceof THREE.Mesh && child.material===pineSnowMat) {
        child.scale.set(1.24,1.56,1.24);
        child.position.y-=.125*scVal;
      }
    }
    pine.position.set(tx, groundY(tx, tz) - 0.06, tz);
    pine.rotation.set(tilt * 0.6, i * 1.37, tilt);
    dioramaRoot.add(pine);
  });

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
  const lampLensMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe49e,
    emissiveIntensity: 2.6,
  });
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.102, 16), lampLensMat);
  lampLens.position.set(0, 0.96, 0.985);
  const headLight = new THREE.PointLight(0xffcb6b, 2.35, 8.2, 1.6);
  headLight.position.set(0, 0.85, 1.85);
  // Subtle cinematic volumetric headlamp light cone illuminating the snowy rails ahead
  const beamGeo = new THREE.ConeGeometry(0.68, 3.2, 20, 1, true);
  beamGeo.translate(0, -1.6, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe29c,
    transparent: true,
    opacity: 0.042,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headBeam = new THREE.Mesh(beamGeo, beamMat);
  headBeam.position.set(0, 0.96, 1.0);
  locoGroup.add(lampHousing, lampRim, lampLens, headLight, headBeam);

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
  tagInteractive(locoGroup, { kind: "locomotive" });
  clickableRoots.push(locoGroup);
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
  function spawnSmoke(origin: THREE.Vector3, scale0: number, life: number, tintHex = 0xdce8f5) {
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
    (p.mesh.material as THREE.MeshStandardMaterial).color.setHex(tintHex);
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
  function triggerSparkleBurst(pos: THREE.Vector3, count = 22, colorA = 0xffe484, colorB = 0xffb347) {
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
      (sp.mesh.material as THREE.MeshBasicMaterial).color.setHex(i % 2 === 0 ? colorA : colorB);
    }
    nextSparkleCursor = (nextSparkleCursor + count) % sparkleParticles.length;
  }

  // Expanding golden chime halo rings for Clocktower Post belfry
  interface ChimeHalo {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    age: number;
    delay: number;
    life: number;
    active: boolean;
  }
  const chimeHalos: ChimeHalo[] = [];
  const chimeHaloGeo = new THREE.TorusGeometry(0.42, 0.024, 8, 36);
  chimeHaloGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffdf7e,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(chimeHaloGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    chimeHalos.push({ mesh, mat, age: 0, delay: 0, life: 1.5, active: false });
  }
  function triggerChimeHalos(origin: THREE.Vector3) {
    chimeHalos.forEach((h, idx) => {
      h.mesh.position.copy(origin);
      h.mesh.scale.setScalar(0.75);
      h.age = 0;
      h.delay = idx * 0.24;
      h.life = 1.45;
      h.active = true;
      h.mesh.visible = false;
    });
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
  const snowCount = 850;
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
    size: 0.135,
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
  let bellSwingTimer = 0;
  let bakeryOvenSurge = 0;
  let lodgeHearthSurge = 0;
  let snowmanSpinTimer = 0;
  let whistleTimer = 0;
  let manualFireworksTimer = 0;
  let switchSnapTimer = 0;
  const snowmanBaseRotY = 0.45;

  // Grand Tree 4-mode interactive holiday light show
  const TREE_LIGHT_MODES: readonly TreeLightMode[] = [
    "candlelight",
    "aurora",
    "peppermint",
    "golden",
  ];
  const TREE_PALETTES: Record<TreeLightMode, readonly number[]> = {
    candlelight: [0xffe4a8, 0xfff4d6, 0xffc66e, 0xffd996],
    aurora: [0x4ef2c4, 0x58c8ff, 0x9cf7dc, 0x78e0ff],
    peppermint: [0xff4e62, 0xfff7ee, 0xff6e7c, 0xffe8dc],
    golden: [0xffe885, 0xffb845, 0xfff3c4, 0xffcf60],
  };
  let treeLightModeIdx = 0;
  let treeWaveTimer = 0;
  const treeBulbTmpColor = new THREE.Color();

  // 3 smooth Sky Mood atmosphere targets (Midnight Aurora matches default d94aa76)
  interface SkyMoodConfig {
    bg: THREE.Color;
    fog: THREE.Color;
    skyTint: THREE.Color;
    hemiSky: THREE.Color;
    hemiGround: THREE.Color;
    hemiIntensity: number;
    moonColor: THREE.Color;
    moonIntensity: number;
    rimColor: THREE.Color;
    rimIntensity: number;
    snowColor: THREE.Color;
    auroraOpacity: number;
  }
  const SKY_MOOD_CONFIGS: Record<SkyMood, SkyMoodConfig> = {
    midnight: {
      bg: new THREE.Color(0x040b14),
      fog: new THREE.Color(0x264771),
      skyTint: new THREE.Color(0xffffff),
      hemiSky: new THREE.Color(0x92add9),
      hemiGround: new THREE.Color(0x0b121b),
      hemiIntensity: 0.37,
      moonColor: new THREE.Color(0x88b4e6),
      moonIntensity: 0.88,
      rimColor: new THREE.Color(0xff9c48),
      rimIntensity: 0.43,
      snowColor: new THREE.Color(0xa3b6d4),
      auroraOpacity: 0.16,
    },
    starlight: {
      bg: new THREE.Color(0x050a1c),
      fog: new THREE.Color(0x0a142c),
      skyTint: new THREE.Color(0xcce0ff),
      hemiSky: new THREE.Color(0x6e98d6),
      hemiGround: new THREE.Color(0x0d1528),
      hemiIntensity: 0.30,
      moonColor: new THREE.Color(0xb4d8ff),
      moonIntensity: 0.72,
      rimColor: new THREE.Color(0x7cc8ff),
      rimIntensity: 0.28,
      snowColor: new THREE.Color(0x9cb8da),
      auroraOpacity: 0.34,
    },
    alpenglow: {
      bg: new THREE.Color(0x160e1d),
      fog: new THREE.Color(0x211526),
      skyTint: new THREE.Color(0xffcca8),
      hemiSky: new THREE.Color(0xa6748e),
      hemiGround: new THREE.Color(0x1b1218),
      hemiIntensity: 0.30,
      moonColor: new THREE.Color(0xffb882),
      moonIntensity: 0.66,
      rimColor: new THREE.Color(0xff8e42),
      rimIntensity: 0.42,
      snowColor: new THREE.Color(0xb8a4b2),
      auroraOpacity: 0.26,
    },
  };
  let currentSkyMood: SkyMood = "midnight";

  let activeCameraPreset: CameraPresetId | null = "overview";
  let camTransition: {
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    startTime: number;
    durationMs: number;
  } | null = null;

  function releasePreset() {
    camTransition = null;
    if (activeCameraPreset !== null) {
      activeCameraPreset = null;
      callbacks.onCameraPresetChange?.(null);
    }
  }

  const onWheel = () => {
    if(inside) releasePreset();
  };

  function triggerLandmarkPlayfulEffect(id: SwitchId) {
    const idx = routeIndexById(id);
    const lm = landmarks[idx];
    if (!lm) return;
    lm.pulseTimer = 2.6;

    if (id === "a" && lm.chimneyTop) {
      // Sugarplum Bakery warm oven-glow surge + rising golden-cinnamon chimney puffs!
      bakeryOvenSurge = 2.8;
      for (let i = 0; i < 8; i++) {
        const offset = new THREE.Vector3(
          (Math.random() - 0.5) * 0.22,
          i * 0.14,
          (Math.random() - 0.5) * 0.22
        );
        spawnSmoke(lm.chimneyTop.clone().add(offset), 0.76 + i * 0.09, 2.3 + i * 0.22, 0xffe4be);
      }
      triggerSparkleBurst(lm.chimneyTop.clone().add(new THREE.Vector3(0, 0.25, 0)), 18, 0xffd27a, 0xff9b4a);
      triggerSparkleBurst(new THREE.Vector3(...ROUTES[0].dropPos).add(new THREE.Vector3(0, 0.85, 0)), 12, 0xffe49c, 0xffad52);
    } else if (id === "b") {
      // Clocktower Post swings the 3D brass bell, emits expanding golden chime halos & gently spins hands!
      bellSwingTimer = 3.2;
      clockSpinBoost = 2.6;
      if (lm.belfryPos) {
        triggerChimeHalos(lm.belfryPos);
        triggerSparkleBurst(lm.belfryPos, 24, 0xffe896, 0xffc04c);
      }
    } else if (id === "c" && lm.chimneyTop) {
      // Evergreen Lodge stokes its cedar hearth fire with warm flickering firelight + rising chimney embers!
      lodgeHearthSurge = 3.0;
      for (let i = 0; i < 8; i++) {
        const offset = new THREE.Vector3(
          (Math.random() - 0.5) * 0.22,
          i * 0.14,
          (Math.random() - 0.5) * 0.22
        );
        spawnSmoke(lm.chimneyTop.clone().add(offset), 0.78 + i * 0.09, 2.4 + i * 0.22, 0xffd0a8);
      }
      triggerSparkleBurst(lm.chimneyTop.clone().add(new THREE.Vector3(0, 0.2, 0)), 18, 0xff7b36, 0xffc154);
      triggerSparkleBurst(new THREE.Vector3(...ROUTES[2].dropPos).add(new THREE.Vector3(0, 0.85, 0)), 12, 0xff8d42, 0xffcf6e);
    }
  }

  function triggerSnowmanPlayfulEffect() {
    snowmanSpinTimer = 2.0;
    const smWorld = new THREE.Vector3();
    snowman.getWorldPosition(smWorld);
    smWorld.y += 0.92;
    triggerSparkleBurst(smWorld, 22, 0xdcf4ff, 0x8edcff);
  }

  function cycleTreeLightModeInternal(): TreeLightMode {
    treeLightModeIdx = (treeLightModeIdx + 1) % TREE_LIGHT_MODES.length;
    treeWaveTimer = 1.65;
    const mode = TREE_LIGHT_MODES[treeLightModeIdx];
    const pal = TREE_PALETTES[mode];
    triggerSparkleBurst(new THREE.Vector3(0, 5.1, -1.35), 22, pal[0], pal[1]);
    return mode;
  }

  function triggerLocomotiveWhistleInternal() {
    whistleTimer = 1.55;
    const stackOrigin = new THREE.Vector3(0, 1.44, 0.68).applyMatrix4(locoGroup.matrixWorld);
    const domeOrigin = new THREE.Vector3(0, 1.24, 0.18).applyMatrix4(locoGroup.matrixWorld);
    for (let i = 0; i < 9; i++) {
      const base = i % 3 === 0 ? domeOrigin : stackOrigin;
      const offset = new THREE.Vector3(
        (Math.random() - 0.5) * 0.18,
        i * 0.12,
        (Math.random() - 0.5) * 0.18
      );
      spawnSmoke(base.clone().add(offset), 0.65 + i * 0.1, 1.8 + i * 0.18, 0xfff5df);
    }
    triggerSparkleBurst(stackOrigin.clone().add(new THREE.Vector3(0, 0.35, 0)), 16, 0xfff2c2, 0xffcb66);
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
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!inside) return;
    if (e.buttons !== 0) {
      if (Math.hypot(e.clientX-pointerDownX,e.clientY-pointerDownY)>9) releasePreset();
      return;
    }
    const hit = findInteractiveHit(e.clientX, e.clientY);
    renderer.domElement.style.cursor = hit ? "pointer" : "grab";
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!inside) return;
    const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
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
      const nextMode = cycleTreeLightModeInternal();
      callbacks.onTreeLightModeChange?.(nextMode);
    } else if (hit.kind === "snowman") {
      triggerSnowmanPlayfulEffect();
      callbacks.onSnowmanClick?.();
    } else if (hit.kind === "locomotive") {
      triggerLocomotiveWhistleInternal();
      callbacks.onLocomotiveWhistle?.();
    } else if (hit.kind === "switch") {
      if (!trip) {
        selectedSwitchIdx = (selectedSwitchIdx + 1) % ROUTES.length;
        switchSnapTimer = 0.45;
        updateSwitchVisuals();
        const nextRoute = ROUTES[selectedSwitchIdx];
        const standWorld = new THREE.Vector3(0, 1.15, 0).applyMatrix4(switchStand.matrixWorld);
        const colHex = new THREE.Color(nextRoute.accent).getHex();
        triggerSparkleBurst(standWorld, 14, colHex, 0xffe9a6);
        callbacks.onSwitchStandClick?.(nextRoute.id);
      }
    }
  };

  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerup", onPointerUp);
  renderer.domElement.addEventListener("wheel",onWheel);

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
    railPairs.forEach((pair,index)=>{
      for(const rail of pair) rail.material = index===selectedSwitchIdx ? pilotRail : steelMat;
    });
    switchLampMat.emissive.set(route.accent);
    switchLampMat.color.set(route.accent);
    switchLight.color.set(route.accent);
    const leverTargets = [-0.46, 0.0, 0.46];
    const semAngles = [0.62, 0.12, -0.45];
    switchLeverPivot.rotation.z = leverTargets[selectedSwitchIdx] ?? 0;
    semaphorePivot.rotation.z = semAngles[selectedSwitchIdx] ?? 0.12;
  }

  function updateLandmarkLights(nowSec: number, dt: number) {
    const allDone = deliveredState.every(Boolean);
    if (clockSpinBoost > 0) clockSpinBoost = Math.max(0, clockSpinBoost - dt);
    if (bellSwingTimer > 0) bellSwingTimer = Math.max(0, bellSwingTimer - dt);
    if (bakeryOvenSurge > 0) bakeryOvenSurge = Math.max(0, bakeryOvenSurge - dt);
    if (lodgeHearthSurge > 0) lodgeHearthSurge = Math.max(0, lodgeHearthSurge - dt);

    const clockSpeed = (deliveredState[1] ? 0.36 : 0.16) + (reducedMotion ? 0 : clockSpinBoost * 2.8);
    if(!reducedMotion) clockAngleAccum += dt * clockSpeed;

    landmarks.forEach((lm, idx) => {
      const done = deliveredState[idx];
      if (lm.pulseTimer > 0) {
        lm.pulseTimer = Math.max(0, lm.pulseTimer - dt);
      }
      const clickFlash = lm.pulseTimer > 0 ? Math.sin(lm.pulseTimer * Math.PI * 3.0) * 0.5 + 0.5 : 0;
      const pulse = Math.sin(nowSec * 2.1 + idx * 1.4) * 0.06;

      // Extra warm bakery oven surge on Track A
      const ovenBoost =
        lm.id === "a" && bakeryOvenSurge > 0
          ? clamp01(bakeryOvenSurge / 2.2) * (0.95 + Math.sin(nowSec * 9.0) * 0.22)
          : 0;

      // Extra crackling cedar hearth surge on Track C
      const hearthFlicker =
        0.5 + 0.32 * Math.sin(nowSec * 11.5) + 0.18 * Math.cos(nowSec * 19.3);
      const hearthBoost =
        lm.id === "c" && lodgeHearthSurge > 0
          ? clamp01(lodgeHearthSurge / 2.4) * (1.1 + hearthFlicker * 0.55)
          : 0;

      const targetWin =
        (done ? 1.52 + (allDone ? 0.25 : 0) : lm.baseIntensity) +
        pulse +
        clickFlash * 0.65 +
        ovenBoost +
        hearthBoost * 0.7;
      for (const wm of lm.windowMats) {
        wm.emissiveIntensity = targetWin;
      }

      lm.porchLight.intensity =
        (done ? 3.2 + (allDone ? 0.65 : 0) : 1.85) +
        clickFlash * 1.8 +
        ovenBoost * 2.2 +
        hearthBoost * 1.6;
      lm.porchLanternMat.emissiveIntensity =
        (done ? 2.45 : 1.45) + clickFlash * 1.6 + ovenBoost * 0.8;
      lm.deliveredParcel.visible = done;

      if (lm.hearthLight) {
        lm.hearthLight.intensity =
          (done ? 1.25 : 0.45) + hearthFlicker * 0.35 + hearthBoost * 3.4;
      }

      if (lm.bellPivot) {
        if (!reducedMotion && bellSwingTimer > 0) {
          const decay = clamp01(bellSwingTimer / 3.2);
          lm.bellPivot.rotation.z = Math.sin(nowSec * 10.5) * 0.48 * decay;
        } else {
          lm.bellPivot.rotation.z *= 0.88;
        }
      }

      // Subtle playful celebratory bounce when clicked!
      if (!reducedMotion && lm.pulseTimer > 2.05) {
        const b = (lm.pulseTimer - 2.05) / 0.55;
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
  let width = 0;
  let height = 0;
  let resizePending = true;

  function frameCamera() {
    const aspect = width / height;
    const focus = activeCameraPreset === "tree" ? .92 : activeCameraPreset === "overview" ? 1.315 : .76;
    const short = height < 440;
    const clearance = short ? .11 : .032;
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(.364 * Math.max(short ? 1.21 : 1, focus/aspect)));
    camera.setViewOffset(width,height,0,-height*clearance,width,height);
  }

  function resize() {
    resizePending = false;
    const nextWidth = Math.max(1, container.clientWidth);
    const nextHeight = Math.max(1, container.clientHeight);
    if (nextWidth === width && nextHeight === height) return;
    width = nextWidth;
    height = nextHeight;
    const compact = width < height * 1.16;
    const clearance = parseFloat(getComputedStyle(container).paddingTop);
    footX = width * (compact ? .5 : .62);
    footY = compact ? Math.min(height * .835, height - 99) : height * .907;
    const margin = compact ? Math.min(width*.31,height*.137) + 34 : 4;
    radius = Math.min(width * (compact ? .447 : .208), (footY - clearance - margin) / 2.575);
    frameCamera();
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloomPass.resolution.set(width, height);
  }

  // setSize clears the drawing buffer. Never do it between the last draw and paint.
  const ro = new ResizeObserver(() => {
    resizePending = true;
  });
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
    if (!callbacks.onMarkers || trip || activeCameraPreset!=="overview") return;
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
  const deliveryFocus = new THREE.Vector3();
  let followingParcel = false;

  function followParcel(now: number) {
    if (trip && trip.willDeliver && activeCameraPreset === "overview" && !camTransition && !reducedMotion) {
      const t = now-trip.startTime;
      const approach = THREE.MathUtils.smootherstep(t,240,TIMINGS.arrivalMs);
      const depart = THREE.MathUtils.smootherstep(t,TIMINGS.arrivalMs+TIMINGS.transferMs,TIMINGS.deliveryMs);
      const mix = approach * (1-depart);
      const zoom = 1 + mix * (width < height ? 1.42 : 1.05);
      frameCamera();
      // Offset the lens, not the orbit target, so dragging cancels the push-in
      // and the user's manual camera never competes with parcel tracking.
      const [x,y,z] = ROUTES[trip.routeIndex].dropPos;
      deliveryFocus.set(x*.85,y+1.24,z).project(camera);
      const w=width/zoom, h=height/zoom;
      const left = (width-w)*.5 + deliveryFocus.x*width*.5*mix;
      const top = (height-h)*.5 + (camera.view?.offsetY ?? 0)*(1-mix) - deliveryFocus.y*height*.5*mix;
      camera.setViewOffset(width,height,left,top,w,h);
      pilotRail.emissiveIntensity=.74+mix*.62;
      followingParcel = true;
    } else if(followingParcel) {
      frameCamera();
      pilotRail.emissiveIntensity=.74;
      followingParcel=false;
    }
  }

  function animate(nowMs: number) {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    const villageFrame = inside && dive >= 1;
    if (container.hasAttribute("data-village") !== villageFrame) {
      container.toggleAttribute("data-village", villageFrame);
      resizePending = true;
    }
    if (resizePending) resize();
    if (!villageFrame) {
      dive = reducedMotion ? Number(inside) : clamp01(dive + (inside ? dt : -dt) * 1.8);
      const progress = dive*dive;
      const scale = radius * (1 + progress * 4);
      const x = THREE.MathUtils.lerp(footX, width*.5, dive);
      const y = THREE.MathUtils.lerp(footY-radius*1.5, height*.5, dive);
      lens.left = -x / scale;
      lens.right = (width-x) / scale;
      lens.top = 1.5 + y / scale;
      lens.bottom = 1.5 + (y-height) / scale;
      lens.updateProjectionMatrix();
      globe.update(dt, reducedMotion);
      renderer.render(room,lens);
      return;
    }
    const nowSec = nowMs * 0.001;
    const allDone = deliveredState.every(Boolean);

    const targetFinale = allDone ? 1 : 0;
    finaleMix += (targetFinale - finaleMix) * Math.min(1, dt * 2.2);

    if (flurryTimer > 0) flurryTimer = Math.max(0, flurryTimer - dt);
    if (snowmanSpinTimer > 0) snowmanSpinTimer = Math.max(0, snowmanSpinTimer - dt);
    if (treeWaveTimer > 0) treeWaveTimer = Math.max(0, treeWaveTimer - dt);
    if (whistleTimer > 0) whistleTimer = Math.max(0, whistleTimer - dt);
    if (manualFireworksTimer > 0) manualFireworksTimer = Math.max(0, manualFireworksTimer - dt);
    if (switchSnapTimer > 0) switchSnapTimer = Math.max(0, switchSnapTimer - dt);
    const flurryMix = clamp01(flurryTimer / 1.6);

    // Smooth atmospheric Sky Mood transitions (Midnight Aurora / Starlight Frost / Golden Alpenglow)
    const moodCfg = SKY_MOOD_CONFIGS[currentSkyMood];
    const moodAlpha = reducedMotion ? 1 : Math.min(1, dt * 2.4);
    (scene.background as THREE.Color).lerp(moodCfg.bg, moodAlpha);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(moodCfg.fog, moodAlpha);
    }
    skyDomeMat.color.lerp(moodCfg.skyTint, moodAlpha);
    hemiLight.color.lerp(moodCfg.hemiSky, moodAlpha);
    hemiLight.groundColor.lerp(moodCfg.hemiGround, moodAlpha);
    hemiLight.intensity += (moodCfg.hemiIntensity - hemiLight.intensity) * moodAlpha;
    moonKey.color.lerp(moodCfg.moonColor, moodAlpha);
    moonKey.intensity += (moodCfg.moonIntensity - moonKey.intensity) * moodAlpha;
    warmRim.color.lerp(moodCfg.rimColor, moodAlpha);
    warmRim.intensity += (moodCfg.rimIntensity - warmRim.intensity) * moodAlpha;
    snowMat.color.lerp(moodCfg.snowColor, moodAlpha);

    // Tactile damped snowglobe jostle during initial shake of a Snow Flurry!
    if (!reducedMotion && flurryTimer > 3.9) {
      const shakePhase = (flurryTimer - 3.9) / 1.3;
      dioramaRoot.rotation.z = Math.sin(nowSec * 24) * 0.024 * shakePhase;
      dioramaRoot.rotation.x = Math.cos(nowSec * 20) * 0.017 * shakePhase;
      dioramaRoot.position.y = Math.sin(nowSec * 30) * 0.045 * shakePhase;
    } else {
      dioramaRoot.rotation.z *= 0.84;
      dioramaRoot.rotation.x *= 0.84;
      dioramaRoot.position.y *= 0.84;
    }

    // Gliding ice skaters tracing a smooth figure-eight on the frozen millpond
    for (const sk of pondSkaters) {
      const t = (reducedMotion ? 0.4 : nowSec * sk.speed) + sk.phase;
      const sx = Math.sin(t) * sk.rx;
      const sz = Math.sin(2 * t) * sk.rz;
      const dx = Math.cos(t) * sk.rx * sk.speed;
      const dz = 2 * Math.cos(2 * t) * sk.rz * sk.speed;
      sk.group.position.x = sx;
      sk.group.position.z = sz;
      sk.group.rotation.y = Math.atan2(dx, dz);
      sk.group.rotation.z = reducedMotion ? 0 : Math.sin(t * 2) * 0.09;
    }

    // Playful Snowman spin & cheerful top-hat tip/bob when clicked
    if (!reducedMotion && snowmanSpinTimer > 0) {
      const p = 1 - snowmanSpinTimer / 2.0;
      const spinEase = easeOutCubic(p);
      snowman.rotation.y = snowmanBaseRotY + spinEase * Math.PI * 2;
      snowman.position.y = 0.04 + Math.sin(p * Math.PI * 2) * 0.06 * (1 - p);
      const hatArc = Math.sin(p * Math.PI);
      snowmanHatPivot.position.y = 0.88 + hatArc * 0.14;
      snowmanHatPivot.rotation.z = -0.10 - hatArc * 0.34;
      snowmanHatPivot.rotation.x = hatArc * 0.16;
    } else {
      snowman.rotation.y = snowmanBaseRotY;
      snowman.position.y = 0.04;
      snowmanHatPivot.position.y = 0.88;
      snowmanHatPivot.rotation.z = -0.10;
      snowmanHatPivot.rotation.x = 0;
    }

    // Locomotive whistle headlamp pulse + gentle brass boiler chuff vibration
    if (whistleTimer > 0) {
      const wp = clamp01(whistleTimer / 1.55);
      const pulse = Math.sin(wp * Math.PI * 3.0) * 0.5 + 0.5;
      headLight.intensity = 2.35 + wp * (2.6 + pulse * 1.4);
      lampLensMat.emissiveIntensity = 2.6 + wp * 2.8;
      beamMat.opacity = 0.042 + wp * 0.075;
    } else {
      headLight.intensity = 2.35;
      lampLensMat.emissiveIntensity = 2.6;
      beamMat.opacity = 0.042;
    }

    // Switch stand brass lantern sparkle pulse on click
    if (switchSnapTimer > 0) {
      const sp = clamp01(switchSnapTimer / 0.45);
      switchLampMat.emissiveIntensity = 2.0 + sp * 2.2;
      switchLight.intensity = 1.35 + sp * 1.6;
    } else {
      switchLampMat.emissiveIntensity = 2.0;
      switchLight.intensity = 1.35;
    }

    // Expanding Clocktower golden chime halo rings
    for (const h of chimeHalos) {
      if (!h.active) continue;
      if (h.delay > 0) {
        h.delay -= dt;
        continue;
      }
      h.mesh.visible = true;
      h.age += dt;
      if (h.age >= h.life) {
        h.active = false;
        h.mesh.visible = false;
        h.mat.opacity = 0;
        continue;
      }
      const u = h.age / h.life;
      const scale = 0.8 + easeOutCubic(u) * 4.4;
      h.mesh.scale.set(scale, 1, scale);
      h.mat.opacity = (1 - u) * (1 - u) * 0.72;
    }

    // 1. Update Train Trip & Parcel Delivery Arc
    let trainSpeed = 0;
    const allConsignmentsDone = allDone && !trip;

    if (trip) {
      const elapsed = nowMs - trip.startTime;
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
          landmarks[trip.routeIndex].deliveredParcel.getWorldPosition(parcelDropVec);

          activeParcel.visible = !deliveredState[trip.routeIndex];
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
        1.35 + finaleMix * 1.45 + flurryMix * 0.6 + Math.sin(nowSec * (allDone ? 3.6 : 1.8)) * 0.22;

      const twinkleFreq = 2.4 + finaleMix * 3.6 + flurryMix * 2.5;
      for (const b of fairyBulbs) {
        b.mat.emissiveIntensity =
          b.baseIntensity +
          finaleMix * 0.95 +
          flurryMix * 0.45 +
          Math.sin(nowSec * twinkleFreq + b.phase) * (0.35 + finaleMix * 0.35);
      }

      // Grand Tree 4-mode interactive light show + upward shimmer wave
      const activeTreeMode = TREE_LIGHT_MODES[treeLightModeIdx];
      const activeTreePal = TREE_PALETTES[activeTreeMode];
      const waveU = treeWaveTimer > 0 ? 1 - treeWaveTimer / 1.65 : -1;
      for (const tb of treeBulbs) {
        const palIdx =
          activeTreeMode === "golden"
            ? (tb.index + Math.floor(nowSec * 3.2)) % activeTreePal.length
            : tb.index % activeTreePal.length;
        treeBulbTmpColor.setHex(activeTreePal[palIdx]);
        tb.mat.emissive.lerp(treeBulbTmpColor, Math.min(1, dt * 8.5));

        const waveBoost =
          waveU >= 0 ? Math.max(0, 1 - Math.abs(tb.u - waveU) * 4.5) * 2.4 : 0;
        const modeTwinkle =
          activeTreeMode === "peppermint"
            ? Math.sin(nowSec * 4.4 + tb.index * 1.4) * 0.55
            : activeTreeMode === "aurora"
              ? Math.sin(nowSec * 3.2 - tb.u * 9.0) * 0.5
              : activeTreeMode === "golden"
                ? Math.sin(nowSec * 5.0 - tb.u * 12.0) * 0.55
                : Math.sin(nowSec * twinkleFreq + tb.phase) * (0.35 + finaleMix * 0.35);
        tb.mat.emissiveIntensity =
          1.45 + finaleMix * 0.85 + flurryMix * 0.4 + modeTwinkle + waveBoost;
      }

      for (const pl of lamppostLights) {
        pl.intensity = 1.75 + finaleMix * 1.1;
      }
      for (const gl of gatewayLights) {
        gl.intensity = 2.0 + finaleMix * 0.9;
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
        ar.mat.opacity =
          moodCfg.auroraOpacity +
          finaleMix * 0.32 +
          flurryMix * 0.12 +
          Math.sin(nowSec * 0.9 + ar.phase) * 0.04;
      }

      // 3D Snowfall + Lively Swirling Snowglobe Blizzard Vortex!
      snowPointsMat.size = 0.135 + flurryMix * 0.16;
      snowPointsMat.opacity = 0.78 + flurryMix * 0.22;
      const spAttr = snowPointsGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let sx = spAttr.getX(i);
        let sy = spAttr.getY(i);
        let sz = spAttr.getZ(i);

        if (flurryMix > 0.02) {
          // Swirl snowflakes in a lively snowglobe blizzard vortex with rising turbulence!
          const distR = Math.hypot(sx, sz) + 0.5;
          const swirlAngle = dt * (2.35 + 4.0 / distR) * flurryMix;
          const cosA = Math.cos(swirlAngle);
          const sinA = Math.sin(swirlAngle);
          const rx = sx * cosA - sz * sinA;
          const rz = sx * sinA + sz * cosA;
          sx = rx + Math.sin(nowSec * 3.8 + i * 0.7) * 1.65 * flurryMix * dt;
          sz = rz + Math.cos(nowSec * 3.4 + i * 0.7) * 1.65 * flurryMix * dt;
          const updraft = (flurryTimer > 3.5 ? 1.7 : -0.3) * flurryMix;
          sy +=
            (snowVel[i * 3 + 1] * (1 + flurryMix * 1.2) +
              updraft +
              Math.sin(nowSec * 4.5 + i) * 1.15 * flurryMix) *
            dt;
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

      // Dazzling 3D Aerial Fireworks (both on-demand anytime & during 3/3 finale!)
      if (allDone || manualFireworksTimer > 0) {
        fwLaunchTimer -= dt;
        if (fwLaunchTimer <= 0) {
          launchFireworkBurst();
          if (Math.random() > 0.4) launchFireworkBurst();
          fwLaunchTimer = manualFireworksTimer > 0 ? 0.68 : 0.85 + Math.random() * 0.45;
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
      const activeTreeMode = TREE_LIGHT_MODES[treeLightModeIdx];
      const activeTreePal = TREE_PALETTES[activeTreeMode];
      for (const tb of treeBulbs) {
        tb.mat.emissive.setHex(activeTreePal[tb.index % activeTreePal.length]);
        tb.mat.emissiveIntensity = 1.45 + finaleMix * 0.7;
      }
      goldMat.opacity = Math.max(finaleMix * 0.65, flurryMix * 0.55);
      for (const ar of auroraRibbons) {
        ar.mat.opacity = moodCfg.auroraOpacity + finaleMix * 0.28 + flurryMix * 0.12;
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
    followParcel(nowMs);
    composer.render();
    emitMarkers(nowMs);
  }

  rafId = requestAnimationFrame(animate);

  return {
    setInside(value, instant = false) {
      inside = value;
      if (instant || reducedMotion) dive = Number(value);
      controls.enabled = value;
      renderer.domElement.style.cursor = value ? "grab" : "default";
    },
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
      frameCamera();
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
    setSkyMood(mood: SkyMood) {
      currentSkyMood = mood;
    },
    cycleTreeLightMode() {
      const mode = cycleTreeLightModeInternal();
      callbacks.onTreeLightModeChange?.(mode);
      return mode;
    },
    playSnowman() {
      triggerSnowmanPlayfulEffect();
      callbacks.onSnowmanClick?.();
    },
    triggerLocomotiveWhistle() {
      triggerLocomotiveWhistleInternal();
    },
    triggerFireworksShow() {
      manualFireworksTimer = 4.2;
      fwLaunchTimer = 0.62;
      launchFireworkBurst();
      launchFireworkBurst();
    },
    triggerSnowFlurry() {
      if (!inside) {
        globe.shake();
        return;
      }
      flurryTimer = 5.2;
      triggerSparkleBurst(new THREE.Vector3(0, 3.6, -1.35), 28, 0xdcf4ff, 0xffe89e);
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
      container.removeAttribute("data-village");
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel",onWheel);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      controls.dispose();
      globe.dispose();
      pilotRail.dispose();
      bloomPass.dispose();
      outputPass.dispose();
      composer.dispose();
      envRT.dispose();
      textures.dispose();
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if(obj instanceof THREE.InstancedMesh) obj.dispose();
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
