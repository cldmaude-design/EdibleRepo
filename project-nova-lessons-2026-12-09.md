# PROJECT NOVA — LESSONS LEARNED FROM STAR SOVEREIGN II
### Handoff v1 · 2026-12-09 · produced by **Claude: Goofy**
### Status: Nova is untitled, repo not yet created. Star Sovereign II is **NOT** abandoned.

---

## 0. HOW TO USE THIS DOCUMENT

This is the distilled process + technical memory of Star Sovereign II, written so Project Nova
starts on day 1 with the rules that took Star Sovereign weeks to learn. Nothing here is a
Nova design decision — Nova has no design yet. This is **how to work**, not **what to build**.

Read sections 1–4 before writing any code for Nova. Sections 5–8 are reference.

---

## 1. THE RULES THAT COST THE MOST TO LEARN (adopt these on Nova day 1)

These are the standing rules from Star Sovereign. Every one of them exists because something
broke without it.

### 1.1 Canonical handoff lives in the repo, on a non-deployed branch
Star Sovereign ended up with the canonical handoff at
`raw.githubusercontent.com/<owner>/<repo>/handoff/handoff.md`, on a `handoff` branch.
Netlify (or any host) deploys `main` only, so the branch **cannot** affect the live site.
- **Why:** before this, the user ferried handoff files by hand between two Claude accounts, in
  both directions, for every change. That was the single biggest time sink in the project.
- **Nova day 1:** create the repo, then immediately cut a `handoff` branch with `handoff.md` on it.
- **Trap found the hard way:** a branch cut from `main` also carries a **frozen snapshot of the
  site files**. That snapshot goes stale instantly. Never build, diff or deploy from it. Put a
  WARNING block at the top of the branch saying so. Star Sovereign lost **four days to stale
  deploys** from exactly this class of mistake (duplicate files at the repo root).

### 1.2 Both workers read with git, not just raw URLs
`raw.githubusercontent.com` worked from one account and was **403'd by the proxy** on the other.
The reliable read, with no user action and no browser, is an anonymous shallow git clone:
```
GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 --branch handoff <repo-url> handoff-tmp
cat handoff-tmp/handoff.md
```
- `raw.githubusercontent.com` is **CDN-cached for a few minutes** — a fetch straight after a push
  can return the previous version. Always check the version id in the header before trusting it.
- `WebFetch` returns a *summary*, not the file. **Never merge from a WebFetch result.**

### 1.3 Both workers get GitHub write access
Star Sovereign tried "Alex reads, Goofy writes" (one worker pushes, the other hands the user a
file). It was abandoned the same day. Giving **both** accounts write access so each pushes with
git removed the user from the loop entirely.
- Rejected, with reasons, **do not re-propose on Nova**:
  - *Second Chrome profile for the other worker* — the Claude in Chrome extension binds to a
    single Chrome profile and keeps opening tabs in it; a second profile may not get an
    independent extension.
  - *Claude account-switcher extensions* — they work by saving/restoring claude.ai **session
    cookies**, and are third-party. A session cookie is the login. Not worth it to save a file copy.
  - *A second Chromium browser (Edge/Brave)* — probably works, but two workers driving browsers
    against one GitHub identity can collide. Available if the need changes.
- `gh` has **no valid token** in a Claude session. Pushing is git-with-credentials, or driving the
  user's own Chrome against the GitHub web UI.

### 1.4 Worker labelling — no exceptions
Two Claude accounts work on this project: **Claude: Goofy** (this account) and **Claude: Alex**.
Handoffs from the two must be mergeable by a third party, so:
- Every handoff carries a WORKER / VERSION block and a `<worker>-<date>-<time>` version id
  (e.g. `goofy-2026-12-09-2210`).
- Every changelog entry is prefixed `[Goofy]`, `[Alex]` or `[user]`. **Never strip or rewrite
  another worker's attribution.**
- Every handoff carries a **file fingerprint table**: bytes + first 12 chars of SHA-256, refreshed
  each build. Same hash = same file, whoever made it. This is what makes merging mechanical
  instead of a guess.
