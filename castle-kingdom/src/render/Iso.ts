/**
 * Isometric projection (2:1 diamond tiles).
 * "World" space = unzoomed pixel space; tile (tx, ty) corner maps to world (x, y).
 * Tile (tx, ty) occupies the diamond with top corner tileToWorld(tx, ty).
 */
export const TILE_W = 64;
export const TILE_H = 32;

export interface Vec { x: number; y: number }

export function tileToWorld(tx: number, ty: number): Vec {
  return { x: (tx - ty) * (TILE_W / 2), y: (tx + ty) * (TILE_H / 2) };
}

/** Inverse projection; returns fractional tile coordinates (floor for the tile index). */
export function worldToTile(wx: number, wy: number): Vec {
  const a = wx / (TILE_W / 2), b = wy / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
