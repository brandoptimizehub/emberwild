// Every living thing and object on the island, drawn from shapes in code: no image files. Each
// draw function takes a 2D context in world space and draws its subject at its own position.

const TAU = Math.PI * 2;

function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** The soft contact shadow under anything that stands on the ground. */
export function drawShadow(ctx, x, y, rx, ry = rx * 0.4) {
  ellipse(ctx, x, y, rx, ry, 'rgba(10,14,20,0.28)');
}

// ---- resources ----

export function drawResource(ctx, r, time, wind) {
  const sway = Math.sin(time * 1.3 + r.sway) * (1 + wind * 3);
  const jolt = r.shake > 0 ? Math.sin(time * 70) * r.shake * 10 : 0;
  const x = r.x + jolt;
  const y = r.y;
  const s = r.size;
  switch (r.kind) {
    case 'tree':
      if (!r.alive) return drawStump(ctx, x, y, 8);
      drawShadow(ctx, x + 4, y + 4, 18 * s, 7 * s);
      ctx.fillStyle = '#6b4526';
      ctx.fillRect(x - 3.5, y - 16, 7, 18);
      // A dark rim first, so each crown reads as one inked shape against the grass.
      circle(ctx, x + sway - 6 * s, y - 24 * s, 13.6 * s, '#1b3418');
      circle(ctx, x + sway + 7 * s, y - 26 * s, 13.6 * s, '#1b3418');
      circle(ctx, x + sway, y - 34 * s, 14.6 * s, '#1b3418');
      circle(ctx, x + sway - 6 * s, y - 24 * s, 12 * s, '#2f5e2a');
      circle(ctx, x + sway + 7 * s, y - 26 * s, 12 * s, '#356a2e');
      circle(ctx, x + sway, y - 34 * s, 13 * s, '#3f7a34');
      circle(ctx, x + sway - 3 * s, y - 37 * s, 7 * s, '#5c9a45');
      circle(ctx, x + sway + 6 * s, y - 31 * s, 4 * s, '#6fae52');
      return;
    case 'pine':
      if (!r.alive) return drawStump(ctx, x, y, 7);
      drawShadow(ctx, x + 4, y + 4, 15 * s, 6 * s);
      ctx.fillStyle = '#5a3a20';
      ctx.fillRect(x - 3, y - 10, 6, 12);
      for (let i = 0; i < 3; i += 1) {
        const w = (17 - i * 4) * s;
        const top = y - (22 + i * 12) * s;
        ctx.beginPath();
        ctx.moveTo(x + sway * (0.4 + i * 0.3) - w, top + 16 * s);
        ctx.lineTo(x + sway * (0.6 + i * 0.4), top - 6 * s);
        ctx.lineTo(x + sway * (0.4 + i * 0.3) + w, top + 16 * s);
        ctx.closePath();
        ctx.fillStyle = ['#1f4a35', '#25573d', '#2d6646'][i];
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#11291d';
        ctx.stroke();
        // A sunlit edge on the left of each tier.
        ctx.strokeStyle = 'rgba(150,210,140,0.35)';
        ctx.beginPath();
        ctx.moveTo(x + sway * (0.4 + i * 0.3) - w + 3, top + 14 * s);
        ctx.lineTo(x + sway * (0.6 + i * 0.4), top - 3 * s);
        ctx.stroke();
      }
      return;
    case 'rock':
    case 'flintrock': {
      if (!r.alive) return;
      const dark = r.kind === 'flintrock';
      drawShadow(ctx, x + 2, y + 5, 15 * s, 6 * s);
      ctx.beginPath();
      ctx.moveTo(x - 14 * s, y + 4);
      ctx.lineTo(x - 11 * s, y - 9 * s);
      ctx.lineTo(x - 2 * s, y - 15 * s);
      ctx.lineTo(x + 10 * s, y - 11 * s);
      ctx.lineTo(x + 14 * s, y + 3);
      ctx.closePath();
      ctx.fillStyle = dark ? '#3d4450' : '#8b8a84';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 10 * s, y - 8 * s);
      ctx.lineTo(x - 2 * s, y - 14 * s);
      ctx.lineTo(x + 9 * s, y - 10 * s);
      ctx.lineTo(x + 1 * s, y - 5 * s);
      ctx.closePath();
      ctx.fillStyle = dark ? '#56606f' : '#b1aea6';
      ctx.fill();
      if (dark) {
        ctx.strokeStyle = '#8fb3ff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 6 * s, y - 2);
        ctx.lineTo(x + 2 * s, y - 7 * s);
        ctx.lineTo(x + 7 * s, y - 3);
        ctx.stroke();
      }
      return;
    }
    case 'bush':
      drawShadow(ctx, x + 2, y + 4, 12 * s, 5 * s);
      circle(ctx, x - 5 * s, y - 5 * s, 8 * s, '#2e5a2c');
      circle(ctx, x + 5 * s, y - 6 * s, 8 * s, '#346632');
      circle(ctx, x, y - 11 * s, 8 * s, '#3d7539');
      if (r.alive) {
        for (let i = 0; i < 6; i += 1) {
          const a = i * 1.9 + r.sway;
          circle(ctx, x + Math.cos(a) * 7 * s, y - 8 * s + Math.sin(a) * 5 * s, 2.6, '#c0366b');
          circle(ctx, x + Math.cos(a) * 7 * s - 0.8, y - 8.8 * s + Math.sin(a) * 5 * s, 0.9, '#f59ac0');
        }
      }
      return;
    case 'reeds':
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const bx = x - 8 + i * 3.2;
        const hgt = r.alive ? 18 + ((i * 7) % 6) : 5;
        const tip = r.alive ? Math.sin(time * 2 + r.sway + i) * (2 + wind * 4) : 0;
        ctx.strokeStyle = i % 2 ? '#8fb84f' : '#a9c95e';
        ctx.beginPath();
        ctx.moveTo(bx, y + 2);
        ctx.quadraticCurveTo(bx, y - hgt * 0.5, bx + tip, y - hgt);
        ctx.stroke();
        if (r.alive && i % 2 === 0) ellipse(ctx, bx + tip, y - hgt - 2, 1.8, 4, '#6b4a2b');
      }
      return;
    case 'pebbles':
      if (!r.alive) return;
      ellipse(ctx, x - 4, y, 4, 3, '#8e8c86');
      ellipse(ctx, x + 3, y + 2, 3.5, 2.6, '#a3a098');
      ellipse(ctx, x + 1, y - 3, 2.6, 2, '#b8b5ad');
      return;
    case 'sticks':
      if (!r.alive) return;
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 9, y + 3);
      ctx.lineTo(x + 8, y - 3);
      ctx.moveTo(x - 5, y - 4);
      ctx.lineTo(x + 6, y + 4);
      ctx.stroke();
      return;
    case 'flintshard':
      if (!r.alive) return;
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 3);
      ctx.lineTo(x, y - 6);
      ctx.lineTo(x + 5, y + 2);
      ctx.closePath();
      ctx.fillStyle = '#3d4450';
      ctx.fill();
      ctx.fillStyle = '#9fc0ff';
      ctx.fillRect(x - 1, y - 3, 2, 3);
      return;
    default:
  }
}

