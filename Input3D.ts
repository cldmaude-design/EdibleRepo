/**
 * Pointer/keyboard input for the 3D view. Left-drag pans (when not placing),
 * right-drag or two-finger twist rotates, wheel/pinch zooms, Q/E rotate, WASD pan.
 */
import type { Renderer3D } from '../render/Renderer3D';
import type { UiState } from './UiState';

export interface InputHandlers { onTileClick(x: number, y: number): void; onCancel(): void }

const DRAG_THRESHOLD = 6;

export class Input3D {
  private readonly keys = new Set<string>();
  private readonly pts = new Map<number, { x: number; y: number }>();
  private drag: { x: number; y: number; sx: number; sy: number; moved: boolean; button: number; touch: boolean } | null = null;
  private two: { d: number; a: number } | null = null;

  constructor(private readonly el: HTMLElement, private readonly r: Renderer3D, private readonly ui: UiState, private readonly h: InputHandlers) {
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    el.addEventListener('pointerup', (e) => this.up(e));
    el.addEventListener('pointercancel', (e) => { this.pts.delete(e.pointerId); this.drag = null; this.two = null; });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this.ui.hoverTile = null; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.r.orbit.dist *= Math.exp(e.deltaY * 0.0012); }, { passive: false });
    window.addEventListener('keydown', (e) => { const t = e.target as HTMLElement; if (t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA') this.keys.add(e.key.toLowerCase()); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  update(dtMs: number) {
    const o = this.r.orbit, d = (o.dist * 0.9 * dtMs) / 1000;
    let dx = 0, dy = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx += 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx -= 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) dy += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy -= 1;
    if (dx || dy) o.pan(dx * d * 20, dy * d * 20, this.el.clientHeight);
    if (this.keys.has('q')) o.yaw += 0.0025 * dtMs;
    if (this.keys.has('e')) o.yaw -= 0.0025 * dtMs;
  }

  private down(e: PointerEvent) {
    this.el.setPointerCapture(e.pointerId);
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pts.size === 2) {
      const [a, b] = [...this.pts.values()];
      this.two = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) };
      this.drag = null; // a second finger cancels any click
      return;
    }
    this.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, button: e.button, touch: e.pointerType !== 'mouse' };
    if (e.pointerType !== 'mouse') this.ui.hoverTile = this.r.pick(e.clientX, e.clientY);
  }

  private move(e: PointerEvent) {
    const p = this.pts.get(e.pointerId);
    if (e.pointerType === 'mouse' || p) this.ui.hoverTile = this.r.pick(e.clientX, e.clientY);
    if (p) { p.x = e.clientX; p.y = e.clientY; }
    const o = this.r.orbit;
    if (this.two && this.pts.size === 2) {
      const [a, b] = [...this.pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      o.dist *= this.two.d / Math.max(1, d);
      o.yaw -= ang - this.two.a;
      this.two = { d, a: ang };
      return;
    }
    const dr = this.drag;
    if (!dr) return;
    const dx = e.clientX - dr.x, dy = e.clientY - dr.y;
    if (!dr.moved && Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) > DRAG_THRESHOLD) dr.moved = true;
    if (!dr.moved) return;
    if (dr.button === 2) { o.yaw -= dx * 0.006; o.pitch -= dy * 0.005; }
    else if (dr.button === 1 || this.ui.tool.kind === 'select' || dr.touch) o.pan(dx, dy, this.el.clientHeight);
    dr.x = e.clientX; dr.y = e.clientY;
  }

  private up(e: PointerEvent) {
    this.pts.delete(e.pointerId);
    if (this.pts.size < 2) this.two = null;
    const dr = this.drag;
    this.drag = null;
    if (!dr || dr.moved) return;
    if (dr.button === 0) {
      const t = this.r.pick(e.clientX, e.clientY);
      if (t) this.h.onTileClick(t.x, t.y);
    } else if (dr.button === 2) this.h.onCancel();
  }
}
