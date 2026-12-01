# Treasure Hunt — Architecture

Node + Express + Socket.io, three screens (`/play`, `/tv`, `/admin`), LAN-only, plain HTML/CSS/JS with no build step. One player, one fixed sequence of stages, progress saved to a JSON file.

## Mental model

- **`/play`** — the player's phone. Shows the current phase; during a stage it mounts that stage's game (`public/games/<id>/play.js`) and sends the player's input to the server.
- **`/tv`** — the shared screen for everyone in the room. Shows the same stage, plus anything the game decides only the TV should show (clues for the helpers, the player's wrong guesses). Never sends input.
- **`/admin`** — your control room. Steers the hunt and shows live previews of both screens.

The server is the only source of truth. Answers and the gift's location never reach a browser until they're needed.

## Folder structure

```
server.js                 # Express + Socket.io setup, prints URLs + QR on start
src/
  quest.js                # THE HUNT AS DATA: intro, ordered stages, gift
  content/                # long stage configs (e.g. a question bank), required from quest.js
  hunt.js                 # stage runner: phases, ctx for games, all emits
  state.js                # the progress object (+ freshProgress())
  store.js                # load/save progress to data/save.json
  answers.js              # normalize() + isMatch() for forgiving answer checks
  lobbyInfo.js            # LAN URL + QR code for the TV lobby
  routes/                 # GET /play, /tv, /admin -> the HTML shells
  sockets/                # playSocket.js, tvSocket.js, adminSocket.js
  games/
    index.js              # registers every game module
    demoStage/server.js   # template game
public/
  play.html tv.html admin.html
  css/styles.css          # design system: --th-* variables, .th-* components, page layouts
  js/core.js              # window.TH: theme hooks, stage host, progress rail, helpers
  js/play.js tv.js admin.js
  games/demoStage/
    play.js               # required: phone screen (also mirrored on the TV if no tv.js)
    tv.js                 # optional: TV screen
    theme.css             # optional: this game's look
static/                   # images etc., served at /static
data/save.json            # saved progress (gitignored)
```

## Phases

`progress.phase` moves through:

```
lobby --admin "Start hunt"--> intro --player "Begin"--> stage(0)
stage(i) --game calls ctx.solve()--> cleared --player "Next room"--> stage(i+1) ... --> gift
```

The admin can additionally skip (mark solved), restart the stage, jump to any stage (test mode), show intro/gift, or reset everything.

## Saved state (`src/state.js`)

`state.progress` is plain JSON, saved by `src/store.js` after every change (write to a temp file, then rename, so a crash mid-write can't corrupt it) and loaded on startup:

- `phase`, `stageIndex`
- `runId` — bumped every time a stage (re)starts; stale updates from an old run are ignored by both server and clients
- `stageState` — the current game's own scratch space (`ctx.state`)
- `playView` / `tvView` — the last view sent to each screen, replayed on (re)connect
- `step` — the game's current styling step (`ctx.setStep`)
- `attempts`, `solved` (per stage id), `startedAt`, `finishedAt`

Because `stageState` is saved to disk, **a game must keep it plain JSON** (no `Set`, `Map`, functions or class instances). After a restart the game is *not* re-started — its saved state and views are simply restored.

## Socket events

Rooms: `play`, `play-preview` (the read-only phone preview on /admin), `tv`, `admin`.

Client → server:
- `play:join` / `play:preview` / `tv:join` / `admin:join` — join a room, get `hunt:state` back
- `play:action` `payload` — forwarded to the current game's `handleAction(ctx, payload)` (only from the real `play` room, only during `stage`)
- `play:continue` — Begin / Next room / Open the treasure (only in `intro` and `cleared`)
- `admin:command` `{ type, index? }` — `startHunt | continue | skipStage | restartStage | jumpTo | showIntro | showGift | resetHunt`

Server → client:
- `hunt:state` — full state for that room (see `stateFor()` in `src/hunt.js`). Sent whenever the phase or stage changes. Never contains a stage's `config`. Contains `gift` only in the `gift` phase (admin always).
- `stage:view` `{ runId, view, step, serverNow }` — a new view for the current stage

Both `hunt:state` and `stage:view` carry `serverNow`, the server's clock when the message was sent (stamped at send time, never saved). `public/js/core.js` uses it to work out how far each device's clock is off; games call `TH.serverNow()` instead of `Date.now()` when comparing with a server time such as an `endsAt`, so countdowns match on the phone and the TV.
- `stage:event` `{ runId, name, data }` — a one-off moment (`wrong`, `right`, or anything a game defines); not saved

## Game module contract

### Server: `src/games/<id>/server.js`

```js
module.exports = {
  meta: { id, title, description },
  start(ctx),                 // set ctx.state, send the first view
  handleAction(ctx, payload), // whatever play.js sent with api.send()
};
```

`ctx` (built in `makeCtx()` in `src/hunt.js`):

| | |
|---|---|
| `ctx.config` | the stage's `config` from `quest.js` (server-only, may hold answers) |
| `ctx.stage` | `{ id, title, index, total, attempt }` |
| `ctx.state` | the game's own saved scratch space (get/set, plain JSON) |
| `ctx.show(playView, tvView?)` | send views; TV gets `playView` if `tvView` is omitted |
| `ctx.event(name, data?)` | one-off moment; `wrong`/`right` animate automatically |
| `ctx.setStep(step)` | sets `data-step` on both screens (sent with the next `show`) |
| `ctx.check(input, accepted)` | forgiving answer check (case, accents, punctuation, spaces) |
| `ctx.adminInfo(text)` | live text shown only on /admin (e.g. the current answer); `null` clears it |
| `ctx.solve()` | stage beaten → `cleared` |
| `ctx.restart()` | start this stage over as a new attempt (for retry-to-optimise stages) |

A `ctx` belongs to one run of one stage: once the stage changes, its methods do nothing, so a stray `setTimeout` can't affect the next stage.

### Client: `public/games/<id>/play.js` (+ optional `tv.js`)

```js
TH.registerPlay('<id>', {        // tv.js uses TH.registerTv
  render(root, api),             // build the screen once per stage run
  update(root, view, api),       // apply each view from ctx.show()
  event(root, name, data, api),  // optional
});
```

`api`: `role` (`'play'`/`'tv'`), `readOnly` (true on the TV and the admin preview: don't offer input), `stage` (`{ id, title, index, gameId, ... }`), `send(payload)`, `h(tag, attrs, ...children)`, `escapeHtml`.

Without a `tv.js`, the TV renders the game's `play.js` with `readOnly: true` and the TV view.

## Styling hooks

1. **Variables** — every shared style reads `--th-*` variables from `:root` in `public/css/styles.css` (backgrounds incl. `--th-bg-image`, surfaces, text, accent, feedback colours, fonts, radius, shadow, motion). Override them in a game's `theme.css`, or per stage via `theme` in `quest.js` (applied inline on `<html>`, so it wins).
2. **Components** — `.th-panel`, `.th-title`, `.th-kicker`, `.th-text`, `.th-muted`, `.th-btn` (+ `--ghost`, `--danger`), `.th-input`, `.th-form`, `.th-chip(s)`, `.th-clue`, `.th-stack`, `.th-progress`. A game using these looks right with no CSS of its own.
3. **Attributes on `<html>`** — `data-view` (play/tv/admin), `data-phase`, `data-game`, `data-stage`, `data-step`. E.g. `[data-view="tv"][data-step="final"] .my-thing { … }`.
4. **Game theme file** — `public/games/<id>/theme.css` is loaded only while that game's stage runs (and its `cleared` screen). Prefix the game's own classes (e.g. `ds-`) so they can't clash.
5. **Animations** — `.th-enter` plays on every screen/stage change; `.th-is-wrong` / `.th-is-right` on `wrong`/`right` events. Respects `prefers-reduced-motion`.

Fonts and images are served locally (`public/fonts/`, `static/`), so nothing needs internet.

## Adding a game

1. Copy `src/games/demoStage/` and `public/games/demoStage/` to a new id; change `meta.id` and the `TH.registerPlay/registerTv` id.
2. Add it to `src/games/index.js`.
3. Use it in a stage in `src/quest.js`.
4. Test it on its own with the stage's **Play** button on `/admin`.

The server checks `quest.js` on startup (unknown `gameId`, duplicate ids) and refuses to start with a clear error.
