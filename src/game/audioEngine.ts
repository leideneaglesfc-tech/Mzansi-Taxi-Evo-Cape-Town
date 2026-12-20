import { RadioStationId } from '../types/game';

class TaxiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private clipperCurve: Float32Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private screechGain: GainNode | null = null;

  private initialized = false;
  private muted = false;
  private radioVolume = 0.45;
  private radioDucked = false;
  private station: RadioStationId = 'umhlobo';
  private stepTimer: number | null = null;
  private beatStep = 0;
  private lastVoiceAt = 0;
  private voiceBufferCache = new Map<string, AudioBuffer>();
  private voiceSeq = 0;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceEl: HTMLAudioElement | null = null;
  private voiceErrorHandler: ((message: string) => void) | null = null;
  private reportedVoiceError = false;
  private ttsCooldownUntil = 0;

  // Real music track cache & player (populated by /api/radio-track when available)
  private realTracksEnabled = true;
  private trackBlobCache = new Map<RadioStationId, string>();
  private trackFetchInFlight = new Set<RadioStationId>();
  private activeMusicEl: HTMLAudioElement | null = null;
  private activeMusicNode: MediaElementAudioSourceNode | null = null;
  private activeMusicStation: RadioStationId | null = null;
  private musicRequestSeq = 0;

  private createStreetReverbIR(ctx: AudioContext): AudioBuffer {
    const duration = 1.55;
    const length = Math.floor(ctx.sampleRate * duration);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    // Early reflections simulating Cape Town CBD concrete/brick facades + exponential urban decay
    const tapTimesSec = [0.018, 0.041, 0.073, 0.115, 0.168, 0.24, 0.34];
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lowpass = 0;
      for (let i = 0; i < length; i++) {
        const t = i / ctx.sampleRate;
        const env = Math.exp(-t * 3.1) * (t < 0.012 ? t / 0.012 : 1);
        const white = (Math.random() * 2 - 1) * env;
        lowpass = lowpass * 0.62 + white * 0.38;
        data[i] = lowpass * 0.45;
      }
      tapTimesSec.forEach((tapSec, idx) => {
        const sampleIdx = Math.min(length - 1, Math.floor((tapSec + ch * 0.004) * ctx.sampleRate));
        const tapGain = 0.55 * Math.pow(0.72, idx);
        data[sampleIdx] += (idx % 2 === 0 ? 1 : -1) * tapGain;
      });
    }
    return ir;
  }

  private createSoftClipperCurve(amount = 36): Float32Array<ArrayBuffer> {
    const n = 1024;
    const buf = new ArrayBuffer(n * 4);
    const curve = new Float32Array(buf);
    const deg = Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  public init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    // Outdoor street convolution reverb bus for realistic ballistic crack decay
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this.createStreetReverbIR(this.ctx);
    this.reverbSendGain = this.ctx.createGain();
    this.reverbSendGain.gain.value = 0.65;
    this.reverbNode.connect(this.reverbSendGain);
    this.reverbSendGain.connect(this.masterGain);

    this.clipperCurve = this.createSoftClipperCurve(42);

    // Engine oscillator pair
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.05;
    const engineFilter = this.ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 260;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 52;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 26;

    this.engineOsc.connect(engineFilter);
    this.engineSubOsc.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc.start();
    this.engineSubOsc.start();

    // Siren oscillator (modulated by proximity)
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'square';
    this.sirenOsc.frequency.value = 680;
    const sirenFilter = this.ctx.createBiquadFilter();
    sirenFilter.type = 'bandpass';
    sirenFilter.frequency.value = 900;
    this.sirenOsc.connect(sirenFilter);
    sirenFilter.connect(this.sirenGain);
    this.sirenGain.connect(this.masterGain);
    this.sirenOsc.start();

    // Radio bus
    this.radioGain = this.ctx.createGain();
    this.radioGain.gain.value = this.radioVolume * 0.45;
    this.radioGain.connect(this.masterGain);

    // Realistic Cape Town Voice bus
    this.voiceGain = this.ctx.createGain();
    this.voiceGain.gain.value = 1.0;
    this.voiceGain.connect(this.masterGain);

    // Shared 2-second white/pink noise buffer for rain, screech, percussion, and firearm transients
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const out = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      out[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = out[i];
    }
    this.noiseBuffer = noiseBuf;

    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1150;
    rainFilter.Q.value = 0.6;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // Tire screech / drift skid bus
    const screechSrc = this.ctx.createBufferSource();
    screechSrc.buffer = noiseBuf;
    screechSrc.loop = true;
    const screechFilter = this.ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1850;
    screechFilter.Q.value = 5.5;
    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;
    screechSrc.connect(screechFilter);
    screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    screechSrc.start();

    this.initialized = true;
    this.startRadioPlayback();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
    if (this.activeMusicEl) {
      this.activeMusicEl.muted = muted;
    }
  }

  public isMuted() {
    return this.muted;
  }

  public setStation(station: RadioStationId) {
    this.station = station;
    this.beatStep = 0;
    this.startRadioPlayback();
  }

  private getEffectiveMusicLevel() {
    return this.muted ? 0 : this.radioVolume * (this.radioDucked ? 0.14 : 0.45);
  }

  public setRadioVolume(vol: number) {
    this.radioVolume = Math.max(0, Math.min(1, vol));
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(this.getEffectiveMusicLevel(), this.ctx.currentTime, 0.05);
    }
    if (this.activeMusicEl && !this.activeMusicNode) {
      this.activeMusicEl.volume = Math.min(1, this.getEffectiveMusicLevel() * 1.15);
    }
  }

  public updateEngine(rpm: number, throttle: number, speedKmh: number, engineOn = true, sportMode = false) {
    if (!this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!engineOn) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const norm = Math.max(0, Math.min(1, (rpm - 800) / 6400));
    const sportBoost = sportMode ? 1.15 : 1.0;
    const freq = (42 + norm * 135 + Math.min(25, speedKmh * 0.15)) * sportBoost;
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
    this.engineGain.gain.setTargetAtTime((0.035 + norm * 0.055 + throttle * 0.03) * (sportMode ? 1.25 : 1), now, 0.05);
  }

  public updateTireScreech(slip01: number) {
    if (!this.ctx || !this.screechGain) return;
    const clamped = Math.max(0, Math.min(1, slip01));
    this.screechGain.gain.setTargetAtTime(this.muted ? 0 : clamped * 0.14, this.ctx.currentTime, 0.05);
  }

  public updateSiren(proximity01: number, elapsedSec: number) {
    if (!this.ctx || !this.sirenOsc || !this.sirenGain) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, proximity01));
    this.sirenGain.gain.setTargetAtTime(clamped * 0.075, now, 0.08);
    // Authentic South African two-tone / wail siren
    const tone = Math.sin(elapsedSec * 7.5) > 0 ? 840 : 620;
    this.sirenOsc.frequency.setTargetAtTime(tone, now, 0.03);
  }

  public playHorn() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Double-tap Ses'fikile taxi hooter
    [0, 0.14].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.value = 349.23; // F4
      osc2.frequency.value = 440.0; // A4
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      osc1.connect(g);
      osc2.connect(g);
      g.connect(this.masterGain);
      osc1.start(now + offset);
      osc2.start(now + offset);
      osc1.stop(now + offset + 0.12);
      osc2.stop(now + offset + 0.12);
    });
  }

  public playFareCollect() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [880, 1318.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.12, now + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.18);
    });
  }

  public playPotholeHit() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playDoorSlide(opening = true) {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = opening ? 0.52 : 0.62;

    // 1. Subtle metallic unlatch click at start (opening)
    if (opening) {
      const latch = this.ctx.createOscillator();
      const latchG = this.ctx.createGain();
      latch.type = 'triangle';
      latch.frequency.setValueAtTime(340, now);
      latch.frequency.exponentialRampToValueAtTime(140, now + 0.045);
      latchG.gain.setValueAtTime(0.09, now);
      latchG.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      latch.connect(latchG);
      latchG.connect(this.masterGain);
      latch.start(now);
      latch.stop(now + 0.06);
    }

    // 2. Smooth roller rail glide (band-pass filtered noise)
    const sampleCount = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.6, now);
    filter.frequency.setValueAtTime(opening ? 320 : 520, now);
    filter.frequency.linearRampToValueAtTime(opening ? 640 : 280, now + dur * 0.78);

    const glideG = this.ctx.createGain();
    glideG.gain.setValueAtTime(0.001, now);
    glideG.gain.linearRampToValueAtTime(0.085, now + 0.09);
    glideG.gain.setValueAtTime(0.08, now + dur * 0.65);
    glideG.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(glideG);
    glideG.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    // 3. Soft stop cushion / striker latch thump at end
    const thumpTime = now + dur * 0.88;
    const thump = this.ctx.createOscillator();
    const thumpG = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(opening ? 115 : 155, thumpTime);
    thump.frequency.exponentialRampToValueAtTime(opening ? 58 : 72, thumpTime + 0.09);
    thumpG.gain.setValueAtTime(opening ? 0.08 : 0.12, thumpTime);
    thumpG.gain.exponentialRampToValueAtTime(0.001, thumpTime + 0.1);
    thump.connect(thumpG);
    thumpG.connect(this.masterGain);
    thump.start(thumpTime);
    thump.stop(thumpTime + 0.11);
  }

  public playGearShift() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.05);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playIndicatorTick(high = true) {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = high ? 760 : 560;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.022);
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  public updateRain(intensity01: number) {
    if (!this.ctx || !this.rainGain) return;
    const clamped = Math.max(0, Math.min(1, intensity01));
    this.rainGain.gain.setTargetAtTime(clamped * 0.24, this.ctx.currentTime, 0.25);
  }

  public playWiperSweep() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.12);
    g.gain.setValueAtTime(0.025, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playThunder() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 1.4);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.65);
  }

  public playStarterCrank() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.12, 0.24].forEach((off) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(95, now + off);
      osc.frequency.linearRampToValueAtTime(140, now + off + 0.09);
      g.gain.setValueAtTime(0.09, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.1);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.11);
    });
  }

  public playCollision(intensity01: number) {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const amp = 0.14 + Math.min(1, Math.max(0, intensity01)) * 0.26;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playGunshot(kind: 'pistol' | 'rifle' = 'pistol') {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const isRifle = kind === 'rifle';
    const pitchJitter = 0.94 + Math.random() * 0.12;

    // 1) Supersonic muzzle crack transient (0..28ms) passed through waveshaper saturation
    const crackDur = isRifle ? 0.042 : 0.028;
    const crackSamples = Math.floor(ctx.sampleRate * crackDur);
    const crackBuf = ctx.createBuffer(1, crackSamples, ctx.sampleRate);
    const crackData = crackBuf.getChannelData(0);
    for (let i = 0; i < crackSamples; i++) {
      const env = Math.exp(-i / (crackSamples * (isRifle ? 0.28 : 0.22)));
      crackData[i] = (Math.random() * 2 - 1) * env;
    }
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = crackBuf;

    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime((isRifle ? 2500 : 1950) * pitchJitter, now);
    crackFilter.Q.setValueAtTime(0.75, now);

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.clipperCurve ?? this.createSoftClipperCurve(42);
    shaper.oversample = '2x';

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(isRifle ? 0.85 : 0.68, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + crackDur);

    crackSrc.connect(crackFilter);
    crackFilter.connect(shaper);
    shaper.connect(crackGain);
    crackGain.connect(this.masterGain);
    if (this.reverbNode) crackGain.connect(this.reverbNode);
    crackSrc.start(now);

    // 2) Broadband gunpowder blast & urban report tail (dry + wet outdoor echo)
    const blastDur = isRifle ? 0.34 : 0.24;
    const blastSamples = Math.floor(ctx.sampleRate * blastDur);
    const blastBuf = ctx.createBuffer(1, blastSamples, ctx.sampleRate);
    const blastData = blastBuf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < blastSamples; i++) {
      const white = Math.random() * 2 - 1;
      lp = lp * 0.45 + white * 0.55;
      const env = Math.exp(-i / (blastSamples * (isRifle ? 0.24 : 0.18)));
      blastData[i] = lp * env;
    }
    const blastSrc = ctx.createBufferSource();
    blastSrc.buffer = blastBuf;

    const blastFilter = ctx.createBiquadFilter();
    blastFilter.type = 'lowpass';
    blastFilter.frequency.setValueAtTime((isRifle ? 3600 : 2800) * pitchJitter, now);
    blastFilter.frequency.exponentialRampToValueAtTime(340, now + blastDur);

    const blastGain = ctx.createGain();
    blastGain.gain.setValueAtTime(isRifle ? 0.55 : 0.42, now);
    blastGain.gain.exponentialRampToValueAtTime(0.001, now + blastDur);

    blastSrc.connect(blastFilter);
    blastFilter.connect(blastGain);
    blastGain.connect(this.masterGain);
    if (this.reverbNode) {
      const wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(isRifle ? 0.62 : 0.46, now);
      blastGain.connect(wetGain);
      wetGain.connect(this.reverbNode);
    }
    blastSrc.start(now);

    // 3) Low-frequency muzzle shockwave / chest thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime((isRifle ? 215 : 168) * pitchJitter, now);
    thump.frequency.exponentialRampToValueAtTime(isRifle ? 38 : 34, now + (isRifle ? 0.11 : 0.085));
    thumpGain.gain.setValueAtTime(isRifle ? 0.54 : 0.44, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + (isRifle ? 0.12 : 0.095));
    thump.connect(thumpGain);
    thumpGain.connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.13);

    // 4) Mechanical steel slide / bolt cycle clack (~18ms after ignition)
    const boltOsc = ctx.createOscillator();
    const boltGain = ctx.createGain();
    boltOsc.type = 'triangle';
    boltOsc.frequency.setValueAtTime((isRifle ? 3100 : 2650) * pitchJitter, now + 0.018);
    boltOsc.frequency.exponentialRampToValueAtTime(880, now + 0.044);
    boltGain.gain.setValueAtTime(0.11, now + 0.018);
    boltGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    boltOsc.connect(boltGain);
    boltGain.connect(this.masterGain);
    boltOsc.start(now + 0.018);
    boltOsc.stop(now + 0.052);

    // 5) Spent brass casing tinkle bouncing on tar (~290ms + 390ms)
    [0.29, 0.39].forEach((delaySec, bounceIdx) => {
      const brassOsc = ctx.createOscillator();
      const brassGain = ctx.createGain();
      brassOsc.type = 'sine';
      const baseHz = (isRifle ? 5600 : 4850) * (0.95 + Math.random() * 0.12);
      brassOsc.frequency.setValueAtTime(baseHz, now + delaySec);
      brassOsc.frequency.exponentialRampToValueAtTime(baseHz * 0.88, now + delaySec + 0.045);
      brassGain.gain.setValueAtTime(bounceIdx === 0 ? 0.045 : 0.022, now + delaySec);
      brassGain.gain.exponentialRampToValueAtTime(0.0005, now + delaySec + 0.05);
      brassOsc.connect(brassGain);
      brassGain.connect(this.masterGain!);
      brassOsc.start(now + delaySec);
      brassOsc.stop(now + delaySec + 0.055);
    });
  }

  public playReload() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1) Magazine release latch click (0ms)
    const latch = ctx.createOscillator();
    const latchG = ctx.createGain();
    latch.type = 'triangle';
    latch.frequency.setValueAtTime(2200, now);
    latch.frequency.exponentialRampToValueAtTime(750, now + 0.028);
    latchG.gain.setValueAtTime(0.11, now);
    latchG.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    latch.connect(latchG);
    latchG.connect(this.masterGain);
    latch.start(now);
    latch.stop(now + 0.036);

    // 2) Fresh magazine seating thud (190ms)
    const mag = ctx.createOscillator();
    const magG = ctx.createGain();
    mag.type = 'sine';
    mag.frequency.setValueAtTime(340, now + 0.19);
    mag.frequency.exponentialRampToValueAtTime(95, now + 0.24);
    magG.gain.setValueAtTime(0.18, now + 0.19);
    magG.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    mag.connect(magG);
    magG.connect(this.masterGain);
    mag.start(now + 0.19);
    mag.stop(now + 0.26);

    // 3) Steel slide / R5 charging handle rack + lock (380ms & 440ms)
    [0.38, 0.44].forEach((offset, idx) => {
      if (this.noiseBuffer) {
        const slideSrc = ctx.createBufferSource();
        slideSrc.buffer = this.noiseBuffer;
        const slideF = ctx.createBiquadFilter();
        slideF.type = 'bandpass';
        slideF.frequency.setValueAtTime(idx === 0 ? 2900 : 3400, now + offset);
        slideF.Q.setValueAtTime(2.8, now + offset);
        const slideG = ctx.createGain();
        slideG.gain.setValueAtTime(0.16, now + offset);
        slideG.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.048);
        slideSrc.connect(slideF);
        slideF.connect(slideG);
        slideG.connect(this.masterGain!);
        slideSrc.start(now + offset);
        slideSrc.stop(now + offset + 0.052);
      }
      const ping = ctx.createOscillator();
      const pingG = ctx.createGain();
      ping.type = 'triangle';
      ping.frequency.setValueAtTime(idx === 0 ? 1550 : 2450, now + offset);
      ping.frequency.exponentialRampToValueAtTime(840, now + offset + 0.04);
      pingG.gain.setValueAtTime(0.09, now + offset);
      pingG.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
      ping.connect(pingG);
      pingG.connect(this.masterGain!);
      ping.start(now + offset);
      ping.stop(now + offset + 0.05);
    });
  }

  public playTirePop() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.25;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
  }

  public playDispatchAlert() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [880, 1174, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  public playBustedSting() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [220, 207.65, 174.61, 130.81];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.18;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(620, t);
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public setVoiceErrorHandler(handler: ((message: string) => void) | null) {
    this.voiceErrorHandler = handler;
  }

  private setRadioDucked(ducked: boolean) {
    this.radioDucked = ducked;
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(this.getEffectiveMusicLevel(), this.ctx.currentTime, ducked ? 0.08 : 0.18);
    }
    if (this.activeMusicEl && !this.activeMusicNode) {
      this.activeMusicEl.volume = Math.min(1, this.getEffectiveMusicLevel() * 1.15);
    }
  }

  private stopActiveVoice() {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeVoiceSource = null;
    }
    if (this.activeVoiceEl) {
      try {
        this.activeVoiceEl.pause();
        this.activeVoiceEl.src = '';
      } catch {
        // Ignore cleanup
      }
      this.activeVoiceEl = null;
    }
    this.setRadioDucked(false);
  }

  private playDecodedVoiceBuffer(buf: AudioBuffer) {
    if (this.muted || !this.ctx || !this.voiceGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.stopActiveVoice();

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.voiceGain);

    this.setRadioDucked(true);

    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
        this.setRadioDucked(false);
      }
    };

    this.activeVoiceSource = src;
    src.start(0);
  }

  public speakSlang(
    text: string,
    role: 'gaardjie' | 'passenger' | 'police' | 'rage' | 'radio' | 'driver' = 'gaardjie'
  ) {
    if (this.muted || typeof window === 'undefined') return;
    const clean = text.trim();
    if (!clean) return;

    const now = Date.now();
    if (now - this.lastVoiceAt < 3400) return;
    this.lastVoiceAt = now;

    const seq = ++this.voiceSeq;
    const cacheKey = `${role}:${clean}`;

    const cachedBuf = this.voiceBufferCache.get(cacheKey);
    if (cachedBuf && this.ctx && this.voiceGain) {
      this.playDecodedVoiceBuffer(cachedBuf);
      return;
    }

    if (now < this.ttsCooldownUntil) return;

    void (async () => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean, role }),
        });

        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
          retryAfterSec?: number;
        };

        if (!res.ok || !data.audioBase64) {
          if (res.status === 429) {
            const backoffMs = Math.max(30_000, (data.retryAfterSec ?? 120) * 1000);
            this.ttsCooldownUntil = Date.now() + backoffMs;
          }
          if (!this.reportedVoiceError && data.error) {
            this.reportedVoiceError = true;
            this.voiceErrorHandler?.(data.error);
          }
          return;
        }

        if (seq !== this.voiceSeq || this.muted) return;

        const binaryStr = atob(data.audioBase64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }

        if (this.ctx && this.voiceGain) {
          const decoded = await this.ctx.decodeAudioData(bytes.buffer.slice(0));
          if (this.voiceBufferCache.size >= 80) {
            const firstKey = this.voiceBufferCache.keys().next().value;
            if (firstKey) this.voiceBufferCache.delete(firstKey);
          }
          this.voiceBufferCache.set(cacheKey, decoded);
          if (seq !== this.voiceSeq || this.muted) return;
          this.playDecodedVoiceBuffer(decoded);
        } else {
          // Fallback HTMLAudio playback if AudioContext hasn't unlocked yet
          this.stopActiveVoice();
          const mime = data.mimeType || 'audio/wav';
          const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
          const audioEl = new Audio(blobUrl);
          audioEl.volume = 0.85;
          audioEl.onended = () => URL.revokeObjectURL(blobUrl);
          audioEl.onerror = () => URL.revokeObjectURL(blobUrl);
          this.activeVoiceEl = audioEl;
          await audioEl.play().catch(() => undefined);
        }
      } catch (err) {
        if (!this.reportedVoiceError) {
          this.reportedVoiceError = true;
          const msg = err instanceof Error ? err.message : 'Unable to reach Cape Town voice server.';
          this.voiceErrorHandler?.(msg);
        }
      }
    })();
  }

  private stopRealMusicPlayer() {
    if (this.activeMusicNode) {
      try {
        this.activeMusicNode.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.activeMusicNode = null;
    }
    if (this.activeMusicEl) {
      try {
        this.activeMusicEl.pause();
        this.activeMusicEl.removeAttribute('src');
        this.activeMusicEl.load();
      } catch {
        // Ignore cleanup error
      }
      this.activeMusicEl = null;
    }
    this.activeMusicStation = null;
  }

  private stopSynthRadioLoop() {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private playRealStationUrl(station: RadioStationId, blobUrl: string) {
    if (this.station !== station || station === 'off') return;
    this.stopRealMusicPlayer();
    const audioEl = new Audio(blobUrl);
    audioEl.loop = true;
    audioEl.preload = 'auto';
    audioEl.muted = this.muted;
    this.activeMusicEl = audioEl;
    this.activeMusicStation = station;

    if (this.ctx && this.radioGain) {
      try {
        const node = this.ctx.createMediaElementSource(audioEl);
        node.connect(this.radioGain);
        this.activeMusicNode = node;
      } catch {
        audioEl.volume = Math.min(1, this.getEffectiveMusicLevel() * 1.15);
      }
    } else {
      audioEl.volume = Math.min(1, this.getEffectiveMusicLevel() * 1.15);
    }

    audioEl
      .play()
      .then(() => {
        if (this.station === station && this.activeMusicEl === audioEl) {
          // Real music track is now playing cleanly; silence the fallback synth groove
          this.stopSynthRadioLoop();
        }
      })
      .catch(() => {
        // Autoplay or decode issue: keep synthesized radio loop active
      });
  }

  private async ensureRealStationTrack(station: RadioStationId, reqSeq: number) {
    if (!this.realTracksEnabled || station === 'off' || typeof window === 'undefined') return;
    const cached = this.trackBlobCache.get(station);
    if (cached) {
      if (this.musicRequestSeq === reqSeq && this.station === station) {
        this.playRealStationUrl(station, cached);
      }
      return;
    }
    if (this.trackFetchInFlight.has(station)) return;
    this.trackFetchInFlight.add(station);
    try {
      const res = await fetch(`/api/radio-track?station=${encodeURIComponent(station)}`);
      if (!res.ok) {
        if (res.status === 404 || res.status === 501) {
          this.realTracksEnabled = false;
        }
        return;
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.startsWith('audio/')) return;
      const blob = await res.blob();
      if (blob.size < 1024) return;
      const blobUrl = URL.createObjectURL(blob);
      this.trackBlobCache.set(station, blobUrl);
      if (this.musicRequestSeq === reqSeq && this.station === station) {
        this.playRealStationUrl(station, blobUrl);
      }
    } catch {
      // Keep fallback groove active cleanly
    } finally {
      this.trackFetchInFlight.delete(station);
    }
  }

  private startRadioPlayback() {
    const reqSeq = ++this.musicRequestSeq;
    const targetStation = this.station;
    if (targetStation === 'off') {
      this.stopSynthRadioLoop();
      this.stopRealMusicPlayer();
      return;
    }

    const cachedUrl = this.trackBlobCache.get(targetStation);
    if (cachedUrl) {
      this.stopSynthRadioLoop();
      this.playRealStationUrl(targetStation, cachedUrl);
      return;
    }

    if (this.activeMusicStation && this.activeMusicStation !== targetStation) {
      this.stopRealMusicPlayer();
    }

    // Play rich fallback groove immediately while real track streams/caches
    this.startSynthRadioLoop();
    void this.ensureRealStationTrack(targetStation, reqSeq);
  }

  private startSynthRadioLoop() {
    this.stopSynthRadioLoop();
    if (this.station === 'off') return;

    const bpm = this.station === 'umhlobo' ? 112 : this.station === 'goodhope' ? 124 : 118;
    const stepMs = (60 / bpm / 4) * 1000; // crisp 16th-note Amapiano / Kwaito / House groove

    this.stepTimer = window.setInterval(() => {
      if (!this.ctx || !this.radioGain || this.muted || this.station === 'off') return;
      if (this.ctx.state !== 'running') return;

      const step = this.beatStep % 16;
      this.beatStep++;
      const now = this.ctx.currentTime;

      // 4-on-the-floor warm punchy kick + syncopated ghost kicks
      const isKick =
        step % 4 === 0 ||
        (this.station === 'umhlobo' && (step === 6 || step === 14)) ||
        (this.station === 'goodhope' && (step === 3 || step === 11));
      if (isKick) {
        const k = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(this.station === 'goodhope' ? 132 : 112, now);
        k.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        kg.gain.setValueAtTime(step % 4 === 0 ? 0.36 : 0.22, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        k.connect(kg);
        kg.connect(this.radioGain);
        k.start(now);
        k.stop(now + 0.15);
      }

      // Crisp shaker / closed hi-hat offbeats
      if (this.noiseBuffer && (step % 2 === 1 || step % 4 === 2)) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hf = this.ctx.createBiquadFilter();
        hf.type = 'highpass';
        hf.frequency.setValueAtTime(step % 4 === 2 ? 6800 : 8400, now);
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(step % 4 === 2 ? 0.08 : 0.038, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + (step % 4 === 2 ? 0.06 : 0.03));
        hat.connect(hf);
        hf.connect(hg);
        hg.connect(this.radioGain);
        hat.start(now);
        hat.stop(now + 0.07);
      }

      // Filtered noise clap + rim on 4 and 12
      if (step === 4 || step === 12) {
        if (this.noiseBuffer) {
          const clap = this.ctx.createBufferSource();
          clap.buffer = this.noiseBuffer;
          const cf = this.ctx.createBiquadFilter();
          cf.type = 'bandpass';
          cf.frequency.setValueAtTime(1650, now);
          cf.Q.setValueAtTime(1.1, now);
          const cg = this.ctx.createGain();
          cg.gain.setValueAtTime(0.16, now);
          cg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
          clap.connect(cf);
          cf.connect(cg);
          cg.connect(this.radioGain);
          clap.start(now);
          clap.stop(now + 0.12);
        }
        const rim = this.ctx.createOscillator();
        const rg = this.ctx.createGain();
        rim.type = 'triangle';
        rim.frequency.setValueAtTime(420, now);
        rim.frequency.exponentialRampToValueAtTime(185, now + 0.05);
        rg.gain.setValueAtTime(0.1, now);
        rg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        rim.connect(rg);
        rg.connect(this.radioGain);
        rim.start(now);
        rim.stop(now + 0.065);
      }

      // Amapiano log-drum / Kwaito / Deep House bassline
      const amapianoBass = [55, 0, 55, 65.41, 0, 73.42, 65.41, 0, 55, 0, 65.41, 73.42, 82.41, 0, 73.42, 49];
      const gqomBass = [49, 49, 0, 49, 55, 0, 49, 65.41, 49, 0, 55, 58.27, 65.41, 0, 58.27, 49];
      const kfmBass = [65.41, 0, 82.41, 0, 73.42, 0, 98, 0, 65.41, 0, 82.41, 98, 87.31, 0, 73.42, 65.41];
      const line =
        this.station === 'umhlobo' ? amapianoBass : this.station === 'goodhope' ? gqomBass : kfmBass;
      const note = line[step];
      if (note > 0) {
        const b = this.ctx.createOscillator();
        const bf = this.ctx.createBiquadFilter();
        const bg = this.ctx.createGain();
        b.type = this.station === 'umhlobo' ? 'triangle' : 'sawtooth';
        // Log-drum knock transient
        b.frequency.setValueAtTime(note * (this.station === 'umhlobo' ? 2.1 : 1.15), now);
        b.frequency.exponentialRampToValueAtTime(note, now + 0.032);
        bf.type = 'lowpass';
        bf.frequency.value = this.station === 'umhlobo' ? 380 : 480;
        bg.gain.setValueAtTime(0.28, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        b.connect(bf);
        bf.connect(bg);
        bg.connect(this.radioGain);
        b.start(now);
        b.stop(now + 0.21);
      }

      // Warm electric Rhodes / Marimba chords
      if (step === 0 || step === 6 || step === 10) {
        const chordFreqs =
          this.station === 'umhlobo'
            ? [220, 261.63, 329.63, 392.0]
            : this.station === 'goodhope'
              ? [196, 233.08, 293.66, 349.23]
              : [261.63, 329.63, 392.0, 493.88];
        chordFreqs.forEach((f) => {
          if (!this.ctx || !this.radioGain) return;
          const o = this.ctx.createOscillator();
          const og = this.ctx.createGain();
          o.type = 'sine';
          o.frequency.value = f;
          og.gain.setValueAtTime(0.045, now);
          og.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          o.connect(og);
          og.connect(this.radioGain);
          o.start(now);
          o.stop(now + 0.25);
        });
      }
    }, stepMs);
  }

  public dispose() {
    this.stopSynthRadioLoop();
    this.stopRealMusicPlayer();
    this.trackBlobCache.forEach((url) => URL.revokeObjectURL(url));
    this.trackBlobCache.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}

export const audioEngine = new TaxiAudioEngine();
