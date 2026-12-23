// ElevenLabs: voices, speech with the time of every word, sound effects and music. elevenlabs.io/docs/api-reference, December 2026.
// Knows nothing of Electron, so it can be tested.
const { fault } = require('./fault.js');
const API = 'https://api.elevenlabs.io', MODEL = 'eleven_v4', SOUND = 'eleven_text_to_sound_v3', MUSIC = 'music_v2_5', MINUTE = 6e4;

async function why(r) {
  const d = await r.json().catch(() => null), x = d?.detail, code = x?.status || x?.code || x?.type || '', said = `${code} ${typeof x === 'string' ? x : x?.message || ''}`.toLowerCase();
  if (/quota|credit|insufficient/.test(said)) return fault('quota', 'Dein Guthaben bei ElevenLabs ist aufgebraucht.');
  if (r.status === 402 || /payment|subscription|upgrade|plan/.test(said)) return fault('money', 'Dafür reicht dein Tarif bei ElevenLabs nicht.');
  if (r.status === 401) return /permission/.test(said) ? fault('login', 'Dem Schlüssel von ElevenLabs fehlt ein Recht.') : fault('login', 'ElevenLabs nimmt den Schlüssel nicht mehr an.');
  if (r.status === 403) return fault('login', 'Dem Schlüssel von ElevenLabs fehlt ein Recht.');
  if (r.status === 429 || r.status >= 500) return fault('later', 'ElevenLabs ist gerade überlastet.', { after: 1000 * (+r.headers.get('retry-after') || 0) });
  if (r.status === 404) return fault('refused', 'Diese Stimme gibt es bei ElevenLabs nicht mehr.');
  return fault('refused', 'ElevenLabs konnte damit nichts anfangen.', { detail: said });
}
// Characters with times become words with times. What stands in [brackets] is a direction and is not spoken
function wordsOf(a) {
  if (!a) return []; const out = []; let w = '', from = 0, to = 0, off = 0;
  const end = () => { if (w) out.push([w, +from.toFixed(3), +to.toFixed(3)]); w = ''; };
  a.characters.forEach((c, k) => { if (c === '[') { end(); off++; } else if (c === ']' && off) off--; else if (off) return; else if (/\s/.test(c)) end(); else { if (!w) from = a.character_start_times_seconds[k]; w += c; to = a.character_end_times_seconds[k]; } }); end(); return out;
}

/* ---------- sound files ---------- */

