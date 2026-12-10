/**
 * Headless simulation tests: no DOM, no canvas. If these pass, the sim
 * layer is fully decoupled from rendering.
 */
import { describe, expect, it } from 'vitest';
import { buildConfig, ConfigError, type RawConfig } from '../src/config/ConfigRegistry';
import { defaultConfig } from '../src/config/defaultConfig';
import { Game } from '../src/core/Game';
import type { GameState } from '../src/core/GameState';
import { tileAt, tileDistance } from '../src/world/Grid';
import { generateMap } from '../src/world/MapGenerator';
import { normalizeMapOptions, seedFromText } from '../src/world/MapOptions';
import { checkPlacement, territoryOwner } from '../src/world/Placement';

const config = defaultConfig;

/** Run n game-seconds. */
function run(game: Game, seconds: number) {
  const ticks = Math.round(seconds * config.rules.tickRate);
  for (let i = 0; i < ticks; i++) game.loop.step();
}

/** First valid top-left spot for a faction's building, scanning outward from its core. */
function findSpot(state: GameState, defId: string, factionId = state.playerId): { x: number; y: number } {
  const { x: cx, y: cy } = state.factions[factionId].core;
  for (let r = 0; r < 30; r++) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (checkPlacement(state, config, factionId, defId, x, y, true).ok) return { x, y };
      }
    }
  }
  throw new Error(`no spot for ${defId}`);
}

function place(game: Game, defId: string) {
  const spot = findSpot(game.state, defId);
  const res = game.dispatch({ type: 'placeBuilding', defId, ...spot });
  expect(res).toMatchObject({ ok: true });
  return game.state.buildings[(res as { buildingId: number }).buildingId];
}

describe('config', () => {
  it('default data validates', () => {
    expect(config.buildingById.size).toBeGreaterThan(5);
    expect(config.factions.length).toBeGreaterThanOrEqual(config.map.coreCount[1]);
  });

  it('reports broken cross-references', () => {
    const raw = structuredClone({ ...config }) as unknown as RawConfig;
    raw.buildings = [...config.buildings, { ...config.buildings[1], id: 'bad', cost: { unobtanium: 5 }, upgradesTo: 'nope' }];
    expect(() => buildConfig(raw)).toThrow(ConfigError);
  });
});

describe('map options', () => {
  it('normalizes and clamps options', () => {
    const o = normalizeMapOptions(config, { cores: 99, water: -5, size: 'huge', resources: 'nope' });
    expect(o.cores).toBe(config.map.coreCount[1]);
    expect(o.water).toBe(0);
    expect(o.size).toBe(config.map.defaults.size);
    expect(o.resources).toBe(config.map.defaults.resources);
  });

  it('turns text into stable seeds', () => {
    expect(seedFromText('42')).toBe(42);
    expect(seedFromText('my map')).toBe(seedFromText('my map'));
    expect(seedFromText('my map')).not.toBe(seedFromText('my map 2'));
  });

  it('respects map size', () => {
    for (const [key, size] of Object.entries(config.map.sizes)) {
      const { map } = generateMap(config, normalizeMapOptions(config, { size: key }));
      expect(map.width).toBe(size);
      expect(map.tiles).toHaveLength(size * size);
    }
  });

  it('water and highlands sliders change terrain mix', () => {
    const count = (water: number, highlands: number, terrain: string) =>
      generateMap(config, normalizeMapOptions(config, { water, highlands })).map.tiles.filter((t) => t.terrain === terrain).length;
    expect(count(100, 50, 'water')).toBeGreaterThan(count(0, 50, 'water'));
    expect(count(50, 100, 'mountain')).toBeGreaterThan(count(50, 0, 'mountain'));
  });

  it('resource abundance changes deposit count', () => {
    const nodes = (resources: string) =>
      generateMap(config, normalizeMapOptions(config, { resources })).map.tiles.filter((t) => t.node).length;
    expect(nodes('rich')).toBeGreaterThan(nodes('scarce'));
  });
});

