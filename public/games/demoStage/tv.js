// Optional: a game's own TV layout. Without this file, the TV shows a
// read-only copy of play.js instead. Same handler shape as play.js, but the
// view is whatever the server passed as ctx.show()'s second argument — here it
// includes tvClue, which the phone never receives. That's how the helpers in
// the room get information the player doesn't have.
TH.registerTv('demoStage', {
  render(root, api) {
    const { h } = api;
    root.append(h('div', { class: 'ds-tv' },
      h('div', { class: 'th-panel th-stack ds-panel' },
        h('p', { class: 'th-kicker', id: 'dsKicker' }),
        h('h1', { class: 'th-title' }, api.stage.title),
        h('div', { class: 'ds-dials', id: 'dsDials' }),
        h('p', { class: 'th-text ds-prompt', id: 'dsPrompt' })),
      h('div', { class: 'th-stack' },
        h('div', { class: 'th-clue', id: 'dsClue' }),
        h('div', { class: 'th-stack', id: 'dsWrongWrap' },
          h('p', { class: 'th-muted' }, 'Tried so far'),
          h('div', { class: 'th-chips', id: 'dsWrong' })))));
  },

  update(root, view) {
    const { h } = TH;
    root.querySelector('#dsKicker').textContent = `${view.kicker} · lock ${view.layerIndex + 1} of ${view.totalLayers}`;
    root.querySelector('#dsPrompt').textContent = view.prompt;

    const dials = root.querySelector('#dsDials');
    dials.innerHTML = '';
    for (let i = 0; i < view.totalLayers; i += 1) {
      const status = i < view.layerIndex ? 'is-open' : i === view.layerIndex ? 'is-active' : '';
      dials.appendChild(h('span', { class: `ds-dial ${status}` }));
    }

    const clue = root.querySelector('#dsClue');
    clue.hidden = !view.tvClue;
    clue.textContent = view.tvClue || '';

    root.querySelector('#dsWrongWrap').hidden = view.wrongGuesses.length === 0;
    const wrong = root.querySelector('#dsWrong');
    wrong.innerHTML = '';
    view.wrongGuesses.forEach((guess) => wrong.appendChild(h('span', { class: 'th-chip th-chip--wrong' }, guess)));
  },
});
