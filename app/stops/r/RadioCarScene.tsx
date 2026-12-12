"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { BrandOrnamentKind } from "../../components/three-ornaments";
import { carriage, hazeMap, night, roomLight } from "./carriage";
import { materials, needlePosition, receiver } from "./scene-sculpt";
import { CHANNELS } from "./stations-data";
import styles from "./radio.module.css";

export type CameraPresetId = "lounge" | "ornaments" | "radio";

interface SceneProps {
  index: number;
  preset: CameraPresetId;
  reducedMotion: boolean;
  audioOn: boolean;
  wish: number;
  ornament: BrandOrnamentKind | null;
  onSelect: (next: number) => void;
  onWish: () => void;
  onTag: (brand: BrandOrnamentKind) => void;
  onFallback: () => void;
}

function release(scene: THREE.Scene) {
  const textures = new Set<THREE.Texture>();
  const surfaces = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
      if (!(obj instanceof THREE.Sprite)) geometries.add(obj.geometry);
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) surfaces.add(mat);
    }
  });
  surfaces.forEach((mat) => {
    for (const v of Object.values(mat)) if (v instanceof THREE.Texture) textures.add(v);
    mat.dispose();
  });
  textures.forEach((tex) => tex.dispose());
  geometries.forEach((geo) => geo.dispose());
  scene.environment?.dispose();
}

