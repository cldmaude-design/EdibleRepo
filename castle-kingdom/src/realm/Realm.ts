/**
 * Realm systems that sit above each faction's economy:
 *   pre-tick:  modifiers (house, landmarks, legacies, crowns, crisis effects), fires
 *   post-tick: landmarks -> ages, troop upkeep, legacy paths, AI, diplomacy,
 *              war, bandits, crowns, crises, victory.
 */
import type { GameConfig } from '../config/ConfigRegistry';
import { getBuildingDef } from '../config/ConfigRegistry';
import type { Bonus } from '../config/schema';
import { buildingsOf, type FactionState, type GameState, type LegacyPath } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { aiTick } from './AI';
import { diplomacyTick, chronicle } from './Diplomacy';
import { warTick } from './War';
import { tradeTick } from './Trade';
import { CROWNS, type CrownId, type Crisis, PATHS, roll } from './RealmState';

export const alive = (f: FactionState) => f.controller === 'player' || f.controller === 'ai';

// ------------------------------------------------------------- modifiers

export const LEGACIES: { id: string; name: string; text: string; bonus: Bonus }[] = [
  { id: 'granaries', name: 'Royal Granaries', text: 'Food +15%', bonus: { prod: { food: 0.15 } } },
  { id: 'mint', name: 'Royal Mint', text: 'Trade income +15%', bonus: { prod: { credits: 0.15 } } },
  { id: 'arsenal', name: 'Arsenal', text: 'Soldiers +20% strength', bonus: { strength: 0.2 } },
  { id: 'scholars', name: 'Patron of Scholars', text: 'Knowledge +20%', bonus: { prod: { research: 0.2 } } },
  { id: 'masons', name: 'Guild of Masons', text: 'Build 20% faster, stone +10%', bonus: { build: 0.2, prod: { materials: 0.1 } } },
  { id: 'festivals', name: 'Harvest Festivals', text: 'Population grows 40% faster', bonus: { growth: 0.4 } },
  { id: 'bulwarks', name: 'Bulwarks', text: 'Castle defense +30', bonus: { defense: 30 } },
  { id: 'caravans', name: 'Caravans', text: 'Caravans carry 50% more', bonus: { trade: 0.5 } },
];

export const CROWN_INFO: Record<CrownId, { name: string; icon: string; text: string; bonus: Bonus; threshold: number }> = {
  gold: { name: 'Crown of Gold', icon: '👑', text: 'Most gold earned by trade. Trade income +10%', bonus: { prod: { credits: 0.1 } }, threshold: 2000 },
  sword: { name: 'Crown of the Sword', icon: '⚔', text: 'Strongest army and most battles won. Soldiers +20%', bonus: { strength: 0.2 }, threshold: 40 },
  faith: { name: 'Crown of Faith', icon: '✝', text: 'Most knowledge and landmarks. Knowledge +15%, growth +20%', bonus: { prod: { research: 0.15 }, growth: 0.2 }, threshold: 400 },
};

export function emptyMods(): FactionState['mods'] {
  return { prod: {}, strength: 0, growth: 0, build: 0, trade: 0, defense: 0 };
}

function addBonus(m: FactionState['mods'], b: Bonus | undefined) {
  if (!b) return;
  for (const [k, v] of Object.entries(b.prod ?? {})) m.prod[k] = (m.prod[k] ?? 0) + v;
  m.strength += b.strength ?? 0;
  m.growth += b.growth ?? 0;
  m.build += b.build ?? 0;
  m.trade += b.trade ?? 0;
  m.defense += b.defense ?? 0;
}

export function houseOf(config: GameConfig, f: FactionState) {
  return config.factions.find((h) => h.id === f.house) ?? config.factions[0];
}

