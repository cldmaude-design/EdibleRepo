/**
 * Faction intents. All player-driven (and later AI-driven) state changes go
 * through executeCommand, which validates first and then applies. Commands
 * always act on behalf of one faction and can only touch its own buildings.
 */
import { getBuildingDef } from '../config/ConfigRegistry';
import type { Building, GameState } from '../core/GameState';
import { grant, missingFor, pay } from '../core/Resources';
import type { SimContext } from '../core/SimContext';
import { completeConstruction } from '../systems/ConstructionSystem';
import { isSite } from '../systems/helpers';
import { advanceTier } from '../systems/TechSystem';
import { diplomacyAction } from '../realm/Diplomacy';
import { LEGACIES, resolveCrisis } from '../realm/Realm';
import { march, recall, trainTroops } from '../realm/War';
import { addRoute, isGood, type Partner, sendCaravan, type TradeDir } from '../realm/Trade';
import { type Check, checkPlacement, createBuilding, removeBuilding, resourceNames } from '../world/Placement';

export type Command =
  | { type: 'placeBuilding'; defId: string; x: number; y: number }
  | { type: 'upgradeBuilding'; buildingId: number }
  | { type: 'demolishBuilding'; buildingId: number }
  | { type: 'toggleBuilding'; buildingId: number }
  | { type: 'startResearch' }
  | { type: 'trainTroops'; count: number }
  | { type: 'march'; target: number; count: number }
  | { type: 'attackCamp'; camp: number; count: number }
  | { type: 'recallArmies' }
  | { type: 'diplomacy'; to: number; action: string; offerId?: number; accept?: boolean }
  | { type: 'chooseLegacy'; id: string }
  | { type: 'crisisChoice'; option: string }
  /** One caravan, once: sell goods for gold or buy goods with gold. */
  | { type: 'tradeDeal'; partner: Partner; good: string; dir: TradeDir; amount: number }
  /** A standing route: sell while stock is above `limit`, or buy while it is below. */
  | { type: 'addTradeRoute'; partner: Partner; good: string; dir: TradeDir; limit: number }
  | { type: 'editTradeRoute'; id: number; limit?: number; paused?: boolean; remove?: boolean }
  // Debug-only commands (kept here so they also go through the validated path).
  | { type: 'debugAddResources'; amount: number }
  | { type: 'debugCompleteConstruction' }
  | { type: 'debugUnlockNextTier' }
  | { type: 'debugSetInstantBuild'; value: boolean };

export type CommandResult = { ok: true; buildingId?: number } | { ok: false; reason: string };

const fail = (reason: string): CommandResult => ({ ok: false, reason });

export function checkUpgrade(state: GameState, ctx: SimContext, factionId: number, b: Building): Check {
  const { config } = ctx;
  const faction = state.factions[factionId];
  if (b.owner !== factionId) return { ok: false, reason: 'Not your building' };
  const def = getBuildingDef(config, b.defId);
  if (!def.upgradesTo) return { ok: false, reason: 'No upgrade available' };
  if (b.phase !== 'active') return { ok: false, reason: 'Building is busy' };
  const target = getBuildingDef(config, def.upgradesTo);
  if (target.tier > faction.tier) return { ok: false, reason: `Requires ${config.tiers[target.tier].name}` };
  const missing = missingFor(faction.resources, target.cost);
  if (missing.length) return { ok: false, reason: `Not enough ${resourceNames(config, missing)}` };
  return { ok: true };
}

export function checkResearch(state: GameState, ctx: SimContext, factionId: number): Check {
  const faction = state.factions[factionId];
  const next = ctx.config.tiers[faction.tier + 1];
  if (!next) return { ok: false, reason: 'Final tier reached' };
  if (faction.research) return { ok: false, reason: 'Already advancing' };
  const missing = missingFor(faction.resources, next.cost);
  if (missing.length) return { ok: false, reason: `Not enough ${resourceNames(ctx.config, missing)}` };
  return { ok: true };
}

