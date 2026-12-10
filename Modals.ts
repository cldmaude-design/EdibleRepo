/**
 * Blocking choices that pause the game: answer a crisis, spend legacy points,
 * and the victory/defeat screen with the realm's chronicle.
 */
import type { Game } from '../core/Game';
import { LEGACIES } from '../realm/Realm';
import { crest, dataUrl } from '../render/Heraldry';
import { escapeHtml, fmtTime } from './format';

type Kind = 'crisis' | 'legacy' | 'end' | null;

export class Modals {
  private readonly el = document.getElementById('modal')!;
  kind: Kind = null;
  private shownEnd = false;
  private legacyDismissed = false;

  constructor(private readonly game: Game, private readonly onNewGame: () => void) {
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-m]');
      if (!b) return;
      const g = this.game;
      if (b.dataset.m === 'crisis') {
        const res = g.dispatch({ type: 'crisisChoice', option: b.dataset.opt! });
        if (!res.ok) { const msg = this.el.querySelector('.modal-msg'); if (msg) msg.textContent = res.reason; return; }
      }
      if (b.dataset.m === 'legacy') g.dispatch({ type: 'chooseLegacy', id: b.dataset.id! });
      if (b.dataset.m === 'later') { this.legacyDismissed = true; this.hide(); }
      if (b.dataset.m === 'keep') this.hide();
      if (b.dataset.m === 'new') { this.hide(); this.onNewGame(); }
      this.kind = null;
      this.update();
    });
  }

  /** Re-open the legacy picker on demand (from the Age panel). */
  openLegacy() { this.legacyDismissed = false; this.kind = null; this.update(); }

  reset() { this.shownEnd = false; this.legacyDismissed = false; this.hide(); }

  private hide() { this.kind = null; this.el.classList.add('hidden'); }

  /** Shows whatever needs the player's answer; returns true while a modal is open. */
  update(): boolean {
    const { state, config } = this.game, r = state.realm, me = this.game.player;
    let want: Kind = null;
    if (r.winner && !this.shownEnd) want = 'end';
    else if (r.crisis && r.crisis.pendingFor.includes(me.id)) want = 'crisis';
    else if (me.legacy.points > 0 && !this.legacyDismissed && (r.pendingLegacy || this.kind === 'legacy')) want = 'legacy';
    if (!want) { if (!this.el.classList.contains('hidden') && this.kind !== 'end') this.hide(); return this.kind === 'end'; }
    if (want === this.kind) return true;
    this.kind = want;
    let html = '';
    if (want === 'crisis') {
      const c = r.crisis!;
      html = `<h1>${escapeHtml(c.title)}</h1><p>${escapeHtml(c.text)}</p>
        <p class="muted small">Every house faces this. Decide within ${Math.max(0, Math.ceil(c.until - state.time))} seconds of game time or the last choice is made for you.</p>
        <div class="modal-msg bad"></div>
        <div class="choices">${c.options.map((o) => `<button data-m="crisis" data-opt="${o.id}"><b>${escapeHtml(o.label)}</b><span>${escapeHtml(o.detail)}</span></button>`).join('')}</div>`;
    } else if (want === 'legacy') {
      html = `<h1>Your legacy</h1><p>You have <b>${me.legacy.points}</b> legacy point${me.legacy.points > 1 ? 's' : ''} from your milestones. Each buys a bonus that lasts all game.</p>
        <div class="choices grid">${LEGACIES.filter((l) => !me.legacy.chosen.includes(l.id)).map((l) => `<button data-m="legacy" data-id="${l.id}"><b>${escapeHtml(l.name)}</b><span>${escapeHtml(l.text)}</span></button>`).join('')}</div>
        <div class="actions"><button data-m="later">Decide later</button></div>`;
    } else {
      this.shownEnd = true;
      const w = r.winner!;
      const won = w.faction === me.id;
      const f = state.factions[w.faction];
      const h = f ? config.factions.find((x) => x.id === f.house) : null;
      html = `${h ? `<img class="end-crest" src="${dataUrl(crest(h, 5))}" alt="" width="80" height="90">` : ''}
        <h1>${won ? 'Victory!' : w.kind === 'defeat' ? 'Your castle has fallen' : `${escapeHtml(f?.name ?? '')} wins`}</h1>
        <p>${escapeHtml(w.text)}</p><p class="muted">Time played: ${fmtTime(state.time)}</p>
        <h2>The chronicle</h2><div class="chronicle">${r.chronicle.slice(-14).map((c) => `<div><span class="muted">${fmtTime(c.t)}</span> ${escapeHtml(c.text)}</div>`).join('')}</div>
        <div class="actions"><button data-m="keep">Keep playing</button><button class="primary" data-m="new">New game</button></div>`;
    }
    this.el.innerHTML = `<div class="modal-card panel">${html}</div>`;
    this.el.classList.remove('hidden');
    return true;
  }
}
