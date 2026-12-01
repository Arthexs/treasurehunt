# Treasure Hunt — Project Memory

Claude Code reads this file automatically at the start of every session in this folder. Keep it in sync with `ARCHITECTURE.md`, which is the full design doc — read that too before making structural changes.

## What this is

A LAN-only, on-screen treasure hunt / escape room. **One player** plays on their phone (`/play`), going through a fixed sequence of stages (rooms/puzzles). A **TV** (`/tv`) shows the room what's happening plus extra info only the helpers can see, so everyone present can help verbally. After the last stage, both screens show where the (physical) gift is hidden. You run it from `/admin`.

Forked from `vacation-games` (git remote `upstream`), a multi-player party game host. All of its party games, the leaderboard and player names were removed; the socket/Express shell was kept and rebuilt around a stage runner.

## Tech stack (decided, don't second-guess this)

- Node.js + Express + Socket.io
- Plain HTML/CSS/JS on the frontend, no React/Vue/Svelte, no bundler/build step
- Progress is saved to a JSON file (`data/save.json`, via `src/store.js`) after every change so a crash/restart doesn't lose the run. No real database server — one hunt, one process.
- LAN-only. No HTTPS, no real auth. The only access control is that `/admin`'s URL is never shared/QR'd.
- No sound (decided: out of scope).

## Roles

- `/play` — the single player's phone. No name entry. Any number of tabs can be open; they all show the same thing.
- `/tv` — lobby QR code → intro → current stage (the game's own `tv.js`, or a read-only copy of its `play.js`) with a progress rail → gift reveal. Never sends anything.
- `/admin` — status, start/continue/skip/restart/jump-to-stage/show gift/reset, your per-stage notes (answers), and live previews of the TV and phone.

There are deliberately **no hunter/helper roles** on separate phones yet — helpers use the TV. That may be added later; don't add it unasked.

## How a hunt is defined

- `src/quest.js` — the whole hunt as data: intro text, the ordered list of stages (each `{ id, gameId, title, config, theme?, adminNotes? }`), and the gift (`title`, `text`, `location`, `image`). The same game can be used by several stages with different `config`/`theme`.
- `src/games/<gameId>/server.js` + `public/games/<gameId>/play.js` (required), `tv.js` and `theme.css` (optional). Register in `src/games/index.js`. `demoStage` is the template — copy it.

## Build status

1. Core: stage runner (`src/hunt.js`), answer checking (`src/answers.js`), JSON save (`src/store.js`), admin controls + test mode (jump to any stage). **Done.**
2. Theme system: `--th-*` CSS variables + shared `.th-*` components in `public/css/styles.css`, per-game `theme.css`, per-stage `theme` overrides, `data-phase/game/stage/step` hooks on `<html>`. **Done.**
3. TV views: lobby, intro, stage, cleared, gift, progress rail. **Done.**
4. `demoStage` template game (multi-layer riddle lock with TV-only clues), used twice in `quest.js` as placeholder content. **Done.**
5. Real puzzles — in progress. `eternalReturn` (the finale: timed 90 s loops, a rune code that shifts each loop, server-owned clock in `ctx.state.endsAt` with a phone `tick` fallback after restarts; screens count down with `TH.serverNow()` so phone and TV agree) is built and in `quest.js` as stage `eternal-return`. `remembrance` (The Trial of Remembrance: 18 fandom-trivia stones + an open 19th over the river Lethe, with waystones, Grimble's lying whispers, damaged tomes and a fresh bridge after failing the last stone) is built as stage `remembrance`; its question bank and tuning live in `src/content/remembrance.js`. The user wants few, well-made, hard puzzles (questions, puzzles, co-op via TV info), themed on the target's fandoms. No action/reflex games. No global timer; a per-stage timer or retry-to-optimise is allowed later.

Ideas parked for later (check in before building): hunter/helper roles on separate phones, hint tokens with bless/curse effects, per-stage timers.

## Content data convention

Puzzle content lives in a stage's `config` in `src/quest.js` (server-only, so answers are safe there). Images go in `static/` and are referenced as `/static/...`. For lists of items, prefer the shape `{ id, name, image, ...misc }`.

## Working style

- Keep dependencies minimal — don't add a library for something a few lines of plain code covers.
- Comment the non-obvious parts (Socket.io room usage, a game's start/update lifecycle) — I'm still learning this stack, plain code with a short "why" comment beats clever code.
- Don't add features, games, or scope beyond what's asked in the current task — check in first.
- Adding a game should never need core changes. If a game genuinely needs something `ctx`/`api` can't do, stop and say so before changing shared code (`src/hunt.js`, `public/js/core.js`, `public/css/styles.css`).
