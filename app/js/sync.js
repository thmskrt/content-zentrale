// Brings two devices to the same state through a private GitHub repository. Used by the Mac and by the iPhone.
// Everything is encrypted before it leaves a device. The key is made on the Mac and handed over by QR code, GitHub never sees it.
(root => {
const KINDS = ['channels', 'items', 'radar', 'log'], API = 'https://api.github.com';
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));

/* ---------- comparing and joining ---------- */

function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, k) => same(x, b[k]));
  if (!isObj(a) || !isObj(b)) return false;
  const keys = o => Object.keys(o).filter(k => o[k] !== undefined), x = keys(a); return x.length === keys(b).length && x.every(k => same(a[k], b[k]));
}
const TEXTS = ['premise', 'why', 'script', 'text', 'bild', 'ton', 'note', 'desc'], CUT = '\n\n– – – vom anderen Gerät – – –\n\n';
// What makes an entry of a list recognisable, if anything does
const keyOf = lists => ['id', 'ch', 't'].find(k => lists.every(l => l.every(x => isObj(x) && typeof x[k] === 'string') && new Set(l.map(x => x[k])).size === l.length));

// was: the state both devices last had in common. Where only one side changed something, that change counts.
// Where both did, texts are kept side by side and for everything else "mine" counts.
function merge(was, mine, theirs, name) {
  if (same(mine, theirs) || same(was, theirs)) return mine;
  if (same(was, mine)) return theirs;
  if (name === 'pot' && isObj(mine) && isObj(theirs)) return theirs.at > mine.at ? theirs : mine; // number and reason belong together, the newer judgement counts
  if (isObj(mine) && isObj(theirs)) {
    const w = isObj(was) ? was : {}, out = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) { const v = merge(w[k], mine[k], theirs[k], k); if (v !== undefined) out[k] = v; }
    // A picture somebody has chosen counts more than one the Mac has painted meanwhile
    if (mine.drawn && mine.drawn === mine.cover && theirs.cover && theirs.drawn !== theirs.cover && theirs.cover !== w.cover) { out.cover = theirs.cover; delete out.drawn; }
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const w = Array.isArray(was) ? was : [], key = mine.length + theirs.length > 0 && keyOf([w, mine, theirs]);
    if (key) return inOrder(w, mine, theirs, joinLists(w, mine, theirs, key).list, key);
    if ([...w, ...mine, ...theirs].every(x => typeof x === 'string')) return [...mine.filter(x => theirs.includes(x) || !w.includes(x)), ...theirs.filter(x => !mine.includes(x) && !w.includes(x))];
    return mine;
  }
  if (TEXTS.includes(name) && typeof mine === 'string' && typeof theirs === 'string') return mine.includes(theirs) ? mine : theirs.includes(mine) ? theirs : mine + CUT + theirs;
  return mine;
}
// Where only the other side has changed the order, its order counts. What one side has added stands behind the same neighbour as over there
function inOrder(was, mine, theirs, list, key) {
  const ids = l => l.map(x => x[key]), all = [was, mine, theirs].map(ids), both = all[0].filter(id => all.every(l => l.includes(id))), seq = l => l.filter(id => both.includes(id)).join('\n'), by = new Map(list.map(x => [x[key], x]));
  const [, m, t] = all, [lead, rest] = seq(m) === seq(all[0]) && seq(t) !== seq(m) ? [t, m] : [m, t], out = lead.filter(id => by.has(id));
  rest.forEach((id, k) => { if (!by.has(id) || out.includes(id)) return; const near = rest.slice(0, k).reverse().find(x => out.includes(x)); out.splice(near === undefined ? 0 : out.indexOf(near) + 1, 0, id); });
  return out.map(id => by.get(id));
}
// Entries that one side removed go, unless the other side has worked on them since
function joinLists(was, mine, theirs, key = 'id') {
  const by = l => new Map(l.map(x => [x[key], x])), W = by(was), T = by(theirs), M = by(mine), list = [], mineNew = [];
  for (const m of mine) {
    const id = m[key], w = W.get(id), t = T.get(id);
    const x = t ? merge(w, m, t) : w && same(w, m) ? null : m;
    if (x) list.push(x); if (!same(x || undefined, m)) mineNew.push([id, m, x]);
  }
  for (const t of theirs) if (!M.has(t[key])) { const w = W.get(t[key]); if (!w || !same(w, t)) { list.push(t); mineNew.push([t[key], null, t]); } }
  return { list, mineNew };
}
// patches: what has to change on this device, as [kind, id, before, after]
function joinAll(was, mine, theirs) {
  const all = {}, patches = [];
  for (const k of KINDS) { const j = joinLists(was?.[k] || [], mine[k] || [], theirs?.[k] || []); all[k] = j.list; for (const [id, a, b] of j.mineNew) patches.push([k, id, a, b]); }
  return { all, patches };
}
// The order of a list says nothing, only what is in it
const sameAll = (a, b) => KINDS.every(k => { const x = a?.[k] || [], y = new Map((b?.[k] || []).map(e => [e.id, e])); return x.length === y.size && x.every(e => same(e, y.get(e.id))); });