export function realmPre(state: GameState, ctx: SimContext): void {
  const { config } = ctx;
  const r = state.realm;
  r.effects = r.effects.filter((e) => e.until > state.time);
  for (const f of state.factions) {
    const m = emptyMods();
    addBonus(m, houseOf(config, f).bonus);
    for (const b of buildingsOf(state, f.id)) if (b.phase === 'active') addBonus(m, getBuildingDef(config, b.defId).bonus);
    for (const id of f.legacy.chosen) addBonus(m, LEGACIES.find((l) => l.id === id)?.bonus);
    for (const c of CROWNS) if (r.crowns[c] === f.id) addBonus(m, CROWN_INFO[c].bonus);
    for (const e of r.effects) if (e.faction === f.id) addBonus(m, e.bonus);
    f.mods = m;
  }
  // Fires burn out.
  for (const b of Object.values(state.buildings)) if (b.fireUntil && b.fireUntil <= state.time) b.fireUntil = undefined;
}

// --------------------------------------------------------- strength sums

export function troopCap(state: GameState, config: GameConfig, f: FactionState): number {
  let cap = 5;
  for (const b of buildingsOf(state, f.id)) if (b.phase === 'active') cap += getBuildingDef(config, b.defId).troopCap ?? 0;
  return cap;
}

export function strengthPer(f: FactionState): number {
  return (1 + f.tier * 0.5) * (1 + f.mods.strength);
}

/** Fixed defense from the castle, towers, walls and keeps. */
export function fortDefense(state: GameState, config: GameConfig, f: FactionState): number {
  let d = 20 + f.mods.defense;
  for (const b of buildingsOf(state, f.id)) if (b.phase === 'active' && !b.fireUntil) d += getBuildingDef(config, b.defId).defense ?? 0;
  return d;
}

/** Garrison + allies' help (half their home troops). */
export function garrisonStrength(state: GameState, f: FactionState): number {
  let s = f.troops * strengthPer(f);
  for (const o of state.factions) {
    if (o.id !== f.id && alive(o) && state.realm.stance[f.id][o.id] === 'alliance') s += o.troops * strengthPer(o) * 0.5;
  }
  return s;
}

export function militaryScore(state: GameState, f: FactionState): number {
  const away = state.realm.armies.filter((a) => a.owner === f.id).reduce((s, a) => s + a.size, 0);
  return (f.troops + away) * strengthPer(f) + f.stats.battlesWon * 25;
}

// ------------------------------------------------------------ post tick

export function realmPost(state: GameState, ctx: SimContext, dt: number): void {
  const { config } = ctx;
  const r = state.realm;
  for (const f of state.factions) {
    if (!alive(f)) continue;
    landmarks(state, ctx, f);
    // Troop upkeep: food and gold; hungry soldiers desert.
    if (f.troops > 0) {
      const food = f.troops * 0.02 * dt, gold = f.troops * 0.012 * dt;
      if ((f.resources.food ?? 0) >= food && (f.resources.credits ?? 0) >= gold) {
        f.resources.food -= food; f.resources.credits -= gold;
      } else f.troops = Math.max(0, f.troops - 0.05 * dt);
    }
    f.troops = Math.min(f.troops, troopCap(state, config, f) + 0.999);
    f.stats.peakPopulation = Math.max(f.stats.peakPopulation, f.population);
    legacyProgress(state, ctx, f);
  }
  aiTick(state, ctx, dt);
  diplomacyTick(state, ctx, dt);
  tradeTick(state, ctx, dt);
  warTick(state, ctx, dt);
  crowns(state, ctx, dt);
  crises(state, ctx);
  victory(state, ctx);
  void r;
}

function landmarks(state: GameState, ctx: SimContext, f: FactionState) {
  for (const b of buildingsOf(state, f.id)) {
    if (b.phase !== 'active') continue;
    const def = getBuildingDef(ctx.config, b.defId);
    if (def.landmark && def.landmark > f.tier) advanceAge(state, ctx, f, def.landmark, def.name);
  }
}

