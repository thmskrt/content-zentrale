// The one way to Claude. Every question goes through ask(): it adds up what it costs, stops at the monthly limit,
// and turns what can go wrong into sentences. Knows nothing of Electron, so it can be tested.
const { fault } = require('./fault.js');
const MODEL = 'claude-opus-5-6', LIMIT = 20;
// What one can choose in the conversation, the newest of every family first. Left out: Sonnet 4.6 and Haiku 4.5, which Anthropic has taken from the subscriptions. December 2026
// platform.claude.com/docs/en/about-claude/model-deprecations, support.claude.com/en/articles/18537562
const FAMILIES = { fable: ['5.2', '5.1', '5'], opus: ['5.6', '5.5', '5', '4.8', '4.7', '4.6'], sonnet: ['5.6', '5.5', '5'], haiku: ['5.5'] };
// key: what the choice is kept as. The newest goes by its family, so the choice moves on with it, an older one by its full name. few: does not know the level xhigh
const MODELS = Object.entries(FAMILIES).flatMap(([family, l]) => l.map((version, k) => { const id = `claude-${family}-${version.replace('.', '-')}`; return { key: k ? id : family, id, family, version, old: k > 0, few: version === '4.6' }; }));
const modelOf = key => MODELS.find(m => m.key === key || m.id === key) || null;
// Dollars per million tokens: read, written, read from the cache, put into the cache. platform.claude.com/docs/en/about-claude/pricing, December 2026
const PRICE = { 'claude-opus-5-6': [4, 20, .2, 5], 'claude-opus-5-5': [4, 20, .2, 5], 'claude-opus-5': [5, 25, .5, 6.25], 'claude-opus-4-8': [5, 25, .5, 6.25], 'claude-opus-4-7': [5, 25, .5, 6.25], 'claude-opus-4-6': [5, 25, .5, 6.25], 'claude-sonnet-5-6': [2, 10, .1, 2.5], 'claude-sonnet-5-5': [2, 10, .1, 2.5], 'claude-sonnet-5': [2, 10, .2, 2.5], 'claude-haiku-5-5': [.1, .5, .01, .125] }, SEARCH = .01; // one web search
const BIG = { 'claude-haiku-5-5': [1e5, [.5, 2.5, .05, .625]] }; // from this many tokens in the question on, another price
const month = t => new Date(t).toLocaleDateString('sv-SE').slice(0, 7);

/* ---------- the shape of an answer ---------- */

// Schemas without the noise. Every field is required, what may be missing is or(...)
const obj = props => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });
const list = (items, about) => ({ type: 'array', items, ...(about && { description: about }) });
const str = about => ({ type: 'string', ...(about && { description: about }) }), int = about => ({ type: 'integer', ...(about && { description: about }) }), num = about => ({ type: 'number', ...(about && { description: about }) }), bool = about => ({ type: 'boolean', ...(about && { description: about }) });
const one = (values, about) => ({ type: 'string', enum: values, ...(about && { description: about }) });
const or = schema => ({ anyOf: [schema, { type: 'null' }] });

function why(e) {
  const { status, type } = e, said = (e.apiMessage || '').toLowerCase();
  if (e.name === 'APIUserAbortError' || e.name === 'AbortError') return fault('stopped', 'Angehalten.');
  if (status === 401 || type === 'authentication_error') return fault('login', 'Claude nimmt den Schlüssel nicht mehr an.');
  if (status === 402 || type === 'billing_error' || (status === 400 && said.includes('credit balance'))) return fault('money', 'Dein Guthaben bei Claude ist aufgebraucht.');
  if (status === 403) return fault('login', 'Dieser Schlüssel darf Claude nicht benutzen.');
  if (status === 404) return fault('login', 'Dein Konto hat noch keinen Zugang zu diesem Modell.');
  if (status === 429 || status === 408 || status >= 500 || ['overloaded_error', 'rate_limit_error', 'api_error', 'timeout_error'].includes(type)) return fault('later', 'Claude ist gerade überlastet.', { after: 1000 * (+e.headers?.get?.('retry-after') || 0) });
  if (status === 413) return fault('refused', 'Das ist zu viel auf einmal für Claude.');
  if (status) return fault('refused', 'Claude konnte mit dieser Anfrage nichts anfangen.', { detail: e.message });
  if (/connection|fetch|network|net::|socket|ECONN/i.test(`${e.name} ${e.message}`)) return fault('offline', 'Keine Verbindung zu Claude.');
  return e;
}

