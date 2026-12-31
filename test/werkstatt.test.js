// The workshop of an app (main/werkstatt.js). Always a made-up app in a folder of its own, never a real project.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { Station } = require('../main/station.js'), { Werkstatt, texts, quote, literal, bundled, patchTexts, colors, paletteRows } = require('../main/werkstatt.js');

const APP = 'environment/app-creation-central/projects/kiste-app/';
const DE = `/** Deutsche Texte */
export const DE: Record<string, string> = {
  // Leiste
  'Shelf': 'Regal', 'Back': 'Zurück', 'Previous': 'Zurück', '{n} boxes': '{n} Kisten',
  'It\\'s "here"': 'Das ist \\'hier\\'', 'Line\\nbreak': 'Zeilen\\numbruch', 'Café': 'Café ☕',
};
`;
const CSS = `@import "tailwindcss";
/* Farben */
:root {
  color-scheme: light;
  --ground: #f2f3f5; --ink: #0b0d0f; --blue: #19a0e3; --line: rgb(0 0 0 / .1);
}
.dark {
  --ground: #08090a; --ink: #f4f6f7;
}
.on-art { --ink: #ffffff; }
`;
const MD = `# Kiste App

Eine erfundene App für Kisten.

| Verwendung | Hell | Dunkel |
|---|---|---|
| Hintergrund | \`#f2f3f5\` | \`#08090a\` |
| Blau: wichtige Aktion (Kaufen), Auswahl | \`#19a0e3\` | \`#19a0e3\` |
`;
const BUNDLE = 'import"./x.js";var a=1;var tn={Shelf:`Regal`,Back:`Zurück`,Previous:`Zurück`,"{n} boxes":`{n} Kisten`,"It\'s \\"here\\"":`Das ist \'hier\'`,"Line\\nbreak":`Zeilen\numbruch`,"Café":`Café ☕`},E=e=>tn[e]??e;console.log(E(`Shelf`));';
const FILES = {
  'playbook.md': '# Playbook\n',
  [APP + 'kiste-app.md']: MD,
  [APP + 'code/src/de.ts']: DE,
  [APP + 'code/src/index.css']: CSS,
  [APP + 'code/src/store.ts']: "type S = { lang: 'en' | 'de'; theme: 'system' | 'light' | 'dark' };\nconst KEY = 'kiste-v1';\n",
  [APP + 'code/src/shelf.tsx']: "export const Shelf = () => <h1>{t('Shelf')}</h1>;\nconst b = <button aria-label={t('Back')} />;\nconst c = t('Shelf');\n",
  [APP + 'code/dist/index.html']: '<!DOCTYPE html>\n<html><head>\n<meta charset="utf-8">\n<script type="module" crossorigin src="./assets/app.js"></script>\n</head><body><div id="root"></div></body></html>\n',
  [APP + 'code/dist/assets/app.js']: 'import(`./main.js`);',
  [APP + 'code/dist/assets/main.js']: BUNDLE,
  [APP + 'code/dist/assets/main.css']: ':root{--ground:#f2f3f5;--blue:#19a0e3}.dark{--ground:#08090a}',
  'environment/app-creation-central/projects/leer-app/leer-app.md': '# Leer\n',
  'environment/app-creation-central/projects/leer-app/code/': '',
  'environment/app-creation-central/projects/expo-app/code/package.json': '{}',
};
function write(root, files) { for (const [name, text] of Object.entries(files)) { const p = path.join(root, name); fs.mkdirSync(path.dirname(p), { recursive: true }); if (name.endsWith('/')) fs.mkdirSync(p, { recursive: true }); else fs.writeFileSync(p, text); } }
function make(t, extra = {}) {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'werkstatt-'))), root = path.join(top, 'Central Station');
  write(root, { ...FILES, ...extra }); t.after(() => fs.rmSync(top, { recursive: true, force: true }));
  const s = new Station(root, { last: async () => null }), w = new Werkstatt(s, { now: () => new Date(2027, 0, 2, 10, 30) });
  const at = n => path.join(root, APP, n);
  return { top, root, w, s, at, read: n => fs.readFileSync(at(n), 'utf8'), put: (n, x) => fs.writeFileSync(at(n), x) };
}

