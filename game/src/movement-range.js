// Where a unit can move this turn: a cheapest-path search over the tiles' movement costs. Foes
// block the way, allies may be passed through but not stood on. Returns each reachable tile with
// its cost and the path to it, for the overlay, the path arrow and the move itself.
import { GRID_COLS, GRID_ROWS, keyToTile, neighbours, tileKey } from './grid.js';
import { moveCost } from './terrain.js';
import { effectiveMove } from './status-effects.js';

export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.hp > 0 && u.x === x && u.y === y) ?? null;
}

/** Map of tileKey -> {x, y, cost, from} for every tile `unit` can end its move on. */
export function reachableTiles(battle, unit, budget = effectiveMove(unit)) {
  const best = new Map();
  const start = tileKey(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, from: null });
  const open = [start];
  while (open.length > 0) {
    open.sort((a, b) => best.get(a).cost - best.get(b).cost);
    const key = open.shift();
    const here = best.get(key);
    for (const n of neighbours(here.x, here.y)) {
      const step = moveCost(battle, n.x, n.y);
      if (!Number.isFinite(step)) continue;
      const cost = here.cost + step;
      if (cost > budget) continue;
      const occupant = unitAt(battle, n.x, n.y);
      if (occupant && occupant.side !== unit.side) continue;
      const nk = tileKey(n.x, n.y);
      const known = best.get(nk);
      if (!known || cost < known.cost) {
        best.set(nk, { x: n.x, y: n.y, cost, from: key });
        if (!open.includes(nk)) open.push(nk);
      }
    }
  }
  // Tiles an ally stands on can be crossed but not ended on.
  const ends = new Map();
  for (const [key, tile] of best) {
    const occupant = unitAt(battle, tile.x, tile.y);
    if (!occupant || occupant === unit) ends.set(key, tile);
  }
  ends.searched = best;
  return ends;
}

/** The tiles from the unit's tile to `key`, start first, as found by reachableTiles. */
export function pathTo(reachable, key) {
  const all = reachable.searched ?? reachable;
  const path = [];
  let at = all.get(key);
  let k = key;
  while (at) {
    path.unshift({ x: at.x, y: at.y });
    k = at.from;
    at = k === null ? null : all.get(k);
  }
  return path;
}

/** Steps a unit needs to reach each tile with no move limit: the enemy's sense of distance. */
export function travelCosts(battle, unit) {
  const all = reachableTiles(battle, unit, GRID_COLS * GRID_ROWS * 3);
  return all;
}

export { keyToTile };
