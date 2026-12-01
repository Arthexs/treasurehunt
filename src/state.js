// The hunt's whole state in one object. Everything in `progress` is plain JSON
// so it can be saved to disk by src/store.js after every change and restored on
// the next start.
const store = require('./store');

function freshProgress() {
  return {
    // 'lobby'   — waiting to start (TV shows the QR code for the phone)
    // 'intro'   — story screen, player taps "Begin"
    // 'stage'   — a stage is being played
    // 'cleared' — stage just solved, "Continue" to move on
    // 'gift'    — the final screen with the gift's location
    phase: 'lobby',
    stageIndex: 0,
    // Bumped every time a stage (re)starts. Lets the server ignore leftovers
    // from a previous run of a stage, and lets clients know to re-render.
    runId: 0,
    // The current stage's own scratch space (ctx.state). Owned entirely by
    // that game's server module — core code never looks inside it.
    stageState: null,
    // The last view the game sent to each screen, replayed on (re)connect.
    playView: null,
    tvView: null,
    // Free-form label the game sets via ctx.setStep(); ends up as
    // data-step="..." on the page so CSS can style each step differently.
    step: null,
    // Live info for /admin only (e.g. the current question's answer), set by
    // the game via ctx.adminInfo(). Never sent to /play or /tv.
    adminInfo: null,
    // stageId -> number of times it was started (retries count)
    attempts: {},
    // stageId -> timestamp it was solved
    solved: {},
    startedAt: null,
    finishedAt: null,
  };
}

const state = {
  progress: store.load() || freshProgress(),
};

module.exports = { state, freshProgress };