function drawStump(ctx, x, y, r) {
  ellipse(ctx, x, y, r, r * 0.6, '#6b4526');
  ellipse(ctx, x, y - 1, r * 0.75, r * 0.45, '#b98c5a');
  ctx.strokeStyle = '#8a6239';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y - 1, r * 0.4, r * 0.22, 0, 0, TAU);
  ctx.stroke();
}

// ---- structures ----

export function drawStructure(ctx, s, time, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const { x, y } = s;
  switch (s.kind) {
    case 'campfire':
      drawShadow(ctx, x, y + 4, 16, 6);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        ellipse(ctx, x + Math.cos(a) * 13, y + Math.sin(a) * 7, 4.5, 3.5, i % 2 ? '#7d7a72' : '#96938a');
      }
      ctx.strokeStyle = '#4a2f1a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 9, y + 3);
      ctx.lineTo(x + 9, y - 3);
      ctx.moveTo(x - 9, y - 3);
      ctx.lineTo(x + 9, y + 3);
      ctx.stroke();
      if (s.fuel > 0) drawFlames(ctx, x, y - 2, Math.min(1, 0.5 + s.fuel / 120), time);
      else ellipse(ctx, x, y, 7, 4, '#3a3634');
      break;
    case 'wall':
      drawShadow(ctx, x, y + 10, 17, 5);
      for (let i = 0; i < 3; i += 1) {
        const lx = x - 11 + i * 11;
        const top = y - 30 + (i === 1 ? -4 : 0);
        ctx.fillStyle = i === 1 ? '#8b5e34' : '#7a512c';
        ctx.fillRect(lx - 5, top, 10, y + 10 - top);
        ctx.beginPath();
        ctx.moveTo(lx - 5, top);
        ctx.lineTo(lx, top - 8);
        ctx.lineTo(lx + 5, top);
        ctx.fill();
        ctx.fillStyle = '#a77a48';
        ctx.fillRect(lx - 3, top + 2, 2, y + 6 - top);
      }
      ctx.fillStyle = '#c9b27a';
      ctx.fillRect(x - 16, y - 14, 32, 3);
      ctx.fillRect(x - 16, y - 2, 32, 3);
      if (s.hp < s.maxHp * 0.5) {
        ctx.strokeStyle = '#2b1a0e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 8, y - 22);
        ctx.lineTo(x - 3, y - 12);
        ctx.lineTo(x - 7, y - 4);
        ctx.stroke();
      }
      break;
    case 'spikes':
      ellipse(ctx, x, y + 2, 15, 7, '#5a4128');
      for (let i = 0; i < 5; i += 1) {
        const a = -Math.PI / 2 + (i - 2) * 0.42;
        const bx = x + (i - 2) * 5;
        ctx.strokeStyle = '#c9a36b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(bx, y + 3);
        ctx.lineTo(bx + Math.cos(a) * 15, y + 3 + Math.sin(a) * 15);
        ctx.stroke();
        circle(ctx, bx + Math.cos(a) * 15, y + 3 + Math.sin(a) * 15, 1.3, '#efe0c0');
      }
      break;
    case 'shelter':
      drawShadow(ctx, x + 4, y + 10, 30, 9);
      ctx.fillStyle = '#5a3a20';
      ctx.fillRect(x - 24, y - 28, 4, 36);
      ctx.fillRect(x + 20, y - 28, 4, 36);
      ctx.beginPath();
      ctx.moveTo(x - 30, y - 30);
      ctx.lineTo(x + 30, y - 30);
      ctx.lineTo(x + 34, y + 2);
      ctx.lineTo(x - 34, y + 2);
      ctx.closePath();
      ctx.fillStyle = '#7a8f45';
      ctx.fill();
      ctx.strokeStyle = '#5f7236';
      ctx.lineWidth = 2;
      for (let i = 0; i < 7; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 28 + i * 9.5, y - 30);
        ctx.lineTo(x - 32 + i * 10.8, y + 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#a5b562';
      ctx.fillRect(x - 30, y - 32, 60, 4);
      break;
    case 'lantern': {
      drawShadow(ctx, x, y + 4, 10, 4);
      ellipse(ctx, x, y + 2, 9, 5, '#7d7a72');
      ctx.fillStyle = '#5a3a20';
      ctx.fillRect(x - 2, y - 26, 4, 28);
      const pulse = 0.85 + Math.sin(time * 2.4 + y) * 0.15;
      circle(ctx, x, y - 28, 7, `rgba(124,243,255,${0.35 * pulse})`);
      circle(ctx, x, y - 28, 4.5, '#bff9ff');
      break;
    }
    default:
  }
  if (s.flash > 0) {
    ctx.globalAlpha = s.flash * 0.6 * alpha;
    circle(ctx, x, y - 10, 18, '#ffffff');
  }
  ctx.restore();
}

