import { RadioStationId } from '../types/game';

class TaxiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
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

  public init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.7;
    this.masterGain.connect(this.ctx.destination);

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

    // Rain ambience bus (filtered pink/white noise loop)
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const out = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      out[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = out[i];
    }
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
    this.startRadioLoop();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted() {
    return this.muted;
  }

  public setStation(station: RadioStationId) {
    this.station = station;
    this.beatStep = 0;
    this.startRadioLoop();
  }

  public setRadioVolume(vol: number) {
    this.radioVolume = Math.max(0, Math.min(1, vol));
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(this.radioVolume * 0.45, this.ctx.currentTime, 0.05);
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

  public playDoorSlide() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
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
    const now = this.ctx.currentTime;
    // Sharp punchy noise crack
    const dur = kind === 'rifle' ? 0.19 : 0.13;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * (kind === 'rifle' ? 0.22 : 0.16)));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(kind === 'rifle' ? 1400 : 1900, now);
    filter.Q.setValueAtTime(0.85, now);

    const gNoise = this.ctx.createGain();
    gNoise.gain.setValueAtTime(kind === 'rifle' ? 0.36 : 0.28, now);
    gNoise.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gNoise);
    gNoise.connect(this.masterGain);
    noise.start(now);

    // Low chest thump
    const thump = this.ctx.createOscillator();
    const gThump = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(kind === 'rifle' ? 190 : 150, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.09);
    gThump.gain.setValueAtTime(0.28, now);
    gThump.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thump.connect(gThump);
    gThump.connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.11);
  }

  public playReload() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.18, 0.36].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 2 ? 980 : 620 + i * 110, now + offset);
      osc.frequency.exponentialRampToValueAtTime(280, now + offset + 0.05);
      g.gain.setValueAtTime(0.07, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.065);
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
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(this.radioVolume * 0.45, this.ctx.currentTime, 0.12);
    }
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

    // Gently duck background radio while Cape Town speaker talks
    if (this.radioGain) {
      this.radioGain.gain.setTargetAtTime(this.radioVolume * 0.14, this.ctx.currentTime, 0.08);
    }

    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
        if (this.radioGain && this.ctx) {
          this.radioGain.gain.setTargetAtTime(this.radioVolume * 0.45, this.ctx.currentTime, 0.18);
        }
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

  private startRadioLoop() {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.station === 'off') return;

    const bpm = this.station === 'umhlobo' ? 105 : this.station === 'goodhope' ? 124 : 116;
    const stepMs = (60 / bpm / 2) * 1000; // eighth-note groove

    this.stepTimer = window.setInterval(() => {
      if (!this.ctx || !this.radioGain || this.muted || this.station === 'off') return;
      if (this.ctx.state !== 'running') return;

      const step = this.beatStep % 16;
      this.beatStep++;
      const now = this.ctx.currentTime;

      // Kick drum on 0, 4, 8, 12 (plus syncopated Kwaito/Gqom kicks)
      const isKick =
        step % 4 === 0 ||
        (this.station === 'umhlobo' && (step === 6 || step === 14)) ||
        (this.station === 'goodhope' && (step === 3 || step === 11));
      if (isKick) {
        const k = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(this.station === 'goodhope' ? 135 : 115, now);
        k.frequency.exponentialRampToValueAtTime(38, now + 0.14);
        kg.gain.setValueAtTime(0.42, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        k.connect(kg);
        kg.connect(this.radioGain);
        k.start(now);
        k.stop(now + 0.17);
      }

      // Snare / Rim clap
      if (step === 4 || step === 12 || (this.station === 'goodhope' && step === 7)) {
        const s = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        s.type = 'triangle';
        s.frequency.setValueAtTime(310, now);
        s.frequency.exponentialRampToValueAtTime(140, now + 0.08);
        sg.gain.setValueAtTime(0.18, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        s.connect(sg);
        sg.connect(this.radioGain);
        s.start(now);
        s.stop(now + 0.1);
      }

      // Kwaito / House Bassline
      const kwaitoNotes = [55, 0, 55, 65.41, 73.42, 0, 65.41, 82.41, 55, 0, 55, 73.42, 82.41, 0, 65.41, 49];
      const gqomNotes = [49, 49, 0, 49, 55, 0, 49, 65.41, 49, 49, 0, 55, 65.41, 0, 58.27, 49];
      const kfmNotes = [65.41, 0, 82.41, 98, 73.42, 0, 98, 110, 65.41, 0, 82.41, 98, 87.31, 0, 73.42, 65.41];
      const line =
        this.station === 'umhlobo' ? kwaitoNotes : this.station === 'goodhope' ? gqomNotes : kfmNotes;
      const note = line[step];
      if (note > 0) {
        const b = this.ctx.createOscillator();
        const bf = this.ctx.createBiquadFilter();
        const bg = this.ctx.createGain();
        b.type = 'sawtooth';
        b.frequency.value = note;
        bf.type = 'lowpass';
        bf.frequency.value = this.station === 'umhlobo' ? 420 : 520;
        bg.gain.setValueAtTime(0.24, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        b.connect(bf);
        bf.connect(bg);
        bg.connect(this.radioGain);
        b.start(now);
        b.stop(now + 0.22);
      }

      // Chord stab / Marimba organ
      if (step === 2 || step === 6 || step === 10 || step === 14) {
        const chordFreqs =
          this.station === 'umhlobo'
            ? [220, 261.63, 329.63]
            : this.station === 'goodhope'
              ? [196, 233.08, 293.66]
              : [261.63, 329.63, 392.0];
        chordFreqs.forEach((f) => {
          if (!this.ctx || !this.radioGain) return;
          const o = this.ctx.createOscillator();
          const og = this.ctx.createGain();
          o.type = this.station === 'umhlobo' ? 'triangle' : 'sine';
          o.frequency.value = f;
          og.gain.setValueAtTime(0.06, now);
          og.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          o.connect(og);
          og.connect(this.radioGain);
          o.start(now);
          o.stop(now + 0.15);
        });
      }
    }, stepMs);
  }

  public dispose() {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}

export const audioEngine = new TaxiAudioEngine();
