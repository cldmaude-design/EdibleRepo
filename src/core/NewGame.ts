/**
 * Builds the initial GameState from MapOptions: generated map, one faction
 * per core (index 0 = player, the rest idle rivals), starting resources.
 */
import type { GameConfig } from '../config/ConfigRegistry';
import { getBuildingDef } from '../config/ConfigRegistry';
import type { MapOptions } from '../config/schema';
import { capacitySystem } from '../systems/CapacitySystem';
import { powerSystem } from '../systems/PowerSystem';
import { workforceSystem } from '../systems/WorkforceSystem';
import { generateMap } from '../world/MapGenerator';
import { normalizeMapOptions } from '../world/MapOptions';
import { createBuilding } from '../world/Placement';
import { EventBus } from './EventBus';
import { emptyDerived, type FactionState, type GameState, SAVE_VERSION } from './GameState';

export function createNewGame(config: GameConfig, partialOptions: Partial<MapOptions> = {}): GameState {
  const options = normalizeMapOptions(config, partialOptions);
  const { map, cores } = generateMap(config, options);

  const factions: FactionState[] = cores.map((core, id) => {
    const resources: Record<string, number> = {};
    for (const r of config.resources) resources[r.id] = r.start ?? 0;
    const def = config.factions[id];
    return {
      id,
      name: def.name,
      color: def.color,
      controller: id === 0 ? 'player' : 'idle',
      core,
      resources,
      population: config.rules.startPopulation,
      tier: 0,
      research: null,
      derived: emptyDerived(),
    };
  });

  const state: GameState = {
    version: SAVE_VERSION,
    options,
    tick: 0,
    time: 0,
    map,
    buildings: {},
    nextBuildingId: 1,
    factions,
    playerId: 0,
    debug: { instantBuild: false },
  };

  const coreDef = getBuildingDef(config, config.map.coreBuilding);
  const [w, h] = coreDef.footprint;
  const ctx = { config, events: new EventBus() };
  for (const f of factions) {
    createBuilding(state, f.id, coreDef, f.core.x - Math.floor(w / 2), f.core.y - Math.floor(h / 2), 'active');
    // Prime derived values so the HUD/inspector are correct before the first tick.
    capacitySystem(state, f, ctx);
    workforceSystem(state, f, ctx);
    powerSystem(state, f, ctx, 1 / config.rules.tickRate);
  }
  return state;
}
