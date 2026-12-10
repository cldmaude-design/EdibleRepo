# ASSET_ROADMAP: one Sovereign Pixel look across the whole game

Build: `alex-2026-12-09-2135` · Worker: Claude:Alex · Plan only: nothing here is built yet.

**Scope guard:** the user's rule is that the **main game stays exactly as it is.** So every item below is aimed at **(a)** the Mil-Mil DLC, Nightfall and the minigames, where art work is already approved, or **(b)** a *proposal* for the main game that needs its own yes. No DLC feature may appear in the main game. Every swap needs a before/after image first.

**How things get made:** draft as code (sprite rows, `spriteFn`, SVG) in a separate `lab/` page → check against the palette and rules → show before/after → user approves → back up → apply.

---

## §0. The Sovereign palette (single source of truth)

These ramps are taken from the colours the game already uses most, so new work matches old work. Each ramp runs dark → light. New art uses only these colours (≤ 4 per material, ≤ 16 per sprite).

| Ramp | Colours | Used for |
|---|---|---|
| Void (backgrounds) | `#05070f` `#0a1020` `#1b2547` `#2c355c` `#8f98b8` | Space, panels, outlines on cool objects |
| Gold (UI, the player) | `#3a2418` `#8a6a34` `#c9a04a` `#e8c468` `#ffd166` `#fff4d0` | Borders, titles, highlights, stars |
| Ember (Vorrani) | `#3a0e10` `#6a3a2c` `#c25a3c` `#ff9a3c` `#ffd27a` | Vorrani ships, fire, lances |
| Alarm | `#5a1410` `#ff4d4d` `#ff6a5a` | Damage, warnings |
| Lavender (Celest) | `#1c1834` `#2a2448` `#c9b6ff` `#f4ecd0` | Celest, diplomacy, Tamar |
| Ice (Kethari, science) | `#2f5a96` `#8fd3ff` `#9fd8ff` `#ffffff` | Kethari, the player fleet, shields |
| Jade (Thal) | `#0c1614` `#1e3330` `#1e5a3c` `#7fe0a8` `#8fe0c0` | Thal ships, Mor |
| Void-rot (the Unmade) | `#140a1e`* `#3a1a52`* `#7a3aa8`* `#c58bff` | Extradimensional invaders (*new colours: the user must approve them) |
| Parchment (text panels) | `#d9cfae` `#e8dcc0` `#f4ecd0` | Chronicle, books, scrolls |

> Checked 2026-12-09: every colour above already appears in `index.html`/`nightfall.html` **except the three Void-rot shades marked \***. Task T01 saves this table as `palette.json` + `palette.gpl` (for Pivxel, PixelRefiner and Myrling).

---

## §1. Spaceships and fleets

- **Today:** one 11×7 ship shape (`sprites()`) recoloured per side (player ice, Thal jade, allies in 6 colours). `shipPx` + `fleetIcon` draw d/f/c (dreadnought, frigate, corvette) classes in SVG. Thal aid is shown as ship count.
- **Gap:** every faction flies the same silhouette. Size class only shows as stacking.
- **Plan:**
  1. A **silhouette language per faction**: Vorrani = jagged, forward-swept, mandible prows; Celest = long elegant spines with fins; Kethari = modular, boxy, with antenna arrays; Thal = rounded, shell-like, jade lanterns; the Unmade = asymmetric, torn, shapes that are "missing" pixels.
  2. **3 sizes per faction:** corvette 9×5, frigate 13×7, capital 24×11 (dreadnought 48×24 only in ending scenes).
  3. **2-frame engine flicker** (the last 1–2 px swap ember/ice), plus a damaged variant (dark pixels + smoke).
- **First target:** Mil-Mil DLC fleets (Vorrani vs Thal) → Nightfall ship cards → main game proposal only.

## §2. Planets and colonies

- **Today:** `pxPlanet` (3 px blocks, optional ring, an "unknown" grey) and `pxStar`. Nightfall has world types (Temperate, Ocean, Desert, Volcanic, Jungle) and stars (Yellow, Red dwarf, Blue giant, White dwarf). Dyson-sphere and orrery mockups were approved 12-07.
- **Plan:**
  1. A **planet recipe table** (a 4-colour ramp + a surface-noise kind + rim light per world type) so `pxPlanet` gets a `kind` argument without changing old calls.
  2. **Colony overlays:** city lights on the night side (gold dots), orbital ring stations, and a "besieged" overlay (ember blink).
  3. A **3-frame slow rotation** made by shifting the texture, not by redrawing.
- **First target:** Nightfall (approved era work).

## §3. Faction emblems and portraits

- **Today:** `portrait()` makes 24×24 Dreth, Mor, Tamar and Ysk at ×3 with a dithered background and rim light. There's an alien Vorrani look (chitin, antennae, extra eyes, mandibles). `crest` is mentioned 14 times; there's no shared emblem set.
- **Plan:**
  1. **4 + 1 emblems**, 16×16 one-colour + one shadow colour, drawn with `icon()`-style SVG so they scale cleanly: Vorrani (mandibled sun), Celest (crowned star), Kethari (orbiting atom-eye), Thal (jade lantern/shell), the Unmade (broken ring).
  2. **The DLC portrait set** (Thal cast: Lio Marrane, Speaker Vael; the neutrals Sohl and Sei), built on the existing `portrait()` pipeline with the same 24×24 size, light direction and rim colour = faction colour.
  3. **Expressions** as 2–3 pixel swaps (calm / grim / shocked) rather than new portraits.
