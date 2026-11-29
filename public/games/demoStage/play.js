// Template for a game's phone screen. Copy this folder to start a new game.
//
// TH.registerPlay(gameId, handlers):
//   render(root, api)        — build the screen once when the stage starts
//   update(root, view, api)  — fill it in; called with every ctx.show() view
//   event(root, name, data, api) — optional, for ctx.event() moments
//
// api.send(payload)  sends to the game's handleAction on the server.
// api.readOnly       true on the TV / admin preview — hide or disable inputs.
// api.role           'play' or 'tv' (the TV uses this file too unless the
//                    game has its own tv.js).
// The built-in 'wrong'/'right' events already shake/flash `root`.
TH.registerPlay('demoStage', {
  render(root, api) {
    const { h } = api;
    const input = h('input', { class: 'th-input', id: 'dsInput', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const form = h('form', { class: 'th-form' },
      input,
      h('button', { class: 'th-btn', type: 'submit' }, 'Try it'));

    form.addEventListener('submit', (e) => {
      e.preventDefault(); // stay on the page instead of a real form submit
      const text = input.value.trim();
      if (!text) return;
      api.send({ type: 'guess', text });
      input.select(); // easy to retype after a wrong answer
    });

    root.append(h('div', { class: 'th-panel th-stack ds-panel' },
      h('p', { class: 'th-kicker', id: 'dsKicker' }),
      h('h1', { class: 'th-title' }, api.stage.title),
      h('div', { class: 'ds-dials', id: 'dsDials' }),
      h('p', { class: 'th-text ds-prompt', id: 'dsPrompt' }),
      api.readOnly ? null : form,
      h('div', { class: 'th-chips', id: 'dsWrong' })));
  },

  update(root, view) {
    const { h } = TH;
    root.querySelector('#dsKicker').textContent = view.kicker;
    root.querySelector('#dsPrompt').textContent = view.prompt;

    // One "dial" per layer, lit up as layers are solved.
    const dials = root.querySelector('#dsDials');
    dials.innerHTML = '';
    for (let i = 0; i < view.totalLayers; i += 1) {
      const status = i < view.layerIndex ? 'is-open' : i === view.layerIndex ? 'is-active' : '';
      dials.appendChild(h('span', { class: `ds-dial ${status}` }));
    }

    const input = root.querySelector('#dsInput');
    if (input) {
      input.placeholder = view.placeholder;
      input.inputMode = view.inputMode;
      // A new layer gets a clean input.
      if (input.dataset.layer !== String(view.layerIndex)) {
        input.value = '';
        input.dataset.layer = view.layerIndex;
      }
    }

    const wrong = root.querySelector('#dsWrong');
    wrong.innerHTML = '';
    view.wrongGuesses.forEach((guess) => wrong.appendChild(h('span', { class: 'th-chip th-chip--wrong' }, guess)));
  },
});
