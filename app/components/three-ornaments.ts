import * as THREE from "three";
import {
  E2E_PIXEL_RECTS,
  FACTORY_STARBURST_PATH,
  OMARCHY_LABYRINTH_RECTS,
} from "./BrandOrnaments";

export type BrandOrnamentKind = "vercel" | "factory" | "e2e" | "omarchy";

export const ORNAMENT_GIFT_TAGS: Record<
  BrandOrnamentKind,
  { title: string; note: string }
> = {
  vercel: { title: "Vercel", note: "deployed for the Night Shift" },
  factory: { title: "Factory", note: "built in parallel with Droid" },
  e2e: { title: "E2E (e2e.com)", note: "verified like a real rider" },
  omarchy: { title: "Omarchy", note: "powered on Linux night & day" },
};

// ---------------------------------------------------------------------------
// Canvas emblems (drawn from the exact verified brand mark data)
// ---------------------------------------------------------------------------

function roundRectPath2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
}

/** Copper-gold gradient used for the Factory starburst mark. */
function factoryMarkGradient(ctx: CanvasRenderingContext2D, size: number) {
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, "#FFF2CE");
  g.addColorStop(0.45, "#F4BE65");
  g.addColorStop(1, "#EE7727");
  return g;
}

/** Draws the real 8-spoked Factory starburst centered at (cx, cy). */
function drawFactoryStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  diameter: number,
) {
  const s = diameter / 508;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.translate(-254, -254);
  ctx.fill(new Path2D(FACTORY_STARBURST_PATH));
  ctx.restore();
}

/** Draws the real 11-rect E2E pixel-snowflake centered at (cx, cy). */
function drawE2EPixelMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
) {
  const s = width / 32;
  for (const [x, y, w, h] of E2E_PIXEL_RECTS) {
    ctx.fillRect(cx + (x - 16) * s, cy + (y - 16) * s, w * s, h * s);
  }
}

/** Draws the real bold sage Omarchy labyrinth-O centered at (cx, cy). */
function drawOmarchyLabyrinth(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
) {
  const u = width / 15;
  const ox = cx - (15 * u) / 2;
  const oy = cy - (15 * u) / 2;
  const sage = ctx.createLinearGradient(ox, oy, ox + 15 * u, oy + 15 * u);
  sage.addColorStop(0, "#ACE08C");
  sage.addColorStop(0.5, "#94C973");
  sage.addColorStop(1, "#6AA14D");
  ctx.fillStyle = sage;
  ctx.beginPath();
  roundRectPath2D(ctx, ox, oy, 15 * u, 15 * u, 1.6 * u);
  ctx.fill();
  ctx.fillStyle = "#121614";
  for (const [x, y, w, h] of OMARCHY_LABYRINTH_RECTS) {
    ctx.fillRect(ox + x * u, oy + y * u, w * u, h * u);
  }
}

/**
 * Renders a crisp emblem texture for a brand ornament face at 512x512.
 * - factory: real 8-spoked starburst, large and bold, copper-gold on obsidian
 *   coal with an ember radial glow.
 * - e2e: equirectangular sphere texture — emerald glass with the silver-mint
 *   pixel-snowflake drawn at u=0.25 (faces +Z) and u=0.75 (faces -Z).
 * - omarchy: bold sage-green labyrinth-O on matte charcoal.
 * - vercel: obsidian enamel with a luminous white delta (used sparingly; the
 *   3D ornament mounts sculpted emblems instead).
 */
