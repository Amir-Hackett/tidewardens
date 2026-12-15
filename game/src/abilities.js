// The six warden abilities, one per class, and how they combine: Flare marks a foe that Pinning
// Bolt then punishes; Tar Pot lays tar that Ignite turns into a fire field; Shove throws a foe
// into walls, deep water, brambles or fire; Tidecall washes every one of those off an ally.
// Each ability says what it can target, previews its effect and applies it, returning events.
import { inBounds, manhattan, neighbours, tileKey } from './grid.js';
import { isFlooded, isPassable, terrainAt } from './terrain.js';
import { canStrike } from './attack-range.js';
import { applyStatus, cleanseStatuses, hasStatus } from './status-effects.js';
import { previewAttack } from './damage-preview.js';
import { dealDamage, enterTileEffects, resolveAttack } from './combat.js';
import { unitAt } from './movement-range.js';

export const ABILITIES = {
  shove: {
    name: 'Shove', key: 'Q', cooldown: 2, target: 'foe', min: 1, max: 1,
    about: '2 damage, push 2 tiles. Slams into walls or units (+3, stun), deep water (+5), brambles, fire.',
  },
  flare: {
    name: 'Flare', key: 'Q', cooldown: 2, target: 'foe', min: 1, max: 4,
    about: 'Mark a foe for 2 turns: +20% to hit and +2 damage from every warden.',
  },
  'pinning-bolt': {
    name: 'Pinning Bolt', key: 'Q', cooldown: 2, target: 'foe', min: 2, max: 5,
    about: 'A shot that ignores cover. +4 damage and a stun against a marked foe.',
  },
  ignite: {
    name: 'Ignite', key: 'Q', cooldown: 2, target: 'tile', min: 1, max: 4,
    about: '3 damage and Burning. Lit tar becomes a fire field for 2 rounds. Fizzles on flooded ground.',
  },
  'tar-pot': {
    name: 'Tar Pot', key: 'Q', cooldown: 3, target: 'tile', min: 1, max: 4,
    about: 'Tar a cross of 5 tiles for 3 rounds: +1 move cost and Tarred (-2 move).',
  },
  tidecall: {
    name: 'Tidecall', key: 'Q', cooldown: 2, target: 'ally', min: 0, max: 3,
    about: 'Heal an ally 6 and wash off Burning, Poison, Tar and Stun.',
  },
};

export function abilityOf(unit) {
  return unit.ability ? ABILITIES[unit.ability] : null;
}

/** Can `unit` use its ability on tile `to` now? {ok, reason}. */
export function canUseAbility(battle, unit, to) {
  const ability = abilityOf(unit);
  if (!ability) return { ok: false, reason: 'no ability' };
  if (unit.acted) return { ok: false, reason: `${unit.name} has already acted` };
  if (unit.cooldown > 0) return { ok: false, reason: `${ability.name} is recharging (${unit.cooldown} turn${unit.cooldown > 1 ? 's' : ''})` };
  const strike = canStrike(battle, unit, unit, to, { min: ability.min, max: ability.max });
  if (!strike.ok && !(ability.min === 0 && manhattan(unit, to) === 0)) return strike;
  const occupant = unitAt(battle, to.x, to.y);
  if (ability.target === 'foe' && (!occupant || occupant.side === unit.side)) return { ok: false, reason: `${ability.name} needs a foe` };
  if (ability.target === 'ally' && (!occupant || occupant.side !== unit.side)) return { ok: false, reason: `${ability.name} needs an ally` };
  if (ability.target === 'tile' && !isPassable(battle, to.x, to.y)) return { ok: false, reason: 'not a tile that can be hit' };
  return { ok: true, reason: '' };
}

/** The tiles a tar pot covers around `centre`: the centre and its four neighbours that hold tar. */
export function tarCross(battle, centre) {
  return [centre, ...neighbours(centre.x, centre.y)].filter((t) => isPassable(battle, t.x, t.y) && !isFlooded(battle, t.x, t.y));
}

/** Every tar tile joined to `start` (the field an Ignite lights). */
export function connectedTar(battle, start) {
  const out = [];
  const seen = new Set([tileKey(start.x, start.y)]);
  const open = [start];
  while (open.length > 0) {
    const t = open.pop();
    if (!battle.tar.has(tileKey(t.x, t.y))) continue;
    out.push(t);
    for (const n of neighbours(t.x, t.y)) {
      const k = tileKey(n.x, n.y);
      if (!seen.has(k)) {
        seen.add(k);
        open.push(n);
      }
    }
  }
  return out;
}

