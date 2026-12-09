import * as THREE from "three";
import { CHANNELS, type RadioChannel } from "./stations-data";

export interface SculptMaterials {
  mahogany: THREE.MeshStandardMaterial;
  darkWalnut: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  darkBronze: THREE.MeshStandardMaterial;
  velvet: THREE.MeshStandardMaterial;
}

export interface RadioRig {
  group: THREE.Group;
  dialScreen: THREE.Mesh;
  knobPivot: THREE.Group;
  knobClickTargets: THREE.Object3D[];
  presetKeyMeshes: THREE.Mesh[];
  presetClickTargets: THREE.Object3D[];
  tubeFilamentMats: THREE.MeshStandardMaterial[];
}

// =============================================================================
// PROCEDURAL HIGH-CRAFT TEXTURES
// =============================================================================

export function createMahoganyTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    const base = ctx.createLinearGradient(0, 0, 512, 512);
    base.addColorStop(0, "#4f2618");
    base.addColorStop(0.45, "#36180f");
    base.addColorStop(1, "#220e08");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Rich figured walnut/mahogany grain with subtle cathedral arcs
    for (let i = 0; i < 240; i++) {
      const x = (i / 240) * 512;
      const alpha = 0.035 + (i % 7) * 0.011;
      ctx.strokeStyle =
        i % 3 === 0 ? `rgba(138, 72, 38, ${alpha})` : `rgba(12, 4, 2, ${alpha + 0.055})`;
      ctx.lineWidth = 0.9 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(
        x + Math.sin(i * 0.45) * 6,
        165,
        x - Math.cos(i * 0.37) * 6,
        345,
        x,
        512
      );
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createWovenGoldClothTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#22140b";
    ctx.fillRect(0, 0, 256, 256);

    // Fine vintage Art-Deco herringbone & gold acoustic weave
    const step = 8;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const even = ((x / step) + (y / step)) % 2 === 0;
        ctx.fillStyle = even ? "rgba(218, 174, 92, 0.34)" : "rgba(126, 86, 36, 0.22)";
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        ctx.fillStyle = "rgba(255, 224, 156, 0.24)";
        ctx.fillRect(x + 2, y + 2, 2, 2);
      }
    }
    // Subtle diamond jacquard sheen
    ctx.strokeStyle = "rgba(240, 198, 114, 0.22)";
    ctx.lineWidth = 1.2;
    for (let i = -256; i < 512; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.moveTo(i + 256, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  return tex;
}

export function createCandyCaneTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#fff9f5";
    ctx.fillRect(0, 0, 256, 256);
    // Bold crimson peppermint stripe + thin hairline companion stripe
    for (let i = -256; i < 512; i += 64) {
      ctx.strokeStyle = "#c82333";
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();

      ctx.strokeStyle = "#e04856";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(i + 20, 0);
      ctx.lineTo(i + 276, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export function createFrostGlassTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    const drawCorner = (cx: number, cy: number, sx: number, sy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 168);
      g.addColorStop(0, "rgba(226, 245, 255, 0.52)");
      g.addColorStop(0.42, "rgba(196, 228, 250, 0.14)");
      g.addColorStop(1, "rgba(196, 228, 250, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 175, 175);

      ctx.strokeStyle = "rgba(236, 248, 255, 0.44)";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      [0.24, 0.56, 0.92, 1.25].forEach((ang, idx) => {
        const len = 88 + (idx % 2) * 30;
        const ex = Math.cos(ang) * len;
        const ey = Math.sin(ang) * len;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(ex * 0.55, ey * 0.35, ex, ey);
        ctx.stroke();
        // Delicate ice-fern barbs
        for (let s = 0.35; s <= 0.8; s += 0.22) {
          const bx = ex * s;
          const by = ey * s;
          const bl = 14 * (1 - s * 0.45);
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(ang - 0.55) * bl, by + Math.sin(ang - 0.55) * bl);
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(ang + 0.55) * bl, by + Math.sin(ang + 0.55) * bl);
          ctx.stroke();
        }
      });
      ctx.restore();
    };
    drawCorner(0, 0, 1, 1);
    drawCorner(512, 0, -1, 1);
    drawCorner(0, 512, 1, -1);
    drawCorner(512, 512, -1, -1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.45, "rgba(235, 246, 255, 0.72)");
    g.addColorStop(1, "rgba(235, 246, 255, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =============================================================================
// 1. SCULPTED VICTORIAN EMERALD PULLMAN TABLE LAMP
// =============================================================================

export function buildPullmanLamp(brassMat: THREE.MeshStandardMaterial): THREE.Group {
  const lamp = new THREE.Group();

  // Lathe-turned Victorian brass pedestal: stepped weighted base -> cove -> urn belly -> tapered column -> neck rings
  const stemProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.145, 0.018),
    new THREE.Vector2(0.132, 0.028),
    new THREE.Vector2(0.118, 0.036),
    new THREE.Vector2(0.102, 0.055),
    new THREE.Vector2(0.068, 0.072),
    new THREE.Vector2(0.052, 0.088),
    new THREE.Vector2(0.064, 0.11), // lower collar bead
    new THREE.Vector2(0.044, 0.125),
    new THREE.Vector2(0.072, 0.178), // Victorian urn baluster belly
    new THREE.Vector2(0.066, 0.228),
    new THREE.Vector2(0.034, 0.268),
    new THREE.Vector2(0.046, 0.282), // mid brass ring
    new THREE.Vector2(0.026, 0.296),
    new THREE.Vector2(0.022, 0.395), // slender upper column
    new THREE.Vector2(0.038, 0.41),  // socket cup flare
    new THREE.Vector2(0.034, 0.445),
    new THREE.Vector2(0.015, 0.455),
  ];
  const pedestal = new THREE.Mesh(new THREE.LatheGeometry(stemProfile, 36), brassMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  lamp.add(pedestal);

  // Subtle decorative brass bead torus around base rim
  const baseBead = new THREE.Mesh(new THREE.TorusGeometry(0.134, 0.008, 10, 32), brassMat);
  baseBead.rotation.x = Math.PI / 2;
  baseBead.position.y = 0.026;
  lamp.add(baseBead);

  // Sculpted Curved Scalloped/Fluted Emerald Cased-Glass Tulip Shade
  // Ordered bottom-to-top (increasing Y) so LatheGeometry produces outward-facing normals
  const shadeProfile = [
    new THREE.Vector2(0.234, 0.388), // scalloped tulip bell rim
    new THREE.Vector2(0.228, 0.402),
    new THREE.Vector2(0.208, 0.442),
    new THREE.Vector2(0.175, 0.495),
    new THREE.Vector2(0.128, 0.548),
    new THREE.Vector2(0.078, 0.58),
    new THREE.Vector2(0.052, 0.585), // top crown aperture
  ];
  const shadeGeo = new THREE.LatheGeometry(shadeProfile, 48);
  // Sculpt 16 delicate Victorian fluted ribs & softly scalloped bottom rim into the emerald glass
  const sPos = shadeGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const z = sPos.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    if (r > 0.06) {
      const t = THREE.MathUtils.clamp((0.58 - y) / 0.195, 0, 1);
      const flute = Math.cos(ang * 16) * 0.0068 * Math.sin(t * Math.PI * 0.85);
      const scale = (r + flute) / r;
      const scallopY = t > 0.88 ? Math.cos(ang * 16) * 0.0075 * ((t - 0.88) / 0.12) : 0;
      sPos.setXYZ(i, x * scale, y + scallopY, z * scale);
    }
  }
  shadeGeo.computeVertexNormals();

  const emeraldGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b7048,
    emissive: 0x0b5c3a,
    emissiveIntensity: 0.62,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    side: THREE.FrontSide,
  });
  const outerShade = new THREE.Mesh(shadeGeo, emeraldGlassMat);
  outerShade.castShadow = true;
  lamp.add(outerShade);

  // Warm cream cased-glass interior lining visible from underneath, reflecting warm tungsten glow
  const innerShadeGeo = shadeGeo.clone();
  innerShadeGeo.scale(0.955, 0.985, 0.955);
  const innerLinerMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xffb24c,
    emissiveIntensity: 0.92,
    roughness: 0.28,
    side: THREE.BackSide,
  });
  const innerShade = new THREE.Mesh(innerShadeGeo, innerLinerMat);
  innerShade.position.y = 0.006;
  lamp.add(innerShade);

  // Brass crown cap & lathe-turned Victorian finial spire on top of the shade
  const finialProfile = [
    new THREE.Vector2(0.058, 0.582),
    new THREE.Vector2(0.052, 0.598),
    new THREE.Vector2(0.032, 0.612),
    new THREE.Vector2(0.016, 0.625),
    new THREE.Vector2(0.024, 0.642),
    new THREE.Vector2(0.009, 0.665),
    new THREE.Vector2(0.0, 0.682),
  ];
  const finial = new THREE.Mesh(new THREE.LatheGeometry(finialProfile, 24), brassMat);
  lamp.add(finial);

  // Warm glowing frosted pearl bulb peeking softly under the shade
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 18, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffb854,
      emissiveIntensity: 2.35,
      roughness: 0.2,
    })
  );
  bulb.position.y = 0.425;
  lamp.add(bulb);

  // Delicate beaded brass pull-chain with teardrop acorn tassel
  for (let i = 0; i < 6; i++) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), brassMat);
    bead.position.set(0.052, 0.415 - i * 0.016, 0.032);
    lamp.add(bead);
  }
  const tasselProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.011, 0.014),
    new THREE.Vector2(0.009, 0.028),
    new THREE.Vector2(0.004, 0.036),
    new THREE.Vector2(0.0, 0.04),
  ];
  const tassel = new THREE.Mesh(new THREE.LatheGeometry(tasselProfile, 14), brassMat);
  tassel.position.set(0.052, 0.292, 0.032);
  lamp.add(tassel);

  return lamp;
}

