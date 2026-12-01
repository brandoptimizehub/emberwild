// The island's wildlife and the things that come with the dark:
// - hares: skittish, flee on sight, a little meat;
// - bristleboars: graze by day, charge when crowded or struck, rich meat and hide;
// - gloamstalkers: rise only at night, hunt the castaway, shy from torchlight, burn in firelight,
//   batter palisades in their way and melt into embers at dawn.
import { CREATURES } from '../config.js';
import { dist2 } from '../core/random.js';

let nextId = 1;

/** A new creature of `kind` at (x, y). */
export function makeCreature(kind, x, y, rng) {
  const def = CREATURES[kind];
  return {
    id: nextId++,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: def.hp,
    maxHp: def.hp,
    radius: def.radius,
    heading: rng() * Math.PI * 2,
    wander: 0,
    state: 'idle',
    aggro: 0,
    attack: 0,
    flash: 0,
    burn: 0,
    spikeCooldown: 0,
    anim: rng() * 10,
    fading: 0,
    alive: true,
    lunge: 0,
  };
}

/** Distance to the nearest light that repels the dark, and whether it burns (fire) or only scares (torch). */
function nearestLight(lights, x, y) {
  let best = null;
  let bestRatio = Infinity;
  for (const l of lights) {
    if (!l.repels) continue;
    const d = Math.sqrt(dist2(x, y, l.x, l.y));
    const ratio = d / l.radius;
    if (ratio < bestRatio) {
      bestRatio = ratio;
      best = { light: l, d, ratio };
    }
  }
  return best;
}

/**
 * Move and think one step. `ctx` gives what a creature needs: the player, the lights, rng,
 * `canWalk(x, y)`, `blockedBy(x, y, r)` (a structure in the way), whether it is night, and `emit`.
 */
export function updateCreature(c, dt, ctx) {
  const def = CREATURES[c.kind];
  const p = ctx.player;
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const dToPlayer = Math.hypot(dx, dy) || 1;
  c.anim += dt * (Math.hypot(c.vx, c.vy) / 40 + 1);
  c.flash = Math.max(0, c.flash - dt * 4);
  c.attack = Math.max(0, c.attack - dt);
  c.spikeCooldown = Math.max(0, c.spikeCooldown - dt);
  c.lunge = Math.max(0, c.lunge - dt);
  let tx = 0;
  let ty = 0;
  let speed = def.speed;

  if (c.kind === 'hare') {
    if (dToPlayer < def.sight && !p.dead) {
      tx = -dx / dToPlayer;
      ty = -dy / dToPlayer;
      c.state = 'flee';
    } else {
      c.state = 'idle';
      speed *= 0.3;
      ({ tx, ty } = wander(c, dt, ctx.rng));
    }
  } else if (c.kind === 'boar') {
    c.aggro = Math.max(0, c.aggro - dt);
    if (ctx.night && c.aggro <= 0) {
      c.state = 'sleep';
      speed = 0;
    } else if ((c.aggro > 0 || dToPlayer < 70) && !p.dead) {
      if (c.aggro <= 0) c.aggro = 6;
      c.state = 'charge';
      tx = dx / dToPlayer;
      ty = dy / dToPlayer;
      speed *= 1.35;
    } else {
      c.state = 'graze';
      speed *= 0.35;
      ({ tx, ty } = wander(c, dt, ctx.rng));
    }
  } else if (c.kind === 'stalker') {
    if (!ctx.night) {
      c.fading += dt;
      if (c.fading > 1.4) c.alive = false;
      return;
    }
    const near = nearestLight(ctx.lights, c.x, c.y);
    c.burn = 0;
    if (near && near.light.burns && near.ratio < 0.75) {
      // Firelight sears it: flee outward and smoulder.
      c.burn = 1;
      c.hp -= 9 * dt;
      const d = near.d || 1;
      tx = (c.x - near.light.x) / d;
      ty = (c.y - near.light.y) / d;
      speed *= 1.3;
      c.state = 'flee';
      if (c.hp <= 0) {
        ctx.kill(c, 'fire');
        return;
      }
    } else if (near && near.ratio < 0.62) {
      // A torch: circle at its rim, waiting for the flame to gutter.
      const d = near.d || 1;
      const ox = (c.x - near.light.x) / d;
      const oy = (c.y - near.light.y) / d;
      tx = ox * 0.8 - oy * 0.9;
      ty = oy * 0.8 + ox * 0.9;
      c.state = 'circle';
    } else if (!p.dead && dToPlayer > def.sight && c.state !== 'hunt') {
      c.state = 'prowl';
      speed *= 0.45;
      ({ tx, ty } = wander(c, dt, ctx.rng));
      tx = tx * 0.6 + (dx / dToPlayer) * 0.4;
      ty = ty * 0.6 + (dy / dToPlayer) * 0.4;
    } else if (!p.dead) {
      c.state = 'hunt';
      tx = dx / dToPlayer;
      ty = dy / dToPlayer;
      // Sidle a little so a pack spreads around its prey.
      const side = Math.sin(c.id * 1.7 + c.anim * 0.3) * 0.5;
      tx += -ty * side;
      ty += tx * side;
      if (dToPlayer < 90 && c.lunge <= 0 && c.attack <= 0) c.lunge = 0.35;
      if (c.lunge > 0) speed *= 1.9;
    }
  }

  const tl = Math.hypot(tx, ty);
  if (tl > 0) {
    tx /= tl;
    ty /= tl;
    c.heading = Math.atan2(ty, tx);
  }
  const k = Math.min(1, dt * 6);
  c.vx += (tx * speed - c.vx) * k;
  c.vy += (ty * speed - c.vy) * k;
  const nx = c.x + c.vx * dt;
  const ny = c.y + c.vy * dt;
  const block = ctx.blockedBy(nx, ny, c.radius);
  if (block) {
    // A palisade in the way: hostile things gnaw at it, others turn aside.
    c.vx *= -0.3;
    c.vy *= -0.3;
    if ((c.kind === 'stalker' || c.state === 'charge') && c.attack <= 0) {
      c.attack = 0.9;
      ctx.hitStructure(block, c.kind === 'stalker' ? 10 : 14, c);
    } else c.heading += Math.PI * 0.6;
  } else {
    if (ctx.canWalk(nx, c.y)) c.x = nx;
    else c.heading += 1.3;
    if (ctx.canWalk(c.x, ny)) c.y = ny;
    else c.heading += 1.3;
  }

  // Bite or gore on contact.
  if (def.damage > 0 && !p.dead && c.attack <= 0 && dToPlayer < c.radius + p.radius + 6) {
    if (c.kind === 'stalker' || c.state === 'charge') {
      if (ctx.hitPlayer(def.damage, c)) {
        c.attack = c.kind === 'stalker' ? 1.1 : 1.4;
        c.lunge = 0;
      }
    }
  }
}

/** A slow random amble, turning now and then. */
function wander(c, dt, rng) {
  c.wander -= dt;
  if (c.wander <= 0) {
    c.wander = 1.5 + rng() * 3;
    c.heading += (rng() - 0.5) * 2.4;
    c.resting = rng() < 0.35;
  }
  if (c.resting) return { tx: 0, ty: 0 };
  return { tx: Math.cos(c.heading), ty: Math.sin(c.heading) };
}
