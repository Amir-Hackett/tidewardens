// Status effects on units: what each does, applying and reading them, and their tick at the
// start of the bearer's side's phase (damage over time, then one turn off each duration).
import { isFlooded } from './terrain.js';

export const STATUS = {
  marked: { name: 'Marked', short: 'MRK', color: '#ffd45c', hitBonus: 20, damageBonus: 2, turns: 2, about: '+20% to hit, +2 damage taken' },
  burning: { name: 'Burning', short: 'BRN', color: '#ff7a3d', tickDamage: 2, turns: 2, about: '2 damage each turn' },
  poisoned: { name: 'Poisoned', short: 'PSN', color: '#9be564', tickDamage: 2, turns: 2, about: '2 damage each turn' },
  tarred: { name: 'Tarred', short: 'TAR', color: '#8a6d4e', moveMalus: 2, turns: 1, about: '-2 move' },
  stunned: { name: 'Stunned', short: 'STN', color: '#c9b8ff', turns: 1, about: 'skips its next turn' },
};

export function hasStatus(unit, id) {
  return unit.statuses.some((s) => s.id === id);
}

/** Put a status on a unit, refreshing its duration when it is already there. */
export function applyStatus(unit, id, turns = STATUS[id].turns) {
  const existing = unit.statuses.find((s) => s.id === id);
  if (existing) existing.turns = Math.max(existing.turns, turns);
  else unit.statuses.push({ id, turns });
}

export function removeStatus(unit, id) {
  unit.statuses = unit.statuses.filter((s) => s.id !== id);
}

/** Cleanse the harmful statuses (the Mender's Tidecall). */
export function cleanseStatuses(unit) {
  const before = unit.statuses.length;
  unit.statuses = unit.statuses.filter((s) => s.id === 'marked' && unit.side !== 'wardens');
  return before - unit.statuses.length;
}

/** A unit's move allowance this turn, after Tarred. */
export function effectiveMove(unit) {
  const malus = hasStatus(unit, 'tarred') ? STATUS.tarred.moveMalus : 0;
  return Math.max(1, unit.move - malus);
}

/**
 * Start-of-phase tick for every living unit of `side`: flooded ground puts out Burning, damage
 * over time lands, Stunned sets `skipTurn`, and each duration drops by one. Returns the events
 * (damage numbers and log lines) for the presentation layer.
 */
export function tickStatusesForSide(battle, side) {
  const events = [];
  for (const unit of battle.units) {
    if (unit.side !== side || unit.hp <= 0) continue;
    unit.skipTurn = hasStatus(unit, 'stunned');
    if (hasStatus(unit, 'burning') && isFlooded(battle, unit.x, unit.y)) {
      removeStatus(unit, 'burning');
      events.push({ type: 'log', text: `${unit.name}'s flames hiss out in the floodwater.` });
    }
    for (const status of unit.statuses) {
      const def = STATUS[status.id];
      if (def.tickDamage && unit.hp > 0) {
        unit.hp = Math.max(0, unit.hp - def.tickDamage);
        events.push({ type: 'damage', unitId: unit.id, amount: def.tickDamage, color: def.color, label: def.name });
        if (unit.hp === 0) events.push({ type: 'death', unitId: unit.id, cause: def.name.toLowerCase() });
      }
    }
    for (const status of unit.statuses) status.turns -= 1;
    unit.statuses = unit.statuses.filter((s) => s.turns > 0);
  }
  return events;
}
