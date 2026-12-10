/**
 * Soldiers, armies on the march, sieges and conquest, bandit camps and raids.
 * Armies are abstract companies that move across the map in tile units.
 */
import { getBuildingDef } from '../config/ConfigRegistry';
import { buildingsOf, type FactionState, type GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { territoryOwner } from '../world/Placement';
import { chronicle, remember, setStance } from './Diplomacy';
import { alive, fortDefense, garrisonStrength, strengthPer, troopCap } from './Realm';
import { type Army, roll } from './RealmState';

const SPEED = 1.6; // tiles per second
const SIEGE_RATE = 0.022;

export function trainCost(f: FactionState, count: number): Record<string, number> {
  return { credits: Math.round(12 * (1 + f.tier * 0.5)) * count, food: 5 * count };
}

export function trainTroops(state: GameState, ctx: SimContext, f: FactionState, count: number): string | null {
  const hasBarracks = buildingsOf(state, f.id).some((b) => b.phase === 'active' && (b.defId === 'barracks' || b.defId === 'warCamp' || b.defId === 'greatKeep'));
  if (!hasBarracks) return 'Build a Barracks first';
  const cap = troopCap(state, ctx.config, f);
  const room = Math.floor(cap - f.troops - awayTroops(state, f.id));
  if (room <= 0) return `Troop limit reached (${cap})`;
  count = Math.min(count, room);
  if (f.population - count < 10) return 'Too few people to spare';
  const cost = trainCost(f, count);
  for (const [id, v] of Object.entries(cost)) if ((f.resources[id] ?? 0) < v) return `Not enough ${ctx.config.resourceById.get(id)?.name ?? id}`;
  for (const [id, v] of Object.entries(cost)) f.resources[id] -= v;
  f.population -= count;
  f.troops += count;
  return null;
}

export function awayTroops(state: GameState, fid: number) {
  return state.realm.armies.filter((a) => a.owner === fid).reduce((s, a) => s + a.size, 0);
}

export function march(state: GameState, f: FactionState, target: Army['target'], count: number): string | null {
  const r = state.realm;
  count = Math.floor(Math.min(count, f.troops));
  if (count < 3) return 'Need at least 3 troops at home';
  if (target.kind === 'castle') {
    const t = state.factions[target.faction];
    if (!t || !alive(t)) return 'No such castle';
    if (r.stance[f.id][t.id] !== 'war') return `You are not at war with ${t.name}`;
  }
  if (target.kind === 'camp' && !r.camps.some((c) => c.id === target.camp)) return 'That camp is gone';
  f.troops -= count;
  r.armies.push({ id: r.nextArmyId++, owner: f.id, size: count, x: f.core.x + 0.5, y: f.core.y + 4.5, target, phase: 'march', siege: 0, bandit: false, strengthPer: strengthPer(f) });
  return null;
}

export function recall(state: GameState, fid: number) {
  for (const a of state.realm.armies) if (a.owner === fid && !a.bandit) { a.phase = 'return'; a.target = { kind: 'home' }; }
}

function targetPos(state: GameState, a: Army): { x: number; y: number } | null {
  const t = a.target;
  if (t.kind === 'castle') { const c = state.factions[t.faction].core; return { x: c.x + 0.5, y: c.y + 4.5 }; }
  if (t.kind === 'camp') { const c = state.realm.camps.find((k) => k.id === t.camp); return c ? { x: c.x + 0.5, y: c.y + 0.5 } : null; }
  if (t.kind === 'building') {
    const b = state.buildings[t.building];
    return b ? { x: b.x + 1, y: b.y + 1 } : null;
  }
  if (a.bandit) return null;
  const c = state.factions[a.owner].core; return { x: c.x + 0.5, y: c.y + 4.5 };
}

export function warTick(state: GameState, ctx: SimContext, dt: number) {
  const r = state.realm;
  for (const a of [...r.armies]) {
    const owner = a.bandit ? null : state.factions[a.owner];
    if (owner && !alive(owner)) { r.armies = r.armies.filter((x) => x !== a); continue; }
    if (!a.bandit && owner) a.strengthPer = strengthPer(owner);
    const p = targetPos(state, a);
    if (!p) { if (a.bandit) r.armies = r.armies.filter((x) => x !== a); else { a.phase = 'return'; a.target = { kind: 'home' }; } continue; }
    const dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0.8) { const s = Math.min(d, SPEED * dt); a.x += (dx / d) * s; a.y += (dy / d) * s; a.phase = a.target.kind === 'home' ? 'return' : 'march'; continue; }
    arrive(state, ctx, a, dt);
  }
  bandits(state, ctx);
}

