// Registers every game. Adding a game means: make src/games/<id>/server.js and
// public/games/<id>/play.js, add one line here, then use it in src/quest.js.
const demoStage = require('./demoStage/server');
const eternalReturn = require('./eternalReturn/server');
const remembrance = require('./remembrance/server');

const games = [demoStage, remembrance, eternalReturn];
const gamesById = Object.fromEntries(games.map((game) => [game.meta.id, game]));

module.exports = { games, gamesById };
