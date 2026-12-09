"use client";

import { useEffect, useRef } from "react";
import type { RadioChannel } from "./stations-data";
import styles from "./radio.module.css";

interface OscilloscopeProps {
  channel: RadioChannel;
  reducedMotion: boolean;
  compact?: boolean;
}

export default function Oscilloscope({
  channel,
  reducedMotion,
  compact = false,
}: OscilloscopeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const channelRef = useRef<RadioChannel>(channel);
  const surgeRef = useRef(0);

  useEffect(() => {
    const changed = channelRef.current.id !== channel.id;
    channelRef.current = channel;
    if (changed) {
      surgeRef.current = 1;
    }
    canvasRef.current?.dispatchEvent(new Event("scope-redraw"));
  }, [channel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = compact ? 136 : 360;
    let height = compact ? 34 : 74;
    let phase = 0;
    let smoothNoise = 1 - channelRef.current.clarity;
    let smoothAmp = 0.45 + (channelRef.current.strength / 6) * 0.45;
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

    const draw = (dt: number) => {
      const target = channelRef.current;
      const targetNoise = 1 - target.clarity;
      const targetAmp = 0.42 + (target.strength / 6) * 0.48;
      const lerpFactor = reducedMotion ? 1 : Math.min(1, dt * 6);

      smoothNoise += (targetNoise - smoothNoise) * lerpFactor;
      smoothAmp += (targetAmp - smoothAmp) * lerpFactor;
      if (!reducedMotion) {
        phase += dt * 4.4;
        surgeRef.current = Math.max(0, surgeRef.current - dt * 2.4);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, "#0a1312");
      bg.addColorStop(1, "#0f1e1a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(216, 168, 82, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      const midY = height / 2;
      const maxSwing = height * 0.38 * smoothAmp;
      const freqCycles = 2.6 + (target.frequency - 88) * 0.14;
      const samples = compact ? 52 : 96;

      ctx.save();
      ctx.strokeStyle = "#ffd98c";
      ctx.lineWidth = compact ? 1.65 : 2;
      ctx.shadowColor = "rgba(245, 166, 75, 0.85)";
      ctx.shadowBlur = compact ? 6 : 9;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const x = u * width;
        const envelope = Math.sin(u * Math.PI);
        const carrier =
          Math.sin(u * Math.PI * 2 * freqCycles + phase) * 0.65 +
          Math.sin(u * Math.PI * 2 * (freqCycles * 1.92) - phase * 0.72) * 0.35;
        const ripple =
          Math.sin(u * 48 + phase * 5.2) * (smoothNoise * 0.55 + surgeRef.current * 0.75);
        const y = midY + (carrier + ripple) * envelope * maxSwing;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reducedMotion) draw(0);
    });
    ro.observe(canvas);

    const handleRedraw = () => {
      if (reducedMotion) draw(0);
    };
    canvas.addEventListener("scope-redraw", handleRedraw);

    if (reducedMotion) {
      draw(0);
      return () => {
        canvas.removeEventListener("scope-redraw", handleRedraw);
        ro.disconnect();
      };
    }

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      draw(dt);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      canvas.removeEventListener("scope-redraw", handleRedraw);
      ro.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [compact, reducedMotion]);

  if (compact) {
    return (
      <div className={styles.miniScopeWrap} aria-hidden="true">
        <canvas ref={canvasRef} className={styles.miniScopeCanvas} />
      </div>
    );
  }

  return (
    <div className={styles.scopeWrap} aria-hidden="true">
      <div className={styles.scopeHeader}>
        <span>CARRIER SCOPE</span>
        <span>{Math.round(channel.clarity * 100)}% LOCK</span>
      </div>
      <canvas ref={canvasRef} className={styles.scopeCanvas} />
    </div>
  );
}
