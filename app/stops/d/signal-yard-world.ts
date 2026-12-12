import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createBrandOrnament3D } from "../../components/three-ornaments";
import type { OrnamentBrand } from "../../components/BrandOrnaments";
import { railway } from "./express";
import { lap, rail, rideSeconds, travel } from "./circuit";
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
  type YardImages,
} from "./world-geometry";

export type Ride = "yard" | "riding" | "paused" | "returning" | "away" | "dispatched";
export type YardAction = "train" | "lever" | "ledger" | "signal" | OrnamentBrand;
type OpeningFrame = { aspect: number; short: boolean };

interface SignalYardCallbacks {
  onOrnamentClick: (brand: OrnamentBrand) => void;
  onSignal: (clear: boolean) => void;
  onRide: (ride: Ride) => void;
  onReady: () => void;
  onLedger: () => void;
  onFailure: () => void;
}

export interface SignalYardHandle {
  activate: (action: YardAction) => void;
  highlight: (action: YardAction | null) => void;
  pick: (x: number, y: number, preview?: OpeningFrame) => void;
  togglePause: () => void;
  returnToYard: () => void;
  suspend: (hidden: boolean) => void;
  setReduced: (reduce: boolean) => void;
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
      puff.material.opacity = (1 - t) * 0.35;
      puff.position.set(
        (drift + speed) * t * t + 0.14 * Math.sin(i * 2.9 + time),
        height + 2.81 * t,
        0.25 * t * Math.sin(time + i),
      );
    });
  };
}

