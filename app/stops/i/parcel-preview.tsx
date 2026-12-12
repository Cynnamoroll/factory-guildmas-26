"use client";

import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import ScenePreview from "../../components/ScenePreview";
import { previewFrame, type PreviewFrame } from "./framing";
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
const assets = { wood: "/parcel/walnut.webp", paper: "/parcel/stag.webp", backdrop: "/parcel/atelier.webp" };

async function decode(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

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
  for (const src of Object.values(assets)) preload(src, { as: "image" });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const pending = useRef<"dispatch" | [number, number, PreviewFrame?] | null>(null);
  const loadingPress = useRef<{ id: number; x: number; y: number; frame?: PreviewFrame } | null>(null);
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
  const [queued, setQueued] = useState(false);

  function fallbackDispatch(instant: boolean) {
    if (instant) setPhase("arrived");
    else {
      setPhase("dispatching");
      fallbackTimer.current = window.setTimeout(() => {
        fallbackTimer.current = undefined;
        setPhase("arrived");
      }, 1350);
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current!;
    const controller = new AbortController();
    const { signal } = controller;
    const interaction = new AbortController();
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
      if (signal.aborted || interaction.signal.aborted) return;
      interaction.abort();
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
      setRenderer("fallback");
      setQueued(false);
      loadingPress.current = null;
      clearTimeout(timer.current);
      setNotice(
        pending.current && pending.current !== "dispatch"
          ? "3D unavailable. Use the illustrated parcel."
          : "",
      );
      if (pending.current === "dispatch") fallbackDispatch(media.matches);
      else
        setPhase((current) =>
          current === "dispatching" ? "arrived" : current === "returning" ? "ready" : current,
        );
      pending.current = null;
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
        const [{ mountScene }, wood, paper] = await Promise.all([
          import("./parcel-scene"),
          decode(assets.wood),
          decode(assets.paper),
          decode(assets.backdrop),
        ]);
        if (interaction.signal.aborted) return;
        const scene = mountScene(
          canvas,
          {
            wood,
            paper,
            highlight: highlightRef.current!,
            onManifest: () => manifest.current?.showModal(),
            onFailure: fallback,
            initialReducedMotion: media.matches,
            onPhaseChange: (next) => {
              setPhase(next);
              if (next === "dispatching" || next === "returning" || media.matches) {
                setPreset("workshop");
                setNotice("");
              }
            },
            onMoodChange: setMood,
            onFlurryChange: setFlurry,
            onWorkshopEvent: respond,
            onUserOrbit: () => setPreset(null),
          },
          interaction.signal,
        );
        if (interaction.signal.aborted) return scene?.dispose();
        if (!scene) return fallback();
        sceneRef.current = scene;
        setRenderer("webgl");
        setQueued(false);
        const startAction = pending.current;
        pending.current = null;
        if (startAction) {
          setNotice("");
          if (startAction === "dispatch") scene.dispatch();
          else scene.tap(...startAction);
        }
      } catch {
        fallback();
      }
    }
    void start();
    return () => {
      controller.abort();
      interaction.abort();
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
      clearTimeout(timer.current);
      clearTimeout(fallbackTimer.current);
    };
  }, []);

  function dispatch() {
    if (renderer === "loading" && !sceneRef.current) {
      pending.current = pending.current === "dispatch" ? null : "dispatch";
      setQueued(!!pending.current);
      setNotice(pending.current ? "Dispatch queued" : "");
      return;
    }
    sceneRef.current?.highlight(null);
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
    else fallbackDispatch(reduced);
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
        : phase === "returning"
          ? "Returning to the workshop"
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
      data-scene-ready={renderer === "webgl"}
      data-renderer={renderer}
      data-phase={phase}
      data-mood={mood}
      data-preset={preset}
    >
      <ScenePreview scene="i" ready={renderer === "webgl"} failed={renderer === "fallback"} />
      <div className={styles.atelier} aria-hidden="true" />
      <canvas
        ref={canvasRef}
        data-scene-tap="pointer"
        className={styles.scene}
        aria-label="Tap the parcel or stamp to dispatch, the tag for the manifest or the seal to check it. Drag to look around, or use Workshop controls."
        aria-hidden={renderer !== "webgl"}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || sceneRef.current) {
            loadingPress.current = null;
            return;
          }
          loadingPress.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            frame: previewFrame(event.currentTarget),
          };
        }}
        onPointerCancel={() => {
          loadingPress.current = null;
        }}
        onPointerUp={(event) => {
          const start = loadingPress.current;
          loadingPress.current = null;
          if (
            !start ||
            start.id !== event.pointerId ||
            Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5
          )
            return;
          if (sceneRef.current) {
            sceneRef.current.tap(event.clientX, event.clientY, start.frame);
            return;
          }
          if (pending.current) return;
          pending.current = [event.clientX, event.clientY, start.frame];
          setNotice("Preparing the workshop…");
        }}
      />
      <div className={styles.marker} ref={highlightRef} hidden aria-hidden="true" />
      {renderer === "fallback" && (
        <button
          className={styles.fallback}
          data-phase={phase}
          aria-label="Dispatch illustrated parcel"
          onClick={dispatch}
          disabled={phase !== "ready"}
        >
          <span>
            Omarchy
            <br />№ 16481
          </span>
          {phase === "arrived" && <strong>Bay 05</strong>}
        </button>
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
        <button
          className="rail-action"
          onClick={dispatch}
          disabled={phase === "returning"}
          onFocus={(e) => {
            if (phase === "ready" && e.currentTarget.matches(":focus-visible"))
              sceneRef.current?.highlight("parcel");
          }}
          onBlur={() => sceneRef.current?.highlight(null)}
        >
          {phase === "ready"
            ? queued
              ? "Cancel dispatch"
              : "Practice dispatch"
            : phase === "dispatching"
              ? "Cancel dispatch"
              : phase === "returning"
                ? "Returning…"
                : "Reset parcel"}
        </button>
        <button
          className="rail-secondary"
          aria-haspopup="dialog"
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) sceneRef.current?.highlight("tag");
          }}
          onBlur={() => sceneRef.current?.highlight(null)}
          onClick={() => manifest.current?.showModal()}
        >
          Manifest
        </button>
      </div>
      <footer className={styles.foot}>
        <span role="status">{notice}</span>
        {renderer !== "fallback" && (
          <button
            className="rail-secondary"
            disabled={renderer === "loading"}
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
            Tap the parcel or stamp to dispatch, the tag for the manifest, or the wax seal to check it. Drag
            to look around. Pinch or scroll to zoom.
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
          <details className={styles.keepsakes}>
            <summary>Personal thank-yous</summary>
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
          </details>
        </div>
      </dialog>
    </section>
  );
}