/** A preview for the side panel: damage-style numbers where the ability deals damage, words otherwise. */
export function previewAbility(battle, unit, to) {
  const ability = abilityOf(unit);
  const target = unitAt(battle, to.x, to.y);
  switch (unit.ability) {
    case 'shove': {
      const p = previewAttack(battle, unit, target, unit, { power: 2, ignoreArmor: true, combo: 'push 2 tiles' });
      const push = simulatePush(battle, unit, target);
      p.hit = { ...p.hit, chance: 100, modifiers: [{ label: 'shoves always land', value: 0, kind: 'ability' }] };
      p.chance = 100;
      p.damage += push.extraDamage;
      p.hpAfter = Math.max(0, target.hp - p.damage);
      p.lethal = p.hpAfter === 0;
      p.combo = push.words;
      p.pushPath = push.path;
      return p;
    }
    case 'pinning-bolt': {
      const marked = hasStatus(target, 'marked');
      return previewAttack(battle, unit, target, unit, {
        ignoreCover: true,
        bonus: marked ? [{ label: 'pinning a marked foe', value: 4 }] : [],
        combo: marked ? 'COMBO: Flare + Pinning Bolt: +4 damage and stun' : 'ignores cover',
      });
    }
    case 'ignite': {
      const tar = connectedTar(battle, to);
      const words = isFlooded(battle, to.x, to.y)
        ? 'fizzles: the ground is flooded'
        : tar.length > 0 ? `COMBO: Tar + Ignite: ${tar.length} tar tiles become a fire field` : 'sets the target Burning';
      const struck = unitsHitByIgnite(battle, to);
      return { ability: ability.name, words, targets: struck.map((u) => u.id), damage: 3, chance: 100, tiles: tar.length > 0 ? tar : [to] };
    }
    case 'tar-pot':
      return { ability: ability.name, words: 'tars a cross of 5 tiles for 3 rounds', tiles: tarCross(battle, to), chance: 100 };
    case 'flare':
      return { ability: ability.name, words: `marks ${target.name}: +20% to hit, +2 damage for 2 turns`, targets: [target.id], chance: 100 };
    case 'tidecall':
      return { ability: ability.name, words: `heals ${target.name} 6 and cleanses`, targets: [target.id], chance: 100 };
    default:
      return null;
  }
}

function unitsHitByIgnite(battle, to) {
  if (isFlooded(battle, to.x, to.y)) return [];
  const tiles = connectedTar(battle, to);
  const area = tiles.length > 0 ? tiles : [to];
  return area.map((t) => unitAt(battle, t.x, t.y)).filter((u) => u !== null);
}

/** Where a shove would carry `target`, and what it would hit on the way. */
export function simulatePush(battle, pusher, target) {
  const dx = Math.sign(target.x - pusher.x);
  const dy = Math.sign(target.y - pusher.y);
  const path = [];
  let x = target.x;
  let y = target.y;
  let extraDamage = 0;
  let words = 'pushed 2 tiles';
  let stun = false;
  let drown = false;
  for (let step = 0; step < 2; step += 1) {
    const nx = x + dx;
    const ny = y + dy;
    if (!inBounds(nx, ny) || terrainAt(battle, nx, ny).blocksSight || (unitAt(battle, nx, ny) && unitAt(battle, nx, ny) !== target)) {
      extraDamage += 3;
      stun = true;
      words = 'COMBO: slammed into an obstacle: +3 damage and stunned';
      break;
    }
    if (terrainAt(battle, nx, ny).water) {
      extraDamage += 5;
      drown = true;
      words = 'COMBO: dragged under by deep water: +5 damage';
      break;
    }
    x = nx;
    y = ny;
    path.push({ x, y });
  }
  const landing = { x, y };
  if (!stun && !drown) {
    if (terrainAt(battle, x, y).hazard) words = 'COMBO: shoved into brambles';
    if (battle.fire.has(tileKey(x, y))) words = 'COMBO: shoved into the fire';
  }
  return { path, landing, extraDamage, words, stun };
}

