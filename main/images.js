// Placeholder pictures for everything that has none yet, painted by an AI from the title.
// Cloudflare gives 10,000 "neurons" a day for nothing. A picture takes about 160, so the app stops at forty and never costs anything.
// One picture after the other, never over one that exists. Knows nothing of Electron, so it can be tested.
const crypto = require('node:crypto');
const API = 'https://api.cloudflare.com/client/v4', MINUTE = 6e4, HOUR = 36e5, A_DAY = 40;
// The second one is asked when Cloudflare no longer has the first. It only paints squares, the card crops them.
const MODELS = ['@cf/black-forest-labs/flux-2-klein-4b', '@cf/black-forest-labs/flux-1-schnell'];
const fault = (kind, message, more) => Object.assign(new Error(message), { kind, ...more });
const utcDay = t => new Date(t).toISOString().slice(0, 10), nextDay = t => Date.parse(utcDay(t)) + 864e5;

/* ---------- what is asked for ---------- */

// The subject comes first, the model listens to the beginning most. Two things it would take literally are taken out:
// words in quotation marks end up as writing in the picture, and "Your Life as a Pawn" is about the pawn.
// What must not be there is described the other way round, because the model has no ear for "no".
const bare = (t, max) => String(t || '').replace(/["“”„«»‹›]/g, '').replace(/#\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
function wish(i) {
  const clip = i.kind === 'clip', title = bare(i.title, 160).replace(/^your life as (?=an? |the )/i, '').replace(/^your life (?=in |inside )/i, '').replace(/[.?!]+$/, ''), more = bare(i.premise || (i.quote !== i.title && i.quote), 280);
  return [
    `${title}.`,
    'A literal, simple scene of this, reduced to one strong object or one lone anonymous person, seen from behind or as a dark silhouette in a long coat.',
    more && `The thought behind it: ${more}`,
    'Black and white cinematic film still, monochrome, high contrast, fine 35mm film grain.',
    'A single hard light source, deep black shadows, most of the frame is empty black space.',
    clip ? 'Vertical composition, the subject stands small in the lower half, tall darkness above it.' : 'Wide composition, the subject stands in the right half, empty darkness on the left.',
    'Quiet, still, mysterious, dignified. Everyone is fully clothed, calm and unhurt, faces stay hidden in shadow. All surfaces are plain and unmarked.',
  ].filter(Boolean).join(' ');
}
function form(fields) {
  const b = 'zentrale' + crypto.randomBytes(12).toString('hex');
  return { headers: { 'content-type': 'multipart/form-data; boundary=' + b }, body: Object.entries(fields).map(([k, v]) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`).join('') + `--${b}--\r\n` };
}
const SHAPES = { long: [1280, 720], clip: [720, 1280] };
const orders = [
  i => form({ prompt: wish(i), width: SHAPES[i.kind === 'clip' ? 'clip' : 'long'][0], height: SHAPES[i.kind === 'clip' ? 'clip' : 'long'][1], seed: crypto.randomInt(1, 2 ** 31) }),
  i => ({ headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: wish(i).slice(0, 2048), steps: 4 }) }),
];

/* ---------- what comes back ---------- */

const isPicture = b => b.length > 100 && ((b[0] === 0xff && b[1] === 0xd8) || b.readUInt32BE(0) === 0x89504e47 || b.toString('latin1', 8, 12) === 'WEBP');
// Codes from developers.cloudflare.com/workers-ai/platform/errors. 4006 stands nowhere, but comes for a used-up quota as well.
function why(status, d, after) {
  const codes = (d?.errors || []).map(e => +e.code), has = (...l) => l.some(c => codes.includes(c)), text = (d?.errors || []).map(e => e.message).join(' ');
  if (has(3036, 4006) || (status === 429 && /neuron|free allocation/i.test(text))) return fault('quota', 'Das kostenlose Kontingent von heute ist aufgebraucht.');
  if (has(5007, 3042, 5028, 5035, 5018, 3041, 5016) || status === 410) return fault('model', 'Cloudflare bietet dieses Bildmodell nicht mehr kostenlos an.');
  if (has(3023)) return fault('login', 'Cloudflare hat Workers AI für dein Konto gesperrt.');
  if (status === 401 || status === 403 || has(10000, 9109, 1000, 6003, 6111, 7003, 7000)) return fault('login', 'Cloudflare nimmt den Schlüssel nicht mehr an.');
  if (status === 429 || status === 408 || status >= 500 || has(3040)) return fault('later', 'Cloudflare ist gerade überlastet.', { after });
  return fault('refused', 'Cloudflare malt dazu kein Bild.');
}

class Images {
  // vault: encrypted box for the key. mem: plain box for the day's count and pauses. items(): all entries of one's own.
  // save(bytes): stores a picture and answers its name. done(before, after): an entry has its picture. tell(state): something changed.
  constructor({ vault, mem, fetch, items, save, done, tell = () => {}, clock = Date.now, pause = 1200 }) { Object.assign(this, { vault, mem, fetch, items, save, done, tell, clock, pause, now: null, busy: null, trouble: null, rest: 0, fails: 0, model: 0, timer: null }); }
  get on() { const v = this.vault.get(); return !!(v.token && v.account); }
  note(more) { this.mem.set({ ...this.mem.get(), ...more }); }
  get painted() { const m = this.mem.get(); return m.day === utcDay(this.clock()) ? m.n || 0 : 0; }
  // Until when nothing is painted: the day's quota (kept, also over a restart) or a short breather
  get until() { const t = Math.max(this.mem.get().until || 0, this.rest); return t > this.clock() ? t : 0; }
  state() {
    const m = this.mem.get(), said = m.refused || {}, no = this.items().find(i => !i.cover && said[i.id] === i.title);
    return { on: this.on, now: this.now, later: !!m.later, until: this.until, painted: this.painted, trouble: this.trouble || (no ? { kind: 'refused', text: `Zu „${no.title}“ malt Cloudflare kein Bild. Ein anderer Titel hilft.` } : null) };
  }

  /* ---------- the key ---------- */

  // Key and account may come in either field, or together inside a copied command
  async connect(input) {
    const typed = `${input?.token || ''} ${input?.account || ''}`, account = /(?<![\w-])[0-9a-f]{32}(?![\w-])/i.exec(typed)?.[0], token = typed.match(/[\w-]{36,}/g)?.[0];
    if (!token) throw new Error(typed.trim() ? 'Das ist nicht der ganze Schlüssel von Cloudflare. Kopiere ihn noch einmal mit „Copy API Token“.' : 'Es fehlt noch der Schlüssel von Cloudflare.');
    const look = async path => { let r; try { r = await this.fetch(API + path, { headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(30e3) }); } catch { throw new Error('Keine Verbindung zu Cloudflare.'); } const d = await r.json().catch(() => null); if (r.status >= 500) throw new Error('Cloudflare antwortet gerade nicht. Versuche es gleich noch einmal.'); return { ok: r.ok && d?.success !== false, d }; };
    // A key made with the template may paint, but often not tell whose it is
    const ids = account ? [account] : ((await look('/accounts?per_page=50')).d?.result || []).map(a => a.id);
    if (!ids.length) throw fault('account', 'Es fehlt noch die Account ID. Sie steht auf derselben Seite wie der Schlüssel.');
    for (const id of ids) if ((await look(`/accounts/${id}/ai/models/search?per_page=1`)).ok) {
      this.vault.set({ token, account: id }); this.trouble = null; this.rest = this.fails = this.model = 0; this.note({ until: 0, refused: {} }); this.soon(0); return;
    }
    throw new Error('Cloudflare kennt diesen Schlüssel nicht, oder die Account ID gehört nicht dazu. Kopiere beides noch einmal.');
  }
  disconnect() { clearTimeout(this.timer); this.vault.set({}); this.trouble = null; this.rest = 0; this.note({ until: 0, refused: {} }); this.tell(this.state()); }
  later() { this.note({ later: true }); this.tell(this.state()); }

  /* ---------- the queue ---------- */

  // Wanted: an idea or something in production without a picture, or with a painted one that shall be another (paint).
  // drawn holds the name of the painted picture, so a picture of one's own is never taken for a painted one.
  wants(i) { return ['idea', 'work'].includes(i.state) && !!bare(i.title) && (i.cover ? !!i.paint && i.drawn === i.cover : true); }
  next() {
    const no = this.mem.get().refused || {}, list = this.items().filter(i => this.wants(i) && (i.paint || no[i.id] !== i.title)).reverse();
    return list.sort((a, b) => !!b.paint - !!a.paint || ((a.made || '') < (b.made || '') ? 1 : (a.made || '') > (b.made || '') ? -1 : 0))[0];
  }
  soon(ms = this.pause) { if (!this.on) return; clearTimeout(this.timer); this.timer = setTimeout(() => { this.run().catch(e => console.error(e)); }, ms); this.timer.unref?.(); }
  run() {
    if (this.busy) return this.busy;
    return this.busy = (async () => { let i; while (this.on && !this.until && this.trouble?.kind !== 'login' && (i = this.next())) await this.one(i); })().finally(() => { this.busy = null; if (this.now) { this.now = null; this.tell(this.state()); } });
  }
  async one(i) {
    if (this.painted >= A_DAY) { this.trouble = { kind: 'quota', text: `Für heute sind ${A_DAY} Bilder gemalt.` }; this.note({ until: nextDay(this.clock()) + 2 * MINUTE }); this.tell(this.state()); return; }
    this.now = i.id; this.tell(this.state());
    try {
      const bytes = await this.ask(i), is = this.items().find(x => x.id === i.id); this.fails = 0; this.trouble = null; this.note({ day: utcDay(this.clock()), n: this.painted + 1 });
      if (is && this.wants(is)) { const cover = 'asset:' + this.save(bytes), { paint, ...rest } = is; this.done(is, { ...rest, cover, drawn: cover }); } // else it is gone, or he was faster
    } catch (e) {
      if (!e.kind) console.error(e);
      if (e.kind === 'refused') { this.note({ refused: { ...this.mem.get().refused, [i.id]: i.title } }); const is = this.items().find(x => x.id === i.id); if (is?.paint) { const { paint, ...rest } = is; this.done(is, rest); } }
      else {
        this.trouble = { kind: e.kind || 'other', text: e.kind ? e.message : 'Das Bild ließ sich nicht speichern.' };
        if (e.kind === 'quota') this.note({ until: nextDay(this.clock()) + 2 * MINUTE });
        else if (e.kind !== 'login') { if (e.kind === 'model') this.model = 0; const ms = e.kind === 'model' ? 6 * HOUR : Math.max(e.after || 0, [20e3, 2 * MINUTE, 10 * MINUTE, HOUR][Math.min(this.fails++, 3)]); this.rest = this.clock() + ms; this.soon(ms + 50); }
      }
    }
    this.now = null; this.tell(this.state());
  }
  async ask(i) {
    const { token, account } = this.vault.get();
    for (;; this.model++) {
      const { headers, body } = orders[this.model](i); let r;
      try { r = await this.fetch(`${API}/accounts/${account}/ai/run/${MODELS[this.model]}`, { method: 'POST', headers: { ...headers, authorization: 'Bearer ' + token }, body, signal: AbortSignal.timeout(2 * MINUTE) }); }
      catch { throw fault('later', 'Keine Verbindung zu Cloudflare.'); }
      const json = /json/.test(r.headers.get('content-type') || ''), d = json ? await r.json().catch(() => null) : null;
      if (r.ok && d?.success !== false) {
        const x = d?.result?.image || d?.image || d?.result, b = json ? Buffer.from(String(x || '').replace(/^data:[^,]*,/, ''), 'base64') : Buffer.from(await r.arrayBuffer());
        if (isPicture(b)) return b; throw fault('later', 'Cloudflare hat kein lesbares Bild geschickt.');
      }
      const e = why(r.status, d, 1000 * (+r.headers.get('retry-after') || 0)); if (e.kind !== 'model' || !MODELS[this.model + 1]) throw e;
    }
  }
}
module.exports = { Images, wish, why, MODELS, A_DAY };
