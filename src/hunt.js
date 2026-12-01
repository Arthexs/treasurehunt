// The stage runner: walks through quest.js's stages in order, starts each
// stage's game, and tells every screen what to show. All socket emits for the
// hunt go through here, so the three rooms always agree on where the hunt is.
//
// Socket.io rooms (joined in src/sockets/*):
//   'play'  — the player's phone (any number of tabs; they all show the same)
//   'tv'    — the TV screen
//   'admin' — your control room
const fs = require('fs');
const path = require('path');

const quest = require('./quest');
const store = require('./store');
const { isMatch } = require('./answers');
const { state, freshProgress } = require('./state');
const { gamesById } = require('./games');

const PUBLIC_GAMES_DIR = path.join(__dirname, '..', 'public', 'games');

let io = null;
let lobbyInfo = null;

// --- Startup checks -------------------------------------------------------

// Fail loudly at startup for a typo in quest.js, rather than mid-hunt.
function validateQuest() {
  const seen = new Set();
  quest.stages.forEach((stage, index) => {
    if (!stage.id) throw new Error(`quest.js: stage #${index + 1} has no id`);
    if (seen.has(stage.id)) throw new Error(`quest.js: duplicate stage id "${stage.id}"`);
    seen.add(stage.id);
    if (!gamesById[stage.gameId]) {
      throw new Error(`quest.js: stage "${stage.id}" uses unknown gameId "${stage.gameId}" — is it registered in src/games/index.js?`);
    }
  });
  if (quest.stages.length === 0) throw new Error('quest.js: needs at least one stage');
}

// Which optional client files each game folder has. Checked once at startup so
// clients only request files that exist (no 404s in the console).
const clientFiles = {};
function scanClientFiles() {
  Object.keys(gamesById).forEach((gameId) => {
    const dir = path.join(PUBLIC_GAMES_DIR, gameId);
    clientFiles[gameId] = {
      hasTv: fs.existsSync(path.join(dir, 'tv.js')),
      hasTheme: fs.existsSync(path.join(dir, 'theme.css')),
    };
  });
}

function init(ioInstance, info) {
  io = ioInstance;
  lobbyInfo = info;
  validateQuest();
  scanClientFiles();

  // The saved progress might point past the end if stages were removed from
  // quest.js since the last run — fall back to the start of the hunt.
  const p = state.progress;
  if (p.stageIndex >= quest.stages.length) Object.assign(p, freshProgress());
}

// --- Building what each screen receives ------------------------------------

function currentStage() {
  return quest.stages[state.progress.stageIndex];
}

function stageStatus(index) {
  const p = state.progress;
  const stage = quest.stages[index];
  if (p.solved[stage.id]) return 'done';
  if ((p.phase === 'stage' || p.phase === 'cleared') && index === p.stageIndex) return 'current';
  return 'locked';
}

// What a browser is allowed to know about a stage. Never includes config,
// because that's where answers live.
function publicStageInfo(index) {
  const stage = quest.stages[index];
  return {
    id: stage.id,
    gameId: stage.gameId,
    title: stage.title,
    index,
    theme: stage.theme || null,
    ...clientFiles[stage.gameId],
  };
}

function baseState() {
  const p = state.progress;
  const inStage = p.phase === 'stage' || p.phase === 'cleared';
  return {
    questTitle: quest.title,
    phase: p.phase,
    runId: p.runId,
    stageIndex: p.stageIndex,
    totalStages: quest.stages.length,
    stages: quest.stages.map((stage, index) => ({
      id: stage.id,
      title: stage.title,
      status: stageStatus(index),
    })),
    current: inStage ? publicStageInfo(p.stageIndex) : null,
    attempt: inStage ? p.attempts[currentStage().id] || 1 : null,
    step: p.step,
    intro: quest.intro,
    // The gift stays on the server until the hunt is actually finished.
    gift: p.phase === 'gift' ? quest.gift : null,
    startedAt: p.startedAt,
    finishedAt: p.finishedAt,
    // The server's clock at the moment this is sent. Screens use it to correct
    // for their own clock being off (see TH.serverNow() in public/js/core.js),
    // so countdowns match on every device. Must be stamped at send time, never
    // saved: a saved view is replayed later, when this time would be stale.
    serverNow: Date.now(),
  };
}

