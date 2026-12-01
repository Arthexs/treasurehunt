// Shared browser code for /play, /tv and /admin, exposed as window.TH.
//
// Styling hooks it maintains on <html> (use them in any CSS file):
//   data-view="play|tv|admin"     which screen this is (set in the HTML)
//   data-phase="lobby|intro|stage|cleared|gift"
//   data-game="<gameId>"          the current stage's game folder
//   data-stage="<stageId>"        the current stage's id from quest.js
//   data-step="<step>"            whatever the game set with ctx.setStep()
// Plus: the game's own public/games/<id>/theme.css is loaded while its stage
// runs, and a stage's `theme` from quest.js is applied as CSS variables.
(function () {
  const playGames = {};
  const tvGames = {};
  const loadedScripts = {};
  let appliedThemeVars = [];

  function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = value == null ? '' : String(value);
    return div.innerHTML;
  }

  // Tiny element builder: h('button', { class: 'th-btn', onclick: fn }, 'Go')
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value == null || value === false) return;
      if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
      else if (key === 'class') el.className = value;
      else el.setAttribute(key, value === true ? '' : value);
    });
    children.flat().forEach((child) => {
      if (child == null || child === false) return;
      el.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
    });
    return el;
  }

  // Each script is fetched once; later calls reuse the same promise.
  function loadScript(src) {
    if (!loadedScripts[src]) {
      loadedScripts[src] = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = () => reject(new Error(`Could not load ${src}`));
        document.head.appendChild(script);
      });
    }
    return loadedScripts[src];
  }

  // Applies all the styling hooks for the current hunt state (see top of file).
  function applyHooks(huntState) {
    const root = document.documentElement;
    const current = huntState.current;
    root.dataset.phase = huntState.phase;
    root.dataset.game = current ? current.gameId : '';
    root.dataset.stage = current ? current.id : '';
    root.dataset.step = huntState.step || '';

    // Swap the game's theme.css in or out.
    let link = document.getElementById('th-game-theme');
    const href = current && current.hasTheme ? `/games/${current.gameId}/theme.css` : null;
    if (href) {
      if (!link) {
        link = h('link', { id: 'th-game-theme', rel: 'stylesheet' });
        document.head.appendChild(link);
      }
      if (link.getAttribute('href') !== href) link.setAttribute('href', href);
    } else if (link) {
      link.remove();
    }

    // quest.js per-stage `theme` -> inline CSS variables on <html>, which win
    // over both styles.css and the game's theme.css.
    appliedThemeVars.forEach((name) => root.style.removeProperty(name));
    appliedThemeVars = [];
    const vars = (current && current.theme) || {};
    Object.entries(vars).forEach(([name, value]) => {
      root.style.setProperty(name, value);
      appliedThemeVars.push(name);
    });
  }

  function setStep(step) {
    document.documentElement.dataset.step = step || '';
  }

  // Brief built-in animation for the 'wrong'/'right' events (see ctx.event).
  function flash(el, name) {
    const cls = name === 'wrong' ? 'th-is-wrong' : 'th-is-right';
    el.classList.remove(cls);
    void el.offsetWidth; // forces a reflow so the animation restarts
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 700);
  }

  // Shows one screen section, hides the others, and replays the entrance
  // animation only when the screen actually changes.
  function showScreen(screens, name, key) {
    Object.entries(screens).forEach(([screenName, el]) => {
      const visible = screenName === name;
      if (visible && el.dataset.key !== key) {
        el.dataset.key = key;
        el.classList.remove('th-enter');
        void el.offsetWidth;
        el.classList.add('th-enter');
      }
      el.hidden = !visible;
    });
  }

  // The row of stage markers. Locked stages show "?" so upcoming rooms stay a
  // surprise. Style it via .th-progress in CSS.
  function renderProgress(container, stages, { showTitles = true } = {}) {
    container.innerHTML = '';
    const list = h('ol', { class: 'th-progress' });
    stages.forEach((stage, index) => {
      const label = stage.status === 'locked' ? '?' : stage.title;
      list.appendChild(h('li', { class: `th-progress__node is-${stage.status}`, title: label },
        h('span', { class: 'th-progress__dot' }, stage.status === 'done' ? '✓' : String(index + 1)),
        showTitles ? h('span', { class: 'th-progress__label' }, label) : null));
    });
    container.appendChild(list);
  }

  function formatDuration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return '';
    const total = Math.floor(ms / 1000);
    const hours = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const mmss = `${String(mins).padStart(hours ? 2 : 1, '0')}:${String(secs).padStart(2, '0')}`;
    return hours ? `${hours}:${mmss}` : mmss;
  }

  // --- Server clock ------------------------------------------------------------
  // Phones and the TV each have their own clock, and they never agree exactly
  // (often a second or more apart). Every hunt:state / stage:view carries the
  // server's time at the moment it was sent (`serverNow`); from that we learn
  // how far this device's clock is off. Games use TH.serverNow() instead of
  // Date.now() for anything compared with a server time (like an `endsAt`).
  //
  // A message that was delayed on the network makes the server look further
  // behind than it is, never ahead, so the largest offset seen recently is the
  // most accurate one. Samples older than a minute are dropped.
  // A sample more than a second below that is not network delay (that's only
  // milliseconds on a LAN) but this device's clock jumping forward (it corrects
  // itself now and then), so then we start over from the new sample at once.
  let clockSamples = []; // { offset, at }
  let clockOffset = 0;

  function noteServerTime(serverNow) {
    if (typeof serverNow !== 'number') return;
    const now = Date.now();
    const offset = serverNow - now;
    if (clockSamples.length && offset < clockOffset - 1000) clockSamples = [];
    clockSamples.push({ offset, at: now });
    clockSamples = clockSamples.filter((s) => now - s.at < 60000);
    clockOffset = Math.max(...clockSamples.map((s) => s.offset));
  }

  function serverNow() {
    return Date.now() + clockOffset;
  }

  // Mounts the current stage's game into `root` and keeps it updated.
  // role 'play' uses the game's play.js. role 'tv' uses its tv.js if it has
  // one, otherwise mirrors play.js read-only, so every game shows something
  // sensible on the TV without extra work.
  function createStageHost({ root, role, socket, readOnly }) {
    let mounted = null; // { runId, handlers, api }
    let expectedRunId = null;
    let latestView = null;

    // Learn the server's time from every message. These listeners are added
    // before the page's own (play.js/tv.js create the host first), so the
    // offset is already up to date when the game's update() runs.
    socket.on('hunt:state', (msg) => noteServerTime(msg.serverNow));
    socket.on('stage:view', (msg) => noteServerTime(msg.serverNow));

    function update(runId, view) {
      if (runId !== expectedRunId) return; // view from a stage that's already gone
      latestView = view;
      if (mounted && view != null && mounted.handlers.update) {
        mounted.handlers.update(root, view, mounted.api);
      }
    }

    async function enter(huntState) {
      const info = huntState.current;
      if (mounted && mounted.runId === huntState.runId) {
        update(huntState.runId, huntState.view);
        return;
      }
      expectedRunId = huntState.runId;
      latestView = huntState.view;
      mounted = null;

      try {
        await loadScript(`/games/${info.gameId}/play.js`);
        if (role === 'tv' && info.hasTv) await loadScript(`/games/${info.gameId}/tv.js`);
      } catch (err) {
        root.textContent = err.message;
        return;
      }
      if (expectedRunId !== huntState.runId) return; // stage changed while loading

      const handlers = (role === 'tv' && tvGames[info.gameId]) || playGames[info.gameId];
      if (!handlers) {
        root.textContent = `Game "${info.gameId}" didn't register itself (TH.registerPlay).`;
        return;
      }

      // What a game's render/update/event functions receive as `api`.
      const api = {
        role, // 'play' or 'tv'
        readOnly, // true on the TV and in the admin preview: don't offer input
        stage: info, // { id, title, index, gameId, ... }
        send(payload) { if (!readOnly) socket.emit('play:action', payload); },
        h,
        escapeHtml,
      };
      root.innerHTML = '';
      mounted = { runId: huntState.runId, handlers, api };
      if (handlers.render) handlers.render(root, api);
      if (latestView != null && handlers.update) handlers.update(root, latestView, api);
    }

    function event(runId, name, data) {
      if (!mounted || mounted.runId !== runId) return;
      if (name === 'wrong' || name === 'right') flash(root, name);
      if (mounted.handlers.event) mounted.handlers.event(root, name, data, mounted.api);
    }

    function leave() {
      expectedRunId = null;
      mounted = null;
      root.innerHTML = '';
    }

    return { enter, update, event, leave };
  }

  window.TH = {
    // Called by public/games/<id>/play.js and tv.js:
    //   TH.registerPlay('myGame', { render(root, api), update(root, view, api), event?(root, name, data, api) })
    registerPlay(gameId, handlers) { playGames[gameId] = handlers; },
    registerTv(gameId, handlers) { tvGames[gameId] = handlers; },
    h,
    escapeHtml,
    applyHooks,
    setStep,
    flash,
    showScreen,
    renderProgress,
    formatDuration,
    createStageHost,
    serverNow, // the server's current time (ms), corrected for this device's clock
  };
}());
