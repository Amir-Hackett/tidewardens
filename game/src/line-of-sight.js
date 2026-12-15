// Line of sight between two tiles: a line drawn centre to centre, every tile it passes through
// checked. Walls block it; nothing else does (units and cover only make a shot harder).
import { terrainAt } from './terrain.js';

/** The tiles a straight line from `from` to `to` passes through, ends excluded. */
export function tilesAlongLine(from, to) {
  const out = [];
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy)) * 4;
  const seen = new Set();
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    // Nudge off exact corners so a line that grazes two walls diagonally counts as blocked.
    const x = Math.round(from.x + dx * t + 1e-6);
    const y = Math.round(from.y + dy * t + 1e-6);
    if ((x === from.x && y === from.y) || (x === to.x && y === to.y)) continue;
    const key = `${x},${y}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ x, y });
    }
  }
  return out;
}

/** The first tile blocking sight between two tiles, or null when the line is clear. */
export function sightBlocker(battle, from, to) {
  for (const tile of tilesAlongLine(from, to)) {
    if (terrainAt(battle, tile.x, tile.y).blocksSight) return tile;
  }
  return null;
}

export function hasLineOfSight(battle, from, to) {
  return sightBlocker(battle, from, to) === null;
}
