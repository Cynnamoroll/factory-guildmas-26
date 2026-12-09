import * as THREE from "three";

export interface VillageTextures {
  gingerbreadMap: THREE.CanvasTexture;
  gingerbreadBump: THREE.CanvasTexture;
  gingerbreadRoofMap: THREE.CanvasTexture;
  icingMap: THREE.CanvasTexture;
  icingBump: THREE.CanvasTexture;
  snowMap: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  walnutMap: THREE.CanvasTexture;
  walnutBump: THREE.CanvasTexture;
  peppermintMap: THREE.CanvasTexture;
  timberLogMap: THREE.CanvasTexture;
  timberLogBump: THREE.CanvasTexture;
  windowGlowMap: THREE.CanvasTexture;
  bakeryWindowMap: THREE.CanvasTexture;
  clockFaceMap: THREE.CanvasTexture;
  plazaStoneMap: THREE.CanvasTexture;
  softGlowMap: THREE.CanvasTexture;
  snowflakeMap: THREE.CanvasTexture;
  skyDomeMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return [canvas, ctx];
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  { repeatX = 1, repeatY = 1, srgb = true }: { repeatX?: number; repeatY?: number; srgb?: boolean } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createGingerbreadPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [b, bctx] = makeCanvas(size, size);
  const rnd = seeded(1225);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#9c592d");
  grad.addColorStop(0.5, "#8b4b22");
  grad.addColorStop(1, "#7c401c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = "#888888";
  bctx.fillRect(0, 0, size, size);

  // Subtle baked biscuit mottling
  for (let i = 0; i < 650; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 1.5 + rnd() * 6.5;
    const warm = rnd() > 0.45;
    ctx.fillStyle = warm ? `rgba(178, 112, 56, ${0.06 + rnd() * 0.1})` : `rgba(68, 30, 10, ${0.06 + rnd() * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const shade = warm ? 150 + Math.floor(rnd() * 45) : 80 + Math.floor(rnd() * 35);
    bctx.fillStyle = `rgba(${shade},${shade},${shade},0.22)`;
    bctx.beginPath();
    bctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    bctx.fill();
  }

  // Fine cinnamon/clove spice flecks & crisp baked pores
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rad = 0.6 + rnd() * 1.4;
    const isSugar = rnd() > 0.84;
    ctx.fillStyle = isSugar
      ? `rgba(244, 212, 168, ${0.14 + rnd() * 0.2})`
      : `rgba(54, 23, 8, ${0.16 + rnd() * 0.25})`;
    ctx.fillRect(x, y, rad, rad);

    bctx.fillStyle = isSugar ? "rgba(215,215,215,0.35)" : "rgba(55,55,55,0.4)";
    bctx.fillRect(x, y, rad, rad);
  }

  // Soft toasted vignette edge
  ctx.strokeStyle = "rgba(62, 26, 9, 0.26)";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  return [
    finalizeTexture(c, { repeatX: 1.5, repeatY: 1.5, srgb: true }),
    finalizeTexture(b, { repeatX: 1.5, repeatY: 1.5, srgb: false }),
  ];
}

function createGingerbreadRoofMap(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const rnd = seeded(409);

  ctx.fillStyle = "#6c361a";
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const shade = 0.9 + rnd() * 0.22;
      ctx.fillStyle = `rgb(${Math.round(126 * shade)}, ${Math.round(68 * shade)}, ${Math.round(35 * shade)})`;
      ctx.beginPath();
      ctx.arc(x + colW * 0.5, y + rowH * 0.45, colW * 0.52, 0, Math.PI, false);
      ctx.lineTo(x, y);
      ctx.lineTo(x + colW, y);
      ctx.closePath();
      ctx.fill();

      // Piped royal-icing scallop outline
      ctx.strokeStyle = "rgba(251, 244, 232, 0.82)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x + colW * 0.5, y + rowH * 0.45, colW * 0.46, 0.08 * Math.PI, 0.92 * Math.PI, false);
      ctx.stroke();
    }
  }

  return finalizeTexture(c, { repeatX: 2, repeatY: 2, srgb: true });
}

function createSnowAndIcingPair(seed: number, warmTint: boolean): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [b, bctx] = makeCanvas(size, size);
  const rnd = seeded(seed);

  ctx.fillStyle = warmTint ? "#faf2e4" : "#eef4fb";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#909090";
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 4 + rnd() * 18;
    ctx.fillStyle = warmTint
      ? `rgba(232, 219, 198, ${0.12 + rnd() * 0.14})`
      : `rgba(196, 214, 236, ${0.12 + rnd() * 0.16})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const g = 115 + Math.floor(rnd() * 80);
    bctx.fillStyle = `rgba(${g},${g},${g},0.2)`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }

  // Crisp frost crystal sparkles
  for (let i = 0; i < 900; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const s = 0.8 + rnd() * 1.4;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.4 + rnd() * 0.55})`;
    ctx.fillRect(x, y, s, s);
    bctx.fillStyle = "rgba(245,245,245,0.45)";
    bctx.fillRect(x, y, s, s);
  }

  return [
    finalizeTexture(c, { repeatX: warmTint ? 2 : 5, repeatY: warmTint ? 2 : 5, srgb: true }),
    finalizeTexture(b, { repeatX: warmTint ? 2 : 5, repeatY: warmTint ? 2 : 5, srgb: false }),
  ];
}

function createWalnutPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rnd = seeded(8842);

  ctx.fillStyle = "#2b1910";
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.08) * 14 + Math.cos(y * 0.03) * 8;
    const tone = 30 + Math.floor(Math.abs(Math.sin(y * 0.14 + rnd() * 0.4)) * 28);
    ctx.strokeStyle = `rgb(${tone + 20}, ${Math.floor(tone * 0.72)}, ${Math.floor(tone * 0.44)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + wave * 0.4, 170, y - wave * 0.4, 256, y);
    ctx.stroke();

    const g = 100 + Math.floor(tone * 1.5);
    bctx.strokeStyle = `rgb(${g},${g},${g})`;
    bctx.lineWidth = 1.6;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.bezierCurveTo(85, y + wave * 0.4, 170, y - wave * 0.4, 256, y);
    bctx.stroke();
  }

