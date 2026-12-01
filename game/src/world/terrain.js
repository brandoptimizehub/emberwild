// Grows the island: a noise heightfield pulled down at the edges into sea, split into biomes by
// height and moisture, then scattered with the things a survivor harvests.
import { MAP_H, MAP_W, TILE } from '../config.js';
import { fractalNoise, makeRng } from '../core/random.js';

export const T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, ROCK: 5, MARSH: 6 };
export const WALKABLE = [false, true, true, true, true, true, true];
/** Movement multiplier per tile. */
export const SPEED = [0, 0.5, 0.92, 1, 0.9, 0.95, 0.68];

/** Resource kinds: what they drop, how many hits they take and which tool helps. */
export const RESOURCE = {
  tree: { hp: 5, drop: 'wood', amount: 2, tool: 'chop', radius: 13, regrow: 0 },
  pine: { hp: 6, drop: 'wood', amount: 3, tool: 'chop', radius: 12, regrow: 0 },
  rock: { hp: 6, drop: 'stone', amount: 2, tool: 'mine', radius: 13, regrow: 0 },
  flintrock: { hp: 8, drop: 'flint', amount: 2, tool: 'mine', radius: 12, regrow: 0, needs: 'pick' },
  bush: { hp: 1, drop: 'berries', amount: 2, tool: 'hand', radius: 11, regrow: 70 },
  reeds: { hp: 1, drop: 'fiber', amount: 2, tool: 'hand', radius: 9, regrow: 55 },
  pebbles: { hp: 1, drop: 'stone', amount: 1, tool: 'hand', radius: 7, regrow: 0 },
  sticks: { hp: 1, drop: 'wood', amount: 1, tool: 'hand', radius: 7, regrow: 0 },
  flintshard: { hp: 1, drop: 'flint', amount: 1, tool: 'hand', radius: 6, regrow: 0 },
};

/** Build the island for `seed`: tiles, resources and a spawn point. */
export function generateIsland(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const tiles = new Uint8Array(MAP_W * MAP_H);
  const shade = new Float32Array(MAP_W * MAP_H);
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const nx = x / MAP_W - 0.5;
      const ny = y / MAP_H - 0.5;
      const edge = Math.sqrt(nx * nx + ny * ny) * 2;
      const h = fractalNoise(x / 22, y / 22, seed, 5) * 1.15 - edge * edge * 0.95;
      const m = fractalNoise(x / 17 + 40, y / 17 - 9, seed + 77, 4);
      let t;
      if (h < 0.12) t = T.DEEP;
      else if (h < 0.2) t = T.SHALLOW;
      else if (h < 0.26) t = T.SAND;
      else if (h > 0.7) t = T.ROCK;
      else if (m > 0.6 && h < 0.4) t = T.MARSH;
      else if (m > 0.47) t = T.FOREST;
      else t = T.GRASS;
      tiles[y * MAP_W + x] = t;
      shade[y * MAP_W + x] = fractalNoise(x / 4, y / 4, seed + 5, 2);
    }
  }

  const resources = [];
  const place = (kind, tx, ty) => {
    const def = RESOURCE[kind];
    resources.push({
      kind,
      x: tx * TILE + TILE / 2 + (rng() - 0.5) * 14,
      y: ty * TILE + TILE / 2 + (rng() - 0.5) * 14,
      hp: def.hp,
      regrowAt: 0,
      alive: true,
      sway: rng() * Math.PI * 2,
      size: 0.85 + rng() * 0.35,
    });
  };
  for (let ty = 1; ty < MAP_H - 1; ty += 1) {
    for (let tx = 1; tx < MAP_W - 1; tx += 1) {
      const t = tiles[ty * MAP_W + tx];
      const r = rng();
      if (t === T.FOREST) {
        if (r < 0.34) place(rng() < 0.45 ? 'pine' : 'tree', tx, ty);
        else if (r < 0.39) place('bush', tx, ty);
        else if (r < 0.43) place('sticks', tx, ty);
      } else if (t === T.GRASS) {
        if (r < 0.035) place('tree', tx, ty);
        else if (r < 0.07) place('bush', tx, ty);
        else if (r < 0.1) place('reeds', tx, ty);
        else if (r < 0.12) place('pebbles', tx, ty);
        else if (r < 0.135) place('sticks', tx, ty);
      } else if (t === T.ROCK) {
        if (r < 0.2) place('rock', tx, ty);
        else if (r < 0.29) place('flintrock', tx, ty);
        else if (r < 0.33) place('flintshard', tx, ty);
      } else if (t === T.MARSH) {
        if (r < 0.3) place('reeds', tx, ty);
        else if (r < 0.34) place('bush', tx, ty);
      } else if (t === T.SAND) {
        if (r < 0.04) place('sticks', tx, ty);
        else if (r < 0.07) place('pebbles', tx, ty);
        else if (r < 0.08) place('flintshard', tx, ty);
      }
    }
  }

  // Spawn on open grass nearest the island's heart, and clear a little room around it.
  let spawn = { x: (MAP_W / 2) * TILE, y: (MAP_H / 2) * TILE };
  let best = Infinity;
  for (let ty = 0; ty < MAP_H; ty += 1) {
    for (let tx = 0; tx < MAP_W; tx += 1) {
      if (tiles[ty * MAP_W + tx] !== T.GRASS) continue;
      const d = (tx - MAP_W / 2) ** 2 + (ty - MAP_H / 2) ** 2;
      if (d < best) {
        best = d;
        spawn = { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
      }
    }
  }
  const kept = resources.filter((r) => (r.x - spawn.x) ** 2 + (r.y - spawn.y) ** 2 > 40 * 40);
  // Every island seeds a little flint and stone within a short walk of the start.
  const starters = ['flintshard', 'flintshard', 'flintshard', 'pebbles', 'pebbles', 'sticks'];
  for (let i = 0, tries = 0; i < starters.length && tries < 200; tries += 1) {
    const a = rng() * Math.PI * 2;
    const d = 3 + rng() * 5;
    const tx = Math.floor(spawn.x / TILE + Math.cos(a) * d);
    const ty = Math.floor(spawn.y / TILE + Math.sin(a) * d);
    const t = tiles[ty * MAP_W + tx];
    if (t !== T.GRASS && t !== T.SAND && t !== T.FOREST) continue;
    const before = resources.length;
    place(starters[i], tx, ty);
    kept.push(resources[before]);
    i += 1;
  }
  // And at least a few flint seams on the island for the pick to open.
  if (!kept.some((r) => r.kind === 'flintrock')) kept.filter((r) => r.kind === 'rock').slice(0, 6).forEach((r) => (r.kind = 'flintrock'));
  return { tiles, shade, resources: kept, spawn };
}

/** The tile type under a world position (deep water off the map). */
export function tileAt(tiles, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return T.DEEP;
  return tiles[ty * MAP_W + tx];
}