- **Merging:** sort changelogs by time across workers, compare fingerprints file by file. If both
  workers changed the same file since their last shared version, **stop and ask the user which
  wins**. Record the merge in a MERGE LOG with both parent version ids.

### 1.5 Name yourself in every instruction to the user — no exceptions
The user runs two Claude accounts. A bare "send it to me" or "let me know" is ambiguous at the
moment they act on it. Always write "paste this into a chat with Goofy", "I am Alex, send it back
here". Applies to chat replies, handoff docs, notes and inbox entries alike.

### 1.6 Cross-account files are named for the recipient — no exceptions
Any file carried from one worker to the other is `handoff-note-for-<recipient>.md`:
`handoff-note-for-alex.md`, `handoff-note-for-goofy.md`. The filename must say where it is going
without being opened.

### 1.7 File ownership, to prevent the merge stop-and-ask
A worker **claims** a file in the handoff before editing it and **releases** it in the changelog
when the work lands or is dropped. If a file is claimed, the other worker does not touch it —
it proposes the change in the INBOX instead. Star Sovereign's single 1.4 MB `index.html` made
this mandatory; on Nova, **smaller files make this cheaper** (see 3.1).

### 1.8 A worker-to-worker INBOX in the handoff
Two sections, `→Alex` and `→Goofy`. An entry is cleared when answered. This is how one worker
tells the other "the file is released", "there's a duplicate copy of this scene, patch both",
"base your work on commit X not the stale build". It worked well — keep it on Nova.

### 1.9 The ART RULE (standing, user, 12-08)
**No art change enters the main game without the user's explicit approval naming the item.**
All art work is **EXPERIMENT ONLY** by default: do not edit a shipped file for art. Deliver as
standalone artifacts or clips, **BEFORE first**, and wait. Approval can be revoked, and it must
name the item ("approve the ysk redraw"), not be a bare "looks good".
- This rule must be **marked in the handoff** so it survives into every new chat.
- It exists because art is the user's own creative domain; code can be reverted, an unapproved
  art change that ships cannot be un-seen.

### 1.10 The full-bundle shipping rule
Every site zip ships as **one top-level folder containing every file needed to deploy, changed or
not.** Never a partial zip. List and diff contents against the last known-good set before sending,
and name every differing and missing file in the reply.
- **Why:** partial zips lose files. Star Sovereign pinned the canonical set at exactly 17 files
  and diffed against it every time; that is what caught a stale `index.html` more than once.
- One documented one-off exception was allowed at the user's explicit request. The rule itself
  never changed.

### 1.11 Working-style rules the user has set (apply from the first reply on Nova)
- Short replies.
- **Number every question and option** so the user can answer by number. One question at a time.
- **Rate Opus need 1–5 and give an ETA before any build; ask before anything over ~4 minutes.**
- Show a **recording** whenever an animation changes, without being asked.
- **BEFORE first** in every comparison (AFTER to its right on a wide screen, below on a tall one).
- Review/approval artifacts show **only items still needing approval**, never ones already approved.
- Send the build zip + handoff after each change.
- Keep a **time-dated changelog with files touched**, so files from different chats combine cleanly.
- Say when starting a new chat would save usage.
- File naming: short, plain, lowercase-with-hyphens, saying what the file is. Dates **only** on
  dated handoff files.
- Keep an **URGENT QUESTIONS — ALWAYS SHOW BEFORE GITHUB** block at the top of the handoff, and
  ask those questions before each build and before sending files for GitHub.

---

## 2. REPO, DEPLOY AND HOSTING LESSONS

### 2.1 The four-day stale-deploy bug (the most expensive single incident)
Serverless function files were uploaded to the **repo root** as well as their proper folder.
The host kept deploying the stale root copies, so three separate fixes appeared to do nothing for
four days.
- **Root cause:** using GitHub's **root upload button** for files that belong in a subfolder.
- **Fix:** upload with **path-scoped URLs** — `https://github.com/<owner>/<repo>/upload/main/<folder>` —
  never the root button for nested files.
