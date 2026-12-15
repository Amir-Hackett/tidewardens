// Range overlays that keep the board readable: a tinted move region, one thin red attack outline,
// brackets only on targets, the path arrow, and the hit tag beside its target.
import { TILE, tileCentre, tileToScreen } from './layout.js';
import { tileHeight } from './terrain.js';
import { COLORS } from './palette.js';
import { pathTo, reachableTiles, unitAt } from './movement-range.js';
import { canStrike, threatTiles } from './attack-range.js';
import { tileKey } from './grid.js';
import { abilityOf, canUseAbility } from './abilities.js';

/** Outline the edge of a set of tiles: draw each side whose neighbour is outside the set. */
function outlineRegion(ctx, battle, tiles, has, color, dash, width = 2.5) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'square';
  ctx.setLineDash(dash);
  ctx.beginPath();
  for (const t of tiles) {
    const p = tileToScreen(t.x, t.y, tileHeight(battle, t.x, t.y));
    const x0 = p.x + 1.5;
    const y0 = p.y + 1.5;
    const x1 = p.x + TILE - 1.5;
    const y1 = p.y + TILE - 1.5;
    if (!has(t.x, t.y - 1)) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
    if (!has(t.x, t.y + 1)) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
    if (!has(t.x - 1, t.y)) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
    if (!has(t.x + 1, t.y)) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function tintTiles(ctx, battle, tiles, color) {
  ctx.fillStyle = color;
  for (const t of tiles) {
    const p = tileToScreen(t.x, t.y, tileHeight(battle, t.x, t.y));
    ctx.fillRect(p.x + 2, p.y + 2, TILE - 4, TILE - 4);
  }
}

/** Corner brackets around a tile: the mark of a foe that can be struck. */
export function drawTargetBrackets(ctx, battle, x, y, color, strong) {
  const p = tileToScreen(x, y, tileHeight(battle, x, y));
  const s = strong ? 14 : 10;
  ctx.strokeStyle = color;
  ctx.lineWidth = strong ? 4 : 3;
  ctx.beginPath();
  for (const [cx, cy, dx, dy] of [[p.x + 2, p.y + 2, 1, 1], [p.x + TILE - 2, p.y + 2, -1, 1], [p.x + 2, p.y + TILE - 2, 1, -1], [p.x + TILE - 2, p.y + TILE - 2, -1, -1]]) {
    ctx.moveTo(cx + dx * s, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * s);
  }
  ctx.stroke();
}

function drawPathArrow(ctx, battle, path) {
  if (path.length < 2) return;
  const pts = path.map((t) => tileCentre(t.x, t.y, tileHeight(battle, t.x, t.y)));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(b.x + Math.cos(ang) * 10, b.y + Math.sin(ang) * 10);
  ctx.lineTo(b.x + Math.cos(ang + 2.4) * 12, b.y + Math.sin(ang + 2.4) * 12);
  ctx.lineTo(b.x + Math.cos(ang - 2.4) * 12, b.y + Math.sin(ang - 2.4) * 12);
  ctx.closePath();
  ctx.fill();
}

/** All overlays for the selected unit, its mode and the hovered tile; returns the legend keys drawn. */
export function drawRangeOverlay(ctx, game, unit, preview) {
  const battle = game.battle;
  if (!unit || battle.phase !== 'wardens') return [];
  const shown = [];
  const reach = game.reach ? [...game.reach.values()] : [];
  if (!unit.moved && reach.length > 1) {
    tintTiles(ctx, battle, reach, 'rgba(190, 240, 255, 0.45)');
    outlineRegion(ctx, battle, reach, (x, y) => game.reach.has(tileKey(x, y)), '#0b62b0', [], 3);
    shown.push('move');
  }
  if (game.mode === 'ability') {
    const ability = abilityOf(unit);
    const tiles = [];
    for (let y = 0; y < battle.map.length; y += 1) {
      for (let x = 0; x < battle.map[0].length; x += 1) {
        const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
        if (d >= ability.min && d <= ability.max && canStrike(battle, unit, unit, { x, y }, { min: ability.min, max: ability.max }).ok) tiles.push({ x, y });
      }
    }
    const set = new Set(tiles.map((t) => `${t.x},${t.y}`));
    tintTiles(ctx, battle, tiles, 'rgba(255, 236, 150, 0.30)');
    outlineRegion(ctx, battle, tiles, (x, y) => set.has(`${x},${y}`), '#b07800', [], 3);
    for (const u of battle.units) if (u.hp > 0 && canUseAbility(battle, unit, u).ok) drawTargetBrackets(ctx, battle, u.x, u.y, COLORS.ability, false);
    if (preview && preview.tiles) tintTiles(ctx, battle, preview.tiles, 'rgba(255, 170, 60, 0.38)');
    shown.push('ability');
    return shown;
  }
  const threat = game.threat ? [...game.threat].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; }) : [];
  const threatSet = game.threat ?? new Set();
  const walkSet = new Set(unit.moved ? [] : reach.map((t) => `${t.x},${t.y}`));
  const strikeZone = [...threat, ...(unit.moved ? [] : reach)];
  const inZone = (x, y) => threatSet.has(`${x},${y}`) || walkSet.has(`${x},${y}`);
  if (threat.length) {
    outlineRegion(ctx, battle, strikeZone, inZone, '#d4202c', [], 2);
    shown.push('attack');
  }
  if (!unit.acted) {
    for (const u of battle.units) {
      if (u.hp > 0 && u.side !== unit.side && canStrike(battle, unit, unit, u).ok) drawTargetBrackets(ctx, battle, u.x, u.y, COLORS.threat, preview && preview.targetId === u.id);
    }
  }
  const h = game.hover;
  if (h && game.reach && game.reach.has(tileKey(h.x, h.y)) && !unit.moved) drawPathArrow(ctx, battle, pathTo(game.reach, tileKey(h.x, h.y)));
  return shown;
}

