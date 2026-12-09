import * as THREE from "three";

// ============================================================================
// DETERMINISTIC ARTISAN NOISE & SCULPTED GEOMETRY HELPERS FOR GINGERBREAD JUNCTION
// ============================================================================

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic multi-frequency pseudo-noise for organic alpine ridges, snow drifts,
 * and evergreen bough ruffles (no external deps, 100% reproducible).
 */
function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function ridgedFbm2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, z * freq) * 2 - 1;
    const ridge = 1 - Math.abs(n);
    sum += ridge * ridge * amp;
    norm += amp;
    freq *= 2.12;
    amp *= 0.48;
  }
  return sum / norm;
}

/**
 * Softly beveled baked-biscuit slab (replaces harsh sharp BoxGeometry walls/plinths).
 * Centered at origin with exact dimensions w x h x d.
 */
export function createBeveledBoxGeometry(
  w: number,
  h: number,
  d: number,
  bevel = 0.045
): THREE.BufferGeometry {
  const b = Math.min(bevel, w * 0.22, h * 0.22, d * 0.22);
  const innerW = Math.max(0.01, w - b * 2);
  const innerH = Math.max(0.01, h - b * 2);
  const innerD = Math.max(0.01, d - b * 2);
  const r = Math.min(b * 0.95, innerW * 0.3, innerH * 0.3);

  const shape = new THREE.Shape();
  const hw = innerW * 0.5;
  const hh = innerH * 0.5;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: 4,
  });
  geo.translate(0, 0, -innerD * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted evergreen bough tier: ZERO smooth cone!
 * 32 radial segments x 9 height rings with gracefully flared concave skirt,
 * drooping scalloped branch lobes, tucked-in pine needle clusters, and closed underside.
 */
export function createScallopedBoughGeometry(
  radius: number,
  height: number,
  boughCount: number,
  seed: number,
  radialSegs = 32,
  heightSegs = 9
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfH = height * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);

    // Bottom cap center or apex stays centered
    if (r < 0.0005) {
      if (vy < 0) pos.setY(i, vy + height * 0.09);
      continue;
    }

    const theta = Math.atan2(vz, vx);
    // t = 0 at bottom rim, t = 1 at top apex
    const t = clamp01((vy + halfH) / height);
    const rimMask = Math.pow(1 - t, 0.85);

    // Graceful concave alpine spruce bell flare instead of linear cone
    const bellScale = Math.pow(1 - t, 0.82) / Math.max(0.08, 1 - t);
    const clampedBell = t > 0.96 ? 1 : Math.min(1.22, bellScale);

    // Distinct scalloped evergreen branch fronds + secondary needle tufts
    const primaryFrond = Math.sin(theta * boughCount + seed * 1.7 + t * 0.8);
    const secondaryTuft = Math.cos(theta * (boughCount * 2 + 1) - seed * 2.3);
    const radialWobble =
      1 +
      rimMask * (primaryFrond * 0.165 + secondaryTuft * 0.055) +
      Math.sin(t * Math.PI) * 0.04;

    const scaleR = clampedBell * radialWobble;
    // Outer bough tips droop organically under the weight of winter snow
    const tipDroop =
      rimMask *
      rimMask *
      (Math.max(0, primaryFrond) * height * 0.16 -
        Math.max(0, -primaryFrond) * height * 0.05 +
        secondaryTuft * height * 0.025);

    // Slightly curl the very bottom rim inward/downward for plush volume
    const yOffset = vy < -halfH + 0.002 ? -tipDroop * 0.85 : -tipDroop;
    pos.setXYZ(i, vx * scaleR, vy + yOffset, vz * scaleR);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Matching scalloped snow blanket draped organically over the upper ~64% of a bough tier,
 * following the exact same branch lobes so snow puffs sit naturally on every drooping frond!
 */
export function createFlockedSnowMantleGeometry(
  radius: number,
  height: number,
  boughCount: number,
  seed: number,
  radialSegs = 32
): THREE.BufferGeometry {
  // Delicate, natural winter snow dusting over the upper crown of each scalloped bough (no harsh white striping)
  const mantleR = radius * 0.78;
  const mantleH = height * 0.43;
  const geo = new THREE.ConeGeometry(mantleR, mantleH, radialSegs, 7, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfH = mantleH * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r < 0.0005) continue;

    const theta = Math.atan2(vz, vx);
    const t = clamp01((vy + halfH) / mantleH);
    const rimMask = Math.pow(1 - t, 0.9);

    const primaryFrond = Math.sin(theta * boughCount + seed * 1.7 + t * 0.8);
    const secondaryTuft = Math.cos(theta * (boughCount * 2 + 1) - seed * 2.3);

    // Snow rides slightly thicker on top of each outward frond lobe and tucks in between
    const lobeFactor = 1 + rimMask * (primaryFrond * 0.21 + secondaryTuft * 0.045);
    const pillowLift = Math.sin(t * Math.PI) * mantleH * 0.065;
    const lobeDroop = rimMask * (Math.max(0, primaryFrond) * mantleH * 0.22 - 0.02 * mantleH);

    pos.setXYZ(i, vx * lobeFactor, vy + pillowLift - lobeDroop, vz * lobeFactor);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted pinecone (LatheGeometry with ridged overlapping scale profile).
 */
export function createSculptedPinecone(scale = 1): THREE.Mesh {
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const baseR = Math.sin(u * Math.PI) * (0.075 - u * 0.018);
    const scaleRipple = 1 + Math.sin(u * Math.PI * 10) * 0.16;
    pts.push(new THREE.Vector2(Math.max(0.002, baseR * scaleRipple), (u - 0.5) * 0.22));
  }
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x5c361c,
    roughness: 0.78,
    metalness: 0.06,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(scale);
  return mesh;
}

/**
 * Organic snow-flocked alpine pine tree (ZERO smooth cones!).
 * Uses 4 overlapping scalloped drooping bough tiers + organic snow mantles + textured trunk.
 */
export function createOrganicSnowPine(
  scale: number,
  seed: number,
  snowMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2c1a11, roughness: 0.94 });
  const pinePalette = [0x0c251c, 0x102e23, 0x0a1f18, 0x143528];
  const foliageMat = new THREE.MeshStandardMaterial({
    color: pinePalette[seed % pinePalette.length],
    roughness: 0.88,
    metalness: 0.03,
  });

  // Slightly gnarled tapered trunk with subtle root flare
  const trunkPts = [
    new THREE.Vector2(0.19 * scale, 0),
    new THREE.Vector2(0.14 * scale, 0.18 * scale),
    new THREE.Vector2(0.11 * scale, 0.56 * scale),
    new THREE.Vector2(0.06 * scale, 0.95 * scale),
  ];
  const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkPts, 10), trunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  const tiers = [
    { y: 0.90, r: 0.90, h: 1.04, boughs: 7 },
    { y: 1.54, r: 0.72, h: 0.96, boughs: 7 },
    { y: 2.12, r: 0.52, h: 0.86, boughs: 6 },
    { y: 2.62, r: 0.33, h: 0.70, boughs: 5 },
  ];

  tiers.forEach((tier, i) => {
    const boughGeo = createScallopedBoughGeometry(
      tier.r * scale,
      tier.h * scale,
      tier.boughs,
      seed + i * 1.9,
      28,
      7
    );
    const bough = new THREE.Mesh(boughGeo, foliageMat);
    bough.position.y = tier.y * scale;
    bough.rotation.y = (seed * 0.75 + i * 0.58) % (Math.PI * 2);
    bough.castShadow = true;
    bough.receiveShadow = true;
    g.add(bough);

    const mantleGeo = createFlockedSnowMantleGeometry(
      tier.r * scale,
      tier.h * scale,
      tier.boughs,
      seed + i * 1.9,
      28
    );
    const mantle = new THREE.Mesh(mantleGeo, snowMat);
    mantle.position.y = (tier.y + tier.h * 0.29) * scale;
    mantle.rotation.y = bough.rotation.y;
    mantle.receiveShadow = true;
    g.add(mantle);
  });

  return g;
}

