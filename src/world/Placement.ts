/**
 * Placement rules and building creation/removal on the grid.
 * Used by commands (authoritative) and by the UI (ghost preview).
 */
import type { GameConfig } from '../config/ConfigRegistry';
import type { BuildingDef } from '../config/schema';
import type { Building, BuildingPhase, GameState } from '../core/GameState';
import { missingFor } from '../core/Resources';
import { footprintTiles, tileAt, tileDistance } from './Grid';

export type Check = { ok: true } | { ok: false; reason: string };

export function territoryRadius(state: GameState, config: GameConfig): number {
  return config.tiers[state.tier].territoryRadius;
}

export function inTerritory(state: GameState, config: GameConfig, x: number, y: number): boolean {
  return tileDistance(x, y, state.map.core.x, state.map.core.y) <= territoryRadius(state, config);
}

export function buildingCount(state: GameState, defId: string): number {
  let n = 0;
  for (const b of Object.values(state.buildings)) if (b.defId === defId || b.upgradeTarget === defId) n++;
  return n;
}

export function resourceNames(config: GameConfig, ids: string[]): string {
  return ids.map((id) => config.resourceById.get(id)?.name ?? id).join(', ');
}

/**
 * Can `defId` be placed with its top-left at (x, y)?
 * `ignoreCost` lets the UI show terrain validity separately from affordability.
 */
export function checkPlacement(
  state: GameState, config: GameConfig, defId: string, x: number, y: number, ignoreCost = false,
): Check {
  const def = config.buildingById.get(defId);
  if (!def) return { ok: false, reason: `Unknown building "${defId}"` };
  if (!def.buildable) return { ok: false, reason: `${def.name} can't be built directly` };
  if (def.tier > state.tier) return { ok: false, reason: `Requires ${config.tiers[def.tier].name}` };
  if (def.maxCount !== undefined && buildingCount(state, defId) >= def.maxCount) {
    return { ok: false, reason: `Limit of ${def.maxCount} reached` };
  }

  const [w, h] = def.footprint;
  let nodeTiles = 0;
  for (const p of footprintTiles(x, y, w, h)) {
    const tile = tileAt(state.map, p.x, p.y);
    if (!tile) return { ok: false, reason: 'Out of bounds' };
    if (!config.terrainById.get(tile.terrain)?.buildable) return { ok: false, reason: 'Unbuildable terrain' };
    if (tile.buildingId !== null) return { ok: false, reason: 'Tile occupied' };
    if (!inTerritory(state, config, p.x, p.y)) return { ok: false, reason: 'Outside city-state territory' };
    if (def.requiresNode && tile.node?.type === def.requiresNode && tile.node.amount > 0) nodeTiles++;
  }
  if (def.requiresNode && nodeTiles === 0) {
    return { ok: false, reason: `Must cover a ${config.nodeTypeById.get(def.requiresNode)?.name ?? def.requiresNode}` };
  }
  if (!ignoreCost) {
    const missing = missingFor(state, def.cost);
    if (missing.length) return { ok: false, reason: `Not enough ${resourceNames(config, missing)}` };
  }
  return { ok: true };
}

/** Inserts a building and marks its tiles occupied. Does no validation or payment. */
export function createBuilding(state: GameState, def: BuildingDef, x: number, y: number, phase: BuildingPhase): Building {
  const b: Building = {
    id: state.nextBuildingId++,
    defId: def.id,
    x, y, phase,
    progress: 0,
    upgradeTarget: null,
    enabled: true,
    assignedWorkers: 0,
    efficiency: 0,
    status: [],
  };
  state.buildings[b.id] = b;
  for (const p of footprintTiles(x, y, def.footprint[0], def.footprint[1])) {
    tileAt(state.map, p.x, p.y)!.buildingId = b.id;
  }
  return b;
}

export function removeBuilding(state: GameState, def: BuildingDef, b: Building): void {
  for (const p of footprintTiles(b.x, b.y, def.footprint[0], def.footprint[1])) {
    const t = tileAt(state.map, p.x, p.y);
    if (t && t.buildingId === b.id) t.buildingId = null;
  }
  delete state.buildings[b.id];
}
