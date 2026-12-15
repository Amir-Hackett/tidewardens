// The HUD: turn-order bar, round and tide gauge, mission box, unit card, attack preview with every
// modifier, the foes' intents or the battle log, and the key hints.
import { BOARD, SIDE_PANEL } from './layout.js';
import { COLORS, font } from './palette.js';
import { drawUnitFigure } from './render-units.js';
import { turnOrderFor, courtActingOrder } from './turn-order.js';
import { intentOf } from './enemy-intents.js';
import { tideForecast, terrainAt, isFlooded } from './terrain.js';
import { objectiveProgress, MISSIONS } from './missions.js';
import { classOf } from './unit-classes.js';
import { abilityCooldown, abilityOf } from './abilities.js';
import { STATUS } from './status-effects.js';

function text(ctx, value, x, y, size, color, weight = 600, align = 'left') {
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function panelBox(ctx, x, y, w, h, edge = COLORS.panelEdge) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawTideGauge(ctx, battle, x, y) {
  const high = battle.tideLevel > 0;
  const f = tideForecast(battle);
  const soon = !high && f.roundsLeft === 1;
  const n = f.roundsLeft;
  const words = !Number.isFinite(n) ? 'HIGH TIDE · held by the bell' : high ? `HIGH TIDE · ebbs in ${n} round${n > 1 ? 's' : ''}`
    : soon ? 'HIGH TIDE NEXT ROUND: low ground floods' : `Tide low · floods in ${n} rounds`;
  ctx.fillStyle = high ? '#1f6fd1' : soon ? '#0f4f8f' : '#1d3440';
  ctx.fillRect(x, y, 296, 21);
  ctx.strokeStyle = high || soon ? '#9fe0ff' : '#3d6070';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, 295, 20);
  const level = high ? 3 : soon ? 2 : 1;
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < level ? '#7fd3ff' : '#2f4a58';
    ctx.fillRect(x + 5 + i * 7, y + 14 - i * 4, 5, 4 + i * 4);
  }
  text(ctx, words, x + 27, y + 15, 12, '#ffffff', 800);
}

export function drawTurnOrderBar(ctx, game, activeId) {
  const battle = game.battle;
  ctx.fillStyle = '#0a1115';
  ctx.fillRect(0, 0, 1280, 96);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, 95, 1280, 1);
  text(ctx, 'TIDEWARDENS', 20, 21, 17, COLORS.gold, 800);
  text(ctx, 'Every 3 rounds the tide floods the low ground.', 20, 38, 12, '#9fe0ff', 700);
  const yours = battle.phase === 'wardens';
  text(ctx, `Round ${battle.round} · ${yours ? 'YOUR TURN' : 'SILT COURT'}`, 20, 62, 20, yours ? '#ffffff' : '#ff9aa8', 800);
  drawTideGauge(ctx, battle, 18, 70);

  const order = turnOrderFor(battle);
  const card = 54;
  const gap = 4;
  let x = 318;
  text(ctx, 'TURN ORDER · YOUR WARDENS', x, 16, 12, '#9fe0ff', 800);
  let lastSide = null;
  for (const { unit, done } of order) {
    if (lastSide && lastSide !== unit.side) {
      ctx.fillStyle = COLORS.court;
      ctx.beginPath();
      ctx.moveTo(x + 2, 36);
      ctx.lineTo(x + 12, 50);
      ctx.lineTo(x + 2, 64);
      ctx.fill();
      ctx.font = font(12, 800);
      x = Math.max(x + 18, 318 + ctx.measureText('TURN ORDER · YOUR WARDENS').width + 14);
      text(ctx, 'THEN THE SILT COURT', x, 16, 12, '#ff9aa8', 800);
    }
    lastSide = unit.side;
    const active = unit.id === activeId;
    ctx.fillStyle = unit.side === 'wardens' ? '#123645' : '#3a1520';
    ctx.fillRect(x, 22, card, 56);
    drawUnitFigure(ctx, unit, x + card / 2, 64, 0.72);
    ctx.fillStyle = unit.side === 'wardens' ? COLORS.hpGood : COLORS.hpFoe;
    ctx.fillRect(x + 3, 73, ((card - 6) * unit.hp) / unit.maxHp, 3);
    if (done) {
      ctx.fillStyle = 'rgba(8, 12, 14, 0.62)';
      ctx.fillRect(x, 22, card, 56);
    }
    ctx.strokeStyle = active ? COLORS.gold : unit.side === 'wardens' ? COLORS.warden : COLORS.court;
    ctx.lineWidth = active ? 4 : 1.5;
    ctx.strokeRect(x + 1, 23, card - 2, 54);
    if (active) {
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(x, 79, card, 15);
      text(ctx, '▲ ACTIVE', x + card / 2, 91, 11, '#1b1405', 800, 'center');
    }
    x += card + gap;
  }
}

