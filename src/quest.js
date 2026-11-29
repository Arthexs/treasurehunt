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
