"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { stations, type StationHref } from "../stations";
import type { OrnamentBrand } from "./BrandOrnaments";
import { ORNAMENT_GIFT_TAGS } from "./three-ornaments";
import { HeroTrainScene, type HeroCameraPreset } from "./HeroTrainScene";
import styles from "../home.module.css";

const TICKET_SHORT_META: Record<StationHref, string> = {
  "/stops/d": "Verified run · 214 PRs",
  "/stops/r": "Shortwave car · Official replay",
  "/stops/o": "Playable 3D gingerbread world",
  "/stops/i": "Local #16481 · Upstream pending",
  "/stops/finale": "Cozy 3D gingerbread house · Click door",
};

const CAMERA_PRESETS: ReadonlyArray<{ id: HeroCameraPreset; label: string }> = [
  { id: "viaduct", label: "Viaduct Sweep" },
  { id: "ornaments", label: "Ornaments Arch" },
  { id: "locomotive", label: "Locomotive" },
];

export function InteractiveHero() {
  const [cameraPreset, setCameraPreset] = useState<HeroCameraPreset>("viaduct");
  const [presetTick, setPresetTick] = useState(0);
  const [burstSignal, setBurstSignal] = useState(0);
  const [flurryActive, setFlurryActive] = useState(false);
  const [activeBrand, setActiveBrand] = useState<OrnamentBrand | null>(null);

  const flurryTimerRef = useRef<number | null>(null);
  const tagTimerRef = useRef<number | null>(null);

  const dismissToast = () => {
    setActiveBrand(null);
    if (tagTimerRef.current !== null) {
      window.clearTimeout(tagTimerRef.current);
      tagTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (flurryTimerRef.current !== null) window.clearTimeout(flurryTimerRef.current);
      if (tagTimerRef.current !== null) window.clearTimeout(tagTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activeBrand) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissToast();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeBrand]);

  const handleSelectPreset = (id: HeroCameraPreset) => {
    setCameraPreset(id);
    setPresetTick((n) => n + 1);
  };

  const triggerWhistleFlurry = () => {
    setBurstSignal((n) => n + 1);
    setFlurryActive(true);
    if (flurryTimerRef.current !== null) window.clearTimeout(flurryTimerRef.current);
    flurryTimerRef.current = window.setTimeout(() => {
      setFlurryActive(false);
    }, 3200);
  };

  const handleOrnamentClick = (brand: OrnamentBrand) => {
    setActiveBrand(brand);
    if (tagTimerRef.current !== null) window.clearTimeout(tagTimerRef.current);
    tagTimerRef.current = window.setTimeout(() => {
      setActiveBrand(null);
      tagTimerRef.current = null;
    }, 5200);
  };

  return (
    <section className={styles.worldStage} aria-labelledby="home-title">
      {/* Full 100vw × 100vh Interactive 3D Three.js World */}
      <div className={styles.canvasLayer}>
        <HeroTrainScene
          cameraPreset={cameraPreset}
          presetTick={presetTick}
          burstSignal={burstSignal}
          onOrnamentClick={handleOrnamentClick}
          onTrainClick={triggerWhistleFlurry}
        />
      </div>

      {/* Subtle corner vignette for HUD legibility while keeping 90% of canvas pure cinema */}
      <div className={styles.worldVignette} aria-hidden="true" />

      {/* Floating Lower-Left Editorial Title */}
      <div className={styles.titleOverlay}>
        <p className={styles.eyebrow}>
          <span className={styles.eyebrowDot} aria-hidden="true" />
          Guildmas Community Line · Midnight Service
        </p>
        <h1 id="home-title" className={styles.heroTitle}>
          Droid Express: <em>Night Shift</em>
        </h1>
        <p className={styles.heroSub}>
          Drag to orbit · Click any 3D arch ornament or steam train
        </p>
      </div>

      {/* Floating Lower-Right Camera Presets & Playful Whistle Action */}
      <div className={styles.controlsOverlay}>
        <div
          className={styles.presetPill}
          role="group"
          aria-label="3D camera viewpoints"
        >
          {CAMERA_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPreset(p.id)}
              className={`${styles.presetBtn} ${
                cameraPreset === p.id ? styles.presetBtnActive : ""
              }`.trim()}
              aria-pressed={cameraPreset === p.id}
            >
              {p.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={triggerWhistleFlurry}
          className={`${styles.whistleBtn} ${
            flurryActive ? styles.whistleBtnActive : ""
          }`.trim()}
          aria-live="polite"
        >
          <span aria-hidden="true">✦</span>
          {flurryActive ? "Whistle & Flurry Active!" : "Blow Whistle & Snow Flurry"}
        </button>
      </div>

      {/* Heirloom Parchment Gift-Tag Toast on 3D Ornament Click */}
      {activeBrand && (
        <div className={styles.giftToast} role="status" aria-live="polite">
          <span className={styles.giftToastEyelet} aria-hidden="true" />
          <div>
            <strong className={styles.giftToastTitle}>
              {ORNAMENT_GIFT_TAGS[activeBrand].title}
            </strong>
            <span className={styles.giftToastNote}>
              {ORNAMENT_GIFT_TAGS[activeBrand].note} — a personal Night Shift thank-you
            </span>
          </div>
          <button
            type="button"
            className={styles.giftToastClose}
            onClick={dismissToast}
            aria-label="Dismiss gift tag"
          >
            ×
          </button>
        </div>
      )}

      {/* Floating Bottom Golden-Ticket Dock — Five Stops on the Night Shift (D · R · O · I · D) */}
      <div className={styles.dockWrap}>
        <div className={styles.dockHeader}>
          <span className={styles.dockKicker}>
            Five Stops on the Night Shift · D · R · O · I · D
          </span>
          <span className={styles.dockCredit}>
            Unofficial Guildmas community entry · Ornaments are a personal thank-you
          </span>
        </div>

        <ol className={styles.ticketDock} role="list">
          {stations.map(({ id, code, href, name }) => {
            const accentClass =
              id === "finale"
                ? styles.dockTicketFinale
                : id === "o"
                  ? styles.dockTicketFeatured
                  : "";
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={`${styles.dockTicket} ${accentClass}`.trim()}
                >
                  <span className={styles.dockStamp} aria-hidden="true">
                    {code}
                  </span>
                  <span className={styles.dockInfo}>
                    <strong>{name}</strong>
                    <small>{TICKET_SHORT_META[href]}</small>
                  </span>
                  <span className={styles.dockArrow} aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