/**
 * Multi-ridge fBm alpine mountain peak (replaces 7-sided pyramid cones!).
 * Uses a 36 x 12 radial elevation field with sharp ridged arêtes, snow-filled couloirs,
 * secondary shoulder peaks, and smooth slope/altitude vertex shading.
 */
export function createAlpineMountainMesh(
  radius: number,
  height: number,
  seed: number
): THREE.Mesh {
  const radialSegs = 36;
  const ringSegs = 12;
  const verts: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color(0x040b14);
  const cRock = new THREE.Color(0x0e1d2d);
  const cMidSnow = new THREE.Color(0x28425a);
  const cPeakSnow = new THREE.Color(0x64839e);
  const tmp = new THREE.Color();

  // Compute elevation at (nx, nz) in unit disk
  const evalElevation = (nx: number, nz: number): { y: number; ridge: number } => {
    const r = Math.hypot(nx, nz);
    const falloff = Math.pow(Math.max(0, 1 - r), 1.32);

    // Primary mountain spire + asymmetric secondary alpine shoulder
    const shoulderX = Math.cos(seed * 1.7) * 0.38;
    const shoulderZ = Math.sin(seed * 1.7) * 0.38;
    const rShoulder = Math.hypot(nx - shoulderX, nz - shoulderZ);
    const shoulder = Math.pow(Math.max(0, 1 - rShoulder * 1.55), 1.65) * 0.56;

    const ridge = ridgedFbm2D(nx * 2.6 + seed * 3.1, nz * 2.6 - seed * 2.3, 4);
    const fine = valueNoise2D(nx * 6.5 - seed, nz * 6.5 + seed) * 0.14;

    const combined =
      Math.max(falloff * (0.68 + ridge * 0.52), shoulder * (0.72 + ridge * 0.45)) +
      fine * falloff;
    const edgeZero = smoothstep(1.0, 0.78, r);
    return { y: combined * height * edgeZero, ridge };
  };

  const pushVertex = (nx: number, nz: number) => {
    const { y, ridge } = evalElevation(nx, nz);
    const wx = nx * radius;
    const wz = nz * radius;
    verts.push(wx, y, wz);

    const normY = clamp01(y / Math.max(0.1, height * 0.92));
    if (normY < 0.30) {
      tmp.lerpColors(cBase, cRock, normY / 0.30);
    } else if (normY < 0.65) {
      const k = (normY - 0.30) / 0.35;
      tmp.lerpColors(cRock, cMidSnow, clamp01(k * 0.75 + ridge * 0.25));
    } else {
      const k = (normY - 0.65) / 0.35;
      tmp.lerpColors(cMidSnow, cPeakSnow, clamp01(k * 0.8 + ridge * 0.2));
    }
    colors.push(tmp.r, tmp.g, tmp.b);
  };

  pushVertex(0, 0);
  for (let ring = 1; ring <= ringSegs; ring++) {
    const frac = ring / ringSegs;
    for (let seg = 0; seg < radialSegs; seg++) {
      const a = (seg / radialSegs) * Math.PI * 2;
      pushVertex(Math.cos(a) * frac, Math.sin(a) * frac);
    }
  }

  for (let seg = 0; seg < radialSegs; seg++) {
    const next = (seg + 1) % radialSegs;
    indices.push(0, 1 + next, 1 + seg);
  }
  for (let ring = 1; ring < ringSegs; ring++) {
    const rowA = 1 + (ring - 1) * radialSegs;
    const rowB = 1 + ring * radialSegs;
    for (let seg = 0; seg < radialSegs; seg++) {
      const next = (seg + 1) % radialSegs;
      indices.push(rowA + seg, rowA + next, rowB + next);
      indices.push(rowA + seg, rowB + next, rowB + seg);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
}

/**
 * Pillowy overhanging snow blanket (replaces flat rectangular snow roof slabs!).
 * Subdivided mesh with soft pillow-rounded perimeter lip and wind-drifted snow billows.
 */
export function createPillowySnowRoof(
  width: number,
  depth: number,
  thickness: number,
  snowMat: THREE.MeshStandardMaterial,
  seed = 1
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(width, thickness, depth, 16, 4, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = width * 0.5;
  const hh = thickness * 0.5;
  const hd = depth * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const nx = vx / hw; // -1..1
    const nz = vz / hd; // -1..1
    const ny = vy / hh; // -1..1

    const edgeDist = Math.max(Math.abs(nx), Math.abs(nz));
    // Soft rounded pillow crown: thick & plump in center, smoothly curved downward at overhanging eaves
    const pillowProfile = Math.cos(clamp01(edgeDist) * Math.PI * 0.48);
    const wave =
      Math.sin(nx * 3.8 + seed * 1.4) * Math.cos(nz * 3.2 - seed) * thickness * 0.22 +
      Math.sin((nx + nz) * 5.2 + seed) * thickness * 0.1;

    // Gentle overhang droop along the front/back & side eaves
    const eaveDroop = smoothstep(0.72, 1.0, edgeDist) * thickness * 0.36;
    const scallopLip =
      smoothstep(0.78, 1.0, edgeDist) *
      Math.sin(nx * Math.PI * 5 + nz * Math.PI * 5 + seed) *
      0.035;

    let newY = vy * (0.45 + 0.72 * pillowProfile);
    if (ny > 0) {
      newY += pillowProfile * thickness * 0.34 + wave;
    }
    newY -= eaveDroop;

    const newX = vx + Math.sign(nx) * Math.abs(scallopLip) * 0.5;
    const newZ = vz + Math.sign(nz) * Math.abs(scallopLip) * 0.5;
    pos.setXYZ(i, newX, newY, newZ);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, snowMat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/**
 * Piped royal-icing scalloped trim along any 3D segment using TubeGeometry.
 */
export function createPipedIcingScallop(
  start: THREE.Vector3,
  end: THREE.Vector3,
  tubeRadius: number,
  scallopAmp: number,
  scallopCount: number,
  droopDir: THREE.Vector3,
  icingMat: THREE.MeshStandardMaterial
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  const steps = Math.max(18, scallopCount * 6);
  const normDroop = droopDir.clone().normalize();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const p = new THREE.Vector3().lerpVectors(start, end, u);
    // Scalloped piping arches (|sin| creates crisp baker's piping loops!)
    const scallop = Math.abs(Math.sin(u * Math.PI * scallopCount)) * scallopAmp;
    p.addScaledVector(normDroop, scallop);
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, steps, tubeRadius, 8, false),
    icingMat
  );
  mesh.castShadow = true;
  return mesh;
}

/**
 * Spiral piped royal-icing rosette swirl (for gable peaks, pier badges & doorways).
 */
export function createPipedFrostingSwirl(
  radius: number,
  icingMat: THREE.MeshStandardMaterial
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = u * Math.PI * 3.8;
    const r = radius * (1 - u * 0.88);
    const z = u * radius * 0.42;
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z));
  }
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, radius * 0.16, 7, false),
    icingMat
  );
  return mesh;
}

