"use client";

import { useEffect, useRef, useState } from "react";
import type {
  CameraPreset,
  DispatchPhase,
  LightingMood,
  WorkshopEvent,
  WorkshopSceneHandle,
} from "./parcel-scene";
import styles from "./parcel.module.css";

const views = [
  ["workshop", "Workshop"],
  ["parcel", "Wrapping"],
  ["ornaments", "Keepsakes"],
  ["chute", "Bay 05"],
] as const;
const thanks = ["Vercel", "Factory", "E2E", "Omarchy"];

function Manifest() {
  return (
    <>
      <span className={styles.eyebrow}>Freight manifest · Stop I</span>
      <h2 id="manifest">Omarchy #16481</h2>
      <p className={styles.subtitle}>Don’t Bring Your Backlog Home for Christmas</p>
      <p>
        The request sitting in the backlog: show all-time usage by model in the Agents panel. Droid built a
        patch in an isolated checkout of the Omarchy shell.
      </p>
      <h3>Verified locally, not merged</h3>
      <p>
        This prototype hasn’t been submitted upstream. Dispatch is just for practice. The official stop needs
        a merged pull request or a closed issue URL.
      </p>
      <ul>
        <li>
          Independent review caught a label collision. Version 2 distinguishes <code>Opus 4.5</code> from{" "}
          <code>Opus 4.5 (20251101)</code> and passed the recheck.
        </li>
        <li>
          199 panel assertions passed on a clean replay. All 159 QML files passed <code>qmllint</code>.
        </li>
        <li>Keyboard navigation and the expanded view were checked in a private Hyprland session.</li>
      </ul>
      <div className={styles.links}>
        <a href="https://github.com/omacom/omarchy/issues/16481" target="_blank" rel="noreferrer">
          Original issue ↗
        </a>
        <a href="https://factory.com/guildmas/stops/i" target="_blank" rel="noreferrer">
          Official Stop I brief ↗
        </a>
      </div>
    </>
  );
}

