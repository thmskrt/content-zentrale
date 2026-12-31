// The folders of the Central Station: what is there, and something new. The folders are the only truth, so they are read anew
// every time and no list is kept beside them. No Electron in here, so that it can be tested with node --test.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { execFile } = require('node:child_process');

const APPS = 'app-creation-central', MAX = 256 * 1024;
// Their own files are written for an AI or are missing, so these two are named and described here
const FIXED = { 'content-central': ['Content', 'Videos planen, produzieren und auswerten'], [APPS]: ['Apps', 'Apps planen und bauen'] };

// The last commit of a code folder, or null. On a Mac without the developer tools /usr/bin/git only opens a window that asks
// to install them, so they are looked for first
function lastCommit({ platform = process.platform, run = execFile, git } = {}) {
  let found;
  const say = (cmd, args) => new Promise(ok => { try { run(cmd, args, { timeout: 2000, maxBuffer: 1e5, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }, (e, out) => ok(e ? null : String(out))); } catch { ok(null); } });
  const where = () => found ||= git ? Promise.resolve(git) : platform === 'darwin' ? say('/usr/bin/xcode-select', ['-p']).then(x => x == null ? null : '/usr/bin/git') : Promise.resolve('git');
  return async dir => {
    const bin = await where(); if (!bin) return null;
    const out = await say(bin, [`--git-dir=${path.join(dir, '.git')}`, 'log', '-1', '--no-show-signature', '--format=%cI%x00%s']), [at, text] = (out || '').replace(/\n$/, '').split('\0');
    return text === undefined ? null : { at, text };
  };
}

