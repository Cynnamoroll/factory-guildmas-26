import type { RefObject } from "react";
import * as THREE from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ORNAMENT_GIFT_TAGS } from "../../components/three-ornaments";
import type { SceneProps } from "./RadioCarScene";
import type { carriage } from "./carriage";
import { needlePosition, type receiver } from "./scene-sculpt";
import { CHANNELS } from "./stations-data";

interface Bindings {
  canvas: HTMLCanvasElement;
  camera: THREE.Camera;
  controls: OrbitControls;
  state: RefObject<SceneProps>;
  radio: ReturnType<typeof receiver>;
  room: ReturnType<typeof carriage>;
  cabinet: HTMLButtonElement;
  hint: HTMLSpanElement;
  signal: AbortSignal;
  cancelMove: () => void;
  earlyTap: MouseEvent | null;
}

export function bindReceiver({
  canvas,
  camera,
  controls,
  state,
  radio,
  room,
  cabinet,
  hint,
  signal,
  cancelMove,
  earlyTap,
}: Bindings) {
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const point = new THREE.Vector3();
  const plane = new THREE.Plane();
  const normal = new THREE.Vector3();
  const objects = [...room.ornaments.map((o) => o.pivot), room.pane, radio.group];
  const controlsByMesh = new Map<THREE.Object3D, { label: string; activate: () => void }>();
  room.ornaments.forEach(({ brand, pivot }) =>
    controlsByMesh.set(pivot, {
      label: ORNAMENT_GIFT_TAGS[brand].title,
      activate: () => state.current.onTag(brand),
    }),
  );
  radio.keys.forEach((key, i) =>
    controlsByMesh.set(key, {
      label: CHANNELS[i].carolTitle,
      activate: () => state.current.onSelect(i),
    }),
  );
  radio.knobs.forEach((knob, i) =>
    controlsByMesh.set(knob, {
      label: i ? "Next station" : "Previous station",
      activate: () =>
        state.current.onSelect((state.current.index + (i ? 1 : -1) + CHANNELS.length) % CHANNELS.length),
    }),
  );
  controlsByMesh.set(room.pane, { label: "Shooting star", activate: () => state.current.onWish() });
  controlsByMesh.set(radio.group, {
    get label() {
      return state.current.preset === "radio" ? "Return to car" : "Look closer";
    },
    activate: () => state.current.onCabinet(),
  });
  controlsByMesh.set(radio.dial, { label: "Slide to tune", activate: tune });

  function previewAspect() {
    const preview = canvas
      .closest("section")
      ?.querySelector<HTMLImageElement>('picture[data-scene-preview="r"] img');
    return preview?.naturalWidth && Number(getComputedStyle(preview).opacity) >= 0.5
      ? preview.naturalWidth / preview.naturalHeight
      : undefined;
  }
  function aim(e: MouseEvent, posterAspect = previewAspect()) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      (2 * (e.clientX - bounds.left)) / bounds.width - 1,
      1 - (2 * (e.clientY - bounds.top)) / bounds.height,
    );
    if (posterAspect) {
      // Cover crops the reference camera frame, while the live lens widens to fit the viewport.
      const aspect = bounds.width / bounds.height;
      const span = (ratio: number) =>
        ratio <= 1.08 ? Math.max(6.94, 4.21 / ratio) : Math.max(4.32, 6.85 / ratio);
      pointer.multiplyScalar(span(posterAspect) / span(aspect) / Math.max(1, aspect / posterAspect));
    }
    ray.setFromCamera(pointer, camera);
  }
  function hit(e: MouseEvent, posterAspect?: number) {
    aim(e, posterAspect);
    let obj: THREE.Object3D | null = ray.intersectObjects(objects, true)[0]?.object;
    while (obj && !controlsByMesh.has(obj)) obj = obj.parent;
    return obj;
  }
  function tune() {
    // Use the scale plane rather than the glass bounds so the needle follows a finger past either end.
    plane.setFromNormalAndCoplanarPoint(
      radio.dial.getWorldDirection(normal),
      radio.dial.getWorldPosition(point),
    );
    if (!ray.ray.intersectPlane(plane, point)) return;
    const x = radio.dial.worldToLocal(point).x;
    const distances = CHANNELS.map((ch) => Math.abs(needlePosition(ch.frequency) - x));
    state.current.onSelect(distances.indexOf(Math.min(...distances)));
  }
  // A press on the poster can outlive the fade. Touch browsers may retarget the later click to canvas.
  const openingAspect = previewAspect();
  function activatePoster(e: MouseEvent) {
    const object = hit(e, openingAspect);
    if (object) controlsByMesh.get(object)?.activate();
  }
  if (earlyTap) activatePoster(earlyTap);
  cabinet.addEventListener(
    "pointerup",
    (e) => {
      if (e.isPrimary && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        activatePoster(e);
      }
    },
    { signal },
  );
  let down: PointerEvent | null = null;
  let target: THREE.Object3D | null = null;
  function reset() {
    controls.enabled = true;
    hint.hidden = true;
    down = target = null;
  }
  function press(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return reset();
    down = e;
    target = hit(e);
    hint.hidden = true;
    if (target === radio.dial) {
      controls.enabled = false;
      canvas.setPointerCapture(e.pointerId);
      tune();
    }
  }
  function move(e: PointerEvent) {
    if (down && down.pointerId === e.pointerId) {
      if (target === radio.dial) {
        aim(e);
        tune();
      } else if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 6) {
        cancelMove();
        target = null;
      }
      return;
    }
    if (e.buttons || e.pointerType !== "mouse") return;
    const object = hit(e);
    const action = object && controlsByMesh.get(object);
    canvas.style.cursor = action ? "pointer" : "grab";
    hint.hidden = !action;
    if (action) {
      hint.textContent = action.label;
      hint.style.left = `${e.clientX}px`;
      hint.style.top = `${e.clientY}px`;
    }
  }
  function up(e: PointerEvent) {
    if (!down || down.pointerId !== e.pointerId) return;
    // The dial tunes on press and drag. Recasting a tap on release could pick a different station mid-fade.
    if (
      target &&
      target !== radio.dial &&
      Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) <= 6
    ) {
      controlsByMesh.get(target)?.activate();
    }
    reset();
  }
  canvas.addEventListener("pointerdown", press, { signal, capture: true });
  canvas.addEventListener("pointermove", move, { signal });
  canvas.addEventListener("pointerup", up, { signal });
  canvas.addEventListener("pointercancel", reset, { signal });
  canvas.addEventListener("lostpointercapture", reset, { signal });
  canvas.addEventListener(
    "pointerleave",
    () => {
      hint.hidden = true;
    },
    { signal },
  );

  function projectFocus() {
    if (document.activeElement !== cabinet || !cabinet.matches(":focus-visible")) return;
    point.set(0, 1.33, 0.8).applyMatrix4(radio.group.matrixWorld).project(camera);
    cabinet.style.left = `${THREE.MathUtils.clamp((1 + point.x) * 50, 30, 70)}%`;
    cabinet.style.top = `${THREE.MathUtils.clamp((1 - point.y) * 50, 20, 75)}%`;
  }
  cabinet.addEventListener("focus", projectFocus, { signal });
  return projectFocus;
}