export function mountSignalYardWorld(
  container: HTMLDivElement,
  images: YardImages,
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
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 115);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minPolarAngle = 0.79;
  controls.maxPolarAngle = Math.PI * 0.535;
  controls.minDistance = 3.7;
  controls.maxDistance = 32;
  controls.rotateSpeed = 0.53;
  const m = palette(images);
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
    hidden = false,
    ready = false;
  let reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ride: Ride = "yard",
    clear = true;
  let time = 0,
    rideTime = 0,
    miles = 0,
    berth = 0,
    frame = 0,
    lastTime = 0;
  let blending = 0,
    blendSeconds = 0,
    reconnecting = false;
  const yardEye = new THREE.Vector3(),
    yardAim = new THREE.Vector3();
  const fromEye = new THREE.Vector3(),
    fromAim = new THREE.Vector3();
  const eye = new THREE.Vector3(),
    aim = new THREE.Vector3();
  const smooth = THREE.MathUtils.smoothstep;
  const inYard = () => ride === "yard" || ride === "away" || ride === "dispatched";
  const animate = () =>
    ride !== "paused" && (ride === "riding" || ride === "returning" || ride === "away" || !reduced);
  function stage(aspect = camera.aspect, short = container.clientHeight < 690) {
    const portrait = aspect <= 0.87;
    house.position.x = portrait ? 1.67 : 2.45;
    house.rotation.y = portrait ? -0.225 : -0.44;
    post.position.x = portrait ? -1.21 : -0.84;
    if (portrait) {
      base.position.set(-1.25, 0.12, 6.69);
      tree.position.set(1.59, 0.11, 6.86);
      yardAim.set(-0.12, 2.01, 0.45);
      yardEye.set(-0.5, 8.7, 23.21);
      yardEye
        .sub(yardAim)
        .multiplyScalar(THREE.MathUtils.clamp(0.49 / aspect, short ? 1.11 : 1, 1.27))
        .add(yardAim);
    } else {
      base.position.set(-1.02, 0.12, 5.31);
      tree.position.set(5.35, 0.02, 1.92);
      yardEye.set(1.43, 5.58, 16.91);
      yardAim.set(-0.24, 2.39, 0);
      yardEye
        .sub(yardAim)
        .multiplyScalar(Math.max(1, 1.31 / aspect))
        .add(yardAim);
    }
    tree.scale.setScalar(portrait ? 0.428 : 1);
    fence.visible = !portrait;
    balustrade.position.z = portrait ? 1.53 : 0;
    if (ride === "yard" || ride === "dispatched") berth = portrait ? -1.81 : 0.34;
  }

  function transition(seconds: number, rejoin = false) {
    fromEye.copy(camera.position);
    fromAim.copy(controls.target);
    blendSeconds = seconds;
    blending = 0;
    reconnecting = rejoin;
  }
  function moveCamera(distance: number, dt: number) {
    const returning = ride === "returning";
    const narrow = 1 - smooth(camera.aspect, 0.46, 1.4);
    const remain = lap - distance;
    // Follow the track centre past the station roof, then drift out over the platform.
    const approach = 1 - smooth(remain, 14, 30);
    const pass = smooth(distance, 38, 69) * (1 - smooth(distance, 94, 121));
    const lead = 7.4 + 4.2 * narrow - pass * (9 + 2 * narrow);
    const lateral = 5.8 + 1.7 * narrow + pass * (3.1 + 6.1 * narrow);
    const path = rail(berth + distance + lead, THREE.MathUtils.lerp(lateral, 0.15, approach));
    const trailing = -1.38 + 1.11 * narrow + pass * narrow * 0.62;
    const look = rail(berth + distance + THREE.MathUtils.lerp(trailing, 0.64, approach));
    eye
      .set(path.x, 3.45 + 0.83 * narrow + approach * 5.3 + pass * 1.29, path.z)
      .applyMatrix4(train.track.matrixWorld);
    aim.set(look.x, 1.3, look.z).applyMatrix4(train.track.matrixWorld);
    const arrive = smooth(rideTime, rideSeconds - 2.16, rideSeconds);
    eye.lerp(yardEye, arrive);
    aim.lerp(yardAim, arrive);
    blending += dt;
    const mix = smooth(blending, 0, blendSeconds);
    if (returning) {
      camera.position.lerpVectors(fromEye, yardEye, mix);
      camera.position.y += Math.sin(mix * Math.PI) * 14;
      controls.target.lerpVectors(fromAim, yardAim, mix);
    } else {
      camera.position.lerpVectors(fromEye, eye, mix);
      if (reconnecting)
        camera.position.y += Math.sin(mix * Math.PI) * 16 * smooth(blendSeconds, 0, 2.75);
      const frameTrain = reconnecting ? mix : smooth(blending, 0, blendSeconds - 0.75 * narrow);
      controls.target.lerpVectors(fromAim, aim, frameTrain);
    }
    camera.lookAt(controls.target);
    if (returning && mix === 1) changeRide(rideTime >= rideSeconds ? "yard" : "away");
  }

  const targets: THREE.Mesh[] = [];
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  // Block rays to passing coaches without raycasting every timber, pane and icicle.
  const gable = box(house, invisible, [3.3, 3.3, 3.2], [0, 3.97, 0]);
  gable.rotation.z = Math.PI / 4;
  targets.push(gable, box(house, invisible, [4.25, 4, 3.27], [0, 2, 0]));
  function target(parent: THREE.Object3D, action: YardAction, pos: XYZ, size: XYZ) {
    const hit = box(parent, invisible, size, pos);
    hit.userData.action = action;
    targets.push(hit);
  }
  target(arm, "lever", [0, 1.01, 0], [0.56, 2.14, 0.65]);
  target(base, "lever", [0, 0.563, 0], [1.91, 1.13, 1]);
  target(board, "ledger", [0, 0, 0], [2.37, 1.35, 0.35]);
  target(post, "signal", [0, 3, 0.07], [0.84, 5.4, 0.65]);
  target(blade, "signal", [-0.85, 0, 0], [2.02, 0.62, 0.42]);
  for (const b of branches) target(b.bauble, b.brand, [0, 0, 0], [1.38, 1.35, 1]);
  train.cars.forEach((car, i) => target(car, "train", [i ? 0 : -0.21, 1, 0], [i ? 4 : 4.7, 2.19, 1.89]));
  const gleam = halo(root, m.haze, 0xffd071, 1.5, [0, 0, 0], 0);
  let highlighted: YardAction | null = null;
  function highlight(action: YardAction | null) {
    if (highlighted === action) return;
    highlighted = action;
    if (!animate()) render(0);
  }
  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  function hitTest(x: number, y: number, view = camera): YardAction | null {
    if (!inYard()) return null;
    pointer.set(x * 2 - 1, 1 - y * 2);
    ray.setFromCamera(pointer, view);
    return ray.intersectObjects(targets, false)[0]?.object.userData.action ?? null;
  }
  function changeRide(next: Ride) {
    ride = next;
    controls.enabled = inYard();
    highlighted = null;
    canvas.style.cursor = inYard() ? "grab" : "default";
    callbacks.onRide(next);
  }
  function activate(action: YardAction) {
    if (disposed || !inYard()) return;
    if (action === "train" || action === "lever") {
      if (!clear) callbacks.onSignal(true);
      clear = true;
      if (ride === "away") {
        transition(Math.min(2.75, rideSeconds - rideTime), true);
        changeRide("riding");
      } else if (ride === "yard") {
        rideTime = 0;
        transition(2.7);
        changeRide(reduced ? "dispatched" : "riding");
      }
    } else if (action === "ledger") callbacks.onLedger();
    else if (action === "signal") {
      clear = !clear;
      callbacks.onSignal(clear);
    } else {
      const ornament = branches.find((b) => b.brand === action)!;
      ornament.start = time;
      callbacks.onOrnamentClick(action);
    }
    redraw();
  }
  function openingHit(x: number, y: number, preview: OpeningFrame) {
    // A resize during loading can also switch which side of the platform the props occupy.
    const switched = (preview.aspect <= 0.87) !== (camera.aspect <= 0.87);
    const syncTargets = () => {
      if (!switched) return;
      train.move(berth, miles);
      for (const target of targets) target.updateWorldMatrix(true, false);
    };
    stage(preview.aspect, preview.short);
    syncTargets();
    const view = new THREE.PerspectiveCamera(camera.fov, preview.aspect, camera.near, camera.far);
    view.position.copy(yardEye);
    view.lookAt(yardAim);
    view.updateMatrixWorld();
    const action = hitTest(x, y, view);
    stage();
    syncTargets();
    return action;
  }
  function pick(x: number, y: number, preview?: OpeningFrame) {
    const action = preview && ride === "yard" ? openingHit(x, y, preview) : hitTest(x, y);
    if (action) activate(action);
  }
  function togglePause() {
    if (ride === "paused") changeRide("riding");
    else if (ride === "riding") changeRide("paused");
    else if (ride === "dispatched") {
      transition(2.7);
      changeRide("riding");
    }
    redraw();
  }
  function returnToYard() {
    if (ride === "dispatched") {
      changeRide("yard");
    } else if (ride === "paused" || ride === "riding") {
      transition(2.36);
      changeRide("returning");
    }
    redraw();
  }

  let start: THREE.Vector2 | null = null;
  function down(e: PointerEvent) {
    start = e.isPrimary && e.button === 0 ? new THREE.Vector2(e.clientX, e.clientY) : null;
  }
  function up(e: PointerEvent) {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 7) {
      const rect = canvas.getBoundingClientRect();
      pick((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
    }
    start = null;
  }
  function hover(e: PointerEvent) {
    if (!inYard()) return;
    const rect = canvas.getBoundingClientRect();
    const action = e.buttons
      ? null
      : hitTest((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
    canvas.style.cursor = e.buttons ? "grabbing" : action ? "pointer" : "grab";
    highlight(action);
  }
  function leave() {
    highlight(null);
  }
  function render(dt: number) {
    const running = ride === "riding" || ride === "away" || ride === "returning";
    if (running) rideTime = Math.min(rideSeconds, rideTime + dt);
    const distance = travel(rideTime);
    train.move(berth + distance, miles + distance);
    if (!inYard()) moveCamera(distance, dt);
    if (running && rideTime === rideSeconds && ride !== "returning") {
      miles += lap;
      rideTime = 0;
      changeRide("yard");
    }
    const pull = ride !== "yard" && rideTime < 2.38;
    const blend = !ready || (!animate() && ride !== "paused") ? 1 : 1 - Math.exp(-dt * 8);
    blade.rotation.z += ((clear ? -0.586 : 0) - blade.rotation.z) * blend;
    arm.rotation.z += ((pull ? -0.637 : 0.603) - arm.rotation.z) * blend;
    lens.color.setHex(clear ? 0x24f69e : 0xffb820);
    shine.material.color.copy(lens.color);
    chimneySmoke(time);
    steam(time, 3 * smooth(rideTime, 0, 3) * (1 - smooth(rideTime, rideSeconds - 3, rideSeconds)));
    flakes(time, smooth(rideTime, 0, 1.1) * (1 - smooth(rideTime, 1.45, 5.28)));
    for (const [i, b] of branches.entries()) {
      const age = time - b.start;
      b.pivot.rotation.z =
        0.039 * Math.sin(time * 1.37 + i) + 0.394 * Math.exp(-age * 1.29) * Math.sin(age * 9.3);
      b.sparkle.material.opacity = Math.max(0, 1 - age * 0.62) * (0.72 + 0.28 * Math.cos(age * 17));
    }
    const hot = highlighted && targets.find((h) => h.userData.action === highlighted);
    gleam.visible = !!hot;
    if (hot) {
      hot.getWorldPosition(gleam.position);
      gleam.position.lerp(camera.position, 0.12);
      gleam.scale.setScalar(highlighted === "train" ? 4 : highlighted === "ledger" ? 2.7 : 1.63);
      gleam.material.opacity = 0.55;
    }
    renderer.render(scene, camera);
  }
  function schedule() {
    if (ready && !disposed && !hidden && animate() && !frame) {
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now: number) {
    frame = 0;
    if (disposed || hidden || !animate()) return;
    const dt = lastTime ? Math.min(0.1, (now - lastTime) * 0.001) : 0;
    lastTime = now;
    time += dt;
    render(dt);
    schedule();
  }
  function redraw() {
    if (!ready || disposed) return;
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    if (!hidden) render(0);
    schedule();
  }
  function orbit() {
    if (ready && inYard() && !animate()) renderer.render(scene, camera);
  }
  function resize() {
    const w = container.clientWidth,
      h = container.clientHeight;
    if (disposed || !w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    stage();
    if (inYard()) {
      camera.position.copy(yardEye);
      controls.target.copy(yardAim);
      controls.update();
    }
    train.track.updateWorldMatrix(true, false);
    render(0);
    if (!ready) {
      ready = true;
      callbacks.onReady();
    }
    schedule();
  }
  const observer = new ResizeObserver(() => {
    try {
      resize();
    } catch {
      callbacks.onFailure();
    }
  });
  container.appendChild(canvas);
  observer.observe(container);
  controls.addEventListener("change", orbit);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointermove", hover);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("webglcontextlost", callbacks.onFailure);
  return {
    activate,
    highlight,
    pick,
    togglePause,
    returnToYard,
    suspend(value) {
      if (hidden === value) return;
      hidden = value;
      redraw();
    },
    setReduced(value) {
      if (reduced === value) return;
      reduced = value;
      if (reduced && ride === "riding") changeRide("paused");
      redraw();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointermove", hover);
      canvas.removeEventListener("webglcontextlost", callbacks.onFailure);
      canvas.removeEventListener("pointerleave", leave);
      controls.removeEventListener("change", orbit);
      controls.dispose();
      const textures = new Set<THREE.Texture>(),
        materials = new Set<THREE.Material>();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite || obj instanceof THREE.Points) {
          if (!(obj instanceof THREE.Sprite)) obj.geometry.dispose();
          if (obj instanceof THREE.InstancedMesh) obj.dispose();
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
