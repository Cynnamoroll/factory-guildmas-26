"use client";

import { useEffect, useRef, useState } from "react";
import ScenePreview from "../../components/ScenePreview";
import { ORNAMENT_GIFT_TAGS, type BrandOrnamentKind } from "../../components/three-ornaments";
import CarriageWindow from "./carriage-window";
import Oscilloscope from "./oscilloscope";
import RadioCarScene, { type CameraPresetId } from "./RadioCarScene";
import { RadioSynth } from "./radio-audio";
import { CHANNELS, DEFAULT_CHANNEL_INDEX, OFFICIAL_REPLAY_URL, OFFICIAL_STOP_R_URL } from "./stations-data";
import styles from "./radio.module.css";

const CAMERAS = {
  radio: "Radio close-up",
  ornaments: "Window & Ornaments",
};

export default function Radio() {
  const [index, setIndex] = useState(DEFAULT_CHANNEL_INDEX);
  const [audioOn, setAudioOn] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [preset, setPreset] = useState<CameraPresetId>("lounge");
  const [fallback, setFallback] = useState(false);
  const [ready, setReady] = useState(false);
  const [wish, setWish] = useState(0);
  const [tag, setTag] = useState<BrandOrnamentKind | null>(null);
  const [panel, setPanel] = useState<"tuner" | "car" | null>(null);
  const synth = useRef<RadioSynth | null>(null);
  const footer = useRef<HTMLElement>(null);
  const channel = CHANNELS[index];
  const last = CHANNELS.length - 1;

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => {
      motion.removeEventListener("change", update);
      synth.current?.dispose();
      synth.current = null;
    };
  }, []);

  useEffect(() => {
    if (!tag) return;
    const timer = window.setTimeout(() => setTag(null), 5600);
    return () => window.clearTimeout(timer);
  }, [tag]);

  useEffect(() => {
    const outside = (e: Event) => {
      if (!footer.current?.contains(e.target as Node)) {
        setPanel(null);
        // A touch tap focuses the main landmark after pointerup opens the ornament tag.
        if (e.type === "pointerdown") setTag(null);
      }
    };
    const keyboard = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTag(null);
        if (panel) document.getElementById(`radio-${panel}`)?.focus();
        else if (!tag) setPreset("lounge");
        setPanel(null);
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", keyboard);
    };
  }, [panel, tag]);

  function tune(next: number) {
    if (next === index || !CHANNELS[next]) return;
    setIndex(next);
    synth.current?.tuneTo(CHANNELS[next]);
  }

  function inspectCabinet() {
    setPanel(null);
    setTag(null);
    setPreset((view) => (view === "radio" ? "lounge" : "radio"));
  }

  function audio() {
    synth.current ??= new RadioSynth();
    setAudioOn(synth.current.setEnabled(!audioOn, channel));
  }

  function closeViews() {
    if (panel === "car") document.getElementById("radio-car")?.focus();
    setPanel(null);
  }

  function showTag(brand: BrandOrnamentKind) {
    closeViews();
    setTag(brand);
    synth.current?.playStarChime();
  }

  function shootingStar() {
    setWish((t) => t + 1);
    closeViews();
    synth.current?.playStarChime();
  }

  const lounge = preset === "lounge" || fallback;
  return (
    <section className={styles.viewport} data-fallback={fallback} data-scene-ready={ready && !fallback}>
      <ScenePreview scene="r" ready={ready} failed={fallback} />
      {!fallback ? (
        <RadioCarScene
          index={index}
          preset={preset}
          reducedMotion={reduced}
          audioOn={audioOn}
          wish={wish}
          ornament={tag}
          onSelect={tune}
          onCabinet={inspectCabinet}
          onTag={showTag}
          onWish={shootingStar}
          onReady={() => setReady(true)}
          onFallback={() => setFallback(true)}
        />
      ) : (
        <div className={styles.fallbackFrame}>
          <CarriageWindow
            channel={channel}
            detentIndex={index}
            reducedMotion={reduced}
            onWindowSparkle={shootingStar}
          />
        </div>
      )}
      <div className={styles.shade} data-lounge={lounge} />
      {lounge ? (
        <div className={styles.intro}>
          <div className={styles.label}>Stop R &nbsp;·&nbsp; Livestream</div>
          <h1 className="rail-title">Radio Car</h1>
          <p>Catch the word in Factory’s Dec 2 replay. Sign in at the official stop to enter it.</p>
          <div className={styles.links}>
            <a className="rail-action" target="_blank" rel="noopener noreferrer" href={OFFICIAL_REPLAY_URL}>
              Watch replay
            </a>
            <a
              className="rail-secondary"
              target="_blank"
              rel="noopener noreferrer"
              href={OFFICIAL_STOP_R_URL}
            >
              Official stop ↗
            </a>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={`rail-secondary ${styles.back}`}
          onClick={() => setPreset("lounge")}
        >
          ← Radio Car
        </button>
      )}

      <footer ref={footer} className={styles.footer} aria-label="Shortwave radio tuner controls">
        {tag && (
          <button
            className={styles.tag}
            type="button"
            aria-label="Dismiss gift tag"
            onClick={() => setTag(null)}
          >
            <span role="status">
              <strong>{ORNAMENT_GIFT_TAGS[tag].title}</strong> · {ORNAMENT_GIFT_TAGS[tag].note}
            </span>{" "}
            ×
          </button>
        )}
        <div className={styles.player}>
          <button
            type="button"
            className={styles.play}
            onClick={audio}
            aria-pressed={audioOn}
            aria-label={audioOn ? "Audio: On" : "Audio: Off"}
            title={audioOn ? "Mute radio" : "Play carol"}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor">
              <path d={audioOn ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M6 3 21 12 6 21Z"} />
            </svg>
          </button>
          <button
            type="button"
            className={styles.now}
            aria-expanded={panel === "tuner"}
            aria-controls="radio-stations"
            id="radio-tuner"
            title="Tune the radio"
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              tune((index + (event.key === "ArrowRight" ? 1 : -1) + CHANNELS.length) % CHANNELS.length);
            }}
            onClick={() => {
              setTag(null);
              setPanel(panel === "tuner" ? null : "tuner");
            }}
          >
            <span className={styles.label}>
              {channel.freqLabel} MHz · {audioOn ? "On air" : "Audio off"}
            </span>
            <span aria-live="polite">
              <span key={index} className={styles.song}>
                {channel.carolTitle}
              </span>{" "}
              <span aria-hidden="true">⌃</span>
            </span>
          </button>
        </div>
        {panel === "tuner" && (
          <section id="radio-stations" className={styles.drawer} aria-label="Radio station presets">
            <div className={styles.drawerHead}>
              <h2>{channel.name}</h2>
              <Oscilloscope channel={channel} reducedMotion={reduced} compact />
            </div>
            <p aria-live="polite">{channel.signal}</p>
            {CHANNELS.map((station, i) => (
              <button key={station.id} type="button" onClick={() => tune(i)} aria-pressed={i === index}>
                <span>{station.freqLabel}</span>
                {station.carolTitle}
              </button>
            ))}
            <input
              type="range"
              min={0}
              max={last}
              step={1}
              value={index}
              aria-label="Tune radio frequency"
              aria-valuetext={`${channel.freqLabel} megahertz, ${channel.name}, ${channel.carolTitle}`}
              onChange={(e) => tune(Number(e.currentTarget.value))}
            />
            <p>
              {channel.carolCredit} · Unofficial radio. No stamp here. Sign in at the official stop to
              submit the word.
            </p>
          </section>
        )}
        <button
          type="button"
          className={styles.more}
          aria-expanded={panel === "car"}
          aria-controls="radio-views"
          id="radio-car"
          onClick={() => {
            setTag(null);
            setPanel(panel === "car" ? null : "car");
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path d="M1 7h6m5 0h11M1 17h12m5 0h5" />
            <circle cx="9.5" cy="7" r="2.5" />
            <circle cx="15.5" cy="17" r="2.5" />
          </svg>
          <span>{fallback ? "Gift tags" : "Explore car"}</span>
        </button>
        {panel === "car" && (
          <section
            className={`${styles.drawer} ${styles.views}`}
            id="radio-views"
            aria-label="Explore Radio Car"
          >
            {!fallback && (
              <>
                <h2>Explore the car</h2>
                {(Object.keys(CAMERAS) as (keyof typeof CAMERAS)[])
                  .filter((key) => key !== preset)
                  .map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setPreset(key);
                        closeViews();
                      }}
                    >
                      {CAMERAS[key]}
                    </button>
                  ))}
                <button type="button" onClick={shootingStar}>
                  Shooting Star
                </button>
              </>
            )}
            <h2>Ornament tags</h2>
            {(Object.keys(ORNAMENT_GIFT_TAGS) as BrandOrnamentKind[]).map((brand) => (
              <button key={brand} type="button" onClick={() => showTag(brand)}>
                {ORNAMENT_GIFT_TAGS[brand].title}
              </button>
            ))}
          </section>
        )}
      </footer>
    </section>
  );
}
