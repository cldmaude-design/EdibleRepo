/**
 * The trade window. Opens when you click one of your Markets (or press T).
 * Pick a partner — a distant realm beyond the map edge, or a house you have a
 * trade agreement with — to see its prices, send one caravan now (a one-off
 * deal) or set up a standing route. Every action is a command.
 */
import type { Game } from '../core/Game';
import {
  caravanCapacity, caravansOf, cargoOf, GOODS, type Partner, partnerColor, partnerName, partnersOf,
  quote, REALM_DEFS, roundTrip, samePartner, tradeBlock, tradePosts,
} from '../realm/Trade';
import { escapeHtml, fmt, fmtRate, setHtml } from './format';

const SIDE_ARROW: Record<string, string> = { north: '↑ north', east: '→ east', south: '↓ south', west: '← west' };

export class TradePanel {
  private readonly el = document.getElementById('trade')!;
  private readonly body: HTMLElement;
  private partner: Partner = { kind: 'realm', id: 0 };
  private holding = false;
  private msg = '';
  isOpen = false;

  constructor(private readonly game: Game) {
    this.el.innerHTML = `<div class="realm-card trade-card panel">
      <div class="realm-head"><h1>Trade</h1><button data-close aria-label="Close">✕</button></div>
      <div class="trade-body-wrap"></div></div>`;
    this.body = this.el.querySelector('.trade-body-wrap')!;
    this.el.addEventListener('pointerdown', () => { this.holding = true; });
    window.addEventListener('pointerup', () => { setTimeout(() => { this.holding = false; }, 0); });
    this.el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === this.el || t.closest('[data-close]')) return this.close();
      const pick = t.closest<HTMLElement>('[data-pick]');
      if (pick) { const [kind, id] = pick.dataset.pick!.split(':'); this.partner = { kind: kind as Partner['kind'], id: Number(id) } as Partner; this.msg = ''; this.update(true); return; }
      const b = t.closest<HTMLElement>('[data-do]');
      if (!b) return;
      const d = b.dataset, g = this.game;
      let res: { ok: boolean; reason?: string } = { ok: true };
      switch (d.do) {
        case 'deal': res = g.dispatch({ type: 'tradeDeal', partner: this.partner, good: d.good!, dir: d.dir as 'sell' | 'buy', amount: Number(d.amount) }); break;
        case 'route': res = g.dispatch({ type: 'addTradeRoute', partner: this.partner, good: d.good!, dir: d.dir as 'sell' | 'buy', limit: Number(d.limit) }); break;
        case 'limit': res = g.dispatch({ type: 'editTradeRoute', id: Number(d.id), limit: Number(d.limit) }); break;
        case 'pause': res = g.dispatch({ type: 'editTradeRoute', id: Number(d.id), paused: d.paused === '1' }); break;
        case 'remove': res = g.dispatch({ type: 'editTradeRoute', id: Number(d.id), remove: true }); break;
        case 'agree': res = g.dispatch({ type: 'diplomacy', to: Number(d.to), action: 'trade' }); break;
      }
      this.msg = res.ok ? '' : (res as { reason: string }).reason;
      this.update(true);
    });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isOpen) this.close(); });
  }

  open() { this.isOpen = true; this.msg = ''; this.el.classList.remove('hidden'); this.update(true); }
  close() { this.isOpen = false; this.el.classList.add('hidden'); }
  toggle() { if (this.isOpen) this.close(); else this.open(); }

  update(force = false) {
    if (!this.isOpen || (this.holding && !force)) return;
    const { state } = this.game;
    // The picked partner may have fallen or vanished with a new game.
    if (!partnersOf(state, state.playerId).some((p) => samePartner(p, this.partner))) this.partner = { kind: 'realm', id: 0 };
    setHtml(this.body, this.summary() + `<div class="trade-body"><div class="partners">${this.partnerList()}</div><div class="partner-detail">${this.detail()}</div></div>` + this.routes() + this.road());
  }

  private summary(): string {
    const { state, config } = this.game, me = this.game.player;
    const cap = caravanCapacity(state, config, me.id), out = caravansOf(state, me.id).length;
    const posts = tradePosts(state, config, me.id).length;
    let html = `<div class="trade-sum"><span>🐂 Caravans on the road <b>${out}/${cap}</b></span><span>Each carries <b>${cargoOf(me)}</b></span>
      <span>Gold ${fmtRate(me.derived.rates.credits ?? 0)}</span><span class="muted">Sold so far ${fmt(me.stats.traded?.sold ?? 0)} gold</span></div>`;
    if (!posts) html += `<div class="trade-warn">You have no working Market. Build one (Trade in the build list) to send caravans — gold only comes from trade.</div>`;
    else if (!cap) html += `<div class="trade-warn">Your Markets have no workers, so no caravans can leave.</div>`;
    if (this.msg) html += `<div class="trade-warn bad">${escapeHtml(this.msg)}</div>`;
    return html;
  }

  private partnerList(): string {
    const { state, config } = this.game, me = this.game.player;
    return partnersOf(state, me.id).map((p) => {
      const on = samePartner(p, this.partner);
      const color = partnerColor(state, p);
      let sub: string;
      if (p.kind === 'realm') {
        const r = state.trade.realms[p.id];
        sub = `Distant realm · ${SIDE_ARROW[r.side]} · level ${Math.floor(r.level)}<div class="bar thin"><div style="width:${((r.level % 1) * 100).toFixed(0)}%;background:${color}"></div></div>`;
      } else {
        const block = tradeBlock(state, me.id, p);
        sub = `House · ${block ? `<span class="warn">${state.realm.stance[me.id][p.id] === 'war' ? 'at war' : 'no agreement'}</span>` : '<span class="good">trade agreement</span>'}`;
      }
      const trip = Math.round(roundTrip(state, config, me.id, p));
      return `<button class="partner ${on ? 'active' : ''}" data-pick="${p.kind}:${p.id}"><span class="dot" style="background:${color}"></span>
        <span><b>${escapeHtml(partnerName(state, p))}</b><span class="small muted">${sub}</span><span class="small muted">round trip ~${trip}s</span></span></button>`;
    }).join('');
  }

  private detail(): string {
    const { state, config } = this.game, me = this.game.player, p = this.partner;
    const name = escapeHtml(partnerName(state, p));
    let html = `<h2 style="color:${partnerColor(state, p)}">${name}</h2>`;
    if (p.kind === 'realm') {
      const r = state.trade.realms[p.id];
      html += `<div class="muted small">${escapeHtml(REALM_DEFS[r.def].blurb)} Beyond the ${r.side} edge of the map. It trades with the other distant realms too and grows richer (deeper markets, better prices) the more trade flows through it.</div>`;
    } else {
      const h = state.factions[p.id];
      html += `<div class="muted small">${escapeHtml(h.name)} pays from its own treasury, buys only what it is short of and sells only what it can spare. Prices follow its stores.</div>`;
      const block = tradeBlock(state, me.id, p);
      if (block) {
        html += `<div class="trade-warn">${escapeHtml(block)}.</div>`;
        if (state.realm.stance[me.id][p.id] !== 'war') html += `<div class="actions"><button data-do="agree" data-to="${p.id}">Propose a trade agreement</button></div>`;
        return html;
      }
    }
    const cargo = cargoOf(me);
    const half = Math.max(10, Math.round(cargo / 4));
    const price = (v: number) => (v ? `${v.toFixed(v < 10 ? 2 : 1)}` : '<span class="muted">—</span>');
    html += `<table class="trade-table"><thead><tr><th>Good</th><th>You have</th><th title="Gold per unit they pay you">They pay</th><th>Sell now</th><th title="Gold per unit they ask">They ask</th><th>Buy now</th><th>Standing route</th></tr></thead><tbody>`;
    for (const g of GOODS) {
      const res = config.resourceById.get(g)!;
      const pays = quote(state, p, g, 'sell', cargo), asks = quote(state, p, g, 'buy', cargo);
      const have = Math.floor(me.resources[g] ?? 0);
      const deal = (dir: 'sell' | 'buy', n: number, label: string) => `<button data-do="deal" data-good="${g}" data-dir="${dir}" data-amount="${n}">${label}</button>`;
      html += `<tr><td><span style="color:${res.color}">${res.icon}</span> ${escapeHtml(res.name)}</td><td>${fmt(have)}</td>
        <td>${price(pays)}</td><td>${pays ? deal('sell', half, String(half)) + deal('sell', cargo, `${cargo}`) : ''}</td>
        <td>${price(asks)}</td><td>${asks ? deal('buy', half, String(half)) + deal('buy', cargo, `${cargo}`) : ''}</td>
        <td>${pays ? `<button data-do="route" data-good="${g}" data-dir="sell" data-limit="100" title="Keep sending caravans while you have more than 100">+ Sell route</button>` : ''}
            ${asks ? `<button data-do="route" data-good="${g}" data-dir="buy" data-limit="200" title="Keep buying until you have 200">+ Buy route</button>` : ''}</td></tr>`;
    }
    html += `</tbody></table><div class="muted small">Prices are gold per unit for one full load (${cargo}). Selling a lot of one good to a realm lowers what it pays and buying raises what it asks; both recover in about a minute. Gold arrives when the caravan gets home.</div>`;
    return html;
  }

  private routes(): string {
    const { state, config } = this.game, me = this.game.player;
    const mine = state.trade.routes.filter((r) => r.owner === me.id);
    let html = `<h2>Standing routes</h2>`;
    if (!mine.length) return html + `<div class="muted small">None yet. A sell route keeps sending caravans while you have more than its limit in store; a buy route keeps buying until you reach its limit.</div>`;
    for (const r of mine) {
      const res = config.resourceById.get(r.good)!;
      const step = r.limit >= 500 ? 100 : 50;
      const verb = r.dir === 'sell' ? `Sell ${res.icon} ${escapeHtml(res.name)} to` : `Buy ${res.icon} ${escapeHtml(res.name)} from`;
      const cond = r.dir === 'sell' ? 'keep at least' : 'fill up to';
      const note = r.paused ? 'paused' : r.note || 'running';
      html += `<div class="army-row route-row"><span>${verb} <b style="color:${partnerColor(state, r.partner)}">${escapeHtml(partnerName(state, r.partner))}</b> · ${cond}
          <button class="mini" data-do="limit" data-id="${r.id}" data-limit="${Math.max(0, r.limit - step)}">−</button><b>${fmt(r.limit)}</b><button class="mini" data-do="limit" data-id="${r.id}" data-limit="${r.limit + step}">+</button>
          <span class="muted small">${escapeHtml(note)}</span></span>
        <span><button data-do="pause" data-id="${r.id}" data-paused="${r.paused ? 0 : 1}">${r.paused ? '▶ Resume' : '⏸ Pause'}</button><button class="danger" data-do="remove" data-id="${r.id}">✕</button></span></div>`;
    }
    return html;
  }

  private road(): string {
    const { state, config } = this.game, me = this.game.player;
    const mine = caravansOf(state, me.id);
    let html = `<h2>On the road</h2>`;
    if (!mine.length) html += `<div class="muted small">No caravans out.</div>`;
    for (const c of mine) {
      const res = config.resourceById.get(c.good)!;
      const who = `<b style="color:${partnerColor(state, c.partner)}">${escapeHtml(partnerName(state, c.partner))}</b>`;
      const what = c.phase === 'out'
        ? (c.dir === 'sell' ? `→ ${who} with ${fmt(c.amount)} ${res.icon} ${escapeHtml(res.name)}` : `→ ${who} with ${fmt(c.gold)} gold to buy ${res.icon} ${escapeHtml(res.name)}`)
        : `← home from ${who}: ${escapeHtml(c.result || 'returning')}`;
      html += `<div class="army-row"><span>🐂 ${what}</span><div class="bar thin"><div style="width:${(Math.min(1, c.t) * 100).toFixed(0)}%"></div></div></div>`;
    }
    const log = state.trade.log.filter((l) => l.owner === me.id).slice(-6).reverse();
    if (log.length) html += `<h2>Recent deals</h2><div class="chronicle">${log.map((l) => `<div><span class="muted">${Math.floor(l.t / 60)}:${String(Math.floor(l.t % 60)).padStart(2, '0')}</span> ${escapeHtml(l.text)}</div>`).join('')}</div>`;
    return html;
  }
}
