/**
 * Population eats food, grows toward housing capacity while fed, starves
 * when food runs out, and emigrates if housing is lost.
 */
import type { GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';

export function populationSystem(state: GameState, ctx: SimContext, dt: number): void {
  const r = ctx.config.rules;
  const food = r.foodResource;
  const need = state.population * r.foodPerPopPerSec * dt;
  const capacity = state.derived.housing;
  const wasStarving = state.derived.starving;

  if ((state.resources[food] ?? 0) >= need) {
    state.resources[food] -= need;
    state.derived.starving = false;
    if (state.population < capacity) state.population = Math.min(capacity, state.population + r.growthPerSec * dt);
  } else {
    state.resources[food] = 0;
    state.derived.starving = true;
    state.population -= r.starvationPerSec * dt;
  }

  if (state.population > capacity) {
    state.population = Math.max(capacity, state.population - r.emigrationPerSec * dt);
  }
  state.population = Math.max(0, state.population);

  if (state.derived.starving && !wasStarving) {
    ctx.events.emit('notice', { level: 'warn', message: 'Food has run out. The population is shrinking!' });
  }
}
