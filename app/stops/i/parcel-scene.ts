import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createBench, destination } from "./bench";
import { glow, mesh, paint, palette, place } from "./craft";
import { createGift } from "./gift";
import {
  fadeTarget,
  frameCamera,
  previewCamera,
  previewFrame,
  workshopSpan,
  type PreviewFrame,
} from "./framing";

export type DispatchPhase = "ready" | "dispatching" | "arrived" | "returning";
export type CameraPreset = "workshop" | "ornaments" | "parcel" | "chute";
export type LightingMood = "hearth" | "frost";
export type WorkshopEvent = "parcel-rock" | "lamp-toggle" | "ornament-chime" | "snow-flurry";

interface Options {
  wood: HTMLImageElement;
  paper: HTMLImageElement;
  highlight: HTMLDivElement;
  onManifest: () => void;
  onFailure: () => void;
  initialReducedMotion: boolean;
  onPhaseChange: (phase: DispatchPhase) => void;
  onMoodChange: (mood: LightingMood) => void;
  onFlurryChange: (active: boolean) => void;
  onWorkshopEvent: (event: WorkshopEvent, detail?: string) => void;
  onUserOrbit: () => void;
}

export interface WorkshopSceneHandle {
  tap: (x: number, y: number, preview?: PreviewFrame) => void;
  highlight: (target: string | null) => void;
  dispatch: () => void;
  reset: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setLightingMood: (mood: LightingMood) => void;
  triggerSnowFlurry: () => void;
  rockParcel: () => void;
  twirl: (index: number) => void;
  setReducedMotion: (reduced: boolean) => void;
  dispose: () => void;
}

const clamp = T.MathUtils.clamp;
const lerp = T.MathUtils.lerp;
const smooth = T.MathUtils.smoothstep;
const duration = 4.4;

function particles(scene: T.Scene, map: T.Texture, count: number, size: number, color: string) {
  const geo = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3);
  geo.setAttribute("position", positions);
  const material = new T.PointsMaterial({
    map,
    size,
    color,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const points = place(scene, new T.Points(geo, material));
  points.frustumCulled = false;
  return { points, positions, material };
}

function release(scene: T.Scene) {
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  scene.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Sprite) {
      if (!(obj instanceof T.Sprite)) geometries.add(obj.geometry);
      if (obj instanceof T.InstancedMesh) obj.dispose();
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        materials.add(m);
        for (const value of Object.values(m)) if (value instanceof T.Texture) textures.add(value);
      }
    }
    if (obj instanceof T.DirectionalLight) obj.shadow.dispose();
  });
  for (const resource of [...geometries, ...materials, ...textures]) resource.dispose();
}

