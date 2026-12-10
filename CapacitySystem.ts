/**
 * Recomputes housing and storage capacity from the current buildings.
 * Residents stay in a building while it's being upgraded, so housing counts
 * every building that isn't a fresh construction site.
 */
import { buildingsOf, type FactionState, type GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { defOf } from './helpers';

export function capacitySystem(state: GameState, f: FactionState, ctx: SimContext): void {
  let housing = 0;
  let storage = ctx.config.rules.baseStorage;
  for (const b of buildingsOf(state, f.id)) {
    if (b.phase === 'constructing') continue;
    const def = defOf(ctx.config, b);
    housing += def.housing ?? 0;
    if (b.phase === 'active') storage += def.storage ?? 0;
  }
  f.derived.housing = housing;
  f.derived.storageCap = storage;
}
