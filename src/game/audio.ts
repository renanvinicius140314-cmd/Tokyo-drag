class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private screechSource: AudioBufferSourceNode | null = null;
  private muted = false;
  private runningEngine = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopEngine();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(allowCreate = true): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx && allowCreate) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext(true);
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  public startEngine(): void {
    if (this.muted || this.runningEngine) return;
    const ctx = this.ensureContext(true);
    if (!ctx || ctx.state === 'suspended') return;

    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    subOsc.type = 'triangle';
    osc.frequency.value = 55;
    subOsc.frequency.value = 27.5;

    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 2.4;

    gain.gain.value = 0.04;

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    subOsc.start();

    // Tire screech noise channel
    const bufferSize = ctx.sampleRate * 1.0;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    const screechSource = ctx.createBufferSource();
    screechSource.buffer = noiseBuffer;
    screechSource.loop = true;

    const screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1850;
    screechFilter.Q.value = 5.5;

    const screechGain = ctx.createGain();
    screechGain.gain.value = 0;

    screechSource.connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(ctx.destination);
    screechSource.start();

    this.engineOsc = osc;
    this.engineSubOsc = subOsc;
    this.engineFilter = filter;
    this.engineGain = gain;
    this.screechSource = screechSource;
    this.screechGain = screechGain;
    this.runningEngine = true;
  }

  public updateEngine(
    rpm: number,
    redlineRpm: number,
    throttle: boolean,
    wheelspinRatio: number,
  ): void {
    if (this.muted || !this.runningEngine || !this.ctx) return;
    const now = this.ctx.currentTime;
    const rpmNorm = Math.max(0.1, Math.min(1.1, rpm / redlineRpm));
    const baseFreq = 36 + rpmNorm * 165;

    this.engineOsc?.frequency.setTargetAtTime(baseFreq, now, 0.025);
    this.engineSubOsc?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.025);
    this.engineFilter?.frequency.setTargetAtTime(
      throttle ? 260 + rpmNorm * 1450 : 180 + rpmNorm * 520,
      now,
      0.03,
    );
    this.engineGain?.gain.setTargetAtTime(
      throttle ? 0.075 + rpmNorm * 0.05 : 0.032,
      now,
      0.04,
    );
    this.screechGain?.gain.setTargetAtTime(
      wheelspinRatio > 0.12 ? Math.min(0.06, wheelspinRatio * 0.065) : 0,
      now,
      0.04,
    );
  }

  public stopEngine(): void {
    if (!this.runningEngine) return;
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.screechSource?.stop();
    } catch {
      // Ignore already stopped
    }
    this.engineOsc?.disconnect();
    this.engineSubOsc?.disconnect();
    this.engineGain?.disconnect();
    this.screechSource?.disconnect();
    this.screechGain?.disconnect();
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.screechSource = null;
    this.screechGain = null;
    this.runningEngine = false;
  }

  public playBlowOff(boostBar: number): void {
    if (this.muted || boostBar <= 0.2) return;
    const ctx = this.ensureContext(false);
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.06));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.16);
    filter.Q.value = 3;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.14, 0.05 + boostBar * 0.04), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playCountdownBeep(isGreen: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext(false);
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = isGreen ? 880 : 440;
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGreen ? 0.35 : 0.16));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isGreen ? 0.36 : 0.17));
  }

  public playClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.04);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playCashRegister(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const t = now + i * 0.065;
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playFinishFanfare(won: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 293.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const t = now + i * 0.09;
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }
}

export const soundEngine = new SoundEngine();
