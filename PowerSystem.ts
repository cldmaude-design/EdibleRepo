/**
 * Balances the power grid. Generators output in proportion to staffing and
 * fuel; when demand exceeds supply, every consumer is throttled by the same
 * satisfaction ratio (a city-wide brownout).
 */
import { buildingsOf, type FactionState, type GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { activeNodes, defOf, inputFactor, staffing } from './helpers';

export function powerSystem(state: GameState, f: FactionState, ctx: SimContext, dt: number): void {
  let supply = 0;
  let demand = 0;
  for (const b of buildingsOf(state, f.id)) {
    if (b.phase !== 'active' || !b.enabled) continue;
    const def = defOf(ctx.config, b);
    const power = def.power ?? 0;
    if (power > 0) {
      const nodeOk = !def.requiresNode || activeNodes(state, def, b).length > 0;
      supply += power * staffing(def, b) * inputFactor(f.resources, def, dt) * (nodeOk ? 1 : 0);
    } else if (power < 0) {
      demand += -power;
    }
  }
  const satisfaction = demand <= 0 ? 1 : Math.min(1, supply / demand);
  f.derived.power = { supply, demand, satisfaction };
}
