// The twelve warden abilities (Q and R per class) and their named combos: target, preview, apply.
import { inBounds, manhattan, neighbours, tileKey } from './grid.js';
import { isFlooded, isPassable, terrainAt } from './terrain.js';
import { canStrike } from './attack-range.js';
import { applyStatus, cleanseStatuses, hasStatus } from './status-effects.js';
import { previewAttack } from './damage-preview.js';
import { dealDamage, enterTileEffects, resolveAttack } from './combat.js';
import { unitAt } from './movement-range.js';

export const ABILITIES = {
  shove: {
    name: 'Shove', key: 'Q', cooldown: 2, target: 'foe', min: 1, max: 1, short: 'push 2; slam, drown, thorns',
    about: '2 damage, push 2 tiles. Slams into walls or units (+3, stun), deep water (+5), brambles, fire.',
  },
  flare: {
    name: 'Flare', key: 'Q', cooldown: 2, target: 'foe', min: 1, max: 4, short: 'mark: +20% hit, +2 dmg',
    about: 'Mark a foe for 2 turns: +20% to hit and +2 damage from every warden.',
  },
  'pinning-bolt': {
    name: 'Pinning Bolt', key: 'Q', cooldown: 2, target: 'foe', min: 2, max: 5, short: 'no cover; marked: +4, stun',
    about: 'A shot that ignores cover. +4 damage and a stun against a marked foe.',
  },
  ignite: {
    name: 'Ignite', key: 'Q', cooldown: 2, target: 'tile', min: 1, max: 4, short: '3 + Burning; lights tar',
    about: '3 damage and Burning. Lit tar becomes a fire field for 2 rounds. Fizzles on flooded ground.',
  },
  'tar-pot': {
    name: 'Tar Pot', key: 'Q', cooldown: 3, target: 'tile', min: 1, max: 4, short: 'tar 5 tiles: slow, Tarred',
    about: 'Tar a cross of 5 tiles for 3 rounds: +1 move cost and Tarred (-2 move).',
  },
  tidecall: {
    name: 'Tidecall', key: 'Q', cooldown: 2, target: 'ally', min: 0, max: 3, short: 'heal 6, cleanse',
    about: 'Heal an ally 6 and wash off Burning, Poison, Tar and Stun.',
  },
  haul: {
    name: 'Haul', key: 'R', cooldown: 3, target: 'foe', min: 2, max: 3, short: 'pull 2 in a line; combos',
    about: 'Hook a foe in a straight line: 2 damage, pull it 2 tiles. Pulls into water, brambles, fire or a unit combo.',
  },
  'searing-lamp': {
    name: 'Searing Lamp', key: 'R', cooldown: 3, target: 'foe', min: 1, max: 3, short: '2; burns a tarred foe',
    about: '2 damage. A Tarred foe catches fire: Burning (Lamp + Tar combo).',
  },
  'riptide-bolt': {
    name: 'Riptide Bolt', key: 'R', cooldown: 3, target: 'foe', min: 2, max: 5, short: 'shot; +3 if foe in water',
    about: 'A shot with +3 damage against a foe in water or on flooded ground (Riptide combo).',
  },
  firebreak: {
    name: 'Firebreak', key: 'R', cooldown: 3, target: 'tile', min: 2, max: 4, short: 'cross of fire, 2 rounds',
    about: 'Sets a cross of dry tiles burning for 2 rounds. Shove or Haul foes into it.',
  },
  'sludge-bomb': {
    name: 'Sludge Bomb', key: 'R', cooldown: 3, target: 'foe', min: 1, max: 3, short: '2 + Tarred; stuns in water',
    about: '2 damage and Tarred. On flooded ground or in water the foe is stunned (Bog Down combo).',
  },
  wellspring: {
    name: 'Wellspring', key: 'R', cooldown: 3, target: 'ally', min: 0, max: 3, short: 'heal 4; 8 in water',
    about: 'Heal an ally 4; double on flooded ground or in shallows (Spring Tide combo).',
  },
};

/** The ability in `slot` (0 is Q, 1 is R), or null. */
export function abilityOf(unit, slot = 0) {
  const id = slot ? unit.ability2 : unit.ability;
  return id ? ABILITIES[id] : null;
}

/** Turns until the ability in `slot` is ready again. */
export function abilityCooldown(unit, slot = 0) {
  return (slot ? unit.cooldown2 : unit.cooldown) ?? 0;
}

export function inWater(battle, t) {
  const ground = terrainAt(battle, t.x, t.y);
  return !!(ground.water || ground.wet || isFlooded(battle, t.x, t.y));
}