// =============================================================================
// 2. SCULPTED ART-DECO VACUUM-TUBE SHORTWAVE RECEIVER (DROID ELECTRIC 12-R)
// =============================================================================

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function buildSculptedVacuumTube(
  brassMat: THREE.MeshStandardMaterial,
  darkBronzeMat: THREE.MeshStandardMaterial,
  tubeGlassMat: THREE.MeshPhysicalMaterial,
  getterMat: THREE.MeshStandardMaterial,
  anodeMat: THREE.MeshStandardMaterial,
  micaMat: THREE.MeshStandardMaterial,
  filMat: THREE.MeshStandardMaterial
): THREE.Group {
  const tube = new THREE.Group();

  // Lathe-turned octal bakelite & ribbed brass socket base
  const baseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.046, 0.0),
    new THREE.Vector2(0.048, 0.008),
    new THREE.Vector2(0.045, 0.012),
    new THREE.Vector2(0.045, 0.034),
    new THREE.Vector2(0.048, 0.039),
    new THREE.Vector2(0.042, 0.044),
  ];
  const base = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 24), darkBronzeMat);
  tube.add(base);

  const brassCollar = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.0045, 10, 24), brassMat);
  brassCollar.rotation.x = Math.PI / 2;
  brassCollar.position.y = 0.039;
  tube.add(brassCollar);

  // Twin dark stamped-mica horizontal spacer wafers inside the tube
  for (const my of [0.062, 0.132]) {
    const mica = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.0035, 14), micaMat);
    mica.position.y = my;
    tube.add(mica);
  }

  // Twin vertical metal support rods + cylindrical slotted dark anode plate
  for (const rx of [-0.021, 0.021]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.088, 6), anodeMat);
    rod.position.set(rx, 0.095, 0);
    tube.add(rod);
  }
  const anodePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.019, 0.066, 12, 1, true, 0.35, Math.PI * 1.55),
    anodeMat
  );
  anodePlate.position.y = 0.097;
  anodePlate.rotation.y = Math.PI * 0.72; // open side faces forward so glowing helix shines out!
  tube.add(anodePlate);

  // True 3D Helical Glowing Tungsten Heater Coil (TubeGeometry spiral)
  const helixPts: THREE.Vector3[] = [];
  const turns = 6.5;
  const steps = 46;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const ang = u * turns * Math.PI * 2;
    const rad = 0.0075 + Math.sin(u * Math.PI) * 0.0022;
    helixPts.push(new THREE.Vector3(Math.cos(ang) * rad, 0.064 + u * 0.072, Math.sin(ang) * rad));
  }
  const helixGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 52, 0.0024, 6, false);
  const helix = new THREE.Mesh(helixGeo, filMat);
  tube.add(helix);

  // Glowing top cathode tip bead
  const tipBead = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 10), filMat);
  tipBead.position.y = 0.14;
  tube.add(tipBead);

  // Authentic ST-Bottle Shouldered Blown-Glass Envelope with Evacuation Pip Tip (LatheGeometry)
  const glassProfile = [
    new THREE.Vector2(0.041, 0.041),
    new THREE.Vector2(0.044, 0.062),
    new THREE.Vector2(0.045, 0.115), // gentle lower bulb shoulder
    new THREE.Vector2(0.041, 0.145),
    new THREE.Vector2(0.036, 0.172), // tapered upper neck
    new THREE.Vector2(0.032, 0.194),
    new THREE.Vector2(0.022, 0.212),
    new THREE.Vector2(0.009, 0.222),
    new THREE.Vector2(0.0035, 0.232), // authentic blown-glass evacuation pip!
    new THREE.Vector2(0.0, 0.236),
  ];
  const glassBottle = new THREE.Mesh(new THREE.LatheGeometry(glassProfile, 28), tubeGlassMat);
  tube.add(glassBottle);

  // Silvery-chrome barium getter flash dome inside the top glass crown
  const getterProfile = [
    new THREE.Vector2(0.032, 0.188),
    new THREE.Vector2(0.024, 0.206),
    new THREE.Vector2(0.011, 0.218),
    new THREE.Vector2(0.0, 0.224),
  ];
  const getter = new THREE.Mesh(new THREE.LatheGeometry(getterProfile, 20), getterMat);
  tube.add(getter);

  return tube;
}