/* ---------- encryption ---------- */

const text = new TextEncoder(), plain = new TextDecoder();
const to64 = b => { let s = ''; for (let k = 0; k < b.length; k += 32768) s += String.fromCharCode(...b.subarray(k, k + 32768)); return btoa(s); };
const from64 = s => Uint8Array.from(atob(s.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const newKey = () => to64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const keys = new Map(), keyFor = k => { if (!keys.has(k)) keys.set(k, crypto.subtle.importKey('raw', from64(k), 'AES-GCM', false, ['encrypt', 'decrypt'])); return keys.get(k); };
const through = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());

// One byte for the format, twelve random ones, then the content. The name belongs to it, so files cannot be swapped.
async function lock(key, name, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode(name) }, await keyFor(key), bytes)), out = new Uint8Array(13 + c.length);
  out[0] = 1; out.set(iv, 1); out.set(c, 13); return out;
}
async function unlock(key, name, b) {
  try { if (b[0] !== 1) throw 0; return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(1, 13), additionalData: text.encode(name) }, await keyFor(key), b.subarray(13))); }
  catch { throw fault('key', 'Der Abgleich ist mit einem anderen Code verschlüsselt. Koppele das iPhone am Mac neu.'); }
}
const seal = async (key, name, o) => lock(key, name, await through(text.encode(JSON.stringify(o)), new CompressionStream('gzip')));
const open = async (key, name, b) => JSON.parse(plain.decode(await through(await unlock(key, name, b), new DecompressionStream('gzip'))));

/* ---------- GitHub ---------- */

