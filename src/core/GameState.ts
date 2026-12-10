/**
 * The single, plain-data, JSON-serializable game state.
 *
 * Rules for this object:
 *  - Only systems (src/systems) and commands (src/commands) mutate it.
 *  - Renderer and UI only read it.
 *  - No class instances, functions or Maps, so save/load is JSON.stringify/parse.
 */

export type BuildingPhase = 'constructing' | 'upgrading' | 'active';

export type BuildingStatus =
  | 'noWorkers'
  | 'understaffed'
  | 'lowPower'
  | 'noInput'
  | 'depleted'
  | 'disabled';

export interface Building {
  id: number;
  defId: string;
  /** Top-left tile of the footprint. */
  x: number;
  y: number;
  phase: BuildingPhase;
  /** Seconds of construction completed (constructing/upgrading). */
  progress: number;
  /** Target def while upgrading. */
  upgradeTarget: string | null;
  /** Player toggle; disabled buildings release their workers. */
  enabled: boolean;
  /** Written by WorkforceSystem each tick. */
  assignedWorkers: number;
  /** 0..1 output multiplier from the last tick (for UI/overlays). */
  efficiency: number;
  status: BuildingStatus[];
}

export interface NodeInstance {
  type: string;
  amount: number;
  max: number;
}

export interface Tile {
  terrain: string;
  node: NodeInstance | null;
  buildingId: number | null;
}

export interface MapState {
  width: number;
  height: number;
  seed: number;
  /** Row-major: index = y * width + x. */
  tiles: Tile[];
  /** Center tile of the city-state core; territory is measured from here. */
  core: { x: number; y: number };
}

export interface ResearchState {
  targetTier: number;
  progress: number;
  duration: number;
}

/** Values recomputed every tick from the rest of the state. Kept for UI and later systems. */
export interface DerivedStats {
  housing: number;
  storageCap: number;
  power: { supply: number; demand: number; satisfaction: number };
  workforce: { total: number; employed: number; demand: number };
  /** Smoothed net change per second, per resource. */
  rates: Record<string, number>;
  starving: boolean;
}

export interface GameState {
  version: 1;
  tick: number;
  /** Game-seconds elapsed. */
  time: number;
  map: MapState;
  /** Keyed by id; integer keys iterate in ascending (build) order, which keeps the sim deterministic. */
  buildings: Record<number, Building>;
  nextBuildingId: number;
  resources: Record<string, number>;
  population: number;
  tier: number;
  research: ResearchState | null;
  derived: DerivedStats;
  debug: { instantBuild: boolean };
}

export function emptyDerived(): DerivedStats {
  return {
    housing: 0,
    storageCap: 0,
    power: { supply: 0, demand: 0, satisfaction: 1 },
    workforce: { total: 0, employed: 0, demand: 0 },
    rates: {},
    starving: false,
  };
}

/** Buildings in deterministic (id) order. */
export function buildingList(state: GameState): Building[] {
  return Object.values(state.buildings);
}
