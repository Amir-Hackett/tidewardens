// Resolving a strike: roll the previewed hit chance, deal the previewed damage, record the
// battle's statistics and return events for the screen (damage numbers, a shake, the miss reason
// in words, deaths). Hazards that hurt a unit for where it stands are dealt here too.
import { previewAttack } from './damage-preview.js';
import { missReason } from './hit-chance.js';
import { applyStatus } from './status-effects.js';
import { terrainAt } from './terrain.js';
import { tileKey } from './grid.js';
import { classOf } from './unit-classes.js';

/** Take `amount` from `unit`, count it in the statistics and report the number and any death. */
export function dealDamage(battle, unit, amount, label, color, events, sourceSide = null) {
  const dealt = Math.min(unit.hp, amount);
  unit.hp -= dealt;
  if (sourceSide === 'wardens' || (sourceSide === null && unit.side === 'court')) battle.stats.damageDealt += dealt;
  if (unit.side === 'wardens') battle.stats.damageTaken += dealt;
  events.push({ type: 'damage', unitId: unit.id, amount, label, color });
  if (unit.hp <= 0) {
    events.push({ type: 'death', unitId: unit.id, cause: label });
    if (unit.side === 'court') battle.stats.kills += 1;
    else battle.stats.lost += 1;
  }
}

/** Strike `target` with `attacker`, rolling against the same preview the player saw. */
export function resolveAttack(battle, attacker, target, options = {}) {
  const events = [];
  const preview = previewAttack(battle, attacker, target, attacker, options);
  events.push({ type: 'strike', attackerId: attacker.id, targetId: target.id, ranged: preview.hit.ranged, ability: options.abilityName ?? null });
  const landed = battle.rng.roll(preview.chance);
  if (attacker.side === 'wardens') {
    if (landed) battle.stats.hits += 1;
    else battle.stats.misses += 1;
  }
  if (!landed) {
    const text = missReason(preview.hit);
    events.push({ type: 'miss', unitId: target.id, text });
    events.push({ type: 'log', text: `${attacker.name} → ${target.name}: ${text}`, tone: 'miss' });
    return { events, landed, preview };
  }
  if (attacker.side === 'wardens' && preview.parts.some((p) => p.label === 'marked')) battle.stats.combos += 1;
  dealDamage(battle, target, preview.damage, options.abilityName ?? 'hit', null, events, attacker.side);
  const extra = options.combo ? ` (${options.combo})` : '';
  events.push({ type: 'log', text: `${attacker.name} hits ${target.name} for ${preview.damage}${extra}.`, tone: attacker.side });
  if (classOf(attacker).poisons && target.hp > 0) {
    applyStatus(target, 'poisoned');
    events.push({ type: 'status', unitId: target.id, status: 'poisoned' });
  }
  return { events, landed, preview };
}

/** A unit has ended a move on its tile: brambles bite, fire catches, tar sticks. */
export function enterTileEffects(battle, unit, events) {
  const t = terrainAt(battle, unit.x, unit.y);
  if (t.hazard && unit.hp > 0) {
    dealDamage(battle, unit, t.hazard, 'brambles', '#d08bff', events);
    events.push({ type: 'log', text: `${unit.name} is torn by brambles (${t.hazard}).`, tone: 'hazard' });
  }
  const key = tileKey(unit.x, unit.y);
  if (battle.fire.has(key) && unit.hp > 0) {
    applyStatus(unit, 'burning');
    events.push({ type: 'status', unitId: unit.id, status: 'burning' });
  }
  if (battle.tar.has(key) && unit.hp > 0) {
    applyStatus(unit, 'tarred');
    events.push({ type: 'status', unitId: unit.id, status: 'tarred' });
  }
}
