import * as T from "three";
import { block, mesh, paint, pine, place, turn, wire, type Palette, type XYZ } from "./craft";

function velvet(p: Palette) {
  const silk = paint(512, 512, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    for (const [x, color] of [
      [0, "#5f0014"],
      [0.1, "#b70929"],
      [0.34, "#930019"],
      [0.67, "#c21b2c"],
      [1, "#74000a"],
    ] as const)
      g.addColorStop(x, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    for (const x of [9, 22, 488, 501]) {
      ctx.fillStyle = "#ffc55f";
      ctx.fillRect(x, 0, 5, 512);
      for (let y = 0; y < 512; y += 8) {
        ctx.fillStyle = "#a55b25";
        ctx.fillRect(x, y, 5, 2);
      }
    }
    ctx.fillStyle = "#ffffff0d";
    for (let y = 0; y < 512; y += 3) ctx.fillRect(0, y, 512, 1);
  });
  silk.wrapT = T.RepeatWrapping;
  return new T.MeshPhysicalMaterial({
    map: silk,
    side: T.DoubleSide,
    roughness: 0.54,
    sheen: 0.74,
    sheenColor: "#a81026",
    sheenRoughness: 0.68,
    bumpMap: p.noise,
    bumpScale: 0.005,
  });
}

// Transport the width vector down the spline so a loop can turn back on itself without flipping.
function ribbon(
  gift: T.Group,
  fabric: T.Material,
  path: XYZ[],
  axis: XYZ,
  width: number,
  twist = 0,
  pinch = false,
  fork = false,
) {
  const curve = new T.CatmullRomCurve3(path.map((v) => new T.Vector3(...v)));
  const across = new T.Vector3(...axis);
  const previous = curve.getTangentAt(0);
  const points = [],
    uv = [],
    triangles = [];
  const steps = 80,
    slices = 12,
    length = curve.getLength();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const tangent = curve.getTangentAt(u);
    across.applyQuaternion(new T.Quaternion().setFromUnitVectors(previous, tangent));
    across.addScaledVector(tangent, -across.dot(tangent)).normalize();
    previous.copy(tangent);
    const side = across.clone().applyAxisAngle(tangent, twist * Math.sin(Math.PI * (u * 1.7 - 0.32)));
    const normal = side.clone().cross(tangent);
    const w = width * (pinch ? 0.4 + 0.6 * Math.pow(Math.sin(Math.PI * u), 0.55) : 1);
    for (let j = 0; j <= slices; j++) {
      const s = (2 * j) / slices - 1;
      const v = curve.getPointAt(u);
      v.addScaledVector(side, s * w * 0.5);
      v.addScaledVector(normal, w * (1 - s * s) * (pinch ? 0.08 + 0.058 * Math.sin(6 * s + 8 * u) : 0.017));
      if (fork) v.addScaledVector(tangent, -0.13 * (1 - Math.abs(s)) * Math.pow(u, 12));
      points.push(v.x, v.y, v.z);
      uv.push(j / slices, (u * length) / width);
      const a = i * (slices + 1) + j;
      const prev = a - slices - 1;
      if (i && j) triangles.push(a, a - 1, prev - 1, a, prev - 1, prev);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return mesh(gift, g, fabric);
}

function ticket(p: Palette, parent: T.Group) {
  const tag = place(parent, new T.Group(), 0.62, 1.03, 0.96);
  tag.rotation.z = -0.16;
  const label = paint(768, 460, (ctx) => {
    ctx.fillStyle = "#fff1ca";
    ctx.fillRect(0, 0, 768, 460);
    ctx.strokeStyle = "#753225";
    ctx.lineWidth = 7;
    ctx.strokeRect(18, 18, 732, 424);
    ctx.lineWidth = 2;
    ctx.strokeRect(31, 31, 706, 398);
    ctx.textAlign = "center";
    ctx.font = "bold 45px Georgia, serif";
    ctx.fillStyle = "#943326";
    ctx.fillText("D R O I D   E X P R E S S", 384, 103);
    ctx.fillRect(74, 134, 620, 3);
    ctx.font = "bold 99px Georgia, serif";
    ctx.fillStyle = "#152c29";
    ctx.fillText("Omarchy", 384, 248);
    ctx.font = "bold 65px Georgia, serif";
    ctx.fillText("№ 16481", 384, 325);
    ctx.fillStyle = "#943326";
    ctx.font = "bold 40px monospace";
    ctx.fillText("★   LOCAL PATCH   ★", 384, 395);
  });
  block(tag, new T.MeshStandardMaterial({ color: "#bb955b" }), [0.935, 0.565, 0.017], [0, 0, 0], 0.008);
  const face = new T.MeshStandardMaterial({
    map: label,
    roughness: 0.93,
    bumpMap: p.noise,
    bumpScale: 0.003,
  });
  mesh(tag, new T.PlaneGeometry(0.93, 0.56), face, 0, 0, 0.01);
  mesh(tag, new T.TorusGeometry(0.029, 0.009, 10, 22), p.brass, -0.395, 0.193, 0.022);
  wire(parent, p.bronze, 0.009, [
    [0, 1.69, 0.11],
    [0.19, 1.654, 0.78],
    [0.23, 1.615, 0.94],
    [0.25, 1.29, 0.987],
  ]);
  return tag;
}

function waxSeal(p: Palette, parent: T.Group) {
  const seal = place(parent, new T.Group(), 0, 0.77, 0.945);
  const wax = new T.MeshPhysicalMaterial({ color: "#970b16", roughness: 0.37, clearcoat: 0.38 });
  const puddle = turn(
    [
      [0, 0],
      [0.22, 0],
      [0.255, 0.009],
      [0.263, 0.033],
      [0.249, 0.059],
      [0.217, 0.069],
      [0.2, 0.038],
      [0, 0.038],
    ],
    90,
  );
  const pos = puddle.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const f = 1 + Math.max(0, Math.hypot(x, z) - 0.2) * (Math.sin(7 * a) + 0.58 * Math.cos(13 * a));
    pos.setXYZ(i, x * f, pos.getY(i), z * f);
  }
  puddle.computeVertexNormals();
  mesh(seal, puddle, wax).rotation.x = Math.PI / 2;
  for (const r of [0.165, 0.188]) mesh(seal, new T.TorusGeometry(r, 0.006, 8, 48), p.brass, 0, 0, 0.045);
  const star = new T.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i / 8) * Math.PI;
    const r = i % 2 ? 0.039 : i % 4 ? 0.096 : 0.135;
    if (!i) star.moveTo(r, 0);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  mesh(
    seal,
    new T.ExtrudeGeometry(star, { depth: 0.011, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 }),
    p.brass,
    0,
    0,
    0.042,
  );
  const imprint = paint(256, 256, (c) => {
    c.translate(128, 128);
    c.strokeStyle = c.fillStyle = "#971718";
    c.lineWidth = 8;
    c.beginPath();
    c.arc(0, 0, 115, 0, Math.PI * 2);
    c.stroke();
    c.textAlign = "center";
    c.font = "bold 50px Georgia,serif";
    c.fillText("BAY", 0, -17);
    c.font = "bold 92px Georgia,serif";
    c.fillText("05", 0, 66);
  });
  const ink = mesh(
    parent,
    new T.PlaneGeometry(0.52, 0.52),
    new T.MeshBasicMaterial({ map: imprint, transparent: true, depthWrite: false }),
    0.81,
    0.61,
    0.989,
  );
  ink.rotation.z = 0.26;
  ink.visible = false;
  return { seal, ink };
}

