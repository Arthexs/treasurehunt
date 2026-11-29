// Template game: a lock with one or more layers, each a question with a typed
// answer. Copy this folder (and public/games/demoStage/) to start a new game.
//
// A game module exports:
//   meta                       — { id, title, description }
//   start(ctx)                 — set up ctx.state and send the first view
//   handleAction(ctx, payload) — whatever public/games/<id>/play.js sent with api.send()
// See src/hunt.js's makeCtx() for everything ctx can do.

const meta = {
  id: 'demoStage',
  title: 'Riddle Lock',
  description: 'One or more riddles in a row; each needs a typed answer.',
};

// Builds both views from ctx.state. Keeping this in one function means every
// update sends a complete picture, so a phone that reconnects never shows
// half a screen.
function sendViews(ctx) {
  const { config, state } = ctx;
  const layer = config.layers[state.layer];

  const shared = {
    kicker: config.kicker || '',
    layerIndex: state.layer,
    totalLayers: config.layers.length,
    prompt: layer.prompt,
    placeholder: layer.placeholder || 'Your answer',
    inputMode: layer.inputMode || 'text',
    wrongGuesses: state.wrongGuesses,
  };

  // The phone never gets tvClue — only the TV does. That's how helpers get
  // information the player doesn't have. Answers go to neither.
  ctx.show(shared, { ...shared, tvClue: layer.tvClue || null });
}

function start(ctx) {
  ctx.state = { layer: 0, wrongGuesses: [] };
  ctx.setStep('layer-1');
  sendViews(ctx);
}

function handleAction(ctx, payload) {
  const { config, state } = ctx;
  if (payload.type !== 'guess') return;

  const layer = config.layers[state.layer];
  if (!ctx.check(payload.text, layer.answers)) {
    // Keep the last few wrong guesses so the TV can show them to the helpers.
    state.wrongGuesses = [String(payload.text).slice(0, 40), ...state.wrongGuesses].slice(0, 5);
    ctx.event('wrong');
    sendViews(ctx);
    return;
  }

  ctx.event('right');
  if (state.layer + 1 >= config.layers.length) {
    ctx.solve();
    return;
  }
  state.layer += 1;
  state.wrongGuesses = [];
  ctx.setStep(`layer-${state.layer + 1}`);
  sendViews(ctx);
}

module.exports = { meta, start, handleAction };
