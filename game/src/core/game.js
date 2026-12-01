// The whole simulation of one run on the island. It knows nothing of the DOM: each step takes a
// plain command (where the castaway walks and aims, what they press) so the same rules drive play,
// the title screen's drifting camera and the scripted screenshot scenes.
import { CREATURES, LIGHT, MAP_H, MAP_W, PLAYER, TILE, TORCH_LIFE, FIRE_FUEL_MAX } from '../config.js';
import { dist2, makeRng } from './random.js';
import { Player } from '../entities/player.js';
import { makeCreature, updateCreature } from '../entities/creatures.js';
import { generateIsland, RESOURCE, SPEED, T, tileAt } from '../world/terrain.js';
import { DayClock } from '../world/daynight.js';
import { Weather } from '../world/weather.js';
import { STRUCTURE, makeStructure, snapToTile, structureLight, updateStructure } from '../world/structures.js';
import { Inventory } from '../systems/inventory.js';
import { ITEMS, RECIPES, canAfford } from '../systems/items.js';
import { tickSurvival } from '../systems/survival.js';
import { Effects } from './effects.js';
import { Objectives } from '../systems/objectives.js';

const BUCKET = 4 * TILE;
const BUCKETS_X = Math.ceil(MAP_W / 4);
const BUCKETS_Y = Math.ceil(MAP_H / 4);
const PLACE_RANGE = 96;

/** An empty command: stand still, press nothing. */
export function idleCommand() {
  return { ax: 0, ay: 0, mx: 0, my: 0, sprint: false, primary: false, secondary: false, interact: false, drop: false, select: -1, craft: -1 };
}

export class Game {
  constructor(seed = 1) {
    this.reset(seed);
  }

  /** Grow a fresh island and drop the castaway on it. */
  reset(seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    const island = generateIsland(seed);
    this.tiles = island.tiles;
    this.shade = island.shade;
    this.resources = island.resources;
    this.buckets = Array.from({ length: BUCKETS_X * BUCKETS_Y }, () => []);
    for (const r of this.resources) this.buckets[this.bucketOf(r.x, r.y)].push(r);
    this.player = new Player(island.spawn.x, island.spawn.y);
    this.player.aim = 0;
    this.clock = new DayClock(0.1);
    this.weather = new Weather(seed);
    this.inventory = new Inventory();
    this.structures = [];
    this.creatures = [];
    this.effects = new Effects(seed);
    this.lights = [];
    this.time = 0;
    this.warning = null;
    this.ghost = null;
    this.target = null;
    this.stats = { gathered: 0, crafted: 0, built: 0, slain: 0, nights: 0 };
    this.objectives = new Objectives();
    this.spawnTimer = 2;
    this.wildlifeTimer = 0;
    this.over = false;
    this.cause = '';
    for (let i = 0; i < 14; i += 1) this.spawnWildlife(true);
    this.effects.banner('Day 1', 'Gather, build a fire, and live to see the dawn');
  }

  bucketOf(x, y) {
    const bx = Math.max(0, Math.min(BUCKETS_X - 1, Math.floor(x / BUCKET)));
    const by = Math.max(0, Math.min(BUCKETS_Y - 1, Math.floor(y / BUCKET)));
    return by * BUCKETS_X + bx;
  }

  /** Resources whose bucket lies within `r` of (x, y). */
  *resourcesNear(x, y, r) {
    const x0 = Math.max(0, Math.floor((x - r) / BUCKET));
    const x1 = Math.min(BUCKETS_X - 1, Math.floor((x + r) / BUCKET));
    const y0 = Math.max(0, Math.floor((y - r) / BUCKET));
    const y1 = Math.min(BUCKETS_Y - 1, Math.floor((y + r) / BUCKET));
    for (let by = y0; by <= y1; by += 1) for (let bx = x0; bx <= x1; bx += 1) yield* this.buckets[by * BUCKETS_X + bx];
  }

  tile(x, y) {
    return tileAt(this.tiles, x, y);
  }

  /** Ground speed factor at a point; 0 in deep water. */
  speedAt(x, y) {
    return SPEED[this.tile(x, y)];
  }

  canWalk(x, y) {
    const t = this.tile(x, y);
    return t !== T.DEEP && t !== T.SHALLOW;
  }

