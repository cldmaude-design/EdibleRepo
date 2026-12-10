/** Pure grid helpers over MapState. */
import type { MapState, Tile } from '../core/GameState';

export function inBounds(map: MapState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

export function tileAt(map: MapState, x: number, y: number): Tile | null {
  return inBounds(map, x, y) ? map.tiles[y * map.width + x] : null;
}

/** All tile coordinates covered by a footprint. */
export function footprintTiles(x: number, y: number, w: number, h: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) out.push({ x: x + dx, y: y + dy });
  return out;
}

/** Euclidean distance between tile centers. */
export function tileDistance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}
