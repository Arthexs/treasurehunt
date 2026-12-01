// The Trial of Remembrance — phone screen (and, read-only, the TV: there's no
// tv.js, so the helpers see exactly what the player sees, including what's
// currently selected, and can shout advice).
//
// The view comes from src/games/remembrance/server.js sendViews(). Each stone
// first shows its spine inscription until view.questionAt, then the question
// and the shrinking lantern flame until view.endsAt. Both are server times, so
// they're compared with TH.serverNow() to keep phone and TV in step.
(function () {
  // Per-screen bits that aren't part of the view: the timer, and the phone's
  // own copy of the current selection (so fast taps never flicker back to an
  // older echo from the server).
  const local = new WeakMap();

  function el(root, id) { return root.querySelector(`#${id}`); }

  // --- The clock ------------------------------------------------------------

  // The flame runs as one smooth CSS transition from its current size down to
  // a stub at endsAt. Restarted whenever the view changes or the spine ends.
  function syncFlame(root, view) {
    const flame = el(root, 'rmFlame');
    const now = TH.serverNow();
    const asking = now >= view.questionAt;
    const left = Math.max(0, view.endsAt - Math.max(now, view.questionAt));
    const size = (fraction) => `scale(${0.12 + 0.88 * Math.min(1, fraction)})`;
    flame.style.transition = 'none';
    flame.style.transform = size(left / view.durationMs);
    void flame.offsetWidth; // apply the jump now, so the transition starts from here
    if (asking && left > 0) {
      flame.style.transition = `transform ${left}ms linear`;
      flame.style.transform = size(0);
    }
  }

  // Switches spine -> question at questionAt, redraws the seconds, and tells
  // the server when Grimble or the end of the flame is due (only matters after
  // a server restart, when its own timer is gone). Reschedules itself for the
  // next moment something changes. Every call cancels the pending one first,
  // so there's never more than one chain per screen.
  function tick(root, api) {
    const me = local.get(root);
    if (!me) return;
    clearTimeout(me.timer);
    if (!root.querySelector('.rm-trial')) return; // stage unmounted
    const view = me.view;
    if (!view || view.phase !== 'stone') return;

    const now = TH.serverNow();
    const inSpine = now < view.questionAt;
    el(root, 'rmSpine').hidden = !inSpine;
    el(root, 'rmAsk').hidden = inSpine;
    if (me.inSpine !== inSpine) {
      me.inSpine = inSpine;
      syncFlame(root, view);
      if (!inSpine && view.stone.final && !api.readOnly) el(root, 'rmSayInput').focus();
    }
    if (inSpine) {
      me.timer = setTimeout(() => tick(root, api), view.questionAt - now + 15);
      return;
    }

    const left = view.endsAt - now;
    el(root, 'rmClock').textContent = String(Math.max(0, Math.ceil(left / 1000)));
    root.querySelector('.rm-trial').classList.toggle('is-late', left < 5000);
    const restore = el(root, 'rmRestore');
    if (restore) restore.disabled = left <= view.restoreMs + 500;

    if (!api.readOnly) {
      if (left <= view.whisperMs && !me.whisperTicked) {
        me.whisperTicked = true;
        api.send({ type: 'tick' });
      }
      if (left <= 0 && Date.now() - (me.lastTick || 0) > 2000) {
        me.lastTick = Date.now();
        api.send({ type: 'tick' });
      }
    }
    me.timer = setTimeout(() => tick(root, api), left <= 0 ? 2000 : (left % 1000 || 1000) + 15);
  }

  // --- Drawing ----------------------------------------------------------------

  function renderBridge(root, bridge) {
    const { h } = TH;
    const row = el(root, 'rmBridge');
    row.innerHTML = '';
    for (let i = 0; i < bridge.total; i += 1) {
      const classes = ['rm-stone'];
      if (i < bridge.at) classes.push('is-crossed');
      if (i === bridge.at) classes.push('is-current');
      if (bridge.waystones.includes(i)) classes.push('is-waystone');
      if (bridge.remembered[i]) classes.push('is-remembered');
      if (i === bridge.total - 1) classes.push('is-final');
      row.appendChild(h('span', { class: classes.join(' '), title: `Stone ${i + 1}` }));
    }
  }

  // Question text with washed-out words drawn as smudges.
  function renderQuestion(target, segments) {
    const { h } = TH;
    target.innerHTML = '';
    segments.forEach((part) => {
      if (part.smudge) {
        target.appendChild(h('span', { class: 'rm-smudge', style: `width: ${part.smudge * 0.62}em`, title: 'Washed out' }));
      } else {
        target.appendChild(document.createTextNode(part.text));
      }
    });
  }

  function renderOptions(root, view, api) {
    const { h } = TH;
    const me = local.get(root);
    const box = el(root, 'rmOptions');
    box.innerHTML = '';
    view.stone.options.forEach((option, i) => {
      const btn = h('button', {
        class: `rm-option${me.selected === i ? ' is-selected' : ''}${option.smudge ? ' is-smudged' : ''}`,
        type: 'button',
      }, option.smudge ? h('span', { class: 'rm-smudge rm-smudge--option' }) : option.text);
      btn.disabled = api.readOnly;
      btn.addEventListener('click', () => {
        me.selected = i;
        box.querySelectorAll('.rm-option').forEach((b, k) => b.classList.toggle('is-selected', k === i));
        const confirm = el(root, 'rmConfirm');
        if (confirm) confirm.disabled = false;
        api.send({ type: 'select', option: i });
      });
      box.appendChild(btn);
    });
    const confirm = el(root, 'rmConfirm');
    if (confirm) confirm.disabled = me.selected == null;
  }

  TH.registerPlay('remembrance', {
    render(root, api) {
      const { h } = api;
      // The stage can be mounted again on the same root (restart/jump from
      // admin): stop the old timer before replacing its state.
      const old = local.get(root);
      if (old) clearTimeout(old.timer);
      local.set(root, { view: null, timer: null, key: null, selected: null, inSpine: null });

      const begin = h('button', { class: 'th-btn', type: 'button' }, 'Step onto the first stone');
      begin.addEventListener('click', () => api.send({ type: 'begin' }));

      const restore = h('button', { class: 'th-btn th-btn--ghost', id: 'rmRestore', type: 'button' }, 'Hold the lantern closer (−5 s)');
      restore.addEventListener('click', () => api.send({ type: 'restore' }));

      const confirm = h('button', { class: 'th-btn', id: 'rmConfirm', type: 'button' }, 'Speak this name');
      confirm.addEventListener('click', () => {
        const me = local.get(root);
        if (me.selected == null) return;
        confirm.disabled = true; // the server answers with the next stone or a fall
        api.send({ type: 'confirm' });
      });

      // The 19th stone: a typed answer.
      const input = h('input', {
        class: 'th-input', id: 'rmSayInput', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Speak the name',
      });
      const say = h('form', { class: 'th-form', id: 'rmSay' }, input, h('button', { class: 'th-btn', type: 'submit' }, 'Speak'));
      say.addEventListener('submit', (e) => {
        e.preventDefault(); // stay on the page instead of a real form submit
        const text = input.value.trim();
        if (!text) return;
        input.disabled = true; // one answer per stone
        api.send({ type: 'say', text });
      });

      const drink = h('button', { class: 'th-btn', type: 'button' }, 'Drink from the pool');
      drink.addEventListener('click', () => api.send({ type: 'drink' }));

      root.append(h('div', { class: 'rm-trial' },
        h('div', { class: 'rm-bridge', id: 'rmBridge', 'aria-hidden': 'true' }),

        h('section', { class: 'th-panel th-stack rm-intro', id: 'rmIntro', hidden: true },
          h('p', { class: 'th-kicker' }, 'The river Lethe'),
          h('h1', { class: 'th-title' }, api.stage.title),
          h('div', { class: 'th-stack rm-intro__text', id: 'rmIntroText' }),
          api.readOnly ? null : begin),

        h('section', { class: 'th-stack th-center rm-spine', id: 'rmSpine', hidden: true },
          h('p', { class: 'th-kicker', id: 'rmSpineKicker' }),
          h('div', { class: 'rm-book' }, h('p', { class: 'rm-book__text', id: 'rmSpineText' })),
          h('p', { class: 'th-text rm-greeting', id: 'rmGreeting', hidden: true })),

        h('section', { class: 'th-stack rm-ask', id: 'rmAsk', hidden: true },
          h('div', { class: 'rm-flamebox' },
            h('div', { class: 'rm-lantern' }, h('div', { class: 'rm-flame', id: 'rmFlame' }, h('i'))),
            h('span', { class: 'rm-clock', id: 'rmClock' })),
          h('div', { class: 'th-panel th-stack rm-card', id: 'rmCard' },
            h('p', { class: 'th-kicker', id: 'rmAskKicker' }),
            h('p', { class: 'rm-q', id: 'rmQ' })),
          h('div', { class: 'rm-options', id: 'rmOptions' }),
          api.readOnly ? null : say,
          h('div', { class: 'th-clue rm-grimble', id: 'rmGrimble', hidden: true },
            h('p', { class: 'th-kicker' }, 'Grimble whispers'),
            h('p', { class: 'th-text', id: 'rmGrimbleText' })),
          api.readOnly ? null : h('div', { class: 'rm-actions' }, restore, confirm)),

        h('section', { class: 'th-panel th-stack th-center rm-pool', id: 'rmPool', hidden: true },
          h('p', { class: 'th-kicker' }, 'Mnemosyne’s pool'),
          h('div', { class: 'th-stack', id: 'rmPoolText' }),
          api.readOnly ? null : drink)));
      // The timer starts on the first update(), once there's a view.
    },

    update(root, view, api) {
      const { h } = TH;
      const me = local.get(root);
      me.view = view;

      renderBridge(root, view.bridge);
      el(root, 'rmIntro').hidden = view.phase !== 'intro';
      el(root, 'rmPool').hidden = view.phase !== 'pool';
      if (view.phase !== 'stone') {
        el(root, 'rmSpine').hidden = true;
        el(root, 'rmAsk').hidden = true;
      }

      if (view.phase === 'intro') {
        const text = el(root, 'rmIntroText');
        text.innerHTML = '';
        view.intro.forEach((p) => text.appendChild(h('p', { class: `th-text${p.startsWith('“') ? ' rm-voice' : ''}` }, p)));
      }
      if (view.phase === 'pool') {
        const text = el(root, 'rmPoolText');
        text.innerHTML = '';
        view.pool.forEach((p) => text.appendChild(h('p', { class: 'th-text' }, p)));
      }
      if (view.phase !== 'stone') {
        clearTimeout(me.timer);
        return;
      }

      const { stone } = view;
      // A new stone (or a retry of one): reset the phone's own bits.
      if (me.key !== view.key) {
        me.key = view.key;
        me.selected = stone.selected == null ? null : stone.selected;
        me.inSpine = null;
        me.lastTick = 0;
        me.whisperTicked = false;
        const input = el(root, 'rmSayInput');
        if (input) { input.value = ''; input.disabled = false; }
      } else if (api.readOnly) {
        me.selected = stone.selected; // the TV mirrors the player's choice
      }

      // Spine (shown for a few seconds before the question).
      el(root, 'rmSpineKicker').textContent = `Stone ${stone.number} of ${view.bridge.total}`;
      el(root, 'rmSpineText').textContent = stone.final ? stone.lead : stone.spine;
      root.querySelector('.rm-book').classList.toggle('is-final', stone.final);
      root.querySelector('.rm-book').classList.toggle('is-remembered', !!stone.remembered);
      const greeting = el(root, 'rmGreeting');
      greeting.hidden = !stone.greeting;
      greeting.textContent = stone.greeting || '';

      // The question.
      el(root, 'rmAskKicker').textContent = `Stone ${stone.number}${stone.final ? ' · the last stone' : ''}`;
      el(root, 'rmCard').classList.toggle('is-remembered', !!stone.remembered);
      renderQuestion(el(root, 'rmQ'), stone.question);
      el(root, 'rmOptions').hidden = stone.final;
      if (!stone.final) renderOptions(root, view, api);
      const say = el(root, 'rmSay');
      if (say) say.hidden = !stone.final;

      const grimble = el(root, 'rmGrimble');
      grimble.hidden = !stone.whisper;
      el(root, 'rmGrimbleText').textContent = stone.whisper || '';

      const restore = el(root, 'rmRestore');
      if (restore) restore.hidden = !stone.damaged;
      const confirm = el(root, 'rmConfirm');
      if (confirm) confirm.hidden = stone.final;

      syncFlame(root, view);
      tick(root, api);
    },

    // A fall: the river covers the screen with the fall line(s). It goes
    // straight into <body>, not root: a fixed element inside a parent that's
    // animating with transform (the core's "wrong" shake) would be placed
    // against that parent instead of the screen.
    event(root, name, data) {
      if (name !== 'fall' || !data) return;
      document.querySelectorAll('.rm-veil').forEach((old) => old.remove());
      const veil = TH.h('div', { class: `rm-veil${data.reset ? ' is-reset' : ''}`, style: `animation-duration: ${data.ms}ms` },
        ...data.lines.map((line) => TH.h('p', {}, line)));
      const done = () => veil.remove();
      veil.addEventListener('animationend', done);
      setTimeout(done, data.ms + 500); // in case the animation never runs
      document.body.appendChild(veil);
    },
  });
}());
