/**
 * Territory, placement rules and building creation/removal on the grid.
 * Used by commands (authoritative) and by the UI (ghost preview).
 */
import type { GameConfig } from '../config/ConfigRegistry';
import type { BuildingDef } from '../config/schema';
import type { Building, BuildingPhase, FactionState, GameState } from '../core/GameState';
import { missingFor } from '../core/Resources';
import { footprintTiles, tileAt, tileDistance } from './Grid';

export type Check = { ok: true } | { ok: false; reason: string };

export function territoryRadius(faction: FactionState, config: GameConfig): number {
  return config.tiers[faction.tier].territoryRadius;
}

/**
 * Which faction owns this tile? A tile belongs to the nearest core whose
 * radius reaches it (ties go to the lower faction id), so territories never
 * overlap even as tiers expand them.
 */
export function territoryOwner(state: GameState, config: GameConfig, x: number, y: number): number | null {
  let best: number | null = null;
  let bestDist = Infinity;
  for (const f of state.factions) {
    const d = tileDistance(x, y, f.core.x, f.core.y);
    if (d <= territoryRadius(f, config) && d < bestDist) {
      best = f.id;
      bestDist = d;
    }
  }
  // Conquered castles' lands belong to their conqueror.
  for (let i = 0; best !== null && i < 8 && state.factions[best].conqueredBy != null; i++) best = state.factions[best].conqueredBy;
  return best;
}

export function inTerritory(state: GameState, config: GameConfig, factionId: number, x: number, y: number): boolean {
  return territoryOwner(state, config, x, y) === factionId;
}

export function buildingCount(state: GameState, factionId: number, defId: string): number {
  let n = 0;
  for (const b of Object.values(state.buildings)) {
    if (b.owner === factionId && (b.defId === defId || b.upgradeTarget === defId)) n++;
  }
  return n;
}

export function resourceNames(config: GameConfig, ids: string[]): string {
  return ids.map((id) => config.resourceById.get(id)?.name ?? id).join(', ');
}

/**
 * Can `factionId` place `defId` with its top-left at (x, y)?
 * `ignoreCost` checks only the location (used by tests and tools).
 */
export function checkPlacement(
  state: GameState, config: GameConfig, factionId: number, defId: string, x: number, y: number, ignoreCost = false,
): Check {
  const faction = state.factions[factionId];
  const def = config.buildingById.get(defId);
  if (!faction) return { ok: false, reason: 'Unknown faction' };
  if (!def) return { ok: false, reason: `Unknown building "${defId}"` };
  if (!def.buildable) return { ok: false, reason: `${def.name} can't be built directly` };
  if (def.tier > faction.tier) return { ok: false, reason: `Requires ${config.tiers[def.tier].name}` };
  if (def.maxCount !== undefined && buildingCount(state, factionId, defId) >= def.maxCount) {
    return { ok: false, reason: `Limit of ${def.maxCount} reached` };
  }

  if (def.house && def.house !== faction.house) return { ok: false, reason: `Only ${config.factions.find((h) => h.id === def.house)?.name ?? def.house} can build this` };
  if (def.landmark !== undefined) {
    if (def.landmark <= faction.tier) return { ok: false, reason: 'You have already reached this age' };
    if (def.landmark > faction.tier + 1) return { ok: false, reason: `Reach the ${config.tiers[def.landmark - 1].name} first` };
    if (Object.values(state.buildings).some((b) => b.owner === factionId && config.buildingById.get(b.defId)?.landmark === def.landmark)) {
      return { ok: false, reason: 'Only one landmark per age' };
    }
  }

  const [w, h] = def.footprint;
  let nodeTiles = 0;
  for (const p of footprintTiles(x, y, w, h)) {
    const tile = tileAt(state.map, p.x, p.y);
    if (!tile) return { ok: false, reason: 'Out of bounds' };
    if (!config.terrainById.get(tile.terrain)?.buildable) return { ok: false, reason: 'Unbuildable terrain' };
    if (tile.buildingId !== null) return { ok: false, reason: 'Tile occupied' };
    const owner = territoryOwner(state, config, p.x, p.y);
    if (owner === null) return { ok: false, reason: 'Outside your lands' };
    if (owner !== factionId) return { ok: false, reason: `Claimed by ${state.factions[owner].name}` };
    if (def.requiresNode && tile.node?.type === def.requiresNode && tile.node.amount > 0) nodeTiles++;
  }
  if (def.requiresNode && nodeTiles === 0) {
    return { ok: false, reason: `Must cover a ${config.nodeTypeById.get(def.requiresNode)?.name ?? def.requiresNode}` };
  }
  if (!ignoreCost) {
    const missing = missingFor(faction.resources, def.cost);
    if (missing.length) return { ok: false, reason: `Not enough ${resourceNames(config, missing)}` };
  }
  return { ok: true };
}

/** Inserts a building and marks its tiles occupied. Does no validation or payment. */
export function createBuilding(
  state: GameState, owner: number, def: BuildingDef, x: number, y: number, phase: BuildingPhase,
): Building {
  const b: Building = {
    id: state.nextBuildingId++,
    owner,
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
