// Island weather: clear skies drift into mist, drizzle and squalls. Rain chills, puts out torches
// and starves campfires faster; fog hides what is coming; storms flash the night white.
import { clamp, lerp, makeRng } from '../core/random.js';

export const SKIES = {
  clear: { rain: 0, fog: 0, wind: 0.2, label: 'Clear' },
  mist: { rain: 0, fog: 0.55, wind: 0.1, label: 'Mist' },
  drizzle: { rain: 0.45, fog: 0.15, wind: 0.4, label: 'Drizzle' },
  squall: { rain: 1, fog: 0.12, wind: 1, label: 'Squall' },
};

export class Weather {
  constructor(seed) {
    this.rng = makeRng(seed * 31 + 7);
    this.sky = 'clear';
    this.next = 50;
    this.rain = 0;
    this.fog = 0;
    this.wind = 0.2;
    this.windAngle = 0.4;
    this.flash = 0;
    this.thunderIn = 0;
  }

  /** Set the sky at once (used by scenes); `blend` false skips the fade. */
  force(sky, blend = false) {
    this.sky = sky;
    if (!blend) {
      const s = SKIES[sky];
      this.rain = s.rain;
      this.fog = s.fog;
      this.wind = s.wind;
    }
  }

  /** Drift toward the current sky; roll a new one now and then. Returns 'thunder' on a strike. */
  tick(dt) {
    this.next -= dt;
    if (this.next <= 0) {
      const r = this.rng();
      this.sky = r < 0.42 ? 'clear' : r < 0.62 ? 'mist' : r < 0.86 ? 'drizzle' : 'squall';
      this.next = 45 + this.rng() * 70;
    }
    const s = SKIES[this.sky];
    const k = clamp(dt * 0.25, 0, 1);
    this.rain = lerp(this.rain, s.rain, k);
    this.fog = lerp(this.fog, s.fog, k);
    this.wind = lerp(this.wind, s.wind, k);
    this.windAngle += (this.rng() - 0.5) * dt * 0.2;
    this.flash = Math.max(0, this.flash - dt * 2.5);
    if (this.rain > 0.8) {
      this.thunderIn -= dt;
      if (this.thunderIn <= 0) {
        this.thunderIn = 8 + this.rng() * 14;
        this.flash = 1;
        return 'thunder';
      }
    }
    return null;
  }

  get label() {
    return SKIES[this.sky].label;
  }
}
