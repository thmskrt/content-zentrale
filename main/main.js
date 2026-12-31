const { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, nativeImage, net, powerMonitor, powerSaveBlocker, protocol, safeStorage, shell, session } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url'), { Readable } = require('node:stream');
const { Data, Pen } = require('./data.js'), { Google } = require('./google.js'), { YouTube } = require('./youtube.js'), { TikTok, Instagram, grow, rowsOf } = require('./clips.js'), { Update } = require('./update.js'), { Phone } = require('./phone.js'), { Images } = require('./images.js'), { Scout } = require('./radar.js'), { addViews } = require('./trail.js'), { Engine } = require('./engine/index.js'), { Station, lastCommit } = require('./station.js'), { Werkstatt } = require('./werkstatt.js'), { WATCH, FACE, dueOf, restOf, faceOf } = require('./pace.js');

const MAC = process.platform === 'darwin', PAGE = path.join(__dirname, '..', 'app'), HOUR = 36e5;
const Z = globalThis.ZENTRALE, TEST = Z.TEST; // from boot.js. TEST: another data folder and stand-ins, only in the unpacked development version

protocol.registerSchemesAsPrivileged([{ scheme: 'zentrale', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);
if (!app.requestSingleInstanceLock()) app.quit(); else app.whenReady().then(begin);

let win, data, google, tube, dir, update, phone, images, scout, engine;
const say = (name, x) => { if (name === 'yt') phone?.soon(1500); if (win && !win.isDestroyed()) win.webContents.send(name, x); };

/* ---------- what is kept beside the entries ---------- */

// Keys are encrypted with a password from this Mac's keychain, one small file per service
const vault = name => ({
  box: null, file() { return path.join(dir, name + '.bin'); },
  get() { if (!this.box) { try { this.box = JSON.parse(safeStorage.decryptString(fs.readFileSync(this.file()))); } catch { this.box = {}; } } return this.box; },
  set(o) {
    if (!safeStorage.isEncryptionAvailable() && !TEST) throw new Error('Der Schlüsselbund dieses Macs ist gesperrt. Entsperre ihn und versuche es noch einmal.');
    fs.writeFileSync(this.file(), safeStorage.encryptString(JSON.stringify(o)), { mode: 0o600 }); this.box = o;
  },
});
// The latest numbers, so that the app shows them at once and without a connection
const pens = [];
const shelf = name => ({
  box: null, file() { return path.join(dir, name + '.json'); },
  get() { if (!this.box) { try { this.box = JSON.parse(fs.readFileSync(this.file(), 'utf8')); } catch { this.box = {}; } } return this.box; },
  set(o) { this.box = o; if (!this.pen) pens.push(this.pen = new Pen(this.file(), () => JSON.stringify(this.box))); this.pen.write().catch(e => console.error(e)); },
});
const cache = shelf('youtube');

/* ---------- YouTube ---------- */

let busy = false, again = false, trouble = null, until = 0;
const state = () => { const { mine, watched } = cache.get(); return { client: google.hasClient, signed: google.signedIn, busy, trouble, mine: mine && { at: Math.max(mine.at, mine.seen || 0), channel: mine.channel, days: mine.days, videos: mine.videos, reachOff: mine.reach?.off || null }, watched: { ...watched, ...nets.ig?.box.get().watched }, radar: scout.state(), net: Object.fromEntries(Object.entries(nets).map(([p, n]) => [p, n.state()])) }; };
// how: 'quick' or 'deep' when the clock asks (pace.js). Without it the person asks and gets everything
async function sync(how) {
  if (!google.signedIn) return;
  if (busy) { again = true; return; }
  busy = true; say('yt', state());
  try {
    // First the account and its videos, so that picture and figures are there even if something after them fails
    const old = cache.get(), a = await tube.account(), had = old.mine?.channel?.id === a.channel.id ? old.mine : null; a.channel.face = await face(a.channel.face, had?.channel.face);
    if (had) cache.set({ ...cache.get(), mine: { ...had, channel: a.channel } });
    const list = await tube.list(a), q = had && tube.quick(had, a, list); if (q) cache.set({ ...cache.get(), mine: q });
    if (how !== 'quick' || !q) {
      if (had) say('yt', state());
      const mine = await tube.mine(old.mine, a, list), watched = {}; cache.set({ ...cache.get(), mine });
      for (const c of data.all.channels.filter(c => !c.own && c.p === 'yt' && c.handle)) {
        try { const w = await tube.watch(c.handle, old.watched?.[c.id]); w.face = await face(w.face, old.watched?.[c.id]?.face, FACE); watched[c.id] = w; } catch (e) { if (['login', 'quota'].includes(e.kind)) throw e; if (cache.get().watched?.[c.id]) watched[c.id] = cache.get().watched[c.id]; }
      }
      cache.set({ ...cache.get(), watched });
    }
    trouble = null; until = 0;
  } catch (e) {
    trouble = e.kind ? { kind: e.kind, text: e.message } : e.status ? { kind: 'google', text: `YouTube antwortet mit einem Fehler: ${e.message}` } : { kind: 'offline', text: 'Keine Verbindung zu YouTube.' }; until = Date.now() + restOf(e);
  }
  busy = false; say('yt', state());
  if (again) { again = false; return sync(); }
  lookAround();
}
// The radar searches once a day by itself, after the numbers so that it knows what is new
const lookAround = () => { if (google.signedIn && !busy && !trouble && scout.due && (!TEST || TEST.radar)) scout.run(); };
// What is due by itself, see pace.js. near: the window comes to the front or the Mac wakes up
function syncIfOld(near) {
  if (google.signedIn && !busy) { const { mine } = cache.get(), how = dueOf('yt', { at: mine?.at, seen: mine?.seen, until }, near); if (how) sync(how); }
  for (const [p, n] of Object.entries(nets)) if (n.api.ready && !n.busy) { const { at, seen } = n.box.get(), how = dueOf(p, { at, seen, until: n.until }, near); if (how) n.sync(how); }
}
const syncAll = () => { sync(); for (const n of Object.values(nets)) n.sync(); };

/* ---------- TikTok and Instagram ---------- */

const nets = {};
class Net {
  constructor(name, api) { Object.assign(this, { api, name, box: shelf(name), busy: false, trouble: null, until: 0 }); }
  state() { const b = this.box.get(); return { client: this.api.hasClient, signed: this.api.ready, busy: this.busy, trouble: this.trouble, mine: b.at && this.api.ready ? { at: Math.max(b.at, b.seen || 0), channel: b.channel, days: rowsOf(b.days), trail: b.trail || {}, videos: b.videos.map(v => ({ ...v, clip: true, cover: b.covers[v.vid] || null })) } : null, looks: !!this.api.ready && !!this.api.looks }; }
  async sync(how) {
    if (!this.api.ready) return; if (this.busy) { this.again = true; return; }
    this.busy = true; say('yt', state());
    try {
      // First the account, so that a clip that does not answer cannot hold up the picture and the figures
      const old = this.box.get(), channel = await this.api.account(), had = old.channel?.id === channel.id; channel.face = await face(channel.face, had ? old.channel.face : null);
      if (had) this.box.set({ ...old, channel, seen: Date.now() });
      if (how !== 'quick' || !had) {
        if (had) say('yt', state());
        const now = await this.api.read(old, channel), covers = {};
        for (const v of now.videos) covers[v.vid] = old.covers?.[v.vid] || await picture(v.cover);
        this.box.set({ ...now, ...grow(old, now), covers, trail: addViews(had ? old.trail : null, now.videos), watched: old.watched, at: Date.now() });
        if (this.api.looks) await this.watch(!how);
      }
      this.trouble = null; this.until = 0;
    } catch (e) { this.trouble = e.kind ? { kind: e.kind, text: e.message } : { kind: 'offline', text: `Keine Verbindung zu ${this.name === 'tiktok' ? 'TikTok' : 'Instagram'}.` }; this.until = Date.now() + restOf(e); }
    this.busy = false; say('yt', state()); if (this.again) { this.again = false; return this.sync(); }
  }
  // Accounts he only watches. One that does not answer keeps its last numbers. all: also those that were just asked
  async watch(all) {
    const old = this.box.get().watched || {}, watched = {};
    for (const c of data.all.channels.filter(c => !c.own && nets[c.p] === this && c.handle)) {
      const had = old[c.id]; if (had) watched[c.id] = had; if (!all && had?.asked === c.handle && Date.now() - had.got < WATCH) continue; const mark = { asked: c.handle, got: Date.now() };
      try {
        const w = await this.api.watch(c.handle, had); if (w.missing) { watched[c.id] = { ...w, ...mark }; continue; }
        w.face = await face(w.face, had?.face, FACE); const covers = {};
        for (const v of w.all.slice(0, 24)) covers[v.vid] = had?.covers?.[v.vid] || await picture(v.cover);
        for (const v of [...w.all, ...w.videos]) v.cover = covers[v.vid] || null;
        watched[c.id] = { ...w, covers, ...mark };
      } catch (e) { if (e.kind === 'login') throw e; console.error(e.message); }
    }
    this.box.set({ ...this.box.get(), watched });
  }
}
// Their pictures live behind links that run out after a few hours, so a copy is kept
async function picture(url) { const b = await load(url); return b ? 'asset:' + data.addPicture(b) : null; }
// Always the picture as it is now: without "no-store" Chromium answers with the copy it has kept for that address
async function load(url) {
  if (!url?.startsWith('https://')) return null;
  try { const r = await get(url, { cache: 'no-store' }); if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return null; const b = Buffer.from(await r.arrayBuffer()); return b.length && b.length < 8e6 ? b : null; } catch { return null; }
}
const get = (u, o) => net.fetch(TEST?.api ? TEST.api + '/' + encodeURIComponent(u) : u, { ...o, credentials: 'omit' }), live = (u, o) => get(u, { cache: 'no-store', ...o }); // live: numbers never come out of a cache

// A channel's own picture: fetched and compared every time, the picture of a watched channel every few hours (pace.js)
const face = (url, old, every) => faceOf(url, old, { load, every, keep: b => 'asset:' + data.addPicture(b), kept: id => fs.promises.readFile(path.join(data.pictures, path.basename(id.replace(/^asset:/, '')))).catch(() => null) });

async function retention(vid) {
  const { mine, curves = {} } = cache.get(), v = mine?.videos.find(x => x.vid === vid); if (!v) return null;
  if (curves[vid] && Date.now() - curves[vid].at < 12 * HOUR) return curves[vid].l;
  try { const l = await tube.retention(vid, v.at); cache.set({ ...cache.get(), curves: { ...cache.get().curves, [vid]: { at: Date.now(), l } } }); return l; }
  catch (e) { if (curves[vid]) return curves[vid].l; throw e; }
}

// The close look at one of his videos, or at his whole YouTube channel over the last n days (vid null)
async function detail(vid, n) {
  const { mine, details = {} } = cache.get(), v = vid && mine?.videos.find(x => x.vid === vid); if (!google.signedIn || !mine || (vid && !v)) return null;
  const key = vid || 'alle' + (+n || 0), had = details[key]; if (had && Date.now() - had.at < 3 * HOUR) return had;
  const from = vid ? v.at : +n ? Date.now() - n * 24 * HOUR : mine.days[0] ? mine.days[0].d + 'T12:00' : Date.now() - 365 * 24 * HOUR;
  try {
    const d = await tube.detail(vid, from), all = { ...cache.get().details, [key]: d };
    cache.set({ ...cache.get(), details: Object.fromEntries(Object.entries(all).sort(([, a], [, b]) => b.at - a.at).slice(0, 60)) }); return d;
  } catch (e) { if (had) return had; throw e; }
}

/* ---------- the iPhone ---------- */

// What the phone shows as figures. Nothing in it opens a door to a service.
let counted = [];
function numbers() {
  if (busy || scout.busy || Object.values(nets).some(n => n.busy)) return null;
  const from = [cache.get(), scout.box.get(), scout.trouble, data.all.log, trouble, google.hasClient, google.signedIn, ...Object.values(nets).flatMap(n => [n.box.get(), n.trouble, n.api.ready])];
  if (counted.at && from.every((x, k) => x === counted[k])) return counted.at; // nothing new since the last time
  const { busy: _, ...s } = state(), { curves = {}, details = {} } = cache.get(); counted = from;
  return counted.at = JSON.parse(JSON.stringify({ state: { ...s, busy: false }, curves: Object.fromEntries(Object.entries(curves).map(([k, c]) => [k, c.l])), details }));
}
function adopt(patches) {
  const before = watching(), ig = watching('ig'); data.saveMany(patches.map(([kind, id, , now]) => [kind, id, now])).catch(e => console.error(e)); say('adopt', patches); images?.soon();
  if (watching() !== before) setTimeout(sync); if (watching('ig') !== ig) setTimeout(() => nets.ig.sync());
}
// Small copies of pictures, made once and kept. A card does not need the full size, a face even less
const KNOWN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
let making = Promise.resolve(); const made = new Map();
function tiny(name, file, w) {
  const key = w + '-' + path.basename(name), at = path.join(data.pictures, 'klein'), to = path.join(at, key); if (made.has(key)) return made.get(key);
  const p = fs.promises.access(to).then(() => to, () => making = making.catch(() => {}).then(() => new Promise(ok => setTimeout(ok, 4))).then(async () => {
    const b = await fs.promises.readFile(file), i = nativeImage.createFromBuffer(b), { width, height } = i.getSize(), f = w / Math.min(width, height); if (!width || f >= .8) return file;
    await fs.promises.mkdir(at, { recursive: true }); const n = to + '.neu'; await fs.promises.writeFile(n, i.resize({ width: Math.round(width * f), quality: 'best' }).toJPEG(84)); await fs.promises.rename(n, to); return to;
  }));
  made.set(key, p); p.catch(() => made.delete(key)); return p;
}
// A painted picture without any tint, so that it stands among the others as if it had always been there
function grey(bytes) {
  const i = nativeImage.createFromBuffer(bytes); if (i.isEmpty()) return bytes; const b = i.toBitmap();
  for (let k = 0; k < b.length; k += 4) b[k] = b[k + 1] = b[k + 2] = (b[k] * 29 + b[k + 1] * 150 + b[k + 2] * 77) >> 8;
  return nativeImage.createFromBitmap(b, i.getSize()).toJPEG(88);
}
// A picture for a small screen
function small(bytes) { const i = nativeImage.createFromBuffer(bytes), { width, height } = i.getSize(); if (!width) return null; const f = Math.min(1, 720 / Math.min(width, height)); return f < 1 ? i.resize({ width: Math.round(width * f), quality: 'best' }).toJPEG(78) : bytes; }

/* ---------- the engine ---------- */

// A file from the folder of a video: zentrale://werk/<entry>/Vocal/SEC. 1.1 ….mp3. In pieces, so that sound and film can be wound forwards and back
const MEDIA = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.jpg': 'image/jpeg', '.png': 'image/png', '.srt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
async function piece(q, u) {
  const none = status => new Response('', { status }); let h;
  try {
    const [id, ...rest] = decodeURIComponent(u.pathname).slice(1).split('/'), i = engine.item(id), file = i && engine.folder.path(i, rest.join('/')), type = file && MEDIA[path.extname(file).toLowerCase()]; if (!type) return none(404);
    h = await fs.promises.open(file); const { size } = await h.stat(), r = /^bytes=(\d*)-(\d*)$/.exec(q.headers.get('range') || ''), from = !r ? 0 : r[1] ? +r[1] : Math.max(0, size - r[2]), to = r && r[1] && r[2] ? Math.min(+r[2], size - 1) : size - 1;
    if (r && (from > to || from >= size)) { await h.close(); return new Response('', { status: 416, headers: { 'content-range': `bytes */${size}` } }); }
    const headers = { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': String(to - from + 1), 'access-control-allow-origin': 'zentrale://app', ...(r && { 'content-range': `bytes ${from}-${to}/${size}` }) };
    if (!size) { await h.close(); return new Response('', { headers }); }
    return new Response(Readable.toWeb(h.createReadStream({ start: from, end: to })), { status: r ? 206 : 200, headers });
  } catch { h?.close().catch(() => {}); return none(404); }
}
// The window nobody sees in which pictures and films are put together (engine/studio.js)
function room(slot) {
  const w = new BrowserWindow({ show: false, width: 640, height: 360, skipTaskbar: true, webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } }), there = () => !w.isDestroyed();
  w.webContents.on('will-navigate', e => e.preventDefault()); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); if (TEST) w.webContents.on('console-message', e => e.level === 'error' && console.error('studio:', e.message));
  w.loadURL('zentrale://app/studio.html#' + slot);
  return { send: (name, x) => there() && w.webContents.send(name, x), close: () => there() && w.destroy(), gone: f => { w.on('closed', f); w.webContents.on('render-process-gone', () => there() && w.destroy()); } };
}
// As long as the engine works on something, the Mac does not fall asleep by itself. The screen may
let block = null;
const awake = on => { if (on === (block != null)) return; if (on) block = powerSaveBlocker.start('prevent-app-suspension'); else { powerSaveBlocker.stop(block); block = null; } };

/* ---------- the Central Station ---------- */

// The folder of the Central Station: the one chosen once, else the usual place. In a test only the one the test names, never the real one
function aos() {
  if (TEST) return TEST.aos;
  let chosen; try { chosen = JSON.parse(fs.readFileSync(path.join(dir, 'station.json'), 'utf8')).folder; } catch { /* none chosen */ }
  return typeof chosen === 'string' && Station.fits(chosen) ? chosen : path.join(app.getPath('home'), 'Central Station (AOS)', 'Central Station');
}
let station; const gitLast = lastCommit();
const theStation = () => { const root = aos(); if (station?.root !== root) { station = new Station(root, { last: gitLast }); werk = null; } return station; };
// The workshop of the apps works on the folders the station has found, never on a path the page names
let werk; const theWerk = () => { const s = theStation(); return werk ||= new Werkstatt(s); };
// Choosing the folder, also one that holds the folder
async function chooseStation() {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'], message: 'Wähle den Ordner „Central Station“' }); if (r.canceled) return null;
  const folder = [r.filePaths[0], path.join(r.filePaths[0], 'Central Station')].find(Station.fits); if (!folder) throw new Error('In diesem Ordner fehlen playbook.md und environment/.');
  fs.writeFileSync(path.join(dir, 'station.json'), JSON.stringify({ folder })); return theStation().look();
}
async function stationSays(what, x) {
  if (what === 'choose') return chooseStation();
  if (!aos()) return { ok: false, areas: [] };
  if (what === 'look') return theStation().look();
  if (what === 'create') return theStation().create(x);
  if (what === 'writeOrder') return theStation().writeOrder(x);
  if (what === 'readOrder') return theStation().readOrder(x);
  if (what !== 'show') throw new Error('Unbekannte Anfrage');
  const folder = x?.kind === 'code' ? await theStation().where('app', x?.id).then(d => d && theStation().folder(path.join(d, 'code'))) : await theStation().where(x?.kind, x?.id); if (!folder) throw new Error('Diesen Ordner gibt es nicht mehr.');
  if (TEST) { globalThis.SHOWN = folder; return; }
  const failed = await shell.openPath(folder); if (failed) throw new Error('Der Finder ließ sich nicht öffnen.');
}

// What the page may ask the workshop. Only ids and values, never paths
async function werkSays(what, x) {
  if (!aos()) throw new Error('Der Ordner der Central Station wurde nicht gefunden.');
  const w = theWerk(), id = x?.id;
  if (what === 'look') return w.look(id);
  if (what === 'match') return w.match(id, x?.seen);
  if (what === 'source') return w.source(id, x);
  if (what === 'setText') { quiet(id); return w.setText(x); }
  if (what === 'setColor') { quiet(id); return w.setColor(x); }
  if (what === 'undo') { quiet(id); return w.undo(x); }
  if (what === 'watch') return watchApp(id);
  if (what === 'unwatch') return watchApp(null);
  throw new Error('Unbekannte Anfrage');
}
// While a workshop is open, a change made outside (Claude Code, Codex, an editor, a new build) reaches it by itself
let watched = { id: null, list: [] }, still = 0;
const quiet = id => { if (watched.id === id) still = Date.now() + 900; }; // its own writes are shown by the page already
async function watchApp(id) {
  for (const w of watched.list) try { w.close(); } catch { /* gone */ }
  watched = { id, list: [] }; if (!id) return;
  const dir = await theStation().where('app', id); if (!dir) return;
  let timer; const tell = () => { clearTimeout(timer); timer = setTimeout(() => { if (watched.id === id && Date.now() > still) say('werkstatt', { id, changed: Date.now() }); }, 300); };
  for (const p of [dir, path.join(dir, 'code', 'src'), path.join(dir, 'code', 'dist'), path.join(dir, 'code', 'dist', 'assets')]) {
    try { const w = fs.watch(p, { persistent: false }, (_, name) => { if (!String(name || '').startsWith('.')) tell(); }); w.on('error', () => {}); watched.list.push(w); } catch { /* not there, nothing to watch */ }
  }
}
// zentrale://<app>.vorschau/…: the build of an app, served by the workshop. Its own origin, no preload, nothing from outside
const PREVIEW_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'";
const SHAPES = { ...KNOWN, '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
async function preview(u) {
  const id = u.host.slice(0, -'.vorschau'.length), head = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': PREVIEW_CSP };
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(id)) return new Response('', { status: 404 });
  if (u.pathname === '/__station__/frame.js') return fs.promises.readFile(path.join(PAGE, 'js', 'werkstatt-frame.js')).then(b => new Response(b, { headers: { ...head, 'content-type': KNOWN['.js'] } }));
  const q = u.searchParams, frame = {};
  if (['de', 'en'].includes(q.get('lang'))) frame.lang = q.get('lang');
  if (['light', 'dark', 'system'].includes(q.get('theme'))) frame.theme = q.get('theme');
  if (/^[\w.:-]{1,60}$/.test(q.get('key') || '')) frame.key = q.get('key');
  const r = await theWerk().serve(id, u.pathname, frame).catch(() => ({ status: 500 }));
  if (r.status) return new Response('', { status: r.status, headers: head });
  const type = r.type || SHAPES[path.extname(r.file || '').toLowerCase()] || 'application/octet-stream';
  const headers = { ...head, 'content-type': type };
  if (r.body != null) return new Response(r.body, { headers });
  const file = await net.fetch(pathToFileURL(r.file).toString()); return new Response(file.body, { status: file.status, headers });
}

/* ---------- start ---------- */

function begin() {
  if (TEST && !MAC) safeStorage.setUsePlainTextEncryption(true);
  dir = app.getPath('userData'); data = new Data(dir);
  const open = u => TEST?.api ? net.fetch(TEST.api + '/consent?' + u.split('?')[1]) : shell.openExternal(u);
  google = new Google({ vault: vault('google'), fetch: live, open });
  nets.tt = new Net('tiktok', new TikTok({ vault: vault('tiktok'), fetch: live, open })); nets.ig = new Net('instagram', new Instagram({ vault: vault('instagram'), fetch: live }));
  tube = new YouTube(google);
  scout = new Scout({ tube, box: shelf('radar'), entries: () => data.all, numbers: () => cache.get(), tell: x => { say('radar', x); if (!x.busy) phone?.soon(1500); } });
  phone = new Phone({ vault: vault('iphone'), mem: shelf('abgleich'), fetch: get, data, numbers, adopt, tell: say, small, ...(TEST && { pause: 20 }) });
  images = new Images({ vault: vault('bilder'), mem: shelf('bilder'), fetch: get, items: () => data.all.items.filter(i => !engine?.covers(i)), save: b => data.addPicture(grey(b)), done: (was, now) => { adopt([['items', was.id, was, now]]); phone.soon(); }, tell: s => say('images', s), ...(TEST && { pause: 60 }) });
  update = new Update({ Z, fetch: get, tell: n => say('update', n) });
  engine = new Engine({ dir, base: path.join(TEST ? path.join(dir, 'Filme') : app.getPath('videos'), 'Content-Zentrale'), data, adopt: l => { adopt(l); phone.soon(); }, vault, shelf, fetch: get, images, room, picture: b => data.addPicture(b), grey, fit: (b, side) => { const i = nativeImage.createFromBuffer(b), { width, height } = i.getSize(), f = side / Math.max(width, height); return f < 1 ? i.resize(width > height ? { width: side } : { height: side }).toJPEG(86) : i.toJPEG(90); },
    say: (name, x) => { if (name === 'jobs') awake(x.some(j => j.state === 'running')); say(name, x); }, seen: () => ({ radar: data.all.radar, found: scout.box.get(), numbers: cache.get(), nets: Object.fromEntries(Object.entries(nets).map(([p, n]) => [p, n.api.ready ? n.box.get() : null])) }), youtube: async id => (await tube.videos([id]))[0], show: (p, file) => TEST ? undefined : file ? shell.showItemInFolder(p) : shell.openPath(p), ...(TEST && { abo: { paths: TEST.abo ? [TEST.abo] : [], shell: null }, rest: [80, 80, 80, 80], retries: 0, calm: 60 }) });
  data.after = (list, before) => engine.changed(list, before); if (TEST) globalThis.ENGINE = engine;
  app.setAboutPanelOptions({ applicationVersion: Z.version, version: '', credits: 'Symbole der Seitenleiste: Bharat Icons und Magnific, www.flaticon.com' });
  { const i = nativeImage.createFromPath(path.join(PAGE, 'img/icon.png')); if (!i.isEmpty()) app.dock?.setIcon(i); } // so an update can bring a new icon too

  protocol.handle('zentrale', q => {
    const u = new URL(q.url); if (u.host === 'werk') return piece(q, u); if (u.host.endsWith('.vorschau')) return preview(u); const rel = decodeURIComponent(u.pathname), [root, name] = u.host === 'bild' ? [data.pictures, rel] : [PAGE, rel === '/' ? '/index.html' : rel];
    const file = path.join(root, name);
    if (!['app', 'bild'].includes(u.host) || !file.startsWith(root + path.sep)) return new Response('', { status: 404 });
    if (u.host === 'app' && KNOWN[path.extname(file)]) return fs.promises.readFile(file).then(b => new Response(b, { headers: { 'content-type': KNOWN[path.extname(file)] } }), () => new Response('', { status: 404 }));
    const w = +u.searchParams.get('w'); if (u.host === 'bild' && [96, 480].includes(w)) return tiny(name, file, w).then(f => net.fetch(pathToFileURL(f).toString(), {})).catch(() => new Response('', { status: 404 }));
    if (u.host === 'bild') return fs.promises.readFile(file).then(b => new Response(b, { headers: { 'content-type': b[0] === 0x89 ? 'image/png' : b[0] === 0x52 ? 'image/webp' : 'image/jpeg', 'access-control-allow-origin': 'zentrale://app' } }), () => new Response('', { status: 404 }));
    return net.fetch(pathToFileURL(file).toString()).catch(() => new Response('', { status: 404 }));
  });
  session.defaultSession.setPermissionRequestHandler((_, what, ok) => ok(what === 'fullscreen')); // the big picture of a finished video, nothing else

  const answer = (name, f) => ipcMain.handle(name, async (e, ...a) => {
    if (e.senderFrame !== e.sender.mainFrame || !e.senderFrame?.url.startsWith('zentrale://app/')) return { ok: false, message: 'Nicht erlaubt' };
    try { return { ok: true, v: await f(...a) }; } catch (x) { return { ok: false, message: x.message, kind: x.kind }; }
  });
  answer('update', async () => { try { const state = await update.look(); return { state, version: state === 'new' ? update.ready : Z.version }; } catch (e) { throw new Error(unlucky(e)); } });
  answer('restart', () => { app.relaunch(); app.quit(); });
  answer('load', () => (Z.ready(), { news: update.news(), waits: update.ready, all: data.all, restored: data.restored, yt: state(), phone: phone.state(), images: images.state(), engine: engine.state(), jobs: engine.jobs.state(), full: win.isFullScreen() }));
  answer('engine', (part, what, ...a) => engine.call(part, what, ...a));
  answer('save', async (kind, id, entry) => { const chans = kind === 'channels', before = chans && watching(), ig = chans && watching('ig'), done = data.save(kind, id, entry); if (chans && watching() !== before) sync(); if (chans && watching('ig') !== ig && nets.ig.api.looks) nets.ig.sync(); phone.soon(); images.soon(); await done; });
  answer('saveMany', list => { phone.soon(); images.soon(); return data.saveMany(list); });
  answer('phone', async (what, x) => { if (what === 'connect') await phone.connect(x); else if (what === 'off') phone.disconnect(); else if (what === 'code') return phone.code(); else if (what === 'look') return phone.look(); else if (what === 'run') await phone.run(); return phone.state(); });
  answer('images', async (what, x) => { if (what === 'connect') { await images.connect(x); engine.jobs.wake(['login']); } else if (what === 'off') images.disconnect(); else if (what === 'later') images.later(); return images.state(); });
  answer('picture', bytes => { if (bytes.byteLength > 3e7) throw new Error('Das Bild ist zu groß.'); return data.addPicture(bytes); });
  answer('sync', p => { if (nets[p]) nets[p].sync(); else sync(); });
  answer('radar', () => { if (google.signedIn) scout.run(); });
  answer('connect', async (p, input) => { const n = nets[p]; if (!n) throw new Error('Unbekannter Dienst'); await n.api.connect(input); n.trouble = null; win?.show(); app.focus({ steal: true }); n.sync(); });
  answer('disconnect', p => { const n = nets[p]; if (!n) return; n.api.disconnect(); n.trouble = null; say('yt', state()); });
  answer('copy', text => clipboard.writeText(String(text).slice(0, 60000)));
  answer('client', text => { google.setClient(String(text)); say('yt', state()); });
  answer('signIn', async () => { await google.signIn(); trouble = null; win?.show(); app.focus({ steal: true }); sync(); });
  answer('signOut', () => { google.signOut(); cache.set({}); scout.clear(); trouble = null; say('yt', state()); });
  answer('retention', retention); answer('detail', detail);
  answer('open', url => openOutside(url));
  answer('station', stationSays);
  answer('werkstatt', werkSays);

  menu(); window(); data.backup(); engine.start();
  if (data.restored) dialog.showMessageBox(win, { type: 'info', message: 'Deine Einträge wurden wiederhergestellt', detail: `Die gespeicherte Datei war nicht lesbar. Die Zentrale zeigt jetzt den Stand vom ${data.restored.split('-').reverse().join('.')}. Die alte Datei liegt noch im Datenordner.` });
  if (MAC && app.isPackaged && !app.isInApplicationsFolder()) offerInstall();
  syncIfOld(true); images.soon(TEST ? 60 : 5e3); setTimeout(lookQuietly, TEST ? 500 : 8e3);
  setInterval(() => { syncIfOld(); images.soon(); lookAround(); lookQuietly(); }, 5 * 6e4); // checks often, fetches what is due, also with the window closed
  setInterval(() => { if (Date.now() - phone.at > (win && !win.isDestroyed() && win.isFocused() ? 25e3 : 5 * 6e4)) phone.run(); }, 3e4); setTimeout(() => phone.run(), TEST ? 300 : 3e3);
  powerMonitor.on('resume', () => setTimeout(() => syncIfOld(true), 15e3));
}
const lookQuietly = () => { if (Date.now() - update.at > HOUR) update.look().catch(() => {}); };
const unlucky = e => e.kind || /^net::/.test(e.message) || /^(Timeout|Abort)Error$/.test(e.name) ? 'Keine Verbindung zu GitHub.' : e.message;
async function lookNow() {
  const tell = (message, detail) => dialog.showMessageBox({ type: 'info', message, detail });
  try {
    const a = await update.look();
    if (a === 'same') tell('Du hast die neueste Fassung.', `Content-Zentrale ${Z.version}`);
    else if (a === 'install') tell('Diese Aktualisierung braucht eine neue Installation.', 'Lade die App einmal neu herunter und ersetze sie im Ordner „Programme“. Deine Einträge bleiben.');
  } catch (e) { tell('Gerade nichts gefunden', unlucky(e)); }
}
const watching = (p = 'yt') => data.all.channels.filter(c => !c.own && c.p === p).map(c => c.handle).sort().join();

function offerInstall() {
  const k = dialog.showMessageBoxSync(win, { type: 'question', message: 'In den Ordner „Programme“ verschieben?', detail: 'Dort findest du die Content-Zentrale im Launchpad und über die Suche. Sie startet danach neu.', buttons: ['Verschieben', 'Nicht jetzt'], defaultId: 0, cancelId: 1 });
  if (k === 0) try { app.moveToApplicationsFolder(); } catch { dialog.showMessageBox(win, { type: 'warning', message: 'Das Verschieben hat nicht geklappt', detail: 'Zieh die App bitte im Finder selbst in den Ordner „Programme“.' }); }
}

const OUTSIDE = /^https:\/\/((www|studio)\.)?(youtube\.com|socialblade\.com|instagram\.com|tiktok\.com|console\.cloud\.google\.com|developers\.tiktok\.com|developers\.facebook\.com|github\.com|dash\.cloudflare\.com|platform\.claude\.com|elevenlabs\.io|aistudio\.google\.com|myaccount\.google\.com)\//;
function openOutside(url) { if (OUTSIDE.test(url) || (/^https:\/\//.test(url) && engine.agent.said(url)) || (/^https:\/\//.test(url) && data.all.items.some(i => i.sources?.some(s => s.url === url)))) return TEST ? undefined : shell.openExternal(url); throw new Error('Diese Adresse öffnet die Zentrale nicht.'); }

function window() {
  const spot = path.join(dir, 'fenster.json'); let b = {}; try { b = JSON.parse(fs.readFileSync(spot, 'utf8')); } catch { /* first start */ }
  const { screen } = require('electron'), seen = b.width && screen.getAllDisplays().some(d => b.x < d.workArea.x + d.workArea.width - 80 && b.x + b.width > d.workArea.x + 80 && b.y >= d.workArea.y - 10 && b.y < d.workArea.y + d.workArea.height - 80);
  win = new BrowserWindow({
    width: b.width || 1360, height: b.height || 880, ...(seen && { x: b.x, y: b.y }), minWidth: 820, minHeight: 600, show: false, title: 'Content-Zentrale', backgroundColor: '#000000',
    titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 25 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: true },
  });
  win.webContents.setWindowOpenHandler(({ url, referrer }) => { if (/\.vorschau\//.test(referrer?.url || '')) return { action: 'deny' }; try { openOutside(url); } catch { /* stays closed */ } return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('zentrale://app/')) e.preventDefault(); });
  // the preview of an app stays a preview: its frame never goes anywhere else, and opens nothing
  win.webContents.on('will-frame-navigate', e => { if (!e.isMainFrame && !/^zentrale:\/\/[a-z0-9-]+\.vorschau\//.test(e.url)) e.preventDefault(); });
  win.on('enter-full-screen', () => say('full', true)); win.on('leave-full-screen', () => say('full', false));
  if (!MAC) win.on('closed', () => app.quit()); // the studio's hidden windows do not keep it alive
  win.on('close', () => { try { fs.writeFileSync(spot, JSON.stringify(win.getNormalBounds())); } catch { /* next time in the middle */ } });
  win.on('focus', () => { syncIfOld(true); if (Date.now() - phone.at > 5e3) phone.run(); if (Date.now() - update.at > 10 * 6e4) update.look().catch(() => {}); });
  win.once('ready-to-show', () => win.show());
  // ?station: the page begins with the home page. It knows that from its address, so that Content does not show first
  win.loadURL(TEST && !TEST.aos ? 'zentrale://app/' : 'zentrale://app/?station');
}

app.on('activate', () => { if (data && (!win || win.isDestroyed())) window(); });
app.on('second-instance', () => { if (!win || win.isDestroyed()) window(); else { win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (!MAC) app.quit(); }); // on the Mac it goes on fetching numbers until one quits it

// What was typed last still goes to the phone, and a recording that is on its way still arrives, but quitting never takes long
let leaving = false;
app.on('quit', () => { try { engine?.end(); } catch (e) { console.error(e); } for (const p of [data?.pen, ...pens]) try { p?.end(); } catch (e) { console.error(e); } });
app.on('will-quit', e => {
  if (leaving) return; const l = [engine?.leave(8000), phone?.on && (phone.waiting || phone.busy) && Promise.race([phone.run(), new Promise(ok => setTimeout(ok, 4000))])].filter(Boolean); if (!l.length) return;
  e.preventDefault(); leaving = true; Promise.allSettled(l).finally(() => app.quit());
});

function menu() {
  const tell = what => () => { if (!win || win.isDestroyed()) { window(); win.webContents.once('did-finish-load', () => setTimeout(() => say('menu', what), 400)); } else { win.show(); say('menu', what); } };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Content-Zentrale', submenu: [
      { role: 'about', label: 'Über Content-Zentrale' }, { label: 'Nach Aktualisierung suchen …', click: () => lookNow() }, { type: 'separator' },
      { label: 'Zahlen jetzt aktualisieren', accelerator: 'CmdOrCtrl+R', click: () => syncAll() },
      { label: 'Verbindungen …', click: tell('connect') }, { label: 'iPhone …', click: tell('phone') },
      { label: 'Datenordner zeigen', click: () => shell.openPath(dir) }, { type: 'separator' },
      { role: 'hide', label: 'Content-Zentrale ausblenden' }, { role: 'hideOthers', label: 'Andere ausblenden' }, { role: 'unhide', label: 'Alle einblenden' }, { type: 'separator' },
      { role: 'quit', label: 'Content-Zentrale beenden' }] },
    { label: 'Ablage', submenu: [{ label: 'Neues Video oder neue Idee', accelerator: 'CmdOrCtrl+N', click: tell('create') }, { label: 'Neuer Tab', accelerator: 'CmdOrCtrl+T', click: tell('tab') }, { type: 'separator' },
      // as in a browser: the page closes its tab, or the window when only the house is left
      { label: 'Tab schließen', accelerator: 'CmdOrCtrl+W', click: () => say('menu', 'close') }, { role: 'close', label: 'Fenster schließen', accelerator: 'CmdOrCtrl+Shift+W' }] },
    { label: 'Bearbeiten', submenu: [{ role: 'undo', label: 'Widerrufen' }, { role: 'redo', label: 'Wiederholen' }, { type: 'separator' }, { role: 'cut', label: 'Ausschneiden' }, { role: 'copy', label: 'Kopieren' }, { role: 'paste', label: 'Einsetzen' }, { role: 'selectAll', label: 'Alles auswählen' }, { type: 'separator' }, { label: 'Suchen', accelerator: 'CmdOrCtrl+K', click: tell('search') }] },
    { label: 'Darstellung', submenu: [
      ...[['start', 'Start'], ['make', 'Create'], ['plan', 'Plan'], ['analyse', 'Analyse'], ['radar', 'Radar'], ['engine', 'Engine']].map(([id, label], k) => ({ label, accelerator: `CmdOrCtrl+${k + 1}`, click: tell(id) })), { type: 'separator' },
      { label: 'Beispiel ein- oder ausblenden', click: tell('demo') }, { label: 'Claude ein- oder ausblenden', accelerator: 'CmdOrCtrl+J', click: tell('agent') }, { type: 'separator' },
      { role: 'resetZoom', label: 'Originalgröße' }, { role: 'zoomIn', label: 'Vergrößern' }, { role: 'zoomOut', label: 'Verkleinern' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Vollbild' },
      ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }])] },
    { label: 'Fenster', role: 'windowMenu' },
  ]));
}
