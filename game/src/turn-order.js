// Rounds and phases: the wardens' phase (any unit, any order, each moves and acts once), then the
// Silt Court's phase (each foe in initiative order). The start of each phase ticks statuses,
// cooldowns, fire and tar; the start of a round turns the tide. turnOrderFor() lists every unit
// in the order it acts this round, for the portrait bar.
import { advanceTide, isFlooded } from './terrain.js';
import { keyToTile } from './grid.js';
import { tickStatusesForSide } from './status-effects.js';
import { checkObjective, beaconTile } from './missions.js';
import { classOf, SIDE_COURT, SIDE_WARDENS } from './unit-classes.js';

/** The Silt Court acts fastest first; the Abbot tolls last. */
export function courtInitiative(unit) {
  const def = classOf(unit);
  return (def.boss ? -10 : 0) + unit.move * 10 - unit.maxRange - unit.id * 0.01;
}

export function courtActingOrder(battle) {
  return battle.units.filter((u) => u.side === SIDE_COURT && u.hp > 0).sort((a, b) => courtInitiative(b) - courtInitiative(a));
}

/** Start a phase for `side`. Returns the events the phase start caused (tide, burns, poison). */
export function beginPhase(battle, side, first = false) {
  const events = [];
  battle.phase = side;
  if (side === SIDE_WARDENS && !first) {
    battle.round += 1;
    if (advanceTide(battle)) {
      const high = battle.tideLevel > 0;
      events.push({ type: 'tide', high });
      events.push({ type: 'log', text: high ? 'The tide rises: the low ground floods.' : 'The tide ebbs: the low ground drains.', tone: 'tide' });
    }
    for (const [key, left] of battle.fire) {
      if (left <= 1) battle.fire.delete(key);
      else battle.fire.set(key, left - 1);
    }
    for (const [key, left] of battle.tar) {
      if (left <= 1) battle.tar.delete(key);
      else battle.tar.set(key, left - 1);
    }
  }
  for (const map of [battle.fire, battle.tar]) {
    for (const key of [...map.keys()]) {
      const t = keyToTile(key);
      if (isFlooded(battle, t.x, t.y)) map.delete(key);
    }
  }
  events.push(...tickStatusesForSide(battle, side));
  for (const unit of battle.units) {
    if (unit.side !== side || unit.hp <= 0) continue;
    if (unit.cooldown > 0) unit.cooldown -= 1;
    unit.moved = !!unit.skipTurn;
    unit.acted = !!unit.skipTurn;
    unit.undo = null;
    if (unit.skipTurn) events.push({ type: 'log', text: `${unit.name} is stunned and loses its turn.`, tone: 'status' });
  }
  for (const e of events) if (e.type === 'log') battle.log.push({ text: e.text, tone: e.tone ?? 'plain', round: battle.round });
  battle.outcome = checkObjective(battle);
  return events;
}

/** The Silt Court's phase is over: a foe standing on the beacon takes it (hold missions). */
export function endCourtPhase(battle) {
  const beacon = battle.mission.objective === 'hold' ? beaconTile(battle.mission) : null;
  if (beacon && battle.units.some((u) => u.side === SIDE_COURT && u.hp > 0 && u.x === beacon.x && u.y === beacon.y)) {
    battle.beaconLost = true;
  }
  return beginPhase(battle, SIDE_WARDENS);
}

/** Wardens that can still do something this phase. */
export function readyWardens(battle) {
  return battle.units.filter((u) => u.side === SIDE_WARDENS && u.hp > 0 && !u.acted);
}

/**
 * Every living unit in acting order for the portrait bar: wardens first (ready ones, then the
 * spent), then the Silt Court by initiative. Each entry is {unit, done}.
 */
export function turnOrderFor(battle) {
  const wardens = battle.units.filter((u) => u.side === SIDE_WARDENS && u.hp > 0);
  const court = courtActingOrder(battle);
  const wardensDone = battle.phase === SIDE_COURT;
  return [
    ...wardens.map((unit) => ({ unit, done: wardensDone || unit.acted })),
    ...court.map((unit) => ({ unit, done: battle.phase === SIDE_COURT && unit.acted })),
  ];
}