- **First target:** Mil-Mil DLC cast (this links to the 8+/CDICB art goal).

## §4. Buildings and structures

- **Today:** nothing standalone in the main game. Nightfall has era and Dyson mockups.
- **Plan:** a modular 12×12 **tile kit** (base plate, dome, spire, dock, shipyard, shield pylon, lance battery) in each faction's ramp, so Nightfall colonies and DLC scenes can stack them. Damaged states made by masking pixels.
- **First target:** Nightfall colony panel.

## §5. Resource icons

- **Today:** `icon()` 7×7 SVG for stats. Nightfall resources are words (Food, Water, Ore, Fuel; rare: Crystal, Plasma, Spice, Alloy, Relics).
- **Plan:** a **9-icon 7×7 set** in the same format (`ICONS`-style rows + one colour each, plus an optional second colour). It's tiny, phone-readable, and adds nothing to file size. Add a 12×12 detail version for tooltips.
- **First target:** Nightfall (quick win, low risk).

## §6. Technology and research icons

- **Today:** Nightfall has a tech tree (it carries over). Its icons are text.
- **Plan:** 12×12 icons by branch: weapons (ember), hull/defence (ice), economy (gold), diplomacy (lavender), exotic/parallel-universe (void-rot). A shared frame shows the tier (1–5 notches) so the Type 4/5 civilization eras read at a glance.
- **First target:** Nightfall tech tree.

## §7. Combat animations and explosions

- **Today:** `boom()` = 10 SVG squares flying out over 0.9 s; `lasers()` = flickering lines. The ending scenes use the `PAL.flame` ramp. Wording rule: **guns = ship vs ship, lances = ship to ground.**
- **Plan:**
  1. **3 explosion sizes** (corvette 5 frames, frigate 7, capital 10) as `spriteFn` frame strips using the Ember ramp → white flash → smoke in Void colours.
  2. **Distinct weapon reads:** guns = short ice or ember dashes; lances = a thick, slow beam with a ground-impact bloom; shields = a jade or ice hex shimmer.
  3. Only the frame data changes. `boom()` keeps its signature so callers don't change.
  4. **A GIF for every animation change** (the user's rule).
- **First target:** Mil-Mil DLC final battle (the 3-phase Arsenal).

## §8. Audio and sound effects

- **Today:** **no audio at all.**
- **Plan (the one area that's fully new):**
  1. A tiny **code-only WebAudio synth** (about 3 KB, no files, no library, no network): a square/triangle oscillator, a noise burst, envelopes. It fits the procedural-art approach and the retro look.
  2. **A 12-sound starter bank:** UI tap, confirm, cancel, turn end, stat up, stat down, gun burst, lance charge+fire, explosion S/M/L, achievement chime. Plus one ominous drone for the Unmade.
  3. **Off by default**, with a mute toggle saved in `localStorage` under a *new* key (`ss_sound`). It starts only after a tap, since browsers require that.
  4. Music comes later, as a short tracker-style loop in the same synth. No AI music models (too heavy, and the licenses are unclear).
- **First target:** a `lab/sound.html` test page → DLC/minigames → main game only if the user approves it as QoL.

## §9. UI artwork and interface improvements

- **Today:** gold-on-navy panels, the `SovereignPixel` font, `achBanner`/`warnBanner`, stat bars with `icon()`, the War Tension bar, ▲/▼ effect triangles.
- **Plan (looks only, no layout or balance changes):**
  1. A **9-slice pixel frame** (a 3×3 corner set drawn by code) per faction, used for DLC and Nightfall panels.
  2. **Button states:** normal / pressed (shifted 1 px) / disabled (Void ramp).
  3. A **bar kit** that matches the War Tension style: segmented, with an ember-pulse at thresholds.
  4. Phone first: tap targets ≥ 44 px and pixel art at whole-number scales.

## §10. Backgrounds and space environments

- **Today:** `nebula()` (fbm noise with a ramp + dust lane), star dots, the 360×200 ending scenes (e.g. Ysk under the tree).
- **Plan:**
  1. A **3-layer parallax starfield** (far dots, mid twinkles, near streaks during warp) drawn once into a canvas and scrolled.
  2. **Nebula presets per faction region** (Vorrani ember haze, Celest lavender veil, Kethari cyan filaments, Thal jade mist, Unmade torn violet) by passing different ramps into the existing `nebula()`.
  3. **Planet-surface scenes** for DLC endings reuse §2 recipes at 2 px scale.

---

## Priority order (summary; details in CLAUDE_TASKS.md)

| Phase | Work | Why first |
|---|---|---|
| **P0 Foundation** | T01 palette file, T02 lab page, T03 sprite checker + PNG→rows converter | Everything else depends on these. Zero risk to the game. |
| **P1 Quick wins** | T04 resource icons, T05 tech icons, T06 faction emblems | Small, phone-readable, Nightfall-only. |
| **P2 Identity** | T07 faction ship silhouettes, T08 explosions and weapons | The biggest visual gain. DLC-first. |
| **P3 New sense** | T09 sound synth + bank | Brand new, so it's opt-in and muted by default. |
| **P4 Polish** | T10 UI frames, T11 backgrounds, T12 planets/colonies, T13 DLC portraits | Builds on all of the above. |