// The name of a folder, made from a name a person has typed
const slug = name => String(name ?? '').normalize('NFC').toLowerCase().replace(/[äöüß]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 40).replace(/-+$/, '');
const within = (p, dir) => p.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
const readable = id => { const s = id.replace(/-app$/, '').replace(/-+/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : id; };
const heading = md => /^#[ \t]+(.*?)[ \t]*$/m.exec(md || '')?.[1] || '';
// The first paragraph that is not a heading, as plain text
const paragraph = md => (md || '').replace(/\r/g, '').replace(/^---\n[\s\S]*?\n---\n/, '').replace(/^```[\s\S]*?^```[^\n]*$/gm, '').replace(/^#{1,6}[ \t].*$/gm, '').split(/\n\s*\n/).map(p => p.replace(/`/g, '').replace(/\s+/g, ' ').trim()).find(Boolean) || '';

// The tree in playbook.md gets one line more: an area directly before content-central/, an app before the last entry under projects/.
// text is null when there is no such place
function placed(text, kind, id, purpose, today) {
  const note = purpose.replace(/\s+/g, ' ').trim(), brief = note.length > 60 ? note.slice(0, 59).trimEnd() + '…' : note;
  const row = head => { const l = `${head}${id}/`; return brief ? l + ' '.repeat(Math.max(2, 34 - l.length)) + brief : l; };
  const none = { text: null, line: row(kind === 'app' ? '    │       ├── ' : '    ├── ') };
  const eol = text.includes('\r\n') ? '\r\n' : '\n', lines = text.split(/\r?\n/);
  // What stands below a line of the tree begins with the same signs. of: the lines of its direct entries
  const below = at => { const [, pre0, sign] = /^([ │]*)([├└])── /.exec(lines[at]), pre = pre0 + (sign === '└' ? '    ' : '│   '), of = []; for (let k = at + 1; k < lines.length && lines[k].startsWith(pre); k++) if (/^[├└]── /.test(lines[k].slice(pre.length))) of.push(k); return { pre, of }; };
  const named = (l, name) => l.of.find(k => lines[k].slice(l.pre.length + 4).split(/\s/)[0] === name);
  const top = lines.findIndex(l => /^[ │]*[├└]── environment\/(\s|$)/.test(l)); if (top < 0) return none;
  let level = below(top);
  if (kind === 'app') {
    const apps = named(level, APPS + '/'); if (apps === undefined) return none;
    const projects = named(below(apps), 'projects/'); if (projects === undefined) return none;
    level = below(projects);
  }
  const last = kind === 'app' ? level.of.findLast(k => lines[k].startsWith(level.pre + '└── ')) : named(level, 'content-central/');
  if (last === undefined || !lines[last].startsWith(level.pre + '└── ')) return none;
  const line = row(level.pre + '├── '); lines.splice(last, 0, line);
  const d = [today.getDate(), today.getMonth() + 1].map(n => String(n).padStart(2, '0')).join('.') + '.' + today.getFullYear();
  const head = lines.findIndex(l => /^(## |```)/.test(l)), stand = lines.findIndex((l, k) => k < head && /^Stand: /.test(l));
  if (stand >= 0) lines[stand] = 'Stand: ' + d;
  return { text: lines.join(eol), line };
}

class Station {
  // root: the folder "Central Station". last: the last commit of a code folder. io: the file system, replaced in tests
  constructor(root, { last = lastCommit(), io = fs.promises, today = () => new Date() } = {}) { Object.assign(this, { root, last, io, today, queue: Promise.resolve() }); this.env = root && path.join(root, 'environment'); }
  // Is this folder one of a Central Station. Its environment/ may not be a link that leads out of it
  static fits(root) { try { return fs.lstatSync(path.join(root, 'playbook.md')).isFile() && fs.statSync(path.join(root, 'environment')).isDirectory() && within(fs.realpathSync(path.join(root, 'environment')), fs.realpathSync(root)); } catch { return false; } }

  /* ---------- reading, only what really lies inside environment/ ---------- */

  async inside(p) { try { const base = await this.io.realpath(this.env), real = await this.io.realpath(p); return within(base, await this.io.realpath(this.root)) && (real === base || within(real, base)) ? real : null; } catch { return null; } }
  async folder(p) { const real = await this.inside(p); try { return real && (await this.io.stat(real)).isDirectory() ? real : null; } catch { return null; } }
  async text(p) {
    const real = await this.inside(p); if (!real) return null; let h;
    try { h = await this.io.open(real, 'r'); if (!(await h.stat()).isFile()) return null; const b = Buffer.alloc(MAX), { bytesRead } = await h.read(b, 0, MAX, 0); return b.toString('utf8', 0, bytesRead); }
    catch { return null; } finally { await h?.close().catch(() => {}); }
  }
  async names(p) { const real = await this.folder(p); try { return real ? (await this.io.readdir(real)).filter(n => !n.startsWith('.')).sort() : []; } catch { return []; } }
  async dirs(p) { const l = await this.names(p), is = await Promise.all(l.map(n => this.folder(path.join(p, n)))); return l.filter((_, k) => is[k]); }

  async orders(dir) {
    const files = (await this.names(path.join(dir, 'orders'))).filter(n => n.endsWith('.md')).reverse();
    return (await Promise.all(files.map(async file => { const md = await this.text(path.join(dir, 'orders', file)); return md == null ? null : { file, name: /^#[ \t]*Auftrag:[ \t]*(.*?)[ \t]*$/m.exec(md)?.[1] || file.replace(/\.md$/, ''), status: /^Status:[ \t]*(.*?)[ \t]*$/m.exec(md)?.[1] || 'Ohne Status' }; }))).filter(Boolean);
  }
  // Only the folder's own git counts, never one further up
  async commit(dir) { const code = await this.folder(path.join(dir, 'code')); return code && await this.folder(path.join(code, '.git')) ? this.last(code).catch(() => null) : null; }
  async entry(dir, id, fixed) {
    const md = await this.text(path.join(dir, id + '.md')), title = heading(md), [orders, last] = await Promise.all([this.orders(dir), this.commit(dir)]);
    let says = fixed?.[1] ?? paragraph(md);
    // A paragraph that only points to another file is replaced by that file's
    const to = !fixed && /\bcode\/[\w./-]*\.md\b/.exec(says); if (to && says.split(/(?<=[.!?])\s+/).length === 1) says = paragraph(await this.text(path.join(dir, to[0])));
    return { id, name: fixed?.[0] ?? (title && title !== id ? title : readable(id)), says, orders, open: orders.filter(o => o.status !== 'Fertig').length, last };
  }
  async area(id) {
    const dir = path.join(this.env, id), projects = path.join(dir, 'projects'), area = await this.entry(dir, id, FIXED[id]);
    // Only Apps is made of projects, every other area shows its own orders and its own folder
    if (id === APPS) { area.projects = await Promise.all((await this.dirs(projects)).map(p => this.entry(path.join(projects, p), p))); area.open = area.projects.reduce((n, p) => n + p.open, 0); }
    return area;
  }
  // Is it still a Central Station, and may its playbook be read
  async valid() { try { return (await this.io.lstat(path.join(this.root, 'playbook.md'))).isFile() && !!await this.folder(this.env); } catch { return false; } }
  async look() {
    if (!await this.valid()) return { ok: false, areas: [] };
    const rank = id => id === 'content-central' ? 0 : id === APPS ? 1 : 2, ids = (await this.dirs(this.env)).filter(id => id !== 'skills').sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    return { ok: true, areas: await Promise.all(ids.map(id => this.area(id))) };
  }
  // The folder of an id the reading has found. The page only ever sends ids, never paths
  async where(kind, id) {
    if (!await this.valid()) return null;
    const parent = kind === 'app' ? path.join(this.env, APPS, 'projects') : this.env, known = (await this.dirs(parent)).filter(x => kind === 'app' || x !== 'skills');
    return known.includes(id) ? this.folder(path.join(parent, id)) : null;
  }

  // Never follow a link to another project, even one inside this station.
  async orderDir({ kind, id }, create) {
    const fail = () => new Error('Der Auftragsordner ist nicht verfügbar. Prüfe den Projektordner im Finder.');
    if (!['area', 'app'].includes(kind) || (kind === 'area' && [APPS, 'content-central'].includes(id))) throw fail();
    const dir = await this.where(kind, id);
    if (!dir) throw fail();
    const env = await this.io.realpath(this.env);
    if (dir !== path.join(env, ...(kind === 'app' ? [APPS, 'projects'] : []), id)) throw fail();
    const orders = path.join(dir, 'orders');
    if (create) await this.io.mkdir(orders).catch(e => { if (e.code !== 'EEXIST') throw fail(); });
    if (await this.folder(orders) !== orders) throw fail();
    return orders;
  }
  async readOrder(x) {
    const dir = await this.orderDir(x), file = x.file;
    if (typeof file === 'string' && file.endsWith('.md') && (await this.names(dir)).includes(file)) {
      const p = path.join(dir, file), stat = await this.io.lstat(p).catch(() => null);
      if (stat?.isFile() && await this.inside(p) === p && (stat.nlink === 1 || await this.unfinishedLink(dir, stat))) {
        const text = await this.text(p);
        if (text != null) return { text, clipped: stat.size > MAX };
      }
    }
    throw new Error('Der Auftrag lässt sich nicht mehr öffnen.');
  }
  // A crash between link and unlink can leave both names. Only accept that exact pair, never clean up unknown files.
  async unfinishedLink(dir, stat) {
    if (stat.nlink !== 2) return false;
    for (const name of await this.io.readdir(dir)) {
      if (!/^\.[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.neu$/.test(name)) continue;
      const tmp = await this.io.lstat(path.join(dir, name)).catch(() => null);
      if (tmp?.dev === stat.dev && tmp.ino === stat.ino) return true;
    }
    return false;
  }
  async writeOrder(x) {
    const name = String(x.name ?? '').replace(/\s+/g, ' ').trim(), goal = String(x.goal ?? '').replace(/\r\n?/g, '\n').trim(), where = String(x.where ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 1200);
    if (!name || name.length > 100 || goal.length > 8000) throw new Error('Gib einen Titel mit bis zu 100 Zeichen und höchstens 8000 Zeichen für das Ziel ein.');
    const dir = await this.orderDir(x, true), now = this.today();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    const base = date + '-' + (slug(name) || 'auftrag'), body = `# Auftrag: ${name}\n\nStatus: 1 Planen\n\n## Ziel\n${goal || name}\n${where ? `\n## Stelle in der App\n${where}\n` : ''}`;
    // Publish a complete file exclusively. A simultaneous save or another writer can never lose an order.
    const tmp = path.join(dir, '.' + crypto.randomUUID() + '.neu');
    let handle;
    try {
      handle = await this.io.open(tmp, 'wx', 0o600);
      await handle.writeFile(body);
      for (let n = 1; n <= 100; n++) {
        const file = base + (n === 1 ? '' : '-' + n) + '.md';
        try { await this.io.link(tmp, path.join(dir, file)); return { file }; }
        catch (e) { if (e.code !== 'EEXIST') throw e; }
      }
      throw new Error();
    } catch { throw new Error('Der Auftrag konnte nicht gespeichert werden. Prüfe den Ordner und versuche es erneut.'); }
    finally { if (handle) { await handle.close().catch(() => {}); await this.io.unlink(tmp).catch(() => {}); } }
  }

  /* ---------- something new ---------- */

  // One after the other, so that two cannot take the same folder or lose each other's line in the playbook
  create(x) { const run = this.queue.then(() => this.make(x)); this.queue = run.catch(() => {}); return run; }
  async make({ kind, name, purpose } = {}) {
    if (kind !== 'area' && kind !== 'app') throw new Error('Das lässt sich nicht anlegen.');
    const title = String(name ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 80), about = String(purpose ?? '').normalize('NFC').replace(/\r\n?/g, '\n').trim().slice(0, 2000), id = slug(title);
    if (!id) throw new Error('Gib einen Namen mit Buchstaben oder Zahlen ein.');
    if (id === 'skills') throw new Error('„skills“ ist vergeben. Nimm einen anderen Namen.');
    if (!await this.valid()) throw new Error('Der Central-Station-Ordner wurde nicht gefunden.');
    const parent = kind === 'app' ? await this.appsFolder() : this.env;
    await this.build(path.join(parent, id), id, title, about);
    // From here on it exists. A playbook that cannot be written does not take it back, the missing line is said instead
    return { kind, id, missing: await this.enter(kind, id, about) };
  }
  async appsFolder() {
    let dir = this.env;
    for (const n of [APPS, 'projects']) { dir = path.join(dir, n); await this.io.mkdir(dir).catch(e => { if (e.code !== 'EEXIST') throw new Error('Der Ordner ließ sich nicht anlegen.'); }); if (!await this.folder(dir)) throw new Error('Der Ordner der Apps führt aus der Central Station hinaus.'); }
    return dir;
  }
  async build(dir, id, title, about) {
    try { await this.io.mkdir(dir); } catch (e) { throw new Error(e.code === 'EEXIST' ? `„${id}“ gibt es schon.` : 'Der Ordner ließ sich nicht anlegen.'); }
    const md = path.join(dir, id + '.md'), text = `# ${title}\n${about ? `\n${about}\n` : ''}`, made = []; let foreign = false, written = false;
    try {
      await this.io.writeFile(md, text, { flag: 'wx' }).catch(e => { foreign = e.code === 'EEXIST'; throw e; }); written = true;
      for (const n of ['agents', 'orders', 'code']) { await this.io.mkdir(path.join(dir, n)); made.push(n); }
    } catch {
      // Only what was made here and is still as it was is taken away. rmdir takes only empty folders, nothing is ever deleted with what is in it
      for (const n of made) await this.io.rmdir(path.join(dir, n)).catch(() => {});
      // Once written it has to be exactly that. Only a write of its own that broke off may have left a part of it
      if (!foreign) { const now = await this.io.readFile(md, 'utf8').catch(() => null); if (now != null && (written ? now === text : text.startsWith(now))) await this.io.unlink(md).catch(() => {}); }
      await this.io.rmdir(dir).catch(() => {});
      throw new Error('Der Ordner ließ sich nicht vollständig anlegen.');
    }
  }
  // playbook.md lies outside environment/: only a plain file right in the root is read or written
  async playbook() {
    try { const file = path.join(this.root, 'playbook.md'), s = await this.io.lstat(file); return s.isFile() && s.size <= MAX ? { text: await this.io.readFile(file, 'utf8'), mode: s.mode & 0o777 } : null; } catch { return null; }
  }
  // Answers null when the line stands in the playbook, else the line that is missing there
  async enter(kind, id, about) {
    for (let again = 0; again < 2; again++) {
      const old = await this.playbook(); if (!old) break;
      const next = placed(old.text, kind, id, about, this.today()); if (next.text == null) return next.line;
      // A file of its own beside it, then renamed over it. The name is new every time, so that nothing of anybody is overwritten
      const tmp = path.join(this.root, `.playbook-${crypto.randomBytes(6).toString('hex')}.neu`); let ours = false;
      try {
        await this.io.writeFile(tmp, next.text, { flag: 'wx' }).catch(e => { ours = e.code !== 'EEXIST'; throw e; }); ours = true;
        await this.io.chmod(tmp, old.mode);
        if ((await this.playbook())?.text !== old.text) { await this.io.unlink(tmp); continue; } // somebody was faster, once more from the start
        await this.io.rename(tmp, path.join(this.root, 'playbook.md')); return null;
      } catch { if (ours) await this.io.unlink(tmp).catch(() => {}); break; }
    }
    return placed('', kind, id, about, this.today()).line;
  }
}
module.exports = { Station, lastCommit, slug, placed };
