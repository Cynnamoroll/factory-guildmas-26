import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type XYZ = [number, number, number];

export function place<O extends T.Object3D>(parent: T.Object3D, obj: O, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export function mesh<G extends T.BufferGeometry, M extends T.Material>(
  parent: T.Object3D,
  geometry: G,
  material: M,
  x = 0,
  y = 0,
  z = 0,
) {
  const m = place(parent, new T.Mesh(geometry, material), x, y, z);
  m.castShadow = !material.transparent;
  m.receiveShadow = true;
  return m;
}

export function block(parent: T.Object3D, mat: T.Material, size: XYZ, pos: XYZ, bevel = 0.02) {
  return mesh(parent, new RoundedBoxGeometry(...size, 2, bevel), mat, ...pos);
}

export function turn(profile: [number, number][], sides = 40) {
  return new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    sides,
  );
}

export function wire(parent: T.Object3D, material: T.Material, radius: number, points: XYZ[]) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return mesh(parent, new T.TubeGeometry(path, points.length * 5, radius, 8), material);
}

export function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function glow(parent: T.Object3D, map: T.Texture, tint: string, size: number, pos: XYZ) {
  const m = new T.SpriteMaterial({
    map,
    color: tint,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const sprite = place(parent, new T.Sprite(m), ...pos);
  sprite.scale.setScalar(size);
  return sprite;
}

export function grain() {
  return paint(512, 512, (ctx) => {
    const img = ctx.createImageData(512, 512);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = Math.random() * 180 + 40;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = n;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
}

export function palette(wood: T.Texture) {
  const noise = grain();
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.colorSpace = T.NoColorSpace;
  wood.wrapS = wood.wrapT = T.RepeatWrapping;
  const brass = new T.MeshStandardMaterial({ color: "#f0b454", metalness: 0.85, roughness: 0.26 });
  const bronze = new T.MeshStandardMaterial({ color: "#9e5923", metalness: 0.73, roughness: 0.36 });
  const iron = new T.MeshStandardMaterial({ color: "#28262c", metalness: 0.78, roughness: 0.42 });
  const walnut = new T.MeshStandardMaterial({ map: wood, roughness: 0.37, bumpMap: wood, bumpScale: 0.018 });
  const lacquer = new T.MeshPhysicalMaterial({
    color: "#073734",
    roughness: 0.36,
    clearcoat: 0.36,
    clearcoatRoughness: 0.27,
  });
  const soft = paint(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [t, a] of [
      [0, 1],
      [0.13, 0.62],
      [0.32, 0.24],
      [0.66, 0.05],
      [1, 0],
    ]) {
      g.addColorStop(t, `rgba(255,255,255,${a})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  return { brass, bronze, iron, walnut, lacquer, soft, noise };
}

export type Palette = ReturnType<typeof palette>;

export function pine(parent: T.Object3D, pos: XYZ, rotation: XYZ, size: number) {
  const sprig = place(parent, new T.Group(), ...pos);
  sprig.rotation.set(...rotation);
  sprig.scale.setScalar(size);
  const foliage = new T.MeshStandardMaterial({ roughness: 0.68, side: T.DoubleSide, vertexColors: true });
  const vertices: number[] = [];
  const colors: number[] = [];
  const shades = ["#173927", "#0e4934", "#317146", "#578054", "#24432c"].map((c) => new T.Color(c));
  for (let b = 0; b < 7; b++) {
    const twig = place(sprig, new T.Group(), b === 6 ? 0.48 : Math.floor(b / 2) * 0.16, 0, 0);
    twig.rotation.set(b * 1.25, 0.19 * Math.sin(b), b === 6 ? 0 : (b % 2 ? 1 : -1) * (0.78 - b * 0.07));
    const len = 0.58 - b * 0.033;
    wire(twig, new T.MeshStandardMaterial({ color: "#64462a" }), 0.008, [
      [0, 0, 0],
      [len * 0.6, 0.02, 0],
      [len, 0.055, 0],
    ]);
    twig.updateMatrix();
    for (let i = 0; i < 112; i++) {
      const u = i / 112;
      const theta = i * 2.4;
      const l = (0.075 + Math.random() * 0.085) * (1.2 - u * 0.53);
      const y = Math.sin(theta),
        z = Math.cos(theta);
      const color = shades[Math.floor(Math.random() * shades.length)];
      for (const [dx, dy, dz] of [
        [0, 0, 0],
        [0.01, z * 0.021, -y * 0.021],
        [l * 0.83, y * l, z * l],
      ]) {
        const v = new T.Vector3(u * len + dx, u * u * 0.055 + dy, dz).applyMatrix4(twig.matrix);
        vertices.push(v.x, v.y, v.z);
        const brightness = dx > 0.02 ? 1.45 : 0.72;
        colors.push(color.r * brightness, color.g * brightness, color.b * brightness);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  mesh(sprig, geo, foliage);
  return sprig;
}
