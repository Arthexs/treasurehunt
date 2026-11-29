// Saves hunt progress to data/save.json so a server crash or restart doesn't
// lose the run. A plain JSON file is all the "database" this needs: one hunt,
// one process, a few kilobytes. You can open the file to see (or hand-edit)
// exactly where the hunt is.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const SAVE_FILE = path.join(DATA_DIR, 'save.json');
const TEMP_FILE = SAVE_FILE + '.tmp';

function load() {
  try {
    return JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8'));
  } catch (err) {
    return null; // no save yet (or unreadable) — start fresh
  }
}

// Write to a temp file first, then rename over the real one: if the process
// dies halfway through writing, the previous save is still intact.
function save(progress) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(TEMP_FILE, JSON.stringify(progress, null, 2));
  fs.renameSync(TEMP_FILE, SAVE_FILE);
}

module.exports = { load, save, SAVE_FILE };