const fault = (kind, message) => Object.assign(new Error(message), { kind });
class Repo {
  constructor({ fetch, repo, token }) { Object.assign(this, { fetch, repo, token, line: Promise.resolve() }); }
  async ask(path, { method = 'GET', body, etag, raw } = {}) {
    let r;
    try {
      r = await this.fetch(API + path, { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + this.token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', ...(etag && { 'If-None-Match': etag }), ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }), ...(typeof AbortSignal.timeout === 'function' && { signal: AbortSignal.timeout(45e3) }) });
    } catch { throw fault('offline', 'Keine Verbindung zu GitHub.'); }
    if (r.status === 401) throw fault('login', 'GitHub nimmt den Schlüssel nicht mehr an.');
    if (r.status === 403 || r.status === 429) throw r.headers.get('x-ratelimit-remaining') === '0' || r.headers.get('retry-after') || r.status === 429 ? fault('later', 'GitHub bittet um eine kurze Pause.') : fault('rights', 'Der Schlüssel darf in diesen Speicher nicht schreiben. Bei „Contents“ muss „Read and write“ stehen.');
    if (r.status >= 500) throw fault('later', 'GitHub antwortet gerade nicht.');
    return r;
  }
  path(name) { return `/repos/${this.repo}/contents/${name}`; }
  // null: not there. 'same': nothing new since etag.
  async get(name, etag) {
    const r = await this.ask(this.path(name), { etag }); if (r.status === 304) return 'same'; if (r.status === 404) return null; if (!r.ok) throw fault('later', 'GitHub antwortet gerade nicht.');
    const d = await r.json(); let bytes;
    if (d.content || !d.size) bytes = from64(d.content || ''); else { const b = await this.ask(`/repos/${this.repo}/git/blobs/${d.sha}`, { raw: true }); if (!b.ok) throw fault('later', 'GitHub antwortet gerade nicht.'); bytes = new Uint8Array(await b.arrayBuffer()); }
    return { sha: d.sha, bytes, etag: r.headers.get('etag') };
  }
  async names(dir) { const r = await this.ask(this.path(dir)); if (r.status === 404) return []; const l = await r.json(); return Array.isArray(l) ? l.map(x => x.name) : []; }
  // GitHub wants one write after the other. Answers the new sha, or null when somebody else was faster.
  put(name, bytes, sha) {
    const run = async () => {
      let r;
      for (let k = 0; ; k++) {
        r = await this.ask(this.path(name), { method: 'PUT', body: { message: 'Abgleich', content: to64(bytes), ...(sha && { sha }) } });
        if (r.status === 422) return null; if (r.status !== 409) break;
        if (/does not match/.test((await r.json().catch(() => ({}))).message)) return null;
        if (k === 4) throw fault('later', 'Der Abgleich kam gerade nicht durch.'); // the other device wrote another file in the same moment
        await new Promise(ok => setTimeout(ok, 300 * (k + 1) + Math.random() * 400));
      }
      if (r.status === 404) throw fault('rights', 'Der Schlüssel passt nicht zu diesem Speicher.'); if (!r.ok) throw fault('later', 'GitHub antwortet gerade nicht.');
      return (await r.json()).content.sha;
    };
    const p = this.line.then(run); this.line = p.catch(() => {}); return p;
  }
  // Every write leaves the one before in the history. Now and then the history starts again, so that the storage stays small.
  // Only in a quiet moment: nobody may have written in the last ten minutes.
  async tidy() {
    const at = `/repos/${this.repo}`, info = await (await this.ask(at)).json(), ref = `${at}/git/refs/heads/${info.default_branch}`, head = async () => (await (await this.ask(ref.replace('/refs/', '/ref/'))).json()).object?.sha;
    const sha = await head(), c = await (await this.ask(`${at}/git/commits/${sha}`)).json(); if (Date.now() - new Date(c.committer.date) < 6e5) return false;
    const n = await this.ask(`${at}/git/commits`, { method: 'POST', body: { message: 'Abgleich', tree: c.tree.sha, parents: [] } }); if (!n.ok || await head() !== sha) return false;
    return (await this.ask(ref, { method: 'PATCH', body: { sha: (await n.json()).sha, force: true } })).ok;
  }
}

/* ---------- the entries ---------- */

const FILE = 'stand.bin', TRIES = 6;
class Sync {
  // mem: get() and set() for what is remembered between two runs. read(): this device's entries now. apply(patches): changes them at once.
  // memo: only for a read() that answers a new object after every change. Holds both sides as they were when last found equal.
  constructor({ repo, key, mem, read, apply, memo }) { Object.assign(this, { repo, key, mem, read, apply, memo, now: null, again: false }); }
  run() { if (this.now) { this.again = true; return this.now; } return this.now = this.loop().finally(() => { this.now = null; }); }
  async loop() { let r; do { this.again = false; r = await this.once(); } while (this.again); return r; }
  // force: what lies there cannot be read with this key and is replaced
  async once(force) {
    for (let k = 0; k < TRIES; k++) {
      let m = this.mem.get(), got = await this.repo.get(FILE, m.etag), theirs, sha = m.sha, etag = m.etag, base = m.base, era = m.era;
      if (got === 'same' || (got && got.sha !== m.sha && m.old?.includes(got.sha))) theirs = base; // GitHub may still show an older state for a moment
      else if (!got) { theirs = null; base = null; sha = null; etag = null; era = null; } // emptied or new: nothing counts as deleted
      else {
        sha = got.sha; etag = got.etag;
        if (sha === m.sha) theirs = base; else try { theirs = await open(this.key, FILE, got.bytes); } catch (e) { if (!force) throw e; theirs = null; base = null; era = null; }
        if (theirs && theirs !== base) { if (era && theirs.era !== era) base = null; era = theirs.era; } // started anew by the other device: again nothing counts as deleted
        if (m.sent && theirs && theirs.era === m.era && sameAll(m.sent, theirs)) base = m.sent; // our own last write, whose answer got lost
      }
      if (this.memo && theirs && theirs === base && this.memo.base === base && this.memo.mine === this.read() && !m.sent) return { patches: 0 };
      const mine = this.read(), { all, patches } = joinAll(base, mine, theirs); // from here to apply nothing may wait
      if (patches.length) this.apply(patches);
      const old = sha !== m.sha && m.sha ? [...(m.old || []), m.sha].slice(-30) : m.old || [];
      if (theirs && sameAll(all, theirs)) { if (sha !== m.sha || etag !== m.etag || m.sent) this.mem.set({ base: copy(theirs), era, sha, etag, old }); if (this.memo) { this.memo.base = this.mem.get().base; this.memo.mine = patches.length ? null : mine; } return { patches: patches.length }; }
      era ||= newKey().slice(0, 12); const next = { ...copy(all), era }; this.mem.set({ era, base: theirs && copy(theirs), sha, etag, old, sent: next });
      const done = await this.repo.put(FILE, await seal(this.key, FILE, next), sha);
      if (done) { this.mem.set({ base: next, era, sha: done, etag: null, old: sha ? [...old, sha].slice(-30) : old }); return { patches: patches.length, wrote: true }; }
      this.mem.set({ ...this.mem.get(), etag: null }); await new Promise(ok => setTimeout(ok, 250 * (k + 1) + Math.random() * 300));
    }
    throw fault('later', 'Der Abgleich kam gerade nicht durch.');
  }
}

/* ---------- pairing ---------- */

const REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/, PICTURE = /^asset:([0-9a-f-]{36}\.jpg)$/;
const codeOf = l => ['cz1', l.repo, l.token, l.key].join('|');
function readCode(s) { const [v, repo, token, key] = String(s).trim().split('|'); return v === 'cz1' && REPO.test(repo) && /^[A-Za-z0-9_]{20,}$/.test(token) && /^[A-Za-z0-9_-]{43}$/.test(key) ? { repo, token, key } : null; }
// The pictures that entries point to, newest first
const picturesOf = (all, more = []) => [...new Set([...(all.channels || []), ...[...(all.items || [])].sort((a, b) => (a.made || '') < (b.made || '') ? 1 : -1), ...more].flatMap(x => [x.cover, x.base].flatMap(c => PICTURE.exec(c || '')?.[1] || [])))];

const Abgleich = { KINDS, same, merge, joinAll, sameAll, copy, newKey, lock, unlock, seal, open, Repo, Sync, codeOf, readCode, picturesOf, fault, REPO, FILE };
if (typeof module === 'object') module.exports = Abgleich; else root.Abgleich = Abgleich;
})(globalThis);
