# REPOSITORIES: research on 10 open-source tools

Build: `alex-2026-12-09-2135` · Worker: Claude:Alex · Researched 2026-12-09 by reading each repo's README and LICENSE from a shallow clone. **Nothing was installed or run.**

**Verdicts:** **USE** = worth adopting for this game · **MAYBE** = useful in a narrow case or later · **SKIP** = doesn't fit (needs paid services or API keys, too heavy, or the wrong output type).

**Key fact about the game:** every asset is drawn by code (ASCII sprite rows, per-pixel functions, SVG), inside single HTML files, with no image or sound files. So the best tools here are ones that help *design* or *clean up* pixel art that we then convert into sprite rows and palettes. Tools that dump big PNGs, videos or 3D are a poor fit.

---

## Summary table

| # | Repo | What it is | License | Runs on | Paid parts or keys? | Verdict |
|---|---|---|---|---|---|---|
| 1 | JaySpiffy/GameAssetStudio | Local AI asset factory (characters, animation, tiles, UI, audio) via ComfyUI | MIT (model weights have their own licenses) | Docker + NVIDIA GPU with 12–16 GB+ VRAM | None needed locally; the "remote" mode points to a cloud GPU (paid) | **MAYBE** (audio and UI kits only, if the user has a strong GPU) |
| 2 | JohnKinyanjui/sprite-maker | "Sprite Studio" desktop workbench: chat → sprite → rig → animate → export | MIT | Tauri (Rust + Svelte + SQLite), macOS/Win/Linux | **Yes**: needs a Codex, Cursor or Antigravity CLI sign-in (subscriptions) | **SKIP** |
| 3 | Pivxel/Pivxel | "Aseprite for Claude": a desktop pixel editor that Claude draws in over MCP | MIT | Rust desktop app (`cargo build`), Windows/macOS/Linux | No: uses the user's Claude app over MCP, no API key | **USE** (desktop sessions only) |
| 4 | oms1005/pixelaid | — | — | — | — | **SKIP**: the repo isn't reachable (clone asked for a sign-in, the web page wouldn't load). It's probably private or deleted. Re-check later. |
| 5 | HappyOnigiri/PixelRefiner | Browser tool that cleans up AI "pixel-ish" images into true pixel art | MIT | Any browser (hosted at pixel-refiner.app, or Node 24 + pnpm locally) | No | **USE** |
| 6 | kingnorik-ux/Vid2Sheet | 3 small desktop tools: video → sprite sheet, background remover, sheet scaler | MIT | Windows `.bat` + Python venv; FFmpeg; optional `rembg` (downloads a model) | No | **MAYBE** (low value: the game has no video sources) |
| 7 | Josiah-Turnquist/myrling-sprite-editor | Single-file HTML pixel editor for small creatures, with rule checks | MIT | Any browser (open `index.html`, or the hosted copy); optional Mac app | Optional PixelLab generator **is paid** (bring your own key, costs credits): never use it | **USE** (editor only, PixelLab off) |
| 8 | EYamanS/pixel-studio ("Texel Studio") | AI agent that paints pixel sprites step by step from a prompt | Custom "Texel Studio License" (free to use and self-host; no competing hosted service; credit needed if you redistribute it) | Python server + web front end | Gemini/OpenAI keys, **or** free local Ollama | **MAYBE** (only with Ollama, never with keys) |
| 9 | gracelungu/cosprite | Browser sprite editor where a coding-agent CLI (Claude Code etc.) makes art in your project folder | MIT | Node 20+, `npm start`, opens at 127.0.0.1:4777 | No keys stored; uses the user's own CLI sign-in | **MAYBE** (strong for desktop + Claude Code later) |
| 10 | SubmitGame/awesome-ai-game-dev-tools | Curated list of 142 active AI game-dev tools | CC0 (list data) + MIT (code) | Just a list | Has a separate "Hosted" (often paid) section | **USE as a reference only** |

---

## 1. GameAssetStudio (JaySpiffy)

