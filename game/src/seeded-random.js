// Seeded random numbers for battles: the same seed gives the same map dressing, enemy picks and
// hit rolls, so a replayed command list always reaches the same board.

/** A generator of floats in [0, 1) from a 32-bit seed (a small xorshift-multiply mix). */
export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** A whole number in [0, n). */
    int(n) {
      return Math.floor(next() * n);
    },
    /** True with probability `percent` / 100. */
    roll(percent) {
      return next() * 100 < percent;
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}

/** Mix a campaign seed with a mission number so every mission rolls its own sequence. */
export function missionSeed(seed, missionIndex) {
  return (Math.imul(seed ^ 0x5bd1e995, 2654435761) + missionIndex * 40503) >>> 0;
}
