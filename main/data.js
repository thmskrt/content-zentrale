// Everything the person enters lives in one JSON file, pictures lie beside it.
// Each day the app starts, yesterday's state is kept as a backup.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const KINDS = ['channels', 'items', 'radar', 'log'], KEEP = 14;
const empty = () => Object.fromEntries(KINDS.map(k => [k, []]));
const today = () => new Date().toLocaleDateString('sv-SE');

function writeSafely(file, text, mode) {
  const tmp = file + '.neu', fd = fs.openSync(tmp, 'w', mode);
  try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}

// The same beside the work. The disk may take its time, the window does not wait for it.
// What changes while one state is being written goes out together in the next. text() is asked at the last moment.
class Pen {
  constructor(file, text) { Object.assign(this, { file, text, now: null, next: null, turn: 0 }); }
  write() {
    if (this.next) return this.next;
    const turn = () => { this.next = null; return this.now = this.put().finally(() => { this.now = null; }); };
    return this.next = (this.now || Promise.resolve()).then(turn, turn);
  }
  async put() {
    const tmp = this.file + '.neu', turn = this.turn, text = this.text(), h = await fs.promises.open(tmp, 'w');
    try { await h.writeFile(text); await h.sync(); } finally { await h.close(); }
    turn === this.turn ? fs.renameSync(tmp, this.file) : fs.unlinkSync(tmp); // end() was faster and knew more
  }
  // Before the app closes: what is still on its way is written at once
  end() { if (!this.now && !this.next) return; this.turn++; writeSafely(this.file + '.ende', this.text()); fs.renameSync(this.file + '.ende', this.file); }
}

class Data {
  constructor(dir) {
    this.dir = dir; this.file = path.join(dir, 'zentrale.json'); this.backups = path.join(dir, 'Sicherungen'); this.pictures = path.join(dir, 'Bilder');
    fs.mkdirSync(this.backups, { recursive: true }); fs.mkdirSync(this.pictures, { recursive: true });
    this.restored = null; this.all = this.read(); this.kept = null;
    // An entry is turned into text once and again only when it has changed
    const texts = new WeakMap(), text = e => { let t = texts.get(e); if (!t) texts.set(e, t = JSON.stringify(e)); return t; };
    this.pen = new Pen(this.file, () => `{${KINDS.map(k => `"${k}":[${this.all[k].map(text).join()}]`).join()}}`);
  }
  parse(file) { const d = JSON.parse(fs.readFileSync(file, 'utf8')); if (!d || !KINDS.every(k => Array.isArray(d[k]))) throw new Error('Unvollständig'); return Object.fromEntries(KINDS.map(k => [k, d[k]])); }
  saved() { return fs.readdirSync(this.backups).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort(); }
  read() {
    if (fs.existsSync(this.file)) {
      try { return this.parse(this.file); }
      catch { fs.renameSync(this.file, path.join(this.dir, `beschädigt-${Date.now()}.json`)); }
    } else if (!this.saved().length) return empty();
    for (const f of this.saved().reverse()) { try { const d = this.parse(path.join(this.backups, f)); this.restored = f.slice(0, 10); return d; } catch { /* try the one before */ } }
    return empty();
  }
  backup() {
    const day = today(), file = path.join(this.backups, day + '.json'); if (this.kept === day) return; if (fs.existsSync(this.file)) this.kept = day;
    if (fs.existsSync(this.file) && !fs.existsSync(file)) fs.copyFileSync(this.file, file);
    for (const old of this.saved().slice(0, -KEEP)) fs.unlinkSync(path.join(this.backups, old));
  }
  // Entries in, one file out. They count at once, the promise is kept when they lie on the disk. When it refuses, the page says so.
  save(kind, id, entry) { return this.saveMany([[kind, id, entry]]); }
  saveMany(list) {
    const all = { ...this.all }, before = this.all;
    for (const [kind, id, entry] of list) {
      if (!KINDS.includes(kind) || typeof id !== 'string' || !id) throw new Error('Unbekannter Eintrag');
      const at = all[kind].findIndex(x => x.id === id), next = all[kind].filter(x => x.id !== id);
      if (entry) next.splice(at < 0 ? next.length : at, 0, { ...entry, id });
      all[kind] = next;
    }
    this.backup(); this.all = all; this.after?.(list, before); return this.pen.write(); // after(list, all before): somebody who wants to know what has changed
  }
  addPicture(bytes) {
    const id = crypto.randomUUID() + '.jpg'; fs.writeFileSync(path.join(this.pictures, id), Buffer.from(bytes)); return id;
  }
}
module.exports = { Data, Pen, writeSafely };
