import type { AudioArchiveTrack } from '../data/archiveManifest';

/**
 * Lightweight Web Audio preview engine for vocal, voice-acting, and cinema tracks.
 * Drives live analyser frequency bins for the canvas spectrogram.
 */
class ArchiveSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private activeOscs: OscillatorNode[] = [];
  private pulseTimer: number | null = null;
  private currentVolume = 0.55;
  private playing = false;
  private startedAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.currentVolume * 0.22;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public startTrack(track: AudioArchiveTrack): void {
    this.stop();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const { baseFreq, chordRatios, tempoBpm, filterCutoff, pulseWave, mood } = track.synthPreset;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterCutoff, ctx.currentTime);
    filter.Q.value = mood === 'horror' ? 5.2 : 2.1;
    filter.connect(this.masterGain);

    chordRatios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : pulseWave;
      osc.frequency.setValueAtTime(baseFreq * ratio, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * (mood === 'horror' ? 11 : 4.5), ctx.currentTime);
      oscGain.gain.setValueAtTime(idx === 0 ? 0.42 : 0.16 / (idx + 0.5), ctx.currentTime);

      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start();
      this.activeOscs.push(osc);
    });

    const beatMs = Math.max(260, Math.round((60 / tempoBpm) * 1000));
    let step = 0;
    this.pulseTimer = window.setInterval(() => {
      if (!this.ctx || !this.playing) return;
      const now = this.ctx.currentTime;
      const target =
        step % 2 === 0
          ? Math.min(2600, filterCutoff * (mood === 'vocal' ? 1.75 : 1.45))
          : Math.max(220, filterCutoff * 0.72);
      filter.frequency.cancelScheduledValues(now);
      filter.frequency.setTargetAtTime(target, now, 0.14);
      step += 1;
    }, beatMs);

    this.playing = true;
    this.startedAt = performance.now();
  }

  public stop(): void {
    if (this.pulseTimer !== null) {
      window.clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
    this.activeOscs.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    });
    this.activeOscs = [];
    this.playing = false;
  }

  public setVolume(value: number): void {
    this.currentVolume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.currentVolume * 0.22, this.ctx.currentTime, 0.04);
    }
  }

  public getElapsedSeconds(): number {
    if (!this.playing) return 0;
    return (performance.now() - this.startedAt) / 1000;
  }

  public getSpectrumData(target: Uint8Array): void {
    if (this.analyser && this.playing) {
      this.analyser.getByteFrequencyData(target as Uint8Array<ArrayBuffer>);
      return;
    }
    target.fill(0);
  }
}

export const archiveSynth = new ArchiveSynthEngine();
