// The Eternal Return: a timed loop room. Each loop lasts a fixed time (90 s by
// default). The player inspects objects (each inspection costs time) to find
// one fragment of a five-rune code, and the code shifts one step along the
// great circle every loop. A wrong code or running out of time starts the next
// loop; the loop count never resets. A correct code leads to a final yes/no
// question: "No" starts another loop, "Yes" solves the stage.
//
// All puzzle content (runes, code, objects, fragments, texts) lives in this
// stage's config in src/quest.js.
//
// Timing: the server owns the clock. ctx.state.endsAt is an absolute time
// (ms since 1970), so it survives a server restart. A setTimeout ends the loop
// on time; if the server was restarted (timers are lost), the phone sends a
// 'tick' when its countdown reaches 0 and the server checks it against endsAt.

const meta = {
  id: 'eternalReturn',
  title: 'The Eternal Return',
  description: 'Timed loops; piece together a shifting rune code from one fragment per loop.',
};

// Only one stage runs at a time, so one timer for the whole module is enough.
let timer = null;

// --- Puzzle logic ----------------------------------------------------------

// The code for loop n: every rune of the base code moves (n - 1) steps forward
// along the great circle. After `circle.length` loops it's the base code again.
function codeForLoop(config, loop) {
  const ids = config.circle.map((rune) => rune.id);
  const shift = (loop - 1) % ids.length;
  return config.baseCode.map((id) => ids[(ids.indexOf(id) + shift) % ids.length]);
}

// Which fragment (if any) sits in which object this loop. The schedule repeats
// every `fragments.length` loops.
function fragmentForLoop(config, loop) {
  return config.fragments[(loop - 1) % config.fragments.length];
}

// What inspecting an object shows this loop: the real fragment if it holds it,
// otherwise one of that object's red herrings (cycling with the loop number).
function readObject(config, loop, objectId) {
  const fragment = fragmentForLoop(config, loop);
  if (fragment.object === objectId) return { text: fragment.text, mirrored: !!fragment.mirrored };
  const object = config.objects.find((o) => o.id === objectId);
  const herrings = object.herrings || ['Nothing.'];
  return { text: herrings[(loop - 1) % herrings.length], mirrored: false };
}

// --- Views -------------------------------------------------------------------

function sendViews(ctx) {
  const { config, state } = ctx;
  const view = {
    phase: state.phase, // 'loop' | 'question'
    loopKey: state.loopKey, // changes every loop (random, so it doesn't reveal the count)
    endsAt: state.phase === 'loop' ? state.endsAt : null,
    loopMs: config.loopSeconds * 1000,
    inspectMs: config.inspectSeconds * 1000,
    setting: config.setting,
    circle: config.circle, // { id, name, symbol } — no answers in here
    codeLength: config.baseCode.length,
    // How many runes on the circle are lit, counting clockwise from the top:
    // 1 in loop 1, 7 in loop 7, back to 1 in loop 8. This lines up with the
    // code shift, which also repeats every circle.length loops.
    lit: ((state.loop - 1) % config.circle.length) + 1,
    objects: config.objects.map((o) => ({ id: o.id, name: o.name })),
    inspected: state.inspected.map((id) => ({ id, ...readObject(config, state.loop, id) })),
    // The runes the player has tapped so far this loop, so the TV can show them.
    entry: state.entry || [],
    hint: state.loop >= config.hint.fromLoop ? config.hint.text : null,
    question: state.phase === 'question' ? config.question : null,
  };
  ctx.show(view);
}

// --- Loop handling -------------------------------------------------------------

function schedule(ctx) {
  clearTimeout(timer);
  const { state } = ctx;
  if (!state || state.phase !== 'loop') return;
  const key = state.loopKey;
  timer = setTimeout(() => {
    // ctx.state reads whatever stage is current now. The loopKey check makes
    // sure it's still this exact loop of this stage before touching anything.
    const now = ctx.state;
    if (!now || now.loopKey !== key || now.phase !== 'loop') return;
    if (Date.now() >= now.endsAt - 50) newLoop(ctx, 'time');
    else schedule(ctx); // time got shortened/extended since: wait the rest
  }, Math.max(0, state.endsAt - Date.now()));
}