- **Features:** text-to-sprite, 4/8-direction turnarounds, Wan 2.2 / MiniMax H3 video-to-sprite animation, 47-tile autotiles, parallax backdrops, UI kits (9-slice panels, button states, bars, icons), a pixel workbench with palette lock (OkLab), normal maps, and an **audio studio** (SFX via Stable Audio Open Small / TangoFlux / a CC0 procedural synth, voice and music). It has 126 MCP tools and agent skills, and exports to Godot/Unity.
- **License:** MIT for the code. Each AI model it downloads has its own license, so check before shipping anything it outputs.
- **Install:** Docker, NVIDIA Container Toolkit, Windows WSL2 or Linux. 12 GB VRAM minimum, 16 GB+ for animation. Large model downloads (tens of GB).
- **Fit:** heavy and engine-focused (Godot/Unity). It outputs PNGs, which this game doesn't use directly. The pieces worth having are the **CC0 procedural SFX synth idea** and the UI-kit layouts as reference. Cloud sessions can't run it.
- **Verdict:** MAYBE. Only if the user has a 12 GB+ NVIDIA PC and wants AI-made audio. Never use its paid "remote GPU" mode.

## 2. sprite-maker / Sprite Studio (JohnKinyanjui)

- **Features:** chat-driven sprite generation, a "master → motion" workflow, frame-by-frame AI animation with identity locking, a Rust point-and-capsule rig, alignment and normalization, a loop playground, and PNG sheet + metadata export. It also has an MCP daemon.
- **License:** MIT.
- **Install:** build Tauri with Rust and bun. It **needs** a signed-in Codex, Cursor or Antigravity CLI to generate anything.
- **Fit:** those CLIs are third-party subscriptions, which breaks the no-paid-services rule. It also doesn't target mobile.
- **Verdict:** SKIP. Its **rig idea** (named points + capsule bones) is worth copying later for animating portraits in code.

## 3. Pivxel

- **Features:** a true integer pixel canvas (1–512 px), layers, frames, onion skin, tilemaps, symmetry, palette import/export (`.gpl`, `.pal`, `.hex`), PNG/sheet/GIF export at 1–8×. Its **MCP server** lets Claude draw, `preview` what it drew (with grid and rulers), and `lint` (stray pixels, doubled corners, near-duplicate colours). A `shade` tool adds hue-shifted lighting.
- **License:** MIT.
- **Install:** Rust toolchain, `cargo build --release`, then `claude mcp add pivxel -- <path>/pivxel --mcp-bridge`. Desktop only.
- **Fit:** the best match for the art identity: exact pixels, small palettes, and lint rules that match ours. Workflow: draw in Pivxel, export PNG, convert to sprite rows (Task T03). It only works in a Claude Code session on the user's own computer, not in phone or cloud chats.
- **Verdict:** USE, as the preferred desktop drawing tool. Its lint rules are copied into our own checker (T03) so phone sessions get them too.

## 4. pixelaid (oms1005)

