/**
 * Advances construction and upgrade sites. Progress per second equals the
 * fraction of builders assigned, so a site with no workers stalls.
 */
import type { Building, GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { buildersFor, isSite, siteDefOf } from './helpers';

export function constructionSystem(state: GameState, ctx: SimContext, dt: number): void {
  for (const b of Object.values(state.buildings)) {
    if (!isSite(b)) continue;
    const def = siteDefOf(ctx.config, b);
    const builders = buildersFor(ctx.config, def);
    const rate = builders > 0 ? b.assignedWorkers / builders : 1;
    b.efficiency = rate;
    b.status = b.assignedWorkers === 0 && builders > 0 ? ['noWorkers'] : [];
    b.progress += dt * rate;
    if (b.progress >= def.buildTime) completeConstruction(ctx, b);
  }
}

/** Finishes a site immediately. Also used by instant-build debug commands. */
export function completeConstruction(ctx: SimContext, b: Building): void {
  const wasUpgrade = b.phase === 'upgrading';
  if (b.upgradeTarget) b.defId = b.upgradeTarget;
  b.upgradeTarget = null;
  b.phase = 'active';
  b.progress = 0;
  b.status = [];
  ctx.events.emit(wasUpgrade ? 'upgradeCompleted' : 'constructionCompleted', { building: b });
}