test('the German texts are read with their places, and every value is written back exactly as it stood', () => {
  const t = texts(DE);
  assert.equal(t.entries.length, 7);
  assert.deepEqual(t.entries.map(e => e.value), ['Regal', 'Zurück', 'Zurück', '{n} Kisten', "Das ist 'hier'", 'Zeilen\numbruch', 'Café ☕']);
  for (const e of t.entries) { assert.equal(DE.slice(...e.at), quote(e.value)); assert.equal(literal(quote(e.value), 0)[0], e.value); }
  for (const v of ['a\\b', "it's", 'line sep', '"', '\\\'']) assert.equal(literal(quote(v), 0)[0], v);
  assert.equal(texts("export const DE = { 'a': `x${y}` };"), null, 'a value that computes something is not a text');
  assert.equal(texts("export const DE = { 'a': 'x', 'a': 'y' };"), null, 'a key twice is not ours to choose');
});

test('the built table is found and replaced by the source, keys the build does not know stay out', () => {
  const t = texts(DE), b = bundled(BUNDLE, t);
  assert.ok(b && !b.stale);
  const changed = texts(DE.replace("'Shelf': 'Regal'", "'Shelf': 'Kistenregal'").replace("'Café': 'Café ☕',", "'Café': 'Café ☕', 'New': 'Neu',"));
  const out = patchTexts(BUNDLE, changed, b), tn = new Function(out.replace('import"./x.js";', '').replace('console.log(E(`Shelf`));', 'return tn;'))();
  assert.equal(tn.Shelf, 'Kistenregal'); assert.equal(tn['Line\nbreak'], 'Zeilen\numbruch'); assert.equal(tn.New, undefined);
  assert.ok(bundled(BUNDLE, changed).stale, 'a source with more keys than the build says so');
});

test('colours: light and dark from the source, named by the description', () => {
  const c = colors(CSS);
  assert.deepEqual(c.map(x => [x.name, x.light.value, x.dark?.value || null]), [['ground', '#f2f3f5', '#08090a'], ['ink', '#0b0d0f', '#f4f6f7'], ['blue', '#19a0e3', null]]);
  assert.equal(CSS.slice(...c[1].dark.at), '#f4f6f7');
  assert.deepEqual(paletteRows(MD).map(r => r.what), ['Hintergrund', 'Blau: wichtige Aktion, Auswahl']);
});

test('what the workshop can do with an app, an empty app and one without a build', async t => {
  const { w } = make(t);
  const l = await w.look('kiste-app');
  assert.equal(l.preview, true); assert.equal(l.texts.state, 'ok'); assert.equal(l.storage, 'kiste-v1'); assert.deepEqual(l.settings, ['lang', 'theme']);
  assert.deepEqual(l.colors.map(c => [c.name, c.what]), [['ground', 'Hintergrund'], ['ink', null], ['blue', 'Blau: wichtige Aktion, Auswahl']]);
  assert.deepEqual(await w.look('leer-app'), { id: 'leer-app', preview: false, code: false, texts: { state: 'none' }, colors: [], history: [], settings: [] });
  const expo = await w.look('expo-app'); assert.equal(expo.preview, false); assert.equal(expo.code, true);
  await assert.rejects(w.look('../kiste-app'), /gibt es nicht mehr/);
  await assert.rejects(w.look('fehlt-app'), /gibt es nicht mehr/);
});

