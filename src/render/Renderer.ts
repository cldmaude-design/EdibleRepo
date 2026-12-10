/**
 * Canvas 2D isometric renderer. Reads GameState and a ViewModel (UI-only
 * state such as hover/ghost/selection) and never mutates either.
 *
 * Draw order (painter's algorithm):
 *   1. terrain + nodes (row-major, so back tiles first)
 *   2. territory border
 *   3. buildings and placement ghost, sorted by footprint depth
 *   4. labels, status icons, progress bars
 */
import type { GameConfig } from '../config/ConfigRegistry';
import type { BuildingDef } from '../config/schema';
import type { Building, GameState } from '../core/GameState';
import { inTerritory } from '../world/Placement';
import { Camera } from './Camera';
import { efficiencyColor, hash2, shade } from './color';
import { TILE_H, TILE_W, tileToWorld, type Vec } from './Iso';

export type OverlayMode = 'none' | 'efficiency';

export interface ViewModel {
  hoverTile: Vec | null;
  ghost: { defId: string; x: number; y: number; valid: boolean } | null;
  selectedBuildingId: number | null;
  overlay: OverlayMode;
  showGrid: boolean;
}

const STATUS_ICON: Record<string, string> = {
  noWorkers: '👷',
  lowPower: '⚡',
  noInput: '📦',
  depleted: '⛏',
  disabled: '⏸',
};

/** Pixels of height per building "height" unit. */
const HEIGHT_SCALE = 1.6;
const INSET = 0.08;

