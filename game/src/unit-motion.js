// Where each unit is drawn while it moves: units ease from tile to tile along their path, hop
// when they strike, shake when hit and fade out when they fall. The rules have already moved a
// unit; this only decides how the screen catches up.

const STEP_SECONDS = 0.13;
const FAST_STEP_SECONDS = 0.07;

function ease(t) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

export function createUnitMotion() {
  const tracks = new Map();

  function track(id) {
    if (!tracks.has(id)) tracks.set(id, { path: null, t: 0, step: STEP_SECONDS, shake: 0, hop: 0, fade: 0, appear: 0 });
    return tracks.get(id);
  }

  return {
    reset() {
      tracks.clear();
    },
    /** Start easing a unit along `path` (a list of tiles, start first). */
    walk(id, path, fast, instant) {
      const tr = track(id);
      tr.path = instant ? null : path;
      tr.t = 0;
      tr.step = fast ? FAST_STEP_SECONDS : STEP_SECONDS;
    },
    shake(id, instant) {
      track(id).shake = instant ? 0.12 : 0.35;
    },
    hop(id, instant) {
      track(id).hop = instant ? 0 : 0.25;
    },
    fall(id) {
      track(id).fade = 0.7;
    },
    appear(id) {
      track(id).appear = 0.5;
    },
    fading(id) {
      return (tracks.get(id)?.fade ?? 0) > 0;
    },
    busy() {
      for (const tr of tracks.values()) if (tr.path) return true;
      return false;
    },
    update(dt) {
      for (const tr of tracks.values()) {
        if (tr.path) {
          tr.t += dt / tr.step;
          if (tr.t >= tr.path.length - 1) tr.path = null;
        }
        tr.shake = Math.max(0, tr.shake - dt);
        tr.hop = Math.max(0, tr.hop - dt);
        tr.fade = Math.max(0, tr.fade - dt);
        tr.appear = Math.max(0, tr.appear - dt);
      }
    },
    /** {x, y} in fractional tiles plus shake (px), hop (px) and alpha for drawing `unit`. */
    positionOf(unit) {
      const tr = tracks.get(unit.id);
      let x = unit.x;
      let y = unit.y;
      if (tr && tr.path) {
        const i = Math.min(Math.floor(tr.t), tr.path.length - 2);
        const f = ease(Math.min(1, tr.t - i));
        x = tr.path[i].x + (tr.path[i + 1].x - tr.path[i].x) * f;
        y = tr.path[i].y + (tr.path[i + 1].y - tr.path[i].y) * f;
      }
      const shake = tr && tr.shake > 0 ? Math.sin(tr.shake * 70) * 5 * Math.min(1, tr.shake * 4) : 0;
      const hop = tr && tr.hop > 0 ? Math.sin((tr.hop / 0.25) * Math.PI) * 8 : 0;
      let alpha = 1;
      if (unit.hp <= 0) alpha = tr ? tr.fade / 0.7 : 0;
      else if (tr && tr.appear > 0) alpha = 1 - tr.appear / 0.5;
      return { x, y, shake, hop, alpha };
    },
  };
}
