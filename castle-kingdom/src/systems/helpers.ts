/** Small shared queries used by multiple systems. Pure: they never mutate state. */
import type { GameConfig } from '../config/ConfigRegistry';
import { getBuildingDef } from '../config/ConfigRegistry';
import type { BuildingDef } from '../config/schema';
import type { Building, GameState, NodeInstance } from '../core/GameState';
import type { Stockpile } from '../core/Resources';
import { footprintTiles, tileAt } from '../world/Grid';

export function defOf(config: GameConfig, b: Building): BuildingDef {
  return getBuildingDef(config, b.defId);
}

/** The def being built on a construction/upgrade site. */
export function siteDefOf(config: GameConfig, b: Building): BuildingDef {
  return getBuildingDef(config, b.upgradeTarget ?? b.defId);
}

export function isSite(b: Building): boolean {
  return b.phase === 'constructing' || b.phase === 'upgrading';
}

export function buildersFor(config: GameConfig, def: BuildingDef): number {
  return def.builders ?? config.rules.defaultBuilders;
}

/** Workers this building wants this tick. */
export function jobDemand(config: GameConfig, b: Building): number {
  if (isSite(b)) return buildersFor(config, siteDefOf(config, b));
  return b.enabled ? defOf(config, b).workers : 0;
}

/** Fraction of jobs filled; buildings without jobs are always fully staffed. */
export function staffing(def: BuildingDef, b: Building): number {
  return def.workers > 0 ? b.assignedWorkers / def.workers : 1;
}

/** 0..1: how much of this tick's input demand the stockpile can cover. */
export function inputFactor(stock: Stockpile, def: BuildingDef, dt: number): number {
  let f = 1;
  for (const [id, rate] of Object.entries(def.consumes ?? {})) {
    if (rate <= 0) continue;
    f = Math.min(f, (stock[id] ?? 0) / (rate * dt));
  }
  return Math.max(0, Math.min(1, f));
}

/** Non-empty node tiles of the required type under the building. */
export function activeNodes(state: GameState, def: BuildingDef, b: Building): NodeInstance[] {
  if (!def.requiresNode) return [];
  const out: NodeInstance[] = [];
  for (const p of footprintTiles(b.x, b.y, def.footprint[0], def.footprint[1])) {
    const node = tileAt(state.map, p.x, p.y)?.node;
    if (node && node.type === def.requiresNode && node.amount > 0) out.push(node);
  }
  return out;
}
