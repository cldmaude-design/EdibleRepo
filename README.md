# City-State: Phase 1 Vertical Slice

An isometric city-state strategy prototype: era progression in the spirit of Empire Earth II, with tangible resource and workforce flow in the spirit of Manor Lords, scaled to modern and futuristic city-states.

Built with TypeScript, HTML Canvas 2D and Vite. No runtime dependencies.

## Running

Node is installed locally at `~/.local/lib/node`. Add it to your PATH (put this line in `~/.bashrc` to keep it):

```bash
export PATH=$HOME/.local/lib/node/bin:$PATH
cd ~/citystate
npm run dev        # http://localhost:5173
npm test           # headless simulation tests
npm run build      # typecheck + production build into dist/
```

## Controls

| Input | Action |
|---|---|
| Left panel → click map | Place a building (the tool stays active for repeated placement) |
| Click a building | Inspect it, then Upgrade, Pause or Demolish |
| Right-click / Esc | Cancel tool or selection |
| Right/middle drag, left drag (select mode), WASD/arrows | Pan |
| Mouse wheel | Zoom toward the cursor |
| Space / 1–4 / ⏭ | Pause / speed 1×, 2×, 4×, 8× / step one tick |
| U / Delete | Upgrade / demolish the selected building |
| Home | Recenter on the core |
| `` ` `` | Debug panel (cheats, efficiency overlay, new map, save/load) |

## Architecture

```
data/            JSON config: resources, buildings, tech tiers, map gen, rules
src/config/      schema types + validating registry (catches broken cross-refs at load)
src/core/        GameState (plain JSON), SimLoop (fixed step), Simulation (tick pipeline),
                 Game facade, EventBus, seeded Rng
src/world/       grid helpers, map generator, placement rules
src/systems/     one function per concern, run in order every tick
src/commands/    validated player intents (the only way the UI mutates state)
src/render/      isometric projection, camera, Canvas renderer (read-only over state)
src/ui/          DOM HUD panels, input, UI-only state
tests/           headless sim tests (no DOM)
```

**Dependency direction:** `ui/render → core/commands → systems → world → config`. Nothing in `core/`, `systems/`, `world/` or `commands/` touches the DOM. The tests prove this by running the full sim in Node.

**The tick pipeline** runs at 5 ticks per game-second, scaled by speed:

1. **Capacity**: housing from built homes, storage from depots.
2. **Workforce**: population fills jobs. Construction sites go first, then categories by `rules.categoryPriority` (power > food > extraction > …).
3. **Power**: generator supply scales with staffing and fuel. If demand exceeds supply, every consumer gets the same brownout ratio.
4. **Construction**: progress per second = assigned builders ÷ required builders.
5. **Production**: `efficiency = staffing × power × inputs × node`. Output and inputs scale with efficiency. Extractors deplete the nodes under them. Capped resources are clamped to storage.
6. **Population**: people eat food and grow toward housing capacity. They starve without food and emigrate if housing is lost.
7. **Tech**: research timer. The next tier unlocks buildings and upgrades and expands the territory radius.

**Determinism:** the map comes from the seed, buildings iterate in id order, and the timestep is fixed. Same seed plus same commands gives an identical state; there's a test for this. Save/load is `JSON.stringify(state)`.

## Adding content (no code changes)

- **New building:** add an entry to `data/buildings.json`. Set `requiresNode` for extractors and `upgradesTo` for upgrade chains (an upgrade must keep the same footprint). Upgrade-only buildings use `"buildable": false`.
- **New resource:** add it to `data/resources.json`. The HUD picks it up automatically.
- **New era:** append to `data/techTiers.json` with the next `index`.
- **New deposit type:** add to `map.json → nodeTypes`.

A typo such as an unknown resource id or a missing upgrade target throws a `ConfigError` at startup that lists every problem.

## Phase 1 simplifications (candidates for Phase 2)

- Workers don't walk anywhere: jobs are filled instantly from a global pool. A logistics/road layer and travel distance would make flows physical.
- Resources are a single city-wide stockpile, not per-depot.
- Painter's sort uses footprint-center depth, which is fine for non-overlapping boxes but not perfect for every mixed-size case.
- Placeholder balance numbers.
