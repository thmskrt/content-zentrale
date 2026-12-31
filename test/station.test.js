// The folders of the Central Station (main/station.js). Always in a folder of its own with made-up contents, never in the real one.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { Station, lastCommit, slug } = require('../main/station.js');

const PLAYBOOK = `# Playbook

Stand: 01.01.2020

\`\`\`
Central Station/
├── playbook.md                   diese Datei
└── environment/
    ├── skills/                   Skills
    ├── app-creation-central/     Apps
    │   └── projects/
    │       ├── alpha-app/
    │       └── beta-app/
    └── content-central/          Content
\`\`\`

Danach steht noch mehr.
`;
const DAY = new Date(2027, 2, 5);
function write(root, files) { for (const [name, text] of Object.entries(files)) { const p = path.join(root, name); fs.mkdirSync(path.dirname(p), { recursive: true }); if (name.endsWith('/')) fs.mkdirSync(p, { recursive: true }); else fs.writeFileSync(p, text); } }
function make(t, files = {}, o = {}) {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'station-'))), root = path.join(top, 'Central Station'), outside = path.join(top, 'outside'); fs.mkdirSync(outside, { recursive: true });
  write(root, { 'playbook.md': PLAYBOOK, 'environment/skills/x.md': 'x', 'environment/content-central/content-central.md': '# content-central\n\nUmgebung für Inhalte. Mehr in `code/README.md`.', 'environment/content-central/code/README.md': '# Readme\n\nDas steht in der Readme.', 'environment/app-creation-central/projects/alpha-app/alpha-app.md': '# alpha-app\n\nBeschreibung in `code/README.md`.\n', 'environment/app-creation-central/projects/alpha-app/code/README.md': '# Alpha\n\nZählt `Schritte`\nund Stufen. Mehr gibt es nicht.\n', 'environment/app-creation-central/projects/beta-app/beta-app.md': '# Beta Programm\n\nMisst etwas.\n', ...files });
  t.after(() => fs.rmSync(top, { recursive: true, force: true }));
  return { top, root, outside, s: new Station(root, { last: async () => null, today: () => DAY, ...o }), read: n => fs.readFileSync(path.join(root, n), 'utf8'), has: n => fs.existsSync(path.join(root, n)) };
}
const order = (status, name = 'Etwas') => `# Auftrag: ${name}\n\nStatus: ${status}\n\nStatus: später\n`;
const area = (x, id) => x.areas.find(a => a.id === id), app = (x, id) => area(x, 'app-creation-central').projects.find(p => p.id === id);

test('station: names, texts, orders and their count', async t => {
  const P = 'environment/app-creation-central/projects/', { s } = make(t, { [P + 'alpha-app/orders/2026-01-01-eins.md']: order('Fertig'), [P + 'alpha-app/orders/2026-02-01-zwei.md']: order('Offene Frage', 'Zwei'), [P + 'beta-app/orders/2026-03-01-drei.md']: 'ohne alles', 'environment/home/home.md': '# home\n\nText.', 'environment/content/': '' });
  const x = await s.look(); assert.equal(x.ok, true);
  assert.deepEqual(x.areas.map(a => a.id), ['content-central', 'app-creation-central', 'content', 'home']);
  assert.deepEqual(x.areas.map(a => a.name), ['Content', 'Apps', 'Content', 'Home']);
  assert.equal(area(x, 'content-central').says, 'Videos planen, produzieren und auswerten'); assert.equal(area(x, 'app-creation-central').says, 'Apps planen und bauen'); assert.equal(area(x, 'content').says, '');
  assert.equal(app(x, 'alpha-app').name, 'Alpha'); assert.equal(app(x, 'alpha-app').says, 'Zählt Schritte und Stufen. Mehr gibt es nicht.'); assert.equal(app(x, 'beta-app').name, 'Beta Programm');
  assert.deepEqual(app(x, 'alpha-app').orders.map(o => [o.name, o.status]), [['Zwei', 'Offene Frage'], ['Etwas', 'Fertig']]);
  assert.deepEqual(app(x, 'beta-app').orders.map(o => [o.name, o.status]), [['2026-03-01-drei', 'Ohne Status']]);
  assert.deepEqual([app(x, 'alpha-app').open, app(x, 'beta-app').open, area(x, 'app-creation-central').open, area(x, 'content-central').open], [1, 1, 2, 0]);
  assert.equal(await s.where('area', 'home'), path.join(s.env, 'home')); assert.equal(await s.where('area', 'skills'), null); assert.equal(await s.where('area', '../..'), null); assert.equal(await s.where('app', 'alpha-app'), path.join(s.env, 'app-creation-central/projects/alpha-app'));
});

