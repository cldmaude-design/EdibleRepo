/** Advances a faction's active tier research; the cost was paid when it started. */
import type { FactionState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';

export function techSystem(f: FactionState, ctx: SimContext, dt: number): void {
  const r = f.research;
  if (!r) return;
  r.progress += dt;
  if (r.progress >= r.duration) advanceTier(f, ctx, r.targetTier);
}

export function advanceTier(f: FactionState, ctx: SimContext, tier: number): void {
  f.tier = tier;
  f.research = null;
  ctx.events.emit('tierAdvanced', { factionId: f.id, tier });
}
