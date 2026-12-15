// Every unit class, both sides: the Tidewardens (the player's six classes) and the Silt Court
// (the enemy's mud spirits, their elite and the Drowned Abbot). Stats only; abilities live in
// abilities.js and behaviour in enemy-ai.js. `shape` names the silhouette render-units.js draws.

export const SIDE_WARDENS = 'wardens';
export const SIDE_COURT = 'court';

export const WARDEN_CLASSES = {
  bulwark: {
    name: 'Bulwark', role: 'Shield-bearer', shape: 'tower-shield',
    hp: 20, move: 3, minRange: 1, maxRange: 1, attack: 5, armor: 2, ability: 'shove',
    blurb: 'Holds the line. Shoves foes into walls, water and brambles.',
  },
  lamplighter: {
    name: 'Lamplighter', role: 'Spotter', shape: 'lantern-pole',
    hp: 13, move: 4, minRange: 1, maxRange: 3, attack: 4, armor: 0, ability: 'flare',
    blurb: 'Flares mark a foe: every warden hits it harder and surer.',
  },
  arbalest: {
    name: 'Arbalest', role: 'Marksman', shape: 'crossbow',
    hp: 12, move: 3, minRange: 2, maxRange: 5, attack: 6, armor: 0, ability: 'pinning-bolt',
    blurb: 'Long range. Pinning Bolt ignores cover and punishes marked foes.',
  },
  kindler: {
    name: 'Kindler', role: 'Firecaller', shape: 'flame-hood',
    hp: 12, move: 3, minRange: 2, maxRange: 4, attack: 5, armor: 0, ability: 'ignite',
    blurb: 'Ignite sets a foe burning and turns any tar into a fire field.',
  },
  tarwright: {
    name: 'Tarwright', role: 'Trapper', shape: 'tar-cauldron',
    hp: 15, move: 3, minRange: 1, maxRange: 2, attack: 4, armor: 1, ability: 'tar-pot',
    blurb: 'Tar Pot slows a cross of tiles, ready for the Kindler to light.',
  },
  mender: {
    name: 'Mender', role: 'Healer', shape: 'ring-staff',
    hp: 13, move: 4, minRange: 1, maxRange: 2, attack: 3, armor: 0, ability: 'tidecall',
    blurb: 'Tidecall heals an ally and washes off burning, poison and tar.',
  },
};

export const COURT_CLASSES = {
  mireling: {
    name: 'Mireling', role: 'Swarmer', shape: 'mud-claw', ai: 'rush',
    about: 'Rushes the most wounded warden; on hold maps it races for the beacon.',
    hp: 8, move: 4, minRange: 1, maxRange: 1, attack: 3, armor: 0,
  },
  bogshot: {
    name: 'Bogshot', role: 'Reed archer', shape: 'reed-bow', ai: 'skirmish',
    about: 'Keeps its distance, shooting from cover and high ground.',
    hp: 7, move: 3, minRange: 2, maxRange: 4, attack: 3, armor: 0,
  },
  shellback: {
    name: 'Shellback', role: 'Brute', shape: 'shell-hulk', ai: 'advance',
    about: 'Slow and armoured; grinds toward the nearest warden. Shove it into a wall.',
    hp: 14, move: 2, minRange: 1, maxRange: 1, attack: 5, armor: 1,
  },
  hexwife: {
    name: 'Murk Hexer', role: 'Poisoner', shape: 'hex-totem', ai: 'hex',
    about: 'Poisons the healthiest warden from the back line (2 a turn).',
    hp: 8, move: 3, minRange: 2, maxRange: 3, attack: 2, armor: 0, poisons: true,
  },
  warlord: {
    name: 'Quarry-Lord Vashk', role: 'Elite', shape: 'crowned-hulk', ai: 'advance',
    about: 'The mission target. Fell him and the quarry is won.',
    hp: 22, move: 3, minRange: 1, maxRange: 1, attack: 6, armor: 1, elite: true,
  },
  abbot: {
    name: 'The Drowned Abbot', role: 'Boss', shape: 'bell-abbot', ai: 'boss',
    about: 'Tolls the Deep Bell: 4 damage to wardens within 2 and the tide held high. Calls a Mireling every 3rd round.',
    hp: 32, move: 2, minRange: 1, maxRange: 3, attack: 6, armor: 1, boss: true,
  },
};

/** The warden names given to each class, first recruit first. */
export const WARDEN_NAMES = {
  bulwark: 'Orrin', lamplighter: 'Wren', arbalest: 'Sable', kindler: 'Ember', tarwright: 'Pell', mender: 'Ysolde',
};

export function classOf(unit) {
  return unit.side === SIDE_WARDENS ? WARDEN_CLASSES[unit.classId] : COURT_CLASSES[unit.classId];
}

let nextUnitId = 1;

/** A fresh unit of `classId` for `side` at (x, y), with any campaign upgrades folded in. */
export function createUnit(side, classId, x, y, upgrades = {}) {
  const def = side === SIDE_WARDENS ? WARDEN_CLASSES[classId] : COURT_CLASSES[classId];
  const hp = def.hp + (upgrades.hp ?? 0);
  return {
    id: nextUnitId++,
    side,
    classId,
    name: side === SIDE_WARDENS ? WARDEN_NAMES[classId] : def.name,
    x,
    y,
    hp,
    maxHp: hp,
    move: def.move + (upgrades.move ?? 0),
    minRange: def.minRange,
    maxRange: def.maxRange,
    attack: def.attack + (upgrades.attack ?? 0),
    armor: def.armor,
    ability: def.ability ?? null,
    cooldown: 0,
    statuses: [],
    moved: false,
    acted: false,
    startX: x,
    startY: y,
  };
}

export function resetUnitIds() {
  nextUnitId = 1;
}