/**
 * "72% · 6 dmg" tag for the hovered target, set beside it (on the side with no unit, preferring
 * the right) with a pointer to the target, so it never sits over a unit.
 */
export function drawPreviewTag(ctx, battle, preview, space) {
  if (!preview || preview.chance === undefined || preview.damage === undefined || preview.x === undefined) return;
  const p = tileToScreen(preview.x, preview.y, tileHeight(battle, preview.x, preview.y));
  const label = `${preview.chance}% · ${preview.damage} dmg${preview.lethal ? ' · KO' : ''}`;
  ctx.font = '800 15px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(label).width + 16;
  const spots = [];
  for (const dy of [4, 30, -22, -48]) spots.push({ x: p.x + TILE + 8, y: p.y + dy, w, h: 22 }, { x: p.x - 8 - w, y: p.y + dy, w, h: 22 });
  const spot = space ? space.place(spots) : spots[0];
  const { x, y } = spot;
  const right = x > p.x;
  const py = Math.max(p.y + 8, Math.min(p.y + TILE - 8, y + 11));
  ctx.fillStyle = 'rgba(20, 8, 10, 0.94)';
  ctx.beginPath();
  if (right) { ctx.moveTo(x, y + 6); ctx.lineTo(x - 10, py); ctx.lineTo(x, y + 16); }
  else { ctx.moveTo(x + w, y + 6); ctx.lineTo(x + w + 10, py); ctx.lineTo(x + w, y + 16); }
  ctx.fill();
  ctx.fillRect(x, y, w, 22);
  ctx.strokeStyle = COLORS.threat;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, 22);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + 11.5);
}

/** A hovered foe's danger zone (where it can walk, and strike from there) when no warden is selected. */
export function drawFoeReach(ctx, battle, hover) {
  const foe = hover ? unitAt(battle, hover.x, hover.y) : null;
  if (!foe || foe.side !== 'court' || battle.phase !== 'wardens') return [];
  const reach = reachableTiles(battle, foe);
  const walk = [...reach.values()];
  const threat = threatTiles(battle, foe, reach);
  const strike = [...threat].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; });
  const walkKeys = new Set(walk.map((t) => `${t.x},${t.y}`));
  tintTiles(ctx, battle, walk, 'rgba(190, 120, 255, 0.28)');
  outlineRegion(ctx, battle, walk, (x, y) => reach.has(tileKey(x, y)), '#6a1fb0', [], 3);
  outlineRegion(ctx, battle, [...strike, ...walk], (x, y) => threat.has(`${x},${y}`) || walkKeys.has(`${x},${y}`), '#d4202c', [], 2);
  return ['foe', 'foe-strike'];
}

/** The hovered tile's outline, always drawn so the cursor's tile is clear. */
export function drawHoverTile(ctx, battle, hover) {
  if (!hover) return;
  const p = tileToScreen(hover.x, hover.y, tileHeight(battle, hover.x, hover.y));
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x + 3, p.y + 3, TILE - 6, TILE - 6);
}
