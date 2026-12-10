/**
 * The single, plain-data, JSON-serializable game state.
 *
 * Rules for this object:
 *  - Only systems (src/systems) and commands (src/commands) mutate it.
 *  - Renderer and UI only read it.
 *  - No class instances, functions or Maps, so save/load is JSON.stringify/parse.
 */
import type { Bonus, MapOptions } from '../config/schema';
import type { RealmState } from '../realm/RealmState';
import type { TradeState } from '../realm/Trade';

export const SAVE_VERSION = 4;

export type BuildingPhase = 'constructing' | 'upgrading' | 'active';

export type BuildingStatus =
  | 'noWorkers'
  | 'understaffed'
  | 'lowPower'
  | 'noInput'
  | 'depleted'
  | 'disabled'
  | 'burning';

export interface Building {
  id: number;
  /** Faction id of the owning city-state. */
  owner: number;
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
  /** Set by bandit raids: game time the fire burns out. */
  fireUntil?: number;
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
}

export interface ResearchState {
  targetTier: number;
  progress: number;
  duration: number;
}

/** Values recomputed every tick from the rest of a faction's state. */
export interface DerivedStats {
  housing: number;
  storageCap: number;
  power: { supply: number; demand: number; satisfaction: number };
  workforce: { total: number; employed: number; demand: number };
  /** Smoothed net change per second, per resource, over the whole tick (trade and troop pay included). */
  rates: Record<string, number>;
  /** Smoothed change from buildings and people only (no trade): what the economy itself makes. */
  prodRates?: Record<string, number>;
  starving: boolean;
}

/**
 * Who drives a faction. 'idle' factions keep their state but are not
 * simulated; Phase 2 adds 'ai'.
 */
export type FactionController = 'player' | 'idle' | 'ai' | 'conquered';

/** One city-state: its own economy, tech tier and territory. */
export interface FactionState {
  /** Equals its index in GameState.factions. */
  id: number;
  name: string;
  color: string;
  controller: FactionController;
  /** Center tile of the faction's core; territory is measured from here. */
  core: { x: number; y: number };
  resources: Record<string, number>;
  population: number;
  tier: number;
  research: ResearchState | null;
  derived: DerivedStats;
  /** House id from factions.json (drives bonus, unique building, crest, portrait). */
  house: string;
  /** Recomputed every tick: house + landmarks + legacies + crowns + crisis effects. */
  mods: Required<Omit<Bonus, 'prod'>> & { prod: Record<string, number> };
  /** Soldiers at home (garrison). */
  troops: number;
  /** Faction that captured this castle, if any. */
  conqueredBy: number | null;
  stats: FactionStats;
  legacy: LegacyState;
  /** Game time the current age began. */
  ageStart: number;
}

export interface FactionStats {
  /** Total produced, all game, per resource. */
  earned: Record<string, number>;
  /** Produced this age (legacy paths). */
  ageEarned: Record<string, number>;
  battlesWon: number;
  ageBattlesWon: number;
  battlesLost: number;
  peakPopulation: number;
  /** Gold value of goods sold and bought through trade. */
  traded?: { sold: number; bought: number };
}

export type LegacyPath = 'economic' | 'military' | 'science' | 'culture';

export interface LegacyState {
  /** Milestones reached this age, per path (0..2). */
  progress: Record<LegacyPath, number>;
  /** Total milestones reached across all ages. */
  total: number;
  /** Unspent legacy points. */
  points: number;
  /** Legacy bonus ids chosen. */
  chosen: string[];
}

export interface GameState {
  version: typeof SAVE_VERSION;
  /** The settings this game was generated with. */
  options: MapOptions;
  tick: number;
  /** Game-seconds elapsed. */
  time: number;
  map: MapState;
  /** Keyed by id; integer keys iterate in ascending (build) order, which keeps the sim deterministic. */
  buildings: Record<number, Building>;
  nextBuildingId: number;
  factions: FactionState[];
  /** Faction the local human controls. */
  playerId: number;
  debug: { instantBuild: boolean };
  realm: RealmState;
  /** Distant realms, trade routes and caravans on the road. */
  trade: TradeState;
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

/** A faction's buildings in deterministic (id) order. */
export function buildingsOf(state: GameState, factionId: number): Building[] {
  return Object.values(state.buildings).filter((b) => b.owner === factionId);
}

export function playerOf(state: GameState): FactionState {
  return state.factions[state.playerId];
}