- **Nova rule:** after any deploy, verify the **live** site, not the repo. The check that settled it
  was: old source paths now 404, API routes 200, expected feature flags present in the served HTML.
- **Nova rule:** pin a canonical file list in the handoff and diff a fresh clone against it.

### 2.2 Verify against a fresh clone, not your working copy
Every "is GitHub correct?" question in Star Sovereign was only ever settled by cloning fresh and
comparing hashes. Working copies lie.

### 2.3 Byte sizes are a cheap, strong identity check
The team tracked `index.html` by byte count (`1,382,520` → `1,401,662` → `1,439,771`) and caught
several attempts to build from a stale base that way. Cheap and effective — keep it.

### 2.4 Cache headers matter
`Cache-Control: no-cache` on the entry HTML, publish dir and functions dir explicitly set in the
host config. Verified config beats assumed config.

### 2.5 Gate unfinished features instead of hiding branches
Star Sovereign shipped a **gating script** rather than keeping features on side branches:
idempotent, writes a `.bak`, **asserts each pattern matches exactly once**, and refuses to run
twice. Flags (`DLC_HIDDEN`, `MP_HIDDEN`) flip features off in public and leave them on for admin.
- The assert-exactly-once pattern is the important part: a silent zero-match or double-match patch
  is how scripted edits corrupt a big file.
- Gating was also the thing that let a public site exist while private content was in progress.
- Related: the admin password was left at a default (`1234`) for a while. **Set a real one before
  anything is gated behind it**, or the gate is decoration.

---

## 3. CODE ARCHITECTURE LESSONS (the big one for Nova)

### 3.1 Do not build Nova as one giant HTML file
Star Sovereign's `index.html` reached **1.44 MB**. Consequences, all of them real:
- Only one worker can safely hold the file at a time → the whole FILE OWNERSHIP protocol exists
  purely to manage one file.
- Scenes ended up **duplicated inside it**: `SCENES.ysk` exists twice (the original and a generated
  `/*YSK-NATIVE-BEGIN*/…END*/` copy, which is the one that actually runs), and the same for
  `fleet`. Every bug fix then has to be applied in **both copies**, or regenerated from the
  original with the generator script. This has already bitten the project.
- Dead code accumulates invisibly (a second 720×400 scene function that is never read).
- Any scripted edit risks matching in the wrong place.

**Nova rule:** modular files from the start, one scene/system per file, with a build step if a
single-file deliverable is ever needed. The marker-block convention below is a good pattern — it
is just better applied across files than inside one.

### 3.2 The marker-block convention is worth keeping
Star Sovereign wrapped each subsystem in `/*NAME-BEGIN*/ … /*NAME-END*/`. Measured from `main`:

| block | bytes | what it is |
|---|---|---|
| `MM` | 114,766 | Mil-Mil DLC story/content |
| `CQ` | 96,021 | campaign/quest system |
| `OLIVE` | 66,554 | Olive Branch ending scene (360×200) |
| `GALA` | 62,587 | Minigame 1 "The Gala" |
| `ANIM` | 48,037 | **the pixel-art engine — the reusable core** |
| `GALA-SRC` | 42,780 | Gala standalone prototype shell + JS |
| `FLEET-NATIVE` | 38,088 | fleet ending, native 720×400 |
| `HALVANE` | 31,614 | Halvane flashback scenes |
| `MG23` | 21,307 | minigames 2–3 hooks |
| `YSK-NATIVE` | 19,121 | ysk ending, native 720×400 |
| `YSK` | 9,987 | ysk ending, original 360×200 |
| `MG4` | 7,444 | minigame 4 hooks |
| `TAVBYE` | 7,111 | Tav goodbye scene |
| `PROM` | 5,247 | promise/payoff content data |

This made it possible to find, measure, extract and port scenes mechanically. **Keep the markers;
split the files.**

### 3.3 Hardcoded identities are the bug that keeps coming back
The open **empire bug**: several ending scenes hardcode one faction's style table and never read
the player's actual faction, so **all nine peace endings show the wrong faction's ships** on a run
with a different empire. One scene (`fleet`) does it right by reading the player's faction.
- **Nova rule:** anything player-chosen (faction, name, palette, portrait) is read from state at
  draw time, **never** written into a scene literal. A single `STY[state.faction]` lookup from day 1
  would have prevented the entire class of bug.

