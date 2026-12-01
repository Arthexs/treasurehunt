// The Trial of Remembrance: fandom trivia as a bridge over the river Lethe.
//
// 18 stones (one per world, random order; 1–6 Fan, 7–12 Hardcore, 13–18
// Deep cut) and a final open 19th stone. Each stone first shows its world's
// "spine inscription" for a few seconds (no timer), then a multiple-choice
// question with a 30 s timer. Select an option, then confirm it. The 19th
// stone is a typed answer with no time limit.
//
// A wrong answer or a timeout ("a fall") sends the player back to the last
// waystone (stone 1, 7 or 13); that stretch is rebuilt with the same worlds in
// a new order, preferring the question of the tier they haven't seen yet.
// Failing the 19th stone sends them back to stone 1, but every stone keeps the
// question they already answered ("remembered"), and Grimble whispers on all
// of them.
//
// Extras: Grimble (a liar) whispers in the last 5 s on some stones, and
// "damaged tomes" wash out a word or a wrong option until the player spends
// 5 s of the timer to restore it.
//
// All content and tuning lives in src/content/remembrance.js (the stage's
// config). Timing works like eternalReturn: the server owns absolute times in
// ctx.state (questionAt, endsAt), a setTimeout acts on them, and the phone
// sends a 'tick' as a fallback after a server restart (timers are lost).

const meta = {
  id: 'remembrance',
  title: 'The Trial of Remembrance',
  description: 'Timed fandom trivia across 18 stones and a final open question, with waystones, Grimble and damaged tomes.',
};

// How long the "river takes you" screen covers the phones after a fall. The
// next stone's spine starts after this, so it isn't hidden behind it.
const FALL_MS = 5000;
const RESET_MS = 9000; // the longer text after failing the 19th stone

// Only one stage runs at a time, so one timer for the whole module is enough.
let timer = null;

// --- Small helpers ----------------------------------------------------------

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function shuffle(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function newKey() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// --- Answer matching for the open 19th stone (from the design doc) ----------
// Stricter about short words, looser about typos in long ones than the shared
// ctx.check(), so it lives here instead of in src/answers.js:
//   - case, accents, punctuation and spaces are ignored
//   - a leading "the", "a" or "an" is dropped
//   - one wrong/missing/extra letter is fine for answers of 5+ letters
function norm(text) {
  return String(text == null ? '' : text)
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // drop accents
    .toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim()
    .replace(/^(the|a|an)\s+/, '')
    .replace(/\s+/g, '');
}

// Levenshtein distance: how many single-letter edits turn a into b.
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

function isCorrect(input, accepted) {
  const x = norm(input);
  if (!x) return false;
  return accepted.some((answer) => {
    const y = norm(answer);
    return x === y || (y.length >= 5 && lev(x, y) <= 1);
  });
}

// --- Questions and damaged tomes ---------------------------------------------

// "What is [King] Andrias's surname?" -> segments, with [marked] words flagged.
function parseQuestion(q) {
  return q.split(/(\[[^\]]+\])/).filter(Boolean).map((part) => (part.startsWith('[')
    ? { text: part.slice(1, -1), mark: true }
    : { text: part, mark: false }));
}

function worldById(config, id) {
  return config.worlds.find((w) => w.id === id);
}

function questionOf(config, stone) {
  return worldById(config, stone.worldId).questions[stone.tier][stone.q];
}

// Picks the least-used question of this world+tier (random on a tie), so a
// rebuilt stretch shows the other question first and only repeats after that.
function chooseQuestion(state, worldId, tier, count) {
  state.used[worldId] = state.used[worldId] || {};
  const used = state.used[worldId][tier] || (state.used[worldId][tier] = Array(count).fill(0));
  const least = Math.min(...used);
  const q = pick(used.map((n, i) => (n === least ? i : -1)).filter((i) => i >= 0));
  used[q] += 1;
  return q;
}

// Lethe's water: on ~1 in 3 Fan/Hardcore stones, wash out 1–2 [marked] words,
// or (sometimes, or when nothing is marked) one wrong option.
function rollDamage(config, question, options, correct) {
  const marks = parseQuestion(question.q).filter((p) => p.mark).length;
  if (Math.random() < 0.3 || marks === 0) {
    const wrongs = options.map((_, i) => i).filter((i) => i !== correct);
    return { option: pick(wrongs) };
  }
  const howMany = marks >= 2 && Math.random() < 0.5 ? 2 : 1;
  return { words: shuffle([...Array(marks).keys()]).slice(0, howMany) };
}

