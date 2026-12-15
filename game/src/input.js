// Mouse and keyboard to command strings. Click a unit to select it, a tile to move, a foe to
// attack; hovering sets the preview. Keys: Q ability, U undo, W wait, Tab next unit, E end turn
// (asks once while wardens have not acted), Esc cancel, 1/2 pick a reward, R retry, N new run.
import { screenToTile, SCREEN } from './layout.js';
import { tileHeight } from './terrain.js';

const KEYS = {
  KeyQ: 'ability', KeyU: 'undo', KeyW: 'wait', Tab: 'next', KeyE: 'end', Escape: 'cancel',
  Digit1: 'reward:0', Digit2: 'reward:1', KeyR: 'retry', KeyN: 'restart', KeyA: null,
};

export function attachInput(canvas, renderer, controller) {
  function tileUnder(event) {
    const p = renderer.toLayout(event.clientX, event.clientY);
    const battle = controller.game.battle;
    if (!battle) return null;
    return screenToTile(p.x, p.y, (x, y) => tileHeight(battle, x, y));
  }

  canvas.addEventListener('pointermove', (event) => {
    const t = tileUnder(event);
    controller.command(t ? `hover:${t.x},${t.y}` : 'hover:');
  });

  canvas.addEventListener('pointerdown', (event) => {
    const status = controller.game.campaign.status;
    if (status === 'reward') {
      const p = renderer.toLayout(event.clientX, event.clientY);
      if (p.y > 440 && p.y < 620) controller.command(p.x < SCREEN.width / 2 ? 'reward:0' : 'reward:1');
      return;
    }
    if (status === 'defeat') return void controller.command('retry');
    if (status === 'complete') return void controller.command('restart');
    if (event.button === 2) return void controller.command('cancel');
    const t = tileUnder(event);
    if (t) controller.command(`click:${t.x},${t.y}`);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const name = KEYS[event.code];
    if (!name || event.repeat) return;
    event.preventDefault();
    controller.command(name);
  });
}
