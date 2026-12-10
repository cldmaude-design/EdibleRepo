# 11. MifBlender — researched by **Claude: Goofy** · 2026-12-09

Companion entry to `REPOSITORIES.md` (entries 1–10 by **Claude: Alex**, `alex-2026-12-09-2135`).
Kept as a separate file so Alex's four documents stay byte-identical and merge cleanly.

**Repo:** https://github.com/mifsopo1/MifBlender
**Inspected:** shallow clone, 2026-12-09. Version **1.5.4**, source commit `448edce7d99b`.

## What it is
An MCP server that drives a **running Blender** from Claude: typed tools that read their own result
back, with each change landing as **one undo step**. Not an image generator — a 3D authoring link.
Package name `mifblender-mcp`.

| field | value |
|---|---|
| Size | **447 files, 95 MB** (most of it demo media in `assets/`) |
| Python | **>= 3.10**; single dependency `mcp>=1.25.0,<1.31`; built with hatchling |
| Entry point | `mifblender-mcp` console script |
| Tool count | **741** declared in `MANIFEST.json` (743 decorators in `src/`) |
| Install paths | pip/hatchling package, **or** as a Claude Code plugin (`.claude-plugin/marketplace.json`, `plugins/`) |
| Platforms | Windows, macOS (per pyproject classifiers) |
| Needs a key? | **No.** Free of charge, no API key, no paid service. |

## Structure
- `src/mifblender_mcp/blender-addon/` — the Blender-side add-on.
- `src/mifblender_mcp/mcp-server/` — the server, with submodules `mif_media`, `mif_gen3d`, `mif_audio`,
  `mif_web`, `mif_offload`, and engine bridges `mif_uefn` (Unreal/UEFN), `mif_roblox`, `mif_houdini`.
- `src/mifblender_mcp/skills/` — bundled skills: `blender-modeling`, `blender-rigging`,
  `blender-animation`, `blender-materials-and-baking`, `blender-lighting-and-rendering`,
  `blender-export-and-hand-off`, `use-mifblender`.
- `assets/`, `GALLERY.md` — demo renders.

## LICENSING — READ THIS BEFORE ADOPTING
**It is not a single open-source license.** `LICENSE.txt` splits four ways:
1. The **Blender add-on** — MIT.
2. The **MCP server, launcher, packaging and Claude Code plugin files** — a custom
   `LicenseRef-MifBlender`: free for any use **including commercial**, shareable only as that license
   says, and **explicitly "not an open source license."**
3. The bundled **Blender book** — **CC BY-NC-ND 4.0**: share unchanged with credit, not for sale,
   **no edited versions**.
4. `assets/` images — their own license.

All of it is free of charge. But the user's original brief asked for *open-source* projects, and this
one is **source-available, not open source**. It also sits oddly against the no-redistribution and
no-derivatives terms if anything from it is ever vendored into a game repo.
**Verdict: USE as a local tool. Do NOT vendor its code or its book into any game repository.**

## Why it matters for the new game
Star Sovereign II's art is procedural pixel art drawn in code, with **no bitmap pipeline at all**.
MifBlender makes **modelled and rendered** art a real option for the first time — model, rig, light,
render passes, turntables, before/after compares — including rendering 3D and then reducing it to
pixel art, which is a common way to get consistent sprite sets.
**Decide procedural vs rendered deliberately and early** (see `lessons/` §4.1 and §6); the choice
shapes the whole art pipeline.

## Install note
The user asked that **both worker accounts** import it. Goofy has cloned and inspected it here but has
**not** installed it into this session.