export function buildVacuumTubeRadio(
  mats: SculptMaterials,
  dialTex: THREE.CanvasTexture,
  clothTex: THREE.CanvasTexture
): RadioRig {
  const radioGroup = new THREE.Group();

  // 1. Beveled, Routed-Edge Walnut/Mahogany Art-Deco Cabinet (ExtrudeGeometry)
  const cabinetShape = createRoundedRectShape(1.14, 0.42, 0.048);
  const cabinetGeo = new THREE.ExtrudeGeometry(cabinetShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 5,
  });
  cabinetGeo.center();
  const cabinet = new THREE.Mesh(cabinetGeo, mats.mahogany);
  cabinet.position.y = 0.245;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  radioGroup.add(cabinet);

  // Stepped routed mahogany base plinth skirt
  const plinthShape = createRoundedRectShape(1.2, 0.42, 0.032);
  const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  plinthGeo.rotateX(Math.PI / 2);
  plinthGeo.center();
  const plinth = new THREE.Mesh(plinthGeo, mats.darkWalnut);
  plinth.position.y = 0.038;
  radioGroup.add(plinth);

  // 4 Lathe-turned brass-ferruled carved bun feet
  const footProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.024, 0.0),
    new THREE.Vector2(0.038, 0.012),
    new THREE.Vector2(0.041, 0.024),
    new THREE.Vector2(0.028, 0.034),
  ];
  const footGeo = new THREE.LatheGeometry(footProfile, 20);
  for (const fx of [-0.49, 0.49]) {
    for (const fz of [-0.14, 0.14]) {
      const foot = new THREE.Mesh(footGeo, mats.brass);
      foot.position.set(fx, 0.0, fz);
      radioGroup.add(foot);
    }
  }

  // Ornamental Art-Deco brass corner escutcheons & pinstripe molding on cabinet front
  const frontFaceShape = createRoundedRectShape(1.08, 0.365, 0.032);
  const frontFaceGeo = new THREE.ExtrudeGeometry(frontFaceShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 3,
  });
  frontFaceGeo.center();
  const frontFace = new THREE.Mesh(frontFaceGeo, mats.darkWalnut);
  frontFace.position.set(0, 0.245, 0.194);
  radioGroup.add(frontFace);

  // Sculpted brass bezel border framing the entire front faceplate
  const outerBezelShape = createRoundedRectShape(1.11, 0.39, 0.036);
  outerBezelShape.holes.push(createRoundedRectShape(1.06, 0.345, 0.024));
  const outerBezelGeo = new THREE.ExtrudeGeometry(outerBezelShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  outerBezelGeo.center();
  const outerBezel = new THREE.Mesh(outerBezelGeo, mats.brass);
  outerBezel.position.set(0, 0.245, 0.212);
  radioGroup.add(outerBezel);

  // 2. Recessed Beveled Brass Dial Escutcheon + Live Backlit Dial + Subtle Protective Glass
  const dialFrameShape = createRoundedRectShape(0.71, 0.28, 0.018);
  dialFrameShape.holes.push(createRoundedRectShape(0.668, 0.242, 0.01));
  const dialFrameGeo = new THREE.ExtrudeGeometry(dialFrameShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 3,
  });
  dialFrameGeo.center();
  const dialBezel = new THREE.Mesh(dialFrameGeo, mats.brass);
  dialBezel.position.set(-0.17, 0.268, 0.218);
  radioGroup.add(dialBezel);

  const dialScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.672, 0.246),
    new THREE.MeshStandardMaterial({
      map: dialTex,
      emissive: 0xffd28a,
      emissiveMap: dialTex,
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.04,
    })
  );
  dialScreen.position.set(-0.17, 0.268, 0.216);
  radioGroup.add(dialScreen);

  // Subtle protective glass cover catching gentle table-lamp specular glint without dimming dial
  const coverGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.668, 0.242),
    new THREE.MeshPhysicalMaterial({
      color: 0xfff8eb,
      transparent: true,
      opacity: 0.06,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
    })
  );
  coverGlass.position.set(-0.17, 0.268, 0.226);
  radioGroup.add(coverGlass);

  // 3. Woven-Gold Acoustic Cloth & Beveled Art-Deco Fretwork Speaker Grille
  const speakerCloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.305, 0.148),
    new THREE.MeshStandardMaterial({
      map: clothTex,
      roughness: 0.82,
      metalness: 0.25,
    })
  );
  speakerCloth.position.set(0.365, 0.315, 0.215);
  radioGroup.add(speakerCloth);

  // Beveled wooden/brass speaker surround frame
  const spFrameShape = createRoundedRectShape(0.325, 0.166, 0.016);
  spFrameShape.holes.push(createRoundedRectShape(0.295, 0.136, 0.01));
  const spFrameGeo = new THREE.ExtrudeGeometry(spFrameShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  spFrameGeo.center();
  const spFrame = new THREE.Mesh(spFrameGeo, mats.brass);
  spFrame.position.set(0.365, 0.315, 0.218);
  radioGroup.add(spFrame);

  // Finely beveled horizontal mahogany & brass fretwork louvers
  for (let b = 0; b < 4; b++) {
    const y = 0.268 + b * 0.031;
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.295, 0.009, 0.012), mats.mahogany);
    louver.position.set(0.365, y, 0.221);
    radioGroup.add(louver);
    const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.295, 0.0035, 0.014), mats.brass);
    goldEdge.position.set(0.365, y + 0.004, 0.223);
    radioGroup.add(goldEdge);
  }
  // Central vertical Art-Deco fret rib
  const centerRib = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.14, 0.015), mats.brass);
  centerRib.position.set(0.365, 0.315, 0.223);
  radioGroup.add(centerRib);

  // 4. Machined Knurled LatheGeometry Brass Rotary Tuning Knob + Indicator Skirt
  const knobPivot = new THREE.Group();
  knobPivot.position.set(0.365, 0.155, 0.216);
  radioGroup.add(knobPivot);

  const knobClickTargets: THREE.Object3D[] = [];
  const registerKnob = (m: THREE.Mesh) => {
    m.userData = { kind: "knob" };
    knobClickTargets.push(m);
    knobPivot.add(m);
  };

  // Fixed beveled brass skirt escutcheon ring behind knob
  const skirtProfile = [
    new THREE.Vector2(0.058, 0.0),
    new THREE.Vector2(0.088, 0.0),
    new THREE.Vector2(0.082, 0.012),
    new THREE.Vector2(0.06, 0.016),
  ];
  const skirtGeo = new THREE.LatheGeometry(skirtProfile, 32);
  skirtGeo.rotateX(Math.PI / 2);
  const skirt = new THREE.Mesh(skirtGeo, mats.darkBronze);
  skirt.position.set(0.365, 0.155, 0.211);
  radioGroup.add(skirt);

  // Lathe-turned waisted brass tuning drum with 24 machined knurling flutes
  const knobProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.066, 0.0),
    new THREE.Vector2(0.068, 0.012),
    new THREE.Vector2(0.059, 0.022), // ergonomic finger waist
    new THREE.Vector2(0.064, 0.044),
    new THREE.Vector2(0.056, 0.055),
    new THREE.Vector2(0.045, 0.058),
    new THREE.Vector2(0.0, 0.058),
  ];
  const knobGeo = new THREE.LatheGeometry(knobProfile, 48);
  const kPos = knobGeo.attributes.position;
  for (let i = 0; i < kPos.count; i++) {
    const x = kPos.getX(i);
    const y = kPos.getY(i);
    const z = kPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05 && y > 0.014 && y < 0.05) {
      const ang = Math.atan2(z, x);
      const knurl = Math.cos(ang * 24) * 0.0028;
      const sc = (r + knurl) / r;
      kPos.setXYZ(i, x * sc, y, z * sc);
    }
  }
  knobGeo.computeVertexNormals();
  knobGeo.rotateX(Math.PI / 2);
  registerKnob(new THREE.Mesh(knobGeo, mats.brass));

  // Recessed walnut center medallion + glowing amber pointer bar
  const knobCap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.012, 24), mats.darkWalnut);
  knobCap.rotation.x = Math.PI / 2;
  knobCap.position.z = 0.055;
  registerKnob(knobCap);

  const knobPointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.032, 0.012),
    new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: 0xffb347,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  knobPointer.position.set(0, 0.02, 0.062);
  registerKnob(knobPointer);

  // 5. Five Sculpted Beveled Piano-Key Brass Station Presets
  const keySlot = new THREE.Mesh(new THREE.BoxGeometry(0.69, 0.052, 0.016), mats.darkBronze);
  keySlot.position.set(-0.17, 0.095, 0.21);
  radioGroup.add(keySlot);

  const keyShape = createRoundedRectShape(0.112, 0.036, 0.007);
  const keyGeo = new THREE.ExtrudeGeometry(keyShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 3,
  });
  keyGeo.center();

  const presetKeyMeshes: THREE.Mesh[] = [];
  const presetClickTargets: THREE.Object3D[] = [];
  CHANNELS.forEach((ch, idx) => {
    const btn = new THREE.Mesh(keyGeo, mats.brass);
    btn.position.set(-0.44 + idx * 0.135, 0.095, 0.228);
    btn.userData = { kind: "preset", index: idx, label: `${ch.freqLabel} MHz ${ch.name}` };
    radioGroup.add(btn);
    presetKeyMeshes.push(btn);
    presetClickTargets.push(btn);
  });

  // 6. Three Intricate Multi-Part LatheGeometry Blown-Glass Vacuum Tubes on Recessed Brass Gallery
  const tubeGallery = new THREE.Group();
  tubeGallery.position.set(-0.18, 0.474, 0.01);
  radioGroup.add(tubeGallery);

  const deckShape = createRoundedRectShape(0.58, 0.21, 0.024);
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
  });
  deckGeo.rotateX(Math.PI / 2);
  deckGeo.center();
  const galleryDeck = new THREE.Mesh(deckGeo, mats.darkBronze);
  tubeGallery.add(galleryDeck);

  // Turned brass guard-rail stanchions & slender horizontal guard bars
  const stanchionProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.011, 0.0),
    new THREE.Vector2(0.008, 0.016),
    new THREE.Vector2(0.005, 0.145),
    new THREE.Vector2(0.009, 0.156),
    new THREE.Vector2(0.0, 0.165),
  ];
  const stanchionGeo = new THREE.LatheGeometry(stanchionProfile, 12);
  for (const rz of [-0.085, 0.085]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.54, 10), mats.brass);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 0.135, rz);
    tubeGallery.add(rail);
    for (const rx of [-0.265, 0.265]) {
      const post = new THREE.Mesh(stanchionGeo, mats.brass);
      post.position.set(rx, 0.008, rz);
      tubeGallery.add(post);
    }
  }

  const tubeFilamentMats: THREE.MeshStandardMaterial[] = [];
  const tubeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf2f8,
    transparent: true,
    opacity: 0.26,
    roughness: 0.04,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    depthWrite: false,
  });
  const getterMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b0,
    metalness: 0.92,
    roughness: 0.16,
    transparent: true,
    opacity: 0.58,
  });
  const anodeMat = new THREE.MeshStandardMaterial({
    color: 0x2a2624,
    metalness: 0.82,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });
  const micaMat = new THREE.MeshStandardMaterial({
    color: 0x3b352d,
    roughness: 0.6,
    metalness: 0.2,
  });

  [-0.175, 0, 0.175].forEach((tx, idx) => {
    const filMat = new THREE.MeshStandardMaterial({
      color: 0xffbc5e,
      emissive: 0xe86c16,
      emissiveIntensity: 1.75,
      roughness: 0.14,
    });
    tubeFilamentMats.push(filMat);

    const tube = buildSculptedVacuumTube(
      mats.brass,
      mats.darkBronze,
      tubeGlassMat,
      getterMat,
      anodeMat,
      micaMat,
      filMat
    );
    tube.position.set(tx, 0.01, 0);
    tube.scale.setScalar(idx === 1 ? 1.1 : 0.96);
    tubeGallery.add(tube);
  });

  return {
    group: radioGroup,
    dialScreen,
    knobPivot,
    knobClickTargets,
    presetKeyMeshes,
    presetClickTargets,
    tubeFilamentMats,
  };
}

