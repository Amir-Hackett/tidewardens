// The game's command layer. Mouse clicks, keys, the autopilot and scripted replays all arrive
// here as the same command strings ("click:x,y", "select:id", "ability", "end", ...), so a replay
// reaches exactly the state play would. It owns the campaign, the battle, the selection and the
// queue of timed beats that lets each foe's turn resolve one at a time on screen.
import { createCampaign, battleSeedFor, chooseReward, finishMission, retryMission, rewardChoices } from './campaign.js';
import { attackWith, createBattle, moveUnit, recordEvents, undoMove, unitById, waitUnit } from './battle-state.js';
import { beginPhase, courtActingOrder, endCourtPhase, readyWardens } from './turn-order.js';
import { performEnemyTurn } from './enemy-ai.js';
import { abilityOf, canUseAbility, previewAbility, useAbility } from './abilities.js';
import { reachableTiles, unitAt } from './movement-range.js';
import { canStrike, threatTiles } from './attack-range.js';
import { previewAttack } from './damage-preview.js';
import { tileKey } from './grid.js';
import { planWardenTurn, wardenActingOrder } from './autoplay.js';

export function createGameController(seed, presenter) {
  const game = {
    campaign: createCampaign(seed),
    battle: null,
    selectedId: null,
    mode: 'move',
    hover: null,
    confirmEnd: false,
    notice: null,
    queue: [],
    wait: 0,
    instant: false,
    lastResult: null,
    reach: null,
    threat: null,
  };

  function say(text, tone = 'info') {
    game.notice = { text, tone, age: 0 };
  }

  function present(events) {
    if (events && events.length) presenter.play(events, game);
  }

  function startMission() {
    game.battle = createBattle(game.campaign.missionIndex, game.campaign.roster, game.campaign.upgrades, battleSeedFor(game.campaign));
    game.selectedId = null;
    game.mode = 'move';
    game.confirmEnd = false;
    presenter.reset(game);
    say(`${game.battle.mission.name}: ${game.battle.mission.briefing}`, 'brief');
  }

  function selected() {
    return game.selectedId === null ? null : unitById(game.battle, game.selectedId);
  }

  function refreshRanges() {
    const unit = selected();
    if (!unit || unit.hp <= 0) {
      game.reach = null;
      game.threat = null;
      return;
    }
    game.reach = unit.moved ? new Map([[tileKey(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]) : reachableTiles(game.battle, unit);
    game.threat = unit.acted ? new Set() : threatTiles(game.battle, unit, game.reach);
  }

  function select(unit) {
    game.selectedId = unit ? unit.id : null;
    game.mode = 'move';
    refreshRanges();
  }

  function busy() {
    return game.queue.length > 0 || game.wait > 0;
  }

  function afterAction(events) {
    present(events);
    const unit = selected();
    if (unit && unit.acted) {
      const next = readyWardens(game.battle)[0] ?? null;
      select(next);
    } else refreshRanges();
    checkEnd();
  }

  function checkEnd() {
    const b = game.battle;
    if (!b.outcome) return false;
    // Let the last blow land on screen before the result screen comes up.
    game.queue.push({ wait: 1.1, run: () => [] });
    game.queue.push({
      wait: 0.9,
      run: () => {
        game.lastResult = finishMission(game.campaign, b);
        game.selectedId = null;
        return [];
      },
    });
    return true;
  }

  /** Queue the whole Silt Court phase: one beat per foe, then the new round. */
  function runCourtPhase() {
    const b = game.battle;
    game.selectedId = null;
    game.confirmEnd = false;
    game.reach = null;
    game.threat = null;
    game.queue.push({ wait: 0.5, run: () => recordEvents(b, beginPhase(b, 'court')) });
    game.queue.push({
      wait: 0,
      run: () => {
        if (b.outcome) return [];
        const order = courtActingOrder(b);
        const beats = order.map((foe) => ({
          wait: 0.75,
          run: () => (b.outcome || foe.hp <= 0 || foe.acted ? [] : recordEvents(b, performEnemyTurn(b, foe))),
        }));
        beats.push({
          wait: 0.3,
          run: () => {
            if (b.outcome) return [];
            const events = recordEvents(b, endCourtPhase(b));
            select(readyWardens(b)[0] ?? null);
            if (!b.outcome) say(`Round ${b.round}: your wardens' turn.`, 'phase');
            return events;
          },
        });
        game.queue.unshift(...beats);
        return [];
      },
    });
  }

  function tileFrom(arg) {
    const [x, y] = arg.split(',').map(Number);
    return { x, y };
  }

  function clickTile(t) {
    const b = game.battle;
    const unit = selected();
    const there = unitAt(b, t.x, t.y);
    if (unit && game.mode === 'ability') return abilityAt(t);
    if (there && there.side === 'wardens') {
      if (unit && unit.ability === 'tidecall' && there !== unit && game.mode === 'ability') return abilityAt(t);
      select(there);
      return;
    }
    if (there && unit) return attackAt(t);
    if (unit && game.reach && game.reach.has(tileKey(t.x, t.y)) && !unit.moved) return moveTo(t);
    if (unit && unit.moved && !unit.acted && t.x === unit.x && t.y === unit.y) return;
    select(null);
  }

  function moveTo(t) {
    const unit = selected();
    if (!unit) return;
    const events = moveUnit(game.battle, unit, t.x, t.y);
    if (!events) {
      say(unit.moved ? `${unit.name} has already moved (U to undo).` : 'Out of reach: that tile costs more movement than is left.', 'warn');
      return;
    }
    afterAction(events);
  }

  function attackAt(t) {
    const unit = selected();
    const target = unitAt(game.battle, t.x, t.y);
    if (!unit || !target) return;
    const result = attackWith(game.battle, unit, target);
    if (result.refused) {
      say(`Can't attack: ${result.refused}.`, 'warn');
      return;
    }
    afterAction(result);
  }

  function abilityAt(t) {
    const unit = selected();
    if (!unit) return;
    const check = canUseAbility(game.battle, unit, t);
    if (!check.ok) {
      say(`${abilityOf(unit).name}: ${check.reason}.`, 'warn');
      return;
    }
    const events = recordEvents(game.battle, useAbility(game.battle, unit, t));
    game.mode = 'move';
    afterAction(events);
  }

  function endTurn(force) {
    const left = readyWardens(game.battle);
    if (left.length > 0 && !game.confirmEnd && !force) {
      game.confirmEnd = true;
      say(`${left.length} warden${left.length > 1 ? 's have' : ' has'} not acted. Press E again to end the turn.`, 'confirm');
      return;
    }
    for (const u of left) waitUnit(game.battle, u);
    runCourtPhase();
  }

  /** Run one command string. Returns false when it was ignored. */
  function command(text) {
    const [name, arg] = text.split(':');
    const c = game.campaign;
    if (name === 'hover') {
      game.hover = arg ? tileFrom(arg) : null;
      return true;
    }
    if (c.status === 'reward') {
      if (name === 'reward') {
        chooseReward(c, rewardChoices(c)[Number(arg)]);
        startMission();
        return true;
      }
      return false;
    }
    if (c.status === 'defeat') {
      if (name === 'retry') {
        retryMission(c);
        startMission();
        return true;
      }
      return false;
    }
    if (c.status === 'complete') {
      if (name === 'restart') {
        game.campaign = createCampaign((c.seed + 1) >>> 0);
        startMission();
        return true;
      }
      return false;
    }
    if (busy() || game.battle.phase !== 'wardens' || game.battle.outcome) return false;
    if (name !== 'end') game.confirmEnd = false;
    const unit = selected();
    switch (name) {
      case 'click':
        clickTile(tileFrom(arg));
        return true;
      case 'select':
        select(unitById(game.battle, Number(arg)));
        return true;
      case 'move':
        moveTo(tileFrom(arg));
        return true;
      case 'attack':
        attackAt(tileFrom(arg));
        return true;
      case 'ability':
        if (arg) abilityAt(tileFrom(arg));
        else if (unit && abilityOf(unit)) {
          if (unit.cooldown > 0) say(`${abilityOf(unit).name} is recharging: ${unit.cooldown} more turn${unit.cooldown > 1 ? 's' : ''}.`, 'warn');
          else if (unit.acted) say(`${unit.name} has already acted.`, 'warn');
          else {
            game.mode = game.mode === 'ability' ? 'move' : 'ability';
            if (game.mode === 'ability') say(`${abilityOf(unit).name}: ${abilityOf(unit).about}`, 'info');
          }
        }
        return true;
      case 'cancel':
        if (game.mode === 'ability') game.mode = 'move';
        else select(null);
        return true;
      case 'undo': {
        const events = unit ? undoMove(game.battle, unit) : null;
        if (events) afterAction(events);
        else say('Nothing to undo: a unit that has acted or been hurt by its move cannot step back.', 'warn');
        return true;
      }
      case 'wait':
        if (unit) afterAction(waitUnit(game.battle, unit));
        return true;
      case 'next': {
        const ready = readyWardens(game.battle);
        if (ready.length === 0) return true;
        const at = ready.findIndex((u) => u.id === game.selectedId);
        select(ready[(at + 1) % ready.length]);
        return true;
      }
      case 'end':
        endTurn(false);
        return true;
      case 'auto': {
        // The autopilot's whole phase: each ready warden's planned commands, then end turn.
        for (const w of wardenActingOrder(game.battle)) {
          if (game.battle.outcome) break;
          for (const step of planWardenTurn(game.battle, w)) command(step);
          if (!w.acted && w.hp > 0) {
            select(w);
            command('wait');
          }
        }
        if (!game.battle.outcome) endTurn(true);
        return true;
      }
      default:
        return false;
    }
  }

  /** Advance timed beats by `dt` seconds (all at once in instant mode). */
  function update(dt) {
    if (game.notice) game.notice.age += dt;
    if (game.wait > 0) game.wait = Math.max(0, game.wait - (game.instant ? Infinity : dt));
    while (game.wait === 0 && game.queue.length > 0) {
      const beat = game.queue.shift();
      present(beat.run());
      game.wait = game.instant ? 0 : beat.wait;
    }
    if (game.battle && game.battle.outcome && game.queue.length === 0 && game.wait === 0 && game.campaign.status === 'battle') checkEnd();
  }

  /** What the cursor would do on the hovered tile: an attack or ability preview, or a refusal. */
  function hoverPreview() {
    const unit = selected();
    const t = game.hover;
    if (!unit || !t || !game.battle || game.battle.phase !== 'wardens') return null;
    const target = unitAt(game.battle, t.x, t.y);
    if (game.mode === 'ability') {
      const check = canUseAbility(game.battle, unit, t);
      if (!check.ok) return { refused: check.reason, x: t.x, y: t.y, ability: true };
      return { ...previewAbility(game.battle, unit, t), x: t.x, y: t.y, ability: abilityOf(unit).name };
    }
    if (!target || target.side === unit.side || unit.acted) return null;
    const strike = canStrike(game.battle, unit, unit, target);
    if (!strike.ok) return { refused: strike.reason, x: t.x, y: t.y };
    return { ...previewAttack(game.battle, unit, target), x: t.x, y: t.y };
  }

  return { game, command, update, startMission, selected, hoverPreview, refreshRanges };
}
