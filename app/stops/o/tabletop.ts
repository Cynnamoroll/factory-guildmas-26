import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createHeirloomGlobe } from "../../components/HeirloomGlobe";
import type { VillageCallbacks, VillageSceneHandle } from "./village";

interface TableCallbacks extends VillageCallbacks {
  onReady: () => void;
  onSettled: (inside: boolean) => void;
  onVillage: (village: VillageSceneHandle) => void;
  onFailure: () => void;
}

export type Tabletop = ReturnType<typeof mountTabletop>;

export function mountTabletop(container: HTMLElement, callbacks: TableCallbacks) {
  // Request once, before Three installs its WebGL error handlers. Reuse this
  // context for both scenes so the fallback never has to allocate a probe.
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  if (!context || context.isContextLost()) throw new Error("WebGL2 unavailable");
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.replaceChildren(canvas);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = new RoomEnvironment();
  const envRT = pmrem.fromScene(studio, 0.04);
  studio.dispose();
  pmrem.dispose();

  const globe = createHeirloomGlobe();
  const room = new THREE.Scene();
  room.environment = envRT.texture;
  room.environmentIntensity = 0.22;
  room.add(globe.group);
  const lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  lens.position.set(0, 0.94, 9);
  lens.lookAt(0, 0, 0);
  const warm = new THREE.DirectionalLight(0xffcd8a, 1.77);
  warm.position.set(-4, 3, 2);
  const cold = new THREE.DirectionalLight(0x8fbaff, 1.73);
  cold.position.set(3, 2, -3);
  const lamp = new THREE.PointLight(0xffab50, 0.163, 1.3);
  lamp.position.set(-0.25, 1.4, 0.62);
  const trackLight = new THREE.PointLight(0xffae64, 0.156, 1.25);
  trackLight.position.set(0.52, 1.37, 0.45);
  const softbox = new THREE.PointLight(0xffdbb0, 0.88, 2.1);
  softbox.position.set(0.44, 1.02, 1.67);
  room.add(warm, cold, lamp, trackLight, softbox);

  // Use the live bloom result as our output pass. The village can render offscreen
  // while the visitor is still looking at the globe, without clearing its pixels.
  const presentation = new THREE.Scene();
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  ortho.position.z = 1;
  // Blend one full-screen image, including the gradient behind the controls.
  // Fading a shorter quad would leave an abrupt strip of the exterior train.
  const uniforms = {
    villageMap: { value: null as THREE.Texture | null },
    villageFraction: { value: 1 },
    blend: { value: 0 },
  };
  const layer = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: `
        uniform sampler2D villageMap;
        uniform float villageFraction;
        uniform float blend;
        varying vec2 vUv;
        void main() {
          vec2 uv = vec2(vUv.x, 1. - (1. - vUv.y) / villageFraction);
          gl_FragColor = vec4(texture2D(villageMap, uv).rgb, blend);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 navy = vec3(7., 20., 36.) / 255.;
          gl_FragColor.rgb = mix(navy, gl_FragColor.rgb, smoothstep(0., .075, uv.y));
        }`,
    }),
  );
  presentation.add(layer);
  let width = 0,
    height = 0,
    villageHeight = 0;
  let radius = 1,
    footX = 0,
    footY = 0;
  let resizePending = true;
  let disposed = false,
    failed = false,
    ready = false,
    preparing = false;
  let inside = false,
    reduced = false,
    dive = 0,
    settled: boolean | null = false;
  let village: VillageSceneHandle | undefined;
  let warmVillage = false;
  let frame = 0,
    lastFrame = performance.now();

  function lost(e?: Event) {
    e?.preventDefault();
    if (disposed || failed) return;
    failed = true;
    callbacks.onFailure();
  }
  canvas.addEventListener("webglcontextlost", lost);

  // setSize clears the drawing buffer. Only resize immediately before a new draw.
  const observer = new ResizeObserver(() => {
    resizePending = true;
  });
  observer.observe(container);
  function resize() {
    resizePending = false;
    const style = getComputedStyle(container);
    const w = container.clientWidth,
      h = container.clientHeight;
    if (width !== w || height !== h) {
      width = w;
      height = h;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
    }
    const compact = width <= height * 1.16;
    const clearance = parseFloat(style.paddingTop);
    footX = width * (compact ? 0.5 : 0.62);
    footY = compact ? Math.min(height * 0.835, height - 99) : height * 0.907;
    const margin = compact ? Math.min(width * 0.31, height * 0.137) + 34 : 4;
    radius = Math.max(1, Math.min(width * (compact ? 0.447 : 0.208), (footY - clearance - margin) / 2.575));
    villageHeight = Math.max(1, Math.round(height - parseFloat(style.paddingBottom)));
    village?.resize(width, villageHeight);
    warmVillage = false;
  }

  function prepare() {
    preparing = true;
    import("./village")
      .then(({ mountVillageScene }) => {
        if (disposed || failed) return;
        village = mountVillageScene(renderer, envRT.texture, callbacks);
        village.setReducedMotion(reduced);
        callbacks.onVillage(village);
        resizePending = true;
      })
      .catch(() => lost());
  }

  function render(now: number) {
    const dt = THREE.MathUtils.clamp((now - lastFrame) / 1000, 0, 0.05);
    lastFrame = now;
    if (resizePending) resize();
    if (!width || !height) return;
    if (!preparing) prepare();

    if (village && (!warmVillage || inside || dive > 0)) {
      uniforms.villageMap.value = village.draw(now, dt);
      warmVillage = true;
    }
    if (!inside || warmVillage) {
      dive = reduced ? Number(inside) : THREE.MathUtils.clamp(dive + (inside ? dt : -dt) * 1.42, 0, 1);
    }
    const move = THREE.MathUtils.smootherstep(dive, 0, 1);
    const blend = THREE.MathUtils.smootherstep(dive, 0.28, 0.98);
    if (blend < 1) {
      const scale = radius * (1 + move * 1.93);
      const x = THREE.MathUtils.lerp(footX, width * 0.5, move);
      const y = THREE.MathUtils.lerp(footY - radius * 1.5, height * 0.5, move);
      lens.left = -x / scale;
      lens.right = (width - x) / scale;
      lens.top = 1.5 + y / scale;
      lens.bottom = 1.5 + (y - height) / scale;
      lens.updateProjectionMatrix();
      globe.update(dt, reduced);
      renderer.setClearColor(0x000000, 0);
      renderer.render(room, lens);
    }
    if (warmVillage && (blend > 0 || !layer.visible)) {
      layer.visible = true;
      uniforms.villageFraction.value = villageHeight / height;
      uniforms.blend.value = blend;
      renderer.autoClear = blend === 1;
      renderer.setClearColor(0x071424, 1);
      renderer.render(presentation, ortho);
      renderer.autoClear = true;
    }
    if (!ready) {
      if (renderer.getContext().isContextLost()) return lost();
      ready = true;
      callbacks.onReady();
    }
    if (settled === null && dive === Number(inside)) {
      settled = inside;
      village?.setInteractive(inside);
      callbacks.onSettled(inside);
    }
  }

  function tick(now: number) {
    if (disposed || failed) return;
    try {
      render(now);
      frame = requestAnimationFrame(tick);
    } catch {
      lost();
    }
  }
  layer.visible = false;
  frame = requestAnimationFrame(tick);
  return {
    showMap(map: boolean) {
      cancelAnimationFrame(frame);
      if (!map) {
        // Refresh the projection and train before accepting an immediate tap.
        resizePending = true;
        tick(performance.now());
      }
      village?.setInteractive(!map && settled === true);
    },
    visit(value: boolean) {
      inside = value;
      settled = null;
      village?.setInteractive(false);
    },
    shake() {
      globe.shake();
    },
    setReducedMotion(value: boolean) {
      reduced = value;
      village?.setReducedMotion(value);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      village?.dispose();
      layer.geometry.dispose();
      layer.material.dispose();
      globe.dispose();
      envRT.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
