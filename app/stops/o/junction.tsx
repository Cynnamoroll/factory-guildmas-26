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
import type { ScreenMarker, VillageSceneHandle } from "./village";
import styles from "./junction.module.css";

const ORNAMENT_SPOTLIGHTS: Record<
  OrnamentBrand,
  { title: string; tag: string; detail: string }
> = {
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
  const timersRef = useRef<number[]>([]);
  const spotlightTimerRef = useRef<number | null>(null);
  const flurryTimerRef = useRef<number | null>(null);
  const viewToggleRef = useRef<HTMLButtonElement | null>(null);
  const inTransitRef = useRef(false);

  const [selectedSwitch, setSelectedSwitch] = useState<SwitchId>("a");
  const [delivered, setDelivered] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [inTransit, setInTransit] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId | null>("overview");
  const [markers, setMarkers] = useState<ScreenMarker[]>([]);
  const [viewMode, setViewMode] = useState<"3d" | "map">("3d");
  const [webglFailed, setWebglFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [flurryActive, setFlurryActive] = useState(false);
  const [spotlight, setSpotlight] = useState<{
    brand: OrnamentBrand;
    source: "tree" | "archway" | "topper";
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Throw the switch to match the parcel clue, click cottages or ornaments, or dispatch the Express."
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
              setStatusMessage(r.interactiveNote);
            },
            onOrnamentClick: (brand, source) => {
              showOrnamentSpotlight(brand, source);
            },
          });
          sceneRef.current = handle;
          handle.setReducedMotion(prefersReducedMotion());
          handle.setSwitch(selectedSwitch);
          handle.setDelivered(delivered);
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
    if (currentConsignment) {
      sceneRef.current?.setActiveConsignmentColor(currentConsignment.accent);
    }
  }, [currentConsignment]);

  useEffect(() => {
    return () => {
      clearTimers();
      if (spotlightTimerRef.current !== null) window.clearTimeout(spotlightTimerRef.current);
      if (flurryTimerRef.current !== null) window.clearTimeout(flurryTimerRef.current);
    };
  }, [clearTimers]);

  const handleSelectSwitch = useCallback(
    (id: SwitchId) => {
      if (inTransit) return;
      setSelectedSwitch(id);
      const r = routeById(id);
      setStatusMessage(`Switch thrown to Track ${r.code} — ${r.name}.`);
    },
    [inTransit]
  );

  const handlePinClick = useCallback(
    (id: SwitchId) => {
      if (inTransit) return;
      setSelectedSwitch(id);
      sceneRef.current?.triggerLandmarkEffect(id);
      setStatusMessage(routeById(id).interactiveNote);
    },
    [inTransit]
  );

  const handleCameraPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleSnowFlurry = useCallback(() => {
    sceneRef.current?.triggerSnowFlurry();
    setFlurryActive(true);
    setStatusMessage("Snowglobe shaken — swirling winter flurry across Gingerbread Junction!");
    if (flurryTimerRef.current !== null) {
      window.clearTimeout(flurryTimerRef.current);
    }
    flurryTimerRef.current = window.setTimeout(() => {
      setFlurryActive(false);
    }, 4600);
  }, []);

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

    sceneRef.current?.startTrip(selectedSwitch, willDeliver);

    if (instant) {
      const doneTimer = window.setTimeout(() => {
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
      }, viewMode === "map" && !reducedMotion ? 650 : 40);
      timersRef.current.push(doneTimer);
      return;
    }

    if (willDeliver) {
      const arriveTimer = window.setTimeout(() => {
        setMapTrainPhase("arrived");
        setStatusMessage(`Transferring ${currentConsignment.parcel} onto the ${chosenRoute.name} porch…`);
      }, TIMINGS.arrivalMs);

      const deliverTimer = window.setTimeout(() => {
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
      }, TIMINGS.arrivalMs + Math.round(TIMINGS.transferMs * 0.85));

      const finishTimer = window.setTimeout(() => {
        setMapTrainPhase("depot");
        setInTransit(false);
      }, TIMINGS.deliveryMs);

      timersRef.current.push(arriveTimer, deliverTimer, finishTimer);
    } else {
      const wrongTimer = window.setTimeout(() => {
        setStatusMessage(chosenRoute.wrongHint);
      }, Math.round(TIMINGS.tripMs * 0.52));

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
    handleReset,
    inTransit,
    reducedMotion,
    selectedSwitch,
    viewMode,
  ]);

  const handleToggleView = useCallback(() => {
    if (webglFailed) return;
    setViewMode((prev) => (prev === "3d" ? "map" : "3d"));
    requestAnimationFrame(() => viewToggleRef.current?.focus());
  }, [webglFailed]);

  return (
    <section
      className={styles.world}
      aria-label="Stop O: Gingerbread Junction"
      data-mode={viewMode}
      data-finale={allDelivered ? "true" : "false"}
      data-flurry={flurryActive ? "true" : "false"}
    >
      {/* Full 100vw x 100vh Edge-to-Edge 3D Village World or Accessible SVG Track Map */}
      {viewMode === "3d" && !webglFailed ? (
        <>
          <div
            ref={stageRef}
            className={styles.canvasHost}
            aria-label="Interactive 3D Gingerbread Village world. Drag to orbit, scroll to zoom, click buildings or ornaments to interact."
          />

          <div className={styles.pinLayer}>
            {activePreset !== "tree" && activePreset !== "cab" && markers.map((m) => {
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
                    ["--pin-accent" as string]: route.accent,
                  }}
                  onClick={() => handlePinClick(m.id)}
                  disabled={inTransit}
                  aria-label={`Select Track ${m.code}: ${route.name}${isDone ? " (delivered)" : ""}`}
                >
                  <span className={styles.pinCode}>{isDone ? "✓" : m.code}</span>
                  <span className={styles.pinLabel}>{route.shortName}</span>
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

      {/* TOP-LEFT FLOATING PILL (below global floating nav) */}
      <div className={styles.hudTopLeft}>
        <div className={styles.titlePill}>
          <div className={styles.titleMeta}>
            <span className={styles.kicker}>Stop O</span>
            <span className={styles.badge} data-complete={allDelivered ? "true" : "false"}>
              {allDelivered ? "3/3 Delivered · Finale!" : `${deliveredCount}/3 Delivered`}
            </span>
          </div>
          <h1 className={styles.title}>Gingerbread Junction</h1>
        </div>
        <button
          ref={viewToggleRef}
          type="button"
          className={styles.mapToggleBtn}
          onClick={handleToggleView}
          disabled={webglFailed}
          aria-pressed={viewMode === "map"}
        >
          {webglFailed ? "Track Map · 3D Unavailable" : viewMode === "3d" ? "Track Map" : "3D World"}
        </button>
      </div>

      {/* TOP-RIGHT INTERACTION HINT + ORNAMENT SPOTLIGHT GIFT-TAG */}
      <div className={styles.hudTopRight}>
        {viewMode === "3d" && !webglFailed && (
          <div className={styles.hintPill}>
            Drag to orbit · Scroll to zoom · Click cottages &amp; ornaments
          </div>
        )}

        {spotlight && (
          <aside
            className={styles.spotlightCard}
            role="note"
            aria-label={`${ORNAMENT_SPOTLIGHTS[spotlight.brand].title} ornament gift tag`}
          >
            <div className={styles.spotlightThumb} aria-hidden="true">
              <BrandOrnament
                brand={spotlight.brand}
                size={42}
                stringHeight={8}
                showTagOnHover={false}
              />
            </div>
            <div className={styles.spotlightCopy}>
              <div className={styles.spotlightHeader}>
                <strong className={styles.spotlightTitle}>
                  {ORNAMENT_SPOTLIGHTS[spotlight.brand].title}
                </strong>
                <span className={styles.spotlightTag}>
                  {ORNAMENT_SPOTLIGHTS[spotlight.brand].tag}
                </span>
              </div>
              <p className={styles.spotlightDetail}>
                {ORNAMENT_SPOTLIGHTS[spotlight.brand].detail}
              </p>
            </div>
            <button
              type="button"
              className={styles.spotlightClose}
              onClick={() => setSpotlight(null)}
              aria-label="Close ornament note"
            >
              ×
            </button>
          </aside>
        )}
      </div>

      {/* BOTTOM-LEFT: CAMERA PRESETS + PLAYFUL SHAKE SNOWGLOBE BUTTON */}
      <div className={styles.hudBottomLeft}>
        <button
          type="button"
          className={styles.snowglobeBtn}
          data-active={flurryActive ? "true" : "false"}
          onClick={handleSnowFlurry}
          aria-label="Shake snowglobe to trigger a swirling winter flurry"
        >
          <span aria-hidden="true">❄</span>
          <span>{flurryActive ? "Snowglobe Swirling…" : "Shake Snowglobe"}</span>
        </button>

        {viewMode === "3d" && !webglFailed && (
          <div className={styles.presetPillBar} role="group" aria-label="Camera views">
            {CAMERA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={styles.presetBtn}
                data-active={activePreset === preset.id ? "true" : "false"}
                aria-pressed={activePreset === preset.id}
                onClick={() => handleCameraPreset(preset.id)}
              >
                {preset.shortLabel}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* BOTTOM-RIGHT: SLEEK FLOATING DELIVERY WAYBILL */}
      <div className={styles.hudBottomRight}>
        <div className={styles.waybillCard}>
          <div className={styles.waybillHeader}>
            {allDelivered ? (
              <span className={styles.finaleKicker}>Christmas Finale · All 3 Delivered</span>
            ) : (
              <span className={styles.parcelKicker}>
                Parcel {deliveredCount + 1} of 3 · {currentConsignment?.parcel}
              </span>
            )}
            <button
              type="button"
              className={styles.resetMiniBtn}
              onClick={handleReset}
              aria-label="Reset deliveries"
            >
              Reset
            </button>
          </div>

          <p className={styles.clueText}>
            {allDelivered
              ? "Fireworks dance above the aurora as every cottage and the Grand Village Tree glow!"
              : currentConsignment?.clue}
          </p>

          <p className={styles.statusLine} role="status" aria-live="polite">
            {statusMessage}
          </p>

          <div className={styles.switchRow} role="radiogroup" aria-label="Track switches">
            {ROUTES.map((route, idx) => {
              const isSelected = selectedSwitch === route.id;
              const isDone = delivered[idx];
              return (
                <button
                  key={route.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={inTransit}
                  className={styles.switchBtn}
                  data-selected={isSelected ? "true" : "false"}
                  data-delivered={isDone ? "true" : "false"}
                  style={{ ["--route-accent" as string]: route.accent }}
                  onClick={() => handleSelectSwitch(route.id)}
                >
                  <span className={styles.switchDot} aria-hidden="true" />
                  <span className={styles.switchCode}>{route.code}</span>
                  <span className={styles.switchName}>{route.shortName}</span>
                  {isDone && (
                    <span className={styles.switchCheck} aria-label="Delivered">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={styles.dispatchBtn}
            onClick={handleDispatch}
            disabled={inTransit}
            data-complete={allDelivered ? "true" : "false"}
          >
            {inTransit
              ? "Express In Transit…"
              : allDelivered
                ? "Replay Night Shift"
                : `Dispatch Express · Track ${routeById(selectedSwitch).code}`}
          </button>
        </div>
      </div>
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
        <ellipse cx="500" cy="286" rx="374" ry="188" fill="url(#map-snow)" stroke="#4c6b78" strokeWidth="1.5" />
        <ellipse cx="325" cy="176" rx="68" ry="34" fill="#1e4d60" stroke="#9ec4d4" strokeOpacity="0.45" strokeWidth="2" />

        <g fill="none" strokeLinecap="round">
          <path d="M 500 468 L 500 356 Q 470 306 238 265" stroke="#48616c" strokeWidth="10" />
          <path d="M 500 468 L 500 356 Q 585 275 645 156" stroke="#48616c" strokeWidth="10" />
          <path d="M 500 468 L 500 356 Q 595 322 752 292" stroke="#48616c" strokeWidth="10" />
          {selectedSwitch === "a" && (
            <path d="M 500 468 L 500 356 Q 470 306 238 265" stroke="#f5b75a" strokeWidth="4.5" strokeDasharray="10 6" />
          )}
          {selectedSwitch === "b" && (
            <path d="M 500 468 L 500 356 Q 585 275 645 156" stroke="#f5b75a" strokeWidth="4.5" strokeDasharray="10 6" />
          )}
          {selectedSwitch === "c" && (
            <path d="M 500 468 L 500 356 Q 595 322 752 292" stroke="#f5b75a" strokeWidth="4.5" strokeDasharray="10 6" />
          )}
        </g>

        {[
          [405, 310],
          [595, 310],
          [400, 215],
          [595, 215],
        ].map(([lx, ly], i) => (
          <g key={i} data-lamp-lit={allDelivered ? "true" : "false"}>
            <circle cx={lx} cy={ly} r={allDelivered ? 30 : 16} fill="url(#lamp-halo)" opacity={allDelivered ? 0.95 : 0.45} />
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
            <rect x="10" y="3" width="10" height="10" rx="1.5" fill="#94c973" stroke="#121614" strokeWidth="1.2" />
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
              <text y="6" textAnchor="middle" fill="#f6efe2" fontWeight="700" fontSize="18" fontFamily="var(--mono)">
                {isDone ? "✓" : route.code}
              </text>
              <text y="45" textAnchor="middle" fill="#f6efe2" fontSize="13" fontWeight="600">
                {route.name}
              </text>
            </g>
          );
        })}

        <path d="M 462 414 Q 500 392 538 414" fill="none" stroke="#d8a852" strokeWidth="5" strokeLinecap="round" />

        <g transform={`translate(${trainPos.x}, ${trainPos.y})`}>
          <circle r="15" fill="#a2202f" stroke="#f3c46b" strokeWidth="2.5" />
          <circle r="4.5" cy="-5" fill="#ffe69c" />
        </g>
      </svg>
    </div>
  );
}