function hpBar(ctx, x, y, w, unit) {
  ctx.fillStyle = '#0a0f12';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = unit.side === 'wardens' ? COLORS.hpGood : COLORS.hpFoe;
  ctx.fillRect(x, y, (w * unit.hp) / unit.maxHp, 12);
}

function drawMissionBox(ctx, game, x, y, w) {
  const battle = game.battle;
  const m = battle.mission;
  panelBox(ctx, x, y, w, 132, '#6b5a2a');
  text(ctx, `MISSION ${battle.missionIndex + 1} OF ${MISSIONS.length}`, x + 14, y + 22, 14, COLORS.gold, 800);
  for (let i = 0; i < MISSIONS.length; i += 1) {
    ctx.fillStyle = i < battle.missionIndex ? COLORS.gold : i === battle.missionIndex ? '#ffffff' : '#34474f';
    ctx.beginPath();
    ctx.arc(x + w - 70 + i * 18, y + 17, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, m.name, x + 14, y + 50, 23, '#ffffff', 800);
  text(ctx, `Objective: ${m.objectiveText}`, x + 14, y + 74, 15, '#ffe9a8', 700);
  text(ctx, objectiveProgress(battle), x + 14, y + 94, 13, COLORS.muted, 600);
  const left = battle.units.filter((u) => u.side === 'court' && u.hp > 0).length;
  ctx.fillStyle = '#3a1520';
  ctx.fillRect(x + 10, y + 102, w - 20, 24);
  text(ctx, 'ENEMIES LEFT', x + 18, y + 119, 14, '#ffb3bd', 800);
  text(ctx, String(left), x + 136, y + 121, 20, '#ff6b6b', 800);
  for (let i = 0; i < left; i += 1) {
    const dx = x + 172 + i * 17;
    if (dx > x + w - 20) break;
    ctx.fillStyle = COLORS.court;
    ctx.beginPath();
    ctx.moveTo(dx, y + 114);
    ctx.lineTo(dx + 7, y + 107);
    ctx.lineTo(dx + 14, y + 114);
    ctx.lineTo(dx + 7, y + 121);
    ctx.fill();
  }
}

function drawUnitCard(ctx, game, unit, x, y, w) {
  panelBox(ctx, x, y, w, 132);
  if (!unit) {
    text(ctx, 'Select a warden', x + 14, y + 30, 18, '#ffffff', 700);
    text(ctx, 'Click a blue unit, or press Tab.', x + 14, y + 54, 14, COLORS.muted);
    return;
  }
  const def = classOf(unit);
  ctx.fillStyle = unit.side === 'wardens' ? '#123645' : '#3a1520';
  ctx.fillRect(x + 10, y + 10, 74, unit.ability ? 76 : 86);
  drawUnitFigure(ctx, unit, x + 47, y + (unit.ability ? 78 : 86), 1.1);
  text(ctx, unit.name, x + 96, y + 30, 20, '#ffffff', 800);
  text(ctx, unit.name === def.name ? `Silt Court · ${def.role}` : `${def.name} · ${def.role}`, x + 96, y + 50, 14, unit.side === 'wardens' ? '#9fe0ff' : '#ffb3bd', 700);
  hpBar(ctx, x + 96, y + 58, w - 150, unit);
  text(ctx, `${unit.hp}/${unit.maxHp}`, x + w - 12, y + 69, 14, '#ffffff', 800, 'right');
  const range = unit.minRange === unit.maxRange ? `${unit.maxRange}` : `${unit.minRange}-${unit.maxRange}`;
  text(ctx, `MOVE ${unit.move}   RANGE ${range}   ATK ${unit.attack}   ARM ${unit.armor}`, x + 96, y + 90, 13, '#dfe8ea', 700);
  let sx = x + w - 10;
  for (const s of unit.statuses.slice(0, 2)) {
    sx -= 66;
    ctx.fillStyle = STATUS[s.id].color;
    ctx.fillRect(sx, y + 8, 62, 16);
    text(ctx, `${STATUS[s.id].name} ${s.turns}`, sx + 31, y + 20, 10, '#10161a', 800, 'center');
  }
  [0, 1].forEach((slot) => drawAbilityRow(ctx, game, unit, slot, x + 10, y + 94 + slot * 19, w - 20));
}

function drawAbilityRow(ctx, game, unit, slot, x, y, w) {
  const ability = abilityOf(unit, slot);
  if (!ability) return;
  const wait = abilityCooldown(unit, slot);
  const ready = wait === 0 && !unit.acted;
  const aimed = game && game.mode === 'ability' && game.slot === slot && game.selectedId === unit.id;
  ctx.fillStyle = aimed ? 'rgba(255, 207, 90, 0.22)' : 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(x, y, w, 17);
  ctx.fillStyle = ready ? COLORS.gold : '#4a5a60';
  ctx.fillRect(x, y, 20, 17);
  text(ctx, ability.key, x + 10, y + 13, 12, '#1b1405', 900, 'center');
  text(ctx, ability.name, x + 26, y + 13, 12, ready ? '#ffffff' : COLORS.muted, 800);
  ctx.font = font(12, 800);
  const ex = x + 32 + ctx.measureText(ability.name).width;
  const state = wait > 0 ? `${wait} turn${wait > 1 ? 's' : ''}` : unit.acted ? 'used' : 'ready';
  text(ctx, state, x + w - 4, y + 13, 11, ready ? COLORS.gold : COLORS.muted, 800, 'right');
  text(ctx, fitText(ctx, ability.short, x + w - 52 - ex, 11, 600), ex, y + 13, 11, '#b9c8cc', 600);
}

function drawPreview(ctx, game, preview, x, y, w) {
  const battle = game.battle;
  panelBox(ctx, x, y, w, 196, preview && !preview.refused ? '#8a3a3a' : COLORS.panelEdge);
  if (!preview) {
    const h = game.hover;
    if (!h) {
      text(ctx, 'Hover a foe to preview the attack', x + 14, y + 30, 15, COLORS.muted, 700);
      return;
    }
    const foe = battle.units.find((u) => u.hp > 0 && u.side === 'court' && u.x === h.x && u.y === h.y);
    if (foe) {
      text(ctx, `HOW ${foe.name.toUpperCase()} FIGHTS`, x + 14, y + 28, 15, '#ffb3bd', 800);
      let line = '';
      let ly = y + 54;
      for (const word of classOf(foe).about.split(' ')) {
        ctx.font = font(15, 600);
        if (ctx.measureText(`${line} ${word}`).width > w - 28 && line) {
          text(ctx, line, x + 14, ly, 15, '#e8efe9', 600);
          line = word;
          ly += 21;
        } else line = line ? `${line} ${word}` : word;
      }
      text(ctx, line, x + 14, ly, 15, '#e8efe9', 600);
      text(ctx, 'Violet: where it can walk. Red dashes: where it can strike.', x + 14, y + 182, 12, COLORS.muted, 700);
      return;
    }
    const t = terrainAt(battle, h.x, h.y);
    text(ctx, `TILE: ${t.name.toUpperCase()}`, x + 14, y + 28, 15, '#ffffff', 800);
    const lines = [`Height ${t.height}${t.height ? ': +15% to hit downhill, +1 reach' : ''}`];
    lines.push(t.cover ? `Cover ${t.cover}%: ranged shots at it are harder` : 'No cover');
    lines.push(Number.isFinite(t.cost) ? `Move cost ${t.cost}${isFlooded(battle, h.x, h.y) ? ' (+1 flooded)' : ''}` : 'Impassable');
    if (t.hazard) lines.push(`Hazard: ${t.hazard} damage to anyone who stops here`);
    if (isFlooded(battle, h.x, h.y)) lines.push('Flooded: -15% to hit from here, no fire');
    lines.forEach((l, i) => text(ctx, l, x + 14, y + 54 + i * 21, 14, '#cfe3e6', 600));
    return;
  }
  if (preview.refused) {
    text(ctx, preview.ability ? 'CAN\'T USE HERE' : 'CAN\'T ATTACK', x + 14, y + 30, 16, '#ff8a8a', 800);
    text(ctx, preview.refused, x + 14, y + 56, 15, '#ffffff', 700);
    return;
  }
  const target = battle.units.find((u) => u.id === preview.targetId);
  text(ctx, preview.ability ? `${preview.ability.toUpperCase()} PREVIEW` : 'ATTACK PREVIEW', x + 14, y + 26, 15, '#ffb3bd', 800);
  if (!target || preview.damage === undefined || preview.hit === undefined) {
    text(ctx, preview.words ?? '', x + 14, y + 54, 15, COLORS.gold, 700);
    return drawComboLine(ctx, preview, x, y, w);
  }
  text(ctx, `→ ${target.name}`, x + w - 14, y + 26, 15, '#ffffff', 700, 'right');
  text(ctx, `${preview.chance}%`, x + 14, y + 66, 34, '#ffffff', 800);
  text(ctx, 'TO HIT', x + 14, y + 82, 11, COLORS.muted, 800);
  text(ctx, `${preview.damage}`, x + 130, y + 66, 34, '#ff6b6b', 800);
  text(ctx, 'DAMAGE', x + 130, y + 82, 11, COLORS.muted, 800);
  text(ctx, preview.lethal ? 'LETHAL' : `HP ${preview.hpBefore} → ${preview.hpAfter}`, x + w - 14, y + 62, preview.lethal ? 22 : 18, preview.lethal ? COLORS.gold : '#ffffff', 800, 'right');
  let ly = y + 104;
  text(ctx, `base ${preview.hit.base}%`, x + 14, ly, 13, COLORS.muted, 700);
  ly += 18;
  for (const m of preview.hit.modifiers.slice(0, preview.combo ? 3 : 4)) {
    const sign = m.value > 0 ? `+${m.value}%` : m.value < 0 ? `${m.value}%` : '±0';
    text(ctx, sign, x + 14, ly, 14, m.value > 0 ? '#8dffa8' : m.value < 0 ? '#ff8a8a' : COLORS.muted, 800);
    text(ctx, m.label, x + 70, ly, 14, '#e8efe9', 600);
    ly += 18;
  }
  drawComboLine(ctx, preview, x, y, w);
}

function drawComboLine(ctx, preview, x, y, w) {
  if (preview.combo) {
    const combo = preview.combo.startsWith('COMBO');
    ctx.fillStyle = combo ? COLORS.gold : 'rgba(255, 207, 90, 0.16)';
    ctx.fillRect(x + 6, y + 164, w - 12, 28);
    const words = combo ? `${preview.combo.replace(/^COMBO: /, 'COMBO ▸ ')}` : preview.combo;
    ctx.font = font(15, 900);
    const size = ctx.measureText(words).width > w - 24 ? 12 : 15;
    text(ctx, words, x + 14, y + 184, size, combo ? '#1b1405' : COLORS.gold, 900);
  }
}

function drawIntents(ctx, battle, x, y, w, h) {
  panelBox(ctx, x, y, w, h, '#8a3a3a');
  text(ctx, 'NEXT, THE SILT COURT WILL…', x + 14, y + 20, 12, '#ffb3bd', 800);
  const foes = courtActingOrder(battle).filter((foe) => intentOf(battle, foe));
  const rows = foes.length > 5 ? 4 : 5;
  foes.slice(0, rows).forEach((foe, i) => {
    const intent = intentOf(battle, foe);
    text(ctx, fitText(ctx, `${foe.name}: ${intent.words}`, w - 28, 13, 700), x + 14, y + 39 + i * 17, 13, intent.kind === 'attack' ? '#ff9aa8' : '#cfd8da', 700);
  });
  if (foes.length > rows) text(ctx, `+${foes.length - rows} more: see the badges on the board`, x + 14, y + 39 + rows * 17, 12, COLORS.muted, 700);
}

/** Cut a line to fit `max` pixels, ending it with an ellipsis. */
function fitText(ctx, value, max, size, weight) {
  ctx.font = font(size, weight);
  if (ctx.measureText(value).width <= max) return value;
  let s = value;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

function drawLog(ctx, game, x, y, w, h) {
  if (game.battle.phase === 'wardens' && game.battle.intents && !game.battle.outcome) return drawIntents(ctx, game.battle, x, y, w, h);
  panelBox(ctx, x, y, w, h);
  text(ctx, 'BATTLE LOG', x + 14, y + 20, 12, COLORS.muted, 800);
  const lines = game.battle.log.slice(-5);
  const tones = { miss: '#d9e2ff', combo: COLORS.gold, court: '#ff9aa8', wardens: '#9fe0ff', tide: '#9fe0ff', hazard: '#d08bff' };
  lines.forEach((l, i) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 8, y + 26, w - 16, h - 30);
    ctx.clip();
    text(ctx, fitText(ctx, l.text, w - 28, 13, 800), x + 14, y + 39 + i * 17, 13, tones[l.tone] ?? '#cfd8da', l.tone === 'miss' || l.tone === 'combo' ? 800 : 600);
    ctx.restore();
  });
}