function beginLoop(ctx, loop) {
  const { config } = ctx;
  ctx.state = {
    loop,
    loopKey: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    phase: 'loop',
    endsAt: Date.now() + config.loopSeconds * 1000,
    inspected: [],
    entry: [], // runes typed so far (not checked until the player seals them)
  };
  // Handy for you while watching: the screens deliberately never show the
  // count. Shown on /admin (only) and in the server console.
  const runes = codeForLoop(config, loop).map((id) => config.circle.find((r) => r.id === id));
  const fragment = fragmentForLoop(config, loop);
  const info = `Loop ${loop} — code: ${runes.map((r) => `${r.symbol}︎ ${r.name}`).join(' · ')}`
    + ` (fragment in the ${config.objects.find((o) => o.id === fragment.object).name})`;
  ctx.adminInfo(`Answer — ${info}`);
  console.log(`[eternalReturn] ${info}`);
  ctx.setStep('loop');
  sendViews(ctx);
  schedule(ctx);
}

// The hour ends (time ran out, wrong code, or "No"): the room fades and the
// next loop begins. `reason` lets the screens show a fitting line.
function newLoop(ctx, reason) {
  ctx.event('return', { reason });
  beginLoop(ctx, ctx.state.loop + 1);
}

// True if the current loop's time has already run out (e.g. after a server
// restart, when no setTimeout was running). Ends that loop if so.
function expireIfDue(ctx) {
  const { state } = ctx;
  if (state.phase === 'loop' && Date.now() >= state.endsAt) {
    newLoop(ctx, 'time');
    return true;
  }
  return false;
}

// --- Game module contract ----------------------------------------------------

function start(ctx) {
  beginLoop(ctx, 1);
}

function handleAction(ctx, payload) {
  const { config, state } = ctx;
  if (!state) return;

  if (payload.type === 'tick') {
    // The phone's countdown hit 0. Only acts if the server agrees.
    if (!expireIfDue(ctx)) schedule(ctx);
    return;
  }
  if (expireIfDue(ctx)) return; // too late for whatever they tapped

  if (payload.type === 'inspect' && state.phase === 'loop') {
    const object = config.objects.find((o) => o.id === payload.object);
    if (!object) return;
    if (!state.inspected.includes(object.id)) {
      const costMs = config.inspectSeconds * 1000;
      // Not enough time left to look: refuse instead of silently ending the loop.
      if (state.endsAt - Date.now() <= costMs) return;
      state.endsAt -= costMs;
      state.inspected.push(object.id);
      schedule(ctx);
    }
    sendViews(ctx);
    return;
  }

  // The phone reports what's typed (after every tap/erase) so the TV can show
  // it. It's only a display: the answer is still checked on 'code' below.
  if (payload.type === 'entry' && state.phase === 'loop') {
    const ids = config.circle.map((rune) => rune.id);
    const runes = Array.isArray(payload.runes) ? payload.runes.map(String) : [];
    if (runes.length > config.baseCode.length || !runes.every((id) => ids.includes(id))) return;
    state.entry = runes;
    sendViews(ctx);
    return;
  }

  if (payload.type === 'code' && state.phase === 'loop') {
    const entered = Array.isArray(payload.runes) ? payload.runes.map(String) : [];
    const expected = codeForLoop(config, state.loop);
    const correct = entered.length === expected.length && entered.every((id, i) => id === expected[i]);
    if (!correct) {
      ctx.event('wrong');
      newLoop(ctx, 'wrong');
      return;
    }
    clearTimeout(timer); // the clock stops for the final question
    ctx.event('right');
    state.phase = 'question';
    ctx.adminInfo('Answer — final question: “Yes” opens the door (“No” starts another loop).');
    ctx.setStep('question');
    sendViews(ctx);
    return;
  }

  if (payload.type === 'answer' && state.phase === 'question') {
    if (payload.yes === true) {
      clearTimeout(timer);
      ctx.solve();
    } else {
      newLoop(ctx, 'refused');
    }
  }
}

module.exports = { meta, start, handleAction, codeForLoop };
