// Small item pictures for the hotbar and the craft panel, drawn in the same hand as the world.
import { drawFlames } from './sprites.js';

const TAU = Math.PI * 2;

function dot(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Draw item `id` centred at (x, y), fitting a box of `size` pixels. */
export function drawItemIcon(ctx, id, x, y, size, time = 0) {
  const s = size / 32;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  switch (id) {
    case 'wood':
      ctx.fillStyle = '#8a5a30';
      ctx.save();
      ctx.rotate(-0.4);
      ctx.fillRect(-12, -4, 24, 8);
      ctx.fillStyle = '#c99a62';
      dot(ctx, 12, 0, 4, '#c99a62');
      dot(ctx, 12, 0, 1.6, '#8a5a30');
      ctx.restore();
      break;
    case 'stone':
      ctx.beginPath();
      ctx.moveTo(-11, 7);
      ctx.lineTo(-8, -5);
      ctx.lineTo(3, -10);
      ctx.lineTo(11, -2);
      ctx.lineTo(9, 8);
      ctx.closePath();
      ctx.fillStyle = '#9aa0a6';
      ctx.fill();
      ctx.fillStyle = '#c4c9ce';
      ctx.fillRect(-5, -6, 8, 4);
      break;
    case 'fiber':
      ctx.strokeStyle = '#a9c95e';
      ctx.lineWidth = 2.2;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 2, 11);
        ctx.quadraticCurveTo(i * 5, 0, i * 4 + 2, -11);
        ctx.stroke();
      }
      ctx.fillStyle = '#c9a36b';
      ctx.fillRect(-6, 2, 12, 3);
      break;
    case 'flint':
      ctx.beginPath();
      ctx.moveTo(-9, 8);
      ctx.lineTo(-2, -11);
      ctx.lineTo(9, 6);
      ctx.closePath();
      ctx.fillStyle = '#3d4450';
      ctx.fill();
      ctx.strokeStyle = '#8fb3ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-3, 2);
      ctx.lineTo(0, -5);
      ctx.stroke();
      break;
    case 'hide':
      ctx.beginPath();
      ctx.moveTo(-11, -7);
      ctx.quadraticCurveTo(0, -12, 11, -7);
      ctx.lineTo(9, 9);
      ctx.quadraticCurveTo(0, 5, -9, 9);
      ctx.closePath();
      ctx.fillStyle = '#8a5a3c';
      ctx.fill();
      ctx.fillStyle = '#5c3a26';
      ctx.fillRect(-4, -3, 8, 3);
      break;
    case 'ember': {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 13);
      g.addColorStop(0, 'rgba(191,249,255,1)');
      g.addColorStop(0.45, 'rgba(124,243,255,0.8)');
      g.addColorStop(1, 'rgba(124,243,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-14, -14, 28, 28);
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fillStyle = '#e9feff';
      ctx.fill();
      break;
    }
    case 'berries':
      dot(ctx, -5, 2, 5, '#c0366b');
      dot(ctx, 5, 3, 5, '#a82c5c');
      dot(ctx, 0, -5, 5, '#d24a7d');
      dot(ctx, -1.5, -6.5, 1.5, '#f7b2cf');
      ctx.fillStyle = '#3d7539';
      ctx.fillRect(-1, -13, 3, 5);
      break;
    case 'meat':
    case 'cooked':
      ctx.save();
      ctx.rotate(-0.6);
      ctx.fillStyle = '#efe6d2';
      ctx.fillRect(4, -2, 10, 4);
      dot(ctx, 14, -3, 2.6, '#efe6d2');
      dot(ctx, 14, 3, 2.6, '#efe6d2');
      ctx.beginPath();
      ctx.ellipse(-3, 0, 10, 8, 0, 0, TAU);
      ctx.fillStyle = id === 'meat' ? '#d9534f' : '#a8582a';
      ctx.fill();
      ctx.fillStyle = id === 'meat' ? '#f3a39f' : '#d98a4a';
      ctx.fillRect(-8, -3, 6, 3);
      ctx.restore();
      break;
    case 'axe':
    case 'pick':
    case 'spear':
    case 'torch':
      ctx.rotate(-Math.PI / 4);
      ctx.strokeStyle = id === 'spear' ? '#c9a36b' : '#7a5230';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(id === 'spear' ? 9 : 11, 0);
      ctx.stroke();
      if (id === 'axe') {
        ctx.beginPath();
        ctx.moveTo(4, -1);
        ctx.lineTo(11, -10);
        ctx.lineTo(14, 2);
        ctx.closePath();
        ctx.fillStyle = '#4b5563';
        ctx.fill();
      } else if (id === 'pick') {
        ctx.beginPath();
        ctx.moveTo(8, -12);
        ctx.quadraticCurveTo(15, 0, 8, 12);
        ctx.lineTo(6, 0);
        ctx.closePath();
        ctx.fillStyle = '#9ca3af';
        ctx.fill();
      } else if (id === 'spear') {
        ctx.beginPath();
        ctx.moveTo(8, -4);
        ctx.lineTo(16, 0);
        ctx.lineTo(8, 4);
        ctx.closePath();
        ctx.fillStyle = '#3d4450';
        ctx.fill();
      } else {
        ctx.rotate(Math.PI / 4);
        drawFlames(ctx, 9, -6, 0.45, time);
      }
      break;
    case 'campfire':
      for (let i = 0; i < 6; i += 1) dot(ctx, Math.cos((i / 6) * TAU) * 10, 6 + Math.sin((i / 6) * TAU) * 4, 3, '#8e8c86');
      drawFlames(ctx, 0, 6, 0.6, time);
      break;
    case 'wall':
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = i === 1 ? '#8b5e34' : '#7a512c';
        ctx.fillRect(-11 + i * 8, -8, 7, 20);
        ctx.beginPath();
        ctx.moveTo(-11 + i * 8, -8);
        ctx.lineTo(-7.5 + i * 8, -14);
        ctx.lineTo(-4 + i * 8, -8);
        ctx.fill();
      }
      ctx.fillStyle = '#c9b27a';
      ctx.fillRect(-12, -1, 24, 2.5);
      break;
    case 'spikes':
      ctx.strokeStyle = '#c9a36b';
      ctx.lineWidth = 2.5;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 4, 9);
        ctx.lineTo(i * 7, -10);
        ctx.stroke();
      }
      ctx.fillStyle = '#5a4128';
      ctx.fillRect(-12, 8, 24, 4);
      break;
    case 'shelter':
      ctx.beginPath();
      ctx.moveTo(-13, -8);
      ctx.lineTo(13, -8);
      ctx.lineTo(15, 9);
      ctx.lineTo(-15, 9);
      ctx.closePath();
      ctx.fillStyle = '#7a8f45';
      ctx.fill();
      ctx.fillStyle = '#a5b562';
      ctx.fillRect(-13, -10, 26, 3);
      break;
    case 'lantern': {
      ctx.fillStyle = '#5a3a20';
      ctx.fillRect(-1.5, -6, 3, 18);
      const g = ctx.createRadialGradient(0, -8, 0, 0, -8, 12);
      g.addColorStop(0, 'rgba(191,249,255,1)');
      g.addColorStop(1, 'rgba(124,243,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-12, -20, 24, 24);
      dot(ctx, 0, -8, 4, '#bff9ff');
      break;
    }
    default:
      dot(ctx, 0, 0, 8, '#999');
  }
  ctx.restore();
}