function stateFor(room) {
  const p = state.progress;
  const base = baseState();
  if (room === 'play') return { ...base, view: p.playView };
  // The QR code image is only needed on the TV's lobby screen.
  if (room === 'tv') return { ...base, view: p.tvView, lobby: p.phase === 'lobby' ? lobbyInfo : null };
  // admin sees everything, including your notes and the gift in advance.
  return {
    ...base,
    view: p.playView,
    tvView: p.tvView,
    gift: quest.gift,
    joinUrl: lobbyInfo.joinUrl,
    adminInfo: p.phase === 'stage' ? p.adminInfo || null : null,
    stages: base.stages.map((s, index) => ({
      ...s,
      gameId: quest.stages[index].gameId,
      adminNotes: quest.stages[index].adminNotes || null,
      attempts: p.attempts[s.id] || 0,
    })),
  };
}

// --- Pushing to clients ----------------------------------------------------

function persist() {
  store.save(state.progress);
}

// Full state to every room — used whenever the phase or stage changes.
// 'play-preview' is the read-only phone preview on /admin: it gets exactly what
// the phone gets, but can't send actions (see src/sockets/playSocket.js).
const PLAY_ROOMS = ['play', 'play-preview'];

function broadcastState() {
  persist();
  io.to(PLAY_ROOMS).emit('hunt:state', stateFor('play'));
  io.to('tv').emit('hunt:state', stateFor('tv'));
  io.to('admin').emit('hunt:state', stateFor('admin'));
}

// Just a new view for the current stage — cheaper than the whole state, used
// for every in-stage update.
function broadcastView() {
  persist();
  const p = state.progress;
  const serverNow = Date.now(); // see baseState()
  io.to(PLAY_ROOMS).emit('stage:view', { runId: p.runId, view: p.playView, step: p.step, serverNow });
  io.to('tv').emit('stage:view', { runId: p.runId, view: p.tvView, step: p.step, serverNow });
  io.to('admin').emit('stage:view', { runId: p.runId, view: p.playView, tvView: p.tvView, step: p.step, serverNow });
}

function sendStateTo(socket, room) {
  socket.emit('hunt:state', stateFor(room));
}

// --- The ctx object every game receives -----------------------------------

// A game never touches state.progress or io directly — it gets this ctx. Each
// ctx is tied to one run of one stage (runId), so a leftover setTimeout from a
// stage the admin already skipped can't change the new stage by accident.
function makeCtx() {
  const p = state.progress;
  const runId = p.runId;
  const index = p.stageIndex;
  const stage = quest.stages[index];
  const isLive = () => state.progress.runId === runId && state.progress.phase === 'stage';

  return {
    config: stage.config || {},
    stage: { id: stage.id, title: stage.title, index, total: quest.stages.length, attempt: p.attempts[stage.id] || 1 },

    // The game's own saved scratch space. Must stay plain JSON (no Sets, Maps,
    // functions or class instances), because it's written to data/save.json.
    get state() { return state.progress.stageState; },
    set state(value) { if (isLive()) state.progress.stageState = value; },

    // Set what the phone and the TV show. The TV gets the same view unless you
    // pass a separate one — use that for info only the helpers should read.
    show(playView, tvView) {
      if (!isLive()) return;
      state.progress.playView = playView;
      state.progress.tvView = tvView === undefined ? playView : tvView;
      broadcastView();
    },

    // A one-off moment for animations ("wrong", "right", "unlock", ...). Not
    // saved and not replayed on reconnect. "wrong" and "right" get a built-in
    // shake/flash from public/js/core.js; anything else is up to the game.
    event(name, data) {
      if (!isLive()) return;
      io.to([...PLAY_ROOMS, 'tv', 'admin']).emit('stage:event', { runId, name, data });
    },

    // Styling hook: sets data-step="<step>" on /play and /tv.
    setStep(step) {
      if (!isLive()) return;
      state.progress.step = step;
    },

    // Live text for /admin only, e.g. the answer to what's on screen right
    // now, so you can test a stage without knowing it by heart. Pass null to
    // clear. Only the admin room receives it.
    adminInfo(text) {
      if (!isLive()) return;
      state.progress.adminInfo = text == null ? null : String(text);
      persist();
      io.to('admin').emit('hunt:state', stateFor('admin'));
    },

    // Forgiving comparison (ignores case, accents, punctuation, extra spaces).
    check(input, accepted) {
      return isMatch(input, accepted);
    },

    // Call when the player has beaten the stage.
    solve() {
      if (!isLive()) return;
      solveStage();
    },

    // Start this stage over from scratch, e.g. for a stage that's meant to be
    // retried until the player finds the best route. Counts as a new attempt.
    restart() {
      if (!isLive()) return;
      beginStage(index);
    },
  };
}

