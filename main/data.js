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

class Data {
  constructor(dir) {
    this.dir = dir; this.file = path.join(dir, 'zentrale.json'); this.backups = path.join(dir, 'Sicherungen'); this.pictures = path.join(dir, 'Bilder');
    fs.mkdirSync(this.backups, { recursive: true }); fs.mkdirSync(this.pictures, { recursive: true });
    this.restored = null; this.all = this.read();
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
    const file = path.join(this.backups, today() + '.json');
    if (fs.existsSync(this.file) && !fs.existsSync(file)) fs.copyFileSync(this.file, file);
    for (const old of this.saved().slice(0, -KEEP)) fs.unlinkSync(path.join(this.backups, old));
  }
  // Entries in, one file out. Throws when the disk refuses, the page then says so.
  save(kind, id, entry) { this.saveMany([[kind, id, entry]]); }
  saveMany(list) {
    const all = { ...this.all };
    for (const [kind, id, entry] of list) {
      if (!KINDS.includes(kind) || typeof id !== 'string' || !id) throw new Error('Unbekannter Eintrag');
      const at = all[kind].findIndex(x => x.id === id), next = all[kind].filter(x => x.id !== id);
      if (entry) next.splice(at < 0 ? next.length : at, 0, { ...entry, id });
      all[kind] = next;
    }
    this.backup(); writeSafely(this.file, JSON.stringify(all)); this.all = all;
  }
  addPicture(bytes) {
    const id = crypto.randomUUID() + '.jpg'; fs.writeFileSync(path.join(this.pictures, id), Buffer.from(bytes)); return id;
  }
}
module.exports = { Data, writeSafely };
