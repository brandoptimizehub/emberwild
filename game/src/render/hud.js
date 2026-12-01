// The heads-up display, in the island's own driftwood-and-ember look: survival meters, the
// sun-and-moon dial, the satchel hotbar, the craft panel, the minimap, toasts and banners.
import { DAY_LENGTH, FIRE_FUEL_MAX, HOTBAR_SLOTS, MAP_H, MAP_W, PLAYER, TILE, TORCH_LIFE } from '../config.js';
import { ITEMS, RECIPES, canAfford } from '../systems/items.js';
import { drawItemIcon } from './icons.js';

export const FONT = 'Trebuchet MS, Segoe UI, sans-serif';
const INK = '#f5e6c4';
const EDGE = '#c99a4a';
const METERS_RIGHT = 264;
const METERS_STATUS_Y = 166;
const LEFT_CONTROLS_Y = 184;
const DIAL_RIGHT_INSET = 190;

/** A rounded panel of dark driftwood with an ember-gold rim. */
export function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fillStyle = `rgba(24,18,14,${alpha})`;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = EDGE;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 6);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,220,150,0.15)';
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText(str, x + 1, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** Draw the whole HUD. `ui` holds the craft panel state; returns the clickable craft rows. */
export function drawHud(ctx, w, h, game, ui, time) {
  const s = Math.max(0.8, Math.min(1.5, h / 720));
  const rows = [];
  drawMeters(ctx, game, s, time);
  drawDial(ctx, w, game, s);
  const hotbarTop = drawHotbar(ctx, w, h, game, s, time);
  if (!ui.staged) {
    drawHeldPrompt(ctx, w, hotbarTop, game.inventory.held, s);
    drawMinimap(ctx, w, h, game, ui.minimap, s);
  }
  if (ui.craftOpen) rows.push(...drawCraftPanel(ctx, h, game, ui, s, time));
  else {
    if (!ui.staged || ui.goals) drawGoals(ctx, game, s);
    if (!ui.staged) {
      panel(ctx, 14 * s, LEFT_CONTROLS_Y * s, 132 * s, 32 * s, 0.6);
      text(ctx, "[C]  Craft", 30 * s, (LEFT_CONTROLS_Y + 16) * s, 14 * s);
    }
  }
  drawToasts(ctx, w, h, game, s);
  if (ui.caption && ui.staged) drawStagedCaption(ctx, w, ui.caption, s);
  else if (ui.caption) drawCaption(ctx, w, h, ui.caption, s);
  else drawBanner(ctx, w, h, game, s);
  return rows;
}

function drawMeters(ctx, game, s, time) {
  const p = game.player;
  const x = 14 * s;
  const y = 14 * s;
  panel(ctx, x, y, (METERS_RIGHT - 14) * s, 138 * s, 0.9);
  const bars = [
    ['heart', p.health / PLAYER.maxHealth, '#e0483e', 'Health'],
    ['hunger', p.hunger / PLAYER.maxHunger, '#f0a531', 'Hunger'],
    ['warmth', p.warmth / PLAYER.maxWarmth, p.warmth < 30 ? '#7cc8ff' : '#ff7a2f', 'Warmth'],
  ];
  bars.forEach(([icon, v, color, label], i) => {
    const by = y + 25 * s + i * 35 * s;
    const pulse = v < 0.25 ? 0.8 + Math.sin(time * 10) * 0.2 : 1;
    const bx = x + 106 * s;
    const fillWidth = 88 * s * Math.max(0, Math.min(1, v));
    drawMeterIcon(ctx, icon, x + 21 * s, by, 10 * s, color);
    text(ctx, label, x + 37 * s, by, 17 * s, '#fff1d5');
    ctx.fillStyle = '#110d0a';
    ctx.beginPath();
    ctx.roundRect(bx, by - 12 * s, 92 * s, 24 * s, 5 * s);
    ctx.fill();
    ctx.lineWidth = s;
    ctx.strokeStyle = 'rgba(201,154,74,0.6)';
    ctx.stroke();
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(bx + 2 * s, by - 10 * s, fillWidth, 20 * s, 4 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(bx + 4 * s, by - 8 * s, Math.max(0, fillWidth - 4 * s), 4 * s);
    ctx.restore();
    text(ctx, String(Math.ceil(v * 100)), x + 237 * s, by, 20 * s, '#fff1d5', 'right');
  });
  // Stamina: a thin line under the meters.
  const sy = y + 120 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x + 40 * s, sy, 150 * s, 4 * s);
  ctx.fillStyle = '#e8e07a';
  ctx.fillRect(x + 40 * s, sy, 150 * s * (p.stamina / PLAYER.maxStamina), 4 * s);
  const statusX = (14 + METERS_RIGHT) * s / 2;
  const statusY = METERS_STATUS_Y * s;
  if (game.warning) text(ctx, game.warning === 'freezing' ? 'FREEZING' : 'STARVING', statusX, statusY, 13 * s, game.warning === 'freezing' ? '#9fe0ff' : '#ffb35a', 'center');
  else if (p.nearFire) text(ctx, 'Warmed by the fire', statusX, statusY, 12 * s, '#ffcf8a', 'center', 'normal');
  else if (p.sheltered) text(ctx, 'Sheltered', statusX, statusY, 12 * s, '#cfe7a0', 'center', 'normal');
}

function drawMeterIcon(ctx, kind, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  if (kind === 'heart') {
    ctx.moveTo(x, y + r);
    ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4);
    ctx.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r);
  } else if (kind === 'hunger') {
    ctx.ellipse(x - r * 0.2, y - r * 0.1, r * 0.8, r * 0.65, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#efe6d2';
    ctx.fillRect(x + r * 0.2, y + r * 0.1, r * 0.8, r * 0.3);
    ctx.beginPath();
  } else {
    ctx.moveTo(x - r * 0.7, y + r * 0.8);
    ctx.quadraticCurveTo(x - r, y - r * 0.2, x, y - r * 1.1);
    ctx.quadraticCurveTo(x + r, y - r * 0.2, x + r * 0.7, y + r * 0.8);
  }
  ctx.fill();
  ctx.restore();
}