/** Can `unit` use its ability in `slot` on tile `to` now? {ok, reason}. */
export function canUseAbility(battle, unit, to, slot = 0) {
  const ability = abilityOf(unit, slot);
  if (!ability) return { ok: false, reason: 'no ability' };
  if (unit.acted) return { ok: false, reason: `${unit.name} has already acted` };
  const wait = abilityCooldown(unit, slot);
  if (wait > 0) return { ok: false, reason: `${ability.name} is recharging (${wait} turn${wait > 1 ? 's' : ''})` };
  const strike = canStrike(battle, unit, unit, to, { min: ability.min, max: ability.max });
  if (!strike.ok && !(ability.min === 0 && manhattan(unit, to) === 0)) return strike;
  if (ability === ABILITIES.haul && to.x !== unit.x && to.y !== unit.y) return { ok: false, reason: 'Haul needs a foe in a straight line' };
  const occupant = unitAt(battle, to.x, to.y);
  if (ability.target === 'foe' && (!occupant || occupant.side === unit.side)) return { ok: false, reason: `${ability.name} needs a foe` };
  if (ability.target === 'ally' && (!occupant || occupant.side !== unit.side)) return { ok: false, reason: `${ability.name} needs an ally` };
  if (ability.target === 'tile' && !isPassable(battle, to.x, to.y)) return { ok: false, reason: 'not a tile that can be hit' };
  return { ok: true, reason: '' };
}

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

export function previewAbility(battle, unit, to, slot = 0) {
  const ability = abilityOf(unit, slot);
  const target = unitAt(battle, to.x, to.y);
  const id = slot ? unit.ability2 : unit.ability;
  switch (id) {
    case 'shove':
    case 'haul': {
      const p = previewAttack(battle, unit, target, unit, { power: 2, ignoreArmor: true, combo: id === 'haul' ? 'pull 2 tiles' : 'push 2 tiles' });
      const push = simulatePush(battle, unit, target, id === 'haul');
      p.hit = { ...p.hit, chance: 100, modifiers: [{ label: `${ability.name} always lands`, value: 0, kind: 'ability' }] };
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
      return { ability: ability.name, words, combo: words.startsWith('COMBO') ? words : null, targets: struck.map((u) => u.id), damage: 3, chance: 100, tiles: tar.length > 0 ? tar : [to] };
    }
    case 'tar-pot':
      return { ability: ability.name, words: 'tars a cross of 5 tiles for 3 rounds', tiles: tarCross(battle, to), chance: 100 };
    case 'flare':
      return { ability: ability.name, words: `marks ${target.name}: +20% to hit, +2 damage for 2 turns`, targets: [target.id], chance: 100 };
    case 'tidecall':
      return { ability: ability.name, words: `heals ${target.name} 6 and cleanses`, targets: [target.id], chance: 100 };
    case 'riptide-bolt': {
      const wet = inWater(battle, target);
      return previewAttack(battle, unit, target, unit, {
        bonus: wet ? [{ label: 'riptide: foe in the water', value: 3 }] : [],
        combo: wet ? 'COMBO: Riptide: +3 damage against a foe in the water' : 'drives the foe; +3 if it stands in water',
      });
    }
    case 'searing-lamp':
    case 'sludge-bomb': {
      const p = previewAttack(battle, unit, target, unit, { power: 2, ignoreArmor: true });
      p.hit = { ...p.hit, chance: 100, modifiers: [{ label: `${ability.name} always lands`, value: 0, kind: 'ability' }] };
      p.chance = 100;
      p.combo = secondaryCombo(battle, id, target) ?? (id === 'searing-lamp' ? 'burns a Tarred foe' : 'Tarred; stuns in water');
      return p;
    }
    case 'firebreak':
      return { ability: ability.name, words: 'sets a cross of dry tiles burning for 2 rounds', tiles: tarCross(battle, to), chance: 100 };
    case 'wellspring': {
      const wet = inWater(battle, target);
      const words = wet ? `COMBO: Spring Tide: heals ${target.name} 8` : `heals ${target.name} 4`;
      return { ability: ability.name, words, combo: wet ? words : null, targets: [target.id], chance: 100 };
    }
    default:
      return null;
  }
}

function secondaryCombo(battle, id, target) {
  if (id === 'searing-lamp' && hasStatus(target, 'tarred')) return 'COMBO: Lamp + Tar: the tarred foe catches fire';
  if (id === 'sludge-bomb' && inWater(battle, target)) return 'COMBO: Bog Down: sludge in the water stuns it';
  return null;
}

function unitsHitByIgnite(battle, to) {
  if (isFlooded(battle, to.x, to.y)) return [];
  const tiles = connectedTar(battle, to);
  const area = tiles.length > 0 ? tiles : [to];
  return area.map((t) => unitAt(battle, t.x, t.y)).filter((u) => u !== null);
}

