"use client";

import ScenePreview, { SceneLink } from "./ScenePreview";
import { useEffect, useRef, useState } from "react";
import { stations } from "../stations";
import type { OrnamentBrand } from "./BrandOrnaments";
import { ORNAMENT_GIFT_TAGS } from "./three-ornaments";
import { HeroTrainScene, type HeroCameraPreset } from "./HeroTrainScene";
import styles from "../home.module.css";

export function InteractiveHero() {
  const [ready, setReady] = useState(false);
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

  const gallery = cameraPreset === "ornaments" && !fallback;
  const following = cameraPreset === "locomotive" && !fallback;
  const home = cameraPreset === "viaduct" || fallback;

  return (
    <section
      className={styles.worldStage}
      aria-labelledby="home-title"
      data-scene-ready={ready && !fallback}
      data-scene-failed={fallback}
    >
      <ScenePreview scene="home" ready={ready} failed={fallback} />
      {!fallback && (
        <HeroTrainScene
          cameraPreset={cameraPreset}
          presetTick={presetTick}
          burstSignal={burstSignal}
          onOrnamentClick={handleOrnamentClick}
          onTrainClick={triggerWhistleFlurry}
          onReady={() => setReady(true)}
          onUnavailable={() => setFallback(true)}
        />
      )}
      <div className={styles.vignette} data-scene-ui aria-hidden="true" />
      <div className={styles.title} data-scene-ui hidden={!home}>
        <p className={styles.eyebrow}>Guildmas &nbsp; / &nbsp; Community railway</p>
        <h1 id="home-title" className="rail-title">
          Droid Express
          <em>Night Shift</em>
        </h1>
        <SceneLink className="rail-action" scene={stations[0].id} href={stations[0].href}>
          Board the train <span aria-hidden="true">→</span>
        </SceneLink>
      </div>
      {gallery && (
        <div className={styles.thanks} data-scene-ui>
          <h2 className="rail-title">A personal thank-you</h2>
          <p>Choose an ornament to read its tag.</p>
        </div>
      )}

      <div className={styles.controls} data-scene-ui>
        {fallback ? (
          <>
            <div className={styles.tags} role="group" aria-label="Ornament gift tags">
              {(["vercel", "factory", "e2e", "omarchy"] as const).map((brand) => (
                <button key={brand} onClick={() => handleOrnamentClick(brand)}>
                  {ORNAMENT_GIFT_TAGS[brand].title.split(" ")[0]}
                </button>
              ))}
            </div>
            <p>3D is unavailable. Choose a stop above to visit the railway.</p>
          </>
        ) : (
          <>
            <form
              className={styles.views}
              aria-label="Camera views"
              action={(data) => {
                const preset = data.get("view");
                if (preset === "locomotive" || preset === "ornaments" || preset === "viaduct") {
                  handleSelectPreset(preset);
                }
              }}
            >
              <button name="view" value={following ? "viaduct" : "locomotive"}>
                {following ? "Back to viaduct" : "Follow train"}
              </button>
              <button name="view" value={gallery ? "viaduct" : "ornaments"}>
                {gallery ? "Back to viaduct" : "Ornaments"}
              </button>
            </form>
            <p role="status" data-active={flurryActive && !gallery}>
              {gallery ? "" : flurryActive ? "Whistle · Snow flurry!" : "Tap the train to whistle · Drag to orbit"}
            </p>
          </>
        )}
      </div>

      {activeBrand && (
        <div className={styles.giftToast} data-scene-ui role="status">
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
