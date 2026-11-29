// The TV. Purely a display: it never sends anything after joining. Shows the
// lobby QR code, the intro, the current stage (with info for the helpers),
// the progress rail along the bottom, and the gift at the end.
const socket = io();
const $ = (id) => document.getElementById(id);

const screens = {
  lobby: $('lobbyScreen'),
  intro: $('introScreen'),
  stage: $('stageScreen'),
  cleared: $('clearedScreen'),
  gift: $('giftScreen'),
};

const stageHost = TH.createStageHost({ root: $('stageRoot'), role: 'tv', socket, readOnly: true });

function renderParagraphs(container, lines) {
  container.innerHTML = '';
  (lines || []).forEach((line) => container.appendChild(TH.h('p', {}, line)));
}

function render(state) {
  TH.applyHooks(state);
  $('brand').textContent = state.questTitle;

  const solvedCount = state.stages.filter((s) => s.status === 'done').length;
  const inStage = state.phase === 'stage' || state.phase === 'cleared';
  $('headerInfo').textContent = inStage
    ? `Room ${state.stageIndex + 1} of ${state.totalStages}${state.attempt > 1 ? ` · attempt ${state.attempt}` : ''}`
    : '';

  // The progress rail is hidden in the lobby so the QR code gets the space.
  $('progress').hidden = state.phase === 'lobby';
  TH.renderProgress($('progress'), state.stages);

  switch (state.phase) {
    case 'lobby':
      $('lobbyTitle').textContent = state.questTitle;
      if (state.lobby) {
        $('qrImage').src = state.lobby.qrDataUrl;
        $('joinUrl').textContent = state.lobby.joinUrl;
      }
      break;
    case 'intro':
      $('introTitle').textContent = state.intro.title;
      renderParagraphs($('introText'), state.intro.text);
      break;
    case 'stage':
      stageHost.enter(state);
      break;
    case 'cleared':
      $('clearedTitle').textContent = state.current.title;
      $('clearedInfo').textContent = `${solvedCount} of ${state.totalStages} rooms solved`;
      break;
    case 'gift':
      $('giftTitle').textContent = state.gift.title;
      renderParagraphs($('giftText'), state.gift.text);
      $('giftLocation').textContent = state.gift.location || '';
      $('giftImage').hidden = !state.gift.image;
      if (state.gift.image) $('giftImage').src = state.gift.image;
      $('giftTime').textContent = state.startedAt && state.finishedAt
        ? `Finished in ${TH.formatDuration(state.finishedAt - state.startedAt)}`
        : '';
      break;
    default:
      break;
  }
  if (state.phase !== 'stage') stageHost.leave();

  TH.showScreen(screens, state.phase, `${state.phase}:${state.runId}`);
}

socket.on('connect', () => socket.emit('tv:join'));
socket.on('hunt:state', render);
socket.on('stage:view', ({ runId, view, step }) => {
  TH.setStep(step);
  stageHost.update(runId, view);
});
socket.on('stage:event', ({ runId, name, data }) => stageHost.event(runId, name, data));
