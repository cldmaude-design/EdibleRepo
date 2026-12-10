/**
 * Trade: the only way to earn gold.
 *
 * Markets send caravans. A caravan selling goods carries them to a partner and
 * brings gold back; a caravan buying carries gold out and brings goods back.
 * Partners are:
 *  - distant realms (1-3 per game) beyond a map edge: they only exist as
 *    trading partners, never run dry, trade among themselves and grow
 *    steadily as more trade flows through them;
 *  - other houses you have a trade agreement with (Realm window): they pay
 *    from their own treasury and sell only what they can spare.
 *
 * Prices move: flooding a realm with one good lowers what it pays and buying
 * a lot of one good raises what it asks; both recover over about a minute.
 * State lives in GameState.trade (plain data); everything here is pure logic.
 */
import { getBuildingDef } from '../config/ConfigRegistry';
import type { GameConfig } from '../config/ConfigRegistry';
import { type Building, buildingsOf, type FactionState, type GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { alive } from './Realm';
import { roll } from './RealmState';

export const GOODS = ['food', 'materials', 'alloys', 'rareEarths'] as const;
export type Good = (typeof GOODS)[number];
export const isGood = (g: string): g is Good => (GOODS as readonly string[]).includes(g);

/** Gold per unit before any realm's taste, glut or shortage. */
export const BASE_PRICE: Record<Good, number> = { food: 2, materials: 2.5, alloys: 9, rareEarths: 14 };
/** Units one caravan carries (Caravans legacy and Goldhaven raise it via mods.trade). */
export const CARGO = 80;
/** Caravan speed in tiles per second; one leg is clamped to LEG_TIME seconds. */
const SPEED = 5;
const LEG_TIME: [number, number] = [5, 30];
/** A realm sells for this much more than it buys. */
const MARKUP = 1.3;
/** Glut and shortage fade with this time constant (seconds). */
const MEMORY = 60;
/** Units of one good a level-1 realm absorbs before its price halves. */
const DEPTH = 300;
/** Trade volume (gold) for each step of realm growth: level = 1 + sqrt(volume / GROWTH). */
const GROWTH = 6000;
/** Gold-equivalent volume two level-1 realms trade with each other per second. */
const INTER_REALM = 0.5;
/** Houses sell to other houses only above this share of their storage, and buy only below HOUSE_WANT of it. */
const HOUSE_KEEP = 0.3;
const HOUSE_WANT = 0.35;
/** A house keeps this much gold, and spends at most HOUSE_SPEND of the rest on one caravan's goods. */
const HOUSE_GOLD_KEEP = 300;
const HOUSE_SPEND = 0.3;

export type Side = 'north' | 'east' | 'south' | 'west';

interface RealmDef {
  name: string;
  color: string;
  blurb: string;
  /** Price multiplier for goods the realm buys (missing = won't buy). */
  buys: Partial<Record<Good, number>>;
  /** Price multiplier for goods the realm sells (missing = won't sell). */
  sells: Partial<Record<Good, number>>;
}

export const REALM_DEFS: RealmDef[] = [
  {
    name: 'The Saffron League', color: '#e2a336',
    blurb: 'Merchant cities of the warm south seas, always building harbours.',
    buys: { materials: 1.25, food: 1.0, rareEarths: 1.15 }, sells: { alloys: 1.1, food: 1.15, materials: 1.25 },
  },
  {
    name: 'Hollowfjord', color: '#7aa7cf',
    blurb: 'Miners of the cold north: rich in iron and silver, short of grain.',
    buys: { food: 1.4, materials: 0.85 }, sells: { alloys: 0.9, rareEarths: 1.0, materials: 1.1 },
  },
  {
    name: 'The Myrrhan Isles', color: '#b77ad6',
    blurb: 'Island traders who land more fish than they can eat and pay well for metal.',
    buys: { alloys: 1.35, rareEarths: 1.1, materials: 1.0 }, sells: { food: 0.85, rareEarths: 1.2, materials: 1.3 },
  },
];

export interface DistantRealm {
  id: number;
  /** Index into REALM_DEFS. */
  def: number;
  name: string;
  color: string;
  /** Map edge its caravans come and go through. */
  side: Side;
  /** Grows with volume; deepens its markets and improves its prices. */
  level: number;
  /** Gold value of all trade it has taken part in. */
  volume: number;
  /** Units recently sold to it, per good (lowers what it pays). */
  glut: Record<string, number>;
  /** Units recently bought from it, per good (raises what it asks). */
  short: Record<string, number>;
}

export type Partner = { kind: 'realm'; id: number } | { kind: 'house'; id: number };
export type TradeDir = 'sell' | 'buy';

export interface TradeRoute {
  id: number;
  owner: number;
  partner: Partner;
  good: Good;
  dir: TradeDir;
  /** sell: keep at least this much at home. buy: fill up to this much. */
  limit: number;
  paused: boolean;
  /** Game time of the last dispatch attempt. */
  last: number;
  /** Why the last attempt didn't send a caravan ('' when it did). */
  note: string;
}

export interface Caravan {
  id: number;
  owner: number;
  partner: Partner;
  good: Good;
  dir: TradeDir;
  /** Goods aboard: what is being sold (out) or what was bought (back). */
  amount: number;
  /** Units wanted (buy). */
  want: number;
  /** Gold aboard: the purse (buy, out) or the proceeds (back). */
  gold: number;
  routeId: number | null;
  phase: 'out' | 'back';
  /** 0..1 progress along the current leg. */
  t: number;
  /** Seconds per leg. */
  leg: number;
  /** Tile coordinates: the market door and the destination. */
  from: { x: number; y: number };
  to: { x: number; y: number };
  /** Short result for the UI once settled, e.g. "sold 50 for 140". */
  result: string;
}

export interface Deal { t: number; owner: number; text: string }

export interface TradeState {
  realms: DistantRealm[];
  routes: TradeRoute[];
  caravans: Caravan[];
  nextId: number;
  /** Recent settled deals (newest last), for the trade window. */
  log: Deal[];
}

// ------------------------------------------------------------------ setup

export function createTrade(count: number, seed: number): TradeState {
  const order = REALM_DEFS.map((_, i) => i).sort((a, b) => roll(seed, 11, a) - roll(seed, 11, b));
  const sides = (['north', 'east', 'south', 'west'] as Side[]).sort((a, b) => roll(seed, 13, a.length * 7 + a.charCodeAt(0)) - roll(seed, 13, b.length * 7 + b.charCodeAt(0)));
  const realms = order.slice(0, Math.max(1, Math.min(REALM_DEFS.length, count))).map((def, id): DistantRealm => ({
    id, def, name: REALM_DEFS[def].name, color: REALM_DEFS[def].color, side: sides[id], level: 1, volume: 0, glut: {}, short: {},
  }));
  return { realms, routes: [], caravans: [], nextId: 1, log: [] };
}

// ----------------------------------------------------------------- prices

const depth = (r: DistantRealm) => DEPTH * r.level;
const levelBonus = (r: DistantRealm) => 1 + 0.03 * (r.level - 1);

/** Gold per unit a realm pays for `extra` more units on top of its current glut. */
export function realmPays(r: DistantRealm, g: Good, extra = 0): number {
  const m = REALM_DEFS[r.def].buys[g];
  if (!m) return 0;
  return (BASE_PRICE[g] * m * levelBonus(r)) / (1 + ((r.glut[g] ?? 0) + extra / 2) / depth(r));
}

/** Gold per unit a realm asks. */
export function realmAsks(r: DistantRealm, g: Good, extra = 0): number {
  const m = REALM_DEFS[r.def].sells[g];
  if (!m) return 0;
  return (BASE_PRICE[g] * m * MARKUP * (1 + ((r.short[g] ?? 0) + extra / 2) / depth(r))) / levelBonus(r);
}

/** How much a house wants a good: 1.4 when its stores are empty, 0.5 when full. */
function houseNeed(h: FactionState, g: Good): number {
  const frac = (h.resources[g] ?? 0) / Math.max(1, h.derived.storageCap);
  return Math.max(0.5, Math.min(1.4, 1.4 - frac * 1.1));
}
export const housePays = (h: FactionState, g: Good) => BASE_PRICE[g] * houseNeed(h, g);
export const houseAsks = (h: FactionState, g: Good) => BASE_PRICE[g] * houseNeed(h, g) * 1.15;
/** Units a house can spare / has room for / can pay for. */
export const houseSurplus = (h: FactionState, g: Good) => Math.max(0, Math.floor((h.resources[g] ?? 0) - h.derived.storageCap * HOUSE_KEEP));
const houseRoom = (h: FactionState, g: Good) => Math.max(0, Math.floor(h.derived.storageCap * HOUSE_WANT - (h.resources[g] ?? 0)));

const exporting = (state: GameState, fid: number, g: Good) => state.trade.routes.some((r) => r.owner === fid && r.good === g && r.dir === 'sell' && !r.paused);

/** Price per unit for `owner` selling to / buying from `p` right now (0 = not traded). */
export function quote(state: GameState, p: Partner, g: Good, dir: TradeDir, amount = 0): number {
  if (p.kind === 'realm') {
    const r = state.trade.realms[p.id];
    if (!r) return 0;
    return dir === 'sell' ? realmPays(r, g, amount) : realmAsks(r, g, amount);
  }
  const h = state.factions[p.id];
  if (!h || !alive(h)) return 0;
  // A house buys only goods it is short of and not exporting itself (no reselling loops).
  if (dir === 'sell') return houseRoom(h, g) > 0 && (h.resources.credits ?? 0) > HOUSE_GOLD_KEEP + 50 && !exporting(state, h.id, g) ? housePays(h, g) : 0;
  return houseSurplus(h, g) > 0 ? houseAsks(h, g) : 0;
}

// --------------------------------------------------------------- partners

export const samePartner = (a: Partner, b: Partner) => a.kind === b.kind && a.id === b.id;

export function partnerName(state: GameState, p: Partner): string {
  return p.kind === 'realm' ? state.trade.realms[p.id]?.name ?? '?' : state.factions[p.id]?.name ?? '?';
}

export function partnerColor(state: GameState, p: Partner): string {
  return p.kind === 'realm' ? state.trade.realms[p.id]?.color ?? '#999' : state.factions[p.id]?.color ?? '#999';
}

/** Every partner `fid` could trade with, realms first. */
export function partnersOf(state: GameState, fid: number): Partner[] {
  const out: Partner[] = state.trade.realms.map((r) => ({ kind: 'realm', id: r.id }));
  for (const f of state.factions) if (f.id !== fid && alive(f)) out.push({ kind: 'house', id: f.id });
  return out;
}

/** Null when `fid` may trade with `p`, else why not. */
export function tradeBlock(state: GameState, fid: number, p: Partner): string | null {
  if (p.kind === 'realm') return state.trade.realms[p.id] ? null : 'No such realm';
  const h = state.factions[p.id];
  if (!h || !alive(h) || p.id === fid) return 'No such house';
  if (state.realm.stance[fid][p.id] === 'war') return `At war with ${h.name}`;
  if (!state.realm.trade[fid][p.id]) return `No trade agreement with ${h.name}`;
  return null;
}

// --------------------------------------------------------------- caravans

/** Active, staffed buildings that send caravans. */
export function tradePosts(state: GameState, config: GameConfig, fid: number): Building[] {
  return buildingsOf(state, fid).filter((b) => b.phase === 'active' && b.enabled && !b.fireUntil && (getBuildingDef(config, b.defId).caravans ?? 0) > 0);
}

export function caravanCapacity(state: GameState, config: GameConfig, fid: number): number {
  let n = 0;
  for (const b of tradePosts(state, config, fid)) if (b.efficiency > 0.05) n += Math.ceil((getBuildingDef(config, b.defId).caravans ?? 0) * b.efficiency - 0.01);
  return n;
}

export const caravansOf = (state: GameState, fid: number) => state.trade.caravans.filter((c) => c.owner === fid);
export const cargoOf = (f: FactionState) => Math.round(CARGO * (1 + f.mods.trade));

/** Goods of one kind already on their way home from purchases. */
function incoming(state: GameState, fid: number, g: Good) {
  return state.trade.caravans.filter((c) => c.owner === fid && c.good === g && c.dir === 'buy').reduce((s, c) => s + Math.max(c.amount, c.phase === 'out' ? c.want : 0), 0);
}

function door(config: GameConfig, b: Building) {
  const [w, h] = getBuildingDef(config, b.defId).footprint;
  return { x: b.x + w / 2, y: b.y + h + 0.3 };
}

/** Where a caravan from `from` heads for partner `p`: off the realm's map edge, or the house's castle gate. */
export function destination(state: GameState, p: Partner, from: { x: number; y: number }) {
  const { width: W, height: H } = state.map;
  if (p.kind === 'house') { const c = state.factions[p.id].core; return { x: c.x + 0.5, y: c.y + 4.5 }; }
  const side = state.trade.realms[p.id].side;
  if (side === 'north') return { x: from.x, y: -4 };
  if (side === 'south') return { x: from.x, y: H + 4 };
  if (side === 'west') return { x: -4, y: from.y };
  return { x: W + 4, y: from.y };
}

export const legTime = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.max(LEG_TIME[0], Math.min(LEG_TIME[1], Math.hypot(a.x - b.x, a.y - b.y) / SPEED));

/** Round-trip seconds from `fid`'s first trade post (or castle) to `p`. */
export function roundTrip(state: GameState, config: GameConfig, fid: number, p: Partner): number {
  const post = tradePosts(state, config, fid)[0];
  const from = post ? door(config, post) : { x: state.factions[fid].core.x, y: state.factions[fid].core.y + 4 };
  return 2 * legTime(from, destination(state, p, from));
}

const goodName = (config: GameConfig, g: string) => config.resourceById.get(g)?.name ?? g;

/**
 * Send one caravan. Takes the goods (sell) or the purse (buy) from the stores now.
 * Returns null on success, else why not.
 */
export function sendCaravan(state: GameState, ctx: SimContext, fid: number, p: Partner, g: Good, dir: TradeDir, amount: number, routeId: number | null = null): string | null {
  const { config } = ctx;
  const f = state.factions[fid];
  if (!f || !alive(f)) return 'No such house';
  const block = tradeBlock(state, fid, p);
  if (block) return block;
  const posts = tradePosts(state, config, fid);
  const cap = caravanCapacity(state, config, fid);
  if (!posts.length || cap <= 0) return posts.length ? 'Your markets have no workers' : 'Build a Market to send caravans';
  const busy = caravansOf(state, fid);
  if (busy.length >= cap) return 'All caravans are on the road';
  const name = partnerName(state, p), gname = goodName(config, g);
  amount = Math.floor(Math.min(amount, cargoOf(f)));
  if (amount < 1) return 'Nothing to carry';
  let gold = 0, want = 0;
  if (dir === 'sell') {
    if (!quote(state, p, g, 'sell')) return `${name} won't buy ${gname}`;
    amount = Math.min(amount, Math.floor(f.resources[g] ?? 0));
    if (amount < 1) return `No ${gname} to sell`;
    f.resources[g] -= amount;
  } else {
    const price = quote(state, p, g, 'buy', amount);
    if (!price) return `${name} has no ${gname} to sell`;
    const room = Math.floor(f.derived.storageCap - (f.resources[g] ?? 0) - incoming(state, fid, g));
    amount = Math.min(amount, room);
    if (amount < 1) return 'No room left in your storehouses';
    // Take a little extra in case the price rises on the way; the change comes back.
    const purse = (n: number) => Math.min(f.resources.credits ?? 0, Math.ceil(n * price * 1.1));
    if ((f.resources.credits ?? 0) < purse(amount)) amount = Math.floor((f.resources.credits ?? 0) / (price * 1.1));
    if (amount < 1) return 'Not enough gold';
    gold = purse(amount);
    f.resources.credits -= gold;
    want = amount;
    amount = 0;
  }
  // Leave from the market with the fewest caravans out.
  const post = posts.map((b) => ({ b, n: busy.filter((c) => Math.abs(c.from.x - door(config, b).x) < 0.01 && Math.abs(c.from.y - door(config, b).y) < 0.01).length }))
    .sort((a, z) => a.n - z.n)[0].b;
  const from = door(config, post);
  const to = destination(state, p, from);
  state.trade.caravans.push({
    id: state.trade.nextId++, owner: fid, partner: { ...p }, good: g, dir, amount, want, gold, routeId,
    phase: 'out', t: 0, leg: legTime(from, to), from, to, result: '',
  });
  return null;
}

/** The caravan reaches its partner: goods and gold change hands. */
function settle(state: GameState, ctx: SimContext, c: Caravan) {
  const { config } = ctx;
  const f = state.factions[c.owner];
  const gname = goodName(config, c.good);
  const fmtN = (n: number) => String(Math.round(n));
  if (tradeBlock(state, c.owner, c.partner)) { c.result = 'turned back'; return; }
  if (c.partner.kind === 'realm') {
    const r = state.trade.realms[c.partner.id];
    if (c.dir === 'sell') {
      const price = realmPays(r, c.good, c.amount);
      const value = c.amount * price;
      r.glut[c.good] = (r.glut[c.good] ?? 0) + c.amount;
      r.volume += value;
      c.result = `sold ${fmtN(c.amount)} ${gname} for ${fmtN(value * incomeMult(f))} gold`;
      c.gold = value * incomeMult(f);
      c.amount = 0;
    } else {
      const price = realmAsks(r, c.good, c.want);
      const units = Math.min(c.want, Math.floor(c.gold / price));
      const cost = units * price;
      r.short[c.good] = (r.short[c.good] ?? 0) + units;
      r.volume += cost;
      c.gold -= cost; c.amount = units;
      c.result = `bought ${fmtN(units)} ${gname} for ${fmtN(cost)} gold`;
    }
    return;
  }
  const h = state.factions[c.partner.id];
  if (c.dir === 'sell') {
    const price = housePays(h, c.good);
    const afford = Math.floor((Math.max(0, (h.resources.credits ?? 0) - HOUSE_GOLD_KEEP) * HOUSE_SPEND) / price);
    const units = exporting(state, h.id, c.good) ? 0 : Math.max(0, Math.min(c.amount, houseRoom(h, c.good), afford));
    const value = units * price;
    h.resources.credits -= value;
    h.resources[c.good] = (h.resources[c.good] ?? 0) + units;
    c.amount -= units;
    c.gold = value * incomeMult(f);
    c.result = units ? `sold ${fmtN(units)} ${gname} for ${fmtN(c.gold)} gold` : `${h.name} couldn't take any`;
    if (units) tradeStats(h, 0, value);
  } else {
    const price = houseAsks(h, c.good);
    const units = Math.max(0, Math.min(c.want, houseSurplus(h, c.good), Math.floor(c.gold / price)));
    const value = units * price;
    h.resources[c.good] -= units;
    h.resources.credits = (h.resources.credits ?? 0) + value;
    h.stats.earned.credits = (h.stats.earned.credits ?? 0) + value;
    h.stats.ageEarned.credits = (h.stats.ageEarned.credits ?? 0) + value;
    if (units) tradeStats(h, value, 0);
    c.gold -= value; c.amount = units;
    c.result = units ? `bought ${fmtN(units)} ${gname} for ${fmtN(value)} gold` : `${h.name} had none to spare`;
  }
  // Trading caravans warm relations a little.
  if (state.realm.relations[h.id]) state.realm.relations[h.id][c.owner] = Math.min(100, state.realm.relations[h.id][c.owner] + 0.4);
}

/** Sale proceeds bonus: house trait, Royal Exchange, Royal Mint legacy, Crown of Gold. */
export const incomeMult = (f: FactionState) => Math.max(0, 1 + (f.mods.prod.credits ?? 0));

function tradeStats(f: FactionState, sold: number, bought: number) {
  const t = (f.stats.traded ??= { sold: 0, bought: 0 });
  t.sold += sold; t.bought += bought;
}

/** The caravan is home: unload goods and gold. */
function unload(state: GameState, ctx: SimContext, c: Caravan) {
  const f = state.factions[c.owner];
  if (!f || !alive(f)) return;
  if (c.amount > 0) f.resources[c.good] = Math.min((f.resources[c.good] ?? 0) + c.amount, Math.max(f.derived.storageCap, f.resources[c.good] ?? 0));
  if (c.gold > 0) f.resources.credits = (f.resources.credits ?? 0) + c.gold;
  if (c.dir === 'sell' && c.gold > 0) {
    f.stats.earned.credits = (f.stats.earned.credits ?? 0) + c.gold;
    f.stats.ageEarned.credits = (f.stats.ageEarned.credits ?? 0) + c.gold;
    tradeStats(f, c.gold, 0);
  }
  if (c.dir === 'buy' && c.amount > 0) tradeStats(f, 0, c.amount * BASE_PRICE[c.good]);
  const log = state.trade.log;
  log.push({ t: state.time, owner: c.owner, text: `${partnerName(state, c.partner)}: ${c.result || 'returned'}` });
  if (log.length > 40) log.shift();
  if (c.owner === state.playerId && c.result && c.routeId === null) ctx.events.emit('notice', { factionId: c.owner, level: 'info', message: `Caravan home from ${partnerName(state, c.partner)}: ${c.result}` });
}

// ----------------------------------------------------------------- routes

/** Standing routes: send a caravan whenever the route's condition holds and a caravan is free. */
function runRoutes(state: GameState, ctx: SimContext, f: FactionState) {
  const routes = state.trade.routes.filter((r) => r.owner === f.id && !r.paused).sort((a, b) => a.last - b.last);
  if (!routes.length) return;
  const cargo = cargoOf(f);
  for (const r of routes) {
    if (state.time - r.last < 3) continue;
    if (caravansOf(state, f.id).length >= caravanCapacity(state, ctx.config, f.id)) { r.note = 'waiting for a free caravan'; continue; }
    const stock = f.resources[r.good] ?? 0;
    let amount: number;
    if (r.dir === 'sell') {
      amount = Math.min(cargo, Math.floor(stock - r.limit));
      if (amount < Math.min(cargo, 15)) { r.note = `waiting for more than ${Math.round(r.limit)} in store`; continue; }
    } else {
      amount = Math.min(cargo, Math.floor(r.limit - stock - incoming(state, f.id, r.good)));
      if (amount < Math.min(cargo, 10)) { r.note = 'stores are full enough'; continue; }
    }
    r.last = state.time;
    r.note = sendCaravan(state, ctx, f.id, r.partner, r.good, r.dir, amount, r.id) ?? '';
  }
}

export function addRoute(state: GameState, fid: number, p: Partner, g: Good, dir: TradeDir, limit: number): TradeRoute | string {
  const block = tradeBlock(state, fid, p);
  if (block) return block;
  if (!quote(state, p, g, dir) && p.kind === 'realm') return dir === 'sell' ? `${partnerName(state, p)} doesn't buy that` : `${partnerName(state, p)} doesn't sell that`;
  const route: TradeRoute = { id: state.trade.nextId++, owner: fid, partner: { ...p }, good: g, dir, limit: Math.max(0, Math.round(limit)), paused: false, last: -99, note: '' };
  state.trade.routes.push(route);
  return route;
}

// ------------------------------------------------------------------- tick

export function tradeTick(state: GameState, ctx: SimContext, dt: number) {
  const tr = state.trade;
  // Distant realms forget gluts and shortages, trade among themselves, and grow.
  const fade = Math.exp(-dt / MEMORY);
  for (const r of tr.realms) {
    for (const g of GOODS) { r.glut[g] = (r.glut[g] ?? 0) * fade; r.short[g] = (r.short[g] ?? 0) * fade; }
  }
  for (let i = 0; i < tr.realms.length; i++) for (let j = i + 1; j < tr.realms.length; j++) {
    const v = INTER_REALM * Math.sqrt(tr.realms[i].level * tr.realms[j].level) * dt;
    tr.realms[i].volume += v; tr.realms[j].volume += v;
  }
  for (const r of tr.realms) {
    const lvl = 1 + Math.sqrt(r.volume / GROWTH);
    if (Math.floor(lvl) > Math.floor(r.level)) ctx.events.emit('notice', { factionId: state.playerId, level: 'info', message: `${r.name} grows richer (level ${Math.floor(lvl)}): deeper markets, better prices` });
    r.level = lvl;
  }

  // Drop routes and caravans of fallen houses.
  tr.routes = tr.routes.filter((r) => alive(state.factions[r.owner]));
  tr.caravans = tr.caravans.filter((c) => alive(state.factions[c.owner]));

  for (const f of state.factions) if (alive(f)) runRoutes(state, ctx, f);

  for (const c of [...tr.caravans]) {
    c.t += dt / c.leg;
    if (c.t < 1) continue;
    if (c.phase === 'out') { settle(state, ctx, c); c.phase = 'back'; c.t = 0; continue; }
    unload(state, ctx, c);
    tr.caravans = tr.caravans.filter((x) => x !== c);
  }
}

/** World position (tile units) of a caravan right now. */
export function caravanPos(c: Caravan) {
  const [a, b] = c.phase === 'out' ? [c.from, c.to] : [c.to, c.from];
  const t = Math.min(1, c.t);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: b.x - a.x, dy: b.y - a.y };
}
