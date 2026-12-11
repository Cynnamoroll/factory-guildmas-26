"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ORNAMENT_GIFT_TAGS,
  type BrandOrnamentKind,
} from "../../components/three-ornaments";
import { FinaleAudio } from "./finale-audio";
import type {
  ExhibitId,
  GingerbreadSceneHandle,
  SceneMode,
} from "./gingerbread-scene";
import styles from "./finale.module.css";

interface KeepsakeInfo {
  id: "stop-d" | "stop-r" | "stop-o" | "stop-i";
  code: string;
  title: string;
  subtitle: string;
  href: string;
  description: string;
  actionLabel: string;
}

const KEEPSAKES: Record<KeepsakeInfo["id"], KeepsakeInfo> = {
  "stop-d": {
    id: "stop-d",
    code: "STOP D · DAY 1",
    title: "Midnight Dispatch",
    subtitle: "214 Merged PRs · 1,699 Stale Issues",
    href: "/stops/d",
    description:
      "The conductor's desk holds the brass telegraph key, glowing signal lantern, and open ledger from the first midnight shift.",
    actionLabel: "Tap Telegraph",
  },
  "stop-r": {
    id: "stop-r",
    code: "STOP R · DAY 2",
    title: "Radio Car",
    subtitle: "Warm Cathedral Tube Receiver",
    href: "/stops/r",
    description:
      "Tucked beside the frosted bay window, this glowing walnut tube radio sweeps softly across the winter night bands.",
    actionLabel: "Sweep Dial",
  },
  "stop-o": {
    id: "stop-o",
    code: "STOP O · DAY 3",
    title: "Gingerbread Junction",
    subtitle: "Illuminated 3D Glass Snow Globe",
    href: "/stops/o",
    description:
      "A gleaming glass snow globe on the hearthside table holds the miniature snowy village, Grand Christmas Tree, and circling steam train.",
    actionLabel: "Shake Snow Globe",
  },
  "stop-i": {
    id: "stop-i",
    code: "STOP I · DAY 4",
    title: "Last Parcel",
    subtitle: "Bay 05 · Omarchy #16481",
    href: "/stops/i",
    description:
      "Kraft-wrapped in crimson velvet ribbon and stamped with a gold-rimmed wax seal right beside the crackling cottage hearth.",
    actionLabel: "Sparkle Wax Seal",
  },
};

const ORNAMENT_INDEX: Record<BrandOrnamentKind, number> = {
  vercel: 0,
  factory: 1,
  e2e: 2,
  omarchy: 3,
};