/**
 * Translucent glistening crystal icicle (LatheGeometry tapered rippled droplet).
 */
export function createCrystalIcicleMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xdff4ff,
    emissive: 0x3b7aa8,
    emissiveIntensity: 0.22,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.84,
  });
}

export function createCrystalIcicleRow(
  start: THREE.Vector3,
  end: THREE.Vector3,
  count: number,
  icicleMat: THREE.Material,
  seed = 1,
  baseLength = 0.28
): THREE.Group {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -1.0),
    new THREE.Vector2(0.018, -0.78),
    new THREE.Vector2(0.036, -0.55),
    new THREE.Vector2(0.034, -0.42),
    new THREE.Vector2(0.064, -0.22),
    new THREE.Vector2(0.092, -0.05),
    new THREE.Vector2(0.112, 0.0),
    new THREE.Vector2(0.001, 0.0),
  ];
  const icicleGeo = new THREE.LatheGeometry(pts, 8);
  icicleGeo.computeVertexNormals();

  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const u = count === 1 ? 0.5 : (i + 0.35) / count;
    const p = new THREE.Vector3().lerpVectors(start, end, u);
    const lenFactor = 0.55 + hash2(i * 3.1 + seed, seed * 2.7) * 0.85;
    const icicle = new THREE.Mesh(icicleGeo, icicleMat);
    icicle.position.copy(p);
    icicle.scale.set(
      baseLength * 0.72 * (0.8 + (lenFactor - 0.55) * 0.35),
      baseLength * lenFactor,
      baseLength * 0.72 * (0.8 + (lenFactor - 0.55) * 0.35)
    );
    group.add(icicle);
  }
  return group;
}

