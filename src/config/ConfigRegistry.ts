/**
 * Builds a validated, indexed GameConfig from raw JSON definitions.
 *
 * Validation focuses on cross-references (unknown resource ids, broken
 * upgrade chains, bad tiers) because those are the mistakes JSON editing
 * makes easy and that otherwise surface as confusing runtime bugs.
 */
import type {
  BuildingDef,
  FactionDef,
  MapConfig,
  NodeTypeDef,
  ResourceAmounts,
  ResourceDef,
  Rules,
  TechTierDef,
  TerrainDef,
} from './schema';

export interface RawConfig {
  resources: ResourceDef[];
  buildings: BuildingDef[];
  tiers: TechTierDef[];
  map: MapConfig;
  factions: FactionDef[];
  rules: Rules;
}

export interface GameConfig extends Readonly<RawConfig> {
  readonly resourceById: ReadonlyMap<string, ResourceDef>;
  readonly buildingById: ReadonlyMap<string, BuildingDef>;
  readonly terrainById: ReadonlyMap<string, TerrainDef>;
  readonly nodeTypeById: ReadonlyMap<string, NodeTypeDef>;
}

export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid game config:\n  - ${problems.join('\n  - ')}`);
  }
}

function indexById<T extends { id: string }>(items: T[], kind: string, problems: string[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    if (!item.id) problems.push(`${kind} without an id`);
    else if (map.has(item.id)) problems.push(`duplicate ${kind} id "${item.id}"`);
    else map.set(item.id, item);
  }
  return map;
}

export function buildConfig(raw: RawConfig): GameConfig {
  const problems: string[] = [];
  const resourceById = indexById(raw.resources, 'resource', problems);
  const buildingById = indexById(raw.buildings, 'building', problems);
  const terrainById = indexById(raw.map.terrains, 'terrain', problems);
  const nodeTypeById = indexById(raw.map.nodeTypes, 'node type', problems);

  const checkAmounts = (where: string, amounts: ResourceAmounts | undefined) => {
    if (!amounts) return;
    for (const [id, v] of Object.entries(amounts)) {
      if (!resourceById.has(id)) problems.push(`${where}: unknown resource "${id}"`);
      if (typeof v !== 'number' || !(v >= 0)) problems.push(`${where}: "${id}" must be a non-negative number`);
    }
  };

  // Tiers must be listed in order 0..n-1.
  raw.tiers.forEach((t, i) => {
    if (t.index !== i) problems.push(`tier "${t.id}" has index ${t.index}, expected ${i}`);
    checkAmounts(`tier "${t.id}" cost`, t.cost);
  });

  for (const b of raw.buildings) {
    const where = `building "${b.id}"`;
    const [w, h] = b.footprint ?? [];
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1) {
      problems.push(`${where}: footprint must be two positive integers`);
    }
    if (!(b.tier >= 0 && b.tier < raw.tiers.length)) problems.push(`${where}: tier ${b.tier} does not exist`);
    if (!(b.workers >= 0)) problems.push(`${where}: workers must be >= 0`);
    if (!(b.buildTime >= 0)) problems.push(`${where}: buildTime must be >= 0`);
    checkAmounts(`${where} cost`, b.cost);
    checkAmounts(`${where} produces`, b.produces);
    checkAmounts(`${where} consumes`, b.consumes);
    checkAmounts(`${where} upkeep`, b.upkeep);
    if (b.requiresNode && !nodeTypeById.has(b.requiresNode)) {
      problems.push(`${where}: unknown node type "${b.requiresNode}"`);
    }
    if (b.upgradesTo) {
      const target = buildingById.get(b.upgradesTo);
      if (!target) problems.push(`${where}: upgradesTo unknown building "${b.upgradesTo}"`);
      else {
        if (target.footprint[0] !== w || target.footprint[1] !== h) {
          problems.push(`${where}: upgrade target "${target.id}" must have the same footprint`);
        }
        if (target.tier < b.tier) problems.push(`${where}: upgrade target "${target.id}" is a lower tier`);
      }
    }
  }

  const core = buildingById.get(raw.map.coreBuilding);
  if (!core) problems.push(`map.coreBuilding "${raw.map.coreBuilding}" is not a building`);
  if (!resourceById.has(raw.rules.foodResource)) {
    problems.push(`rules.foodResource "${raw.rules.foodResource}" is not a resource`);
  }
  if (!terrainById.size) problems.push('map needs at least one terrain');

  // Map options and factions.
  const m = raw.map;
  const [minCores, maxCores] = m.coreCount ?? [];
  if (!(Number.isInteger(minCores) && minCores >= 1 && maxCores >= minCores)) problems.push('map.coreCount must be [min, max] with 1 <= min <= max');
  if (raw.factions.length < maxCores) problems.push(`need at least ${maxCores} factions for map.coreCount, found ${raw.factions.length}`);
  for (const [key, size] of Object.entries(m.sizes ?? {})) {
    if (!Number.isInteger(size) || size < 24) problems.push(`map.sizes.${key} must be an integer >= 24`);
  }
  if (!m.sizes?.[m.defaults?.size]) problems.push(`map.defaults.size "${m.defaults?.size}" is not in map.sizes`);
  if (!m.abundance?.[m.defaults?.resources]) problems.push(`map.defaults.resources "${m.defaults?.resources}" is not in map.abundance`);
  if (!(m.defaults?.cores >= minCores && m.defaults?.cores <= maxCores)) problems.push('map.defaults.cores is outside map.coreCount');
  if (!(raw.rules.tickRate > 0)) problems.push('rules.tickRate must be > 0');

  if (problems.length) throw new ConfigError(problems);

  return { ...raw, resourceById, buildingById, terrainById, nodeTypeById };
}

/** Lookup that fails loudly: a missing def at runtime is always a bug. */
export function getBuildingDef(config: GameConfig, id: string): BuildingDef {
  const def = config.buildingById.get(id);
  if (!def) throw new Error(`Unknown building def "${id}"`);
  return def;
}
