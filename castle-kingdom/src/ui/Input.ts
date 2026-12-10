/**
 * Canvas mouse/keyboard input: camera pan/zoom, hover tracking, clicks.
 * Translates raw input into tile-level callbacks; it knows nothing about game rules.
 */
import type { Camera } from '../render/Camera';
import { worldToTile } from '../render/Iso';
import type { UiState } from './UiState';

export interface InputHandlers {
  /** Left click on a tile (no drag). */
  onTileClick(x: number, y: number): void;
  /** Right click without dragging. */
  onCancel(): void;
}

const KEY_PAN_SPEED = 700; // screen px per second
const DRAG_THRESHOLD = 4;

export class InputController {
  private readonly keys = new Set<string>();
  private drag: { x: number; y: number; moved: boolean; button: number } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: Camera,
    private readonly ui: UiState,
    private readonly handlers: InputHandlers,
  ) {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointerleave', () => { this.ui.hoverTile = null; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.camera.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
    }, { passive: false });
    window.addEventListener('keydown', (e) => { if (!isTyping(e)) this.keys.add(e.key.toLowerCase()); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** Per-frame keyboard panning. */
  update(dtMs: number): void {
    const d = (KEY_PAN_SPEED * dtMs) / 1000;
    let dx = 0, dy = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx += d;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx -= d;
    if (this.keys.has('w') || this.keys.has('arrowup')) dy += d;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy -= d;
    if (dx || dy) this.camera.panScreen(dx, dy);
  }

  private tileAtScreen(sx: number, sy: number) {
    const w = this.camera.screenToWorld(sx, sy);
    const t = worldToTile(w.x, w.y);
    return { x: Math.floor(t.x), y: Math.floor(t.y) };
  }

  private onDown(e: PointerEvent) {
    this.drag = { x: e.clientX, y: e.clientY, moved: false, button: e.button };
    this.canvas.setPointerCapture(e.pointerId);
  }

  private onMove(e: PointerEvent) {
    if (e.target === this.canvas || this.drag) this.ui.hoverTile = this.tileAtScreen(e.clientX, e.clientY);
    if (!this.drag) return;
    const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
    if (!this.drag.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) this.drag.moved = true;
    // Right/middle drag pans; left drag also pans when not placing.
    const pans = this.drag.button !== 0 || this.ui.tool.kind === 'select';
    if (this.drag.moved && pans) {
      this.camera.panScreen(dx, dy);
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
    }
  }

  private onUp(e: PointerEvent) {
    const drag = this.drag;
    this.drag = null;
    if (!drag || drag.moved || e.target !== this.canvas) return;
    if (drag.button === 0) {
      const t = this.tileAtScreen(e.clientX, e.clientY);
      this.handlers.onTileClick(t.x, t.y);
    } else if (drag.button === 2) {
      this.handlers.onCancel();
    }
  }
}

function isTyping(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement;
  return t.tagName === 'INPUT' || t.tagName === 'TEXTAREA';
}
