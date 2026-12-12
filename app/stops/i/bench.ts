import * as T from "three";
import { createBrandOrnament3D, type BrandOrnamentKind } from "../../components/three-ornaments";
import { block, glow, mesh, paint, pine, place, turn, wire, type Palette, type XYZ } from "./craft";

const extraRollers = 8;
const extension = extraRollers * 0.235;
export const destination = 4.72 + extension;

function gear(p: Palette, parent: T.Group, x: number, y: number, radius: number, teeth: number) {
  const assembly = place(parent, new T.Group(), x, y, 1.25);
  const rim = new T.Shape();
  for (let i = 0; i < teeth * 4; i++) {
    const angle = (2 * Math.PI * i) / (teeth * 4);
    const r = i % 4 < 2 ? radius : radius - 0.027;
    if (!i) rim.moveTo(r, 0);
    else rim.lineTo(r * Math.cos(angle), r * Math.sin(angle));
  }
  rim.closePath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * i) / 3;
    const hole = new T.Path();
    hole.absarc(
      Math.cos(a) * radius * 0.59,
      Math.sin(a) * radius * 0.59,
      radius * 0.156,
      0,
      Math.PI * 2,
      true,
    );
    rim.holes.push(hole);
  }
  mesh(
    assembly,
    new T.ExtrudeGeometry(rim, {
      depth: 0.038,
      bevelSize: 0.004,
      bevelThickness: 0.005,
      bevelSegments: 2,
      curveSegments: 8,
    }),
    p.brass,
  );
  mesh(
    assembly,
    turn(
      [
        [0, 0],
        [0.038, 0],
        [0.049, 0.024],
        [0.047, 0.044],
        [0, 0.053],
      ],
      16,
    ),
    p.bronze,
    0,
    0,
    0.04,
  ).rotation.x = Math.PI / 2;
  mesh(assembly, new T.TorusGeometry(radius * 0.78, 0.005, 6, 44), p.bronze, 0, 0, 0.043);
  block(assembly, p.iron, [0.052, 0.009, 0.006], [0, 0, 0.092]);
  return assembly;
}

function bearingRow(parent: T.Group, p: Palette) {
  const count = 39 + extraRollers;
  const pins = new T.InstancedMesh(new T.SphereGeometry(0.028, 12, 8), p.brass, count);
  const collars = new T.InstancedMesh(new T.TorusGeometry(0.054, 0.011, 6, 22), p.bronze, count);
  const rollers = [];
  const profile: [number, number][] = [
    [0, -1.1],
    [0.097, -1.1],
  ];
  for (let i = 0; i <= 16; i++) {
    const z = -1.04 + i * 0.13;
    profile.push([0.112, z - 0.008], [0.104, z], [0.112, z + 0.008]);
  }
  profile.push([0.096, 1.1], [0, 1.1]);
  const roller = turn(profile, 24).rotateX(Math.PI / 2);
  const flute = new T.CylinderGeometry(0.006, 0.006, 2.12, 6).rotateX(Math.PI / 2);
  const matrix = new T.Matrix4();
  const brushed = p.brass.clone();
  brushed.color.set("#c38b46");
  brushed.roughness = 0.36;
  for (let i = 0; i < count; i++) {
    const x = -2.395 + i * 0.235;
    pins.setMatrixAt(i, matrix.makeTranslation(x, -0.13, 1.222));
    collars.setMatrixAt(i, matrix.makeTranslation(x, -0.13, 1.216));
    const bar = mesh(parent, roller, brushed, x, -0.115, 0);
    bar.castShadow = false;
    mesh(bar, flute, p.bronze, 0, 0.109, 0).castShadow = false;
    rollers.push(bar);
  }
  parent.add(pins, collars);
  return rollers;
}

