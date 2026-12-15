// Drawing units. Every class has its own silhouette, readable small: the wardens stand on round
// gold-rimmed bases in lantern blue; the Silt Court on spiked diamond bases in silt red. Over
// each unit: a health bar with its number, and chips for its statuses.
import { TILE, HEIGHT_STEP, BOARD } from './layout.js';
import { tileHeight } from './terrain.js';
import { classOf } from './unit-classes.js';
import { STATUS } from './status-effects.js';
import { COLORS, font } from './palette.js';

function body(ctx, cx, cy, color, trim, w = 12, h = 18) {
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
  ctx.beginPath();
  ctx.arc(cx, cy - h - 6, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

const SILHOUETTES = {
  'tower-shield'(ctx, cx, cy, c) {
    body(ctx, cx - 4, cy, c.body, c.trim, 11, 18);
    ctx.fillStyle = c.trim;
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy + 2);
    ctx.lineTo(cx + 2, cy - 22);
    ctx.quadraticCurveTo(cx + 10, cy - 30, cx + 18, cy - 22);
    ctx.lineTo(cx + 18, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c.dark;
    ctx.fillRect(cx + 8, cy - 18, 4, 14);
    ctx.fillRect(cx + 4, cy - 13, 12, 4);
  },
  'lantern-pole'(ctx, cx, cy, c) {
    body(ctx, cx - 3, cy, c.body, c.trim, 9, 18);
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy + 2);
    ctx.lineTo(cx + 8, cy - 36);
    ctx.lineTo(cx + 16, cy - 36);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 214, 102, 0.35)';
    ctx.beginPath();
    ctx.arc(cx + 16, cy - 28, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.fillRect(cx + 12, cy - 33, 8, 10);
  },
  crossbow(ctx, cx, cy, c) {
    body(ctx, cx - 4, cy, c.body, c.trim, 10, 16);
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 12);
    ctx.lineTo(cx + 20, cy - 12);
    ctx.stroke();
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 14, cy - 24);
    ctx.quadraticCurveTo(cx + 22, cy - 12, cx + 14, cy);
    ctx.stroke();
  },
  'flame-hood'(ctx, cx, cy, c) {
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy);
    ctx.lineTo(cx, cy - 34);
    ctx.lineTo(cx + 12, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.moveTo(cx + 15, cy - 34);
    ctx.quadraticCurveTo(cx + 24, cy - 18, cx + 15, cy - 14);
    ctx.quadraticCurveTo(cx + 6, cy - 18, cx + 15, cy - 34);
    ctx.fill();
  },
  'tar-cauldron'(ctx, cx, cy, c) {
    body(ctx, cx - 6, cy, c.body, c.trim, 11, 17);
    ctx.fillStyle = '#2a2018';
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + 10, cy - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(cx + 6, cy + 2, 3, 6);
  },
  'ring-staff'(ctx, cx, cy, c) {
    body(ctx, cx - 3, cy, c.body, c.trim, 12, 20);
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy + 2);
    ctx.lineTo(cx + 12, cy - 30);
    ctx.stroke();
    ctx.strokeStyle = '#7dffb0';
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 35, 6, 0, Math.PI * 2);
    ctx.stroke();
  },
  'mud-claw'(ctx, cx, cy, c) {
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.quadraticCurveTo(cx - 14, cy - 26, cx + 2, cy - 24);
    ctx.quadraticCurveTo(cx + 14, cy - 20, cx + 12, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 3; i += 1) {
      ctx.moveTo(cx + 10, cy - 10 + i * 4);
      ctx.lineTo(cx + 20, cy - 14 + i * 5);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffe36b';
    ctx.fillRect(cx - 4, cy - 18, 3, 3);
    ctx.fillRect(cx + 3, cy - 18, 3, 3);
  },
  'reed-bow'(ctx, cx, cy, c) {
    body(ctx, cx - 4, cy, c.body, c.trim, 7, 20);
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 36);
    ctx.quadraticCurveTo(cx + 22, cy - 18, cx + 8, cy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 36);
    ctx.lineTo(cx + 8, cy);
    ctx.stroke();
  },
  'shell-hulk'(ctx, cx, cy, c, scale = 1) {
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 17 * scale, Math.PI, 0);
    ctx.lineTo(cx + 17 * scale, cy + 2);
    ctx.lineTo(cx - 17 * scale, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c.trim;
    for (let i = -2; i <= 2; i += 1) {
      const a = Math.PI * 1.5 + i * 0.5;
      const x = cx + Math.cos(a) * 17 * scale;
      const y = cy - 4 + Math.sin(a) * 17 * scale;
      ctx.beginPath();
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7);
      ctx.lineTo(x + 3, y);
      ctx.fill();
    }
  },
  'hex-totem'(ctx, cx, cy, c) {
    body(ctx, cx - 4, cy, c.body, c.trim, 11, 16);
    ctx.strokeStyle = '#6d4c33';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 11, cy + 2);
    ctx.lineTo(cx + 11, cy - 30);
    ctx.stroke();
    ctx.fillStyle = '#9be564';
    ctx.beginPath();
    ctx.arc(cx + 11, cy - 33, 5, 0, Math.PI * 2);
    ctx.fill();
  },
  'crowned-hulk'(ctx, cx, cy, c) {
    SILHOUETTES['shell-hulk'](ctx, cx, cy, c, 1.15);
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 24);
    ctx.lineTo(cx - 9, cy - 34);
    ctx.lineTo(cx - 4, cy - 28);
    ctx.lineTo(cx, cy - 36);
    ctx.lineTo(cx + 4, cy - 28);
    ctx.lineTo(cx + 9, cy - 34);
    ctx.lineTo(cx + 9, cy - 24);
    ctx.closePath();
    ctx.fill();
  },
  'bell-abbot'(ctx, cx, cy, c) {
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 2);
    ctx.quadraticCurveTo(cx - 16, cy - 30, cx, cy - 44);
    ctx.quadraticCurveTo(cx + 16, cy - 30, cx + 22, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7fd3ff';
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 6);
    ctx.quadraticCurveTo(cx - 8, cy - 22, cx, cy - 22);
    ctx.quadraticCurveTo(cx + 8, cy - 22, cx + 9, cy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d7f4ff';
    ctx.fillRect(cx - 5, cy - 36, 3, 3);
    ctx.fillRect(cx + 2, cy - 36, 3, 3);
  },
};

