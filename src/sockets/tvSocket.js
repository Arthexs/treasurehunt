// The TV only listens — it never sends anything back after joining.
const hunt = require('../hunt');

module.exports = function registerTvSocket(io, socket) {
  socket.on('tv:join', () => {
    socket.join('tv');
    hunt.sendStateTo(socket, 'tv');
  });
};
