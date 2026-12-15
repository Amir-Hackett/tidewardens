// Boot: build the controller, the presenter (motion, numbers, sound) and the renderer, wire the
// input, and run the frame loop. ?seed=N fixes the campaign's seed; ?script=... replays commands
// instantly (see shot-scenes.js) and then holds that frame still for a screenshot.
import { createGameController } from './game-controller.js';
import { createPresenter } from './damage-numbers.js';
import { createRenderer } from './renderer.js';
import { attachInput } from './input.js';
import { createSound } from './sound.js';
import { runScript } from './shot-scenes.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : Math.floor(Math.random() * 4294967296);
const script = params.get('script');

const canvas = document.getElementById('game');
const presenter = createPresenter(script ? null : createSound());
const controller = createGameController(seed, presenter);
const renderer = createRenderer(canvas);
attachInput(canvas, renderer, controller);
controller.startMission();
// Read-only handle for automated play-tests that drive the page with real mouse and key events.
window.__tidewardens = controller.game;

let frozen = false;
if (script) {
  controller.game.instant = true;
  try {
    runScript(controller, script);
  } catch (error) {
    window.__shotError = String(error && error.stack ? error.stack : error);
  }
  controller.game.instant = false;
  presenter.freezeAt(Number(params.get('freeze') ?? 0.35));
  if (controller.game.notice) controller.game.notice.age = 0.5;
  frozen = true;
}

let last = performance.now();
let clock = 0;
let painted = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) {
    clock += dt;
    controller.update(dt);
    presenter.update(dt);
  }
  renderer.draw(controller, presenter, frozen ? 1.3 : clock);
  painted += 1;
  if (painted === 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
