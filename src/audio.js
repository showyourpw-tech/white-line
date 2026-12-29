/**
 * 100% Procedural Web Audio Engine (zero external audio files).
 * - Speed-linked wind (muffles smoothly while airborne for midair hush)
 * - Edge-linked snow carving scrape (sharpens with edge angle & power slide)
 * - Near-miss stereo whoosh + deep double heartbeat
 * - Landing snow thud + crunch
 * - Checkpoint high-pitched harmonic ping
 * - Crash impact
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.unlocked = false;
    this.muted = false;

    this._windFilter = null;
    this._windGain = null;
    this._carveFilter = null;
    this._carveGain = null;
    this._whiteBuf = null;
    this._pinkBuf = null;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this._whiteBuf = this._createWhiteNoise(2.0);
      this._pinkBuf = this._createPinkNoise(3.0);

      // Continuous wind loop (pink noise -> lowpass)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this._pinkBuf;
      windSrc.loop = true;
      this._windFilter = this.ctx.createBiquadFilter();
      this._windFilter.type = 'lowpass';
      this._windFilter.frequency.value = 320;
      this._windFilter.Q.value = 1.2;
      this._windGain = this.ctx.createGain();
      this._windGain.gain.value = 0.04;
      windSrc.connect(this._windFilter);
      this._windFilter.connect(this._windGain);
      this._windGain.connect(this.masterGain);
      windSrc.start();

      // Continuous carving snow scrape loop (white noise -> resonant bandpass)
      const carveSrc = this.ctx.createBufferSource();
      carveSrc.buffer = this._whiteBuf;
      carveSrc.loop = true;
      this._carveFilter = this.ctx.createBiquadFilter();
      this._carveFilter.type = 'bandpass';
      this._carveFilter.frequency.value = 1400;
      this._carveFilter.Q.value = 1.1;
      this._carveGain = this.ctx.createGain();
      this._carveGain.gain.value = 0;
      carveSrc.connect(this._carveFilter);
      this._carveFilter.connect(this._carveGain);
      this._carveGain.connect(this.masterGain);
      carveSrc.start();

      // Continuous procedural grizzly bear growl (FM sawtooth + sub + pink-noise snarl)
      this._bearFilter = this.ctx.createBiquadFilter();
      this._bearFilter.type = 'lowpass';
      this._bearFilter.frequency.value = 260;
      this._bearFilter.Q.value = 2.4;
      this._bearGain = this.ctx.createGain();
      this._bearGain.gain.value = 0;
      this._bearFilter.connect(this._bearGain);
      this._bearGain.connect(this.masterGain);

      this._bearOsc = this.ctx.createOscillator();
      this._bearOsc.type = 'sawtooth';
      this._bearOsc.frequency.value = 62;
      const bearSub = this.ctx.createOscillator();
      bearSub.type = 'triangle';
      bearSub.frequency.value = 31;
      this._bearLfo = this.ctx.createOscillator();
      this._bearLfo.type = 'sine';
      this._bearLfo.frequency.value = 21;
      this._bearLfoDepth = this.ctx.createGain();
      this._bearLfoDepth.gain.value = 14;
      this._bearLfo.connect(this._bearLfoDepth);
      this._bearLfoDepth.connect(this._bearOsc.frequency);

      const bearOscGain = this.ctx.createGain();
      bearOscGain.gain.value = 0.48;
      this._bearOsc.connect(bearOscGain);
      bearSub.connect(bearOscGain);
      bearOscGain.connect(this._bearFilter);

      const bearSnarlSrc = this.ctx.createBufferSource();
      bearSnarlSrc.buffer = this._pinkBuf;
      bearSnarlSrc.loop = true;
      const bearSnarlBand = this.ctx.createBiquadFilter();
      bearSnarlBand.type = 'bandpass';
      bearSnarlBand.frequency.value = 260;
      bearSnarlBand.Q.value = 1.6;
      const bearSnarlGain = this.ctx.createGain();
      bearSnarlGain.gain.value = 0.65;
      bearSnarlSrc.connect(bearSnarlBand);
      bearSnarlBand.connect(bearSnarlGain);
      bearSnarlGain.connect(this._bearFilter);

      this._bearOsc.start();
      bearSub.start();
      this._bearLfo.start();
      bearSnarlSrc.start();

      this.unlocked = true;
    } catch {
      // Silently ignore environments without Web Audio
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  _createWhiteNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _createPinkNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
    return buf;
  }

  update(state, isTitle, bearDanger = 0) {
    if (!this.unlocked || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (this._bearGain) {
      if (!isTitle && !state.crashed && bearDanger > 0.01) {
        this._bearGain.gain.setTargetAtTime(bearDanger * 0.34, now, 0.12);
        this._bearFilter.frequency.setTargetAtTime(240 + bearDanger * 280, now, 0.12);
        this._bearLfoDepth.gain.setTargetAtTime(10 + bearDanger * 14, now, 0.12);
      } else {
        this._bearGain.gain.setTargetAtTime(0, now, 0.15);
      }
    }

    if (isTitle) {
      // Soft atmospheric mountain breeze on start screen
      this._windFilter.frequency.setTargetAtTime(290, now, 0.25);
      this._windGain.gain.setTargetAtTime(0.08, now, 0.25);
      this._carveGain.gain.setTargetAtTime(0, now, 0.1);
      return;
    }

    const speedRatio = Math.min(state.speedKmh / 145, 1.15);
    if (state.crashed) {
      this._windFilter.frequency.setTargetAtTime(210, now, 0.15);
      this._windGain.gain.setTargetAtTime(0.06, now, 0.15);
      this._carveGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    // Wind: airborne muffles down sharply for eerie hangtime hush; boost pitches wind higher!
    const boost = state.boostIntensity || 0;
    const windFreq = (state.grounded ? 260 + speedRatio * 1080 : 210 + speedRatio * 110) + boost * 960;
    const windVol = (state.grounded ? 0.07 + speedRatio * 0.36 : 0.035 + speedRatio * 0.09) + boost * 0.16;
    this._windFilter.frequency.setTargetAtTime(windFreq, now, state.grounded ? 0.08 : 0.14);
    this._windFilter.Q.setTargetAtTime(1.2 + boost * 1.35, now, 0.1);
    this._windGain.gain.setTargetAtTime(Math.min(0.75, windVol), now, 0.08);

    // Snow carving scrape / crisp metallic ice-blade scrape on frozen river
    if (state.grounded && state.speedKmh > 12) {
      const edge = Math.abs(state.edgeAngle);
      const slide = state.isSliding ? 1.0 : 0.0;
      const isIce = state.surface === 'ice';
      const carveFreq = 820 + edge * 1450 + slide * 850 + speedRatio * 550 + (isIce ? 950 : 0);
      const carveQ = 0.9 + edge * 1.45 + slide * 0.6 + (isIce ? 1.1 : 0);
      const carveVol = Math.min(0.42, (0.045 + edge * 0.20 + slide * 0.22) * Math.min(state.speedKmh / 55, 1.1) * (isIce ? 0.95 : 1.0));
      this._carveFilter.frequency.setTargetAtTime(carveFreq, now, 0.05);
      this._carveFilter.Q.setTargetAtTime(carveQ, now, 0.06);
      this._carveGain.gain.setTargetAtTime(carveVol, now, 0.05);
    } else {
      this._carveGain.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  playBearRoar() {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(132, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.62);

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(680, now);
    filt.frequency.exponentialRampToValueAtTime(180, now + 0.65);
    filt.Q.value = 3.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.72);

    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this._pinkBuf;
    const nFilt = this.ctx.createBiquadFilter();
    nFilt.type = 'bandpass';
    nFilt.frequency.setValueAtTime(420, now);
    nFilt.frequency.exponentialRampToValueAtTime(140, now + 0.62);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.42, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.66);
    nSrc.connect(nFilt);
    nFilt.connect(nGain);
    nGain.connect(this.masterGain);
    nSrc.start(now);
    nSrc.stop(now + 0.7);
  }

  playNearMiss(pan = 0) {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Stereo whoosh passing tree/rock
    const src = this.ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.8;
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.28);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.36, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);

    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(panner);
      panner.connect(this.masterGain);
    } else {
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
    }
    src.start(now);
    src.stop(now + 0.32);

    // 2. Deep double-beat adrenaline heartbeat (lub-dub)
    const beat = (offset, peak) => {
      const osc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(76, now + offset);
      osc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.14);
      bGain.gain.setValueAtTime(0.001, now + offset);
      bGain.gain.linearRampToValueAtTime(peak, now + offset + 0.018);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(bGain);
      bGain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    };
    beat(0.0, 0.44);
    beat(0.18, 0.30);
  }

  playLanding(intensity = 0.7) {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.5, 0.18 + intensity * 0.26);

    // Sub-bass snow compression thud
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.16);
    oGain.gain.setValueAtTime(0.001, now);
    oGain.gain.linearRampToValueAtTime(vol, now + 0.01);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);

    // Short crunchy snow puff burst
    const src = this.ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1150, now);
    filt.frequency.exponentialRampToValueAtTime(280, now + 0.22);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.7, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filt);
    filt.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.25);
  }

  playCheckpoint() {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const tones = [1318.5, 1975.5]; // Crisp alpine E6 + B6 harmonic ping
    tones.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.03);
      gain.gain.setValueAtTime(0.001, now + idx * 0.03);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.20 : 0.11, now + idx * 0.03 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.03 + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.03);
      osc.stop(now + idx * 0.03 + 0.46);
    });
  }

  playCrash() {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.34);
    oGain.gain.setValueAtTime(0.55, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);

    const src = this.ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(980, now);
    filt.frequency.exponentialRampToValueAtTime(140, now + 0.42);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.48, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(filt);
    filt.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.46);
  }

  playBoost() {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Rising filtered air rush
    const src = this.ctx.createBufferSource();
    src.buffer = this._pinkBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 1.6;
    filt.frequency.setValueAtTime(420, now);
    filt.frequency.exponentialRampToValueAtTime(2200, now + 0.28);
    filt.frequency.exponentialRampToValueAtTime(980, now + 0.58);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.32, now + 0.08);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    src.connect(filt);
    filt.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.66);

    // Subtle crisp harmonic turbine swell
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.36);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(0.001, now);
    oGain.gain.linearRampToValueAtTime(0.09, now + 0.05);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  playTrickStomp() {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.3, 880.0]; // Crisp D5 -> A5 triumph chime
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.20, now + idx * 0.055 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.30);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.34);
    });
  }

  playTrickWobble() {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.18);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 320;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playFinish() {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5]; // Warm alpine C-major fanfare
    chord.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(idx === chord.length - 1 ? 0.22 : 0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }
}
