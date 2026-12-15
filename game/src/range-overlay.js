// The range overlays, drawn so the board stays readable under them: the move range as a light
// blue tint with a solid outline, the attack reach beyond it as a faint red tint with a dashed
// outline, ability reach in dashed gold, target brackets on foes in reach, and the path arrow.
import { TILE, tileCentre, tileToScreen } from './layout.js';
import { tileHeight } from './terrain.js';
import { COLORS } from './palette.js';
import { pathTo, reachableTiles, unitAt } from './movement-range.js';
import { canStrike, threatTiles } from './attack-range.js';
import { tileKey } from './grid.js';
import { abilityOf, canUseAbility } from './abilities.js';

/** Outline the edge of a set of tiles: draw each side whose neighbour is outside the set. */
function outlineRegion(ctx, battle, tiles, has, color, dash) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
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

/** All overlays for the selected unit, its mode and the hovered tile. */
export function drawRangeOverlay(ctx, game, unit, preview) {
  const battle = game.battle;
  if (!unit || battle.phase !== 'wardens') return;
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
    tintTiles(ctx, battle, tiles, 'rgba(255, 207, 90, 0.12)');
    outlineRegion(ctx, battle, tiles, (x, y) => set.has(`${x},${y}`), COLORS.ability, [7, 5]);
    for (const u of battle.units) if (u.hp > 0 && canUseAbility(battle, unit, u).ok) drawTargetBrackets(ctx, battle, u.x, u.y, COLORS.ability, false);
    if (preview && preview.tiles) tintTiles(ctx, battle, preview.tiles, 'rgba(255, 170, 60, 0.38)');
    return;
  }
  const reach = game.reach ? [...game.reach.values()] : [];
  const threat = game.threat ? [...game.threat].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; }) : [];
  const threatSet = game.threat ?? new Set();
  tintTiles(ctx, battle, threat, 'rgba(255, 93, 93, 0.13)');
  outlineRegion(ctx, battle, threat, (x, y) => threatSet.has(`${x},${y}`), 'rgba(255, 93, 93, 0.85)', [6, 4]);
  if (!unit.moved) {
    tintTiles(ctx, battle, reach, 'rgba(79, 208, 255, 0.20)');
    outlineRegion(ctx, battle, reach, (x, y) => game.reach.has(tileKey(x, y)), COLORS.move, []);
  }
  if (!unit.acted) {
    for (const u of battle.units) {
      if (u.hp > 0 && u.side !== unit.side && canStrike(battle, unit, unit, u).ok) drawTargetBrackets(ctx, battle, u.x, u.y, COLORS.threat, preview && preview.targetId === u.id);
    }
  }
  const h = game.hover;
  if (h && game.reach && game.reach.has(tileKey(h.x, h.y)) && !unit.moved) drawPathArrow(ctx, battle, pathTo(game.reach, tileKey(h.x, h.y)));
}

/** "72% · 6" tag over the hovered target: the hit chance and damage, on the board itself. */
export function drawPreviewTag(ctx, battle, preview) {
  if (!preview || preview.chance === undefined || preview.damage === undefined || preview.x === undefined) return;
  const p = tileToScreen(preview.x, preview.y, tileHeight(battle, preview.x, preview.y));
  const label = `${preview.chance}% · ${preview.damage} dmg${preview.lethal ? ' · KO' : ''}`;
  ctx.font = '800 15px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(label).width + 16;
  const x = p.x + TILE / 2 - w / 2;
  const y = p.y + TILE - 2;
  ctx.fillStyle = 'rgba(20, 8, 10, 0.92)';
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
  if (!foe || foe.side !== 'court' || battle.phase !== 'wardens') return;
  const reach = reachableTiles(battle, foe);
  const walk = [...reach.values()];
  const threat = threatTiles(battle, foe, reach);
  const strike = [...threat].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; });
  tintTiles(ctx, battle, walk, 'rgba(215, 166, 255, 0.16)');
  outlineRegion(ctx, battle, walk, (x, y) => reach.has(tileKey(x, y)), COLORS.courtTrim, []);
  outlineRegion(ctx, battle, strike, (x, y) => threat.has(`${x},${y}`), 'rgba(255, 93, 93, 0.85)', [6, 4]);
}

/** The hovered tile's outline, always drawn so the cursor's tile is clear. */
export function drawHoverTile(ctx, battle, hover) {
  if (!hover) return;
  const p = tileToScreen(hover.x, hover.y, tileHeight(battle, hover.x, hover.y));
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x + 3, p.y + 3, TILE - 6, TILE - 6);
}
