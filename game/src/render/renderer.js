// Composes a frame: the camera, the ground, y-sorted things, the darkness and its lights, the
// glowing eyes in the dark, weather, threat markers at the screen's edge, and the HUD on top.
import { TILE } from '../config.js';
import { clamp, lerp } from '../core/random.js';
import { TerrainRenderer } from './terrain-render.js';
import { Lighting } from './lighting.js';
import { drawCreature, drawPlayer, drawResource, drawStalkerGlow, drawStructure, drawTorchFlame } from './sprites.js';
import { FONT, drawHud, drawTargetHint } from './hud.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lighting = new Lighting();
    this.terrain = null;
    this.game = null;
    this.cam = { x: 0, y: 0 };
    this.zoom = 1.5;
    this.craftRows = [];
  }

  /** Point the renderer at a (new) game and snap the camera to the castaway. */
  attach(game) {
    this.game = game;
    this.terrain = new TerrainRenderer(game);
    this.cam.x = game.player.x;
    this.cam.y = game.player.y;
  }

  get width() {
    return this.canvas.width;
  }

  get height() {
    return this.canvas.height;
  }

  /** World position to screen pixels. */
  toScreen(x, y) {
    return [(x - this.cam.x) * this.zoom + this.width / 2, (y - this.cam.y) * this.zoom + this.height / 2];
  }

  /** Screen pixels to world position. */
  toWorld(sx, sy) {
    return [(sx - this.width / 2) / this.zoom + this.cam.x, (sy - this.height / 2) / this.zoom + this.cam.y];
  }

  /** Ease the camera toward the castaway, leaning toward the aim and toward the nearest threat. */
  updateCamera(dt, aimX, aimY, snap = false) {
    const g = this.game;
    const p = g.player;
    this.zoom = clamp(Math.min(this.width / 620, this.height / 350), 1, 3.4);
    let tx = p.x + clamp((aimX - p.x) * 0.18, -70, 70);
    let ty = p.y + clamp((aimY - p.y) * 0.18, -50, 50);
    const threat = g.nearestThreat();
    if (threat) {
      tx += clamp((threat.x - p.x) * 0.3, -150, 150);
      ty += clamp((threat.y - p.y) * 0.3, -100, 100);
    }
    const k = snap ? 1 : 1 - Math.exp(-dt * 5);
    this.cam.x = lerp(this.cam.x, tx, k);
    this.cam.y = lerp(this.cam.y, ty, k);
  }

  /** Draw one frame. `ui` carries the craft panel, cursor and screen state. */
  draw(ui, dt) {
    const ctx = this.ctx;
    const g = this.game;
    const w = this.width;
    const h = this.height;
    const time = g.time + (ui.titleTime || 0);
    const z = this.zoom;
    const shake = g.effects.shakeAmount;
    const sx = shake > 0 ? (Math.sin(time * 91) * shake) : 0;
    const sy = shake > 0 ? (Math.cos(time * 77) * shake) : 0;
    const view = { x: this.cam.x - w / 2 / z - TILE, y: this.cam.y - h / 2 / z - TILE, w: w / z + TILE * 2, h: h / z + TILE * 3 };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#16405e';
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(z, 0, 0, z, w / 2 - this.cam.x * z + sx, h / 2 - this.cam.y * z + sy);
    this.terrain.draw(ctx, view, time);
    ctx.imageSmoothingEnabled = true;

    // Everything that stands up, drawn back to front.
    const things = [];
    for (const r of g.resourcesNear(view.x + view.w / 2, view.y + view.h / 2, Math.max(view.w, view.h) / 2 + 64)) {
      if (r.x < view.x || r.x > view.x + view.w || r.y < view.y || r.y > view.y + view.h + 40) continue;
      if (r.shake > 0) r.shake = Math.max(0, r.shake - dt);
      things.push({ y: r.y, draw: () => drawResource(ctx, r, time, g.weather.wind) });
    }
    for (const s of g.structures) things.push({ y: s.y + (s.kind === 'spikes' ? -20 : 0), draw: () => drawStructure(ctx, s, time) });
    for (const c of g.creatures) things.push({ y: c.y, draw: () => drawCreature(ctx, c, time) });
    const held = g.inventory.held;
    if (!g.over) things.push({ y: g.player.y, draw: () => this.scaled(ctx, g.player, () => drawPlayer(ctx, g.player, held && held.id, time)) });
    things.sort((a, b) => a.y - b.y);
    for (const t of things) t.draw();
    if (!g.over && held && held.id === 'torch') this.scaled(ctx, g.player, () => drawTorchFlame(ctx, g.player, time));

    if (g.ghost && !ui.title) {
      drawStructure(ctx, g.ghost, time, 0.55);
      ctx.strokeStyle = g.ghost.ok ? 'rgba(150,255,140,0.9)' : 'rgba(255,90,80,0.9)';
      ctx.lineWidth = 2 / z * 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(g.ghost.x - TILE / 2, g.ghost.y - TILE / 2, TILE, TILE);
      ctx.setLineDash([]);
    }
    this.drawParticles(ctx, g, false);

    // Cloud shadows by day, the dark by night, then what glows through it.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.lighting.drawCloudShadows(ctx, w, h, this.cam.x * z, this.cam.y * z, z, time, g.clock.darkness, g.weather);
    this.lighting.draw(ctx, w, h, (x, y) => this.toScreen(x + sx / z, y + sy / z), z, g.clock, g.weather, g.lights, time);
    ctx.setTransform(z, 0, 0, z, w / 2 - this.cam.x * z + sx, h / 2 - this.cam.y * z + sy);
    for (const c of g.creatures) if (c.kind === 'stalker') drawStalkerGlow(ctx, c, time);
    this.drawParticles(ctx, g, true);
    this.drawFloaters(ctx, g);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.lighting.drawWeather(ctx, w, h, g.weather, this.cam.x * z, this.cam.y * z, time, dt, g.clock.darkness);
    const s = Math.max(0.8, Math.min(1.5, h / 720));
    if (!ui.title && !g.over) {
      if (!ui.staged) drawTargetHint(ctx, g, (x, y) => this.toScreen(x, y), s);
    }
    this.drawVignettes(ctx, g, w, h);
    if (!ui.title) this.craftRows = drawHud(ctx, w, h, g, { ...ui, minimap: this.terrain.minimapCanvas() }, time);
    if (!ui.title && !g.over) this.drawThreatMarkers(ctx, g, s, time);
  }

  /** Draw the castaway a touch larger than life, so they read at a glance. */
  scaled(ctx, p, draw) {
    ctx.save();
    ctx.translate(p.x, p.y + 8);
    ctx.scale(1.25, 1.25);
    ctx.translate(-p.x, -p.y - 8);
    draw();
    ctx.restore();
  }

  drawParticles(ctx, g, glowing) {
    ctx.save();
    if (glowing) ctx.globalCompositeOperation = 'lighter';
    for (const p of g.effects.particles) {
      if (!!p.glow !== glowing) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max * 1.4));
      ctx.fillStyle = p.color;
      const sz = p.size;
      ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
    }
    ctx.restore();
  }

  drawFloaters(ctx, g) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 11px ${FONT}`;
    for (const f of g.effects.floaters) {
      ctx.globalAlpha = Math.min(1, f.life / f.max * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText(f.text, f.x + 0.8, f.y + 0.8);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  /** Red chevrons at the screen's edge pointing at hostiles hunting from out of view. */
  drawThreatMarkers(ctx, g, s, time) {
    const w = this.width;
    const h = this.height;
    const p = g.player;
    for (const c of g.creatures) {
      if (c.kind === 'hare' || (c.kind === 'boar' && c.state !== 'charge')) continue;
      const [x, y] = this.toScreen(c.x, c.y);
      if (x > 20 && x < w - 20 && y > 20 && y < h - 20) continue;
      if ((c.x - p.x) ** 2 + (c.y - p.y) ** 2 > 900 * 900) continue;
      const a = Math.atan2(y - h / 2, x - w / 2);
      const m = 34 * s;
      const ex = clamp(w / 2 + Math.cos(a) * w, m, w - m);
      const ey = clamp(h / 2 + Math.sin(a) * h, m, h - m);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(a);
      ctx.globalAlpha = 0.65 + Math.sin(time * 8 + c.id) * 0.3;
      ctx.fillStyle = c.kind === 'stalker' ? '#7cf3ff' : '#ff6a4a';
      ctx.beginPath();
      ctx.moveTo(12 * s, 0);
      ctx.lineTo(-8 * s, -10 * s);
      ctx.lineTo(-3 * s, 0);
      ctx.lineTo(-8 * s, 10 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /** Red at the edges when hurt, frost when freezing. */
  drawVignettes(ctx, g, w, h) {
    const hurt = g.effects.hurtFlash;
    const cold = g.player.warmth < 25 ? (25 - g.player.warmth) / 25 : 0;
    const low = g.player.health < 25 ? (25 - g.player.health) / 25 * 0.5 : 0;
    const red = Math.max(hurt * 0.6, low);
    // A constant soft frame of shadow, for a lantern-lit, storybook mood.
    for (const [amount, color] of [[0.38, '8,6,14'], [red, '200,20,20'], [cold * 0.7, '150,210,255']]) {
      if (amount <= 0.01) continue;
      const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
      grad.addColorStop(0, `rgba(${color},0)`);
      grad.addColorStop(1, `rgba(${color},${amount})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