/** Layered teardrop flames that lick upward. */
export function drawFlames(ctx, x, y, strength, time) {
  const layers = [
    ['#ff5a1f', 11, 22],
    ['#ff9a2e', 8, 17],
    ['#ffd86b', 4.5, 11],
  ];
  for (let i = 0; i < layers.length; i += 1) {
    const [color, w, h] = layers[i];
    for (let k = -1; k <= 1; k += 1) {
      const lick = Math.sin(time * (9 + k * 2.3) + i * 1.7 + k) * 3;
      const hh = h * strength * (1 + Math.sin(time * 13 + k * 2 + i) * 0.12) * (k === 0 ? 1 : 0.7);
      const cx = x + k * w * 0.55;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.5, y);
      ctx.quadraticCurveTo(cx - w * 0.55, y - hh * 0.5, cx + lick, y - hh);
      ctx.quadraticCurveTo(cx + w * 0.55, y - hh * 0.5, cx + w * 0.5, y);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
}

// ---- creatures ----

export function drawCreature(ctx, c, time) {
  if (c.kind === 'hare') drawHare(ctx, c, time);
  else if (c.kind === 'boar') drawBoar(ctx, c, time);
  else drawStalker(ctx, c, time);
  if (c.hp < c.maxHp && c.kind !== 'hare') {
    const w = c.radius * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(c.x - w / 2 - 1, c.y - c.radius - 22, w + 2, 5);
    ctx.fillStyle = c.kind === 'stalker' ? '#7cf3ff' : '#e05a4a';
    ctx.fillRect(c.x - w / 2, c.y - c.radius - 21, w * Math.max(0, c.hp / c.maxHp), 3);
  }
}

function drawHare(ctx, c, time) {
  const hop = Math.abs(Math.sin(c.anim * 2.2)) * (Math.hypot(c.vx, c.vy) > 20 ? 5 : 0);
  const face = Math.cos(c.heading) >= 0 ? 1 : -1;
  drawShadow(ctx, c.x, c.y + 4, 8, 3);
  const y = c.y - hop;
  ellipse(ctx, c.x, y - 4, 8, 6, c.flash > 0 ? '#ffffff' : '#cdb894');
  circle(ctx, c.x - face * 7, y - 5, 3, '#f4efe4');
  circle(ctx, c.x + face * 6, y - 9, 4.5, '#d8c7a6');
  ellipse(ctx, c.x + face * 4, y - 17, 1.8, 6, '#cdb894', face * -0.3);
  ellipse(ctx, c.x + face * 7, y - 16, 1.8, 6, '#bfa982', face * 0.2);
  circle(ctx, c.x + face * 8, y - 10, 1.2, '#1a1a1a');
}

function drawBoar(ctx, c, time) {
  const moving = Math.hypot(c.vx, c.vy) > 10;
  ctx.save();
  ctx.translate(c.x, c.y);
  drawShadow(ctx, 0, 6, 18, 6);
  const face = Math.cos(c.heading) >= 0 ? 1 : -1;
  ctx.scale(face, 1);
  const leg = moving ? Math.sin(c.anim * 3) * 3 : 0;
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(-10 + leg, 2, 4, 7);
  ctx.fillRect(6 - leg, 2, 4, 7);
  const sleeping = c.state === 'sleep';
  ellipse(ctx, 0, -4 + (sleeping ? 3 : 0), 17, 11, c.flash > 0 ? '#ffffff' : '#5a3a2a');
  ctx.fillStyle = '#2e1c12';
  for (let i = 0; i < 7; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-12 + i * 3.5, -12 + (sleeping ? 3 : 0));
    ctx.lineTo(-10 + i * 3.5, -18 + (i % 2) * 2 + (sleeping ? 3 : 0));
    ctx.lineTo(-8 + i * 3.5, -12 + (sleeping ? 3 : 0));
    ctx.fill();
  }
  ellipse(ctx, 15, -2, 8, 7, '#6b4634');
  ellipse(ctx, 21, 0, 4, 3.5, '#9a6a55');
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(19, 3);
  ctx.quadraticCurveTo(22, 1, 23, -4);
  ctx.stroke();
  if (!sleeping) circle(ctx, 15, -5, 1.6, c.state === 'charge' ? '#ff3b2f' : '#140c08');
  else {
    ctx.strokeStyle = '#140c08';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(13, -5);
    ctx.lineTo(17, -5);
    ctx.stroke();
  }
  ctx.restore();
  if (c.state === 'sleep') {
    ctx.fillStyle = 'rgba(230,230,255,0.7)';
    ctx.font = 'bold 10px Trebuchet MS, sans-serif';
    ctx.fillText('z', c.x + 10, c.y - 22 - Math.sin(time * 2) * 3);
  }
}