// =============================================================================
// 3. SCULPTED CERAMIC COCOA MUG, CURVED SAUCER, MARSHMALLOWS & GLOSSY CANDY CANE
// =============================================================================

export function buildCocoaSet(
  brassMat: THREE.MeshStandardMaterial,
  candyTex: THREE.CanvasTexture
): THREE.Group {
  const cocoa = new THREE.Group();

  // Curved Porcelain Saucer with shallow foot ring & gently swept lip (LatheGeometry)
  const porcelainMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7efe0,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const saucerProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.075, 0.0),
    new THREE.Vector2(0.082, 0.008),
    new THREE.Vector2(0.118, 0.016),
    new THREE.Vector2(0.148, 0.032),
    new THREE.Vector2(0.156, 0.036),
    new THREE.Vector2(0.152, 0.041),
    new THREE.Vector2(0.115, 0.023),
    new THREE.Vector2(0.068, 0.014),
    new THREE.Vector2(0.0, 0.014),
  ];
  const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 36), porcelainMat);
  saucer.receiveShadow = true;
  saucer.castShadow = true;
  cocoa.add(saucer);

  // Hand-painted gold hairline rim pinstripe on saucer
  const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.151, 0.0022, 8, 40), brassMat);
  goldRim.rotation.x = Math.PI / 2;
  goldRim.position.y = 0.038;
  cocoa.add(goldRim);

  // Curved Tapered Cranberry Ceramic Mug with rolled glazed drinking lip (LatheGeometry)
  const mugMat = new THREE.MeshPhysicalMaterial({
    color: 0x9e1f30,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });
  const mugProfile = [
    new THREE.Vector2(0.0, 0.014),
    new THREE.Vector2(0.064, 0.014),
    new THREE.Vector2(0.068, 0.028),
    new THREE.Vector2(0.082, 0.075), // gentle cozy ceramic belly
    new THREE.Vector2(0.088, 0.135),
    new THREE.Vector2(0.092, 0.172),
    new THREE.Vector2(0.095, 0.184), // rolled lip exterior
    new THREE.Vector2(0.088, 0.192), // rolled lip crown
    new THREE.Vector2(0.08, 0.184),  // rolled lip interior
    new THREE.Vector2(0.076, 0.15),
  ];
  const mug = new THREE.Mesh(new THREE.LatheGeometry(mugProfile, 36), mugMat);
  mug.castShadow = true;
  mug.receiveShadow = true;
  cocoa.add(mug);

  // Cream glaze interior rim band
  const mugGoldLine = new THREE.Mesh(new THREE.TorusGeometry(0.091, 0.002, 8, 32), brassMat);
  mugGoldLine.rotation.x = Math.PI / 2;
  mugGoldLine.position.y = 0.184;
  cocoa.add(mugGoldLine);

  // Smooth Ergonomic Curved TubeGeometry Ceramic Handle
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.158, 0),
    new THREE.Vector3(0.132, 0.152, 0),
    new THREE.Vector3(0.144, 0.105, 0),
    new THREE.Vector3(0.122, 0.062, 0),
    new THREE.Vector3(0.072, 0.056, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 24, 0.0125, 12, false), mugMat);
  handle.castShadow = true;
  cocoa.add(handle);

  // Rich Glossy Hot Chocolate Surface
  const cocoaLiquid = new THREE.Mesh(
    new THREE.CircleGeometry(0.079, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0x381b0f,
      roughness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    })
  );
  cocoaLiquid.rotation.x = -Math.PI / 2;
  cocoaLiquid.position.y = 0.172;
  cocoa.add(cocoaLiquid);

  // Organic Pillowy Toasted Marshmallows (soft rounded LatheGeometry cushions)
  const mallowProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.013, 0.001),
    new THREE.Vector2(0.018, 0.006),
    new THREE.Vector2(0.019, 0.014),
    new THREE.Vector2(0.017, 0.021),
    new THREE.Vector2(0.012, 0.024),
    new THREE.Vector2(0.0, 0.025),
  ];
  const mallowGeo = new THREE.LatheGeometry(mallowProfile, 16);
  const mallowMat = new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.72 });
  const mallowSpots: Array<[number, number, number, number]> = [
    [-0.026, 0.016, 0.18, 0.2],
    [0.024, -0.018, -0.22, 0.14],
    [0.008, 0.03, 0.12, -0.24],
    [-0.012, -0.026, -0.15, -0.1],
  ];
  for (const [mx, mz, rx, rz] of mallowSpots) {
    const m = new THREE.Mesh(mallowGeo, mallowMat);
    m.position.set(mx, 0.165, mz);
    m.rotation.set(rx, mx * 20, rz);
    cocoa.add(m);
  }

  // Smooth Glossy Continuous Curved Peppermint Candy Cane (TubeGeometry along J-hook spline)
  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.004, 0.145, -0.006),
    new THREE.Vector3(-0.024, 0.215, -0.012),
    new THREE.Vector3(-0.044, 0.278, -0.016),
    new THREE.Vector3(-0.062, 0.305, -0.016),
    new THREE.Vector3(-0.088, 0.302, -0.016),
    new THREE.Vector3(-0.098, 0.278, -0.016),
    new THREE.Vector3(-0.092, 0.256, -0.016),
  ]);
  const caneMat = new THREE.MeshPhysicalMaterial({
    map: candyTex,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const cane = new THREE.Mesh(new THREE.TubeGeometry(caneCurve, 44, 0.0105, 14, false), caneMat);
  cane.castShadow = true;
  cocoa.add(cane);

  // Rounded sugar-glaze cap on the tip of the candy cane hook
  const caneTip = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 10), caneMat);
  caneTip.position.set(-0.092, 0.256, -0.016);
  cocoa.add(caneTip);

  return cocoa;
}

