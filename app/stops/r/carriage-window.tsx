"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PineGarlandOrnaments } from "../../components/BrandOrnaments";
import type { RadioChannel } from "./stations-data";
import styles from "./radio.module.css";

interface CarriageWindowProps {
  channel: RadioChannel;
  detentIndex: number;
  reducedMotion: boolean;
  onWindowSparkle?: () => void;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  layer: number; // 0 far, 1 mid, 2 near
  drift: number;
  alpha: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
  hue: string;
}

interface BurstFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  twinkle: number;
}

interface GlassRipple {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpColor(a: RGB, b: RGB, t: number): RGB {
  return {
    r: lerp(a.r, b.r, t),
    g: lerp(a.g, b.g, t),
    b: lerp(a.b, b.b, t),
  };
}

function rgbaStr(c: RGB, alpha = 1): string {
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${alpha})`;
}

// Deterministic pseudo-random helper so SSR/initial frames look crisp & repeatable
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawSpruce(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  fill: string,
  snowFill: string,
  lean = 0
) {
  const w = height * 0.38;
  ctx.fillStyle = "#080e12";
  ctx.fillRect(x - w * 0.08, baseY - height * 0.15, w * 0.16, height * 0.17);

  // Five organic, drooping scalloped evergreen tiers
  const tiers = [
    { top: 1.0, bot: 0.72, hw: 0.32, droop: 0.03 },
    { top: 0.82, bot: 0.54, hw: 0.54, droop: 0.04 },
    { top: 0.65, bot: 0.36, hw: 0.74, droop: 0.05 },
    { top: 0.47, bot: 0.2, hw: 0.92, droop: 0.05 },
    { top: 0.3, bot: 0.09, hw: 1.06, droop: 0.04 },
  ];

  for (const tier of tiers) {
    const tipX = x + lean * tier.top;
    const topY = baseY - height * tier.top;
    const botY = baseY - height * tier.bot;
    const droopY = height * tier.droop;
    const hw = w * tier.hw;

    // Deep pine silhouette with curved drooping boughs
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(tipX, topY);
    ctx.quadraticCurveTo(tipX + hw * 0.45, (topY + botY) * 0.54, tipX + hw, botY + droopY);
    ctx.quadraticCurveTo(tipX + hw * 0.48, botY - droopY * 0.5, tipX, botY + droopY * 0.3);
    ctx.quadraticCurveTo(tipX - hw * 0.48, botY - droopY * 0.5, tipX - hw, botY + droopY);
    ctx.quadraticCurveTo(tipX - hw * 0.45, (topY + botY) * 0.54, tipX, topY);
    ctx.closePath();
    ctx.fill();

    // Soft moonlit snow blanket resting on upper bough ridges
    ctx.fillStyle = snowFill;
    ctx.beginPath();
    ctx.moveTo(tipX, topY);
    ctx.quadraticCurveTo(tipX + hw * 0.48, (topY + botY) * 0.48, tipX + hw * 0.88, botY - droopY * 0.1);
    ctx.quadraticCurveTo(tipX + hw * 0.36, botY - droopY * 1.15, tipX + hw * 0.05, topY + (botY - topY) * 0.58);
    ctx.quadraticCurveTo(tipX - hw * 0.35, botY - droopY * 1.0, tipX - hw * 0.68, botY - droopY * 0.35);
    ctx.quadraticCurveTo(tipX - hw * 0.35, (topY + botY) * 0.45, tipX, topY);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFrostCorner(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  sx: number,
  sy: number,
  scale: number
) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(sx * scale, sy * scale);

  // Soft icy frost vignette wash
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 96);
  grad.addColorStop(0, "rgba(225, 242, 255, 0.28)");
  grad.addColorStop(0.55, "rgba(195, 224, 248, 0.09)");
  grad.addColorStop(1, "rgba(195, 224, 248, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 100, 100);

  // Delicate crystalline fern fronds etched in frost
  ctx.strokeStyle = "rgba(232, 245, 255, 0.34)";
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  const branches = [
    { angle: 0.22, len: 68 },
    { angle: 0.56, len: 78 },
    { angle: 0.94, len: 62 },
    { angle: 1.28, len: 48 },
  ];
  for (const br of branches) {
    const ex = Math.cos(br.angle) * br.len;
    const ey = Math.sin(br.angle) * br.len;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(ex * 0.55, ey * 0.38, ex, ey);
    ctx.stroke();

    // Small ice feather barbs along each frond
    for (let step = 0.28; step <= 0.85; step += 0.2) {
      const bx = ex * step;
      const by = ey * step;
      const barb = (1 - step * 0.5) * 12;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(br.angle - 0.55) * barb, by + Math.sin(br.angle - 0.55) * barb);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(br.angle + 0.55) * barb, by + Math.sin(br.angle + 0.55) * barb);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export default function CarriageWindow({
  channel,
  detentIndex,
  reducedMotion,
  onWindowSparkle,
}: CarriageWindowProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetChannelRef = useRef<RadioChannel>(channel);
  const shootingStarsRef = useRef<ShootingStar[]>([]);
  const burstFlakesRef = useRef<BurstFlake[]>([]);
  const ripplesRef = useRef<GlassRipple[]>([]);
  const flurryBoostRef = useRef(0);
  const swayImpulseRef = useRef(0);
  const [wishCount, setWishCount] = useState(0);

  useEffect(() => {
    targetChannelRef.current = channel;
    swayImpulseRef.current = 1;
    canvasRef.current?.dispatchEvent(new Event("radio-detent-change"));
  }, [channel]);

  const triggerHolidayMagic = useCallback(
    (nx?: number, ny?: number) => {
      const canvas = canvasRef.current;
      const rect = canvas?.getBoundingClientRect();
      const w = rect?.width || 960;
      const h = rect?.height || 280;

      // Launch a bright shooting star streaking cleanly across the winter sky
      const startX = nx !== undefined ? Math.max(w * 0.1, Math.min(w * 0.88, nx * w)) : w * (0.64 + Math.random() * 0.24);
      const startY = ny !== undefined ? Math.max(h * 0.14, Math.min(h * 0.42, ny * h)) : h * (0.16 + Math.random() * 0.16);
      const goingLeft = startX > w * 0.45;
      const speedX = (goingLeft ? -1 : 1) * (340 + Math.random() * 140);
      const speedY = 95 + Math.random() * 65;

      shootingStarsRef.current.push({
        x: startX,
        y: startY,
        vx: speedX,
        vy: speedY,
        life: 0,
        maxLife: 1.15 + Math.random() * 0.35,
        length: 95 + Math.random() * 45,
        hue: Math.random() > 0.35 ? "#fff3c8" : "#d9f7ff",
      });
      if (shootingStarsRef.current.length > 6) {
        shootingStarsRef.current.shift();
      }

      // Trigger a joyful fresh snow flurry across the mountains
      flurryBoostRef.current = Math.min(2.6, flurryBoostRef.current + 1.75);
      const clickX = nx !== undefined ? nx * w : w * 0.5;
      const clickY = ny !== undefined ? ny * h : h * 0.35;

      ripplesRef.current.push({
        x: clickX,
        y: clickY,
        life: 0,
        maxLife: 0.95,
      });

      for (let i = 0; i < 34; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 28 + Math.random() * 115;
        const fromClick = i < 16;
        burstFlakesRef.current.push({
          x: fromClick ? clickX + (Math.random() - 0.5) * 24 : Math.random() * w,
          y: fromClick ? clickY + (Math.random() - 0.5) * 20 : -8 - Math.random() * 35,
          vx: fromClick ? Math.cos(angle) * speed - 45 : -65 - Math.random() * 70,
          vy: fromClick ? Math.sin(angle) * speed * 0.65 + 48 : 55 + Math.random() * 85,
          r: 1.4 + Math.random() * 2.4,
          life: 0,
          maxLife: 1.8 + Math.random() * 1.4,
          twinkle: Math.random() * Math.PI * 2,
        });
      }
      if (burstFlakesRef.current.length > 140) {
        burstFlakesRef.current.splice(0, burstFlakesRef.current.length - 140);
      }

      setWishCount((c) => c + 1);
      onWindowSparkle?.();
      canvas?.dispatchEvent(new Event("radio-detent-change"));
    },
    [onWindowSparkle]
  );

  const handleWindowClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.65;
    const ny = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.25;
    triggerHolidayMagic(nx, ny);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rand = mulberry32(12022026);
    const stars: Star[] = Array.from({ length: 78 }, () => ({
      x: rand(),
      y: rand() * 0.52,
      r: 0.6 + rand() * 1.35,
      phase: rand() * Math.PI * 2,
      speed: 0.7 + rand() * 1.8,
    }));

    const flakes: Flake[] = Array.from({ length: 135 }, () => {
      const layer = rand() < 0.45 ? 0 : rand() < 0.78 ? 1 : 2;
      return {
        x: rand(),
        y: rand(),
        r: layer === 0 ? 0.9 + rand() * 0.8 : layer === 1 ? 1.4 + rand() * 1.1 : 2.1 + rand() * 1.4,
        layer,
        drift: rand() * Math.PI * 2,
        alpha: layer === 0 ? 0.35 + rand() * 0.25 : layer === 1 ? 0.55 + rand() * 0.28 : 0.75 + rand() * 0.22,
      };
    });

    // Smoothly interpolated visual state
    const initial = targetChannelRef.current;
    const state = {
      skyTop: hexToRgb(initial.skyTop),
      skyMid: hexToRgb(initial.skyMid),
      skyHorizon: hexToRgb(initial.skyHorizon),
      auroraPrimary: hexToRgb(initial.auroraPrimary),
      auroraSecondary: hexToRgb(initial.auroraSecondary),
      mountainFar: hexToRgb(initial.mountainFar),
      mountainMid: hexToRgb(initial.mountainMid),
      snowTint: hexToRgb(initial.snowTint),
      cabinGlow: hexToRgb(initial.cabinGlow),
      snowSpeed: initial.snowSpeed,
      windAngle: initial.windAngle,
      trainSpeed: initial.trainSpeed,
    };

    let width = 960;
    let height = 280;
    let time = 18.4; // Start at an evocative scenic composition
    let scrollFar = 40;
    let scrollMid = 120;
    let scrollNear = 210;
    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawLandmark = (ch: RadioChannel, midScroll: number, horizonY: number) => {
      const tileW = Math.max(760, width * 1.05);
      const offset = ((midScroll % tileW) + tileW) % tileW;

      for (let copy = -1; copy <= 1; copy++) {
        const baseX = copy * tileW - offset + tileW * 0.56;
        if (baseX < -280 || baseX > width + 280) continue;

        if (ch.landmark === "siding") {
          const sy = horizonY + 12;
          ctx.fillStyle = "#172030";
          ctx.fillRect(baseX - 38, sy - 28, 64, 30);
          ctx.beginPath();
          ctx.moveTo(baseX - 46, sy - 26);
          ctx.lineTo(baseX - 6, sy - 48);
          ctx.lineTo(baseX + 34, sy - 26);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = rgbaStr(state.snowTint, 0.85);
          ctx.beginPath();
          ctx.moveTo(baseX - 48, sy - 26);
          ctx.lineTo(baseX - 6, sy - 50);
          ctx.lineTo(baseX + 36, sy - 26);
          ctx.lineTo(baseX + 26, sy - 24);
          ctx.lineTo(baseX - 6, sy - 43);
          ctx.lineTo(baseX - 38, sy - 24);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = rgbaStr(state.cabinGlow, 0.95);
          ctx.fillRect(baseX - 24, sy - 20, 12, 11);
          ctx.fillRect(baseX - 4, sy - 20, 12, 11);

          ctx.strokeStyle = "#223047";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(baseX + 62, sy + 4);
          ctx.lineTo(baseX + 62, sy - 34);
          ctx.stroke();

          const halo = ctx.createRadialGradient(baseX + 62, sy - 36, 1, baseX + 62, sy - 36, 26);
          halo.addColorStop(0, "rgba(255, 212, 130, 0.95)");
          halo.addColorStop(0.35, "rgba(255, 170, 75, 0.45)");
          halo.addColorStop(1, "rgba(255, 170, 75, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(baseX + 62, sy - 36, 26, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch.landmark === "pines") {
          const lanterns = [
            { dx: -115, dy: 6 },
            { dx: 0, dy: -6 },
            { dx: 118, dy: 2 },
          ];
          for (const l of lanterns) {
            const lx = baseX + l.dx;
            const ly = horizonY + l.dy;
            ctx.strokeStyle = "#0b1a1d";
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(lx, ly + 22);
            ctx.lineTo(lx, ly - 16);
            ctx.lineTo(lx + 9, ly - 16);
            ctx.stroke();

            const glow = ctx.createRadialGradient(lx + 9, ly - 12, 1, lx + 9, ly - 12, 24);
            glow.addColorStop(0, "rgba(255, 232, 165, 1)");
            glow.addColorStop(0.3, "rgba(255, 185, 92, 0.5)");
            glow.addColorStop(1, "rgba(255, 185, 92, 0)");
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(lx + 9, ly - 12, 24, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (ch.landmark === "lodge") {
          const ly = horizonY + 10;
          ctx.fillStyle = "#191c2b";
          ctx.fillRect(baseX - 58, ly - 32, 116, 36);
          ctx.beginPath();
          ctx.moveTo(baseX - 70, ly - 30);
          ctx.lineTo(baseX, ly - 64);
          ctx.lineTo(baseX + 70, ly - 30);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = rgbaStr(state.snowTint, 0.88);
          ctx.beginPath();
          ctx.moveTo(baseX - 72, ly - 30);
          ctx.lineTo(baseX, ly - 66);
          ctx.lineTo(baseX + 72, ly - 30);
          ctx.lineTo(baseX + 60, ly - 27);
          ctx.lineTo(baseX, ly - 58);
          ctx.lineTo(baseX - 60, ly - 27);
          ctx.closePath();
          ctx.fill();

          const aura = ctx.createRadialGradient(baseX, ly - 10, 6, baseX, ly - 10, 88);
          aura.addColorStop(0, "rgba(255, 175, 76, 0.36)");
          aura.addColorStop(1, "rgba(255, 175, 76, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(baseX, ly - 10, 88, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#ffd68a";
          [-38, -14, 10, 34].forEach((dx) => {
            ctx.fillRect(baseX + dx - 6, ly - 22, 13, 14);
          });
          ctx.beginPath();
          ctx.arc(baseX, ly - 42, 6, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch.landmark === "viaduct") {
          const vy = horizonY + 8;
          ctx.fillStyle = "#18182b";
          ctx.fillRect(baseX - 180, vy - 26, 360, 10);
          for (let p = -150; p <= 150; p += 60) {
            ctx.fillRect(baseX + p - 9, vy - 16, 18, 56);
            if (p < 150) {
              ctx.beginPath();
              ctx.moveTo(baseX + p + 9, vy - 16);
              ctx.quadraticCurveTo(baseX + p + 30, vy - 26, baseX + p + 51, vy - 16);
              ctx.lineTo(baseX + p + 51, vy - 10);
              ctx.quadraticCurveTo(baseX + p + 30, vy - 20, baseX + p + 9, vy - 10);
              ctx.closePath();
              ctx.fill();
            }
          }
          const tx = baseX - 28;
          const ty = vy - 38;
          ctx.fillStyle = "#261d2e";
          ctx.fillRect(tx - 65, ty, 120, 12);
          ctx.fillStyle = "#ffcb7c";
          for (let w = -58; w <= 34; w += 16) {
            ctx.fillRect(tx + w, ty + 3, 10, 5);
          }
          const beam = ctx.createLinearGradient(tx + 55, ty + 5, tx + 190, ty - 2);
          beam.addColorStop(0, "rgba(255, 224, 150, 0.65)");
          beam.addColorStop(1, "rgba(255, 200, 110, 0)");
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(tx + 55, ty + 4);
          ctx.lineTo(tx + 188, ty - 14);
          ctx.lineTo(tx + 188, ty + 20);
          ctx.closePath();
          ctx.fill();
        } else {
          const dy = horizonY + 12;
          ctx.fillStyle = "#191c29";
          ctx.fillRect(baseX - 115, dy - 34, 230, 38);
          ctx.fillRect(baseX - 24, dy - 78, 48, 46);
          ctx.beginPath();
          ctx.moveTo(baseX - 30, dy - 78);
          ctx.lineTo(baseX, dy - 104);
          ctx.lineTo(baseX + 30, dy - 78);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = rgbaStr(state.snowTint, 0.86);
          ctx.fillRect(baseX - 122, dy - 37, 244, 5);
          const depotGlow = ctx.createRadialGradient(baseX, dy - 16, 12, baseX, dy - 16, 150);
          depotGlow.addColorStop(0, "rgba(255, 190, 92, 0.42)");
          depotGlow.addColorStop(1, "rgba(255, 190, 92, 0)");
          ctx.fillStyle = depotGlow;
          ctx.beginPath();
          ctx.arc(baseX, dy - 16, 150, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffdfa0";
          ctx.beginPath();
          ctx.arc(baseX, dy - 56, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#2b1c15";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(baseX, dy - 56);
          ctx.lineTo(baseX, dy - 62);
          ctx.moveTo(baseX, dy - 56);
          ctx.lineTo(baseX + 5, dy - 56);
          ctx.stroke();
          ctx.fillStyle = "#ffd385";
          [-92, -62, -32, 32, 62, 92].forEach((dx) => {
            ctx.fillRect(baseX + dx - 8, dy - 24, 16, 20);
          });
        }
      }
    };

    const drawFrame = (dt: number) => {
      const target = targetChannelRef.current;
      const blend = reducedMotion ? 1 : Math.min(1, dt * 3.8);

      state.skyTop = lerpColor(state.skyTop, hexToRgb(target.skyTop), blend);
      state.skyMid = lerpColor(state.skyMid, hexToRgb(target.skyMid), blend);
      state.skyHorizon = lerpColor(state.skyHorizon, hexToRgb(target.skyHorizon), blend);
      state.auroraPrimary = lerpColor(state.auroraPrimary, hexToRgb(target.auroraPrimary), blend);
      state.auroraSecondary = lerpColor(state.auroraSecondary, hexToRgb(target.auroraSecondary), blend);
      state.mountainFar = lerpColor(state.mountainFar, hexToRgb(target.mountainFar), blend);
      state.mountainMid = lerpColor(state.mountainMid, hexToRgb(target.mountainMid), blend);
      state.snowTint = lerpColor(state.snowTint, hexToRgb(target.snowTint), blend);
      state.cabinGlow = lerpColor(state.cabinGlow, hexToRgb(target.cabinGlow), blend);
      state.snowSpeed = lerp(state.snowSpeed, target.snowSpeed, blend);
      state.windAngle = lerp(state.windAngle, target.windAngle, blend);
      state.trainSpeed = lerp(state.trainSpeed, target.trainSpeed, blend);

      if (!reducedMotion) {
        time += dt;
        scrollFar += dt * 11 * state.trainSpeed;
        scrollMid += dt * 36 * state.trainSpeed;
        scrollNear += dt * 155 * state.trainSpeed;
        flurryBoostRef.current = Math.max(0, flurryBoostRef.current - dt * 0.65);
        swayImpulseRef.current = Math.max(0, swayImpulseRef.current - dt * 1.1);
      }

      // Gentle Pullman sleeper-car rail sway (smooth horizon bob + subtle rail-switch tilt)
      const swayBob = reducedMotion
        ? 0
        : Math.sin(time * (1.8 + state.trainSpeed * 1.4)) * (1.3 + swayImpulseRef.current * 1.6) +
          Math.sin(time * 5.2) * 0.35 * state.trainSpeed;
      const swayTilt = reducedMotion
        ? 0
        : (Math.sin(time * (1.1 + state.trainSpeed * 0.55)) * 0.0045 +
            Math.sin(time * 3.6) * 0.004 * swayImpulseRef.current);

      ctx.save();
      ctx.translate(width * 0.5, height * 0.5 + swayBob);
      ctx.rotate(swayTilt);
      ctx.translate(-width * 0.5, -height * 0.5);

      // 1. Deep nocturnal sky gradient (overscanned slightly to cover sway edges)
      const skyGrad = ctx.createLinearGradient(0, -16, 0, height * 0.85);
      skyGrad.addColorStop(0, rgbaStr(state.skyTop));
      skyGrad.addColorStop(0.55, rgbaStr(state.skyMid));
      skyGrad.addColorStop(1, rgbaStr(state.skyHorizon));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-20, -20, width + 40, height + 40);

      // 2. Twinkling winter starfield
      for (const s of stars) {
        const twinkle = reducedMotion ? 0.72 : 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
        ctx.fillStyle = `rgba(246, 240, 224, ${twinkle * 0.85})`;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Silky Layered Aurora Borealis Curtains (smooth continuous paths, zero banding)
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let ribbon = 0; ribbon < 2; ribbon++) {
        const col = ribbon === 0 ? state.auroraPrimary : state.auroraSecondary;
        const baseY = height * (ribbon === 0 ? 0.28 : 0.36);
        const ribbonH = height * (ribbon === 0 ? 0.32 : 0.24);
        const pts = 44;

        ctx.beginPath();
        for (let i = 0; i <= pts; i++) {
          const nx = i / pts;
          const x = nx * width;
          const wave =
            Math.sin(nx * 4.4 + time * (0.24 + ribbon * 0.11) + ribbon * 2.2) * 20 +
            Math.cos(nx * 8.2 - time * 0.17 + ribbon) * 9;
          const y = baseY + wave - ribbonH * 0.5;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = pts; i >= 0; i--) {
          const nx = i / pts;
          const x = nx * width;
          const wave =
            Math.sin(nx * 4.4 + time * (0.24 + ribbon * 0.11) + ribbon * 2.2) * 20 +
            Math.cos(nx * 8.2 - time * 0.17 + ribbon) * 9;
          const y = baseY + wave + ribbonH * 0.5;
          ctx.lineTo(x, y);
        }
        ctx.closePath();

        const vGrad = ctx.createLinearGradient(0, baseY - ribbonH * 0.6, 0, baseY + ribbonH * 0.65);
        vGrad.addColorStop(0, rgbaStr(col, 0));
        vGrad.addColorStop(0.32, rgbaStr(col, ribbon === 0 ? 0.22 : 0.16));
        vGrad.addColorStop(0.68, rgbaStr(col, ribbon === 0 ? 0.28 : 0.18));
        vGrad.addColorStop(1, rgbaStr(col, 0));
        ctx.fillStyle = vGrad;
        ctx.fill();

        ctx.beginPath();
        for (let i = 0; i <= pts; i++) {
          const nx = i / pts;
          const x = nx * width;
          const wave =
            Math.sin(nx * 4.4 + time * (0.24 + ribbon * 0.11) + ribbon * 2.2) * 20 +
            Math.cos(nx * 8.2 - time * 0.17 + ribbon) * 9;
          const y = baseY + wave + ribbonH * 0.18;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgbaStr(col, ribbon === 0 ? 0.24 : 0.16);
        ctx.lineWidth = ribbon === 0 ? 14 : 10;
        ctx.lineCap = "round";
        ctx.stroke();
      }
      ctx.restore();

      // 3b. Interactive Shooting Stars streaking across the winter night sky
      const activeStars = shootingStarsRef.current;
      for (let i = activeStars.length - 1; i >= 0; i--) {
        const st = activeStars[i];
        if (!reducedMotion) {
          st.life += dt;
          st.x += st.vx * dt;
          st.y += st.vy * dt;
        }
        const progress = reducedMotion ? 0.35 : st.life / st.maxLife;
        if (!reducedMotion && progress >= 1) {
          activeStars.splice(i, 1);
          continue;
        }
        const alpha = reducedMotion ? 0.92 : Math.sin(progress * Math.PI);
        const speedMag = Math.hypot(st.vx, st.vy) || 1;
        const dx = (st.vx / speedMag) * st.length;
        const dy = (st.vy / speedMag) * st.length;

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const tailGrad = ctx.createLinearGradient(st.x, st.y, st.x - dx, st.y - dy);
        tailGrad.addColorStop(0, `rgba(255, 250, 226, ${alpha})`);
        tailGrad.addColorStop(0.35, `rgba(255, 212, 130, ${alpha * 0.65})`);
        tailGrad.addColorStop(1, "rgba(255, 212, 130, 0)");

        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - dx, st.y - dy);
        ctx.stroke();

        // Luminous shooting-star core flare
        const starGlow = ctx.createRadialGradient(st.x, st.y, 0.5, st.x, st.y, 13);
        starGlow.addColorStop(0, `rgba(255, 255, 245, ${alpha})`);
        starGlow.addColorStop(0.45, `rgba(255, 224, 150, ${alpha * 0.55})`);
        starGlow.addColorStop(1, "rgba(255, 224, 150, 0)");
        ctx.fillStyle = starGlow;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Painterly Luminous Winter Moon (positioned cleanly clear of valance ornaments)
      const moonX = width * 0.67;
      const moonY = height * 0.35;
      const moonHalo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 92);
      moonHalo.addColorStop(0, "rgba(255, 236, 194, 0.42)");
      moonHalo.addColorStop(0.38, "rgba(245, 198, 130, 0.16)");
      moonHalo.addColorStop(1, "rgba(245, 198, 130, 0)");
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 92, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fcf2da";
      ctx.beginPath();
      ctx.arc(moonX, moonY, 19, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(196, 178, 146, 0.24)";
      ctx.beginPath();
      ctx.arc(moonX - 5, moonY - 3, 5.5, 0, Math.PI * 2);
      ctx.arc(moonX + 6, moonY + 4, 4.2, 0, Math.PI * 2);
      ctx.arc(moonX + 2, moonY - 7, 3, 0, Math.PI * 2);
      ctx.fill();

      // 5. Far parallax snowy Alpine peaks
      const farBaseY = height * 0.72;
      const farTile = 640;
      const farOff = ((scrollFar % farTile) + farTile) % farTile;
      const peaks = [
        [0, 12],
        [78, -68],
        [152, -26],
        [244, -96],
        [338, -32],
        [436, -82],
        [528, -22],
        [592, -54],
        [640, 12],
      ];

      ctx.fillStyle = rgbaStr(state.mountainFar);
      for (let copy = -1; copy <= Math.ceil(width / farTile) + 1; copy++) {
        const ox = copy * farTile - farOff;
        ctx.beginPath();
        ctx.moveTo(ox, height + 20);
        for (const [px, py] of peaks) {
          ctx.lineTo(ox + px, farBaseY + py);
        }
        ctx.lineTo(ox + farTile, height + 20);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = rgbaStr(state.snowTint, 0.24);
        const ridges = [
          [78, -68, 114, -44, 62, -40],
          [244, -96, 292, -58, 224, -56],
          [436, -82, 480, -48, 418, -50],
        ];
        for (const [tx, ty, rx, ry, lx, ly] of ridges) {
          ctx.beginPath();
          ctx.moveTo(ox + tx, farBaseY + ty);
          ctx.lineTo(ox + rx, farBaseY + ry);
          ctx.lineTo(ox + tx + 8, farBaseY + ty + 24);
          ctx.lineTo(ox + lx, farBaseY + ly);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = rgbaStr(state.mountainFar);
      }

      const mist = ctx.createLinearGradient(0, farBaseY - 22, 0, farBaseY + 38);
      mist.addColorStop(0, rgbaStr(state.skyHorizon, 0));
      mist.addColorStop(0.55, rgbaStr(state.snowTint, 0.16));
      mist.addColorStop(1, rgbaStr(state.skyHorizon, 0));
      ctx.fillStyle = mist;
      ctx.fillRect(-10, farBaseY - 22, width + 20, 60);

      // 6. Midground rolling evergreen valley + station-specific landmark
      const midHorizonY = height * 0.77;
      const midTile = 540;
      const midOff = ((scrollMid % midTile) + midTile) % midTile;
      ctx.fillStyle = rgbaStr(state.mountainMid);
      for (let copy = -1; copy <= Math.ceil(width / midTile) + 1; copy++) {
        const ox = copy * midTile - midOff;
        ctx.beginPath();
        ctx.moveTo(ox, height + 20);
        ctx.lineTo(ox, midHorizonY - 12);
        ctx.quadraticCurveTo(ox + 135, midHorizonY - 46, ox + 270, midHorizonY - 8);
        ctx.quadraticCurveTo(ox + 405, midHorizonY + 20, ox + midTile, midHorizonY - 12);
        ctx.lineTo(ox + midTile, height + 20);
        ctx.closePath();
        ctx.fill();
      }

      drawLandmark(target, scrollMid, midHorizonY);

      const bankGrad = ctx.createLinearGradient(0, height * 0.79, 0, height + 16);
      bankGrad.addColorStop(0, rgbaStr(state.snowTint, 0.72));
      bankGrad.addColorStop(0.5, rgbaStr(state.snowTint, 0.42));
      bankGrad.addColorStop(1, "#0d161b");
      ctx.fillStyle = bankGrad;
      ctx.beginPath();
      ctx.moveTo(-20, height * 0.85);
      ctx.quadraticCurveTo(width * 0.25, height * 0.81, width * 0.5, height * 0.84);
      ctx.quadraticCurveTo(width * 0.78, height * 0.87, width + 20, height * 0.82);
      ctx.lineTo(width + 20, height + 20);
      ctx.lineTo(-20, height + 20);
      ctx.closePath();
      ctx.fill();

      // 7. Fast-passing near spruce silhouettes & rhythmic railway telegraph poles
      const nearTile = 440;
      const nearOff = ((scrollNear % nearTile) + nearTile) % nearTile;
      const treeSpecs = [
        { x: 34, h: 116, lean: -2 },
        { x: 96, h: 78, lean: 2 },
        { x: 146, h: 96, lean: -1 },
        { x: 258, h: 128, lean: 1.5 },
        { x: 318, h: 84, lean: -2 },
        { x: 388, h: 106, lean: 1 },
      ];
      const darkSpruce = "#091519";
      const spruceSnow = rgbaStr(state.snowTint, 0.56);

      ctx.strokeStyle = "rgba(18, 28, 36, 0.72)";
      ctx.lineWidth = 1.3;
      const wireY = height * 0.52;
      for (let wire = 0; wire < 2; wire++) {
        ctx.beginPath();
        for (let copy = -1; copy <= Math.ceil(width / nearTile) + 1; copy++) {
          const px1 = copy * nearTile - nearOff + 180;
          const px2 = px1 + nearTile;
          if (copy === -1) ctx.moveTo(px1, wireY + wire * 14);
          ctx.quadraticCurveTo(
            (px1 + px2) * 0.5,
            wireY + wire * 14 + 26,
            px2,
            wireY + wire * 14
          );
        }
        ctx.stroke();
      }

      for (let copy = -1; copy <= Math.ceil(width / nearTile) + 1; copy++) {
        const ox = copy * nearTile - nearOff;
        const poleX = ox + 180;
        ctx.fillStyle = "#10161c";
        ctx.fillRect(poleX - 3.5, wireY - 10, 7, height - (wireY - 10) + 14);
        ctx.fillRect(poleX - 18, wireY - 2, 36, 4);
        ctx.fillRect(poleX - 14, wireY + 12, 28, 3.5);

        for (const tree of treeSpecs) {
          drawSpruce(ctx, ox + tree.x, height + 10, tree.h, darkSpruce, spruceSnow, tree.lean);
        }
      }

      // 8. Three-plane diagonal drifting snow (accelerated joyfully during flurry bursts)
      const flurryMult = 1 + flurryBoostRef.current * 0.85;
      for (const f of flakes) {
        if (!reducedMotion) {
          const speedMult = (0.45 + f.layer * 0.65) * state.snowSpeed * flurryMult;
          f.y += dt * 0.14 * speedMult;
          f.x += dt * (state.windAngle * 0.22 - 0.14 * state.trainSpeed) * speedMult;
          if (f.y > 1.05) {
            f.y = -0.05;
            f.x = ((f.x % 1) + 1) % 1;
          }
          if (f.x < -0.05) f.x += 1.1;
          if (f.x > 1.05) f.x -= 1.1;
        }

        const fx = f.x * width;
        const fy = f.y * height;
        ctx.fillStyle = rgbaStr(state.snowTint, Math.min(1, f.alpha * (1 + flurryBoostRef.current * 0.18)));
        if (f.layer === 2 && !reducedMotion) {
          ctx.strokeStyle = rgbaStr(state.snowTint, f.alpha * 0.78);
          ctx.lineWidth = f.r * 0.85;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + state.trainSpeed * 8 * flurryMult, fy - 4);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 8b. Celebratory click-triggered fresh snow flurry particles
      const bursts = burstFlakesRef.current;
      for (let i = bursts.length - 1; i >= 0; i--) {
        const bf = bursts[i];
        if (!reducedMotion) {
          bf.life += dt;
          bf.x += (bf.vx - state.trainSpeed * 35) * dt;
          bf.y += bf.vy * dt;
          bf.vy += 18 * dt;
        }
        const p = reducedMotion ? 0.3 : bf.life / bf.maxLife;
        if (!reducedMotion && p >= 1) {
          bursts.splice(i, 1);
          continue;
        }
        const fade = (1 - p) * (0.7 + 0.3 * Math.sin(time * 9 + bf.twinkle));
        ctx.fillStyle = `rgba(255, 250, 236, ${fade})`;
        ctx.beginPath();
        ctx.arc(bf.x, bf.y, bf.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore(); // End gentle carriage sway transform so frost stays locked to the Pullman glass

      // 8c. Subtle frost-sparkle click ripple right on the glass
      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        if (!reducedMotion) rp.life += dt;
        const p = reducedMotion ? 0.4 : rp.life / rp.maxLife;
        if (!reducedMotion && p >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const radius = 8 + p * 54;
        ctx.strokeStyle = `rgba(255, 240, 198, ${(1 - p) * 0.55})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 9. Cozy interior amber glass reflection + delicate crystalline corner frost
      const warmBounce = ctx.createLinearGradient(0, height * 0.72, 0, height);
      warmBounce.addColorStop(0, "rgba(245, 166, 75, 0)");
      warmBounce.addColorStop(1, "rgba(245, 166, 75, 0.17)");
      ctx.fillStyle = warmBounce;
      ctx.fillRect(0, height * 0.72, width, height * 0.28);