function arrive(state: GameState, ctx: SimContext, a: Army, dt: number) {
  const r = state.realm, t = a.target;
  const remove = () => { r.armies = r.armies.filter((x) => x !== a); };
  if (t.kind === 'home') { state.factions[a.owner].troops += a.size; remove(); return; }

  if (t.kind === 'camp') {
    const camp = r.camps.find((c) => c.id === t.camp)!;
    const mine = a.size * a.strengthPer, f = state.factions[a.owner];
    if (mine >= camp.strength) {
      const lost = Math.ceil(a.size * (camp.strength / mine) * 0.35);
      a.size = Math.max(0, a.size - lost);
      r.camps = r.camps.filter((c) => c !== camp);
      f.resources.credits = (f.resources.credits ?? 0) + 150;
      f.stats.battlesWon++; f.stats.ageBattlesWon++;
      chronicle(state, f.id, `${f.name} burned a bandit camp.`);
      ctx.events.emit('notice', { factionId: f.id, level: 'info', message: `Bandit camp destroyed! +150 gold (lost ${lost} troops)` });
    } else {
      f.stats.battlesLost++;
      camp.strength -= mine * 0.5;
      ctx.events.emit('notice', { factionId: f.id, level: 'warn', message: `Your army was beaten by the bandits (${a.size} lost)` });
      a.size = 0;
    }
    if (a.size > 0) { a.phase = 'return'; a.target = { kind: 'home' }; } else remove();
    return;
  }

  if (t.kind === 'building') { // bandit raid
    const b = state.buildings[t.building];
    const victim = state.factions[b.owner];
    let guard = garrisonStrength(state, victim) * 0.6;
    for (const o of buildingsOf(state, victim.id)) {
      const def = getBuildingDef(ctx.config, o.defId);
      if (o.phase === 'active' && def.defense && Math.hypot(o.x - b.x, o.y - b.y) < 7) guard += def.defense;
    }
    const raid = a.size * a.strengthPer;
    if (guard >= raid) {
      victim.stats.battlesWon++; victim.stats.ageBattlesWon++;
      victim.troops = Math.max(0, victim.troops - Math.ceil(raid / strengthPer(victim) * 0.2));
      ctx.events.emit('notice', { factionId: victim.id, level: 'info', message: 'Bandits were driven off!' });
    } else {
      b.fireUntil = state.time + 40;
      for (const id of ['credits', 'food'] as const) victim.resources[id] = (victim.resources[id] ?? 0) * 0.9;
      victim.stats.battlesLost++;
      ctx.events.emit('notice', { factionId: victim.id, level: 'warn', message: `Bandits set your ${getBuildingDef(ctx.config, b.defId).name} on fire and stole supplies!` });
    }
    remove();
    return;
  }

  // Siege of a castle.
  const att = state.factions[a.owner], def = state.factions[t.faction];
  if (!alive(def) || r.stance[att.id][def.id] !== 'war') { a.phase = 'return'; a.target = { kind: 'home' }; return; }
  if (a.phase !== 'siege') ctx.events.emit('notice', { factionId: def.id, level: 'warn', message: `${att.name} is besieging your castle! Train troops or sue for peace.` });
  a.phase = 'siege';
  const atk = a.size * a.strengthPer;
  const gar = garrisonStrength(state, def), fort = fortDefense(state, ctx.config, def);
  // Both sides bleed; walls protect the garrison.
  const atkLoss = (gar * 0.6 + fort * 0.15) * 0.02 * dt / a.strengthPer;
  const defLoss = atk * 0.02 * dt / strengthPer(def) * (fort / (fort + atk + 1) < 0.5 ? 1 : 0.5);
  a.size = Math.max(0, a.size - atkLoss);
  def.troops = Math.max(0, def.troops - defLoss);
  if (def.troops < 0.5) a.siege += (atk / (atk + fort)) * SIEGE_RATE * dt;
  if (a.size < 1) {
    remove();
    def.stats.battlesWon++; def.stats.ageBattlesWon++;
    att.stats.battlesLost++;
    remember(state, att.id, def.id, -5, 'besieged our castle');
    chronicle(state, def.id, `${def.name} broke the siege of ${att.name}.`);
    ctx.events.emit('notice', { factionId: att.id, level: 'warn', message: `Your army was destroyed at ${def.name}'s walls` });
    ctx.events.emit('notice', { factionId: def.id, level: 'info', message: `The siege by ${att.name} is broken!` });
    return;
  }
  if (a.siege >= 1) conquer(state, ctx, att, def, a);
}

