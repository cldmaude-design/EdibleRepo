/**
 * The default config, assembled from /data/*.json at build time.
 * Swap or extend these imports to load mods / scenarios.
 */
import resources from '../../data/resources.json';
import buildings from '../../data/buildings.json';
import tiers from '../../data/techTiers.json';
import map from '../../data/map.json';
import factions from '../../data/factions.json';
import rules from '../../data/rules.json';
import { buildConfig, type RawConfig } from './ConfigRegistry';

// JSON imports are loosely typed (e.g. tuples become number[]); buildConfig validates them.
export const defaultConfig = buildConfig({ resources, buildings, tiers, map, factions, rules } as unknown as RawConfig);