function drawStalker(ctx, c, time) {
  const fade = 1 - Math.min(1, c.fading / 1.4);
  ctx.save();
  ctx.globalAlpha = fade;
  const h = c.heading;
  const bx = -Math.cos(h);
  const by = -Math.sin(h);
  // Trailing tendrils of shadow.
  ctx.strokeStyle = 'rgba(30,16,48,0.75)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    const wave = Math.sin(time * 6 + i * 1.6 + c.id) * 7;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 10);
    ctx.quadraticCurveTo(c.x + bx * 16 - by * wave, c.y - 6 + by * 16 + bx * wave, c.x + bx * 28 + (i - 1.5) * 5, c.y + by * 28 + 2 + (i - 1.5) * 3);
    ctx.stroke();
  }
  drawShadow(ctx, c.x, c.y + 6, 14, 5);
  const bob = Math.sin(c.anim * 2) * 2;
  const body = c.flash > 0 ? '#e8fbff' : '#1b1430';
  ellipse(ctx, c.x, c.y - 10 + bob, 11, 15, body);
  ellipse(ctx, c.x, c.y - 4 + bob, 13, 8, c.flash > 0 ? '#e8fbff' : '#251a3d');
  // Long forelimbs reaching ahead.
  ctx.strokeStyle = '#120c20';
  ctx.lineWidth = 3.5;
  const reach = c.lunge > 0 ? 18 : 12;
  for (const side of [-1, 1]) {
    const sw = Math.sin(c.anim * 3 + side) * 4;
    ctx.beginPath();
    ctx.moveTo(c.x + side * 8, c.y - 10 + bob);
    ctx.lineTo(c.x + Math.cos(h) * reach + side * 10 - Math.sin(h) * sw, c.y + Math.sin(h) * reach + 2 + bob);
    ctx.stroke();
  }
  ellipse(ctx, c.x + Math.cos(h) * 3, c.y - 22 + bob, 8, 7, body);
  if (c.burn > 0) {
    ctx.globalAlpha = fade * (0.5 + Math.sin(time * 30) * 0.3);
    ctx.strokeStyle = '#ff8a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 10 + bob, 12, 16, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** Drawn above the darkness: the eyes that give a stalker away at night. */
export function drawStalkerGlow(ctx, c, time) {
  const fade = 1 - Math.min(1, c.fading / 1.4);
  const bob = Math.sin(c.anim * 2) * 2;
  const h = c.heading;
  const ex = c.x + Math.cos(h) * 6;
  const ey = c.y - 23 + bob;
  const blink = Math.sin(time * 0.9 + c.id * 3) > 0.97 ? 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 16);
  g.addColorStop(0, 'rgba(124,243,255,0.55)');
  g.addColorStop(1, 'rgba(124,243,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(ex - 16, ey - 16, 32, 32);
  ctx.fillStyle = '#d9fdff';
  ellipse(ctx, ex - 3.2, ey, 2.2, 1.6 * blink, '#d9fdff', -0.3);
  ellipse(ctx, ex + 3.2, ey, 2.2, 1.6 * blink, '#d9fdff', 0.3);
  ctx.restore();
}

// ---- the castaway ----

export function drawPlayer(ctx, p, heldId, time) {
  const bob = p.moving ? Math.sin(p.walk) * 1.6 : Math.sin(time * 2) * 0.5;
  const facingUp = Math.sin(p.aim) < -0.35;
  const side = Math.cos(p.aim) >= 0 ? 1 : -1;
  drawShadow(ctx, p.x, p.y + 8, 11, 4);
  // Legs.
  const stride = p.moving ? Math.sin(p.walk) * 4 : 0;
  ctx.fillStyle = '#3b2f2a';
  ctx.fillRect(p.x - 5, p.y + 1 + stride * 0.3, 4, 8 - stride * 0.4);
  ctx.fillRect(p.x + 1, p.y + 1 - stride * 0.3, 4, 8 + stride * 0.4);
  // Arm and tool behind the body when facing away.
  if (facingUp) drawArmAndTool(ctx, p, heldId, time, bob);
  // Cloak and satchel.
  ctx.beginPath();
  ctx.moveTo(p.x - 9, p.y + 4 + bob);
  ctx.quadraticCurveTo(p.x - 11, p.y - 12 + bob, p.x, p.y - 15 + bob);
  ctx.quadraticCurveTo(p.x + 11, p.y - 12 + bob, p.x + 9, p.y + 4 + bob);
  ctx.closePath();
  ctx.fillStyle = p.hurt > 0 ? '#ff8a8a' : '#c4482b';
  ctx.fill();
  ctx.fillStyle = '#8f2f1c';
  ctx.fillRect(p.x - 9, p.y + 1 + bob, 18, 3);
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x - 7 * side, p.y - 12 + bob);
  ctx.lineTo(p.x + 6 * side, p.y - 1 + bob);
  ctx.stroke();
  ellipse(ctx, p.x + 7 * side, p.y - 1 + bob, 4, 3.5, '#a0703f');
  // Head and hood.
  const hy = p.y - 19 + bob;
  if (facingUp) {
    circle(ctx, p.x, hy, 7, '#9a3520');
  } else {
    circle(ctx, p.x, hy, 7, '#9a3520');
    ellipse(ctx, p.x + side * 1.5, hy + 1.5, 5, 4.8, '#e2b48a');
    ctx.fillStyle = '#2a1c14';
    ctx.fillRect(p.x + side * 1.5 - 2.6, hy + 0.5, 1.6, 2);
    ctx.fillRect(p.x + side * 1.5 + 1.2, hy + 0.5, 1.6, 2);
    ctx.fillStyle = '#d9a12a';
    ctx.fillRect(p.x - 7, hy - 4, 14, 2);
  }
  if (!facingUp) drawArmAndTool(ctx, p, heldId, time, bob);
}

