/** Top bar: resources, population/workforce/power vitals, and time controls. */
import type { Game } from '../core/Game';
import { fmt, fmtRate, setHtml } from './format';
import { CROWN_INFO } from '../realm/Realm';
import { CROWNS, dayFraction, seasonOf } from '../realm/RealmState';

export const SPEEDS = [1, 2, 4, 8];

export class Hud {
  private readonly resEl = document.getElementById('resources')!;
  private readonly vitalsEl = document.getElementById('vitals')!;
  private readonly timeEl = document.getElementById('time')!;
  private readonly controlsEl: HTMLElement;
  private readonly clockEl: HTMLElement;

  constructor(private readonly game: Game, private readonly onNewGame: () => void) {
    // Buttons and clock live in separate nodes so the ticking clock never rebuilds the buttons.
    this.timeEl.innerHTML = '<span data-part="controls"></span><span class="clock"></span>';
    this.controlsEl = this.timeEl.querySelector('[data-part="controls"]')!;
    this.clockEl = this.timeEl.querySelector('.clock')!;
    this.timeEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button');
      if (!btn) return;
      const { loop } = this.game;
      if (btn.dataset.action === 'pause') loop.paused = !loop.paused;
      if (btn.dataset.action === 'step') loop.step();
      if (btn.dataset.action === 'newgame') this.onNewGame();
      if (btn.dataset.speed) {
        loop.speed = Number(btn.dataset.speed);
        loop.paused = false;
      }
    });
  }

  update(): void {
    const { state, config, loop } = this.game;
    const me = this.game.player;
    const d = me.derived;

    setHtml(this.resEl, config.resources.map((r) => {
      const amt = me.resources[r.id] ?? 0;
      const rate = d.rates[r.id] ?? 0;
      const full = r.capped && amt >= d.storageCap - 0.5;
      return `<div class="res" title="${r.name}${r.capped ? ` (cap ${d.storageCap})` : ''}">
        <span class="amt"><span class="icon" style="color:${r.color}">${r.icon}</span>${fmt(amt)}${
          r.capped ? `<span class="${full ? 'warn' : 'muted'}">/${fmt(d.storageCap)}</span>` : ''}</span>
        <span class="rate ${rate > 0.05 ? 'good' : rate < -0.05 ? 'bad' : 'muted'}">${fmtRate(rate)}</span>
      </div>`;
    }).join(''));

    const p = d.power, w = d.workforce;
    const powerCls = p.satisfaction < 1 ? 'bad' : p.supply - p.demand < 5 ? 'warn' : 'good';
    const jobsCls = w.demand > w.total ? 'warn' : 'good';
    setHtml(this.vitalsEl, `
      <div class="res" title="Population / housing capacity">
        <span class="amt">🧑‍🌾 ${Math.floor(me.population)}<span class="muted">/${d.housing}</span></span>
        <span class="rate ${d.starving ? 'bad' : 'muted'}">${d.starving ? 'starving!' : 'population'}</span>
      </div>
      <div class="res" title="Employed / workforce (jobs demanded)">
        <span class="amt">⚒ ${w.employed}<span class="muted">/${w.total}</span></span>
        <span class="rate ${jobsCls}">${w.demand} jobs</span>
      </div>
      <div class="res" title="Water supply / demand">
        <span class="amt">💧 ${fmt(p.supply)}<span class="muted">/${fmt(p.demand)}</span></span>
        <span class="rate ${powerCls}">${p.satisfaction < 1 ? `drought ${Math.round(p.satisfaction * 100)}%` : 'water ok'}</span>
      </div>
      <div class="res" title="Current age">
        <span class="amt" style="color:${me.color}">🏰 ${config.tiers[me.tier].name}</span>
        <span class="rate muted">age ${me.tier + 1}/${config.tiers.length} · ⚔ ${fmt(me.troops)} troops</span>
      </div>
      <div class="res crowns" title="Crowns: who holds Gold, Sword and Faith">
        <span class="amt">${CROWNS.map((c) => { const h = state.realm.crowns[c]; return `<span style="color:${h >= 0 ? state.factions[h].color : '#6b5a44'}">${CROWN_INFO[c].icon}</span>`; }).join(' ')}</span>
        <span class="rate muted">${CROWNS.filter((c) => state.realm.crowns[c] === me.id).length}/3 yours</span>
      </div>`);

    setHtml(this.controlsEl, `
      <button data-action="pause" class="${loop.paused ? 'active' : ''}" title="Pause (Space)">${loop.paused ? '▶' : '⏸'}</button>
      ${SPEEDS.map((s, i) => `<button data-speed="${s}" class="${!loop.paused && loop.speed === s ? 'active' : ''}" title="Speed ${s}x (${i + 1})">${s}×</button>`).join('')}
      <button data-action="step" title="Advance one tick">⏭</button>
      <button data-action="newgame" title="New game (N)">New game</button>`);
    const s = seasonOf(state.time), dayF = dayFraction(state.time);
    const sky = dayF > 0.27 && dayF < 0.73 ? '☀' : '☾';
    this.clockEl.textContent = `${sky} ${s.name}, year ${s.year}`;
  }
}