// One stone: which world, which question, the option order, and its extras.
// Pass `q` to keep a specific question (remembered stones).
function makeStone(ctx, pos, worldId, q) {
  const { config, state } = ctx;
  const tier = config.tiers[pos];
  const list = worldById(config, worldId).questions[tier];
  const qIndex = q == null ? chooseQuestion(state, worldId, tier, list.length) : q;
  const question = list[qIndex];
  const options = shuffle([question.answers[0], ...question.wrong]);
  const correct = options.indexOf(question.answers[0]);
  const damage = tier !== 'deep' && Math.random() < config.damageChance
    ? rollDamage(config, question, options, correct)
    : null;
  // The wrong option Grimble pushes. Never the washed-out one, or he'd
  // reveal it for free.
  const lure = pick(options.map((_, i) => i).filter((i) => i !== correct && !(damage && damage.option === i)));
  return { worldId, tier, q: qIndex, options, correct, lure, damage, grimble: false, remembered: false };
}

// Decide which stones Grimble visits, from stone index `from` onward (stones
// before it were already crossed this run, so they're left as they were):
// ~1 in 4, never two in a row, never before grimbleFromStone, never on 19,
// always on remembered stones, and at least grimbleMinPerRun in total.
function rollGrimble(config, stones, from) {
  const eligible = (i) => i + 1 >= config.grimbleFromStone;
  let prev = from > 0 ? stones[from - 1].grimble : false;
  for (let i = from; i < stones.length; i += 1) {
    const s = stones[i];
    s.grimble = s.remembered || (eligible(i) && !prev && Math.random() < config.grimbleChance);
    prev = s.grimble;
  }
  const count = () => stones.filter((s) => s.grimble).length;
  while (count() < config.grimbleMinPerRun) {
    const free = stones.map((s, i) => i).filter((i) => i >= from && eligible(i) && !stones[i].grimble
      && !(stones[i - 1] && stones[i - 1].grimble) && !(stones[i + 1] && stones[i + 1].grimble));
    if (!free.length) break;
    stones[pick(free)].grimble = true;
  }
}

// Waystones as 0-based stone indexes, e.g. [0, 6, 12].
function waystones(config) {
  return config.waystones.map((n) => n - 1);
}

// The waystone a fall on stone index `at` sends you back to, and where that
// stretch ends.
function stretchOf(config, at) {
  const ws = waystones(config);
  const start = Math.max(...ws.filter((w) => w <= at));
  const next = ws.filter((w) => w > start);
  return { start, end: next.length ? Math.min(...next) : config.tiers.length };
}

// Same worlds, new order, new questions where possible.
function rebuildStretch(ctx, start, end) {
  const { config, state } = ctx;
  const worlds = shuffle(state.stones.slice(start, end).map((s) => s.worldId));
  worlds.forEach((worldId, k) => { state.stones[start + k] = makeStone(ctx, start + k, worldId); });
  rollGrimble(config, state.stones, start);
}

// --- Grimble ---------------------------------------------------------------

// What Grimble says depends on what's selected. He always lies:
//   right answer selected -> "It's [wrong option]"
//   wrong answer selected -> "Yes, that's the one"
//   nothing selected      -> "It's [wrong option]. Trust me."
// `pushed` remembers which option he steered towards, for the fall line.
function whisper(config, stone, selected) {
  const lure = stone.options[stone.lure];
  if (selected === stone.correct) return { text: pick(config.grimble.onRight).replace('{x}', lure), pushed: stone.lure };
  if (selected != null) return { text: pick(config.grimble.onWrong), pushed: selected };
  return { text: pick(config.grimble.onNothing).replace('{x}', lure), pushed: stone.lure };
}

// --- Views -----------------------------------------------------------------

function stoneView(ctx) {
  const { config, state } = ctx;
  const total = config.tiers.length;
  if (state.at >= total) {
    // The 19th stone: open question, no options, no Grimble, no damage.
    return {
      number: total + 1,
      final: true,
      lead: config.finalLead,
      question: [{ text: config.final[state.finalQ].q }],
    };
  }
  const stone = state.stones[state.at];
  const question = questionOf(config, stone);
  const damage = state.restored ? null : stone.damage;
  // Washed-out words and options are sent as blanks (no text), so the screen
  // really can't show them until the player restores the page.
  let markIndex = -1;
  const segments = parseQuestion(question.q).map((part) => {
    if (!part.mark) return { text: part.text };
    markIndex += 1;
    return damage && damage.words && damage.words.includes(markIndex)
      ? { smudge: part.text.length }
      : { text: part.text };
  });
  return {
    number: state.at + 1,
    final: false,
    spine: worldById(config, stone.worldId).spine,
    remembered: stone.remembered,
    greeting: stone.remembered ? config.rememberedGreeting : null,
    question: segments,
    options: stone.options.map((text, i) => (damage && damage.option === i ? { smudge: true } : { text })),
    selected: state.selected,
    damaged: !!damage,
    whisper: state.whisper ? state.whisper.text : null,
  };
}

