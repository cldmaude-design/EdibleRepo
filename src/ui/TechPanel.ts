/** Tech tier panel: current era, next tier cost, research button/progress. */
import { checkResearch } from '../commands/Commands';
import type { Game } from '../core/Game';
import { costHtml, escapeHtml, fmtTime, setHtml } from './format';

export class TechPanel {
  private readonly el = document.getElementById('tech')!;

  constructor(private readonly game: Game) {
    this.el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-action="research"]')) this.game.dispatch({ type: 'startResearch' });
    });
  }

  update(): void {
    const { config, state, ctx } = this.game;
    const me = this.game.player;
    const tier = config.tiers[me.tier];
    const next = config.tiers[me.tier + 1];
    const unlocks = next ? config.buildings.filter((b) => b.tier === next.index).map((b) => b.name) : [];

    let body = `<h2>Tech tier</h2><h3>${escapeHtml(tier.name)}</h3>
      <div class="muted">${escapeHtml(tier.description)}</div>
      <div class="kv"><span>Territory radius</span><span>${tier.territoryRadius} tiles</span></div>`;

    if (!next) {
      body += `<div class="good">Final tier reached.</div>`;
    } else if (me.research) {
      const r = me.research;
      body += `<div>Researching <b>${escapeHtml(next.name)}</b></div>
        <div class="bar"><div style="width:${Math.min(100, (r.progress / r.duration) * 100).toFixed(1)}%"></div></div>
        <div class="muted">${fmtTime(Math.max(0, r.duration - r.progress))} remaining</div>`;
    } else {
      const check = checkResearch(state, ctx, me.id);
      body += `<div style="margin-top:8px">Next: <b>${escapeHtml(next.name)}</b> <span class="muted">(${next.researchTime}s)</span></div>
        <div class="cost-list">${costHtml(config, next.cost, me.resources)}</div>
        <div class="muted" style="font-size:11px;margin-top:4px">Unlocks: ${escapeHtml(unlocks.join(', ') || 'upgrades')}</div>
        <div class="actions"><button data-action="research" ${check.ok ? '' : `disabled title="${escapeHtml(check.reason)}"`}>Research</button></div>`;
    }
    setHtml(this.el, body);
  }
}