test('station: a paragraph that only mentions a file among other sentences stays', async t => {
  const { s } = make(t, { 'environment/werk/werk.md': '# Werk\n\nHier wird gebaut. Näheres in `code/README.md`.', 'environment/werk/code/README.md': 'Anderes.' });
  assert.equal(area(await s.look(), 'werk').says, 'Hier wird gebaut. Näheres in code/README.md.');
});

test('station: no folder, no playbook', async t => {
  assert.deepEqual(await new Station(path.join(os.tmpdir(), 'gibt-es-nicht-' + process.pid), { last: async () => null }).look(), { ok: false, areas: [] });
  const { s, root } = make(t); assert.equal(Station.fits(root), true); fs.rmSync(path.join(root, 'playbook.md')); assert.equal(Station.fits(root), false); assert.deepEqual(await s.look(), { ok: false, areas: [] });
});

const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...a], { env: { ...process.env, GIT_COMMITTER_DATE: '2026-04-05T10:11:12+02:00' }, stdio: 'pipe' });
test('station: the last commit, only from the folder\'s own git', async t => {
  const { top, root, s } = make(t, {}, { last: lastCommit() }), code = n => path.join(root, 'environment/app-creation-central/projects', n, 'code');
  git(code('alpha-app'), 'init', '-q'); git(code('alpha-app'), 'add', '.'); git(code('alpha-app'), 'commit', '-qm', 'Erster Stand'); fs.writeFileSync(path.join(code('alpha-app'), '.git/logs/HEAD'), '');
  git(top, 'clone', '-q', code('alpha-app'), path.join(root, 'environment/content-central/neu')); fs.rmSync(path.join(root, 'environment/content-central/code'), { recursive: true }); fs.renameSync(path.join(root, 'environment/content-central/neu'), path.join(root, 'environment/content-central/code'));
  git(top, 'init', '-q'); git(top, 'commit', '-qm', 'Von weiter oben', '--allow-empty'); fs.mkdirSync(code('beta-app'), { recursive: true });
  const x = await s.look(), want = { at: '2026-04-05T10:11:12+02:00', text: 'Erster Stand' };
  assert.deepEqual(app(x, 'alpha-app').last, want); assert.deepEqual(area(x, 'content-central').last, want); assert.equal(app(x, 'beta-app').last, null);
  assert.equal(await lastCommit({ git: path.join(top, 'kein-git') })(code('alpha-app')), null);
});

test('station: on a Mac without the developer tools git is not started', async () => {
  const ran = [], run = (cmd, args, o, done) => { ran.push(cmd); done(new Error('keine Werkzeuge'), ''); }, last = lastCommit({ platform: 'darwin', run });
  assert.equal(await last('/x'), null); assert.equal(await last('/y'), null); assert.deepEqual(ran, ['/usr/bin/xcode-select']);
  const ok = lastCommit({ platform: 'darwin', run: (cmd, args, o, done) => { ran.push(cmd); done(null, cmd.endsWith('git') ? '2026-01-02T03:04:05Z\0Text\n' : '/Tools\n'); } });
  assert.deepEqual(await ok('/x'), { at: '2026-01-02T03:04:05Z', text: 'Text' }); assert.equal(ran.at(-1), '/usr/bin/git');
});