test('the preview: the page gets the frame script, the bundle the texts of the source, the CSS its colours, nothing outside the build', async t => {
  const { w, put, top } = make(t);
  const page = await w.serve('kiste-app', '/', { lang: 'de', key: 'kiste-v1' });
  assert.match(page.body, /<head><script src="\/__station__\/frame\.js\?lang=de&key=kiste-v1"><\/script>\n<meta/);
  put('code/src/de.ts', DE.replace("'Regal'", "'Mein Regal'"));
  const js = await w.serve('kiste-app', '/assets/main.js');
  assert.match(js.body, /"Shelf":"Mein Regal"/); assert.match(js.type, /javascript/);
  assert.ok((await w.serve('kiste-app', '/assets/app.js')).file.endsWith('app.js'), 'other scripts are served as they are');
  put('code/src/index.css', CSS.replace('--blue: #19a0e3', '--blue: #2266ff'));
  const css = (await w.serve('kiste-app', '/assets/main.css')).body;
  assert.ok(css.indexOf(':root{--ground:#f2f3f5;--ink:#0b0d0f;--blue:#2266ff}') > css.indexOf('.dark{--ground:#08090a}'), 'laid over the build');
  assert.ok(css.indexOf('.dark{--ground:#08090a;--ink:#f4f6f7}') > css.lastIndexOf(':root{'), 'dark comes after light again');
  for (const p of ['/../kiste-app.md', '/..%2Fkiste-app.md', '/%2e%2e/kiste-app.md', '/assets/../../src/de.ts', '/nichts.js']) assert.equal((await w.serve('kiste-app', p)).status, 404, p);
  fs.writeFileSync(path.join(top, 'geheim.txt'), 'nein'); fs.symlinkSync(path.join(top, 'geheim.txt'), path.join(top, 'Central Station', APP, 'code/dist/assets/link.txt'));
  assert.equal((await w.serve('kiste-app', '/assets/link.txt')).status, 404, 'a link out of the build is not followed');
  assert.equal((await w.serve('fehlt-app', '/')).status, 404);
});

test('a seen text leads to its key, with the places in the code; the same words twice are both offered', async t => {
  const { w } = make(t);
  const one = await w.match('kiste-app', [{ value: 'Regal' }]);
  assert.deepEqual(one.found.map(f => [f.key, f.uses.map(u => u.file + ':' + u.line)]), [['Shelf', ['src/shelf.tsx:1', 'src/shelf.tsx:3']]]);
  assert.deepEqual((await w.match('kiste-app', [{ value: 'Zurück' }])).found.map(f => f.key), ['Back', 'Previous']);
  const gap = await w.match('kiste-app', [{ value: '12 Kisten' }]);
  assert.deepEqual(gap.found.map(f => [f.key, f.slots]), [['{n} boxes', ['n']]]);
  assert.deepEqual((await w.match('kiste-app', [{ value: 'Gibt es nicht' }])).found, []);
});

test('a text is written into de.ts and nowhere else, remembered, and taken back to the very byte', async t => {
  const { w, read, at } = make(t), before = read('code/src/de.ts');
  const c = await w.setText({ id: 'kiste-app', key: 'Shelf', from: 'Regal', to: "Kisten 'Regal'" });
  const now = read('code/src/de.ts');
  assert.equal(now, before.replace("'Shelf': 'Regal'", "'Shelf': 'Kisten \\'Regal\\''"));
  assert.equal(texts(now).entries.find(e => e.key === 'Shelf').value, "Kisten 'Regal'");
  assert.equal(fs.readFileSync(at('.werkstatt/original/src__de.ts'), 'utf8'), before, 'the first state is kept beside the code');
  assert.deepEqual((await w.look('kiste-app')).history.map(h => [h.kind, h.key, h.from, h.to]), [['text', 'Shelf', 'Regal', "Kisten 'Regal'"]]);
  assert.equal(fs.readdirSync(at('code/src')).filter(n => n.startsWith('.')).length, 0, 'no file of its own is left beside it');
  // anew, as after a restart
  const again = new Werkstatt(w.station);
  const u = await again.undo({ id: 'kiste-app', change: c.id });
  assert.equal(read('code/src/de.ts'), before); assert.ok(u.undone);
  await assert.rejects(again.undo({ id: 'kiste-app', change: c.id }), /schon zurückgenommen/);
  await assert.rejects(again.undo({ id: 'kiste-app' }), /nichts zurückzunehmen/);
});

test('nothing is overwritten that somebody else has changed in the meantime', async t => {
  const { w, read, put } = make(t);
  await assert.rejects(w.setText({ id: 'kiste-app', key: 'Shelf', from: 'Regalbrett', to: 'X' }), e => e.kind === 'conflict' && /steht jetzt „Regal“/.test(e.message));
  const c = await w.setText({ id: 'kiste-app', key: 'Shelf', from: 'Regal', to: 'Brett' });
  put('code/src/de.ts', read('code/src/de.ts').replace("'Brett'", "'Von Codex'"));
  await assert.rejects(w.undo({ id: 'kiste-app', change: c.id }), e => e.kind === 'conflict');
  assert.match(read('code/src/de.ts'), /'Shelf': 'Von Codex'/, 'their change stays');
  await assert.rejects(w.setText({ id: 'kiste-app', key: '{n} boxes', from: '{n} Kisten', to: 'Kisten' }), /\{n\} füllt die App selbst/);
  await assert.rejects(w.setText({ id: 'kiste-app', key: 'Back', from: 'Zurück', to: '  ' }), /leerer Text/);
  await assert.rejects(w.setText({ id: '../kiste-app', key: 'Back', from: 'Zurück', to: 'x' }), /gibt es nicht mehr/);
});

