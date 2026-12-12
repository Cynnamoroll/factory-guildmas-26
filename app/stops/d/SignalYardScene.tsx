"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { OrnamentBrand } from "../../components/BrandOrnaments";
import { DispatchLedger } from "./DispatchLedger";
import { ORNAMENT_GIFT_TAGS } from "./dispatch-data";
import type { CameraPreset, SignalAspect, SignalYardHandle } from "./signal-yard-world";
import styles from "./station.module.css";

const views: Record<CameraPreset, string> = {
  overview: "Overview",
  tower: "Signal Tower",
  gantry: "Ornaments",
  viaduct: "Viaduct",
};

export function SignalYardScene() {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<SignalYardHandle | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const controls = useRef<HTMLDetailsElement>(null);
  const timeout = useRef<number>(0);
  const [stage, setStage] = useState<"loading" | "ready" | "unavailable">("loading");
  const [view, setView] = useState<CameraPreset>("overview");
  const [aspect, setAspect] = useState<SignalAspect>("clear");
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState("");
  const [paused, setPaused] = useState(false);
  const [reading, setReading] = useState(false);

  const announce = useCallback((text: string) => {
    window.clearTimeout(timeout.current);
    setMessage(text);
    timeout.current = window.setTimeout(() => setMessage(""), 4400);
  }, []);

  const showLedger = useCallback(() => {
    if (controls.current) controls.current.open = false;
    if (dialog.current) dialog.current.scrollTop = 0;
    dialog.current?.showModal();
    setReading(true);
  }, []);

  useEffect(() => {
    let alive = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setPaused(reduce.matches);
    motion();
    reduce.addEventListener("change", motion);
    const unavailable = () => {
      if (!alive) return;
      world.current?.dispose();
      world.current = null;
      setStage("unavailable");
    };
    import("./signal-yard-world")
      .then(({ mountSignalYardWorld }) => {
        if (!alive || !host.current) return;
        world.current = mountSignalYardWorld(host.current, {
          onOrnamentClick(brand) {
            const gift = ORNAMENT_GIFT_TAGS[brand];
            announce(`Thank you, ${gift.title}. ${gift.note}.`);
          },
          onSemaphoreToggle(next) {
            setAspect(next);
            announce(
              next === "clear" ? "Signal clear. Mainline open." : "Amber caution. Siding inspection.",
            );
          },
          onDispatch() {
            setCount((previous) => previous + 1);
            announce("The Midnight Express is off across the viaduct.");
          },
          onLedger: showLedger,
          onFailure: unavailable,
        });
        if (world.current) setStage("ready");
        else unavailable();
      })
      .catch(unavailable);
    return () => {
      alive = false;
      reduce.removeEventListener("change", motion);
      window.clearTimeout(timeout.current);
      world.current?.dispose();
      world.current = null;
    };
  }, [announce, showLedger]);

  useEffect(() => {
    const update = () => world.current?.setPaused(paused || reading || document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [paused, reading, stage]);

  function closeControls() {
    if (controls.current?.open) {
      controls.current.open = false;
      controls.current.querySelector("summary")?.focus();
    }
  }

  function choose(next: CameraPreset) {
    setView(next);
    world.current?.setCameraPreset(next);
    closeControls();
  }

  return (
    <section className={styles.stage} aria-labelledby="dispatch-title">
      <div ref={host} className={styles.canvas} onPointerDown={closeControls} aria-hidden="true" />
      <div className={styles.shade} />
      <header className={styles.intro}>
        <p>Stop D &nbsp;·&nbsp; Midnight Dispatch</p>
        <h1 className="rail-title" id="dispatch-title">
          ’Twas the Night
        </h1>
        <button
          className={styles.read}
          type="button"
          onClick={showLedger}
          aria-haspopup="dialog"
          aria-label="Open Dispatch Ledger: Factory Automation ledger, 9 Dec 2026"
        >
          <svg
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M2 4q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1zm10 1v15" />
          </svg>
          <span>
            Factory Automation ledger <time dateTime="2026-12-09">9 Dec 2026</time>
          </span>
        </button>
      </header>

      <div className={styles.action}>
        {stage === "unavailable" ? (
          <p>3D is unavailable. Open the ledger for the verified Omarchy report and source links.</p>
        ) : (
          <button
            type="button"
            className="rail-action"
            disabled={stage !== "ready"}
            onClick={() => world.current?.dispatchExpress()}
          >
            {stage === "loading"
              ? "Lighting the platform…"
              : `Dispatch Express${count ? ` (${count})` : ""}`}
          </button>
        )}
      </div>

      {stage === "ready" && (
        <details
          ref={controls}
          className={styles.controls}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeControls();
          }}
        >
          <summary className="rail-secondary">Yard controls</summary>
          <div className={styles.menu}>
            <p>Drag to orbit or choose a view.</p>
            <div role="group" aria-label="Camera views">
              {(Object.keys(views) as CameraPreset[]).map((key) => (
                <button type="button" key={key} aria-pressed={view === key} onClick={() => choose(key)}>
                  {views[key]}
                </button>
              ))}
            </div>
            <p>Pull the lever to dispatch the express.</p>
            <div role="group" aria-label="Interactive yard actions">
              <button
                type="button"
                onClick={() => world.current?.setSignalAspect(aspect === "clear" ? "caution" : "clear")}
              >
                Signal: {aspect === "clear" ? "Clear" : "Caution"}
              </button>
              <button
                type="button"
                onClick={() => {
                  world.current?.triggerSnowFlurry();
                  announce("Snow flurries over the platform.");
                  closeControls();
                }}
              >
                Snow Flurry
              </button>
              <button type="button" onClick={() => setPaused((previous) => !previous)}>
                {paused ? "Resume motion" : "Pause motion"}
              </button>
            </div>
            <p>Thank-you ornaments</p>
            <div role="group" aria-label="Thank-you ornaments">
              {(Object.keys(ORNAMENT_GIFT_TAGS) as OrnamentBrand[]).map((brand) => (
                <button
                  type="button"
                  key={brand}
                  onClick={() => {
                    choose("gantry");
                    world.current?.chime(brand);
                  }}
                >
                  {ORNAMENT_GIFT_TAGS[brand].title}
                </button>
              ))}
            </div>
          </div>
        </details>
      )}
      <div className={styles.status} role="status">
        {message}
      </div>
      <dialog
        ref={dialog}
        className={styles.ledger}
        aria-labelledby="ledger-title"
        onClose={() => setReading(false)}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <DispatchLedger onClose={() => dialog.current?.close()} />
      </dialog>
    </section>
  );
}
