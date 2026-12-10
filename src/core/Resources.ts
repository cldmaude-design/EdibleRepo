/** Helpers for paying, granting and checking resource amounts. */
import type { ResourceAmounts } from '../config/schema';
import type { GameState } from './GameState';

export function canAfford(state: GameState, cost: ResourceAmounts): boolean {
  return missingFor(state, cost).length === 0;
}

/** Resource ids the player is short of. */
export function missingFor(state: GameState, cost: ResourceAmounts): string[] {
  return Object.entries(cost)
    .filter(([id, amount]) => (state.resources[id] ?? 0) < amount)
    .map(([id]) => id);
}

export function pay(state: GameState, cost: ResourceAmounts): void {
  for (const [id, amount] of Object.entries(cost)) state.resources[id] = (state.resources[id] ?? 0) - amount;
}

export function grant(state: GameState, amounts: ResourceAmounts, factor = 1): void {
  for (const [id, amount] of Object.entries(amounts)) state.resources[id] = (state.resources[id] ?? 0) + amount * factor;
}
