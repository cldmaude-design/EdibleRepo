/**
 * Composition root: wires config -> Game (sim) -> Renderer + UI.
 * This is the only file that knows about every layer.
 */
import { defaultConfig } from './config/defaultConfig';
import { Game } from './core/Game';
import type { ViewModel } from './render/Renderer';
import { Renderer3D } from './render/Renderer3D';
import { checkPlacement } from './world/Placement';
import { tileAt } from './world/Grid';
import { BuildPalette } from './ui/BuildPalette';
import { DebugPanel } from './ui/DebugPanel';
import { EventLog } from './ui/EventLog';
import { Hud, SPEEDS } from './ui/Hud';
import { Input3D } from './ui/Input3D';
import { SetupScreen } from './ui/SetupScreen';
import { Inspector } from './ui/Inspector';
import { TechPanel } from './ui/TechPanel';
import { RealmPanel } from './ui/RealmPanel';
import { TradePanel } from './ui/TradePanel';
import { Modals } from './ui/Modals';
import { createUiState } from './ui/UiState';

const UI_REFRESH_MS = 100;
/** Ignore huge frame gaps (tab in background) instead of fast-forwarding. */
const MAX_FRAME_MS = 250;

const game = new Game(defaultConfig);
const ui = createUiState();
const view = document.getElementById('view')!;
const renderer = new Renderer3D(view, game.config);

const centerCamera = () => {
  renderer.W = game.state.map.width; renderer.H = game.state.map.height;
  renderer.centerOnTile(game.player.core.x, game.player.core.y);
  Object.assign(renderer.orbit, { yaw: 0.6, pitch: 0.95, dist: 34 });
  ui.selectedBuildingId = null;
};
/** After a new game or a load: drop stale selection/tool and look at the player's core. */
const resetView = () => {
  ui.tool = { kind: 'select' };
  centerCamera();
};
centerCamera();

// --- New-game setup. The sim is paused while it's open; at startup it can't be cancelled.
let pausedBeforeSetup = false;
const setup = new SetupScreen(game.config, {
  onStart(options) {
    game.newGame(options);
    modals.reset();
    realm.close();
    trade.close();
    resetView();
    game.loop.paused = false;
  },
  onCancel() {
    game.loop.paused = pausedBeforeSetup;
  },
});
function openSetup(canCancel: boolean) {
  pausedBeforeSetup = game.loop.paused;
  game.loop.paused = true;
  ui.tool = { kind: 'select' };
  setup.open(game.state.options, canCancel);
}

const hud = new Hud(game, () => openSetup(true));
const palette = new BuildPalette(game, ui);
const realm = new RealmPanel(game);
const trade = new TradePanel(game);
const modals = new Modals(game, () => openSetup(true));
const tech = new TechPanel(game, ui, () => modals.openLegacy());
document.getElementById('realmBtn')!.addEventListener('click', () => realm.toggle());
document.getElementById('tradeBtn')!.addEventListener('click', () => trade.toggle());
const inspector = new Inspector(game, ui, () => trade.open());
const debug = new DebugPanel(game, ui, () => openSetup(true), resetView);
new EventLog(game);
const hint = document.getElementById('cursorHint')!;

/** Top-left tile for a footprint so the cursor sits near its center. */
function ghostOrigin(defId: string, hx: number, hy: number) {
  const [w, h] = game.config.buildingById.get(defId)!.footprint;
  return { x: hx - Math.floor((w - 1) / 2), y: hy - Math.floor((h - 1) / 2) };
}

const input = new Input3D(view, renderer, ui, {
  onTileClick(x, y) {
    if (ui.tool.kind === 'build') {
      const o = ghostOrigin(ui.tool.defId, x, y);
      game.dispatch({ type: 'placeBuilding', defId: ui.tool.defId, ...o });
      return; // keep the tool active for repeated placement
    }
    ui.selectedBuildingId = tileAt(game.state.map, x, y)?.buildingId ?? null;
    // Clicking one of your own markets opens the trade window.
    const picked = ui.selectedBuildingId !== null ? game.state.buildings[ui.selectedBuildingId] : null;
    if (picked && picked.owner === game.state.playerId && (game.config.buildingById.get(picked.defId)?.caravans ?? 0) > 0 && picked.phase === 'active') trade.open();
  },
  onCancel() {
    ui.tool = { kind: 'select' };
    ui.selectedBuildingId = null;
  },
});

