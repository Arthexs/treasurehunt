// Your control room. Access control is just the /admin URL never being
// shared — there's no password check on these events (LAN-only, see CLAUDE.md).
const hunt = require('../hunt');

module.exports = function registerAdminSocket(io, socket) {
  socket.on('admin:join', () => {
    socket.join('admin');
    hunt.sendStateTo(socket, 'admin');
  });

  // { type: 'startHunt' | 'continue' | 'skipStage' | 'restartStage' |
  //         'jumpTo' | 'showIntro' | 'showGift' | 'resetHunt', index? }
  socket.on('admin:command', (command) => {
    if (!socket.rooms.has('admin')) return;
    hunt.handleAdminCommand(command);
  });
};
