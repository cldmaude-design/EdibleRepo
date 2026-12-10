/**
 * Allocates the population to jobs.
 *
 * Order: construction sites first (so the city keeps growing), then active
 * buildings by priority (per-building override, else rules.categoryPriority),
 * ties broken by build order. Shortages are visible: low-priority buildings
 * stay understaffed until the population grows.
 */
import type { Building, GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { defOf, isSite, jobDemand } from './helpers';

const CONSTRUCTION_PRIORITY = 1000;

export function workforceSystem(state: GameState, ctx: SimContext): void {
  const { config } = ctx;
  const total = Math.floor(state.population);
  let remaining = total;
  let demand = 0;

  const jobs: { b: Building; need: number; priority: number }[] = [];
  for (const b of Object.values(state.buildings)) {
    const need = jobDemand(config, b);
    b.assignedWorkers = 0;
    if (need <= 0) continue;
    const def = defOf(config, b);
    const priority = isSite(b)
      ? CONSTRUCTION_PRIORITY
      : def.priority ?? config.rules.categoryPriority[def.category] ?? 0;
    jobs.push({ b, need, priority });
  }
  jobs.sort((a, z) => z.priority - a.priority || a.b.id - z.b.id);

  for (const job of jobs) {
    const give = Math.min(job.need, remaining);
    job.b.assignedWorkers = give;
    remaining -= give;
    demand += job.need;
  }

  state.derived.workforce = { total, employed: total - remaining, demand };
}
