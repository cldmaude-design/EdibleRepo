/** Bottom-right message feed driven by simulation events. */
import type { Game } from '../core/Game';

const MAX_ENTRIES = 6;
const LIFETIME_MS = 6000;

export class EventLog {
  private readonly el = document.getElementById('log')!;

  constructor(game: Game) {
    const { events, config } = game;
    const name = (id: string) => config.buildingById.get(id)?.name ?? id;
    // Only the local player's events are shown; rivals' are ignored here.
    const mine = (factionId: number) => factionId === game.state.playerId;
    events.on('constructionCompleted', ({ building }) => mine(building.owner) && this.push(`${name(building.defId)} completed`));
    events.on('upgradeCompleted', ({ building }) => mine(building.owner) && this.push(`Upgraded to ${name(building.defId)}`));
    events.on('researchStarted', ({ factionId, tier }) => mine(factionId) && this.push(`Advancing to the ${config.tiers[tier].name}…`));
    events.on('tierAdvanced', ({ factionId, tier }) => mine(factionId) && this.push(`🎉 Your realm is now a ${config.tiers[tier].name}! Territory expanded.`));
    events.on('nodeDepleted', ({ factionId, type }) => mine(factionId) && this.push(`A ${config.nodeTypeById.get(type)?.name ?? type} tile was exhausted`, 'warn'));
    events.on('notice', ({ factionId, level, message }) => mine(factionId) && this.push(message, level));
  }

  push(message: string, level: 'info' | 'warn' = 'info'): void {
    // Collapse repeats (e.g. spamming an invalid click).
    const last = this.el.lastElementChild as HTMLElement | null;
    if (last?.dataset.msg === message) last.remove();
    const div = document.createElement('div');
    div.className = `entry ${level}`;
    div.dataset.msg = message;
    div.textContent = message;
    this.el.appendChild(div);
    while (this.el.children.length > MAX_ENTRIES) this.el.firstElementChild!.remove();
    setTimeout(() => { div.style.opacity = '0'; }, LIFETIME_MS);
    setTimeout(() => div.remove(), LIFETIME_MS + 700);
  }
}