function coach(parent: T.Group, p: Palette) {
  const car = place(parent, new T.Group(), destination, 0, -1.48);
  const enamel = new T.MeshPhysicalMaterial({ color: "#750f1c", clearcoat: 0.45, roughness: 0.36 });
  block(car, p.lacquer, [3.69, 3.56, 0.32], [0, 0.84, 0], 0.14);
  block(car, p.walnut, [3.42, 2.64, 0.24], [0, 1.27, 0.11], 0.12);
  const opening = new T.Shape();
  opening.moveTo(-1.49, -0.28);
  opening.lineTo(1.49, -0.28);
  opening.lineTo(1.49, 1.84);
  opening.bezierCurveTo(1.49, 2.56, -1.49, 2.56, -1.49, 1.84);
  opening.closePath();
  mesh(
    car,
    new T.ExtrudeGeometry(opening, {
      depth: 0.06,
      bevelSize: 0.035,
      bevelThickness: 0.035,
      bevelSegments: 4,
    }),
    enamel,
    0,
    0,
    0.23,
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      block(car, p.bronze, [0.012, 2.1, 0.015], [s * (0.12 + i * 0.24), 1, 0.33], 0.006);
    const column = turn([
      [0.15, 0],
      [0.16, 0.15],
      [0.11, 0.22],
      [0.08, 0.27],
      [0.075, 2.05],
      [0.125, 2.14],
      [0.126, 2.24],
    ]);
    mesh(car, column, p.brass, s * 1.68, 0, 0.31);
  }
  block(car, p.lacquer, [3.84, 0.26, 1.28], [0, 2.71, 0.46], 0.09);
  block(car, p.brass, [3.76, 0.043, 1.32], [0, 2.65, 0.47]);
  const sign = paint(1024, 194, (c) => {
    c.fillStyle = "#0a2521";
    c.fillRect(0, 0, 1024, 194);
    c.strokeStyle = c.fillStyle = "#ffd886";
    c.lineWidth = 6;
    c.strokeRect(12, 12, 1000, 170);
    c.textAlign = "center";
    c.font = "bold 83px Georgia,serif";
    c.fillText("NIGHT EXPRESS", 512, 123);
  });
  block(car, p.brass, [2.17, 0.46, 0.065], [0, 2.62, 1.14], 0.03);
  mesh(
    car,
    new T.PlaneGeometry(2.1, 0.398),
    new T.MeshStandardMaterial({
      map: sign,
      emissiveMap: sign,
      emissive: "#ffbc56",
      emissiveIntensity: 0.44,
    }),
    0,
    2.62,
    1.176,
  );
  const lamp = place(car, new T.Group(), -1.62, 1.41, 1.02);
  const shade = turn([
    [0, 0.58],
    [0.09, 0.58],
    [0.1, 0.49],
    [0.19, 0.45],
    [0.215, 0.39],
    [0.22, 0.34],
    [0.25, 0.33],
    [0.248, 0.29],
    [0.204, 0.29],
    [0.19, 0.24],
  ]);
  mesh(lamp, shade, p.brass);
  mesh(
    lamp,
    turn([
      [0, -0.34],
      [0.21, -0.29],
      [0.232, -0.22],
      [0.185, -0.17],
      [0, -0.17],
    ]),
    p.bronze,
  );
  wire(lamp, p.brass, 0.026, [
    [0, 0.5, 0],
    [0, 0.98, -0.09],
    [0, 1.1, -0.26],
    [0, 1.1, -0.69],
  ]);
  const lens = new T.MeshPhysicalMaterial({
    color: "#c85414",
    emissive: "#ff9124",
    emissiveIntensity: 0.3,
    roughness: 0.15,
    clearcoat: 1,
  });
  mesh(
    lamp,
    turn([
      [0, -0.2],
      [0.164, -0.205],
      [0.192, -0.1],
      [0.17, 0.25],
      [0, 0.3],
    ]),
    lens,
  );
  for (let i = 0; i < 7; i++) {
    mesh(
      lamp,
      new T.TorusGeometry(0.187 - i * 0.002, 0.006, 6, 28),
      p.brass,
      0,
      i * 0.045 - 0.085,
      0,
    ).rotation.x = Math.PI / 2;
  }
  for (const x of [-0.17, 0.17])
    wire(lamp, p.bronze, 0.016, [
      [x, -0.22, 0.094],
      [x * 1.1, 0.05, 0.088],
      [x, 0.32, 0.094],
    ]);
  const halo = glow(lamp, p.soft, "#ff9425", 1.65, [0, 0.01, 0.25]);
  const lampLight = place(lamp, new T.PointLight("#ff9936", 0.4, 4), 0, 0.04, 0.39);
  return { lamp, lens, halo, lampLight };
}

