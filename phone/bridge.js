// On the iPhone this takes the place of the Mac: it keeps the entries in the browser's own storage and syncs them.
(() => {
const A = Abgleich, SOON = 1500, EVERY = 2e4, hear = {}, empty = () => Object.fromEntries(A.KINDS.map(k => [k, []]));
const tell = (name, x) => hear[name]?.forEach(f => f(x));

/* ---------- storage ---------- */

const db = new Promise((ok, no) => { const r = indexedDB.open('zentrale', 1); r.onupgradeneeded = () => { r.result.createObjectStore('box'); r.result.createObjectStore('bild'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const act = async (store, mode, f) => { const t = (await db).transaction(store, mode), q = f(t.objectStore(store)); return new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
const read = (store, key) => act(store, 'readonly', s => s.get(key)), write = (store, key, x) => act(store, 'readwrite', s => s.put(x, key));

let noted = false, link = null, all = empty(), entries = {}, figures = null, outbox = [], at = 0, trouble = null, busy = null, again = false, timer = null, repo = null, epoch = 0;
const ready = (async () => { const [l, a, e, f, o, t, n] = await Promise.all(['link', 'all', 'entries', 'figures', 'outbox', 'at', 'noted'].map(k => read('box', k))); link = l || null; all = a || empty(); entries = e || {}; figures = f || null; outbox = o || []; at = t || 0; noted = !!n; })();
const store = l => new A.Repo({ fetch: (u, o) => fetch(u, o), repo: l.repo, token: l.token });
const state = () => ({ on: !!link, repo: link?.repo || null, at, busy: !!busy, trouble });
const NOTHING = { client: false, signed: false, busy: false, trouble: null, mine: null, watched: {}, net: {} };

/* ---------- sync ---------- */

function change(list) { const next = { ...all }; for (const [kind, id, entry] of list) { const l = [...next[kind]], k = l.findIndex(x => x.id === id); if (!entry) { if (k >= 0) l.splice(k, 1); } else if (k < 0) l.push({ ...entry, id }); else l[k] = { ...entry, id }; next[kind] = l; } all = next; return write('box', 'all', all); }
const syncer = l => new A.Sync({ repo, key: l.key, read: () => all, mem: { get: () => entries, set: x => { entries = x; write('box', 'entries', x).catch(() => {}); } }, apply: patches => { change(patches.map(([kind, id, , now]) => [kind, id, now])).catch(() => {}); tell('adopt', patches); } });
async function pull(l) {
  const g = await repo.get('zahlen.bin', figures?.etag); if (!g || g === 'same' || g.sha === figures?.sha) return;
  figures = { ...await A.open(l.key, 'zahlen.bin', g.bytes), etag: g.etag, sha: g.sha }; await write('box', 'figures', figures); tell('yt', figures.state);
}
// Tells the Mac that this iPhone is paired. Tried again with every sync until it has arrived.
async function note(l) {
  if (noted) return; const old = await repo.get('iphone.bin');
  if (await repo.put('iphone.bin', await A.seal(l.key, 'iphone.bin', { at: Date.now() }), old?.sha)) { noted = true; await write('box', 'noted', true); }
}
async function sendPictures(l) {
  while (outbox.length) { const id = outbox[0], b = await read('bild', id); if (b) await repo.put(`bild/${id}.bin`, await A.lock(l.key, id, new Uint8Array(b))); outbox = outbox.filter(x => x !== id); await write('box', 'outbox', outbox); }
}
function run() {
  if (!link) return Promise.resolve(); if (busy) { again = true; return busy; }
  clearTimeout(timer); timer = null; const l = link, mine = epoch;
  busy = (async () => {
    try { do { again = false; await sendPictures(l); await syncer(l).run(); await pull(l); await note(l); } while (again && mine === epoch); if (mine !== epoch) return; at = Date.now(); trouble = null; missing.clear(); write('box', 'at', at); }
    catch (e) { if (mine === epoch) { trouble = { kind: e.kind || 'other', text: e.kind ? e.message : 'Der Abgleich hat gerade nicht geklappt.' }; if (!e.kind) console.error(e); } }
  })().finally(() => { busy = null; tell('phone', state()); });
  return busy;
}
const soon = () => { clearTimeout(timer); timer = setTimeout(run, SOON); };
setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - at > EVERY * .8) run(); }, EVERY);
addEventListener('online', run);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { run(); worker?.update().catch(() => {}); } else { own.flush(); if (timer) run(); } });

/* ---------- pictures ---------- */

const urls = new Map(), loading = new Set(), missing = new Set(), line = []; let going = 0;
function next() {
  while (going < 4 && line.length) {
    const id = line.shift(), l = link; going++;
    (async () => {
      let b = await read('bild', id);
      if (!b && l) { const g = await store(l).get(`bild/${id}.bin`); if (g && g !== 'same') { b = (await A.unlock(l.key, id, g.bytes)).buffer; await write('bild', id, b); } }
      if (b) { urls.set(id, URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))); draw(); } else missing.add(id);
    })().catch(() => missing.add(id)).finally(() => { going--; loading.delete(id); next(); });
  }
}
function pictureUrl(id) { if (urls.has(id)) return urls.get(id); if (!loading.has(id) && !missing.has(id)) { loading.add(id); line.push(id); queueMicrotask(next); } return null; }