test('station: what leads out of environment/ is not there', async t => {
  const { s, root, outside } = make(t), P = path.join(root, 'environment/app-creation-central/projects');
  write(outside, { 'projekt/geheim.md': '# Geheim', 'auftraege/1.md': order('Offen', 'Geheim'), 'fremd.md': 'Fremder Text.', 'playbook.md': PLAYBOOK });
  fs.symlinkSync(path.join(outside, 'projekt'), path.join(P, 'raus-app')); fs.symlinkSync(path.join(outside, 'auftraege'), path.join(P, 'beta-app/orders')); fs.rmSync(path.join(P, 'alpha-app/code/README.md')); fs.symlinkSync(path.join(outside, 'fremd.md'), path.join(P, 'alpha-app/code/README.md'));
  let x = await s.look(); assert.equal(app(x, 'raus-app'), undefined); assert.deepEqual(app(x, 'beta-app').orders, []); assert.equal(app(x, 'alpha-app').says, ''); assert.equal(await s.where('app', 'raus-app'), null);
  // a path that only climbs out by name
  fs.writeFileSync(path.join(P, 'alpha-app/alpha-app.md'), 'Siehe code/../../../../../../outside/fremd.md.'); assert.equal(app(await s.look(), 'alpha-app').says, '');
  // the whole projects folder, then nothing may be made there
  fs.renameSync(P, P + '-alt'); fs.symlinkSync(path.join(outside, 'projekt'), P); x = await s.look(); assert.deepEqual(area(x, 'app-creation-central').projects, []);
  await assert.rejects(s.create({ kind: 'app', name: 'Neu' }), /hinaus/); assert.deepEqual(fs.readdirSync(path.join(outside, 'projekt')), ['geheim.md']);
  // a playbook that is a link is neither read nor written
  fs.rmSync(path.join(root, 'playbook.md')); fs.symlinkSync(path.join(outside, 'playbook.md'), path.join(root, 'playbook.md'));
  assert.equal((await s.look()).ok, false); await assert.rejects(s.create({ kind: 'area', name: 'Neu' }), /nicht gefunden/); assert.equal(fs.readFileSync(path.join(outside, 'playbook.md'), 'utf8'), PLAYBOOK);
});

test('station: a new program and a new app, with their lines in the tree', async t => {
  const { s, read, has, root } = make(t, { 'playbook.md.neu': 'gehört jemandem' });
  assert.equal(slug('  Über Öl & Maß! '), 'ueber-oel-mass'); assert.equal(slug('A\u0308rger'), 'aerger'); assert.equal(slug('x'.repeat(39) + ' y'), 'x'.repeat(39));
  assert.deepEqual(await s.create({ kind: 'area', name: 'Büro Kram', purpose: 'Sammelt\nalles, was sonst nirgends hin passt und darum sehr lange beschrieben wird' }), { kind: 'area', id: 'buero-kram', missing: null });
  assert.deepEqual(await s.create({ kind: 'app', name: 'Zähler' }), { kind: 'app', id: 'zaehler', missing: null });
  assert.equal(read('environment/buero-kram/buero-kram.md'), '# Büro Kram\n\nSammelt\nalles, was sonst nirgends hin passt und darum sehr lange beschrieben wird\n');
  for (const d of ['agents', 'orders', 'code']) { assert.ok(has('environment/buero-kram/' + d)); assert.ok(has('environment/app-creation-central/projects/zaehler/' + d)); }
  assert.equal(has('environment/buero-kram/code/.git'), false); assert.equal(read('playbook.md.neu'), 'gehört jemandem'); assert.deepEqual(fs.readdirSync(root).sort(), ['environment', 'playbook.md', 'playbook.md.neu']);
  assert.equal(read('playbook.md'), PLAYBOOK.replace('01.01.2020', '05.03.2027').replace('    └── content-central/', '    ├── buero-kram/               Sammelt alles, was sonst nirgends hin passt und darum sehr…\n    └── content-central/').replace('    │       └── beta-app/', '    │       ├── zaehler/\n    │       └── beta-app/'));
  const x = await s.look(); assert.equal(area(x, 'buero-kram').name, 'Büro Kram'); assert.equal(app(x, 'zaehler').name, 'Zähler'); assert.equal(app(x, 'zaehler').says, '');
});