  return [
    finalizeTexture(c, { repeatX: 4, repeatY: 1, srgb: true }),
    finalizeTexture(b, { repeatX: 4, repeatY: 1, srgb: false }),
  ];
}

function createPeppermintMap(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = "#faf3e8";
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "#b82834";
  ctx.lineWidth = 24;
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = "#e07a84";
  ctx.lineWidth = 4;
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i + 18, 0);
    ctx.lineTo(i + 274, 256);
    ctx.stroke();
  }

  return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
}

function createTimberLogPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rnd = seeded(3031);
  const logs = 7;
  const h = 256 / logs;

  for (let i = 0; i < logs; i++) {
    const y = i * h;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, "#4a2714");
    g.addColorStop(0.28, "#7b4523");
    g.addColorStop(0.65, "#67371b");
    g.addColorStop(0.92, "#3c1f0f");
    g.addColorStop(1, "#e9dfd0"); // frosted icing chinking!
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 256, h);

    // subtle wood streaks
    for (let k = 0; k < 12; k++) {
      ctx.fillStyle = `rgba(38, 17, 7, ${0.08 + rnd() * 0.14})`;
      ctx.fillRect(0, y + 4 + rnd() * (h - 10), 256, 1.5);
    }

    const bg = bctx.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, "#383838");
    bg.addColorStop(0.45, "#dcdcdc");
    bg.addColorStop(0.9, "#383838");
    bg.addColorStop(1, "#a8a8a8");
    bctx.fillStyle = bg;
    bctx.fillRect(0, y, 256, h);
  }

  return [
    finalizeTexture(c, { repeatX: 1.5, repeatY: 1.2, srgb: true }),
    finalizeTexture(b, { repeatX: 1.5, repeatY: 1.2, srgb: false }),
  ];
}

