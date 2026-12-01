// The body's arithmetic: hunger empties, the night and the rain steal warmth, fire gives it back,
// and health mends only when the castaway is fed and warm, and falls when they are not.
import { PLAYER, WARMTH } from '../config.js';
import { clamp } from '../core/random.js';

/**
 * One step of the meters. `env`: night (bool), rain (0..1), nearFire, sheltered, torch (bools).
 * Returns the warning to show, if any: 'starving', 'freezing' or null.
 */
export function tickSurvival(p, dt, env) {
  p.hunger = clamp(p.hunger - PLAYER.hungerDrain * dt * (p.sprinting ? 1.6 : 1), 0, PLAYER.maxHunger);

  let warm = env.night ? WARMTH.night : WARMTH.day;
  if (env.rain > 0.05 && !env.sheltered) warm += WARMTH.rain * env.rain;
  if (env.sheltered) warm += WARMTH.shelter;
  if (env.torch) warm += WARMTH.torch;
  if (env.nearFire) warm += WARMTH.fire;
  p.warmth = clamp(p.warmth + warm * dt, 0, PLAYER.maxWarmth);

  if (p.sprinting) p.stamina = Math.max(0, p.stamina - 24 * dt);
  else p.stamina = Math.min(PLAYER.maxStamina, p.stamina + (p.moving ? 12 : 22) * dt);

  let warning = null;
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDamage * dt;
    warning = 'starving';
  }
  if (p.warmth <= 0) {
    p.health -= PLAYER.coldDamage * dt;
    warning = 'freezing';
  }
  if (p.hunger > 45 && p.warmth > 35) {
    const rest = env.sheltered && !p.moving ? 3.5 : 1;
    p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.regen * rest * dt);
  }
  if (p.health <= 0) {
    p.health = 0;
    p.dead = true;
  }
  return warning;
}
