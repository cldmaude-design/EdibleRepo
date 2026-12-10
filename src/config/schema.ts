/**
 * Type definitions for the data-driven game config (/data/*.json).
 *
 * Everything the simulation knows about resources, buildings, tech tiers and
 * map generation comes from these definitions. Adding a new building or
 * resource should only require editing JSON, never simulation code.
 */

export type ResourceId = string;
/** A sparse map of resource -> amount (costs) or resource -> amount/sec (rates). */
export type ResourceAmounts = Record<ResourceId, number>;

export interface ResourceDef {
  id: ResourceId;
  name: string;
  /** Short glyph shown in the HUD. */
  icon: string;
  color: string;
  /** Capped resources are limited by storage capacity (base + depots). */
  capped: boolean;
  /** Amount at game start. */
  start?: number;
}

export type BuildingCategory =
  | 'core'
  | 'residential'
  | 'food'
  | 'extraction'
  | 'power'
  | 'industry'
  | 'commerce'
  | 'research'
  | 'logistics';

export interface BuildingDef {
  id: string;
  name: string;
  category: BuildingCategory;
  description?: string;
  /** Tech tier index required to build/upgrade into this building. */
  tier: number;
  /** False for upgrade-only buildings and the core. */
  buildable: boolean;
  maxCount?: number;
  /** Size in tiles: [width along x, height along y]. */
  footprint: [number, number];

  cost: ResourceAmounts;
  /** Seconds of fully-staffed construction. */
  buildTime: number;
  /** Workers needed on the construction site (defaults to rules.defaultBuilders). */
  builders?: number;

  /** Jobs provided when active. Output scales with the fraction filled. */
  workers: number;
  /** Overrides rules.categoryPriority for workforce allocation. */
  priority?: number;

  housing?: number;
  /** Positive = generates power (scaled by staffing), negative = consumes. */
  power?: number;
  /** Per-second rates at 100% efficiency. */
  produces?: ResourceAmounts;
  consumes?: ResourceAmounts;
  /** Per-second costs paid regardless of efficiency. */
  upkeep?: ResourceAmounts;
  /** Extra capacity added to every capped resource. */
  storage?: number;
  /** Footprint must cover at least one tile with this node type. */
  requiresNode?: string;
  upgradesTo?: string;

  /** Rendering hints only; the simulation ignores these. */
  visual: { color: string; height: number };
}

export interface TechTierDef {
  id: string;
  index: number;
  name: string;
  description: string;
  cost: ResourceAmounts;
  /** Seconds of research after paying the cost. */
  researchTime: number;
  /** Buildable radius (in tiles) around the core while at this tier. */
  territoryRadius: number;
}

export interface TerrainDef {
  id: string;
  name: string;
  color: string;
  buildable: boolean;
}

export interface NodeTypeDef {
  id: string;
  name: string;
  color: string;
  /** Depleting nodes lose amount as their extractor produces. */
  depletes: boolean;
  amount: [number, number];
  clusters: number;
  clusterSize: [number, number];
  /** How many of the clusters are guaranteed to spawn near the core... */
  nearCore: number;
  /** ...at a distance within this range (tiles). */
  nearCoreRadius: [number, number];
}

export interface MapConfig {
  width: number;
  height: number;
  seed: number;
  coreBuilding: string;
  noiseScale: number;
  waterLevel: number;
  mountainLevel: number;
  clearRadiusAroundCore: number;
  terrains: TerrainDef[];
  nodeTypes: NodeTypeDef[];
}

export interface Rules {
  /** Simulation ticks per game-second. */
  tickRate: number;
  /** Safety cap so a long frame (or 8x speed) can't stall the browser. */
  maxTicksPerFrame: number;
  startPopulation: number;
  foodResource: ResourceId;
  foodPerPopPerSec: number;
  growthPerSec: number;
  starvationPerSec: number;
  emigrationPerSec: number;
  baseStorage: number;
  defaultBuilders: number;
  /** Fraction of cost returned on demolish. */
  demolishRefund: number;
  /** Higher priority categories get workers first. Construction always comes first. */
  categoryPriority: Partial<Record<BuildingCategory, number>>;
}
