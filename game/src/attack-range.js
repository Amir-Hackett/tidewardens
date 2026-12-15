// Which tiles and foes a unit can strike: its range band (minimum to maximum), one extra tile of
// reach for a ranged unit on higher ground, and line of sight for anything past arm's length.
import { manhattan } from './grid.js';
import { tileHeight } from './terrain.js';
import { sightBlocker } from './line-of-sight.js';

/** The longest reach `unit` has from (x, y) against a target at `targetHeight`. */
export function reachFrom(battle, unit, x, y, targetHeight = 0) {
  const ranged = unit.maxRange > 1;
  const highGround = tileHeight(battle, x, y) > targetHeight;
  return unit.maxRange + (ranged && highGround ? 1 : 0);
}

/**
 * Can `unit`, standing at `from`, strike the tile `to`? Returns {ok, reason, blocker} where
 * `reason` says in words why not ("out of range", "a wall blocks the line of sight").
 */
export function canStrike(battle, unit, from, to, rangeOverride = null) {
  const distance = manhattan(from, to);
  const max = rangeOverride?.max ?? reachFrom(battle, unit, from.x, from.y, tileHeight(battle, to.x, to.y));
  const min = rangeOverride?.min ?? unit.minRange;
  if (distance < min) return { ok: false, reason: `too close: ${unit.name} needs ${min}+ tiles` };
  if (distance > max) return { ok: false, reason: `out of range (${distance} tiles, reach ${max})` };
  if (distance > 1) {
    const blocker = sightBlocker(battle, from, to);
    if (blocker) return { ok: false, reason: 'blocked: a wall cuts the line of sight', blocker };
  }
  return { ok: true, reason: '' };
}

/** Every foe `unit` can strike from where it stands now. */
export function targetsInRange(battle, unit, from = unit) {
  return battle.units.filter((u) => u.hp > 0 && u.side !== unit.side && canStrike(battle, unit, from, u).ok);
}

/**
 * The tiles `unit` could strike after moving to any of `reachable` (for the red threat outline),
 * as a Set of "x,y" strings, leaving out the tiles it can already walk to.
 */
export function threatTiles(battle, unit, reachable) {
  const out = new Set();
  const walk = new Set();
  for (const t of reachable.values()) walk.add(`${t.x},${t.y}`);
  for (const t of reachable.values()) {
    const max = unit.maxRange + (unit.maxRange > 1 ? 1 : 0);
    for (let dy = -max; dy <= max; dy += 1) {
      for (let dx = -max; dx <= max; dx += 1) {
        const x = t.x + dx;
        const y = t.y + dy;
        if (x < 0 || y < 0 || y >= battle.map.length || x >= battle.map[0].length) continue;
        const key = `${x},${y}`;
        if (out.has(key) || walk.has(key)) continue;
        if (canStrike(battle, unit, t, { x, y }).ok) out.add(key);
      }
    }
  }
  return out;
}
