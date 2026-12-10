/** Top bar: resources, population/workforce/power vitals, and time controls. */
import type { Game } from '../core/Game';
import { fmt, fmtRate, fmtTime, setHtml } from './format';

export const SPEEDS = [1, 2, 4, 8];

export class Hud {
  private readonly resEl = document.getElementById('resources')!;
  private readonly vitalsEl = document.getElementById('vitals')!;
  private readonly timeEl = document.getElementById('time')!;
  private readonly controlsEl: HTMLElement;
  private readonly clockEl: HTMLElement;

  constructor(private readonly game: Game) {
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
      if (btn.dataset.speed) {
        loop.speed = Number(btn.dataset.speed);
        loop.paused = false;
      }
    });
  }

  update(): void {
    const { state, config, loop } = this.game;
    const d = state.derived;

    setHtml(this.resEl, config.resources.map((r) => {
      const amt = state.resources[r.id] ?? 0;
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
        <span class="amt">👥 ${Math.floor(state.population)}<span class="muted">/${d.housing}</span></span>
        <span class="rate ${d.starving ? 'bad' : 'muted'}">${d.starving ? 'starving!' : 'population'}</span>
      </div>
      <div class="res" title="Employed / workforce (jobs demanded)">
        <span class="amt">👷 ${w.employed}<span class="muted">/${w.total}</span></span>
        <span class="rate ${jobsCls}">${w.demand} jobs</span>
      </div>
      <div class="res" title="Power supply / demand">
        <span class="amt">⚡ ${fmt(p.supply)}<span class="muted">/${fmt(p.demand)}</span></span>
        <span class="rate ${powerCls}">${p.satisfaction < 1 ? `brownout ${Math.round(p.satisfaction * 100)}%` : 'grid ok'}</span>
      </div>
      <div class="res" title="Current tech tier">
        <span class="amt">⌬ ${config.tiers[state.tier].name}</span>
        <span class="rate muted">tier ${state.tier + 1}/${config.tiers.length}</span>
      </div>`);

    setHtml(this.controlsEl, `
      <button data-action="pause" class="${loop.paused ? 'active' : ''}" title="Pause (Space)">${loop.paused ? '▶' : '⏸'}</button>
      ${SPEEDS.map((s, i) => `<button data-speed="${s}" class="${!loop.paused && loop.speed === s ? 'active' : ''}" title="Speed ${s}x (${i + 1})">${s}×</button>`).join('')}
      <button data-action="step" title="Advance one tick">⏭</button>`);
    this.clockEl.textContent = fmtTime(state.time);
  }
}
