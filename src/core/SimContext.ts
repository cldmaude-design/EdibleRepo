import type { GameConfig } from '../config/ConfigRegistry';
import type { EventBus } from './EventBus';

/** Read-only dependencies handed to every system and command. */
export interface SimContext {
  readonly config: GameConfig;
  readonly events: EventBus;
}