/* ---------- newer versions ---------- */

let worker = null, fresh = false;
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller, offer = w => { if (w && had) tell('update', { notes: [] }); };
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { if (!r) return; worker = r; offer(r.waiting); const watch = () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); }; watch(); r.addEventListener('updatefound', watch); }, () => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (fresh) location.reload(); });
}

/* ---------- what the page asks for ---------- */

const mac = () => Promise.reject(new Error('Das geht nur am Mac.'));
async function pair(code) {
  const l = A.readCode(code); if (!l) throw new Error('Das ist nicht der Code aus der Zentrale auf deinem Mac.');
  const before = { repo, entries }; repo = store(l); entries = {}; epoch++;
  try { await syncer(l).run(); await pull(l).catch(e => { if (e.kind !== 'offline') throw e; }); noted = false; await write('box', 'noted', false); await note(l).catch(() => {}); }
  catch (e) { ({ repo, entries } = before); await write('box', 'entries', entries); throw e.kind === 'login' ? new Error('Dieser Code gilt nicht mehr. Scanne den, der jetzt am Mac steht.') : e; }
  link = l; at = Date.now(); trouble = null; await write('box', 'link', l); await write('box', 'at', at); navigator.storage?.persist?.().catch(() => {});
}
async function off() {
  await Promise.race([run(), new Promise(ok => setTimeout(ok, 4000))]); epoch++; clearTimeout(timer); timer = null; await busy; link = null; repo = null; all = empty(); entries = {}; figures = null; outbox = []; at = 0; noted = false; trouble = null; for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear();
  await act('box', 'readwrite', s => s.clear()); await act('bild', 'readwrite', s => s.clear()); location.replace(location.pathname);
}
window.zentrale = {
  async load() { await ready; if (link && !repo) { repo = store(link); setTimeout(run); } return { all, yt: figures?.state || NOTHING, phone: state(), full: true, gate: link ? null : PhoneStart }; },
  async save(kind, id, entry) { await zentrale.saveMany([[kind, id, entry]]); },
  async saveMany(list) { const p = change(list); if (link) soon(); await p; },
  async picture(bytes) { const id = crypto.randomUUID() + '.jpg', b = bytes.slice(0); await write('bild', id, b); urls.set(id, URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))); outbox = [...outbox, id]; await write('box', 'outbox', outbox); return id; },
  pictureUrl, pair, sync: run, connect: mac, disconnect: mac, client: mac, signIn: mac, signOut: mac, engine: mac,
  retention: async vid => figures?.curves?.[vid] || null,
  detail: async (vid, n) => figures?.details?.[vid || 'alle' + (+n || 0)] || null,
  copy: text => navigator.clipboard.writeText(text),
  async restart() { const r = await navigator.serviceWorker?.getRegistration(); if (r?.waiting) { fresh = true; r.waiting.postMessage('go'); } else location.reload(); },
  async open(url) { window.open(url, '_blank', 'noopener'); },
  async phone(what) { if (what === 'off') await off(); else if (what === 'run') await run(); return state(); },
  on: (name, f) => { (hear[name] ||= []).push(f); },
};
})();
