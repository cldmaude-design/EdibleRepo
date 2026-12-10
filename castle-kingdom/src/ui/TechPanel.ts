/**
 * Age panel: your age, the two landmarks that advance you (pick one and place it),
 * a landmark under construction, and this age's four legacy paths.
 */
import type { Game } from '../core/Game';
import { legacyTargets, legacyValue } from '../realm/Realm';
import { PATHS } from '../realm/RealmState';
import { costHtml, escapeHtml, fmt, setHtml } from './format';
import type { UiState } from './UiState';

const PATH_LABEL: Record<string, string> = { economic: '💰 Economic', military: '⚔ Military', science: '📜 Science', culture: '🎭 Culture' };

export class TechPanel {
  private readonly el = document.getElementById('tech')!;

  constructor(private readonly game: Game, private readonly ui: UiState, private readonly onLegacy: () => void) {
    this.el.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-landmark],[data-action]');
      if (!btn) return;
      if (btn.dataset.landmark) { this.ui.tool = { kind: 'build', defId: btn.dataset.landmark }; this.ui.selectedBuildingId = null; }
      if (btn.dataset.action === 'legacy') this.onLegacy();
    });
  }

  update(): void {
    const { config, state } = this.game;
    const me = this.game.player;
    const tier = config.tiers[me.tier];
    const next = config.tiers[me.tier + 1];
    let body = `<h2>Age</h2><h3>${escapeHtml(tier.name)}</h3>
      <div class="muted">${escapeHtml(tier.description)}</div>`;

    if (!next) body += `<div class="good" style="margin-top:6px">Your realm is a Kingdom.</div>`;
    else {
      const marks = config.buildings.filter((b) => b.landmark === next.index);
      const site = Object.values(state.buildings).find((b) => b.owner === me.id && marks.some((m) => m.id === b.defId));
      if (site) {
        const def = config.buildingById.get(site.defId)!;
        const pct = Math.min(100, (site.progress / Math.max(1, def.buildTime)) * 100);
        body += `<div style="margin-top:8px">Raising the <b>${escapeHtml(def.name)}</b> → ${escapeHtml(next.name)}</div>
          <div class="bar"><div style="width:${pct.toFixed(1)}%"></div></div>`;
      } else {
        body += `<div style="margin-top:8px">Build one landmark to become a <b>${escapeHtml(next.name)}</b>:</div>`;
        for (const m of marks) {
          const active = this.ui.tool.kind === 'build' && this.ui.tool.defId === m.id;
          body += `<div class="landmark ${active ? 'active' : ''}">
            <button data-landmark="${m.id}" class="${active ? 'active' : ''}">${escapeHtml(m.name)}</button>
            <div class="muted small">${escapeHtml((m.description ?? '').replace(/^Landmark: finish it to become a \w+\. /, ''))}</div>
            <div class="cost-list">${costHtml(config, m.cost, me.resources)}</div></div>`;
        }
      }
    }

    // Legacy paths for this age.
    const t = legacyTargets(me.tier);
    body += `<h2 style="margin-top:12px">Legacy paths</h2>`;
    for (const p of PATHS) {
      const v = legacyValue(me, p), lvl = me.legacy.progress[p];
      const goal = lvl >= 1 ? t[p][1] : t[p][0];
      const pct = lvl >= 2 ? 100 : Math.min(100, (v / goal) * 100);
      body += `<div class="path"><span>${PATH_LABEL[p]}</span><span class="pips">${'◆'.repeat(lvl)}${'◇'.repeat(2 - lvl)}</span></div>
        <div class="bar thin"><div style="width:${pct.toFixed(1)}%"></div></div>
        <div class="muted small">${lvl >= 2 ? 'Complete for this age' : `${fmt(v)} / ${fmt(goal)} ${t[p][2]}`}</div>`;
    }
    body += `<div class="kv"><span>Legacy points</span><span>${me.legacy.points}</span></div>`;
    if (me.legacy.points > 0) body += `<div class="actions"><button data-action="legacy">Spend legacy points</button></div>`;
    else body += `<div class="muted small">Reach milestones to earn legacy points, then spend them on lasting bonuses.</div>`;
    setHtml(this.el, body);
  }
}
