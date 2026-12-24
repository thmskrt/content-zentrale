// Fetches newer versions of the app from its public repository. Nothing about the person is sent along.
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const HOME = 'https://raw.githubusercontent.com/thmskrt/content-zentrale/main/update/', SAFE = /^(app|main)\/[\w./-]+$|^package\.json$/;

class Update {
  // Z is what boot.js knows: gen, version, root, read, write, newer
  constructor({ Z, fetch, tell }) { Object.assign(this, { Z, fetch, tell, ready: null, busy: null, at: 0 }); }
  // Answers 'new' (fetched, waits for the next start), 'same' or 'install' (needs a new installation)
  // Whoever asks while it is looking gets the answer of that look
  look() { return this.busy ||= this.seek().finally(() => { this.busy = null; }); }
  async seek() {
    this.at = Date.now();
    const { Z } = this, r = await this.fetch(HOME + 'version.json', { cache: 'no-store', signal: AbortSignal.timeout(2e4) }); if (!r.ok) throw new Error(r.status === 404 ? 'Hier liegt noch keine Aktualisierung bereit.' : 'GitHub antwortet gerade nicht.');
    const n = await r.json().catch(() => ({})); if (!/^\d+\.\d+\.\d+$/.test(n.version) || !/^[0-9a-f]{64}$/.test(n.sha256)) throw new Error('Die Aktualisierung ist unvollständig.');
    if (!Z.newer(n.version, this.ready || Z.version) || (Z.read().bad || []).includes(n.version)) return this.ready ? 'new' : 'same';
    if (n.gen > Z.gen) return 'install';
    const f = await this.fetch(`${HOME}${n.version}.gz`, { signal: AbortSignal.timeout(18e4) }); if (!f.ok) throw new Error('Die Aktualisierung ließ sich nicht laden.');
    this.unpack(n, Buffer.from(await f.arrayBuffer())); this.ready = n.version; this.tell({ version: n.version, notes: n.notes || [] }); return 'new';
  }
  unpack(n, gz) {
    if (crypto.createHash('sha256').update(gz).digest('hex') !== n.sha256) throw new Error('Die Aktualisierung kam beschädigt an. Beim nächsten Mal klappt es sicher.');
    const files = JSON.parse(zlib.gunzipSync(gz, { maxOutputLength: 6e7 })), { root } = this.Z, to = path.join(root, n.version), tmp = to + '.neu';
    fs.rmSync(tmp, { recursive: true, force: true });
    for (const [name, b] of Object.entries(files)) { if (!SAFE.test(name) || name.includes('..')) throw new Error('Die Aktualisierung enthält eine fremde Datei.'); const p = path.join(tmp, name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(b, 'base64')); }
    if (!files['main/main.js'] || !files['app/index.html']) throw new Error('Die Aktualisierung ist unvollständig.');
    fs.rmSync(to, { recursive: true, force: true }); fs.renameSync(tmp, to); this.Z.write({ use: n.version, notes: n.notes || [], told: false });
    for (const d of fs.readdirSync(root)) if (/^\d+\.\d+\.\d+/.test(d) && d !== n.version && d !== this.Z.version) fs.rmSync(path.join(root, d), { recursive: true, force: true });
  }
  // What is new, told once after the start of a fetched version
  news() { const { Z } = this, s = Z.read(); if (s.use !== Z.version || s.told) return null; Z.write({ told: true }); return { version: Z.version, notes: s.notes || [] }; }
}
module.exports = { Update };
