// The small fixed part of the app. It starts the newest version on this Mac: the one it was built with,
// or a newer one that update.js has fetched. A version that does not come up is not started a second time.
const { app } = require('electron'), fs = require('node:fs'), path = require('node:path');

const TEST = !app.isPackaged && process.env.ZENTRALE_TEST ? JSON.parse(process.env.ZENTRALE_TEST) : null;
if (TEST) app.setPath('userData', TEST.dir);

const built = require('../package.json').version, root = path.join(app.getPath('userData'), 'Fassungen'), file = path.join(root, 'stand.json');
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let k = 0; k < 3; k++) if (x[k] !== y[k]) return x[k] > y[k]; return false; };
const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
const write = more => { const s = { ...read(), ...more }; fs.mkdirSync(root, { recursive: true }); fs.writeFileSync(file + '.neu', JSON.stringify(s)); fs.renameSync(file + '.neu', file); return s; };
const spoil = v => write({ use: null, trying: null, bad: [...new Set([...(read().bad || []), v])] });

const s = read();
if (s.trying) spoil(s.trying); // it was started last time and never showed its page
const use = read().use, main = use && /^\d+\.\d+\.\d+$/.test(use) && newer(use, built) ? path.join(root, use, 'main', 'main.js') : null;

// gen grows only when this file or Electron itself has to change. Then a new installation is needed.
globalThis.ZENTRALE = { gen: 1, TEST, built, version: main ? use : built, root, read, write, newer, ready() { if (read().trying) write({ trying: null }); } };
if (main) {
  try { write({ trying: use }); require(main); }
  catch (e) { console.error(e); spoil(use); if (!TEST) app.relaunch(); app.exit(0); }
} else require('./main.js');
