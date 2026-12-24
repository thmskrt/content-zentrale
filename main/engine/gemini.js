// Google (Gemini API, the one behind AI Studio): voices and speech. ai.google.dev/gemini-api/docs/speech-generation, December 2026.
// Free of charge up to a number of requests a day that Google changes now and then and tells only when it is used up. Knows nothing of Electron.
const { fault } = require('./fault.js'), Pcm = require('./pcm.js');
const API = 'https://generativelanguage.googleapis.com/v1beta', MODEL = 'gemini-3.8-flash-tts', MODELS = [MODEL, 'gemini-3.8-flash-lite-tts'], MINUTE = 6e4, DAY = 864e5, ZONE = 'America/Los_Angeles', FAST = 32;
// The thirty voices that speak every language: how Google describes them, and whether they are higher or lower ones (docs.cloud.google.com/text-to-speech/docs/gemini-tts)
const VOICES = Object.entries({
  Charon: 'm sachlich, erzählend', Algenib: 'm rau, kernig', Algieba: 'm weich, rund', Alnilam: 'm fest, bestimmt', Enceladus: 'm hauchig, nah', Iapetus: 'm klar', Orus: 'm fest, ernst', Rasalgethi: 'm sachlich, informativ', Sadaltager: 'm wissend, ruhig', Schedar: 'm gleichmäßig', Umbriel: 'm gelassen', Achird: 'm freundlich', Fenrir: 'm aufgeregt', Puck: 'm munter', Sadachbia: 'm lebhaft', Zubenelgenubi: 'm locker',
  Gacrux: 'f reif', Kore: 'f fest, bestimmt', Sulafat: 'f warm', Vindemiatrix: 'f sanft', Achernar: 'f leise, weich', Aoede: 'f leicht', Autonoe: 'f hell', Callirrhoe: 'f gelassen', Despina: 'f weich, rund', Erinome: 'f klar', Laomedeia: 'f munter', Leda: 'f jugendlich', Pulcherrima: 'f direkt', Zephyr: 'f hell, klar',
}).map(([id, x]) => ({ id, name: id, sex: x[0], about: x.slice(2), base: true }));
const sampleOf = id => `https://docs.cloud.google.com/static/text-to-speech/docs/audio/chirp3-hd-${id === 'Aoede' ? 'aoeda' : id.toLowerCase()}.wav`; // Google's own spelling
const day = t => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(t); // the day ends at midnight in California
const newDay = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(t).map(x => [x.type, +x.value])); return t + DAY - ((p.hour * 60 + p.minute) * 60 + p.second) * 1000 + MINUTE; };

// texts: it was about writing, not about speaking
async function why(r, texts) {
  let d = await r.json().catch(() => null); if (Array.isArray(d)) d = d[0]; const e = d?.error || {}, more = e.details || [], of = t => more.find(x => String(x['@type']).endsWith(t)), said = `${e.status || ''} ${e.message || ''}`.toLowerCase(), reason = of('ErrorInfo')?.reason;
  if (reason === 'API_KEY_INVALID' || r.status === 401 || /api key (not valid|expired)/.test(said)) return fault('login', 'Google nimmt den Schlüssel nicht mehr an.');
  if (r.status === 403) return fault('login', 'Dem Schlüssel von Google fehlt das Recht auf die Gemini API.');
  if (r.status === 429) {
    const l = of('QuotaFailure')?.violations || [], daily = l.find(v => /perday/i.test(v.quotaId || '')), n = daily?.quotaValue == null ? NaN : +daily.quotaValue; if (l.some(v => v.quotaValue != null && +v.quotaValue === 0)) return fault('money', 'Dieses Modell gibt es bei Google für dein Konto nicht kostenlos.', { none: true });
    if (daily) return fault('later', `Die ${texts ? 'Texte' : 'Aufnahmen'}, die Google dir am Tag gibt, sind für heute aufgebraucht.`, { daily: true, limit: n || null });
    return fault('later', `Google nimmt nur wenige ${texts ? 'Anfragen' : 'Aufnahmen'} in der Minute an.`, { minute: true, after: 1000 * (parseFloat(of('RetryInfo')?.retryDelay) || 25) });
  }
  if (r.status >= 500 || r.status === 408) return fault('later', 'Google ist gerade überlastet.');
  if (/billing/.test(said)) return fault('money', 'Google verlangt dafür ein Konto mit Zahlungsart.');
  if (r.status === 404) return fault('refused', 'Dieses Modell gibt es bei Google nicht mehr.', { detail: said, none: true });
  return fault('refused', !texts && /voice/.test(said) ? 'Diese Stimme gibt es bei Google nicht mehr.' : 'Google konnte damit nichts anfangen.', { detail: said, status: r.status });
}