export function simulatePush(battle, pusher, target, pull = false) {
  const dx = Math.sign(target.x - pusher.x) * (pull ? -1 : 1);
  const dy = Math.sign(target.y - pusher.y) * (pull ? -1 : 1);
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
    if (pull && nx === pusher.x && ny === pusher.y) break;
    if (!inBounds(nx, ny) || terrainAt(battle, nx, ny).blocksSight || (unitAt(battle, nx, ny) && unitAt(battle, nx, ny) !== target)) {
      extraDamage += 3;
      stun = true;
      words = 'COMBO: Wall Slam: +3 damage and stunned';
      break;
    }
    if (terrainAt(battle, nx, ny).water) {
      extraDamage += 5;
      drown = true;
      words = 'COMBO: Undertow: deep water drags it under, +5 damage';
      break;
    }
    x = nx;
    y = ny;
    path.push({ x, y });
  }
  const landing = { x, y };
  if (!stun && !drown) {
    if (terrainAt(battle, x, y).hazard) words = 'COMBO: Thornbed: forced into brambles, 3 damage';
    if (battle.fire.has(tileKey(x, y))) words = 'COMBO: Into the Fire: forced into flames, Burning';
  }
  return { path, landing, extraDamage, words, stun };
}

/** Use `unit`'s ability on tile `to`. Returns the events for the screen. */
export function useAbility(battle, unit, to, slot = 0) {
  const ability = abilityOf(unit, slot);
  const id = slot ? unit.ability2 : unit.ability;
  const target = unitAt(battle, to.x, to.y);
  const planned = previewAbility(battle, unit, to, slot);
  const events = [{ type: 'ability', unitId: unit.id, name: ability.name, x: to.x, y: to.y }];
  unit.acted = true;
  unit.moved = true;
  if (slot) unit.cooldown2 = ability.cooldown + 1;
  else unit.cooldown = ability.cooldown + 1;
  battle.stats.abilities += 1;
  switch (id) {
    case 'shove':
    case 'haul': {
      const push = simulatePush(battle, unit, target, id === 'haul');
      dealDamage(battle, target, planned.damage, ability.name, null, events, unit.side);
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
      const verb = id === 'haul' ? 'hauls' : 'shoves';
      const how = id === 'haul' && !push.words.startsWith('COMBO') ? `pulled ${push.path.length} tile${push.path.length === 1 ? '' : 's'}` : push.words.replace('COMBO: ', '');
      events.push({ type: 'log', text: `${unit.name} ${verb} ${target.name}: ${how}.`, tone: push.words.startsWith('COMBO') ? 'combo' : 'wardens' });
      if (push.words.startsWith('COMBO')) battle.stats.combos += 1;
      break;
    }
    case 'riptide-bolt': {
      const wet = inWater(battle, target);
      const result = resolveAttack(battle, unit, target, {
        bonus: wet ? [{ label: 'riptide: foe in the water', value: 3 }] : [],
        abilityName: 'Riptide Bolt',
        combo: wet ? 'Riptide combo' : null,
      });
      events.push(...result.events);
      if (result.landed && wet) battle.stats.combos += 1;
      break;
    }
    case 'searing-lamp':
    case 'sludge-bomb': {
      const combo = secondaryCombo(battle, id, target);
      dealDamage(battle, target, planned.damage, ability.name, id === 'searing-lamp' ? '#ff9a4a' : '#c9a0ff', events, unit.side);
      if (target.hp > 0) {
        const status = id === 'sludge-bomb' ? 'tarred' : combo ? 'burning' : null;
        if (status) {
          applyStatus(target, status);
          events.push({ type: 'status', unitId: target.id, status });
        }
        if (id === 'sludge-bomb' && combo) {
          applyStatus(target, 'stunned');
          events.push({ type: 'status', unitId: target.id, status: 'stunned' });
        }
      }
      if (combo) battle.stats.combos += 1;
      events.push({ type: 'log', text: combo ? `${combo} (${unit.name} on ${target.name}).` : `${unit.name}'s ${ability.name} hits ${target.name}.`, tone: combo ? 'combo' : 'wardens' });
      break;
    }
    case 'firebreak': {
      const tiles = tarCross(battle, to);
      for (const t of tiles) {
        battle.tar.delete(tileKey(t.x, t.y));
        battle.fire.set(tileKey(t.x, t.y), 2);
        const u = unitAt(battle, t.x, t.y);
        if (u && u.side !== unit.side) {
          applyStatus(u, 'burning');
          events.push({ type: 'status', unitId: u.id, status: 'burning' });
        }
      }
      events.push({ type: 'fire', tiles });
      events.push({ type: 'log', text: `${unit.name} lays a firebreak: ${tiles.length} tiles burn.`, tone: 'wardens' });
      break;
    }
    case 'wellspring': {
      const amount = Math.min(planned.combo ? 8 : 4, target.maxHp - target.hp);
      target.hp += amount;
      events.push({ type: 'heal', unitId: target.id, amount });
      if (planned.combo) battle.stats.combos += 1;
      events.push({ type: 'log', text: planned.combo ? `COMBO: Spring Tide: ${unit.name} heals ${target.name} ${amount}.` : `${unit.name} heals ${target.name} ${amount}.`, tone: planned.combo ? 'combo' : 'wardens' });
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
  if (id === 'pinning-bolt' && hasStatus(target, 'stunned')) battle.stats.combos += 1;
  return events;
}