  /** Whether a resource blocks movement (standing trees and rocks do). */
  isSolid(r) {
    return r.alive && (r.kind === 'tree' || r.kind === 'pine' || r.kind === 'rock' || r.kind === 'flintrock');
  }

  /** Push a moving body out of trees, rocks and solid structures. */
  collide(body) {
    for (const r of this.resourcesNear(body.x, body.y, 48)) {
      if (!this.isSolid(r)) continue;
      pushOut(body, r.x, r.y, RESOURCE[r.kind].radius * 0.8);
    }
    for (const s of this.structures) {
      if (!STRUCTURE[s.kind].solid) continue;
      pushOut(body, s.x, s.y, STRUCTURE[s.kind].radius);
    }
  }

  /** The solid structure a body of radius `r` at (x, y) would hit, or null. */
  blockedBy(x, y, r) {
    for (const s of this.structures) {
      if (!STRUCTURE[s.kind].solid) continue;
      const rr = STRUCTURE[s.kind].radius + r;
      if (dist2(x, y, s.x, s.y) < rr * rr) return s;
    }
    return null;
  }

  /** Is the castaway holding a burning torch? */
  get holdingTorch() {
    const h = this.inventory.held;
    return !!h && h.id === 'torch';
  }

  /** Rebuild this frame's lights: the castaway's own glow, a held torch, fires and lanterns. */
  gatherLights() {
    const p = this.player;
    const lights = [];
    lights.push({ x: p.x, y: p.y, radius: LIGHT.player, color: [255, 220, 170], repels: false, burns: false, warm: false });
    if (this.holdingTorch) {
      const fl = 1 + Math.sin(this.time * 13) * 0.04 + Math.sin(this.time * 29) * 0.03;
      lights.push({ x: p.x + Math.cos(p.aim) * 10, y: p.y - 10, radius: LIGHT.torch * fl, color: [255, 170, 80], repels: true, burns: false, warm: false });
    }
    for (const s of this.structures) {
      const l = structureLight(s, this.time);
      if (l) lights.push(l);
    }
    for (const c of this.creatures) {
      if (c.kind === 'stalker') lights.push({ x: c.x, y: c.y, radius: LIGHT.ember, color: [120, 240, 255], repels: false, burns: false, warm: false, faint: true });
    }
    this.lights = lights;
  }

  /** Advance the island by `dt` seconds under command `cmd`. */
  step(dt, cmd) {
    if (this.over) {
      this.effects.update(dt);
      return;
    }
    this.time += dt;
    const p = this.player;
    const fx = this.effects;

    const phase = this.clock.tick(dt);
    if (phase === 'dusk') fx.banner('Dusk', 'The light is failing. Tend your fire'), fx.sound('dusk');
    if (phase === 'night') fx.banner(`Night ${this.clock.day}`, 'The gloam stirs. Stay in the light'), (this.spawnTimer = 3);
    if (phase === 'dawn') {
      this.stats.nights += 1;
      fx.banner(`Day ${this.clock.day}`, 'You survived the night'), fx.sound('dawn');
    }
    if (this.weather.tick(dt) === 'thunder') fx.sound('thunder'), fx.shake(5);

    // Hotbar choice and crafting from the panel.
    if (cmd.select >= 0 && cmd.select < this.inventory.slots.length) this.inventory.selected = cmd.select;
    if (cmd.craft >= 0) this.craft(RECIPES[cmd.craft]);

    // Movement and aim.
    p.tickTimers(dt);
    p.aim = Math.atan2(cmd.my - p.y, cmd.mx - p.x);
    const stepped = p.move(dt, cmd.ax, cmd.ay, cmd.sprint, (x, y) => this.speedAt(x, y), (b) => this.collide(b));
    if (stepped) {
      const t = this.tile(p.x, p.y);
      fx.sound('step', p.x, p.y, 0.35);
      if (t === T.SAND || t === T.MARSH) fx.dust(p.x, p.y + 8, t === T.MARSH ? '#5e7a5a' : '#d8c89a');
    }

    this.gatherLights();
    this.updateTarget(cmd);
    if (cmd.primary && p.swingCooldown <= 0) this.swing();
    if (cmd.secondary) this.useHeld();
    if (cmd.drop) this.discardHeld();
    if (cmd.interact) this.interact();
    this.burnTorch(dt);

    // Structures, wildlife, the dark.
    for (const s of this.structures) {
      if (updateStructure(s, dt, this.weather.rain) === 'out') fx.toast('A campfire has burned out', '#ff9b5a'), fx.smoke(s.x, s.y, 10);
      if (s.kind === 'campfire' && s.fuel > 0 && this.rng() < dt * 9) fx.ember(s.x, s.y - 8);
    }
    this.updateCreatures(dt);
    this.spawn(dt);
    this.regrow();

    // The body.
    const fireNear = this.lights.some((l) => l.warm && dist2(p.x, p.y, l.x, l.y) < (l.radius * 0.55) ** 2);
    p.sheltered = this.structures.some((s) => s.kind === 'shelter' && dist2(p.x, p.y, s.x, s.y) < 26 * 26);
    p.nearFire = fireNear;
    this.warning = tickSurvival(p, dt, { night: this.clock.isNight || this.clock.phase === 'dusk', rain: this.weather.rain, nearFire: fireNear, sheltered: p.sheltered, torch: this.holdingTorch });
    const goal = this.objectives.update(this);
    if (goal) fx.toast(goal, '#ffd86b'), fx.sound('dawn', p.x, p.y, 0.5);
    if (p.dead && !this.over) this.die(this.warning === 'freezing' ? 'the cold' : this.warning === 'starving' ? 'hunger' : this.cause || 'the gloam');
    fx.update(dt);
  }

