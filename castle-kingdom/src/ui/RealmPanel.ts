/**
 * The Realm window: Houses (diplomacy), Army (troops, marches, bandits) and
 * Crowns (crowns, victory progress, chronicle). Every action is a command.
 */
import type { Game } from '../core/Game';
import { crest, dataUrl, portrait } from '../render/Heraldry';
import { alive, CROWN_INFO, crownScore, fortDefense, garrisonStrength, houseOf, strengthPer, troopCap } from '../realm/Realm';
import { CROWNS, PATHS } from '../realm/RealmState';
import { awayTroops, trainCost } from '../realm/War';
import { costHtml, escapeHtml, fmt, fmtTime, setHtml } from './format';

type Tab = 'houses' | 'army' | 'crowns';

export class RealmPanel {
  private readonly el = document.getElementById('realm')!;
  private readonly body: HTMLElement;
  private tab: Tab = 'houses';
  private holding = false;
  isOpen = false;

  constructor(private readonly game: Game) {
    this.el.innerHTML = `<div class="realm-card panel">
      <div class="realm-head"><h1>The Realm</h1><button data-close aria-label="Close">✕</button></div>
      <div class="seg tabs" role="tablist">
        <button data-tab="houses">Houses</button><button data-tab="army">Army</button><button data-tab="crowns">Crowns &amp; victory</button>
      </div>
      <div class="realm-body"></div></div>`;
    this.body = this.el.querySelector('.realm-body')!;
    this.el.addEventListener('pointerdown', () => { this.holding = true; });
    window.addEventListener('pointerup', () => { setTimeout(() => { this.holding = false; }, 0); });
    this.el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === this.el || t.closest('[data-close]')) return this.close();
      const tab = t.closest<HTMLElement>('[data-tab]');
      if (tab) { this.tab = tab.dataset.tab as Tab; this.update(true); return; }
      const b = t.closest<HTMLElement>('[data-do]');
      if (!b) return;
      const g = this.game, d = b.dataset, n = (k: string) => Number(d[k]);
      switch (d.do) {
        case 'diplo': g.dispatch({ type: 'diplomacy', to: n('to'), action: d.act! }); break;
        case 'respond': g.dispatch({ type: 'diplomacy', to: n('to'), action: 'respond', offerId: n('offer'), accept: d.accept === '1' }); break;
        case 'train': g.dispatch({ type: 'trainTroops', count: n('count') }); break;
        case 'march': g.dispatch({ type: 'march', target: n('to'), count: Math.floor(g.player.troops * n('share')) }); break;
        case 'camp': g.dispatch({ type: 'attackCamp', camp: n('camp'), count: Math.floor(g.player.troops * 0.8) }); break;
        case 'recall': g.dispatch({ type: 'recallArmies' }); break;
      }
      this.update(true);
    });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isOpen) this.close(); });
  }

  open(tab?: Tab) { if (tab) this.tab = tab; this.isOpen = true; this.el.classList.remove('hidden'); this.update(true); }
  close() { this.isOpen = false; this.el.classList.add('hidden'); }
  toggle(tab?: Tab) { if (this.isOpen && (!tab || tab === this.tab)) this.close(); else this.open(tab); }

  update(force = false) {
    if (!this.isOpen || (this.holding && !force)) return;
    this.el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.tab));
    setHtml(this.body, this.tab === 'houses' ? this.houses() : this.tab === 'army' ? this.army() : this.crowns());
  }

  // ---------------------------------------------------------------- houses
  private houses(): string {
    const { state, config } = this.game, r = state.realm, me = this.game.player;
    let html = '';
    const offers = r.offers.filter((o) => o.to === me.id);
    if (offers.length) {
      html += `<div class="offers"><h2>Offers for you</h2>`;
      for (const o of offers) {
        const f = state.factions[o.from];
        const what = o.kind === 'tribute' ? `demands ${o.amount ?? 150} gold in tribute` : o.kind === 'trade' ? 'offers a trade agreement' : o.kind === 'alliance' ? 'offers an alliance' : 'offers peace';
        html += `<div class="offer"><span><b style="color:${f.color}">${escapeHtml(f.name)}</b> ${what} <span class="muted">(${Math.ceil(o.expires - state.time)}s)</span></span>
          <span><button data-do="respond" data-to="${o.from}" data-offer="${o.id}" data-accept="1">${o.kind === 'tribute' ? 'Pay' : 'Accept'}</button>
          <button data-do="respond" data-to="${o.from}" data-offer="${o.id}" data-accept="0">${o.kind === 'tribute' ? 'Refuse' : 'Decline'}</button></span></div>`;
      }
      html += `</div>`;
    }
    for (const f of state.factions) {
      if (f.id === me.id) continue;
      const h = houseOf(config, f);
      const rel = Math.round(r.relations[f.id][me.id]);
      const st = r.stance[me.id][f.id];
      const dead = !alive(f);
      const memo = r.memories.filter((m) => m.b === f.id && m.a === me.id).slice(-2).reverse();
      const mood = rel >= 50 ? 'Friendly' : rel >= 10 ? 'Cordial' : rel > -10 ? 'Wary' : rel > -50 ? 'Hostile' : 'Hateful';
      html += `<div class="house ${dead ? 'fallen' : ''}">
        <img class="portrait" src="${dataUrl(portrait(h, 3))}" alt="" width="72" height="72">
        <div class="house-main">
          <div class="house-title"><img src="${dataUrl(crest(h, 2))}" alt="" width="32" height="36"><div><b style="color:${f.color}">${escapeHtml(f.name)}</b>
            <div class="muted small">“${escapeHtml(h.motto)}” · ${escapeHtml(h.trait)}</div></div></div>
          ${dead ? `<div class="bad">Conquered by ${escapeHtml(state.factions[f.conqueredBy ?? 0].name)}</div>` : `
          <div class="chips">
            <span class="chip ${st === 'war' ? 'war' : st === 'alliance' ? 'ally' : 'peace'}">${st === 'war' ? 'At war' : st === 'alliance' ? 'Allied' : 'At peace'}</span>
            ${r.trade[me.id][f.id] ? '<span class="chip ally">Trade agreement</span>' : ''}
            <span class="chip">${config.tiers[f.tier].name}</span><span class="chip">⚔ ${fmt(f.troops)}</span>
          </div>
          <div class="rel"><span>${mood}</span><div class="relbar"><div style="left:${50 + rel / 2}%"></div></div><span>${rel > 0 ? '+' : ''}${rel}</span></div>
          ${memo.map((m) => `<div class="muted small">They remember you ${escapeHtml(m.text)} (${m.delta > 0 ? '+' : ''}${Math.round(m.delta)})</div>`).join('')}
          <div class="actions">
            <button data-do="diplo" data-to="${f.id}" data-act="gift">Gift 100 gold</button>
            ${r.trade[me.id][f.id] ? `<button data-do="diplo" data-to="${f.id}" data-act="cancelTrade">End trade agreement</button>` : st !== 'war' ? `<button data-do="diplo" data-to="${f.id}" data-act="trade" title="Lets your caravans trade with each other">Propose trade agreement</button>` : ''}
            ${st === 'peace' ? `<button data-do="diplo" data-to="${f.id}" data-act="alliance">Propose alliance</button>` : ''}
            ${st === 'war' ? `<button data-do="diplo" data-to="${f.id}" data-act="peace">Sue for peace</button>` : `<button class="danger" data-do="diplo" data-to="${f.id}" data-act="war">Declare war</button>`}
          </div>`}
        </div></div>`;
    }
    return html;
  }

  // ------------------------------------------------------------------ army
  private army(): string {
    const { state, config } = this.game, r = state.realm, me = this.game.player;
    const cap = troopCap(state, config, me), away = awayTroops(state, me.id);
    const per = strengthPer(me);
    let html = `<div class="kv">
      <span>Troops at home</span><span>${fmt(me.troops)} / ${cap - Math.round(away)}</span>
      <span>Away on campaign</span><span>${fmt(away)}</span>
      <span>Strength per soldier</span><span>${per.toFixed(2)}</span>
      <span>Garrison strength</span><span>${fmt(garrisonStrength(state, me))}</span>
      <span>Castle &amp; walls defense</span><span>${fmt(fortDefense(state, config, me))}</span></div>
      <div class="actions"><button data-do="train" data-count="5">Train 5 soldiers</button><button data-do="train" data-count="10">Train 10</button></div>
      <div class="cost-list small">5 soldiers: ${costHtml(config, trainCost(me, 5), me.resources)} · soldiers eat food and draw pay</div>
      <div class="muted small">You need a Barracks (or War Camp / Great Keep). Each soldier is one of your people.</div>`;
    const mine = r.armies.filter((a) => a.owner === me.id);
    if (mine.length) {
      html += `<h2>Your armies</h2>`;
      for (const a of mine) {
        const where = a.target.kind === 'castle' ? `${a.phase === 'siege' ? 'Besieging' : 'Marching on'} ${escapeHtml(state.factions[a.target.faction].name)}` : a.target.kind === 'camp' ? 'Hunting bandits' : 'Returning home';
        html += `<div class="army-row"><span>⚔ ${Math.ceil(a.size)} · ${where}</span>${a.phase === 'siege' ? `<div class="bar thin"><div style="width:${(a.siege * 100).toFixed(0)}%"></div></div>` : ''}</div>`;
      }
      html += `<div class="actions"><button data-do="recall">Recall all armies</button></div>`;
    }
    const enemies = state.factions.filter((f) => f.id !== me.id && alive(f) && r.stance[me.id][f.id] === 'war');
    html += `<h2>March on</h2>`;
    if (!enemies.length) html += `<div class="muted small">You are at war with no one. Declare war from the Houses tab.</div>`;
    for (const f of enemies) {
      const def = garrisonStrength(state, f) + fortDefense(state, config, f);
      html += `<div class="army-row"><span><b style="color:${f.color}">${escapeHtml(f.name)}</b> · defense ~${fmt(def)} vs your ${fmt(me.troops * per)}</span>
        <span><button data-do="march" data-to="${f.id}" data-share="0.5">Send half</button><button data-do="march" data-to="${f.id}" data-share="1">Send all</button></span></div>`;
    }
    html += `<h2>Bandit camps</h2>`;
    if (!r.camps.length) html += `<div class="muted small">No camps in the wilds right now.</div>`;
    for (const c of r.camps) {
      const d = Math.round(Math.hypot(c.x - me.core.x, c.y - me.core.y));
      html += `<div class="army-row"><span>⛺ Strength ${fmt(c.strength)} · ${d} tiles away · next raid ${fmtTime(Math.max(0, c.nextRaid - state.time))}</span>
        <button data-do="camp" data-camp="${c.id}">Attack (+150 gold)</button></div>`;
    }
    return html;
  }

  // ---------------------------------------------------------------- crowns
  private crowns(): string {
    const { state, config } = this.game, r = state.realm, me = this.game.player;
    let html = `<h2>Crowns</h2><div class="muted small">Whoever leads earns the crown and its bonus. Hold all three at once for 5 minutes to win.</div>`;
    for (const c of CROWNS) {
      const info = CROWN_INFO[c], holder = r.crowns[c] >= 0 ? state.factions[r.crowns[c]] : null;
      const rows = state.factions.filter(alive).map((f) => ({ f, s: crownScore(state, f, c) })).sort((a, b) => b.s - a.s);
      html += `<div class="crown"><div><b>${info.icon} ${info.name}</b> <span class="muted small">${escapeHtml(info.text)}</span></div>
        <div>Held by ${holder ? `<b style="color:${holder.color}">${escapeHtml(holder.name)}</b>` : '<span class="muted">no one yet</span>'} <span class="muted small">(needs ${fmt(info.threshold)})</span></div>
        <div class="scores">${rows.map(({ f, s }) => `<span style="color:${f.color}">${escapeHtml(f.name.replace('House ', ''))} ${fmt(s)}</span>`).join(' · ')}</div></div>`;
    }
    const tc = r.tripleCrown;
    html += `<h2>Victory</h2><div class="kv">
      <span>👑 Crown victory</span><span>${tc.faction >= 0 ? `${escapeHtml(state.factions[tc.faction].name)} ${fmtTime(tc.time)} / 5:00` : 'no one holds all three'}</span>
      <span>🏰 Conquest</span><span>${state.factions.filter((f) => f.id !== me.id && alive(f)).length} rival castles stand</span>
      <span>🌟 Golden Age</span><span>${me.tier >= config.tiers.length - 1 ? `${PATHS.filter((p) => me.legacy.progress[p] >= 2).length}/4 paths · ${fmtTime(Math.min(600, state.time - me.ageStart))} / 10:00 as a Kingdom` : 'become a Kingdom, complete all 4 legacy paths and reign 10 minutes'}</span></div>`;
    html += `<h2>Chronicle</h2><div class="chronicle">${r.chronicle.slice(-12).reverse().map((c) => `<div><span class="muted">${fmtTime(c.t)}</span> ${escapeHtml(c.text)}</div>`).join('') || '<div class="muted">Nothing yet.</div>'}</div>`;
    return html;
  }
}
