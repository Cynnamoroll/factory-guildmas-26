"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { OrnamentBrand } from "../../components/BrandOrnaments";
import { DispatchLedger } from "./DispatchLedger";
import {
  MERGED_TOTAL,
  ORNAMENT_GIFT_TAGS,
  STALE_TOTAL,
} from "./dispatch-data";
import {
  mountSignalYardWorld,
  type CameraPreset,
  type SignalAspect,
  type SignalYardHandle,
} from "./signal-yard-world";
import styles from "./station.module.css";

const PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "tower", label: "Signal Tower" },
  { id: "gantry", label: "Ornaments" },
  { id: "viaduct", label: "Viaduct" },
];

export function SignalYardScene() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<SignalYardHandle | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const tagTimerRef = useRef<number | null>(null);

  const [webglFailed, setWebglFailed] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>("overview");
  const [signalAspect, setSignalAspect] = useState<SignalAspect>("clear");
  const [expressCount, setExpressCount] = useState(0);
  const [statusWhisper, setStatusWhisper] = useState<string | null>(null);
  const [activeOrnament, setActiveOrnament] = useState<OrnamentBrand | null>(null);

  const flashStatus = useCallback((msg: string, duration = 2600) => {
    setStatusWhisper(msg);
    if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => {
      setStatusWhisper(null);
      statusTimerRef.current = null;
    }, duration);
  }, []);

  const showOrnamentTag = useCallback((brand: OrnamentBrand) => {
    setActiveOrnament(brand);
    if (tagTimerRef.current !== null) window.clearTimeout(tagTimerRef.current);
    tagTimerRef.current = window.setTimeout(() => {
      setActiveOrnament(null);
      tagTimerRef.current = null;
    }, 5000);
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const handle = mountSignalYardWorld(el, {
      onOrnamentClick: (brand) => {
        showOrnamentTag(brand);
        const tag = ORNAMENT_GIFT_TAGS[brand];
        flashStatus(`${tag.title} ornament chimed — ${tag.note}`);
      },
      onSemaphoreToggle: (nextAspect) => {
        setSignalAspect(nextAspect);
      },
      onStatusPulse: (msg) => {
        flashStatus(msg);
      },
    });

    if (!handle) {
      setWebglFailed(true);
      setLedgerOpen(true);
      return;
    }

    handleRef.current = handle;

    return () => {
      handle.dispose();
      handleRef.current = null;
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
      if (tagTimerRef.current !== null) window.clearTimeout(tagTimerRef.current);
    };
  }, [flashStatus, showOrnamentTag]);

  const handleSelectPreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    handleRef.current?.setCameraPreset(preset);
  };

  const handleToggleSemaphore = () => {
    const next: SignalAspect = signalAspect === "clear" ? "caution" : "clear";
    setSignalAspect(next);
    handleRef.current?.setSignalAspect(next);
    flashStatus(
      next === "clear"
        ? "Signal arm raised to Emerald Clear · Mainline open"
        : "Signal arm set to Amber Caution · Siding inspection"
    );
  };

  const handleDispatchExpress = () => {
    handleRef.current?.dispatchExpress();
    setExpressCount((c) => c + 1);
    flashStatus("Night Shift Express dispatched across the alpine viaduct!");
  };

  const handleSnowFlurry = () => {
    handleRef.current?.triggerSnowFlurry();
    flashStatus("Alpine snow flurry sweeping the signal yard!");
  };

  const ornamentInfo = activeOrnament ? ORNAMENT_GIFT_TAGS[activeOrnament] : null;

  return (
    <section className={styles.worldStage} aria-labelledby="dispatch-title">
      {/* Full-Viewport 100vw x 100vh 3D Three.js Midnight Signal Yard Canvas */}
      {!webglFailed ? (
        <div
          ref={mountRef}
          className={styles.canvasHost}
          aria-label="Interactive 3D midnight alpine railway signal tower and yard with aurora borealis, snow-flocked spruce forests, stone viaduct express train, interactive semaphore signal, emerald mainline cars, amber backlog siding cars, and four sculpted 3D brand ornaments hanging from a spruce gantry"
        />
      ) : (
        <div className={styles.fallbackStage}>
          <div className={styles.fallbackBanner}>
            <p className={styles.brassEyebrow}>STOP D · MIDNIGHT SIGNAL YARD</p>
            <h1 id="dispatch-title" className={styles.fallbackTitle}>
              Midnight Dispatch
            </h1>
            <p>
              WebGL is unavailable in this browser session, so the 3D alpine signal yard is paused.
              All verified Factory Automation dispatch data and public Omarchy links remain open below.
            </p>
          </div>
          <div className={styles.fallbackLedgerWrap}>
            <DispatchLedger />
          </div>
        </div>
      )}

      {!webglFailed && (
        <>
          {/* Compact Top-Left Floating Glass-and-Brass Telemetry Card */}
          <aside className={styles.hudTopLeft} aria-label="Stop D verified snapshot summary">
            <p className={styles.hudKicker}>STOP D · MIDNIGHT DISPATCH</p>
            <h1 id="dispatch-title" className={styles.hudTitle}>
              Midnight Signal Yard
            </h1>
            <div className={styles.hudPills}>
              <div className={styles.hudStat}>
                <span className={styles.dotEmerald} aria-hidden="true" />
                <div>
                  <strong>{MERGED_TOTAL}</strong>
                  <span>Merged PRs (7d)</span>
                </div>
              </div>
              <div className={styles.hudStat}>
                <span className={styles.dotAmber} aria-hidden="true" />
                <div>
                  <strong>{STALE_TOTAL.toLocaleString("en-US")}</strong>
                  <span>Stale Issues (&gt;30d)</span>
                </div>
              </div>
            </div>
            <p className={styles.hudHint}>
              Drag to orbit · Click the 3D semaphore or any gantry ornament
            </p>
          </aside>

          {/* Top-Right Collapsible Ledger Toggle Button */}
          <div className={styles.hudTopRight}>
            <button
              type="button"
              className={ledgerOpen ? styles.ledgerToggleActive : styles.ledgerToggle}
              onClick={() => setLedgerOpen((open) => !open)}
              aria-expanded={ledgerOpen}
              aria-controls="dispatch-ledger-drawer"
            >
              <span className={styles.ledgerToggleIcon} aria-hidden="true">
                {ledgerOpen ? "✕" : "✦"}
              </span>
              <span>{ledgerOpen ? "Hide Ledger" : "Open Dispatch Ledger"}</span>
            </button>
          </div>

          {/* Collapsible Floating Glass-and-Brass Conductor's Dispatch Drawer */}
          {ledgerOpen && (
            <aside
              id="dispatch-ledger-drawer"
              className={styles.drawerOverlay}
              aria-label="Conductor's Departure Ledger drawer"
            >
              <DispatchLedger onClose={() => setLedgerOpen(false)} />
            </aside>
          )}

          {/* Tied Parchment Ornament Thank-You Toast (when clicking any 3D ornament) */}
          {ornamentInfo && (
            <div className={styles.ornamentToast} role="status" aria-live="polite">
              <span
                className={styles.toastEyelet}
                style={{ borderColor: ornamentInfo.accent }}
                aria-hidden="true"
              />
              <div className={styles.toastCopy}>
                <strong>{ornamentInfo.title}</strong>
                <span>{ornamentInfo.note}</span>
              </div>
              <button
                type="button"
                className={styles.toastClose}
                onClick={() => setActiveOrnament(null)}
                aria-label="Dismiss thank-you note"
              >
                ✕
              </button>
            </div>
          )}

          {/* Transient Live Status Whisper */}
          {statusWhisper && (
            <div className={styles.statusWhisper} role="status" aria-live="polite">
              <span className={styles.whisperDot} aria-hidden="true" />
              <span>{statusWhisper}</span>
            </div>
          )}

          {/* Bottom-Center Floating Glass-and-Brass Camera & Playful Holiday Control Dock */}
          <nav className={styles.bottomDock} aria-label="3D signal yard camera and holiday controls">
            <div className={styles.dockGroup} role="group" aria-label="Camera views">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={
                    activePreset === p.id
                      ? `${styles.dockBtn} ${styles.dockBtnActive}`
                      : styles.dockBtn
                  }
                  onClick={() => handleSelectPreset(p.id)}
                  aria-pressed={activePreset === p.id}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <span className={styles.dockDivider} aria-hidden="true" />

            <div className={styles.dockGroup} role="group" aria-label="Interactive yard actions">
              <button
                type="button"
                className={styles.dockPrimaryBtn}
                onClick={handleDispatchExpress}
              >
                <span className={styles.sparkDot} aria-hidden="true" />
                <span>
                  Dispatch Express{expressCount > 0 ? ` (${expressCount})` : ""}
                </span>
              </button>

              <button
                type="button"
                className={styles.dockBtn}
                onClick={handleToggleSemaphore}
                aria-pressed={signalAspect === "caution"}
              >
                <span
                  className={signalAspect === "clear" ? styles.dotEmerald : styles.dotAmber}
                  aria-hidden="true"
                />
                <span>{signalAspect === "clear" ? "Signal: Clear" : "Signal: Caution"}</span>
              </button>

              <button
                type="button"
                className={styles.dockBtn}
                onClick={handleSnowFlurry}
              >
                <span>Snow Flurry</span>
              </button>
            </div>
          </nav>
        </>
      )}
    </section>
  );
}
