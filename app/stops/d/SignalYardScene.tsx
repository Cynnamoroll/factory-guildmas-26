"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import ScenePreview from "../../components/ScenePreview";
import type { OrnamentBrand } from "../../components/BrandOrnaments";
import { DispatchLedger } from "./DispatchLedger";
import { ORNAMENT_GIFT_TAGS } from "./dispatch-data";
import type { Ride, SignalYardHandle, YardAction } from "./signal-yard-world";
import styles from "./station.module.css";

const assets = ["study", "fir", "snowfir", "alps"] as const;
const source = (name: string) => `/dispatch/${name}.webp`;
async function decode(name: string) {
  const image = new Image();
  image.src = source(name);
  await image.decode();
  return image;
}

type Tap = Parameters<SignalYardHandle["pick"]>;
type Pending = YardAction | Tap;

function openingTap(host: HTMLElement, x: number, y: number): Tap {
  const bounds = host.getBoundingClientRect();
  const live: Tap = [(x - bounds.left) / bounds.width, (y - bounds.top) / bounds.height];
  const image = host.closest("section")?.querySelector<HTMLImageElement>("[data-scene-preview] img");
  if (!image?.naturalWidth || !image.naturalHeight) return live;
  const opacity = Number(getComputedStyle(image).opacity);
  if (!opacity) return live;
  // Undo centered object-fit: cover while the selected frame is still on screen.
  const rect = image.getBoundingClientRect();
  const scale = Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
  live[2] = {
    x: 0.5 + (x - rect.left - rect.width / 2) / (scale * image.naturalWidth),
    y: 0.5 + (y - rect.top - rect.height / 2) / (scale * image.naturalHeight),
    opacity,
    aspect: image.naturalWidth / image.naturalHeight,
    // The phone view was captured at 375×667 CSS pixels, not its 2x image height.
    short: image.currentSrc.endsWith("/d-phone.webp"),
  };
  return live;
}

