/**
 * Right panel: details + actions for the selected building, or info on the
 * hovered tile. Stats and action buttons are rendered into separate
 * containers so rapidly changing numbers don't recreate the buttons.
 */
import { checkUpgrade } from '../commands/Commands';
import type { Game } from '../core/Game';
import type { Building } from '../core/GameState';
import { tileAt } from '../world/Grid';
import { territoryOwner } from '../world/Placement';
import { costHtml, defSummaryRows, escapeHtml, fmt, kvHtml, ratesHtml, setHtml } from './format';
import type { UiState } from './UiState';

const STATUS_TEXT: Record<string, string> = {
  noWorkers: 'No workers', understaffed: 'Understaffed', lowPower: 'Low water', burning: 'On fire!',
  noInput: 'Missing inputs', depleted: 'Deposit depleted', disabled: 'Paused',
};

export class Inspector {
  private readonly el = document.getElementById('inspector')!;
  private readonly statsEl: HTMLElement;
  private readonly actionsEl: HTMLElement;

  constructor(private readonly game: Game, private readonly ui: UiState, private readonly openTrade: () => void = () => {}) {
    this.el.innerHTML = '<div data-part="stats"></div><div data-part="actions" class="actions"></div>';
    this.statsEl = this.el.querySelector('[data-part="stats"]')!;
    this.actionsEl = this.el.querySelector('[data-part="actions"]')!;
    this.actionsEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
      const id = this.ui.selectedBuildingId;
      if (!btn || id === null) return;
      this.run(btn.dataset.action!, id);
    });
  }

  /** Also used by hotkeys. */
  run(action: string, buildingId: number): void {
    if (action === 'trade') this.openTrade();
    if (action === 'upgrade') this.game.dispatch({ type: 'upgradeBuilding', buildingId });
    if (action === 'toggle') this.game.dispatch({ type: 'toggleBuilding', buildingId });
    if (action === 'demolish' && this.game.dispatch({ type: 'demolishBuilding', buildingId }).ok) {
      this.ui.selectedBuildingId = null;
    }
  }

  update(): void {
    const b = this.ui.selectedBuildingId !== null ? this.game.state.buildings[this.ui.selectedBuildingId] : undefined;
    if (!b) {
      this.ui.selectedBuildingId = null;
      this.renderTile();
      setHtml(this.actionsEl, '');
      return;
    }
    this.renderBuilding(b);
  }

  private renderBuilding(b: Building): void {
    const { config, state, ctx } = this.game;
    const def = config.buildingById.get(b.defId)!;
    const owner = state.factions[b.owner];
    const mine = b.owner === state.playerId;
    const rows: [string, string][] = [
      ['Owner', `<span style="color:${owner.color}">${escapeHtml(owner.name)}</span>${mine ? ' (you)' : ''}`],
    ];

    if (!mine && def.category === 'core') {
      // Scouting view of a rival city-state.
      rows.push(['Age', config.tiers[owner.tier].name]);
      rows.push(['Population', `${Math.floor(owner.population)}`]);
      rows.push(['Buildings', `${Object.values(state.buildings).filter((x) => x.owner === owner.id).length}`]);
      const rel = Math.round(state.realm.relations[owner.id][state.playerId]);
      const st = state.realm.stance[state.playerId][owner.id];
      rows.push(['Status', owner.controller === 'conquered' ? '<span class="bad">conquered</span>' : st === 'war' ? '<span class="bad">at war with you</span>' : st === 'alliance' ? '<span class="good">your ally</span>' : 'at peace']);
      rows.push(['Feeling toward you', `${rel > 0 ? '+' : ''}${rel}`]);
      rows.push(['Troops', `${Math.floor(owner.troops)}`]);
    } else if (b.phase !== 'active') {
      const target = config.buildingById.get(b.upgradeTarget ?? b.defId)!;
      const builders = target.builders ?? config.rules.defaultBuilders;
      rows.push([b.phase === 'upgrading' ? `Upgrading → ${escapeHtml(target.name)}` : 'Under construction',
        `${Math.floor((b.progress / Math.max(0.001, target.buildTime)) * 100)}%`]);
      rows.push(['Builders', `${b.assignedWorkers}/${builders}`]);
    } else {
      if (def.workers) rows.push(['Workers', `${b.assignedWorkers}/${def.workers}`]);
      if (def.workers || def.produces || def.power) rows.push(['Efficiency', `${Math.round(b.efficiency * 100)}%`]);
      if (def.produces) rows.push(['Output', ratesHtml(config, def.produces, b.efficiency)]);
      if (def.consumes) rows.push(['Input', ratesHtml(config, def.consumes, b.efficiency)]);
      if (def.power) {
        const out = def.power > 0 ? def.power * b.efficiency : def.power;
        rows.push(['Water', `${out > 0 ? '+' : ''}${fmt(out)}`]);
      }
      if (def.housing) rows.push(['Housing', `${def.housing}`]);
      if (def.storage) rows.push(['Storage', `+${def.storage}`]);
      if (def.caravans) rows.push(['Caravans', `${Math.ceil(def.caravans * b.efficiency - 0.01)} / ${def.caravans}`]);
      if (def.upkeep) rows.push(['Upkeep', ratesHtml(config, def.upkeep)]);
      if (def.requiresNode) {
        let left = 0;
        for (let dy = 0; dy < def.footprint[1]; dy++) for (let dx = 0; dx < def.footprint[0]; dx++) {
          const n = tileAt(state.map, b.x + dx, b.y + dy)?.node;
          if (n?.type === def.requiresNode) left += n.amount;
        }
        if (config.nodeTypeById.get(def.requiresNode)!.depletes) rows.push(['Deposit left', fmt(left)]);
      }
    }

    const chips = b.status.map((s) => `<span class="chip">${STATUS_TEXT[s] ?? s}</span>`).join('');
    setHtml(this.statsEl, `<h2>${mine ? 'Building' : 'Rival building'}</h2><h3>${escapeHtml(def.name)}</h3>
      <div class="muted">${escapeHtml(def.description ?? '')}</div>
      ${chips ? `<div class="chips">${chips}</div>` : ''}${kvHtml(rows)}`);

    let actions = '';
    if (!mine) {
      setHtml(this.actionsEl, '');
      return;
    }
    if (def.caravans && b.phase === 'active') actions += `<button data-action="trade" class="primary">⚖ Open trade (T)</button>`;
    if (def.upgradesTo) {
      const target = config.buildingById.get(def.upgradesTo)!;
      const check = checkUpgrade(state, ctx, state.playerId, b);
      actions += `<button data-action="upgrade" ${check.ok ? '' : `disabled title="${escapeHtml(check.reason)}"`}>
        Upgrade → ${escapeHtml(target.name)} <span class="cost-list">(${costHtml(config, target.cost)})</span></button>`;
    }
    if (b.phase === 'active' && def.category !== 'core') {
      actions += `<button data-action="toggle">${b.enabled ? '⏸ Pause' : '▶ Resume'}</button>`;
    }
    if (def.category !== 'core') actions += `<button data-action="demolish" class="danger" title="Refunds ${config.rules.demolishRefund * 100}% (Del)">Demolish</button>`;
    setHtml(this.actionsEl, actions);
  }

  private renderTile(): void {
    const { config, state } = this.game;
    const h = this.ui.hoverTile;
    const t = h && tileAt(state.map, h.x, h.y);
    if (!h || !t) {
      setHtml(this.statsEl, `<h2>Inspector</h2><div class="muted">Pick a building on the left, then click the map to place it.
        Click a building to inspect it. Drag to pan, right-drag (or Q/E) to rotate, scroll or pinch to zoom. Press H or the Realm button for houses, armies and crowns. Click your Market (or press T) to trade: gold only comes from trade.
        Press \` to open the debug panel.</div>`);
      return;
    }
    const rows: [string, string][] = [
      ['Tile', `${h.x}, ${h.y}`],
      ['Terrain', config.terrainById.get(t.terrain)!.name],
      ['Territory', territoryHtml(this.game, h.x, h.y)],
    ];
    if (t.node) {
      const nt = config.nodeTypeById.get(t.node.type)!;
      rows.push(['Resource', `<span style="color:${nt.color}">${nt.name}</span>`]);
      if (nt.depletes) rows.push(['Remaining', `${fmt(t.node.amount)} / ${fmt(t.node.max)}`]);
    }
    let extra = '';
    if (this.ui.tool.kind === 'build') {
      const def = config.buildingById.get(this.ui.tool.defId)!;
      extra = `<div style="margin-top:8px"><b>Placing:</b> ${escapeHtml(def.name)}</div>
        <div class="cost-list">${costHtml(config, def.cost, this.game.player.resources)}</div>${kvHtml(defSummaryRows(config, def))}
        <div class="muted">Right-click or press Esc to cancel.</div>`;
    }
    setHtml(this.statsEl, `<h2>Tile</h2>${kvHtml(rows)}${extra}`);
  }
}

function territoryHtml(game: Game, x: number, y: number): string {
  const owner = territoryOwner(game.state, game.config, x, y);
  if (owner === null) return '<span class="muted">unclaimed</span>';
  if (owner === game.state.playerId) return '<span class="good">yours</span>';
  const f = game.state.factions[owner];
  return `<span style="color:${f.color}">${escapeHtml(f.name)}</span>`;
}
