// What an attack or damaging ability will do, before the click: damage after armour and every
// bonus, the hit chance and its modifiers, the target's health after, and whether it is lethal.
// The same numbers drive the resolution in combat.js, so the preview never lies.
import { tileHeight } from './terrain.js';
import { hasStatus, STATUS } from './status-effects.js';
import { hitChance } from './hit-chance.js';

/**
 * Preview `attacker` (at `from`) hitting `target`. `power` overrides the attacker's attack,
 * `bonus` lists extra named damage ({label, value}), and `ignoreCover`/`ignoreArmor` bend rules.
 */
export function previewAttack(battle, attacker, target, from = attacker, options = {}) {
  const hit = hitChance(battle, attacker, target, from, options);
  const parts = [{ label: `${attacker.name}'s attack`, value: options.power ?? attacker.attack }];
  if (hasStatus(target, 'marked')) parts.push({ label: 'marked', value: STATUS.marked.damageBonus });
  if (hit.ranged && tileHeight(battle, from.x, from.y) > tileHeight(battle, target.x, target.y)) parts.push({ label: 'height', value: 1 });
  for (const extra of options.bonus ?? []) parts.push(extra);
  const raw = parts.reduce((sum, p) => sum + p.value, 0);
  const armor = options.ignoreArmor ? 0 : target.armor;
  const damage = Math.max(1, raw - armor);
  return {
    attackerId: attacker.id,
    targetId: target.id,
    damage,
    raw,
    armor,
    parts,
    hit,
    chance: hit.chance,
    hpBefore: target.hp,
    hpAfter: Math.max(0, target.hp - damage),
    lethal: target.hp - damage <= 0,
    combo: options.combo ?? null,
  };
}
