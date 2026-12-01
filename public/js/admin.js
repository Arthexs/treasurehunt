// Your control room: see where the hunt is, steer it, and test single stages.
// Every button sends one admin:command — see handleAdminCommand in src/hunt.js.
const socket = io();
const $ = (id) => document.getElementById(id);
const { h } = TH;

const PHASE_LABELS = {
  lobby: 'Lobby — waiting to start',
  intro: 'Intro screen',
  stage: 'Playing',
  cleared: 'Stage cleared — waiting for Continue',
  gift: 'Finished — gift revealed',
};

function command(type, extra) {
  socket.emit('admin:command', { type, ...extra });
}

function render(state) {
  const p = state.phase;
  const stageText = state.current ? `: ${state.current.title} (attempt ${state.attempt})` : '';
  $('status').textContent = `${PHASE_LABELS[p] || p}${stageText}`;
  $('links').textContent = `Phone: ${state.joinUrl} · TV: ${state.joinUrl.replace(/\/play$/, '/tv')}`;

  // Live info from the current stage's game (ctx.adminInfo), e.g. the answer.
  $('adminInfo').hidden = !state.adminInfo;
  $('adminInfo').textContent = state.adminInfo || '';

  $('startBtn').hidden = p !== 'lobby';
  $('continueBtn').hidden = !(p === 'intro' || p === 'cleared');
  $('skipBtn').hidden = p !== 'stage';
  $('restartBtn').hidden = !(p === 'stage' || p === 'cleared');

  const list = $('stageList');
  list.innerHTML = '';
  state.stages.forEach((stage, index) => {
    list.appendChild(h('li', { class: `is-${stage.status}` },
      h('span', {}, stage.status === 'done' ? '✓' : `${index + 1}.`),
      h('div', {},
        h('strong', {}, stage.title),
        h('span', { class: 'th-muted' }, `  ${stage.gameId}${stage.attempts ? ` · ${stage.attempts} attempt(s)` : ''}`),
        stage.adminNotes ? h('div', { class: 'th-notes' }, stage.adminNotes) : null),
      h('button', { class: 'th-btn th-btn--ghost', type: 'button', onclick: () => command('jumpTo', { index }) }, 'Play')));
  });

  const gift = state.gift;
  $('giftInfo').innerHTML = '';
  $('giftInfo').append(
    h('p', {}, h('strong', {}, gift.title)),
    h('p', {}, gift.location || '(no location set in src/quest.js)'),
    gift.image
      ? h('img', { src: gift.image, alt: 'Hiding spot', style: 'max-height: 160px; border-radius: 10px' })
      : h('p', { class: 'th-muted' }, 'No photo set (gift.image in src/quest.js).'),
  );
}

$('startBtn').addEventListener('click', () => command('startHunt'));
$('continueBtn').addEventListener('click', () => command('continue'));
$('skipBtn').addEventListener('click', () => command('skipStage'));
$('restartBtn').addEventListener('click', () => command('restartStage'));
$('introBtn').addEventListener('click', () => command('showIntro'));
$('giftBtn').addEventListener('click', () => command('showGift'));
$('resetBtn').addEventListener('click', () => {
  if (confirm('Reset the whole hunt back to the lobby? All progress is lost.')) command('resetHunt');
});

socket.on('connect', () => socket.emit('admin:join'));
socket.on('hunt:state', render);
