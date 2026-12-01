// Feedback the simulation raises and the renderer and audio read: particles, floating numbers,
// toasts, phase banners, screen shake and a queue of sounds. Uses its own random stream so effects
// never change the island's rules.
import { makeRng } from './random.js';

export class Effects {
  constructor(seed) {
    this.rng = makeRng(seed * 13 + 5);
    this.particles = [];
    this.floaters = [];
    this.toasts = [];
    this.sounds = [];
    this.bannerText = null;
    this.shakeAmount = 0;
    this.hurtFlash = 0;
  }

  update(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.grav * dt;
      p.vx *= 1 - p.drag * dt;
      p.vy *= 1 - p.drag * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.particles.length > 700) this.particles.splice(0, this.particles.length - 700);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= dt * 26;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);
    if (this.bannerText) {
      this.bannerText.life -= dt;
      if (this.bannerText.life <= 0) this.bannerText = null;
    }
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 22);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.2);
  }

  add(x, y, vx, vy, life, color, size, grav = 0, drag = 2, glow = false) {
    this.particles.push({ x, y, vx, vy, life, max: life, color, size, grav, drag, glow });
  }

  spread(n, x, y, speed, life, color, size, grav, drag, glow) {
    const r = this.rng;
    for (let i = 0; i < n; i += 1) {
      const a = r() * Math.PI * 2;
      const s = speed * (0.4 + r() * 0.8);
      this.add(x, y, Math.cos(a) * s, Math.sin(a) * s - speed * 0.3, life * (0.6 + r() * 0.6), color, size * (0.6 + r() * 0.7), grav, drag, glow);
    }
  }

  chips(x, y, color) {
    this.spread(7, x, y, 120, 0.6, color, 3.2, 380, 1.5);
  }

  leaves(x, y) {
    this.spread(16, x, y, 90, 1.4, '#5f9e4a', 3.5, 60, 2.2);
    this.spread(8, x, y, 70, 1.6, '#86c25d', 2.6, 40, 2.4);
  }

  sparks(x, y, color, n = 6) {
    this.spread(n, x, y - 6, 170, 0.45, color, 2.2, 300, 1.2, true);
  }

  hit(x, y, color, n = 9) {
    this.spread(n, x, y, 150, 0.5, color, 3, 220, 2);
  }

  dust(x, y, color, n = 3) {
    this.spread(n, x, y, 30, 0.6, color, 3, -10, 3);
  }

  smoke(x, y, n = 4) {
    for (let i = 0; i < n; i += 1) this.add(x + (this.rng() - 0.5) * 10, y, (this.rng() - 0.5) * 14, -24 - this.rng() * 20, 1.6 + this.rng(), 'rgba(90,90,96,0.55)', 6 + this.rng() * 6, -6, 0.6);
  }

  ember(x, y) {
    this.add(x + (this.rng() - 0.5) * 12, y, (this.rng() - 0.5) * 24, -40 - this.rng() * 50, 0.9 + this.rng() * 0.9, this.rng() < 0.5 ? '#ffb347' : '#ff6a2a', 1.6 + this.rng() * 1.4, -20, 0.8, true);
  }

  wisp(x, y) {
    this.add(x + (this.rng() - 0.5) * 16, y - this.rng() * 20, (this.rng() - 0.5) * 20, -20 - this.rng() * 30, 1 + this.rng(), 'rgba(124,243,255,0.8)', 2 + this.rng() * 2, -10, 1, true);
  }

  wispBurst(x, y) {
    this.spread(22, x, y - 10, 140, 1.1, '#7cf3ff', 2.6, -30, 2, true);
    this.spread(12, x, y - 10, 60, 1.4, '#1b1430', 6, -20, 2);
  }

  float(text, x, y, color, life = 1) {
    this.floaters.push({ text, x, y, color, life, max: life });
  }

  toast(text, color = '#f5f0d0') {
    this.toasts.push({ text, color, life: 3.2, max: 3.2 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  banner(title, sub) {
    this.bannerText = { title, sub, life: 4, max: 4 };
  }

  shake(amount) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  /** Queue a sound at a world point; the main loop plays and clears the queue each frame. */
  sound(name, x = null, y = null, volume = 1) {
    this.sounds.push({ name, x, y, volume });
  }
}
