// The presenter: floating numbers, MISS with its reason, tide and combo banners, motion and sound.
import { TILE, BOARD, HEIGHT_STEP } from './layout.js';
import { tileHeight } from './terrain.js';
import { STATUS } from './status-effects.js';
import { COLORS, font } from './palette.js';
import { createUnitMotion } from './unit-motion.js';
import { spotsAround } from './label-layout.js';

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
    floaters.push({ tx: at.x, ty: at.y, text, color, size, sub, age: 0, battle: game.battle });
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
          case 'log':
            if (e.tone === 'combo') banner = { text: 'COMBO!', sub: e.text.replace(/^COMBO: /, ''), combo: true, age: instant ? 1.2 : 0 };
            break;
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
    draw(ctx, space) {
      if (banner && space) space.reserve({ x: BOARD.x + BOARD.width / 2 - 272, y: BOARD.y + BOARD.height - 156, w: 544, h: 74 });
      for (const f of floaters) {
        const h = tileHeight(f.battle, f.tx, f.ty);
        const k = f.age / LIFE;
        const cx = BOARD.x + f.tx * TILE + TILE / 2;
        const cy = BOARD.y + f.ty * TILE + TILE * 0.8 - h * HEIGHT_STEP - k * 14;
        ctx.font = font(f.size, 800);
        const tw = ctx.measureText(f.text).width + 8;
        ctx.font = font(14, 700);
        const sw = f.sub ? ctx.measureText(f.sub).width + 14 : 0;
        const w = Math.max(tw, sw);
        const bh = f.size + (f.sub ? 22 : 0);
        const spots = spotsAround(cx, cy, w, bh);
        const r = space ? space.place(spots) : spots[0];
        const x = r.x + w / 2;
        const y = r.y + bh - f.size / 2;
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
          ctx.fillStyle = 'rgba(10, 14, 18, 0.9)';
          ctx.fillRect(x - sw / 2, r.y, sw, 20);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(f.sub, x, r.y + 10.5);
        }
        ctx.globalAlpha = 1;
      }
      if (banner) {
        const a = Math.min(1, (2.2 - banner.age) * 2);
        ctx.globalAlpha = Math.max(0, a);
        const cx = BOARD.x + BOARD.width / 2;
        const cy = BOARD.y + BOARD.height - 120;
        ctx.fillStyle = banner.combo ? 'rgba(60, 36, 4, 0.92)' : 'rgba(12, 40, 58, 0.88)';
        ctx.fillRect(cx - 270, cy - 34, 540, 70);
        ctx.strokeStyle = banner.combo ? COLORS.gold : '#9fe0ff';
        ctx.lineWidth = 3;
        ctx.strokeRect(cx - 270, cy - 34, 540, 70);
        ctx.font = font(34, 900);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = banner.combo ? COLORS.gold : '#bfeaff';
        ctx.fillText(banner.text, cx, cy - 8);
        ctx.font = font(14, 600);
        ctx.fillText(banner.sub, cx, cy + 18);
        ctx.globalAlpha = 1;
      }
    },
  };
}