function sideColors(unit) {
  return unit.side === 'wardens'
    ? { body: COLORS.warden, dark: COLORS.wardenDark, trim: COLORS.wardenTrim }
    : { body: COLORS.court, dark: COLORS.courtDark, trim: COLORS.courtTrim };
}

/** The side's base: a round gold-rimmed disc for wardens, a spiked diamond for the Court. */
function drawBase(ctx, unit, cx, cy, big) {
  const c = sideColors(unit);
  ctx.fillStyle = c.dark;
  ctx.strokeStyle = c.trim;
  ctx.lineWidth = 2.5;
  const s = big ? 1.25 : 1;
  ctx.beginPath();
  if (unit.side === 'wardens') ctx.ellipse(cx, cy, 20 * s, 8 * s, 0, 0, Math.PI * 2);
  else {
    ctx.moveTo(cx - 23 * s, cy);
    ctx.lineTo(cx, cy - 10 * s);
    ctx.lineTo(cx + 23 * s, cy);
    ctx.lineTo(cx, cy + 10 * s);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
}

/** Draw one unit's figure at screen point (cx, cy), the centre of its base. */
export function drawUnitFigure(ctx, unit, cx, cy, scale = 1) {
  const def = classOf(unit);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  drawBase(ctx, unit, 0, 0, def.boss || def.elite);
  const s = def.boss ? 1.3 : 1;
  ctx.scale(s, s);
  SILHOUETTES[def.shape](ctx, 0, 0, sideColors(unit));
  ctx.restore();
}

function drawHealthBar(ctx, unit, cx, top) {
  const w = 44;
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(6, 10, 12, 0.85)';
  ctx.fillRect(x - 1, top - 1, w + 2, 9);
  ctx.fillStyle = unit.side === 'wardens' ? COLORS.hpGood : COLORS.hpFoe;
  ctx.fillRect(x, top, (w * unit.hp) / unit.maxHp, 7);
  ctx.font = font(12, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6, 10, 12, 0.85)';
  ctx.fillRect(x + w + 1, top - 3, 18, 13);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(unit.hp), x + w + 3, top + 4);
}

function drawStatusChips(ctx, unit, cx, y) {
  let x = cx - 22;
  for (const s of unit.statuses) {
    const def = STATUS[s.id];
    ctx.fillStyle = def.color;
    ctx.fillRect(x, y, 30, 14);
    ctx.fillStyle = '#10161a';
    ctx.font = font(10, 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.short, x + 15, y + 7.5);
    x += 32;
  }
}

/**
 * Every living (or just-fallen) unit, back row first. `motion` gives each unit's drawn tile
 * position, shake and fade; `selectedId` gets the lantern ring.
 */
export function drawUnits(ctx, battle, motion, selectedId, time) {
  const list = battle.units.filter((u) => u.hp > 0 || motion.fading(u.id)).map((u) => ({ u, at: motion.positionOf(u) }));
  list.sort((a, b) => a.at.y - b.at.y);
  for (const { u, at } of list) {
    const h = tileHeight(battle, Math.round(at.x), Math.round(at.y));
    const cx = BOARD.x + at.x * TILE + TILE / 2 + at.shake;
    const cy = BOARD.y + at.y * TILE + TILE * 0.72 - h * HEIGHT_STEP - at.hop;
    ctx.save();
    ctx.globalAlpha = at.alpha * (battle.phase === 'wardens' && u.side === 'wardens' && u.acted ? 0.6 : 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy + 4, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (u.id === selectedId) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 25 + Math.sin(time * 5) * 2, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawUnitFigure(ctx, u, cx, cy, 1.25);
    if (u.hp > 0) {
      drawHealthBar(ctx, u, cx - 8, cy - 66);
      if (u.statuses.length) drawStatusChips(ctx, u, cx, cy + 10);
    }
    ctx.restore();
  }
}
