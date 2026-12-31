// The workshop of an app: its real build in the device, its texts and colours changed where they are seen, written into its source,
// and taken back again. No Electron in here, so that it can be tested with node --test.
//
// What is read and written, for an app shaped like the Vinyl App (Vite build in code/dist):
//   code/dist/…          only ever read. When it is served, the bundled table of German texts is replaced by the one in code/src/de.ts
//                        and the hex colours of code/src/index.css are laid over its CSS, so the device always shows the source as it is now
//   code/src/de.ts       the German texts, one value per key
//   code/src/index.css   the colours, :root for light and .dark for dark
//   <id>.md              its table of colours keeps the same values as the CSS
//   .werkstatt/          the history of changes and the first state of every file before the workshop touched it
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const BIG = 16 * 1024 * 1024, SRC = 2 * 1024 * 1024, KEEP = 200;
const within = (p, dir) => p === dir || p.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
const fail = (message, kind) => Object.assign(new Error(message), { kind });

/* ---------- reading literals ---------- */

// A string literal at i ('…', "…" or `…` without ${}), as [value, index after it], or null
function literal(s, i) {
  const q = s[i]; if (q !== "'" && q !== '"' && q !== '`') return null;
  let out = '';
  for (let k = i + 1; k < s.length; k++) {
    const c = s[k];
    if (c === q) return [out, k + 1];
    if (c === '\n' && q !== '`') return null;
    if (q === '`' && c === '$' && s[k + 1] === '{') return null;
    if (c !== '\\') { out += c; continue; }
    const n = s[++k];
    if (n === undefined) return null;
    if (n === 'n') out += '\n'; else if (n === 't') out += '\t'; else if (n === 'r') out += '\r'; else if (n === '0' && !/[0-9]/.test(s[k + 1] || '')) out += '\0';
    else if (n === 'u') {
      const m = s[k + 1] === '{' ? /^\{([0-9a-fA-F]{1,6})\}/.exec(s.slice(k + 1)) : /^([0-9a-fA-F]{4})/.exec(s.slice(k + 1));
      if (!m) return null; out += String.fromCodePoint(parseInt(m[1], 16)); k += m[0].length;
    } else if (n === 'x') { const m = /^[0-9a-fA-F]{2}/.exec(s.slice(k + 1)); if (!m) return null; out += String.fromCharCode(parseInt(m[0], 16)); k += 2; }
    else if (n === '\r' || n === '\n') { if (n === '\r' && s[k + 1] === '\n') k++; }
    else if (/[1-9]/.test(n)) return null;
    else out += n;
  }
  return null;
}
// Spaces and comments
function skip(s, i) {
  for (;;) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (s.startsWith('//', i)) { const e = s.indexOf('\n', i); i = e < 0 ? s.length : e + 1; continue; }
    if (s.startsWith('/*', i)) { const e = s.indexOf('*/', i + 2); if (e < 0) return s.length; i = e + 2; continue; }
    return i;
  }
}
// An object literal of strings that starts with { at i: its entries with the place of every value, and the index after }. null if it is anything else
function table(s, i) {
  if (s[i] !== '{') return null;
  const entries = []; let k = i + 1;
  for (;;) {
    k = skip(s, k);
    if (s[k] === '}') return { entries, start: i, end: k + 1 };
    let key;
    const ident = /^[A-Za-z_$][\w$]*/.exec(s.slice(k, k + 200));
    if (ident) { key = ident[0]; k += key.length; } else { const l = literal(s, k); if (!l) return null; [key, k] = l; }
    k = skip(s, k); if (s[k] !== ':') return null; k = skip(s, k + 1);
    const at = k, v = literal(s, k); if (!v) return null; k = v[1];
    entries.push({ key, value: v[0], at: [at, k] });
    k = skip(s, k); if (s[k] === ',') k++; else if (s[k] !== '}') return null;
  }
}
// The table of texts in src/de.ts: the object after the first "export const"
function texts(src) {
  const m = /export\s+const\s+[A-Za-z_$][\w$]*\s*(?::[^=]{0,80})?=\s*/.exec(src); if (!m) return null;
  const t = table(src, m.index + m[0].length); if (!t || !t.entries.length) return null;
  const keys = new Set(t.entries.map(e => e.key)); if (keys.size !== t.entries.length) return null; // a key twice: which one counts is the bundler's business, not ours
  return t;
}
// A value as it is written in de.ts
const LS = new RegExp(String.fromCharCode(0x2028), 'g'), PS = new RegExp(String.fromCharCode(0x2029), 'g');
const quote = v => "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(LS, '\\u2028').replace(PS, '\\u2029') + "'";
const slots = v => [...String(v).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

// Where in the bundle the same table lies: an object literal that begins with the first key and holds the same keys
function bundled(js, t) {
  const first = t.entries[0].key, want = new Set(t.entries.map(e => e.key));
  const heads = [first, JSON.stringify(first), "'" + first + "'", '`' + first + '`'].map(h => '{' + h + ':');
  for (const head of heads) {
    for (let i = js.indexOf(head); i >= 0; i = js.indexOf(head, i + 1)) {
      const b = table(js, i); if (!b || b.entries.length < want.size / 2) continue;
      const have = new Set(b.entries.map(e => e.key)); let same = 0; for (const k of have) if (want.has(k)) same++;
      if (same >= Math.max(1, have.size * .9)) return { ...b, have, stale: same !== have.size || have.size !== want.size };
    }
  }
  return null;
}
// The bundle with the texts of the source. Keys the build does not know yet stay out, keys only the build knows keep their value
function patchTexts(js, t, b) {
  const now = Object.fromEntries(t.entries.map(e => [e.key, e.value])), out = {};
  for (const e of b.entries) out[e.key] = Object.hasOwn(now, e.key) ? now[e.key] : e.value;
  return js.slice(0, b.start) + JSON.stringify(out) + js.slice(b.end);
}

/* ---------- colours ---------- */

// The first top-level block of a selector, as [start of its body, end of its body]
function block(css, selector) {
  const re = new RegExp('(^|[}\\s])' + selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{', 'g');
  for (let m; (m = re.exec(css));) {
    const open = m.index + m[0].length; let depth = 0;
    // only one that does not stand inside another block
    for (let k = 0; k < m.index + m[1].length; k++) { if (css[k] === '{') depth++; else if (css[k] === '}') depth--; }
    if (depth !== 0) continue;
    const close = css.indexOf('}', open); if (close < 0) return null;
    return [open, close];
  }
  return null;
}
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
// The colours written as hex in :root and .dark, with their places
function colors(css) {
  const out = new Map();
  for (const [mode, sel] of [['light', ':root'], ['dark', '.dark']]) {
    const b = block(css, sel); if (!b) continue;
    const body = css.slice(b[0], b[1]);
    for (const m of body.replace(/\/\*[\s\S]*?\*\//g, c => ' '.repeat(c.length)).matchAll(/(^|[;\s{])--([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*(?=;|$)/g)) {
      if (!HEX.test(m[3])) continue;
      const name = m[2], at = b[0] + m.index + m[0].indexOf('#');
      if (!out.has(name)) out.set(name, { name });
      out.get(name)[mode] = { value: m[3].toLowerCase(), at: [at, at + m[3].length] };
    }
  }
  return [...out.values()].filter(c => c.light);
}
// The row of the description that names a colour. Two colours with the same values (text and main button, say) share a row,
// it belongs to the first of them, so that changing the second never rewrites the first one's line
function rowOf(list, name, rows) {
  const claimed = new Set();
  for (const c of list) {
    const r = rows.find(r => !claimed.has(r) && r.light === c.light.value && (!r.dark || (c.dark ? r.dark === c.dark.value : r.dark === c.light.value)));
    if (r) claimed.add(r);
    if (c.name === name) return r || null;
  }
  return null;
}
// Laid over the built CSS, in the same order as the source, so that .dark still wins where it says something
const layer = list => {
  const part = mode => list.filter(c => c[mode]).map(c => `--${c.name}:${c[mode].value}`).join(';');
  return `\n/* Central Station: colours of src/index.css */\n:root{${part('light')}}\n.dark{${part('dark')}}\n`;
};
// The rows of the colour table in <id>.md: | what | `#light` | `#dark` |
function paletteRows(md) {
  const rows = [];
  for (const m of String(md || '').matchAll(/^\|([^|\n]+)\|\s*`(#[0-9a-fA-F]{3,8})`\s*\|\s*(?:`(#[0-9a-fA-F]{3,8})`)?[^\n]*$/gm)) rows.push({ what: m[1].replace(/\(.*?\)/g, '').replace(/`/g, '').replace(/\s+/g, ' ').replace(/\s+([,.:])/g, '$1').trim(), light: m[2].toLowerCase(), dark: m[3]?.toLowerCase() || null, line: m[0] });
  return rows;
}

/* ---------- the workshop ---------- */

class Werkstatt {
  // station: the Station of main/station.js, it knows which apps there are. now: the clock, replaced in tests
  constructor(station, { io = fs.promises, now = () => new Date() } = {}) { Object.assign(this, { station, io, now, queues: new Map(), cache: new Map() }); }

  /* ----- where things are ----- */

  // The folder of an app, only one the station has found. The page only ever sends ids
  async app(id) {
    const dir = typeof id === 'string' && await this.station.where('app', id);
    if (!dir) throw fail('Diese App gibt es nicht mehr im Ordner der Central Station.');
    const root = await this.io.realpath(this.station.env);
    if (dir !== path.join(root, 'app-creation-central', 'projects', id)) throw fail('Der Projektordner ist verknüpft. Öffne das Original.');
    for (const rel of ['code', '.werkstatt', '.werkstatt/original']) {
      const s = await this.io.lstat(path.join(dir, rel)).catch(e => { if (e.code !== 'ENOENT') throw e; });
      if (s && !s.isDirectory()) throw fail('Der Projektordner enthält eine Verknüpfung oder eine unerwartete Datei.');
    }
    return dir;
  }
  // A file inside the code of an app, really there and really inside, else null
  async file(dir, rel, { big = false } = {}) {
    const p = path.join(dir, rel);
    try {
      const real = await this.io.realpath(p), base = await this.io.realpath(dir);
      if (real !== p || !within(real, base)) return null;
      const s = await this.io.stat(real); if (!s.isFile() || s.nlink !== 1 || s.size > (big ? BIG : SRC)) return null;
      return { path: real, size: s.size, mtime: s.mtimeMs, ino: s.ino };
    } catch { return null; }
  }
  async read(f) { return f ? this.io.readFile(f.path, 'utf8') : null; }

  /* ----- what the workshop can do with this app ----- */

  async look(id) {
    const dir = await this.app(id), code = path.join(dir, 'code');
    const [index, de, css, store, md, history] = await Promise.all([
      this.file(code, 'dist/index.html'), this.file(code, 'src/de.ts'), this.file(code, 'src/index.css'), this.file(code, 'src/store.ts'), this.file(dir, id + '.md'), this.history(dir)]);
    const hasCode = (await this.station.names(code)).length > 0;
    const out = { id, preview: !!index, code: hasCode, texts: { state: 'none' }, colors: [], history: history.changes.slice(-KEEP).reverse(), settings: [] };
    if (!index) return out;
    // what the app remembers and the preview may set: its language and its look
    const s = await this.read(store), key = s && /\bKEY\s*=\s*['"]([\w.:-]{1,60})['"]/.exec(s)?.[1];
    if (key && /\blang\s*:\s*'en'\s*\|\s*'de'/.test(s)) out.settings.push('lang');
    if (key && /\btheme\s*:\s*'system'\s*\|\s*'light'\s*\|\s*'dark'/.test(s)) out.settings.push('theme');
    if (key) out.storage = key;
    if (de) {
      const t = texts(await this.read(de)), b = t && await this.bundle(code, t);
      out.texts = !t ? { state: 'unreadable' } : !b ? { state: 'unbuilt' } : { state: b.stale ? 'stale' : 'ok', count: t.entries.length };
    }
    if (css) {
      const list = colors(await this.read(css)), rows = paletteRows(await this.read(md));
      out.colors = list.map(c => ({ name: c.name, light: c.light.value, dark: c.dark?.value || null, what: rowOf(list, c.name, rows)?.what || null }));
    }
    return out;
  }

  // The script of the build that holds the table of texts. Remembered as long as neither the build nor the source changes
  async bundle(code, t) {
    const index = await this.file(code, 'dist/index.html'); if (!index) return null;
    const html = await this.read(index), srcs = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/g)].map(m => m[1]);
    const seen = new Set(), queue = srcs.map(s => path.posix.normalize(s.replace(/^\.?\//, ''))).filter(s => !s.startsWith('..') && !/^[a-z]+:/i.test(s));
    // the entry and what it imports, at most a few, the table is near the start
    while (queue.length && seen.size < 12) {
      const rel = queue.shift(); if (seen.has(rel)) continue; seen.add(rel);
      const f = await this.file(code, path.join('dist', rel), { big: true }); if (!f) continue;
      const key = f.path + ':' + f.size + ':' + f.mtime, hit = this.cache.get(key);
      const js = hit?.js ?? await this.read(f);
      const b = bundled(js, t);
      if (b) { this.cache.set(key, { js }); return { ...b, file: f, rel }; }
      // every relative script it names: static and dynamic imports, also the list of chunks Vite keeps for preloading
      for (const m of js.matchAll(/["'`](\.{1,2}\/[\w./-]+\.m?js)["'`]/g)) { const next = path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1])); if (!next.startsWith('..')) queue.push(next); }
    }
    return null;
  }

  /* ----- the preview ----- */

  // An answer for zentrale://<id>.vorschau/<pathname>: { status, type, body } or { file }. frame: the script the station puts into the page
  async serve(id, pathname, frame) {
    let dir; try { dir = await this.app(id); } catch { return { status: 404 }; }
    const code = path.join(dir, 'code');
    let rel; try { rel = decodeURIComponent(pathname); } catch { return { status: 400 }; }
    rel = path.posix.normalize(rel === '/' || rel === '' ? '/index.html' : rel).replace(/^\/+/, '');
    if (rel.startsWith('..')) return { status: 404 };
    const f = await this.file(code, path.join('dist', rel), { big: true }); if (!f) return { status: 404 };
    const dist = await this.io.realpath(path.join(code, 'dist')).catch(() => null); if (!dist || !within(f.path, dist)) return { status: 404 };
    const ext = path.extname(rel).toLowerCase();
    if (rel === 'index.html') {
      const html = await this.read(f), tag = `<script src="/__station__/frame.js?${new URLSearchParams(frame || {})}"></script>`;
      return { type: 'text/html; charset=utf-8', body: /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + tag) : tag + html };
    }
    if (ext === '.js' || ext === '.mjs') {
      const de = await this.file(code, 'src/de.ts'), t = de && texts(await this.read(de)), b = t && await this.bundle(code, t);
      if (b && b.file.path === f.path) return { type: 'text/javascript; charset=utf-8', body: patchTexts(this.cache.get(f.path + ':' + f.size + ':' + f.mtime)?.js ?? await this.read(f), t, b) };
      return { file: f.path, type: 'text/javascript; charset=utf-8' };
    }
    if (ext === '.css') {
      const css = await this.file(code, 'src/index.css'), body = await this.read(f), list = css ? colors(await this.read(css)) : [];
      return { type: 'text/css; charset=utf-8', body: list.length && /:root/.test(body) ? body + layer(list) : body };
    }
    return { file: f.path };
  }

  /* ----- which text in the source is the one that is seen ----- */

  // seen: the texts of the chosen element ({ value }). Answers the keys whose German text it is, with where the code uses them
  async match(id, seen) {
    const dir = await this.app(id), code = path.join(dir, 'code'), de = await this.file(code, 'src/de.ts');
    const t = de && texts(await this.read(de)); if (!t) return { state: 'none', found: [] };
    const b = await this.bundle(code, t), shown = list => list.filter(e => !b || b.have.has(e.key));
    const words = [...new Set((Array.isArray(seen) ? seen : []).map(x => String(x?.value ?? '').replace(/\s+/g, ' ').trim()).filter(v => v && v.length <= 600))].slice(0, 6);
    const found = [];
    for (const w of words) {
      // the same words exactly, else a text with gaps the app fills ({n}, {u} …)
      let hits = shown(t.entries.filter(e => e.value === w));
      if (!hits.length) hits = shown(t.entries.filter(e => /\{\w+\}/.test(e.value) && new RegExp('^' + e.value.split(/\{\w+\}/).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+?') + '$', 's').test(w)));
      for (const e of hits) if (!found.some(x => x.key === e.key)) found.push({ key: e.key, value: e.value, seen: w, slots: slots(e.value) });
    }
    const uses = await this.uses(code, found.map(f => f.key));
    return { state: b ? (b.stale ? 'stale' : 'ok') : 'unbuilt', found: found.slice(0, 8).map(f => ({ ...f, uses: uses.get(f.key) || [] })) };
  }
  // Where the code says t('key'): file and line, a few per key
  async uses(code, keys) {
    const out = new Map(keys.map(k => [k, []])); if (!keys.length) return out;
    const src = path.join(code, 'src'), files = (await this.station.names(src)).filter(n => /\.(tsx?|jsx?)$/.test(n) && n !== 'de.ts');
    for (const n of files) {
      const f = await this.file(code, path.join('src', n)); if (!f) continue;
      const lines = (await this.read(f)).split('\n');
      for (const k of keys) {
        const needles = [quote(k), JSON.stringify(k)].map(q => 't(' + q);
        lines.forEach((l, i) => { if (out.get(k).length < 12 && needles.some(x => l.includes(x))) out.get(k).push({ file: 'src/' + n, line: i + 1 }); });
      }
    }
    return out;
  }

  // A few lines of a file around what was chosen, for the code view. what: { key } in de.ts or { color } in index.css
  async source(id, what) {
    const dir = await this.app(id), code = path.join(dir, 'code');
    const rel = what?.color ? 'src/index.css' : 'src/de.ts', f = await this.file(code, rel); if (!f) return null;
    const text = await this.read(f), lines = text.split('\n');
    let at = -1;
    if (what?.key != null) { const t = texts(text), e = t?.entries.find(x => x.key === what.key); if (e) at = text.slice(0, e.at[0]).split('\n').length - 1; }
    else if (what?.color) { const c = colors(text).find(x => x.name === what.color); const p = c && (what.dark ? c.dark : c.light); if (p) at = text.slice(0, p.at[0]).split('\n').length - 1; }
    if (at < 0) return { file: rel, lines: [], at: null };
    const from = Math.max(0, at - 3), to = Math.min(lines.length, at + 4);
    // a long line is cut around the place, so that the view stays a few lines and not a wall
    const cut = (l, k) => { if (l.length <= 160) return l; if (k !== at) return l.slice(0, 157) + '…'; const needle = what.key != null ? quote(what.key) : '--' + what.color; const p = Math.max(0, l.indexOf(needle) - 40); return (p ? '…' : '') + l.slice(p, p + 150) + (p + 150 < l.length ? '…' : ''); };
    return { file: rel, at: at + 1, lines: lines.slice(from, to).map((l, k) => ({ n: from + k + 1, text: cut(l, from + k) })) };
  }

  /* ----- changes, one after the other per app ----- */

  serial(id, f) { const run = (this.queues.get(id) || Promise.resolve()).then(f); this.queues.set(id, run.catch(() => {})); return run; }

  async setText(x) {
    const id = x?.id, key = x?.key, from = x?.from, to = String(x?.to ?? '').replace(/\r\n?/g, '\n');
    if (typeof key !== 'string' || typeof from !== 'string') throw fail('Wähle zuerst einen Text aus.');
    if (!to.trim()) throw fail('Ein leerer Text würde in der App fehlen. Schreib etwas hinein.');
    if (to.length > 600) throw fail('Der Text ist zu lang. Höchstens 600 Zeichen.');
    if (slots(to).join() !== slots(from).join()) throw fail(slots(from).length ? `${slots(from).map(s => `{${s}}`).join(' und ')} füllt die App selbst. Lass ${slots(from).length === 1 ? 'die Lücke' : 'die Lücken'} genau so stehen.` : 'Geschweifte Klammern füllt die App selbst. Lass sie hier weg.');
    if (to === from) throw fail('Der Text ist schon so.');
    return this.serial(id, async () => {
      const dir = await this.app(id), code = path.join(dir, 'code');
      const edit = { file: 'src/de.ts', key, from, to };
      return this.record(dir, code, { kind: 'text', key, from, to, edits: [edit] });
    });
  }

  // name: the variable without --, mode: light or dark, to: #rrggbb
  async setColor(x) {
    const id = x?.id, name = x?.name, dark = x?.mode === 'dark', to = String(x?.to ?? '').toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(to)) throw fail('Das ist keine Farbe, die die App lesen kann.');
    return this.serial(id, async () => {
      const dir = await this.app(id), code = path.join(dir, 'code'), css = await this.file(code, 'src/index.css');
      const list = css ? colors(await this.read(css)) : [], c = list.find(v => v.name === name), was = c?.[dark ? 'dark' : 'light'];
      if (!was) throw fail('Diese Farbe steht nicht mehr in src/index.css.', 'conflict');
      if (x.from != null && x.from !== was.value) throw fail('Diese Farbe wurde inzwischen geändert. Lade die Vorschau neu.', 'conflict');
      if (was.value === to) throw fail('Die Farbe ist schon so.');
      const edits = [{ file: 'src/index.css', color: name, mode: dark ? 'dark' : 'light', from: was.value, to }];
      // the table of colours in the description says the same as the code. A row only of this colour, in this column
      const md = await this.file(dir, id + '.md'), rows = md ? paletteRows(await this.read(md)) : [];
      const row = rowOf(list, name, rows);
      if (row && (dark ? row.dark : row.light) === was.value) edits.push({ file: id + '.md', row: row.what, mode: edits[0].mode, from: was.value, to });
      // without a dark value of its own the colour is the same in dark, so the dark column says the same
      if (row && !dark && !c.dark && row.dark === was.value) edits.push({ file: id + '.md', row: row.what, mode: 'dark', from: was.value, to });
      return this.record(dir, code, { kind: 'color', name, mode: edits[0].mode, from: was.value, to, what: row?.what || null, edits });
    });
  }

  // The last change, or the one asked for, back to what it was. Only while what it made is still there
  async undo(x) {
    return this.serial(x?.id, async () => {
      const dir = await this.app(x?.id), code = path.join(dir, 'code'), h = await this.history(dir);
      const c = x?.change ? h.changes.find(v => v.id === x.change) : h.changes.findLast(v => !v.undone);
      if (!c) throw fail('Es gibt nichts zurückzunehmen.');
      if (c.undone) throw fail('Diese Änderung ist schon zurückgenommen.');
      c.undone = this.now().toISOString();
      await this.apply(dir, code, c.edits, true, h);
      return c;
    });
  }

  // Every edit is checked against the file before anything is written. One that no longer fits stops all of them
  async apply(dir, code, edits, back, history) {
    const plan = [];
    for (const e of edits) {
      const expected = e.key != null ? 'src/de.ts' : e.color ? 'src/index.css' : e.row != null ? path.basename(dir) + '.md' : null;
      if (!expected || e.file !== expected || typeof e.from !== 'string' || typeof e.to !== 'string' ||
          (e.key == null && ![e.from, e.to].every(v => HEX.test(v)))) throw fail('Der Verlauf passt nicht mehr zum Projekt.');
      const [from, to] = back ? [e.to, e.from] : [e.from, e.to], md = !e.file.startsWith('src/');
      const f = md ? await this.file(dir, e.file) : await this.file(code, e.file);
      if (!f) throw fail(`${e.file} fehlt oder liegt nicht mehr im Projekt.`, 'conflict');
      const text = await this.read(f); let next = null;
      if (e.key != null) {
        const t = texts(text), v = t?.entries.find(x => x.key === e.key);
        if (!v) throw fail(`Der Text „${e.key}“ steht nicht mehr in ${e.file}.`, 'conflict');
        if (v.value !== from) throw fail(`Dieser Text wurde inzwischen geändert. In ${e.file} steht jetzt „${v.value}“.`, 'conflict');
        if (!back) e.raw = text.slice(...v.at);
        const saved = back && typeof e.raw === 'string' && literal(e.raw, 0);
        const value = saved && saved[1] === e.raw.length && saved[0] === to ? e.raw : quote(to);
        next = text.slice(0, v.at[0]) + value + text.slice(v.at[1]);
        if (texts(next)?.entries.find(x => x.key === e.key)?.value !== to) throw fail('Der Text ließ sich nicht sicher schreiben.');
      } else if (e.color) {
        const c = colors(text).find(x => x.name === e.color), p = c?.[e.mode];
        if (!p || p.value !== from.toLowerCase()) throw fail(`Diese Farbe wurde inzwischen geändert. In ${e.file} steht jetzt ${p?.value || 'nichts mehr'}.`, 'conflict');
        if (!back) e.raw = text.slice(...p.at);
        const value = back && typeof e.raw === 'string' && e.raw.toLowerCase() === to ? e.raw : to;
        next = text.slice(0, p.at[0]) + value + text.slice(p.at[1]);
      } else if (e.row != null) {
        const base = plan.findLast(x => x.rel === e.file)?.next ?? text;
        const r = paletteRows(base).find(x => x.what === e.row && x[e.mode] === from.toLowerCase());
        if (!r) continue; // somebody has written the description anew, it is not ours to force
        const cells = r.line.split('|'), k = e.mode === 'light' ? 2 : 3;
        cells[k] = cells[k].replace(new RegExp('`' + from + '`', 'i'), hit => {
          if (!back) e.raw = hit.slice(1, -1);
          const value = back && typeof e.raw === 'string' && e.raw.toLowerCase() === to ? e.raw : to;
          return '`' + value + '`';
        });
        next = base.replace(r.line, () => cells.join('|'));
        const same = plan.find(x => x.rel === e.file); if (same) { same.next = next; continue; }
      }
      plan.push({ f, text, next, rel: e.file });
    }
    for (const p of plan) await this.original(dir, p);
    const written = [];
    try {
      for (const p of plan) {
        await this.swap(p.f, p.text, p.next);
        written.push(p);
      }
      await this.save(dir, history);
    } catch (error) {
      // Saving the description or the history can fail after a source file was replaced.
      // Roll back our own bytes only, leaving later edits by somebody else alone.
      let conflict = false;
      for (const p of written.reverse()) {
        try {
          const current = await this.file(dir, path.relative(dir, p.f.path));
          if (!current) throw error;
          await this.swap(current, p.next, p.text);
        } catch { conflict = true; }
      }
      if (conflict) throw fail('Ein Teil der Änderung blieb bestehen. Prüfe den Code und die Sicherung im Projekt.', 'conflict');
      throw error;
    }
  }

  // A file of its own beside it, then renamed over it, only while it is still exactly what was read
  async swap(f, was, next) {
    const tmp = path.join(path.dirname(f.path), '.' + path.basename(f.path) + '.' + crypto.randomUUID() + '.werkstatt'); let made = false;
    try {
      const s = await this.io.lstat(f.path);
      if (!s.isFile() || s.ino !== f.ino) throw fail('Die Datei wurde gerade ersetzt. Versuch es noch einmal.', 'conflict');
      await this.io.writeFile(tmp, next, { flag: 'wx', mode: s.mode & 0o777 }); made = true;
      const again = await this.io.lstat(f.path);
      if (again.ino !== f.ino || await this.io.readFile(f.path, 'utf8') !== was) throw fail('Die Datei wurde gerade woanders geändert. Nichts wurde überschrieben.', 'conflict');
      await this.io.rename(tmp, f.path); made = false;
    } catch (e) { if (e.kind) throw e; throw fail('Die Datei ließ sich nicht schreiben. Prüfe, ob der Ordner beschreibbar ist.'); }
    finally { if (made) await this.io.unlink(tmp).catch(() => {}); }
  }

  /* ----- what the workshop remembers, in the project beside code/ ----- */

  async room(dir) {
    const r = path.join(dir, '.werkstatt');
    await this.io.mkdir(r).catch(e => { if (e.code !== 'EEXIST') throw fail('Der Verlauf ließ sich nicht anlegen.'); });
    const s = await this.io.lstat(r); if (!s.isDirectory()) throw fail('Der Verlauf ließ sich nicht anlegen.');
    return r;
  }
  // The first state of a file, before the workshop ever wrote it. Never overwritten
  async original(dir, p) {
    const r = await this.room(dir), name = p.rel.replace(/[\\/]/g, '__');
    await this.io.mkdir(path.join(r, 'original')).catch(() => {});
    await this.io.writeFile(path.join(r, 'original', name), p.text, { flag: 'wx' }).catch(e => { if (e.code !== 'EEXIST') throw fail('Das Original ließ sich nicht sichern. Es wurde nichts geändert.'); });
  }
  async history(dir) {
    const file = path.join(dir, '.werkstatt', 'verlauf.json');
    try {
      const s = await this.io.lstat(file);
      if (s.isFile() && s.nlink === 1 && s.size <= BIG) {
        const raw = await this.io.readFile(file, 'utf8'), h = JSON.parse(raw);
        if (h.v === 1 && Array.isArray(h.changes)) {
          Object.defineProperty(h, 'previous', { value: { raw, ino: s.ino } });
          return h;
        }
      }
    } catch (e) { if (e.code === 'ENOENT') return { v: 1, changes: [] }; }
    throw fail('Der Verlauf ist nicht lesbar. Die Dateien bleiben unverändert.');
  }
  async save(dir, h) {
    const r = await this.room(dir), file = path.join(r, 'verlauf.json'), tmp = file + '.' + crypto.randomUUID() + '.neu';
    h.changes = h.changes.slice(-KEEP);
    const text = JSON.stringify(h, null, 1) + '\n';
    if (h.previous) return this.swap({ path: file, ino: h.previous.ino }, h.previous.raw, text);
    await this.io.writeFile(tmp, text, { flag: 'wx', mode: 0o600 });
    try { await this.io.link(tmp, file); }
    catch { throw fail('Der Verlauf ließ sich nicht anlegen. Die Änderung wurde zurückgenommen.'); }
    finally { await this.io.unlink(tmp).catch(() => {}); }
  }
  async record(dir, code, c) {
    const h = await this.history(dir), change = { id: crypto.randomUUID(), at: this.now().toISOString(), ...c };
    h.changes.push(change); await this.apply(dir, code, c.edits, false, h); return change;
  }
}

module.exports = { Werkstatt, literal, table, texts, quote, bundled, patchTexts, colors, layer, paletteRows, slots };