// =============================================================================
// 4. REFINED PULLMAN ARCHITECTURE (SCONCES, VELVET CURTAINS, PINECONES & BOWS)
// =============================================================================

export function buildArtDecoSconce(brassMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();

  // Beveled octagonal Art-Deco brass wall backplate
  const plateShape = createRoundedRectShape(0.11, 0.26, 0.022);
  const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  plateGeo.center();
  g.add(new THREE.Mesh(plateGeo, brassMat));

  // Curved swan-neck brass arm (TubeGeometry)
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0.01),
    new THREE.Vector3(0, -0.065, 0.075),
    new THREE.Vector3(0, -0.02, 0.115),
    new THREE.Vector3(0, 0.025, 0.115),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 18, 0.009, 10, false), brassMat));

  // Scalloped brass socket bobeche cup
  const cupProfile = [
    new THREE.Vector2(0.014, 0.02),
    new THREE.Vector2(0.044, 0.035),
    new THREE.Vector2(0.048, 0.048),
    new THREE.Vector2(0.036, 0.052),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 20), brassMat);
  cup.position.set(0, 0.0, 0.115);
  g.add(cup);

  // Fluted Frosted-Glass Tulip Sconce Shade (LatheGeometry with 12 ribs)
  const globeProfile = [
    new THREE.Vector2(0.034, 0.045),
    new THREE.Vector2(0.052, 0.095),
    new THREE.Vector2(0.064, 0.155),
    new THREE.Vector2(0.074, 0.205),
    new THREE.Vector2(0.07, 0.215),
  ];
  const globeGeo = new THREE.LatheGeometry(globeProfile, 36);
  const gp = globeGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i);
    const y = gp.getY(i);
    const z = gp.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    if (r > 0.03) {
      const flute = Math.cos(ang * 12) * 0.004;
      const sc = (r + flute) / r;
      gp.setXYZ(i, x * sc, y, z * sc);
    }
  }
  globeGeo.computeVertexNormals();
  const globe = new THREE.Mesh(
    globeGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffefd0,
      emissive: 0xffab44,
      emissiveIntensity: 1.55,
      roughness: 0.24,
      side: THREE.DoubleSide,
    })
  );
  globe.position.set(0, 0.0, 0.115);
  g.add(globe);

  return g;
}