export default function GingerbreadFinale() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<GingerbreadSceneHandle | undefined>(undefined);
  const audioRef = useRef<FinaleAudio | null>(null);
  const whisperTimerRef = useRef<number | undefined>(undefined);
  const ornamentTimerRef = useRef<number | undefined>(undefined);

  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [mode, setMode] = useState<SceneMode>("exterior");
  const [activeExhibit, setActiveExhibit] = useState<ExhibitId | null>("overview");
  const [selectedKeepsake, setSelectedKeepsake] = useState<KeepsakeInfo["id"] | null>(null);
  const [activeOrnament, setActiveOrnament] = useState<BrandOrnamentKind | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [whisper, setWhisper] = useState<string | null>(null);

  function showWhisper(message: string) {
    setWhisper(message);
    if (whisperTimerRef.current !== undefined) {
      window.clearTimeout(whisperTimerRef.current);
    }
    whisperTimerRef.current = window.setTimeout(() => {
      whisperTimerRef.current = undefined;
      setWhisper(null);
    }, 3600);
  }

  function showOrnamentTag(brand: BrandOrnamentKind) {
    setActiveOrnament(brand);
    if (ornamentTimerRef.current !== undefined) {
      window.clearTimeout(ornamentTimerRef.current);
    }
    ornamentTimerRef.current = window.setTimeout(() => {
      ornamentTimerRef.current = undefined;
      setActiveOrnament(null);
    }, 5200);
  }

  useEffect(() => {
    let active = true;
    const element = canvasRef.current;
    if (!element) return;

    const audio = new FinaleAudio();
    audioRef.current = audio;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    void import("./gingerbread-scene")
      .then(({ mountGingerbreadScene }) => {
        if (!active) return;
        const handle = mountGingerbreadScene(element, {
          initialReducedMotion: motionQuery.matches,
          onModeChange: (nextMode) => {
            if (!active) return;
            setMode(nextMode);
            audio.setIndoors(nextMode === "interior" || nextMode === "entering");
            if (nextMode === "interior") {
              setActiveExhibit("overview");
              showWhisper(
                "Welcome inside! Click any keepsake, the snow globe, or the mantel ornaments.",
              );
            } else if (nextMode === "exterior") {
              setSelectedKeepsake(null);
              setActiveOrnament(null);
              setActiveExhibit(null);
            }
          },
          onExhibitSelect: (id) => {
            if (!active) return;
            setActiveExhibit(id ?? "overview");
            if (
              id === "stop-d" ||
              id === "stop-r" ||
              id === "stop-o" ||
              id === "stop-i"
            ) {
              setSelectedKeepsake(id);
            } else {
              setSelectedKeepsake(null);
            }
          },
          onOrnamentClick: (brand) => {
            if (!active) return;
            audio.playOrnamentChime(ORNAMENT_INDEX[brand]);
            showOrnamentTag(brand);
          },
          onDoorTransition: (entering) => {
            if (!active) return;
            audio.playDoorTransition(entering);
            if (entering) {
              showWhisper("Swinging open the gingerbread door...");
            }
          },
          onSnowGlobeShake: () => {
            if (!active) return;
            audio.playSnowGlobeShake();
            showWhisper(
              "A sparkling blizzard swirls inside the Stop O snow globe!",
            );
          },
          onTelegraphTap: () => {
            if (!active) return;
            audio.playTelegraphTap();
            showWhisper("Brass telegraph taps out Stop D · Midnight Dispatch.");
          },
          onRadioSweep: () => {
            if (!active) return;
            audio.playRadioCarolChord();
            showWhisper("Vintage tube radio sweeps warmly across the winter dial.");
          },
          onParcelSparkle: () => {
            if (!active) return;
            audio.playParcelSparkle();
            showWhisper("Golden hearth sparkles pop from the Omarchy #16481 wax seal!");
          },
          onHoverChange: (label) => {
            if (active) setHoverLabel(label);
          },
          onUserOrbit: () => {
            if (active) setActiveExhibit(null);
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
    };

    const onContextLost = () => {
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
      setWebglReady(false);
      setWebglFailed(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedKeepsake(null);
        setActiveOrnament(null);
      }
    };

    motionQuery.addEventListener("change", onMotionChange);
    element.addEventListener("webglcontextlost", onContextLost);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      active = false;
      if (whisperTimerRef.current !== undefined) {
        window.clearTimeout(whisperTimerRef.current);
      }
      if (ornamentTimerRef.current !== undefined) {
        window.clearTimeout(ornamentTimerRef.current);
      }
      motionQuery.removeEventListener("change", onMotionChange);
      element.removeEventListener("webglcontextlost", onContextLost);
      window.removeEventListener("keydown", onKeyDown);
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  function handleToggleSound() {
    if (!audioRef.current) return;
    const next = audioRef.current.setEnabled(!soundEnabled);
    setSoundEnabled(next);
    showWhisper(
      next
        ? "Cozy hearth soundscape enabled."
        : "Soundscape muted.",
    );
  }

  function handleEnterHouse() {
    sceneRef.current?.enterHouse();
  }

  function handleStepOutside() {
    setSelectedKeepsake(null);
    setActiveOrnament(null);
    sceneRef.current?.stepOutside();
  }

  function handleFocusExhibit(id: ExhibitId) {
    setActiveExhibit(id);
    if (id === "stop-d" || id === "stop-r" || id === "stop-o" || id === "stop-i") {
      setSelectedKeepsake(id);
      sceneRef.current?.focusExhibit(id);
      sceneRef.current?.triggerExhibitEffect(id);
    } else {
      setSelectedKeepsake(null);
      sceneRef.current?.focusExhibit(id);
    }
  }

  function handleShakeSnowGlobe() {
    if (mode === "exterior") {
      sceneRef.current?.enterHouse();
      return;
    }
    setActiveExhibit("stop-o");
    setSelectedKeepsake("stop-o");
    sceneRef.current?.focusExhibit("stop-o");
    sceneRef.current?.shakeSnowGlobe();
  }

  const isInside = mode === "interior" || mode === "entering";
  const currentKeepsake = selectedKeepsake ? KEEPSAKES[selectedKeepsake] : null;
  const currentOrnamentTag = activeOrnament ? ORNAMENT_GIFT_TAGS[activeOrnament] : null;

  const statusLine =
    whisper ??
    (hoverLabel
      ? `Click to inspect: ${hoverLabel}`
      : isInside
        ? "Drag to look around the hearth. Click Stop D, R, O snow globe, I parcel, or the mantel ornaments."
        : "Drag to admire the snowy cottage, or click the glowing front door to step inside.");

  return (
    <section
      className={styles.world}
      data-mode={mode}
      aria-label="Day 5 Final D — Gingerbread Hearth interactive 3D cottage"
    >
      <canvas
        ref={canvasRef}
        className={`${styles.canvas} ${webglReady ? styles.canvasReady : ""}`}
        aria-label="Interactive 3D gingerbread house finale"
      />

      {webglFailed && (
        <div className={styles.fallbackWrap}>
          <div className={styles.fallbackCard}>
            <span className={styles.kicker}>FINAL STOP · D · GINGERBREAD HEARTH</span>
            <h2>Inside the Gingerbread Cottage</h2>
            <p>
              WebGL is unavailable in this browser view, so the 3D cottage is paused.
              Every keepsake from the four prior Night Shift stops is still waiting below:
            </p>
            <div className={styles.fallbackLinks}>
              <Link href="/stops/d">Stop D · Midnight Dispatch</Link>
              <Link href="/stops/r">Stop R · Radio Car</Link>
              <Link href="/stops/o">Stop O · Gingerbread Junction</Link>
              <Link href="/stops/i">Stop I · Last Parcel</Link>
            </div>
          </div>
        </div>
      )}

      {/* Top-Left Station Identity Pill */}
      <div className={styles.topLeftHud}>
        <div className={styles.titlePill}>
          <span className={styles.hearthDot} data-inside={isInside} aria-hidden="true" />
          <div className={styles.titleCopy}>
            <span className={styles.kicker}>Final Stop · D</span>
            <h1 className={styles.title}>Gingerbread Hearth</h1>
          </div>
          <span className={styles.modeTag}>
            {mode === "interior"
              ? "Cozy Inside"
              : mode === "entering"
                ? "Stepping In"
                : mode === "exiting"
                  ? "Stepping Out"
                  : "Snowy Clearing"}
          </span>
        </div>
      </div>

      {/* Top-Right Sound Toggle Pill (Muted by default, strictly zero autoplay) */}
      <div className={styles.topRightHud}>
        <button
          type="button"
          className={styles.soundToggle}
          onClick={handleToggleSound}
          aria-pressed={soundEnabled}
        >
          <span className={styles.soundDot} data-on={soundEnabled} aria-hidden="true" />
          <span>{soundEnabled ? "Sound On" : "Sound Off"}</span>
        </button>
      </div>

      {/* Outdoor Door-Entry Floating Prompt */}
      {mode === "exterior" && webglReady && !hoverLabel && !whisper && (
        <div className={styles.doorPromptWrap}>
          <div className={styles.doorPromptPill}>
            <span className={styles.doorPromptDot} aria-hidden="true" />
            <span>Click the door to step inside</span>
          </div>
        </div>
      )}

      {/* Compact Keepsake Card when any of the 4 prior stops is focused */}
      {currentKeepsake && isInside && (
        <aside className={styles.keepsakeCard} aria-label={currentKeepsake.title}>
          <div className={styles.keepsakeHead}>
            <div>
              <span className={styles.keepsakeBadge}>{currentKeepsake.code}</span>
              <h2 className={styles.keepsakeTitle}>{currentKeepsake.title}</h2>
              <p className={styles.keepsakeSubtitle}>{currentKeepsake.subtitle}</p>
            </div>
            <button
              type="button"
              className={styles.keepsakeClose}
              onClick={() => setSelectedKeepsake(null)}
              aria-label="Close keepsake card"
            >
              ×
            </button>
          </div>

          <p className={styles.keepsakeBody}>{currentKeepsake.description}</p>

          <div className={styles.keepsakeActions}>
            <button
              type="button"
              className={styles.keepsakeActionBtn}
              onClick={() =>
                sceneRef.current?.triggerExhibitEffect(currentKeepsake.id)
              }
            >
              {currentKeepsake.actionLabel}
            </button>
            <Link href={currentKeepsake.href} className={styles.keepsakeVisitLink}>
              Open {currentKeepsake.code.split(" · ")[0]} →
            </Link>
          </div>
        </aside>
      )}

      {/* Personal Brand Ornament Thank-You Gift Tag Toast */}
      {currentOrnamentTag && isInside && (
        <div className={styles.ornamentToast} role="status" aria-live="polite">
          <span className={styles.ornamentEyelet} aria-hidden="true" />
          <div className={styles.ornamentCopy}>
            <span className={styles.ornamentKicker}>Hearth Garland Thank-You</span>
            <strong className={styles.ornamentTitle}>{currentOrnamentTag.title}</strong>
            <span className={styles.ornamentNote}>{currentOrnamentTag.note}</span>
          </div>
          <button
            type="button"
            className={styles.ornamentClose}
            onClick={() => setActiveOrnament(null)}
            aria-label="Dismiss thank-you note"
          >
            ×
          </button>
        </div>
      )}

      {/* Floating Bottom Interactive Control Dock */}
      <div className={styles.bottomDockWrap}>
        {(isInside || whisper || hoverLabel) && (
          <p className={styles.whisperBar} role="status" aria-live="polite">
            {statusLine}
          </p>
        )}

        <div className={styles.bottomDock}>
          {!isInside ? (
            <button
              type="button"
              className={styles.primaryCta}
              onClick={handleEnterHouse}
              disabled={mode === "exiting"}
            >
              Enter House
            </button>
          ) : (
            <>
              <div className={styles.pillGroup} role="group" aria-label="Interior keepsakes">
                <button
                  type="button"
                  className={styles.dockPill}
                  aria-pressed={activeExhibit === "overview"}
                  onClick={() => handleFocusExhibit("overview")}
                >
                  Overview
                </button>
                <button
                  type="button"
                  className={styles.dockPill}
                  aria-pressed={activeExhibit === "stop-d"}
                  onClick={() => handleFocusExhibit("stop-d")}
                >
                  D · Dispatch
                </button>
                <button
                  type="button"
                  className={styles.dockPill}
                  aria-pressed={activeExhibit === "stop-r"}
                  onClick={() => handleFocusExhibit("stop-r")}
                >
                  R · Radio
                </button>
                <button
                  type="button"
                  className={styles.dockPill}
                  aria-pressed={activeExhibit === "stop-o"}
                  onClick={() => handleFocusExhibit("stop-o")}
                >
                  O · Snow Globe
                </button>
                <button
                  type="button"
                  className={styles.dockPill}
                  aria-pressed={activeExhibit === "stop-i"}
                  onClick={() => handleFocusExhibit("stop-i")}
                >
                  I · Parcel
                </button>
                <button
                  type="button"
                  className={styles.dockPill}
                  aria-pressed={activeExhibit === "ornaments"}
                  onClick={() => handleFocusExhibit("ornaments")}
                >
                  Ornaments
                </button>
              </div>

              <span className={styles.dockDivider} aria-hidden="true" />

              <button
                type="button"
                className={styles.primaryCta}
                onClick={handleShakeSnowGlobe}
              >
                Shake Snow Globe
              </button>

              <button
                type="button"
                className={styles.secondaryCta}
                onClick={handleStepOutside}
              >
                Step Outside
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
