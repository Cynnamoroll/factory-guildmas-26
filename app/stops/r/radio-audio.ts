import type { RadioChannel } from "./stations-data";

/**
 * Muted-by-default Web Audio API synthesizer for the Radio Car console.
 * AudioContext is NEVER created unless the user explicitly clicks "Audio: On".
 */
export class RadioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseGain: GainNode | null = null;
  private humGain: GainNode | null = null;
  private active = false;

  public setEnabled(enabled: boolean, channel: RadioChannel): boolean {
    if (!enabled) {
      this.active = false;
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }
      return false;
    }

    if (typeof window === "undefined") return false;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.buildGraph(this.ctx);
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }

    this.active = true;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.28, now, 0.08);
    }

    this.tuneTo(channel, false);
    return true;
  }

  private buildGraph(ctx: AudioContext) {
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Gentle filtered analog shortwave hiss (pink-ish noise buffer)
    const bufferLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.02) * 0.4;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 1450;
    bandpass.Q.value = 0.9;

    const nGain = ctx.createGain();
    nGain.gain.value = 0.035;

    noiseSrc.connect(bandpass);
    bandpass.connect(nGain);
    nGain.connect(master);
    noiseSrc.start();
    this.noiseGain = nGain;

    // Subtle warm tube heater 120Hz hum
    const humOsc = ctx.createOscillator();
    humOsc.type = "sine";
    humOsc.frequency.value = 110;
    const hGain = ctx.createGain();
    hGain.gain.value = 0.015;
    humOsc.connect(hGain);
    hGain.connect(master);
    humOsc.start();
    this.humGain = hGain;
  }

  public tuneTo(channel: RadioChannel, withSweep = true) {
    if (!this.active || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Adjust ambient analog static inversely with station clarity
    if (this.noiseGain) {
      const baseNoise = 0.018 + (1 - channel.clarity) * 0.065;
      this.noiseGain.gain.cancelScheduledValues(now);
      if (withSweep) {
        this.noiseGain.gain.setValueAtTime(0.11, now);
        this.noiseGain.gain.exponentialRampToValueAtTime(baseNoise, now + 0.24);
      } else {
        this.noiseGain.gain.setTargetAtTime(baseNoise, now, 0.08);
      }
    }

    if (this.humGain) {
      this.humGain.gain.setTargetAtTime(0.012 + channel.strength * 0.002, now, 0.1);
    }

    // Brief warm holiday celesta / music-box chime chord for the tuned station
    channel.chimeNotes.forEach((freq, idx) => {
      const start = now + (withSweep ? 0.14 : 0.05) + idx * 0.085;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, start);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = 0.12;

      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.14 / (1 + idx * 0.15), start + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);

      osc.connect(env);
      overtone.connect(overtoneGain);
      overtoneGain.connect(env);
      env.connect(this.masterGain!);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + 1.2);
      overtone.stop(start + 1.2);
    });
  }

  public playStarChime() {
    if (!this.active || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const sparkleNotes = [1046.5, 1318.5, 1567.98, 2093.0];

    sparkleNotes.forEach((freq, idx) => {
      const start = now + idx * 0.048;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.07 / (1 + idx * 0.18), start + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      osc.connect(env);
      env.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  }

  public dispose() {
    this.active = false;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.noiseGain = null;
      this.humGain = null;
    }
  }
}