export function advanceAge(state: GameState, ctx: SimContext, f: FactionState, tier: number, via: string) {
  f.tier = tier;
  f.research = null;
  f.ageStart = state.time;
  f.stats.ageEarned = {};
  f.stats.ageBattlesWon = 0;
  for (const p of PATHS) f.legacy.progress[p] = 0;
  ctx.events.emit('tierAdvanced', { factionId: f.id, tier });
  chronicle(state, f.id, `${f.name} raised the ${via} and became a ${ctx.config.tiers[tier].name}.`);
  if (f.legacy.points > 0) {
    if (f.controller === 'player') state.realm.pendingLegacy = true;
    else while (f.legacy.points > 0) {
      const free = LEGACIES.filter((l) => !f.legacy.chosen.includes(l.id));
      if (!free.length) break;
      f.legacy.chosen.push(free[Math.floor(roll(state.map.seed, state.tick, f.id * 7 + f.legacy.points) * free.length)].id);
      f.legacy.points--;
    }
  }
}

// --------------------------------------------------------------- legacy

const AGE_SCALE = [1, 2.5, 10];
export function legacyTargets(tier: number): Record<LegacyPath, [number, number, string]> {
  // [first milestone, second milestone, what is measured]
  const s = AGE_SCALE[tier] ?? 6;
  return {
    economic: [600 * s, 1500 * s, 'gold earned this age'],
    military: [2 + tier, 4 + tier * 2, 'battles won this age'],
    science: [100 * s, 300 * s, 'knowledge earned this age'],
    culture: [40 * (1 + tier), 80 * (1 + tier), 'people'],
  };
}
export function legacyValue(f: FactionState, p: LegacyPath): number {
  if (p === 'economic') return f.stats.ageEarned.credits ?? 0;
  if (p === 'military') return f.stats.ageBattlesWon;
  if (p === 'science') return f.stats.ageEarned.research ?? 0;
  return f.population;
}

function legacyProgress(_state: GameState, ctx: SimContext, f: FactionState) {
  const t = legacyTargets(f.tier);
  for (const p of PATHS) {
    const v = legacyValue(f, p);
    let lvl = 0;
    if (v >= t[p][0]) lvl = 1;
    if (v >= t[p][1]) lvl = 2;
    if (lvl > f.legacy.progress[p]) {
      const gain = lvl - f.legacy.progress[p];
      f.legacy.progress[p] = lvl;
      f.legacy.total += gain;
      f.legacy.points += gain;
      ctx.events.emit('notice', { factionId: f.id, level: 'info', message: `Legacy milestone: ${p} ${lvl}/2 (+${gain} legacy point${gain > 1 ? 's' : ''})` });
    }
  }
}

// --------------------------------------------------------------- crowns

export function crownScore(state: GameState, f: FactionState, c: CrownId): number {
  if (c === 'gold') return f.stats.earned.credits ?? 0;
  if (c === 'sword') return militaryScore(state, f);
  const lm = buildingsOf(state, f.id).filter((b) => b.phase === 'active' && b.defId && ['cathedral', 'greatKeep', 'royalExchange', 'university'].includes(b.defId)).length;
  return (f.stats.earned.research ?? 0) + lm * 300;
}

function crowns(state: GameState, ctx: SimContext, dt: number) {
  const r = state.realm;
  for (const c of CROWNS) {
    const holder = r.crowns[c] >= 0 ? state.factions[r.crowns[c]] : null;
    if (holder && !alive(holder)) r.crowns[c] = -1;
    let best = -1, bestScore = 0;
    for (const f of state.factions) {
      if (!alive(f)) continue;
      const s = crownScore(state, f, c);
      if (s > bestScore) { best = f.id; bestScore = s; }
    }
    const cur = r.crowns[c];
    const curScore = cur >= 0 ? crownScore(state, state.factions[cur], c) : 0;
    if (best >= 0 && best !== cur && bestScore >= CROWN_INFO[c].threshold && bestScore > curScore * 1.1) {
      r.crowns[c] = best;
      chronicle(state, best, `${state.factions[best].name} claimed the ${CROWN_INFO[c].name}.`);
      ctx.events.emit('notice', { factionId: state.playerId, level: best === state.playerId ? 'info' : 'warn', message: `${CROWN_INFO[c].icon} ${state.factions[best].name} holds the ${CROWN_INFO[c].name}` });
    }
    if (r.crowns[c] >= 0) r.crownTime[c][r.crowns[c]] += dt;
  }
  const h = r.crowns.gold;
  if (h >= 0 && r.crowns.sword === h && r.crowns.faith === h) {
    if (r.tripleCrown.faction !== h) r.tripleCrown = { faction: h, time: 0 };
    r.tripleCrown.time += dt;
  } else r.tripleCrown = { faction: -1, time: 0 };
}