/** The side panel, top to bottom. */
export function drawSidePanel(ctx, game, unit, preview) {
  const { x, y, width } = SIDE_PANEL;
  drawMissionBox(ctx, game, x, y, width);
  drawUnitCard(ctx, game, unit, x, y + 140, width);
  drawPreview(ctx, game, preview, x, y + 280, width);
  drawLog(ctx, game, x, y + 484, width, 120);
}

const LEGEND = {
  move: { label: 'move', fill: 'rgba(190, 240, 255, 0.7)', edge: '#4fa8ff' },
  attack: { label: 'attack reach', edge: '#ff4a55' },
  ability: { label: 'ability reach', fill: 'rgba(255, 236, 150, 0.6)', edge: '#e0a000' },
  foe: { label: 'foe can walk', fill: 'rgba(190, 120, 255, 0.5)', edge: '#a060ff' },
  'foe-strike': { label: 'foe can strike', edge: '#ff4a55' },
};

export function drawHints(ctx, game, legend = []) {
  const y = BOARD.y + BOARD.height;
  ctx.lineWidth = 2;
  let lx = BOARD.x;
  for (const key of legend) {
    const item = LEGEND[key];
    if (item.fill) {
      ctx.fillStyle = item.fill;
      ctx.fillRect(lx, y + 2, 14, 14);
    }
    ctx.strokeStyle = item.edge;
    ctx.strokeRect(lx, y + 2, 14, 14);
    text(ctx, item.label, lx + 19, y + 14, 13, '#e6f0f2', 800);
    ctx.font = font(13, 800);
    lx += 32 + ctx.measureText(item.label).width;
  }
  ctx.save();
  ctx.font = font(13, 700);
  const keys = 'Click: select / move / attack   Q R abilities   U undo   W wait   Tab next   E end turn';
  const kx = BOARD.x + BOARD.width - ctx.measureText(keys).width;
  ctx.restore();
  text(ctx, keys, Math.max(lx + 6, kx), y + 14, 13, COLORS.muted, 700);
  const n = game.notice;
  if (n && n.age < 4.5) {
    const tones = { warn: '#ff8a8a', miss: '#ffffff', confirm: COLORS.gold, brief: '#ffe9a8', phase: '#9fe0ff', info: '#e8efe9' };
    ctx.font = font(16, 800);
    const w = Math.min(BOARD.width - 20, ctx.measureText(n.text).width + 36);
    const cx = BOARD.x + BOARD.width / 2;
    const py = BOARD.y + BOARD.height - 44;
    ctx.globalAlpha = Math.min(1, (4.5 - n.age) * 2);
    ctx.fillStyle = n.tone === 'miss' ? 'rgba(40, 50, 90, 0.94)' : 'rgba(10, 16, 20, 0.92)';
    ctx.fillRect(cx - w / 2, py, w, 34);
    ctx.strokeStyle = tones[n.tone] ?? '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - w / 2, py, w, 34);
    text(ctx, n.text, cx, py + 23, 16, tones[n.tone] ?? '#ffffff', 800, 'center');
    ctx.globalAlpha = 1;
  }
}
