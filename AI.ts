/**
 * Rival house AI. Every few seconds each AI house looks at its needs and issues
 * the same commands a player could: build, upgrade, raise a landmark, train,
 * march. It plays by the same rules and costs as the player.
 */
import { executeCommand } from '../commands/Commands';
import { getBuildingDef } from '../config/ConfigRegistry';
import { canAfford } from '../core/Resources';
import { buildingsOf, type FactionState, type GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { checkPlacement, territoryRadius } from '../world/Placement';
import { alive, fortDefense, garrisonStrength, houseOf, troopCap } from './Realm';
import { roll } from './RealmState';
import { awayTroops, march, trainTroops } from './War';

export function aiTick(state: GameState, ctx: SimContext, _dt: number) {
  const r = state.realm;
  for (const f of state.factions) {
    if (f.controller !== 'ai' || state.time < r.aiNext[f.id]) continue;
    r.aiNext[f.id] = state.time + 2.5 + roll(state.map.seed, state.tick, f.id) * 2;
    think(state, ctx, f);
  }
}

function count(state: GameState, f: FactionState, ...ids: string[]) {
  return buildingsOf(state, f.id).filter((b) => ids.includes(b.defId) || (b.upgradeTarget && ids.includes(b.upgradeTarget))).length;
}

function think(state: GameState, ctx: SimContext, f: FactionState) {
  const { config } = ctx;
  const d = f.derived, res = f.resources, house = houseOf(config, f);
  const sites = buildingsOf(state, f.id).filter((b) => b.phase !== 'active').length;
  const want: string[] = [];
  const has = (...ids: string[]) => count(state, f, ...ids);

  // Military first when threatened.
  const atWar = state.factions.some((o) => o.id !== f.id && alive(o) && state.realm.stance[f.id][o.id] === 'war');
  const cap = troopCap(state, config, f);
  if ((atWar || state.time > 240) && (res.credits ?? 0) > 120 && f.troops + awayTroops(state, f.id) < cap * (atWar ? 0.95 : 0.6)) trainTroops(state, ctx, f, 5);

  // Landmark when affordable.
  const next = f.tier + 1;
  const marks = config.buildings.filter((b) => b.landmark === next);
  if (marks.length && !marks.some((m) => has(m.id))) {
    const pref = marks.find((m) => (house.id === 'crowmont' && m.id === 'greatKeep') || (house.id === 'goldhaven' && m.id === 'royalExchange') || (house.id === 'valerin' && m.id === 'university')) ?? marks[f.id % marks.length];
    if (canAfford(res, pref.cost)) { if (place(state, ctx, f, pref.id)) return; }
  }

  if (sites >= 2 + f.tier) return warPlans(state, ctx, f);

  const p = d.power;
  const shortOfWorkers = d.workforce.demand > d.workforce.total;
  const foodLow = d.starving || ((d.rates.food ?? 0) < 0.6 && (res.food ?? 0) < d.storageCap * 0.7);
  if (shortOfWorkers) want.push('habBlock');
  if (p.supply - p.demand < 3) want.push(f.tier >= 1 && !has('geothermalPlant') ? 'geothermalPlant' : 'combustionPlant');
  if (foodLow) want.push(house.unique === 'greatGranary' && !has('greatGranary') ? 'greatGranary' : 'hydroFarm');
  if (f.population >= d.housing - 4) want.push('habBlock');
  if ((res.materials ?? 0) < 200 && has('stripMine', 'masonsLodge') < 1 + f.tier) want.push(house.unique === 'masonsLodge' ? 'masonsLodge' : 'stripMine');
  if (has('commerceHub', 'countingHouse') < 1 + f.tier) want.push(house.unique === 'countingHouse' && !has('countingHouse') ? 'countingHouse' : 'commerceHub');
  if (has('researchLab', 'abbey', 'dataCenter') < 1 + f.tier) want.push(house.unique === 'abbey' && !has('abbey') ? 'abbey' : f.tier >= 1 ? 'dataCenter' : 'researchLab');
  if (state.time > 150 && !has('barracks', 'warCamp')) want.push(house.unique === 'warCamp' ? 'warCamp' : 'barracks');
  if (state.time > 200 && has('watchtower') < 2 + f.tier) want.push('watchtower');
  const full = ['materials', 'food'].some((id) => (res[id] ?? 0) > d.storageCap * 0.9);
  if (full && has('depot') < 3) want.push('depot');
  if (f.tier >= 1) {
    if (has('foundry') < 1) want.push('foundry');
    if (has('rareEarthExtractor') < 1) want.push('rareEarthExtractor');
    if (has('stoneWall') < 8 && (res.materials ?? 0) > 300) want.push('stoneWall');
  }
  if (f.tier >= 2 && has('autoFactory') < 1) want.push('autoFactory');

  const essential = new Set(['habBlock', 'combustionPlant', 'geothermalPlant', 'hydroFarm', 'greatGranary', 'stripMine', 'masonsLodge']);
  for (const id of want) {
    if (shortOfWorkers && !essential.has(id) && !d.starving) continue;
    const def = config.buildingById.get(id);
    if (!def || def.tier > f.tier || (def.house && def.house !== f.house)) continue;
    if (!canAfford(res, def.cost)) continue;
    if (place(state, ctx, f, id)) return warPlans(state, ctx, f);
  }
  // Upgrades once the age allows.
  for (const b of buildingsOf(state, f.id)) {
    const def = getBuildingDef(config, b.defId);
    if (b.phase === 'active' && def.upgradesTo && executeCommand(state, ctx, f.id, { type: 'upgradeBuilding', buildingId: b.id }).ok) break;
  }
  warPlans(state, ctx, f);
}

function warPlans(state: GameState, ctx: SimContext, f: FactionState) {
  const r = state.realm;
  if (r.armies.some((a) => a.owner === f.id)) return;
  // March on an enemy we can beat.
  for (const o of state.factions) {
    if (o.id === f.id || !alive(o) || r.stance[f.id][o.id] !== 'war') continue;
    const mine = f.troops * 0.8 * (1 + f.tier * 0.5) * (1 + f.mods.strength);
    if (f.troops >= 10 && mine > garrisonStrength(state, o) + fortDefense(state, ctx.config, o) * 0.4) {
      march(state, f, { kind: 'castle', faction: o.id }, Math.floor(f.troops * 0.8));
      return;
    }
  }
  // Clear nearby bandits.
  for (const c of r.camps) {
    if (Math.hypot(c.x - f.core.x, c.y - f.core.y) > 30) continue;
    if (f.troops >= 8 && f.troops * (1 + f.tier * 0.5) * 0.7 > c.strength) { march(state, f, { kind: 'camp', camp: c.id }, Math.floor(f.troops * 0.7)); return; }
  }
}

/** Find a valid site near the castle (or on a matching resource) and build. */
function place(state: GameState, ctx: SimContext, f: FactionState, defId: string): boolean {
  const def = getBuildingDef(ctx.config, defId);
  const [w, h] = def.footprint;
  const R = territoryRadius(f, ctx.config);
  const tryAt = (x: number, y: number) => {
    if (!checkPlacement(state, ctx.config, f.id, defId, x, y).ok) return false;
    return executeCommand(state, ctx, f.id, { type: 'placeBuilding', defId, x, y }).ok;
  };
  if (def.requiresNode) {
    const { width: W, tiles } = state.map;
    for (let i = 0; i < tiles.length; i++) {
      const n = tiles[i].node;
      if (!n || n.type !== def.requiresNode || n.amount <= 0 || tiles[i].buildingId !== null) continue;
      const x = i % W, y = Math.floor(i / W);
      if (Math.hypot(x - f.core.x, y - f.core.y) > R) continue;
      for (let ox = 0; ox < w; ox++) for (let oy = 0; oy < h; oy++) if (tryAt(x - ox, y - oy)) return true;
    }
    return false;
  }
  const start = def.category === 'landmark' ? 6 : def.id === 'stoneWall' ? R - 2 : 5;
  const jitter = roll(state.map.seed, state.tick, f.id * 11 + defId.length) * Math.PI * 2;
  for (let rr = start; rr <= R; rr++) {
    const steps = Math.max(8, Math.round(rr * 4));
    for (let s = 0; s < steps; s++) {
      const a = jitter + (s / steps) * Math.PI * 2;
      const x = Math.round(f.core.x + Math.cos(a) * rr - w / 2), y = Math.round(f.core.y + Math.sin(a) * rr - h / 2);
      if (tryAt(x, y)) return true;
    }
  }
  return false;
}