function sendViews(ctx) {
  const { config, state } = ctx;
  const total = config.tiers.length;
  const view = {
    phase: state.phase, // 'intro' | 'stone' | 'pool'
    bridge: {
      at: state.phase === 'stone' ? state.at : state.phase === 'pool' ? total + 1 : -1,
      total: total + 1,
      waystones: waystones(config),
      remembered: state.stones.map((s) => s.remembered),
    },
    intro: state.phase === 'intro' ? config.intro : null,
    pool: state.phase === 'pool' ? config.pool : null,
  };
  if (state.phase === 'stone') {
    Object.assign(view, {
      key: state.key, // changes every stone attempt
      questionAt: state.questionAt,
      endsAt: state.endsAt,
      whisperMs: config.whisperSeconds * 1000,
      restoreMs: config.restoreCostSeconds * 1000,
      stone: stoneView(ctx),
    });
  }
  ctx.show(view);
}

// --- Stones, falls and the clock ---------------------------------------------

function currentStone(state) {
  return state.stones[state.at] || null; // null on the 19th stone
}

function schedule(ctx) {
  clearTimeout(timer);
  const state = ctx.state;
  if (!state || state.phase !== 'stone' || state.endsAt == null) return; // 19th stone: no clock
  const stone = currentStone(state);
  let due = state.endsAt;
  if (stone && stone.grimble && !state.whisper) due = Math.min(due, state.endsAt - ctx.config.whisperSeconds * 1000);
  const key = state.key;
  timer = setTimeout(() => {
    // ctx.state reads whatever is current now; the key makes sure it's still
    // this exact stone attempt before touching anything.
    if (!ctx.state || ctx.state.key !== key) return;
    advance(ctx);
  }, Math.max(0, due - Date.now()) + 20);
}

// Acts on whatever is due: Grimble's whisper, or the time running out.
// Returns true if the player fell (so the caller should stop).
function advance(ctx) {
  const { config, state } = ctx;
  if (!state || state.phase !== 'stone' || state.endsAt == null) return false;
  const now = Date.now();
  if (now >= state.endsAt) {
    fall(ctx, 'timeout');
    return true;
  }
  const stone = currentStone(state);
  if (stone && stone.grimble && !state.whisper && now >= state.endsAt - config.whisperSeconds * 1000) {
    state.whisper = whisper(config, stone, state.selected);
    sendViews(ctx);
  }
  schedule(ctx);
  return false;
}

// Start the stone at state.at. `delayMs` keeps the spine from starting while
// the fall screen still covers the phone.
function beginStone(ctx, delayMs = 0) {
  const { config, state } = ctx;
  const total = config.tiers.length;
  const final = state.at >= total;
  state.key = newKey();
  state.selected = null;
  state.restored = false;
  state.whisper = null;
  state.questionAt = Date.now() + delayMs + config.spineSeconds * 1000;
  // The 19th stone has no time limit (endsAt stays null).
  state.endsAt = final ? null : state.questionAt + config.questionSeconds * 1000;

  // The answer, for you on /admin and in the server console (the player's
  // screens never get it).
  let info;
  if (final) {
    info = `Stone ${total + 1} (final, typed): ${config.final[state.finalQ].answers.join(' / ')}`;
  } else {
    const stone = state.stones[state.at];
    const world = worldById(config, stone.worldId);
    const extras = [stone.tier, stone.grimble && 'Grimble', stone.damage && 'damaged', stone.remembered && 'remembered'].filter(Boolean);
    info = `Stone ${state.at + 1} (${world.name}, ${extras.join(', ')}): ${stone.options[stone.correct]}`;
  }
  ctx.adminInfo(`Answer — ${info}`);
  console.log(`[remembrance] ${info}`);
  ctx.setStep(final ? 'final' : 'stone');
  sendViews(ctx);
  schedule(ctx);
}

// The fall line, in the design doc's order: Grimble trap -> timeout -> the
// world's own line (half the time) -> a general Mnemosyne line.
function fallLine(config, state, reason) {
  const stone = currentStone(state);
  const trapped = reason === 'wrong' && state.whisper && state.whisper.pushed === state.selected;
  if (trapped) return pick(config.fallLines.grimble);
  if (reason === 'timeout') return pick(config.fallLines.timeout);
  if (stone && Math.random() < 0.5) return worldById(config, stone.worldId).fallLine;
  return pick(config.fallLines.general);
}