export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private territory: { key: string; mask: Uint8Array } | null = null;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly config: GameConfig, readonly camera: Camera) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
  }

  resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.camera.viewW = w;
    this.camera.viewH = h;
  }

  render(state: GameState, view: ViewModel): void {
    const { ctx, camera } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#0b1016';
    ctx.fillRect(0, 0, camera.viewW, camera.viewH);

    ctx.save();
    ctx.translate(camera.viewW / 2, camera.viewH / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    const mask = this.territoryMask(state);
    this.drawTerrain(state, view, mask);
    this.drawTerritoryBorder(state, mask);
    this.drawBuildings(state, view);
    if (view.hoverTile && !view.ghost) this.strokeDiamond(view.hoverTile.x, view.hoverTile.y, 1, 1, 'rgba(255,255,255,0.7)');

    ctx.restore();
  }

  // ---------------------------------------------------------------- terrain

  private territoryMask(state: GameState): Uint8Array {
    const key = `${state.map.seed}:${state.tier}:${state.map.core.x},${state.map.core.y}`;
    if (this.territory?.key !== key) {
      const { width, height } = state.map;
      const mask = new Uint8Array(width * height);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) mask[y * width + x] = inTerritory(state, this.config, x, y) ? 1 : 0;
      this.territory = { key, mask };
    }
    return this.territory.mask;
  }

  private visibleWorldRect() {
    const a = this.camera.screenToWorld(0, 0);
    const b = this.camera.screenToWorld(this.camera.viewW, this.camera.viewH);
    return { minX: a.x - TILE_W, minY: a.y - TILE_H * 2, maxX: b.x + TILE_W, maxY: b.y + TILE_H };
  }

  private drawTerrain(state: GameState, view: ViewModel, mask: Uint8Array): void {
    const { ctx } = this;
    const { width, height, tiles } = state.map;
    const r = this.visibleWorldRect();
    const hw = TILE_W / 2, hh = TILE_H / 2;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const w = tileToWorld(x, y);
        if (w.x + hw < r.minX || w.x - hw > r.maxX || w.y + TILE_H < r.minY || w.y > r.maxY) continue;
        const tile = tiles[y * width + x];
        const terrain = this.config.terrainById.get(tile.terrain)!;
        const inside = mask[y * width + x] === 1;
        const variation = (hash2(x, y) - 0.5) * 0.12;

        this.diamondPath(w, 1, 1);
        ctx.fillStyle = shade(terrain.color, variation + (inside ? 0.04 : -0.35));
        ctx.fill();
        if (view.showGrid) {
          ctx.strokeStyle = 'rgba(0,0,0,0.12)';
          ctx.lineWidth = 1 / this.camera.zoom;
          ctx.stroke();
        }

        if (tile.terrain === 'mountain') {
          ctx.beginPath();
          ctx.moveTo(w.x - hw * 0.6, w.y + hh * 1.3);
          ctx.lineTo(w.x + (hash2(y, x) - 0.5) * 10, w.y + hh * 1.3 - 10 - hash2(x + 7, y) * 10);
          ctx.lineTo(w.x + hw * 0.6, w.y + hh * 1.3);
          ctx.closePath();
          ctx.fillStyle = shade(terrain.color, inside ? 0.15 : -0.25);
          ctx.fill();
        }

        if (tile.node) {
          const nt = this.config.nodeTypeById.get(tile.node.type)!;
          const fill = tile.node.max > 0 ? tile.node.amount / tile.node.max : 0;
          const c = tileToWorld(x + 0.2, y + 0.2);
          this.diamondPath(c, 0.6, 0.6);
          ctx.fillStyle = shade(nt.color, inside ? 0 : -0.4, fill > 0 ? 0.35 + 0.6 * fill : 0.15);
          ctx.fill();
        }
      }
    }
  }

  private drawTerritoryBorder(state: GameState, mask: Uint8Array): void {
    const { ctx } = this;
    const { width, height } = state.map;
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
    ctx.beginPath();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!inside(x, y)) continue;
        // Each tile edge borders one neighbor; draw the edge if that neighbor is outside.
        if (!inside(x, y - 1)) this.edge(x, y, x + 1, y);
        if (!inside(x - 1, y)) this.edge(x, y, x, y + 1);
        if (!inside(x + 1, y)) this.edge(x + 1, y, x + 1, y + 1);
        if (!inside(x, y + 1)) this.edge(x, y + 1, x + 1, y + 1);
      }
    }
    ctx.strokeStyle = 'rgba(120, 220, 255, 0.7)';
    ctx.lineWidth = 2 / this.camera.zoom;
    ctx.stroke();
  }

  private edge(ax: number, ay: number, bx: number, by: number): void {
    const a = tileToWorld(ax, ay), b = tileToWorld(bx, by);
    this.ctx.moveTo(a.x, a.y);
    this.ctx.lineTo(b.x, b.y);
  }

  // -------------------------------------------------------------- buildings

  private drawBuildings(state: GameState, view: ViewModel): void {
    type Item = { depth: number; draw: () => void };
    const items: Item[] = [];
    const depth = (x: number, y: number, def: BuildingDef) => x + y + (def.footprint[0] + def.footprint[1]) / 2;

    for (const b of Object.values(state.buildings)) {
      const def = this.config.buildingById.get(b.defId)!;
      items.push({ depth: depth(b.x, b.y, def), draw: () => this.drawBuilding(b, def, view) });
    }
    if (view.ghost) {
      const g = view.ghost;
      const def = this.config.buildingById.get(g.defId)!;
      items.push({ depth: depth(g.x, g.y, def) + 0.01, draw: () => this.drawGhost(g.x, g.y, def, g.valid) });
    }
    items.sort((a, b) => a.depth - b.depth);
    for (const it of items) it.draw();
  }

  private drawBuilding(b: Building, def: BuildingDef, view: ViewModel): void {
    const [w, h] = def.footprint;
    const height = def.visual.height * HEIGHT_SCALE;
    const selected = view.selectedBuildingId === b.id;
    let color = def.visual.color;
    if (view.overlay === 'efficiency' && b.phase === 'active' && (def.workers > 0 || def.power || def.produces)) {
      color = efficiencyColor(b.efficiency);
    }

    if (b.phase === 'constructing') {
      const frac = Math.min(1, b.progress / Math.max(0.001, def.buildTime));
      this.fillDiamond(b.x + INSET, b.y + INSET, w - 2 * INSET, h - 2 * INSET, 'rgba(90,70,45,0.9)');
      this.drawBox(b.x, b.y, w, h, Math.max(2, height * frac), color, 0.55);
      this.drawWireBox(b.x, b.y, w, h, height, 'rgba(255,220,140,0.6)');
      this.drawProgress(b.x, b.y, w, h, height, frac);
    } else {
      this.drawBox(b.x, b.y, w, h, height, color, b.enabled ? 1 : 0.5);
      if (b.phase === 'upgrading') {
        const target = this.config.buildingById.get(b.upgradeTarget!)!;
        const tH = target.visual.height * HEIGHT_SCALE;
        this.drawWireBox(b.x, b.y, w, h, tH, 'rgba(255,220,140,0.8)');
        this.drawProgress(b.x, b.y, w, h, tH, Math.min(1, b.progress / Math.max(0.001, target.buildTime)));
      }
    }

    if (selected) this.drawWireBox(b.x, b.y, w, h, height, '#ffe066', 2.5);

    const icon = b.status.map((s) => STATUS_ICON[s]).find(Boolean);
    if (icon) {
      const c = tileToWorld(b.x + w / 2, b.y + h / 2);
      this.ctx.font = '16px system-ui, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(icon, c.x, c.y - height - 8);
    }
  }

  private drawGhost(x: number, y: number, def: BuildingDef, valid: boolean): void {
    const [w, h] = def.footprint;
    this.fillDiamond(x, y, w, h, valid ? 'rgba(80,255,140,0.25)' : 'rgba(255,70,70,0.3)');
    this.drawBox(x, y, w, h, def.visual.height * HEIGHT_SCALE, valid ? def.visual.color : '#ff5050', 0.55);
  }

  // ------------------------------------------------------------- primitives

  private diamondPath(top: Vec, w: number, h: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + (w * TILE_W) / 2, top.y + (w * TILE_H) / 2);
    ctx.lineTo(top.x + ((w - h) * TILE_W) / 2, top.y + ((w + h) * TILE_H) / 2);
    ctx.lineTo(top.x - (h * TILE_W) / 2, top.y + (h * TILE_H) / 2);
    ctx.closePath();
  }

  private fillDiamond(x: number, y: number, w: number, h: number, fill: string): void {
    this.diamondPath(tileToWorld(x, y), w, h);
    this.ctx.fillStyle = fill;
    this.ctx.fill();
  }

  private strokeDiamond(x: number, y: number, w: number, h: number, stroke: string): void {
    this.diamondPath(tileToWorld(x, y), w, h);
    this.ctx.strokeStyle = stroke;
    this.ctx.lineWidth = 1.5 / this.camera.zoom;
    this.ctx.stroke();
  }

  /** Corners of an inset footprint: top, right, bottom, left (tile-corner order). */
  private corners(x: number, y: number, w: number, h: number) {
    const x0 = x + INSET, y0 = y + INSET, x1 = x + w - INSET, y1 = y + h - INSET;
    return { T: tileToWorld(x0, y0), R: tileToWorld(x1, y0), B: tileToWorld(x1, y1), L: tileToWorld(x0, y1) };
  }

  /** Extruded box: two visible side faces plus a lit top. */
  private drawBox(x: number, y: number, w: number, h: number, height: number, color: string, alpha: number): void {
    const { ctx } = this;
    const { T, R, B, L } = this.corners(x, y, w, h);
    const up = (p: Vec) => ({ x: p.x, y: p.y - height });
    const poly = (pts: Vec[], fill: string) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    poly([L, B, up(B), up(L)], shade(color, -0.25, alpha));
    poly([B, R, up(R), up(B)], shade(color, -0.45, alpha));
    poly([up(T), up(R), up(B), up(L)], shade(color, 0.08, alpha));
  }

  private drawWireBox(x: number, y: number, w: number, h: number, height: number, stroke: string, width = 1): void {
    const { ctx } = this;
    const { T, R, B, L } = this.corners(x, y, w, h);
    const up = (p: Vec) => ({ x: p.x, y: p.y - height });
    ctx.beginPath();
    for (const [a, b] of [[up(T), up(R)], [up(R), up(B)], [up(B), up(L)], [up(L), up(T)], [L, up(L)], [B, up(B)], [R, up(R)], [L, B], [B, R]] as [Vec, Vec][]) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width / this.camera.zoom;
    ctx.stroke();
  }

  private drawProgress(x: number, y: number, w: number, h: number, height: number, frac: number): void {
    const { ctx } = this;
    const c = tileToWorld(x + w / 2, y + h / 2);
    const bw = 36, by = c.y - height - 14;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(c.x - bw / 2 - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = '#ffd35a';
    ctx.fillRect(c.x - bw / 2, by, bw * frac, 4);
  }
}
