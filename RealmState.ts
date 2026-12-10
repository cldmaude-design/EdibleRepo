/**
 * Plain-data state for everything above a single economy: seasons, diplomacy,
 * armies, bandits, fires, crowns, crises and victory. JSON-serializable like
 * the rest of GameState.
 */
import type { LegacyPath } from '../core/GameState';

export type Stance = 'peace' | 'war' | 'alliance';
export type CrownId = 'gold' | 'sword' | 'faith';
export const CROWNS: CrownId[] = ['gold', 'sword', 'faith'];
export const PATHS: LegacyPath[] = ['economic', 'military', 'science', 'culture'];

export interface Army {
  id: number;
  owner: number;
  size: number;
  /** World position in tile units (float). */
  x: number;
  y: number;
  /** What it's marching on. */
  target: { kind: 'castle'; faction: number } | { kind: 'camp'; camp: number } | { kind: 'building'; building: number } | { kind: 'home' };
  phase: 'march' | 'siege' | 'return';
  /** 0..1 siege progress against a castle. */
  siege: number;
  /** -1 = bandits */
  bandit: boolean;
  strengthPer: number;
}

export interface Camp {
  id: number;
  x: number;
  y: number;
  strength: number;
  /** Game time of the next raid. */
  nextRaid: number;
}

export interface Fire { buildingId: number; until: number }

export interface Memory { a: number; b: number; text: string; t: number; delta: number }

export interface Offer {
  id: number;
  from: number;
  to: number;
  kind: 'trade' | 'alliance' | 'peace' | 'tribute';
  expires: number;
  amount?: number;
}

export interface CrisisOption { id: string; label: string; detail: string }

export interface Crisis {
  kind: 'plague' | 'famine' | 'revolt' | 'winter';
  title: string;
  text: string;
  options: CrisisOption[];
  /** Factions still to choose (AI choose at once). */
  pendingFor: number[];
  /** Ongoing effect end time (famine/winter). */
  until: number;
}

export interface Effect { faction: number; bonus: { prod?: Record<string, number>; growth?: number; strength?: number }; until: number; label: string }

export interface ChronicleEntry { t: number; text: string; faction: number }

export interface RealmState {
  relations: number[][];
  stance: Stance[][];
  trade: boolean[][];
  /** Game time until which war can't be redeclared after peace. */
  truce: number[][];
  /** Game time each war began. */
  warSince: number[][];
  memories: Memory[];
  offers: Offer[];
  nextOfferId: number;
  armies: Army[];
  nextArmyId: number;
  camps: Camp[];
  nextCampId: number;
  nextBanditTime: number;
  fires: Fire[];
  crowns: Record<CrownId, number>;
  /** Seconds each faction has held each crown. */
  crownTime: Record<CrownId, number[]>;
  /** Seconds the same faction has held all three at once. */
  tripleCrown: { faction: number; time: number };
  crisis: Crisis | null;
  /** Game times when the next crises fire. */
  crisisTimes: number[];
  effects: Effect[];
  /** Player decisions waiting for a modal. */
  pendingLegacy: boolean;
  winner: { faction: number; kind: string; text: string } | null;
  chronicle: ChronicleEntry[];
  /** Per-faction AI timers. */
  aiNext: number[];
  diploNext: number[];
}

export function createRealm(n: number, tempers: number[]): RealmState {
  const grid = <T,>(v: (a: number, b: number) => T) => Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => v(a, b)));
  return {
    relations: grid((a, b) => (a === b ? 100 : Math.round((tempers[a] + tempers[b]) / 2))),
    stance: grid(() => 'peace' as Stance),
    trade: grid(() => false),
    truce: grid(() => 0),
    warSince: grid(() => 0),
    memories: [],
    offers: [],
    nextOfferId: 1,
    armies: [],
    nextArmyId: 1,
    camps: [],
    nextCampId: 1,
    nextBanditTime: 150,
    fires: [],
    crowns: { gold: -1, sword: -1, faith: -1 },
    crownTime: { gold: Array(n).fill(0), sword: Array(n).fill(0), faith: Array(n).fill(0) },
    tripleCrown: { faction: -1, time: 0 },
    crisis: null,
    crisisTimes: [480, 1080, 1800],
    effects: [],
    pendingLegacy: false,
    winner: null,
    chronicle: [],
    aiNext: Array(n).fill(4),
    diploNext: Array(n).fill(60),
  };
}

// ---------------------------------------------------------------- calendar

export const DAY_SECONDS = 30;
export const SEASON_SECONDS = 120;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
/** Farm output multiplier per season. */
export const SEASON_FOOD = [1.0, 1.2, 1.4, 0.35];
/** Food eaten multiplier per season. */
export const SEASON_EAT = [1, 1, 1, 1.3];

export function seasonOf(time: number) {
  const i = Math.floor(time / SEASON_SECONDS) % 4;
  return { index: i, name: SEASONS[i], year: Math.floor(time / (SEASON_SECONDS * 4)) + 1, frac: (time % SEASON_SECONDS) / SEASON_SECONDS };
}

/** 0 = midnight, 0.5 = noon. */
export function dayFraction(time: number) {
  return ((time + DAY_SECONDS * 0.3) % DAY_SECONDS) / DAY_SECONDS;
}

/** Deterministic 0..1 random from the game state (no stored RNG needed). */
export function roll(seed: number, tick: number, salt: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 374761393) + Math.imul(tick, 668265263) + Math.imul(salt, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
