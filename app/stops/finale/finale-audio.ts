/**
 * Opt-in cozy Web Audio soundscape for Day 5 Final D — Gingerbread Hearth.
 * Strictly muted by default: zero AudioContext allocation and zero autoplay
 * until the visitor explicitly clicks the Sound toggle.
 */

export class FinaleAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private hearthGain: GainNode | null = null;
  private hearthSource: AudioBufferSourceNode | null = null;
  private crackleTimer: number | null = null;
  private enabled = false;
  private indoors = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setIndoors(nextIndoors: boolean): void {
    this.indoors = nextIndoors;
    this.updateHearthAmbience();
  }

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (next) {
      const ctx = this.ensureContext();
      if (ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.32, ctx.currentTime, 0.05);
      }
      this.startHearthAmbience();
      this.updateHearthAmbience();
      this.playWelcomeBell();
    } else {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
      this.stopCrackleLoop();
    }
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.32;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    durationSec: number,
    brown = false,
  ): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.03 * white) / 1.03;
        data[i] = Math.max(-1, Math.min(1, last * 3.4));
      } else {
        data[i] = white;
      }
    }
    return buf;
  }

  private startHearthAmbience(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      if (!this.hearthSource) {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer(ctx, 4.0, true);
        src.loop = true;

        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 240;

        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 42;

        const gain = ctx.createGain();
        gain.gain.value = 0.0001;

        src.connect(lp);
        lp.connect(hp);
        hp.connect(gain);
        gain.connect(this.masterGain);
        src.start();

        this.hearthSource = src;
        this.hearthGain = gain;
      }
      this.scheduleNextCrackle();
    } catch {
      // Ignore restricted audio environments
    }
  }

  private updateHearthAmbience(): void {
    if (!this.ctx || !this.hearthGain) return;
    const target = this.enabled ? (this.indoors ? 0.28 : 0.055) : 0.0001;
    this.hearthGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  private stopCrackleLoop(): void {
    if (this.crackleTimer !== null) {
      window.clearTimeout(this.crackleTimer);
      this.crackleTimer = null;
    }
  }

  private scheduleNextCrackle(): void {
    this.stopCrackleLoop();
    if (!this.enabled || typeof window === "undefined") return;
    const delayMs = 240 + Math.random() * 760;
    this.crackleTimer = window.setTimeout(() => {
      this.crackleTimer = null;
      if (!this.enabled) return;
      if (this.indoors) {
        this.playCracklePop();
      }
      this.scheduleNextCrackle();
    }, delayMs);
  }

  private playCracklePop(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.045, false);

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1350 + Math.random() * 2400;
      bp.Q.value = 2.4;

      const gain = ctx.createGain();
      const peak = 0.035 + Math.random() * 0.065;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

      noise.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.044);
    } catch {
      // Ignore audio errors
    }
  }

  private playWelcomeBell(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 warm chord
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.07);

        gain.gain.setValueAtTime(0.0001, now + i * 0.07);
        gain.gain.linearRampToValueAtTime(0.08, now + i * 0.07 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.65);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.68);
      });
    } catch {
      // Ignore
    }
  }

  /** Soft wooden cottage door creak followed by a warm welcoming brass door chime. */
  public playDoorTransition(entering: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;

      // Subtle warm wooden creak (filtered triangle glide)
      const creak = ctx.createOscillator();
      const creakFilter = ctx.createBiquadFilter();
      const creakGain = ctx.createGain();
      creak.type = "triangle";
      creak.frequency.setValueAtTime(entering ? 158 : 210, now);
      creak.frequency.exponentialRampToValueAtTime(entering ? 228 : 142, now + 0.34);

      creakFilter.type = "bandpass";
      creakFilter.frequency.value = 460;
      creakFilter.Q.value = 3.5;

      creakGain.gain.setValueAtTime(0.0001, now);
      creakGain.gain.linearRampToValueAtTime(0.06, now + 0.06);
      creakGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      creak.connect(creakFilter);
      creakFilter.connect(creakGain);
      creakGain.connect(this.masterGain);
      creak.start(now);
      creak.stop(now + 0.44);

      // Brass door-bell chime
      const chimeNotes = entering ? [659.25, 880.0, 1046.5] : [783.99, 659.25];
      chimeNotes.forEach((freq, idx) => {
        const start = now + 0.14 + idx * 0.11;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(start);
        osc.stop(start + 0.95);
      });
    } catch {
      // Ignore
    }
  }

  /** Sparkling crystalline snow-globe swirl & music-box twinkle cascade. */
  public playSnowGlobeShake(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const notes = [1046.5, 1318.51, 1567.98, 2093.0, 1760.0, 1567.98, 1318.51];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.068;
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        harmonic.type = "triangle";
        harmonic.frequency.setValueAtTime(freq * 2, start);

        const hGain = ctx.createGain();
        hGain.gain.value = 0.14;

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.09, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);

        osc.connect(gain);
        harmonic.connect(hGain);
        hGain.connect(gain);
        gain.connect(this.masterGain!);

        osc.start(start);
        harmonic.start(start);
        osc.stop(start + 0.68);
        harmonic.stop(start + 0.68);
      });
    } catch {
      // Ignore
    }
  }

  /** Crisp brass telegraph tap for Stop D Midnight Dispatch. */
  public playTelegraphTap(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      // Short "- .." (D in Morse) crisp warm tone
      const pulses: Array<[number, number]> = [
        [0.0, 0.14],
        [0.2, 0.06],
        [0.32, 0.06],
      ];
      for (const [offset, dur] of pulses) {
        const start = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(680, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.008);
        gain.gain.setValueAtTime(0.1, start + dur - 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.02);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + dur + 0.03);
      }
    } catch {
      // Ignore
    }
  }

  /** Soft vintage tube-radio carol triad on Stop R click (never autoplay). */
  public playRadioCarolChord(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1150;
      filter.Q.value = 1.2;
      filter.connect(this.masterGain);

      const chord = [392.0, 493.88, 587.33, 739.99]; // Gmaj7 cozy carol glow
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
        gain.gain.linearRampToValueAtTime(0.075, now + idx * 0.055 + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 1.05);

        osc.connect(gain);
        gain.connect(filter);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 1.1);
      });
    } catch {
      // Ignore
    }
  }

  /** Warm golden ribbon & wax-seal sparkle chime for Stop I parcel. */
  public playParcelSparkle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const notes = [587.33, 880.0, 1174.66];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.06;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.095, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.58);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(start);
        osc.stop(start + 0.62);
      });
    } catch {
      // Ignore
    }
  }

  /** Delicate glass ornament chime when a brand thank-you ornament is clicked. */
  public playOrnamentChime(index = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const pitches = [1046.5, 1174.66, 1318.51, 1567.98];
      const base = pitches[Math.abs(index) % pitches.length];
      [base, base * 1.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.1 : 0.04, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 0.88);
      });
    } catch {
      // Ignore
    }
  }

  public dispose(): void {
    this.enabled = false;
    this.stopCrackleLoop();
    if (this.hearthSource) {
      try {
        this.hearthSource.stop();
      } catch {
        // Already stopped
      }
      this.hearthSource.disconnect();
      this.hearthSource = null;
    }
    this.hearthGain = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
  }
}