export function SignalYardScene() {
  for (const name of assets) preload(source(name), { as: "image" });
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<SignalYardHandle | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const timeout = useRef(0);
  const pending = useRef<Pending[]>([]);
  const press = useRef<{ id: number; x: number; y: number; tap: Tap } | null>(null);
  const [stage, setStage] = useState<"loading" | "ready" | "unavailable">("loading");
  const [ride, setRide] = useState<Ride>("yard");
  const [clear, setClear] = useState(true);
  const [message, setMessage] = useState("");
  const [queued, setQueued] = useState(false);
  const ready = stage === "ready",
    failed = stage === "unavailable";
  const yard = ride === "yard" || ride === "away";
  const announce = useCallback((text: string) => {
    window.clearTimeout(timeout.current);
    setMessage(text);
    timeout.current = window.setTimeout(() => setMessage(""), 4200);
  }, []);
  const showLedger = useCallback(() => {
    const book = dialog.current;
    if (!book) return;
    book.showModal();
    book.scrollTop = 0;
    world.current?.suspend(true);
  }, []);
  function act(action: Pending) {
    if (!ready || !world.current) {
      pending.current.push(action);
      setQueued(true);
    } else if (typeof action === "string") world.current.activate(action);
    else world.current.pick(...action);
  }
  useEffect(() => {
    let alive = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => world.current?.suspend(document.hidden || !!dialog.current?.open);
    const motion = () => world.current?.setReduced(reduce.matches);
    const unavailable = () => {
      if (!alive) return;
      world.current?.dispose();
      world.current = null;
      setStage("unavailable");
      setRide("yard");
      pending.current = [];
    };
    document.addEventListener("visibilitychange", update);
    reduce.addEventListener("change", motion);
    Promise.all([import("./signal-yard-world"), Promise.all(assets.map(decode))])
      .then(([{ mountSignalYardWorld }, [study, fir, snowfir]]) => {
        if (!alive || !host.current) return;
        world.current = mountSignalYardWorld(
          host.current,
          { study, fir, snowfir },
          {
            onReady() {
              if (!alive) return;
              update();
              setStage("ready");
              setQueued(false);
              for (const item of pending.current.splice(0)) {
                if (typeof item === "string") world.current?.activate(item);
                else world.current?.pick(...item);
              }
            },
            onRide(next) {
              if (!alive) return;
              setMessage("");
              setRide(next);
            },
            onSignal: setClear,
            onOrnamentClick(brand) {
              const gift = ORNAMENT_GIFT_TAGS[brand];
              announce(`Thank you, ${gift.title}. ${gift.note}.`);
            },
            onLedger: showLedger,
            onFailure: unavailable,
          },
        );
        if (!world.current) unavailable();
      })
      .catch(unavailable);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", update);
      reduce.removeEventListener("change", motion);
      window.clearTimeout(timeout.current);
      world.current?.dispose();
      world.current = null;
    };
  }, [announce, showLedger]);

  function focus(action: YardAction) {
    return {
      onFocus: () => world.current?.highlight(action),
      onBlur: () => world.current?.highlight(null),
    };
  }

  return (
    <section
      className={styles.stage}
      data-scene-ready={ready}
      data-ride={ride}
      aria-labelledby="dispatch-title"
    >
      <ScenePreview scene="d" ready={ready} failed={failed} />
      <div
        ref={host}
        className={styles.canvas}
        data-scene-tap="pointer"
        aria-hidden="true"
        onPointerDown={(e) => {
          const { pointerId: id, clientX: x, clientY: y } = e;
          press.current = !failed && e.isPrimary && e.button === 0
            ? { id, x, y, tap: openingTap(e.currentTarget, x, y) }
            : null;
        }}
        onPointerCancel={() => {
          press.current = null;
        }}
        onPointerUp={(e) => {
          const start = press.current;
          press.current = null;
          if (!start || failed || start.id !== e.pointerId) return;
          if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 7) act(start.tap);
        }}
      />
      <div className={styles.shade} />
      <header className={styles.intro} data-hidden={!yard} inert={!yard}>
        <p>Stop D &nbsp;·&nbsp; Midnight Dispatch</p>
        <h1 className="rail-title" id="dispatch-title">
          ’Twas the Night
        </h1>
        <button
          className={styles.read}
          type="button"
          tabIndex={yard ? 0 : -1}
          onClick={showLedger}
          aria-haspopup="dialog"
          aria-label="Open Dispatch Ledger: Factory Automation ledger, 9 Dec 2026"
          {...focus("ledger")}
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
        {failed ? (
          <p>3D is unavailable. Open the ledger for the verified Omarchy report and source links.</p>
        ) : yard ? (
          <button
            type="button"
            className="rail-secondary"
            onClick={() => act("train")}
            {...focus("train")}
          >
            {queued ? "Ride queued…" : ride === "away" ? "Rejoin train" : "Ride the train"}
          </button>
        ) : ride === "returning" ? (
          <span role="status">Returning to the yard…</span>
        ) : (
          <>
            {ride === "dispatched" && <span role="status">Signal clear. Express dispatched.</span>}
            <button
              type="button"
              className="rail-secondary"
              onClick={() => world.current?.togglePause()}
            >
              {ride === "paused" ? "Resume" : ride === "dispatched" ? "Play ride" : "Pause"}
            </button>
            <button
              type="button"
              className="rail-secondary"
              onClick={() => world.current?.returnToYard()}
            >
              Return to yard
            </button>
          </>
        )}
      </div>
      {yard && !failed && (
        <div className={styles.keys}>
          <button type="button" onClick={() => act("signal")} {...focus("signal")}>
            Signal: {clear ? "Clear" : "Caution"}
          </button>
          {(Object.keys(ORNAMENT_GIFT_TAGS) as OrnamentBrand[]).map((brand) => (
            <button key={brand} type="button" onClick={() => act(brand)} {...focus(brand)}>
              {ORNAMENT_GIFT_TAGS[brand].title} ornament
            </button>
          ))}
        </div>
      )}
      <div className={styles.status} role="status">
        {message}
      </div>
      <dialog
        ref={dialog}
        className={styles.ledger}
        aria-labelledby="ledger-title"
        onClose={() => world.current?.suspend(document.hidden)}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <DispatchLedger onClose={() => dialog.current?.close()} />
      </dialog>
    </section>
  );
}