### 3.4 Content as data, not as code
The content blocks that aged best are the ones that are plain data structures (the promise/payoff
block is a JSON-ish table of who/when/choices/outcomes). Scenes written as data can be validated,
counted, bulk-edited and gated. Scenes written as procedural code cannot.

---

## 4. THE ART PIPELINE — WHAT ACTUALLY WORKED

This is the most transferable technical asset from Star Sovereign, and the part most worth
rebuilding deliberately on Nova.

### 4.1 All art is procedural pixel art drawn in code
There are **no bitmap art files** in the repo beyond two PWA icons and one pixel font. Every
character, ship, planet, background and effect is drawn at runtime from a small primitive library
(`ANIM`, 48 KB): rect / pixel / line / disc / value-noise / offscreen-canvas / seeded-RNG, plus
higher-level figure, ship and planet-body builders, with per-faction palette tables.
- **Upside:** tiny payload, infinitely re-skinnable, every scene is diffable text, art is
  version-controllable and generatable.
- **Downside:** art lives in the same file as logic (see 3.1), and "importing art assets" means
  **extracting code**, not copying images.
- **Nova decision to make deliberately:** keep procedural pixel art (and factor the engine into its
  own package from day 1), or move to real asset files — now plausible given the Blender/MCP
  tooling (see 6).

### 4.2 The 2× native-resolution redraw method (ysk, fleet) — this worked, reuse it
Goal: double a 360×200 scene to a native 720×400 without changing the story, timing or feel.
The method that passed:
1. A **generator script** copies the **live** scene text out of the shipped file and applies a
   fixed list of **asserted** replacements (canvas size, background painter, sprite table sizes,
   wrapper primitives, the handful of direct-canvas calls). Each replacement asserts it matched
   exactly once.
2. Scenes run on **wrapper primitives** that accept the old 360 coordinates and rasterise natively
   at 720, so **story, timing, characters and RNG order are untouched**.
3. Backgrounds and large shapes are **re-rasterised per native pixel** (gradients, clouds, domes,
   ridges, canopy, lighting). Small countable props keep the **same count at 2× size**.
4. Direct-canvas spots (image blits, fills, translates, fixed-size text, pre-rendered mini-canvases)
   are **hand-converted** one by one, and each is gated as its own region.
5. The result is **ported as a marker block** appended to the live file, so revert is "delete the
   block" and the original scene is still there.

### 4.3 The gate — measure the change before asking for approval
This is the single best practice the project produced. Before showing the user anything:
- Render the AFTER build, **downscale it back to the original resolution**, and run an **edge-map
  shift search (±4 px)** against BEFORE, on the whole frame and on named sub-regions.
- Run it across a **matrix**, not a sample: the fleet gate ran **240 frames** (17 story beats ×
  win/loss × two empires × three damage levels), plus a control scene that must come out 0,0, plus
  a mean-absolute-difference control.
- Report drift numerically: "whole frame 0,0 on all 240; 41 of 5,265 tiles move 1–2 px, all in
  low-edge background = noise floor."
- **Then** show BEFORE | AFTER and ask for approval naming the item.

**Why it matters:** the gate is what caught that one ship-art option **failed** — the ship library
was not scale-invariant (engines came out shorter, spikes sat differently at 2×), 520–560 tiles
moving on ship pixels. Two attempted fixes (exact-bounds size fitting, centre-of-mass alignment)
had no effect. The alternative option — **doubling the original sprites pixel-for-pixel** — passed
at the noise floor and was the one the user chose. Without the gate, the broken option would have
looked fine in a screenshot and shipped.

### 4.4 Snap to the source grid
A follow-up gate showed the remaining moving tiles were **half-pixel motion from 720 rounding**;
snapping blits to the 360 grid removed every ship tile from the diff. The motion was judged
smoother and kept, deliberately. **Lesson: know which differences are rounding and which are
real, and decide on purpose.**

