// The sky clock: which phase of the day it is, how dark it is, and the colour the light takes.
import { DAY_LENGTH, PHASES } from '../config.js';
import { clamp, lerp } from '../core/random.js';

export class DayClock {
  constructor(startFraction = 0.12) {
    this.time = startFraction * DAY_LENGTH;
    this.day = 1;
  }

  /** Advance; returns 'dawn' or 'dusk' on the frame a phase that matters begins, else null. */
  tick(dt) {
    const before = this.phase;
    this.time += dt;
    if (this.time >= DAY_LENGTH) {
      this.time -= DAY_LENGTH;
      this.day += 1;
    }
    const after = this.phase;
    if (before !== after && (after === 'dawn' || after === 'dusk' || after === 'night')) return after;
    return null;
  }

  /** 0..1 through the whole day. */
  get fraction() {
    return this.time / DAY_LENGTH;
  }

  get phase() {
    const f = this.fraction;
    if (f < PHASES.day) return 'dawn';
    if (f < PHASES.dusk) return 'day';
    if (f < PHASES.night) return 'dusk';
    return 'night';
  }

  get isNight() {
    return this.phase === 'night';
  }

  /** Seconds left until dawn (0 by day). */
  get untilDawn() {
    return this.isNight ? DAY_LENGTH - this.time : 0;
  }

  /** How dark the world is, 0 at noon to ~0.9 at midnight, eased through dawn and dusk. */
  get darkness() {
    const f = this.fraction;
    if (f < PHASES.day) return lerp(0.82, 0.1, f / PHASES.day);
    if (f < PHASES.dusk) return 0.06 + Math.max(0, (f - 0.45) / 0.1) * 0.12;
    if (f < PHASES.night) return lerp(0.18, 0.82, (f - PHASES.dusk) / (PHASES.night - PHASES.dusk));
    const mid = (f - PHASES.night) / (1 - PHASES.night);
    return 0.86 + Math.sin(mid * Math.PI) * 0.07;
  }

  /** The tint of the dark overlay: rose at dawn, amber at dusk, deep indigo at night. */
  get tint() {
    const f = this.fraction;
    if (f < PHASES.day) return [60, 30, 70];
    if (f < PHASES.dusk) return [20, 26, 60];
    if (f < PHASES.night) {
      const t = clamp((f - PHASES.dusk) / (PHASES.night - PHASES.dusk), 0, 1);
      return [Math.round(lerp(120, 12, t)), Math.round(lerp(50, 14, t)), Math.round(lerp(30, 48, t))];
    }
    return [6, 10, 34];
  }

  /** Sun or moon position on the dial, -PI..PI. */
  get dialAngle() {
    return this.fraction * Math.PI * 2 - Math.PI / 2;
  }
}