export function executeCommand(state: GameState, ctx: SimContext, factionId: number, cmd: Command): CommandResult {
  const { config, events } = ctx;
  const faction = state.factions[factionId];
  if (!faction) return fail('Unknown faction');

  /** Look up a building this faction owns. */
  const own = (id: number): Building | string => {
    const b = state.buildings[id];
    if (!b) return 'No such building';
    if (b.owner !== factionId) return 'Not your building';
    return b;
  };

  switch (cmd.type) {
    case 'placeBuilding': {
      const check = checkPlacement(state, config, factionId, cmd.defId, cmd.x, cmd.y);
      if (!check.ok) return fail(check.reason);
      const def = getBuildingDef(config, cmd.defId);
      pay(faction.resources, def.cost);
      const b = createBuilding(state, factionId, def, cmd.x, cmd.y, 'constructing');
      events.emit('buildingPlaced', { building: b });
      if (state.debug.instantBuild) completeConstruction(ctx, b);
      return { ok: true, buildingId: b.id };
    }

    case 'upgradeBuilding': {
      const b = own(cmd.buildingId);
      if (typeof b === 'string') return fail(b);
      const check = checkUpgrade(state, ctx, factionId, b);
      if (!check.ok) return fail(check.reason);
      const target = getBuildingDef(config, getBuildingDef(config, b.defId).upgradesTo!);
      pay(faction.resources, target.cost);
      b.phase = 'upgrading';
      b.upgradeTarget = target.id;
      b.progress = 0;
      if (state.debug.instantBuild) completeConstruction(ctx, b);
      return { ok: true, buildingId: b.id };
    }

    case 'demolishBuilding': {
      const b = own(cmd.buildingId);
      if (typeof b === 'string') return fail(b);
      const def = getBuildingDef(config, b.defId);
      if (def.category === 'core') return fail('The castle cannot be demolished');
      // Refund a share of what was actually spent on this building (incl. a pending upgrade).
      grant(faction.resources, def.cost, config.rules.demolishRefund);
      if (b.upgradeTarget) grant(faction.resources, getBuildingDef(config, b.upgradeTarget).cost, config.rules.demolishRefund);
      removeBuilding(state, def, b);
      events.emit('buildingDemolished', { factionId, buildingId: b.id, defId: def.id });
      return { ok: true };
    }

    case 'toggleBuilding': {
      const b = own(cmd.buildingId);
      if (typeof b === 'string') return fail(b);
      if (isSite(b)) return fail('Cannot pause a construction site');
      b.enabled = !b.enabled;
      return { ok: true, buildingId: b.id };
    }

    case 'startResearch': {
      const check = checkResearch(state, ctx, factionId);
      if (!check.ok) return fail(check.reason);
      const next = config.tiers[faction.tier + 1];
      pay(faction.resources, next.cost);
      faction.research = { targetTier: next.index, progress: 0, duration: next.researchTime };
      events.emit('researchStarted', { factionId, tier: next.index });
      if (next.researchTime <= 0 || state.debug.instantBuild) advanceTier(faction, ctx, next.index);
      return { ok: true };
    }

    case 'trainTroops': {
      const why = trainTroops(state, ctx, faction, cmd.count);
      return why ? fail(why) : { ok: true };
    }
    case 'march': {
      const why = march(state, faction, { kind: 'castle', faction: cmd.target }, cmd.count);
      return why ? fail(why) : { ok: true };
    }
    case 'attackCamp': {
      const why = march(state, faction, { kind: 'camp', camp: cmd.camp }, cmd.count);
      return why ? fail(why) : { ok: true };
    }
    case 'recallArmies':
      recall(state, factionId);
      return { ok: true };
    case 'diplomacy': {
      const why = diplomacyAction(state, ctx, factionId, cmd.to, cmd.action, cmd.offerId, cmd.accept);
      return why ? fail(why) : { ok: true };
    }
    case 'chooseLegacy': {
      if (faction.legacy.points < 1) return fail('No legacy points to spend');
      if (!LEGACIES.some((l) => l.id === cmd.id) || faction.legacy.chosen.includes(cmd.id)) return fail('Not available');
      faction.legacy.chosen.push(cmd.id);
      faction.legacy.points--;
      if (faction.legacy.points < 1 || faction.legacy.chosen.length >= LEGACIES.length) state.realm.pendingLegacy = false;
      return { ok: true };
    }
    case 'crisisChoice': {
      const why = resolveCrisis(state, ctx, factionId, cmd.option);
      return why ? fail(why) : { ok: true };
    }
    case 'tradeDeal': {
      if (!isGood(cmd.good)) return fail('That cannot be traded');
      const why = sendCaravan(state, ctx, factionId, cmd.partner, cmd.good, cmd.dir, cmd.amount);
      return why ? fail(why) : { ok: true };
    }
    case 'addTradeRoute': {
      if (!isGood(cmd.good)) return fail('That cannot be traded');
      const r = addRoute(state, factionId, cmd.partner, cmd.good, cmd.dir, cmd.limit);
      return typeof r === 'string' ? fail(r) : { ok: true };
    }
    case 'editTradeRoute': {
      const tr = state.trade;
      const r = tr.routes.find((x) => x.id === cmd.id && x.owner === factionId);
      if (!r) return fail('No such route');
      if (cmd.remove) { tr.routes = tr.routes.filter((x) => x !== r); return { ok: true }; }
      if (cmd.limit !== undefined) r.limit = Math.max(0, Math.round(cmd.limit));
      if (cmd.paused !== undefined) r.paused = cmd.paused;
      return { ok: true };
    }

    case 'debugAddResources': {
      for (const r of config.resources) faction.resources[r.id] = (faction.resources[r.id] ?? 0) + cmd.amount;
      return { ok: true };
    }

    case 'debugCompleteConstruction': {
      for (const b of Object.values(state.buildings)) if (b.owner === factionId && isSite(b)) completeConstruction(ctx, b);
      return { ok: true };
    }

    case 'debugUnlockNextTier': {
      const next = config.tiers[faction.tier + 1];
      if (!next) return fail('Final tier reached');
      advanceTier(faction, ctx, next.index);
      return { ok: true };
    }

    case 'debugSetInstantBuild': {
      state.debug.instantBuild = cmd.value;
      return { ok: true };
    }
  }
}
