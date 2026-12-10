/**
 * Headless simulation tests: no DOM, no canvas. If these pass, the sim
 * layer is fully decoupled from rendering.
 */
import { describe, expect, it } from 'vitest';
import { buildConfig, ConfigError, type RawConfig } from '../src/config/ConfigRegistry';
import { defaultConfig } from '../src/config/defaultConfig';
import { Game } from '../src/core/Game';
import type { GameState } from '../src/core/GameState';
import { tileAt } from '../src/world/Grid';
import { checkPlacement } from '../src/world/Placement';

const config = defaultConfig;

/** Run n game-seconds. */
function run(game: Game, seconds: number) {
  const ticks = Math.round(seconds * config.rules.tickRate);
  for (let i = 0; i < ticks; i++) game.loop.step();
}

/** First valid top-left spot for a building, scanning outward from the core. */
function findSpot(state: GameState, defId: string): { x: number; y: number } {
  const { x: cx, y: cy } = state.map.core;
  for (let r = 0; r < 30; r++) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (checkPlacement(state, config, defId, x, y, true).ok) return { x, y };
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
  });

  it('reports broken cross-references', () => {
    const raw = structuredClone({ ...config }) as unknown as RawConfig;
    raw.buildings = [...config.buildings, { ...config.buildings[1], id: 'bad', cost: { unobtanium: 5 }, upgradesTo: 'nope' }];
    expect(() => buildConfig(raw)).toThrow(ConfigError);
  });
});

describe('map', () => {
  it('is deterministic per seed and places the core', () => {
    const a = new Game(config, 42).state, b = new Game(config, 42).state;
    expect(JSON.stringify(a.map)).toEqual(JSON.stringify(b.map));
    expect(Object.values(a.buildings)).toHaveLength(1);
    expect(tileAt(a.map, a.map.core.x, a.map.core.y)!.buildingId).toBe(1);
  });

  it('guarantees an ore deposit reachable from the start', () => {
    for (const seed of [1, 2, 3, 99, 1337]) {
      const g = new Game(config, seed);
      expect(() => findSpot(g.state, 'stripMine')).not.toThrow();
    }
  });
});

describe('construction & economy', () => {
  it('pays cost, builds over time with workers, then produces', () => {
    const g = new Game(config);
    const credits = g.state.resources.credits;
    const farm = place(g, 'hydroFarm');
    expect(g.state.resources.credits).toBe(credits - 40);
    expect(farm.phase).toBe('constructing');

    run(g, 5);
    expect(farm.phase).toBe('constructing');
    run(g, 2);
    expect(farm.phase).toBe('active');

    const food = g.state.resources.food;
    run(g, 10);
    // Farm makes 2.5/s; 20 pop eat 0.8/s -> net positive.
    expect(g.state.resources.food).toBeGreaterThan(food);
  });

  it('rejects invalid placement without charging', () => {
    const g = new Game(config);
    const before = { ...g.state.resources };
    const res = g.dispatch({ type: 'placeBuilding', defId: 'habBlock', x: g.state.map.core.x, y: g.state.map.core.y });
    expect(res.ok).toBe(false);
    expect(g.state.resources).toEqual(before);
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
    g.state.population = 200;
    g.state.derived.housing = 200;
    // Core gives 15 power; 6 labs need 24.
    const labs = Array.from({ length: 6 }, () => place(g, 'researchLab'));
    for (let i = 0; i < 10; i++) place(g, 'habBlock'); // housing for the workers
    run(g, 1);
    expect(g.state.derived.power.satisfaction).toBeLessThan(1);
    expect(labs[0].status).toContain('lowPower');
    expect(labs[0].efficiency).toBeLessThan(1);
  });

  it('allocates scarce workers by priority', () => {
    const g = new Game(config);
    g.dispatch({ type: 'debugSetInstantBuild', value: true });
    g.dispatch({ type: 'debugAddResources', amount: 5000 });
    const commerce = place(g, 'commerceHub'); // priority 40
    const farms = Array.from({ length: 4 }, () => place(g, 'hydroFarm')); // priority 80, 16 jobs
    g.state.population = 18;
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
    const radius0 = config.tiers[0].territoryRadius;
    expect(g.dispatch({ type: 'placeBuilding', defId: 'foundry', ...findSpot(g.state, 'habBlock') }).ok).toBe(false);

    expect(g.dispatch({ type: 'startResearch' }).ok).toBe(true);
    run(g, config.tiers[1].researchTime + 0.2);
    expect(g.state.tier).toBe(1);
    expect(config.tiers[1].territoryRadius).toBeGreaterThan(radius0);

    g.dispatch({ type: 'debugSetInstantBuild', value: true });
    const hab = place(g, 'habBlock');
    expect(g.dispatch({ type: 'upgradeBuilding', buildingId: hab.id }).ok).toBe(true);
    expect(hab.defId).toBe('habTower');
  });
});

describe('determinism & save', () => {
  it('same seed + same commands => identical state', () => {
    const play = () => {
      const g = new Game(config, 7);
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
    const g = new Game(config);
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
