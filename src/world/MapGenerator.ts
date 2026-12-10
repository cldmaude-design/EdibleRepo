/**
 * Seeded map generation: value-noise terrain plus clustered resource nodes.
 * The same (config, seed) always produces the same map.
 */
import type { GameConfig } from '../config/ConfigRegistry';
import type { NodeTypeDef } from '../config/schema';
import type { MapState, Tile } from '../core/GameState';
import { Rng } from '../core/Rng';
import { inBounds, tileAt, tileDistance } from './Grid';

/** Bilinear value noise on a random lattice, smoothed with smoothstep. */
class ValueNoise {
  private readonly lattice: number[];
  private readonly size: number;

  constructor(rng: Rng, size: number) {
    this.size = size;
    this.lattice = Array.from({ length: size * size }, () => rng.next());
  }

  sample(x: number, y: number): number {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const v = (ix: number, iy: number) =>
      this.lattice[((iy % this.size) + this.size) % this.size * this.size + (((ix % this.size) + this.size) % this.size)];
    const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx;
    const bottom = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
    return top + (bottom - top) * sy;
  }
}

export function generateMap(config: GameConfig, seed: number): MapState {
  const mc = config.map;
  const rng = new Rng(seed);
  const core = { x: Math.floor(mc.width / 2), y: Math.floor(mc.height / 2) };

  // --- Terrain: two octaves of value noise, with a guaranteed clear area around the core.
  const coarse = new ValueNoise(rng, 64);
  const fine = new ValueNoise(rng, 64);
  const tiles: Tile[] = [];
  for (let y = 0; y < mc.height; y++) {
    for (let x = 0; x < mc.width; x++) {
      const n = 0.7 * coarse.sample(x / mc.noiseScale, y / mc.noiseScale)
              + 0.3 * fine.sample(x / (mc.noiseScale / 2.5), y / (mc.noiseScale / 2.5));
      let terrain = 'ground';
      if (tileDistance(x, y, core.x, core.y) > mc.clearRadiusAroundCore) {
        if (n < mc.waterLevel) terrain = 'water';
        else if (n > mc.mountainLevel) terrain = 'mountain';
      }
      tiles.push({ terrain, node: null, buildingId: null });
    }
  }
  const map: MapState = { width: mc.width, height: mc.height, seed, tiles, core };

  // --- Resource nodes, placed as random-walk clusters.
  for (const nt of mc.nodeTypes) {
    for (let i = 0; i < nt.clusters; i++) {
      const center = i < nt.nearCore ? pickNearCore(map, rng, nt) : pickAnywhere(map, rng, mc.clearRadiusAroundCore);
      if (center) growCluster(map, rng, nt, center.x, center.y);
    }
  }
  return map;
}

function canHoldNode(map: MapState, x: number, y: number): boolean {
  const t = tileAt(map, x, y);
  // Keep a 2-tile ring around the core center free for the core itself.
  return !!t && t.terrain === 'ground' && !t.node && tileDistance(x, y, map.core.x, map.core.y) > 2.5;
}

function pickNearCore(map: MapState, rng: Rng, nt: NodeTypeDef) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const angle = rng.range(0, Math.PI * 2);
    const r = rng.range(nt.nearCoreRadius[0], nt.nearCoreRadius[1]);
    const x = Math.round(map.core.x + Math.cos(angle) * r);
    const y = Math.round(map.core.y + Math.sin(angle) * r);
    if (canHoldNode(map, x, y)) return { x, y };
  }
  return null;
}

function pickAnywhere(map: MapState, rng: Rng, minDist: number) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const x = rng.int(1, map.width - 2), y = rng.int(1, map.height - 2);
    if (tileDistance(x, y, map.core.x, map.core.y) > minDist && canHoldNode(map, x, y)) return { x, y };
  }
  return null;
}

function growCluster(map: MapState, rng: Rng, nt: NodeTypeDef, cx: number, cy: number) {
  const target = rng.int(nt.clusterSize[0], nt.clusterSize[1]);
  let placed = 0, x = cx, y = cy;
  for (let step = 0; step < target * 8 && placed < target; step++) {
    if (canHoldNode(map, x, y)) {
      const amount = Math.round(rng.range(nt.amount[0], nt.amount[1]));
      map.tiles[y * map.width + x].node = { type: nt.id, amount, max: amount };
      placed++;
    }
    // Wander, biased back toward the cluster center to keep it compact.
    const nx = x + rng.int(-1, 1), ny = y + rng.int(-1, 1);
    if (inBounds(map, nx, ny) && tileDistance(nx, ny, cx, cy) <= 2.5) { x = nx; y = ny; }
  }
}
