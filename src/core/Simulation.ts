/**
 * The tick pipeline. Order matters:
 *   capacity -> workforce -> power -> construction -> production -> population -> tech
 * Workforce runs before power because generator output depends on staffing.
 */
import { capacitySystem } from '../systems/CapacitySystem';
import { constructionSystem } from '../systems/ConstructionSystem';
import { populationSystem } from '../systems/PopulationSystem';
import { powerSystem } from '../systems/PowerSystem';
import { productionSystem } from '../systems/ProductionSystem';
import { techSystem } from '../systems/TechSystem';
import { workforceSystem } from '../systems/WorkforceSystem';
import type { GameState } from './GameState';
import type { SimContext } from './SimContext';

/** Smoothing factor for displayed rates (per tick). */
const RATE_SMOOTHING = 0.1;

export function tickSimulation(state: GameState, ctx: SimContext, dt: number): void {
  const before = { ...state.resources };

  capacitySystem(state, ctx);
  workforceSystem(state, ctx);
  powerSystem(state, ctx, dt);
  constructionSystem(state, ctx, dt);
  productionSystem(state, ctx, dt);
  populationSystem(state, ctx, dt);
  techSystem(state, ctx, dt);

  for (const res of ctx.config.resources) {
    const instant = ((state.resources[res.id] ?? 0) - (before[res.id] ?? 0)) / dt;
    const prev = state.derived.rates[res.id] ?? instant;
    state.derived.rates[res.id] = prev + (instant - prev) * RATE_SMOOTHING;
  }

  state.tick++;
  state.time += dt;
}
