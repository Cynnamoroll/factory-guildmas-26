"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrandOrnament, type OrnamentBrand } from "../../components/BrandOrnaments";
import {
  CAMERA_PRESETS,
  CONSIGNMENT_ORDER,
  ROUTES,
  TIMINGS,
  routeById,
  routeIndexById,
  type CameraPresetId,
  type SwitchId,
} from "./routes";
import type { ScreenMarker, SkyMood, TreeLightMode, VillageSceneHandle } from "./village";
import { VillageAudio } from "./village-audio";
import styles from "./junction.module.css";

const SKY_MOOD_ORDER: readonly SkyMood[] = ["midnight", "starlight", "alpenglow"];

const SKY_MOOD_LABELS: Record<SkyMood, { short: string; full: string }> = {
  midnight: { short: "Aurora", full: "Midnight Aurora" },
  starlight: { short: "Starlight", full: "Starlight Frost" },
  alpenglow: { short: "Alpenglow", full: "Golden Alpenglow" },
};

const TREE_MODE_LABELS: Record<TreeLightMode, string> = {
  candlelight: "Warm Candlelight",
  aurora: "Northern Aurora",
  peppermint: "Peppermint Twinkle",
  golden: "Golden Cascade",
};

const BRAND_SOUND_SEEDS: Record<OrnamentBrand, number> = {
  vercel: 0,
  factory: 1,
  e2e: 2,
  omarchy: 3,
};