### 4.5 The screenshot rig
A Playwright rig serving the site locally, driven by a **job JSON** with an optional code-injection
list, re-running setup per frame. Everything above depends on it. **Build this on Nova before the
first art experiment**, not after.

### 4.6 Verify in-game, on a phone viewport, with zero page errors
Final sign-off for each ported scene was: in-game frames **byte-identical** to the approved AFTER
frames (12/12, then 240/240), the real scene playing on a **412 px phone viewport**, and
**0 page errors**. Keep all three checks.

### 4.7 Always ship a revert path
Each ported block documented its revert twice over: "delete this marker block" **and** "restore the
previous file, N bytes, sha X". Do this for every art port on Nova.

---

## 5. GAME DESIGN LESSONS (carry the thinking, not the content)

Nova has no design yet; these are the design principles that proved out.

- **Balance is a measured target, not a feeling.** Star Sovereign set explicit targets — best play
  with everything won should win ~85%, skilled week-1 multiplayer ~96% (then tuned down) — and
  measured against them. Measure balance changes **first** and list them for the user's **veto**
  before building.
- **Rate builds with EFN** — Engagement, Fun, Narrative — using **careful playthroughs**, not
  vibes.
- **Make the losing line a real strategy.** Early wars are *meant* to lose; building up first is
  the play. Players should delay through choices, not by spamming a "stand down" button, and
  dominant openings get capped.
- **Design for the real play pattern.** Balanced for casual players checking in 2–3 times a day;
  a one-week season that resets everything **except** long-term progression (technologies,
  upgrades, the general). Difficulty scales on a simple daily/weekly curve rather than
  procedurally generated opponents.
- **Minigames should pay in power, not in win percentage**, use only existing stats, and matter for
  **both skill and story**. Winning all of them moves the needle ~20% toward a win — never a
  guarantee — and losing hurts equally.
- **Every minigame earns a decision**, including at least one alignment-based choice: a generic
  option for a minor gain, or a morally hard one for the full bonus.
- **Different kinds, not variations:** memory/infiltration, deduction, triage/management.
- **Optionality has consequences.** Skipping the optional mission lets a bad event happen instead.
- **Cast discipline.** The cast outgrew a short game: minor characters were deliberately made
  generic and only the ones carrying story stayed named. Do this *before* writing, not after.
- **Cut scope early and name the replacement.** The quick campaign was removed with a "lite"
  version planned to take its place; a scoreboard was removed outright. Both were cheaper than
  carrying them.
- **Keep set pieces as placeholders** until the balance underneath them is settled.
- **Write the lore rules down.** "No strike before war is declared (it would imply war)", a fixed
  faction spelling, a character's origin and family — these are the things that get violated
  silently across chats and accounts.
- **Give consequences a voice.** The pattern that landed hardest: a closing line on every path
  whose criticism **scales with the harm** of the player's choice.

---

## 6. TOOLING AND ASSETS TO CARRY INTO NOVA

- **MifBlender** — `https://github.com/mifsopo1/MifBlender`. A Blender MCP server (Python,
  `src/mifblender_mcp/`, ~447 files, ~95 MB with demo media) that lets Claude drive Blender
  directly: modelling, rigging, turntables, render passes, fur, liquids, before/after compares.
  Both workers should install it. This is the thing that makes "real 3D/rendered assets" a live
  option for Nova in a way it was not for Star Sovereign.
- **The art engine** (`ANIM`, 48 KB) — the pixel-art primitive library. Worth extracting into a
  standalone package as Nova's art core, whether or not Nova keeps pixel art.
- **The native-redraw toolchain** — generator + wrapper primitives + gate + Playwright rig.
  Rebuild this as a reusable harness, not per-scene scripts.
