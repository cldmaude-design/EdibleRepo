# Castle Kingdom — build castle-kingdom-2026-12-09-2350

A medieval 3D strategy game grown from this repo's City-State, played around low-poly castles.
**Based on City-State commit `eabf5bf`**, plus the post-upload changes merged at `6e5ad4f` (bigger maps, 5x5 castle, instanced deposits, blue water).
Recall it from here: everything needed to rebuild or change it is in `castle-kingdom/`.

## Where things are
| Path | What |
|---|---|
| `public/castle-kingdom/index.html` | The playable game, one self-contained page. Vite copies `public/` into the Pages site, so it is live at `<pages-url>/castle-kingdom/` |
| `index.html` (repo root) | Same page; the site root currently serves Castle Kingdom. `build.sh` writes both |
| `castle-kingdom/src/` | Source (see below) |
| `castle-kingdom/data/` | Medieval data in City-State's schema, extended (houses, landmarks, military buildings) |
| `castle-kingdom/build.sh` | Rebuilds both pages from source (esbuild + python3) |

## Features
**Town life (stage 1)**
- Villagers walk auto-generated dirt paths between each building's door and its castle gate (A* on the grid); carriers haul goods home.
- Day/night every 30 s of game time (sunset colours, stars, lit windows, gate torches); fewer people out at night.
- Seasons every 2 min: farm output Spring 1.0 / Summer 1.2 / Autumn 1.4 / Winter 0.35, winter eating x1.3; grass, leaves and fields change colour, snowy winters.
- Chimney smoke, forge glow, turning watermill wheels.