// --- Moving through the hunt ----------------------------------------------

function beginStage(index) {
  const p = state.progress;
  const stage = quest.stages[index];
  p.phase = 'stage';
  p.stageIndex = index;
  p.runId += 1;
  p.stageState = null;
  p.playView = null;
  p.tvView = null;
  p.step = null;
  p.adminInfo = null;
  p.attempts[stage.id] = (p.attempts[stage.id] || 0) + 1;
  delete p.solved[stage.id]; // replaying a stage (restart/jump) un-solves it
  if (!p.startedAt) p.startedAt = Date.now();

  // Announce the new stage first so clients load the game's scripts/theme,
  // then let the game send its first view.
  broadcastState();
  gamesById[stage.gameId].start(makeCtx());
  broadcastState();
}

function solveStage() {
  const p = state.progress;
  p.solved[currentStage().id] = Date.now();
  p.phase = 'cleared';
  broadcastState();
}

function showGift() {
  const p = state.progress;
  p.phase = 'gift';
  if (!p.finishedAt) p.finishedAt = Date.now();
  broadcastState();
}

// The player's "Continue" button: intro -> first stage, cleared -> next stage
// (or the gift after the last one). Ignored in any other phase, so a double
// tap can't skip a stage.
function continueHunt() {
  const p = state.progress;
  if (p.phase === 'intro') return beginStage(0);
  if (p.phase !== 'cleared') return;
  if (p.stageIndex + 1 < quest.stages.length) return beginStage(p.stageIndex + 1);
  return showGift();
}

function handlePlayAction(payload) {
  const p = state.progress;
  if (p.phase !== 'stage') return;
  const game = gamesById[currentStage().gameId];
  if (!game.handleAction) return;
  game.handleAction(makeCtx(), payload || {});
  persist(); // in case the game changed ctx.state without calling show()
}

// Everything the admin can do. Each is safe to press at any time.
function handleAdminCommand({ type, index } = {}) {
  const p = state.progress;
  switch (type) {
    case 'startHunt': // lobby -> intro
      if (p.phase === 'lobby') { p.phase = 'intro'; broadcastState(); }
      break;
    case 'continue': // same as the player's Continue button
      continueHunt();
      break;
    case 'skipStage': // mark the current stage solved without playing it
      if (p.phase === 'stage') solveStage();
      break;
    case 'restartStage':
      if (p.phase === 'stage' || p.phase === 'cleared') beginStage(p.stageIndex);
      break;
    case 'jumpTo': // test mode: go straight to any stage
      if (Number.isInteger(index) && index >= 0 && index < quest.stages.length) beginStage(index);
      break;
    case 'showIntro':
      p.phase = 'intro';
      broadcastState();
      break;
    case 'showGift':
      showGift();
      break;
    case 'resetHunt': // wipe all progress, back to the lobby
      state.progress = freshProgress();
      broadcastState();
      break;
    default:
      break;
  }
}

module.exports = {
  init,
  stateFor,
  sendStateTo,
  continueHunt,
  handlePlayAction,
  handleAdminCommand,
};