  /** Pick what the castaway would strike or place on: the ghost of a buildable, or the thing under the cursor. */
  updateTarget(cmd) {
    const p = this.player;
    const held = this.inventory.held;
    this.ghost = null;
    if (held && ITEMS[held.id].kind === 'build') {
      const at = snapToTile(cmd.mx, cmd.my);
      const ok = this.canPlace(held.id, at.x, at.y);
      this.ghost = { kind: held.id, x: at.x, y: at.y, ok };
    }
    this.target = null;
    const reach = this.reach() + 6;
    let best = Infinity;
    for (const c of this.creatures) {
      const d = dist2(cmd.mx, cmd.my, c.x, c.y);
      if (d < (c.radius + 16) ** 2 && dist2(p.x, p.y, c.x, c.y) < (reach + c.radius) ** 2 && d < best) {
        best = d;
        this.target = { type: 'creature', ref: c };
      }
    }
    if (this.target) return;
    for (const r of this.resourcesNear(cmd.mx, cmd.my, 40)) {
      if (!r.alive) continue;
      const d = dist2(cmd.mx, cmd.my, r.x, r.y);
      const rr = RESOURCE[r.kind].radius + 12;
      if (d < rr * rr && dist2(p.x, p.y, r.x, r.y) < (reach + rr) ** 2 && d < best) {
        best = d;
        this.target = { type: 'resource', ref: r };
      }
    }
  }

  reach() {
    const held = this.inventory.held;
    return (held && ITEMS[held.id].reach) || PLAYER.reach;
  }