export function mountScene(
  canvas: HTMLCanvasElement,
  options: Options,
  signal: AbortSignal,
): WorkshopSceneHandle | undefined {
  if (signal.aborted) return;
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!context || context.isContextLost()) return;

  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.73;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const camera = new T.PerspectiveCamera(25, 1, 0.1, 60);
  const scene = new T.Scene();
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.035);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.29;

  const wood = new T.Texture(options.wood);
  const paper = new T.Texture(options.paper);
  wood.needsUpdate = paper.needsUpdate = true;
  wood.colorSpace = paper.colorSpace = T.SRGBColorSpace;
  const p = palette(wood);
  const machine = createBench(p);
  const parcel = createGift(p, paper);
  scene.add(machine.bench, parcel.gift);
  const key = place(scene, new T.DirectionalLight("#ffdbac", 1.98), -4.7, 3.8, 2.7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00032;
  key.shadow.normalBias = 0.005;
  key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 0.25, far: 20 });
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key.target);
  const moon = place(scene, new T.DirectionalLight("#8dbdff", 1.45), 2.3, 4, -5);
  const fire = place(scene, new T.PointLight("#ff8832", 8, 8, 1.5), 2.85, 1.4, 0.42);
  const sealLight = place(scene, new T.PointLight("#ffb43f", 0, 2.5), 0, 0.78, 1.55);
  const contactMap = paint(256, 256, (c) => {
    c.filter = "blur(10px)";
    c.fillStyle = "#000";
    c.fillRect(28, 28, 200, 200);
  });
  const contact = mesh(
    scene,
    new T.PlaneGeometry(3.32, 2.5),
    new T.MeshBasicMaterial({
      map: contactMap,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
    0,
    0.002,
    0,
  );
  contact.rotation.x = -Math.PI / 2;
  const stars = paint(64, 64, (c) => {
    c.fillStyle = "white";
    c.beginPath();
    c.moveTo(32, 0);
    for (const [x, y] of [
      [64, 32],
      [32, 64],
      [0, 32],
      [32, 0],
    ])
      c.quadraticCurveTo(32, 32, x, y);
    c.fill();
  });
  const burst = particles(scene, stars, 68, 0.21, "#ffce6a");
  const flakes = particles(scene, p.soft, 240, 0.19, "#d2ebff");
  const glint = glow(parcel.seal, stars, "#ffeaae", 0.24, [0.12, 0.14, 0.076]);

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  scene.traverse((obj) => {
    if (obj instanceof T.Mesh && obj.material.map) obj.material.map.anisotropy = aniso;
  });
  let reduced = options.initialReducedMotion,
    disposed = false;
  let phase: DispatchPhase = "ready",
    preset: CameraPreset = "workshop",
    mood: LightingMood = "hearth";
  let time = 0,
    progressTime = 0,
    returnFrom = 0,
    returnAt = 0,
    sparkAt = -12,
    rockAt = -12,
    flurryUntil = -12,
    cool = 0;
  let frame = 0,
    last = performance.now(),
    width = 0,
    height = 0;
  let yaw = 0,
    tilt = 0,
    zoom = 1;
  let goalYaw = 0,
    goalTilt = 0,
    goalZoom = 1;
  const aim = new T.Vector3(),
    eye = new T.Vector3();
  const warm = new T.Color("#ffdaab"),
    cold = new T.Color("#c9dfff");
  const amber = new T.Color("#ff7122"),
    green = new T.Color("#82ff9d");

  function resize() {
    const w = Math.max(1, canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, canvas.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === width && h === height && renderer.getPixelRatio() === dpr) return false;
    width = w;
    height = h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    return true;
  }

  function setPhase(next: DispatchPhase) {
    phase = next;
    options.onPhaseChange(phase);
  }

  function setCameraPreset(next: CameraPreset) {
    dirty = true;
    highlight(null);
    preset = next;
    goalYaw = goalTilt = 0;
    goalZoom = 1;
  }

  function setLightingMood(next: LightingMood) {
    dirty = true;
    mood = next;
    options.onMoodChange(mood);
    options.onWorkshopEvent("lamp-toggle", mood);
  }

  function rockParcel() {
    rockAt = time;
    sparkAt = time;
    options.onWorkshopEvent("parcel-rock");
  }

  function twirl(index: number) {
    const item = machine.ornaments[index];
    if (!item) return;
    item.spin = reduced ? 0 : 1;
    options.onWorkshopEvent("ornament-chime", item.brand);
  }

  function triggerSnowFlurry() {
    if (!reduced) {
      flurryUntil = time + 4;
      options.onFlurryChange(true);
    }
    options.onWorkshopEvent("snow-flurry", reduced ? "still" : undefined);
  }

  function finish() {
    progressTime = duration;
    setPhase("arrived");
    sparkAt = time;
  }

  function dispatch() {
    if (phase !== "ready") return;
    setCameraPreset("workshop");
    if (reduced) finish();
    else setPhase("dispatching");
  }

  function rewind() {
    progressTime = 0;
    setPhase("ready");
  }

  function reset() {
    if (phase === "ready" || phase === "returning") return;
    setCameraPreset("workshop");
    sparkAt = rockAt = -12;
    returnFrom = progressTime;
    returnAt = time;
    if (reduced || !returnFrom) rewind();
    else setPhase("returning");
  }

  function operate(elapsed: number) {
    // Reverse the conveyor, not the postmark. A cancelled press only retracts from its current depth.
    const retracting = phase === "returning" && returnFrom < 1.35;
    const stampTime = retracting ? returnFrom : elapsed;
    const pressure = retracting ? elapsed / returnFrom : 1;
    const press = (smooth(stampTime, 0, 0.6) - smooth(stampTime, 0.87, 1.34)) * pressure;
    const lift = (smooth(stampTime, 0, 0.32) - smooth(stampTime, 1.01, 1.37)) * pressure;
    const run = smooth(elapsed, 1.35, 4.2);
    const settle = Math.sin(elapsed * 13) * Math.sin(run * Math.PI);
    const x = destination * run;
    const rock = reduced ? 0 : Math.max(0, 1 - (time - rockAt) / 0.88);
    parcel.gift.position.set(x, Math.abs(settle) * 0.012 + rock * 0.035, 0);
    parcel.gift.rotation.z = rock * Math.sin(21 * (time - rockAt)) * 0.046 + settle * 0.005;
    parcel.bow.rotation.z = reduced ? 0 : 0.014 * Math.sin(2.1 * time) + 0.052 * settle;
    parcel.ink.visible = stampTime >= 0.6;
    contact.position.x = x;
    machine.stamp.position.set(
      lerp(-1.41, 0.81, press),
      lerp(-0.941, 0.61, press) + 0.3 * (lift - press),
      lerp(1.68, 0.993, press),
    );
    machine.stamp.rotation.x = (lift * Math.PI) / 2;
    for (const roller of machine.rollers) roller.rotation.z = -x / 0.112;
    machine.gears.forEach((gear, i) => {
      gear.rotation.z = x * (i % 2 ? 24 / 14 : -1) * 4.3;
    });
    const light = smooth(elapsed, 3.8, 4.32);
    machine.lens.emissive.lerpColors(amber, green, light);
    machine.lens.emissiveIntensity = 0.27 + light * 2.6;
    machine.halo.material.color.lerpColors(amber, green, light);
    machine.halo.material.opacity = 0.12 + light * 0.52;
    machine.lampLight.intensity = 0.45 + light * 1.9;
    machine.lampLight.color.lerpColors(amber, green, light);
    sealLight.position.x = x;
    sealLight.intensity = (elapsed > 0.57 && elapsed < 0.95 ? 1.4 : 0) + rock * 2;
    glint.material.opacity = reduced ? 0.55 : 0.15 + Math.pow(0.5 + 0.5 * Math.sin(time * 2.6), 10) * 0.85;
    return x;
  }

  function compose(x: number, dt: number, instant = false) {
    const portrait = width / height < 1.04;
    const easing = reduced || instant ? 1 : 1 - Math.exp(-dt * 6);
    yaw = lerp(yaw, goalYaw, easing);
    tilt = lerp(tilt, goalTilt, easing);
    zoom = lerp(zoom, goalZoom, easing);
    const ornaments = preset === "ornaments",
      close = preset === "parcel",
      chute = preset === "chute";
    const cx = chute ? destination - 0.2 : ornaments ? 0.1 : x;
    const progress = smooth(x, 0, destination);
    const cy = chute ? 1.06 : ornaments ? (portrait ? 0.16 : -0.46) : close ? 1 : 0.6 + 0.24 * progress;
    const cz = ornaments ? 1.3 : 0;
    const span =
      preset === "workshop"
        ? workshopSpan(camera.aspect, progress)
        : portrait
          ? Math.max(
              ornaments ? 4.4 : close ? 6.4 : 8.32,
              (ornaments ? 2.96 : close ? 3.35 : 4.85) / camera.aspect,
            )
          : Math.max(
              ornaments ? 2.16 : close ? 3.96 : 5.3,
              (ornaments ? 4.7 : close ? 5.66 : 7.82) / camera.aspect,
            );
    const dist = (span * zoom) / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
    const pitch = clamp((ornaments ? 0.16 : close ? 0.44 : chute ? 0.19 : 0.285) + tilt, 0.07, 0.8);
    const angle = (ornaments ? -0.08 : chute ? 0.24 : -0.369) + yaw;
    const target = new T.Vector3(cx, cy, cz);
    const offset = new T.Vector3(
      Math.sin(angle) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(angle) * Math.cos(pitch),
    );
    aim.lerp(target, easing);
    eye.lerp(offset.multiplyScalar(dist), easing);
    camera.position.copy(aim).add(eye);
    camera.lookAt(aim);
    frameCamera(camera, width, height);
    key.position.x = aim.x - 4.7;
    key.target.position.x = aim.x;
  }

  function animate(dt: number, instant = false) {
    if (phase === "dispatching") {
      progressTime += dt;
      if (progressTime >= duration) finish();
    } else if (phase === "returning") {
      const u = smooth(time - returnAt, 0, Math.min(2.1, 0.3 + returnFrom * 0.48));
      progressTime = lerp(returnFrom, returnFrom < 1.35 ? 0 : 1.35, u);
      if (u === 1) rewind();
    }
    const previousX = parcel.gift.position.x;
    const x = operate(progressTime);
    if (preset === "workshop" || preset === "parcel") aim.x += x - previousX;
    compose(x, dt, instant);
    cool = lerp(cool, mood === "hearth" ? 0 : 1, reduced ? 1 : Math.min(1, dt * 3.8));
    key.color.lerpColors(warm, cold, cool);
    moon.intensity = 1.45 + cool * 1.55;
    fire.intensity = (6 + Math.sin(9 * time) * 0.74 + Math.sin(14 * time) * 0.5) * (1 - cool * 0.68);
    machine.light.intensity = (2.45 + Math.sin(12 * time) * 0.23) * (1 - cool * 0.47);
    machine.flames.forEach((flame, i) => {
      flame.scale.y = 1 + 0.095 * Math.sin(10 * time + 2 * i);
      flame.rotation.z = 0.13 * Math.sin(6 * time + i);
    });
    machine.ornaments.forEach(({ pivot, item, spin }, i) => {
      const current = reduced ? 0 : Math.max(0, spin - dt * 0.94);
      machine.ornaments[i].spin = current;
      item.rotation.y = -2 * Math.PI * current * current;
      pivot.rotation.z = 0.052 * Math.sin(time * 1.9 + i * 2) + 0.23 * Math.sin(current * 6);
    });
    const age = time - sparkAt;
    burst.points.visible = !reduced && age < 1.46;
    if (burst.points.visible) {
      burst.points.position.set(x, phase === "arrived" ? 1.45 : 0.77, 0.99);
      burst.material.opacity = 1 - age / 1.46;
      for (let i = 0; i < burst.positions.count; i++) {
        const r = (age + 0.03) * (0.56 + (i % 9) * 0.25);
        burst.positions.setXYZ(
          i,
          r * Math.cos(i * 2.4),
          r * Math.sin(i * 2.4) + age * (1.3 - age),
          Math.cos(i * 3.9) * age,
        );
      }
      burst.positions.needsUpdate = true;
    }
    if (flurryUntil > 0 && time >= flurryUntil) {
      flurryUntil = -1;
      options.onFlurryChange(false);
    }
    const snow = Math.max(0, Math.min(1, flurryUntil - time));
    flakes.points.visible = !reduced;
    flakes.material.opacity = 0.39 + snow * 0.59;
    flakes.material.size = 0.164 + snow * 0.15;
    for (let i = 0; i < flakes.positions.count; i++) {
      const drift = i * 3.1 + time * 0.44;
      const y = 4.8 - ((i * 2.117 + time * (0.24 + (i % 7) * 0.06)) % 6.2);
      flakes.positions.setXYZ(
        i,
        ((i * 1.37) % 11) - 4 + 0.16 * Math.sin(drift),
        y,
        i < 65 ? -2.8 - (i % 5) : -3.5 + snow * 5.8 - (1 - snow) * 14,
      );
    }
    flakes.positions.needsUpdate = true;
    renderer.render(scene, camera);
    positionHighlight();
  }

  const ray = new T.Raycaster();
  const subjects = [
    { name: "parcel", root: parcel.gift, anchor: [-0.48, 0.82, 0.93], label: "Practice dispatch" },
    { name: "tag", root: parcel.tag, anchor: [0, 0, 0.01], label: "Manifest" },
    { name: "seal", root: parcel.seal, anchor: [0, 0, 0.06], label: "Check the seal" },
    { name: "stamp", root: machine.stamp, anchor: [0, 0.54, 0], label: "Practice dispatch" },
    { name: "lamp", root: machine.lamp, anchor: [0, 0, 0], label: "Change light" },
    { name: "candles", root: machine.candles, anchor: [0, 1.14, 0], label: "Change light" },
    ...machine.ornaments.map(({ brand, item }) => ({
      name: brand,
      root: item,
      anchor: [0, 0, 0],
      label: `Thank you · ${brand.toUpperCase()}`,
    })),
  ];
  // Only physical meshes should consume a tap. In particular, glow sprites and paper shadows
  // extend well past the lamp, tag and seal.
  const targets = new Map<T.Object3D, string>();
  for (const { name, root } of subjects) {
    root.traverse((obj) => {
      if (obj instanceof T.Mesh && !obj.material.transparent) targets.set(obj, name);
    });
  }
  const solids = Array.from(targets.keys());
  const marker = options.highlight;
  const projected = new T.Vector3();
  let selected: (typeof subjects)[number] | undefined;
  function positionHighlight() {
    if (!selected) return;
    if ((selected.name === "parcel" || selected.name === "stamp") && phase !== "ready") {
      highlight(null);
      return;
    }
    projected.fromArray(selected.anchor).applyMatrix4(selected.root.matrixWorld).project(camera);
    const x = ((projected.x + 1) * width) / 2;
    const y = ((1 - projected.y) * height) / 2;
    marker.hidden = x < 0 || x > width || y < 0 || y > height;
    if (marker.hidden) return;
    marker.style.transform = `translate3d(${x}px,${y}px,0)`;
    marker.style.setProperty("--shift", `${clamp(x, 85, width - 85) - x}px`);
  }
  function highlight(name: string | null) {
    selected = subjects.find((subject) => subject.name === name);
    marker.hidden = !selected;
    if (!selected) return;
    marker.textContent = selected.label;
    positionHighlight();
  }
  function hit(x: number, y: number, preview?: PreviewFrame) {
    const r = preview ?? canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(((x - r.left) * 2) / r.width - 1, 1 - ((y - r.top) * 2) / r.height),
      preview ? previewCamera(camera, aim, preview) : camera,
    );
    const first = ray.intersectObjects(solids, false)[0];
    const target = first && targets.get(first.object);
    if ((target === "parcel" || target === "stamp") && phase !== "ready") return null;
    return target ?? null;
  }
  function activate(name: string | null) {
    highlight(null);
    if (name === "parcel" || name === "stamp") dispatch();
    else if (name === "tag") options.onManifest();
    else if (name === "seal") rockParcel();
    else if (name === "lamp" || name === "candles") setLightingMood(mood === "hearth" ? "frost" : "hearth");
    else if (name) twirl(machine.ornaments.findIndex((o) => o.brand === name));
  }
  canvas.addEventListener("pointerleave", () => highlight(null), { signal });
  let drag: { x: number; y: number; id: number; moved: boolean; frame?: PreviewFrame } | null = null;
  const touches = new Map<number, T.Vector2>();
  const gap = () => {
    const [a, b] = touches.values();
    return Math.max(1, a.distanceTo(b));
  };
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0) return;
      highlight(null);
      canvas.setPointerCapture(e.pointerId);
      if (e.pointerType === "touch") touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
      if (!e.isPrimary) {
        if (drag) drag.moved = true;
        return;
      }
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, frame: previewFrame(canvas) };
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const point = touches.get(e.pointerId);
      if (point && touches.size === 2) {
        const previous = gap();
        point.set(e.clientX, e.clientY);
        goalZoom = clamp((goalZoom * previous) / gap(), 0.61, 1.34);
        options.onUserOrbit();
        dirty = true;
        return;
      }
      point?.set(e.clientX, e.clientY);
      if (!drag) {
        if (e.pointerType === "mouse") {
          const name = hit(e.clientX, e.clientY);
          canvas.style.cursor = name ? "pointer" : "grab";
          highlight(name);
        }
        return;
      }
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) options.onUserOrbit();
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: true };
      dirty = true;
      goalYaw = clamp(goalYaw - dx * 0.005, -0.77, 1.21);
      goalTilt = clamp(goalTilt + dy * 0.004, -0.2, 0.45);
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      touches.delete(e.pointerId);
      if (drag && touches.has(drag.id)) {
        const { x, y } = touches.get(drag.id)!;
        drag = { ...drag, x, y };
      }
      if (drag?.id !== e.pointerId) return;
      const { moved, frame } = drag;
      drag = null;
      if (moved) return;
      const pick = (source?: PreviewFrame) => hit(e.clientX, e.clientY, source);
      activate(frame ? fadeTarget(frame, pick) : pick());
    },
    { signal },
  );
  canvas.addEventListener(
    "pointercancel",
    (e) => {
      drag = null;
      touches.delete(e.pointerId);
    },
    { signal },
  );
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      dirty = true;
      goalZoom = clamp(goalZoom * Math.exp(e.deltaY * 0.001), 0.61, 1.34);
      options.onUserOrbit();
    },
    { passive: false, signal },
  );
  let dirty = false;
  function tick(now: number) {
    if (disposed) return;
    const dt = clamp((now - last) / 1000, 0, 0.15);
    last = now;
    if (!reduced) time += dt;
    try {
      if (!reduced || dirty) animate(dt);
    } catch {
      options.onFailure();
      return;
    }
    dirty = false;
    frame = requestAnimationFrame(tick);
  }
  resize();
  try {
    animate(0, true);
    if (context.isContextLost()) throw new Error("Workshop context lost");
  } catch (error) {
    release(scene);
    env.dispose();
    renderer.dispose();
    throw error;
  }
  function resized() {
    if (disposed) return;
    try {
      if (resize()) animate(0, true);
    } catch {
      options.onFailure();
    }
  }
  const observer = new ResizeObserver(resized);
  observer.observe(canvas);
  window.addEventListener("resize", resized, { signal });
  frame = requestAnimationFrame(tick);

  return {
    dispatch,
    reset,
    tap: (x, y, preview) => activate(hit(x, y, preview)),
    highlight,
    setReducedMotion(next) {
      reduced = next;
      dirty = true;
      if (next) {
        if (phase === "dispatching") finish();
        if (phase === "returning") rewind();
        flurryUntil = -1;
        options.onFlurryChange(false);
      }
    },
    setCameraPreset,
    setLightingMood,
    triggerSnowFlurry,
    rockParcel,
    twirl,
    dispose() {
      if (disposed) return;
      disposed = true;
      highlight(null);
      cancelAnimationFrame(frame);
      observer.disconnect();
      release(scene);
      env.dispose();
      renderer.dispose();
    },
  };
}
