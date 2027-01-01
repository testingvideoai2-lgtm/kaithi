import type { MusicTheme } from './types';

// Original Carnatic/Tamil-inspired pentatonic pitch frequencies (Hz)
// Crafted as original phrases using Mohanam / Hamsadhwani-flavored intervals.
const SCALE_MENU = [220, 247.5, 275, 330, 366.7, 440, 495, 550];
const SCALE_DRIVE = [196, 220, 261.6, 293.7, 329.6, 392, 440, 523.25];
const SCALE_CHASE = [207.65, 233.08, 277.18, 311.13, 369.99, 415.3, 466.16];
const SCALE_DAWN = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

const THEME_PATTERNS: Record<
  Exclude<MusicTheme, 'silence'>,
  {
    tempoMs: number;
    flute: (number | null)[];
    paraiLow: number[];
    paraiRim: number[];
    scale: number[];
    fluteGain: number;
  }
> = {
  menu: {
    tempoMs: 420,
    scale: SCALE_MENU,
    flute: [0, null, 2, 3, null, 2, 1, null, 3, 4, null, 3, 2, null, 0, null],
    paraiLow: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    paraiRim: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    fluteGain: 0.12,
  },
  drive: {
    tempoMs: 250,
    scale: SCALE_DRIVE,
    flute: [0, 2, 3, null, 4, 3, 2, null, 5, 4, 3, 2, 1, null, 0, null],
    paraiLow: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0],
    paraiRim: [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1],
    fluteGain: 0.11,
  },
  chase: {
    tempoMs: 175,
    scale: SCALE_CHASE,
    flute: [0, 0, 2, 3, 4, 3, 2, 4, 5, 4, 3, 2, 3, 1, 0, 2],
    paraiLow: [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0],
    paraiRim: [0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1],
    fluteGain: 0.12,
  },
  emotion: {
    tempoMs: 480,
    scale: SCALE_MENU,
    flute: [3, null, 2, null, 1, 0, null, null, 2, 3, 5, null, 4, 3, 2, null],
    paraiLow: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    paraiRim: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    fluteGain: 0.13,
  },
  ending: {
    tempoMs: 360,
    scale: SCALE_DAWN,
    flute: [0, 2, 3, 5, null, 4, 3, 2, 3, 4, 5, 7, null, 5, 4, 3],
    paraiLow: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    paraiRim: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0],
    fluteGain: 0.14,
  },
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicVolume = 0.65;
  private sfxVolume = 0.78;
  private muted = false;
  private activeTheme: MusicTheme = 'menu';
  private step = 0;
  private sequencerId: number | null = null;
  private unlocked = false;

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.masterGain = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.sfxGain = ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Pre-build 2s white noise buffer for rain, thunder, parai rim, footsteps
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;

    // Continuous rain bed
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1350;
    rainFilter.Q.value = 0.6;

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(this.sfxGain);
    rainSrc.start();

    this.rainFilter = rainFilter;
    this.rainGain = rainGain;

    // Continuous diesel lorry engine synth
    const engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 46;
    const engineSubOsc = ctx.createOscillator();
    engineSubOsc.type = 'triangle';
    engineSubOsc.frequency.value = 23;

    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 190;

    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    engineOsc.connect(engineFilter);
    engineSubOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(this.sfxGain);

    engineOsc.start();
    engineSubOsc.start();

    this.engineOsc = engineOsc;
    this.engineSubOsc = engineSubOsc;
    this.engineGain = engineGain;

    this.unlocked = true;
    this.applyVolumes();
    this.startSequencer();
  }

  public setVolumes(music: number, sfx: number, muted: boolean): void {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.04);
    this.musicGain.gain.setTargetAtTime(this.musicVolume, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, t, 0.05);
  }

  public setTheme(theme: MusicTheme): void {
    if (this.activeTheme === theme) return;
    this.activeTheme = theme;
    this.step = 0;
    if (this.unlocked) {
      this.startSequencer();
    }
  }

  private startSequencer(): void {
    if (this.sequencerId !== null) {
      window.clearInterval(this.sequencerId);
      this.sequencerId = null;
    }
    if (this.activeTheme === 'silence') return;
    const cfg = THEME_PATTERNS[this.activeTheme];
    this.sequencerId = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      if (this.activeTheme === 'silence') return;
      const pattern = THEME_PATTERNS[this.activeTheme];
      const i = this.step % 16;
      const now = this.ctx.currentTime;

      const noteIdx = pattern.flute[i];
      if (noteIdx !== null) {
        const freq = pattern.scale[noteIdx % pattern.scale.length];
        this.playFluteNote(now, freq, pattern.tempoMs / 1000 * 1.6, pattern.fluteGain);
      }
      if (pattern.paraiLow[i]) {
        this.playParaiLow(now, this.activeTheme === 'chase' ? 0.34 : 0.22);
      }
      if (pattern.paraiRim[i]) {
        this.playParaiRim(now, this.activeTheme === 'chase' ? 0.16 : 0.1);
      }
      this.step = (this.step + 1) % 16;
    }, cfg.tempoMs);
  }

  private playFluteNote(time: number, freq: number, dur: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    // Gentle Carnatic gamaka-inspired glide into pitch
    osc.frequency.setValueAtTime(freq * 0.97, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.06);

    const vib = this.ctx.createOscillator();
    const vibGain = this.ctx.createGain();
    vib.frequency.value = 5.2;
    vibGain.gain.value = freq * 0.008;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1850;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainAmt, time + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);

    osc.start(time);
    vib.start(time);
    osc.stop(time + dur + 0.05);
    vib.stop(time + dur + 0.05);
  }

  private playParaiLow(time: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.14);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vol, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

    osc.connect(env);
    env.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private playParaiRim(time: number, vol: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2100;
    filter.Q.value = 3.2;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vol, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);
    src.start(time);
    src.stop(time + 0.065);
  }

  public setRainLevel(level: number): void {
    if (!this.ctx || !this.rainGain || !this.rainFilter) return;
    const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(level * 0.14, t, 0.25);
    this.rainFilter.frequency.setTargetAtTime(950 + level * 700, t, 0.25);
  }

  public setEngine(active: boolean, speedRatio: number): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(active ? 0.09 + speedRatio * 0.09 : 0, t, 0.08);
    const freq = 42 + speedRatio * 74;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, t, 0.06);
  }

  public playHorn(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Iconic dual-tone brass lorry air horn
    [330, 415].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.98, t);
      osc.frequency.linearRampToValueAtTime(freq, t + 0.04);

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq * 2.1;
      filter.Q.value = 1.6;

      const env = this.ctx!.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.16, t + 0.04);
      env.gain.setValueAtTime(0.15, t + 0.42);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }

  public playThunder(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, t);
    filter.frequency.exponentialRampToValueAtTime(55, t + 1.8);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.45, t + 0.12);
    env.gain.exponentialRampToValueAtTime(0.001, t + 2.2);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 2.3);
  }

  public playStep(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600 + Math.random() * 250;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.06, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.07);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const env = this.ctx!.createGain();
      env.gain.setValueAtTime(0.14, t + idx * 0.08);
      env.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.08 + 0.25);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t + idx * 0.08);
      osc.stop(t + idx * 0.08 + 0.28);
    });
  }

  public playCassette(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Soft click + warm music-box phrase suggesting Kayal's voice note
    [392, 493.88, 587.33, 659.25].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const env = this.ctx!.createGain();
      env.gain.setValueAtTime(0.12, t + idx * 0.14);
      env.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.14 + 0.55);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t + idx * 0.14);
      osc.stop(t + idx * 0.14 + 0.6);
    });
  }

  public playImpact(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.18);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.24, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playAlert(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.linearRampToValueAtTime(420, t + 0.18);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.12, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public playWinch(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    [160, 210, 280].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const env = this.ctx!.createGain();
      env.gain.setValueAtTime(0.16, t + i * 0.11);
      env.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.16);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t + i * 0.11);
      osc.stop(t + i * 0.11 + 0.18);
    });
  }

  public playPebble(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.08);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.14, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public dispose(): void {
    if (this.sequencerId !== null) {
      window.clearInterval(this.sequencerId);
      this.sequencerId = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
