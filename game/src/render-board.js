// The battlefield: tiles as raised blocks with a mark per terrain, then flood, tar and fire.
import { GRID_COLS, GRID_ROWS, tileKey } from './grid.js';
import { HEIGHT_STEP, TILE, tileToScreen } from './layout.js';
import { TERRAIN, isFlooded, tideForecast } from './terrain.js';
import { COLORS, TERRAIN_COLORS } from './palette.js';

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * amount)));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

/** A small seeded jitter per tile so decorations do not repeat in lockstep. */
function jitter(x, y, i) {
  const v = Math.sin(x * 12.9898 + y * 78.233 + i * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

function grassTufts(ctx, x, y, gx, gy) {
  ctx.strokeStyle = 'rgba(40, 96, 30, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 3; i += 1) {
    const bx = x + 8 + jitter(gx, gy, i + 40) * 40;
    const by = y + 12 + jitter(gx, gy, i + 50) * 36;
    ctx.moveTo(bx - 3, by);
    ctx.lineTo(bx - 1, by - 5);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + 1, by - 7);
    ctx.moveTo(bx + 3, by);
    ctx.lineTo(bx + 4, by - 4);
  }
  ctx.stroke();
}

const DECORATE = {
  meadow: grassTufts,
  rise: grassTufts,
  reeds(ctx, x, y, gx, gy) {
    ctx.strokeStyle = '#2f6b33';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const bx = x + 8 + jitter(gx, gy, i) * 40;
      const by = y + 20 + jitter(gx, gy, i + 9) * 30;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 10, bx + 1, by - 18);
      ctx.stroke();
      ctx.fillStyle = '#7a5a33';
      ctx.fillRect(bx - 1, by - 22, 3, 6);
    }
  },
  thicket(ctx, x, y, gx, gy) {
    for (let i = 0; i < 3; i += 1) {
      const cx = x + 12 + i * 15 + jitter(gx, gy, i) * 6;
      const cy = y + 18 + (i % 2) * 16;
      ctx.fillStyle = i % 2 ? '#1d5a2a' : '#246b32';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx + 10, cy + 10);
      ctx.lineTo(cx - 10, cy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4a3423';
      ctx.fillRect(cx - 2, cy + 10, 4, 5);
    }
  },
  crag(ctx, x, y, gx, gy) {
    ctx.fillStyle = '#9c8a6c';
    ctx.strokeStyle = '#5e5546';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 2; i += 1) {
      const cx = x + 16 + i * 22 + jitter(gx, gy, i) * 4;
      const cy = y + 22 + i * 12;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 8);
      ctx.lineTo(cx - 5, cy - 7);
      ctx.lineTo(cx + 6, cy - 9);
      ctx.lineTo(cx + 11, cy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  },
  ruins(ctx, x, y, gx, gy) {
    ctx.fillStyle = '#8f8a7c';
    ctx.strokeStyle = '#4b4a42';
    ctx.lineWidth = 1.5;
    const blocks = [[6, 30, 18, 12], [26, 34, 14, 10], [38, 12, 10, 26], [10, 10, 12, 10]];
    blocks.forEach(([bx, by, w, h], i) => {
      if (jitter(gx, gy, i) < 0.15) return;
      ctx.fillRect(x + bx, y + by, w, h);
      ctx.strokeRect(x + bx, y + by, w, h);
    });
  },
  wall(ctx, x, y) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    for (let r = 0; r < 4; r += 1) {
      ctx.beginPath();
      ctx.moveTo(x, y + 14 * r);
      ctx.lineTo(x + TILE, y + 14 * r);
      ctx.stroke();
      for (let c = 0; c < 3; c += 1) {
        const bx = x + c * 20 + (r % 2 ? 10 : 0);
        ctx.beginPath();
        ctx.moveTo(bx, y + 14 * r);
        ctx.lineTo(bx, y + 14 * r + 14);
        ctx.stroke();
      }
    }
  },
  deep(ctx, x, y, gx, gy, t) {
    ctx.strokeStyle = 'rgba(210, 236, 255, 0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const wy = y + 12 + i * 16;
      const off = Math.sin(t * 1.5 + gx + i) * 3;
      ctx.beginPath();
      ctx.moveTo(x + 8 + off, wy);
      ctx.quadraticCurveTo(x + 18 + off, wy - 6, x + 28 + off, wy);
      ctx.quadraticCurveTo(x + 38 + off, wy + 6, x + 48 + off, wy);
      ctx.stroke();
    }
  },
  shallows(ctx, x, y, gx, gy, t) {
    ctx.strokeStyle = 'rgba(210, 245, 255, 0.5)';
    ctx.lineWidth = 1.5;
    const r = 8 + ((t * 6 + gx * 3 + gy * 5) % 10);
    ctx.beginPath();
    ctx.ellipse(x + 28, y + 30, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  },
  mud(ctx, x, y, gx, gy) {
    ctx.fillStyle = '#6e4d2b';
    for (let i = 0; i < 8; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x + 6 + jitter(gx, gy, i) * 44, y + 6 + jitter(gx, gy, i + 20) * 44, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  bramble(ctx, x, y, gx, gy) {
    ctx.strokeStyle = '#4d1f45';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i += 1) {
      const cx = x + 12 + jitter(gx, gy, i) * 32;
      const cy = y + 12 + jitter(gx, gy, i + 5) * 32;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 6);
      ctx.lineTo(cx + 6, cy + 6);
      ctx.moveTo(cx + 6, cy - 6);
      ctx.lineTo(cx - 6, cy + 6);
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 8);
      ctx.stroke();
    }
  },
  beacon(ctx, x, y, gx, gy, t) {
    ctx.fillStyle = '#3a3226';
    ctx.fillRect(x + 20, y + 26, 16, 18);
    ctx.fillStyle = COLORS.gold;
    const flick = 1 + Math.sin(t * 9) * 0.12;
    ctx.beginPath();
    ctx.moveTo(x + 28, y + 6 - 4 * flick);
    ctx.quadraticCurveTo(x + 40, y + 20, x + 28, y + 28);
    ctx.quadraticCurveTo(x + 16, y + 20, x + 28, y + 6 - 4 * flick);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 207, 90, 0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
  },
};

