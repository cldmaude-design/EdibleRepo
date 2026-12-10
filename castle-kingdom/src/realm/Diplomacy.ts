/**
 * Relations between houses: trade routes, gifts, alliances, war and peace,
 * grudges that fade, and AI houses that make (and answer) offers.
 */
import { buildingsOf, type GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { alive, garrisonStrength, houseOf, militaryScore } from './Realm';
import { CROWNS, type Offer, roll } from './RealmState';
import { territoryRadius } from '../world/Placement';

export function chronicle(state: GameState, faction: number, text: string) {
  state.realm.chronicle.push({ t: state.time, text, faction });
  if (state.realm.chronicle.length > 80) state.realm.chronicle.shift();
}

const clampRel = (v: number) => Math.max(-100, Math.min(100, v));

/** Change how b feels about a (and a little the other way), with a remembered reason. */
export function remember(state: GameState, a: number, b: number, delta: number, text: string) {
  const r = state.realm;
  r.relations[b][a] = clampRel(r.relations[b][a] + delta);
  r.relations[a][b] = clampRel(r.relations[a][b] + delta * 0.5);
  r.memories.push({ a, b, text, t: state.time, delta });
  if (r.memories.length > 60) r.memories.shift();
}

export function setStance(state: GameState, a: number, b: number, s: 'peace' | 'war' | 'alliance') {
  state.realm.stance[a][b] = state.realm.stance[b][a] = s;
  if (s === 'war') { state.realm.trade[a][b] = state.realm.trade[b][a] = false; state.realm.warSince[a][b] = state.realm.warSince[b][a] = state.time; }
}

const hasMarket = (state: GameState, f: number) =>
  buildingsOf(state, f).some((b) => b.phase === 'active' && (b.defId === 'commerceHub' || b.defId === 'countingHouse' || b.defId === 'royalExchange'));

/** Would `to` accept this from `from`? Returns a reason when not. */
export function willAccept(state: GameState, ctx: SimContext, from: number, to: number, kind: Offer['kind']): string | null {
  const r = state.realm, rel = r.relations[to][from];
  const name = state.factions[to].name;
  if (kind === 'trade') {
    if (r.stance[from][to] === 'war') return 'You are at war';
    if (!hasMarket(state, from) || !hasMarket(state, to)) return 'Both houses need a market';
    if (rel < -10) return `${name} doesn't trust you enough (needs −10)`;
    return null;
  }
  if (kind === 'alliance') {
    if (r.stance[from][to] === 'war') return 'Make peace first';
    if (rel < 30) return `${name} isn't friendly enough (needs 30)`;
    return null;
  }
  if (kind === 'peace') {
    if (r.stance[from][to] !== 'war') return 'You are not at war';
    const theirs = militaryScore(state, state.factions[to]), mine = militaryScore(state, state.factions[from]);
    const weary = state.time - state.realm.warSince[from][to] > 180;
    const losing = theirs < mine * 0.8;
    if (!weary && !losing) return `${name} wants this war to run its course (${Math.ceil(180 - (state.time - state.realm.warSince[from][to]))}s)`;
    if (rel < -70 && theirs > mine * 1.2) return `${name} smells victory and refuses`;
    return null;
  }
  void ctx;
  return null;
}

export function diplomacyAction(state: GameState, ctx: SimContext, from: number, to: number, action: string, offerId?: number, accept?: boolean): string | null {
  const r = state.realm, me = state.factions[from], them = state.factions[to];
  if (action === 'respond') {
    const o = r.offers.find((x) => x.id === offerId && x.to === from);
    if (!o) return 'That offer has expired';
    r.offers = r.offers.filter((x) => x !== o);
    if (!accept) { remember(state, from, o.from, -6, `refused our ${o.kind} offer`); return null; }
    return applyOffer(state, ctx, o);
  }
  if (!them || to === from || !alive(them)) return 'No such house';
  switch (action) {
    case 'gift': {
      if ((me.resources.credits ?? 0) < 100) return 'Not enough gold (100)';
      me.resources.credits -= 100; them.resources.credits = (them.resources.credits ?? 0) + 100;
      remember(state, from, to, 12, 'sent us a gift of gold');
      return null;
    }
    case 'trade': case 'alliance': case 'peace': {
      const why = willAccept(state, ctx, from, to, action);
      if (why) { remember(state, from, to, -2, `pressed an unwelcome ${action} offer`); return why; }
      return applyOffer(state, ctx, { id: 0, from, to, kind: action, expires: 0 });
    }
    case 'cancelTrade':
      r.trade[from][to] = r.trade[to][from] = false;
      remember(state, from, to, -10, 'cancelled our trade route');
      return null;
    case 'war': {
      if (r.stance[from][to] === 'war') return 'Already at war';
      if (state.time < r.truce[from][to]) return `Truce holds for ${Math.ceil(r.truce[from][to] - state.time)}s more`;
      setStance(state, from, to, 'war');
      remember(state, from, to, -45, 'declared war on us');
      for (const o of state.factions) {
        if (o.id !== from && o.id !== to && alive(o) && r.stance[o.id][to] === 'alliance') {
          setStance(state, from, o.id, 'war');
          remember(state, from, o.id, -30, 'attacked our ally');
        }
      }
      chronicle(state, from, `${me.name} declared war on ${them.name}.`);
      ctx.events.emit('notice', { factionId: to, level: 'warn', message: `${me.name} has declared war on you!` });
      ctx.events.emit('notice', { factionId: from, level: 'warn', message: `War with ${them.name}` });
      return null;
    }
  }
  return 'Unknown action';
}

function applyOffer(state: GameState, ctx: SimContext, o: Offer): string | null {
  const r = state.realm, a = state.factions[o.from], b = state.factions[o.to];
  if (o.kind === 'trade') {
    if (!hasMarket(state, o.from) || !hasMarket(state, o.to)) return 'Both houses need a market';
    r.trade[o.from][o.to] = r.trade[o.to][o.from] = true;
    remember(state, o.from, o.to, 8, 'opened a trade route with us');
    chronicle(state, o.from, `${a.name} and ${b.name} opened a trade route.`);
  } else if (o.kind === 'alliance') {
    setStance(state, o.from, o.to, 'alliance');
    remember(state, o.from, o.to, 15, 'swore an alliance with us');
    chronicle(state, o.from, `${a.name} and ${b.name} swore an alliance.`);
  } else if (o.kind === 'peace') {
    setStance(state, o.from, o.to, 'peace');
    r.truce[o.from][o.to] = r.truce[o.to][o.from] = state.time + 120;
    r.armies = r.armies.map((x) => ((x.owner === o.from && x.target.kind === 'castle' && x.target.faction === o.to) || (x.owner === o.to && x.target.kind === 'castle' && x.target.faction === o.from)) ? { ...x, phase: 'return', target: { kind: 'home' } } : x);
    remember(state, o.from, o.to, 10, 'made peace with us');
    chronicle(state, o.from, `${a.name} and ${b.name} made peace.`);
  } else if (o.kind === 'tribute') {
    const amt = o.amount ?? 150;
    if ((b.resources.credits ?? 0) < amt) return 'Not enough gold';
    b.resources.credits -= amt; a.resources.credits = (a.resources.credits ?? 0) + amt;
    remember(state, o.to, o.from, 10, 'paid us tribute');
  }
  ctx.events.emit('notice', { factionId: o.to, level: 'info', message: `${o.kind[0].toUpperCase() + o.kind.slice(1)} agreed with ${a.name}` });
  return null;
}

/** Per-tick: trade income, slow drift of feelings, border friction, AI offers. */
export function diplomacyTick(state: GameState, ctx: SimContext, dt: number) {
  const r = state.realm, n = state.factions.length;
  r.offers = r.offers.filter((o) => o.expires > state.time);
  for (let a = 0; a < n; a++) {
    const fa = state.factions[a];
    if (!alive(fa)) continue;
    for (let b = 0; b < n; b++) {
      if (a === b || !alive(state.factions[b])) continue;
      if (r.trade[a][b]) {
        fa.resources.credits = (fa.resources.credits ?? 0) + 1.2 * (1 + fa.mods.trade) * dt;
        fa.stats.earned.credits = (fa.stats.earned.credits ?? 0) + 1.2 * dt;
        r.relations[a][b] = clampRel(r.relations[a][b] + 0.04 * dt);
      }
      // Feelings drift back toward the house's temper; war keeps them sour.
      const fb = state.factions[b];
      const reach = territoryRadius(fa, ctx.config) + territoryRadius(fb, ctx.config) + 3;
      const border = Math.hypot(fa.core.x - fb.core.x, fa.core.y - fb.core.y) < reach ? -15 : 0;
      const envy = CROWNS.filter((c) => r.crowns[c] === b).length * -8;
      const base = houseOf(ctx.config, fa).temper + border + envy + (r.trade[a][b] ? 20 : 0) + (sharedEnemy(state, a, b) ? 25 : 0) + (r.stance[a][b] === 'alliance' ? 40 : r.stance[a][b] === 'war' ? -50 : 0);
      r.relations[a][b] = clampRel(r.relations[a][b] + (base - r.relations[a][b]) * 0.004 * dt);
    }
  }
  // AI houses think about diplomacy every so often.
  for (const f of state.factions) {
    if (f.controller !== 'ai' || state.time < r.diploNext[f.id]) continue;
    r.diploNext[f.id] = state.time + 40 + roll(state.map.seed, state.tick, f.id * 13) * 30;
    aiDiplomacy(state, ctx, f.id);
  }
}

/** Both houses hate the same third house. */
function sharedEnemy(state: GameState, a: number, b: number) {
  return state.factions.some((x) => x.id !== a && x.id !== b && alive(x) && state.realm.relations[a][x.id] < -30 && state.realm.relations[b][x.id] < -30);
}

function offer(state: GameState, from: number, to: number, kind: Offer['kind'], amount?: number) {
  const r = state.realm;
  if (r.offers.some((o) => o.from === from && o.to === to && o.kind === kind)) return;
  r.offers.push({ id: r.nextOfferId++, from, to, kind, expires: state.time + 45, amount });
}

function aiDiplomacy(state: GameState, ctx: SimContext, me: number) {
  const r = state.realm, f = state.factions[me];
  const myPower = militaryScore(state, f) + garrisonStrength(state, f);
  for (const o of state.factions) {
    if (o.id === me || !alive(o)) continue;
    const rel = r.relations[me][o.id], st = r.stance[me][o.id];
    const theirPower = militaryScore(state, o) + garrisonStrength(state, o);
    const toPlayer = o.controller === 'player';
    const send = (kind: Offer['kind'], amount?: number) => {
      if (toPlayer) { offer(state, me, o.id, kind, amount); ctx.events.emit('notice', { factionId: o.id, level: 'info', message: `${f.name} sends an offer: ${kind}. See Houses.` }); }
      else if (kind === 'tribute' ? (o.resources.credits ?? 0) > (amount ?? 150) * 2 && theirPower < myPower : !willAccept(state, ctx, me, o.id, kind)) applyOffer(state, ctx, { id: 0, from: me, to: o.id, kind, expires: 0, amount });
    };
    if (st === 'war') {
      if (myPower < theirPower * 0.7 || rel > -30) send('peace');
      continue;
    }
    if (!r.trade[me][o.id] && rel > 10 && hasMarket(state, me) && hasMarket(state, o.id)) { send('trade'); continue; }
    if (st === 'peace' && rel > 32) { send('alliance'); continue; }
    if (st === 'peace' && myPower > theirPower * 1.6 && rel < 0 && roll(state.map.seed, state.tick, me * 31 + o.id) < 0.5) { send('tribute', 150); continue; }
    const warlike = houseOf(ctx.config, f).temper < 0;
    const busy = state.factions.some((x) => x.id !== me && alive(x) && r.stance[me][x.id] === 'war');
    const hostile = !busy && rel < (warlike ? -5 : -25) && myPower > theirPower * 1.3 && state.time > (warlike ? 540 : 720) && state.time >= r.truce[me][o.id];
    if (hostile && roll(state.map.seed, state.tick, me * 17 + o.id) < 0.5) { diplomacyAction(state, ctx, me, o.id, 'war'); return; }
  }
}