export function createBrandOrnamentTexture(
  kind: BrandOrnamentKind,
  size = 512,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }
  const c = size / 2;

  if (kind === "factory") {
    // Deep obsidian coal medallion with an ember heart.
    const core = ctx.createRadialGradient(
      c - size * 0.08, c - size * 0.1, size * 0.05,
      c, c, size * 0.62,
    );
    core.addColorStop(0, "#2B1C14");
    core.addColorStop(0.48, "#121114");
    core.addColorStop(1, "#09090B");
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, size, size);
    const ember = ctx.createRadialGradient(c, c, size * 0.02, c, c, size * 0.5);
    ember.addColorStop(0, "rgba(240, 124, 46, 0.45)");
    ember.addColorStop(0.65, "rgba(243, 196, 107, 0.12)");
    ember.addColorStop(1, "rgba(240, 124, 46, 0)");
    ctx.fillStyle = ember;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = factoryMarkGradient(ctx, size);
    drawFactoryStarburst(ctx, c, c, size * 0.78);
  } else if (kind === "e2e") {
    // Equirectangular emerald glass sphere texture. The pixel-snowflake mark
    // is drawn at u=0.25 and u=0.75 so it faces +Z and -Z on SphereGeometry.
    const glass = ctx.createLinearGradient(0, 0, 0, size);
    glass.addColorStop(0, "#359E7B");
    glass.addColorStop(0.32, "#14644B");
    glass.addColorStop(0.72, "#0C3D2E");
    glass.addColorStop(1, "#051F17");
    ctx.fillStyle = glass;
    ctx.fillRect(0, 0, size, size);
    const frost = ctx.createLinearGradient(0, 0, size, size);
    frost.addColorStop(0, "#FFFFFF");
    frost.addColorStop(0.45, "#ECFDF5");
    frost.addColorStop(1, "#74E8B6");
    ctx.fillStyle = frost;
    for (const u of [0.25, 0.75]) {
      drawE2EPixelMark(ctx, size * u, c, size * 0.3);
    }
  } else if (kind === "omarchy") {
    // Matte obsidian-charcoal enamel tile.
    const bg = ctx.createRadialGradient(
      c - size * 0.1, c - size * 0.12, size * 0.06,
      c, c, size * 0.72,
    );
    bg.addColorStop(0, "#1A211D");
    bg.addColorStop(0.55, "#121614");
    bg.addColorStop(1, "#0D110E");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    drawOmarchyLabyrinth(ctx, c, c, size * 0.78);
  } else {
    // Vercel obsidian enamel with a luminous white delta.
    const bg = ctx.createRadialGradient(
      c - size * 0.12, c - size * 0.14, size * 0.08,
      c, c, c,
    );
    bg.addColorStop(0, "#2A2C33");
    bg.addColorStop(0.55, "#101014");
    bg.addColorStop(1, "#07080C");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#F4F7FF";
    ctx.beginPath();
    ctx.moveTo(c, size * 0.28);
    ctx.lineTo(c - size * 0.24, size * 0.68);
    ctx.lineTo(c + size * 0.24, size * 0.68);
    ctx.closePath();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// ---------------------------------------------------------------------------
// Sculpted 3D pieces
// ---------------------------------------------------------------------------

/** Rounded-rectangle Shape used for chamfered frames and plaques. */
function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Rounded-rectangle hole path for Shape.holes. */
function roundedRectHole(w: number, h: number, r: number): THREE.Path {
  const p = new THREE.Path();
  const x = -w / 2;
  const y = -h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r);
  p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
  return p;
}

/** A slender metal strut (rounded cylinder) between two points. */
function strut(from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), material);
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

/**
 * A sculpted Victorian ornament crown: lathe-turned fluted antique-brass cap,
 * torus collar, hanging bail ring, a bent S-hook wire, and a holly sprig or
 * velvet bow accent. Rises about 0.30 units above the ornament body.
 */
