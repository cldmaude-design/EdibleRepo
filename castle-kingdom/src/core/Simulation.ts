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

const RATE_SMOOTHING = 0.1;

export function isSimulated(f: FactionState): boolean {
  return f.controller === 'player' || f.controller === 'ai';
}

export function tickSimulation(state: GameState, ctx: SimContext, dt: number): void {
  realmPre(state, ctx);
  for (const f of state.factions) if (isSimulated(f)) tickFaction(state, f, ctx, dt);
  realmPost(state, ctx, dt);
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
  for (const res of ctx.config.resources) {
    const instant = ((f.resources[res.id] ?? 0) - (before[res.id] ?? 0)) / dt;
    const prev = f.derived.rates[res.id] ?? instant;
    f.derived.rates[res.id] = prev + (instant - prev) * RATE_SMOOTHING;
  }
}
