/** Left panel: buildable buildings grouped by category, with hover tooltips. */
import type { BuildingCategory } from '../config/schema';
import type { Game } from '../core/Game';
import { canAfford } from '../core/Resources';
import { costHtml, defSummaryRows, escapeHtml, kvHtml, setHtml } from './format';
import type { UiState } from './UiState';

const CATEGORY_LABEL: Partial<Record<BuildingCategory, string>> = {
  residential: 'Housing', food: 'Food', extraction: 'Mining', power: 'Water',
  industry: 'Crafts', commerce: 'Trade', research: 'Learning', logistics: 'Storage', military: 'Military', landmark: 'Landmarks (age up)',
};

export class BuildPalette {
  private readonly el = document.getElementById('palette')!;
  private readonly tooltip = document.getElementById('tooltip')!;

  constructor(private readonly game: Game, private readonly ui: UiState) {
    this.el.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-def]');
      if (!btn || btn.disabled) return;
      const defId = btn.dataset.def!;
      const already = this.ui.tool.kind === 'build' && this.ui.tool.defId === defId;
      this.ui.tool = already ? { kind: 'select' } : { kind: 'build', defId };
      this.ui.selectedBuildingId = null;
    });
    this.el.addEventListener('mousemove', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-def]');
      if (!btn) return this.tooltip.classList.add('hidden');
      this.showTooltip(btn.dataset.def!, e.clientX, e.clientY);
    });
    this.el.addEventListener('mouseleave', () => this.tooltip.classList.add('hidden'));
  }

  private showTooltip(defId: string, mx: number, my: number) {
    const { config } = this.game;
    const me = this.game.player;
    const def = config.buildingById.get(defId)!;
    const locked = def.tier > me.tier;
    setHtml(this.tooltip, `<h3>${escapeHtml(def.name)}</h3>
      <div class="muted">${escapeHtml(def.description ?? '')}</div>
      ${locked ? `<div class="warn">Requires ${config.tiers[def.tier].name}</div>` : ''}
      <div class="cost-list" style="margin-top:6px">${costHtml(config, def.cost, me.resources)}</div>
      ${kvHtml(defSummaryRows(config, def))}`);
    this.tooltip.classList.remove('hidden');
    this.tooltip.style.left = `${mx + 16}px`;
    this.tooltip.style.top = `${Math.min(my, window.innerHeight - this.tooltip.offsetHeight - 8)}px`;
  }

  update(): void {
    const { config } = this.game;
    const me = this.game.player;
    const groups = new Map<string, string[]>();
    for (const def of config.buildings) {
      if (!def.buildable) continue;
      if (def.house && def.house !== this.game.player.house) continue;
      if (def.landmark !== undefined && def.landmark !== this.game.player.tier + 1) continue;
      const locked = def.tier > me.tier;
      const active = this.ui.tool.kind === 'build' && this.ui.tool.defId === def.id;
      const cls = ['build-btn', active ? 'active' : '', !locked && !canAfford(me.resources, def.cost) ? 'unaffordable' : ''].join(' ');
      const html = `<button class="${cls}" data-def="${def.id}" ${locked ? 'disabled' : ''}>
          <span><span class="swatch" style="background:${def.visual.color}"></span>${escapeHtml(def.name)}${def.house ? ' <span class="star" title="Your house only">★</span>' : ''}</span>
          ${locked ? `<span class="lock">T${def.tier + 1}</span>` : ''}
        </button>`;
      const label = CATEGORY_LABEL[def.category] ?? def.category;
      (groups.get(label) ?? groups.set(label, []).get(label)!).push(html);
    }
    setHtml(this.el, [...groups].map(([cat, btns]) => `<div class="cat">${cat}</div>${btns.join('')}`).join(''));
  }
}
