# Castle Kingdom — build castle-kingdom-2026-12-09-2315

A medieval 3D reskin of this repo's City-State game, played around low-poly castles.
**Based on City-State commit `eabf5bf`** ("Add 2-5 city-states and a new-game setup screen").
Recall it from here: everything needed to rebuild or change it is in this folder.

## Where things are
| Path | What |
|---|---|
| `public/castle-kingdom/index.html` | The playable game, one self-contained page. Vite copies `public/` into the Pages site, so it is live at `<pages-url>/castle-kingdom/` |
| `castle-kingdom/src/` | Source. Sim, systems, commands, config and the setup screen are copies of `src/` at `eabf5bf`, with wording changes only |
| `castle-kingdom/data/` | Medieval data in the same schema as `data/` (buildings, resources, ages, map, houses) |
| `castle-kingdom/build.sh` | Rebuilds the page from source (esbuild + python3) |

## Features
- 2-5 castles: you plus rival houses (Aldmere, Crowmont, Greywood, Goldhaven, Valerin), each with its own resources, age and lands. Rivals idle until AI lands, same as City-State.
- New-game setup screen with minimap (castles, seed, map size 144/192/288, water, hills, resource abundance). Opens at start, via New game, the N key or the debug panel.
- Lands tinted and bordered in each house's colour (yours in gold); rival castles fly their house banners and show their name; rival buildings get a coloured ground ring.
- Village -> Town -> Kingdom ages; 17 buildings, each with its own 3D model.

## What's new versus City-State
- `src/render/Renderer3D.ts`: three.js renderer (same read-only contract as the 2D `Renderer`), orbit camera, ground picking, faction territories/borders/labels
- `src/render/Models.ts`: one low-poly model per building id; the castle is the old 3D castle level, modelled for 7x7 and scaled to the castle's footprint (now 5x5), banners in the owner's colour
- `src/render/Textures.ts`: procedural canvas textures (grass, stone, roof tiles, thatch, plaster, wood, water, fields); no image files
- `src/ui/Input3D.ts`: drag pan, right-drag/twist rotate, wheel/pinch zoom, Q/E/WASD
- `src/main.ts`, UI wording and `styles.css`: rewired to the 3D view and retitled (power -> Water, tiers -> ages, credits -> Gold, city-states -> houses)
- The 2D `Renderer.ts`, `Camera.ts`, `Input.ts` are kept but unused (only `ViewModel` is imported from `Renderer.ts`)

## Keeping it in step with City-State
When City-State's sim changes: copy the new `src/` over this folder's `src/` except the four new files above and `main.ts`,
re-apply the wording changes (search for Power/Tech tier/Research/City-State), port any `main.ts` wiring, then run `build.sh`.

## Changes after the upload (2026-12-09)
- The web upload had flattened every file into the repo root. They were moved (unchanged) back into the layout above: `castle-kingdom/src/...`, `castle-kingdom/data/`, `castle-kingdom/index.html`, `castle-kingdom/build.sh`.
- Map sizes tripled: small 144, medium 192, large 288 (`data/map.json`).
- Castle footprint 7x7 -> 5x5 (`data/buildings.json`); the castle model scales to the footprint (`Models.ts`).
- Resource deposits are drawn as instanced meshes (`Renderer3D.ts buildNodes`) so big maps with thousands of deposits stay fast.
- `build.sh` also writes the repo-root `index.html`, because the site root currently serves Castle Kingdom; it keeps the search meta tag and the "could not load the 3D library" fallback the published page had.

## Rules kept
- Does not touch `src/`, `tests/`, `data/`, the root `index.html`, `package.json` or the Pages workflow.
- `castle-kingdom/` is outside the tsconfig `include`, so CI does not typecheck it.
- three.js r128 loads from cdnjs at runtime (global `THREE`).

## Not yet verified
Tested in headless Chrome with a three.js stand-in (setup screen, 5 houses on a large map, all buildings, rival-land rule, new game, phone layout: no errors). Real 3D rendering not yet seen by Claude.
