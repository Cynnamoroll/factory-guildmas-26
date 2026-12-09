"use client";

import { useEffect, useRef, useState } from "react";
import { PineGarlandOrnaments } from "../../components/BrandOrnaments";
import type {
  CameraPreset,
  DispatchPhase,
  LightingMood,
  WorkshopEvent,
  WorkshopSceneHandle,
} from "./parcel-scene";
import styles from "./parcel.module.css";

const FALLBACK_DISPATCH_MS = 1350;

const ORNAMENT_TITLES: Record<string, string> = {
  vercel: "Vercel Obsidian Prism",
  factory: "Factory Copper-Gold Medallion",
  e2e: "E2E Pixel-Snowflake Globe",
  omarchy: "Omarchy Neon-Lime Maze",
};

export default function ParcelPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<WorkshopSceneHandle | undefined>(undefined);
  const fallbackTimerRef = useRef<number | undefined>(undefined);
  const toastTimerRef = useRef<number | undefined>(undefined);

  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [phase, setPhase] = useState<DispatchPhase>("ready");
  const [activePreset, setActivePreset] = useState<CameraPreset | null>("workshop");
  const [mood, setMood] = useState<LightingMood>("hearth");
  const [flurryActive, setFlurryActive] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [eventWhisper, setEventWhisper] = useState<string | null>(null);

  function showWhisper(msg: string) {
    setEventWhisper(msg);
    if (toastTimerRef.current !== undefined) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = undefined;
      setEventWhisper(null);
    }, 3400);
  }

  useEffect(() => {
    let active = true;
    const element = canvasRef.current;
    if (!element) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    void import("./parcel-scene")
      .then(({ mountScene }) => {
        if (!active) return;
        const handle = mountScene(element, {
          initialReducedMotion: motionQuery.matches,
          onPhaseChange: (nextPhase) => {
            if (active) setPhase(nextPhase);
          },
          onMoodChange: (nextMood) => {
            if (active) setMood(nextMood);
          },
          onFlurryChange: (isFlurry) => {
            if (active) setFlurryActive(isFlurry);
          },
          onWorkshopEvent: (event: WorkshopEvent, detail?: string) => {
            if (!active) return;
            if (event === "parcel-rock") {
              showWhisper("Wax seal shimmers! OMARCHY #16481 is inspected and ready for Bay 05.");
            } else if (event === "lamp-toggle") {
              showWhisper(
                detail === "frost"
                  ? "Starlight Frost mood active: aurora and silver moonlight fill the hall."
                  : "Cozy Hearth mood active: amber banker's lamp and crackling brick hearth.",
              );
            } else if (event === "snow-flurry") {
              showWhisper(
                detail === "still"
                  ? "Reduced motion active: snow stays gently still outside the frosted window."
                  : "Snow flurry sweeping past the frosted workshop window!",
              );
            } else if (event === "ornament-chime") {
              const name = (detail && ORNAMENT_TITLES[detail]) || "Holiday ornament";
              showWhisper(`${name} chimes gently from the snow-flocked spruce beam.`);
            }
          },
          onUserOrbit: () => {
            if (active) setActivePreset(null);
          },
        });
        sceneRef.current = handle;
        if (handle) {
          setWebglReady(true);
          setWebglFailed(false);
        } else {
          setWebglReady(false);
          setWebglFailed(true);
        }
      })
      .catch(() => {
        if (active) {
          setWebglReady(false);
          setWebglFailed(true);
        }
      });

    const onMotionChange = () => {
      sceneRef.current?.setReducedMotion(motionQuery.matches);
      if (motionQuery.matches && fallbackTimerRef.current !== undefined) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = undefined;
        setPhase("arrived");
      }
    };

    const onContextLost = () => {
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
      setWebglReady(false);
      setWebglFailed(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };

    motionQuery.addEventListener("change", onMotionChange);
    element.addEventListener("webglcontextlost", onContextLost);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      active = false;
      if (fallbackTimerRef.current !== undefined) window.clearTimeout(fallbackTimerRef.current);
      if (toastTimerRef.current !== undefined) window.clearTimeout(toastTimerRef.current);
      motionQuery.removeEventListener("change", onMotionChange);
      element.removeEventListener("webglcontextlost", onContextLost);
      window.removeEventListener("keydown", onKeyDown);
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
    };
  }, []);

  function handleToggleDispatch() {
    if (fallbackTimerRef.current !== undefined) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = undefined;
    }

    const isResetting = phase !== "ready";
    if (sceneRef.current) {
      if (isResetting) {
        sceneRef.current.reset();
        setEventWhisper(null);
      } else {
        setActivePreset("workshop");
        sceneRef.current.setCameraPreset("workshop");
        sceneRef.current.dispatch();
      }
      return;
    }

    if (isResetting) {
      setPhase("ready");
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setPhase("arrived");
    } else {
      setPhase("dispatching");
      fallbackTimerRef.current = window.setTimeout(() => {
        fallbackTimerRef.current = undefined;
        setPhase("arrived");
      }, FALLBACK_DISPATCH_MS);
    }
  }

  function handleCameraPreset(preset: CameraPreset) {
    setActivePreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  }

  function handleToggleMood() {
    const next: LightingMood = mood === "hearth" ? "frost" : "hearth";
    if (sceneRef.current) {
      sceneRef.current.setLightingMood(next);
    } else {
      setMood(next);
    }
  }

  function handleSnowFlurry() {
    if (sceneRef.current) {
      sceneRef.current.triggerSnowFlurry();
    } else {
      setFlurryActive(true);
      window.setTimeout(() => setFlurryActive(false), 3200);
    }
  }

  const statusText =
    eventWhisper ??
    (phase === "arrived"
      ? "Practice parcel docked in the Night Express mail car. Warm Bay 05 arrival lamp lit."
      : phase === "dispatching"
        ? "Brass conveyor rollers spinning, gliding OMARCHY #16481 into Bay 05…"
        : "Click the parcel, banker's lamp, or hanging 3D ornaments. Drag to orbit the workshop.");

  const buttonLabel =
    phase === "ready"
      ? "Dispatch Practice Parcel"
      : phase === "dispatching"
        ? "Reset Practice Bay"
        : "Reset & Replay";

  return (
    <section
      className={styles.world}
      data-phase={phase}
      data-mood={mood}
      data-flurry={flurryActive}
      aria-label="Stop I: Last Parcel interactive 3D Christmas Freight Workshop"
    >
      {/* Full-Bleed 100vw x 100vh Non-WebGL Open Workshop SVG Fallback (only if WebGL is unavailable or lost) */}
      {webglFailed && (
        <svg
          className={styles.fallbackSvg}
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
        <defs>
          <linearGradient id="ws3-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={mood === "frost" ? "#041026" : "#07111e"} />
            <stop offset="55%" stopColor={mood === "frost" ? "#0f2e4e" : "#10293d"} />
            <stop offset="100%" stopColor={mood === "frost" ? "#1e5670" : "#1e4454"} />
          </linearGradient>
          <radialGradient id="ws3-lamp" cx="30%" cy="56%" r="38%">
            <stop offset="0%" stopColor={mood === "frost" ? "#8ad8ff" : "#ffc56b"} stopOpacity="0.46" />
            <stop offset="55%" stopColor={mood === "frost" ? "#4ea8e8" : "#f5a242"} stopOpacity="0.14" />
            <stop offset="100%" stopColor="#071118" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1440" height="900" fill="#0d1e1c" />
        {/* Frosted arched window */}
        <path d="M360 155 Q700 75 1040 155 L1040 490 L360 490 Z" fill="url(#ws3-sky)" stroke="#24160e" strokeWidth="16" />
        <ellipse cx="760" cy="235" rx="220" ry="52" fill="#4fe2b8" opacity="0.22" />
        <circle cx="510" cy="215" r="34" fill="#f6e7c4" opacity="0.9" />
        <polygon points="440,490 520,315 600,490" fill="#132c2d" />
        <polygon points="560,490 660,285 760,490" fill="#183635" />
        <polygon points="720,490 825,300 930,490" fill="#132c2d" />
        {/* Brick hearth left */}
        <rect x="40" y="130" width="230" height="680" fill="#5e2920" />
        <rect x="85" y="545" width="140" height="175" rx="10" fill="#140907" />
        <ellipse cx="155" cy="680" rx="54" ry="38" fill="#ff842b" opacity="0.72" />
        {/* Walnut workbench & brass conveyor */}
        <rect x="210" y="590" width="900" height="220" fill="#3a2216" />
        <rect x="250" y="572" width="840" height="26" rx="10" fill="#b7893d" />
        {/* Night Express mail car right */}
        <rect x="1080" y="250" width="330" height="430" rx="10" fill="#133c2e" stroke="#d8a852" strokeWidth="6" />
        <rect x="1072" y="236" width="346" height="24" rx="8" fill="#eaf2f8" />
        <rect width="1440" height="900" fill="url(#ws3-lamp)" />
        {/* Parcel */}
        <g className={styles.svgParcel}>
          <rect x="520" y="455" width="205" height="126" rx="5" fill="#c79458" stroke="#7d5228" strokeWidth="3" />
          <rect x="612" y="455" width="24" height="126" fill="#a41f31" />
          <rect x="520" y="510" width="205" height="22" fill="#a41f31" />
          <circle cx="624" cy="521" r="16" fill="#8b1724" stroke="#d8a852" strokeWidth="3.5" />
          <rect x="534" y="472" width="66" height="32" fill="#f4e6c7" />
        </g>
      </svg>
      )}

      {/* Live Edge-to-Edge 100vw x 100vh Three.js Christmas Freight Workshop Canvas */}
      <canvas
        ref={canvasRef}
        className={webglReady ? `${styles.canvas} ${styles.canvasReady}` : styles.canvas}
        aria-label="Interactive full-screen 3D Christmas Freight Workshop with Omarchy #16481 parcel, brick hearth, emerald banker's lamp, four hanging 3D brand ornaments, and Night Express mail car"
      />

      {/* Subtle Floating Top-Left Station Title & Bay Status Pill */}
      <div className={styles.topLeftHud}>
        <div className={styles.titlePill}>
          <span className={styles.bayDot} data-lit={phase === "arrived"} aria-hidden="true" />
          <div className={styles.titleCopy}>
            <span className={styles.kicker}>Stop I · Freight Workshop</span>
            <h1 className={styles.title}>Last Parcel</h1>
          </div>
        </div>
      </div>

      {/* Top-Right Collapsible Freight Manifest Drawer Trigger */}
      <div className={styles.topRightHud}>
        <button
          type="button"
          className={styles.manifestToggle}
          aria-expanded={drawerOpen}
          aria-controls="stop-i-manifest-drawer"
          onClick={() => setDrawerOpen((prev) => !prev)}
        >
          <span className={styles.manifestToggleDot} aria-hidden="true" />
          <span className={styles.manifestToggleCopy}>
            <strong>Omarchy #16481</strong>
            <small>Local Patch Verified · {drawerOpen ? "Hide Manifest" : "Inspect Manifest"}</small>
          </span>
        </button>
      </div>

      {/* Sleek Collapsible Translucent Glass-and-Brass Floating Freight Manifest Drawer */}
      <aside
        id="stop-i-manifest-drawer"
        className={drawerOpen ? `${styles.drawer} ${styles.drawerOpen}` : styles.drawer}
        aria-label="Freight Manifest for Omarchy #16481"
        aria-hidden={!drawerOpen}
      >
        <div className={styles.drawerHeader}>
          <div>
            <p className={styles.drawerKicker}>Droid Express · Freight Manifest</p>
            <h2 className={styles.drawerTitle}>Omarchy #16481</h2>
          </div>
          <button
            type="button"
            className={styles.drawerClose}
            onClick={() => setDrawerOpen(false)}
            aria-label="Close freight manifest"
          >
            ✕
          </button>
        </div>

        <div className={styles.drawerGarland}>
          <PineGarlandOrnaments variant="compact" />
        </div>

        <p className={styles.statusBadge}>LOCAL PATCH VERIFIED · UPSTREAM LANDING PENDING</p>

        <dl className={styles.details}>
          <div>
            <dt>Target Backlog Issue</dt>
            <dd>
              <a
                href="https://github.com/omacom/omarchy/issues/16481"
                target="_blank"
                rel="noreferrer"
              >
                omacom/omarchy#16481 ↗
              </a>
              <span className={styles.detailSub}>
                All-time model usage list in Omarchy shell Agents panel
              </span>
            </dd>
          </div>
          <div>
            <dt>Upstream &amp; Official Proof</dt>
            <dd>
              Prepared locally with Droid in an isolated checkout. Not yet opened or merged
              upstream, and <strong>not official Stop I proof</strong> until a merged PR or closed
              issue lands.
            </dd>
          </div>
        </dl>

        <div className={styles.metricsRow} aria-label="Local verification summary">
          <div className={styles.metricTile}>
            <strong>199</strong>
            <span>Panel Assertions</span>
          </div>
          <div className={styles.metricTile}>
            <strong>159</strong>
            <span>QML Files Linted</span>
          </div>
          <div className={styles.metricTile}>
            <strong>v2</strong>
            <span>Review Clean</span>
          </div>
        </div>

        <div className={styles.evidenceSection}>
          <h3 className={styles.evidenceHeading}>Verified Local Engineering Evidence</h3>
          <ul className={styles.evidenceList}>
            <li>
              Resolved Claude alias vs. dated model-ID label collision (
              <code>Opus 4.5</code> vs <code>Opus 4.5 (20251101)</code>) caught during independent
              review
            </li>
            <li>
              <code>199</code> panel assertions passed on clean baseline patch replay
            </li>
            <li>
              <code>qmllint</code> clean across all <code>159</code> QML files
            </li>
            <li>Private Hyprland Wayland keyboard &amp; expanded-view verification passed</li>
            <li>Independent reviewer rechecked and confirmed the v2 local patch clean</li>
          </ul>
        </div>

        <div className={styles.drawerFooter}>
          <a
            href="https://factory.com/guildmas/stops/i"
            target="_blank"
            rel="noreferrer"
            className={styles.briefLink}
          >
            Official Stop I brief ↗
          </a>
          <span className={styles.drawerNote}>Practice bay is decorative · no external submission sent</span>
        </div>
      </aside>

      {/* Floating Bottom Interactive Control Dock */}
      <div className={styles.bottomDockWrap}>
        <p role="status" className={styles.statusWhisper}>
          {statusText}
        </p>

        <div className={styles.bottomDock}>
          {webglReady && (
            <div className={styles.pillGroup} role="group" aria-label="Workshop camera viewpoints">
              {(
                [
                  ["workshop", "Workshop Bench"],
                  ["ornaments", "Overhead Ornaments"],
                  ["parcel", "Parcel Close-Up"],
                  ["chute", "Freight Chute"],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  className={styles.dockPill}
                  aria-pressed={activePreset === preset}
                  onClick={() => handleCameraPreset(preset)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {webglReady && <div className={styles.dockDivider} aria-hidden="true" />}

          <div className={styles.pillGroup} role="group" aria-label="Workshop lighting and weather">
            <button
              type="button"
              className={styles.dockPill}
              aria-pressed={mood === "frost"}
              onClick={handleToggleMood}
            >
              {mood === "hearth" ? "Cozy Hearth" : "Starlight Frost"}
            </button>
            <button
              type="button"
              className={styles.dockPill}
              aria-pressed={flurryActive}
              onClick={handleSnowFlurry}
            >
              {flurryActive ? "Flurry Active" : "Snow Flurry"}
            </button>
          </div>

          <button
            type="button"
            className={styles.dispatchButton}
            onClick={handleToggleDispatch}
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </section>
  );
}