function createWindowGlowMap(withPastries: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  const rad = ctx.createRadialGradient(128, 124, 14, 128, 128, 152);
  rad.addColorStop(0, "#fff8d6");
  rad.addColorStop(0.42, "#ffd178");
  rad.addColorStop(0.82, "#e58c34");
  rad.addColorStop(1, "#9a4614");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);

  if (withPastries) {
    // Warm pastry display shelf silhouettes inside the bakery window
    ctx.fillStyle = "#5a2b10";
    ctx.fillRect(16, 176, 224, 14);
    ctx.fillStyle = "#7a3b14";
    // tiny domed brioche loaves and tiered cake stand
    for (const cx of [60, 128, 194]) {
      ctx.beginPath();
      ctx.arc(cx, 174, 22, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#f7e3c4";
      ctx.beginPath();
      ctx.arc(cx, 158, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#7a3b14";
    }
    ctx.fillStyle = "#944618";
    ctx.fillRect(16, 212, 224, 10);
  } else {
    // Cozy warm interior curtains / hearth glow silhouettes
    ctx.fillStyle = "rgba(120, 42, 16, 0.25)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(56, 84, 16, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.quadraticCurveTo(200, 84, 240, 256);
    ctx.lineTo(256, 256);
    ctx.closePath();
    ctx.fill();
  }

  // Frosted snow corners on panes
  ctx.fillStyle = "rgba(255, 250, 240, 0.42)";
  for (const [x, y] of [
    [16, 240],
    [136, 240],
    [16, 120],
    [136, 120],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 22, -Math.PI * 0.5, 0);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  }

  // Piped cream/wood mullions & outer sash
  ctx.strokeStyle = "#4d2712";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(128, 8);
  ctx.lineTo(128, 248);
  ctx.moveTo(8, 128);
  ctx.lineTo(248, 128);
  ctx.stroke();

  ctx.strokeStyle = "#f9efe0";
  ctx.lineWidth = 3.5;
  ctx.strokeRect(13, 13, 230, 230);

  return finalizeTexture(c, { srgb: true });
}

function createClockFaceMap(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Outer antique brass ring
  const bg = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  bg.addColorStop(0, "#fff8e6");
  bg.addColorStop(0.76, "#f7e5bc");
  bg.addColorStop(0.92, "#d8a84f");
  bg.addColorStop(1, "#7b5218");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#7a531a";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#a87928";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();

  // Hour ticks & Roman-inspired markers
  const labels = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  ctx.fillStyle = "#2b1a0c";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 18px Georgia, serif";

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const tx = 128 + Math.cos(a) * 76;
    const ty = 128 + Math.sin(a) * 76;
    ctx.fillText(labels[i], tx, ty);

    ctx.strokeStyle = "#3c2410";
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 95, 128 + Math.sin(a) * 95);
    ctx.lineTo(128 + Math.cos(a) * 107, 128 + Math.sin(a) * 107);
    ctx.stroke();
  }

  // Subtle brass star center filigree
  ctx.fillStyle = "#c9963b";
  ctx.beginPath();
  ctx.arc(128, 128, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = finalizeTexture(c, { srgb: true });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createPlazaStoneMap(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rnd = seeded(909);

  ctx.fillStyle = "#d9e3ee";
  ctx.fillRect(0, 0, 256, 256);

  // Circular cobblestone mosaic with snowy grout
  const rings = [32, 62, 92, 118];
  for (const r of rings) {
    const count = Math.floor((2 * Math.PI * r) / 22);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      const v = 132 + Math.floor(rnd() * 32);
      ctx.fillStyle = `rgb(${v + 8}, ${v + 4}, ${v})`;
      ctx.beginPath();
      ctx.roundRect(-8, -8, 16, 16, 4);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = finalizeTexture(c, { srgb: true });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createSoftGlowMap(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.28, "rgba(255,245,220,0.85)");
  g.addColorStop(0.65, "rgba(255,220,160,0.22)");
  g.addColorStop(1, "rgba(255,200,120,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = finalizeTexture(c, { srgb: true });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createSnowflakeMap(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 28);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(240,248,255,0.88)");
  g.addColorStop(1, "rgba(220,238,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = finalizeTexture(c, { srgb: true });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createSkyDomeMap(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const rnd = seeded(2026);

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, "#040910");
  g.addColorStop(0.28, "#081421");
  g.addColorStop(0.52, "#0d2230");
  g.addColorStop(0.72, "#15323c");
  g.addColorStop(0.86, "#1f3538");
  g.addColorStop(1.0, "#091318");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle painted aurora veil across northern sky
  for (let i = 0; i < 4; i++) {
    const ag = ctx.createRadialGradient(
      200 + i * 210,
      150 + (i % 2) * 35,
      12,
      200 + i * 210,
      160 + (i % 2) * 35,
      190
    );
    ag.addColorStop(0, i % 2 === 0 ? "rgba(79, 196, 168, 0.16)" : "rgba(116, 214, 178, 0.11)");
    ag.addColorStop(1, "rgba(20, 60, 70, 0)");
    ctx.fillStyle = ag;
    ctx.fillRect(0, 0, 1024, 340);
  }

  // Crisp twilight stars
  for (let i = 0; i < 480; i++) {
    const x = rnd() * 1024;
    const y = rnd() * 310;
    const r = 0.55 + rnd() * 1.45;
    const a = 0.3 + rnd() * 0.7;
    const warm = rnd() > 0.78;
    ctx.fillStyle = warm ? `rgba(255, 232, 185, ${a})` : `rgba(222, 240, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeTexture(c, { srgb: true });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createVillageTextures(): VillageTextures {
  const [gingerbreadMap, gingerbreadBump] = createGingerbreadPair();
  const gingerbreadRoofMap = createGingerbreadRoofMap();
  const [icingMap, icingBump] = createSnowAndIcingPair(711, true);
  const [snowMap, snowBump] = createSnowAndIcingPair(1224, false);
  const [walnutMap, walnutBump] = createWalnutPair();
  const peppermintMap = createPeppermintMap();
  const [timberLogMap, timberLogBump] = createTimberLogPair();
  const windowGlowMap = createWindowGlowMap(false);
  const bakeryWindowMap = createWindowGlowMap(true);
  const clockFaceMap = createClockFaceMap();
  const plazaStoneMap = createPlazaStoneMap();
  const softGlowMap = createSoftGlowMap();
  const snowflakeMap = createSnowflakeMap();
  const skyDomeMap = createSkyDomeMap();

  const all = [
    gingerbreadMap,
    gingerbreadBump,
    gingerbreadRoofMap,
    icingMap,
    icingBump,
    snowMap,
    snowBump,
    walnutMap,
    walnutBump,
    peppermintMap,
    timberLogMap,
    timberLogBump,
    windowGlowMap,
    bakeryWindowMap,
    clockFaceMap,
    plazaStoneMap,
    softGlowMap,
    snowflakeMap,
    skyDomeMap,
  ];

  return {
    gingerbreadMap,
    gingerbreadBump,
    gingerbreadRoofMap,
    icingMap,
    icingBump,
    snowMap,
    snowBump,
    walnutMap,
    walnutBump,
    peppermintMap,
    timberLogMap,
    timberLogBump,
    windowGlowMap,
    bakeryWindowMap,
    clockFaceMap,
    plazaStoneMap,
    softGlowMap,
    snowflakeMap,
    skyDomeMap,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}