/** The sky dial: the sun or moon riding round, the day count, the sky's mood. */
function drawDial(ctx, w, game, s) {
  const clock = game.clock;
  const r = 34 * s;
  const cx = w - DIAL_RIGHT_INSET * s + r + 12 * s;
  const cy = 14 * s + r + 8 * s;
  panel(ctx, cx - r - 12 * s, 14 * s, r * 2 + 120 * s, r * 2 + 16 * s, 0.9);
  // Sky wedge: day half gold-blue, night half indigo.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const sky = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  const night = clock.darkness;
  sky.addColorStop(0, `rgb(${Math.round(80 - night * 70)},${Math.round(150 - night * 130)},${Math.round(210 - night * 150)})`);
  sky.addColorStop(1, `rgb(${Math.round(240 - night * 220)},${Math.round(170 - night * 150)},${Math.round(110 - night * 60)})`);
  ctx.fillStyle = sky;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = 'rgba(40,70,40,0.9)';
  ctx.fillRect(cx - r, cy + r * 0.35, r * 2, r);
  ctx.restore();
  const a = clock.dialAngle;
  const isNight = clock.isNight || clock.phase === 'dusk';
  const bx = cx + Math.cos(a) * r * 0.62;
  const by = cy + Math.sin(a) * r * 0.62;
  ctx.beginPath();
  ctx.arc(bx, by, 8 * s, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#e8ecff' : '#ffd34d';
  ctx.fill();
  if (isNight) {
    ctx.beginPath();
    ctx.arc(bx + 3.5 * s, by - 2 * s, 7 * s, 0, Math.PI * 2);
    ctx.fillStyle = `rgb(${Math.round(80 - night * 70)},${Math.round(150 - night * 130)},${Math.round(210 - night * 150)})`;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = EDGE;
  ctx.stroke();
  const tx = cx + r + 14 * s;
  text(ctx, `Day ${clock.day}`, tx, cy - 22 * s, 23 * s, '#fff1d5');
  const phase = clock.phase[0].toUpperCase() + clock.phase.slice(1);
  ctx.beginPath();
  ctx.roundRect(tx - 3 * s, cy - 8 * s, 76 * s, 25 * s, 10 * s);
  ctx.fillStyle = isNight ? '#36345c' : '#713b1b';
  ctx.fill();
  text(ctx, phase, tx + 35 * s, cy + 4 * s, 19 * s, isNight ? '#edf0ff' : '#ffe0a1', 'center');
  if (clock.isNight) {
    const left = Math.ceil(clock.untilDawn);
    text(ctx, `Dawn ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, tx, cy + 28 * s, 12 * s, '#cfd6ff', 'left', 'normal');
  } else {
    text(ctx, game.weather.label, tx, cy + 28 * s, 12 * s, '#cfe3ef', 'left', 'normal');
  }
}

function drawHotbar(ctx, w, h, game, s, time) {
  const inv = game.inventory;
  // Shrink the slots on narrow screens so the bar never runs under the minimap.
  const size = Math.min(50 * s, (w - 2 * 170 * s) / 8.9);
  const gap = size * 0.12;
  const total = HOTBAR_SLOTS * size + (HOTBAR_SLOTS - 1) * gap;
  const x0 = (w - total) / 2;
  const y0 = h - size - 16 * s;
  panel(ctx, x0 - 10 * s, y0 - 10 * s, total + 20 * s, size + 20 * s, 0.72);
  for (let i = 0; i < HOTBAR_SLOTS; i += 1) {
    const x = x0 + i * (size + gap);
    const slot = inv.slots[i];
    const sel = i === inv.selected;
    ctx.beginPath();
    ctx.roundRect(x, y0, size, size, 6 * s);
    ctx.fillStyle = sel ? 'rgba(255,190,90,0.28)' : 'rgba(0,0,0,0.38)';
    ctx.fill();
    ctx.lineWidth = sel ? 3 * s : 1.5 * s;
    ctx.strokeStyle = sel ? '#ffcf6b' : 'rgba(201,154,74,0.55)';
    ctx.save();
    if (sel) {
      ctx.shadowColor = '#ff9f36';
      ctx.shadowBlur = 13 * s;
    }
    ctx.stroke();
    ctx.restore();
    if (slot) drawItemIcon(ctx, slot.id, x + size / 2, y0 + size / 2, size * 0.76, time);
    text(ctx, String(i + 1), x + 7 * s, y0 + 9 * s, 10 * s, 'rgba(245,230,196,0.6)');
    if (!slot) continue;
    if (slot.n > 1) text(ctx, String(slot.n), x + size - 6 * s, y0 + size - 10 * s, 13 * s, '#fff', 'right');
    if (slot.id === 'torch') {
      const life = (slot.life ?? TORCH_LIFE) / TORCH_LIFE;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x + 6 * s, y0 + size - 7 * s, size - 12 * s, 3 * s);
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(x + 6 * s, y0 + size - 7 * s, (size - 12 * s) * life, 3 * s);
    }
  }
  return y0;
}

/** Show the selected item's name and action above the hotbar. */
function drawHeldPrompt(ctx, w, y0, held, s) {
  if (held) {
    const def = ITEMS[held.id];
    const how = def.kind === 'food' ? 'Right click to eat' : def.kind === 'build' ? 'Right click to build' : def.kind === 'tool' ? 'Left click to use' : 'Material';
    text(ctx, `${def.name}  ·  ${how}`, w / 2, y0 - 22 * s, 13 * s, '#ffe7b0', 'center');
  }
}

/** The goal tracker: the active goal with its progress, an urgent hint, and what comes next. */
function drawGoals(ctx, game, s) {
  const obj = game.objectives;
  if (!obj) return;
  const cur = obj.current;
  const next = obj.list.slice(1, 3);
  const x = 14 * s;
  const y = (LEFT_CONTROLS_Y + 42) * s;
  const w = 300 * s;
  const hgt = (cur.hint ? 92 : 72) * s + next.length * 18 * s;
  panel(ctx, x, y, w, hgt, 0.72);
  text(ctx, 'GOAL', x + 14 * s, y + 16 * s, 11 * s, '#ffcf6b');
  text(ctx, `${obj.done} done`, x + w - 14 * s, y + 16 * s, 10 * s, 'rgba(245,230,196,0.55)', 'right', 'normal');
  text(ctx, cur.text, x + 14 * s, y + 36 * s, 14 * s, '#f5e6c4');
  const v = Math.min(1, cur.have / Math.max(1, cur.need));
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x + 14 * s, y + 50 * s, w - 66 * s, 6 * s);
  ctx.fillStyle = '#b8f28a';
  ctx.fillRect(x + 14 * s, y + 50 * s, (w - 66 * s) * v, 6 * s);
  text(ctx, `${Math.min(cur.have, cur.need)}/${cur.need}`, x + w - 14 * s, y + 53 * s, 11 * s, '#cfe7a0', 'right');
  let ly = y + 72 * s;
  if (cur.hint) {
    text(ctx, cur.hint, x + 14 * s, ly, 11 * s, '#ffb35a', 'left');
    ly += 20 * s;
  }
  for (const g of next) {
    text(ctx, `›  ${g.text}`, x + 14 * s, ly, 11 * s, 'rgba(245,230,196,0.55)', 'left', 'normal');
    ly += 18 * s;
  }
}

/** The craft panel: each recipe with its cost, bright when affordable. Returns click rects. */
function drawCraftPanel(ctx, h, game, ui, s, time) {
  const rows = [];
  let hint = '';
  const x = 14 * s;
  const top = LEFT_CONTROLS_Y * s;
  const rowH = Math.min(44 * s, (h - top - 110 * s) / (RECIPES.length + 1));
  const pw = 290 * s;
  const ph = 62 * s + RECIPES.length * rowH;
  const y = Math.max(top, h - ph - 96 * s);
  panel(ctx, x, y, pw, ph, 0.84);
  text(ctx, 'CRAFTING', x + 14 * s, y + 20 * s, 15 * s, '#ffcf6b');
  text(ctx, '[C] close', x + pw - 14 * s, y + 20 * s, 11 * s, 'rgba(245,230,196,0.6)', 'right', 'normal');
  RECIPES.forEach((rec, i) => {
    const ry = y + 36 * s + i * rowH;
    const ok = canAfford(game.inventory, rec);
    const hover = ui.mouse && ui.mouse.x > x && ui.mouse.x < x + pw && ui.mouse.y > ry && ui.mouse.y < ry + rowH;
    if (hover || ok) {
      ctx.fillStyle = hover ? 'rgba(255,200,110,0.18)' : 'rgba(150,220,110,0.08)';
      ctx.fillRect(x + 6 * s, ry + 2 * s, pw - 12 * s, rowH - 4 * s);
    }
    ctx.save();
    ctx.globalAlpha = ok ? 1 : 0.55;
    drawItemIcon(ctx, rec.out, x + 28 * s, ry + rowH / 2, 30 * s, time);
    ctx.restore();
    const name = ITEMS[rec.out].name + (rec.count > 1 ? ` ×${rec.count}` : '');
    text(ctx, name, x + 52 * s, ry + 14 * s, 13 * s, ok ? '#f5e6c4' : 'rgba(245,230,196,0.55)');
    let cx = x + 52 * s;
    for (const [id, n] of Object.entries(rec.cost)) {
      const have = game.inventory.count(id);
      const enough = have >= n;
      drawItemIcon(ctx, id, cx + 8 * s, ry + 31 * s, 14 * s, time);
      text(ctx, `${n}`, cx + 18 * s, ry + 31 * s, 11 * s, enough ? '#b8f28a' : '#ff8a7a', 'left');
      cx += 42 * s;
    }
    if (hover) hint = rec.hint;
    rows.push({ x, y: ry, w: pw, h: rowH, index: i });
  });
  text(ctx, hint || 'Click a recipe to craft it', x + 14 * s, y + ph - 14 * s, 11 * s, hint ? '#ffe7b0' : 'rgba(245,230,196,0.5)', 'left', 'normal');
  return rows;
}

function drawMinimap(ctx, w, h, game, mini, s) {
  if (!mini) return;
  const size = 132 * s;
  const x = w - size - 16 * s;
  const y = h - size - 16 * s;
  panel(ctx, x - 6 * s, y - 6 * s, size + 12 * s, size + 12 * s, 0.75);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 5 * s);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(mini, x, y, size, size);
  ctx.fillStyle = `rgba(6,10,34,${game.clock.darkness * 0.5})`;
  ctx.fillRect(x, y, size, size);
  const k = size / (MAP_W * TILE);
  for (const st of game.structures) {
    if (st.kind !== 'campfire' && st.kind !== 'lantern') continue;
    ctx.fillStyle = st.kind === 'lantern' ? '#7cf3ff' : st.fuel > 0 ? '#ffb347' : '#777';
    ctx.fillRect(x + st.x * k - 2, y + st.y * k - 2, 4, 4);
  }
  for (const c of game.creatures) {
    if (c.kind !== 'stalker') continue;
    ctx.fillStyle = '#ff4d6d';
    ctx.fillRect(x + c.x * k - 1.5, y + c.y * k - 1.5, 3, 3);
  }
  const p = game.player;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + p.x * k, y + p.y * k, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void MAP_H;
}

function drawToasts(ctx, w, h, game, s) {
  const list = game.effects.toasts;
  list.forEach((t, i) => {
    const a = Math.min(1, t.life / 0.6);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, t.text, w / 2, h - 132 * s - (list.length - 1 - i) * 20 * s, 14 * s, t.color, 'center');
    ctx.restore();
  });
}

/** Center a single-line pill in the gap between the meters and day dial. */
function drawStagedCaption(ctx, w, caption, s) {
  const gap = 10 * s;
  const left = METERS_RIGHT * s + gap;
  const right = w - DIAL_RIGHT_INSET * s - gap;
  const fitsBetweenPanels = right - left >= 120 * s;
  const center = fitsBetweenPanels ? (left + right) / 2 : w / 2;
  const maxWidth = fitsBetweenPanels ? right - left : w - 2 * gap;
  const y = fitsBetweenPanels ? 29 * s : (METERS_STATUS_Y + 23) * s;
  const height = 30 * s;
  const padding = Math.min(12 * s, maxWidth / 4);
  const line = caption.trim().replace(/\s+/g, ' ');
  ctx.save();
  ctx.font = `bold ${22 * s}px ${FONT}`;
  const measured = ctx.measureText(line).width;
  const width = Math.min(maxWidth, measured + 2 * padding);
  const size = 22 * s * Math.min(1, (width - 2 * padding) / Math.max(1, measured));
  ctx.beginPath();
  ctx.roundRect(center - width / 2, y - height / 2, width, height, height / 2);
  ctx.fillStyle = 'rgba(20,16,15,0.93)';
  ctx.fill();
  ctx.lineWidth = s;
  ctx.strokeStyle = EDGE;
  ctx.stroke();
  text(ctx, line, center, y, size, '#fff1d5', 'center');
  ctx.restore();
}

/** Fit a centered caption between the HUD panels, or below them on narrow screens. */
function drawCaption(ctx, w, h, caption, s) {
  const center = w / 2;
  const gap = 12 * s;
  const centeredWidth = 2 * Math.min(center - METERS_RIGHT * s, center - DIAL_RIGHT_INSET * s) - 2 * gap;
  const betweenPanels = centeredWidth >= 120 * s;
  const maxWidth = betweenPanels ? centeredWidth : w - 2 * gap;
  const padding = Math.min(18 * s, maxWidth / 4);
  ctx.save();
  ctx.font = `bold ${38 * s}px ${FONT}`;
  const measured = ctx.measureText(caption).width;
  const size = 38 * s * Math.min(1, (maxWidth - 2 * padding) / Math.max(1, measured));
  const width = Math.min(maxWidth, measured + 2 * padding);
  const height = size + 14 * s;
  const minY = betweenPanels ? gap : (METERS_STATUS_Y + 10) * s;
  const y = Math.max(h * 0.11, minY + height / 2);
  ctx.beginPath();
  ctx.roundRect(center - width / 2, y - height / 2, width, height, height / 2);
  ctx.fillStyle = 'rgba(24,18,14,0.86)';
  ctx.fill();
  ctx.lineWidth = 2 * s;
  ctx.strokeStyle = EDGE;
  ctx.stroke();
  ctx.shadowColor = 'rgba(255,128,47,0.65)';
  ctx.shadowBlur = 8 * s;
  text(ctx, caption, center, y, size, INK, 'center');
  ctx.restore();
}

function drawBanner(ctx, w, h, game, s) {
  const b = game.effects.bannerText;
  if (!b) return;
  const t = b.max - b.life;
  const a = Math.min(1, t / 0.6, b.life / 0.8);
  ctx.save();
  ctx.globalAlpha = a;
  const y = h * 0.13;
  ctx.font = `bold ${40 * s}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255,140,40,0.8)';
  ctx.shadowBlur = 18 * s;
  ctx.fillStyle = '#ffe2a8';
  ctx.fillText(b.title.toUpperCase(), w / 2, y);
  ctx.shadowBlur = 0;
  text(ctx, b.sub, w / 2, y + 34 * s, 15 * s, '#f5e6c4', 'center', 'normal');
  ctx.restore();
}

/** What the cursor is on: a resource's name and how to work it, or a fire's fuel. */
export function drawTargetHint(ctx, game, toScreen, s) {
  const t = game.target;
  const p = game.player;
  const fire = game.nearestFire();
  void p;
  if (fire) {
    const [sx, sy] = toScreen(fire.x, fire.y - 40);
    const v = fire.fuel / FIRE_FUEL_MAX;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(sx - 30 * s, sy - 4 * s, 60 * s, 7 * s);
    ctx.fillStyle = v > 0.25 ? '#ffb347' : '#ff5a3a';
    ctx.fillRect(sx - 29 * s, sy - 3 * s, 58 * s * v, 5 * s);
    text(ctx, game.inventory.count('meat') > 0 && fire.fuel > 0 ? '[E] Cook meat' : '[E] Add wood', sx, sy - 14 * s, 12 * s, '#ffe7b0', 'center');
  }
  if (!t || t.type !== 'resource') return;
  const r = t.ref;
  const names = { tree: 'Oak', pine: 'Pine', rock: 'Boulder', flintrock: 'Flint Seam', bush: 'Duskberry Bush', reeds: 'Sedge', pebbles: 'Pebbles', sticks: 'Driftwood', flintshard: 'Flint Shard' };
  const [sx, sy] = toScreen(r.x, r.y + 16);
  text(ctx, names[r.kind] || r.kind, sx, sy, 12 * s, '#f5e6c4', 'center');
  void DAY_LENGTH;
}
