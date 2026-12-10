/**
 * Player intents. All player-driven state changes go through executeCommand,
 * which validates first and then applies. This keeps the UI dumb and leaves
 * room for replays, networking and AI players later.
 */
import { getBuildingDef } from '../config/ConfigRegistry';
import type { Building, GameState } from '../core/GameState';
import { grant, missingFor, pay } from '../core/Resources';
import type { SimContext } from '../core/SimContext';
import { completeConstruction } from '../systems/ConstructionSystem';
import { isSite } from '../systems/helpers';
import { advanceTier } from '../systems/TechSystem';
import { type Check, checkPlacement, createBuilding, removeBuilding, resourceNames } from '../world/Placement';

export type Command =
  | { type: 'placeBuilding'; defId: string; x: number; y: number }
  | { type: 'upgradeBuilding'; buildingId: number }
  | { type: 'demolishBuilding'; buildingId: number }
  | { type: 'toggleBuilding'; buildingId: number }
  | { type: 'startResearch' }
  // Debug-only commands (kept here so they also go through the validated path).
  | { type: 'debugAddResources'; amount: number }
  | { type: 'debugCompleteConstruction' }
  | { type: 'debugUnlockNextTier' }
  | { type: 'debugSetInstantBuild'; value: boolean };

export type CommandResult = { ok: true; buildingId?: number } | { ok: false; reason: string };

const fail = (reason: string): CommandResult => ({ ok: false, reason });

export function checkUpgrade(state: GameState, ctx: SimContext, b: Building): Check {
  const { config } = ctx;
  const def = getBuildingDef(config, b.defId);
  if (!def.upgradesTo) return { ok: false, reason: 'No upgrade available' };
  if (b.phase !== 'active') return { ok: false, reason: 'Building is busy' };
  const target = getBuildingDef(config, def.upgradesTo);
  if (target.tier > state.tier) return { ok: false, reason: `Requires ${config.tiers[target.tier].name}` };
  const missing = missingFor(state, target.cost);
  if (missing.length) return { ok: false, reason: `Not enough ${resourceNames(config, missing)}` };
  return { ok: true };
}

export function checkResearch(state: GameState, ctx: SimContext): Check {
  const next = ctx.config.tiers[state.tier + 1];
  if (!next) return { ok: false, reason: 'Final tier reached' };
  if (state.research) return { ok: false, reason: 'Research already in progress' };
  const missing = missingFor(state, next.cost);
  if (missing.length) return { ok: false, reason: `Not enough ${resourceNames(ctx.config, missing)}` };
  return { ok: true };
}

export function executeCommand(state: GameState, ctx: SimContext, cmd: Command): CommandResult {
  const { config, events } = ctx;

  switch (cmd.type) {
    case 'placeBuilding': {
      const check = checkPlacement(state, config, cmd.defId, cmd.x, cmd.y);
      if (!check.ok) return fail(check.reason);
      const def = getBuildingDef(config, cmd.defId);
      pay(state, def.cost);
      const b = createBuilding(state, def, cmd.x, cmd.y, 'constructing');
      events.emit('buildingPlaced', { building: b });
      if (state.debug.instantBuild) completeConstruction(ctx, b);
      return { ok: true, buildingId: b.id };
    }

    case 'upgradeBuilding': {
      const b = state.buildings[cmd.buildingId];
      if (!b) return fail('No such building');
      const check = checkUpgrade(state, ctx, b);
      if (!check.ok) return fail(check.reason);
      const target = getBuildingDef(config, getBuildingDef(config, b.defId).upgradesTo!);
      pay(state, target.cost);
      b.phase = 'upgrading';
      b.upgradeTarget = target.id;
      b.progress = 0;
      if (state.debug.instantBuild) completeConstruction(ctx, b);
      return { ok: true, buildingId: b.id };
    }

    case 'demolishBuilding': {
      const b = state.buildings[cmd.buildingId];
      if (!b) return fail('No such building');
      const def = getBuildingDef(config, b.defId);
      if (def.category === 'core') return fail('The City-State Core cannot be demolished');
      // Refund a share of what was actually spent on this building (incl. a pending upgrade).
      grant(state, def.cost, config.rules.demolishRefund);
      if (b.upgradeTarget) grant(state, getBuildingDef(config, b.upgradeTarget).cost, config.rules.demolishRefund);
      removeBuilding(state, def, b);
      events.emit('buildingDemolished', { buildingId: b.id, defId: def.id });
      return { ok: true };
    }

    case 'toggleBuilding': {
      const b = state.buildings[cmd.buildingId];
      if (!b) return fail('No such building');
      if (isSite(b)) return fail('Cannot pause a construction site');
      b.enabled = !b.enabled;
      return { ok: true, buildingId: b.id };
    }

    case 'startResearch': {
      const check = checkResearch(state, ctx);
      if (!check.ok) return fail(check.reason);
      const next = config.tiers[state.tier + 1];
      pay(state, next.cost);
      state.research = { targetTier: next.index, progress: 0, duration: next.researchTime };
      events.emit('researchStarted', { tier: next.index });
      if (next.researchTime <= 0 || state.debug.instantBuild) advanceTier(state, ctx, next.index);
      return { ok: true };
    }

    case 'debugAddResources': {
      for (const r of config.resources) state.resources[r.id] = (state.resources[r.id] ?? 0) + cmd.amount;
      return { ok: true };
    }

    case 'debugCompleteConstruction': {
      for (const b of Object.values(state.buildings)) if (isSite(b)) completeConstruction(ctx, b);
      return { ok: true };
    }

    case 'debugUnlockNextTier': {
      const next = config.tiers[state.tier + 1];
      if (!next) return fail('Final tier reached');
      advanceTier(state, ctx, next.index);
      return { ok: true };
    }

    case 'debugSetInstantBuild': {
      state.debug.instantBuild = cmd.value;
      return { ok: true };
    }
  }
}
