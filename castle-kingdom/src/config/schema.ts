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
  | 'logistics'
  | 'military'
  | 'landmark';

/** Lasting modifiers from houses, landmarks, legacies, crowns and crises. */
export interface Bonus {
  /** Output multipliers per resource, e.g. { food: 0.2 } = +20%. */
  prod?: ResourceAmounts;
  strength?: number;
  growth?: number;
  build?: number;
  trade?: number;
  defense?: number;
}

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
  /** Only this house may build it. */
  house?: string;
  /** Landmark: completing it advances the owner to this age. */
  landmark?: number;
  defense?: number;
  troopCap?: number;
  /** Caravans this building can keep on the road at full staffing (Markets). */
  caravans?: number;
  bonus?: Bonus;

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
  /** Extra clusters scattered anywhere, per 64x64 tiles of map (scaled by size and abundance). */
  clusters: number;
  clusterSize: [number, number];
  /** Clusters guaranteed near EVERY core (fair starts)... */
  nearCore: number;
  /** ...at a distance within this range (tiles). */
  nearCoreRadius: [number, number];
}

/** Multipliers applied to node generation by the "resources" map option. */
export interface AbundanceDef {
  clusters: number;
  clusterSize: number;
  amount: number;
}

/** Player-chosen settings for a new game (the setup screen). Serializable. */
export interface MapOptions {
  seed: number;
  /** Key into MapConfig.sizes. */
  size: string;
  /** Number of city-states, player included. */
  cores: number;
  /** 0..100: interpolates MapConfig.waterLevel. */
  water: number;
  /** 0..100: interpolates MapConfig.mountainLevel. */
  highlands: number;
  /** Key into MapConfig.abundance. */
  resources: string;
  /** Index into factions.json: the house the player leads. */
  house: number;
  /** Distant realms beyond the map edges that only trade (1-3). */
  realms: number;
}

export interface MapConfig {
  defaults: MapOptions;
  /** Square map edge length per size key. */
  sizes: Record<string, number>;
  /** Allowed [min, max] number of cores. */
  coreCount: [number, number];
  /** Cores sit on a ring around the map center; radius as a fraction of map size. */
  coreRingRadius: number;
  /** Noise thresholds at water/highlands = 0 and 100. */
  waterLevel: [number, number];
  mountainLevel: [number, number];
  abundance: Record<string, AbundanceDef>;
  coreBuilding: string;
  noiseScale: number;
  clearRadiusAroundCore: number;
  terrains: TerrainDef[];
  nodeTypes: NodeTypeDef[];
}

/** A city-state's identity. Index 0 is the player; the rest are rivals. */
export interface FactionDef {
  id: string;
  name: string;
  color: string;
  motto: string;
  trait: string;
  bonus: Bonus;
  unique: string;
  /** Starting attitude toward others: + friendly, - hostile. */
  temper: number;
  crest: { field: string; charge: string; pattern: string; symbol: string };
  lord: { skin: string; hair: string; beard: boolean };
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
