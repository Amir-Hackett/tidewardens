// Battle feedback on the board: floating damage and heal numbers, "MISS" with the reason in
// words, status names as they land, ability call-outs and the tide banner. It also turns rule
// events into unit motion (walks, hops, shakes, falls) and sounds: the presenter.
import { TILE, BOARD, HEIGHT_STEP, SCREEN } from './layout.js';
import { tileHeight } from './terrain.js';
import { STATUS } from './status-effects.js';
import { COLORS, font } from './palette.js';
import { createUnitMotion } from './unit-motion.js';

const LIFE = 1.6;

export function createPresenter(sound) {
  const motion = createUnitMotion();
  let floaters = [];
  let banner = null;

  function unitPoint(game, id) {
    const u = game.battle.units.find((v) => v.id === id);
    if (!u) return null;
    return { x: u.x, y: u.y };
  }

  function float(game, at, text, color, size = 26, sub = null) {
    if (!at) return;
    const stack = floaters.filter((f) => f.tx === at.x && f.ty === at.y && f.age < 0.5).length;
    floaters.push({ tx: at.x, ty: at.y, text, color, size, sub, age: 0, lift: stack * 22, battle: game.battle });
  }

  return {
    motion,
    reset() {
      motion.reset();
      floaters = [];
      banner = null;
    },
    /** Turn rule events into what the player sees and hears. */
    play(events, game) {
      const instant = game.instant;
      if (instant) for (const f of floaters) f.age += 0.8;
      floaters = floaters.filter((f) => f.age < LIFE);
      for (const e of events) {
        switch (e.type) {
          case 'move':
            motion.walk(e.unitId, e.path, e.fast, instant);
            sound?.step();
            break;
          case 'strike':
            motion.hop(e.attackerId, instant);
            sound?.strike(e.ranged);
            break;
          case 'damage':
            float(game, unitPoint(game, e.unitId), `-${e.amount}`, e.color ?? '#ffffff', 30, e.label && e.label !== 'hit' ? e.label : null);
            motion.shake(e.unitId, instant);
            sound?.hit();
            break;
          case 'heal':
            float(game, unitPoint(game, e.unitId), `+${e.amount}`, COLORS.heal, 28);
            sound?.heal();
            break;
          case 'miss': {
            const at = e.unitId ? unitPoint(game, e.unitId) : { x: e.x, y: e.y };
            float(game, at, 'MISS', COLORS.miss, 26, e.text.replace(/^Missed: |^Fizzled: /, ''));
            game.notice = { text: e.text, tone: 'miss', age: 0 };
            sound?.miss();
            break;
          }
          case 'status':
            float(game, unitPoint(game, e.unitId), STATUS[e.status].name.toUpperCase(), STATUS[e.status].color, 17);
            break;
          case 'ability': {
            const caster = unitPoint(game, e.unitId);
            float(game, caster, e.name, COLORS.gold, 18);
            sound?.ability();
            break;
          }
          case 'death':
            motion.fall(e.unitId);
            sound?.fall();
            break;
          case 'spawn':
            motion.appear(e.unitId);
            break;
          case 'tide':
            banner = { text: e.high ? 'THE TIDE RISES' : 'THE TIDE EBBS', sub: e.high ? 'Low ground floods: slow, unsteady, fire goes out' : 'The low ground drains', age: instant ? 1.2 : 0 };
            sound?.tide();
            break;
          default:
            break;
        }
      }
    },
    update(dt) {
      motion.update(dt);
      for (const f of floaters) f.age += dt;
      floaters = floaters.filter((f) => f.age < LIFE);
      if (banner) {
        banner.age += dt;
        if (banner.age > 2.2) banner = null;
      }
    },
    /** Hold every effect at `age` seconds old (the screenshot scenes freeze a moment). */
    freezeAt(age) {
      floaters = floaters.filter((f) => f.age < 0.9);
      for (const f of floaters) f.age = Math.min(f.age, age);
    },
    draw(ctx) {
      for (const f of floaters) {
        const h = tileHeight(f.battle, f.tx, f.ty);
        const k = f.age / LIFE;
        const x = BOARD.x + f.tx * TILE + TILE / 2;
        const y = BOARD.y + f.ty * TILE - h * HEIGHT_STEP - 30 - f.lift - k * 36;
        ctx.globalAlpha = Math.min(1, (1 - k) * 2.2);
        ctx.font = font(f.size, 800);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(8, 10, 14, 0.9)';
        ctx.strokeText(f.text, x, y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, x, y);
        if (f.sub) {
          ctx.font = font(14, 700);
          const w = ctx.measureText(f.sub).width + 14;
          ctx.fillStyle = 'rgba(10, 14, 18, 0.88)';
          ctx.fillRect(x - w / 2, y + 14, w, 20);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(f.sub, x, y + 24.5);
        }
        ctx.globalAlpha = 1;
      }
      if (banner) {
        const a = Math.min(1, (2.2 - banner.age) * 2);
        ctx.globalAlpha = Math.max(0, a);
        const cx = BOARD.x + BOARD.width / 2;
        const cy = BOARD.y + 44;
        ctx.fillStyle = 'rgba(12, 40, 58, 0.85)';
        ctx.fillRect(cx - 250, cy - 30, 500, 62);
        ctx.font = font(28, 800);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#bfeaff';
        ctx.fillText(banner.text, cx, cy - 6);
        ctx.font = font(14, 600);
        ctx.fillText(banner.sub, cx, cy + 18);
        ctx.globalAlpha = 1;
      }
      void SCREEN;
    },
  };
}