window.addEventListener('keydown', (e) => {
  if (e.repeat || setup.isOpen) return;
  const { loop } = game;
  const idx = ['1', '2', '3', '4'].indexOf(e.key);
  if (e.key === ' ') { loop.paused = !loop.paused; e.preventDefault(); }
  else if (idx >= 0) { loop.speed = SPEEDS[idx]; loop.paused = false; }
  else if (e.key === 'Escape') { ui.tool = { kind: 'select' }; ui.selectedBuildingId = null; }
  else if (e.key === '`') ui.debugOpen = !ui.debugOpen;
  else if (e.key === 'Home') centerCamera();
  else if (e.key.toLowerCase() === 'n') openSetup(true);
  else if (e.key.toLowerCase() === 'h') realm.toggle();
  else if (e.key.toLowerCase() === 't') trade.toggle();
  else if (ui.selectedBuildingId !== null && e.key === 'Delete') inspector.run('demolish', ui.selectedBuildingId);
  else if (ui.selectedBuildingId !== null && e.key.toLowerCase() === 'u') inspector.run('upgrade', ui.selectedBuildingId);
});
new ResizeObserver(() => renderer.resize()).observe(view);
document.getElementById('camctl')!.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest('button')?.dataset.cam;
  if (a === 'left') renderer.orbit.yaw += Math.PI / 4;
  if (a === 'right') renderer.orbit.yaw -= Math.PI / 4;
  if (a === 'home') centerCamera();
  if (a === 'in') renderer.orbit.dist *= 0.8;
  if (a === 'out') renderer.orbit.dist *= 1.25;
  if (a === 'build') document.body.classList.toggle('no-build');
  if (a === 'info') document.body.classList.toggle('info-open');
});
// Drop focus after clicking HUD buttons so Space toggles pause instead of re-pressing the button.
document.addEventListener('click', (e) => (e.target as HTMLElement).closest('button')?.blur());

function buildViewModel(): ViewModel {
  let ghost: ViewModel['ghost'] = null;
  hint.classList.add('hidden');
  if (ui.tool.kind === 'build' && ui.hoverTile && !setup.isOpen) {
    const o = ghostOrigin(ui.tool.defId, ui.hoverTile.x, ui.hoverTile.y);
    const check = checkPlacement(game.state, game.config, game.state.playerId, ui.tool.defId, o.x, o.y);
    ghost = { defId: ui.tool.defId, ...o, valid: check.ok };
    if (!check.ok) {
      hint.textContent = check.reason;
      hint.classList.remove('hidden');
    }
  }
  return { hoverTile: ui.hoverTile, ghost, selectedBuildingId: ui.selectedBuildingId, overlay: ui.overlay, showGrid: ui.showGrid };
}

window.addEventListener('pointermove', (e) => {
  hint.style.left = `${e.clientX + 14}px`;
  hint.style.top = `${e.clientY + 18}px`;
});

let pausedByModal = false;
let wasPausedBeforeModal = false;
let last = performance.now();
let lastUi = 0;
function frame(now: number) {
  const dt = Math.min(MAX_FRAME_MS, now - last);
  last = now;
  input.update(dt);
  game.loop.advance(dt);
  renderer.render(game.state, buildViewModel(), dt);
  debug.frame();
  if (now - lastUi >= UI_REFRESH_MS) {
    lastUi = now;
    hud.update();
    document.documentElement.style.setProperty('--top', `${(document.getElementById('topbar')!.getBoundingClientRect().bottom | 0) + 8}px`);
    realm.update();
    trade.update();
    const blocking = !setup.isOpen && modals.update();
    if (blocking && !pausedByModal) { pausedByModal = true; wasPausedBeforeModal = game.loop.paused; game.loop.paused = true; }
    if (!blocking && pausedByModal) { pausedByModal = false; game.loop.paused = wasPausedBeforeModal; }
    palette.update();
    tech.update();
    inspector.update();
    debug.update();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
openSetup(false);

// Handy for poking at the sim from the browser console.
(window as unknown as { game: Game }).game = game;