class Gemini {
  // mem: box for the day's count
  constructor({ vault, mem, fetch, tell = () => {}, clock = Date.now }) { Object.assign(this, { vault, mem, fetch, tell, clock, trouble: null, library: null }); }
  get on() { return !!this.vault.get().key; }
  // used: requests of today per model. limit: how many Google allows, known only after it has said so
  state() { const m = this.mem.get(), now = m.day === day(this.clock()); return { on: this.on, trouble: this.trouble, used: now ? m.used || {} : {}, limit: m.limit || {}, models: MODELS }; }
  count(model, n, limit) { const s = this.state(), used = { ...s.used, [model]: limit ? Math.max(limit, s.used[model] || 0) : (s.used[model] || 0) + n }, of = { ...s.limit, ...(limit && { [model]: limit }) }; if (!limit && used[model] > of[model]) delete of[model]; this.mem.set({ day: day(this.clock()), used, limit: of }); this.tell(); }
  async call(path, { method = 'GET', body, signal, key = this.vault.get().key, ms = 5 * MINUTE, texts = false } = {}) {
    if (!key) throw fault('login', 'Google ist noch nicht verbunden.', { service: 'gemini' });
    let r; const limit = AbortSignal.timeout(ms);
    try { r = await this.fetch(API + path, { method, headers: { 'x-goog-api-key': key, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }), signal: signal ? AbortSignal.any([signal, limit]) : limit }); }
    catch { throw signal?.aborted ? fault('stopped', 'Angehalten.') : fault('offline', 'Keine Verbindung zu Google.'); }
    if (r.ok) { if (this.trouble) { this.trouble = null; this.tell(); } return r; }
    const e = Object.assign(await why(r, texts), { service: 'gemini' }); if (['login', 'money'].includes(e.kind) && !(texts && e.none) && this.on) { this.trouble = { kind: e.kind, text: e.message }; this.tell(); } throw e;
  }
  async connect(input) {
    const key = /AIza[\w-]{30,}|AQ\.[\w.-]{20,}/.exec(String(input || ''))?.[0]; if (!key) throw new Error('Das ist kein Schlüssel aus Google AI Studio.');
    try { await this.call('/models/' + MODEL, { key, ms: 3e4 }); } catch (e) { throw e.kind === 'login' ? new Error('Google kennt diesen Schlüssel nicht, oder er darf die Gemini API nicht benutzen.') : e; }
    if (key !== this.vault.get().key) this.mem.set({}); this.vault.set({ key }); this.trouble = null; this.library = null; this.tell();
  }
  disconnect() { this.vault.set({}); this.trouble = null; this.library = null; this.tell(); }

  // Every voice there is: the thirty first, then the library with a language of its own each. Asked for once
  all() {
    return this.library ||= (async () => {
      const out = [], had = new Set(VOICES.map(v => v.id.toLowerCase())); let token = ''; for (let n = 0; n < 40; n++) { const d = await (await this.call(`/voices?page_size=1000${token ? '&page_token=' + encodeURIComponent(token) : ''}`, { ms: 3e4 })).json(); out.push(...d.voices || []); token = d.next_page_token || d.nextPageToken; if (!token) break; }
      return [...VOICES, ...out.flatMap(v => { const id = String(v.id || '').replace(/^voices\//, ''); if (!id || had.has(id.toLowerCase())) return []; had.add(id.toLowerCase()); const x = { ...v.prompted, ...v }, g = String(x.gender || '').toLowerCase(), list = t => [t].flat().filter(Boolean).join(', '); return [{ id, name: x.display_name || x.displayName || id, sex: g.startsWith('f') ? 'f' : g.startsWith('m') ? 'm' : '', about: [list(x.persona), list(x.context), x.accent, x.description].filter(Boolean).join(', '), pitch: String(x.pitch || '').toLowerCase(), lang: String(x.language_code || x.languageCode || '').toLowerCase() }]; })];
    })().catch(e => { this.library = null; throw e; });
  }
  // { list, more }: what fits, at most max of them. The thirty are there even when the library cannot be asked
  async voices({ q = '', sex = '', pitch = '', lang = '', max = 60 } = {}) {
    let all = VOICES, bad = null; try { all = await this.all(); } catch (e) { if (e.kind === 'login') throw e; bad = e.message; }
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), l = all.filter(v => (!sex || v.sex === sex) && (!pitch || v.pitch === pitch) && (!lang || (lang === 'all' ? v.base : v.lang?.split('-')[0] === lang)) && words.every(w => `${v.name} ${v.about} ${v.lang || ''}`.toLowerCase().includes(w)));
    return { list: l.slice(0, max), more: Math.max(0, l.length - max), bad, langs: [...new Set(all.map(v => v.lang?.split('-')[0]).filter(Boolean))].sort() };
  }
  // parts: [{ text, style }], spoken one after the other in one breath. Answers { pcm, rate }
  async speak({ voice, model = MODEL, parts, signal }) {
    const ask = this.call(`/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', signal, body: { contents: [{ role: 'user', parts: parts.map(p => ({ text: p.text, ...(p.style && { speech_metadata: { style: p.style } }) })) }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice } } } } });
    const d = await (await ask.catch(e => { if (e.daily) { e.after = newDay(this.clock()) - this.clock(); this.count(model, 0, e.limit); } throw e; })).json(); this.count(model, 1);
    const c = d.candidates?.[0], got = (c?.content?.parts || []).map(p => p.inlineData || p.inline_data).filter(x => x?.data); if (!got.length) throw d.promptFeedback?.blockReason || /SAFETY|PROHIBITED|BLOCKLIST|SPII|RECITATION/.test(c?.finishReason || '') ? fault('refused', 'Google spricht diesen Text nicht.', { service: 'gemini' }) : fault('later', 'Google hat keinen Ton geschickt.', { service: 'gemini' });
    const l = got.map(x => { const b = Buffer.from(x.data, 'base64'); return Pcm.unwav(b) || { pcm: b.subarray(0, b.length & ~1), rate: +/rate=(\d+)/.exec(x.mimeType || x.mime_type || '')?.[1] || 24000 }; }), out = { pcm: Buffer.concat(l.map(x => x.pcm)), rate: l[0].rate };
    // Now and then it stops in the middle and says nothing about it. Nobody speaks that fast
    const size = parts.reduce((n, p) => n + [...p.text.replace(/<[^>]*>/g, '').trim()].length, 0), dur = Pcm.lasts(out.pcm, out.rate); if (size > 40 && size / Math.max(.1, dur) > FAST) throw fault('later', 'Google hat mitten im Text aufgehört.', { service: 'gemini' }); return out;
  }
}
module.exports = { Gemini, VOICES, MODEL, MODELS, sampleOf, newDay };
