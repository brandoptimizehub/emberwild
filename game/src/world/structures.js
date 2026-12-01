// What the castaway builds: campfires that burn down and must be fed, palisades that beasts batter,
// spike traps that wound, lean-tos that keep the rain off, and lanterns of gloam ember.
import { FIRE_FUEL_MAX, LIGHT, TILE } from '../config.js';

export const STRUCTURE = {
  campfire: { hp: 60, solid: true, radius: 13 },
  wall: { hp: 70, solid: true, radius: 16 },
  spikes: { hp: 40, solid: false, radius: 14 },
  shelter: { hp: 80, solid: false, radius: 26 },
  lantern: { hp: 50, solid: true, radius: 8 },
};

/** Snap a world point to the centre of its tile. */
export function snapToTile(x, y) {
  return { x: Math.floor(x / TILE) * TILE + TILE / 2, y: Math.floor(y / TILE) * TILE + TILE / 2 };
}

/** A new structure of `kind` centred at (x, y). */
export function makeStructure(kind, x, y) {
  return {
    kind,
    x,
    y,
    hp: STRUCTURE[kind].hp,
    maxHp: STRUCTURE[kind].hp,
    fuel: kind === 'campfire' ? FIRE_FUEL_MAX * 0.75 : 0,
    flash: 0,
    alive: true,
    cooking: 0,
  };
}

/** Burn fuel (faster in rain); returns 'out' on the frame a fire dies. */
export function updateStructure(s, dt, rain) {
  s.flash = Math.max(0, s.flash - dt * 4);
  if (s.kind !== 'campfire' || s.fuel <= 0) return null;
  s.fuel -= dt * (1 + rain * 1.4);
  if (s.fuel <= 0) {
    s.fuel = 0;
    return 'out';
  }
  return null;
}

/** The light a structure gives off right now, or null. */
export function structureLight(s, time) {
  if (s.kind === 'campfire' && s.fuel > 0) {
    const strength = Math.min(1, 0.45 + s.fuel / FIRE_FUEL_MAX);
    const flicker = 1 + Math.sin(time * 11 + s.x) * 0.03 + Math.sin(time * 23.7) * 0.02;
    return { x: s.x, y: s.y - 6, radius: LIGHT.campfire * strength * flicker, color: [255, 150, 60], repels: true, burns: true, warm: true };
  }
  if (s.kind === 'lantern') {
    return { x: s.x, y: s.y - 18, radius: LIGHT.lantern * (1 + Math.sin(time * 2 + s.y) * 0.02), color: [120, 230, 255], repels: true, burns: true, warm: false };
  }
  return null;
}
