/**
 * Seeded map generation: core placement, value-noise terrain and clustered
 * resource nodes. The same (config, options) always produces the same map.
 */
import type { GameConfig } from '../config/ConfigRegistry';
import type { AbundanceDef, MapOptions, NodeTypeDef } from '../config/schema';
import type { MapState, Tile } from '../core/GameState';
import { Rng } from '../core/Rng';
import { inBounds, tileAt, tileDistance } from './Grid';

type Point = { x: number; y: number };

export interface GeneratedMap {
  map: MapState;
  /** Core center tiles, one per city-state; index 0 is the player. */
  cores: Point[];
}

/** Bilinear value noise on a random lattice, smoothed with smoothstep. */
class ValueNoise {
  private readonly lattice: number[];

  constructor(rng: Rng, private readonly size: number) {
    this.lattice = Array.from({ length: size * size }, () => rng.next());
  }

  sample(x: number, y: number): number {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const n = this.size;
    const v = (ix: number, iy: number) => this.lattice[(((iy % n) + n) % n) * n + (((ix % n) + n) % n)];
    const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx;
    const bottom = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
    return top + (bottom - top) * sy;
  }
}

const lerp = ([a, b]: [number, number], t: number) => a + (b - a) * t;

export function generateMap(config: GameConfig, options: MapOptions): GeneratedMap {
  const mc = config.map;
  const size = mc.sizes[options.size];
  const rng = new Rng(options.seed);
  const cores = placeCores(rng, size, options.cores, mc.coreRingRadius);

  // --- Terrain: two octaves of value noise; every core gets a guaranteed clear area.
  const waterLevel = lerp(mc.waterLevel, options.water / 100);
  const mountainLevel = lerp(mc.mountainLevel, options.highlands / 100);
  const coarse = new ValueNoise(rng, 64);
  const fine = new ValueNoise(rng, 64);
  const tiles: Tile[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = 0.7 * coarse.sample(x / mc.noiseScale, y / mc.noiseScale)
              + 0.3 * fine.sample(x / (mc.noiseScale / 2.5), y / (mc.noiseScale / 2.5));
      let terrain = 'ground';
      if (!cores.some((c) => tileDistance(x, y, c.x, c.y) <= mc.clearRadiusAroundCore)) {
        if (n < waterLevel) terrain = 'water';
        else if (n > mountainLevel) terrain = 'mountain';
      }
      tiles.push({ terrain, node: null, buildingId: null });
    }
  }
  const map: MapState = { width: size, height: size, seed: options.seed, tiles };

  // --- Resource nodes: guaranteed clusters near every core (fair starts), then extras anywhere.
  const abundance = mc.abundance[options.resources];
  const areaFactor = (size * size) / (64 * 64);
  for (const nt of mc.nodeTypes) {
    for (const core of cores) {
      for (let i = 0; i < nt.nearCore; i++) {
        const c = pickNearCore(map, cores, rng, nt, core);
        if (c) growCluster(map, cores, rng, nt, abundance, c);
      }
    }
    const extra = Math.round(nt.clusters * areaFactor * abundance.clusters);
    for (let i = 0; i < extra; i++) {
      const c = pickAnywhere(map, cores, rng, mc.clearRadiusAroundCore);
      if (c) growCluster(map, cores, rng, nt, abundance, c);
    }
  }
  return { map, cores };
}

/** Evenly spaced around a ring centered on the map, with a random rotation and a little jitter. */
function placeCores(rng: Rng, size: number, count: number, ringFraction: number): Point[] {
  const center = (size - 1) / 2;
  const ring = size * ringFraction;
  const start = rng.range(0, Math.PI * 2);
  const margin = 4;
  const cores: Point[] = [];
  for (let i = 0; i < count; i++) {
    const angle = start + (i * Math.PI * 2) / count + rng.range(-0.25, 0.25);
    const r = ring * rng.range(0.85, 1);
    const clampEdge = (v: number) => Math.min(size - 1 - margin, Math.max(margin, Math.round(v)));
    cores.push({ x: clampEdge(center + Math.cos(angle) * r), y: clampEdge(center + Math.sin(angle) * r) });
  }
  return cores;
}

function canHoldNode(map: MapState, cores: Point[], x: number, y: number): boolean {
  const t = tileAt(map, x, y);
  // Keep a ring around each core center free for the core building itself.
  return !!t && t.terrain === 'ground' && !t.node && cores.every((c) => tileDistance(x, y, c.x, c.y) > 2.5);
}

function pickNearCore(map: MapState, cores: Point[], rng: Rng, nt: NodeTypeDef, core: Point): Point | null {
  for (let attempt = 0; attempt < 200; attempt++) {
    const angle = rng.range(0, Math.PI * 2);
    const r = rng.range(nt.nearCoreRadius[0], nt.nearCoreRadius[1]);
    const x = Math.round(core.x + Math.cos(angle) * r);
    const y = Math.round(core.y + Math.sin(angle) * r);
    if (canHoldNode(map, cores, x, y)) return { x, y };
  }
  return null;
}

function pickAnywhere(map: MapState, cores: Point[], rng: Rng, minDist: number): Point | null {
  for (let attempt = 0; attempt < 200; attempt++) {
    const x = rng.int(1, map.width - 2), y = rng.int(1, map.height - 2);
    if (cores.every((c) => tileDistance(x, y, c.x, c.y) > minDist) && canHoldNode(map, cores, x, y)) return { x, y };
  }
  return null;
}

function growCluster(map: MapState, cores: Point[], rng: Rng, nt: NodeTypeDef, ab: AbundanceDef, center: Point) {
  const target = Math.max(1, Math.round(rng.int(nt.clusterSize[0], nt.clusterSize[1]) * ab.clusterSize));
  let placed = 0, x = center.x, y = center.y;
  for (let step = 0; step < target * 8 && placed < target; step++) {
    if (canHoldNode(map, cores, x, y)) {
      const amount = Math.max(1, Math.round(rng.range(nt.amount[0], nt.amount[1]) * (nt.depletes ? ab.amount : 1)));
      map.tiles[y * map.width + x].node = { type: nt.id, amount, max: amount };
      placed++;
    }
    // Wander, biased back toward the cluster center to keep it compact.
    const nx = x + rng.int(-1, 1), ny = y + rng.int(-1, 1);
    if (inBounds(map, nx, ny) && tileDistance(nx, ny, center.x, center.y) <= 2.5) { x = nx; y = ny; }
  }
}
