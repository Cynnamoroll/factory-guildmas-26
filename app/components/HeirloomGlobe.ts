import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const tau = Math.PI * 2;
const center = 1.58;
const seat = 0.795;
const glassArc = Math.acos(seat - center);

function canvasMap(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Lathe UVs run around the spindle. Warp the annual rings before cutting the flutes.
function grain() {
  return canvasMap(1024, 256, (ctx) => {
    const pixels = ctx.createImageData(1024, 256);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const a = ((i % 4096) / 4096) * tau;
      const y = Math.floor(i / 4096);
      const v = y + 6 * Math.sin(3 * a + y * 0.025) + 2 * Math.sin(9 * a + y * 0.06);
      const ring = Math.sin(v * 0.42 + Math.sin(6 * a) + Math.sin(v * 0.21));
      const value =
        1 +
        ring * 0.1 +
        Math.sin(v * 1.9) * 0.05 +
        0.16 * Math.cos(4 * a + v * 0.12) +
        (Math.random() - 0.5) * 0.31;
      pixels.data.set([81 * value, 35 * value, 21 * value, 255], i);
    }
    ctx.putImageData(pixels, 0, 0);
  });
}

function opticalShell() {
  // The reflected window uses the view-space normal, so its panes bend around
  // the glass without a transmission framebuffer or a second camera.
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 n;
      varying vec3 v;
      void main() {
        vec4 pos = modelViewMatrix * vec4(position, 1.);
        v = isOrthographic ? vec3(0.,0.,1.) : -pos.xyz;
        n = normalMatrix * normal;
        gl_Position = projectionMatrix * pos;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 v;
      float strip(float x, float w) {return 1. - smoothstep(w, w+0.009, abs(x));}
      void main() {
        vec3 N = normalize(n);
        vec2 p = N.xy;
        float mu = clamp(dot(N,normalize(v)),0.,1.);
        float edge = pow(1.-mu,3.);
        float line = exp(-pow(abs(mu-.174)*47.,2.));
        float arc = exp(-pow(abs(mu-.272)*40.,2.));
        float theta = atan(p.y,p.x);
        float hot = pow(abs(sin(theta * 4. + .45)),18.);
        vec2 windowUv = p + vec2(.57,-.575);
        windowUv.x -= .85*windowUv.y+.91*windowUv.y*windowUv.y;
        windowUv.y += .29*windowUv.x;
        float pane = strip(windowUv.x,.115)*strip(windowUv.y,.19);
        pane *= (1.-strip(windowUv.x+.023,.003)) * (1.-strip(abs(windowUv.y-.021)-.063,.004));
        pane *= smoothstep(.28,.39,mu);
        float glint = exp(-length(p-vec2(-.61,.761))*40.) + exp(-length(p-vec2(.871,.421))*68.);
        float blue = .006 + edge * .49 + line * .44 + arc * .11 + pane * .47;
        float amber = hot * (line + edge*.3 + arc*.34) + glint * 2.;
        gl_FragColor = vec4(mix(vec3(.55,.76,1.),vec3(1.,.6,.23),amber/(blue+amber)),min(1.,blue+amber));
        #include <colorspace_fragment>
      }`,
  });
}

function put<P extends T.Object3D>(parent: T.Object3D, item: P, x: number, y: number, z: number) {
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function mesh(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
  return put(parent, new T.Mesh(geo, mat), x, y, z);
}

function box(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  bevel = 0
) {
  return mesh(
    parent,
    bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w, h, d),
    mat,
    x,
    y,
    z
  );
}

function ball(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number, r: number, sy = 1) {
  const item = mesh(parent, new T.SphereGeometry(r, 10, 7), mat, x, y, z);
  item.scale.y = sy;
  return item;
}

function barrel(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  bottom = radius
) {
  return mesh(parent, new T.CylinderGeometry(radius, bottom, height, 24), mat, x, y, z);
}

function relief(
  parent: T.Object3D,
  mat: T.Material,
  shape: T.Shape,
  x: number,
  y: number,
  z: number,
  depth: number,
  bevel = 0.004
) {
  return mesh(
    parent,
    new T.ExtrudeGeometry(shape, {
      depth,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      curveSegments: 8,
    }),
    mat,
    x,
    y,
    z
  );
}

// Batch the non-moving carvings. The same keepsake also runs inside a full-size fireplace scene.
function batch(parent: T.Group) {
  const groups = new Map<T.Material, T.BufferGeometry[]>();
  parent.updateWorldMatrix(true, true);
  const local = parent.matrixWorld.clone().invert();
  parent.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(local, child.matrixWorld));
    const group = groups.get(child.material) ?? [];
    group.push(geo);
    groups.set(child.material, group);
    child.geometry.dispose();
  });
  parent.clear();
  groups.forEach((geos, mat) => {
    const merged = mergeGeometries(geos);
    mesh(parent, merged, mat);
    geos.forEach((g) => g.dispose());
  });
}

function turnedFoot(parent: T.Group, brass: T.Material, wood: T.Material) {
  function turn(profile: number[][], material: T.Material, flutes = false) {
    const geo = new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      flutes ? 640 : 112
    );
    if (flutes) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const a = Math.atan2(pos.getX(i), pos.getZ(i));
        const groove = Math.max(0, 0.78 * Math.cos(a * 40) + 0.22);
        const t = Math.min(1, Math.max(0, Math.min(y - 0.28, 0.637 - y) * 20));
        const r = 1 - 0.036 * Math.sqrt(groove) * t;
        pos.setXYZ(i, pos.getX(i) * r, y, pos.getZ(i) * r);
      }
      geo.computeVertexNormals();
    }
    mesh(parent, geo, material);
  }
  turn(
    [
      [0, 0],
      [0.884, 0],
      [0.907, 0.01],
      [0.916, 0.028],
      [0.916, 0.065],
      [0.905, 0.085],
      [0.883, 0.093],
      [0.886, 0.105],
      [0.888, 0.13],
      [0.868, 0.157],
      [0.832, 0.174],
      [0.807, 0.19],
      [0.792, 0.219],
      [0.79, 0.237],
      [0, 0.237],
    ],
    wood
  );
  turn(
    [
      [0.78, 0.216],
      [0.78, 0.254],
      [0.77, 0.263],
      [0.769, 0.28],
      [0.76, 0.292],
      [0.751, 0.305],
      [0.742, 0.328],
      [0.733, 0.36],
      [0.721, 0.41],
      [0.711, 0.46],
      [0.702, 0.52],
      [0.695, 0.59],
      [0.693, 0.615],
      [0.693, 0.626],
      [0.694, 0.639],
      [0.695, 0.659],
      [0.7, 0.679],
    ],
    wood,
    true
  );
  turn(
    [
      [0.7, 0.671],
      [0.704, 0.699],
      [0.7, 0.715],
      [0.689, 0.721],
      [0.696, 0.74],
      [0.691, 0.764],
      [0.674, 0.788],
      [0.65, 0.797],
      [0, 0.797],
    ],
    wood
  );
  for (const [y, r] of [
    [0.226, 0.79],
    [0.657, 0.7],
    [0.777, 0.67],
  ]) {
    const w = y > 0.75 ? 0.009 : 0.019;
    turn(
      [
        [r - 0.04, y - w],
        [r, y - w],
        [r + 0.007, y - w * 0.6],
        [r + 0.007, y + w * 0.6],
        [r, y + w],
        [r - 0.04, y + w],
      ],
      brass
    );
  }
  const key = put(parent, new T.Group(), 0.7, 0.465, 0);
  for (const [x, r, h] of [
    [0.015, 0.085, 0.034],
    [0.043, 0.07, 0.03],
    [0.1, 0.031, 0.11],
  ]) {
    barrel(key, brass, x, 0, 0, r, h).rotation.z = Math.PI / 2;
  }
  const bow = new T.Shape();
  bow.moveTo(0.147, -0.025);
  bow.bezierCurveTo(0.19, -0.063, 0.18, -0.13, 0.24, -0.13);
  bow.bezierCurveTo(0.31, -0.13, 0.325, -0.047, 0.283, 0);
  bow.bezierCurveTo(0.325, 0.047, 0.31, 0.13, 0.24, 0.13);
  bow.bezierCurveTo(0.18, 0.13, 0.19, 0.063, 0.147, 0.025);
  bow.closePath();
  for (const y of [-0.068, 0.068]) {
    const hole = new T.Path();
    hole.absarc(0.246, y, 0.032, 0, tau, true);
    bow.holes.push(hole);
  }
  relief(key, brass, bow, 0, 0, -0.012, 0.024, 0.006);
  return key;
}

function arch(w: number, h: number) {
  const shape = new T.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2, h - w / 2);
  shape.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
  shape.closePath();
  return shape;
}

export function createHeirloomGlobe() {
  const group = new T.Group();
  const scene = put(group, new T.Group(), 0, 0, 0);
  const still = put(scene, new T.Group(), 0, 0, 0);
  const maps: T.Texture[] = [];
  const woodMap = grain();
  const powder = canvasMap(256, 256, (ctx) => {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "rgba(76,49,40,.24)";
    for (let i = 0; i < 18000; i++) ctx.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
  });
  powder.repeat.set(3, 3);
  const halo = canvasMap(96, 96, (c) => {
    const grad = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    grad.addColorStop(0, "#fffcda");
    grad.addColorStop(0.16, "rgba(255,177,55,.68)");
    grad.addColorStop(0.52, "rgba(255,125,28,.14)");
    grad.addColorStop(1, "rgba(255,100,17,0)");
    c.fillStyle = grad;
    c.fillRect(0, 0, 96, 96);
  });
  maps.push(woodMap, powder, halo);
  const brass = new T.MeshStandardMaterial({ color: 0xefaa51, metalness: 0.86, roughness: 0.195 });
  const wood = new T.MeshStandardMaterial({
    map: woodMap,
    bumpMap: woodMap,
    bumpScale: 0.0008,
    roughness: 0.37,
  });
  const cookie = new T.MeshStandardMaterial({ color: 0x9a4520, map: powder, roughness: 0.85 });
  const roof = new T.MeshStandardMaterial({ color: 0x673123, map: powder });
  const pine = new T.MeshStandardMaterial({ color: 0x12332a });
  const snow = new T.MeshStandardMaterial({
    color: 0xd0daf9,
    map: powder,
    bumpMap: powder,
    bumpScale: 0.0009,
  });
  const blueSnow = new T.MeshStandardMaterial({ color: 0x697ca8, map: powder });
  const icing = new T.MeshStandardMaterial({ color: 0xffe4be });
  const iron = new T.MeshStandardMaterial({ color: 0x2b1d21, roughness: 0.43, metalness: 0.45 });
  const scarlet = new T.MeshStandardMaterial({ color: 0x930614, metalness: 0.5, roughness: 0.27 });
  const amber = new T.MeshBasicMaterial({ color: new T.Color(3, 1.12, 0.16) });
  const light = new T.MeshBasicMaterial({ color: new T.Color(5, 3.4, 1.25) });
  const glow = new T.MeshBasicMaterial({
    map: halo,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.63,
  });
  const shade = new T.MeshBasicMaterial({
    map: halo,
    color: 0x311220,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  function shine(parent: T.Object3D, x: number, y: number, z: number, r: number) {
    mesh(parent, new T.PlaneGeometry(r, r), glow, x, y, z);
  }
  const key = turnedFoot(scene, brass, wood);
  for (const [x, y, z, w] of [
    [-0.36, 0.224, 0.719, 0.081],
    [0.483, 0.658, 0.51, 0.089],
    [-0.46, 0.781, 0.51, 0.061],
  ]) {
    mesh(scene, new T.PlaneGeometry(w, w * 0.38), glow, x, y, z);
  }
  const sky = new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader: `varying float h;
      void main(){h=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float h;
      void main(){
        gl_FragColor=vec4(mix(vec3(.058,.139,.324),vec3(.005,.012,.063),smoothstep(-.4,.93,h)),1.);
        #include <colorspace_fragment>
      }`,
  });
  mesh(scene, new T.SphereGeometry(0.999, 96, 64, 0, tau, 0, glassArc), sky, 0, center, 0);
  const shell = mesh(
    scene,
    new T.SphereGeometry(1, 128, 80, 0, tau, 0, glassArc),
    opticalShell(),
    0,
    center,
    0
  );
  shell.renderOrder = 9;

  const terrain = new T.SphereGeometry(0.816, 96, 48, 0, tau, 0, 2.27);
  const xyz = terrain.attributes.position;
  for (let i = 0; i < xyz.count; i++) {
    const x = xyz.getX(i),
      y = xyz.getY(i),
      z = xyz.getZ(i);
    const wave = Math.sin(x * 21 + z * 8) * 0.014 + Math.cos(z * 23 + x * 4) * 0.011;
    const hill = 0.19 * Math.max(0, 0.55 - z);
    const bottom = 0.785;
    const top = 1.035 + y * 0.18 + hill + wave;
    const level = y > 0 ? top : Math.max(bottom, top + 0.59 * y);
    const r = Math.min(1, Math.sqrt(0.972 - (center - level) ** 2) / Math.hypot(x, z));
    xyz.setXYZ(i, x * r, level, z * r);
  }
  terrain.computeVertexNormals();
  mesh(still, terrain, snow);

  function fir(x: number, y: number, z: number, h: number) {
    const tree = put(still, new T.Group(), x, y, z);
    tree.scale.setScalar(h);
    barrel(tree, roof, 0, 0.14, 0, 0.037, 0.28);
    for (let tier = 0; tier < 5; tier++) {
      const r = 0.249 - 0.035 * tier;
      for (const frosted of [false, true]) {
        const geo = new T.ConeGeometry(r * (frosted ? 0.95 : 1), 0.305 - tier * 0.021, 64, 9, true);
        const attr = geo.attributes.position;
        for (let i = 0; i < attr.count; i++) {
          const a = Math.atan2(attr.getZ(i), attr.getX(i));
          const f = geo.attributes.uv.getY(i);
          const lobe = Math.sin(a * 10 + tier) * 0.55 + Math.sin(a * 7) * 0.31 + Math.cos(a * 19) * 0.14;
          const factor = 1 + 0.195 * lobe - 0.16 * Math.sin(f * Math.PI);
          const sag = (0.012 - 0.036 * lobe) * Math.pow(1 - f, 3);
          attr.setXYZ(i, attr.getX(i) * factor, attr.getY(i) - sag, attr.getZ(i) * factor);
        }
        geo.computeVertexNormals();
        mesh(
          tree,
          geo,
          frosted ? (z < -0.19 ? blueSnow : snow) : pine,
          0,
          0.307 + tier * 0.13 + (frosted ? 0.047 : 0),
          0
        );
      }
      if (z > -0.19) {
        for (let i = 0; i < 18; i++) {
          const a = (i * tau) / 18 + tier;
          const tip = put(tree, new T.Group(), 0, 0.23 + tier * 0.14 + 0.016 * Math.sin(4 * a), 0);
          tip.rotation.y = a;
          const branch = ball(tip, snow, 0, 0, r * 0.691, r * 0.159, 0.83);
          branch.scale.z = 2.35;
          branch.rotation.x = 0.69;
        }
      }
    }
  }
  for (const [x, z, h] of [
    [-0.73, -0.28, 0.48],
    [-0.59, -0.44, 0.63],
    [-0.42, -0.55, 0.53],
    [-0.21, -0.68, 0.66],
    [0.04, -0.62, 0.62],
    [0.22, -0.67, 0.77],
    [0.52, -0.48, 0.7],
    [0.64, -0.33, 0.64],
    [0.75, -0.25, 0.45],
  ]) {
    fir(x, 1.24, z, h * 0.91);
  }
  fir(-0.16, 1.17, -0.015, 1.032);
  for (let tier = 0; tier < 5; tier++) {
    const n = 20 - tier * 3,
      radius = 0.256 - 0.036 * tier;
    for (let i = 0; i < n; i++) {
      const a = (tau * (i + tier * 0.49)) / n;
      const x = -0.16 + Math.sin(a) * radius,
        z = -0.015 + Math.cos(a) * radius;
      const y = 1.381 + tier * 0.15 + 0.015 * Math.sin(3 * a + 0.27);
      ball(still, amber, x, y, z, 0.009);
      shine(still, x, y, z + 0.012, 0.055);
    }
  }
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.029 : 0.069;
    const x = Math.sin(a) * r,
      y = Math.cos(a) * r;
    if (i) star.lineTo(x, y);
    else star.moveTo(x, y);
  }
  star.closePath();
  relief(still, amber, star, -0.16, 2.182, -0.022, 0.015);
  shine(still, -0.16, 2.18, 0.022, 0.29);

  function frosting(parent: T.Group, coords: number[][], radius = 0.007) {
    const curve = new T.CatmullRomCurve3(coords.map(([x, y, z]) => new T.Vector3(x, y, z)));
    mesh(parent, new T.TubeGeometry(curve, coords.length * 3, radius, 6), icing);
  }
  function window(parent: T.Group, x: number, y: number, z: number, w: number, h: number) {
    relief(parent, icing, arch(w + 0.026, h + 0.024), x, y - 0.012, z, 0.008);
    relief(parent, roof, arch(w + 0.012, h + 0.012), x, y - 0.006, z + 0.009, 0.008);
    relief(parent, amber, arch(w, h), x, y, z + 0.019, 0.009);
    box(parent, cookie, x, y + h * 0.5, z + 0.031, 0.009, h, 0.01);
    box(parent, cookie, x, y + h * 0.56, z + 0.031, w, 0.009, 0.01);
    shine(parent, x, y + h / 2, z + 0.04, h * 1.9);
  }
  function cottage(x: number, y: number, z: number, scale: number, rot: number) {
    const g = put(still, new T.Group(), x, y, z);
    const contact = mesh(still, new T.PlaneGeometry(0.62, 0.35), shade, x, y + 0.035, z + 0.15);
    contact.rotation.x = -Math.PI * 0.48;
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    const shape = new T.Shape();
    shape.moveTo(-0.192, 0);
    shape.lineTo(0.192, 0);
    shape.lineTo(0.192, 0.296);
    shape.lineTo(0, 0.52);
    shape.lineTo(-0.192, 0.296);
    shape.closePath();
    relief(g, cookie, shape, 0, 0, -0.16, 0.32, 0.009);
    for (const s of [-1, 1]) {
      const slope = put(g, new T.Group(), s * 0.107, 0.409, 0);
      slope.rotation.z = -s * 0.85;
      box(slope, roof, 0, 0, 0, 0.334, 0.04, 0.405, 0.014);
      box(slope, snow, 0, 0.032, 0, 0.351, 0.065, 0.42, 0.03);
      for (let i = 0; i < 9; i++) {
        ball(slope, icing, -0.15 + i * 0.0375, 0.006, 0.2, 0.022, 1.25);
        ball(slope, snow, s * 0.15, 0.028, -0.18 + i * 0.045, 0.034, 0.9 + Math.sin(i * 4) * 0.32);
      }
      for (let i = 0; i < 9; i++) ball(g, icing, s * 0.188, 0.019 + i * 0.032, 0.159, 0.015, 1.25);
      window(g, s * 0.119, 0.066, 0.166, 0.066, 0.117);
      const side = put(g, new T.Group(), s * 0.202, 0, 0);
      side.rotation.y = (s * Math.PI) / 2;
      for (const t of [-0.078, 0.078]) window(side, t, 0.07, 0, 0.071, 0.12);
    }
    relief(g, icing, arch(0.115, 0.208), 0, 0.006, 0.164, 0.014);
    relief(g, roof, arch(0.089, 0.189), 0, 0.007, 0.184, 0.012);
    ball(g, brass, 0.026, 0.089, 0.204, 0.009);
    frosting(
      g,
      Array.from({ length: 15 }, (_, i) => [-0.177 + i * 0.025, 0.264 + (i % 2) * 0.017, 0.175])
    );
    for (const s of [-1, 1]) {
      frosting(g, [
        [0, 0.295, 0.175],
        [s * 0.045, 0.37, 0.175],
        [s * 0.016, 0.391, 0.175],
        [0, 0.367, 0.175],
      ]);
      frosting(g, [
        [0, 0.295, 0.175],
        [s * 0.068, 0.328, 0.175],
        [s * 0.081, 0.304, 0.175],
        [s * 0.055, 0.301, 0.175],
      ]);
    }
    for (let i = 0; i <= 10; i++) {
      const a = (Math.PI * i) / 10;
      ball(g, icing, 0.056 * Math.cos(a), 0.156 + 0.056 * Math.sin(a), 0.189, 0.012);
    }
    box(g, cookie, -0.13, 0.455, -0.06, 0.067, 0.203, 0.084, 0.008);
    box(g, snow, -0.13, 0.56, -0.06, 0.09, 0.042, 0.105, 0.019);
    for (let i = 0; i < 3; i++)
      box(g, snow, 0, 0.035 - i * 0.016, 0.215 + i * 0.031, 0.17, 0.023, 0.057, 0.009);
  }
  cottage(-0.495, 1.117, 0.239, 1.09, 0.48);
  cottage(0.073, 1.244, -0.336, 0.77, -0.19);
  cottage(0.61, 1.216, -0.016, 0.92, -0.52);
  const tower = put(still, new T.Group(), 0.33, 1.226, -0.22);
  tower.rotation.y = -0.23;
  box(tower, cookie, 0, 0.316, 0, 0.223, 0.64, 0.23, 0.011);
  for (const s of [-1, 1])
    frosting(
      tower,
      Array.from({ length: 34 }, (_, i) => [s * (0.104 + 0.004 * (i % 2)), i * 0.019, 0.117])
    );
  for (const y of [0.255, 0.439, 0.638]) {
    box(tower, icing, 0, y, 0, 0.248, 0.014, 0.257, 0.007);
    for (let i = 0; i < 7; i++) ball(tower, icing, -0.096 + 0.032 * i, y - 0.005, 0.125, 0.016, 0.97);
  }
  barrel(tower, roof, 0, 0.54, 0.132, 0.082, 0.021).rotation.x = Math.PI / 2;
  barrel(tower, amber, 0, 0.54, 0.145, 0.071, 0.01).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    box(
      tower,
      iron,
      0.058 * Math.sin(a),
      0.54 + 0.058 * Math.cos(a),
      0.151,
      0.005,
      0.012,
      0.005
    ).rotation.z = -a;
  }
  for (const angle of [-0.93, 0.92]) {
    const hand = put(tower, new T.Group(), 0, 0.54, 0.153);
    hand.rotation.z = angle;
    box(hand, iron, 0, 0.023, 0, 0.009, 0.059, 0.005);
  }
  window(tower, 0, 0.295, 0.115, 0.058, 0.097);
  relief(tower, icing, arch(0.122, 0.206), 0, 0.006, 0.119, 0.01);
  relief(tower, roof, arch(0.101, 0.188), 0, 0.006, 0.135, 0.01);
  barrel(tower, roof, 0, 0.733, 0, 0.013, 0.194, 0.187).rotation.y = 0.78;
  barrel(tower, snow, 0, 0.788, 0, 0.015, 0.135, 0.12);
  for (let i = 0; i < 20; i++)
    ball(tower, snow, 0.143 * Math.sin((i * tau) / 20), 0.667, 0.143 * Math.cos((i * tau) / 20), 0.029);
  ball(tower, brass, 0, 0.878, 0, 0.031);
  barrel(tower, brass, 0, 0.93, 0, 0.002, 0.09, 0.013);
  for (const [x, y, z] of [
    [-0.249, 1.13, 0.362],
    [0.689, 1.085, 0.182],
  ]) {
    barrel(still, iron, x, y + 0.116, z, 0.009, 0.245, 0.015);
    barrel(still, brass, x, y + 0.025, z, 0.026, 0.056, 0.032);
    barrel(still, light, x, y + 0.265, z, 0.03, 0.064, 0.021);
    barrel(still, iron, x, y + 0.312, z, 0.004, 0.035, 0.045);
    ball(still, brass, x, y + 0.333, z, 0.009);
    shine(still, x, y + 0.27, z + 0.036, 0.19);
  }
  for (let i = 0; i < 23; i++) {
    const a = i * 0.143 - 1.6;
    const drift = ball(
      still,
      snow,
      0.572 * Math.sin(a),
      1.038 + 0.041 * Math.sin(i * 3),
      0.58 * Math.cos(a),
      0.173,
      0.75
    );
    drift.rotation.z = 0.31 * Math.sin(i * 2);
  }
  batch(still);
  const track = put(scene, new T.Group(), 0, 1.121, 0.014);
  const radius = 0.785;
  const bank = new T.TorusGeometry(0.736, 0.106, 22, 112);
  bank.rotateX(Math.PI / 2);
  const ring = bank.attributes.position;
  for (let i = 0; i < ring.count; i++) {
    const x = ring.getX(i),
      z = ring.getZ(i),
      y = ring.getY(i);
    const h = 1.121 + y - 0.119 + Math.sin(x * 30 + z * 9) * 0.012;
    const factor = Math.min(1, Math.sqrt(0.98 - (center - h) ** 2) / Math.hypot(x, z + 0.014));
    ring.setXYZ(i, x * factor, h - 1.121, z * factor);
  }
  bank.computeVertexNormals();
  mesh(track, bank, snow);
  for (let i = 0; i < 21; i++) {
    const a = (i - 10) * 0.132;
    const h = 1.006 + Math.sin(i * 2.4) * 0.019;
    const r = 0.785;
    const pillow = new T.SphereGeometry(0.124, 18, 9);
    const verts = pillow.attributes.position;
    for (let j = 0; j < verts.count; j++) {
      const x = r * Math.sin(a) + verts.getX(j);
      const y = h + verts.getY(j) * 0.601;
      const z = r * Math.cos(a) + verts.getZ(j) * 0.685;
      const scale = Math.min(1, Math.sqrt(0.981 - (center - y) ** 2) / Math.hypot(x, z));
      verts.setXYZ(j, x * scale, y - 1.121, z * scale - 0.014);
    }
    pillow.computeVertexNormals();
    mesh(track, pillow, snow);
  }
  for (const r of [radius - 0.047, radius + 0.047]) {
    mesh(track, new T.TorusGeometry(r, 0.008, 8, 128), brass).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 85; i++) {
    const a = (i * tau) / 85;
    box(
      track,
      roof,
      Math.sin(a) * radius,
      -0.017,
      Math.cos(a) * radius,
      0.022,
      0.023,
      0.151
    ).rotation.y = a;
  }
  batch(track);
  const train = put(scene, new T.Group(), 0, track.position.y + 0.006, 0.014);
  const engine = put(train, new T.Group(), 0, 0, radius);
  const coachPivot = put(train, new T.Group(), 0, 0, 0);
  const coach = put(coachPivot, new T.Group(), 0, 0, radius);
  engine.scale.setScalar(0.87);
  coach.scale.setScalar(0.87);
  coachPivot.rotation.y = 0.566;
  const boiler = put(engine, new T.Group(), -0.084, 0.201, 0);
  for (const [x, r, w, material] of [
    [0, 0.095, 0.316, scarlet],
    [-0.166, 0.093, 0.019, iron],
    [-0.183, 0.085, 0.017, brass],
    [-0.202, 0.058, 0.034, iron],
    [-0.221, 0.053, 0.009, brass],
    [-0.233, 0.041, 0.018, light],
    [-0.149, 0.102, 0.012, brass],
    [-0.058, 0.099, 0.012, brass],
    [0.041, 0.099, 0.012, brass],
    [0.131, 0.099, 0.012, brass],
  ] as const)
    barrel(boiler, material, x, 0, 0, r, w).rotation.z = Math.PI / 2;
  shine(engine, -0.32, 0.201, 0.056, 0.215);
  for (const [i, x] of [-0.198, -0.06, 0.027].entries()) {
    if (i === 0) {
      barrel(engine, scarlet, x, 0.342, 0, 0.061, 0.122, 0.038);
      barrel(engine, brass, x, 0.399, 0, 0.071, 0.02);
      barrel(engine, brass, x, 0.297, 0, 0.054, 0.013);
      barrel(engine, iron, x, 0.413, 0, 0.059, 0.009);
    } else {
      barrel(engine, brass, x, 0.313, 0, 0.032, 0.051, 0.035);
      ball(engine, brass, x, 0.335, 0, 0.031, 0.72);
    }
  }
  for (let i = 0; i < 8; i++) {
    const bar = box(engine, brass, -0.299, 0.065, (i - 3.5) * 0.022, 0.009, 0.123, 0.008);
    bar.rotation.z = -0.557;
  }
  box(engine, brass, -0.331, 0.016, 0, 0.019, 0.017, 0.187);
  for (const [unit, x, w, count] of [
    [engine, 0.163, 0.178, 2],
    [coach, 0, 0.421, 5],
  ] as const) {
    mesh(unit, new T.PlaneGeometry(0.83, 0.23), shade, 0, -0.008, 0.013).rotation.x = -1.58;
    box(unit, iron, 0, 0.103, 0, 0.497, 0.036, 0.214, 0.009);
    box(unit, brass, 0, 0.119, 0, 0.499, 0.008, 0.221);
    box(unit, scarlet, x, 0.22, 0, w, 0.223, 0.18, 0.012);
    box(unit, brass, x, 0.318, 0, w + 0.009, 0.011, 0.198);
    box(unit, iron, x, 0.341, 0, w + 0.042, 0.05, 0.232, 0.025);
    box(unit, snow, x, 0.362, 0, w + 0.028, 0.041, 0.213, 0.02);
    for (let i = 0; i < count; i++) {
      const u = x + (i - (count - 1) * 0.5) * 0.079;
      relief(unit, brass, arch(0.061, 0.099), u, 0.205, 0.09, 0.005, 0.002);
      relief(unit, amber, arch(0.047, 0.085), u, 0.212, 0.096, 0.004, 0.002);
      box(unit, scarlet, u, 0.262, 0.103, 0.051, 0.006, 0.006);
      box(unit, scarlet, u, 0.254, 0.103, 0.005, 0.084, 0.006);
      shine(unit, u, 0.25, 0.104, 0.097);
      box(unit, brass, u, 0.164, 0.091, 0.068, 0.058, 0.009, 0.004);
      box(unit, scarlet, u, 0.164, 0.099, 0.062, 0.049, 0.009, 0.004);
    }
    for (const u of [-0.177, -0.041, 0.105, 0.191]) {
      const r = unit === engine && u < 0.12 ? 0.069 : 0.042;
      for (const s of [1, -1]) {
        barrel(unit, iron, u, r, 0.086 * s, r, 0.032).rotation.x = Math.PI / 2;
        barrel(unit, brass, u, r, 0.106 * s, r * 0.86, 0.009).rotation.x = Math.PI / 2;
        barrel(unit, scarlet, u, r, 0.112 * s, r * 0.78, 0.009).rotation.x = Math.PI / 2;
        if (s === 1) {
          for (let j = 0; j < 6; j++)
            box(unit, iron, u, r, 0.116, 0.006, r * 1.43, 0.005).rotation.z = (Math.PI * j) / 6;
          ball(unit, brass, u, r, 0.123, 0.016);
        }
      }
    }
    box(unit, brass, -0.012, 0.063, 0.131, 0.345, 0.012, 0.009);
    batch(unit);
  }

  const steam = new T.Group();
  engine.add(steam);
  const steamMat = new T.MeshBasicMaterial({
    color: 0xfff9ec,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  for (let i = 0; i < 9; i++) ball(steam, steamMat, 0, 0, 0, 0.026);
  const flakes = 825;
  const pos = new Float32Array(flakes * 3);
  const rng = Float32Array.from({ length: flakes * 4 }, () => Math.random());
  const particles = new T.BufferGeometry();
  particles.setAttribute("position", new T.BufferAttribute(pos, 3));
  particles.setAttribute("size", new T.BufferAttribute(rng.slice(flakes * 3), 1));
  const snowstorm = new T.Points(
    particles,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute float size;
      varying float intensity;
      void main() {
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=1. + 2.8*size*size;
        intensity=.39+size*.61;
      }`,
      fragmentShader: `varying float intensity;
      void main(){
        gl_FragColor=vec4(.96,.98,1.,intensity*(1.-smoothstep(.23,.50,length(gl_PointCoord-.5))));
      }`,
    })
  );
  snowstorm.frustumCulled = false;
  snowstorm.renderOrder = 7;
  scene.add(snowstorm);

  let clock = 0,
    storm = 0,
    spin = 0;
  function update(dt: number, reducedMotion: boolean) {
    const step = reducedMotion ? 0 : Math.min(dt, 0.14);
    clock += step;
    storm = Math.max(0, storm - dt);
    const gust = storm / 4.75;
    spin += step * gust * 4.9;
    scene.rotation.z = reducedMotion ? 0 : Math.sin(storm * 23) * 0.042 * Math.max(0, storm - 3.94);
    key.rotation.x = reducedMotion ? 0 : (1 - gust) * tau;
    const phase = clock % 23;
    // A long station approach keeps the locomotive visible, then a brisk lap behind the hill.
    const lap = T.MathUtils.smootherstep(phase, 14, 23);
    train.rotation.y = 0.302 - phase * 0.025 - (tau - 23 * 0.025) * lap;
    steam.children.forEach((p, i) => {
      const t = (i / 9 + clock * 0.65) % 1;
      p.scale.setScalar(0.2 + Math.sin(t * Math.PI));
      p.position.set(-0.198 + 0.19 * t * t, 0.401 + t * 0.227, Math.cos(t * 9) * 0.021 - t * 0.135);
    });
    for (let i = 0; i < flakes; i++) {
      const a = rng[i] * tau + clock * 0.13 + spin * (0.45 + rng[flakes + i]);
      const r = Math.sqrt(rng[i + flakes]) * 0.978;
      const bound = Math.sqrt(0.968 - r * r);
      const y =
        1 -
        2 * ((rng[i + flakes * 2] + clock * (0.029 + 0.053 * rng[flakes * 3 + i]) + spin * 0.051) % 1);
      pos[3 * i] = Math.sin(a) * r;
      pos[3 * i + 1] = center + bound * y;
      pos[3 * i + 2] = Math.cos(a) * r;
    }
    particles.attributes.position.needsUpdate = true;
  }
  update(0, true);
  return {
    group,
    update,
    shake() {
      storm = 4.75;
    },
    dispose() {
      group.removeFromParent();
      const materials = new Set<T.Material>();
      group.traverse((child) => {
        if (child instanceof T.Mesh || child instanceof T.Points) {
          child.geometry.dispose();
          materials.add(child.material);
        }
      });
      materials.forEach((m) => m.dispose());
      maps.forEach((m) => m.dispose());
      group.clear();
    },
  };
}
