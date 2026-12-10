# engine-reference — reading material only

https://cldmaude-design.github.io/EdibleRepo/


Extracted verbatim from the previous game (`main` @ `38a5564`) by **Claude: Goofy**, 2026-12-09.
**Read-only.** Nothing here was edited, and no file in the source game was touched.

The new game will likely need a new engine, so treat these as **worked examples of a technique**,
not as a library to import. What makes them worth keeping is the approach: all art drawn by code
from one shared palette, cached to canvas dataURLs, with no bitmap pipeline at all.

| file | what it shows |
|---|---|
| `ANIM.js` | the whole pixel-art engine block — rect/pixel/line/disc/value-noise/offscreen-canvas/seeded-RNG primitives plus figure, ship and planet builders |
| `sprite.js` | ASCII rows + a palette map -> a cached canvas dataURL used as a CSS background-image |
| `spriteFn.js` | per-pixel draw from a function, cached the same way |
| `PAL.js` | named colour ramps used by the animated scenes |
| `STY.js` | the per-faction style table |
| `icon.js`, `ICONS.js` | 7x7 pixel SVG icons |
| `portrait.js` | 24x24 character portraits at x3 — dithered 3-tone background, rim light |
| `pxPlanet.js`, `pxStar.js` | pixel planets and stars drawn as 3 px blocks |
| `nebula.js` | procedural fbm-noise nebulae |
| `boom.js`, `lasers.js` | SVG-animated explosions and laser lines |
| `sprites.js`, `shipPx.js`, `fleetIcon.js` | one ship silhouette recoloured per faction; ship classes in SVG |

## The lesson attached to these files

`STY.js` is the surface of the longest-lived bug in the previous game: scenes that hardcoded one
faction's style table instead of reading the player's. **Anything player-chosen — faction, name,
palette, portrait — gets read from state at draw time, never written into a scene literal.**
See `lessons/project-nova-lessons-2026-12-09.md` §3.3.
