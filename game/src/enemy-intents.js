// What each foe will do next, fixed as the wardens' phase begins and honoured by enemy-ai.js.
import { planEnemyTurn, bellWouldToll } from './enemy-ai.js';
import { classOf } from './unit-classes.js';
import { hasStatus } from './status-effects.js';
import { drawLeader, spotsAround } from './label-layout.js';

function intentFor(battle, foe) {
  const boss = classOf(foe).boss;
  const summon = boss && battle.round % 3 === 0 ? ' + summons' : '';
  if (boss && bellWouldToll(battle, foe)) return { kind: 'bell', badge: 'BELL 4', words: `bell: 4 dmg within 2${summon}` };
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
export function drawIntentBadges(ctx, battle, pointOf, space) {
  if (battle.phase !== 'wardens') return;
  ctx.font = '800 12px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  const foes = battle.units.filter((foe) => foe.side === 'court' && foe.hp > 0 && intentOf(battle, foe));
  foes.sort((a, b) => a.y - b.y || a.x - b.x);
  for (const foe of foes) {
    const intent = intentOf(battle, foe);
    const p = pointOf(foe);
    const w = ctx.measureText(intent.badge).width + 12;
    const spots = spotsAround(p.x, p.y, w, 17);
    const r = space ? space.place(spots) : spots[0];
    if (r.y + 17 < p.y - 76) drawLeader(ctx, r, p.x, p.y - 76, TONES[intent.kind]);
    ctx.fillStyle = TONES[intent.kind];
    ctx.strokeStyle = '#12161a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, w, 17, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(intent.badge, r.x + w / 2, r.y + 9);
  }
}