test('station: names that will not do, the same name twice, two at once', async t => {
  const { s, read } = make(t);
  for (const name of ['', '  ', '!!!', 'Skills']) await assert.rejects(s.create({ kind: 'area', name }), /Namen/);
  await assert.rejects(s.create({ kind: 'etwas', name: 'a' })); await assert.rejects(s.create({ kind: 'area', name: 'Content Central' }), /gibt es schon/); await assert.rejects(s.create({ kind: 'app', name: 'Beta App' }), /gibt es schon/);
  assert.equal(read('environment/content-central/content-central.md').startsWith('# content-central'), true); assert.equal(read('playbook.md'), PLAYBOOK);
  const [a, b] = await Promise.allSettled([s.create({ kind: 'area', name: 'Eins' }), s.create({ kind: 'area', name: 'eins' })]); assert.equal(a.status, 'fulfilled'); assert.match(b.reason.message, /gibt es schon/);
  await Promise.all([s.create({ kind: 'area', name: 'Zwei' }), s.create({ kind: 'area', name: 'Drei' })]); for (const n of ['eins', 'zwei', 'drei']) assert.equal(read('playbook.md').split(`── ${n}/`).length, 2);
});

// The real file system with one thing that goes wrong
const breaking = (name, when, then) => ({ ...fs.promises, [name]: async (...a) => { if (when(...a)) { await then?.(...a); throw Object.assign(new Error('kaputt'), { code: 'EIO' }); } return fs.promises[name](...a); } });

test('station: a folder that cannot be completed is taken back, but never what somebody else put there', async t => {
  let x = make(t, {}, { io: breaking('mkdir', p => p.endsWith('neu/orders')) }); await assert.rejects(x.s.create({ kind: 'area', name: 'Neu' }), /nicht vollständig/); assert.equal(x.has('environment/neu'), false); assert.equal(x.read('playbook.md'), PLAYBOOK);
  // the file was only half written
  x = make(t, {}, { io: breaking('writeFile', p => p.endsWith('neu.md'), (p, text) => fs.writeFileSync(p, text.slice(0, 3))) }); await assert.rejects(x.s.create({ kind: 'area', name: 'Neu' })); assert.equal(x.has('environment/neu'), false);
  x = make(t, {}, { io: breaking('mkdir', p => p.endsWith('neu/code'), p => { fs.writeFileSync(path.join(path.dirname(p), 'neu.md'), 'geändert'); fs.writeFileSync(path.join(path.dirname(p), 'agents/fremd.md'), 'fremd'); }) });
  await assert.rejects(x.s.create({ kind: 'area', name: 'Neu' })); assert.equal(x.read('environment/neu/neu.md'), 'geändert'); assert.equal(x.read('environment/neu/agents/fremd.md'), 'fremd'); assert.equal(x.has('environment/neu/orders'), false);
});

test('station: the folder stays when the playbook cannot be written, the line is said', async t => {
  const line = '    ├── neu/                      Zweck';
  for (const io of [breaking('rename', () => true), breaking('writeFile', p => path.basename(p).startsWith('.playbook'))]) {
    const x = make(t, {}, { io }); assert.equal((await x.s.create({ kind: 'area', name: 'Neu', purpose: 'Zweck' })).missing, line);
    assert.ok(x.has('environment/neu/code')); assert.equal(x.read('playbook.md'), PLAYBOOK); assert.deepEqual(fs.readdirSync(x.root).sort(), ['environment', 'playbook.md']);
  }
  const x = make(t, { 'playbook.md': '# Kein Baum\n' }); assert.equal((await x.s.create({ kind: 'area', name: 'Neu', purpose: 'Zweck' })).missing, line); assert.equal((await x.s.create({ kind: 'app', name: 'Neu' })).missing, '    │       ├── neu/'); assert.equal(x.read('playbook.md'), '# Kein Baum\n');
});

