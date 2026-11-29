// The player's phone. There's one player, so there's no name entry or player
// id: every /play tab joins the same 'play' room and shows the same screen.
const hunt = require('../hunt');

module.exports = function registerPlaySocket(io, socket) {
  socket.on('play:join', () => {
    socket.join('play');
    hunt.sendStateTo(socket, 'play');
  });

  // /play?preview — the read-only phone preview embedded in /admin.
  socket.on('play:preview', () => {
    socket.join('play-preview');
    hunt.sendStateTo(socket, 'play');
  });

  // Anything the current stage's play.js sends with api.send(...).
  socket.on('play:action', (payload) => {
    if (!socket.rooms.has('play')) return; // spectator previews never joined 'play'
    hunt.handlePlayAction(payload);
  });

  // The "Begin" / "Continue" buttons between stages.
  socket.on('play:continue', () => {
    if (!socket.rooms.has('play')) return;
    hunt.continueHunt();
  });
};