export function createGift(p: Palette, wrapping: T.Texture) {
  const gift = new T.Group();
  const paper = new T.MeshStandardMaterial({
    map: wrapping,
    roughness: 0.8,
    bumpMap: p.noise,
    bumpScale: 0.011,
  });
  block(gift, paper, [2.44, 1.62, 1.82], [0, 0.81, 0], 0.041);
  const silk = velvet(p);
  const shade = new T.MeshBasicMaterial({
    map: p.soft,
    color: 0,
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
  });
  mesh(gift, new T.PlaneGeometry(2.32, 1.8), shade, 0, 1.631, 0).rotation.x = -Math.PI / 2;
  mesh(gift, new T.PlaneGeometry(0.99, 0.91), shade, 0.01, 0.74, 0.913);
  mesh(gift, new T.PlaneGeometry(1.35, 0.92), shade, 0.64, 0.98, 0.913);
  const bow = place(gift, new T.Group(), 0, 1.66, 0);
  for (const s of [-1, 1]) {
    ribbon(
      gift,
      silk,
      [
        [0, 1.635, 0],
        [0, 1.635, 0.82 * s],
        [0, 1.631, 0.89 * s],
        [0, 1.6, 0.923 * s],
        [0, 1.48, 0.928 * s],
        [0, 0.13, 0.928 * s],
        [0, 0.016, 0.918 * s],
        [0, -0.01, 0.87 * s],
      ],
      [1, 0, 0],
      0.315,
    );
    ribbon(
      gift,
      silk,
      [
        [0, 1.645, 0],
        [1.12 * s, 1.645, 0],
        [1.205 * s, 1.635, 0],
        [1.232 * s, 1.59, 0],
        [1.236 * s, 1.5, 0],
        [1.236 * s, 0.15, 0],
        [1.228 * s, 0.02, 0],
        [1.195 * s, -0.009, 0],
      ],
      [0, 0, 1],
      0.29,
    );
    ribbon(
      bow,
      silk,
      [
        [0, 0.08, 0],
        [0.32 * s, 0.37, -0.06],
        [0.77 * s, 0.49, -0.19],
        [0.97 * s, 0.34, -0.13],
        [0.87 * s, 0.13, 0],
        [0.5 * s, 0.08, 0.11],
        [0, 0.14, 0.1],
      ],
      [0, 0, 1],
      0.43,
      s * 0.98,
      true,
    );
    ribbon(
      bow,
      silk,
      [
        [0, 0.12, 0],
        [0.18 * s, 0.4, -0.22],
        [0.53 * s, 0.48, -0.46],
        [0.6 * s, 0.25, -0.47],
        [0.31 * s, 0.1, -0.28],
        [0, 0.16, 0.03],
      ],
      [0, 0, 1],
      0.26,
      -s * 0.42,
      true,
    );
    ribbon(
      bow,
      silk,
      [
        [0, 0.09, 0],
        [0.25 * s, 0.3, 0.18],
        [0.58 * s, 0.35, 0.29],
        [0.67 * s, 0.21, 0.33],
        [0.45 * s, 0.105, 0.29],
        [0, 0.12, 0.03],
      ],
      [0, 0, 1],
      0.245,
      -s * 0.71,
      true,
    );
  }
  ribbon(
    bow,
    silk,
    [
      [-0.04, 0.09, 0.04],
      [-0.42, 0.07, 0.46],
      [-0.78, 0.05, 0.8],
      [-0.83, -0.015, 0.95],
      [-0.82, -0.29, 1.018],
      [-0.72, -0.61, 1.04],
      [-0.79, -0.86, 1.06],
    ],
    [1, 0, 0.6],
    0.25,
    0.18,
    false,
    true,
  );
  ribbon(
    bow,
    silk,
    [
      [0, 0.04, 0],
      [0.54, 0.062, -0.3],
      [1.08, 0.13, -0.35],
      [1.33, -0.02, -0.34],
      [1.37, -0.42, -0.39],
    ],
    [0, 0, 1],
    0.28,
    0.38,
    false,
    true,
  );
  const knot = block(bow, silk, [0.32, 0.323, 0.46], [0, 0.18, 0.05], 0.112);
  knot.rotation.set(0.28, 0.14, -0.12);
  pine(bow, [-0.01, 0.07, 0.18], [0, -0.67, 0.09], 0.96);
  pine(bow, [0.02, 0.04, 0.19], [0, -1.14, 0.09], 0.72);
  const berry = new T.MeshPhysicalMaterial({ color: "#be071d", roughness: 0.24, clearcoat: 0.67 });
  for (const [x, y, z] of [
    [0.09, 0.226, 0.51],
    [0.24, 0.235, 0.49],
    [0.18, 0.19, 0.64],
  ]) {
    mesh(bow, new T.SphereGeometry(0.083, 22, 16), berry, x, y, z);
    mesh(bow, new T.SphereGeometry(0.013, 10, 8), p.bronze, x - 0.02, y + 0.044, z + 0.067);
  }
  const tag = ticket(p, gift);
  return { gift, bow, tag, ...waxSeal(p, gift) };
}
