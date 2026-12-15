// Terrain types and the tide. A map is rows of one-letter terrain codes; each code gives the
// tile's height, its movement cost, the cover it lends a defender and whether it blocks sight.
// Low ground (height 0) floods while the tide is high: flooded tiles cost more to cross, spoil an
// attacker's footing and put out fire and tar.
import { tileKey } from './grid.js';

export const TERRAIN = {
  '.': { id: 'meadow', name: 'Meadow', height: 0, cost: 1, cover: 0 },
  ':': { id: 'rise', name: 'Grassy rise', height: 1, cost: 1, cover: 0 },
  '^': { id: 'crag', name: 'Crag', height: 2, cost: 2, cover: 0 },
  r: { id: 'reeds', name: 'Reeds', height: 0, cost: 1, cover: 20 },
  t: { id: 'thicket', name: 'Pine thicket', height: 1, cost: 2, cover: 20 },
  u: { id: 'ruins', name: 'Ruins', height: 0, cost: 1, cover: 35 },
  '#': { id: 'wall', name: 'Wall', height: 3, cost: Infinity, cover: 0, blocksSight: true },
  '~': { id: 'deep', name: 'Deep water', height: 0, cost: Infinity, cover: 0, water: true },
  w: { id: 'shallows', name: 'Shallows', height: 0, cost: 2, cover: 0, wet: true },
  m: { id: 'mud', name: 'Mud', height: 0, cost: 2, cover: 0 },
  x: { id: 'bramble', name: 'Brambles', height: 0, cost: 1, cover: 0, hazard: 3 },
  b: { id: 'beacon', name: 'Beacon', height: 1, cost: 1, cover: 0, beacon: true },
};

/** The tide clock: it turns every TIDE_PERIOD rounds, low then high, unless a mission pins it. */
export const TIDE_PERIOD = 3;

export function terrainAt(battle, x, y) {
  return TERRAIN[battle.map[y][x]];
}

export function tileHeight(battle, x, y) {
  return terrainAt(battle, x, y).height;
}

/** Is the tide in, on this battle's round? */
export function tideIsHigh(battle) {
  return battle.tideLevel > 0;
}

/** Low ground under the high tide: shallows rules apply, fire and tar wash out. */
export function isFlooded(battle, x, y) {
  const t = terrainAt(battle, x, y);
  if (t.water) return false;
  return t.wet === true || (t.height === 0 && tideIsHigh(battle));
}

/** What a step onto this tile costs, or Infinity where no unit may stand. */
export function moveCost(battle, x, y) {
  const t = terrainAt(battle, x, y);
  if (!Number.isFinite(t.cost)) return Infinity;
  let cost = t.cost;
  if (isFlooded(battle, x, y) && !t.wet) cost += 1;
  if (battle.tar.has(tileKey(x, y))) cost += 1;
  return cost;
}

export function isPassable(battle, x, y) {
  return Number.isFinite(terrainAt(battle, x, y).cost);
}

export function coverAt(battle, x, y) {
  const t = terrainAt(battle, x, y);
  return { value: t.cover, name: t.name };
}

/** Rounds until the tide next turns, and which way, for the HUD's tide gauge. */
export function tideForecast(battle) {
  if (battle.tidePinned) return { roundsLeft: Infinity, next: battle.tideLevel > 0 ? 'high' : 'low' };
  const into = (battle.round - 1) % TIDE_PERIOD;
  return { roundsLeft: TIDE_PERIOD - into, next: battle.tideLevel > 0 ? 'low' : 'high' };
}

/** Advance the tide at the start of a round. Returns true when it turned. */
export function advanceTide(battle) {
  if (battle.tidePinned) return false;
  if (battle.round > 1 && (battle.round - 1) % TIDE_PERIOD === 0) {
    battle.tideLevel = battle.tideLevel > 0 ? 0 : 1;
    return true;
  }
  return false;
}