export function buildVelvetCurtain(
  side: -1 | 1,
  velvetMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial
): THREE.Group {
  const curtain = new THREE.Group();

  // Pleated velvet drape plane displaced with deep cloth folds and cinched waist tieback
  const geo = new THREE.PlaneGeometry(0.46, 1.56, 20, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + 0.23) / 0.46; // 0..1 across curtain width
    const v = (pos.getY(i) + 0.78) / 1.56; // 0 bottom .. 1 top

    // Cinched waist at v = 0.42 pulling gracefully toward the outer pilaster
    const pinch = Math.exp(-Math.pow((v - 0.42) / 0.22, 2));
    const pullDir = side; // pull outward toward edge of window
    const widthScale = 1.0 - pinch * 0.46;
    const baseX = (u - 0.5) * 0.46 * widthScale + pullDir * pinch * 0.11;
    const pleatZ = Math.sin(u * Math.PI * 7) * (0.034 - pinch * 0.012) + 0.03;
    pos.setXYZ(i, baseX, pos.getY(i), pleatZ);
  }
  geo.computeVertexNormals();

  const drapeMat = velvetMat.clone();
  drapeMat.side = THREE.DoubleSide;
  const drape = new THREE.Mesh(geo, drapeMat);
  curtain.add(drape);

  // Brass tieback ring & braided gold tassel cinching the curtain waist
  const tieRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.012, 10, 24, Math.PI * 1.15), brassMat);
  tieRing.rotation.x = Math.PI / 2;
  tieRing.rotation.z = side === -1 ? -0.35 : Math.PI + 0.35;
  tieRing.position.set(side * 0.11, -0.12, 0.03);
  curtain.add(tieRing);

  return curtain;
}