test('station: somebody changes the playbook in the meantime', async t => {
  let times = 0, x;
  const io = limit => ({ ...fs.promises, writeFile: async (p, ...a) => { if (path.basename(p).startsWith('.playbook') && times++ < limit) fs.appendFileSync(path.join(x.root, 'playbook.md'), `Nachtrag ${times}\n`); return fs.promises.writeFile(p, ...a); } });
  x = make(t, {}, { io: io(1) }); assert.equal((await x.s.create({ kind: 'area', name: 'Neu' })).missing, null); assert.match(x.read('playbook.md'), /── neu\/\n[\s\S]*Nachtrag 1\n$/);
  times = 0; x = make(t, {}, { io: io(9) }); assert.equal((await x.s.create({ kind: 'area', name: 'Neu' })).missing, '    ├── neu/'); assert.equal(x.read('playbook.md'), PLAYBOOK + 'Nachtrag 1\nNachtrag 2\n'); assert.deepEqual(fs.readdirSync(x.root).sort(), ['environment', 'playbook.md']);
});

test('station: an environment/ that is a link out of the Central Station is no Central Station', async t => {
  const { s, top, root, outside, read } = make(t), env = path.join(root, 'environment'), away = path.join(outside, 'environment');
  fs.renameSync(env, away); fs.symlinkSync(away, env); const before = fs.readdirSync(away, { recursive: true }).sort();
  assert.equal(Station.fits(root), false); assert.deepEqual(await s.look(), { ok: false, areas: [] }); assert.equal(await s.where('area', 'content-central'), null); assert.equal(await s.where('app', 'alpha-app'), null);
  for (const kind of ['area', 'app']) await assert.rejects(s.create({ kind, name: 'Probe' }), /nicht gefunden/);
  assert.deepEqual(fs.readdirSync(away, { recursive: true }).sort(), before); assert.equal(read('playbook.md'), PLAYBOOK);
  // the whole Central Station may be reached through a link
  fs.unlinkSync(env); fs.renameSync(away, env); const link = path.join(top, 'link'); fs.symlinkSync(root, link);
  assert.equal(Station.fits(link), true); assert.equal((await new Station(link, { last: async () => null }).look()).ok, true);
});

test('station: once written, the description is only taken back as it was written', async t => {
  for (const left of ['# Neu\n', '']) {
    const x = make(t, {}, { io: breaking('mkdir', p => p.endsWith('neu/code'), p => fs.writeFileSync(path.join(path.dirname(p), 'neu.md'), left)) });
    await assert.rejects(x.s.create({ kind: 'area', name: 'Neu', purpose: 'Zweck' }), /nicht vollständig/); assert.equal(x.read('environment/neu/neu.md'), left);
  }
});

test('station: only Apps is made of projects, every other area shows itself', async t => {
  const { s } = make(t, { 'environment/extra/extra.md': '# Extra\n\nText.', 'environment/extra/orders/2026-01-01-eins.md': order('Offen', 'Eigener'), 'environment/extra/projects/teil/teil.md': '# Teil' });
  const x = area(await s.look(), 'extra'); assert.equal(x.projects, undefined); assert.equal(x.open, 1); assert.deepEqual(x.orders.map(o => o.name), ['Eigener']);
  assert.equal(await s.where('area', 'extra'), path.join(s.env, 'extra'));
});

test('station: without the agreed entry the playbook stays as it is, and only the date in the head changes', async t => {
  const other = PLAYBOOK.replace('└── content-central/', '└── andere-umgebung/'), x = make(t, { 'playbook.md': other });
  assert.equal((await x.s.create({ kind: 'area', name: 'Neu' })).missing, '    ├── neu/'); assert.equal(x.read('playbook.md'), other);
  const more = PLAYBOOK + '\nStand: 02.02.2002\n', y = make(t, { 'playbook.md': more });
  assert.equal((await y.s.create({ kind: 'area', name: 'Neu' })).missing, null); assert.match(y.read('playbook.md'), /^Stand: 05\.03\.2027$/m); assert.match(y.read('playbook.md'), /^Stand: 02\.02\.2002$/m);
  const bare = PLAYBOOK.replace('Stand: 01.01.2020\n\n', '') + '\n## Später\n\nStand: 02.02.2002\n', z = make(t, { 'playbook.md': bare });
  await z.s.create({ kind: 'area', name: 'Neu' }); assert.match(z.read('playbook.md'), /^Stand: 02\.02\.2002$/m); assert.doesNotMatch(z.read('playbook.md'), /05\.03\.2027/);
});

