/** Helpers for paying, granting and checking resource amounts against a stockpile. */
import type { ResourceAmounts } from '../config/schema';

export type Stockpile = Record<string, number>;

export function canAfford(stock: Stockpile, cost: ResourceAmounts): boolean {
  return missingFor(stock, cost).length === 0;
}

/** Resource ids the stockpile is short of. */
export function missingFor(stock: Stockpile, cost: ResourceAmounts): string[] {
  return Object.entries(cost)
    .filter(([id, amount]) => (stock[id] ?? 0) < amount)
    .map(([id]) => id);
}

export function pay(stock: Stockpile, cost: ResourceAmounts): void {
  for (const [id, amount] of Object.entries(cost)) stock[id] = (stock[id] ?? 0) - amount;
}

export function grant(stock: Stockpile, amounts: ResourceAmounts, factor = 1): void {
  for (const [id, amount] of Object.entries(amounts)) stock[id] = (stock[id] ?? 0) + amount * factor;
}
