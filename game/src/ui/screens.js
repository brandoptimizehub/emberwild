// The screens around play: the title card over the living island, the pause veil, and the
// end-of-run card that tallies how long the castaway lasted.
import { FONT, panel } from '../render/hud.js';

function line(ctx, str, x, y, size, color, weight = 'bold', align = 'center') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText(str, x + 1.5, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** The title card: name, promise, and how to play. */
export function drawTitle(ctx, w, h, time) {
  const s = Math.max(0.8, Math.min(1.6, h / 720));
  ctx.fillStyle = 'rgba(8,6,16,0.35)';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.font = `bold ${84 * s}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255,120,30,0.9)';
  ctx.shadowBlur = 30 * s + Math.sin(time * 3) * 6 * s;
  const grad = ctx.createLinearGradient(0, h * 0.24 - 40 * s, 0, h * 0.24 + 40 * s);
  grad.addColorStop(0, '#fff1c2');
  grad.addColorStop(0.55, '#ffb347');
  grad.addColorStop(1, '#e0571f');
  ctx.fillStyle = grad;
  ctx.fillText('EMBERWILD', w / 2, h * 0.24);
  ctx.restore();
  line(ctx, 'Keep the fire. Outlast the gloam.', w / 2, h * 0.24 + 62 * s, 20 * s, '#f5e6c4', 'normal');

  const pw = 520 * s;
  const ph = 196 * s;
  const px = (w - pw) / 2;
  const py = h * 0.45;
  panel(ctx, px, py, pw, ph, 0.8);
  const rows = [
    ['WASD', 'walk   ·   Shift sprint'],
    ['Left click', 'chop, mine, gather, strike'],
    ['Right click', 'eat food or build what you hold'],
    ['1 – 8 / wheel', 'choose from your satchel'],
    ['C  /  E  /  Q', 'craft  ·  tend the fire, cook  ·  drop'],
  ];
  rows.forEach(([k, v], i) => {
    const y = py + 30 * s + i * 33 * s;
    line(ctx, k, px + 150 * s, y, 16 * s, '#ffcf6b', 'bold', 'right');
    line(ctx, v, px + 172 * s, y, 16 * s, '#f5e6c4', 'normal', 'left');
  });
  const a = 0.6 + Math.sin(time * 3.2) * 0.4;
  ctx.save();
  ctx.globalAlpha = a;
  line(ctx, 'Click to begin', w / 2, py + ph + 44 * s, 24 * s, '#ffe2a8');
  ctx.restore();
  line(ctx, 'M mute  ·  Esc pause', w / 2, h - 24 * s, 13 * s, 'rgba(245,230,196,0.6)', 'normal');
}

export function drawPause(ctx, w, h) {
  const s = Math.max(0.8, Math.min(1.6, h / 720));
  ctx.fillStyle = 'rgba(6,6,14,0.55)';
  ctx.fillRect(0, 0, w, h);
  line(ctx, 'PAUSED', w / 2, h * 0.42, 48 * s, '#ffe2a8');
  line(ctx, 'Press Esc to return to the island', w / 2, h * 0.42 + 46 * s, 17 * s, '#f5e6c4', 'normal');
}

/** The end card: what took them, and what they managed. */
export function drawGameOver(ctx, w, h, game, time) {
  const s = Math.max(0.8, Math.min(1.6, h / 720));
  ctx.fillStyle = 'rgba(10,4,8,0.62)';
  ctx.fillRect(0, 0, w, h);
  line(ctx, 'THE EMBERS FADE', w / 2, h * 0.26, 56 * s, '#ff9a6a');
  line(ctx, `Taken by ${game.cause} on day ${game.clock.day}`, w / 2, h * 0.26 + 52 * s, 20 * s, '#f5e6c4', 'normal');
  const pw = 420 * s;
  const ph = 170 * s;
  const px = (w - pw) / 2;
  const py = h * 0.42;
  panel(ctx, px, py, pw, ph, 0.82);
  const st = game.stats;
  const rows = [
    ['Nights survived', st.nights],
    ['Materials gathered', st.gathered],
    ['Things crafted', st.crafted],
    ['Structures built', st.built],
    ['Beasts slain', st.slain],
  ];
  rows.forEach(([k, v], i) => {
    const y = py + 26 * s + i * 30 * s;
    line(ctx, k, px + 30 * s, y, 16 * s, '#f5e6c4', 'normal', 'left');
    line(ctx, String(v), px + pw - 30 * s, y, 18 * s, '#ffcf6b', 'bold', 'right');
  });
  ctx.save();
  ctx.globalAlpha = 0.6 + Math.sin(time * 3.2) * 0.4;
  line(ctx, 'Click to wash ashore again', w / 2, py + ph + 44 * s, 22 * s, '#ffe2a8');
  ctx.restore();
}