      const sheen = ctx.createLinearGradient(width * 0.18, 0, width * 0.56, height);
      sheen.addColorStop(0, "rgba(255, 240, 210, 0)");
      sheen.addColorStop(0.46, "rgba(255, 240, 210, 0.045)");
      sheen.addColorStop(0.54, "rgba(255, 240, 210, 0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, width, height);

      const frostScale = Math.max(0.7, Math.min(1.25, width / 820));
      drawFrostCorner(ctx, 0, 0, 1, 1, frostScale);
      drawFrostCorner(ctx, width, 0, -1, 1, frostScale);
      drawFrostCorner(ctx, 0, height, 1, -1, frostScale * 0.85);
      drawFrostCorner(ctx, width, height, -1, -1, frostScale * 0.85);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reducedMotion) drawFrame(0);
    });
    ro.observe(canvas);

    const handleStaticRedraw = () => {
      if (reducedMotion) drawFrame(0);
    };
    canvas.addEventListener("radio-detent-change", handleStaticRedraw);

    if (reducedMotion) {
      drawFrame(0);
      return () => {
        canvas.removeEventListener("radio-detent-change", handleStaticRedraw);
        ro.disconnect();
      };
    }

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      drawFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      canvas.removeEventListener("radio-detent-change", handleStaticRedraw);
      ro.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const swayDuration = `${(6.2 - channel.trainSpeed * 1.45).toFixed(2)}s`;

  return (
    <div
      className={styles.windowBay}
      data-detent={detentIndex}
      style={{ "--sway-duration": swayDuration } as React.CSSProperties}
    >
      <button
        type="button"
        className={styles.windowFrame}
        onClick={handleWindowClick}
        aria-label="Frosted Pullman observation window — click to send a shooting star and fresh snow flurry across the winter mountains"
      >
        <canvas
          ref={canvasRef}
          className={styles.windowCanvas}
          aria-hidden="true"
        />
        <div className={styles.windowBrassSash} aria-hidden="true" />
        <div className={styles.windowTag}>
          <span>{channel.milepost}</span>
          <span>{channel.name}</span>
        </div>
        <div className={styles.windowHint} aria-live="polite">
          <span className={styles.windowHintStar} aria-hidden="true">✦</span>
          <span>
            {wishCount === 0
              ? "Click glass for a shooting star"
              : wishCount === 1
                ? "1 shooting star & flurry sent"
                : `${wishCount} shooting stars & flurries sent`}
          </span>
        </div>
      </button>
      {/* Mahogany & brass valance holding the custom Brand Christmas Ornaments with gentle rail sway */}
      <div className={styles.valanceGarland}>
        <PineGarlandOrnaments variant="valance" />
      </div>
    </div>
  );
}