/**
 * Turned sugar-dusted LatheGeometry bell-domed gumdrop.
 */
export function createGumdrop(scale: number, colorHex: number): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.115, 0),
    new THREE.Vector2(0.122, 0.03),
    new THREE.Vector2(0.108, 0.10),
    new THREE.Vector2(0.082, 0.165),
    new THREE.Vector2(0.044, 0.205),
    new THREE.Vector2(0.001, 0.218),
  ];
  const gumdropGeo = new THREE.LatheGeometry(pts, 16);
  gumdropGeo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.12,
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.25,
  });
  const m = new THREE.Mesh(gumdropGeo, mat);
  m.scale.setScalar(scale);
  m.castShadow = true;
  return m;
}

/**
 * Swirled beveled peppermint candy medallion with piped icing collar.
 */
export function createPeppermintDisc(
  radius: number,
  thickness: number,
  peppermintMat: THREE.MeshStandardMaterial,
  icingMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, thickness, 20),
    peppermintMat
  );
  disc.rotation.x = Math.PI / 2;
  const bevelRim = new THREE.Mesh(
    new THREE.TorusGeometry(radius, thickness * 0.52, 10, 24),
    icingMat
  );
  g.add(disc, bevelRim);
  return g;
}

/**
 * Flowing twin-loop satin ribbon bow with fluttering tails (TubeGeometry).
 */
