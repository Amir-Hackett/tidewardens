// One frame, back to front: the board, the range overlays, the units, the floating feedback,
// then the turn-order bar, the side panel and hints, and any screen between battles. The
// 1280x720 layout is scaled to fit the window.
import { BOARD, SCREEN } from './layout.js';
import { COLORS } from './palette.js';
import { drawBoard } from './render-board.js';
import { drawFoeReach, drawHoverTile, drawPreviewTag, drawRangeOverlay } from './range-overlay.js';
import { drawUnits } from './render-units.js';
import { drawHints, drawSidePanel, drawTurnOrderBar } from './render-hud.js';
import { drawCampaignCompleteScreen, drawDefeatScreen, drawRewardScreen } from './render-screens.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / SCREEN.width, canvas.height / SCREEN.height);
    view.x = (canvas.width - SCREEN.width * view.scale) / 2;
    view.y = (canvas.height - SCREEN.height * view.scale) / 2;
  }

  /** Window pixels to layout pixels, for the mouse. */
  function toLayout(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    return { x: (clientX * ratio - view.x) / view.scale, y: (clientY * ratio - view.y) / view.scale };
  }

  function draw(controller, presenter, time) {
    const game = controller.game;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (!game.battle) return;
    const unit = controller.selected();
    const preview = controller.hoverPreview();
    ctx.fillStyle = '#060b0e';
    ctx.fillRect(BOARD.x - 8, BOARD.y - 36, BOARD.width + 16, BOARD.height + 44);
    ctx.strokeStyle = '#2c4350';
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD.x - 8, BOARD.y - 36, BOARD.width + 16, BOARD.height + 44);
    drawBoard(ctx, game.battle, time);
    if (unit) drawRangeOverlay(ctx, game, unit, preview);
    else drawFoeReach(ctx, game.battle, game.hover);
    drawHoverTile(ctx, game.battle, game.battle.phase === 'wardens' ? game.hover : null);
    const acting = game.battle.phase === 'court' ? game.battle.units.find((u) => u.side === 'court' && u.hp > 0 && !u.acted) : null;
    drawUnits(ctx, game.battle, presenter.motion, unit ? unit.id : null, time);
    presenter.draw(ctx);
    drawPreviewTag(ctx, game.battle, preview);
    drawTurnOrderBar(ctx, game, acting ? acting.id : unit ? unit.id : null);
    drawSidePanel(ctx, game, unit ?? (game.hover ? game.battle.units.find((u) => u.hp > 0 && u.x === game.hover.x && u.y === game.hover.y) : null), preview);
    drawHints(ctx, game);
    const status = game.campaign.status;
    if (status === 'reward') drawRewardScreen(ctx, game.campaign, game.lastResult);
    else if (status === 'defeat') drawDefeatScreen(ctx, game.campaign, game.battle);
    else if (status === 'complete') drawCampaignCompleteScreen(ctx, game.campaign);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLayout };
}
