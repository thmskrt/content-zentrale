// Whoever writes for the engine: Claude through the person's subscription (abo.js), Google (Gemini 4 Hydrogen, free of charge) or Claude with a key (paid). All answer ask() alike, see claude.js.
// Here lies the way to Google for texts, and the choice between them. Knows nothing of Electron, so it can be tested.
const { fault } = require('./fault.js'), { newDay } = require('./gemini.js');
// Google gives every model its own number of free requests a day, few for the best ones. So the best is kept for what the audience hears and reads,
// and when it is used up the next one goes on. aistudio.google.com/docs/pricing, December 2026
const BEST = 'gemini-4-hydrogen', GOOD = 'gemini-helium', FLASH = 'gemini-3.8-flash', OLD = 'gemini-3.6-flash', LITE = 'gemini-3.5-flash-lite';
const NAMES = { [BEST]: 'Gemini 4 Hydrogen', [GOOD]: 'Gemini Helium', [FLASH]: 'Gemini 3.8 Flash', [OLD]: 'Gemini 3.6 Flash', [LITE]: 'Gemini 3.5 Flash-Lite' };
const TEXT = /^(titles|script:.+|probe|thumbnail|description)$/, WAYS = { text: [BEST, GOOD, FLASH], chat: [BEST, GOOD, FLASH, OLD, LITE], much: [GOOD, FLASH, OLD, LITE], small: [FLASH, OLD, LITE, GOOD] };
// A script would rather wait for tomorrow than be written by a weak model, a conversation would not
const wayOf = (what, effort) => TEXT.test(what) ? WAYS.text : what.startsWith('chat:') ? WAYS.chat : effort === 'low' ? WAYS.small : WAYS.much;
const LONG = 65536, PATIENCE = 9e5, MOMENT = 65e3; // tokens of an answer, thinking included; milliseconds for one; the longest wait for the next minute

// Whether a value has the shape. Fields nobody asked for do no harm
function fits(v, s) {
  if (s.anyOf) return s.anyOf.some(x => fits(v, x)); if (s.enum) return s.enum.includes(v); if (s.type === 'null') return v === null; if (s.type === 'array') return Array.isArray(v) && v.every(x => fits(x, s.items));
  if (s.type === 'object') return !!v && typeof v === 'object' && !Array.isArray(v) && s.required.every(k => k in v && fits(v[k], s.properties[k])); return s.type === 'integer' ? Number.isInteger(v) : typeof v === s.type;
}
const partsOf = c => typeof c === 'string' ? [{ text: c }] : c.map(b => b.source ? { inlineData: { mimeType: b.source.media_type, data: b.source.data } } : { text: b.text });
const pause = (ms, signal) => new Promise((ok, no) => { const stop = () => { clearTimeout(t); no(fault('stopped', 'Angehalten.')); }, t = setTimeout(() => { signal?.removeEventListener('abort', stop); ok(); }, ms); if (signal?.aborted) stop(); else signal?.addEventListener('abort', stop, { once: true }); });
// The events of a stream, one after the other
async function* events(r) {
  const read = new TextDecoder(); let rest = ''; for await (const b of r.body) { rest += read.decode(b, { stream: true }); const l = rest.split(/\r?\n/); rest = l.pop(); for (const x of l) if (x.startsWith('data:')) yield JSON.parse(x.slice(5)); }
  if (rest.startsWith('data:')) yield JSON.parse(rest.slice(5));
}

