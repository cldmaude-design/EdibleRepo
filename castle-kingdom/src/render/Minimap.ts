/**
 * Top-down overview of a generated map (used for the setup-screen preview).
 * Pure drawing: reads a GeneratedMap and never mutates it.
 */
import type { GameConfig } from '../config/ConfigRegistry';
import type { GeneratedMap } from '../world/MapGenerator';

export function drawMinimap(canvas: HTMLCanvasElement, config: GameConfig, gen: GeneratedMap, order?: number[]): void {
  const ctx = canvas.getContext('2d')!;
  const { map, cores } = gen;
  const scale = canvas.width / map.width;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const t = map.tiles[y * map.width + x];
      ctx.fillStyle = t.node
        ? config.nodeTypeById.get(t.node.type)!.color
        : config.terrainById.get(t.terrain)!.color;
      ctx.fillRect(Math.floor(x * scale), Math.floor(y * scale), Math.ceil(scale), Math.ceil(scale));
    }
  }

  // Starting territory and core marker per city-state.
  const radius = config.tiers[0].territoryRadius * scale;
  cores.forEach((c, i) => {
    const { color, name } = config.factions[order ? order[i] : i];
    const cx = (c.x + 0.5) * scale, cy = (c.y + 0.5) * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = color + '22';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    const s = Math.max(6, scale * 3);
    ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
    ctx.fillRect(cx - s / 2, cy - s / 2, s, s);

    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = i === 0 ? 'YOU' : name.split(' ').pop()!;
    ctx.lineWidth = 3;
    ctx.strokeText(label, cx, cy - s);
    ctx.fillText(label, cx, cy - s);
  });
}