test('two changes at the same moment: one after the other, both arrive', async t => {
  const { w, read } = make(t);
  await Promise.all([w.setText({ id: 'kiste-app', key: 'Shelf', from: 'Regal', to: 'Eins' }), w.setText({ id: 'kiste-app', key: 'Back', from: 'Zurück', to: 'Zwei' })]);
  const v = Object.fromEntries(texts(read('code/src/de.ts')).entries.map(e => [e.key, e.value]));
  assert.equal(v.Shelf, 'Eins'); assert.equal(v.Back, 'Zwei'); assert.equal(v.Previous, 'Zurück');
  assert.equal((await w.look('kiste-app')).history.length, 2);
});

test('a colour changes the CSS and the table in the description, and both go back', async t => {
  const { w, read } = make(t), css = read('code/src/index.css'), md = read('kiste-app.md');
  const c = await w.setColor({ id: 'kiste-app', name: 'ground', mode: 'dark', to: '#101214' });
  assert.equal(read('code/src/index.css'), css.replace('--ground: #08090a', '--ground: #101214'));
  assert.equal(read('kiste-app.md'), md.replace('| `#f2f3f5` | `#08090a` |', '| `#f2f3f5` | `#101214` |'));
  assert.equal(c.what, 'Hintergrund');
  const ink = await w.setColor({ id: 'kiste-app', name: 'ink', mode: 'light', to: '#222222' });
  assert.equal(ink.edits.length, 1, 'a colour without a row in the description only changes the CSS');
  await assert.rejects(w.setColor({ id: 'kiste-app', name: 'blue', mode: 'dark', to: '#000000' }), /steht nicht mehr/);
  await assert.rejects(w.setColor({ id: 'kiste-app', name: 'ink', mode: 'light', to: 'red' }), /keine Farbe/);
  await w.undo({ id: 'kiste-app' }); await w.undo({ id: 'kiste-app' });
  assert.equal(read('code/src/index.css'), css); assert.equal(read('kiste-app.md'), md);
});

test('the code view shows the line of the text or the colour', async t => {
  const { w } = make(t);
  const s = await w.source('kiste-app', { key: 'Shelf' });
  assert.equal(s.file, 'src/de.ts'); assert.equal(s.at, 4); assert.ok(s.lines.some(l => l.n === 4 && l.text.includes("'Shelf': 'Regal'")));
  const c = await w.source('kiste-app', { color: 'ink', dark: true });
  assert.equal(c.file, 'src/index.css'); assert.equal(c.at, 8);
});

test('an order from the workshop says where it points to', async t => {
  const { s, root } = make(t);
  const { file } = await s.writeOrder({ kind: 'app', id: 'kiste-app', name: 'Größer', goal: '', where: 'Bildschirm: Regal\nAusgewählt: Knopf „Regal“' });
  assert.equal(fs.readFileSync(path.join(root, APP, 'orders', file), 'utf8'), '# Auftrag: Größer\n\nStatus: 1 Planen\n\n## Ziel\nGrößer\n\n## Stelle in der App\nBildschirm: Regal\nAusgewählt: Knopf „Regal“\n');
});

