// The Eternal Return — phone screen (and, read-only, the TV: there's no tv.js,
// everyone sees the same room so the helpers can take notes too).
//
// The view comes from src/games/eternalReturn/server.js sendViews(). The code
// being entered lives only here on the phone until the player seals it.
(function () {
  // U+FE0E asks for the plain text glyph, so ♂/♀ don't turn into emoji on phones.
  const glyph = (symbol) => `${symbol}︎`;

  // Per-screen bits that aren't part of the view: the code being typed and the
  // countdown interval. Keyed on root, since the TV and phone are separate pages
  // but the admin page could in theory show more than one.
  const local = new WeakMap();

  function formatClock(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // Runs every 250 ms: redraws the clock, greys out objects you can't afford,
  // and tells the server when time is up (only matters after a server restart,
  // when the server's own timer is gone). Stops once the stage is unmounted.
  function startClock(root, api) {
    const me = local.get(root);
    clearInterval(me.interval);
    me.interval = setInterval(() => {
      if (!root.querySelector('.er-room')) { clearInterval(me.interval); return; }
      const view = me.view;
      if (!view || view.phase !== 'loop' || !view.endsAt) return;
      const left = view.endsAt - Date.now();
      // Each character gets its own fixed-width box (see .er-clock in
      // theme.css). Many serif fonts have digits of different widths/heights,
      // which made the clock and the bar next to it wobble every second.
      const text = formatClock(left);
      if (me.clockText !== text) {
        me.clockText = text;
        const clock = root.querySelector('#erClock');
        clock.replaceChildren(...[...text].map((ch) => TH.h('span', { class: ch === ':' ? 'is-colon' : '' }, ch)));
      }
      root.querySelector('#erBar').style.transform = `scaleX(${Math.max(0, Math.min(1, left / view.loopMs))})`;
      root.querySelector('.er-room').classList.toggle('is-late', left < 15000);
      root.querySelectorAll('.er-object').forEach((btn) => {
        const seen = view.inspected.some((i) => i.id === btn.dataset.id);
        btn.disabled = api.readOnly || (!seen && left <= view.inspectMs);
      });
      // Ask the server to check; at most once every 2 s while we're past zero.
      if (left <= 0 && !api.readOnly && Date.now() - (me.lastTick || 0) > 2000) {
        me.lastTick = Date.now();
        api.send({ type: 'tick' });
      }
    }, 250);
  }

  function renderEntry(root, view) {
    const { h } = TH;
    const me = local.get(root);
    const slots = root.querySelector('#erSlots');
    slots.innerHTML = '';
    for (let i = 0; i < view.codeLength; i += 1) {
      const id = me.entry[i];
      const rune = id && view.circle.find((r) => r.id === id);
      slots.appendChild(h('span', { class: `er-slot${rune ? ' is-filled' : ''}` }, rune ? glyph(rune.symbol) : ''));
    }
    const seal = root.querySelector('#erSeal');
    if (seal) seal.disabled = me.entry.length !== view.codeLength;
    const back = root.querySelector('#erBack');
    if (back) back.disabled = me.entry.length === 0;
  }

  TH.registerPlay('eternalReturn', {
    render(root, api) {
      const { h } = api;
      local.set(root, { entry: [], view: null, interval: null, loopKey: null });

      const back = h('button', { class: 'th-btn th-btn--ghost', id: 'erBack', type: 'button' }, 'Erase');
      const seal = h('button', { class: 'th-btn', id: 'erSeal', type: 'button' }, 'Seal the code');
      back.addEventListener('click', () => {
        const me = local.get(root);
        me.entry.pop();
        renderEntry(root, me.view);
        api.send({ type: 'entry', runes: me.entry.slice() });
      });
      seal.addEventListener('click', () => {
        const me = local.get(root);
        if (me.entry.length !== me.view.codeLength) return;
        api.send({ type: 'code', runes: me.entry.slice() });
        seal.disabled = true; // the server answers with a new loop or the question
      });

      const yes = h('button', { class: 'th-btn', type: 'button' }, 'Yes');
      const no = h('button', { class: 'th-btn th-btn--ghost', type: 'button' }, 'No');
      yes.addEventListener('click', () => api.send({ type: 'answer', yes: true }));
      no.addEventListener('click', () => api.send({ type: 'answer', yes: false }));

      root.append(h('div', { class: 'er-room' },
        // The fade between loops, shown by the 'return' event.
        h('div', { class: 'er-veil', id: 'erVeil' }, h('p', { id: 'erVeilText' })),

        // Flat list of blocks: one column on the phone (in this order); the
        // TV places them in a grid by class (see theme.css).
        h('div', { class: 'th-panel th-stack er-panel er-head' },
          h('p', { class: 'th-kicker' }, 'The painted chamber'),
          h('h1', { class: 'th-title' }, api.stage.title),
          h('p', { class: 'th-text er-setting', id: 'erSetting' })),
        h('div', { class: 'th-panel er-clockbox', id: 'erClockBox' },
          h('span', { class: 'er-clock', id: 'erClock' }, ''),
          h('span', { class: 'er-bar' }, h('i', { id: 'erBar' }))),
        h('div', { class: 'th-panel th-stack er-panel er-look' },
          h('p', { class: 'th-kicker' }, 'Look closer (each costs time)'),
          h('div', { class: 'er-objects', id: 'erObjects' })),
        h('div', { class: 'th-stack er-readings', id: 'erReadings' }),
        h('div', { class: 'th-clue er-hint', id: 'erHint', hidden: true }),
        h('div', { class: 'th-panel th-stack er-panel er-lock', id: 'erLock' },
          h('p', { class: 'th-kicker' }, 'The great circle'),
          h('div', { class: 'er-circle', id: 'erCircle' },
            h('div', { class: 'er-slots', id: 'erSlots' })),
          api.readOnly ? null : h('div', { class: 'er-actions' }, back, seal)),
        h('div', { class: 'th-panel th-stack th-center er-question', id: 'erQuestion', hidden: true },
          h('p', { class: 'th-kicker' }, 'The demon speaks'),
          h('p', { class: 'th-text er-question__text', id: 'erQuestionText' }),
          api.readOnly ? null : h('div', { class: 'er-actions' }, no, yes))));

      startClock(root, api);
    },

    update(root, view, api) {
      const { h } = TH;
      const me = local.get(root);
      me.view = view;

      // A new loop (or a fresh page load): start from what the server has,
      // which is empty at the start of every loop — the world forgets.
      // After that the phone keeps its own copy, so fast taps never get
      // overwritten by an older echo from the server. The read-only TV and
      // admin preview just mirror the server's copy on every update.
      if (me.loopKey !== view.loopKey || api.readOnly) {
        if (me.loopKey !== view.loopKey) me.lastTick = 0;
        me.loopKey = view.loopKey;
        me.entry = (view.entry || []).slice();
      }

      root.querySelector('#erSetting').textContent = view.setting;

      // The circle of runes doubles as the keypad. Built once (it never changes).
      const circle = root.querySelector('#erCircle');
      if (!circle.querySelector('.er-rune')) {
        view.circle.forEach((rune, i) => {
          const btn = h('button', {
            class: 'er-rune', type: 'button', style: `--i: ${i}; --n: ${view.circle.length}`, title: rune.name,
          }, h('span', { class: 'er-rune__glyph' }, glyph(rune.symbol)), h('span', { class: 'er-rune__name' }, rune.name));
          btn.disabled = api.readOnly;
          btn.addEventListener('click', () => {
            if (me.entry.length >= me.view.codeLength || me.view.phase !== 'loop') return;
            me.entry.push(rune.id);
            renderEntry(root, me.view);
            api.send({ type: 'entry', runes: me.entry.slice() });
          });
          circle.appendChild(btn);
        });
      }
      // Light the first `view.lit` runes (the circle starts at the top and runs
      // clockwise) — this is how the player can tell which loop they're in.
      circle.querySelectorAll('.er-rune').forEach((btn, i) => {
        btn.classList.toggle('is-lit', i < view.lit);
      });
      renderEntry(root, view);

      // Objects.
      const objects = root.querySelector('#erObjects');
      objects.innerHTML = '';
      view.objects.forEach((obj) => {
        const seen = view.inspected.some((i) => i.id === obj.id);
        const btn = h('button', { class: `er-object er-object--${obj.id}${seen ? ' is-seen' : ''}`, type: 'button', 'data-id': obj.id },
          h('span', {}, obj.name),
          h('small', { class: 'th-muted' }, seen ? 'seen' : `−${Math.round(view.inspectMs / 1000)}s`));
        btn.disabled = api.readOnly || view.phase !== 'loop';
        btn.addEventListener('click', () => api.send({ type: 'inspect', object: obj.id }));
        objects.appendChild(btn);
      });

      // What has been read this loop (newest last).
      const readings = root.querySelector('#erReadings');
      readings.innerHTML = '';
      view.inspected.forEach((item) => {
        const name = (view.objects.find((o) => o.id === item.id) || {}).name || item.id;
        readings.appendChild(h('div', { class: 'er-reading th-enter' },
          h('p', { class: 'th-kicker' }, name),
          h('p', { class: `th-text${item.mirrored ? ' er-mirrored' : ''}` }, item.text)));
      });

      const hint = root.querySelector('#erHint');
      hint.hidden = !view.hint;
      hint.textContent = view.hint || '';

      // The final question replaces the lock; the clock stops.
      const asking = view.phase === 'question';
      root.querySelector('#erLock').hidden = asking;
      root.querySelector('#erQuestion').hidden = !asking;
      root.querySelector('#erClockBox').hidden = asking;
      if (asking) root.querySelector('#erQuestionText').textContent = view.question.text;
    },

    event(root, name, data) {
      if (name !== 'return') return;
      const lines = {
        time: 'The hour runs out. The paint runs. It begins again.',
        wrong: 'The circle rejects you. The hour folds in on itself.',
        refused: 'Then live it again.',
      };
      const veil = root.querySelector('#erVeil');
      root.querySelector('#erVeilText').textContent = lines[data && data.reason] || lines.time;
      veil.classList.remove('is-on');
      void veil.offsetWidth; // restart the CSS animation if it's already running
      veil.classList.add('is-on');
    },
  });
}());