test('the iPhone gets nothing of the station', t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-')); t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  execFileSync(process.execPath, [path.join(__dirname, '../build/phone.mjs')], { env: { ...process.env, PHONE_OUT: out } });
  assert.deepEqual(fs.readdirSync(out, { recursive: true }).filter(f => /station/i.test(f)), []);
  for (const f of ['index.html', 'sw.js']) assert.doesNotMatch(fs.readFileSync(path.join(out, f), 'utf8'), /(css|js)\/station\./);
});

test('station: two requests with the same name keep both goals and the existing file', async t => {
  const { s, read, root } = make(t, { 'environment/atelier/orders/2027-03-05-bilder.md': 'alt' });
  const a = { kind: 'area', id: 'atelier', name: ' Bilder\n' };
  const names = await Promise.all(['Rot', 'Blau'].map(goal => s.writeOrder({ ...a, goal })));
  assert.equal(new Set(names.map(x => x.file)).size, 2);
  assert.equal(read('environment/atelier/orders/2027-03-05-bilder.md'), 'alt');
  assert.equal(fs.readdirSync(path.join(root, 'environment/atelier/orders')).length, 3);
  assert.match((await s.readOrder({ ...a, ...names[0] })).text, /^# Auftrag: Bilder\n\nStatus: 1 Planen\n\n## Ziel\nRot\n$/);
  assert.match((await s.readOrder({ ...a, ...names[1] })).text, /Blau/);
  const x = { kind: 'app', id: 'alpha-app', name: 'Bild' };
  const { file } = await s.writeOrder(x);
  assert.equal(app(await s.look(), 'alpha-app').orders[0].file, file);
  await assert.rejects(s.readOrder({ ...a, file: '../atelier.md' }));
  await assert.rejects(s.writeOrder({ ...a, name: ' ' }));
  await assert.rejects(s.writeOrder({ ...a, goal: 'x'.repeat(8001) }));
});

test('station: order destinations cannot be redirected, even to another local project', async t => {
  const { root, s, outside } = make(t, { 'environment/atelier/': '', 'environment/other/orders/': '' });
  const a = { kind: 'area', id: 'atelier', name: 'Erster Entwurf' };
  for (const id of ['../other', 'content-central', 'skills', 'app-creation-central']) await assert.rejects(s.writeOrder({ ...a, id }));
  const dir = path.join(root, 'environment/atelier/orders');
  for (const target of [outside, path.join(root, 'environment/other/orders')]) {
    fs.symlinkSync(target, dir);
    await assert.rejects(s.writeOrder(a));
    assert.deepEqual(fs.readdirSync(target), []);
    fs.unlinkSync(dir);
  }
  fs.mkdirSync(dir);
  fs.symlinkSync(path.join(root, 'playbook.md'), path.join(dir, 'link.md'));
  await assert.rejects(s.readOrder({ ...a, file: 'link.md' }));
});

test('station: a crash during publication still leaves a readable order, unrelated links stay blocked', async t => {
  const { root, s } = make(t, { 'environment/atelier/orders/z.md': order('Fertig') });
  const dir = path.join(root, 'environment/atelier/orders'), req = { kind: 'area', id: 'atelier', file: 'z.md' };
  fs.linkSync(path.join(dir, req.file), path.join(dir, '.00000000-0000-4000-8000-000000000000.neu'));
  assert.equal((await s.readOrder(req)).text, order('Fertig'));
  fs.linkSync(path.join(dir, req.file), path.join(root, 'other.md'));
  await assert.rejects(s.readOrder(req));
});
