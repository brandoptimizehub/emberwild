// The screenshot scenes behind ?shot=night|day|dusk|storm. Each sets up a moment a real run reaches
// (a camp with a fire, tools in the satchel, the hour and the sky) and then plays the game's own
// rules forward for a few seconds under a simple scripted hand, so what is drawn is the game itself.
import { DAY_LENGTH, STEP } from './config.js';
import { idleCommand } from './core/game.js';
import { makeCreature } from './entities/creatures.js';
import { makeStructure, snapToTile } from './world/structures.js';

/** Fell the trees and clear the stones around a camp, as the castaway would have. */
function clearCamp(game, x, y, radius) {
  for (const r of game.resourcesNear(x, y, radius + 32)) {
    if ((r.x - x) ** 2 + (r.y - y) ** 2 > radius * radius) continue;
    r.alive = false;
    r.regrowAt = Infinity;
  }
}

function give(game, items) {
  game.inventory.slots.fill(null);
  for (const [id, n] of items) game.inventory.add(id, n);
}

function select(game, id) {
  const i = game.inventory.slots.findIndex((s) => s && s.id === id);
  if (i >= 0) game.inventory.selected = i;
}

/** Run the rules for `seconds`, the hand given by `steer(t)` returning a partial command. */
function play(game, renderer, seconds, steer, until = () => false) {
  // A day-three castaway has long since met the first goals: resume the tracker there quietly.
  game.objectives.restore(game, 4);
  game.effects.toasts.length = 0;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps && !until(); i += 1) {
    const cmd = { ...idleCommand(), mx: game.player.x + 40, my: game.player.y, ...steer(i * STEP) };
    game.step(STEP, cmd);
    renderer.updateCamera(STEP, cmd.mx, cmd.my, i === 0);
    game.effects.sounds.length = 0;
  }
}