export function createSatinRibbonBow(
  scale: number,
  ribbonMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  for (const side of [-1, 1]) {
    // Sweeping curved bow loop
    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.16 * scale, 0.14 * scale, 0.05 * scale),
      new THREE.Vector3(side * 0.26 * scale, 0.05 * scale, 0.01 * scale),
      new THREE.Vector3(side * 0.15 * scale, -0.04 * scale, -0.03 * scale),
      new THREE.Vector3(0, 0, 0),
    ]);
    const loop = new THREE.Mesh(
      new THREE.TubeGeometry(loopCurve, 16, 0.036 * scale, 8, true),
      ribbonMat
    );
    loop.scale.set(1, 0.85, 0.55);
    g.add(loop);

    // Fluttering ribbon tail
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.01 * scale, 0),
      new THREE.Vector3(side * 0.09 * scale, -0.10 * scale, 0.04 * scale),
      new THREE.Vector3(side * 0.17 * scale, -0.22 * scale, 0.01 * scale),
    ]);
    const tail = new THREE.Mesh(
      new THREE.TubeGeometry(tailCurve, 10, 0.026 * scale, 6, false),
      ribbonMat
    );
    tail.scale.set(1, 1, 0.45);
    g.add(tail);
  }

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.048 * scale, 10, 8), ribbonMat);
  knot.scale.set(1.05, 0.85, 0.9);
  g.add(knot);
  return g;
}

/**
 * Sculpted wrapped holiday gift box with softly beveled edges, satin ribbon bands,
 * and a flowing TubeGeometry satin ribbon bow on top!
 */
export function createSculptedWrappedGift(
  size: [number, number, number],
  wrapHex: number,
  ribbonHex: number
): THREE.Group {
  const g = new THREE.Group();
  const [w, h, d] = size;

  const boxMat = new THREE.MeshStandardMaterial({
    color: wrapHex,
    roughness: 0.4,
    metalness: 0.08,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: ribbonHex,
    roughness: 0.22,
    metalness: 0.58,
    emissive: ribbonHex,
    emissiveIntensity: 0.14,
  });

  const body = new THREE.Mesh(createBeveledBoxGeometry(w, h, d, Math.min(w, h, d) * 0.09), boxMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Subtle overhanging gift lid seam
  const lid = new THREE.Mesh(
    createBeveledBoxGeometry(w + 0.03, Math.max(0.055, h * 0.22), d + 0.03, 0.016),
    boxMat
  );
  lid.position.y = h - Math.max(0.055, h * 0.22) * 0.42;
  lid.castShadow = true;
  g.add(lid);

  const ribW = Math.max(0.055, Math.min(w, d) * 0.18);
  const ribA = new THREE.Mesh(createBeveledBoxGeometry(w + 0.045, h + 0.03, ribW, 0.01), ribMat);
  ribA.position.y = h * 0.5 + 0.008;
  g.add(ribA);

  const ribB = new THREE.Mesh(createBeveledBoxGeometry(ribW, h + 0.03, d + 0.045, 0.01), ribMat);
  ribB.position.y = h * 0.5 + 0.008;
  g.add(ribB);

  const bow = createSatinRibbonBow(Math.min(w, d) * 1.45, ribMat);
  bow.position.set(0, h + 0.04, 0);
  bow.rotation.x = 0.12;
  g.add(bow);

  return g;
}

/**
 * Lush sculpted evergreen wreath with overlapping foliage puffs, glossy holly berries,
 * and a flowing crimson TubeGeometry velvet bow.
 */
export function createSculptedWreath(radius: number): THREE.Group {
  const g = new THREE.Group();
  const foliageA = new THREE.MeshStandardMaterial({ color: 0x154b35, roughness: 0.82 });
  const foliageB = new THREE.MeshStandardMaterial({ color: 0x1e5c42, roughness: 0.8 });

  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.28, 10, 22),
    foliageA
  );
  g.add(baseRing);

  const puffCount = 14;
  for (let i = 0; i < puffCount; i++) {
    const a = (i / puffCount) * Math.PI * 2;
    const puff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(radius * 0.27, 1),
      i % 2 === 0 ? foliageA : foliageB
    );
    puff.position.set(
      Math.cos(a) * radius,
      Math.sin(a) * radius,
      (i % 2 === 0 ? 0.08 : -0.04) * radius
    );
    puff.scale.set(1.15, 0.85, 0.78);
    puff.rotation.z = a + 0.4;
    g.add(puff);
  }

  const berryMat = new THREE.MeshPhysicalMaterial({
    color: 0xcf2536,
    roughness: 0.22,
    clearcoat: 0.8,
    emissive: 0x5c0c14,
    emissiveIntensity: 0.24,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    for (let j = -1; j <= 1; j += 2) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.13, 8, 8), berryMat);
      b.position.set(
        Math.cos(a + j * 0.08) * (radius * 0.98),
        Math.sin(a + j * 0.08) * (radius * 0.98),
        radius * 0.28
      );
      g.add(b);
    }
  }

  const bow = createSatinRibbonBow(radius * 2.1, berryMat);
  bow.position.set(0, -radius * 0.92, radius * 0.26);
  g.add(bow);

  return g;
}

