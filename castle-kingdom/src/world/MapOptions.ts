/** Validation and helpers for new-game MapOptions (shared by setup UI, saves and tests). */
import type { GameConfig } from '../config/ConfigRegistry';
import type { MapOptions } from '../config/schema';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Fill gaps with defaults and clamp everything into the ranges the config allows. */
export function normalizeMapOptions(config: GameConfig, partial: Partial<MapOptions> = {}): MapOptions {
  const m = config.map;
  const d = m.defaults;
  const o = { ...d, ...partial };
  const num = (v: unknown, fallback: number) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
  return {
    seed: Math.floor(num(o.seed, d.seed)) >>> 0,
    size: o.size in m.sizes ? o.size : d.size,
    cores: clamp(Math.round(num(o.cores, d.cores)), m.coreCount[0], m.coreCount[1]),
    water: clamp(num(o.water, d.water), 0, 100),
    highlands: clamp(num(o.highlands, d.highlands), 0, 100),
    resources: o.resources in m.abundance ? o.resources : d.resources,
    house: clamp(Math.round(num(o.house, 0)), 0, config.factions.length - 1),
    realms: clamp(Math.round(num(o.realms, d.realms ?? 2)), 1, 3),
  };
}

/**
 * Turn whatever the player typed into a seed: digits are used as-is,
 * any other text is hashed (FNV-1a), so "my map" is a valid, repeatable seed.
 */
export function seedFromText(text: string): number {
  const t = text.trim();
  if (/^\d+$/.test(t)) return Number(t) >>> 0;
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}