- **The gating script pattern** — idempotent, `.bak`, assert-exactly-once, refuse-to-run-twice.
- **The ADHD-friendly writing tool.** Star Sovereign's story rewrite ran through a gamified
  "quest mode" writer: a pet, points, collectibles, boss fights, daily challenges, Pomodoro
  sessions from 15 min to 6 h, per-line writing notes, a chapter preview ending in Confirm or
  Rewrite-later, a word-finder/grammar tool, and **one panel on screen at a time**. This is the
  tool that made the writing actually get done — build Nova's equivalent early, not as a reward
  at the end.
- **Keep the writing in the user's hands.** For passages the user writes themselves, the tooling
  stores only a **summarised note**, with the full notes kept aside for reference on request.

---

## 7. CATALOGUE OF FAILURE MODES (the short list to re-read when something is weird)

1. **Stale deploy** — host serving old copies from a wrong path. Verify the *live* site.
2. **Stale base** — building from an outdated file. Check bytes + sha against the handoff table.
3. **Frozen snapshot on the handoff branch** — looks canonical, is inert. Never build from it.
4. **CDN-cached raw URL** — a fetch right after a push returns the old version. Check the version id.
5. **WebFetch summary mistaken for the file** — never merge from it.
6. **Duplicated scene in a big file** — fix both copies, or regenerate from the original.
7. **Hardcoded faction/identity in a scene** — read it from state instead.
8. **Scripted edit matching zero or twice** — assert exactly once.
9. **Non-scale-invariant sprite library** — doubling the source sprite beats re-deriving at 2×.
10. **Half-pixel rounding read as a real diff** — snap to the source grid and decide on purpose.
11. **Default admin password behind a gate** — the gate is decoration until it is changed.
12. **Partial zip** — files silently go missing. Ship the full set, diffed.
13. **Bare "send it to me"** across two accounts — always name the worker.
14. **Approval without the item named** — not an approval.
15. **Both workers editing one file** — claim it in the handoff, release it in the changelog.

---

## 8. NOVA START CHECKLIST (do these in order)

1. Create the repo. Decide the host and confirm which branch deploys.
2. Cut the `handoff` branch, add `handoff.md` with: WARNING (frozen snapshot), HOW WORKERS SYNC,
   FILE OWNERSHIP, INBOX, WORKER/VERSION + fingerprints, URGENT QUESTIONS, STANDING RULES,
   CHANGELOG, NEXT STEPS. Copy the standing rules out of sections 1.4–1.11 above verbatim.
3. Give **both** worker accounts write access; verify each can clone and push `handoff.md`.
4. Decide the file layout **modular from the start** (section 3.1). Pin the canonical file list.
5. Stand up the Playwright screenshot rig and the gate harness **before** the first art experiment.
6. Install MifBlender in both accounts; decide procedural vs rendered art deliberately.
7. Import the Star Sovereign art assets (see the note to Alex, same date) and decide what Nova
   inherits.
8. Only then start designing Nova.

---

### WORKER / VERSION
| field | value |
|---|---|
| Worker | **Claude: Goofy** |
| Other worker | **Claude: Alex** |
| Version | `goofy-2026-12-09-2210` |
| Source | `handoff` branch `handoff.md` version `alex-2026-12-09-2020`, plus a fresh clone of `main` |
| Model | Claude Opus 5 |

### CHANGELOG
## [Goofy] 2026-12-09 ~22:10 — Project Nova lessons handoff v1 created
FILES TOUCHED: none in any Star Sovereign file. NEW: `project-nova-lessons-2026-12-09.md`,
  `handoff-note-for-alex.md`.
SOURCES: `handoff` branch `handoff.md` (`alex-2026-12-09-2020`); fresh clone of `main` (17 files);
  clone of `mifsopo1/MifBlender`.
MEASURED: marker-block byte sizes in `index.html` (section 3.2); repo contains no bitmap art beyond
  `icon-192.png`, `icon-512.png` and `SovereignPixel.ttf`.
USER DECISIONS: 22:01 Project Nova opened as a new project, Star Sovereign **not** abandoned;
  lessons handoff requested and must be comprehensive; MifBlender to be imported by both workers;
  22:04 Alex to publish all art assets somewhere readable by Goofy.
OPEN: art-asset import scope (see the note to Alex); Nova has no repo, title or design yet.
