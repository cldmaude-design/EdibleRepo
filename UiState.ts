/**
 * Presentation-only state (tool selection, hover, overlays).
 * Never saved and never read by the simulation.
 */
import type { OverlayMode } from '../render/Renderer';

export type Tool = { kind: 'select' } | { kind: 'build'; defId: string };

export interface UiState {
  tool: Tool;
  selectedBuildingId: number | null;
  hoverTile: { x: number; y: number } | null;
  overlay: OverlayMode;
  showGrid: boolean;
  debugOpen: boolean;
}

export function createUiState(): UiState {
  return {
    tool: { kind: 'select' },
    selectedBuildingId: null,
    hoverTile: null,
    overlay: 'none',
    showGrid: true,
    debugOpen: false,
  };
}
