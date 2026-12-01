// Darkness, light and weather over the world. The dark is a tinted layer with every light cut out of
// it; warm and cold glows are then added on top, followed by fog banks, rain and lightning.

export class Lighting {
  constructor() {
    this.dark = document.createElement('canvas');
    this.fog = makeFogTexture();
    this.drops = [];
  }

  /**
   * Shade the screen. `toScreen(x, y)` maps world to screen pixels, `zoom` is the world scale,
   * `clock` and `weather` describe the sky and `lights` the frame's light sources.
   */
  draw(ctx, w, h, toScreen, zoom, clock, weather, lights, time) {
    const scale = 0.5;
    const dw = Math.ceil(w * scale);
    const dh = Math.ceil(h * scale);
    if (this.dark.width !== dw || this.dark.height !== dh) {
      this.dark.width = dw;
      this.dark.height = dh;
    }
    const g = this.dark.getContext('2d');
    const [r, gg, b] = clock.tint;
    const alpha = Math.min(0.86, clock.darkness + weather.rain * 0.12 + weather.fog * 0.08);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, dw, dh);
    g.fillStyle = `rgba(${r},${gg},${b},${alpha})`;
    g.fillRect(0, 0, dw, dh);

    // Cut each light out of the dark.
    g.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const [sx, sy] = toScreen(l.x, l.y);
      const rad = l.radius * zoom * scale * (l.faint ? 0.6 : 1);
      if (sx * scale + rad < 0 || sy * scale + rad < 0 || sx * scale - rad > dw || sy * scale - rad > dh) continue;
      const grad = g.createRadialGradient(sx * scale, sy * scale, 0, sx * scale, sy * scale, rad);
      const core = l.faint ? 0.35 : 1;
      grad.addColorStop(0, `rgba(0,0,0,${core})`);
      grad.addColorStop(0.55, `rgba(0,0,0,${core * 0.75})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(sx * scale - rad, sy * scale - rad, rad * 2, rad * 2);
    }
    ctx.drawImage(this.dark, 0, 0, w, h);

    // Coloured glow: warm fires, cold lanterns. Stronger the darker it is.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowK = 0.1 + clock.darkness * 0.2;
    for (const l of lights) {
      if (l.faint || (!l.warm && !l.repels)) continue;
      const [sx, sy] = toScreen(l.x, l.y);
      const rad = l.radius * zoom * 0.8;
      if (sx + rad < 0 || sy + rad < 0 || sx - rad > w || sy - rad > h) continue;
      const [cr, cg, cb] = l.color;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      grad.addColorStop(0, `rgba(${cr},${cg},${cb},${glowK * (l.warm ? 1 : 0.45)})`);
      grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
    }
    ctx.restore();
  }

  /** Soft cloud shadows sliding over the island with the wind; strongest at noon under broken sky. */
  drawCloudShadows(ctx, w, h, camX, camY, zoom, time, darkness, weather) {
    const amount = (1 - Math.min(1, darkness * 1.6)) * (0.55 + weather.rain * 0.3);
    if (amount <= 0.02) return;
    if (!this.clouds) this.clouds = makeCloudTexture();
    const tw = this.clouds.width * zoom;
    const drift = time * (10 + weather.wind * 30);
    const ox = -((camX * 1 - drift + 100000) % tw) - tw;
    const oy = -((camY * 1 - drift * 0.4 + 100000) % tw) - tw;
    ctx.save();
    ctx.globalAlpha = amount;
    for (let y = oy; y < h; y += tw) for (let x = ox; x < w; x += tw) ctx.drawImage(this.clouds, x, y, tw, tw);
    ctx.restore();
  }

  /** Drifting fog banks, slanted rain with splashes, and the white of a lightning strike. */
  drawWeather(ctx, w, h, weather, camX, camY, time, dt, darkness = 0) {
    if (weather.fog > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.75, weather.fog) * (1 - darkness * 0.6);
      const tw = this.fog.width;
      const ox = -((camX * 0.6 + time * 14) % tw) - tw;
      const oy = -((camY * 0.6 + time * 5) % tw) - tw;
      for (let y = oy; y < h; y += tw) for (let x = ox; x < w; x += tw) ctx.drawImage(this.fog, x, y);
      ctx.restore();
    }
    const want = Math.floor(weather.rain * 310);
    while (this.drops.length < want) this.drops.push({ x: Math.random() * w, y: Math.random() * h, z: 0.5 + Math.random() * 0.8 });
    if (this.drops.length > want) this.drops.length = want;
    if (want > 0) {
      const slant = Math.cos(weather.windAngle) * weather.wind * 0.6;
      ctx.strokeStyle = 'rgba(190,215,235,0.48)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (const d of this.drops) {
        d.y += 900 * d.z * dt;
        d.x += 900 * d.z * slant * dt;
        if (d.y > h || d.x > w + 20 || d.x < -20) {
          d.y = -10 - Math.random() * 40;
          d.x = Math.random() * w;
        }
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - slant * 14 * d.z, d.y - 14 * d.z);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(210,230,245,0.45)';
      for (let i = 0; i < want / 6; i += 1) {
        const x = (Math.sin(i * 91.7 + time * 3.1) * 0.5 + 0.5) * w;
        const y = (Math.cos(i * 37.3 + time * 2.3) * 0.5 + 0.5) * h;
        ctx.fillRect(x, y, 3, 1);
      }
    }
    if (weather.flash > 0) {
      ctx.fillStyle = `rgba(230,240,255,${weather.flash * 0.55})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}

/** A tileable texture of a few large, soft, dark-blue cloud shadows. */
function makeCloudTexture() {
  const size = 900;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5; i += 1) {
    const cx = rnd() * size;
    const cy = rnd() * size;
    for (let k = 0; k < 6; k += 1) {
      const x = cx + (rnd() - 0.5) * 220;
      const y = cy + (rnd() - 0.5) * 120;
      const r = 90 + rnd() * 90;
      for (const [dx, dy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        grad.addColorStop(0, 'rgba(10,20,40,0.13)');
        grad.addColorStop(1, 'rgba(10,20,40,0)');
        g.fillStyle = grad;
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }
  return c;
}

/** A tileable texture of soft white fog blobs. */
function makeFogTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i += 1) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 60 + rnd() * 110;
    for (const [dx, dy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
      const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      grad.addColorStop(0, 'rgba(210,220,230,0.22)');
      grad.addColorStop(1, 'rgba(210,220,230,0)');
      g.fillStyle = grad;
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  return c;
}
