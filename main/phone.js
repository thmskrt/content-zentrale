// The Mac's side of the sync with the iPhone: entries both ways, pictures both ways, numbers to the phone only.
// The keys for YouTube, TikTok and Instagram never leave this Mac.
const fs = require('node:fs'), path = require('node:path'), A = require('../app/js/sync.js');
const STORE = 'zentrale-daten', MANY = 400, BATCH = 25;

class Phone {
  // vault: encrypted box for the keys. mem: plain box for what was last in common. small: makes a picture smaller.
  // numbers(): what the phone shows as figures, or null while they are being fetched
  constructor({ vault, mem, fetch, data, numbers, adopt, tell, small, pause = 800 }) { Object.assign(this, { vault, mem, fetch, data, numbers, adopt, tell, small, pause, busy: null, trouble: null, at: 0, timer: null, listed: null }); }
  get on() { return !!this.vault.get().key; }
  get waiting() { return !!this.timer; }
  state() { const v = this.vault.get(); return { on: this.on, repo: v.repo || null, at: this.at || this.mem.get().at || 0, met: this.mem.get().met || 0, busy: !!this.busy, trouble: this.trouble }; }
  code() { return this.on ? A.codeOf(this.vault.get()) : null; }
  repo(l = this.vault.get()) { if (this.link?.token !== l.token || this.link?.repo !== l.repo) this.link = new A.Repo({ fetch: this.fetch, repo: l.repo, token: l.token }); return this.link; }
  sync() {
    const m = this.mem;
    return new A.Sync({ memo: this.memo ||= {}, repo: this.repo(), key: this.vault.get().key, read: () => this.data.all, apply: this.adopt, mem: { get: () => m.get().entries || {}, set: x => m.set({ ...m.get(), entries: x }) } });
  }

  async connect(token) {
    token = String(token || '').trim(); if (!/^[A-Za-z0-9_]{20,}$/.test(token)) throw new Error('Das ist nicht der Schlüssel von GitHub. Er beginnt mit github_pat_.');
    const look = new A.Repo({ fetch: this.fetch, repo: 'x/x', token }), json = async p => { const r = await look.ask(p); return r.ok ? r.json() : null; };
    let me; try { me = await json('/user'); } catch (e) { throw e.kind === 'login' ? new Error('GitHub kennt diesen Schlüssel nicht. Kopiere ihn noch einmal vollständig.') : e; }
    let r = me && await json(`/repos/${me.login}/${STORE}`);
    if (!r) { const l = (await json('/user/repos?visibility=private&per_page=5') || []).filter(x => x.private); if (l.length === 1) r = l[0]; }
    if (!r) throw new Error(`Der Schlüssel sieht den Speicher „${STORE}“ nicht. Wähle ihn bei „Repository access“ aus.`);
    if (r.private !== true) throw new Error('Dieser Speicher ist öffentlich. Stelle ihn bei GitHub auf „Private“.');
    if (!A.REPO.test(r.full_name)) throw new Error('Mit diesem Speicher kann die Zentrale nichts anfangen.');
    const old = this.vault.get(), same = old.repo === r.full_name && old.key, before = this.mem.get();
    clearTimeout(this.timer); this.timer = null; await this.busy;
    try { this.vault.set({ repo: r.full_name, token, key: same || A.newKey() }); if (!same) this.mem.set({}); this.listed = null; await this.sync().once(true);
      if (!same) { const old = (await this.repo().names('bild').catch(() => [])).map(x => x.replace(/\.bin$/, '')); if (old.length) this.mem.set({ ...this.mem.get(), old }); } } // pictures under an earlier key, nobody can open them any more
    catch (e) { this.vault.set(old); this.mem.set(before); this.link = null; throw e; }
    this.trouble = null; this.run();
  }
  disconnect() { clearTimeout(this.timer); this.timer = null; this.vault.set({}); this.mem.set({}); this.trouble = null; this.at = 0; this.link = null; this.listed = null; this.tell('phone', this.state()); }