  /** Swing the held tool (or bare hands) at whatever is in reach along the aim. */
  swing() {
    const p = this.player;
    const fx = this.effects;
    p.swing = PLAYER.swingTime;
    p.swingCooldown = PLAYER.swingTime + 0.06;
    fx.sound('swing', p.x, p.y, 0.5);
    const held = this.inventory.held;
    const tool = held && ITEMS[held.id].kind === 'tool' ? ITEMS[held.id] : null;
    const reach = this.reach();
    const hx = p.x + Math.cos(p.aim) * reach * 0.6;
    const hy = p.y + Math.sin(p.aim) * reach * 0.6;

    // The highlighted target first, then whatever is in the arc.
    let hit = this.target && this.target.type === 'creature' && this.target.ref.alive ? this.target.ref : null;
    let best = Infinity;
    if (!hit && this.target && this.target.type === 'resource' && this.target.ref.alive) {
      this.harvest(this.target.ref, tool, held);
      return;
    }
    for (const c of hit ? [] : this.creatures) {
      const d = dist2(hx, hy, c.x, c.y);
      if (d < (reach * 0.7 + c.radius) ** 2 && d < best) {
        best = d;
        hit = c;
      }
    }
    if (hit) {
      const dmg = Math.round((tool ? tool.damage : PLAYER.baseDamage) * (0.9 + this.rng() * 0.25));
      hit.hp -= dmg;
      hit.flash = 1;
      const d = Math.hypot(hit.x - p.x, hit.y - p.y) || 1;
      hit.vx += ((hit.x - p.x) / d) * 320;
      hit.vy += ((hit.y - p.y) / d) * 320;
      if (hit.kind === 'boar') hit.aggro = 8;
      fx.hit(hit.x, hit.y, hit.kind === 'stalker' ? '#7cf3ff' : '#c23b3b');
      fx.float(`-${dmg}`, hit.x, hit.y - 18, '#ffe08a', 1.1);
      fx.sound('hit', hit.x, hit.y);
      fx.shake(3);
      if (hit.hp <= 0) this.kill(hit, 'player');
      return;
    }

    // Otherwise the nearest resource in the arc.
    let res = null;
    best = Infinity;
    for (const r of this.resourcesNear(hx, hy, reach)) {
      if (!r.alive) continue;
      const rr = RESOURCE[r.kind].radius;
      const d = dist2(hx, hy, r.x, r.y);
      if (d < (reach * 0.65 + rr) ** 2 && d < best) {
        best = d;
        res = r;
      }
    }
    if (res) this.harvest(res, tool, held);
  }

  /** One blow against a resource: chips fly, and when it gives, its yield goes in the satchel. */
  harvest(r, tool, held) {
    const def = RESOURCE[r.kind];
    const fx = this.effects;
    if (def.needs && !(held && held.id === def.needs)) {
      fx.float('Needs a Stone Pick', r.x, r.y - 26, '#ff8a7a', 1.4);
      fx.sound('error', r.x, r.y);
      fx.sparks(r.x, r.y, '#cfd6dd', 3);
      return;
    }
    const power = def.tool === 'hand' ? 1 : tool ? tool[def.tool] : 1;
    r.hp -= power;
    r.shake = 0.25;
    if (def.tool === 'chop') fx.chips(r.x, r.y - 14, '#c58a4f'), fx.sound('chop', r.x, r.y);
    else if (def.tool === 'mine') fx.sparks(r.x, r.y, r.kind === 'flintrock' ? '#8fb3ff' : '#e5e7eb', 6), fx.sound('mine', r.x, r.y);
    else fx.sound('pickup', r.x, r.y, 0.7);
    if (r.hp > 0) return;
    const amount = def.amount + (tool && def.tool !== 'hand' && tool[def.tool] > 1 ? 1 : 0);
    const left = this.inventory.add(def.drop, amount);
    const got = amount - left;
    if (got > 0) {
      fx.float(`+${got} ${ITEMS[def.drop].name}`, r.x, r.y - 22, '#f5f0d0', 1.3);
      this.stats.gathered += got;
    }
    if (left > 0) fx.toast('Your satchel is full', '#ff9b5a');
    r.alive = false;
    r.hp = def.hp;
    if (def.regrow > 0) r.regrowAt = this.time + def.regrow;
    else if (r.kind === 'tree' || r.kind === 'pine') r.regrowAt = this.time + 240;
    else r.regrowAt = Infinity;
    if (r.kind === 'tree' || r.kind === 'pine') fx.leaves(r.x, r.y - 20), fx.shake(2);
  }

  /** Bushes and reeds grow back; felled trees sprout again from their stumps. */
  regrow() {
    if ((this.time * 60) % 30 > 1) return;
    for (const r of this.resources) if (!r.alive && this.time >= r.regrowAt) r.alive = true;
  }

