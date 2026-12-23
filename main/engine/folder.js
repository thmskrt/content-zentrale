// The folder of each video, for the person as much as for the app: Filme/Content-Zentrale/<channel>/<title>/Vocal/SEC. 1.4 LAW OF ATTRACTION SKRIPT.mp3
// It is made when the first file comes and follows the title. Nothing in it is ever deleted: what is replaced moves into "Frühere".
// Wherever the record of a video (work.js) names a file, the name follows when the file moves.
const fs = require('node:fs'), path = require('node:path'), Secs = require('../../app/js/secs.js');
const SUBS = ['Thumbnail', 'Skript', 'Vocal', 'Szenen', 'Ton', 'Fertig'], BEFORE = 'Frühere';
// Every place in a record that names a file: anything called file or srt
function* names(o) { if (Array.isArray(o)) for (const x of o) yield* names(x); else if (o && typeof o === 'object') for (const k in o) { if ((k === 'file' || k === 'srt') && typeof o[k] === 'string') yield [o, k]; else yield* names(o[k]); } }

class Folder {
  // base: Filme/Content-Zentrale. work: the records, they remember each folder. channel(item): the name of its channel
  constructor({ base, work, channel }) { Object.assign(this, { base, work, channel }); }
  name(i) { return Secs.clean(i.title) || 'Ohne Titel'; }
  // The folder of an entry, null while there is none. A path, never outside of base
  of(i) { const f = this.work.get(i.id).folder; return f ? this.inside(f) : null; }
  inside(rel) { const p = path.resolve(this.base, rel); if (p !== this.base && !p.startsWith(this.base + path.sep)) throw new Error('Außerhalb des Projektordners'); return p; }
  free(rel) { let p = rel, k = 2; while (fs.existsSync(this.inside(p))) p = `${rel} ${k++}`; return p; }
  make(i) {
    let f = this.work.get(i.id).folder;
    if (!f) { f = this.free(path.join(Secs.clean(this.channel(i)) || 'Ohne Kanal', this.name(i))); this.work.change(i.id, w => { w.folder = f; w.label = Secs.label(i); }); }
    fs.mkdirSync(this.inside(f), { recursive: true }); return this.inside(f);
  }
  path(i, rel) { const root = this.of(i); if (!root) return null; const p = path.resolve(root, rel); if (!p.startsWith(root + path.sep)) throw new Error('Außerhalb des Projektordners'); return p; }
  has(i, rel) { const p = rel && this.path(i, rel); return !!p && fs.existsSync(p); }
  read(i, rel) { return fs.promises.readFile(this.path(i, rel)); }
  moved(i, pairs) { if (!pairs.length) return; const to = new Map(pairs); this.work.change(i.id, w => { for (const [o, k] of names(w)) if (to.has(o[k])) o[k] = to.get(o[k]); }); }

  // Writes a file under one of the SUBS and answers its place below the folder, e.g. 'Vocal/SEC. 1.4 ….mp3'. An older one with that name is kept in "Frühere".
  // bytes, or from: a file on the disk that is moved here
  async write(i, sub, name, bytes, from) {
    this.make(i); const rel = `${sub}/${name}`, p = this.path(i, rel); await fs.promises.mkdir(path.dirname(p), { recursive: true });
    if (from) await fs.promises.rename(from, p + '.neu').catch(async e => { if (e.code !== 'EXDEV') throw e; await fs.promises.copyFile(from, p + '.neu'); await fs.promises.unlink(from); }); else await fs.promises.writeFile(p + '.neu', bytes);
    this.moved(i, this.retire(i, rel)); await fs.promises.rename(p + '.neu', p); return rel;
  }
  // Moves a file aside. Answers [[from, to]], or nothing where there was none
  retire(i, rel) {
    const p = this.path(i, rel); if (!p || !fs.existsSync(p)) return [];
    const { name, ext } = path.parse(p), dir = path.join(path.dirname(p), BEFORE); fs.mkdirSync(dir, { recursive: true });
    let k = 1, to; do to = path.join(dir, `${name} ${k++}${ext}`); while (fs.existsSync(to)); fs.renameSync(p, to); return [[rel, path.relative(this.of(i), to).split(path.sep).join('/')]];
  }
  // Several at once, also when names change places: [[from, to], …]. What lies there already moves aside, files that are missing are left out
  rename(i, pairs) {
    const real = pairs.filter(([a, b]) => a !== b && this.has(i, a)), going = new Set(real.map(([a]) => a)); if (!real.length) return;
    const aside = real.flatMap(([, b]) => going.has(b) ? [] : this.retire(i, b));
    for (const [a] of real) fs.renameSync(this.path(i, a), this.path(i, a) + '.umzug');
    for (const [a, b] of real) { fs.mkdirSync(path.dirname(this.path(i, b)), { recursive: true }); fs.renameSync(this.path(i, a) + '.umzug', this.path(i, b)); }
    this.moved(i, [...aside, ...real]);
  }

  // Title, topic or the order of the sections has changed: folder and files take the names they should have by now.
  // When Finder or another program holds on to something, it keeps its old name until the next time
  follow(i) {
    const w = this.work.get(i.id); if (!w.folder || !fs.existsSync(this.inside(w.folder))) return;
    try {
      const want = path.join(path.dirname(w.folder), this.name(i)), f = w.folder;
      if (want !== f && !(f.startsWith(want + ' ') && /^\d+$/.test(f.slice(want.length + 1)))) { const to = want.toLowerCase() === f.toLowerCase() ? want : this.free(want); fs.renameSync(this.inside(f), this.inside(to)); this.work.change(i.id, x => { x.folder = to; }); }
      const label = Secs.label(i), was = w.label || label, pairs = new Map(), old = rel => rel.includes(`/${BEFORE}/`);
      if (label !== was) for (const [o, k] of names(this.work.get(i.id))) { const { dir, base } = path.posix.parse(o[k]); if (!old(o[k]) && base.includes(was)) pairs.set(o[k], `${dir}/${base.replace(was, () => label)}`); }
      for (const s of Secs.numbered(Secs.secsOf(i))) for (const [list, use, sub, what] of [['takes', 'take', 'Vocal', 'SKRIPT'], ['scenes', 'scene', 'Szenen', 'SZENE']]) {
        const x = w[list][s.id]?.find(x => x.id === w[use][s.id]); if (x?.file) pairs.set(x.file, `${sub}/${Secs.fileName(i, s.nr, what, path.extname(x.file).slice(1))}`);
      }
      this.rename(i, [...pairs]); if (label !== w.label) this.work.change(i.id, x => { x.label = label; });
    } catch (e) { console.error(e); }
  }
  // The address under which the page can show or play a file. Changes with the file, so nothing old comes out of the cache
  url(i, rel) { try { return `zentrale://werk/${i.id}/${rel.split('/').map(encodeURIComponent).join('/')}?t=${Math.round(fs.statSync(this.path(i, rel)).mtimeMs)}`; } catch { return null; } }
}
module.exports = { Folder, SUBS, BEFORE };