export function buildPinecone(): THREE.Group {
  const g = new THREE.Group();
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.88 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x8a5b38, roughness: 0.75 });
  const layers = [
    { y: 0.0, r: 0.026, h: 0.028 },
    { y: -0.02, r: 0.034, h: 0.03 },
    { y: -0.042, r: 0.03, h: 0.03 },
    { y: -0.062, r: 0.019, h: 0.026 },
  ];
  layers.forEach((l, idx) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(l.r, l.h, 7), idx % 2 === 0 ? coneMat : tipMat);
    m.rotation.x = Math.PI;
    m.rotation.y = idx * 0.5;
    m.position.y = l.y;
    g.add(m);
  });
  return g;
}

export function buildVelvetBow(velvetMat: THREE.MeshStandardMaterial): THREE.Group {
  const bow = new THREE.Group();
  for (const dir of [-1, 1]) {
    // Soft ribbon loop
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.022, 10, 20), velvetMat);
    loop.position.set(dir * 0.072, 0.01, 0);
    loop.scale.set(1.25, 0.78, 0.55);
    loop.rotation.z = dir * 0.22;
    bow.add(loop);

    // Flowing ribbon tail
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 0.015, -0.01, 0.01),
      new THREE.Vector3(dir * 0.055, -0.095, 0.025),
      new THREE.Vector3(dir * 0.095, -0.185, 0.01),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.016, 6, false), velvetMat);
    tail.scale.z = 0.35;
    bow.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), velvetMat);
  knot.position.z = 0.012;
  bow.add(knot);
  return bow;
}

// =============================================================================
// 5. ORGANIC ALPINE MOUNTAIN RIDGES & RUFFLED SNOW-LADEN EVERGREEN PINES
// =============================================================================

export function buildAlpineMountainRange(
  tileWidth: number,
  depthZ: number,
  maxHeight: number,
  seedOffset: number,
  baseColorHex: string
): THREE.Group {
  const group = new THREE.Group();
  const baseCol = new THREE.Color(baseColorHex);
  const snowCol = new THREE.Color("#e8f2fa");
  const shadowRock = baseCol.clone().multiplyScalar(0.62);

  // Build 1 seamless repeating alpine ridge mesh (cloned across 3 tiles for parallax)
  const segX = 88;
  const segZ = 14;
  const geo = new THREE.PlaneGeometry(tileWidth, 10.5, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const u = (x + tileWidth / 2) / tileWidth; // 0..1 (periodic!)
    const v = (z + 5.25) / 10.5; // 0 back .. 1 front

    // Ridge envelope tapers smoothly down at front & back edges
    const ridgeEnv = Math.sin(v * Math.PI);
    const a = u * Math.PI * 2;

    // Multi-octave periodic alpine ridge silhouette (zero sharp geometric pyramids!)
    const h1 = 0.5 + 0.5 * Math.sin(a * 3.0 + seedOffset);
    const h2 = 0.5 + 0.5 * Math.cos(a * 5.0 - seedOffset * 1.3 + v * 2.1);
    const h3 = 0.5 + 0.5 * Math.sin(a * 11.0 + seedOffset * 0.7 - v * 3.8);
    const crag = Math.sin(a * 19.0 + v * 7.2) * 0.08;

    const ridge = Math.pow(h1 * 0.56 + h2 * 0.3 + h3 * 0.14, 1.35) + crag;
    const elev = Math.max(0, ridge * ridgeEnv * maxHeight);
    pos.setY(i, elev - 0.65);

    // Painterly vertex color: deep alpine slate cliffs blending organically into snowy ridges & drifts
    const snowMask = THREE.MathUtils.smoothstep(
      elev / maxHeight + Math.sin(a * 9.0 + v * 4.0) * 0.08,
      0.34,
      0.72
    );
    const valleySnow = THREE.MathUtils.smoothstep(0.22, 0.02, elev / maxHeight) * 0.55;
    const totalSnow = Math.min(1, snowMask + valleySnow);

    tmpCol.copy(shadowRock).lerp(baseCol, ridgeEnv);
    tmpCol.lerp(snowCol, totalSnow);
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: false,
  });

  for (let copy = -1; copy <= 1; copy++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(copy * tileWidth, 0, depthZ);
    group.add(m);
  }
  return group;
}

export function buildRuffledSnowPine(scale: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x26160f, roughness: 0.94 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x0d362b, roughness: 0.84 });
  const deepPineMat = new THREE.MeshStandardMaterial({ color: 0x092820, roughness: 0.88 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xeaf3fb, roughness: 0.65 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 0.82, 10), trunkMat);
  trunk.position.y = 0.41;
  g.add(trunk);

  // Build 6 ruffled, drooping asymmetrical evergreen bough tiers with soft curved snow pillows
  const tiers = [
    { y: 0.92, r: 1.02, h: 0.95, lobes: 7 },
    { y: 1.38, r: 0.88, h: 0.88, lobes: 7 },
    { y: 1.82, r: 0.72, h: 0.82, lobes: 6 },
    { y: 2.22, r: 0.56, h: 0.74, lobes: 6 },
    { y: 2.58, r: 0.4, h: 0.66, lobes: 5 },
    { y: 2.9, r: 0.24, h: 0.56, lobes: 5 },
  ];

  tiers.forEach((tier, idx) => {
    const coneGeo = new THREE.ConeGeometry(tier.r, tier.h, 24, 4);
    const pos = coneGeo.attributes.position;
    const phase = seed * 3.1 + idx * 1.7;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const normY = (y + tier.h / 2) / tier.h; // 0 bottom .. 1 tip

      if (r > 0.02) {
        // Organic scalloped drooping evergreen boughs
        const lobe = Math.sin(ang * tier.lobes + phase) * 0.18 + Math.cos(ang * (tier.lobes * 2 - 1) - phase) * 0.07;
        const flare = (1 - normY) * lobe;
        const sc = Math.max(0.45, 1 + flare);
        const droop = (1 - normY) * (1 - normY) * (-0.14 - Math.max(0, lobe) * 0.22);
        pos.setXYZ(i, x * sc, y + droop, z * sc);
      }
    }
    coneGeo.computeVertexNormals();

    const foliage = new THREE.Mesh(coneGeo, idx % 2 === 0 ? pineMat : deepPineMat);
    foliage.position.y = tier.y;
    g.add(foliage);

    // Matching ruffled snow drape sitting gently atop the upper half of each bough
    const snowGeo = coneGeo.clone();
    snowGeo.scale(0.84, 0.52, 0.84);
    const snowCap = new THREE.Mesh(snowGeo, snowMat);
    snowCap.position.y = tier.y + tier.h * 0.22;
    g.add(snowCap);
  });

  g.scale.setScalar(scale);
  return g;
}