describe('map & city-states', () => {
  it('is deterministic per options', () => {
    const a = new Game(config, { seed: 42, cores: 4 }).state, b = new Game(config, { seed: 42, cores: 4 }).state;
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it.each([2, 3, 4, 5])('places %i separated cores, each with its own faction and core building', (cores) => {
    for (const size of Object.keys(config.map.sizes)) {
      const s = new Game(config, { seed: 7, cores, size }).state;
      expect(s.factions).toHaveLength(cores);
      expect(Object.values(s.buildings)).toHaveLength(cores);
      expect(s.factions.filter((f) => f.controller === 'player')).toHaveLength(1);
      for (const f of s.factions) {
        const core = tileAt(s.map, f.core.x, f.core.y)!;
        expect(s.buildings[core.buildingId!].owner).toBe(f.id);
        expect(territoryOwner(s, config, f.core.x, f.core.y)).toBe(f.id);
        for (const g of s.factions) if (g !== f) expect(tileDistance(f.core.x, f.core.y, g.core.x, g.core.y)).toBeGreaterThan(8);
      }
    }
  });

  it('gives every city-state an ore deposit in its starting territory', () => {
    for (const seed of [1, 2, 3, 99, 1337]) {
      const g = new Game(config, { seed, cores: 5, size: 'small' });
      for (const f of g.state.factions) expect(() => findSpot(g.state, 'stripMine', f.id)).not.toThrow();
    }
  });

  it('forbids building in rival territory or on rival buildings', () => {
    const g = new Game(config, { cores: 2 });
    g.dispatch({ type: 'debugAddResources', amount: 5000 });
    const rivalSpot = findSpot(g.state, 'habBlock', 1);
    const res = g.dispatch({ type: 'placeBuilding', defId: 'habBlock', ...rivalSpot });
    expect(res).toMatchObject({ ok: false, reason: expect.stringContaining('Claimed by') });
    const rivalCore = Object.values(g.state.buildings).find((b) => b.owner === 1)!;
    expect(g.dispatch({ type: 'toggleBuilding', buildingId: rivalCore.id })).toMatchObject({ ok: false });
  });

  it('rivals stay idle', () => {
    const g = new Game(config, { cores: 3 });
    const before = JSON.stringify(g.state.factions.slice(1));
    run(g, 30);
    expect(JSON.stringify(g.state.factions.slice(1))).toEqual(before);
  });
});

describe('construction & economy', () => {
  it('pays cost, builds over time with workers, then produces', () => {
    const g = new Game(config);
    const credits = g.player.resources.credits;
    const farm = place(g, 'hydroFarm');
    expect(g.player.resources.credits).toBe(credits - 40);
    expect(farm.phase).toBe('constructing');

    run(g, 5);
    expect(farm.phase).toBe('constructing');
    run(g, 2);
    expect(farm.phase).toBe('active');

    const food = g.player.resources.food;
    run(g, 10);
    // Farm makes 2.5/s; 20 pop eat 0.8/s -> net positive.
    expect(g.player.resources.food).toBeGreaterThan(food);
  });

  it('rejects invalid placement without charging', () => {
    const g = new Game(config);
    const before = { ...g.player.resources };
    const res = g.dispatch({ type: 'placeBuilding', defId: 'habBlock', x: g.player.core.x, y: g.player.core.y });
    expect(res.ok).toBe(false);
    expect(g.player.resources).toEqual(before);
  });

  it('extractors must sit on nodes and deplete them', () => {
    const g = new Game(config);
    const mine = place(g, 'stripMine');
    run(g, 7);
    expect(mine.phase).toBe('active');
    const nodeTotal = () => {
      let t = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) t += tileAt(g.state.map, mine.x + dx, mine.y + dy)!.node?.amount ?? 0;
      return t;
    };
    const before = nodeTotal();
    run(g, 10);
    expect(nodeTotal()).toBeLessThan(before);
  });
});

describe('power & workforce', () => {
  it('brownout throttles consumers', () => {
    const g = new Game(config);
    g.dispatch({ type: 'debugSetInstantBuild', value: true });
    g.dispatch({ type: 'debugAddResources', amount: 5000 });
    for (let i = 0; i < 10; i++) place(g, 'habBlock'); // housing for the workers
    g.player.population = 200;
    // Core gives 15 power; 6 labs need 24.
    const labs = Array.from({ length: 6 }, () => place(g, 'researchLab'));
    run(g, 1);
    expect(g.player.derived.power.satisfaction).toBeLessThan(1);
    expect(labs[0].status).toContain('lowPower');
    expect(labs[0].efficiency).toBeLessThan(1);
  });

  it('allocates scarce workers by priority', () => {
    const g = new Game(config);
    g.dispatch({ type: 'debugSetInstantBuild', value: true });
    g.dispatch({ type: 'debugAddResources', amount: 5000 });
    const commerce = place(g, 'commerceHub'); // priority 40
    const farms = Array.from({ length: 4 }, () => place(g, 'hydroFarm')); // priority 80, 16 jobs
    g.player.population = 18;
    run(g, 0.2);
    expect(farms.every((f) => f.assignedWorkers === 4)).toBe(true);
    expect(commerce.assignedWorkers).toBe(2);
    expect(commerce.status).toContain('understaffed');
  });
});

describe('tech & upgrades', () => {
  it('research advances tier, expands territory and unlocks upgrades', () => {
    const g = new Game(config);
    g.dispatch({ type: 'debugAddResources', amount: 5000 });
    expect(g.dispatch({ type: 'placeBuilding', defId: 'foundry', ...findSpot(g.state, 'habBlock') }).ok).toBe(false);

    expect(g.dispatch({ type: 'startResearch' }).ok).toBe(true);
    run(g, config.tiers[1].researchTime + 0.2);
    expect(g.player.tier).toBe(1);
    expect(config.tiers[1].territoryRadius).toBeGreaterThan(config.tiers[0].territoryRadius);

    g.dispatch({ type: 'debugSetInstantBuild', value: true });
    const hab = place(g, 'habBlock');
    expect(g.dispatch({ type: 'upgradeBuilding', buildingId: hab.id }).ok).toBe(true);
    expect(hab.defId).toBe('habTower');
  });
});

describe('determinism & save', () => {
  it('same options + same commands => identical state', () => {
    const play = () => {
      const g = new Game(config, { seed: 7, cores: 3 });
      place(g, 'hydroFarm');
      place(g, 'stripMine');
      run(g, 30);
      place(g, 'habBlock');
      run(g, 60);
      return g.serialize();
    };
    expect(play()).toEqual(play());
  });

  it('round-trips through JSON', () => {
    const g = new Game(config, { cores: 4 });
    place(g, 'hydroFarm');
    run(g, 3);
    const saved = g.serialize();
    const g2 = new Game(config);
    g2.load(saved);
    run(g, 20);
    run(g2, 20);
    expect(g2.serialize()).toEqual(g.serialize());
  });
});
