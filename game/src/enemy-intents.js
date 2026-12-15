// What each foe will do next, fixed at the start of the wardens' phase and shown as a badge over
// it and a line in the side panel. On its turn the foe does what it showed (enemy-ai.js), unless
// its target has fallen or got out of reach, and then the log says so.
import { planEnemyTurn, bellWouldToll } from './enemy-ai.js';
import { classOf } from './unit-classes.js';
import { hasStatus } from './status-effects.js';

function intentFor(battle, foe) {
  const boss = classOf(foe).boss;
  const summon = boss && battle.round % 3 === 0 ? ', calls a Mireling' : '';
  if (boss && bellWouldToll(battle, foe)) return { kind: 'bell', badge: 'BELL 4', words: `tolls the bell: 4 to wardens within 2${summon}` };
  const plan = planEnemyTurn(battle, foe);
  if (!plan.strike) return { kind: 'move', badge: 'MOVE', words: `advances; strikes anyone in reach${summon}` };
  const { target, preview } = plan.strike;
  return { kind: 'attack', targetId: target.id, badge: `${preview.damage} ▸ ${target.name}`, words: `hits ${target.name} for ${preview.damage} (${preview.chance}%)${summon}` };
}

/** Decide and store every living foe's intent (called as the wardens' phase begins). */
export function planIntents(battle) {
  battle.intents = new Map();
  for (const foe of battle.units) if (foe.side === 'court' && foe.hp > 0) battle.intents.set(foe.id, intentFor(battle, foe));
}

/** A foe's intent as it stands now: a foe stunned since then loses its turn. */
export function intentOf(battle, foe) {
  if (hasStatus(foe, 'stunned')) return { kind: 'stunned', badge: 'STUNNED', words: 'is stunned: loses its turn' };
  return battle.intents?.get(foe.id) ?? null;
}

const TONES = { attack: '#d4202c', bell: '#1f6fd1', move: '#6b5a7a', stunned: '#7a68c9' };

/** The intent badges over the Silt Court, drawn above everything on the board. */
export function drawIntentBadges(ctx, battle, pointOf) {
  if (battle.phase !== 'wardens') return;
  ctx.font = '800 12px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const foe of battle.units) {
    const intent = foe.side === 'court' && foe.hp > 0 ? intentOf(battle, foe) : null;
    if (!intent) continue;
    const p = pointOf(foe);
    p.y = Math.max(p.y, 202);
    const w = ctx.measureText(intent.badge).width + 12;
    ctx.fillStyle = TONES[intent.kind];
    ctx.strokeStyle = '#12161a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x - w / 2 - 6, p.y - 94, w, 17, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(intent.badge, p.x - 6, p.y - 85);
  }
}
