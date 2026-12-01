// The player's phone. Shows whichever screen matches the hunt's phase, and
// mounts the current stage's game in #stageRoot.
//
// /play?preview opens a read-only copy (used inside /admin): it sees exactly
// what the phone sees but can't press anything.
const socket = io();
const isPreview = new URLSearchParams(location.search).has('preview');
const $ = (id) => document.getElementById(id);

const screens = {
  lobby: $('lobbyScreen'),
  intro: $('introScreen'),
  stage: $('stageScreen'),
  cleared: $('clearedScreen'),
  gift: $('giftScreen'),
};

const stageHost = TH.createStageHost({ root: $('stageRoot'), role: 'play', socket, readOnly: isPreview });

function renderParagraphs(container, lines) {
  container.innerHTML = '';
  (lines || []).forEach((line) => container.appendChild(TH.h('p', {}, line)));
}

function render(state) {
  TH.applyHooks(state);

  const inStage = state.phase === 'stage' || state.phase === 'cleared';
  $('topbar').hidden = !inStage;
  if (inStage) {
    $('topbarTitle').textContent = state.current.title;
    TH.renderProgress($('topbarProgress'), state.stages, { showTitles: false });
  }

  switch (state.phase) {
    case 'lobby':
      $('lobbyTitle').textContent = state.questTitle;
      break;
    case 'intro':
      $('introTitle').textContent = state.intro.title;
      renderParagraphs($('introText'), state.intro.text);
      $('introBtn').textContent = state.intro.buttonLabel || 'Begin';
      $('introBtn').disabled = isPreview;
      break;
    case 'stage':
      stageHost.enter(state);
      break;
    case 'cleared': {
      $('clearedTitle').textContent = state.current.title;
      TH.renderProgress($('clearedProgress'), state.stages);
      const isLast = state.stageIndex === state.totalStages - 1;
      $('continueBtn').textContent = isLast ? 'Open the treasure' : 'Next room';
      $('continueBtn').disabled = isPreview;
      break;
    }
    case 'gift':
      $('giftTitle').textContent = state.gift.title;
      renderParagraphs($('giftText'), state.gift.text);
      $('giftLocation').textContent = state.gift.location || '';
      $('giftImage').hidden = !state.gift.image;
      if (state.gift.image) $('giftImage').src = state.gift.image;
      break;
    default:
      break;
  }
  if (state.phase !== 'stage') stageHost.leave();

  // The key makes the entrance animation replay per stage, not just per phase.
  TH.showScreen(screens, state.phase, `${state.phase}:${state.runId}`);
}

$('introBtn').addEventListener('click', () => socket.emit('play:continue'));
$('continueBtn').addEventListener('click', () => {
  $('continueBtn').disabled = true; // guard against a double tap skipping ahead
  socket.emit('play:continue');
});

// Full screen hides the address bar. Browsers only allow it right after a tap,
// so we ask on every tap while not full screen (also after the player swiped
// out of it, or the page reloaded). Works on Android; iPhones don't support it
// for web pages — there, "Add to Home Screen" does the same (see play.html).
if (!isPreview) {
  document.addEventListener('click', () => {
    const el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); // refused: just stay as is
  });
}

socket.on('connect', () => socket.emit(isPreview ? 'play:preview' : 'play:join'));
socket.on('hunt:state', render);
socket.on('stage:view', ({ runId, view, step }) => {
  TH.setStep(step);
  stageHost.update(runId, view);
});
socket.on('stage:event', ({ runId, name, data }) => stageHost.event(runId, name, data));