function drawArmAndTool(ctx, p, heldId, time, bob) {
  const swingT = p.swing > 0 ? 1 - p.swing / 0.32 : 0;
  const arc = p.swing > 0 ? -1.3 + swingT * 2.6 : 0.25;
  const a = p.aim + arc;
  const sx = p.x;
  const sy = p.y - 8 + bob;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(a);
  ctx.fillStyle = '#c4482b';
  ctx.fillRect(0, -2.5, 11, 5);
  circle(ctx, 12, 0, 3, '#e2b48a');
  ctx.translate(12, 0);
  drawHeldTool(ctx, heldId, time);
  ctx.restore();
}

/** The tool in hand, drawn along +x from the grip. */
function drawHeldTool(ctx, id, time) {
  if (!id) return;
  ctx.lineCap = 'round';
  if (id === 'axe' || id === 'pick') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.fillStyle = id === 'axe' ? '#4b5563' : '#9ca3af';
    if (id === 'axe') {
      ctx.beginPath();
      ctx.moveTo(12, -2);
      ctx.lineTo(19, -9);
      ctx.lineTo(21, 1);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(15, -10);
      ctx.quadraticCurveTo(20, 0, 15, 10);
      ctx.lineTo(13, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (id === 'spear') {
    ctx.strokeStyle = '#c9a36b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.fillStyle = '#3d4450';
    ctx.beginPath();
    ctx.moveTo(24, -4);
    ctx.lineTo(34, 0);
    ctx.lineTo(24, 4);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'torch') {
    ctx.strokeStyle = '#6b4526';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    ctx.save();
    ctx.translate(14, 0);
    ctx.rotate(-Math.PI / 2 - 0.0);
    ctx.restore();
  } else {
    circle(ctx, 2, 0, 3.5, '#bbb');
  }
}

/** A held torch's flame, always upright, drawn after the body. */
export function drawTorchFlame(ctx, p, time) {
  const bob = p.moving ? Math.sin(p.walk) * 1.6 : 0;
  const swingT = p.swing > 0 ? 1 - p.swing / 0.32 : 0;
  const a = p.aim + (p.swing > 0 ? -1.3 + swingT * 2.6 : 0.25);
  const x = p.x + Math.cos(a) * 26;
  const y = p.y - 8 + bob + Math.sin(a) * 26;
  drawFlames(ctx, x, y + 2, 0.55, time);
}