function deskLights(parent: T.Group, p: Palette) {
  const candles = place(parent, new T.Group(), -1.89, 0.044, -0.61);
  block(candles, p.walnut, [1.132, 0.125, 1.21], [0, -0.091, 0.216], 0.057);
  block(candles, p.bronze, [1.16, 0.04, 1.24], [0, -0.016, 0.216]);
  block(candles, p.brass, [1.17, 0.014, 1.25], [0, -0.014, 0.216]);
  block(candles, p.lacquer, [1.09, 0.012, 1.17], [0, 0.003, 0.216]);
  const wax = new T.MeshStandardMaterial({
    color: "#ffe6c1",
    emissive: "#ff9c39",
    emissiveIntensity: 0.24,
    roughness: 0.59,
  });
  const heart = new T.MeshBasicMaterial({ color: new T.Color(5, 2.9, 0.57) });
  const shade = new T.MeshBasicMaterial({
    color: 0,
    map: p.soft,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const plinth = turn([
    [0, 0],
    [0.175, 0.005],
    [0.178, 0.032],
    [0.139, 0.058],
    [0.067, 0.09],
    [0.049, 0.12],
    [0.08, 0.17],
    [0.05, 0.22],
    [0.045, 0.39],
    [0.088, 0.42],
    [0.105, 0.45],
    [0.174, 0.465],
    [0.17, 0.486],
    [0.099, 0.49],
    [0.095, 0.56],
    [0, 0.57],
  ]);
  const flames = [];
  for (const [x, z, h] of [
    [-0.34, 0.38, 0.47],
    [0.064, -0.13, 0.98],
    [0.32, 0.34, 0.65],
  ]) {
    mesh(candles, plinth, p.brass, x, 0, z);
    mesh(candles, new T.PlaneGeometry(0.61, 0.61), shade, x, 0.012, z).rotation.x = -Math.PI / 2;
    mesh(candles, new T.CylinderGeometry(0.068, 0.083, h, 26), wax, x, h / 2 + 0.55, z);
    for (const a of [0, 1.05, -1.27, -0.45]) {
      const side = Math.sin(a) * 0.068,
        front = Math.cos(a) * 0.068;
      const drop = mesh(candles, new T.SphereGeometry(0.012, 10, 8), wax, x + side, h + 0.55, z + front);
      drop.scale.y = 2.1 + 6 * Math.abs(Math.sin(a * 3.8));
      drop.position.y -= drop.scale.y * 0.012;
    }
    mesh(candles, new T.CylinderGeometry(0.006, 0.006, 0.052), p.iron, x, h + 0.57, z);
    const flame = place(candles, new T.Group(), x, h + 0.583, z);
    mesh(
      flame,
      turn(
        [
          [0, 0],
          [0.029, 0.01],
          [0.038, 0.046],
          [0.03, 0.086],
          [0, 0.177],
        ],
        18,
      ),
      heart,
    );
    glow(flame, p.soft, "#ff8516", 1.19, [0, 0.068, 0.045]);
    flames.push(flame);
  }
  const light = place(candles, new T.PointLight("#ff9b3f", 3.7, 5.5, 1.6), 0.48, 1.31, 0.44);
  return { candles, flames, light };
}

export function createBench(p: Palette) {
  const bench = new T.Group();
  const top = p.walnut.clone();
  top.map = p.walnut.map!.clone();
  top.map.repeat.set(4, 2.2);
  top.bumpMap = top.map;
  top.roughness = 0.315;
  const middle = 2 + extension / 2;
  block(bench, top, [30, 0.24, 10], [0, -1.07, 2.86], 0.08);
  const shadow = paint(512, 128, (c) => {
    c.filter = "blur(6px)";
    c.fillStyle = "#000";
    c.fillRect(12, 12, 488, 104);
  });
  const contact = new T.MeshBasicMaterial({
    map: shadow,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  mesh(bench, new T.PlaneGeometry(10.5 + extension, 3.5), contact, middle, -0.949, 0).rotation.x =
    -Math.PI / 2;
  block(bench, p.walnut, [9.35 + extension, 0.76, 2.34], [middle, -0.54, 0], 0.12);
  for (const [y, h, d] of [
    [-0.87, 0.15, 2.52],
    [-0.72, 0.05, 2.42],
    [-0.27, 0.06, 2.43],
  ]) {
    block(bench, y === -0.87 ? p.walnut : p.bronze, [9.54 + extension, h, d], [middle, y, 0], 0.036);
  }
  for (const s of [-1, 1]) {
    block(bench, p.lacquer, [9.28 + extension, 0.48, 0.1], [middle, -0.49, s * 1.165], 0.035);
    block(bench, p.iron, [9.34 + extension, 0.196, 0.14], [middle, -0.132, s * 1.141], 0.03);
    for (const y of [-0.038, -0.227, -0.735, -0.843]) {
      block(bench, p.brass, [9.4 + extension, 0.025, 0.034], [middle, y, s * 1.217], 0.012);
    }
  }
  const rollers = bearingRow(bench, p);
  const gears = [];
  for (const x of [-1.75, 1.82, 3.88, 5.32, 7.13]) {
    gears.push(gear(p, bench, x, -0.498, 0.23, 24), gear(p, bench, x + 0.342, -0.49, 0.137, 14));
  }
  const ornaments = (["vercel", "factory", "e2e", "omarchy"] as BrandOrnamentKind[]).map((brand, i) => {
    const x = -0.9 + 0.68 * i;
    const pivot = place(bench, new T.Group(), x, -0.203, 1.33);
    const hook = mesh(bench, new T.CylinderGeometry(0.027, 0.027, 0.15, 16), p.brass, x, -0.212, 1.265);
    hook.rotation.x = Math.PI / 2;
    const item = createBrandOrnament3D(brand, { scale: 0.375, withString: false });
    const shade = new T.MeshBasicMaterial({ color: 0, map: p.soft, transparent: true, depthWrite: false });
    mesh(bench, new T.PlaneGeometry(0.76, 0.64), shade, x, -0.51, 1.219);
    place(pivot, item, 0, -0.307, 0);
    return { brand, pivot, item, spin: 0 };
  });
  const stamp = new T.Group();
  const handle = turn([
    [0, 0],
    [0.18, 0],
    [0.194, 0.022],
    [0.185, 0.088],
    [0.127, 0.132],
    [0.068, 0.16],
    [0.065, 0.205],
    [0, 0.213],
  ]);
  mesh(stamp, handle, p.brass);
  mesh(
    stamp,
    turn([
      [0.085, 0.184],
      [0.098, 0.23],
      [0.076, 0.26],
      [0.064, 0.35],
      [0.15, 0.53],
      [0.152, 0.58],
      [0.128, 0.63],
      [0.08, 0.672],
      [0, 0.681],
    ]),
    p.walnut,
  );
  mesh(stamp, new T.TorusGeometry(0.084, 0.014, 8, 26), p.brass, 0, 0.246, 0).rotation.x = Math.PI / 2;
  bench.add(stamp);
  const spool = place(bench, new T.Group(), -2.15, -0.947, 1.93);
  const twine = new T.MeshStandardMaterial({ color: "#a41826", roughness: 0.74 });
  for (const y of [0.035, 0.435])
    mesh(
      spool,
      turn([
        [0, 0],
        [0.246, 0],
        [0.254, 0.033],
        [0.24, 0.052],
        [0.049, 0.052],
        [0.044, 0.022],
      ]),
      p.walnut,
      0,
      y,
      0,
    );
  mesh(spool, new T.CylinderGeometry(0.201, 0.201, 0.387, 36), twine, 0, 0.25, 0);
  for (let i = 0; i < 19; i++) {
    const strand = mesh(
      spool,
      new T.TorusGeometry(0.2, 0.011, 5, 32),
      i % 3 ? twine : p.brass,
      0,
      0.096 + 0.018 * i,
      0,
    );
    strand.rotation.x = Math.PI / 2;
  }
  wire(spool, twine, 0.012, [
    [0.1, 0.15, 0.18],
    [0.31, 0.014, 0.25],
    [0.96, 0.015, 0.09],
    [1.22, 0.016, 0.28],
    [0.85, 0.015, 0.49],
    [0.53, 0.015, 0.68],
  ]);
  for (const [pos, rot, size] of [
    [[-2.35, -0.85, 2.08], [0, -0.49, 0.14], 1.48],
    [[-2.17, -0.88, 2.34], [0, -1.23, 0.1], 1.75],
    [[-4.15, -0.84, 1.62], [0, 0.39, 0.06], 1.52],
    [[-3.82, -0.85, 1.53], [0, -0.28, 0.16], 1.46],
    [[1.12, -0.86, 2.37], [0, -0.61, 0.04], 1.92],
    [[1.56, -0.86, 2.76], [0, 0.39, 0.11], 1.65],
  ] as [XYZ, XYZ, number][])
    pine(bench, pos, rot, size);
  return { bench, rollers, gears, ornaments, stamp, ...coach(bench, p), ...deskLights(bench, p) };
}