// -------------------------------------------------------------- crises

const CRISES: Record<Crisis['kind'], Omit<Crisis, 'pendingFor' | 'until'>> = {
  plague: {
    kind: 'plague', title: 'Plague sweeps the realm', text: 'Sickness spreads along the roads. Every house must answer it. Wells you own soften the blow.',
    options: [
      { id: 'quarantine', label: 'Quarantine the sick', detail: '−150 gold · lose 10% of people' },
      { id: 'pray', label: 'Pray in the chapels', detail: '−80 knowledge · lose 15% of people' },
      { id: 'nothing', label: 'Let it run its course', detail: 'lose 25% of people' },
    ],
  },
  famine: {
    kind: 'famine', title: 'Blight on the fields', text: 'A grey rot is spreading through the wheat across the realm.',
    options: [
      { id: 'buy', label: 'Buy grain abroad', detail: '−200 gold · food −20% for 3 min' },
      { id: 'ration', label: 'Ration the stores', detail: 'growth −50%, food −35% for 3 min' },
      { id: 'nothing', label: 'Hope it passes', detail: 'food −60% for 3 min' },
    ],
  },
  revolt: {
    kind: 'revolt', title: 'The peasants rise', text: 'Heavy taxes have stirred unrest. Armed bands gather in the villages.',
    options: [
      { id: 'pay', label: 'Pay what they ask', detail: '−250 gold' },
      { id: 'crush', label: 'Send the soldiers', detail: 'lose 6 troops' },
      { id: 'nothing', label: 'Ignore them', detail: 'a bandit camp rises in your lands' },
    ],
  },
  winter: {
    kind: 'winter', title: 'The Long Winter', text: 'Frost comes early and stays. Fields freeze and the people huddle by their fires.',
    options: [
      { id: 'stockpile', label: 'Stockpile firewood', detail: '−150 stone · growth −10% for 4 min' },
      { id: 'import', label: 'Import grain', detail: '−200 gold · food −15% for 4 min' },
      { id: 'nothing', label: 'Endure it', detail: 'food −45%, growth −40% for 4 min' },
    ],
  },
};

function crises(state: GameState, ctx: SimContext) {
  const r = state.realm;
  if (r.crisis && r.crisis.pendingFor.length && state.time > r.crisis.until) {
    // Undecided at the deadline: the worst option is applied.
    for (const id of [...r.crisis.pendingFor]) resolveCrisis(state, ctx, id, 'nothing');
  }
  if (r.crisis && !r.crisis.pendingFor.length) r.crisis = null;
  if (!r.crisis && r.crisisTimes.length && state.time >= r.crisisTimes[0]) {
    r.crisisTimes.shift();
    const kinds = Object.keys(CRISES) as Crisis['kind'][];
    const kind = kinds[Math.floor(roll(state.map.seed, state.tick, 991) * kinds.length)];
    const live = state.factions.filter(alive).map((f) => f.id);
    r.crisis = { ...structuredClone(CRISES[kind]), pendingFor: live, until: state.time + 60 };
    chronicle(state, -1, `Crisis: ${CRISES[kind].title}.`);
    for (const f of state.factions) {
      if (f.controller !== 'ai') continue;
      const rich = (f.resources.credits ?? 0) > 400;
      resolveCrisis(state, ctx, f.id, rich ? r.crisis.options[0].id : r.crisis.options[1].id);
    }
  }
}

