/** Developer controls: cheats, overlays, map regen, save/load. Toggle with the ` key. */
import type { Game } from '../core/Game';
import { setHtml } from './format';
import type { UiState } from './UiState';

const SAVE_KEY = 'kingdom.save';

export class DebugPanel {
  private readonly el = document.getElementById('debug')!;
  private fps = 0;
  private frames = 0;
  private lastFpsAt = performance.now();
  private tps = 0;
  private lastTick = 0;

  private readonly statsEl: HTMLElement;
  private readonly controlsEl: HTMLElement;

  constructor(
    private readonly game: Game,
    private readonly ui: UiState,
    private readonly onNewGame: () => void,
    private readonly onLoaded: () => void,
  ) {
    this.el.innerHTML = '<h2>Debug</h2><div data-part="stats"></div><div data-part="controls"></div>';
    this.statsEl = this.el.querySelector('[data-part="stats"]')!;
    this.controlsEl = this.el.querySelector('[data-part="controls"]')!;
    this.el.addEventListener('click', (e) => {
      const action = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
      if (action) this.run(action);
    });
  }

  private run(action: string): void {
    const g = this.game;
    switch (action) {
      case 'res': g.dispatch({ type: 'debugAddResources', amount: 1000 }); break;
      case 'complete': g.dispatch({ type: 'debugCompleteConstruction' }); break;
      case 'tier': g.dispatch({ type: 'debugUnlockNextTier' }); break;
      case 'instant': g.dispatch({ type: 'debugSetInstantBuild', value: !g.state.debug.instantBuild }); break;
      case 'pop': g.player.population = g.player.derived.housing; break;
      case 'overlay': this.ui.overlay = this.ui.overlay === 'none' ? 'efficiency' : 'none'; break;
      case 'grid': this.ui.showGrid = !this.ui.showGrid; break;
      case 'newgame': this.onNewGame(); break;
      case 'save': try { localStorage.setItem(SAVE_KEY, g.serialize()); } catch { g.events.emit('notice', { factionId: g.state.playerId, level: 'warn', message: 'Saving is not available here' }); break; } g.events.emit('notice', { factionId: g.state.playerId, level: 'info', message: 'Game saved' }); break;
      case 'load': {
        let s: string | null = null;
        try { s = localStorage.getItem(SAVE_KEY); } catch { /* storage blocked */ }
        if (s) {
          try {
            g.load(s);
            this.onLoaded();
            g.events.emit('notice', { factionId: g.state.playerId, level: 'info', message: 'Game loaded' });
          } catch (err) {
            g.events.emit('notice', { factionId: g.state.playerId, level: 'warn', message: String((err as Error).message) });
          }
        }
        break;
      }
    }
  }

  /** Call every frame (for FPS); the panel only re-renders when open. */
  frame(): void {
    this.frames++;
    const now = performance.now();
    if (now - this.lastFpsAt >= 1000) {
      this.fps = (this.frames * 1000) / (now - this.lastFpsAt);
      this.tps = ((this.game.state.tick - this.lastTick) * 1000) / (now - this.lastFpsAt);
      this.frames = 0;
      this.lastFpsAt = now;
      this.lastTick = this.game.state.tick;
    }
  }

  update(): void {
    this.el.classList.toggle('hidden', !this.ui.debugOpen);
    if (!this.ui.debugOpen) return;
    const s = this.game.state;
    const on = (b: boolean) => (b ? 'active' : '');
    setHtml(this.statsEl, `<div class="kv">
        <span>FPS / ticks per sec</span><span>${this.fps.toFixed(0)} / ${this.tps.toFixed(1)}</span>
        <span>Tick</span><span>${s.tick}</span>
        <span>Buildings</span><span>${Object.keys(s.buildings).length}</span>
        <span>Seed</span><span>${s.map.seed}</span>
      </div>`);
    setHtml(this.controlsEl, `<div class="actions">
        <button data-action="res">+1000 all</button>
        <button data-action="pop">Fill housing</button>
        <button data-action="complete">Finish builds</button>
        <button data-action="instant" class="${on(s.debug.instantBuild)}">Instant build</button>
        <button data-action="tier">Unlock next tier</button>
        <button data-action="overlay" class="${on(this.ui.overlay === 'efficiency')}">Efficiency overlay</button>
        <button data-action="grid" class="${on(this.ui.showGrid)}">Grid</button>
        <button data-action="newgame">New game…</button>
        <button data-action="save">Save</button>
        <button data-action="load">Load</button>
      </div>
      <div class="muted" style="margin-top:6px;font-size:11px">The game object is available as <code>window.game</code> in the console.</div>`);
  }
}