export default function RadioCarScene(props: SceneProps) {
  const mount = useRef<HTMLDivElement>(null);
  const state = useRef(props);
  const refresh = useRef<() => void>(() => {});
  useEffect(() => {
    state.current = props;
    refresh.current();
  }, [props]);

  useEffect(() => {
    const host = mount.current!;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
    if (!context) {
      state.current.onFallback();
      return;
    }
    const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
    host.appendChild(canvas);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#193157");
    scene.environment = roomLight();
    scene.environmentIntensity = 0.66;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.13;
    const camera = new THREE.PerspectiveCamera(31, 1, 0.05, 50);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = false;
    controls.enablePan = false;
    controls.minAzimuthAngle = -0.38;
    controls.maxAzimuthAngle = 0.52;
    controls.minPolarAngle = 1.17;
    controls.maxPolarAngle = 1.62;
    controls.minDistance = 4.8;
    controls.maxDistance = 9.5;

    let frame = 0;
    let disposed = false;
    const request = () => {
      if (!frame && !disposed && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const loader = new THREE.TextureLoader(new THREE.LoadingManager(request, request));
    const m = materials(loader);
    const haze = hazeMap();
    const outside = night(scene, loader, haze);
    const room = carriage(scene, m, haze, loader);
    const radio = receiver(m);
    radio.group.position.set(1.06, 0, 0);
    radio.group.rotation.y = -0.26;
    scene.add(radio.group);

    const lighting = new THREE.HemisphereLight(0xfde4ce, 0x974a27, 0.58);
    scene.add(lighting);
    const key = new THREE.PointLight(0xffd7a6, 13, 9);
    key.position.set(-1.64, 3.9, 3.15);
    const lamp = new THREE.PointLight(0xffaa4f, 3.9, 5);
    lamp.position.set(3.11, 1.23, -0.82);
    const candles = new THREE.PointLight(0xffb957, 2.34, 3.5);
    scene.add(candles);
    const fill = new THREE.DirectionalLight(0x9abfff, 1.84);
    fill.position.set(-3, 5, -6);
    const dialLight = new THREE.PointLight(0xff9236, 0.17, 1.34);
    dialLight.position.set(0.88, 0.79, 1.02);
    scene.add(key, lamp, fill, dialLight);

    let preset: CameraPresetId | null = null;
    const position = new THREE.Vector3();
    const target = new THREE.Vector3();
    let targetFov = 31;
    let moving = false;
    const compose = (immediate: boolean) => {
      preset = state.current.preset;
      const detail = preset === "radio",
        tree = preset === "ornaments";
      const width = host.clientWidth,
        height = host.clientHeight;
      const portrait = width / height <= 1.08;
      const phone = camera.aspect < 0.54;
      room.cocoa.position.set(
        portrait ? (phone ? -0.04 : -0.39) : -1.175,
        0,
        portrait ? (phone ? 2.39 : 1.66) : 0.85,
      );
      room.cocoa.scale.setScalar(portrait ? 2.22 : 3.09);
      candles.position.copy(room.cocoa.position).add(new THREE.Vector3(-0.46, 1.39, 0.81));
      const x = portrait ? 1.02 : detail ? 0.94 : tree ? 1 : 0;
      const y = tree ? 2.78 : detail ? 1.1 : portrait ? 2.07 : 1.27;
      target.set(x, y, tree ? -1.35 : 0);
      position.set(
        x + (detail ? -0.6 : 0),
        tree ? 2.75 : detail ? 1.73 : 2.34,
        tree ? 5.2 : detail ? 5.6 : 7.8,
      );
      const span = tree ? (portrait ? 3.53 : 5.97) : detail ? 3.93 : portrait ? 4.21 : 6.85;
      const viewHeight = Math.max(
        tree ? 2.1 : detail ? 3.34 : portrait ? 6.94 : 4.32,
        span / camera.aspect,
      );
      targetFov = THREE.MathUtils.radToDeg(2 * Math.atan(viewHeight / (2 * position.distanceTo(target))));
      room.ornaments.forEach(({ pivot }, i) => {
        pivot.position.set(
          1 + (portrait ? [-1.52, -0.94, 0.95, 1.52] : [-2.36, -1.74, 1.75, 2.31])[i],
          3.75,
          -1.36,
        );
      });
      if (immediate) {
        camera.position.copy(position);
        controls.target.copy(target);
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
        controls.update();
      }
      moving = !immediate;
      request();
    };
    const resize = () => {
      const width = host.clientWidth,
        height = host.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio, Math.sqrt(2500000 / (width * height))));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      compose(true);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    const cancelMove = () => {
      moving = false;
    };
    controls.addEventListener("start", cancelMove);
    controls.addEventListener("change", request);

    const actions = new Map<THREE.Object3D, () => void>();
    room.ornaments.forEach(({ brand, pivot }) => actions.set(pivot, () => state.current.onTag(brand)));
    radio.keys.forEach((key, i) => actions.set(key, () => state.current.onSelect(i)));
    radio.knobs.forEach((knob, i) =>
      actions.set(knob, () => {
        state.current.onSelect((state.current.index + (i ? 1 : -1) + CHANNELS.length) % CHANNELS.length);
      }),
    );
    actions.set(room.pane, () => state.current.onWish());
    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const dialPoint = new THREE.Vector3();
    const objects = [...room.ornaments.map((o) => o.pivot), room.pane, radio.group];
    const hit = (e: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      pointer.set(
        ((e.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - (2 * (e.clientY - bounds.top)) / bounds.height,
      );
      ray.setFromCamera(pointer, camera);
      const first = ray.intersectObjects(objects, true)[0];
      if (first?.object === radio.dial) {
        radio.dial.worldToLocal(dialPoint.copy(first.point));
        const distances = CHANNELS.map((ch) => Math.abs(needlePosition(ch.frequency) - dialPoint.x));
        return () => state.current.onSelect(distances.indexOf(Math.min(...distances)));
      }
      let obj: THREE.Object3D | null = first?.object;
      while (obj && !actions.has(obj)) obj = obj.parent;
      return obj ? actions.get(obj) : undefined;
    };
    let down: PointerEvent | null = null;
    const onDown = (e: PointerEvent) => {
      down = e.isPrimary && e.button === 0 ? e : null;
    };
    const onMove = (e: PointerEvent) => {
      if (!e.buttons && e.pointerType === "mouse") canvas.style.cursor = hit(e) ? "pointer" : "grab";
    };
    const onUp = (e: PointerEvent) => {
      if (
        down &&
        e.pointerId === down.pointerId &&
        Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 7
      )
        hit(e)?.();
      down = null;
    };
    const fallback = (e: Event) => {
      e.preventDefault();
      state.current.onFallback();
    };
    canvas.addEventListener("webglcontextlost", fallback);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    document.addEventListener("visibilitychange", request);
    refresh.current = request;

    let last = performance.now(),
      time = 0,
      wish = 0,
      starAge = 10;
    let selected = state.current.index;
    let previousTag: BrandOrnamentKind | null = null;
    let frequency = CHANNELS[selected].frequency;
    let tuning = 0;
    const tint = new THREE.Color();
    const white = new THREE.Color(0xffffff);
    function draw(now: number) {
      frame = 0;
      const { reducedMotion: still, index, audioOn, ornament } = state.current;
      const ch = CHANNELS[index];
      const dt = Math.min(0.065, (now - last) / 1000);
      last = now;
      if (!still) time += dt;
      if (preset !== state.current.preset) compose(still);
      if (moving) {
        const alpha = still ? 1 : 1 - Math.exp(-dt * 6);
        camera.position.lerp(position, alpha);
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, alpha);
        controls.target.lerp(target, alpha);
        camera.updateProjectionMatrix();
        controls.update();
        moving = camera.position.distanceTo(position) > 0.004;
      }
      if (index !== selected) {
        selected = index;
        tuning = still ? 0 : 1;
      }
      tuning = Math.max(0, tuning - dt * 1.7);
      frequency = THREE.MathUtils.lerp(frequency, ch.frequency, still ? 1 : 1 - Math.exp(-dt * 8.6));
      radio.needle.position.x = needlePosition(frequency);
      radio.knobs.forEach((knob, i) => {
        knob.rotation.z = (i ? -1 : 1) * (frequency - 98.7) * 0.24;
      });
      radio.keys.forEach((key, i) => {
        key.position.z = THREE.MathUtils.lerp(
          key.position.z,
          i === index ? 0.665 : 0.715,
          still ? 1 : dt * 14,
        );
        key.material = i === index ? m.red : m.cream;
      });
      const power = (audioOn ? 1.12 : 0.94) + (still ? 0 : 0.12 * tuning * Math.sin(time * 38));
      radio.light.color.setScalar(power);
      dialLight.intensity = 0.18 * power;

      if (wish !== state.current.wish) {
        wish = state.current.wish;
        starAge = 0;
      }
      const sky = outside;
      if (!still) {
        sky.sky.offset.x = (sky.sky.offset.x + dt * 0.003 * ch.trainSpeed) % 2;
        sky.forest.offset.x = (sky.forest.offset.x + dt * 0.054 * ch.trainSpeed) % 1;
        for (let i = 0; i < sky.flakes.count; i++) {
          const speed = dt * (0.49 + (i % 11) * 0.08) * ch.snowSpeed * (starAge < 1 ? 2.8 : 1);
          sky.flakes.setXY(
            i,
            ((sky.flakes.getX(i) + 20 - speed * (0.42 + ch.trainSpeed)) % 14) - 6,
            ((sky.flakes.getY(i) + 8 - speed * 0.72) % 7) - 1,
          );
        }
        sky.flakes.needsUpdate = true;
      }
      sky.alps.material.color.lerp(tint.set(ch.auroraPrimary).lerp(white, 0.78), still ? 1 : dt * 4);
      sky.star.visible = starAge < 1.18;
      if (sky.star.visible) {
        const t = still ? 0.52 : starAge;
        sky.star.position.set(4.28 - t * 5.68, 3.77 - t * 1.55, -3.25);
        starAge += dt;
      }
      room.globes.forEach((bulb, i) => {
        bulb.material.opacity = still ? 0.72 : 0.69 + 0.19 * Math.sin(i * 13 + time * 1.85);
      });
      room.ornaments.forEach((o, i) => {
        if (ornament !== previousTag && ornament === o.brand) o.impulse = 1;
        o.impulse = still ? 0 : o.impulse * Math.exp(-dt * 1.5);
        o.pivot.rotation.z = still
          ? 0
          : 0.038 * Math.sin(i + time * 1.84) + o.impulse * 0.32 * Math.sin(time * 8);
        o.pivot.rotation.y = still ? 0 : 0.13 * Math.cos(i + time) + o.impulse * 2.7;
      });
      previousTag = ornament;
      room.steam.forEach((puff, i) => {
        const t = (time * 0.32 + i / 12) % 1;
        puff.position.set(0.021 * Math.sin(8 * t + time), 0.19 + 0.25 * t, 0);
        puff.scale.setScalar(0.07 + 0.09 * t);
        puff.material.opacity = 0.092 * Math.sin(t * Math.PI);
      });
      renderer.render(scene, camera);
      if (!still || sky.star.visible || moving) request();
    }
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", request);
      canvas.removeEventListener("webglcontextlost", fallback);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      controls.dispose();
      release(scene);
      renderer.dispose();
      canvas.remove();
    };
  }, []);
  return <div ref={mount} className={styles.stage} aria-hidden="true" />;
}