  // Soon after a change, so that a sentence goes out in one piece
  soon(ms = 4000) { if (!this.on) return; clearTimeout(this.timer); this.timer = setTimeout(() => { this.timer = null; this.run(); }, ms); }
  run() {
    if (!this.on) return Promise.resolve(); if (this.busy) { this.again = true; return this.busy; }
    clearTimeout(this.timer); this.timer = null;
    this.busy = (async () => {
      try {
        do { this.again = false; const r = await this.sync().run(); if (!this.on) return; if (r.wrote) this.count(); await this.pushNumbers(); await this.pictures(); if (!this.mem.get().met) await this.look(); } while (this.again && this.on);
        this.at = Date.now(); this.trouble = null; if ((this.mem.get().writes || 0) > MANY && await this.repo().tidy()) this.mem.set({ ...this.mem.get(), writes: 0 });
      } catch (e) { this.trouble = { kind: e.kind || 'other', text: e.kind ? e.message : 'Der Abgleich hat gerade nicht geklappt.' }; if (!e.kind) console.error(e); }
    })().finally(() => { this.busy = null; this.tell('phone', this.state()); });
    return this.busy;
  }
  count() { const m = this.mem.get(); this.mem.set({ ...m, writes: (m.writes || 0) + 1 }); }

  async pushNumbers() {
    const n = this.numbers(), m = this.mem.get(); if (!n || (n === this.pushed && m.numbersSha) || A.same(n, m.numbers)) return;
    const name = 'zahlen.bin', bytes = await A.seal(this.vault.get().key, name, n); let sha = await this.repo().put(name, bytes, m.numbersSha);
    if (!sha) { const now = await this.repo().get(name); sha = await this.repo().put(name, bytes, now?.sha); }
    if (sha && this.on) { this.pushed = n; this.mem.set({ ...this.mem.get(), numbers: A.copy(n), numbersSha: sha }); this.count(); }
  }

  // Smaller copies of our pictures for the phone, and the phone's own pictures for us
  async pictures() {
    const key = this.vault.get().key, ids = A.picturesOf(this.data.all, Object.values(this.numbers()?.state.net || {}).flatMap(x => x.mine?.videos || [])), here = id => fs.existsSync(path.join(this.data.pictures, id));
    if (!ids.length) return; const old = new Set(this.mem.get().old);
    const there = async () => this.listed = new Set((await this.repo().names('bild')).map(x => x.replace(/\.bin$/, '')));
    if (!this.listed || ids.some(id => !here(id) && !this.listed.has(id))) await there();
    for (const id of ids.filter(id => !here(id) && this.listed.has(id)).slice(0, BATCH)) {
      if (old.has(id)) continue; const g = await this.repo().get(`bild/${id}.bin`); if (!g || g === 'same') continue;
      let b; try { b = await A.unlock(key, id, g.bytes); } catch { continue; } fs.writeFileSync(path.join(this.data.pictures, id), Buffer.from(b)); this.tell('picture', id);
    }
    const out = ids.slice(0, 150).filter(id => here(id) && (!this.listed.has(id) || old.has(id)));
    for (const id of out.slice(0, BATCH)) {
      const small = this.small(fs.readFileSync(path.join(this.data.pictures, id))); if (!small || !this.on) { this.listed.add(id); continue; }
      const was = old.has(id) ? (await this.repo().get(`bild/${id}.bin`))?.sha : undefined;
      if (await this.repo().put(`bild/${id}.bin`, await A.lock(key, id, small), was)) this.count(); this.listed.add(id); if (old.delete(id)) this.mem.set({ ...this.mem.get(), old: [...old] }); await new Promise(ok => setTimeout(ok, this.pause));
    }
    if (out.length > BATCH) this.soon(3e4);
  }
  // The phone leaves a note when it has been paired
  async look() {
    if (!this.on) return this.state();
    const g = await this.repo().get('iphone.bin'); if (g && g !== 'same') { try { const { at } = await A.open(this.vault.get().key, 'iphone.bin', g.bytes); this.mem.set({ ...this.mem.get(), met: at }); } catch { /* from an earlier pairing */ } }
    return this.state();
  }
}
module.exports = { Phone };