class GeminiText {
  constructor({ gemini, clock = Date.now }) { Object.assign(this, { gemini, clock, off: new Map() }); }
  get on() { return this.gemini.on; }
  // Models that have nothing left, until when
  free(m) { return !(this.off.get(m) > this.clock()); }
  async ask({ what, system = [], messages, schema, effort = 'medium', signal, onText }) {
    if (!this.on) throw fault('login', 'Google ist noch nicht verbunden.', { service: 'gemini' });
    const way = wayOf(what, effort), left = way.filter(m => this.free(m)); let last = null;
    const q = { what, system: [system].flat().filter(Boolean), contents: (typeof messages === 'string' ? [{ role: 'user', content: messages }] : messages).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: partsOf(m.content) })), schema, effort, signal, onText };
    for (const m of left) try { return { ...await this.one(m, q), model: m }; } catch (e) {
      // odd: a refusal without a known reason may be about this one model
      last = e; if (e.daily || e.none) this.off.set(m, e.none ? this.clock() + 36e5 : newDay(this.clock())); else if (e.kind !== 'later' && !e.odd) throw Object.assign(e, { service: 'gemini' });
    }
    // Everything is used up: on to tomorrow. Otherwise somebody was only busy, that passes
    const until = Math.min(...way.map(m => this.off.get(m) || 0)); if (until > this.clock()) throw fault('later', 'Die Texte, die Google dir am Tag gibt, sind für heute aufgebraucht.', { service: 'gemini', after: until - this.clock() });
    throw Object.assign(last, { service: 'gemini' });
  }
  async one(model, q) {
    let waited = 0, plain = false; for (let k = 0; ;) try { return await this.send(model, q, plain); } catch (e) {
      if (e.minute && waited < 2) { waited++; await pause(Math.min(e.after, MOMENT), q.signal); } // a few requests a minute, that is soon over
      else if (e.shape && k < 1) k++; else if (e.kind === 'refused' && e.status === 400 && q.schema && !plain) plain = true; // a shape that Google finds too complicated is described instead
      else throw e;
    }
  }
  async send(model, { what, system, contents, schema, effort, signal, onText }, plain) {
    const deep = !['high', 'xhigh', 'max'].includes(effort) ? effort.toUpperCase() : model === BEST ? 'XHIGH' : 'HIGH', rules = [...system, ...(plain ? [`Answer with JSON only, without anything around it, in exactly this shape (JSON Schema):\n${JSON.stringify(schema)}`] : []), `TASK: ${what}`];
    const body = { systemInstruction: { parts: rules.map(text => ({ text })) }, contents, generationConfig: { maxOutputTokens: LONG, thinkingConfig: { thinkingLevel: deep }, ...(schema && { responseMimeType: 'application/json', ...(!plain && { responseJsonSchema: schema }) }) } };
    const r = await this.gemini.call(`/models/${model}:streamGenerateContent?alt=sse`, { method: 'POST', body, signal, ms: PATIENCE, texts: true }).catch(e => { if (e.daily) this.gemini.count(model, 0, e.limit); throw e; }); this.gemini.count(model, 1);
    let text = '', end = null, no = null;
    try { for await (const d of events(r)) { if (d.error) throw fault('later', 'Google ist gerade überlastet.'); no ||= d.promptFeedback?.blockReason; const c = d.candidates?.[0], add = (c?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join(''); end = c?.finishReason || end; if (add) { text += add; onText?.(text); } } }
    catch (e) { throw signal?.aborted ? fault('stopped', 'Angehalten.') : e.kind ? e : fault('later', 'Google hat mitten im Text aufgehört.'); }
    if (no || /SAFETY|PROHIBITED|BLOCKLIST|SPII|RECITATION/.test(end || '')) throw fault('refused', 'Google möchte dazu nichts schreiben. Formuliere es anders.');
    if (end === 'MAX_TOKENS') throw fault('refused', 'Die Antwort wurde zu lang. Versuche es mit weniger auf einmal.'); if (end !== 'STOP' || !text.trim()) throw fault('later', 'Google hat mitten im Text aufgehört.');
    let value = text; if (schema) { try { value = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch { value = undefined; } if (!fits(value, schema)) throw fault('later', 'Google hat unlesbar geantwortet.', { shape: true }); }
    return { value, text, usd: 0, sources: [] };
  }
}

// The choice. The subscription when it is there, it is paid for already and the best. Then Google, because it costs nothing. Unless the person has said otherwise
class Writer {
  constructor({ mem, abo, claude, gemini, clock }) { Object.assign(this, { mem, abo, claude, gemini, google: new GeminiText({ gemini, clock }) }); }
  get by() { return this.mem.get().by || (this.abo.on ? 'abo' : this.gemini.on || !this.claude.on ? 'gemini' : 'claude'); }
  get on() { return this[this.by].on; }
  // Only Claude looks things up on the net, with Google that is not part of what is free
  get search() { return this.by !== 'gemini'; }
  choose(by) { if (!['abo', 'gemini', 'claude'].includes(by)) throw new Error('Unbekannt'); this.mem.set({ ...this.mem.get(), by }); }
  // A key that is taken away takes the choice with it
  forget(by) { if (this.mem.get().by === by) this.mem.set({}); }
  state() { return { on: this.on, by: this.by, search: this.search, best: BEST, names: NAMES }; }
  // by: when the person has chosen somebody else for this one question
  ask({ by = this.by, ...q }) { return (by === 'gemini' ? this.google : this[by]).ask(q); }
}
module.exports = { Writer, GeminiText, WAYS, NAMES, BEST, wayOf, fits };
