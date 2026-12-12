"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { stations } from "../stations";
import type { OrnamentBrand } from "./BrandOrnaments";
import { ORNAMENT_GIFT_TAGS } from "./three-ornaments";
import { HeroTrainScene, type HeroCameraPreset } from "./HeroTrainScene";
import styles from "../home.module.css";

const CAMERA_PRESETS: ReadonlyArray<{ id: HeroCameraPreset; label: string }> = [
  { id: "viaduct", label: "Viaduct" },
  { id: "ornaments", label: "Ornaments" },
  { id: "locomotive", label: "Follow" },
];

export function InteractiveHero() {
  const [fallback, setFallback] = useState(false);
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
    dismissToast();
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
      {!fallback && (
        <HeroTrainScene
          cameraPreset={cameraPreset}
          presetTick={presetTick}
          burstSignal={burstSignal}
          onOrnamentClick={handleOrnamentClick}
          onTrainClick={triggerWhistleFlurry}
          onUnavailable={() => setFallback(true)}
        />
      )}
      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.title} hidden={cameraPreset !== "viaduct"}>
        <p className={styles.eyebrow}>Guildmas &nbsp; / &nbsp; Community railway</p>
        <h1 id="home-title" className="rail-title">
          Droid Express
          <em>Night Shift</em>
        </h1>
        <Link className="rail-action" href={stations[0].href}>
          Board the train <span aria-hidden="true">→</span>
        </Link>
      </div>
      {cameraPreset === "ornaments" && (
        <div className={styles.thanks}>
          <h2 className="rail-title">A personal thank-you</h2>
          <p>Choose an ornament to read its tag.</p>
        </div>
      )}

      <div className={styles.controls}>
        {(cameraPreset === "ornaments" || fallback) && (
          <div className={styles.tags} role="group" aria-label="Ornament gift tags">
            {(["vercel", "factory", "e2e", "omarchy"] as const).map((brand) => (
              <button key={brand} onClick={() => handleOrnamentClick(brand)}>
                {ORNAMENT_GIFT_TAGS[brand].title.split(" ")[0]}
              </button>
            ))}
          </div>
        )}
        {fallback ? (
          <p>3D is unavailable. Choose a stop above to visit the railway.</p>
        ) : (
          <div className={styles.views} role="group" aria-label="Camera views and whistle">
            {CAMERA_PRESETS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectPreset(id)}
                aria-pressed={cameraPreset === id}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={triggerWhistleFlurry}
              aria-live="polite"
              aria-label={flurryActive ? "Snow flurry active" : "Whistle and snow flurry"}
            >
              {flurryActive ? "Flurry!" : "Whistle"}
            </button>
          </div>
        )}
        {!fallback && <p>Drag to orbit · Pinch or scroll to zoom</p>}
      </div>

      {activeBrand && (
        <div className={styles.giftToast} role="status">
          <div>
            <strong>{ORNAMENT_GIFT_TAGS[activeBrand].title}</strong>
            <span>{ORNAMENT_GIFT_TAGS[activeBrand].note}</span>
          </div>
          <button onClick={dismissToast} aria-label="Dismiss gift tag">×</button>
        </div>
      )}
    </section>
  );
}