**Houses and landmarks (stage 2)**
- Pick your house in the setup screen. Each house has a trait, a unique building (★) and an AI temper: Aldmere (food +20%, Great Granary), Crowmont (soldiers +15%, War Camp, warlike), Greywood (stone +25%, build +20%, Mason's Lodge), Goldhaven (gold +25%, better trade, Counting House), Valerin (knowledge +30%, Abbey).
- Age up by building one of two landmarks (AoE IV style): Town = Stone Cathedral or Great Keep; Kingdom = Royal Exchange or University. Each has its own bonus.
- Architecture changes with the age: thatch -> clay tiles -> slate and stone; castles gain banners and a taller keep.
- Pixel crests (shield + pattern + symbol) and 24x24 lord portraits (dithered 3-tone light, rim light, like `portrait.js`), drawn in code in `render/Heraldry.ts`.

**AI rivals and diplomacy (stage 3)**
- Rival houses are AI (`realm/AI.ts`): they build to their needs, raise landmarks, upgrade, train troops, march, clear bandits. Same rules and costs as the player.
- Relations -100..100 with remembered reasons (gifts, trade, refusals, wars), drifting toward each house's temper, border friction, envy of crown holders, trade (+) and shared enemies (+).
- Actions: gift 100 gold, trade routes (both need a market; +1.2 gold/s each), alliances (need +30), war, peace (the other side accepts after 3 min of war or when losing), 2-min truce after peace.
- AI houses send offers (trade, alliance, peace, tribute demands) that the player answers in the Realm window.

**War (stage 4)**
- Barracks / War Camp / Great Keep let you train soldiers (each is one of your people; they eat food and draw pay). Watchtowers and connecting Stone Walls add defense.
- Armies march across the map with the house crest banner, besiege castles (arrows, blasts), and either break or storm them. A stormed castle's lands, buildings, half its stores and people pass to the conqueror.
- Bandit camps appear in the wilds and raid the nearest house; raids set buildings on fire (no output for 40 s, 10% gold/food stolen) unless guards and towers drive them off. Clearing a camp pays 150 gold.

**Crowns, legacy and victory (stage 5)**
- Crowns (Empire Earth II style): Gold (gold earned), Sword (army + battles won), Faith (knowledge + landmarks). The leader takes the crown and its bonus.
- Legacy paths per age (Civ VII style): Economic, Military, Science, Culture, two milestones each; milestones give legacy points to spend on 8 permanent bonuses.
- Crises at 8, 18 and 30 min hit every house (plague, blight, peasant revolt, long winter) with 3 policy choices; the game pauses for the player's choice.
- Victory: Conquest (all other castles), Crowns (hold all three for 5 min), Golden Age (Kingdom + all 4 paths complete + 10 min as a Kingdom). Defeat if your castle falls. End screen shows the chronicle.

## Source map
- `src/realm/`: `RealmState.ts` (types, calendar, deterministic rolls), `Realm.ts` (modifiers, landmarks -> ages, legacy, crowns, crises, victory), `AI.ts`, `Diplomacy.ts`, `War.ts`.
- `src/core/Simulation.ts`: `realmPre` (modifiers) runs before the faction systems and `realmPost` after; `ProductionSystem`, `PopulationSystem`, `ConstructionSystem` read `f.mods` and the season.
- `src/commands/Commands.ts`: new commands `trainTroops`, `march`, `attackCamp`, `recallArmies`, `diplomacy`, `chooseLegacy`, `crisisChoice` (the AI uses the same path).
- `src/render/`: `Renderer3D.ts`, `Models.ts` (29 models, age-aware), `Textures.ts`, `Life.ts` (paths, walkers, armies, camps, fires, smoke, sky, seasons), `Heraldry.ts`.
- `src/ui/`: `RealmPanel.ts` (Houses / Army / Crowns tabs, H key), `Modals.ts` (crisis, legacy, end), `TechPanel.ts` (Age panel with landmarks and legacy paths), house picker in `SetupScreen.ts`.
- Save version is 3 (older saves are refused).

## Balance notes (all-AI headless runs, 4-5 houses, 60 min)
- Every house reaches Town by ~6-13 min; Kingdom by ~12-45 min.
- Crowmont is the only warlike AI and wins most often (conquest around 20-40 min). Its strength bonus was cut from +25% to +15%.
- Outcomes vary by map: conquest, crown victory, golden age, or no winner within an hour.
- Open: other AIs rarely start wars, so they seldom fill the military legacy path; consider a second warlike temper or AI counter-attacks.

## Rules kept
- Does not touch City-State's `src/`, `tests/`, `data/`, `package.json` or the Pages workflow. (The root `index.html` is written by `build.sh` because the site root serves Castle Kingdom, as set up after the upload.)
- `castle-kingdom/` is outside the tsconfig `include`, so CI does not typecheck it. It typechecks cleanly with its own `tsc --noEmit` (strict) against `src` and `data`.
- three.js r128 loads from cdnjs at runtime (global `THREE`).

## Not yet verified
Tested headlessly: the full simulation with all-AI houses on several seeds and sizes, and the interface in headless Chrome with a three.js stand-in (setup + house picker, building, house-only rule, training, diplomacy, war, march, landmark age-up, crisis, legacy and end pop-ups, phone layout): no errors. The real 3D rendering (villagers, armies, day/night, seasons) has not been seen by Claude yet.

## Changes after the stage 1-5 upload (2026-12-10)
- The upload had flattened the files into the repo root again; they were moved back into `castle-kingdom/` (unchanged). `src/core/Simulation.ts` was missing from the upload and was restored from the published page's code.
- Bigger UI: `--ui` in `src/ui/styles.css` (default 1.25) multiplies every panel, button and text size. Phones (760px wide or less) keep 1.

## Trade economy (2026-12-10)
Gold now comes only from trade (`src/realm/Trade.ts`, state in `GameState.trade`, save version 4).
- The castle, Market and Counting House no longer make gold. Markets run 3 caravans, the Counting House and Royal Exchange 3 each, scaled by staffing.
- **Distant realms** (1-3, setup option): The Saffron League, Hollowfjord, The Myrrhan Isles. Each sits beyond one map edge, buys and sells different goods at its own prices, never runs dry, trades with the other realms in the background, and levels up as trade volume grows (deeper markets, slightly better prices).
- **Houses** trade with each other once they have a trade agreement (Realm window). A house pays from its own treasury, buys only what it is short of and not exporting itself, and sells only what it can spare.
- **Prices move**: selling a lot of one good to a realm lowers what it pays and buying raises what it asks; both recover over about a minute. Base prices: food 2, stone 2.5, iron 9, silver 14 gold.
- **Caravans** are ox carts on the map (`render/Life.ts`): goods go out and gold comes back (or gold out, goods back). One load is 80 units (Caravans legacy and Goldhaven +50%). Trade income bonuses (Goldhaven, Royal Exchange, Royal Mint, Crown of Gold) apply to sale proceeds.
- **Trade window** (`ui/TradePanel.ts`): opens when you click your Market, with the Trade button or T. Partners, live prices, one-off deals, standing routes (sell above / buy up to a limit), caravans on the road and recent deals.
- **AI**: builds a Market early, keeps sell routes for surpluses aimed at the partner earning the most gold per second, buys food/iron/silver/stone it lacks, and adds quarries and farms for export while gold is short.
- HUD rates now cover the whole tick (trade, troop pay), averaged over 30 s for gold and 10 s for the rest; the AI uses production-only rates (`derived.prodRates`).
- Balance (all-AI, medium, 4 houses, 5 seeds): Town at ~4-6 min and Kingdom at ~10-19 min, close to before. Open: Crown victories around 9-12 min happen often (they did before this change too); the crown thresholds may want raising.

## Fixes (2026-12-10)
- Freeze: a building whose door touches a castle gate made a one-tile villager path and the walker code threw every frame, stopping the game loop. Such paths are skipped now.
- Graphics memory leak: bandit camps, siege arrows and smoke/spark particles allocated new geometry every frame and never freed it (~180 geometries a second with a camp on the map). They now share geometry and dispose per-frame objects.
