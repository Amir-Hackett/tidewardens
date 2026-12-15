// A warden autopilot using the player's own commands, for the screenshot scenes and play-tests.
import { manhattan } from './grid.js';
import { reachableTiles, unitAt } from './movement-range.js';
import { canUseAbility, connectedTar, inWater, tarCross } from './abilities.js';
import { hasStatus } from './status-effects.js';
import { planEnemyTurn } from './enemy-ai.js';
import { simulatePush } from './abilities.js';
import { terrainAt } from './terrain.js';

export function chooseAbilityTarget(battle, unit) {
  if (unit.acted) return null;
  for (const slot of [0, 1]) {
    const t = chooseFor(battle, unit, slot);
    if (t) return { x: t.x, y: t.y, slot };
  }
  return null;
}

function chooseFor(battle, unit, slot) {
  const foes = battle.units.filter((u) => u.hp > 0 && u.side !== unit.side);
  const allies = battle.units.filter((u) => u.hp > 0 && u.side === unit.side);
  const ok = (t) => canUseAbility(battle, unit, t, slot).ok;
  const weakest = (list) => list.filter(ok).sort((a, b) => a.hp - b.hp)[0] ?? null;
  switch (slot ? unit.ability2 : unit.ability) {
    case 'haul':
      return foes.find((f) => {
        if (!ok(f)) return false;
        const pull = simulatePush(battle, unit, f, true);
        return pull.words.startsWith('COMBO');
      }) ?? null;
    case 'searing-lamp':
      return weakest(foes.filter((f) => hasStatus(f, 'tarred') && !hasStatus(f, 'burning')));
    case 'riptide-bolt':
    case 'sludge-bomb':
      return weakest(foes.filter((f) => inWater(battle, f)));
    case 'firebreak': {
      for (const f of foes) {
        if (!ok(f)) continue;
        const cross = tarCross(battle, f);
        const caught = cross.filter((t) => foes.some((g) => g.x === t.x && g.y === t.y)).length;
        if (caught >= 2 && !cross.some((t) => allies.some((a) => a.x === t.x && a.y === t.y))) return f;
      }
      return null;
    }
    case 'wellspring':
      return allies.filter((a) => a.hp <= a.maxHp * 0.6 && ok(a)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null;
    case 'flare': {
      const shooters = allies.filter((a) => a !== unit && !a.acted).length;
      if (shooters === 0) return null;
      return foes.filter((f) => !hasStatus(f, 'marked') && ok(f)).sort((a, b) => b.hp - a.hp)[0] ?? null;
    }
    case 'pinning-bolt':
      return foes.filter((f) => hasStatus(f, 'marked') && ok(f)).sort((a, b) => a.hp - b.hp)[0] ?? null;
    case 'shove':
      return foes.filter((f) => ok(f) && (simulatePush(battle, unit, f).extraDamage > 0 || terrainAt(battle, simulatePush(battle, unit, f).landing.x, simulatePush(battle, unit, f).landing.y).hazard))[0] ?? null;
    case 'tar-pot': {
      let best = null;
      for (const f of foes) {
        if (!ok(f)) continue;
        const caught = tarCross(battle, f).filter((t) => foes.some((g) => g.x === t.x && g.y === t.y)).length;
        if (caught >= 1 && (!best || caught > best.caught)) best = { x: f.x, y: f.y, caught };
      }
      return best;
    }
    case 'ignite': {
      for (const f of foes) if (ok(f) && connectedTar(battle, f).length > 0) return f;
      return foes.filter((f) => ok(f) && !hasStatus(f, 'burning')).sort((a, b) => a.hp - b.hp)[0] ?? null;
    }
    case 'tidecall':
      return allies.filter((a) => a.hp <= a.maxHp * 0.6 && ok(a)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null;
    default:
      return null;
  }
}

/**
 * The commands for one warden's turn, as the command strings the controller accepts:
 * "select:id", "move:x,y", "ability:x,y", "attack:x,y" or "wait".
 */
export function planWardenTurn(battle, unit) {
  const commands = [`select:${unit.id}`];
  const now = chooseAbilityTarget(battle, unit);
  if (now) return [...commands, `${now.slot ? 'ability2' : 'ability'}:${now.x},${now.y}`];
  const plan = planEnemyTurn(battle, unit);
  if (plan.to.x !== unit.x || plan.to.y !== unit.y) commands.push(`move:${plan.to.x},${plan.to.y}`);
  commands.push(plan.strike ? `attack:${plan.strike.target.x},${plan.strike.target.y}` : 'wait');
  return commands;
}

export function wardenActingOrder(battle) {
  const rank = { lamplighter: 0, tarwright: 1, bulwark: 2, arbalest: 3, kindler: 4, mender: 5 };
  return battle.units
    .filter((u) => u.side === 'wardens' && u.hp > 0 && !u.acted)
    .sort((a, b) => rank[a.classId] - rank[b.classId]);
}

export { manhattan, reachableTiles, unitAt };