/**
 * Curved LatheGeometry Victorian lantern head (blown-glass bell globe, 4 delicate brass ribs,
 * pagoda brass cupola hood, finial orb, and snow cap).
 */
export function createVictorianLanternHead(
  brassMat: THREE.MeshStandardMaterial,
  ironMat: THREE.MeshStandardMaterial,
  globeMat: THREE.MeshStandardMaterial,
  snowMat: THREE.MeshStandardMaterial,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();

  // Molded lower brass calyx
  const calyxPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.065, 0.0),
    new THREE.Vector2(0.055, 0.045),
    new THREE.Vector2(0.11, 0.095),
    new THREE.Vector2(0.095, 0.12),
  ];
  const calyx = new THREE.Mesh(new THREE.LatheGeometry(calyxPts, 12), brassMat);
  g.add(calyx);

  // Curved blown-glass bell globe
  const glassPts = [
    new THREE.Vector2(0.082, 0.10),
    new THREE.Vector2(0.125, 0.17),
    new THREE.Vector2(0.155, 0.27),
    new THREE.Vector2(0.145, 0.36),
    new THREE.Vector2(0.105, 0.41),
  ];
  const glass = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 16), globeMat);
  g.add(glass);

  // 4 delicate curved wrought-iron/brass cage ribs
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.09, 0.10, Math.sin(a) * 0.09),
      new THREE.Vector3(Math.cos(a) * 0.165, 0.26, Math.sin(a) * 0.165),
      new THREE.Vector3(Math.cos(a) * 0.12, 0.41, Math.sin(a) * 0.12),
    ]);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 8, 0.011, 5, false), ironMat);
    g.add(rib);
  }

  // Pagoda-curved brass cupola hood
  const hoodPts = [
    new THREE.Vector2(0.22, 0.39),
    new THREE.Vector2(0.15, 0.44),
    new THREE.Vector2(0.095, 0.51),
    new THREE.Vector2(0.042, 0.58),
    new THREE.Vector2(0.015, 0.63),
    new THREE.Vector2(0.032, 0.66),
    new THREE.Vector2(0.001, 0.69),
  ];
  const hood = new THREE.Mesh(new THREE.LatheGeometry(hoodPts, 14), brassMat);
  g.add(hood);

  // Little pillowy snow tuft resting on the cupola
  const snowTuft = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), snowMat);
  snowTuft.scale.set(1.18, 0.44, 1.18);
  snowTuft.position.y = 0.49;
  g.add(snowTuft);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Ornate scrolled wrought-iron wall/pier bracket (TubeGeometry S-scroll + curl).
 */
export function createScrolledIronBracket(
  ironMat: THREE.MeshStandardMaterial,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const mainArm = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.24, 0),
    new THREE.Vector3(0, 0.28, 0.16),
    new THREE.Vector3(0, 0.22, 0.34),
    new THREE.Vector3(0, 0.12, 0.44),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(mainArm, 14, 0.022, 6, false), ironMat));

  const scrollBrace = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.14, 0.01),
    new THREE.Vector3(0, -0.06, 0.14),
    new THREE.Vector3(0, 0.08, 0.18),
    new THREE.Vector3(0, 0.18, 0.27),
    new THREE.Vector3(0, 0.24, 0.22),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(scrollBrace, 14, 0.015, 6, false), ironMat));

  const wallPlate = new THREE.Mesh(createBeveledBoxGeometry(0.11, 0.46, 0.04, 0.014), ironMat);
  wallPlate.position.set(0, 0.05, 0);
  g.add(wallPlate);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Full turned Victorian cast-iron lamppost with fluted base plinth, brass filigree collar,
 * decorative scroll cross-bar, and LatheGeometry glass lantern head.
 */
