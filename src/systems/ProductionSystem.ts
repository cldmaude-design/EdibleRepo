/**
 * Runs every active building's production for one tick.
 *
 * efficiency = staffing x power factor x input factor x node factor
 *
 * Outputs and inputs scale with efficiency; upkeep is always paid.
 * Extractors deplete the nodes beneath them 1:1 with output.
 */
import type { BuildingStatus, GameState } from '../core/GameState';
import type { SimContext } from '../core/SimContext';
import { grant } from '../core/Resources';
import { footprintTiles, tileAt } from '../world/Grid';
import { activeNodes, defOf, inputFactor, staffing } from './helpers';

export function productionSystem(state: GameState, ctx: SimContext, dt: number): void {
  const { config } = ctx;
  const powerSat = state.derived.power.satisfaction;

  for (const b of Object.values(state.buildings)) {
    if (b.phase !== 'active') continue;
    const def = defOf(config, b);
    const status: BuildingStatus[] = [];

    // Upkeep is due even for idle or disabled buildings (mothballing still costs money).
    if (def.upkeep) {
      for (const [id, rate] of Object.entries(def.upkeep)) {
        state.resources[id] = Math.max(0, (state.resources[id] ?? 0) - rate * dt);
      }
    }

    if (!b.enabled) {
      b.efficiency = 0;
      b.status = ['disabled'];
      continue;
    }

    const staff = staffing(def, b);
    if (def.workers > 0 && b.assignedWorkers === 0) status.push('noWorkers');
    else if (staff < 1) status.push('understaffed');

    const powerFactor = (def.power ?? 0) < 0 ? powerSat : 1;
    if (powerFactor < 1) status.push('lowPower');

    const nodes = activeNodes(state, def, b);
    const nodeFactor = !def.requiresNode || nodes.length > 0 ? 1 : 0;
    if (nodeFactor === 0) status.push('depleted');

    const input = inputFactor(state, def, dt);
    if (input < 1) status.push('noInput');

    const eff = staff * powerFactor * nodeFactor * input;
    b.efficiency = eff;
    b.status = status;
    if (eff <= 0) continue;

    if (def.consumes) grant(state, def.consumes, -eff * dt);
    if (def.produces) {
      grant(state, def.produces, eff * dt);
      if (nodes.length && config.nodeTypeById.get(def.requiresNode!)?.depletes) {
        const produced = Object.values(def.produces).reduce((s, r) => s + r, 0) * eff * dt;
        depleteNodes(state, ctx, b.x, b.y, def.footprint, def.requiresNode!, produced / nodes.length);
      }
    }
  }

  // Clamp capped resources to storage; never let anything go negative.
  for (const res of config.resources) {
    let v = Math.max(0, state.resources[res.id] ?? 0);
    if (res.capped) v = Math.min(v, state.derived.storageCap);
    state.resources[res.id] = v;
  }
}

function depleteNodes(
  state: GameState, ctx: SimContext, x: number, y: number, fp: [number, number], type: string, perNode: number,
) {
  for (const p of footprintTiles(x, y, fp[0], fp[1])) {
    const node = tileAt(state.map, p.x, p.y)?.node;
    if (!node || node.type !== type || node.amount <= 0) continue;
    node.amount -= perNode;
    if (node.amount <= 0) {
      node.amount = 0;
      ctx.events.emit('nodeDepleted', { x: p.x, y: p.y, type });
    }
  }
}
