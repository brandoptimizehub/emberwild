// Emberwild tuning: every number that shapes how the island plays lives here, so balance is one
// file away. Units: pixels for space, seconds for time, points (0..100) for the survival meters.

export const TILE = 32;
export const MAP_W = 112;
export const MAP_H = 112;
export const WORLD_W = MAP_W * TILE;
export const WORLD_H = MAP_H * TILE;
export const STEP = 1 / 60;

/** One full day in seconds, and where each phase starts as a fraction of it. */
export const DAY_LENGTH = 210;
export const PHASES = {
  dawn: 0.0,
  day: 0.08,
  dusk: 0.55,
  night: 0.64,
  // night runs until the day wraps back to dawn at 1.0
};

export const PLAYER = {
  radius: 10,
  speed: 112,
  sprint: 1.6,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  maxStamina: 100,
  reach: 46,
  swingTime: 0.32,
  baseDamage: 6,
  hungerDrain: 100 / 330,
  starveDamage: 2.2,
  coldDamage: 2.6,
  regen: 0.9,
};

/** Warmth change per second by situation. */
export const WARMTH = {
  day: 0.5,
  night: -1.5,
  rain: -1.3,
  fire: 7,
  torch: 0.9,
  shelter: 1.2,
};

export const CREATURES = {
  hare: { hp: 6, speed: 135, radius: 8, damage: 0, sight: 120, drops: { meat: 1 } },
  boar: { hp: 34, speed: 92, radius: 15, damage: 12, sight: 150, drops: { meat: 3, hide: 1 } },
  stalker: { hp: 26, speed: 98, radius: 13, damage: 15, sight: 520, drops: { ember: 1 } },
};

/** Light radii in pixels. */
export const LIGHT = {
  player: 70,
  torch: 200,
  campfire: 250,
  lantern: 180,
  ember: 46,
};

export const FIRE_FUEL_MAX = 120;
export const TORCH_LIFE = 110;
export const HOTBAR_SLOTS = 8;
export const STACK_MAX = 40;