function createVictorianCrownCap(
  brassMat: THREE.MeshStandardMaterial,
  accent: "holly" | "bow" | "none",
): THREE.Group {
  const crown = new THREE.Group();

  // Fluted lathe cap: stepped, tapered profile turned around the Y axis.
  const capProfile = [
    new THREE.Vector2(0.165, -0.075),
    new THREE.Vector2(0.175, -0.055),
    new THREE.Vector2(0.145, -0.032),
    new THREE.Vector2(0.125, -0.012),
    new THREE.Vector2(0.118, 0.006),
    new THREE.Vector2(0.096, 0.022),
    new THREE.Vector2(0.074, 0.036),
    new THREE.Vector2(0.052, 0.048),
    new THREE.Vector2(0.03, 0.056),
    new THREE.Vector2(0.012, 0.06),
  ];
  const cap = new THREE.Mesh(new THREE.LatheGeometry(capProfile, 24), brassMat);
  crown.add(cap);

  // Collar ring at the cap base.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.02, 10, 28), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.062;
  crown.add(collar);

  // Fluting beads around the cap body.
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), brassMat);
    bead.position.set(Math.cos(a) * 0.124, 0.004, Math.sin(a) * 0.124);
    crown.add(bead);
  }

  // Hanging bail ring.
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 10, 24), brassMat);
  bail.position.y = 0.115;
  crown.add(bail);

  // Bent S-hook wire above the bail.
  const hookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.13, 0),
    new THREE.Vector3(0.052, 0.165, 0),
    new THREE.Vector3(0.056, 0.215, 0),
    new THREE.Vector3(0.012, 0.245, 0),
    new THREE.Vector3(-0.034, 0.265, 0),
    new THREE.Vector3(-0.05, 0.3, 0),
  ]);
  const hook = new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 24, 0.011, 8, false), brassMat);
  crown.add(hook);

  // Accent tucked against the collar.
  if (accent === "holly") {
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1c5c33, roughness: 0.55, metalness: 0.1 });
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), leafMat);
      leaf.scale.set(1.8, 0.35, 0.7);
      leaf.position.set(side * 0.13, -0.045, 0.05);
      leaf.rotation.z = side * -0.5;
      leaf.rotation.y = side * 0.35;
      crown.add(leaf);
    }
    const berryMat = new THREE.MeshStandardMaterial({ color: 0xb01f2e, roughness: 0.25, metalness: 0.2 });
    for (const [bx, by, bz] of [[-0.03, -0.075, 0.1], [0.02, -0.06, 0.115], [0.06, -0.085, 0.09]] as const) {
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), berryMat);
      berry.position.set(bx, by, bz);
      crown.add(berry);
    }
  } else if (accent === "bow") {
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x8e1220, roughness: 0.5, metalness: 0.08 });
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.022, 8, 18), ribbonMat);
      loop.position.set(side * 0.08, -0.03, 0.1);
      loop.rotation.set(0.35, side * 0.65, side * 0.35);
      crown.add(loop);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.012), ribbonMat);
      tail.position.set(side * 0.055, -0.12, 0.09);
      tail.rotation.z = side * 0.32;
      crown.add(tail);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), ribbonMat);
    knot.position.set(0, -0.045, 0.1);
    crown.add(knot);
  }

  return crown;
}

/**
 * Builds a stylized 3D Christmas-tree ornament for a brand. The group is
 * centered on the ornament body (roughly a 0.5 radius), with a hanging string
 * extending upward from the crown. Meshes carry `userData.ornamentBrand` for
 * raycast identification.
 */
