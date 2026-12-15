// The campaign: four missions in a row, the wardens' roster and upgrades carried between them,
// and after each won mission a choice of two rewards (a new class joins, or an upgrade).
// A lost mission can be retried; winning the fourth ends the campaign.
import { MISSIONS } from './missions.js';
import { WARDEN_CLASSES } from './unit-classes.js';
import { missionSeed } from './seeded-random.js';

export const STARTING_ROSTER = ['bulwark', 'lamplighter', 'arbalest', 'kindler'];

const UPGRADES = [
  { id: 'tempered-shields', name: 'Tempered Shields', about: 'Bulwark: +4 health, +1 attack', apply: { bulwark: { hp: 4, attack: 1 } } },
  { id: 'long-wicks', name: 'Long Wicks', about: 'Lamplighter and Arbalest: +1 move', apply: { lamplighter: { move: 1 }, arbalest: { move: 1 } } },
  { id: 'salt-steel', name: 'Salt-steel Mail', about: 'Every warden: +3 health', apply: Object.fromEntries(Object.keys(WARDEN_CLASSES).map((c) => [c, { hp: 3 }])) },
];

const RECRUIT_ORDER = ['tarwright', 'mender'];

export function createCampaign(seed) {
  return { seed, missionIndex: 0, roster: STARTING_ROSTER.slice(), upgrades: {}, taken: [], results: [], status: 'battle', retries: 0 };
}

export function currentMission(campaign) {
  return MISSIONS[campaign.missionIndex];
}

export function battleSeedFor(campaign) {
  return missionSeed(campaign.seed + campaign.retries * 7919, campaign.missionIndex);
}

/** The two rewards offered after the current mission: a recruit and an upgrade. */
export function rewardChoices(campaign) {
  const choices = [];
  const recruit = RECRUIT_ORDER.find((c) => !campaign.roster.includes(c));
  if (recruit) {
    const def = WARDEN_CLASSES[recruit];
    choices.push({ kind: 'recruit', classId: recruit, name: `Recruit: ${def.name}`, about: def.blurb });
  }
  for (const upgrade of UPGRADES.filter((u) => !campaign.taken.includes(u.name))) {
    if (choices.length === 2) break;
    choices.push({ kind: 'upgrade', id: upgrade.id, name: upgrade.name, about: upgrade.about, apply: upgrade.apply });
  }
  return choices;
}

/** A mission has ended. Store its statistics and move the campaign on. */
export function finishMission(campaign, battle) {
  const result = { missionIndex: campaign.missionIndex, outcome: battle.outcome, rounds: battle.round, stats: { ...battle.stats } };
  if (battle.outcome === 'won') {
    campaign.results.push(result);
    campaign.status = campaign.missionIndex === MISSIONS.length - 1 ? 'complete' : 'reward';
  } else {
    campaign.status = 'defeat';
  }
  return result;
}

/** Take reward `choice` and advance to the next mission. */
export function chooseReward(campaign, choice) {
  if (choice.kind === 'recruit') campaign.roster.push(choice.classId);
  else {
    for (const [classId, bonus] of Object.entries(choice.apply)) {
      const now = campaign.upgrades[classId] ?? {};
      campaign.upgrades[classId] = {
        hp: (now.hp ?? 0) + (bonus.hp ?? 0), move: (now.move ?? 0) + (bonus.move ?? 0), attack: (now.attack ?? 0) + (bonus.attack ?? 0),
      };
    }
  }
  campaign.taken.push(choice.name);
  campaign.missionIndex += 1;
  campaign.retries = 0;
  campaign.status = 'battle';
}

export function retryMission(campaign) {
  campaign.retries += 1;
  campaign.status = 'battle';
}

/** Totals across every won mission, for the campaign's end screen. */
export function campaignTotals(campaign) {
  const sum = { damageDealt: 0, damageTaken: 0, hits: 0, misses: 0, kills: 0, lost: 0, abilities: 0, combos: 0, rounds: 0 };
  for (const r of campaign.results) {
    for (const k of Object.keys(r.stats)) sum[k] += r.stats[k];
    sum.rounds += r.rounds;
  }
  return sum;
}
