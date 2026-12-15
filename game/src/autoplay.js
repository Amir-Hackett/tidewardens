// A warden autopilot: plays the player's side by the same rules and commands a person uses. It
// drives the screenshot scenes (so every capture is a real position reached by real play) and
// the replay play-tests. It looks for the class combos first, then moves and strikes like a foe.
import { manhattan } from './grid.js';
import { reachableTiles, unitAt } from './movement-range.js';
import { canUseAbility, connectedTar, tarCross } from './abilities.js';
import { hasStatus } from './status-effects.js';
import { planEnemyTurn } from './enemy-ai.js';
import { simulatePush } from './abilities.js';
import { terrainAt } from './terrain.js';

/** The ability use worth taking for `unit` from where it stands, as {x, y}, or null. */
export function chooseAbilityTarget(battle, unit) {
  if (unit.cooldown > 0 || unit.acted) return null;
  const foes = battle.units.filter((u) => u.hp > 0 && u.side !== unit.side);
  const allies = battle.units.filter((u) => u.hp > 0 && u.side === unit.side);
  const ok = (t) => canUseAbility(battle, unit, t).ok;
  switch (unit.ability) {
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
  if (now) return [...commands, `ability:${now.x},${now.y}`];
  const plan = planEnemyTurn(battle, unit);
  if (plan.to.x !== unit.x || plan.to.y !== unit.y) commands.push(`move:${plan.to.x},${plan.to.y}`);
  commands.push(plan.strike ? `attack:${plan.strike.target.x},${plan.strike.target.y}` : 'wait');
  return commands;
}

/** Order the wardens act in: supports that set up combos first, then the rest. */
export function wardenActingOrder(battle) {
  const rank = { lamplighter: 0, tarwright: 1, bulwark: 2, arbalest: 3, kindler: 4, mender: 5 };
  return battle.units
    .filter((u) => u.side === 'wardens' && u.hp > 0 && !u.acted)
    .sort((a, b) => rank[a.classId] - rank[b.classId]);
}

export { manhattan, reachableTiles, unitAt };
