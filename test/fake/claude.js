// A stand-in for the Claude API with the shapes from its documentation: checks the request like the real one would, and streams an answer.
// What it answers stands in answers/*.js, by the name of the task (the last line of the system text). Without one it fills the schema with something.
// mode.claude: 'login', 'money', 'busy' (once), 'down', 'refuse', 'cut'. mode.claudeWait: milliseconds before the answer. asked: every request it got
const fs = require('node:fs'), path = require('node:path'), KEY = 'sk-ant-api03-' + 'a1B2'.repeat(10), dir = path.join(__dirname, 'answers');
const ANSWERS = Object.assign({}, ...fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => require(path.join(dir, f))));
const BANNED = ['minimum', 'maximum', 'minLength', 'maxLength', 'minItems', 'maxItems', 'nullable', 'multipleOf', 'default'];
function wrong(s, at = '$') {
  if (!s || typeof s !== 'object') return `${at} is no schema`; for (const k of BANNED) if (k in s) return `${at}: ${k} is not supported`;
  if (s.anyOf) return s.anyOf.map((x, k) => wrong(x, `${at}|${k}`)).find(Boolean); if (s.type === 'array') return wrong(s.items, at + '[]');
  if (s.type === 'object') { if (s.additionalProperties !== false) return `${at}: additionalProperties must be false`; for (const k in s.properties) { if (!s.required?.includes(k)) return `${at}.${k} is not required`; const w = wrong(s.properties[k], `${at}.${k}`); if (w) return w; } return null; }
  return s.type || s.enum ? null : `${at} has no type`;
}
const fill = (s, name = 'Text') => s.anyOf ? fill(s.anyOf[0], name) : s.enum ? s.enum[0] : s.type === 'object' ? Object.fromEntries(Object.entries(s.properties).map(([k, x]) => [k, fill(x, k)])) : s.type === 'array' ? [fill(s.items, name), fill(s.items, name)] : s.type === 'integer' || s.type === 'number' ? 50 : s.type === 'boolean' ? true : `(${name})`;
function fits(v, s) { if (s.anyOf) return s.anyOf.some(x => fits(v, x)); if (s.enum) return s.enum.includes(v); if (s.type === 'null') return v === null; if (s.type === 'array') return Array.isArray(v) && v.every(x => fits(x, s.items)); if (s.type === 'object') return !!v && typeof v === 'object' && Object.keys(v).every(k => k in s.properties) && s.required.every(k => k in v && fits(v[k], s.properties[k])); return s.type === 'integer' ? Number.isInteger(v) : typeof v === s.type; }

// What a model says to a question in Claude's form, as text, or { wrong } when it does not fit
async function answer(b, task, schema) {
  const make = ANSWERS[task] || (task.startsWith('chat:') && ANSWERS['chat:*']), text = make ? await make(b, { last: () => { const c = b.messages.at(-1).content; return typeof c === 'string' ? c : c.filter(x => x.type === 'text').at(-1).text; }, all: JSON.stringify([b.system, b.messages]), fill: () => fill(schema) }) : schema ? fill(schema) : 'Eine Antwort.';
  if (schema && !fits(text, schema)) { console.error(`fake: the answer for "${task}" does not fit its schema`, JSON.stringify(text).slice(0, 300)); return { wrong: true }; } return { text: typeof text === 'string' ? text : JSON.stringify(text) };
}
module.exports = (mode, asked) => async (u, body, q) => {
  if (u.host !== 'api.anthropic.com') return null; const json = (status, d, h) => ({ status, type: 'application/json', headers: h, body: JSON.stringify(d) }), no = (status, type, message) => json(status, { type: 'error', error: { type, message } });
  if ((q.headers.authorization || '') !== 'Bearer ' + KEY && q.headers['x-api-key'] !== KEY || mode.claude === 'login') return no(401, 'authentication_error', 'invalid x-api-key');
  if (u.pathname.startsWith('/v1/models/')) return json(200, { type: 'model', id: u.pathname.split('/').pop(), display_name: 'Claude', created_at: '2026-01-01T00:00:00Z' });
  const b = JSON.parse(body), task = /TASK: (.+)$/.exec(b.system.at(-1).text)?.[1], schema = b.output_config?.format?.schema;
  if (mode.claude === 'money') return no(402, 'billing_error', 'Your credit balance is too low'); if (mode.claude === 'down') return no(529, 'overloaded_error', 'Overloaded'); if (mode.claude === 'busy') { mode.claude = null; return no(529, 'overloaded_error', 'Overloaded'); }
  if (!b.max_tokens || !b.stream || (b.thinking && !(/-4-/.test(b.model) && b.thinking.type === 'adaptive')) || 'temperature' in b || !task || b.messages[0].role !== 'user' || b.messages.some((m, k) => k && m.role === b.messages[k - 1].role && m.role === 'user')) return no(400, 'invalid_request_error', 'malformed');
  const w = schema && wrong(schema); if (w) { console.error('fake Claude: ' + w); return no(400, 'invalid_request_error', w); }
  asked.push({ task, ...b }); if (mode.claudeWait) await new Promise(ok => setTimeout(ok, mode.claudeWait));
  const said = await answer(b, task, schema); if (said.wrong) return no(500, 'api_error', 'answer');
  const t = said.text, stop = mode.claude === 'refuse' ? 'refusal' : mode.claude === 'cut' ? 'max_tokens' : 'end_turn', ev = (type, x) => `event: ${type}\ndata: ${JSON.stringify({ type, ...x })}\n\n`, parts = t.match(/[\s\S]{1,400}/g) || [''];
  return { status: 200, type: 'text/event-stream', body: ev('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1200, output_tokens: 1, cache_read_input_tokens: 800, cache_creation_input_tokens: 0 } } })
    + (b.found ? ev('content_block_start', { index: 0, content_block: { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: b.found.map(r => ({ type: 'web_search_result', ...r, encrypted_content: 'x', page_age: null })) } }) + ev('content_block_stop', { index: 0 }) : '') // an answer may say what its search has found
    + ev('content_block_start', { index: +!!b.found, content_block: { type: 'text', text: '' } }) + parts.map(text => ev('content_block_delta', { index: +!!b.found, delta: { type: 'text_delta', text } })).join('') + ev('content_block_stop', { index: +!!b.found })
    + ev('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: Math.ceil(t.length / 4) } }) + ev('message_stop', {}) };
};
Object.assign(module.exports, { KEY, answer, wrong });
