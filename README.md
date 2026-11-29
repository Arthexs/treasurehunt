# Treasure Hunt

An on-screen treasure hunt / escape room for one player, played at home over the LAN. The player solves a series of rooms on their phone, everyone else follows along on the TV — which also shows clues only the helpers can see — and at the end both screens reveal where the real gift is hidden.

## Screens

- **`/play`** — the player's phone (scan the QR code on the TV).
- **`/tv`** — the TV over HDMI: lobby QR code, intro, the current room with helper info, a progress rail, and the gift reveal.
- **`/admin`** — your control room: start the hunt, skip/restart/jump to any room, see your notes and answers, preview both screens live. Never share this URL.

## Getting started

```bash
npm install
npm start
```

The server prints the URLs and a QR code. Everyone needs to be on the same Wi-Fi. Open `/tv` on the TV, `/admin` on your own device, then press **Start hunt** on `/admin`.

Progress is saved to `data/save.json` after every step, so if the server stops, just `npm start` again and the hunt continues where it was. **Reset everything** on `/admin` starts over.

## Making the hunt

- **`src/quest.js`** — the whole hunt as data: intro text, the list of rooms (stages) in order, and the gift's title, text, location and optional photo.
- **Games** — each kind of puzzle is a folder pair: `src/games/<id>/` (rules and answer checking) and `public/games/<id>/` (`play.js`, optional `tv.js` and `theme.css`). `demoStage` is the template to copy.
- **Look** — every game can have its own style via `theme.css` (colours, fonts, background image), and each stage can override colours in `quest.js`.

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for how it all fits together and the full game API.

## Status

The core (stage runner, saving, admin controls, theming, TV views, gift screen) is built and working with two placeholder rooms from `demoStage`. The real puzzles are still to be designed.

`static/fandom_images/` holds placeholder images left over from the vacation-games fork; they're not used yet.