- **Status:** not reachable on 2026-12-09 (`git clone` asked for credentials and the GitHub page didn't load). It's probably private, renamed or deleted.
- **Verdict:** SKIP for now. If the user can see it, they can paste the README and a future session can fill in this entry.

## 5. PixelRefiner (HappyOnigiri)

- **Features:** removes anti-aliasing, auto-detects the pixel grid (Auto/Hint/Force/Off), removes backgrounds, reduces colours to retro palettes or with **OkLab k-means**, dithering (Floyd-Steinberg, Bayer), auto outline, trim, scaled export ×2–×32, and batch processing to ZIP. Everything runs in a Web Worker inside the browser.
- **License:** MIT.
- **Install:** none: use https://pixel-refiner.app in any browser, phone included. Locally: Node 24 + pnpm (`pnpm install && pnpm dev`).
- **Fit:** the cleanup step whenever any outside or AI image is used as a *reference*. It snaps the image to a true grid and a limited palette, ready to convert to sprite rows. It runs on the user's phone.
- **Verdict:** USE. Load the Sovereign palette (`ASSET_ROADMAP §0`) as a custom palette.

## 6. Vid2Sheet / Sprite Design Tools (kingnorik-ux)

- **Features:** video → sprite sheet sampler, background remover (connected/colour-key modes, optional local `rembg` AI), and a sheet scaler that normalizes height and baseline.
- **License:** MIT.
- **Install:** Windows only as packaged (`Install.bat` makes a `.venv`). Needs FFmpeg (`winget`). The optional `rembg` downloads an ONNX model.
- **Fit:** the game has no video footage and builds animation in code, so there's little use for it.
- **Verdict:** MAYBE, only if the user ever records reference motion.

## 7. Myrling sprite editor (Josiah-Turnquist)

- **Features:** a whole pixel editor in **one HTML file** (no build, no server). Frames, a preview, a **Checks** tab that enforces art rules (at most 32 colours, square frames, fully solid or fully clear pixels, feet on the bottom row) and saves straight back to PNG in Chrome/Edge. It has a hosted copy on GitHub Pages and a small Mac app.
- **License:** MIT.
- **Install:** none (open the file or the hosted page).
- **Paid part:** the optional **"Generate… with PixelLab"** sends prompts to a paid service with the user's own key. **Never enable or use it.**
- **Fit:** the same single-file philosophy as this game. Its checks are easy to rewrite for our rules (16 colours, Sovereign palette only, no near-duplicates). Works on a tablet; it's cramped on a phone.
- **Verdict:** USE for hand-editing, PixelLab off. Its rule-check idea feeds the Sovereign checker (T03).

## 8. Texel Studio / pixel-studio (EYamanS)

- **Features:** describe → concept art → the agent paints pixel by pixel with shapes, noise and detail tools, looking at its work as it goes.
- **License:** custom. You may use and self-host it and you own the outputs. You may not run it as a competing paid service, and you must credit it if you redistribute it.
- **Install:** Python venv, `pip install -r requirements.txt`, `.env`, `python server.py`. Providers: Gemini or OpenAI (**API keys, not allowed here**) or **Ollama (free, local)**.
- **Fit:** it overlaps Pivxel + Claude, and Ollama models are weaker painters. The `.env` pattern risks leaking keys.
- **Verdict:** MAYBE, Ollama only, never in the repo, never with keys.

## 9. cosprite (gracelungu)

- **Features:** a browser sprite editor (layers, frames, tags, onion skin, scene composer, palettes, export to PNG, sheet and GIF) where **Claude Code** works in the project folder and edits show up live with undo. It previews many asset types, including sounds and tracker music, and has bundled agent skills (`rig-animate`, `vector-art`, …).
- **License:** MIT. Never asks for or stores API keys.
- **Install:** Node 20+, git, `npm install && npm start` (port 4777). The AI features need Claude Code signed in on the user's computer.
- **Fit:** good for a future desktop pipeline, especially reviewing the sound bank (T09) next to the art. It's another heavy app, though.
- **Verdict:** MAYBE. Second choice after Pivxel for desktop sessions.

## 10. awesome-ai-game-dev-tools (SubmitGame)

- **Contents:** 142 active tools (100+ stars, pushed within the last year), sorted into decompile/remix, agents/MCP, generation, code/engines, art (17), 3D/animation, **audio (29)**, NPC/narrative and QA. Hosted (paid) services are listed separately.
- **License:** CC0 for the list, MIT for its scripts.
- **Useful leads (not installed, check before any use):**
  - **Art:** Pixelorama (free open-source pixel editor, also in the browser), Aseprite (source available, but the app is paid unless you build it yourself), `spritefusion-pixel-snapper` (grid snapper, similar to PixelRefiner).
  - **Audio:** almost all of it is GPU voice/music AI (VibeVoice, ChatTTS, audiocraft, YuE, ACE-Step…). Too heavy for a game that uses no sound files. A tiny code synth fits better (see roadmap §8).
- **Verdict:** USE as a reference. Never pick from the "Hosted" section (paid).

---

## Recommended stack

| Need | Tool | Where it runs |
|---|---|---|
| Draw new sprites | **Claude writing sprite rows directly** (works everywhere), or **Pivxel** over MCP on desktop | Any session / desktop |
| Clean up any reference image | **PixelRefiner** | Phone browser |
| Hand-touch a sprite | **Myrling** (PixelLab off) or Pixelorama | Browser |
| Check the rules | Our own **Sovereign checker** (T03), using Pivxel lint and Myrling checks as models | In the lab page |
| Sound effects | Our own **tiny WebAudio synth**, code-only, no files (T09) | In the game, later |
| Bigger AI audio or UI kits | GameAssetStudio, only if the user has a 12 GB+ NVIDIA GPU | User's PC |
