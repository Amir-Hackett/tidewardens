// The screens between battles, drawn over the dimmed board: mission won (its statistics, the
// campaign track with the missions ahead, and the two reward cards), mission lost (retry), and
// the campaign's end with its totals.
import { SCREEN } from './layout.js';
import { COLORS, font } from './palette.js';
import { MISSIONS } from './missions.js';
import { campaignTotals, rewardChoices } from './campaign.js';
import { drawUnitFigure } from './render-units.js';
import { createUnit } from './unit-classes.js';

function text(ctx, value, x, y, size, color, weight = 700, align = 'center') {
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

/** The campaign track: four mission nodes on a winding causeway, done, current and ahead. */
export function drawCampaignTrack(ctx, campaign, x, y, w) {
  const step = w / (MISSIONS.length - 1);
  ctx.strokeStyle = '#3d5a66';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i < MISSIONS.length; i += 1) {
    const px = x + i * step;
    const py = y + (i % 2 ? 18 : -6);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
  MISSIONS.forEach((m, i) => {
    const px = x + i * step;
    const py = y + (i % 2 ? 18 : -6);
    const done = campaign.results.some((r) => r.missionIndex === i);
    const current = i === campaign.missionIndex;
    ctx.fillStyle = done ? COLORS.gold : current ? '#ffffff' : '#24353c';
    ctx.strokeStyle = done ? '#7a5c12' : '#9fb4b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    text(ctx, String(i + 1), px, py + 6, 16, done || current ? '#1b1405' : '#9fb4b8', 800);
    text(ctx, m.name, px, py + 40, 14, done ? COLORS.gold : current ? '#ffffff' : COLORS.muted, 700);
    text(ctx, m.objectiveText, px, py + 58, 12, COLORS.muted, 600);
  });
}

function statGrid(ctx, stats, rounds, x, y) {
  const acc = stats.hits + stats.misses ? Math.round((100 * stats.hits) / (stats.hits + stats.misses)) : 0;
  const cells = [
    ['Rounds', rounds], ['Foes routed', stats.kills], ['Damage dealt', stats.damageDealt], ['Damage taken', stats.damageTaken],
    ['Accuracy', `${acc}%`], ['Abilities used', stats.abilities], ['Combos landed', stats.combos], ['Wardens fallen', stats.lost],
  ];
  cells.forEach(([label, value], i) => {
    const cx = x + (i % 4) * 150;
    const cy = y + Math.floor(i / 4) * 70;
    ctx.fillStyle = '#132029';
    ctx.fillRect(cx, cy, 140, 60);
    text(ctx, String(value), cx + 70, cy + 32, 26, '#ffffff', 800);
    text(ctx, label.toUpperCase(), cx + 70, cy + 51, 11, COLORS.muted, 800);
  });
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(6, 10, 13, 0.92)';
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
}

/** Mission won: statistics, the track ahead and the reward choice (keys 1 and 2, or click). */
export function drawRewardScreen(ctx, campaign, result) {
  dim(ctx);
  const m = MISSIONS[result.missionIndex];
  text(ctx, `MISSION ${result.missionIndex + 1} OF ${MISSIONS.length} WON`, 640, 70, 18, COLORS.gold, 800);
  text(ctx, m.name, 640, 112, 40, '#ffffff', 800);
  statGrid(ctx, result.stats, result.rounds, 340, 136);
  drawCampaignTrack(ctx, { ...campaign, missionIndex: campaign.missionIndex + 1 }, 250, 312, 780);
  text(ctx, 'CHOOSE A REWARD FOR THE ROAD AHEAD', 640, 430, 16, COLORS.gold, 800);
  rewardChoices(campaign).forEach((choice, i) => {
    const x = 300 + i * 350;
    const y = 446;
    ctx.fillStyle = '#132a35';
    ctx.fillRect(x, y, 330, 170);
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, 328, 168);
    text(ctx, `[${i + 1}]`, x + 22, y + 32, 18, COLORS.gold, 800, 'left');
    text(ctx, choice.name, x + 60, y + 32, 20, '#ffffff', 800, 'left');
    const classes = choice.kind === 'recruit' ? [choice.classId] : Object.keys(choice.apply).filter((c) => campaign.roster.includes(c));
    classes.slice(0, 6).forEach((c, k) => drawUnitFigure(ctx, createUnit('wardens', c, 0, 0), x + 44 + k * (classes.length > 3 ? 48 : 76), y + 150, classes.length > 3 ? 1 : 1.4));
    wrap(ctx, choice.about, x + (choice.kind === 'recruit' ? 100 : 22), y + 70, choice.kind === 'recruit' ? 210 : 290, 16);
  });
}

function wrap(ctx, words, x, y, width, size) {
  ctx.font = font(size, 600);
  let line = '';
  let ly = y;
  for (const word of words.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      text(ctx, line, x, ly, size, '#dfe8ea', 600, 'left');
      line = word;
      ly += size + 6;
    } else line = next;
  }
  if (line) text(ctx, line, x, ly, size, '#dfe8ea', 600, 'left');
}

export function drawDefeatScreen(ctx, campaign, battle) {
  dim(ctx);
  text(ctx, 'THE WARDENS FALL BACK', 640, 250, 40, '#ff8a8a', 800);
  const why = battle.beaconLost ? 'The Silt Court seized the beacon.' : 'Every warden is down.';
  text(ctx, `${battle.mission.name}: ${why}`, 640, 296, 20, '#ffffff', 700);
  text(ctx, 'Press R or click to retry the mission with a new tide.', 640, 350, 18, COLORS.gold, 700);
}

export function drawCampaignCompleteScreen(ctx, campaign) {
  dim(ctx);
  const totals = campaignTotals(campaign);
  text(ctx, 'VICTORY', 640, 104, 96, COLORS.gold, 900);
  text(ctx, 'The marsh is safe: the Drowned Abbot is silenced. Campaign complete.', 640, 142, 18, '#ffffff', 700);
  statGrid(ctx, totals, totals.rounds, 340, 160);
  drawCampaignTrack(ctx, { ...campaign, missionIndex: MISSIONS.length }, 250, 350, 780);
  const roster = campaign.roster.map((c) => createUnit('wardens', c, 0, 0));
  roster.forEach((u, i) => drawUnitFigure(ctx, u, 640 - (roster.length - 1) * 50 + i * 100, 520, 1.6));
  text(ctx, `Rewards taken: ${campaign.taken.join(' · ') || 'none'}`, 640, 580, 16, '#dfe8ea', 700);
  text(ctx, 'Press N or click for a new campaign on a new seed.', 640, 630, 18, COLORS.gold, 700);
}
