// Starts the real app with stand-ins and a few helpers, for the tests of the engine: const t = await require('./help.js')('voice', { … })
// Run a test: xvfb-run -a node test/<name>.e2e.js <electron binary> <folder for pictures>
const { _electron } = require('playwright'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), fake = require('./fake.js');
const T0 = '2026-12-01T10:00', open = (...l) => l.map(t => ({ t, done: false })), TASKS = () => ({ idee: open('Kernfrage in einem Satz', 'Quellen geprüft'), verpackung: open('Titel gewählt', 'Bild gewählt'), skript: open('Einstieg', 'Hauptteil', 'Schluss'), stimme: open('Aufnahme', 'Aufnahme bereinigt'), schnitt: open('Rohschnitt', 'Bildmaterial', 'Musik und Geräusche', 'Untertitel'), upload: open('Beschreibung', 'Kapitelmarken', 'Endscreen') });
// An entry as the app makes it. secs: texts, or whole sections
const item = (id, o = {}) => ({ id, kind: 'long', title: 'Your Life as a Pawn', titles: [o.title || 'Your Life as a Pawn'], cover: null, state: 'work', posts: [], tasks: o.kind === 'clip' ? {} : TASKS(), premise: '', why: '', script: '', note: '', desc: '', moments: [], made: T0, home: 'yt', ...o, ...(o.secs && { secs: o.secs.map((s, k) => typeof s === 'string' ? { id: 's' + k, text: s, bild: '', ton: '' } : { id: 's' + k, bild: '', ton: '', ...s }) }) });
const channel = (id, p, n, o) => ({ id, p, brand: 'ant', name: 'The Antagonist', handle: '@an-tag-o-nist', own: true, open: true, takt: 1, n, ...o });

module.exports = async function help(name, { items = [], channels = [channel('yt', 'yt', 1)], on = ['claude', 'eleven', 'bilder'], mode = {}, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentrale-')), size } = {}) {
  const [bin, shots] = process.argv.slice(2), f = fake(mode), api = await f.listen(), errs = [], t = { f, dir, errs, bad: 0 }; fs.mkdirSync(shots, { recursive: true });
  if (!fs.existsSync(path.join(dir, 'zentrale.json'))) fs.writeFileSync(path.join(dir, 'zentrale.json'), JSON.stringify({ channels, items, log: [], radar: [] }));
  const open = async () => {
    t.app = await _electron.launch({ executablePath: bin, args: ['--no-sandbox', path.join(__dirname, '..')], env: { ...process.env, ZENTRALE_TEST: JSON.stringify({ dir, api, abo: require('./fake/abo.js').bin(dir, api) }) } });
    t.app.process().stderr.on('data', d => { for (const l of String(d).split('\n')) if (/^studio:|^\w*Error\b/.test(l)) errs.push(l); });
    const own = w => /^zentrale:\/\/app\/(index\.html)?$/.test(w.url().split(/[?#]/)[0]), p = t.p = await (async () => { for (;;) { const w = t.app.windows().find(own); if (w) return w; await new Promise(ok => setTimeout(ok, 50)); } })(); p.setDefaultTimeout(8000); if (size) await p.setViewportSize(size);
    p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1])); p.on('console', m => m.type() === 'error' && errs.push('console ' + m.text())); await p.waitForFunction(() => typeof S !== 'undefined' && S.own?.state === 'ok');
    for (const [k, key] of [['claude', f.CLAUDE], ['eleven', f.ELEVEN], ['gemini', f.GEMINI]]) if (on.includes(k)) await p.evaluate(([k, key]) => S.engine[k].on || zentrale.engine(k, 'connect', key), [k, key]);
    if (on.includes('bilder')) await p.evaluate(x => S.images.on || zentrale.images('connect', x).then(s => { S.images = s; }), { token: f.KEY, account: f.ACCOUNT });
  };
  await open();
  Object.assign(t, {
    open, ok: (n, v) => { if (!v) t.bad++; console.log((v ? 'ok   ' : 'FAIL ') + n); return !!v; }, T: s => t.p.locator(s).and(t.p.locator(':not(.gone, .gone *)')), // what is just leaving (js/bubbly.js) does not count
    w: ms => t.p.waitForTimeout(ms), shot: n => t.p.screenshot({ path: `${shots}/${name}-${n}.png` }), run: (...a) => t.p.evaluate(...a),
    // waits until something is true, on the page (a function) — answers whether it came true
    until: (fn, arg, ms = 8000) => t.p.waitForFunction(fn, arg, { timeout: ms, polling: 50 }).then(() => true, () => false),
    video: async (id, step) => { await t.p.evaluate(([id, step]) => openVideo(id, step), [id, step]); await t.w(700); },
    saved: id => JSON.parse(fs.readFileSync(path.join(dir, 'zentrale.json'), 'utf8')).items.find(i => i.id === id), work: id => JSON.parse(fs.readFileSync(path.join(dir, 'Werkstatt', id + '.json'), 'utf8')),
    // every file in the project folders, as paths below Filme/Content-Zentrale
    files: () => { const root = path.join(dir, 'Filme', 'Content-Zentrale'); return fs.existsSync(root) ? fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.relative(root, path.join(e.parentPath, e.name))).sort() : []; }, folder: path.join(dir, 'Filme', 'Content-Zentrale'),
    close: () => t.app.close(),
    end: async () => { await t.app.close(); f.server.close(); console.log(errs.length ? [...new Set(errs)].slice(0, 8).join('\n') : 'no page errors'); console.log(t.bad ? t.bad + ' failed' : 'all good'); process.exit(t.bad || errs.length ? 1 : 0); },
  });
  return t;
};
Object.assign(module.exports, { item, channel });
process.on('unhandledRejection', e => { console.log('STOP', String(e.message || e).split('\n').slice(0, 5).join(' | ')); process.exit(1); });