function drawFlame(ctx, cx, cy, s, t) {
  const f = 1 + Math.sin(t * 11 + cx) * 0.15;
  ctx.fillStyle = '#ff7a2e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16 * s * f);
  ctx.quadraticCurveTo(cx + 10 * s, cy, cx, cy + 6 * s);
  ctx.quadraticCurveTo(cx - 10 * s, cy, cx, cy - 16 * s * f);
  ctx.fill();
  ctx.fillStyle = '#ffd36b';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8 * s * f);
  ctx.quadraticCurveTo(cx + 5 * s, cy, cx, cy + 4 * s);
  ctx.quadraticCurveTo(cx - 5 * s, cy, cx, cy - 8 * s * f);
  ctx.fill();
}

/** Paint every tile, back row first, then the flood, tar and fire over them. */
export function drawBoard(ctx, battle, time) {
  const f = tideForecast(battle);
  const floodsNext = battle.tideLevel === 0 && f.roundsLeft === 1;
  for (let gy = 0; gy < GRID_ROWS; gy += 1) {
    for (let gx = 0; gx < GRID_COLS; gx += 1) {
      const t = TERRAIN[battle.map[gy][gx]];
      const p = tileToScreen(gx, gy, t.height);
      const [a, b] = TERRAIN_COLORS[t.id];
      const base = (gx + gy) % 2 ? a : b;
      if (t.height > 0) {
        const face = t.height * HEIGHT_STEP;
        ctx.fillStyle = shade(a, 0.58);
        ctx.fillRect(p.x, p.y + TILE, TILE, face);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        for (let i = 1; i < t.height; i += 1) ctx.fillRect(p.x, p.y + TILE + i * HEIGHT_STEP, TILE, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(p.x, p.y + TILE + face - 2, TILE, 2);
      }
      ctx.fillStyle = base;
      ctx.fillRect(p.x, p.y, TILE, TILE);
      if (t.height > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.30)';
        ctx.fillRect(p.x, p.y, TILE, 3);
        ctx.fillRect(p.x, p.y, 2, TILE);
      }
      const deco = DECORATE[t.id];
      if (deco) deco(ctx, p.x, p.y, gx, gy, time);
      if (isFlooded(battle, gx, gy) && t.id !== 'shallows') {
        ctx.fillStyle = COLORS.flood;
        ctx.fillRect(p.x, p.y, TILE, TILE);
        ctx.strokeStyle = 'rgba(235, 248, 255, 0.85)';
        ctx.lineWidth = 2;
        for (const row of [18, 40]) {
          const wy = p.y + row + Math.sin(time * 2 + gx + row) * 2;
          ctx.beginPath();
          ctx.moveTo(p.x + 6, wy);
          ctx.quadraticCurveTo(p.x + 17, wy - 6, p.x + 28, wy);
          ctx.quadraticCurveTo(p.x + 39, wy + 6, p.x + 50, wy);
          ctx.stroke();
        }
      }
      if (floodsNext && t.height === 0 && !t.water && !t.wet) {
        ctx.fillStyle = 'rgba(38, 128, 214, 0.34)';
        ctx.fillRect(p.x, p.y + TILE - 16, TILE, 16);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x + 8, p.y + TILE - 8);
        ctx.quadraticCurveTo(p.x + 18, p.y + TILE - 14, p.x + 28, p.y + TILE - 8);
        ctx.quadraticCurveTo(p.x + 38, p.y + TILE - 2, p.x + 48, p.y + TILE - 8);
        ctx.stroke();
      }
      const key = tileKey(gx, gy);
      if (battle.tar.has(key)) {
        ctx.fillStyle = 'rgba(28, 20, 14, 0.78)';
        for (let i = 0; i < 4; i += 1) {
          ctx.beginPath();
          ctx.ellipse(p.x + 14 + (i % 2) * 26, p.y + 16 + Math.floor(i / 2) * 24, 13, 9, i, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (battle.fire.has(key)) {
        ctx.fillStyle = 'rgba(255, 110, 40, 0.30)';
        ctx.fillRect(p.x, p.y, TILE, TILE);
        drawFlame(ctx, p.x + 16, p.y + 34, 1, time);
        drawFlame(ctx, p.x + 38, p.y + 28, 1.2, time + 1);
      }
      ctx.strokeStyle = 'rgba(20, 40, 24, 0.32)';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x + 0.5, p.y + 0.5, TILE - 1, TILE - 1);
    }
  }
}