function fall(ctx, reason) {
  const { config, state } = ctx;
  clearTimeout(timer);
  state.falls += 1;
  const total = config.tiers.length;

  if (state.at >= total) {
    // The 19th stone: Lethe takes everything. Back to stone 1, but every
    // stone keeps the question they answered (options reshuffled) and is
    // marked remembered, which brings Grimble along to all of them.
    state.resets += 1;
    state.stones = state.stones.map((s, i) => ({ ...makeStone(ctx, i, s.worldId, s.q), remembered: true }));
    rollGrimble(config, state.stones, 0);
    // A different final question next time (all four before any repeats).
    state.finalUsed.push(state.finalQ);
    let unused = config.final.map((_, i) => i).filter((i) => !state.finalUsed.includes(i));
    if (!unused.length) {
      state.finalUsed = [state.finalQ];
      unused = config.final.map((_, i) => i).filter((i) => i !== state.finalQ);
    }
    state.finalQ = pick(unused);
    state.at = 0;
    ctx.event('fall', { lines: config.fallLines.final, ms: RESET_MS, reset: true });
    beginStone(ctx, RESET_MS);
    return;
  }

  const lines = [fallLine(config, state, reason)];
  const { start, end } = stretchOf(config, state.at);
  if (start > 0) lines.push(pick(config.fallLines.waystone));
  rebuildStretch(ctx, start, end);
  state.at = start;
  ctx.event('fall', { lines, ms: FALL_MS });
  beginStone(ctx, FALL_MS);
}

// --- Game module contract ----------------------------------------------------

function start(ctx) {
  const { config } = ctx;
  ctx.state = {
    phase: 'intro',
    stones: [],
    used: {}, // worldId -> tier -> how often each question was shown
    at: 0,
    finalQ: Math.floor(Math.random() * config.final.length),
    finalUsed: [],
    key: null,
    questionAt: null,
    endsAt: null,
    selected: null,
    restored: false,
    whisper: null, // { text, pushed } once Grimble has spoken on this stone
    falls: 0,
    resets: 0,
  };
  // One world per stone, random order.
  const order = shuffle(config.worlds.map((w) => w.id)).slice(0, config.tiers.length);
  ctx.state.stones = order.map((worldId, i) => makeStone(ctx, i, worldId));
  rollGrimble(config, ctx.state.stones, 0);
  ctx.setStep('intro');
  ctx.adminInfo('Intro. Waiting for the player to step onto the first stone.');
  sendViews(ctx);
}

function handleAction(ctx, payload) {
  const { config, state } = ctx;
  if (!state) return;
  const total = config.tiers.length;

  if (payload.type === 'begin' && state.phase === 'intro') {
    state.phase = 'stone';
    state.at = 0;
    beginStone(ctx);
    return;
  }

  if (payload.type === 'drink' && state.phase === 'pool') {
    ctx.solve();
    return;
  }

  if (state.phase !== 'stone') return;

  if (payload.type === 'tick') {
    // The phone's countdown reached a moment (whisper or time up). Only
    // acts if the server agrees.
    advance(ctx);
    return;
  }
  if (advance(ctx)) return; // time ran out before this arrived

  // Nothing counts before the question is actually on screen.
  if (Date.now() < state.questionAt - 200) return;
  const stone = currentStone(state);

  if (payload.type === 'select' && stone) {
    const option = Number(payload.option);
    if (!Number.isInteger(option) || option < 0 || option >= stone.options.length) return;
    if (state.selected === option) return;
    state.selected = option;
    // Grimble reacts to the new choice.
    if (state.whisper) state.whisper = whisper(config, stone, option);
    sendViews(ctx);
    return;
  }

  if (payload.type === 'confirm' && stone) {
    if (state.selected == null) return;
    if (state.selected !== stone.correct) {
      ctx.event('wrong');
      fall(ctx, 'wrong');
      return;
    }
    ctx.event('right');
    state.at += 1;
    beginStone(ctx);
    return;
  }

  // "Hold the lantern closer": restore the washed-out text for 5 s of time.
  if (payload.type === 'restore' && stone && stone.damage && !state.restored) {
    const cost = config.restoreCostSeconds * 1000;
    if (state.endsAt - Date.now() <= cost + 500) return; // not enough time left
    state.endsAt -= cost;
    state.restored = true;
    sendViews(ctx);
    advance(ctx); // the whisper may be due now
    return;
  }

  // The open 19th stone.
  if (payload.type === 'say' && state.at >= total) {
    const text = String(payload.text || '').slice(0, 80);
    if (!text.trim()) return;
    if (!isCorrect(text, config.final[state.finalQ].answers)) {
      ctx.event('wrong');
      fall(ctx, 'wrong');
      return;
    }
    clearTimeout(timer);
    ctx.event('right');
    state.phase = 'pool';
    ctx.adminInfo('Crossed. Waiting for the player to drink from the pool.');
    ctx.setStep('pool');
    sendViews(ctx);
  }
}

module.exports = { meta, start, handleAction, isCorrect };
