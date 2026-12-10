/** 2D camera over isometric world space: pan + zoom around a point. */
import type { Vec } from './Iso';
import { tileToWorld } from './Iso';

export class Camera {
  /** World position at the center of the screen. */
  x = 0;
  y = 0;
  zoom = 1;
  viewW = 800;
  viewH = 600;
  readonly minZoom = 0.35;
  readonly maxZoom = 2.5;

  worldToScreen(wx: number, wy: number): Vec {
    return { x: (wx - this.x) * this.zoom + this.viewW / 2, y: (wy - this.y) * this.zoom + this.viewH / 2 };
  }

  screenToWorld(sx: number, sy: number): Vec {
    return { x: (sx - this.viewW / 2) / this.zoom + this.x, y: (sy - this.viewH / 2) / this.zoom + this.y };
  }

  /** Pan by a screen-space delta (e.g. mouse drag). */
  panScreen(dx: number, dy: number): void {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
  }

  /** Zoom keeping the world point under (sx, sy) fixed. */
  zoomAt(factor: number, sx: number, sy: number): void {
    const before = this.screenToWorld(sx, sy);
    this.zoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom * factor));
    const after = this.screenToWorld(sx, sy);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
  }

  centerOnTile(tx: number, ty: number): void {
    const w = tileToWorld(tx + 0.5, ty + 0.5);
    this.x = w.x;
    this.y = w.y;
  }
}