/** Use `unit`'s ability on tile `to`. Returns the events for the screen. */
export function useAbility(battle, unit, to) {
  const ability = abilityOf(unit);
  const target = unitAt(battle, to.x, to.y);
  const events = [{ type: 'ability', unitId: unit.id, name: ability.name, x: to.x, y: to.y }];
  unit.acted = true;
  unit.moved = true;
  unit.cooldown = ability.cooldown + 1;
  battle.stats.abilities += 1;
  switch (unit.ability) {
    case 'shove': {
      const push = simulatePush(battle, unit, target);
      const planned = previewAbility(battle, unit, to);
      dealDamage(battle, target, planned.damage, 'Shove', null, events, unit.side);
      if (target.hp > 0) {
        if (push.path.length > 0) events.push({ type: 'move', unitId: target.id, path: [{ x: target.x, y: target.y }, ...push.path], fast: true });
        target.x = push.landing.x;
        target.y = push.landing.y;
        if (push.stun) {
          applyStatus(target, 'stunned');
          events.push({ type: 'status', unitId: target.id, status: 'stunned' });
        }
        enterTileEffects(battle, target, events);
      }
      events.push({ type: 'log', text: `${unit.name} shoves ${target.name}: ${push.words.replace('COMBO: ', '')}.`, tone: push.stun || push.extraDamage ? 'combo' : 'wardens' });
      break;
    }
    case 'flare':
      applyStatus(target, 'marked');
      events.push({ type: 'status', unitId: target.id, status: 'marked' });
      events.push({ type: 'log', text: `${unit.name}'s flare marks ${target.name}.`, tone: 'wardens' });
      break;
    case 'pinning-bolt': {
      const marked = hasStatus(target, 'marked');
      const result = resolveAttack(battle, unit, target, {
        ignoreCover: true,
        bonus: marked ? [{ label: 'pinning a marked foe', value: 4 }] : [],
        abilityName: 'Pinning Bolt',
        combo: marked ? 'Flare + Pinning Bolt combo' : null,
      });
      events.push(...result.events);
      if (result.landed && marked && target.hp > 0) {
        applyStatus(target, 'stunned');
        events.push({ type: 'status', unitId: target.id, status: 'stunned' });
      }
      break;
    }
    case 'ignite': {
      if (isFlooded(battle, to.x, to.y)) {
        events.push({ type: 'miss', x: to.x, y: to.y, text: 'Fizzled: the ground is flooded' });
        events.push({ type: 'log', text: `${unit.name}'s Ignite fizzles on flooded ground.`, tone: 'miss' });
        break;
      }
      const tar = connectedTar(battle, to);
      for (const t of tar) {
        battle.tar.delete(tileKey(t.x, t.y));
        battle.fire.set(tileKey(t.x, t.y), 2);
      }
      if (tar.length > 0) battle.stats.combos += 1;
      for (const victim of unitsHitByIgnite(battle, to).length ? unitsHitByIgnite(battle, to) : (target ? [target] : [])) {
        dealDamage(battle, victim, 3, 'Ignite', '#ff9a4a', events, unit.side);
        if (victim.hp > 0) {
          applyStatus(victim, 'burning');
          events.push({ type: 'status', unitId: victim.id, status: 'burning' });
        }
      }
      if (tar.length === 0 && target === null) battle.fire.set(tileKey(to.x, to.y), 1);
      events.push({ type: 'fire', tiles: tar.length > 0 ? tar : [to] });
      events.push({ type: 'log', text: tar.length > 0 ? `COMBO: ${unit.name} lights the tar: ${tar.length} tiles ablaze!` : `${unit.name} ignites the target.`, tone: tar.length > 0 ? 'combo' : 'wardens' });
      break;
    }
    case 'tar-pot': {
      for (const t of tarCross(battle, to)) {
        battle.tar.set(tileKey(t.x, t.y), 3);
        const u = unitAt(battle, t.x, t.y);
        if (u) {
          applyStatus(u, 'tarred', 2);
          events.push({ type: 'status', unitId: u.id, status: 'tarred' });
        }
      }
      events.push({ type: 'log', text: `${unit.name} hurls a tar pot.`, tone: 'wardens' });
      break;
    }
    case 'tidecall': {
      const healed = Math.min(6, target.maxHp - target.hp);
      target.hp += healed;
      const washed = cleanseStatuses(target);
      events.push({ type: 'heal', unitId: target.id, amount: healed });
      events.push({ type: 'log', text: `${unit.name} heals ${target.name} ${healed}${washed ? ' and washes it clean' : ''}.`, tone: 'wardens' });
      break;
    }
    default:
      break;
  }
  if (unit.ability === 'pinning-bolt' && hasStatus(target, 'stunned')) battle.stats.combos += 1;
  if (unit.ability === 'shove' && events.some((e) => e.type === 'log' && e.tone === 'combo')) battle.stats.combos += 1;
  return events;
}
