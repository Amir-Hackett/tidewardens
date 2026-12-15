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
  flood: 'rgba(70, 170, 210, 0.38)',
};

export const TERRAIN_COLORS = {
  meadow: ['#4f6d3c', '#5a7944'],
  rise: ['#6f8c4c', '#7b9856'],
  crag: ['#8b8170', '#978d7b'],
  reeds: ['#3f6a44', '#477549'],
  thicket: ['#2f5533', '#365d38'],
  ruins: ['#6b6a62', '#75746b'],
  wall: ['#3b4248', '#454d54'],
  deep: ['#1b4766', '#1f4f70'],
  shallows: ['#3d7f8f', '#43899a'],
  mud: ['#6a5236', '#735a3c'],
  bramble: ['#5c4252', '#654859'],
  beacon: ['#8a7a4a', '#948452'],
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

export function font(size, weight = 600) {
  return `${weight} ${size}px ${FONT}`;
}