export function createBrandOrnament3D(
  kind: BrandOrnamentKind,
  options: { scale?: number; withString?: boolean; stringLength?: number } = {},
): THREE.Group {
  const { scale = 1, withString = true, stringLength = 1.2 } = options;
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xcfa14d,
    metalness: 0.85,
    roughness: 0.28,
    emissive: 0x1d1304,
    emissiveIntensity: 0.35,
  });

  let crownY = 0.52;
  let accent: "holly" | "bow" | "none" = "holly";

  if (kind === "vercel") {
    accent = "bow";
    crownY = 0.54;
    // Chamfered faceted obsidian glass: double pyramid with a bevel band.
    const obsidian = new THREE.MeshPhysicalMaterial({
      color: 0x0a0b10,
      metalness: 0.72,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.9,
      emissive: 0x05070d,
      emissiveIntensity: 0.35,
    });
    const upper = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.72, 4, 3), obsidian);
    upper.rotation.y = Math.PI / 4;
    upper.position.y = 0.12;
    group.add(upper);
    const lower = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.56, 4, 3), obsidian);
    lower.rotation.y = Math.PI / 4;
    lower.rotation.x = Math.PI;
    lower.position.y = -0.36;
    group.add(lower);

    const silver = new THREE.MeshStandardMaterial({
      color: 0xe6ecf5,
      metalness: 0.95,
      roughness: 0.18,
      emissive: 0x2a3242,
      emissiveIntensity: 0.4,
    });
    // Chamfer band around the waist.
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.485, 0.485, 0.055, 4, 1), silver);
    waist.rotation.y = Math.PI / 4;
    waist.position.y = -0.12;
    group.add(waist);

    // Silver edge filigree struts tracing the facets.
    const apex = new THREE.Vector3(0, 0.48, 0);
    const tip = new THREE.Vector3(0, -0.64, 0);
    const corner = 0.46 / Math.SQRT2;
    for (const [cx, cz] of [[corner, corner], [corner, -corner], [-corner, corner], [-corner, -corner]] as const) {
      group.add(strut(apex, new THREE.Vector3(cx, -0.24, cz), 0.009, silver));
      group.add(strut(new THREE.Vector3(cx, -0.24, cz), tip, 0.007, silver));
    }

    // Luminous mirror-white Vercel deltas mounted flush on the front and
    // back upper pyramid facets.
    const deltaShape = new THREE.Shape();
    deltaShape.moveTo(0, 0.17);
    deltaShape.lineTo(0.155, -0.11);
    deltaShape.lineTo(-0.155, -0.11);
    deltaShape.closePath();
    const deltaGeo = new THREE.ShapeGeometry(deltaShape);
    const deltaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xeef6ff,
      emissiveIntensity: 0.75,
      metalness: 0.25,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (const faceZ of [1, -1]) {
      // Facet plane: apex (0, 0.48, 0), base edge at y=-0.24, z=+/-0.3253.
      const normal = new THREE.Vector3(0, 0.3253, 0.72 * faceZ).normalize();
      const emblem = new THREE.Mesh(deltaGeo, deltaMat);
      emblem.quaternion.setFromUnitVectors(zAxis, normal);
      emblem.position
        .set(0, 0.0, 0.2168 * faceZ)
        .addScaledVector(normal, 0.012);
      group.add(emblem);
    }
  } else if (kind === "factory") {
    crownY = 0.55;
    const copper = new THREE.MeshStandardMaterial({
      color: 0xb46a32,
      metalness: 0.8,
      roughness: 0.3,
      emissive: 0x311304,
      emissiveIntensity: 0.5,
    });
    const texture = createBrandOrnamentTexture("factory", 512);
    const discMat = new THREE.MeshStandardMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: 0xffb763,
      emissiveIntensity: 0.6,
      metalness: 0.4,
      roughness: 0.35,
    });

    // Deeply beveled stepped filigree bezel, turned on a lathe.
    const bezelProfile = [
      new THREE.Vector2(0.415, -0.07),
      new THREE.Vector2(0.47, -0.062),
      new THREE.Vector2(0.508, -0.038),
      new THREE.Vector2(0.532, -0.01),
      new THREE.Vector2(0.54, 0.006),
      new THREE.Vector2(0.522, 0.034),
      new THREE.Vector2(0.482, 0.056),
      new THREE.Vector2(0.43, 0.068),
    ];
    const bezel = new THREE.Mesh(new THREE.LatheGeometry(bezelProfile, 36), brassMat);
    bezel.rotation.x = Math.PI / 2;
    group.add(bezel);

    // Glowing starburst medallion centered in the bezel, both faces out.
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.435, 0.435, 0.09, 36),
      [copper, discMat, discMat],
    );
    disc.rotation.x = Math.PI / 2;
    group.add(disc);

    // Inner trim rings creating the recess lip on both faces.
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.442, 0.021, 10, 40), brassMat);
    trim.position.z = 0.062;
    group.add(trim);
    const trimBack = trim.clone();
    trimBack.position.z = -0.062;
    group.add(trimBack);

    // Beaded studs around the bezel faces.
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), brassMat);
      stud.position.set(Math.cos(a) * 0.505, Math.sin(a) * 0.505, 0.028);
      group.add(stud);
      const studBack = stud.clone();
      studBack.position.z = -0.028;
      group.add(studBack);
    }
  } else if (kind === "e2e") {
    crownY = 0.52;
    const texture = createBrandOrnamentTexture("e2e", 512);
    // Single high-gloss clearcoat pine-emerald blown-glass sphere with the
    // silver-mint pixel-snowflake facing +Z and -Z.
    const emeraldGlass = new THREE.MeshPhysicalMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: 0x74e8b6,
      emissiveIntensity: 0.65,
      metalness: 0.15,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.2,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.49, 48, 36), emeraldGlass);
    group.add(sphere);

    // Frosted-silver collar around the crown of the bauble.
    const frost = new THREE.MeshStandardMaterial({
      color: 0xdfe8ee,
      metalness: 0.7,
      roughness: 0.45,
      emissive: 0x1a2430,
      emissiveIntensity: 0.35,
    });
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.032, 12, 36), frost);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.y = 0.36;
    group.add(collarRing);
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), frost);
      bead.position.set(Math.cos(a) * 0.335, 0.395, Math.sin(a) * 0.335);
      group.add(bead);
    }
    // Small blown-glass drip at the base.
    const dripMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e6a3d,
      metalness: 0.2,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      emissive: 0x0a4429,
      emissiveIntensity: 0.5,
    });
    const drip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), dripMat);
    drip.scale.set(0.55, 1.1, 0.55);
    drip.position.y = -0.5;
    group.add(drip);
  } else {
    crownY = 0.5;
    const gold = new THREE.MeshStandardMaterial({
      color: 0xd6a94e,
      metalness: 0.9,
      roughness: 0.24,
      emissive: 0x241703,
      emissiveIntensity: 0.4,
    });
    const texture = createBrandOrnamentTexture("omarchy", 512);
    const faceMat = new THREE.MeshStandardMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: 0x94c973,
      emissiveIntensity: 0.55,
      metalness: 0.4,
      roughness: 0.35,
    });
    const charcoal = new THREE.MeshStandardMaterial({
      color: 0x0d110e,
      metalness: 0.5,
      roughness: 0.4,
    });

    // Chamfered extruded frame ring with real bevels.
    const frameShape = roundedRectShape(0.92, 0.92, 0.15);
    frameShape.holes.push(roundedRectHole(0.72, 0.72, 0.09));
    const frame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(frameShape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.026,
        bevelSegments: 3,
      }),
      gold,
    );
    frame.position.z = -0.06;
    group.add(frame);

    // Recessed charcoal enamel plaque with the sage labyrinth on both faces.
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.7, 0.09),
      [charcoal, charcoal, charcoal, charcoal, faceMat, faceMat],
    );
    plaque.position.z = -0.005;
    group.add(plaque);

    // Raised gold trim rings on the front and back faces.
    const trimShape = roundedRectShape(0.78, 0.78, 0.11);
    trimShape.holes.push(roundedRectHole(0.715, 0.715, 0.085));
    const trimGeo = new THREE.ExtrudeGeometry(trimShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    const trimFront = new THREE.Mesh(trimGeo, gold);
    trimFront.position.z = 0.05;
    group.add(trimFront);
    const trimBack = new THREE.Mesh(trimGeo, gold);
    trimBack.position.z = -0.07;
    group.add(trimBack);

    // Corner bosses.
    for (const [cx, cy] of [[0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]] as const) {
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), gold);
      boss.position.set(cx, cy, 0.045);
      group.add(boss);
      const bossBack = boss.clone();
      bossBack.position.z = -0.045;
      group.add(bossBack);
    }
  }

  const crown = createVictorianCrownCap(brassMat, accent);
  crown.position.y = crownY;
  group.add(crown);

  if (withString) {
    const stringMat = new THREE.MeshStandardMaterial({ color: 0x8a6f3a, roughness: 0.8, metalness: 0.2 });
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, stringLength, 6),
      stringMat,
    );
    string.position.y = crownY + 0.3 + stringLength / 2;
    group.add(string);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), brassMat);
    knot.position.y = crownY + 0.3 + stringLength;
    group.add(knot);
  }

  group.scale.setScalar(scale);
  tagBrandRecursive(group, kind);
  return group;
}

