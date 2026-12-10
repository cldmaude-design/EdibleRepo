// Reconstructed from the live bundle (the upload did not include this file).
import { capacitySystem } from '../systems/CapacitySystem';
import { constructionSystem } from '../systems/ConstructionSystem';
import { populationSystem } from '../systems/PopulationSystem';
import { powerSystem } from '../systems/PowerSystem';
import { productionSystem } from '../systems/ProductionSystem';
import { techSystem } from '../systems/TechSystem';
import { workforceSystem } from '../systems/WorkforceSystem';
import { realmPre, realmPost } from '../realm/Realm';
import { SEASON_EAT, seasonOf } from '../realm/RealmState';
import type { FactionState, GameState } from './GameState';
import type { SimContext } from './SimContext';

/** Time constants (seconds) for the per-second rates shown in the HUD. */
const RATE_SECONDS = 10;
const RATE_GOLD_SECONDS = 30;

export function isSimulated(f: FactionState): boolean {
  return f.controller === 'player' || f.controller === 'ai';
}

export function tickSimulation(state: GameState, ctx: SimContext, dt: number): void {
  const before = state.factions.map((f) => ({ ...f.resources }));
  realmPre(state, ctx);
  for (const f of state.factions) if (isSimulated(f)) tickFaction(state, f, ctx, dt);
  realmPost(state, ctx, dt);
  // Rates cover the whole tick, so trade income and troop pay show up too.
  // Caravans pay out in lumps, so gold is averaged over ~30 s and the rest over ~10 s.
  for (const f of state.factions) {
    if (!isSimulated(f)) continue;
    for (const res of ctx.config.resources) {
      const instant = ((f.resources[res.id] ?? 0) - (before[f.id][res.id] ?? 0)) / dt;
      const prev = f.derived.rates[res.id] ?? instant;
      const k = Math.min(1, dt / (res.id === 'credits' ? RATE_GOLD_SECONDS : RATE_SECONDS));
      f.derived.rates[res.id] = prev + (instant - prev) * k;
    }
  }
  state.tick++;
  state.time += dt;
}

function tickFaction(state: GameState, f: FactionState, ctx: SimContext, dt: number): void {
  const before = { ...f.resources };
  capacitySystem(state, f, ctx);
  workforceSystem(state, f, ctx);
  powerSystem(state, f, ctx, dt);
  constructionSystem(state, f, ctx, dt);
  productionSystem(state, f, ctx, dt);
  populationSystem(f, ctx, dt, SEASON_EAT[seasonOf(state.time).index]);
  techSystem(f, ctx, dt);
  const prod = (f.derived.prodRates ??= {});
  for (const res of ctx.config.resources) {
    const instant = ((f.resources[res.id] ?? 0) - (before[res.id] ?? 0)) / dt;
    prod[res.id] = (prod[res.id] ?? instant) + (instant - (prod[res.id] ?? instant)) * Math.min(1, dt / 2);
  }
}
