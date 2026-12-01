// Cues are layered from short oscillator sweeps and filtered noise.
const cues = {
  chop: (t, n) => { t('triangle', 155, 54, .13, .36); n('lowpass', 1150, .11, .43); },
  mine: (t, n) => {
    n('bandpass', 2100, .09, .46);
    t('triangle', 1480, 1010, .16, .25);
    t('sine', 2390, 1910, .10, .14);
  },
  pickup: t => {
    t('sine', 540, 660, .08, .33);
    t('triangle', 820, 1010, .13, .25, .055);
  },
  craft: (t, n) => {
    n('bandpass', 920, .12, .23);
    t('triangle', 392, 392, .13, .26);
    t('triangle', 587, 587, .19, .24, .08);
    t('sine', 784, 784, .24, .22, .15);
  },
  build: (t, n) => {
    t('triangle', 125, 49, .19, .42);
    n('lowpass', 750, .14, .35);
    n('bandpass', 1500, .08, .25, .10);
  },
  swing: (t, n) => n('bandpass', 420, .22, .48, 0, 1300, .035),
  hit: (t, n) => { t('triangle', 110, 46, .12, .48); n('bandpass', 560, .12, .55); },
  hurt: (t, n) => {
    t('sawtooth', 245, 91, .21, .23);
    t('triangle', 128, 65, .25, .27);
    n('lowpass', 510, .15, .21);
  },
  eat: (t, n) => {
    n('bandpass', 980, .08, .34, 0, 440);
    n('bandpass', 760, .09, .29, .10, 380);
    n('lowpass', 510, .12, .22, .21);
  },
  step: (t, n) => { n('lowpass', 540, .10, .22); t('sine', 76, 47, .08, .12); },
  ignite: (t, n) => {
    n('highpass', 3400, .07, .25);
    n('bandpass', 520, .38, .38, .03, 1700, .045);
    t('triangle', 95, 170, .23, .13, .04);
  },
  growl: (t, n) => {
    t('sawtooth', 57, 34, .55, .24, 0, .09);
    t('triangle', 72, 41, .50, .27, .03, .07);
    n('lowpass', 480, .55, .36, 0, 180, .08);
  },
  wisp: (t, n) => {
    t('sine', 690, 1670, .28, .27, 0, .095);
    t('triangle', 1020, 530, .38, .19, .13, .045);
    n('bandpass', 2400, .32, .16, .07, 850, .04);
  },
  death: (t, n) => {
    n('lowpass', 580, .36, .29, 0, 170);
    t('triangle', 192, 67, .40, .34, 0, .018);
    t('sine', 92, 36, .67, .37, .14, .03);
  },
  dawn: t => {
    t('sine', 440, 440, .60, .20, 0, .025);
    t('triangle', 554.37, 554.37, .65, .14, .13, .034);
    t('sine', 659.25, 659.25, .80, .19, .27, .025);
    t('sine', 880, 880, .75, .11, .39, .025);
  },
  dusk: t => {
    t('triangle', 112, 110, .91, .25, 0, .19);
    t('triangle', 158, 155.56, .89, .16, .06, .20);
    t('sine', 56, 55, 1.04, .21, 0, .20);
  },
  click: t => t('sine', 1120, 690, .046, .23),
  error: t => {
    t('square', 185, 135, .095, .15);
    t('square', 155, 110, .125, .14, .092);
  },
  thunder: (t, n) => {
    n('lowpass', 2100, .31, .43, 0, 180, .023);
    n('lowpass', 240, 1.72, .66, .06, 62, .13);
    n('bandpass', 145, 1.24, .40, .29, 60, .16);
    t('sine', 51, 27, 1.18, .29, .11, .14);
  },
};

