// How the Silt Court fights. Every foe weighs each tile it can reach: the best strike it would
// have from there (expected damage, a kill), how safe the tile is (cover, height, distance) and
// its own temperament. Mirelings rush the weakest, Bogshots keep their distance in cover,
// Shellbacks grind forward, Hexers poison the healthiest, and the Drowned Abbot tolls its bell,
// dragging the tide up and calling more mud to its side.
import { manhattan, neighbours, tileKey, tilesWithin } from './grid.js';
import { coverAt, isPassable, moveCost, tileHeight, terrainAt } from './terrain.js';
import { canStrike } from './attack-range.js';
import { previewAttack } from './damage-preview.js';
import { reachableTiles, unitAt } from './movement-range.js';
import { createUnit, classOf, SIDE_COURT, SIDE_WARDENS } from './unit-classes.js';
import { dealDamage, enterTileEffects, resolveAttack } from './combat.js';
import { beaconTile } from './missions.js';
import { pathTo } from './movement-range.js';
import { tideIsHigh } from './terrain.js';

/** Travel cost from every tile to the nearest of `goals`, through terrain (units ignored). */
export function distanceField(battle, goals) {
  const dist = new Map();
  const open = [];
  for (const g of goals) {
    dist.set(tileKey(g.x, g.y), 0);
    open.push(g);
  }
  while (open.length > 0) {
    open.sort((a, b) => dist.get(tileKey(a.x, a.y)) - dist.get(tileKey(b.x, b.y)));
    const at = open.shift();
    const d = dist.get(tileKey(at.x, at.y));
    for (const n of neighbours(at.x, at.y)) {
      const step = moveCost(battle, n.x, n.y);
      if (!Number.isFinite(step)) continue;
      const k = tileKey(n.x, n.y);
      if (!dist.has(k) || dist.get(k) > d + step) {
        dist.set(k, d + step);
        open.push(n);
      }
    }
  }
  return dist;
}

/** The best strike `unit` would have from `from`: {target, preview, value} or null. */
function bestStrikeFrom(battle, unit, from, temperament) {
  let best = null;
  for (const target of battle.units) {
    if (target.hp <= 0 || target.side === unit.side) continue;
    if (!canStrike(battle, unit, from, target).ok) continue;
    const preview = previewAttack(battle, unit, target, from);
    let value = (preview.damage * preview.chance) / 100;
    if (preview.lethal) value += 6 * (preview.chance / 100);
    if (temperament === 'rush') value += (target.maxHp - target.hp) * 0.3;
    if (temperament === 'hex') value += target.hp * 0.25;
    if (!best || value > best.value) best = { target, preview, value };
  }
  return best;
}

/** Choose where `unit` moves and whom it strikes this turn. */
export function planEnemyTurn(battle, unit) {
  const temperament = classOf(unit).ai;
  const reach = reachableTiles(battle, unit);
  const wardens = battle.units.filter((u) => u.side !== unit.side && u.hp > 0);
  const beacon = battle.mission.objective === 'hold' && unit.side === SIDE_COURT ? beaconTile(battle.mission) : null;
  const goals = beacon && (temperament === 'rush' || temperament === 'advance') ? [beacon, ...wardens] : wardens;
  const field = distanceField(battle, goals);
  let plan = null;
  for (const tile of reach.values()) {
    const strike = bestStrikeFrom(battle, unit, tile, temperament);
    let score = strike ? strike.value * 3 : 0;
    const travel = field.get(tileKey(tile.x, tile.y)) ?? 99;
    score -= travel * (strike ? 0.1 : 1);
    const nearest = Math.min(...wardens.map((w) => manhattan(w, tile)));
    const cover = coverAt(battle, tile.x, tile.y).value;
    if (temperament === 'skirmish' || temperament === 'hex') {
      score += cover / 10 + tileHeight(battle, tile.x, tile.y) * 1.2;
      if (nearest <= 1) score -= 4;
    } else {
      score += cover / 25 + tileHeight(battle, tile.x, tile.y) * 0.4;
    }
    if (terrainAt(battle, tile.x, tile.y).hazard) score -= 4;
    if (battle.fire.has(tileKey(tile.x, tile.y))) score -= 5;
    if (beacon && tile.x === beacon.x && tile.y === beacon.y) score += 12;
    // A tiny, seeded nudge so two equal tiles do not always resolve the same way.
    score += ((tile.x * 7 + tile.y * 13 + battle.seed) % 10) * 0.01;
    if (!plan || score > plan.score) plan = { tile, strike, score };
  }
  return { unit, to: plan.tile, path: pathTo(reach, tileKey(plan.tile.x, plan.tile.y)), strike: plan.strike };
}

/** The Abbot's bell: 4 damage to every warden within 2 tiles, and the tide is pinned high. */
function tollBell(battle, abbot, events) {
  battle.bellRung += 1;
  battle.tideLevel = 1;
  battle.tidePinned = true;
  events.push({ type: 'ability', unitId: abbot.id, name: 'Toll of the Deep Bell', x: abbot.x, y: abbot.y });
  for (const w of battle.units.filter((u) => u.side === SIDE_WARDENS && u.hp > 0 && manhattan(u, abbot) <= 2)) {
    dealDamage(battle, w, 4, 'Bell', '#7fd3ff', events, SIDE_COURT);
  }
  events.push({ type: 'tide', high: true });
  events.push({ type: 'log', text: 'The Abbot tolls the Deep Bell: the tide is held high!', tone: 'court' });
}

/** Every third round the Abbot calls a Mireling up from the flood beside it. */
function summonMireling(battle, abbot, events) {
  const spot = tilesWithin(abbot, 2).find((t) => isPassable(battle, t.x, t.y) && !unitAt(battle, t.x, t.y) && !terrainAt(battle, t.x, t.y).hazard);
  if (!spot) return;
  const fresh = createUnit(SIDE_COURT, 'mireling', spot.x, spot.y);
  fresh.acted = true;
  fresh.moved = true;
  battle.units.push(fresh);
  events.push({ type: 'spawn', unitId: fresh.id });
  events.push({ type: 'log', text: 'A Mireling claws up out of the flood.', tone: 'court' });
}

/** Run one foe's turn: boss specials, then move and strike. Returns the events. */
export function performEnemyTurn(battle, unit) {
  const events = [];
  unit.acted = true;
  unit.moved = true;
  if (unit.hp <= 0) return events;
  const def = classOf(unit);
  if (def.boss) {
    if (battle.round % 3 === 0) summonMireling(battle, unit, events);
    const near = battle.units.filter((u) => u.side === SIDE_WARDENS && u.hp > 0 && manhattan(u, unit) <= 2).length;
    if (near >= 2 || (near >= 1 && !tideIsHigh(battle))) {
      tollBell(battle, unit, events);
      return events;
    }
  }
  const plan = planEnemyTurn(battle, unit);
  if (plan.path.length > 1) {
    events.push({ type: 'move', unitId: unit.id, path: plan.path });
    unit.x = plan.to.x;
    unit.y = plan.to.y;
    enterTileEffects(battle, unit, events);
  }
  if (unit.hp > 0) {
    const strike = bestStrikeFrom(battle, unit, unit, def.ai);
    if (strike) events.push(...resolveAttack(battle, unit, strike.target).events);
  }
  return events;
}
