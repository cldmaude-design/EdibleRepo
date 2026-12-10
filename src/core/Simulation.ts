/**
 * The tick pipeline, run once per simulated faction. Order matters:
 *   capacity -> workforce -> power -> construction -> production -> population -> tech
 * Workforce runs before power because generator output depends on staffing.
 * Factions with controller 'idle' are skipped (rivals wait for Phase 2 AI).
 */
import { capacitySystem } from '../systems/CapacitySystem';
import { constructionSystem } from '../systems/ConstructionSystem';
import { populationSystem } from '../systems/PopulationSystem';
import { powerSystem } from '../systems/PowerSystem';
import { productionSystem } from '../systems/ProductionSystem';
import { techSystem } from '../systems/TechSystem';
import { workforceSystem } from '../systems/WorkforceSystem';
import type { FactionState, GameState } from './GameState';
import type { SimContext } from './SimContext';

/** Smoothing factor for displayed rates (per tick). */
const RATE_SMOOTHING = 0.1;

export function isSimulated(f: FactionState): boolean {
  return f.controller !== 'idle';
}

export function tickSimulation(state: GameState, ctx: SimContext, dt: number): void {
  for (const f of state.factions) if (isSimulated(f)) tickFaction(state, f, ctx, dt);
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
  populationSystem(f, ctx, dt);
  techSystem(f, ctx, dt);

  for (const res of ctx.config.resources) {
    const instant = ((f.resources[res.id] ?? 0) - (before[res.id] ?? 0)) / dt;
    const prev = f.derived.rates[res.id] ?? instant;
    f.derived.rates[res.id] = prev + (instant - prev) * RATE_SMOOTHING;
  }
}
