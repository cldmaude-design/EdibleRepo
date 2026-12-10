/** Builds the initial GameState: generated map, starting resources and the core. */
import type { GameConfig } from '../config/ConfigRegistry';
import { getBuildingDef } from '../config/ConfigRegistry';
import { capacitySystem } from '../systems/CapacitySystem';
import { powerSystem } from '../systems/PowerSystem';
import { workforceSystem } from '../systems/WorkforceSystem';
import { generateMap } from '../world/MapGenerator';
import { createBuilding } from '../world/Placement';
import { EventBus } from './EventBus';
import { emptyDerived, type GameState } from './GameState';

export function createNewGame(config: GameConfig, seed: number = config.map.seed): GameState {
  const map = generateMap(config, seed);
  const resources: Record<string, number> = {};
  for (const r of config.resources) resources[r.id] = r.start ?? 0;

  const state: GameState = {
    version: 1,
    tick: 0,
    time: 0,
    map,
    buildings: {},
    nextBuildingId: 1,
    resources,
    population: config.rules.startPopulation,
    tier: 0,
    research: null,
    derived: emptyDerived(),
    debug: { instantBuild: false },
  };

  const coreDef = getBuildingDef(config, config.map.coreBuilding);
  const [w, h] = coreDef.footprint;
  createBuilding(state, coreDef, map.core.x - Math.floor(w / 2), map.core.y - Math.floor(h / 2), 'active');

  // Prime derived values so the HUD is correct before the first tick (e.g. when starting paused).
  const ctx = { config, events: new EventBus() };
  capacitySystem(state, ctx);
  workforceSystem(state, ctx);
  powerSystem(state, ctx, 1 / config.rules.tickRate);
  return state;
}
