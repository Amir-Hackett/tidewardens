// Keeps board labels apart: each frame reserves every unit's figure, health bar and status pips,
// then every badge, tag and floating label takes the first of its candidate spots that is free.
import { BOARD } from './layout.js';

function overlap(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/** The screen rectangles a unit standing at base point (cx, cy) covers. */
export function unitRects(cx, cy, statusCount) {
  const rects = [
    { x: cx - 26, y: cy - 60, w: 52, h: 70 },
    { x: cx - 28, y: cy - 75, w: 64, h: 16 },
  ];
  if (statusCount) rects.push({ x: cx + 20, y: cy - 49, w: 18, h: 16 * statusCount + 2 });
  return rects;
}

export function createLabelSpace() {
  const taken = [];
  const inBoard = (r) => r.x >= BOARD.x - 6 && r.x + r.w <= BOARD.x + BOARD.width + 6 && r.y >= BOARD.y - 34 && r.y + r.h <= BOARD.y + BOARD.height;
  return {
    reserve(rect) {
      taken.push(rect);
    },
    /** Take the first free candidate (each {x, y, w, h}); if none is free, the least covered. */
    place(candidates) {
      let best = null;
      let bestCost = Infinity;
      for (const c of candidates) {
        let cost = inBoard(c) ? 0 : 1e6;
        for (const t of taken) cost += overlap(c, t);
        if (cost < bestCost) { best = c; bestCost = cost; }
        if (cost === 0) break;
      }
      taken.push(best);
      return best;
    },
  };
}

/** Candidate spots for a w-by-h label belonging to the unit at (cx, cy): above, beside, then further out. */
export function spotsAround(cx, cy, w, h) {
  return [
    { x: cx - w / 2 - 4, y: cy - 78 - h, w, h },
    { x: cx + 38, y: cy - 66, w, h },
    { x: cx - 38 - w, y: cy - 66, w, h },
    { x: cx + 38, y: cy - 66 + h + 2, w, h },
    { x: cx - 38 - w, y: cy - 66 + h + 2, w, h },
    { x: cx - w / 2 - 4, y: cy - 80 - 2 * h, w, h },
    { x: cx - w / 2, y: cy + 12, w, h },
    { x: cx + 38, y: cy - 30, w, h },
    { x: cx - 38 - w, y: cy - 30, w, h },
  ];
}

/** A thin line from a label that moved away from its unit back to the unit. */
export function drawLeader(ctx, rect, cx, cy, color) {
  const lx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const ly = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  if (Math.hypot(lx - cx, ly - cy) < 30) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(cx, cy);
  ctx.stroke();
}