function tagBrandRecursive(obj: THREE.Object3D, kind: BrandOrnamentKind) {
  obj.userData.ornamentBrand = kind;
  for (const child of obj.children) {
    tagBrandRecursive(child, kind);
  }
}

/**
 * Builds the Factory eight-ray starburst tree topper: sculpted tapered star
 * rays extruded with bevels, a glowing core carrying the real 8-spoked
 * FACTORY_STARBURST_PATH on both hub faces, and a lathe-turned spiral brass
 * mounting coil. Accepts an optional uniform scale for the whole topper.
 */
export function createFactoryTreeTopper3D(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9a94f,
    metalness: 0.85,
    roughness: 0.25,
    emissive: 0x241503,
    emissiveIntensity: 0.4,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd98c,
    emissive: 0xffb437,
    emissiveIntensity: 2.4,
    metalness: 0.3,
    roughness: 0.2,
  });

  // Sculpted tapered rays: an elongated kite profile extruded with bevels,
  // rotated into the Factory pinwheel starburst (8 real spokes).
  const rayShape = new THREE.Shape();
  rayShape.moveTo(0, 0.08);
  rayShape.lineTo(0.085, 0.5);
  rayShape.lineTo(0.05, 0.86);
  rayShape.lineTo(0, 1.0);
  rayShape.lineTo(-0.05, 0.86);
  rayShape.lineTo(-0.085, 0.5);
  rayShape.closePath();
  const rayGeo = new THREE.ExtrudeGeometry(rayShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.028,
    bevelSegments: 2,
  });
  rayGeo.translate(0, 0, -0.06);

  const rayMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const ray = new THREE.Mesh(rayGeo, i % 2 === 0 ? goldMat : glowMat);
    ray.rotation.z = angle;
    rayMeshes.push(ray);
    group.add(ray);
  }

  // Layered domed hub: lathe-turned boss front and back.
  const hubProfile = [
    new THREE.Vector2(0.3, -0.06),
    new THREE.Vector2(0.34, -0.02),
    new THREE.Vector2(0.3, 0.03),
    new THREE.Vector2(0.2, 0.08),
    new THREE.Vector2(0.1, 0.11),
    new THREE.Vector2(0.0, 0.12),
  ];
  const hubGeo = new THREE.LatheGeometry(hubProfile, 28);
  const hubFront = new THREE.Mesh(hubGeo, goldMat);
  hubFront.rotation.x = Math.PI / 2;
  group.add(hubFront);
  const hubBack = new THREE.Mesh(hubGeo, goldMat);
  hubBack.rotation.x = -Math.PI / 2;
  group.add(hubBack);

  // Glowing core bead.
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), glowMat);
  core.scale.set(1, 1, 0.6);
  group.add(core);

  // Real 8-spoked Factory starburst emblazoned on both hub faces.
  const emblemCanvas = document.createElement("canvas");
  emblemCanvas.width = 256;
  emblemCanvas.height = 256;
  const ectx = emblemCanvas.getContext("2d");
  if (ectx) {
    ectx.fillStyle = "#0E0E11";
    ectx.fillRect(0, 0, 256, 256);
    const ember = ectx.createRadialGradient(128, 128, 4, 128, 128, 126);
    ember.addColorStop(0, "rgba(240, 124, 46, 0.5)");
    ember.addColorStop(1, "rgba(240, 124, 46, 0)");
    ectx.fillStyle = ember;
    ectx.fillRect(0, 0, 256, 256);
    ectx.fillStyle = factoryMarkGradient(ectx, 256);
    drawFactoryStarburst(ectx, 128, 128, 200);
  }
  const emblemTex = new THREE.CanvasTexture(emblemCanvas);
  emblemTex.colorSpace = THREE.SRGBColorSpace;
  const emblemMat = new THREE.MeshStandardMaterial({
    map: emblemTex,
    emissiveMap: emblemTex,
    emissive: 0xffb763,
    emissiveIntensity: 0.9,
    metalness: 0.3,
    roughness: 0.3,
    transparent: true,
  });
  for (const faceZ of [1, -1]) {
    const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.29, 28), emblemMat);
    emblem.position.z = faceZ * 0.135;
    if (faceZ < 0) emblem.rotation.y = Math.PI;
    group.add(emblem);
  }

  // Lathe-turned spiral brass mounting coil below the hub.
  const coilProfile: THREE.Vector2[] = [];
  for (let i = 0; i < 6; i += 1) {
    const cy = -0.72 - i * 0.105;
    coilProfile.push(
      new THREE.Vector2(0.145 - i * 0.006, cy - 0.038),
      new THREE.Vector2(0.19 - i * 0.008, cy),
      new THREE.Vector2(0.145 - i * 0.006, cy + 0.038),
    );
  }
  coilProfile.push(new THREE.Vector2(0.1, -1.28), new THREE.Vector2(0.02, -1.3));
  const coil = new THREE.Mesh(new THREE.LatheGeometry(coilProfile, 24), goldMat);
  group.add(coil);

  // Neck collar where the coil meets the hub.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 10, 24), goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.7;
  group.add(collar);

  // Twinkle animation state, driven by HeroTrainScene's animate loop.
  group.userData.rays = rayMeshes;
  group.userData.core = core;
  group.userData.isFactoryTopper = true;
  group.scale.setScalar(scale);
  return group;
}
