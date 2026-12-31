/**
 * Procedural Web Audio synthesizer for playful, cozy snow-plowing sound effects.
 * Zero external audio files — everything is synthesized cleanly with Web Audio API.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private scrapeNoise: AudioBufferSourceNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private scrapeGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;
  private active = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Create reusable 2s pink-ish noise buffer for crunchy snow & drift swoosh
      const length = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
      }
      this.noiseBuffer = buf;

      // Continuous gentle truck engine hum
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 180;
      const engGain = ctx.createGain();
      engGain.gain.value = 0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 54;
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 27;

      osc1.connect(engFilter);
      osc2.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(master);

      osc1.start();
      osc2.start();

      this.engineOsc = osc1;
      this.engineSubOsc = osc2;
      this.engineGain = engGain;

      // Continuous filtered snow scrape loop
      const scrapeSrc = ctx.createBufferSource();
      scrapeSrc.buffer = buf;
      scrapeSrc.loop = true;

      const scrapeFilter = ctx.createBiquadFilter();
      scrapeFilter.type = 'bandpass';
      scrapeFilter.frequency.value = 950;
      scrapeFilter.Q.value = 0.9;

      const scrapeGain = ctx.createGain();
      scrapeGain.gain.value = 0;

      scrapeSrc.connect(scrapeFilter);
      scrapeFilter.connect(scrapeGain);
      scrapeGain.connect(master);
      scrapeSrc.start();

      this.scrapeNoise = scrapeSrc;
      this.scrapeFilter = scrapeFilter;
      this.scrapeGain = scrapeGain;

      this.unlocked = true;
    } catch {
      // Ignore if AudioContext blocked in headless env
    }
  }

  public setLoopsActive(active: boolean): void {
    this.active = active;
    if (!this.ctx || !this.engineGain || !this.scrapeGain) return;
    if (!active) {
      const t = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.scrapeGain.gain.setTargetAtTime(0, t, 0.06);
    }
  }

  public updateContinuous(speed: number, snowDepth: number, isDrifting: boolean, boostActive: boolean): void {
    if (!this.ctx || !this.active || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const normSpeed = Math.min(1.4, speed / 14);

    if (this.engineOsc && this.engineSubOsc && this.engineGain) {
      const pitch = 48 + normSpeed * 52 + (boostActive ? 18 : 0);
      this.engineOsc.frequency.setTargetAtTime(pitch, t, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(pitch * 0.5, t, 0.06);
      const vol = 0.04 + normSpeed * 0.075 + (boostActive ? 0.03 : 0);
      this.engineGain.gain.setTargetAtTime(vol, t, 0.08);
    }

    if (this.scrapeFilter && this.scrapeGain) {
      const snowAmount = Math.min(1, snowDepth * 0.85);
      const driftBonus = isDrifting ? 0.55 : 0;
      const intensity = Math.min(1, normSpeed * (snowAmount * 0.9 + driftBonus));
      const freq = isDrifting ? 1550 + normSpeed * 600 : 750 + snowAmount * 550 + normSpeed * 320;
      this.scrapeFilter.frequency.setTargetAtTime(freq, t, 0.05);
      this.scrapeGain.gain.setTargetAtTime(intensity * 0.16, t, 0.06);
    }
  }

  public playCoinPickup(comboMultiplier = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const pitchBoost = Math.min(1.45, 1 + (comboMultiplier - 1) * 0.06);
    const jitter = 0.94 + Math.random() * 0.12;
    const f1 = 784 * pitchBoost * jitter; // G5
    const f2 = 1046.5 * pitchBoost * jitter; // C6

    this.playTone(f1, 'sine', 0.14, 0.22, t);
    this.playTone(f2, 'triangle', 0.18, 0.18, t + 0.045);
  }

  public playComboChime(multiplier: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const idx = Math.min(scale.length - 1, Math.max(0, multiplier - 1));
    const t = this.ctx.currentTime;
    this.playTone(scale[idx], 'triangle', 0.22, 0.22, t);
    this.playTone(scale[idx] * 1.5, 'sine', 0.28, 0.12, t + 0.03);
  }

  public playDriftBoost(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;

    // Warm turbo pop + rising chord
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.18);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.36);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 800;

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.4);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(600, t);
      nf.frequency.exponentialRampToValueAtTime(2200, t + 0.22);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.18, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(this.masterGain);
      n.start(t);
      n.stop(t + 0.3);
    }
  }

  public playSnowdriftCrunch(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Cozy low fluffy bass thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135 + Math.random() * 20, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);

    // Burst of bright snow crunch
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'highpass';
      nf.frequency.value = 900;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.2, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(this.masterGain);
      n.start(t);
      n.stop(t + 0.24);
    }
  }

  public playBump(intensity = 0.5): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(0.26, 0.08 + intensity * 0.18);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playUpgradeBuy(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Cheerful wrench clink + ascending arpeggio
    this.playTone(523.25, 'triangle', 0.12, 0.2, t);
    this.playTone(659.25, 'triangle', 0.12, 0.2, t + 0.06);
    this.playTone(783.99, 'triangle', 0.14, 0.22, t + 0.12);
    this.playTone(1046.5, 'sine', 0.34, 0.24, t + 0.18);
  }

  public playDistrictCleared(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.28, 0.22, t + i * 0.08);
    });
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.55, 0.2, t + i * 0.09);
    });
  }

  public playShiftOver(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.playTone(440, 'triangle', 0.25, 0.18, t);
    this.playTone(392, 'triangle', 0.25, 0.18, t + 0.16);
    this.playTone(329.63, 'sine', 0.45, 0.2, t + 0.32);
  }

  public playClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.playTone(620, 'sine', 0.06, 0.12, t);
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.scrapeNoise?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
  }
}
