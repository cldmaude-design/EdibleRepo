/** Display formatting shared by HUD panels. */
import type { GameConfig } from '../config/ConfigRegistry';
import type { BuildingDef, ResourceAmounts } from '../config/schema';
import type { Stockpile } from '../core/Resources';

export function fmt(n: number): string {
  const a = Math.abs(n);
  if (a >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (a >= 100) return Math.floor(n).toString();
  if (a >= 10) return n.toFixed(0);
  return n.toFixed(1).replace(/\.0$/, '');
}

export function fmtRate(n: number): string {
  if (Math.abs(n) < 0.05) return '±0/s';
  return `${n > 0 ? '+' : ''}${fmt(n)}/s`;
}

export function fmtTime(seconds: number): string {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** "¤ 60  ▣ 40", with unaffordable entries in red when a stockpile is given. */
export function costHtml(config: GameConfig, cost: ResourceAmounts, stock?: Stockpile): string {
  const parts = Object.entries(cost).map(([id, amt]) => {
    const r = config.resourceById.get(id)!;
    const short = stock && (stock[id] ?? 0) < amt;
    return `<span class="${short ? 'bad' : ''}" title="${r.name}">${r.icon} ${fmt(amt)}</span>`;
  });
  return parts.length ? parts.join(' &nbsp;') : '<span class="muted">free</span>';
}

export function ratesHtml(config: GameConfig, rates: ResourceAmounts | undefined, factor = 1): string {
  if (!rates) return '';
  return Object.entries(rates)
    .map(([id, r]) => `${config.resourceById.get(id)!.icon} ${fmt(r * factor)}/s`)
    .join(' &nbsp;');
}

/** Key/value rows describing a building def (tooltip + inspector). */
export function defSummaryRows(config: GameConfig, def: BuildingDef): [string, string][] {
  const rows: [string, string][] = [];
  rows.push(['Size', `${def.footprint[0]}×${def.footprint[1]}`]);
  rows.push(['Build time', `${def.buildTime}s`]);
  if (def.workers) rows.push(['Jobs', `${def.workers}`]);
  if (def.housing) rows.push(['Housing', `${def.housing}`]);
  if (def.power) rows.push(['Water', def.power > 0 ? `<span class="good">+${def.power}</span>` : `<span class="warn">${def.power}</span>`]);
  if (def.produces) rows.push(['Produces', ratesHtml(config, def.produces)]);
  if (def.consumes) rows.push(['Consumes', ratesHtml(config, def.consumes)]);
  if (def.upkeep) rows.push(['Upkeep', ratesHtml(config, def.upkeep)]);
  if (def.storage) rows.push(['Storage', `+${def.storage}`]);
  if (def.caravans) rows.push(['Caravans', `${def.caravans}`]);
  if (def.requiresNode) rows.push(['Requires', config.nodeTypeById.get(def.requiresNode)!.name]);
  return rows;
}

export function kvHtml(rows: [string, string][]): string {
  return `<div class="kv">${rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div>`;
}

/** Sets innerHTML only when it changed, so buttons under the cursor aren't recreated every frame. */
export function setHtml(el: HTMLElement, html: string): void {
  if ((el as HTMLElement & { _html?: string })._html === html) return;
  (el as HTMLElement & { _html?: string })._html = html;
  el.innerHTML = html;
}