const ORNAMENT_SPOTLIGHTS: Record<OrnamentBrand, { title: string; tag: string; detail: string }> = {
  vercel: {
    title: "Vercel",
    tag: "Obsidian Pyramid Finial",
    detail: "Deployed for the Night Shift — smoked obsidian glass & mirror silver.",
  },
  factory: {
    title: "Factory",
    tag: "Brushed-Copper Starburst",
    detail: "Built in parallel with Droid — warm copper & gold heirloom medallion.",
  },
  e2e: {
    title: "E2E (e2e.com)",
    tag: "Frosted Emerald Bauble",
    detail: "Verified like a real rider — blown pine-emerald glass with frost pixel snowflake.",
  },
  omarchy: {
    title: "Omarchy",
    tag: "Nordic Sage Enamel Locket",
    detail: "Powered on Linux night & day — matte sage & charcoal labyrinth medallion.",
  },
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function probeWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

export default function Junction() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<VillageSceneHandle | null>(null);
  const audioRef = useRef<VillageAudio | null>(null);
  const timersRef = useRef<number[]>([]);
  const spotlightTimerRef = useRef<number | null>(null);
  const flurryTimerRef = useRef<number | null>(null);
  const fireworksTimerRef = useRef<number | null>(null);
  const viewToggleRef = useRef<HTMLButtonElement | null>(null);
  const inTransitRef = useRef(false);

  const [selectedSwitch, setSelectedSwitch] = useState<SwitchId>("a");
  const [delivered, setDelivered] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [inTransit, setInTransit] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId | null>("overview");
  const [markers, setMarkers] = useState<ScreenMarker[]>([]);
  const [viewMode, setViewMode] = useState<"3d" | "map">("3d");
  const [webglFailed, setWebglFailed] = useState(false);
  const [inside, setInside] = useState(false);
  const [explore, setExplore] = useState(false);
  const [ready, setReady] = useState(false);
  const entranceRef = useRef<HTMLButtonElement>(null);
  const exitRef = useRef<HTMLButtonElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [flurryActive, setFlurryActive] = useState(false);
  const [fireworksActive, setFireworksActive] = useState(false);
  const [skyMood, setSkyMood] = useState<SkyMood>("midnight");
  const [soundEnabled, setSoundEnabled] = useState(false);

  const getAudio = useCallback((): VillageAudio => {
    if (!audioRef.current) {
      audioRef.current = new VillageAudio();
    }
    return audioRef.current;
  }, []);
  const [spotlight, setSpotlight] = useState<{
    brand: OrnamentBrand;
    source: "tree" | "archway" | "topper";
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Choose the matching track, then dispatch the Express."
  );
  const [mapTrainBranch, setMapTrainBranch] = useState<SwitchId>("a");
  const [mapTrainPhase, setMapTrainPhase] = useState<"depot" | "outbound" | "arrived">("depot");

  useEffect(() => {
    inTransitRef.current = inTransit;
  }, [inTransit]);

  const deliveredCount = delivered.filter(Boolean).length;
  const allDelivered = deliveredCount === 3;

  const currentConsignmentRouteIndex = useMemo(() => {
    for (const idx of CONSIGNMENT_ORDER) {
      if (!delivered[idx]) return idx;
    }
    return null;
  }, [delivered]);

  const currentConsignment =
    currentConsignmentRouteIndex !== null ? ROUTES[currentConsignmentRouteIndex] : null;

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) {
      window.clearTimeout(t);
    }
    timersRef.current = [];
  }, []);

  const showOrnamentSpotlight = useCallback(
    (brand: OrnamentBrand, source: "tree" | "archway" | "topper") => {
      if (spotlightTimerRef.current !== null) {
        window.clearTimeout(spotlightTimerRef.current);
      }
      setSpotlight({ brand, source });
      const info = ORNAMENT_SPOTLIGHTS[brand];
      const place =
        source === "topper"
          ? "crowning the Grand Village Tree"
          : source === "archway"
            ? "on the Station Archway"
            : "on the Grand Village Tree";
      setStatusMessage(`${info.title} ornament ${place} — ${info.detail}`);
      spotlightTimerRef.current = window.setTimeout(() => {
        setSpotlight(null);
      }, 5200);
    },
    []
  );

  useEffect(() => {
    const rm = prefersReducedMotion();
    setReducedMotion(rm);
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const onChange = () => {
      setReducedMotion(mq.matches);
      sceneRef.current?.setReducedMotion(mq.matches);
    };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (viewMode !== "3d" || webglFailed) return;
    const el = stageRef.current;
    if (!el) return;

    if (!probeWebGL()) {
      setWebglFailed(true);
      setViewMode("map");
      return;
    }

    let cancelled = false;
    let handle: VillageSceneHandle | null = null;

    import("./village")
      .then(({ mountVillageScene }) => {
        if (cancelled || !stageRef.current) return;
        try {
          handle = mountVillageScene(stageRef.current, {
            onMarkers: (m) => setMarkers(m),
            onContextLost: () => {
              setWebglFailed(true);
              setViewMode("map");
              setStatusMessage("3D context unavailable — switched seamlessly to the alpine Track Map.");
            },
            onCameraPresetChange: (preset) => setActivePreset(preset),
            onLandmarkClick: (id) => {
              const r = routeById(id);
              if (!inTransitRef.current) {
                setSelectedSwitch(id);
              }
              if (id === "b") {
                getAudio().playBellToll();
              } else {
                getAudio().playHearthWarmth();
              }
              setStatusMessage(r.interactiveNote);
            },
            onOrnamentClick: (brand, source) => {
              getAudio().playMusicBox(BRAND_SOUND_SEEDS[brand]);
              showOrnamentSpotlight(brand, source);
            },
            onSnowmanClick: () => {
              getAudio().playMusicBox(4);
              setStatusMessage("Snowman twirls and tips his top hat in a puff of frosty sparkles!");
            },
            onTreeLightModeChange: (mode) => {
              const modeSeed = Object.keys(TREE_MODE_LABELS).indexOf(mode);
              getAudio().playMusicBox(Math.max(0, modeSeed));
              setStatusMessage(`Grand Tree light show shimmered to ${TREE_MODE_LABELS[mode]}!`);
            },
            onLocomotiveWhistle: () => {
              getAudio().playWhistle();
              setStatusMessage("Droid Express sounds its warm brass steam whistle into the night!");
            },
            onSwitchStandClick: (nextId) => {
              getAudio().playSwitchClack();
              setSelectedSwitch(nextId);
              const r = routeById(nextId);
              setStatusMessage(`Brass semaphore thrown to Track ${r.code} — ${r.name}.`);
            },
          });
          sceneRef.current = handle;
          handle.setReducedMotion(prefersReducedMotion());
          handle.setInside(inside, true);
          setReady(true);
          handle.setSwitch(selectedSwitch);
          handle.setDelivered(delivered);
          handle.setSkyMood(skyMood);
          if (currentConsignment) {
            handle.setActiveConsignmentColor(currentConsignment.accent);
          }
        } catch {
          setWebglFailed(true);
          setViewMode("map");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWebglFailed(true);
          setViewMode("map");
        }
      });

    return () => {
      cancelled = true;
      handle?.dispose();
      setReady(false);
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, webglFailed]);

  useEffect(() => {
    sceneRef.current?.setSwitch(selectedSwitch);
  }, [selectedSwitch]);

  useEffect(() => {
    sceneRef.current?.setDelivered(delivered);
  }, [delivered]);

  useEffect(() => {
    sceneRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    sceneRef.current?.setSkyMood(skyMood);
  }, [skyMood]);

  useEffect(() => {
    if (currentConsignment) {
      sceneRef.current?.setActiveConsignmentColor(currentConsignment.accent);
    }
  }, [currentConsignment]);

  useEffect(() => {
    return () => {
      clearTimers();
      if (spotlightTimerRef.current !== null) window.clearTimeout(spotlightTimerRef.current);
      if (flurryTimerRef.current !== null) window.clearTimeout(flurryTimerRef.current);
      if (fireworksTimerRef.current !== null) window.clearTimeout(fireworksTimerRef.current);
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [clearTimers]);

  const handleSelectSwitch = useCallback(
    (id: SwitchId) => {
      if (inTransit) return;
      getAudio().playSwitchClack();
      setSelectedSwitch(id);
      const r = routeById(id);
      setStatusMessage(`Switch thrown to Track ${r.code} — ${r.name}.`);
    },
    [getAudio, inTransit]
  );

  const handlePinClick = useCallback(
    (id: SwitchId) => {
      if (inTransit) return;
      setSelectedSwitch(id);
      sceneRef.current?.triggerLandmarkEffect(id);
      if (id === "b") {
        getAudio().playBellToll();
      } else {
        getAudio().playHearthWarmth();
      }
      setStatusMessage(routeById(id).interactiveNote);
    },
    [getAudio, inTransit]
  );

  const handleCameraPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleSnowFlurry = useCallback(() => {
    sceneRef.current?.triggerSnowFlurry();
    getAudio().playSnowglobeWhoosh();
    setFlurryActive(true);
    setStatusMessage("A fresh flurry over Gingerbread Junction!");
    if (flurryTimerRef.current !== null) {
      window.clearTimeout(flurryTimerRef.current);
    }
    flurryTimerRef.current = window.setTimeout(() => {
      setFlurryActive(false);
    }, 5200);
  }, [getAudio]);

  const handleCycleSkyMood = useCallback(() => {
    setSkyMood((prev) => {
      const next = SKY_MOOD_ORDER[(SKY_MOOD_ORDER.indexOf(prev) + 1) % SKY_MOOD_ORDER.length];
      getAudio().playMusicBox(SKY_MOOD_ORDER.indexOf(next));
      setStatusMessage(`Sky mood shifted to ${SKY_MOOD_LABELS[next].full}.`);
      return next;
    });
  }, [getAudio]);

  const handleFireworks = useCallback(() => {
    sceneRef.current?.triggerFireworksShow();
    getAudio().playFireworkPop();
    setFireworksActive(true);
    setStatusMessage("Aerial fireworks burst above the moonlit alpine peaks!");
    if (fireworksTimerRef.current !== null) {
      window.clearTimeout(fireworksTimerRef.current);
    }
    fireworksTimerRef.current = window.setTimeout(() => {
      setFireworksActive(false);
    }, 4200);
  }, [getAudio]);

  const handleWhistle = useCallback(() => {
    sceneRef.current?.triggerLocomotiveWhistle();
    getAudio().playWhistle();
    setStatusMessage("Droid Express sounds its warm brass steam whistle into the night!");
  }, [getAudio]);

  const handleToggleSound = useCallback(() => {
    const next = !soundEnabled;
    getAudio().setEnabled(next);
    setStatusMessage(next ? "Village sounds enabled." : "Audio muted.");
    setSoundEnabled(next);
  }, [getAudio, soundEnabled]);

  const handleReset = useCallback(() => {
    clearTimers();
    sceneRef.current?.cancelTrip();
    setInTransit(false);
    setDelivered([false, false, false]);
    setSelectedSwitch("a");
    setMapTrainPhase("depot");
    setSpotlight(null);
    setStatusMessage("Waybill reset. Throw a switch and dispatch the first consignment.");
    if (viewMode === "3d") {
      setActivePreset("overview");
      sceneRef.current?.setCameraPreset("overview");
    }
  }, [clearTimers, viewMode]);

  const handleDispatch = useCallback(() => {
    if (inTransit) return;
    if (allDelivered || !currentConsignment || currentConsignmentRouteIndex === null) {
      handleReset();
      return;
    }

    const chosenIdx = routeIndexById(selectedSwitch);
    const chosenRoute = ROUTES[chosenIdx];
    const willDeliver = chosenIdx === currentConsignmentRouteIndex;
    const instant = reducedMotion || viewMode === "map";

    setInTransit(true);
    setMapTrainBranch(selectedSwitch);
    setMapTrainPhase("outbound");
    setStatusMessage(`Night Express departing on Track ${chosenRoute.code} toward ${chosenRoute.name}…`);
    getAudio().playWhistle();

    sceneRef.current?.startTrip(selectedSwitch, willDeliver);

    if (instant) {
      const doneTimer = window.setTimeout(
        () => {
          if (willDeliver) {
            setDelivered((prev) => {
              const next: [boolean, boolean, boolean] = [...prev];
              next[chosenIdx] = true;
              const total = next.filter(Boolean).length;
              setStatusMessage(
                total === 3
                  ? "All 3 parcels delivered! Golden fireworks, aurora, and the Grand Village Tree light up the valley!"
                  : chosenRoute.deliveredNote
              );
              return next;
            });
          } else {
            setStatusMessage(chosenRoute.wrongHint);
          }
          setMapTrainPhase("depot");
          setInTransit(false);
        },
        viewMode === "map" && !reducedMotion ? 650 : 40
      );
      timersRef.current.push(doneTimer);
      return;
    }

    if (willDeliver) {
      const arriveTimer = window.setTimeout(() => {
        setMapTrainPhase("arrived");
        setStatusMessage(
          `Transferring ${currentConsignment.parcel} onto the ${chosenRoute.name} porch…`
        );
      }, TIMINGS.arrivalMs);

      const deliverTimer = window.setTimeout(
        () => {
          setDelivered((prev) => {
            const next: [boolean, boolean, boolean] = [...prev];
            next[chosenIdx] = true;
            const total = next.filter(Boolean).length;
            if (total === 3) {
              getAudio().playFireworkPop();
            } else {
              getAudio().playMusicBox(chosenIdx + 1);
            }
            setStatusMessage(
              total === 3
                ? "All 3 parcels delivered! Golden fireworks, aurora, and the Grand Village Tree light up the valley!"
                : chosenRoute.deliveredNote
            );
            return next;
          });
        },
        TIMINGS.arrivalMs + Math.round(TIMINGS.transferMs * 0.85)
      );

      const finishTimer = window.setTimeout(() => {
        setMapTrainPhase("depot");
        setInTransit(false);
      }, TIMINGS.deliveryMs);

      timersRef.current.push(arriveTimer, deliverTimer, finishTimer);
    } else {
      const wrongTimer = window.setTimeout(
        () => {
          setStatusMessage(chosenRoute.wrongHint);
        },
        Math.round(TIMINGS.tripMs * 0.52)
      );

      const finishTimer = window.setTimeout(() => {
        setMapTrainPhase("depot");
        setInTransit(false);
      }, TIMINGS.tripMs);

      timersRef.current.push(wrongTimer, finishTimer);
    }
  }, [
    allDelivered,
    currentConsignment,
    currentConsignmentRouteIndex,
    getAudio,
    handleReset,
    inTransit,
    reducedMotion,
    selectedSwitch,
    viewMode,
  ]);

  const handleToggleView = useCallback(() => {
    if (webglFailed) return;
    setSpotlight(null);
    setExplore(false);
    setActivePreset("overview");
    setViewMode((prev) => (prev === "3d" ? "map" : "3d"));
    requestAnimationFrame(() => viewToggleRef.current?.focus());
  }, [webglFailed]);

  const exterior = !inside && viewMode === "3d" && !webglFailed;
  function visit(value: boolean) {
    sceneRef.current?.setInside(value);
    setInside(value);
    setExplore(false);
    setSpotlight(null);
    requestAnimationFrame(() => (value ? exitRef : entranceRef).current?.focus({ preventScroll: true }));
  }

  return (
    <section
      className={styles.world}
      data-exterior={exterior}
      data-ready={ready}
      aria-label="Stop O: Gingerbread Junction"
      data-mode={viewMode}
      data-finale={allDelivered ? "true" : "false"}
      data-flurry={flurryActive ? "true" : "false"}
    >
      {viewMode === "3d" && !webglFailed ? (
        <>
          <div
            ref={stageRef}
            className={styles.canvasHost}
            aria-label={
              exterior
                ? "Gingerbread village under glass, with a working clockwork train"
                : "Interactive 3D Gingerbread Village world. Drag to orbit, scroll to zoom, click buildings or ornaments to interact."
            }
          />

          <div className={styles.pinLayer} hidden={exterior}>
            {!explore &&
              !inTransit &&
              activePreset === "overview" &&
              markers.map((m) => {
                const idx = routeIndexById(m.id);
                const route = ROUTES[idx];
                const isSelected = selectedSwitch === m.id;
                const isDone = delivered[idx];
                if (!m.visible) return null;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={styles.pin}
                    data-selected={isSelected ? "true" : "false"}
                    data-delivered={isDone ? "true" : "false"}
                    style={{
                      transform: `translate(${Math.round(m.x)}px, ${Math.round(m.y)}px) translate(-50%, -50%)`,
                    }}
                    onClick={() => handlePinClick(m.id)}
                    disabled={inTransit}
                    aria-label={`Select Track ${m.code}: ${route.name}${isDone ? " (delivered)" : ""}`}
                  >
                    <span className={styles.pinCode}>{isDone ? "✓" : m.code}</span>
                  </button>
                );
              })}
          </div>
        </>
      ) : (
        <TrackMapFallback
          selectedSwitch={selectedSwitch}
          delivered={delivered}
          allDelivered={allDelivered}
          inTransit={inTransit}
          trainBranch={mapTrainBranch}
          trainPhase={mapTrainPhase}
          webglUnavailable={webglFailed}
          flurryActive={flurryActive}
          onSelectSwitch={handleSelectSwitch}
        />
      )}

      {exterior ? (
        <div className={styles.invitation}>
          <h1 className="rail-title">
            Gingerbread
            <br />
            Junction
          </h1>
          <div className={styles.inviteActions}>
            <button
              type="button"
              className="rail-action"
              ref={entranceRef}
              onClick={() => visit(true)}
              disabled={!ready}
            >
              {ready ? "Enter village" : "Winding up…"}
            </button>
            <button
              type="button"
              className="rail-secondary"
              onClick={handleSnowFlurry}
              disabled={!ready}
              aria-label="Shake snow globe"
            >
              {flurryActive ? "Snowing…" : "Shake"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className={styles.topbar}>
            {viewMode === "3d" ? (
              <button ref={exitRef} className="rail-secondary" onClick={() => visit(false)}>
                Back to globe
              </button>
            ) : (
              <h1 className="rail-title">Track map</h1>
            )}
            <div className={styles.tools}>
              <button
                type="button"
                ref={viewToggleRef}
                onClick={handleToggleView}
                disabled={webglFailed}
                aria-pressed={viewMode === "map"}
              >
                {webglFailed ? "3D unavailable" : viewMode === "3d" ? "Track Map" : "3D World"}
              </button>
              <button
                type="button"
                onClick={handleToggleSound}
                aria-pressed={soundEnabled}
                aria-label={
                  soundEnabled ? "Mute snowglobe sound effects" : "Enable cozy snowglobe sound effects"
                }
              >
                Sound {soundEnabled ? "on" : "off"}
              </button>
              {viewMode === "3d" && (
                <button
                  type="button"
                  aria-expanded={explore}
                  aria-controls="village-controls"
                  onClick={() => {
                    setExplore(!explore);
                    if (!inTransit)
                      setStatusMessage(
                        explore
                          ? "Choose the matching track, then dispatch the Express."
                          : "Drag to orbit. Tap the village, train or tree to play."
                      );
                  }}
                >
                  {explore ? "Deliveries" : "Explore"}
                </button>
              )}
            </div>
          </div>

          {spotlight && viewMode === "3d" && (
            <aside
              className={styles.spotlightCard}
              role="note"
              aria-label={`${ORNAMENT_SPOTLIGHTS[spotlight.brand].title} ornament gift tag`}
            >
              <BrandOrnament brand={spotlight.brand} size={42} stringHeight={8} showTagOnHover={false} />
              <div>
                <strong>{ORNAMENT_SPOTLIGHTS[spotlight.brand].title}</strong>
                <em>{ORNAMENT_SPOTLIGHTS[spotlight.brand].tag}</em>
                <p>{ORNAMENT_SPOTLIGHTS[spotlight.brand].detail}</p>
              </div>
              <button type="button" onClick={() => setSpotlight(null)} aria-label="Close ornament note">
                ×
              </button>
            </aside>
          )}

          <div className={styles.footer} id="village-controls">
            {explore && viewMode === "3d" ? (
              <div className={styles.explore}>
                <div className={styles.options} role="group" aria-label="Camera views">
                  {CAMERA_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      aria-pressed={activePreset === preset.id}
                      aria-label={preset.label}
                      onClick={() => handleCameraPreset(preset.id)}
                    >
                      {preset.id === "tree" ? "Tree" : preset.shortLabel}
                    </button>
                  ))}
                </div>
                <div className={styles.options} role="group" aria-label="Snowglobe interactive controls">
                  <button onClick={handleSnowFlurry} aria-label="Shake snowglobe">
                    {flurryActive ? "Snowing…" : "Shake"}
                  </button>
                  <button
                    onClick={handleCycleSkyMood}
                    aria-label={`Cycle sky mood, currently ${SKY_MOOD_LABELS[skyMood].full}`}
                  >
                    {SKY_MOOD_LABELS[skyMood].short}
                  </button>
                  <button onClick={handleFireworks} aria-pressed={fireworksActive}>
                    Fireworks
                  </button>
                  <button onClick={handleWhistle}>Whistle</button>
                  <button onClick={() => sceneRef.current?.playSnowman()}>Snowman</button>
                  <button onClick={() => sceneRef.current?.cycleTreeLightMode()}>Tree lights</button>
                </div>
                {activePreset === "tree" && (
                  <div className={styles.options} role="group" aria-label="Ornament gift tags">
                    {(Object.keys(ORNAMENT_SPOTLIGHTS) as OrnamentBrand[]).map((brand) => (
                      <button
                        key={brand}
                        onClick={() => {
                          sceneRef.current?.triggerOrnamentSpotlight(brand);
                          showOrnamentSpotlight(brand, "tree");
                          getAudio().playMusicBox(BRAND_SOUND_SEEDS[brand]);
                        }}
                        aria-label={`${ORNAMENT_SPOTLIGHTS[brand].title} ornament`}
                      >
                        {brand === "e2e" ? "E2E" : ORNAMENT_SPOTLIGHTS[brand].title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className={styles.waybill}>
                <div className={styles.manifest}>
                  <div className={styles.parcel}>
                    <span>{deliveredCount}/3 delivered</span>
                    {!allDelivered && (
                      <button onClick={handleReset} aria-label="Reset deliveries">
                        Reset
                      </button>
                    )}
                  </div>
                  <h2>{allDelivered ? "Every parcel delivered!" : currentConsignment?.parcel}</h2>
                  <p>
                    {allDelivered
                      ? "The Night Shift is complete. Merry Christmas!"
                      : currentConsignment?.clue}
                  </p>
                </div>
                {!allDelivered && (
                  <div className={styles.switchRow} role="radiogroup" aria-label="Track switches">
                    {ROUTES.map((route, idx) => (
                      <button
                        key={route.id}
                        type="button"
                        role="radio"
                        aria-checked={selectedSwitch === route.id}
                        aria-label={`Track ${route.code}: ${route.name}${delivered[idx] ? " (delivered)" : ""}`}
                        tabIndex={selectedSwitch === route.id ? 0 : -1}
                        disabled={inTransit}
                        data-delivered={delivered[idx]}
                        onKeyDown={(e) => {
                          const direction = ["ArrowRight", "ArrowDown"].includes(e.key)
                            ? 1
                            : ["ArrowLeft", "ArrowUp"].includes(e.key)
                              ? -1
                              : 0;
                          if (!direction) return;
                          e.preventDefault();
                          const next = (idx + direction + ROUTES.length) % ROUTES.length;
                          handleSelectSwitch(ROUTES[next].id);
                          e.currentTarget.parentElement?.querySelectorAll("button")[next].focus();
                        }}
                        onClick={() => handleSelectSwitch(route.id)}
                      >
                        <span>{delivered[idx] ? "✓" : route.code}</span>
                        {route.shortName}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className="rail-action"
                  onClick={handleDispatch}
                  disabled={inTransit}
                >
                  {inTransit
                    ? "Express in transit…"
                    : allDelivered
                      ? "Replay Night Shift"
                      : `Dispatch Express · ${routeById(selectedSwitch).code}`}
                </button>
              </div>
            )}
            <p className={styles.statusLine} role="status" aria-live="polite">
              {statusMessage}
            </p>
          </div>
        </>
      )}
    </section>
  );
}

interface TrackMapFallbackProps {
  selectedSwitch: SwitchId;
  delivered: readonly [boolean, boolean, boolean];
  allDelivered: boolean;
  inTransit: boolean;
  trainBranch: SwitchId;
  trainPhase: "depot" | "outbound" | "arrived";
  webglUnavailable: boolean;
  flurryActive: boolean;
  onSelectSwitch: (id: SwitchId) => void;
}

function TrackMapFallback({
  selectedSwitch,
  delivered,
  allDelivered,
  inTransit,
  trainBranch,
  trainPhase,
  webglUnavailable,
  flurryActive,
  onSelectSwitch,
}: TrackMapFallbackProps) {
  const trainCoords: Record<SwitchId, { x: number; y: number }> = {
    a: { x: 245, y: 268 },
    b: { x: 645, y: 158 },
    c: { x: 750, y: 295 },
  };
  const trainPos = trainPhase === "depot" ? { x: 500, y: 458 } : trainCoords[trainBranch];

  return (
    <div className={styles.mapFallback} aria-label="Gingerbread Junction Track Map">
      {webglUnavailable && (
        <div className={styles.fallbackNotice}>Track map · 3D unavailable on this device</div>
      )}
      <svg
        viewBox="0 0 1000 540"
        className={styles.mapSvg}
        role="img"
        aria-label="Alpine track map of Gingerbread Junction"
      >
        <defs>
          <radialGradient id="map-sky" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#132d3b" />
            <stop offset="65%" stopColor="#0a1922" />
            <stop offset="100%" stopColor="#050d13" />
          </radialGradient>
          <radialGradient id="map-snow" cx="50%" cy="48%" r="48%">
            <stop offset="0%" stopColor="#26404a" />
            <stop offset="70%" stopColor="#192e38" />
            <stop offset="100%" stopColor="#0f2028" />
          </radialGradient>
          <radialGradient id="lamp-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffd77a" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ffd77a" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1000" height="540" fill="url(#map-sky)" />

        {(allDelivered || flurryActive) && (
          <path
            d="M 80 78 Q 320 22 510 68 T 920 52"
            fill="none"
            stroke="#59e2b8"
            strokeWidth="26"
            strokeOpacity={allDelivered ? 0.28 : 0.18}
            strokeLinecap="round"
          />
        )}

        <ellipse cx="500" cy="292" rx="395" ry="205" fill="#2a1910" stroke="#d8a852" strokeWidth="4" />
        <ellipse
          cx="500"
          cy="286"
          rx="374"
          ry="188"
          fill="url(#map-snow)"
          stroke="#4c6b78"
          strokeWidth="1.5"
        />
        <ellipse
          cx="325"
          cy="176"
          rx="68"
          ry="34"
          fill="#1e4d60"
          stroke="#9ec4d4"
          strokeOpacity="0.45"
          strokeWidth="2"
        />

        <g fill="none" strokeLinecap="round">
          <path d="M 500 468 L 500 356 Q 470 306 238 265" stroke="#48616c" strokeWidth="10" />
          <path d="M 500 468 L 500 356 Q 585 275 645 156" stroke="#48616c" strokeWidth="10" />
          <path d="M 500 468 L 500 356 Q 595 322 752 292" stroke="#48616c" strokeWidth="10" />
          {selectedSwitch === "a" && (
            <path
              d="M 500 468 L 500 356 Q 470 306 238 265"
              stroke="#f5b75a"
              strokeWidth="4.5"
              strokeDasharray="10 6"
            />
          )}
          {selectedSwitch === "b" && (
            <path
              d="M 500 468 L 500 356 Q 585 275 645 156"
              stroke="#f5b75a"
              strokeWidth="4.5"
              strokeDasharray="10 6"
            />
          )}
          {selectedSwitch === "c" && (
            <path
              d="M 500 468 L 500 356 Q 595 322 752 292"
              stroke="#f5b75a"
              strokeWidth="4.5"
              strokeDasharray="10 6"
            />
          )}
        </g>

        {[
          [405, 310],
          [595, 310],
          [400, 215],
          [595, 215],
        ].map(([lx, ly], i) => (
          <g key={i} data-lamp-lit={allDelivered ? "true" : "false"}>
            <circle
              cx={lx}
              cy={ly}
              r={allDelivered ? 30 : 16}
              fill="url(#lamp-halo)"
              opacity={allDelivered ? 0.95 : 0.45}
            />
            <circle cx={lx} cy={ly} r="4.5" fill="#ffe79e" />
          </g>
        ))}

        <g transform="translate(500, 255)">
          <circle r="54" fill="#18343d" stroke="#d8a852" strokeOpacity="0.4" strokeWidth="1.5" />
          <polygon points="0,-54 -36,24 36,24" fill="#1a523e" stroke="#e4eef6" strokeWidth="2" />
          <polygon points="0,-38 -27,10 27,10" fill="#21664d" />
          <circle cx="0" cy="-58" r={allDelivered ? 13 : 8} fill="#f07c2e" opacity="0.45" />
          <circle cx="0" cy="-58" r="6" fill="#f3c46b" />
          <g data-tree-ornaments="4">
            <polygon points="-14,-18 -9,-9 -19,-9" fill="#f4f7fa" stroke="#0a0d10" strokeWidth="1" />
            <circle cx="14" cy="-14" r="5" fill="#f07c2e" stroke="#f3c46b" strokeWidth="1.2" />
            <circle cx="-16" cy="8" r="5.5" fill="#104e3b" stroke="#74e8b6" strokeWidth="1.4" />
            <rect
              x="10"
              y="3"
              width="10"
              height="10"
              rx="1.5"
              fill="#94c973"
              stroke="#121614"
              strokeWidth="1.2"
            />
          </g>
        </g>

        {[
          { route: ROUTES[0], x: 206, y: 256, idx: 0 },
          { route: ROUTES[1], x: 668, y: 146, idx: 1 },
          { route: ROUTES[2], x: 785, y: 292, idx: 2 },
        ].map(({ route, x, y, idx }) => {
          const isSel = selectedSwitch === route.id;
          const isDone = delivered[idx];
          return (
            <g
              key={route.id}
              transform={`translate(${x}, ${y})`}
              style={{ cursor: inTransit ? "default" : "pointer" }}
              onClick={() => !inTransit && onSelectSwitch(route.id)}
            >
              {isDone && <circle r="44" fill="url(#lamp-halo)" opacity="0.85" />}
              <circle
                r="28"
                fill={isDone ? "#2b4d3e" : "#15262e"}
                stroke={isSel ? "#f5b75a" : isDone ? "#8ee4b8" : "#6a808a"}
                strokeWidth={isSel ? 3.5 : 2}
              />
              <text
                y="6"
                textAnchor="middle"
                fill="#f6efe2"
                fontWeight="700"
                fontSize="18"
                fontFamily="var(--mono)"
              >
                {isDone ? "✓" : route.code}
              </text>
              <text y="45" textAnchor="middle" fill="#f6efe2" fontSize="13" fontWeight="600">
                {route.name}
              </text>
            </g>
          );
        })}

        <path
          d="M 462 414 Q 500 392 538 414"
          fill="none"
          stroke="#d8a852"
          strokeWidth="5"
          strokeLinecap="round"
        />

        <g transform={`translate(${trainPos.x}, ${trainPos.y})`}>
          <circle r="15" fill="#a2202f" stroke="#f3c46b" strokeWidth="2.5" />
          <circle r="4.5" cy="-5" fill="#ffe69c" />
        </g>
      </svg>
    </div>
  );
}