const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }, BITS = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
// The frame of an mp3 that begins at k: how many samples it holds and how many bytes it takes
function frameAt(b, k) {
  if (k + 4 > b.length || b[k] !== 255 || (b[k + 1] & 224) !== 224) return null; const v = b[k + 1] >> 3 & 3, rate = RATES[v]?.[b[k + 2] >> 2 & 3], kbit = (BITS[v] || BITS[2])[b[k + 2] >> 4];
  if (!rate || !kbit || (b[k + 1] >> 1 & 3) !== 1) return null; const n = v === 3 ? 1152 : 576; return { n, rate, size: Math.floor(n * 125 * kbit / rate) + (b[k + 2] >> 1 & 1), side: (v === 3 ? (b[k + 3] >> 6 === 3 ? 17 : 32) : b[k + 3] >> 6 === 3 ? 9 : 17) + 4 };
}
// All frames with sound in them, without tags and without the first one that only tells about the others. cut: samples to leave out at both ends, as that first one says
function framesOf(b) {
  const list = []; let k = b.toString('latin1', 0, 3) === 'ID3' ? 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) : 0, rate = 0, n = 0, cut = 0;
  while (k + 4 <= b.length) {
    const f = frameAt(b, k); if (!f || (!list.length && k + f.size < b.length && !frameAt(b, k + f.size))) { k++; continue; } // noise that only looks like a frame has none behind it
    const at = k + f.side, tag = !rate && /^(Xing|Info)$/.test(b.toString('latin1', at, at + 4)); if (tag) { const h = b.readUInt32BE(at + 4), p = at + 8 + (h & 1 ? 4 : 0) + (h & 2 ? 4 : 0) + (h & 4 ? 100 : 0) + (h & 8 ? 4 : 0) + 21; if (/^La/i.test(b.toString('latin1', p - 21, p - 19)) && p + 3 <= b.length) cut = (b[p] << 4 | b[p + 1] >> 4) + ((b[p + 1] & 15) << 8 | b[p + 2]); }
    else { list.push(b.subarray(k, k + f.size)); n += f.n; } rate = f.rate; k += f.size;
  }
  return { list, dur: rate ? Math.max(0, n - cut) / rate : 0 };
}
// 'mp3', 'wav', 'm4a' or null, by what is in the file and not by its name
const kindOf = b => { const t = (from, to) => b.toString('latin1', from, to); return t(0, 4) === 'RIFF' && t(8, 12) === 'WAVE' ? 'wav' : t(4, 8) === 'ftyp' ? 'm4a' : t(0, 3) === 'ID3' || (b[0] === 255 && (b[1] & 224) === 224) ? 'mp3' : null; };
// How long a sound really is, in seconds: an mp3 is counted frame by frame, wav and m4a say it themselves. 0: cannot be read
function lengthOf(b) {
  const kind = kindOf(b); if (kind === 'mp3') return framesOf(b).dur;
  if (kind === 'wav') { let per = 0; for (let k = 12; k + 8 <= b.length;) { const name = b.toString('latin1', k, k + 4), size = b.readUInt32LE(k + 4); if (name === 'fmt ' && k + 20 <= b.length) per = b.readUInt32LE(k + 16); if (name === 'data') return per ? Math.min(size || Infinity, b.length - k - 8) / per : 0; k += 8 + size + (size & 1); } return 0; }
  const look = (from, to, name) => { for (let k = from; k + 8 <= to;) { let size = b.readUInt32BE(k), head = 8; if (size === 1 && k + 16 <= to) { size = Number(b.readBigUInt64BE(k + 8)); head = 16; } if (!size) size = to - k; if (size < head) return null; if (b.toString('latin1', k + 4, k + 8) === name) return [k + head, Math.min(to, k + size)]; k += size; } return null; };
  const moov = kind && look(0, b.length, 'moov'), head = moov && look(...moov, 'mvhd'); if (!head || head[1] - head[0] < 20) return 0; const k = head[0], long = b[k] === 1; if (long && head[1] - k < 32) return 0;
  const scale = b.readUInt32BE(k + (long ? 20 : 12)); return scale ? (long ? Number(b.readBigUInt64BE(k + 24)) : b.readUInt32BE(k + 16)) / scale : 0;
}

