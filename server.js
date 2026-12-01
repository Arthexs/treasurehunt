const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const qrcode = require('qrcode');

const hunt = require('./src/hunt');
const { getLocalIp, buildLobbyInfo } = require('./src/lobbyInfo');
const { SAVE_FILE } = require('./src/store');

const adminRoute = require('./src/routes/admin');
const playRoute = require('./src/routes/play');
const tvRoute = require('./src/routes/tv');

const registerAdminSocket = require('./src/sockets/adminSocket');
const registerPlaySocket = require('./src/sockets/playSocket');
const registerTvSocket = require('./src/sockets/tvSocket');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));
// Content images (puzzle art, the gift's hiding-spot photo) live here,
// separate from the app's own code.
app.use('/static', express.static(path.join(__dirname, 'static')));

app.get('/', (req, res) => res.redirect('/play'));
app.get('/admin', adminRoute);
app.get('/play', playRoute);
app.get('/tv', tvRoute);

const PORT = process.env.PORT || 3000;

async function start() {
  const lobbyInfo = await buildLobbyInfo(PORT);
  hunt.init(io, lobbyInfo);

  // Every socket gets all three handlers; which room it joins depends on
  // which *:join event its page sends.
  io.on('connection', (socket) => {
    registerAdminSocket(io, socket);
    registerPlaySocket(io, socket);
    registerTvSocket(io, socket);
  });

  server.listen(PORT, async () => {
    const url = `http://${getLocalIp()}:${PORT}`;

    console.log('\n' + '='.repeat(50));
    console.log('  TREASURE HUNT SERVER RUNNING');
    console.log('='.repeat(50));
    console.log(`\n  Player phone:  ${url}/play`);
    console.log(`  TV screen:     ${url}/tv`);
    console.log(`  Admin (private): ${url}/admin`);
    console.log(`\n  Progress is saved to ${SAVE_FILE}\n`);

    const qr = await qrcode.toString(`${url}/play`, { type: 'terminal', small: true });
    console.log(qr);
    console.log('='.repeat(50) + '\n');
  });
}

start();