function nearest(game, kinds) {
  const p = game.player;
  let best = null;
  let bd = Infinity;
  for (const r of game.resourcesNear(p.x, p.y, 400)) {
    if (!r.alive || !kinds.includes(r.kind)) continue;
    const d = (r.x - p.x) ** 2 + (r.y - p.y) ** 2;
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return best;
}

/** An oak with open meadow around it, near the camp, so the castaway chopping it stays in view. */
function loneTree(game) {
  const p = game.player;
  let best = null;
  let bestScore = Infinity;
  for (const r of game.resourcesNear(p.x, p.y, 520)) {
    if (!r.alive || r.kind !== 'tree') continue;
    let crowd = 0;
    for (const o of game.resourcesNear(r.x, r.y, 90)) if (o !== r && o.alive && game.isSolid(o) && (o.x - r.x) ** 2 + (o.y - r.y) ** 2 < 90 * 90) crowd += 1;
    const score = crowd * 1000 + Math.hypot(r.x - p.x, r.y - p.y);
    if (score < bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best;
}

/** Stage scene `name` on `game`; returns what the renderer needs to draw it. */
export function stageShot(name, game, renderer) {
  const p = game.player;
  game.effects.bannerText = null;
  const base = snapToTile(p.x, p.y);
  clearCamp(game, base.x + 60, base.y, 170);
  game.creatures = game.creatures.filter((c) => (c.x - p.x) ** 2 + (c.y - p.y) ** 2 > 800 * 800);
  game.stats = { gathered: 46, crafted: 7, built: 9, slain: 5, nights: 2 };
  game.clock.day = 3;
  const scene = SCENES[name] || SCENES.night;
  return scene(game, renderer, base);
}

/** Hold the camera still on a framed point after the action, so the shot is composed, not chased. */
function frame(renderer, x, y, zoom) {
  renderer.zoom = zoom * Math.min(renderer.width / 1280, renderer.height / 720);
  renderer.cam.x = x;
  renderer.cam.y = y;
}

/** The camp every evening scene shares: an L of palisade with one opening, a lean-to, a fire. */
function buildCamp(game, base, { fuel = 90, lantern = false } = {}) {
  const at = (tx, ty) => ({ x: base.x + tx * 32, y: base.y + ty * 32 });
  for (let ty = -3; ty <= 3; ty += 1) if (ty !== 0) game.structures.push(makeStructure('wall', at(3, ty).x, at(3, ty).y));
  for (let tx = -2; tx <= 2; tx += 1) game.structures.push(makeStructure('wall', at(tx, -3).x, at(tx, -3).y));
  game.structures.push(makeStructure('shelter', at(-1, -1).x, at(-1, -1).y));
  const fire = makeStructure('campfire', at(-2, 1).x, at(-2, 1).y);
  fire.fuel = fuel;
  game.structures.push(fire);
  if (lantern) game.structures.push(makeStructure('lantern', at(0, -2).x, at(0, -2).y));
  game.structures.push(makeStructure('spikes', at(4, 2).x, at(4, 2).y));
  return { fire, opening: at(3, 0) };
}

const SCENES = {
  /** The cover: night three, the castaway holds the opening in the palisade with a spear. */
  night(game, renderer, base) {
    const p = game.player;
    game.clock.time = DAY_LENGTH * 0.74;
    game.weather.force('drizzle');
    give(game, [['spear', 1], ['torch', 1], ['axe', 1], ['wood', 12], ['cooked', 4], ['stone', 7], ['ember', 2], ['fiber', 5]]);
    select(game, 'spear');
    const { opening } = buildCamp(game, base, { fuel: 100, lantern: true });
    p.x = opening.x + 6;
    p.y = opening.y;
    p.hunger = 58;
    p.warmth = 74;
    p.health = 66;
    const pack = [[230, 6], [300, -120], [320, 120]].map(([dx, dy]) => makeCreature('stalker', opening.x + dx, opening.y + dy, game.rng));
    game.creatures.push(...pack);
    const lunger = pack[0];
    let landed = -1;
    let t = 0;
    play(game, renderer, 4, () => {
      t += 1;
      if (landed < 0 && lunger.hp < lunger.maxHp && lunger.alive) landed = t;
      const near = (lunger.x - p.x) ** 2 + (lunger.y - p.y) ** 2 < 82 * 82;
      return { mx: lunger.x, my: lunger.y, primary: near && landed < 0 };
    }, () => landed > 0 && t - landed >= 4);
    frame(renderer, opening.x + 40, opening.y - 6, 2.35);
    return { ui: { staged: true, craftOpen: false, mouse: null, caption: 'Night 3 · hold the gap until dawn' } };
  },

  /** Day: an oak falls to the axe while a bristleboar charges across the meadow. */
  day(game, renderer) {
    const p = game.player;
    game.clock.time = DAY_LENGTH * 0.3;
    game.weather.force('clear');
    give(game, [['axe', 1], ['wood', 14], ['stone', 9], ['fiber', 6], ['flint', 3], ['berries', 5], ['pick', 1], ['campfire', 1]]);
    select(game, 'axe');
    p.hunger = 64;
    p.warmth = 88;
    p.health = 78;
    const tree = loneTree(game);
    if (tree) {
      clearCamp(game, tree.x - 60, tree.y + 10, 40);
      p.x = tree.x - 34;
      p.y = tree.y + 8;
    }
    const boar = makeCreature('boar', p.x + 220, p.y + 70, game.rng);
    boar.aggro = 10;
    game.creatures.push(boar);
    game.creatures.push(makeCreature('hare', p.x - 120, p.y - 70, game.rng));
    const woodBefore = game.inventory.count('wood');
    let after = -1;
    play(game, renderer, 3, () => {
      if (after < 0 && game.inventory.count('wood') > woodBefore) after = 0;
      if (after >= 0) after += 1;
      return { mx: tree ? tree.x : p.x + 30, my: tree ? tree.y - 10 : p.y, primary: after < 0 };
    }, () => after >= 10);
    frame(renderer, p.x + 70, p.y - 10, 2.2);
    return { ui: { staged: true, craftOpen: true, goals: false, mouse: null, caption: 'Day · gather wood and stone, craft tools' } };
  },

  /** Dusk: a palisade post is set before the dark, spending the wood the day earned. */
  dusk(game, renderer, base) {
    const p = game.player;
    game.clock.time = DAY_LENGTH * 0.585;
    game.weather.force('clear');
    give(game, [['wall', 5], ['torch', 1], ['spear', 1], ['wood', 11], ['cooked', 3], ['fiber', 4], ['axe', 1], ['stone', 6]]);
    select(game, 'wall');
    game.structures.push(makeStructure('campfire', base.x - 64, base.y + 32));
    game.structures.push(makeStructure('shelter', base.x - 32, base.y - 32));
    // The south wall going up, post by post; the castaway sets the next one.
    for (let i = -3; i <= 1; i += 1) game.structures.push(makeStructure('wall', base.x + i * 32, base.y + 64));
    const boar = makeCreature('boar', base.x + 250, base.y - 40, game.rng);
    game.creatures.push(boar);
    p.x = base.x + 70;
    p.y = base.y + 24;
    p.hunger = 52;
    p.warmth = 61;
    p.health = 70;
    let t = 0;
    play(game, renderer, 0.9, () => {
      t += 1;
      return { mx: base.x + (t > 20 ? 3 : 2) * 32, my: base.y + 64, secondary: t === 20 };
    });
    frame(renderer, base.x + 30, base.y + 20, 2.2);
    return { ui: { staged: true, craftOpen: false, mouse: null, caption: 'Dusk · spend wood on walls before dark' } };
  },

  /** The squall: the fire is failing in the rain and the castaway feeds it wood; the gloam waits. */
  storm(game, renderer, base) {
    const p = game.player;
    game.clock.time = DAY_LENGTH * 0.86;
    game.weather.force('squall');
    give(game, [['torch', 1], ['spear', 1], ['ember', 3], ['wood', 7], ['meat', 2], ['stone', 4], ['lantern', 1], ['pick', 1]]);
    select(game, 'spear');
    const { fire } = buildCamp(game, base, { fuel: 14, lantern: true });
    p.x = fire.x + 30;
    p.y = fire.y + 8;
    p.hunger = 40;
    p.warmth = 28;
    p.health = 58;
    for (const [dx, dy] of [[230, 40], [200, 190], [-60, 230]]) game.creatures.push(makeCreature('stalker', fire.x + dx, fire.y + dy, game.rng));
    let t = 0;
    play(game, renderer, 1.6, () => {
      t += 1;
      return { mx: fire.x, my: fire.y, interact: t === 70 };
    });
    game.weather.flash = 0.25;
    frame(renderer, fire.x + 70, fire.y + 20, 2.2);
    return { ui: { staged: true, craftOpen: false, mouse: null, caption: 'Squall · feed the fire or freeze' } };
  },
};
