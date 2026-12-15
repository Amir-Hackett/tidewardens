// Scripted replays for screenshots and play-tests: ?seed=N&script=a;b;c feeds commands to the
// game controller exactly as clicks and keys do, with beats resolved instantly. Besides the
// controller's own commands, a script may use these autopilot steps (all made of real commands):
//   play-to:M   autopilot whole missions (first reward each time) until mission M (0-based)
//   rounds:N    autopilot N whole rounds of the current battle
//   act:N       autopilot the next N wardens' turns, then stop mid-turn
//   aim         select the warden with the best strike and hover its target
//   aim-ability select a warden whose ability has a target and hover the best one
import { planWardenTurn, wardenActingOrder, chooseAbilityTarget } from './autoplay.js';
import { readyWardens } from './turn-order.js';
import { targetsInRange } from './attack-range.js';
import { previewAttack } from './damage-preview.js';
import { canUseAbility } from './abilities.js';

function settle(controller) {
  controller.update(0);
}

function autoRound(controller) {
  controller.command('auto');
  settle(controller);
}

function playTo(controller, missionIndex) {
  let guard = 0;
  while (controller.game.campaign.missionIndex < missionIndex && guard++ < 200) {
    const status = controller.game.campaign.status;
    if (status === 'reward') controller.command('reward:0');
    else if (status === 'defeat') controller.command('retry');
    else if (status === 'complete') break;
    else autoRound(controller);
  }
}

function actSome(controller, count) {
  const battle = controller.game.battle;
  for (const w of wardenActingOrder(battle).slice(0, count)) {
    for (const step of planWardenTurn(battle, w)) controller.command(step);
    settle(controller);
  }
}

function aim(controller) {
  const battle = controller.game.battle;
  let best = null;
  for (const w of readyWardens(battle)) {
    for (const t of targetsInRange(battle, w)) {
      const p = previewAttack(battle, w, t);
      const mixed = p.hit.modifiers.some((m) => m.value < 0) && p.hit.modifiers.some((m) => m.value > 0);
      const score = p.hit.modifiers.length * 10 + (mixed ? 25 : 0) + (p.chance < 100 ? 10 : 0) + p.damage;
      if (!best || score > best.score) best = { w, t, score };
    }
  }
  if (!best) return;
  controller.command(`select:${best.w.id}`);
  controller.command(`hover:${best.t.x},${best.t.y}`);
}

function aimAbility(controller) {
  const battle = controller.game.battle;
  const order = ['arbalest', 'kindler', 'bulwark', 'tarwright', 'lamplighter', 'mender'];
  const ready = readyWardens(battle).sort((a, b) => order.indexOf(a.classId) - order.indexOf(b.classId));
  for (const w of ready) {
    const target = chooseAbilityTarget(battle, w);
    if (!target) continue;
    controller.command(`select:${w.id}`);
    controller.command('ability');
    controller.command(`hover:${target.x},${target.y}`);
    return;
  }
}

/** Flare a foe the Arbalest can also reach, then aim a Pinning Bolt at it (the combo). */
function comboAim(controller) {
  const battle = controller.game.battle;
  const ready = readyWardens(battle);
  const lamp = ready.find((u) => u.ability === 'flare' && u.cooldown === 0);
  const bow = ready.find((u) => u.ability === 'pinning-bolt' && u.cooldown === 0);
  if (!lamp || !bow) return aimAbility(controller);
  const foes = battle.units.filter((f) => f.hp > 0 && f.side === 'court');
  const both = foes.find((f) => canUseAbility(battle, lamp, f).ok && canUseAbility(battle, bow, f).ok);
  if (!both) return aimAbility(controller);
  for (const c of [`select:${lamp.id}`, `ability:${both.x},${both.y}`, `select:${bow.id}`, 'ability', `hover:${both.x},${both.y}`]) {
    controller.command(c);
    settle(controller);
  }
}

/** Autopilot wardens one at a time until a shot misses (so its reason is on screen). */
function actUntilMiss(controller, limit) {
  const battle = controller.game.battle;
  for (let i = 0; i < limit; i += 1) {
    const misses = battle.stats.misses;
    const next = wardenActingOrder(battle)[0];
    if (!next) {
      autoRound(controller);
      continue;
    }
    for (const step of planWardenTurn(battle, next)) controller.command(step);
    settle(controller);
    if (battle.stats.misses > misses || battle.outcome) return;
  }
}

/** Autopilot until the current mission is won and its reward screen is up. */
function untilReward(controller) {
  let guard = 0;
  while (controller.game.campaign.status !== 'reward' && controller.game.campaign.status !== 'complete' && guard++ < 80) {
    if (controller.game.campaign.status === 'defeat') controller.command('retry');
    else autoRound(controller);
  }
}

/** Run a whole script; every step is a controller command or one of the autopilot steps above. */
export function runScript(controller, script) {
  for (const raw of script.split(';').map((s) => s.trim()).filter(Boolean)) {
    const [name, arg] = raw.split(':');
    if (name === 'play-to') playTo(controller, Number(arg));
    else if (name === 'combo-aim') comboAim(controller);
    else if (name === 'until-miss') actUntilMiss(controller, Number(arg ?? 12));
    else if (name === 'until-reward') untilReward(controller);
    else if (name === 'hover-foe') {
      const foe = controller.game.battle.units.find((u) => u.hp > 0 && u.classId === arg);
      controller.command('cancel');
      controller.command('cancel');
      if (foe) controller.command(`hover:${foe.x},${foe.y}`);
    }
    else if (name === 'rounds') for (let i = 0; i < Number(arg); i += 1) autoRound(controller);
    else if (name === 'act') actSome(controller, Number(arg));
    else if (name === 'aim') aim(controller);
    else if (name === 'aim-ability') aimAbility(controller);
    else {
      controller.command(raw);
      settle(controller);
    }
  }
}
