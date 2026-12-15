// Tidewardens' colours and type: a night-marsh palette, warm lantern gold for the wardens'
// side and silt violet-red for the Court, so the sides differ in hue as well as in shape.

export const COLORS = {
  backdrop: '#0d1418',
  panel: '#15222a',
  panelEdge: '#2c4350',
  panelInk: '#e8efe9',
  muted: '#8ea3a6',
  gold: '#ffcf5a',
  warden: '#3fb6d9',
  wardenDark: '#1a5f78',
  wardenTrim: '#ffe08a',
  court: '#c8465a',
  courtDark: '#5e1c2b',
  courtTrim: '#d7a6ff',
  hpGood: '#6fdc8c',
  hpFoe: '#ff6b6b',
  move: '#4fd0ff',
  threat: '#ff5d5d',
  ability: '#ffcf5a',
  miss: '#d9e2ff',
  heal: '#7dffb0',
  flood: 'rgba(38, 128, 214, 0.62)',
};

/** Daylight marsh: every terrain its own clear hue, bright enough to read when shrunk. */
export const TERRAIN_COLORS = {
  meadow: ['#8fcf63', '#97d66b'],
  rise: ['#c3e07a', '#cbe684'],
  crag: ['#d6c19a', '#dcc8a3'],
  reeds: ['#5fae6e', '#66b575'],
  thicket: ['#3e8f4c', '#449652'],
  ruins: ['#c4c0b4', '#cbc7bb'],
  wall: ['#6b7480', '#737c88'],
  deep: ['#2c6fc4', '#3177cc'],
  shallows: ['#62c3df', '#6ac9e4'],
  mud: ['#a57a4a', '#ad8150'],
  bramble: ['#b07aa6', '#b682ac'],
  beacon: ['#f0cd66', '#f4d470'],
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

export function font(size, weight = 600) {
  return `${weight} ${size}px ${FONT}`;
}