export function createVictorianLamppost(
  height: number,
  ironMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  globeMat: THREE.MeshStandardMaterial,
  snowMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();

  const postPts = [
    new THREE.Vector2(0.19, 0.0),
    new THREE.Vector2(0.17, 0.08),
    new THREE.Vector2(0.13, 0.14),
    new THREE.Vector2(0.145, 0.22),
    new THREE.Vector2(0.095, 0.34),
    new THREE.Vector2(0.072, 0.46),
    new THREE.Vector2(0.064, height * 0.55),
    new THREE.Vector2(0.046, height * 0.88),
    new THREE.Vector2(0.088, height * 0.92),
    new THREE.Vector2(0.052, height * 0.96),
    new THREE.Vector2(0.068, height),
  ];
  const column = new THREE.Mesh(new THREE.LatheGeometry(postPts, 14), ironMat);
  column.castShadow = true;
  g.add(column);

  // Brass decorative collar ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 8, 16), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = height * 0.92;
  g.add(collar);

  // Scrolled ladder-rest cross-bar beneath lantern
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), ironMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = height * 0.86;
  g.add(crossbar);
  for (const s of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), brassMat);
    finial.position.set(s * 0.22, height * 0.86, 0);
    g.add(finial);
  }

  const head = createVictorianLanternHead(brassMat, ironMat, globeMat, snowMat, 1.0);
  head.position.y = height - 0.01;
  g.add(head);

  return g;
}

/**
 * True spoked steam-locomotive railway wheel (steel flange + outer tire + brass rim +
 * 8 spokes + turned hub + eccentric crankpin boss).
 */
export function createSpokedRailwayWheel(
  radius: number,
  width: number,
  spokes: number,
  brassMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  crimsonMat: THREE.MeshStandardMaterial
): THREE.Group {
  const wheel = new THREE.Group();

  // Outer steel wheel tire + inner rail flange (facing inward/centered)
  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.88, radius * 0.13, 10, 22),
    steelMat
  );
  tire.rotation.y = Math.PI / 2;
  tire.scale.set(1, 1, width / (radius * 0.26));
  wheel.add(tire);

  const rimAccent = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.77, radius * 0.065, 8, 20),
    crimsonMat
  );
  rimAccent.rotation.y = Math.PI / 2;
  wheel.add(rimAccent);

  // Turned central hub
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.24, radius * 0.26, width * 1.15, 12),
    brassMat
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  // Radial spokes
  const spokeLen = radius * 0.72;
  const spokeGeo = new THREE.CylinderGeometry(radius * 0.042, radius * 0.052, spokeLen, 6);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, brassMat);
    spoke.position.set(0, Math.cos(a) * spokeLen * 0.5, Math.sin(a) * spokeLen * 0.5);
    spoke.rotation.x = a;
    wheel.add(spoke);
  }

  // Offset brass crankpin for coupling rod
  const crankPin = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.08, radius * 0.08, width * 1.35, 8),
    brassMat
  );
  crankPin.rotation.z = Math.PI / 2;
  crankPin.position.set(0, -radius * 0.44, 0);
  wheel.add(crankPin);

  return wheel;
}

/**
 * Beaded scalloped gold tinsel garland draped spirally around the Grand Tree.
 */
export function createBeadedGoldGarland(
  points: THREE.Vector3[],
  brassMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 140, 0.022, 6, false), brassMat);
  g.add(cord);

  const beadGeo = new THREE.SphereGeometry(0.044, 8, 6);
  const beadCount = 86;
  const inst = new THREE.InstancedMesh(beadGeo, brassMat, beadCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < beadCount; i++) {
    const u = (i + 0.5) / beadCount;
    const p = curve.getPointAt(u);
    dummy.position.copy(p);
    const s = i % 3 === 0 ? 1.25 : 0.85;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  g.add(inst);
  return g;
}

/**
 * Turned spiral candy cane column (LatheGeometry profiled base/capital + striped shaft).
 */
