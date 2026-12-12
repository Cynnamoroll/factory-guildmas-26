import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createBrandOrnament3D } from "../../components/three-ornaments";
import type { OrnamentBrand } from "../../components/BrandOrnaments";
import { railway } from "./express";
import { lantern, lever, semaphore, signalBox } from "./station";
import {
  at,
  batch,
  box,
  canvasMap,
  createDrapedSnowBlanket,
  cylinder,
  fir,
  group,
  halo,
  hash2,
  palette,
  rod,
  sphere,
  sprig,
  type Palette,
  type XYZ,
} from "./world-geometry";

export type CameraPreset = "overview" | "tower" | "gantry" | "viaduct";
export type SignalAspect = "clear" | "caution";

interface SignalYardCallbacks {
  onOrnamentClick: (brand: OrnamentBrand) => void;
  onSemaphoreToggle: (nextAspect: SignalAspect) => void;
  onDispatch: () => void;
  onLedger: () => void;
  onFailure: () => void;
}

export interface SignalYardHandle {
  setCameraPreset: (preset: CameraPreset) => void;
  setSignalAspect: (aspect: SignalAspect) => void;
  dispatchExpress: () => void;
  triggerSnowFlurry: () => void;
  chime: (brand: OrnamentBrand) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

function platform(root: THREE.Group, m: Palette) {
  const ground = group(root);
  const bed = group(ground, -3.42, 0, 0.23);
  bed.rotation.y = 0.895;
  box(bed, m.stone, [23, 6, 18], [0, -3.24, 10.39]);
  box(bed, m.dark, [23, 0.21, 18], [0, -0.176, 10.39]);
  at(bed, createDrapedSnowBlanket(23, 18, 0.02, 0.23, 3, m.snow), 0, -0.126, 10.43);
  for (let i = 0; i < 67; i++) {
    sphere(
      bed,
      m.snow,
      0.26 + hash2(4, i) * 0.14,
      [i * 0.34 - 11, -0.075, 1.76 + hash2(i, 9) * 0.21],
      10,
    ).scale.set(1.22, 0.73, 1.1);
  }
  for (let i = 0; i < 14; i++) {
    const x = -4.34 + i * 0.74;
    box(ground, m.oak, [0.73, 0.102, 3.25], [x, 0.022, 5.82], 0.026);
    box(ground, m.snow, [0.724, 0.047, 3.23], [x, 0.074, 5.82], 0.022);
  }
  const balustrade = group(root);
  for (let i = -4; i < 10; i++) {
    const x = i * 1.3;
    box(balustrade, m.pine, [0.154, 0.86, 0.16], [x, 0.43, 7.2], 0.019);
    sphere(balustrade, m.brass, 0.12, [x, 0.914, 7.2]);
    for (const y of [0.31, 0.742]) box(balustrade, m.oak, [1.3, 0.099, 0.12], [x + 0.65, y, 7.2], 0.012);
  }
  const grove = group(root);
  for (let i = 0; i < 17; i++) {
    const x = i * 1.85 - 15;
    fir(grove, m, x, -4, -8 - hash2(i, 3) * 5, 5 + hash2(i, 5) * 6);
  }
  for (let i = 0; i < 4; i++)
    fir(grove, m, -8.13 - hash2(i, 3) * 4, -2, -7.5 + i * 1.37, 4.02 + hash2(i, 7) * 3);
  for (let i = 0; i < 6; i++)
    fir(grove, m, 6.32 + hash2(i, 7) * 4, -0.16, -4.85 + i * 1.5, 4.72 + hash2(i, 11) * 4);
  for (let i = 0; i < 30; i++) {
    sphere(ground, m.snow, 0.27 + hash2(2, i) * 0.51, [
      i * 0.36 - 4,
      0.027,
      6.85 + hash2(i, 8) * 0.35,
    ]).scale.set(1.31, 0.61, 1.2);
  }
  for (let i = 0; i < 21; i++) {
    sphere(ground, m.snow, 0.16 + hash2(1, i) * 0.32, [
      2.02 + i * 0.26,
      0.06,
      1.72 + hash2(i, 4) * 0.31,
    ]).scale.set(1.55, 0.71, 1);
  }
  const fence = group(root);
  for (const x of [0.97, 3.61, 6.25]) {
    cylinder(fence, m.iron, 0.052, 1.24, [x, 0.62, 4.45], 0.102);
    for (const y of [0.24, 1.11]) cylinder(fence, m.brass, 0.121, 0.053, [x, y, 4.45]);
    lantern(fence, m, [x, 1.325, 4.45], 0.85);
    if (x < 5) {
      let last: XYZ = [x, 1.28, 4.45];
      for (let i = 1; i <= 18; i++) {
        const p: XYZ = [x + (i * 2.64) / 18, 1.28 - 0.365 * Math.sin((Math.PI * i) / 18), 4.45];
        rod(fence, m.bronze, last, p, 0.018);
        sprig(fence, m.needles, 0.57, [p[0] - 0.21, p[1] + 0.08, p[2]]).rotation.z = 0.25 * Math.cos(i);
        if (i % 3 === 0) {
          sphere(fence, m.light, 0.042, [p[0], p[1], 4.55]);
          halo(fence, m.haze, 0xff9933, 0.57, [p[0], p[1], 4.58], 0.86);
        }
        last = p;
      }
    }
  }
  batch(balustrade);
  batch(fence);
  batch(grove);
  batch(ground);
  return { fence, balustrade };
}

const boughs: [OrnamentBrand, number, number, number][] = [
  ["vercel", -0.26, 3.94, 1.07],
  ["factory", 0.61, 3.098, 1.38],
  ["e2e", -0.68, 2.357, 1.56],
  ["omarchy", 0.26, 1.41, 2.06],
];

function christmasTree(root: THREE.Group, m: Palette) {
  const tree = group(root, 5.35, 0.02, 1.92);
  const pine = fir(tree, m, 0, 0, 0, 5.98, true);
  batch(pine);
  const branches = boughs.map(([brand, x, y, z]) => {
    const pivot = group(tree, x, y + 0.63, z);
    const bauble = at(
      pivot,
      createBrandOrnament3D(brand, { scale: 0.765, withString: false }),
      0,
      -0.63,
      0,
    );
    rod(pivot, m.brass, [0, 0, 0], [0, -0.236, 0], 0.011);
    const sparkle = halo(pivot, m.haze, 0xffeaa1, 1.66, [0, -0.612, 0.4], 0);
    return { pivot, brand, bauble, sparkle, start: -8 };
  });
  at(tree, new THREE.PointLight(0xffba62, 4.52, 6.1), -1.15, 2.85, 2.8);
  return { tree, branches };
}

function weather(root: THREE.Group) {
  const count = 1680;
  const points = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  points.setAttribute("position", positions);
  const seeds = Array.from({ length: count }, (_, i) => [
    hash2(i, 8) * 24 - 12,
    hash2(i, 23) * 14,
    hash2(i, 15) * 21 - 11,
    hash2(i, 42),
  ]);
  const map = canvasMap(64, 64, (c) => {
    const falloff = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    falloff.addColorStop(0, "#fff");
    falloff.addColorStop(0.33, "#f3f9ffcd");
    falloff.addColorStop(1, "#daeaff00");
    c.fillStyle = falloff;
    c.fillRect(0, 0, 64, 64);
  });
  const snow = new THREE.Points(
    points,
    new THREE.PointsMaterial({
      color: 0xf6fcff,
      size: 0.156,
      transparent: true,
      map,
      depthWrite: false,
      opacity: 0.93,
    }),
  );
  snow.frustumCulled = false;
  root.add(snow);
  return (time: number, burst: number) => {
    const n = Math.round(1150 + burst * (count - 1150));
    points.setDrawRange(0, n);
    for (let i = 0; i < n; i++) {
      const [x, y, z, d] = seeds[i];
      positions.setXYZ(
        i,
        x + Math.cos(time * 0.515 + d * 24) * (0.75 + burst * 1.36),
        11 - ((y + time * (0.42 + 0.78 * d)) % 14),
        z,
      );
    }
    positions.needsUpdate = true;
  };
}

function plume(source: THREE.Group, m: Palette, height: number, drift: number) {
  const particles = Array.from({ length: 16 }, () =>
    at(
      source,
      new THREE.Sprite(
        new THREE.SpriteMaterial({
          color: 0xe1edff,
          map: m.haze,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    ),
  );
  return (time: number, speed = 0) => {
    particles.forEach((puff, i) => {
      const t = (i / particles.length + time * 0.256) % 1;
      puff.scale.setScalar(0.58 + t * 3.8);
      puff.material.opacity = (1 - t) * 0.53;
      puff.position.set(
        (drift + speed) * t * t + 0.14 * Math.sin(i * 2.9 + time),
        height + 2.81 * t,
        0.25 * t * Math.sin(time + i),
      );
    });
  };
}

type Frame = [XYZ, XYZ];
const views: Record<CameraPreset, Frame> = {
  overview: [
    [1.43, 5.58, 16.91],
    [-0.24, 2.39, 0],
  ],
  tower: [
    [4.35, 3.32, 12.72],
    [1.43, 3.25, 0.25],
  ],
  gantry: [
    [4.29, 3.34, 9.53],
    [4.84, 2.65, 3.45],
  ],
  viaduct: [
    [-14.24, 0.25, 3.51],
    [-3.56, 0.31, 0.39],
  ],
};

export function mountSignalYardWorld(
  container: HTMLDivElement,
  callbacks: SignalYardCallbacks,
): SignalYardHandle | null {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x264774, 0.024);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 70);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minPolarAngle = 0.79;
  controls.maxPolarAngle = Math.PI * 0.535;
  controls.minDistance = 3.7;
  controls.maxDistance = 32;
  controls.rotateSpeed = 0.53;
  const manager = new THREE.LoadingManager();
  const loader = new THREE.TextureLoader(manager);
  const m = palette(loader);
  const root = group(scene);
  at(scene, new THREE.HemisphereLight(0xbddaff, 0x3460a7, 1.46));
  const moon = at(scene, new THREE.DirectionalLight(0xb9deff, 2.51), -5, 11, -7);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
  moon.shadow.normalBias = 0.021;
  moon.shadow.bias = -0.00035;
  moon.shadow.radius = 3;
  at(scene, new THREE.DirectionalLight(0xffbc7b, 1.61), -5, 6, 8);

  const { fence, balustrade } = platform(root, m);
  const { board, chimney, house } = signalBox(root, m);
  const { post, blade, lens, shine } = semaphore(root, m);
  const { base, arm } = lever(root, m);
  const train = railway(root, m);
  const { tree, branches } = christmasTree(root, m);
  const flakes = weather(root);
  const chimneySmoke = plume(chimney, m, 1.45, -1.6);
  const steam = plume(train.stack, m, 1.01, 1.45);

  let disposed = false,
    paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let preset: CameraPreset = "overview",
    aspect: SignalAspect = "clear";
  let time = 0,
    flurry = -9,
    departure = -20,
    frame = 0,
    previous = performance.now();
  const eye = new THREE.Vector3(),
    aim = new THREE.Vector3();
  let moving = false,
    portrait = false;
  function stage() {
    portrait = camera.aspect < 0.87;
    house.position.x = portrait ? 1.67 : 2.45;
    house.rotation.y = portrait ? -0.225 : -0.44;
    post.position.x = portrait ? -1.21 : -0.84;
    if (portrait) {
      base.position.set(-1.25, 0.12, 6.69);
      tree.position.set(1.59, 0.11, 6.86);
    } else {
      base.position.set(-1.02, 0.12, 5.31);
      tree.position.set(5.35, 0.02, 1.92);
    }
    tree.scale.setScalar(portrait ? 0.428 : 1);
    fence.visible = !portrait;
    balustrade.position.z = portrait ? 1.53 : 0;
  }
  function setView(snap: boolean) {
    const [pos, target] = views[preset];
    eye.set(...pos);
    aim.set(...target);
    if (portrait && preset === "overview") {
      aim.set(-0.12, 2.01, 0.45);
      eye.set(-0.5, 8.7, 23.21);
      const short = container.clientHeight < 690;
      eye
        .sub(aim)
        .multiplyScalar(THREE.MathUtils.clamp(0.49 / camera.aspect, short ? 1.11 : 1, 1.27))
        .add(aim);
    } else if (portrait && preset === "gantry") {
      aim.set(1.58, 1.23, 7.56);
      eye.set(1.52, 1.59, 11.87);
    } else {
      if (portrait && preset === "tower") aim.x = 1.67;
      const scale = Math.max(
        1,
        (preset === "overview" ? 1.31 : preset === "gantry" ? 0.83 : 0.92) / camera.aspect,
      );
      eye.sub(aim).multiplyScalar(Math.min(2.22, scale)).add(aim);
    }
    controls.maxDistance = Math.max(32, eye.distanceTo(aim) * 1.16);
    if (snap || paused) {
      camera.position.copy(eye);
      controls.target.copy(aim);
      controls.update();
      moving = false;
    } else moving = true;
  }

  const targets: THREE.Mesh[] = [];
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  function target(parent: THREE.Object3D, pos: XYZ, size: XYZ, action: () => void) {
    const hit = box(parent, invisible, size, pos);
    hit.userData.action = action;
    targets.push(hit);
  }
  function signal(next: SignalAspect) {
    aspect = next;
    callbacks.onSemaphoreToggle(aspect);
    drawOnce();
  }
  function dispatch() {
    departure = paused ? time - 1.32 : time;
    if (aspect === "caution") signal("clear");
    callbacks.onDispatch();
    drawOnce();
  }
  function chime(brand: OrnamentBrand) {
    const bell = branches.find((b) => b.brand === brand)!;
    bell.start = time;
    callbacks.onOrnamentClick(brand);
    drawOnce();
  }
  target(arm, [0, 1.01, 0], [0.56, 2.14, 0.65], dispatch);
  target(base, [0, 0.563, 0], [1.91, 1.13, 1], dispatch);
  target(board, [0, 0, 0], [2.37, 1.35, 0.35], callbacks.onLedger);
  const toggle = () => signal(aspect === "clear" ? "caution" : "clear");
  target(post, [0, 3, 0.07], [0.84, 5.4, 0.65], toggle);
  target(blade, [-0.85, 0, 0], [2.02, 0.62, 0.42], toggle);
  for (const b of branches) target(b.bauble, [0, 0, 0], [1.38, 1.35, 1], () => chime(b.brand));
  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  function pick(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(targets, false)[0]?.object;
  }
  let start: THREE.Vector2 | null = null;
  function down(e: PointerEvent) {
    start = e.isPrimary ? new THREE.Vector2(e.clientX, e.clientY) : null;
    moving = false;
  }
  function up(e: PointerEvent) {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 7) pick(e)?.userData.action();
    start = null;
  }
  function hover(e: PointerEvent) {
    canvas.style.cursor = e.buttons ? "grabbing" : pick(e) ? "pointer" : "grab";
  }
  function draw(dt: number) {
    if (moving) {
      const k = paused ? 1 : 1 - Math.exp(-dt * 5.9);
      camera.position.lerp(eye, k);
      controls.target.lerp(aim, k);
      if (camera.position.distanceTo(eye) < 0.018) moving = false;
      controls.update();
    }
    const clear = aspect === "clear";
    const duration = time - departure;
    const pull = duration < 2.38;
    const blend = dt === 0 ? 1 : 1 - Math.exp(-dt * 8);
    blade.rotation.z += ((clear ? -0.586 : 0) - blade.rotation.z) * blend;
    arm.rotation.z += ((pull ? -0.637 : 0.603) - arm.rotation.z) * blend;
    lens.color.setHex(clear ? 0x24f69e : 0xffb820);
    shine.material.color.copy(lens.color);
    const travel = THREE.MathUtils.smoothstep(duration, 0, 11);
    // Wrap only after the last carriage clears the far end of the bridge.
    const rest = portrait ? 1.81 : -0.34;
    const x = travel >= 1 ? rest : travel < 0.59 ? rest - 56 * travel : 56 * (1 - travel) + rest;
    train.move(x);
    chimneySmoke(time);
    steam(time, travel > 0 && travel < 1 ? 3 : 0);
    flakes(time, 1 - THREE.MathUtils.smoothstep(time - flurry, 1.45, 5.28));
    for (const [i, b] of branches.entries()) {
      const age = time - b.start;
      b.pivot.rotation.z =
        0.039 * Math.sin(time * 1.37 + i) + 0.394 * Math.exp(-age * 1.29) * Math.sin(age * 9.3);
      b.sparkle.material.opacity = Math.max(0, 1 - age * 0.62) * (0.72 + 0.28 * Math.cos(age * 17));
    }
    renderer.render(scene, camera);
  }
  function tick(now: number) {
    if (disposed) return;
    const dt = Math.min(0.08, (now - previous) * 0.001);
    previous = now;
    time += dt;
    draw(dt);
    frame = requestAnimationFrame(tick);
  }
  function drawOnce() {
    if (paused && !disposed) draw(0);
  }
  function resize() {
    const w = container.clientWidth,
      h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    stage();
    setView(true);
    draw(0);
  }
  const observer = new ResizeObserver(resize);
  container.appendChild(canvas);
  resize();
  observer.observe(container);
  controls.addEventListener("change", drawOnce);
  manager.onLoad = drawOnce;
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointermove", hover);
  canvas.addEventListener("webglcontextlost", callbacks.onFailure);
  function setPaused(value: boolean) {
    cancelAnimationFrame(frame);
    paused = value;
    if (!paused) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  if (!paused) frame = requestAnimationFrame(tick);
  return {
    setCameraPreset(next) {
      preset = next;
      setView(false);
      drawOnce();
    },
    setSignalAspect: signal,
    dispatchExpress: dispatch,
    triggerSnowFlurry() {
      flurry = time;
      drawOnce();
    },
    chime,
    setPaused,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointermove", hover);
      canvas.removeEventListener("webglcontextlost", callbacks.onFailure);
      controls.removeEventListener("change", drawOnce);
      controls.dispose();
      const textures = new Set<THREE.Texture>(),
        materials = new Set<THREE.Material>();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite || obj instanceof THREE.Points) {
          if (!(obj instanceof THREE.Sprite)) obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((material) => materials.add(material));
          else materials.add(obj.material);
        }
      });
      for (const material of materials) {
        for (const value of Object.values(material))
          if (value instanceof THREE.Texture) textures.add(value);
        material.dispose();
      }
      for (const texture of textures) texture.dispose();
      moon.shadow.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
