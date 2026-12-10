/**
 * Population eats food, grows toward housing capacity while fed, starves
 * when food runs out, and emigrates if housing is lost.
 */
import type { FactionState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';

export function populationSystem(f: FactionState, ctx: SimContext, dt: number, eat = 1): void {
  const r = ctx.config.rules;
  const food = r.foodResource;
  const need = f.population * r.foodPerPopPerSec * dt * eat;
  const capacity = f.derived.housing;
  const wasStarving = f.derived.starving;

  if ((f.resources[food] ?? 0) >= need) {
    f.resources[food] -= need;
    f.derived.starving = false;
    if (f.population < capacity) f.population = Math.min(capacity, f.population + r.growthPerSec * Math.max(0.1, 1 + (f.mods?.growth ?? 0)) * dt);
  } else {
    f.resources[food] = 0;
    f.derived.starving = true;
    f.population -= r.starvationPerSec * dt;
  }

  if (f.population > capacity) {
    f.population = Math.max(capacity, f.population - r.emigrationPerSec * dt);
  }
  f.population = Math.max(0, f.population);

  if (f.derived.starving && !wasStarving) {
    ctx.events.emit('notice', { factionId: f.id, level: 'warn', message: 'Food has run out. The population is shrinking!' });
  }
}
