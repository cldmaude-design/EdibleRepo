/** Advances the active tier research; the cost was paid when it started. */
import type { GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';

export function techSystem(state: GameState, ctx: SimContext, dt: number): void {
  const r = state.research;
  if (!r) return;
  r.progress += dt;
  if (r.progress >= r.duration) advanceTier(state, ctx, r.targetTier);
}

export function advanceTier(state: GameState, ctx: SimContext, tier: number): void {
  state.tier = tier;
  state.research = null;
  ctx.events.emit('tierAdvanced', { tier });
}
