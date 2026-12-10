/**
 * Facade that owns the state, event bus and loop. This is the only object
 * the presentation layer (renderer + UI) talks to.
 */
import type { GameConfig } from '../config/ConfigRegistry';
import { type Command, type CommandResult, executeCommand } from '../commands/Commands';
import { EventBus } from './EventBus';
import type { GameState } from './GameState';
import { createNewGame } from './NewGame';
import type { SimContext } from './SimContext';
import { SimLoop } from './SimLoop';
import { tickSimulation } from './Simulation';

export class Game {
  state: GameState;
  readonly events = new EventBus();
  readonly ctx: SimContext;
  readonly loop: SimLoop;

  constructor(readonly config: GameConfig, seed?: number) {
    this.ctx = { config, events: this.events };
    this.state = createNewGame(config, seed);
    this.loop = new SimLoop(
      (dt) => tickSimulation(this.state, this.ctx, dt),
      config.rules.tickRate,
      config.rules.maxTicksPerFrame,
    );
  }

  dispatch(cmd: Command): CommandResult {
    const result = executeCommand(this.state, this.ctx, cmd);
    if (!result.ok) this.events.emit('notice', { level: 'warn', message: result.reason });
    return result;
  }

  newMap(seed: number): void {
    this.state = createNewGame(this.config, seed);
  }

  serialize(): string {
    return JSON.stringify(this.state);
  }

  load(json: string): void {
    const parsed = JSON.parse(json) as GameState;
    if (parsed.version !== 1) throw new Error(`Unsupported save version ${parsed.version}`);
    this.state = parsed;
  }
}