test('colours with the same values share one row, it belongs to the first; a colour without dark carries the dark column along', async t => {
  const md = MD + '| Text | `#0b0d0f` | `#f4f6f7` |\n', css = CSS.replace('--ink: #0b0d0f;', '--ink: #0b0d0f; --primary: #0b0d0f;').replace('--ink: #f4f6f7;', '--ink: #f4f6f7; --primary: #f4f6f7;');
  const { w, read } = make(t, { [APP + 'kiste-app.md']: md, [APP + 'code/src/index.css']: css });
  assert.deepEqual((await w.look('kiste-app')).colors.filter(c => ['ink', 'primary'].includes(c.name)).map(c => [c.name, c.what]), [['ink', 'Text'], ['primary', null]]);
  const p = await w.setColor({ id: 'kiste-app', name: 'primary', mode: 'light', to: '#333333' });
  assert.equal(p.edits.length, 1); assert.equal(read('kiste-app.md'), md, 'the row of ink stays as it is');
  const b = await w.setColor({ id: 'kiste-app', name: 'blue', mode: 'light', to: '#2266ff' });
  assert.equal(read('kiste-app.md'), md.replace('| `#19a0e3` | `#19a0e3` |', '| `#2266ff` | `#2266ff` |'));
  await w.undo({ id: 'kiste-app', change: b.id });
  assert.equal(read('kiste-app.md'), md);
});

test('the colour visible when the picker opened must still match', async t => {
  const { w, read } = make(t), css = read('code/src/index.css');
  await assert.rejects(w.setColor({ id: 'kiste-app', name: 'ground', mode: 'light', from: '#aaaabb', to: '#112233' }), e => e.kind === 'conflict');
  assert.equal(read('code/src/index.css'), css);
});

test('undo preserves literal spelling, short hex values and spaces in the project', async t => {
  const { w, read, put } = make(t), id = 'kiste-app';
  const css = read('code/src/index.css').replace('#f2f3f5;', '#AbC  ;');
  const de = read('code/src/de.ts').replace("'Regal'", '"Regal"');
  const md = read('kiste-app.md').replace('#f2f3f5', '#ABC');
  put('code/src/index.css', css); put('code/src/de.ts', de); put('kiste-app.md', md);
  await w.setColor({ id, name: 'ground', mode: 'light', from: '#abc', to: '#123456' });
  assert.equal(read('code/src/index.css'), css.replace('#AbC', '#123456'));
  await w.setText({ id, key: 'Shelf', from: 'Regal', to: 'Brett' });
  await w.undo({ id }); await w.undo({ id });
  assert.equal(read('code/src/de.ts'), de); assert.equal(read('code/src/index.css'), css); assert.equal(read('kiste-app.md'), md);
});

test('description and history failures undo only the files of the current attempt', async t => {
  const { w, read, at } = make(t), css = read('code/src/index.css'), md = read('kiste-app.md');
  const paint = () => w.setColor({ id: 'kiste-app', name: 'ground', mode: 'dark', from: '#08090a', to: '#102234' });
  const io = fs.promises;
  w.io = { ...io, rename: (a, b) => b === at('kiste-app.md') ? Promise.reject(new Error('busy')) : io.rename(a, b) };
  await assert.rejects(paint());
  assert.equal(read('code/src/index.css'), css); assert.equal(read('kiste-app.md'), md);
  w.io = { ...io, link: async () => { throw new Error('full'); } };
  await assert.rejects(paint());
  assert.equal(read('code/src/index.css'), css); assert.equal(read('kiste-app.md'), md);
  w.io = io; await paint();
  const after = read('code/src/index.css'), desc = read('kiste-app.md');
  w.io = { ...io, rename: (a, b) => b === at('.werkstatt/verlauf.json') ? Promise.reject(new Error('busy')) : io.rename(a, b) };
  await assert.rejects(w.undo({ id: 'kiste-app' }));
  assert.equal(read('code/src/index.css'), after); assert.equal(read('kiste-app.md'), desc);
  w.io = io; await w.undo({ id: 'kiste-app' });
  assert.equal(read('code/src/index.css'), css); assert.equal(read('kiste-app.md'), md);
});

test('unreadable history and linked backup directories stop the write', async t => {
  const { w, read, put, at, top } = make(t), before = read('code/src/de.ts');
  const edit = () => w.setText({ id: 'kiste-app', key: 'Shelf', from: 'Regal', to: 'Brett' });
  fs.mkdirSync(at('.werkstatt')); put('.werkstatt/verlauf.json', '{');
  await assert.rejects(edit(), /Verlauf/);
  assert.equal(read('.werkstatt/verlauf.json'), '{');
  fs.symlinkSync(top, at('.werkstatt/original'));
  await assert.rejects(edit(), /Verknüpfung/);
  assert.equal(read('code/src/de.ts'), before);
});