class Eleven {
  constructor({ vault, fetch, tell = () => {}, rest = 2000 }) { Object.assign(this, { vault, fetch, tell, rest, plan: null, trouble: null }); }
  get on() { return !!this.vault.get().key; }
  state() { return { on: this.on, plan: this.plan, trouble: this.trouble }; }
  async call(path, { method = 'GET', body, signal, key = this.vault.get().key, ms = 5 * MINUTE } = {}) {
    if (!key) throw fault('login', 'ElevenLabs ist noch nicht verbunden.', { service: 'eleven' });
    let r; const limit = AbortSignal.timeout(ms);
    try { r = await this.fetch(API + path, { method, headers: { 'xi-api-key': key, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }), signal: signal ? AbortSignal.any([signal, limit]) : limit }); }
    catch { throw signal?.aborted ? fault('stopped', 'Angehalten.') : fault('offline', 'Keine Verbindung zu ElevenLabs.'); }
    if (r.ok) { if (this.trouble) { this.trouble = null; this.tell(); } return r; }
    const e = Object.assign(await why(r), { service: 'eleven' }); if (['login', 'money', 'quota'].includes(e.kind) && this.on) { this.trouble = { kind: e.kind, text: e.message }; this.tell(); } throw e;
  }
  async connect(input) {
    const key = /(?:sk_)?[0-9a-f]{32,}/i.exec(String(input || ''))?.[0]; if (!key) throw new Error('Das ist kein Schlüssel von ElevenLabs. Er wird nur einmal angezeigt, erstelle sonst einen neuen.');
    try { await this.call('/v2/voices?page_size=1', { key, ms: 3e4 }); } catch (e) { throw e.kind === 'login' ? new Error('ElevenLabs kennt diesen Schlüssel nicht, oder ihm fehlt das Recht auf Stimmen.') : e; }
    this.vault.set({ key }); this.trouble = null; this.tell(); this.look().catch(() => {});
  }
  disconnect() { this.vault.set({}); this.plan = this.trouble = null; this.tell(); }
  // How much of the month is left. Some keys may not ask, then it stays unknown
  async look() { const d = await (await this.call('/v1/user/subscription', { ms: 3e4 })).json(); this.plan = { name: d.tier, used: d.character_count, of: d.character_limit, until: (d.next_character_count_reset_unix || 0) * 1000 }; this.tell(); return this.plan; }
  // Something was paid for: what is known goes into the count at once, and a moment later ElevenLabs is asked for the real one
  spent(n = 0) { if (this.plan && n) { this.plan = { ...this.plan, used: this.plan.used + n }; this.tell(); } clearTimeout(this.asking); this.asking = setTimeout(() => this.look().catch(() => {}), this.rest); this.asking.unref?.(); }
  // [{ id, name, about, labels, sample }], sample is an address of an mp3
  async voices(search = '') { const d = await (await this.call(`/v2/voices?page_size=100${search ? '&search=' + encodeURIComponent(search) : ''}`, { ms: 3e4 })).json(); return (d.voices || []).map(v => ({ id: v.voice_id, name: v.name, about: v.description || '', labels: v.labels || {}, sample: v.preview_url || null, kind: v.category })); }
  // text may hold directions like [whispering]. before and after are what stands around it, for one flow. Answers { bytes (mp3), words, dur }, dur is how long the file is
  async speak({ voice, text, before, after, settings, model = MODEL, seed, signal }) {
    const ask = around => this.call(`/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`, { method: 'POST', signal, body: { text, model_id: model, ...(around && before && { previous_text: before }), ...(around && after && { next_text: after }), ...(settings && { voice_settings: settings }), ...(seed != null && { seed }) } });
    // Not every model wants to know what stands around the text (v3 does not). Then it is said without, that costs nothing twice
    const d = await (await ask(!this.alone).catch(e => { if (this.alone || e.kind !== 'refused' || !/previous_text|next_text|stitching/.test(e.detail || '')) throw e; this.alone = true; return ask(false); })).json();
    if (!d.audio_base64) throw fault('later', 'ElevenLabs hat keinen Ton geschickt.'); this.spent([...text].length); const words = wordsOf(d.alignment), bytes = Buffer.from(d.audio_base64, 'base64'); return { bytes, words, dur: lengthOf(bytes) || words.at(-1)?.[2] || 0 };
  }
  // Half a second to thirty. Answers the bytes of an mp3
  async sound({ text, seconds, loop, signal }) { const b = Buffer.from(await (await this.call('/v1/sound-generation?output_format=mp3_44100_128', { method: 'POST', signal, body: { text, model_id: SOUND, duration_seconds: seconds ? Math.min(30, Math.max(.5, seconds)) : null, ...(loop && { loop: true }) } })).arrayBuffer()); this.spent(); return b; }
  // Three seconds to ten minutes, never with singing. Answers the bytes of an mp3
  async music({ prompt, seconds, signal }) { const b = Buffer.from(await (await this.call('/v1/music?output_format=mp3_44100_128', { method: 'POST', signal, body: { prompt: prompt.slice(0, 4000), model_id: MUSIC, music_length_ms: Math.round(Math.min(600, Math.max(3, seconds)) * 1000), force_instrumental: true } })).arrayBuffer()); this.spent(); return b; }
}
module.exports = { Eleven, wordsOf, framesOf, lengthOf, kindOf, MODEL };
