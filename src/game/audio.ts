import type { AudioSettings, PowerupKind } from './types';

type MusicMode = 'menu' | 'playing' | 'paused' | 'stopped';

// Cheerful upbeat funky arcade groove (D minor / F major pentatonic feel)
const BASS_MIDI = [
  38, 0, 38, 41, 45, 0, 43, 0,
  41, 0, 41, 43, 45, 0, 48, 45,
  43, 0, 43, 45, 48, 0, 45, 0,
  45, 0, 48, 0, 50, 48, 45, 43,
];

const LEAD_MIDI = [
  0, 0, 69, 0, 74, 0, 72, 69,
  0, 65, 69, 0, 72, 0, 0, 0,
  0, 0, 67, 0, 72, 0, 69, 67,
  65, 0, 69, 72, 74, 0, 72, 0,
];

const COIN_SCALE = [659.25, 739.99, 880.0, 987.77, 1108.73, 1174.66, 1318.51];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private volume = 0.7;
  private muted = false;
  private mode: MusicMode = 'menu';

  private stepIndex = 0;
  private nextStepTime = 0;
  private schedulerId: number | null = null;
  private disposed = false;

  constructor(initial: AudioSettings) {
    this.volume = Math.max(0, Math.min(1, initial.volume));
    this.muted = initial.muted;
  }

  public unlock(): void {
    if (this.disposed) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.14;

      const master = ctx.createGain();
      const music = ctx.createGain();
      const sfx = ctx.createGain();

      master.gain.value = this.getEffectiveGain();
      music.gain.value = this.getMusicLevel();
      sfx.gain.value = 0.78;

      music.connect(master);
      sfx.connect(master);
      master.connect(compressor);
      compressor.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.musicGain = music;
      this.sfxGain = sfx;
      this.noiseBuffer = this.createNoiseBuffer(ctx);

      this.nextStepTime = ctx.currentTime + 0.06;
      this.startScheduler();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private getEffectiveGain(): number {
    if (this.muted || this.volume <= 0.001) return 0;
    // Slight perceptual curve so lowering volume feels natural
    return Math.pow(this.volume, 1.35) * 0.9;
  }

  private getMusicLevel(): number {
    switch (this.mode) {
      case 'playing':
        return 0.34;
      case 'menu':
        return 0.2;
      case 'paused':
        return 0.08;
      case 'stopped':
        return 0;
    }
  }

  public setSettings(settings: AudioSettings): void {
    this.volume = Math.max(0, Math.min(1, settings.volume));
    this.muted = settings.muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.getEffectiveGain(),
        this.ctx.currentTime,
        0.025,
      );
    }
  }

  public setMusicMode(mode: MusicMode): void {
    this.mode = mode;
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(
        this.getMusicLevel(),
        this.ctx.currentTime,
        mode === 'stopped' ? 0.08 : 0.14,
      );
    }
    if (mode === 'playing') {
      this.unlock();
    }
  }

  private startScheduler(): void {
    if (this.schedulerId !== null) return;
    this.schedulerId = window.setInterval(() => {
      if (this.disposed || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running') return;
      if (this.mode === 'stopped' || this.muted || this.volume <= 0.001) {
        this.nextStepTime = this.ctx.currentTime + 0.08;
        return;
      }

      const tempo = this.mode === 'playing' ? 128 : 114;
      const sixteenth = 60 / tempo / 4;
      const horizon = this.ctx.currentTime + 0.14;

      while (this.nextStepTime < horizon) {
        this.scheduleStep(this.stepIndex, this.nextStepTime, sixteenth);
        this.nextStepTime += sixteenth;
        this.stepIndex = (this.stepIndex + 1) % 32;
      }
    }, 35);
  }

  private scheduleStep(step: number, time: number, dur: number): void {
    if (!this.ctx || !this.musicGain) return;
    const isPlaying = this.mode === 'playing';

    // Kick on 0, 4, 8, 12, and syncopated bounce
    if (step % 4 === 0 || (isPlaying && step % 16 === 14)) {
      this.playKick(time, step % 4 === 0 ? 0.52 : 0.24);
    }

    // Crisp offbeat hi-hat
    if (step % 2 === 1 && (isPlaying || step % 4 === 2)) {
      this.playHat(time, isPlaying ? 0.12 : 0.05);
    }

    // Snare clap on backbeats
    if (isPlaying && (step % 8 === 4)) {
      this.playSnare(time, 0.22);
    }

    // Funky bassline
    const bass = BASS_MIDI[step];
    if (bass > 0) {
      this.playBassNote(time, midiToFreq(bass), dur * 1.45, isPlaying ? 0.34 : 0.22);
    }

    // Bright marimba-like lead pluck
    const lead = LEAD_MIDI[step];
    if (lead > 0 && (isPlaying || step % 4 === 0)) {
      this.playPluck(time, midiToFreq(lead), dur * 1.25, isPlaying ? 0.16 : 0.12);
    }
  }

  private playKick(time: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(142, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.15);
    osc.connect(g).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  private playHat(time: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.045);
    src.connect(hp).connect(g).connect(this.musicGain);
    src.start(time);
    src.stop(time + 0.05);
  }

  private playSnare(time: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.11);
    src.connect(bp).connect(g).connect(this.musicGain);
    src.start(time);
    src.stop(time + 0.12);
  }

  private playBassNote(time: number, freq: number, dur: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(freq * 4.2, time);
    lp.frequency.exponentialRampToValueAtTime(freq * 1.4, time + dur);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    osc.connect(lp).connect(g).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playPluck(time: number, freq: number, dur: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    osc.connect(g).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private canPlaySfx(): boolean {
    return Boolean(this.ctx && this.sfxGain && !this.muted && this.volume > 0.001);
  }

  public playClick(): void {
    this.unlock();
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(790, t + 0.055);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playVolumeTick(): void {
    this.unlock();
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(460 + this.volume * 340, t);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  public playStart(): void {
    this.unlock();
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = [440, 587.33, 880];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const at = t + i * 0.065;
      osc.frequency.setValueAtTime(freq, at);
      g.gain.setValueAtTime(0.001, at);
      g.gain.linearRampToValueAtTime(0.3, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.24);
      osc.connect(g).connect(this.sfxGain);
      osc.start(at);
      osc.stop(at + 0.25);
    });
  }

  public playSwipe(dir: -1 | 1): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.0;
    const startFreq = dir < 0 ? 780 : 620;
    const endFreq = dir < 0 ? 1580 : 1780;
    bp.frequency.setValueAtTime(startFreq, t);
    bp.frequency.exponentialRampToValueAtTime(endFreq, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(bp).connect(g).connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.15);
  }

  public playBump(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.09);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playJump(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Crisp upbeat rising tone
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(560, t + 0.14);
    og.gain.setValueAtTime(0.001, t);
    og.gain.linearRampToValueAtTime(0.24, t + 0.015);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    osc.connect(og).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.18);

    // Light upward air whoosh
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(520, t);
      bp.frequency.exponentialRampToValueAtTime(1650, t + 0.13);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.2, t + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(bp).connect(ng).connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.15);
    }
  }

  public playLand(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(54, t + 0.09);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.11);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(680, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      src.connect(lp).connect(ng).connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.08);
    }
  }

  public playEquip(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = [440, 659.25];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const at = t + idx * 0.055;
      osc.frequency.setValueAtTime(freq, at);
      g.gain.setValueAtTime(0.001, at);
      g.gain.linearRampToValueAtTime(0.2, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
      osc.connect(g).connect(this.sfxGain);
      osc.start(at);
      osc.stop(at + 0.17);
    });
  }

  public playPurchase(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      overtone.type = 'sine';
      const at = t + idx * 0.065;
      osc.frequency.setValueAtTime(freq, at);
      overtone.frequency.setValueAtTime(freq * 2, at);
      g.gain.setValueAtTime(0.001, at);
      g.gain.linearRampToValueAtTime(idx === 3 ? 0.28 : 0.2, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, at + (idx === 3 ? 0.42 : 0.2));
      osc.connect(g);
      overtone.connect(g);
      g.connect(this.sfxGain);
      osc.start(at);
      overtone.start(at);
      osc.stop(at + (idx === 3 ? 0.44 : 0.22));
      overtone.stop(at + (idx === 3 ? 0.44 : 0.22));
    });
  }

  public playSuperJump(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Springy boing-up dual harmonic
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(240, t);
    osc1.frequency.exponentialRampToValueAtTime(780, t + 0.22);
    osc2.frequency.setValueAtTime(480, t);
    osc2.frequency.exponentialRampToValueAtTime(1180, t + 0.24);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.sfxGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.3);
    osc2.stop(t + 0.3);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(520, t);
      bp.frequency.exponentialRampToValueAtTime(1900, t + 0.2);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.18, t + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      src.connect(bp).connect(ng).connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.24);
    }
  }

  public playPowerup(kind: PowerupKind): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    if (kind === 'magnet') {
      // Shimmering electric-magnetic ascending chord
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const at = t + idx * 0.045;
        osc.frequency.setValueAtTime(freq, at);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.12, at + 0.22);
        g.gain.setValueAtTime(0.001, at);
        g.gain.linearRampToValueAtTime(0.18, at + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.28);
        osc.connect(g).connect(this.sfxGain);
        osc.start(at);
        osc.stop(at + 0.3);
      });
    } else if (kind === 'jetpack') {
      // Energetic rocket ignition whoosh + rising hero triad
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.85;
        bp.frequency.setValueAtTime(320, t);
        bp.frequency.exponentialRampToValueAtTime(2200, t + 0.45);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.32, t + 0.06);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.56);
        src.connect(bp).connect(ng).connect(this.sfxGain);
        src.start(t);
        src.stop(t + 0.58);
      }
      const notes = [392, 523.25, 659.25, 1046.5];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const at = t + idx * 0.06;
        osc.frequency.setValueAtTime(freq, at);
        g.gain.setValueAtTime(0.001, at);
        g.gain.linearRampToValueAtTime(0.22, at + 0.014);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.28);
        osc.connect(g).connect(this.sfxGain);
        osc.start(at);
        osc.stop(at + 0.3);
      });
    } else {
      // Bouncy spring-loaded sneaker pop
      const notes = [329.63, 493.88, 659.25, 987.77];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const at = t + idx * 0.04;
        osc.frequency.setValueAtTime(freq * 0.85, at);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.18, at + 0.14);
        g.gain.setValueAtTime(0.001, at);
        g.gain.linearRampToValueAtTime(0.2, at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
        osc.connect(g).connect(this.sfxGain);
        osc.start(at);
        osc.stop(at + 0.22);
      });
    }
  }

  public playSlide(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    // Gravel scuff whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.Q.value = 1.1;
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(380, t + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.34, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(lp).connect(g).connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.32);

    // Subtle downward pitch drop
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, t);
    osc.frequency.exponentialRampToValueAtTime(135, t + 0.14);
    og.gain.setValueAtTime(0.18, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(og).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playCoin(streak: number): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const freq = COIN_SCALE[Math.min(streak, COIN_SCALE.length - 1)];
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 1.5, t + 0.025);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.sfxGain);
    osc1.start(t);
    osc2.start(t + 0.025);
    osc1.stop(t + 0.19);
    osc2.stop(t + 0.19);
  }

  public playNearMiss(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [784, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const at = t + idx * 0.05;
      osc.frequency.setValueAtTime(freq, at);
      g.gain.setValueAtTime(0.001, at);
      g.gain.linearRampToValueAtTime(0.2, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.19);
      osc.connect(g).connect(this.sfxGain);
      osc.start(at);
      osc.stop(at + 0.2);
    });
  }

  public playStep(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.065, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(lp).connect(g).connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.05);
  }

  public playTrainHorn(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 680;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.09);
    g.gain.setValueAtTime(0.1, t + 0.34);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    lp.connect(g).connect(this.sfxGain);

    [277.18, 349.23].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 0.96, t + 0.6);
      osc.connect(lp);
      osc.start(t);
      osc.stop(t + 0.64);
    });
  }

  public playCrash(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Punchy thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.28);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.34);

    // Impact burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    src.connect(lp).connect(ng).connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.22);

    // Playful descending two-note arcade bonk
    [392, 293.66].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const bo = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      bo.type = 'triangle';
      const at = t + 0.08 + i * 0.12;
      bo.frequency.setValueAtTime(freq, at);
      bo.frequency.exponentialRampToValueAtTime(freq * 0.84, at + 0.16);
      bg.gain.setValueAtTime(0.2, at);
      bg.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
      bo.connect(bg).connect(this.sfxGain);
      bo.start(at);
      bo.stop(at + 0.19);
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
