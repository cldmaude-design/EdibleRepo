/**
 * Minimal typed pub/sub. The simulation emits; UI (log, sounds, tutorials) listens.
 * Events are notifications only. Never rely on them to mutate game state.
 * Every event names the faction it concerns, so the UI can show only the player's.
 */
import type { Building } from './GameState';

export interface GameEvents {
  buildingPlaced: { building: Building };
  constructionCompleted: { building: Building };
  upgradeCompleted: { building: Building };
  buildingDemolished: { factionId: number; buildingId: number; defId: string };
  researchStarted: { factionId: number; tier: number };
  tierAdvanced: { factionId: number; tier: number };
  nodeDepleted: { factionId: number; x: number; y: number; type: string };
  notice: { factionId: number; level: 'info' | 'warn'; message: string };
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private handlers: { [K in keyof GameEvents]?: Handler<GameEvents[K]>[] } = {};

  /** Returns an unsubscribe function. */
  on<K extends keyof GameEvents>(type: K, handler: Handler<GameEvents[K]>): () => void {
    const list = (this.handlers[type] ??= []) as Handler<GameEvents[K]>[];
    list.push(handler);
    return () => {
      const i = list.indexOf(handler);
      if (i >= 0) list.splice(i, 1);
    };
  }

  emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
    const list = this.handlers[type] as Handler<GameEvents[K]>[] | undefined;
    if (list) for (const h of [...list]) h(payload);
  }
}
