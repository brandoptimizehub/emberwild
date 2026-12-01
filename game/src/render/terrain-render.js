// Paints the island's ground: chunky 4-pixel texels with ragged biome edges, baked once per chunk
// into an offscreen canvas, plus tufts, pebbles and foam; the sea's shimmer is drawn live.
import { MAP_H, MAP_W, TILE } from '../config.js';
import { valueNoise } from '../core/random.js';
import { T } from '../world/terrain.js';

const CHUNK_TILES = 8;
const CHUNK = CHUNK_TILES * TILE;
const TEXEL = 4;

/** Base RGB for each tile type, and how far noise may lighten or darken it. */
const PALETTE = {
  [T.DEEP]: [[22, 66, 98], 10],
  [T.SHALLOW]: [[44, 124, 146], 12],
  [T.SAND]: [[218, 196, 140], 14],
  [T.GRASS]: [[94, 146, 64], 18],
  [T.FOREST]: [[58, 101, 50], 14],
  [T.ROCK]: [[124, 120, 112], 16],
  [T.MARSH]: [[78, 104, 76], 14],
};

export class TerrainRenderer {
  constructor(game) {
    this.game = game;
    this.cache = new Map();
    this.minimap = null;
  }

  /** The tile at map coordinates, deep sea outside. */
  tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return T.DEEP;
    return this.game.tiles[ty * MAP_W + tx];
  }

  /** Bake one chunk: texels first, then the details that sit on them. */
  bakeChunk(cx, cy) {
    const seed = this.game.seed;
    const canvas = document.createElement('canvas');
    canvas.width = CHUNK;
    canvas.height = CHUNK;
    const g = canvas.getContext('2d');
    const n = CHUNK / TEXEL;
    const img = g.createImageData(n, n);
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const wx = cx * CHUNK + i * TEXEL;
        const wy = cy * CHUNK + j * TEXEL;
        // Jitter the lookup so biome borders fray instead of following the grid.
        const jx = (valueNoise(wx / 23, wy / 23, seed + 3) - 0.5) * 22;
        const jy = (valueNoise(wx / 23 + 9, wy / 23, seed + 4) - 0.5) * 22;
        const t = this.tileAt(Math.floor((wx + jx) / TILE), Math.floor((wy + jy) / TILE));
        const [rgb, vary] = PALETTE[t];
        const v = (valueNoise(wx / 40, wy / 40, seed + 8) - 0.5) * vary * 2 + (valueNoise(wx / 9, wy / 9, seed + 9) - 0.5) * vary;
        const k = (j * n + i) * 4;
        img.data[k] = rgb[0] + v;
        img.data[k + 1] = rgb[1] + v;
        img.data[k + 2] = rgb[2] + v * 0.7;
        img.data[k + 3] = 255;
      }
    }
    const small = document.createElement('canvas');
    small.width = n;
    small.height = n;
    small.getContext('2d').putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(small, 0, 0, CHUNK, CHUNK);
    this.decorate(g, cx, cy);
    return canvas;
  }

  /** Per-tile dressing: grass tufts, flowers, shells, cracks, shore foam. */
  decorate(g, cx, cy) {
    const seed = this.game.seed;
    for (let ty = 0; ty < CHUNK_TILES; ty += 1) {
      for (let tx = 0; tx < CHUNK_TILES; tx += 1) {
        const mx = cx * CHUNK_TILES + tx;
        const my = cy * CHUNK_TILES + ty;
        const t = this.tileAt(mx, my);
        const ox = tx * TILE;
        const oy = ty * TILE;
        const h = valueNoise(mx * 3.7, my * 5.1, seed + 21);
        const h2 = valueNoise(mx * 7.3, my * 2.9, seed + 22);
        if (t === T.GRASS || t === T.FOREST) {
          g.fillStyle = t === T.GRASS ? 'rgba(150,200,90,0.55)' : 'rgba(110,160,80,0.4)';
          for (let k = 0; k < 3; k += 1) {
            const x = ox + ((h * 97 + k * 31) % 28) + 2;
            const y = oy + ((h2 * 89 + k * 17) % 26) + 4;
            g.fillRect(x, y, 2, 5);
            g.fillRect(x + 3, y + 1, 2, 4);
          }
          if (t === T.GRASS && h > 0.78) {
            g.fillStyle = h2 > 0.5 ? '#f3e27a' : '#e9a3c9';
            g.fillRect(ox + h2 * 24 + 4, oy + h * 20 + 6, 4, 4);
          }
          if (t === T.FOREST && h > 0.7) {
            g.fillStyle = 'rgba(40,60,30,0.5)';
            g.fillRect(ox + h2 * 20 + 4, oy + h * 18 + 6, 8, 4);
          }
        } else if (t === T.SAND) {
          if (h > 0.72) {
            g.fillStyle = '#f2e6c4';
            g.fillRect(ox + h2 * 24 + 4, oy + h * 20 + 4, 4, 4);
          }
          // Foam where sand meets sea.
          const nbrs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
          g.fillStyle = 'rgba(245,250,255,0.55)';
          for (const [dx, dy] of nbrs) {
            const nt = this.tileAt(mx + dx, my + dy);
            if (nt !== T.SHALLOW && nt !== T.DEEP) continue;
            if (dx === 0) g.fillRect(ox + 2, oy + (dy < 0 ? 0 : TILE - 4), TILE - 4, 4);
            else g.fillRect(ox + (dx < 0 ? 0 : TILE - 4), oy + 2, 4, TILE - 4);
          }
        } else if (t === T.ROCK) {
          g.strokeStyle = 'rgba(60,58,54,0.55)';
          g.lineWidth = 2;
          if (h > 0.5) {
            g.beginPath();
            g.moveTo(ox + 6, oy + h2 * 20 + 6);
            g.lineTo(ox + 16, oy + h * 24 + 4);
            g.lineTo(ox + 26, oy + h2 * 16 + 10);
            g.stroke();
          }
        } else if (t === T.MARSH) {
          g.fillStyle = 'rgba(60,90,110,0.55)';
          if (h > 0.45) g.fillRect(ox + h2 * 16 + 4, oy + h * 16 + 6, 12, 6);
        }
      }
    }
  }

  chunk(cx, cy) {
    const key = cy * 1000 + cx;
    let c = this.cache.get(key);
    if (!c) {
      c = this.bakeChunk(cx, cy);
      this.cache.set(key, c);
    }
    return c;
  }

  /** Draw the ground under the view rectangle, then the sea's moving glints. */
  draw(ctx, view, time) {
    const cx0 = Math.max(-1, Math.floor(view.x / CHUNK));
    const cy0 = Math.max(-1, Math.floor(view.y / CHUNK));
    const cx1 = Math.floor((view.x + view.w) / CHUNK);
    const cy1 = Math.floor((view.y + view.h) / CHUNK);
    ctx.imageSmoothingEnabled = false;
    // Each chunk overlaps its neighbours by a pixel so no seam shows at fractional zoom.
    for (let cy = cy0; cy <= cy1; cy += 1) for (let cx = cx0; cx <= cx1; cx += 1) ctx.drawImage(this.chunk(cx, cy), cx * CHUNK, cy * CHUNK, CHUNK + 1, CHUNK + 1);
    this.drawWater(ctx, view, time);
  }

  drawWater(ctx, view, time) {
    const tx0 = Math.floor(view.x / TILE) - 1;
    const ty0 = Math.floor(view.y / TILE) - 1;
    const tx1 = Math.ceil((view.x + view.w) / TILE);
    const ty1 = Math.ceil((view.y + view.h) / TILE);
    ctx.fillStyle = 'rgba(200,235,245,0.35)';
    for (let ty = ty0; ty <= ty1; ty += 1) {
      for (let tx = tx0; tx <= tx1; tx += 1) {
        const t = this.tileAt(tx, ty);
        if (t !== T.DEEP && t !== T.SHALLOW) continue;
        const ph = (tx * 0.9 + ty * 1.7) % 6.28;
        const s = Math.sin(time * 1.6 + ph);
        if (s < 0.55) continue;
        const w = (s - 0.55) * 30;
        ctx.fillRect(tx * TILE + 8 + Math.sin(time + ty) * 4, ty * TILE + 12 + (tx % 3) * 5, w, 2);
      }
    }
  }

  /** A one-pixel-per-tile picture of the island for the minimap. */
  minimapCanvas() {
    if (this.minimap) return this.minimap;
    const c = document.createElement('canvas');
    c.width = MAP_W;
    c.height = MAP_H;
    const g = c.getContext('2d');
    const img = g.createImageData(MAP_W, MAP_H);
    for (let i = 0; i < MAP_W * MAP_H; i += 1) {
      const [rgb] = PALETTE[this.game.tiles[i]];
      img.data[i * 4] = rgb[0];
      img.data[i * 4 + 1] = rgb[1];
      img.data[i * 4 + 2] = rgb[2];
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.minimap = c;
    return c;
  }
}
