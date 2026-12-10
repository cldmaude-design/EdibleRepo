/**
 * New-game setup: number of city-states, seed, map size, terrain mix and
 * resource abundance, with a live preview generated from the same code the
 * game uses (so the preview is exactly the map you'll get).
 */
import type { GameConfig } from '../config/ConfigRegistry';
import type { MapOptions } from '../config/schema';
import { drawMinimap } from '../render/Minimap';
import { generateMap } from '../world/MapGenerator';
import { normalizeMapOptions, randomSeed, seedFromText } from '../world/MapOptions';
import { escapeHtml } from './format';
import { crest, dataUrl } from '../render/Heraldry';

const PREVIEW_PX = 300;
const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface SetupHandlers {
  onStart(options: MapOptions): void;
  onCancel(): void;
}

export class SetupScreen {
  private readonly el = document.getElementById('setup')!;
  private readonly preview: HTMLCanvasElement;
  private options: MapOptions;
  private previewTimer = 0;
  isOpen = false;

  constructor(private readonly config: GameConfig, private readonly handlers: SetupHandlers) {
    this.options = normalizeMapOptions(config);
    this.el.innerHTML = this.template();
    this.preview = this.el.querySelector('canvas')!;
    this.preview.width = this.preview.height = PREVIEW_PX;

    this.el.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-opt],[data-action]');
      if (!btn) return;
      if (btn.dataset.opt) {
        const key = btn.dataset.opt as keyof MapOptions;
        const raw = btn.dataset.value!;
        this.set({ [key]: key === 'cores' || key === 'house' || key === 'realms' ? Number(raw) : raw });
      }
      if (btn.dataset.action === 'random') this.set({ seed: randomSeed() });
      if (btn.dataset.action === 'start') this.start();
      if (btn.dataset.action === 'cancel') this.close(true);
    });
    this.el.addEventListener('input', (e) => {
      const input = e.target as HTMLInputElement;
      if (input.name === 'seed') this.set({ seed: seedFromText(input.value) }, false);
      if (input.name === 'water' || input.name === 'highlands') this.set({ [input.name]: Number(input.value) });
    });
    this.el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.start();
      e.stopPropagation(); // keep game hotkeys from firing while typing here
    });
  }

  /** Show the screen. `canCancel` is false at startup (there's nothing to go back to). */
  open(current: Partial<MapOptions>, canCancel: boolean): void {
    this.options = normalizeMapOptions(this.config, current);
    this.el.querySelector<HTMLElement>('[data-action="cancel"]')!.classList.toggle('hidden', !canCancel);
    this.el.classList.remove('hidden');
    this.isOpen = true;
    this.sync(true);
  }

  private close(cancelled: boolean): void {
    this.el.classList.add('hidden');
    this.isOpen = false;
    if (cancelled) this.handlers.onCancel();
  }

  private start(): void {
    this.close(false);
    this.handlers.onStart({ ...this.options });
  }

  private set(patch: Partial<MapOptions>, updateSeedField = true): void {
    this.options = normalizeMapOptions(this.config, { ...this.options, ...patch });
    this.sync(updateSeedField);
  }

  /** Reflect options in the form and schedule a preview redraw. */
  private sync(updateSeedField: boolean): void {
    const o = this.options;
    this.el.querySelectorAll<HTMLElement>('[data-opt]').forEach((b) => {
      b.classList.toggle('active', String(o[b.dataset.opt as keyof MapOptions]) === b.dataset.value);
    });
    if (updateSeedField) this.el.querySelector<HTMLInputElement>('input[name="seed"]')!.value = String(o.seed);
    for (const name of ['water', 'highlands'] as const) {
      this.el.querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value = String(o[name]);
      this.el.querySelector<HTMLElement>(`[data-readout="${name}"]`)!.textContent = `${Math.round(o[name])}%`;
    }
    const order = [o.house, ...this.config.factions.map((_, i) => i).filter((i) => i !== o.house)];
    this.el.querySelector<HTMLElement>('[data-part="factions"]')!.innerHTML = order
      .slice(0, o.cores)
      .map((idx, i) => { const f = this.config.factions[idx]; return `<li><span class="dot" style="background:${f.color}"></span>${escapeHtml(f.name)}${i === 0 ? ' <b>(you)</b>' : ' <span class="muted">rival · AI</span>'}</li>`; })
      .join('') + `<li class="muted small">+ ${o.realms} distant realm${o.realms > 1 ? 's' : ''} to trade with</li>`;
    const h = this.config.factions[o.house];
    this.el.querySelector<HTMLElement>('[data-part="trait"]')!.innerHTML = `<b style="color:${h.color}">${escapeHtml(h.name)}</b> “${escapeHtml(h.motto)}” · ${escapeHtml(h.trait)} · Unique: ${escapeHtml(this.config.buildingById.get(h.unique)?.name ?? '')}`;

    // Generating a large map takes a few ms; debounce so dragging a slider stays smooth.
    clearTimeout(this.previewTimer);
    this.previewTimer = window.setTimeout(() => drawMinimap(this.preview, this.config, generateMap(this.config, this.options), order), 40);
  }

  private template(): string {
    const m = this.config.map;
    const seg = (opt: string, values: (string | number)[], label: (v: string) => string) =>
      `<div class="seg">${values.map((v) => `<button data-opt="${opt}" data-value="${v}">${label(String(v))}</button>`).join('')}</div>`;
    const cores = Array.from({ length: m.coreCount[1] - m.coreCount[0] + 1 }, (_, i) => m.coreCount[0] + i);
    return `<div class="setup-card panel">
      <h1>New Kingdom</h1>
      <div class="setup-body">
        <div class="setup-form">
          <label>Your house</label>
          <div class="seg houses-pick">${this.config.factions.map((h, i) => `<button data-opt="house" data-value="${i}" title="${escapeHtml(h.trait)}"><img src="${dataUrl(crest(h, 2))}" alt="" width="24" height="27"><span>${escapeHtml(h.name.replace('House ', ''))}</span></button>`).join('')}</div>
          <div class="muted small" data-part="trait"></div>

          <label>Castles <span class="muted">(you + rival houses)</span></label>
          ${seg('cores', cores, (v) => v)}

          <label>Distant realms <span class="muted">(beyond the map edges, trade only)</span></label>
          ${seg('realms', [1, 2, 3], (v) => v)}

          <label>Seed</label>
          <div class="row"><input name="seed" autocomplete="off" spellcheck="false" /><button data-action="random" title="Random seed">🎲</button></div>

          <label>Map size</label>
          ${seg('size', Object.keys(m.sizes), (v) => `${titleCase(v)} <span class="muted">${m.sizes[v]}²</span>`)}

          <label>Water <span class="muted" data-readout="water"></span></label>
          <input type="range" name="water" min="0" max="100" step="1" />

          <label>Highlands <span class="muted" data-readout="highlands"></span></label>
          <input type="range" name="highlands" min="0" max="100" step="1" />

          <label>Resources</label>
          ${seg('resources', Object.keys(m.abundance), titleCase)}
        </div>
        <div class="setup-preview">
          <canvas></canvas>
          <ul data-part="factions"></ul>
        </div>
      </div>
      <div class="actions setup-actions">
        <button data-action="cancel">Cancel</button>
        <button data-action="start" class="primary">Generate &amp; Start ▶</button>
      </div>
      <div class="muted hint">Gold comes only from trade: build a Market and send caravans to the distant realms or to houses you have an agreement with. Rival houses are run by the AI: they build, trade, make alliances, hold grudges and go to war. Win by conquest, by holding all three crowns, or with a Golden Age.</div>
    </div>`;
  }
}
