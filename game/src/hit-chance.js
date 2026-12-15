// The chance an attack lands, built from named modifiers so the preview can list them and a
// miss can say which one cost the shot: cover, height, flanking, footing and marks.
import { manhattan } from './grid.js';
import { coverAt, isFlooded, tileHeight } from './terrain.js';
import { hasStatus, STATUS } from './status-effects.js';

export const BASE_HIT_MELEE = 90;
export const BASE_HIT_RANGED = 80;

/** Is `target` flanked against `attacker`: another of the attacker's side stands next to it? */
export function isFlanked(battle, attacker, target, from = attacker) {
  return battle.units.some(
    (u) => u.hp > 0 && u.side === attacker.side && u !== attacker && manhattan(u, target) === 1 && !(u.x === from.x && u.y === from.y),
  );
}

/**
 * Hit chance of `attacker` (standing at `from`) striking `target`, with each modifier listed:
 * {chance, base, modifiers: [{label, value, kind}]}. `ignoreCover` is the Pinning Bolt's.
 */
export function hitChance(battle, attacker, target, from = attacker, options = {}) {
  const distance = manhattan(from, target);
  const ranged = distance > 1;
  const base = ranged ? BASE_HIT_RANGED : BASE_HIT_MELEE;
  const modifiers = [];
  const cover = coverAt(battle, target.x, target.y);
  if (ranged && cover.value > 0) {
    if (options.ignoreCover) modifiers.push({ label: `cover ignored (${cover.name})`, value: 0, kind: 'cover' });
    else modifiers.push({ label: `target in cover (${cover.name.toLowerCase()})`, value: -cover.value, kind: 'cover' });
  }
  const hFrom = tileHeight(battle, from.x, from.y);
  const hTo = tileHeight(battle, target.x, target.y);
  if (hFrom > hTo) modifiers.push({ label: 'high ground', value: 15, kind: 'height' });
  else if (hFrom < hTo) modifiers.push({ label: 'striking uphill', value: -15, kind: 'height' });
  if (isFlanked(battle, attacker, target, from)) modifiers.push({ label: 'flanked', value: 15, kind: 'flank' });
  if (isFlooded(battle, from.x, from.y)) modifiers.push({ label: 'unsteady footing (flooded)', value: -15, kind: 'footing' });
  if (hasStatus(target, 'marked')) modifiers.push({ label: 'marked by Flare', value: STATUS.marked.hitBonus, kind: 'mark' });
  const total = base + modifiers.reduce((sum, m) => sum + m.value, 0);
  return { chance: Math.max(5, Math.min(100, total)), base, modifiers, ranged };
}

/** The words a miss is reported in: the worst modifier against the shot, or plain bad luck. */
export function missReason(hit) {
  const worst = hit.modifiers.filter((m) => m.value < 0).sort((a, b) => a.value - b.value)[0];
  if (worst) return `Missed: ${worst.label} (${worst.value}%)`;
  return `Missed: a ${100 - hit.chance}% chance to miss came up`;
}