export function resolveCrisis(state: GameState, ctx: SimContext, fid: number, option: string): string | null {
  const r = state.realm, c = r.crisis, f = state.factions[fid];
  if (!c || !c.pendingFor.includes(fid)) return 'No crisis to answer';
  const res = f.resources;
  const need = (id: string, n: number) => (res[id] ?? 0) >= n;
  const effect = (bonus: { prod?: Record<string, number>; growth?: number }, secs: number, label: string) =>
    r.effects.push({ faction: fid, bonus, until: state.time + secs, label });
  const opt = option;
  switch (c.kind) {
    case 'plague': {
      const wells = buildingsOf(state, fid).filter((b) => b.defId === 'combustionPlant' && b.phase === 'active').length;
      const soften = Math.min(0.1, wells * 0.02);
      let loss = 0.25;
      if (opt === 'quarantine') { if (!need('credits', 150)) return 'Not enough gold'; res.credits -= 150; loss = 0.1; }
      if (opt === 'pray') { if (!need('research', 80)) return 'Not enough knowledge'; res.research -= 80; loss = 0.15; }
      f.population *= 1 - Math.max(0, loss - soften);
      break;
    }
    case 'famine':
      if (opt === 'buy') { if (!need('credits', 200)) return 'Not enough gold'; res.credits -= 200; effect({ prod: { food: -0.2 } }, 180, 'Blight'); }
      else if (opt === 'ration') effect({ prod: { food: -0.35 }, growth: -0.5 }, 180, 'Rationing');
      else effect({ prod: { food: -0.6 } }, 180, 'Blight');
      break;
    case 'revolt':
      if (opt === 'pay') { if (!need('credits', 250)) return 'Not enough gold'; res.credits -= 250; }
      else if (opt === 'crush') { if (f.troops < 6) return 'Not enough troops'; f.troops -= 6; }
      else ctx.events.emit('notice', { factionId: fid, level: 'warn', message: 'Rebels have made camp in your lands!' }), r.camps.push({ id: r.nextCampId++, x: f.core.x + 9, y: f.core.y + 3, strength: 10 + f.tier * 6, nextRaid: state.time + 40 });
      break;
    case 'winter':
      if (opt === 'stockpile') { if (!need('materials', 150)) return 'Not enough stone'; res.materials -= 150; effect({ growth: -0.1 }, 240, 'Long Winter'); }
      else if (opt === 'import') { if (!need('credits', 200)) return 'Not enough gold'; res.credits -= 200; effect({ prod: { food: -0.15 } }, 240, 'Long Winter'); }
      else effect({ prod: { food: -0.45 }, growth: -0.4 }, 240, 'Long Winter');
      break;
  }
  c.pendingFor = c.pendingFor.filter((x) => x !== fid);
  if (fid === state.playerId) chronicle(state, fid, `${f.name} answered the ${c.title.toLowerCase()}: ${c.options.find((o) => o.id === opt)?.label ?? opt}.`);
  return null;
}

// -------------------------------------------------------------- victory

function victory(state: GameState, ctx: SimContext) {
  const r = state.realm;
  if (r.winner) return;
  const me = state.factions[state.playerId];
  const win = (faction: number, kind: string, text: string) => {
    r.winner = { faction, kind, text };
    chronicle(state, faction, text);
    ctx.events.emit('notice', { factionId: state.playerId, level: faction === state.playerId ? 'info' : 'warn', message: text });
  };
  if (me.controller === 'conquered') return win(me.conqueredBy ?? -1, 'defeat', `${me.name} has fallen to ${state.factions[me.conqueredBy ?? 0].name}.`);
  const live = state.factions.filter(alive);
  if (live.length === 1 && state.factions.length > 1) return win(live[0].id, 'conquest', `${live[0].name} rules every castle in the realm. Conquest victory!`);
  if (r.tripleCrown.faction >= 0 && r.tripleCrown.time >= 300) {
    const f = state.factions[r.tripleCrown.faction];
    return win(f.id, 'crowns', `${f.name} held all three crowns for five minutes. Crown victory!`);
  }
  for (const f of live) {
    if (f.tier >= ctx.config.tiers.length - 1 && state.time - f.ageStart >= 600 && PATHS.every((p) => f.legacy.progress[p] >= 2)) {
      return win(f.id, 'golden', `${f.name} completed every legacy path and ruled ten years as a Kingdom. A Golden Age victory!`);
    }
  }
}
