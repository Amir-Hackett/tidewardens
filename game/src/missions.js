// The four missions of the campaign: each map (rows of terrain codes, see terrain.js), where
// the wardens deploy, the Silt Court's force and the objective that ends the battle.
//
//  .  meadow    :  grassy rise (h1)   ^  crag (h2)      r  reeds (cover)   t  thicket (h1, cover)
//  u  ruins (heavy cover)   #  wall (blocks sight)   ~  deep water   w  shallows   m  mud
//  x  brambles (hazard)     b  beacon (h1)

export const MISSIONS = [
  {
    id: 'reedgate',
    name: 'Reedgate Crossing',
    place: 'the Reedgate fords',
    objective: 'rout',
    objectiveText: 'Rout the Silt Court',
    briefing: 'Mud spirits hold the fords. Drive them off before the tide turns twice.',
    map: [
      '..rr..:::..rr..',
      '.rr..::^::..r..',
      '..~~~.:::.~~~..',
      '..~ww..r..ww~..',
      '.ww....rr...ww.',
      '.:..u..rr..u.:.',
      '::..uu....uu.::',
      '.....mmmmm.....',
      '..rr.......rr..',
      '.:::.......:::.',
    ],
    deploy: [{ x: 6, y: 9 }, { x: 8, y: 9 }, { x: 5, y: 8 }, { x: 9, y: 8 }, { x: 7, y: 8 }, { x: 4, y: 9 }],
    enemies: [
      { classId: 'mireling', x: 3, y: 1 }, { classId: 'mireling', x: 11, y: 1 }, { classId: 'bogshot', x: 7, y: 1 },
      { classId: 'mireling', x: 7, y: 4 }, { classId: 'bogshot', x: 1, y: 0 }, { classId: 'shellback', x: 12, y: 4 },
    ],
  },
  {
    id: 'causeway',
    name: 'The Lantern Causeway',
    place: 'the old sea-wall',
    objective: 'hold',
    holdRounds: 6,
    objectiveText: 'Hold the beacon for 6 rounds',
    briefing: 'Keep the beacon lit. If a foe ends its turn on it, the causeway falls.',
    map: [
      '~~~...rr...~~~~',
      '~~..::...::..~~',
      '~..#####.###..~',
      '...u.........u.',
      'ww...::b::...ww',
      'ww...:::::...ww',
      '...u.........u.',
      '~..###.#####..~',
      '~~..rr...rr..~~',
      '~~~....:....~~~',
    ],
    deploy: [{ x: 6, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 6 }, { x: 5, y: 4 }, { x: 9, y: 4 }, { x: 7, y: 5 }],
    enemies: [
      { classId: 'mireling', x: 4, y: 0 }, { classId: 'bogshot', x: 7, y: 0 }, { classId: 'mireling', x: 10, y: 0 },
      { classId: 'shellback', x: 6, y: 9 }, { classId: 'hexwife', x: 8, y: 9 }, { classId: 'mireling', x: 3, y: 8 },
      { classId: 'bogshot', x: 11, y: 8 },
    ],
  },
  {
    id: 'saltmoor',
    name: 'Saltmoor Quarry',
    place: 'the salt quarry',
    objective: 'assassinate',
    objectiveText: 'Defeat Quarry-Lord Vashk',
    briefing: 'Vashk rules the quarry from its crags. Bring him down; the rest will scatter.',
    map: [
      '^^:..xx..:^^^.^',
      '^::...x..::^:..',
      ':...t....t..:..',
      '..#..uu.uu..#..',
      '..#.........#x.',
      '.xx..::.::..xx.',
      '....:^^.^^:....',
      '.tt..:...:..tt.',
      '..mm.......mm..',
      '...............',
    ],
    deploy: [{ x: 6, y: 9 }, { x: 8, y: 9 }, { x: 5, y: 8 }, { x: 9, y: 8 }, { x: 7, y: 9 }, { x: 4, y: 9 }],
    enemies: [
      { classId: 'warlord', x: 11, y: 0 }, { classId: 'bogshot', x: 1, y: 0 }, { classId: 'bogshot', x: 12, y: 1 },
      { classId: 'mireling', x: 5, y: 3 }, { classId: 'mireling', x: 9, y: 3 }, { classId: 'hexwife', x: 7, y: 1 },
      { classId: 'shellback', x: 3, y: 2 },
    ],
  },
  {
    id: 'abbey',
    name: 'The Drowned Abbey',
    place: 'the sunken abbey',
    objective: 'boss',
    objectiveText: 'Silence the Drowned Abbot',
    briefing: 'The Abbot rings the bell that calls the tide. End it here.',
    tideStartsHigh: true,
    map: [
      '~~u..::b::..u~~',
      '~...:::::::...~',
      '~.#.u.....u.#.~',
      '..#....w....#..',
      '..u.ww...ww.u..',
      '.....rr.rr.....',
      ':.~~.......~~.:',
      '::~~.u...u.~~::',
      '.:...........:.',
      '..rr.......rr..',
    ],
    deploy: [{ x: 6, y: 9 }, { x: 8, y: 9 }, { x: 5, y: 8 }, { x: 9, y: 8 }, { x: 7, y: 8 }, { x: 4, y: 9 }],
    enemies: [
      { classId: 'abbot', x: 7, y: 1 }, { classId: 'shellback', x: 5, y: 2 }, { classId: 'shellback', x: 9, y: 2 },
      { classId: 'bogshot', x: 1, y: 1 }, { classId: 'bogshot', x: 13, y: 1 }, { classId: 'hexwife', x: 7, y: 3 },
      { classId: 'mireling', x: 4, y: 5 }, { classId: 'mireling', x: 10, y: 5 },
    ],
  },
];

/** Where the mission's beacon stands, for the hold objective. */
export function beaconTile(mission) {
  for (let y = 0; y < mission.map.length; y += 1) {
    const x = mission.map[y].indexOf('b');
    if (x >= 0) return { x, y };
  }
  return null;
}

/**
 * Has the battle ended? Returns 'won', 'lost' or null. Checked after every action and phase.
 * All wardens down always loses; each objective adds its own win (and, for hold, a loss).
 */
export function checkObjective(battle) {
  const wardens = battle.units.filter((u) => u.side === 'wardens' && u.hp > 0);
  const court = battle.units.filter((u) => u.side === 'court' && u.hp > 0);
  if (wardens.length === 0) return 'lost';
  const mission = battle.mission;
  if (court.length === 0) return 'won';
  if (mission.objective === 'assassinate' && !court.some((u) => u.classId === 'warlord')) return 'won';
  if (mission.objective === 'boss' && !court.some((u) => u.classId === 'abbot')) return 'won';
  if (mission.objective === 'hold') {
    if (battle.beaconLost) return 'lost';
    if (battle.round > mission.holdRounds) return 'won';
  }
  return null;
}

/** The objective's progress in a few words, for the side panel. */
export function objectiveProgress(battle) {
  const m = battle.mission;
  if (m.objective === 'hold') return `Round ${Math.min(battle.round, m.holdRounds)} of ${m.holdRounds} held`;
  if (m.objective === 'assassinate') return 'Target: Quarry-Lord Vashk';
  if (m.objective === 'boss') return 'Target: the Drowned Abbot';
  return 'Defeat every foe';
}
