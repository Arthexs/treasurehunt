// The treasure hunt itself, as data. This is the one file you edit to change
// the order of stages, reuse a game with different content, or change what the
// intro and the final gift screen say. No code changes needed for any of that.
//
// Each stage:
//   id         — unique, stable string. Progress is saved by this id, so don't
//                rename it mid-hunt.
//   gameId     — which folder pair under src/games/ + public/games/ runs it.
//   title      — shown on /play, /tv and /admin.
//   config     — handed to that game's server module as ctx.config. SERVER-ONLY:
//                answers can live here safely, they never reach a browser
//                unless the game puts them in a view itself.
//   theme      — optional CSS variable overrides for just this stage, e.g.
//                { '--th-accent': '#3fbf7f' }. Lets one game look different
//                each time it's reused. See public/css/styles.css for the list.
//   adminNotes — optional, only shown on /admin (answers, reminders for you).
module.exports = {
  title: 'The Treasure Hunt',

  intro: {
    title: 'The Treasure Hunt',
    text: [
      'Somewhere nearby, a treasure is hidden.',
      'Solve every room to find out where.',
    ],
    buttonLabel: 'Begin',
  },

  stages: [
    {
      id: 'demo-door',
      gameId: 'demoStage',
      title: 'The Locked Door',
      adminNotes: 'Answers: "echo", then "1847".',
      config: {
        kicker: 'Room I',
        layers: [
          {
            prompt: 'I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?',
            answers: ['echo', 'an echo'],
            placeholder: 'Your answer',
            tvClue: 'Helpers: think of mountains and canyons.',
          },
          {
            prompt: 'The door shows four dials. The code is written somewhere the helpers can see.',
            answers: ['1847'],
            placeholder: '4-digit code',
            inputMode: 'numeric',
            tvClue: 'Carved above the door: 1 · 8 · 4 · 7',
          },
        ],
      },
    },
    {
      id: 'demo-vault',
      gameId: 'demoStage',
      title: 'The Emerald Vault',
      // Same game as above, different content and colours — this is how one
      // game folder gets reused for several rooms.
      theme: {
        '--th-accent': '#3fd08a',
        '--th-accent-strong': '#1f9e62',
        '--th-glow': 'rgba(63, 208, 138, 0.35)',
      },
      adminNotes: 'Answer: "map" (or "a map").',
      config: {
        kicker: 'Room II',
        layers: [
          {
            prompt: 'I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?',
            answers: ['map', 'a map'],
            placeholder: 'Your answer',
            tvClue: 'Helpers: you might need one to find the treasure.',
          },
        ],
      },
    },
    {
      // Fandom trivia across the river Lethe. The question bank, texts and
      // tuning (timers, Grimble, damage, waystones) live in
      // src/content/remembrance.js; see src/games/remembrance/server.js.
      id: 'remembrance',
      gameId: 'remembrance',
      title: 'The Trial of Remembrance',
      adminNotes: [
        '18 stones (one per fandom; 1–6 Fan, 7–12 Hardcore, 13–18 Deep cut) + an open 19th stone.',
        'The server console logs every stone’s answer (and whether Grimble/damage is on it).',
        'A fall returns to stone 1, 5, 10 or 15. Failing stone 19 returns to the intro with a new bridge (new order, unseen questions).',
        'Stone 19 answers: Lethe · Grimble/Rhetorician · Mnemosyne · Lantern (of Names).',
      ].join(' '),
      config: require('./content/remembrance'),
    },
    {
      // The finale. See src/games/eternalReturn/server.js for how loops work.
      id: 'eternal-return',
      gameId: 'eternalReturn',
      title: 'The Eternal Return',
      adminNotes: [
        'Code per loop (the server console also logs the loop and code):',
        '1 ♂♄☉♃☿ · 2 ☉♃♀♂☽ · 3 ♀♂☿☉♄ · 4 ☿☉☽♀♃ · 5 ☽♀♄☿♂ · 6 ♄☿♃☽☉ · 7 ♃☽♂♄♀ · 8 = 1 again.',
        'Fragments: L1 Hourglass, L2 Painting, L3 Letter, L4 Mirror, L5 Egg, L6 Hourglass, L7 Painting.',
        'Lit runes on the circle = loop number (from the top, clockwise; after all 7, only the top one again). Final question: "Yes" opens the door, "No" = another loop.',
      ].join(' '),
      config: {
        loopSeconds: 90,
        inspectSeconds: 15,
        setting: 'A painted chamber. At the far end, a monolith paints over its own number. A voice, almost kind: '
          + '“This hour will return to you, again and again, forever.” On the wall, seven runes form a great circle.',

        // The great circle, in order (the old Chaldean order of the planets).
        // Every loop, each rune of the code moves one step along this circle.
        circle: [
          { id: 'saturn', name: 'Saturn', symbol: '♄' },
          { id: 'jupiter', name: 'Jupiter', symbol: '♃' },
          { id: 'mars', name: 'Mars', symbol: '♂' },
          { id: 'sun', name: 'Sun', symbol: '☉' },
          { id: 'venus', name: 'Venus', symbol: '♀' },
          { id: 'mercury', name: 'Mercury', symbol: '☿' },
          { id: 'moon', name: 'Moon', symbol: '☽' },
        ],
        // The code in loop 1 (and 8, 15, ...).
        baseCode: ['mars', 'saturn', 'sun', 'jupiter', 'mercury'],

        // Five objects. `herrings` are shown whenever the object does NOT hold
        // this loop's fragment (cycling by loop number).
        objects: [
          {
            id: 'hourglass',
            name: 'Hourglass',
            herrings: [
              'The sand falls upward, hesitates, and falls down again.',
              'Inside the glass, a single grain refuses to fall.',
            ],
          },
          {
            id: 'mirror',
            name: 'Mirror',
            herrings: [
              'Your reflection. It moves a few seconds after you do.',
              'Your reflection is already looking at the door.',
            ],
          },
          {
            id: 'painting',
            name: 'Painting',
            herrings: [
              'Under the varnish, a note from an earlier Expedition: “Moon, Venus, Sun, Mars, Saturn.” Whoever wrote it never left.',
              'The painted figures have turned their backs to you.',
            ],
          },
          {
            id: 'egg',
            name: 'Dragon Egg',
            herrings: ['Warm, but silent.'],
          },
          {
            id: 'letter',
            name: 'Sealed Letter',
            herrings: [
              'The seal breaks. A single word, in your own handwriting: “Again.”',
              'The letter is addressed to you, in your own handwriting. The page is blank.',
            ],
          },
        ],

        // One fragment per loop, in this order; repeats every 7 loops.
        fragments: [
          { object: 'hourglass', text: '“Five runes guard the door, none twice. The Moon and the Morning Star were never among them.”' },
          { object: 'painting', text: '“In the first world, the Sun stood in the very middle.”' },
          { object: 'letter', text: '“Mars marched before the Sun, but never at its heels.”' },
          { object: 'mirror', text: '“Mercury came first.”', mirrored: true },
          { object: 'egg', text: '“The son follows the father, but keeps a step of distance.”' },
          { object: 'hourglass', text: '“Each time the world returns, every rune in the lock takes one step along the great circle.”' },
          { object: 'painting', text: '“The circle has seven stones. The eighth dawn is the first.”' },
        ],

        hint: { fromLoop: 5, text: 'The world forgets each time. You do not have to.' },

        // Shown after the right code. "Yes" solves the stage, "No" = another loop.
        question: {
          text: 'The door does not open. The voice returns: “Would you live every one of these hours again — '
            + 'exactly as they were, forever?”',
        },
      },
    },
  ],

  // Only sent to /play and /tv once the final stage is cleared (phase 'gift'),
  // so the location can't be read early from the browser.
  gift: {
    title: 'You found the treasure!',
    text: ['Your gift is waiting for you…'],
    location: 'Look under the big blue cushion on the couch.',
    // Optional photo of the hiding spot, e.g. '/static/gift/hiding-spot.jpg'
    image: null,
  },
};
