// One battle's whole state and the player's commands on it: set a mission up from the campaign
// roster (a seed nudges the Silt Court's deployment and picks), move a unit (with undo until it
// acts), strike, wait. Pure rules: no drawing, no timing, so it also runs under Node.
import { createSeededRandom } from './seeded-random.js';
import { createUnit, resetUnitIds, SIDE_COURT, SIDE_WARDENS } from './unit-classes.js';
import { isPassable, terrainAt } from './terrain.js';
import { inBounds, tileKey } from './grid.js';
import { pathTo, reachableTiles, unitAt } from './movement-range.js';
import { canStrike } from './attack-range.js';
import { enterTileEffects, resolveAttack } from './combat.js';
import { checkObjective, MISSIONS } from './missions.js';
import { beginPhase } from './turn-order.js';

const ENEMY_SWAPS = { mireling: ['mireling', 'mireling', 'bogshot'], bogshot: ['bogshot', 'bogshot', 'hexwife'], hexwife: ['hexwife', 'bogshot'] };

/** A fresh battle for mission `missionIndex` with the campaign's roster and upgrades. */
export function createBattle(missionIndex, roster, upgrades, seed) {
  resetUnitIds();
  const mission = MISSIONS[missionIndex];
  const rng = createSeededRandom(seed);
  const battle = {
    mission,
    missionIndex,
    seed,
    map: mission.map.slice(),
    units: [],
    round: 1,
    phase: SIDE_WARDENS,
    tideLevel: mission.tideStartsHigh ? 1 : 0,
    tidePinned: false,
    tar: new Map(),
    fire: new Map(),
    rng,
    stats: { damageDealt: 0, damageTaken: 0, hits: 0, misses: 0, kills: 0, lost: 0, abilities: 0, combos: 0 },
    log: [],
    outcome: null,
    beaconLost: false,
    bellRung: 0,
  };
  roster.forEach((classId, index) => {
    const spot = mission.deploy[index];
    battle.units.push(createUnit(SIDE_WARDENS, classId, spot.x, spot.y, upgrades[classId] ?? {}));
  });
  for (const foe of mission.enemies) {
    const swaps = ENEMY_SWAPS[foe.classId];
    const classId = swaps ? rng.pick(swaps) : foe.classId;
    const spot = jitterSpot(battle, foe, rng);
    battle.units.push(createUnit(SIDE_COURT, classId, spot.x, spot.y));
  }
  beginPhase(battle, SIDE_WARDENS, true);
  return battle;
}

/** A free standable tile at or next to `spot`, picked by the seed, so each seed deploys differently. */
function jitterSpot(battle, spot, rng) {
  const options = [spot, { x: spot.x + 1, y: spot.y }, { x: spot.x - 1, y: spot.y }, { x: spot.x, y: spot.y + 1 }, { x: spot.x, y: spot.y - 1 }];
  for (let tries = 0; tries < 6; tries += 1) {
    const c = tries < 5 ? rng.pick(options) : spot;
    if (inBounds(c.x, c.y) && isPassable(battle, c.x, c.y) && !unitAt(battle, c.x, c.y) && !terrainAt(battle, c.x, c.y).hazard) return c;
  }
  return spot;
}

export function unitById(battle, id) {
  return battle.units.find((u) => u.id === id) ?? null;
}

export function livingUnits(battle, side) {
  return battle.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

function addLog(battle, events) {
  for (const e of events) if (e.type === 'log') battle.log.push({ text: e.text, tone: e.tone ?? 'plain', round: battle.round });
  if (battle.log.length > 40) battle.log.splice(0, battle.log.length - 40);
}

function settle(battle, events) {
  addLog(battle, events);
  battle.outcome = checkObjective(battle);
  return events;
}

/** Move `unit` to (x, y) along its cheapest path. Returns events, or null when it cannot. */
export function moveUnit(battle, unit, x, y) {
  if (unit.moved || unit.acted || unit.hp <= 0) return null;
  const reach = reachableTiles(battle, unit);
  const key = tileKey(x, y);
  if (!reach.has(key)) return null;
  const path = pathTo(reach, key);
  unit.undo = { x: unit.x, y: unit.y, hp: unit.hp, statuses: unit.statuses.map((s) => ({ ...s })) };
  unit.x = x;
  unit.y = y;
  unit.moved = true;
  const events = [{ type: 'move', unitId: unit.id, path }];
  const before = unit.hp;
  enterTileEffects(battle, unit, events);
  if (unit.hp !== before) unit.undo = null;
  return settle(battle, events);
}

/** Take back a move that has not been followed by an action (and hurt nobody). */
export function undoMove(battle, unit) {
  if (!unit.moved || unit.acted || !unit.undo) return null;
  const from = { x: unit.x, y: unit.y };
  unit.x = unit.undo.x;
  unit.y = unit.undo.y;
  unit.statuses = unit.undo.statuses;
  unit.moved = false;
  unit.undo = null;
  return [{ type: 'move', unitId: unit.id, path: [from, { x: unit.x, y: unit.y }], fast: true }, { type: 'log', text: `${unit.name}'s move undone.` }];
}

/** Basic attack. Returns events, or {refused: reason} in words when the strike is not possible. */
export function attackWith(battle, unit, target) {
  if (unit.acted) return { refused: `${unit.name} has already acted` };
  const strike = canStrike(battle, unit, unit, target);
  if (!strike.ok) return { refused: strike.reason };
  unit.acted = true;
  unit.moved = true;
  unit.undo = null;
  const { events } = resolveAttack(battle, unit, target);
  return settle(battle, events);
}

/** End this unit's turn without acting. */
export function waitUnit(battle, unit) {
  unit.acted = true;
  unit.moved = true;
  unit.undo = null;
  return [{ type: 'log', text: `${unit.name} holds position.` }];
}

/** Record events produced elsewhere (abilities, the enemy) and re-check the objective. */
export function recordEvents(battle, events) {
  return settle(battle, events);
}

export { MISSIONS };
