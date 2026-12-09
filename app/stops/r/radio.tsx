"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import CarriageWindow from "./carriage-window";
import Oscilloscope from "./oscilloscope";
import RadioCarScene, {
  type CameraPresetId,
  type OrnamentClickPayload,
} from "./RadioCarScene";
import { RadioSynth } from "./radio-audio";
import {
  CHANNELS,
  DEFAULT_CHANNEL_INDEX,
  OFFICIAL_REPLAY_URL,
  OFFICIAL_STOP_R_URL,
} from "./stations-data";
import styles from "./radio.module.css";

const CAMERA_LABELS: Array<{ id: CameraPresetId; label: string }> = [
  { id: "lounge", label: "Observation Lounge" },
  { id: "ornaments", label: "Window & Ornaments" },
  { id: "radio", label: "Vacuum-Tube Radio" },
];

export default function Radio() {
  const [index, setIndex] = useState(DEFAULT_CHANNEL_INDEX);
  const [audioOn, setAudioOn] = useState(false); // STRICTLY muted by default — zero autoplay
  const [reducedMotion, setReducedMotion] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>("lounge");
  const [passOpen, setPassOpen] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [skyActionTick, setSkyActionTick] = useState(0);
  const [activeTag, setActiveTag] = useState<OrnamentClickPayload | null>(null);

  const synthRef = useRef<RadioSynth | null>(null);
  const tagTimerRef = useRef<number | null>(null);

  const channel = CHANNELS[index];
  const last = CHANNELS.length - 1;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPassOpen(false);
        setActiveTag(null);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  useEffect(() => {
    return () => {
      if (tagTimerRef.current) window.clearTimeout(tagTimerRef.current);
      synthRef.current?.dispose();
      synthRef.current = null;
    };
  }, []);

  const selectChannel = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(last, nextIndex));
      if (clamped === index) return;
      setIndex(clamped);
      if (audioOn && synthRef.current) {
        synthRef.current.tuneTo(CHANNELS[clamped], true);
      }
    },
    [audioOn, index, last]
  );

  const toggleAudio = () => {
    if (!synthRef.current) {
      synthRef.current = new RadioSynth();
    }
    const next = !audioOn;
    const active = synthRef.current.setEnabled(next, channel);
    setAudioOn(active);
  };

  const triggerSkyMagic = useCallback(() => {
    setSkyActionTick((t) => t + 1);
    if (audioOn && synthRef.current) {
      synthRef.current.playStarChime();
    }
  }, [audioOn]);

  const handleWindowMagic = useCallback(() => {
    if (audioOn && synthRef.current) {
      synthRef.current.playStarChime();
    }
  }, [audioOn]);

  const handleOrnamentClick = useCallback(
    (payload: OrnamentClickPayload) => {
      setActiveTag(payload);
      if (tagTimerRef.current) window.clearTimeout(tagTimerRef.current);
      tagTimerRef.current = window.setTimeout(() => setActiveTag(null), 5500);
      if (audioOn && synthRef.current) {
        synthRef.current.playStarChime();
      }
    },
    [audioOn]
  );

  const handleWebGLFallback = useCallback(() => {
    setWebglUnavailable(true);
  }, []);

  return (
    <div className={styles.viewport}>
      <h1 className={styles.srOnly} id="radio-title">
        Stop R — Radio Car 3D Luxury Sleeper Observation Lounge
      </h1>

      {/* Full-Viewport 100vw x 100vh 3D Luxury Sleeper Carriage World (or graceful 2D fallback) */}
      {!webglUnavailable ? (
        <RadioCarScene
          channel={channel}
          channelIndex={index}
          cameraPreset={cameraPreset}
          reducedMotion={reducedMotion}
          audioOn={audioOn}
          skyActionTick={skyActionTick}
          onSelectChannel={selectChannel}
          onOrnamentClick={handleOrnamentClick}
          onWindowMagic={handleWindowMagic}
          onWebGLFallback={handleWebGLFallback}
        />
      ) : (
        <div className={styles.fallbackBackdrop}>
          <div className={styles.fallbackFrame}>
            <CarriageWindow
              channel={channel}
              detentIndex={index}
              reducedMotion={reducedMotion}
              onWindowSparkle={handleWindowMagic}
            />
            <p className={styles.fallbackNote}>
              3D WebGL view unavailable on this device — showing cozy 2D observation window.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Floating Camera Preset Pill */}
      {!webglUnavailable ? (
        <div className={styles.topLeftHud} role="group" aria-label="Carriage camera views">
          <span className={styles.hudBadge}>CAR 02 · RADIO CAR</span>
          <div className={styles.cameraPills}>
            {CAMERA_LABELS.map((cam) => {
              const active = cameraPreset === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  className={`${styles.cameraBtn} ${active ? styles.cameraBtnActive : ""}`}
                  aria-pressed={active}
                  onClick={() => setCameraPreset(cam.id)}
                >
                  {cam.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Top-Right Collapsible Official Stop R Boarding Pass Popover Trigger */}
      <div className={styles.topRightHud}>
        <button
          type="button"
          className={`${styles.passTriggerBtn} ${passOpen ? styles.passTriggerOpen : ""}`}
          aria-expanded={passOpen}
          aria-controls="official-stop-r-pass"
          onClick={() => setPassOpen((open) => !open)}
        >
          <span className={styles.passSealDot} aria-hidden="true" />
          <span>Official Stop R Replay &amp; Form</span>
          <span aria-hidden="true">{passOpen ? "▴" : "▾"}</span>
        </button>

        {passOpen ? (
          <aside
            id="official-stop-r-pass"
            className={styles.passPopover}
            aria-label="Official Stop R compliance boarding pass"
          >
            <div className={styles.passHeaderRow}>
              <span className={styles.passKicker}>OFFICIAL STOP R BOARDING PASS</span>
              <span className={styles.passStamp}>UNOFFICIAL VIGNETTE · NO STAMP HERE</span>
            </div>
            <h2 className={styles.passTitle}>Complete Stop R on Factory’s Official Site</h2>
            <p className={styles.passCopy}>
              This 3D sleeper carriage is an unofficial Guildmas companion vignette. Tuning the
              shortwave radio does not earn a stamp, and the real secret word is never published or
              stored here. Watch Factory’s Dec 2 <code>@FactoryDevs</code> livestream replay, catch
              the spoken word, and submit it after signing in on Factory’s official Stop R page.
            </p>
            <div className={styles.passActions}>
              <a
                href={OFFICIAL_REPLAY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.passPrimaryBtn}
              >
                Watch @FactoryDevs Replay <span aria-hidden="true">↗</span>
              </a>
              <a
                href={OFFICIAL_STOP_R_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.passSecondaryBtn}
              >
                Open Official Stop R Form <span aria-hidden="true">↗</span>
              </a>
            </div>
          </aside>
        ) : null}
      </div>

      {/* Interactive 3D Ornament Gift-Tag Toast */}
      {activeTag ? (
        <div className={styles.ornamentToast} role="status" aria-live="polite">
          <div className={styles.ornamentToastTag}>
            <span className={styles.ornamentToastKicker}>HANGING ORNAMENT GIFT TAG</span>
            <strong>{activeTag.title}</strong>
            <span>{activeTag.note}</span>
          </div>
          <button
            type="button"
            className={styles.ornamentToastClose}
            aria-label="Dismiss gift tag"
            onClick={() => setActiveTag(null)}
          >
            ×
          </button>
        </div>
      ) : null}

      {/* Sleek Floating Translucent Glass-and-Brass Bottom Radio Tuner Dock */}
      <section className={styles.tunerDock} aria-label="Shortwave radio tuner controls">
        {/* Upper Dock Row: Readout, Live Dispatch, Mini Waveform, Shooting Star, Opt-In Audio */}
        <div className={styles.dockTopRow}>
          <div className={styles.dockStationMeta}>
            <div className={styles.dockFreqGroup}>
              <strong className={styles.dockFreq}>{channel.freqLabel}</strong>
              <span className={styles.dockUnit}>MHz</span>
              <span className={styles.dockCallsign}>{channel.callsign}</span>
            </div>
            <span
              className={`${styles.carolPill} ${audioOn ? styles.carolPillPlaying : ""}`}
              title={`${channel.carolTitle} (${channel.carolCredit})`}
              aria-live="polite"
            >
              <span className={styles.carolNote} aria-hidden="true">
                ♪
              </span>
              <span className={styles.carolTitle}>{channel.carolTitle}</span>
              <span className={styles.carolTag}>· Public Domain</span>
            </span>
            <div className={styles.dockDispatch} aria-live="polite" aria-atomic="true">
              <strong>{channel.name}:</strong> {channel.signal}
            </div>
          </div>

          <div className={styles.dockUtilities}>
            <Oscilloscope channel={channel} reducedMotion={reducedMotion} compact />

            <button
              type="button"
              className={styles.magicBtn}
              onClick={triggerSkyMagic}
              title="Launch a shooting star and snow gust across the winter sky"
            >
              <span aria-hidden="true">✦</span>
              <span>Shooting Star</span>
            </button>

            <button
              type="button"
              className={`${styles.audioBtn} ${audioOn ? styles.audioBtnOn : ""}`}
              aria-pressed={audioOn}
              onClick={toggleAudio}
            >
              <span className={styles.audioLed} aria-hidden="true" />
              <span>{audioOn ? "Audio: On" : "Audio: Off"}</span>
            </button>
          </div>
        </div>

        {/* Lower Dock Row: 5 Engraved Brass Presets + Smooth Accessible Frequency Slider */}
        <div className={styles.dockBottomRow}>
          <div className={styles.presetStrip} role="group" aria-label="Radio station presets">
            {CHANNELS.map((ch, i) => {
              const active = i === index;
              return (
                <button
                  key={ch.id}
                  type="button"
                  className={`${styles.presetBtn} ${active ? styles.presetBtnActive : ""}`}
                  aria-pressed={active}
                  onClick={() => selectChannel(i)}
                >
                  <span className={styles.presetJewel} aria-hidden="true" />
                  <strong className={styles.presetFreq}>{ch.freqLabel}</strong>
                  <span className={styles.presetName}>{ch.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className={styles.dockSliderWrap}>
            <label htmlFor="radio-dial" className={styles.srOnly}>
              Tune radio frequency
            </label>
            <button
              type="button"
              className={styles.stepBtn}
              aria-label="Previous frequency"
              disabled={index === 0}
              onClick={() => selectChannel(index - 1)}
            >
              −
            </button>
            <input
              id="radio-dial"
              className={styles.rangeInput}
              type="range"
              min={0}
              max={last}
              step={1}
              value={index}
              aria-valuetext={`${channel.freqLabel} megahertz, ${channel.name}, ${channel.carolTitle}`}
              onChange={(event) => selectChannel(Number(event.currentTarget.value))}
            />
            <button
              type="button"
              className={styles.stepBtn}
              aria-label="Next frequency"
              disabled={index === last}
              onClick={() => selectChannel(index + 1)}
            >
              +
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
