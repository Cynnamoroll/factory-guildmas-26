/**
 * Opt-in cozy Web Audio synthesizer for Stop O (Gingerbread Junction).
 * Strictly muted by default: no AudioContext is instantiated until the user
 * explicitly enables sound via the HUD toggle.
 */

export class VillageAudio {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private masterGain: GainNode | null = null;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (next) {
      this.ensureContext();
      if (this.ctx && this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.04);
      }
      this.playMusicBox(0);
    } else if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
    }
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /** Warm dual-tone miniature brass steam whistle with soft steam breath. */
  public playWhistle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const tones = [587.33, 739.99, 880.0]; // D5 - F#5 - A5 warm brass triad
      const vols = [0.22, 0.16, 0.09];

      tones.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq * 0.985, now);
        osc.frequency.exponentialRampToValueAtTime(freq, now + 0.08);
        osc.frequency.setValueAtTime(freq, now + 0.55);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.97, now + 0.85);

        filter.type = "lowpass";
        filter.frequency.value = 1800;

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vols[idx], now + 0.06);
        gain.gain.setValueAtTime(vols[idx] * 0.88, now + 0.52);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 0.96);
      });

      // Soft steam puff breath
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.8);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1400, now);
      bp.Q.value = 1.6;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.075, now + 0.05);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.8);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  /** Resonant Victorian brass clocktower cathedral bell toll. */
  public playBellToll(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const strikes = [0, 0.42];
      const partials = [
        { freq: 440, gain: 0.24, decay: 1.55 },
        { freq: 882, gain: 0.12, decay: 1.05 },
        { freq: 1324, gain: 0.07, decay: 0.68 },
        { freq: 1768, gain: 0.04, decay: 0.45 },
      ];

      strikes.forEach((offset, sIdx) => {
        const t = now + offset;
        const scale = sIdx === 0 ? 1 : 0.72;
        partials.forEach((p) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(p.freq * (sIdx === 1 ? 1.122 : 1), t);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(p.gain * scale, t + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);
          osc.connect(gain);
          gain.connect(this.masterGain!);
          osc.start(t);
          osc.stop(t + p.decay + 0.05);
        });
      });
    } catch {
      // Ignore audio errors
    }
  }

  /** Sparkling music-box celesta chime for ornaments, snowman, and tree light show. */
  public playMusicBox(seed = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const scale = [783.99, 880.0, 987.77, 1174.66, 1318.51, 1567.98]; // G major pentatonic
      const start = Math.abs(seed) % scale.length;
      const notes = [scale[start], scale[(start + 2) % scale.length], scale[(start + 4) % scale.length]];

      notes.forEach((freq, i) => {
        const t = now + i * 0.075;
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        over.type = "triangle";
        over.frequency.setValueAtTime(freq * 2, t);

        const overGain = ctx.createGain();
        overGain.gain.value = 0.14;

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);

        osc.connect(gain);
        over.connect(overGain);
        overGain.connect(gain);
        gain.connect(this.masterGain!);

        osc.start(t);
        over.start(t);
        osc.stop(t + 0.66);
        over.stop(t + 0.66);
      });
    } catch {
      // Ignore audio errors
    }
  }

  /** Crisp metallic brass railway switch lever clack. */
  public playSwitchClack(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      // Mechanical metallic snap
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.065);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.1);

      // Short rail click noise transient
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.06);
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = 1850;
      hp.Q.value = 2.4;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.14, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.06);
    } catch {
      // Ignore audio errors
    }
  }

  /** Shimmering winter snowglobe flurry whoosh + icy sparkle cascade. */
  public playSnowglobeWhoosh(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 1.35);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1950, now + 0.42);
      filter.frequency.exponentialRampToValueAtTime(520, now + 1.25);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + 0.2);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 1.35);

      // Gentle icy crystal glissando
      const chimes = [1174.66, 1396.91, 1567.98, 1760.0, 2093.0];
      chimes.forEach((f, idx) => {
        const t = now + 0.08 + idx * 0.065;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.075, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.52);
      });
    } catch {
      // Ignore audio errors
    }
  }

  /** Cozy warm hearth / bakery shimmer swell. */
  public playHearthWarmth(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const notes = [392.0, 493.88, 587.33]; // G4 - B4 - D5 warm triad
      notes.forEach((freq, i) => {
        const t = now + i * 0.055;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.6);
      });
    } catch {
      // Ignore audio errors
    }
  }

  /** Soft festive aerial firework pop + airy sparkle crackle. */
  public playFireworkPop(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const bursts = [0, 0.24];
      bursts.forEach((offset, idx) => {
        const t = now + offset;
        // Soft distant thump
        const osc = ctx.createOscillator();
        const oGain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(idx === 0 ? 155 : 135, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.16);
        oGain.gain.setValueAtTime(0.0001, t);
        oGain.gain.linearRampToValueAtTime(0.22, t + 0.012);
        oGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        osc.connect(oGain);
        oGain.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.24);

        // Airy sparkle crackle
        const noise = ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(ctx, 0.42);
        const bp = ctx.createBiquadFilter();
        bp.type = "highpass";
        bp.frequency.value = 2100;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, t + 0.03);
        nGain.gain.linearRampToValueAtTime(0.09, t + 0.06);
        nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        noise.connect(bp);
        bp.connect(nGain);
        nGain.connect(this.masterGain!);
        noise.start(t + 0.03);
        noise.stop(t + 0.45);
      });
    } catch {
      // Ignore audio errors
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
