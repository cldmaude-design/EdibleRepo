/**
 * Facade that owns the state, event bus and loop. This is the only object
 * the presentation layer (renderer + UI) talks to.
 */
import type { GameConfig } from '../config/ConfigRegistry';
import type { MapOptions } from '../config/schema';
import { type Command, type CommandResult, executeCommand } from '../commands/Commands';
import { EventBus } from './EventBus';
import { type FactionState, type GameState, playerOf, SAVE_VERSION } from './GameState';
import { createNewGame } from './NewGame';
import type { SimContext } from './SimContext';
import { SimLoop } from './SimLoop';
import { tickSimulation } from './Simulation';

export class Game {
  state: GameState;
  readonly events = new EventBus();
  readonly ctx: SimContext;
  readonly loop: SimLoop;

  constructor(readonly config: GameConfig, options: Partial<MapOptions> = {}) {
    this.ctx = { config, events: this.events };
    this.state = createNewGame(config, options);
    this.loop = new SimLoop(
      (dt) => tickSimulation(this.state, this.ctx, dt),
      config.rules.tickRate,
      config.rules.maxTicksPerFrame,
    );
  }

  /** The human player's faction. */
  get player(): FactionState {
    return playerOf(this.state);
  }

  /** Issue a command as the local player. */
  dispatch(cmd: Command): CommandResult {
    return this.dispatchAs(this.state.playerId, cmd);
  }

  /** Issue a command as any faction (future AI, tests). */
  dispatchAs(factionId: number, cmd: Command): CommandResult {
    const result = executeCommand(this.state, this.ctx, factionId, cmd);
    if (!result.ok) this.events.emit('notice', { factionId, level: 'warn', message: result.reason });
    return result;
  }

  newGame(options: Partial<MapOptions>): void {
    this.state = createNewGame(this.config, options);
  }

  serialize(): string {
    return JSON.stringify(this.state);
  }

  load(json: string): void {
    const parsed = JSON.parse(json) as GameState;
    if (parsed.version !== SAVE_VERSION) throw new Error(`Unsupported save version ${parsed.version}`);
    this.state = parsed;
  }
}