function conquer(state: GameState, ctx: SimContext, att: FactionState, def: FactionState, a: Army) {
  const r = state.realm;
  att.stats.battlesWon++; att.stats.ageBattlesWon++;
  def.stats.battlesLost++;
  def.controller = 'conquered';
  def.conqueredBy = att.id;
  for (const b of buildingsOf(state, def.id)) b.owner = att.id;
  for (const [id, v] of Object.entries(def.resources)) { att.resources[id] = (att.resources[id] ?? 0) + v * 0.5; def.resources[id] = 0; }
  att.population += def.population * 0.5;
  def.population = 0;
  att.troops += a.size;
  r.armies = r.armies.filter((x) => x !== a && x.owner !== def.id);
  for (const o of state.factions) { r.trade[def.id][o.id] = r.trade[o.id][def.id] = false; if (o.id !== def.id) setStance(state, def.id, o.id, 'peace'); }
  for (const o of state.factions) if (alive(o) && o.id !== att.id) remember(state, att.id, o.id, -10, `conquered ${def.name}`);
  chronicle(state, att.id, `${att.name} stormed the castle of ${def.name}. Its lands now belong to ${att.name}.`);
  ctx.events.emit('notice', { factionId: state.playerId, level: att.id === state.playerId ? 'info' : 'warn', message: `🏰 ${att.name} has conquered ${def.name}!` });
}

// -------------------------------------------------------------- bandits

function bandits(state: GameState, ctx: SimContext) {
  const r = state.realm;
  if (state.time >= r.nextBanditTime && r.camps.length < 4) {
    r.nextBanditTime = state.time + 150 + roll(state.map.seed, state.tick, 77) * 90;
    const spot = campSpot(state, ctx);
    if (spot) {
      const avgTier = state.factions.filter(alive).reduce((s, f) => s + f.tier, 0) / Math.max(1, state.factions.filter(alive).length);
      r.camps.push({ id: r.nextCampId++, x: spot.x, y: spot.y, strength: Math.round(8 + avgTier * 8 + state.time / 120), nextRaid: state.time + 60 });
      ctx.events.emit('notice', { factionId: state.playerId, level: 'warn', message: 'A bandit camp has appeared in the wilds.' });
    }
  }
  for (const c of r.camps) {
    if (state.time < c.nextRaid) continue;
    c.nextRaid = state.time + 70 + roll(state.map.seed, state.tick, c.id * 3) * 40;
    // Raid the nearest living house.
    let best: FactionState | null = null, bd = Infinity;
    for (const f of state.factions) { if (!alive(f)) continue; const d = Math.hypot(f.core.x - c.x, f.core.y - c.y); if (d < bd) { bd = d; best = f; } }
    if (!best) continue;
    const targets = buildingsOf(state, best.id).filter((b) => getBuildingDef(ctx.config, b.defId).category !== 'core' && !b.fireUntil);
    if (!targets.length) continue;
    const b = targets[Math.floor(roll(state.map.seed, state.tick, c.id * 5) * targets.length)];
    const size = Math.max(3, Math.round(c.strength / 2));
    r.armies.push({ id: r.nextArmyId++, owner: -1, size, x: c.x + 0.5, y: c.y + 0.5, target: { kind: 'building', building: b.id }, phase: 'march', siege: 0, bandit: true, strengthPer: c.strength / size });
    if (best.id === state.playerId) ctx.events.emit('notice', { factionId: best.id, level: 'warn', message: 'Bandits are coming to raid you!' });
  }
}

function campSpot(state: GameState, ctx: SimContext) {
  const { width: W, height: H } = state.map;
  for (let i = 0; i < 80; i++) {
    const x = Math.floor(roll(state.map.seed, state.tick, 300 + i) * (W - 4)) + 2;
    const y = Math.floor(roll(state.map.seed, state.tick, 600 + i) * (H - 4)) + 2;
    const t = state.map.tiles[y * W + x];
    if (t.terrain !== 'ground' || t.buildingId !== null || territoryOwner(state, ctx.config, x, y) !== null) continue;
    if (state.factions.some((f) => Math.hypot(f.core.x - x, f.core.y - y) < 14)) continue;
    return { x, y };
  }
  return null;
}