export function buildExteriorLandmarks(): Record<RadioChannel["landmark"], THREE.Group> {
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x1d2432, roughness: 0.85 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x2c3042, roughness: 0.88 });
  const snowRoof = new THREE.MeshStandardMaterial({ color: 0xeef5fc, roughness: 0.58 });
  const warmGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4a6,
    emissive: 0xffab45,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  // Helper to build a proper pitched snow-draped timber gable roof
  const makeGableRoof = (w: number, h: number, d: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(0, h);
    s.lineTo(w / 2, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    g.center();
    return new THREE.Mesh(g, snowRoof);
  };

  // 1. Timberline Siding Shed + Glowing Lantern Post
  const siding = new THREE.Group();
  const shed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 1.5), darkWood);
  shed.position.y = 0.65;
  siding.add(shed);
  const shedRoof = makeGableRoof(2.65, 0.95, 1.85);
  shedRoof.position.y = 1.68;
  siding.add(shedRoof);
  for (const wx of [-0.52, 0.52]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.52), warmGlow);
    win.position.set(wx, 0.72, 0.77);
    siding.add(win);
  }
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 2.2, 10), darkWood);
  post.position.set(2.0, 1.1, 0.4);
  siding.add(post);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), warmGlow);
  lantern.position.set(2.0, 2.25, 0.4);
  siding.add(lantern);

  // 2. Evergreen Pass Trail Lanterns
  const pines = new THREE.Group();
  [-3.2, 0, 3.2].forEach((lx, i) => {
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 1.85, 10), darkWood);
    lp.position.set(lx, 0.92 + (i === 1 ? 0.3 : 0), 0);
    pines.add(lp);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), warmGlow);
    orb.position.set(lx, 1.9 + (i === 1 ? 0.3 : 0), 0);
    pines.add(orb);
  });

  // 3. Night Shift Alpine Signal-Keeper's Lodge (pitched snow gable + stone chimney)
  const lodge = new THREE.Group();
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.9, 2.3), darkWood);
  mainBody.position.y = 0.95;
  lodge.add(mainBody);
  const lodgeRoof = makeGableRoof(5.1, 1.55, 2.75);
  lodgeRoof.position.y = 2.55;
  lodge.add(lodgeRoof);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.4, 0.48), stoneMat);
  chimney.position.set(1.35, 2.95, -0.2);
  lodge.add(chimney);
  [-1.38, -0.46, 0.46, 1.38].forEach((wx) => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.64), warmGlow);
    w.position.set(wx, 0.98, 1.17);
    lodge.add(w);
    // Timber chalet window mullions & snow-dusted sill
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.68, 0.05), darkWood);
    vBar.position.set(wx, 0.98, 1.19);
    lodge.add(vBar);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.055, 0.05), darkWood);
    hBar.position.set(wx, 0.98, 1.19);
    lodge.add(hBar);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.14), snowRoof);
    sill.position.set(wx, 0.64, 1.21);
    lodge.add(sill);
  });
  const attic = new THREE.Mesh(new THREE.CircleGeometry(0.3, 18), warmGlow);
  attic.position.set(0, 2.35, 1.44);
  lodge.add(attic);

  // 4. High Stone Railway Viaduct + Distant Lit Express Crossing
  const viaduct = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.44, 1.05), stoneMat);
  deck.position.y = 2.15;
  viaduct.add(deck);
  for (let x = -4.8; x <= 4.8; x += 2.4) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.54, 2.4, 0.95), stoneMat);
    pier.position.set(x, 0.95, 0);
    viaduct.add(pier);
    if (x < 4.8) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.92, 0.2, 8, 16, Math.PI),
        stoneMat
      );
      arch.position.set(x + 1.2, 1.3, 0);
      viaduct.add(arch);
    }
  }
  const trainCar = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.64, 0.68), darkWood);
  trainCar.position.set(-0.6, 2.68, 0.05);
  viaduct.add(trainCar);
  for (let wx = -2.4; wx <= 1.2; wx += 0.68) {
    const tw = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), warmGlow);
    tw.position.set(wx, 2.7, 0.41);
    viaduct.add(tw);
  }
  const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), warmGlow);
  headlamp.position.set(1.75, 2.7, 0.12);
  viaduct.add(headlamp);

  // 5. Northbound Terminus Mountain Depot with Clocktower
  const terminus = new THREE.Group();
  const hall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.9, 2.0), darkWood);
  hall.position.y = 0.95;
  terminus.add(hall);
  const hallRoof = makeGableRoof(7.35, 0.85, 2.35);
  hallRoof.position.y = 2.28;
  terminus.add(hallRoof);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1.55, 3.6, 1.55), darkWood);
  tower.position.y = 1.9;
  terminus.add(tower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.22, 1.45, 4), snowRoof);
  spire.position.y = 4.4;
  spire.rotation.y = Math.PI / 4;
  terminus.add(spire);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), warmGlow);
  clockFace.position.set(0, 3.05, 0.8);
  terminus.add(clockFace);
  [-2.5, -1.6, 1.6, 2.5].forEach((wx) => {
    const dw = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.85), warmGlow);
    dw.position.set(wx, 0.95, 1.02);
    terminus.add(dw);
  });

  return { siding, pines, lodge, viaduct, terminus };
}
