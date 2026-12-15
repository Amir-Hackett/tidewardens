// Where everything sits on the fixed 1280x720 logical screen (scaled to the window): the turn
// order bar on top, the board on the left, the side panel on the right, and the conversions
// between board tiles and screen pixels (raised tiles are drawn higher up the screen).
import { GRID_COLS, GRID_ROWS } from './grid.js';

export const SCREEN = { width: 1280, height: 720 };
export const TILE = 56;
export const HEIGHT_STEP = 11;
export const BOARD = { x: 22, y: 122, width: GRID_COLS * TILE, height: GRID_ROWS * TILE };
export const TOP_BAR = { x: 0, y: 0, width: 1280, height: 96 };
export const SIDE_PANEL = { x: 884, y: 104, width: 384, height: 604 };

/** Top-left corner of a tile's top face on screen, lifted by its height. */
export function tileToScreen(x, y, height = 0) {
  return { x: BOARD.x + x * TILE, y: BOARD.y + y * TILE - height * HEIGHT_STEP };
}

/** Centre of a tile's top face. */
export function tileCentre(x, y, height = 0) {
  const p = tileToScreen(x, y, height);
  return { x: p.x + TILE / 2, y: p.y + TILE / 2 };
}

/** The tile under a screen point, testing raised faces from the front row back. */
export function screenToTile(px, py, heightAt) {
  for (let y = GRID_ROWS - 1; y >= 0; y -= 1) {
    for (let x = 0; x < GRID_COLS; x += 1) {
      const p = tileToScreen(x, y, heightAt(x, y));
      if (px >= p.x && px < p.x + TILE && py >= p.y && py < p.y + TILE) return { x, y };
    }
  }
  return null;
}
