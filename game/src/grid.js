// The square battle grid: its size, tile keys and neighbours, and distances. Every map is
// GRID_COLS by GRID_ROWS tiles; positions are {x, y} with x the column and y the row.

export const GRID_COLS = 15;
export const GRID_ROWS = 10;

export const DIRECTIONS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < GRID_COLS && y < GRID_ROWS;
}

export function tileKey(x, y) {
  return y * GRID_COLS + x;
}

export function keyToTile(key) {
  return { x: key % GRID_COLS, y: Math.floor(key / GRID_COLS) };
}

/** The four orthogonal neighbours of a tile that lie on the board. */
export function neighbours(x, y) {
  const out = [];
  for (const d of DIRECTIONS) {
    const nx = x + d.x;
    const ny = y + d.y;
    if (inBounds(nx, ny)) out.push({ x: nx, y: ny });
  }
  return out;
}

/** Grid distance for movement and range: steps along rows and columns. */
export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function sameTile(a, b) {
  return a.x === b.x && a.y === b.y;
}

/** Every tile within `radius` steps of `centre`, the centre included. */
export function tilesWithin(centre, radius) {
  const out = [];
  for (let y = centre.y - radius; y <= centre.y + radius; y += 1) {
    for (let x = centre.x - radius; x <= centre.x + radius; x += 1) {
      if (inBounds(x, y) && Math.abs(x - centre.x) + Math.abs(y - centre.y) <= radius) out.push({ x, y });
    }
  }
  return out;
}
