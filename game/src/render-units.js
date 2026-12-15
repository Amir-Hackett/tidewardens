// Drawing units. Every class has its own silhouette, told by what it carries (a tower shield, a
// lantern on a pole, a crossbow, a raised torch, a tar barrel, a healer's staff; a small blob, a
// slinger, an armoured dome, a hooked staff, a crown, a bell). Wardens stand on round gold-rimmed
// bases in lantern blue; the Silt Court on spiked diamond bases in silt red. Each figure is baked
// once with a dark outline and drawn large, with a health bar above and status pips beside it.
import { TILE, HEIGHT_STEP, BOARD } from './layout.js';
import { tileHeight } from './terrain.js';
import { classOf } from './unit-classes.js';
import { STATUS } from './status-effects.js';
import { COLORS, font } from './palette.js';

const INK = '#12161a';

function body(ctx, cx, cy, color, trim, w = 12, h = 18, head = 7) {
  ctx.fillStyle = color;
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - w, cy);
  ctx.lineTo(cx - w * 0.6, cy - h);
  ctx.lineTo(cx + w * 0.6, cy - h);
  ctx.lineTo(cx + w, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f1d9b8';
  ctx.beginPath();
  ctx.arc(cx, cy - h - head + 1, head, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function flame(ctx, cx, cy, s) {
  ctx.fillStyle = '#ff7a2e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16 * s);
  ctx.quadraticCurveTo(cx + 10 * s, cy - 2 * s, cx, cy + 4 * s);
  ctx.quadraticCurveTo(cx - 10 * s, cy - 2 * s, cx, cy - 16 * s);
  ctx.fill();
  ctx.fillStyle = '#ffe07a';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8 * s);
  ctx.quadraticCurveTo(cx + 5 * s, cy, cx, cy + 3 * s);
  ctx.quadraticCurveTo(cx - 5 * s, cy, cx, cy - 8 * s);
  ctx.fill();
}

const SILHOUETTES = {
  /** Bulwark: a tall tower shield covering the whole front. */
  'tower-shield'(ctx, cx, cy, c) {
    body(ctx, cx - 6, cy, c.body, c.trim, 11, 20);
    ctx.fillStyle = '#c9d6dc';
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy + 2);
    ctx.lineTo(cx - 2, cy - 30);
    ctx.quadraticCurveTo(cx + 9, cy - 38, cx + 20, cy - 30);
    ctx.lineTo(cx + 20, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c.body;
    ctx.fillRect(cx + 7, cy - 28, 4, 26);
    ctx.fillRect(cx + 1, cy - 18, 16, 4);
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(cx + 9, cy - 16, 3.5, 0, Math.PI * 2);
    ctx.fill();
  },
  /** Lamplighter: a slim figure under a tall pole with a glowing lantern hung from it. */
  'lantern-pole'(ctx, cx, cy, c) {
    body(ctx, cx - 5, cy, c.body, c.trim, 9, 18);
    ctx.strokeStyle = '#5b3d24';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy + 2);
    ctx.lineTo(cx + 6, cy - 46);
    ctx.lineTo(cx + 20, cy - 46);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 220, 110, 0.55)';
    ctx.beginPath();
    ctx.arc(cx + 20, cy - 34, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.gold;
    ctx.strokeStyle = '#5b3d24';
    ctx.lineWidth = 2;
    ctx.fillRect(cx + 15, cy - 41, 10, 13);
    ctx.strokeRect(cx + 15, cy - 41, 10, 13);
  },
  /** Arbalest: a wide crossbow held level across the body. */
  crossbow(ctx, cx, cy, c) {
    body(ctx, cx - 6, cy, c.body, c.trim, 10, 18);
    ctx.strokeStyle = '#5b3d24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 14);
    ctx.lineTo(cx + 24, cy - 14);
    ctx.stroke();
    ctx.strokeStyle = '#d8dee2';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + 15, cy - 32);
    ctx.quadraticCurveTo(cx + 27, cy - 14, cx + 15, cy + 4);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + 15, cy - 32);
    ctx.lineTo(cx + 8, cy - 14);
    ctx.lineTo(cx + 15, cy + 4);
    ctx.stroke();
  },
  /** Kindler: a pointed hood and a torch raised high with a big flame. */
  'flame-hood'(ctx, cx, cy, c) {
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.lineTo(cx - 3, cy - 38);
    ctx.lineTo(cx + 9, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a2a33';
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 24, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5b3d24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 8);
    ctx.lineTo(cx + 17, cy - 34);
    ctx.stroke();
    flame(ctx, cx + 18, cy - 38, 1.15);
  },
  /** Tarwright: a squat figure beside a big hooped tar barrel. */
  'tar-cauldron'(ctx, cx, cy, c) {
    body(ctx, cx - 9, cy, c.body, c.trim, 10, 16);
    ctx.fillStyle = '#6b4a2c';
    ctx.strokeStyle = '#2a1c10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 1, cy + 2);
    ctx.quadraticCurveTo(cx - 2, cy - 12, cx + 2, cy - 26);
    ctx.lineTo(cx + 22, cy - 26);
    ctx.quadraticCurveTo(cx + 26, cy - 12, cx + 23, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#c7c0b0';
    ctx.lineWidth = 2.5;
    for (const hy of [-19, -6]) {
      ctx.beginPath();
      ctx.moveTo(cx + 0.5, cy + hy);
      ctx.lineTo(cx + 23.5, cy + hy);
      ctx.stroke();
    }
    ctx.fillStyle = '#1b130c';
    ctx.beginPath();
    ctx.ellipse(cx + 12, cy - 26, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  /** Mender: a wide robe and a tall staff topped with a green cross. */
  'ring-staff'(ctx, cx, cy, c) {
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 17, cy + 1);
    ctx.quadraticCurveTo(cx - 8, cy - 14, cx - 7, cy - 22);
    ctx.lineTo(cx + 5, cy - 22);
    ctx.quadraticCurveTo(cx + 6, cy - 14, cx + 11, cy + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f1d9b8';
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 28, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e9e2cf';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + 15, cy + 2);
    ctx.lineTo(cx + 15, cy - 40);
    ctx.stroke();
    ctx.fillStyle = '#5dff9b';
    ctx.fillRect(cx + 12, cy - 50, 6, 16);
    ctx.fillRect(cx + 7, cy - 45, 16, 6);
  },
  /** Mireling: a small low mud blob with claws and yellow eyes. */
  'mud-claw'(ctx, cx, cy, c) {
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 15, cy + 1);
    ctx.quadraticCurveTo(cx - 16, cy - 22, cx, cy - 22);
    ctx.quadraticCurveTo(cx + 16, cy - 22, cx + 15, cy + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(cx + s * 14, cy - 6);
      ctx.lineTo(cx + s * 22, cy - 12);
      ctx.moveTo(cx + s * 14, cy - 2);
      ctx.lineTo(cx + s * 22, cy - 4);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffe36b';
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 13, 3, 0, Math.PI * 2);
    ctx.arc(cx + 5, cy - 13, 3, 0, Math.PI * 2);
    ctx.fill();
  },
  /** Bogshot: a thin slinger whirling a stone overhead. */
  'reed-bow'(ctx, cx, cy, c) {
    body(ctx, cx - 4, cy, c.body, c.trim, 8, 22, 6);
    ctx.strokeStyle = '#e8d5a8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 22);
    ctx.lineTo(cx + 12, cy - 42);
    ctx.stroke();
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.ellipse(cx + 12, cy - 42, 13, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d0c8b8';
    ctx.beginPath();
    ctx.arc(cx + 25, cy - 42, 4, 0, Math.PI * 2);
    ctx.fill();
  },
  /** Shellback: a wide, low armoured dome ringed with spikes. */
  'shell-hulk'(ctx, cx, cy, c, scale = 1) {
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 22 * scale, Math.PI, 0);
    ctx.lineTo(cx + 22 * scale, cy + 2);
    ctx.lineTo(cx - 22 * scale, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 13 * scale, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = c.trim;
    for (let i = -2; i <= 2; i += 1) {
      const a = Math.PI * 1.5 + i * 0.55;
      const x = cx + Math.cos(a) * 22 * scale;
      const y = cy - 2 + Math.sin(a) * 22 * scale;
      ctx.beginPath();
      ctx.moveTo(x - Math.sin(a) * 4, y + Math.cos(a) * 4);
      ctx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
      ctx.lineTo(x + Math.sin(a) * 4, y - Math.cos(a) * 4);
      ctx.fill();
    }
  },
  /** Murk Hexer: a hunched figure with a hooked staff and a green orb. */
  'hex-totem'(ctx, cx, cy, c) {
    body(ctx, cx - 6, cy, c.body, c.trim, 12, 16, 6);
    ctx.strokeStyle = '#7a5434';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy + 2);
    ctx.lineTo(cx + 12, cy - 38);
    ctx.quadraticCurveTo(cx + 12, cy - 48, cx + 20, cy - 46);
    ctx.quadraticCurveTo(cx + 26, cy - 42, cx + 21, cy - 37);
    ctx.stroke();
    ctx.fillStyle = '#9be564';
    ctx.beginPath();
    ctx.arc(cx + 21, cy - 33, 5, 0, Math.PI * 2);
    ctx.fill();
  },
  /** Quarry-Lord Vashk: a big armoured dome wearing a gold crown. */
  'crowned-hulk'(ctx, cx, cy, c) {
    SILHOUETTES['shell-hulk'](ctx, cx, cy, c, 1.1);
    ctx.fillStyle = COLORS.gold;
    ctx.strokeStyle = '#6b4a10';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 26);
    ctx.lineTo(cx - 12, cy - 40);
    ctx.lineTo(cx - 6, cy - 32);
    ctx.lineTo(cx, cy - 44);
    ctx.lineTo(cx + 6, cy - 32);
    ctx.lineTo(cx + 12, cy - 40);
    ctx.lineTo(cx + 12, cy - 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
  /** The Drowned Abbot: a great bell-shaped robe with its clapper and a pale face. */
  'bell-abbot'(ctx, cx, cy, c) {
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 2);
    ctx.quadraticCurveTo(cx - 18, cy - 30, cx - 8, cy - 40);
    ctx.quadraticCurveTo(cx, cy - 48, cx + 8, cy - 40);
    ctx.quadraticCurveTo(cx + 18, cy - 30, cx + 24, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffcf5a';
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fd3ff';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 26, 8, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(cx - 5, cy - 29, 3, 4);
    ctx.fillRect(cx + 2, cy - 29, 3, 4);
  },
};

function sideColors(unit) {
  return unit.side === 'wardens'
    ? { body: COLORS.warden, dark: COLORS.wardenDark, trim: COLORS.wardenTrim }
    : { body: COLORS.court, dark: COLORS.courtDark, trim: COLORS.courtTrim };
}

/** The side's base: a round gold-rimmed disc for wardens, a spiked diamond for the Court. */
function drawBase(ctx, side, cx, cy, big) {
  const c = side === 'wardens' ? { dark: COLORS.wardenDark, trim: COLORS.wardenTrim } : { dark: COLORS.courtDark, trim: COLORS.court };
  ctx.fillStyle = c.dark;
  ctx.strokeStyle = c.trim;
  ctx.lineWidth = 2.5;
  const s = big ? 1.2 : 1;
  ctx.beginPath();
  if (side === 'wardens') ctx.ellipse(cx, cy, 20 * s, 7 * s, 0, 0, Math.PI * 2);
  else {
    ctx.moveTo(cx - 24 * s, cy);
    ctx.lineTo(cx, cy - 9 * s);
    ctx.lineTo(cx + 24 * s, cy);
    ctx.lineTo(cx, cy + 9 * s);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
}

const BAKE = 3;
const BAKE_W = 72;
const BAKE_H = 80;
const BAKE_FOOT = 64;
const baked = new Map();

/** One figure drawn at bake size with a crisp dark outline, cached per class and side. */
function bakedFigure(unit) {
  const def = classOf(unit);
  const key = `${def.shape}|${unit.side}`;
  if (baked.has(key)) return baked.get(key);
  const make = () => {
    const c = document.createElement('canvas');
    c.width = BAKE_W * BAKE;
    c.height = BAKE_H * BAKE;
    return c;
  };
  const raw = make();
  const r = raw.getContext('2d');
  r.scale(BAKE, BAKE);
  r.translate(BAKE_W / 2, BAKE_FOOT);
  drawBase(r, unit.side, 0, 0, def.boss || def.elite);
  const s = def.boss ? 1.2 : 1;
  r.scale(s, s);
  SILHOUETTES[def.shape](r, 0, 0, sideColors(unit));
  const out = make();
  const o = out.getContext('2d');
  const k = 2 * BAKE;
  o.filter = `drop-shadow(${k}px 0 0 ${INK}) drop-shadow(-${k}px 0 0 ${INK}) drop-shadow(0 ${k}px 0 ${INK}) drop-shadow(0 -${k}px 0 ${INK})`;
  o.drawImage(raw, 0, 0);
  baked.set(key, out);
  return out;
}

/** Draw one unit's figure at screen point (cx, cy), the centre of its base. */
export function drawUnitFigure(ctx, unit, cx, cy, scale = 1) {
  const img = bakedFigure(unit);
  ctx.drawImage(img, cx - (BAKE_W / 2) * scale, cy - BAKE_FOOT * scale, BAKE_W * scale, BAKE_H * scale);
}

/** The scale units are drawn at on the board: the figure fills most of its tile. */
export const BOARD_FIGURE_SCALE = 1.3;

function drawHealthBar(ctx, unit, cx, top) {
  const w = 40;
  const x = cx - w / 2 - 6;
  ctx.fillStyle = INK;
  ctx.fillRect(x - 2, top - 2, w + 4, 10);
  ctx.fillStyle = '#3a3f44';
  ctx.fillRect(x, top, w, 6);
  ctx.fillStyle = unit.side === 'wardens' ? COLORS.hpGood : COLORS.hpFoe;
  ctx.fillRect(x, top, (w * unit.hp) / unit.maxHp, 6);
  ctx.font = font(12, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.fillRect(x + w + 2, top - 5, 20, 15);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(unit.hp), x + w + 12, top + 3);
}

/** A column of round status pips beside the figure, each with its initial. */
function drawStatusPips(ctx, unit, cx, cy) {
  let y = cy - 40;
  for (const s of unit.statuses) {
    const def = STATUS[s.id];
    ctx.fillStyle = def.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + 29, y, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = font(10, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.short[0], cx + 29, y + 0.5);
    y += 16;
  }
}

/** Where a unit's base sits on screen for a drawn tile position. */
export function unitScreenPoint(battle, at) {
  const h = tileHeight(battle, Math.round(at.x), Math.round(at.y));
  return { x: BOARD.x + at.x * TILE + TILE / 2, y: BOARD.y + at.y * TILE + TILE * 0.8 - h * HEIGHT_STEP };
}

/**
 * Every living (or just-fallen) unit, back row first. `motion` gives each unit's drawn tile
 * position, shake and fade; `selectedId` gets the lantern ring.
 */
export function drawUnits(ctx, battle, motion, selectedId, time) {
  const list = battle.units.filter((u) => u.hp > 0 || motion.fading(u.id)).map((u) => ({ u, at: motion.positionOf(u) }));
  list.sort((a, b) => a.at.y - b.at.y);
  for (const { u, at } of list) {
    const p = unitScreenPoint(battle, at);
    const cx = p.x + at.shake;
    const cy = p.y - at.hop;
    ctx.save();
    ctx.globalAlpha = at.alpha * (battle.phase === 'wardens' && u.side === 'wardens' && u.acted ? 0.55 : 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy + 3, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (u.id === selectedId) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 26 + Math.sin(time * 5) * 2, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawUnitFigure(ctx, u, cx, cy, BOARD_FIGURE_SCALE);
    if (u.hp > 0) {
      drawHealthBar(ctx, u, cx, cy - 72);
      if (u.statuses.length) drawStatusPips(ctx, u, cx, cy);
    }
    ctx.restore();
  }
}