  /** Right click: eat food, or set down a buildable on the ghost. */
  useHeld() {
    const held = this.inventory.held;
    const p = this.player;
    const fx = this.effects;
    if (!held) return;
    const def = ITEMS[held.id];
    if (def.kind === 'food') {
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + def.hunger);
      if (def.health) p.health = Math.max(1, Math.min(PLAYER.maxHealth, p.health + def.health));
      this.inventory.useHeld();
      fx.float(`+${def.hunger} hunger`, p.x, p.y - 26, '#ffcf6b', 1);
      if (def.health < 0) fx.float('Raw meat sours your gut', p.x, p.y - 42, '#d98a8a', 1.4);
      fx.sound('eat', p.x, p.y);
      return;
    }
    if (def.kind === 'build' && this.ghost) {
      if (!this.ghost.ok) {
        fx.sound('error', p.x, p.y);
        fx.float("Can't build there", this.ghost.x, this.ghost.y - 20, '#ff8a7a', 1);
        return;
      }
      this.structures.push(makeStructure(held.id, this.ghost.x, this.ghost.y));
      this.inventory.useHeld();
      this.stats.built += 1;
      fx.sound(held.id === 'campfire' ? 'ignite' : 'build', this.ghost.x, this.ghost.y);
      fx.dust(this.ghost.x, this.ghost.y + 6, '#bfa77a', 10);
      fx.float(`${def.name} built`, this.ghost.x, this.ghost.y - 24, '#b8f28a', 1.2);
    }
  }

  canPlace(kind, x, y) {
    const p = this.player;
    if (dist2(p.x, p.y, x, y) > PLACE_RANGE * PLACE_RANGE) return false;
    if (!this.canWalk(x, y)) return false;
    for (const s of this.structures) if (dist2(s.x, s.y, x, y) < 20 * 20) return false;
    for (const r of this.resourcesNear(x, y, 32)) if (r.alive && this.isSolid(r) && dist2(r.x, r.y, x, y) < 22 * 22) return false;
    if (STRUCTURE[kind].solid && dist2(p.x, p.y, x, y) < (STRUCTURE[kind].radius + p.radius) ** 2) return false;
    return true;
  }

  /** E: at a fire, cook raw meat or feed it wood. */
  interact() {
    const p = this.player;
    const fx = this.effects;
    const fire = this.nearestFire();
    if (!fire) {
      fx.float('Nothing to tend here', p.x, p.y - 26, '#cfc6b0', 0.9);
      return;
    }
    const low = fire.fuel < FIRE_FUEL_MAX * 0.3 && this.inventory.count('wood') > 0;
    if (!low && fire.fuel > 0 && this.inventory.count('meat') > 0 && this.inventory.hasRoom('cooked')) {
      this.inventory.take('meat', 1);
      this.inventory.add('cooked', 1);
      fx.float('+1 Roast', fire.x, fire.y - 30, '#ffcf6b', 1.1);
      fx.smoke(fire.x, fire.y - 10, 5);
      fx.sound('craft', fire.x, fire.y);
      return;
    }
    if (fire.fuel > FIRE_FUEL_MAX - 10) {
      fx.float('The fire burns high', fire.x, fire.y - 30, '#ffcf8a', 1);
      return;
    }
    if (this.inventory.take('wood', 1)) {
      const was = fire.fuel;
      fire.fuel = Math.min(FIRE_FUEL_MAX, fire.fuel + 30);
      fx.float(was <= 0 ? 'Rekindled' : '+30 Fuel', fire.x - 18, fire.y - 34, '#ffb347', 1.4);
      fx.float('-1 Driftwood', p.x + 22, p.y - 52, '#e8c79a', 1.4);
      fx.sound('ignite', fire.x, fire.y);
      for (let i = 0; i < 6; i += 1) fx.ember(fire.x, fire.y - 6);
    } else fx.float('Needs Driftwood', fire.x, fire.y - 30, '#ff8a7a', 1);
  }

  /** The campfire closest to the castaway within tending reach, or null. */
  nearestFire(range = 70) {
    const p = this.player;
    let best = null;
    let bd = range * range;
    for (const s of this.structures) {
      if (s.kind !== 'campfire') continue;
      const d = dist2(p.x, p.y, s.x, s.y);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  /** Q: drop the held stack on the ground (it is lost to the island). */
  discardHeld() {
    const h = this.inventory.held;
    if (!h) return;
    this.inventory.slots[this.inventory.selected] = null;
    this.effects.toast(`Dropped ${ITEMS[h.id].name}`, '#cfc6b0');
    this.effects.dust(this.player.x, this.player.y + 8, '#bfa77a', 5);
  }

  /** Spend a recipe's cost for its output. */
  craft(recipe) {
    const fx = this.effects;
    const p = this.player;
    if (!recipe) return false;
    if (!canAfford(this.inventory, recipe)) {
      fx.sound('error', p.x, p.y);
      fx.toast(`Not enough for ${ITEMS[recipe.out].name}`, '#ff8a7a');
      return false;
    }
    const before = this.inventory.slots.map((s) => (s ? { ...s } : null));
    for (const [id, n] of Object.entries(recipe.cost)) this.inventory.take(id, n);
    if (this.inventory.add(recipe.out, recipe.count) > 0) {
      this.inventory.slots = before;
      fx.toast('Your satchel is full. Q drops what you hold', '#ff9b5a');
      return false;
    }
    if (recipe.out === 'torch') this.inventory.slots.forEach((s) => s && s.id === 'torch' && s.life === undefined && (s.life = TORCH_LIFE));
    this.stats.crafted += 1;
    fx.toast(`Crafted ${ITEMS[recipe.out].name}`, '#b8f28a');
    fx.sound('craft', p.x, p.y);
    return true;
  }

  /** A torch in hand burns down, faster in rain, and gutters out. */
  burnTorch(dt) {
    const h = this.inventory.held;
    if (!h || h.id !== 'torch') return;
    if (h.life === undefined) h.life = TORCH_LIFE;
    h.life -= dt * (1 + this.weather.rain * 1.2);
    if (this.rng() < dt * 14) this.effects.ember(this.player.x + Math.cos(this.player.aim) * 12, this.player.y - 16);
    if (h.life <= 0) {
      this.inventory.slots[this.inventory.selected] = null;
      this.effects.toast('Your torch guttered out', '#ff9b5a');
      this.effects.smoke(this.player.x, this.player.y - 14, 4);
    }
  }

  updateCreatures(dt) {
    const ctx = {
      player: this.player,
      lights: this.lights,
      rng: this.rng,
      night: this.clock.isNight,
      canWalk: (x, y) => this.canWalk(x, y),
      blockedBy: (x, y, r) => this.blockedBy(x, y, r),
      hitPlayer: (dmg, c) => this.hitPlayer(dmg, c),
      hitStructure: (s, dmg, c) => this.hitStructure(s, dmg, c),
      kill: (c, how) => this.kill(c, how),
    };
    for (const c of this.creatures) {
      if (!c.alive) continue;
      updateCreature(c, dt, ctx);
      if (!c.alive) continue;
      this.collide(c);
      // Spike traps bite whatever crosses them.
      if (c.kind !== 'hare' && c.spikeCooldown <= 0) {
        const trap = this.structures.find((s) => s.kind === 'spikes' && dist2(s.x, s.y, c.x, c.y) < (14 + c.radius) ** 2);
        if (trap) {
          c.hp -= 12;
          c.flash = 1;
          c.spikeCooldown = 0.8;
          trap.hp -= 6;
          trap.flash = 1;
          this.effects.hit(c.x, c.y, c.kind === 'stalker' ? '#7cf3ff' : '#c23b3b');
          this.effects.float('-12', c.x, c.y - 16, '#ffe08a', 1);
          if (c.hp <= 0) this.kill(c, 'spikes');
          if (trap.hp <= 0) this.breakStructure(trap);
        }
      }
      if (c.kind === 'stalker' && c.fading > 0 && this.rng() < 0.4) this.effects.wisp(c.x, c.y);
    }
    this.creatures = this.creatures.filter((c) => c.alive);
  }

  hitPlayer(dmg, c) {
    const p = this.player;
    if (!p.damage(dmg, c.x, c.y)) return false;
    this.cause = c.kind === 'stalker' ? 'a gloamstalker' : 'a bristleboar';
    this.effects.hit(p.x, p.y, '#ff4d4d');
    this.effects.float(`-${dmg}`, p.x, p.y - 22, '#ff6b6b', 1.2);
    this.effects.shake(7);
    this.effects.sound('hurt', p.x, p.y);
    this.effects.hurtFlash = 1;
    return true;
  }

  hitStructure(s, dmg, c) {
    s.hp -= dmg;
    s.flash = 1;
    this.effects.chips(s.x, s.y - 8, '#8b5e34');
    this.effects.sound(c.kind === 'stalker' ? 'wisp' : 'chop', s.x, s.y, 0.6);
    if (s.hp <= 0) this.breakStructure(s);
  }

  breakStructure(s) {
    s.alive = false;
    this.structures = this.structures.filter((x) => x !== s);
    this.effects.chips(s.x, s.y, '#8b5e34');
    this.effects.dust(s.x, s.y, '#6b5a44', 12);
    this.effects.toast(`Your ${ITEMS[s.kind].name} was destroyed`, '#ff8a7a');
  }

  /** A creature dies: its drops go in the satchel (or are lost if it is full). */
  kill(c, how) {
    if (!c.alive) return;
    c.alive = false;
    const fx = this.effects;
    this.stats.slain += 1;
    if (c.kind === 'stalker') {
      fx.wispBurst(c.x, c.y);
      fx.sound('wisp', c.x, c.y);
    } else {
      fx.hit(c.x, c.y, '#8a2b2b', 14);
      fx.sound('death', c.x, c.y, 0.7);
    }
    for (const [id, n] of Object.entries(CREATURES[c.kind].drops)) {
      const left = this.inventory.add(id, n);
      if (n - left > 0) fx.float(`+${n - left} ${ITEMS[id].name}`, c.x, c.y - 30, ITEMS[id].color === '#7cf3ff' ? '#9ff6ff' : '#f5f0d0', 1.4);
    }
    if (how === 'fire') fx.float('Burned away', c.x, c.y - 46, '#ffb347', 1);
  }

  /** Wildlife by day; gloamstalkers out of the dark at night, more each night. */
  spawn(dt) {
    this.wildlifeTimer -= dt;
    if (this.wildlifeTimer <= 0) {
      this.wildlifeTimer = 6;
      if (this.creatures.filter((c) => c.kind !== 'stalker').length < 16) this.spawnWildlife(false);
    }
    if (!this.clock.isNight) return;
    this.spawnTimer -= dt;
    const stalkers = this.creatures.filter((c) => c.kind === 'stalker').length;
    const cap = Math.min(2 + this.clock.day * 2, 14);
    if (this.spawnTimer <= 0 && stalkers < cap) {
      this.spawnTimer = Math.max(2.5, 9 - this.clock.day);
      this.spawnStalker();
    }
  }

  /** A gloamstalker rises somewhere dark, out of sight. */
  spawnStalker(distance = 0) {
    const p = this.player;
    for (let tries = 0; tries < 20; tries += 1) {
      const a = this.rng() * Math.PI * 2;
      const d = distance || 480 + this.rng() * 220;
      const x = p.x + Math.cos(a) * d;
      const y = p.y + Math.sin(a) * d;
      if (!this.canWalk(x, y)) continue;
      if (this.lights.some((l) => l.repels && dist2(x, y, l.x, l.y) < l.radius * l.radius)) continue;
      const c = makeCreature('stalker', x, y, this.rng);
      this.creatures.push(c);
      return c;
    }
    return null;
  }

  spawnWildlife(anywhere) {
    const p = this.player;
    for (let tries = 0; tries < 30; tries += 1) {
      const x = anywhere ? this.rng() * MAP_W * TILE : p.x + (this.rng() - 0.5) * 1600;
      const y = anywhere ? this.rng() * MAP_H * TILE : p.y + (this.rng() - 0.5) * 1600;
      const t = this.tile(x, y);
      if (t !== T.GRASS && t !== T.FOREST) continue;
      if (dist2(x, y, p.x, p.y) < 380 * 380) continue;
      const kind = this.rng() < 0.55 ? 'hare' : 'boar';
      this.creatures.push(makeCreature(kind, x, y, this.rng));
      return;
    }
  }

  die(cause) {
    this.over = true;
    this.cause = cause;
    this.effects.sound('death', this.player.x, this.player.y);
    this.effects.shake(10);
  }

  /** The nearest hostile on the prowl, for the camera to lean toward. */
  nearestThreat(range = 620) {
    let best = null;
    let bestD = range * range;
    for (const c of this.creatures) {
      if (c.kind === 'hare' || (c.kind === 'boar' && c.state !== 'charge')) continue;
      const d = dist2(c.x, c.y, this.player.x, this.player.y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }
}

/** Shove `body` out of a circle of radius `r` at (x, y). */
function pushOut(body, x, y, r) {
  const dx = body.x - x;
  const dy = body.y - y;
  const rr = r + body.radius;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return;
  const d = Math.sqrt(d2);
  body.x = x + (dx / d) * rr;
  body.y = y + (dy / d) * rr;
}
