"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LOCKED_FINAL_STOP, stations, type StationCode } from "../stations";
import type { OrnamentBrand } from "./BrandOrnaments";
import { ORNAMENT_GIFT_TAGS } from "./three-ornaments";
import { HeroTrainScene, type HeroCameraPreset } from "./HeroTrainScene";
import styles from "../home.module.css";

const TICKET_SHORT_META: Record<StationCode, string> = {
  D: "Verified run · 214 PRs",
  R: "Shortwave car · Official replay",
  O: "Playable 3D gingerbread world",
  I: "Local #16481 · Upstream pending",
};

const CAMERA_PRESETS: ReadonlyArray<{ id: HeroCameraPreset; label: string }> = [
  { id: "viaduct", label: "Viaduct Sweep" },
  { id: "ornaments", label: "Ornaments Arch" },
  { id: "locomotive", label: "Locomotive" },
];

type ActiveToast =
  | { kind: "ornament"; brand: OrnamentBrand }
  | { kind: "locked-stop" };

export function InteractiveHero() {
  const [cameraPreset, setCameraPreset] = useState<HeroCameraPreset>("viaduct");
  const [presetTick, setPresetTick] = useState(0);
  const [burstSignal, setBurstSignal] = useState(0);
  const [flurryActive, setFlurryActive] = useState(false);
  const [activeToast, setActiveToast] = useState<ActiveToast | null>(null);

  const flurryTimerRef = useRef<number | null>(null);
  const tagTimerRef = useRef<number | null>(null);

  const dismissToast = () => {
    setActiveToast(null);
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
    if (!activeToast) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissToast();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeToast]);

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
    setActiveToast({ kind: "ornament", brand });
    if (tagTimerRef.current !== null) window.clearTimeout(tagTimerRef.current);
    tagTimerRef.current = window.setTimeout(() => {
      setActiveToast(null);
      tagTimerRef.current = null;
    }, 5200);
  };

  const handleLockedStopClick = () => {
    setActiveToast({ kind: "locked-stop" });
    if (tagTimerRef.current !== null) window.clearTimeout(tagTimerRef.current);
    tagTimerRef.current = window.setTimeout(() => {
      setActiveToast(null);
      tagTimerRef.current = null;
    }, 5500);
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

      {/* Heirloom Parchment Gift-Tag Toast on 3D Ornament Click or Locked Final D Stop */}
      {activeToast && (
        <div className={styles.giftToast} role="status" aria-live="polite">
          <span className={styles.giftToastEyelet} aria-hidden="true" />
          <div>
            {activeToast.kind === "ornament" ? (
              <>
                <strong className={styles.giftToastTitle}>
                  {ORNAMENT_GIFT_TAGS[activeToast.brand].title}
                </strong>
                <span className={styles.giftToastNote}>
                  {ORNAMENT_GIFT_TAGS[activeToast.brand].note} — a personal Night Shift thank-you
                </span>
              </>
            ) : (
              <>
                <span className={styles.giftToastKicker}>
                  {LOCKED_FINAL_STOP.kicker}
                </span>
                <strong className={styles.giftToastTitle}>
                  {LOCKED_FINAL_STOP.toastTitle}
                </strong>
                <span className={styles.giftToastNote}>
                  {LOCKED_FINAL_STOP.toastNote}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            className={styles.giftToastClose}
            onClick={dismissToast}
            aria-label={
              activeToast.kind === "ornament" ? "Dismiss gift tag" : "Dismiss notice"
            }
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
          {stations.map(({ code, href, name }) => (
            <li key={code}>
              <Link
                href={href}
                className={`${styles.dockTicket} ${
                  code === "O" ? styles.dockTicketFeatured : ""
                }`.trim()}
              >
                <span className={styles.dockStamp} aria-hidden="true">
                  {code}
                </span>
                <span className={styles.dockInfo}>
                  <strong>{name}</strong>
                  <small>{TICKET_SHORT_META[code]}</small>
                </span>
                <span className={styles.dockArrow} aria-hidden="true">
                  →
                </span>
              </Link>
            </li>
          ))}

          <li key="D-final">
            <button
              type="button"
              onClick={handleLockedStopClick}
              aria-label={`Stop ${LOCKED_FINAL_STOP.code}: ${LOCKED_FINAL_STOP.name} — locked until December 10th`}
              aria-expanded={activeToast?.kind === "locked-stop"}
              className={`${styles.dockTicket} ${styles.dockTicketLocked}`.trim()}
            >
              <span className={styles.dockStamp} aria-hidden="true">
                {LOCKED_FINAL_STOP.code}
              </span>
              <span className={styles.dockInfo}>
                <strong>{LOCKED_FINAL_STOP.name}</strong>
                <small>{LOCKED_FINAL_STOP.shortMeta}</small>
              </span>
              <span className={styles.dockLock} aria-hidden="true">
                <svg
                  viewBox="0 0 16 16"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="7.2" width="10" height="7" rx="1.8" />
                  <path d="M5.2 7.2V5.1a2.8 2.8 0 0 1 5.6 0v2.1" />
                </svg>
              </span>
            </button>
          </li>
        </ol>
      </div>
    </section>
  );
}