/** Clamp a finite control value or use its default. */
function clamp(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

/** Make a shared white noise buffer for loops and randomly offset bursts. */
function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Apply a short attack, exponential decay, and click-free release. */
function envelope(gain, time, duration, peak, attack) {
  const end = time + duration;
  gain.setValueAtTime(0, time);
  gain.linearRampToValueAtTime(peak, time + attack);
  gain.exponentialRampToValueAtTime(peak * .001, end - .003);
  gain.linearRampToValueAtTime(0, end);
}

/** Route a timed voice and release all of its connections on completion. */
function voice(ctx, source, filter, dest, time, duration, peak, attack, pan, offset = 0) {
  const amp = ctx.createGain();
  const panner = pan && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
  envelope(amp.gain, time, duration, peak, attack);
  if (filter) source.connect(filter).connect(amp);
  else source.connect(amp);
  if (panner) {
    panner.pan.value = pan;
    amp.connect(panner).connect(dest);
  } else amp.connect(dest);

  source.onended = () => {
    source.disconnect();
    filter?.disconnect();
    amp.disconnect();
    panner?.disconnect();
    source.onended = null;
  };
  if (filter) source.start(time, offset);
  else source.start(time);
  source.stop(time + duration);
}

/** Play a swept oscillator voice. */
function tone(ctx, dest, time, pan, pitch, type, from, to, duration, peak, delay = 0, attack = .007) {
  const osc = ctx.createOscillator();
  const start = time + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(from * pitch, start);
  osc.frequency.exponentialRampToValueAtTime(to * pitch, start + duration);
  voice(ctx, osc, null, dest, start, duration, peak, attack, pan);
}

/** Play a filtered, optionally swept segment of the shared noise. */
function noiseBurst(ctx, buffer, dest, time, pan, pitch, type, from, duration, peak,
  delay = 0, to = from, attack = .006) {
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const start = time + delay;
  source.buffer = buffer;
  source.loop = true;
  filter.type = type;
  filter.Q.value = type === 'bandpass' ? .9 : .5;
  filter.frequency.setValueAtTime(Math.min(from * pitch, ctx.sampleRate * .45), start);
  filter.frequency.exponentialRampToValueAtTime(Math.min(to * pitch, ctx.sampleRate * .45), start + duration);
  voice(ctx, source, filter, dest, start, duration, peak, attack, pan, Math.random() * buffer.duration);
}

/** Start a persistent filtered noise bed at zero gain. */
function noiseBed(ctx, buffer, dest, type, frequency) {
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  source.buffer = buffer;
  source.loop = true;
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = .65;
  amp.gain.value = 0;
  source.connect(filter).connect(amp).connect(dest);
  source.start(0, Math.random() * buffer.duration);
  return { filter, amp };
}

/** Build the fixed graph once, beginning with a quiet daylight chord. */
function ambienceGraph(ctx, buffer, dest) {
  const wind = noiseBed(ctx, buffer, dest, 'lowpass', 460);
  const rain = noiseBed(ctx, buffer, dest, 'highpass', 3500);
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  const padGain = ctx.createGain();
  const crickets = ctx.createGain();
  const crackle = ctx.createGain();
  crickets.gain.value = crackle.gain.value = 0;
  crickets.connect(dest);
  crackle.connect(dest);
  lfo.frequency.value = .13;
  depth.gain.value = 100;
  lfo.connect(depth).connect(wind.filter.frequency);
  padGain.gain.value = 0;
  padGain.connect(dest);
  padGain.gain.setTargetAtTime(.018, ctx.currentTime, .9);
  const pad = [110, 164.81, 220, 277.18].map((frequency, i) => {
    const osc = ctx.createOscillator();
    const level = ctx.createGain();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.value = frequency;
    level.gain.value = [.34, .24, .19, .19][i];
    osc.connect(level).connect(padGain);
    lfo.connect(osc.detune);
    osc.start();
    return osc;
  });
  lfo.start();
  return { wind, rain, pad, padGain, crickets, crackle };
}

/** Synthesized game cues and ambience with lazy Web Audio initialization. */
export class Sfx {
  /** Start with no audio context or active sound. */
  constructor() {
    this._ctx = null;
    this._muted = false;
    this._lastPlayed = new Map();
    this._ambience = { night: 0, rain: 0, wind: 0, fire: 0 };
    this._nextChirp = 0;
    this._nextCrackle = 0;
    this._timer = null;
    this._resume = null;
  }

  /** Initialize audio or resume it from a user gesture. */
  unlock() {
    let pendingContext;
    try {
      if (!this._ctx) {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (typeof Context !== 'function') return;
        const ctx = pendingContext = new Context();
        const master = ctx.createGain();
        const compressor = ctx.createDynamicsCompressor();
        master.gain.value = .5;
        compressor.threshold.value = -16;
        compressor.knee.value = 20;
        compressor.ratio.value = 2;
        compressor.attack.value = .008;
        compressor.release.value = .22;
        master.connect(compressor).connect(ctx.destination);
        const buffer = noiseBuffer(ctx);
        this._beds = ambienceGraph(ctx, buffer, master);
        this._buffer = buffer;
        this._master = master;
        ctx.onstatechange = () => this.update(0);
        this._ctx = ctx;
        pendingContext = null;
      }
      if (this._ctx.state !== 'running' && this._ctx.state !== 'closed' && !this._resume) {
        this._resume = Promise.resolve(this._ctx.resume()).catch(() => {}).then(() => {
          this._resume = null;
          this.update(0);
        });
      }
    } catch {
      try { pendingContext?.close()?.catch(() => {}); } catch { /* Audio is unavailable. */ }
    }
  }

  /** Play a named one-shot with independent volume, stereo pan, and pitch. */
  play(name, opts = {}) {
    const ctx = this._ctx;
    if (!ctx || ctx.state === 'closed' || this._muted || typeof name !== 'string' ||
      !Object.prototype.hasOwnProperty.call(cues, name)) return;
    try {
      const time = ctx.currentTime;
      if (time - (this._lastPlayed.get(name) ?? -Infinity) < .04) return;
      const volume = clamp(opts?.volume, 0, 1, 1);
      if (!volume) return;
      const pan = clamp(opts?.pan, -1, 1, 0);
      const pitch = opts?.pitch > 0 ? clamp(opts.pitch, .001, 1000, 1) : 1;
      this._lastPlayed.set(name, time);
      cues[name](
        (type, from, to, duration, peak, delay, attack) =>
          tone(ctx, this._master, time, pan, pitch, type, from, to, duration, peak * volume, delay, attack),
        (type, from, duration, peak, delay, to, attack) =>
          noiseBurst(ctx, this._buffer, this._master, time, pan, pitch, type, from, duration,
            peak * volume, delay, to, attack),
      );
    } catch { /* Audio is unavailable. */ }
  }

  /** Set the ambient mix, with gradual transitions between conditions. */
  setAmbience(levels) {
    const ctx = this._ctx;
    if (!ctx || ctx.state === 'closed') return;
    try {
      const { wind, rain, night, fire } = this._ambience;
      const time = ctx.currentTime;
      const nextWind = clamp(levels?.wind, 0, 1, wind);
      const nextRain = clamp(levels?.rain, 0, 1, rain);
      const nextNight = clamp(levels?.night, 0, 1, night);
      const nextFire = clamp(levels?.fire, 0, 1, fire);
      const beds = this._beds;
      if (nextWind !== wind) {
        beds.wind.amp.gain.setTargetAtTime(.21 * nextWind, time, .32);
        beds.wind.filter.frequency.setTargetAtTime(460 + 530 * nextWind, time, .52);
      }
      if (nextRain !== rain) beds.rain.amp.gain.setTargetAtTime(.16 * nextRain, time, .32);
      if (nextNight !== night || nextRain !== rain) {
        beds.crickets.gain.setTargetAtTime(nextNight * (1 - .8 * nextRain), time, .32);
      }
      if (nextFire !== fire) beds.crackle.gain.setTargetAtTime(nextFire, time, .25);
      if (nextNight !== night) {
        beds.pad[1].frequency.setTargetAtTime(164.81 - 9.25 * nextNight, time, .95);
        beds.pad[3].frequency.setTargetAtTime(277.18 - 15.55 * nextNight, time, .95);
        beds.padGain.gain.setTargetAtTime(.018 + .006 * nextNight, time, .95);
      }
      Object.assign(this._ambience, { wind: nextWind, rain: nextRain, night: nextNight, fire: nextFire });
      this.update(0);
    } catch { /* Audio is unavailable. */ }
  }

  /** Smoothly mute or unmute the master output. */
  setMuted(muted) {
    if (!this._ctx || this._ctx.state === 'closed') return;
    try {
      this._master.gain.setTargetAtTime(muted ? 0 : .5, this._ctx.currentTime, .035);
      this._muted = Boolean(muted);
      this.update(0);
    } catch { /* Audio is unavailable. */ }
  }

  /** Whether master output is muted. */
  get muted() { return this._muted; }

  /** Optionally tick the scheduler each frame. Audio time governs spacing. */
  update(dt) {
    const ctx = this._ctx;
    const { night, fire } = this._ambience;
    if (!ctx || ctx.state !== 'running' || this._muted || (!night && !fire)) {
      if (this._timer !== null) clearTimeout(this._timer);
      this._timer = null;
      return;
    }
    try {
      const time = ctx.currentTime;
      if (night && time >= this._nextChirp) {
        const pitch = .86 + Math.random() * .32;
        const pan = Math.random() * 1.6 - .8;
        tone(ctx, this._beds.crickets, time, pan, pitch, 'sine', 4050, 4700, .043, .042);
        tone(ctx, this._beds.crickets, time, pan, pitch, 'sine', 4350, 4920, .040, .034, .063);
        this._nextChirp = time + (.45 + Math.random() * 1.45) / (.35 + .65 * night);
      }
      if (fire && time >= this._nextCrackle) {
        const pitch = .65 + Math.random() * .9;
        noiseBurst(ctx, this._buffer, this._beds.crackle, time, Math.random() * .5 - .25, pitch,
          'bandpass', 1650, .025 + Math.random() * .023, .035 + Math.random() * .10,
          0, 670, .002);
        this._nextCrackle = time + (.065 + Math.random() * .23) / (.22 + .78 * fire);
      }
      // Keep one wakeup pending so ambience also works without frame ticks.
      if (this._timer === null) {
        const next = Math.min(night ? this._nextChirp : Infinity, fire ? this._nextCrackle : Infinity);
        this._timer = setTimeout(() => {
          this._timer = null;
          this.update(0);
        }, Math.max(16, (next - time) * 1000));
      }
    } catch { /* Audio is unavailable. */ }
  }
}
