// The screenshot scenes behind ?shot=night|day|dusk|storm. Each sets up a moment a real run reaches
// (a camp with a fire, tools in the satchel, the hour and the sky) and then plays the game's own
// rules forward for a few seconds under a simple scripted hand, so what is drawn is the game itself.
import { DAY_LENGTH, STEP, TORCH_LIFE } from './config.js';
import { idleCommand } from './core/game.js';
import { makeCreature } from './entities/creatures.js';
import { makeStructure, snapToTile } from './world/structures.js';
import { RECIPES } from './systems/items.js';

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
  const camp = { x: p.x, y: p.y };
  clearCamp(game, camp.x, camp.y, 120);
  game.creatures = game.creatures.filter((c) => (c.x - p.x) ** 2 + (c.y - p.y) ** 2 > 700 * 700);
  game.stats = { gathered: 46, crafted: 7, built: 9, slain: 5, nights: 2 };
  game.clock.day = 3;

  if (name === 'day') {
    game.clock.time = DAY_LENGTH * 0.3;
    game.weather.force('clear');
    give(game, [['axe', 1], ['wood', 14], ['stone', 9], ['fiber', 6], ['flint', 3], ['berries', 5], ['pick', 1], ['campfire', 1]]);
    select(game, 'axe');
    game.structures.push(makeStructure('shelter', camp.x - 90, camp.y + 30));
    p.hunger = 64;
    p.warmth = 88;
    p.health = 78;
    // Walk to an oak standing clear in the meadow and chop it while a boar charges in.
    const tree = loneTree(game);
    if (tree) {
      clearCamp(game, tree.x - 60, tree.y + 10, 40);
      p.x = tree.x - 34;
      p.y = tree.y + 6;
    }
    const boar = makeCreature('boar', p.x + 230, p.y + 110, game.rng);
    boar.aggro = 10;
    game.creatures.push(boar);
    game.creatures.push(makeCreature('hare', p.x - 160, p.y - 90, game.rng));
    // Freeze a few frames after the oak gives up its wood, the pickup still rising.
    const woodBefore = game.inventory.count('wood');
    let after = -1;
    play(game, renderer, 3, () => {
      if (after < 0 && game.inventory.count('wood') > woodBefore) after = 0;
      if (after >= 0) after += 1;
      return { mx: tree ? tree.x : p.x + 30, my: tree ? tree.y - 10 : p.y, primary: after < 0 };
    }, () => after >= 14);
    return { ui: { staged: true, craftOpen: true, mouse: null, caption: 'Chop wood · craft tools, fire and walls' } };
  }

  if (name === 'dusk') {
    game.clock.time = DAY_LENGTH * 0.585;
    game.weather.force('drizzle');
    give(game, [['wall', 5], ['torch', 1], ['spear', 1], ['wood', 11], ['cooked', 3], ['fiber', 4], ['axe', 1], ['stone', 6]]);
    select(game, 'wall');
    const base = snapToTile(camp.x, camp.y);
    game.structures.push(makeStructure('campfire', base.x, base.y));
    game.structures.push(makeStructure('shelter', base.x - 64, base.y - 64));
    // A palisade going up along the south side; the next post is about to be set.
    for (let i = -2; i <= 3; i += 1) game.structures.push(makeStructure('wall', base.x + i * 32, base.y + 64));
    game.structures.push(makeStructure('spikes', base.x - 96, base.y + 32));
    const boar = makeCreature('boar', base.x + 260, base.y - 60, game.rng);
    game.creatures.push(boar);
    p.x = base.x + 90;
    p.y = base.y + 26;
    p.hunger = 52;
    p.warmth = 61;
    p.health = 70;
    // Set the next post with a right click, then aim at the gap after it, the ghost ready.
    let frame = 0;
    play(game, renderer, 1.1, () => {
      frame += 1;
      const placing = frame === 30;
      const next = frame > 30 ? 5 : 4;
      return { mx: base.x + next * 32, my: base.y + 64, secondary: placing };
    });
    return { ui: { staged: true, craftOpen: false, mouse: null, caption: 'Dusk · build the palisade before nightfall' } };
  }

  if (name === 'storm') {
    game.clock.time = DAY_LENGTH * 0.86;
    game.weather.force('squall');
    give(game, [['torch', 1], ['spear', 1], ['ember', 3], ['wood', 7], ['meat', 2], ['stone', 4], ['lantern', 1], ['pick', 1]]);
    select(game, 'torch');
    game.inventory.slots[game.inventory.selected].life = TORCH_LIFE * 0.6;
    game.structures.push(makeStructure('lantern', camp.x - 80, camp.y - 20));
    p.x = camp.x + 30;
    p.y = camp.y + 20;
    p.hunger = 40;
    p.warmth = 34;
    p.health = 58;
    for (const [dx, dy] of [[160, -30], [40, 160], [150, 110]]) {
      const c = makeCreature('stalker', p.x + dx, p.y + dy, game.rng);
      game.creatures.push(c);
    }
    play(game, renderer, 2.2, (t) => ({ mx: p.x + 120, my: p.y + 60, ax: t < 1 ? -0.4 : 0, ay: t < 1 ? -0.3 : 0 }));
    game.weather.flash = 0.35;
    return { ui: { staged: true, craftOpen: false, mouse: null, caption: 'Squall · torchlight holds the gloam at bay' } };
  }

  // The cover: night three at a walled camp, the fire high, the gloam closing in.
  game.clock.time = DAY_LENGTH * 0.74;
  game.weather.force('clear');
  give(game, [['spear', 1], ['torch', 1], ['axe', 1], ['wood', 12], ['cooked', 4], ['stone', 7], ['ember', 2], ['fiber', 5]]);
  select(game, 'spear');
  const fire = makeStructure('campfire', camp.x, camp.y);
  fire.fuel = 38;
  game.structures.push(fire);
  game.structures.push(makeStructure('shelter', camp.x - 70, camp.y - 46));
  // A palisade arc on the camp's east side, with a gap the spikes guard.
  for (const [tx, ty] of [[2, -3], [3, -2], [3, -1], [3, 1], [3, 2], [2, 3]]) game.structures.push(makeStructure('wall', camp.x + tx * 32, camp.y + ty * 32));
  game.structures.push(makeStructure('spikes', camp.x + 96, camp.y));
  game.structures.push(makeStructure('spikes', camp.x - 96, camp.y + 64));
  // The fire is burning low; the castaway holds the gap in the palisade with a spear.
  p.x = camp.x + 132;
  p.y = camp.y + 4;
  p.hunger = 58;
  p.warmth = 74;
  p.health = 72;
  const pack = [[300, 10], [470, 170], [440, -170], [120, 260]];
  const stalkers = pack.map(([dx, dy]) => makeCreature('stalker', camp.x + dx, camp.y + dy, game.rng));
  game.creatures.push(...stalkers);
  const lunger = stalkers[0];
  // Play until the spear lands, then let the blow's sparks fly for a few frames.
  let landed = -1;
  let frame = 0;
  play(game, renderer, 4, () => {
    frame += 1;
    if (landed < 0 && lunger.hp < lunger.maxHp && lunger.alive) landed = frame;
    const near = (lunger.x - p.x) ** 2 + (lunger.y - p.y) ** 2 < 80 * 80;
    return { mx: lunger.x, my: lunger.y, primary: near && landed < 0 };
  }, () => landed > 0 && frame - landed >= 5);
  void RECIPES;
  return { ui: { staged: true, craftOpen: false, mouse: null, caption: 'Night 3 · hold the palisade until dawn' } };
}