class Claude {
  // vault: encrypted box for the key. mem: plain box for what was spent. tell(): something changed
  constructor({ vault, mem, fetch, tell = () => {}, clock = Date.now, retries = 2 }) { Object.assign(this, { vault, mem, fetch, tell, clock, retries, client: null, trouble: null }); }
  get on() { return !!this.vault.get().key; }
  get spent() { const m = this.mem.get(); return m.month === month(this.clock()) ? m.usd || 0 : 0; }
  get limit() { return this.mem.get().limit ?? LIMIT; }
  setLimit(n) { if (!(n >= 0 && n <= 10000)) throw new Error('Das ist kein Betrag.'); this.mem.set({ ...this.mem.get(), limit: +n }); this.tell(); }
  state() { return { on: this.on, spent: Math.round(this.spent * 100) / 100, limit: this.limit, trouble: this.trouble }; }
  make(key) { const { Anthropic } = require('../vendor/anthropic.js'); return new Anthropic({ apiKey: key, authToken: null, maxRetries: this.retries, fetch: (u, o) => this.fetch(String(u), o) }); }
  async connect(input) {
    const key = /sk-ant-[\w-]{20,}/.exec(String(input || ''))?.[0];
    if (!key) throw new Error('Das ist kein Schlüssel von Claude. Er beginnt mit sk-ant- und wird nur einmal angezeigt.');
    const client = this.make(key);
    try { await client.models.retrieve(MODEL); } catch (e) { const x = why(e); throw x.kind === 'login' && e.status === 401 ? new Error('Claude kennt diesen Schlüssel nicht. Kopiere ihn noch einmal vollständig.') : x; }
    this.vault.set({ key }); this.client = client; this.trouble = null; this.tell();
  }
  disconnect() { this.vault.set({}); this.client = null; this.trouble = null; this.tell(); }
  note(usage, model) {
    if (!usage) return 0; const all = usage.iterations?.length ? usage.iterations : [usage]; let usd = 0;
    for (const u of all) { const k = u.model || model, much = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), [i, o, r, w] = (much > BIG[k]?.[0] && BIG[k][1]) || PRICE[k] || PRICE[MODEL]; usd += ((u.input_tokens || 0) * i + (u.output_tokens || 0) * o + (u.cache_read_input_tokens || 0) * r + (u.cache_creation_input_tokens || 0) * w) / 1e6; }
    usd += (usage.server_tool_use?.web_search_requests || 0) * SEARCH;
    const m = this.mem.get(), now = month(this.clock()); this.mem.set({ ...m, month: now, usd: (m.month === now ? m.usd || 0 : 0) + usd, calls: (m.month === now ? m.calls || 0 : 0) + 1 }); this.tell(); return usd;
  }
  // what: the name of the task, stands at the end of the system text. system: one text or several, the steady ones first, they are kept in Claude's cache.
  // messages: a text or a whole conversation. schema: then the answer is an object of that shape, otherwise a text. onText(all so far) while it writes.
  // model: the key or id of one of MODELS when the person has chosen one. Answers { value, text, usd, sources, model }
  async ask({ what, system = [], messages, schema, effort = 'medium', max = 32000, search = 0, model: mine, signal, onText }) {
    if (!this.on) throw fault('login', 'Claude ist noch nicht verbunden.', { service: 'claude' });
    if (this.spent >= this.limit) throw fault('limit', `Dein Monatslimit von ${this.limit} $ für Claude ist erreicht.`, { service: 'claude' });
    this.client ||= this.make(this.vault.get().key);
    const steady = [system].flat().filter(Boolean).map(text => ({ type: 'text', text })); if (steady.length) steady.at(-1).cache_control = { type: 'ephemeral' };
    const m = modelOf(mine), model = m?.id || MODEL, body = { // Haiku and the ones before 5 know no fallback, those from 4 think only when told to
      model, max_tokens: max, ...(model.includes('-4-') && { thinking: { type: 'adaptive' } }), ...(!/haiku|sonnet-5$|-4-/.test(model) && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }), system: [...steady, { type: 'text', text: `TASK: ${what}` }],
      messages: typeof messages === 'string' ? [{ role: 'user', content: messages }] : messages,
      output_config: { effort: m?.few && effort === 'xhigh' ? 'high' : effort, ...(schema && { format: { type: 'json_schema', schema } }) }, ...(search && { tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: search }] }),
    };
    let stream; const found = new Map(); // what a search has found, also before it paused
    try {
      for (let k = 0; ; k++) {
        stream = this.client.beta.messages.stream(body, { signal }); if (onText) stream.on('text', (_, all) => onText(all));
        const m = await stream.finalMessage(), usd = this.note(m.usage, m.model); this.trouble = null;
        if (m.stop_reason === 'refusal') throw fault('refused', 'Claude möchte dazu nichts schreiben. Formuliere es anders.');
        if (m.stop_reason === 'max_tokens') throw fault('refused', 'Die Antwort wurde zu lang. Versuche es mit weniger auf einmal.');
        for (const b of m.content) if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const r of b.content) found.set(r.url, { title: r.title, url: r.url });
        if (m.stop_reason === 'pause_turn' && k < 4) { body.messages = [...body.messages, { role: 'assistant', content: m.content }]; continue; }
        const texts = m.content.filter(b => b.type === 'text'), text = schema ? texts.at(-1)?.text || '' : texts.map(b => b.text).join('');
        let value = text; if (schema) try { if (m.stop_reason === 'schema_enforcement_failed') throw 0; value = JSON.parse(text); } catch { if (k < 1) continue; throw fault('later', 'Claude hat unlesbar geantwortet.'); }
        const sources = [...found.values()];
        return { value, text, usd, sources, model: m.model };
      }
    } catch (e) {
      const x = e.kind ? e : why(e); if (x.kind === 'stopped' && stream?.currentMessage) this.note(stream.currentMessage.usage, model); // what was written until then is paid as well
      this.trouble = ['login', 'money', 'limit'].includes(x.kind) ? { kind: x.kind, text: x.message } : null; if (this.trouble) this.tell(); throw Object.assign(x, { service: 'claude' });
    }
  }
}
module.exports = { Claude, MODEL, MODELS, modelOf, PRICE, why, shape: { obj, list, str, int, num, bool, one, or } };