export function createTurnedPeppermintColumn(
  height: number,
  radius: number,
  peppermintMat: THREE.MeshStandardMaterial,
  icingMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.06, height * 0.82, 16),
    peppermintMat
  );
  shaft.position.y = height * 0.5;
  shaft.castShadow = true;
  g.add(shaft);

  // Turned icing plinth base & capital
  const basePts = [
    new THREE.Vector2(radius * 1.55, 0),
    new THREE.Vector2(radius * 1.55, height * 0.05),
    new THREE.Vector2(radius * 1.25, height * 0.08),
    new THREE.Vector2(radius * 1.38, height * 0.11),
    new THREE.Vector2(radius * 1.05, height * 0.14),
  ];
  const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 14), icingMat);
  g.add(base);

  const cap = new THREE.Mesh(new THREE.LatheGeometry(basePts, 14), icingMat);
  cap.rotation.x = Math.PI;
  cap.position.y = height;
  g.add(cap);

  return g;
}

/**
 * Irregular sculpted river-stone masonry cluster (for Evergreen Lodge hearth chimney).
 */
export function createRiverStoneChimney(
  width: number,
  height: number,
  depth: number,
  snowMat: THREE.MeshStandardMaterial,
  gingerbreadDarkMat: THREE.MeshStandardMaterial,
  seed = 7
): THREE.Group {
  const g = new THREE.Group();

  // Slightly tapered mortar core
  const corePts = [
    new THREE.Vector2(Math.max(width, depth) * 0.58, 0),
    new THREE.Vector2(Math.max(width, depth) * 0.52, height * 0.45),
    new THREE.Vector2(Math.max(width, depth) * 0.44, height),
  ];
  const mortarMat = new THREE.MeshStandardMaterial({ color: 0x6f7378, roughness: 0.94 });
  const core = new THREE.Mesh(new THREE.LatheGeometry(corePts, 4), mortarMat);
  core.rotation.y = Math.PI / 4;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  // Irregular sculpted river stones embedded around all 4 faces
  const stonePalette = [0x4b5560, 0x626b73, 0x7b756c, 0x545d66, 0x877e73];
  const stoneMats = stonePalette.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, metalness: 0.04 })
  );
  const stoneGeo = new THREE.DodecahedronGeometry(0.11, 1);

  const rows = 13;
  for (let r = 0; r < rows; r++) {
    const u = (r + 0.5) / rows;
    const y = u * (height - 0.14);
    const halfSpan = (width * 0.46) * (1.06 - u * 0.22);
    const perFace = 3;
    for (let face = 0; face < 4; face++) {
      for (let j = 0; j < perFace; j++) {
        const s = ((j + 0.5 + (r % 2) * 0.22) / perFace) * 2 - 1;
        const clampedS = Math.max(-0.82, Math.min(0.82, s)) * halfSpan;
        const n = hash2(r * 7 + face * 13 + j, seed);
        const stone = new THREE.Mesh(stoneGeo, stoneMats[(r + face + j) % stoneMats.length]);
        if (face === 0) stone.position.set(clampedS, y, halfSpan);
        else if (face === 1) stone.position.set(clampedS, y, -halfSpan);
        else if (face === 2) stone.position.set(halfSpan, y, clampedS);
        else stone.position.set(-halfSpan, y, clampedS);

        stone.scale.set(
          1.15 + n * 0.45,
          0.72 + hash2(j + r, face) * 0.35,
          0.85 + n * 0.35
        );
        stone.rotation.set(n * 0.5, n * 1.4, (n - 0.5) * 0.4);
        stone.castShadow = true;
        g.add(stone);
      }
    }
  }

  // Beveled stone crown + pillowy snow cap + twin clay chimney pots!
  const crown = new THREE.Mesh(
    createBeveledBoxGeometry(width * 1.04, 0.15, depth * 1.04, 0.03),
    stoneMats[1]
  );
  crown.position.y = height + 0.04;
  g.add(crown);

  const snowCap = createPillowySnowRoof(width * 1.12, depth * 1.12, 0.14, snowMat, seed);
  snowCap.position.y = height + 0.14;
  g.add(snowCap);

  const potPts = [
    new THREE.Vector2(0.08, 0),
    new THREE.Vector2(0.072, 0.18),
    new THREE.Vector2(0.095, 0.23),
    new THREE.Vector2(0.082, 0.27),
  ];
  const potGeo = new THREE.LatheGeometry(potPts, 12);
  for (const offset of [-0.11, 0.11]) {
    const pot = new THREE.Mesh(potGeo, gingerbreadDarkMat);
    pot.position.set(0, height + 0.14, offset);
    g.add(pot);
  }

  return g;
}
