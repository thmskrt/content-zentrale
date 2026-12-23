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
  // text may hold directions like [whispering]. before and after are what stands around it, for one flow. Answers { bytes (mp3), words, dur }
  async speak({ voice, text, before, after, settings, model = MODEL, seed, signal }) {
    const d = await (await this.call(`/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`, { method: 'POST', signal, body: { text, model_id: model, ...(before && { previous_text: before }), ...(after && { next_text: after }), ...(settings && { voice_settings: settings }), ...(seed != null && { seed }) } })).json();
    if (!d.audio_base64) throw fault('later', 'ElevenLabs hat keinen Ton geschickt.'); this.spent([...text].length); const words = wordsOf(d.alignment); return { bytes: Buffer.from(d.audio_base64, 'base64'), words, dur: words.at(-1)?.[2] || d.alignment?.character_end_times_seconds?.at(-1) || 0 };
  }
  // Half a second to thirty. Answers the bytes of an mp3
  async sound({ text, seconds, loop, signal }) { const b = Buffer.from(await (await this.call('/v1/sound-generation?output_format=mp3_44100_128', { method: 'POST', signal, body: { text, model_id: SOUND, duration_seconds: seconds ? Math.min(30, Math.max(.5, seconds)) : null, ...(loop && { loop: true }) } })).arrayBuffer()); this.spent(); return b; }
  // Three seconds to ten minutes, never with singing. Answers the bytes of an mp3
  async music({ prompt, seconds, signal }) { const b = Buffer.from(await (await this.call('/v1/music?output_format=mp3_44100_128', { method: 'POST', signal, body: { prompt: prompt.slice(0, 4000), model_id: MUSIC, music_length_ms: Math.round(Math.min(600, Math.max(3, seconds)) * 1000), force_instrumental: true } })).arrayBuffer()); this.spent(); return b; }
}
module.exports = { Eleven, wordsOf, MODEL };