export default function ParcelPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<WorkshopSceneHandle | undefined>(undefined);
  const manifest = useRef<HTMLDialogElement>(null);
  const controls = useRef<HTMLDialogElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const fallbackTimer = useRef<number | undefined>(undefined);
  const [renderer, setRenderer] = useState<"loading" | "webgl" | "fallback">("loading");
  const [phase, setPhase] = useState<DispatchPhase>("ready");
  const [preset, setPreset] = useState<CameraPreset | null>("workshop");
  const [mood, setMood] = useState<LightingMood>("hearth");
  const [flurry, setFlurry] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current!;
    const controller = new AbortController();
    const { signal } = controller;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    function motion() {
      sceneRef.current?.setReducedMotion(media.matches);
      setReduced(media.matches);
      if (media.matches && fallbackTimer.current !== undefined) {
        clearTimeout(fallbackTimer.current);
        fallbackTimer.current = undefined;
        setPhase("arrived");
      }
    }
    motion();
    media.addEventListener("change", motion, { signal });

    function fallback() {
      if (signal.aborted) return;
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
      setRenderer("fallback");
      setPhase((current) => (current === "dispatching" ? "ready" : current));
      controls.current?.close();
    }
    function respond(event: WorkshopEvent, detail?: string) {
      const messages = {
        "lamp-toggle": detail === "hearth" ? "Hearthlight" : "Starlight",
        "parcel-rock": "Wax seal intact · Omarchy #16481",
        "ornament-chime": `A personal thank-you to ${thanks.find((n) => n.toLowerCase() === detail)}`,
        "snow-flurry": "A flurry through the workshop",
      };
      setNotice(messages[event]);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setNotice(""), 2900);
    }
    canvas.addEventListener("webglcontextlost", fallback, { signal });
    async function start() {
      try {
        const { mountScene } = await import("./parcel-scene");
        if (signal.aborted) return;
        const scene = await mountScene(
          canvas,
          {
            initialReducedMotion: media.matches,
            onPhaseChange: setPhase,
            onMoodChange: setMood,
            onFlurryChange: setFlurry,
            onWorkshopEvent: respond,
            onUserOrbit: () => setPreset(null),
          },
          signal,
        );
        if (signal.aborted) return scene?.dispose();
        if (!scene) return fallback();
        scene.setReducedMotion(media.matches);
        sceneRef.current = scene;
        setRenderer("webgl");
      } catch {
        fallback();
      }
    }
    void start();
    return () => {
      controller.abort();
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
      clearTimeout(timer.current);
      clearTimeout(fallbackTimer.current);
    };
  }, []);

  function dispatch() {
    setPreset("workshop");
    setNotice("");
    if (phase !== "ready") {
      if (sceneRef.current) sceneRef.current.reset();
      else {
        clearTimeout(fallbackTimer.current);
        fallbackTimer.current = undefined;
        setPhase("ready");
      }
    } else if (sceneRef.current) sceneRef.current.dispatch();
    else if (reduced) setPhase("arrived");
    else {
      setPhase("dispatching");
      fallbackTimer.current = window.setTimeout(() => {
        fallbackTimer.current = undefined;
        setPhase("arrived");
      }, 1350);
    }
  }

  function inspect(view: CameraPreset) {
    setPreset(view);
    sceneRef.current?.setCameraPreset(view);
    controls.current?.close();
  }
  const status =
    phase === "arrived"
      ? "Bay 05 · Practice complete"
      : phase === "dispatching"
        ? "En route to Bay 05"
        : "Stop I · Omarchy #16481";
  const dialogProps = {
    className: styles.dialog,
    onClick: (e: React.MouseEvent<HTMLDialogElement>) => {
      if (e.target === e.currentTarget) e.currentTarget.close();
    },
  };
  return (
    <section
      className={styles.workshop}
      aria-label="Last Parcel workshop"
      data-renderer={renderer}
      data-mood={mood}
      data-preset={preset}
    >
      <div className={styles.atelier} aria-hidden="true" />
      <canvas
        ref={canvasRef}
        className={styles.scene}
        aria-label="Wrapped Omarchy parcel on a brass conveyor. Drag to look around, or use Workshop controls."
        aria-hidden={renderer !== "webgl"}
      />
      {renderer === "fallback" && (
        <div className={styles.fallback} data-phase={phase} aria-label="Illustrated parcel">
          <span>
            Omarchy
            <br />№ 16481
          </span>
          {phase === "arrived" && <strong>Bay 05</strong>}
        </div>
      )}
      <div className={styles.shade} />
      <header className={styles.copy}>
        <span className={styles.eyebrow} role="status">
          {status}
        </span>
        <h1 className="rail-title">Last Parcel</h1>
        <p>
          From the backlog: all-time model usage in the Agents panel.{" "}
          <em>Droid’s patch is local, not merged.</em>
        </p>
      </header>
      <div className={styles.actions}>
        <button className="rail-action" onClick={dispatch} disabled={renderer === "loading"}>
          {phase === "ready"
            ? "Practice dispatch"
            : phase === "dispatching"
              ? "Cancel dispatch"
              : "Reset parcel"}
        </button>
        <button
          className="rail-secondary"
          aria-haspopup="dialog"
          onClick={() => manifest.current?.showModal()}
        >
          Manifest
        </button>
      </div>
      <footer className={styles.foot}>
        <span role="status">{notice}</span>
        {renderer === "webgl" && (
          <button
            className="rail-secondary"
            aria-haspopup="dialog"
            onClick={() => controls.current?.showModal()}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="M1 7h4m6 0h12M1 17h12m6 0h4" />
              <circle cx="8" cy="7" r="3" />
              <circle cx="16" cy="17" r="3" />
            </svg>{" "}
            Workshop controls
          </button>
        )}
        {renderer === "fallback" && <small>Illustrated mode · 3D unavailable</small>}
      </footer>
      <dialog {...dialogProps} ref={manifest} aria-labelledby="manifest">
        <div>
          <button
            className={styles.close}
            aria-label="Close manifest"
            onClick={() => manifest.current?.close()}
          >
            ×
          </button>
          <Manifest />
        </div>
      </dialog>
      <dialog {...dialogProps} ref={controls} aria-labelledby="controls">
        <div>
          <button
            className={styles.close}
            aria-label="Close controls"
            onClick={() => controls.current?.close()}
          >
            ×
          </button>
          <h2 id="controls">Workshop controls</h2>
          <p>
            Drag to look around, pinch or scroll to zoom. Tap the parcel, candles or keepsakes, or use the
            controls below.
          </p>
          <h3>Look closer</h3>
          <div className={styles.tools}>
            {views.map(([view, label]) => (
              <button key={view} aria-pressed={preset === view} onClick={() => inspect(view)}>
                {label}
              </button>
            ))}
          </div>
          <h3>At the bench</h3>
          <div className={styles.tools}>
            <button
              onClick={() => {
                inspect("parcel");
                sceneRef.current?.rockParcel();
              }}
            >
              Check the seal
            </button>
            <button
              onClick={() => {
                controls.current?.close();
                sceneRef.current?.setLightingMood(mood === "hearth" ? "frost" : "hearth");
              }}
            >
              {mood === "hearth" ? "Starlight" : "Hearthlight"}
            </button>
            {!reduced && (
              <button
                disabled={flurry}
                onClick={() => {
                  controls.current?.close();
                  sceneRef.current?.triggerSnowFlurry();
                }}
              >
                Snow flurry
              </button>
            )}
          </div>
          <h3>Personal thank-yous</h3>
          <div className={styles.tools}>
            {thanks.map((brand, i) => (
              <button
                key={brand}
                onClick={() => {
                  inspect("ornaments");
                  sceneRef.current?.twirl(i);
                }}
              >
                {brand}
              </button>
            ))}
          </div>
        </div>
      </dialog>
    </section>
  );
}
