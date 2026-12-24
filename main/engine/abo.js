// Claude through the person's own subscription. The app never sees that sign-in: it starts the official Claude Code on this Mac, unchanged, as one would in the
// Terminal (`claude -p`), and Claude Code is signed in by itself. code.claude.com/docs/en/headless and /legal-and-compliance, December 2026.
// Answers ask() like claude.js. It must never cost anything on top: no key is handed on, and it stops where the subscription ends.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawn } = require('node:child_process');
const { fault } = require('./fault.js'), { modelOf } = require('./claude.js');
const PATIENCE = 18e5, WHILE = 9e5; // milliseconds for one answer, and how long to wait when Claude does not say when the limit is over
const INSTALL = 'curl -fsSL https://claude.ai/install.sh | bash', HOME = os.homedir();
const PATHS = ['.local/bin/claude', '.claude/local/claude', '.npm-global/bin/claude', '.bun/bin/claude', '.volta/bin/claude'].map(p => path.join(HOME, p)).concat('/opt/homebrew/bin/claude', '/usr/local/bin/claude');
// The best for what counts, a lighter one for small things, so that the subscription lasts longer
const MODELS = effort => effort === 'low' ? ['sonnet', 'haiku'] : ['opus', 'sonnet'];
// Claude Code would rather use a key than the subscription. So none gets through, nor a detour to another provider
const clean = env => Object.fromEntries(Object.entries(env).filter(([k]) => !/^(ANTHROPIC_|CLAUDE_CODE_USE_|CLAUDE_CODE_ENTRYPOINT|CLAUDE_CODE_SIMPLE|CLAUDECODE$|ELECTRON_|NODE_OPTIONS$)/.test(k)));
const quoted = p => /^[\w./-]+$/.test(p) ? p : `'${p.replace(/'/g, `'\\''`)}'`, at = t => { const today = new Date(t).toDateString() === new Date().toDateString(); return (today ? 'um ' : '') + new Date(t).toLocaleString('de-DE', { ...(!today && { weekday: 'long' }), hour: '2-digit', minute: '2-digit' }) + ' Uhr'; };
// Claude Code takes one message, so a conversation is told in it. When its last text begins with a slash it would be taken for a command
// of Claude Code, which answers nothing, even with --disable-slash-commands. So such a text gets a line before it
function told(messages) { const l = blocks(messages), z = l.at(-1); return z?.type === 'text' && /^\s*\//.test(z.text) ? [...l.slice(0, -1), { ...z, text: 'The person writes:\n' + z.text }] : l; }
function blocks(messages) {
  if (typeof messages === 'string') return [{ type: 'text', text: messages }]; const parts = c => typeof c === 'string' ? [{ type: 'text', text: c }] : c.map(({ cache_control, ...b }) => b); if (messages.length === 1) return parts(messages[0].content);
  return [{ type: 'text', text: 'The conversation so far. "You" is what you have said yourself.' }, ...messages.slice(0, -1).flatMap(m => [{ type: 'text', text: m.role === 'assistant' ? 'You:' : 'The person:' }, ...parts(m.content)]), { type: 'text', text: 'Now answer this:' }, ...parts(messages.at(-1).content)];
}

class Abo {
  // mem: plain box, holds only where Claude Code is and which subscription. dir: an empty folder it runs in. paths: where to look, look: also ask the shell
  constructor({ mem, dir, tell = () => {}, clock = Date.now, paths = PATHS, shell = process.env.SHELL || '/bin/zsh' }) { Object.assign(this, { mem, dir, tell, clock, paths, shell, trouble: null, until: 0, line: null }); }
  get on() { return !!this.mem.get().bin; }
  state() { return { on: this.on, plan: this.mem.get().plan || null, fable: this.fable, trouble: this.trouble, line: this.line, until: this.until > this.clock() ? at(this.until) : null }; }
  // Starts it. input goes in, every line that comes out goes to each. Answers { code, out }
  run(bin, args, { input = '', each, signal, ms = 2e4 } = {}) {
    fs.mkdirSync(this.dir, { recursive: true });
    return new Promise((ok, no) => {
      if (signal?.aborted) return no(fault('stopped', 'Angehalten.')); let out = '', rest = '', end = null;
      const p = spawn(bin, args, { cwd: this.dir, env: clean(process.env), stdio: ['pipe', 'pipe', 'ignore'] }), done = f => (...a) => { clearTimeout(t); signal?.removeEventListener('abort', stop); f(...a); };
      const quit = e => { if (end) return; end = e; p.kill('SIGTERM'); setTimeout(() => p.exitCode == null && p.signalCode == null && p.kill('SIGKILL'), 4000).unref(); }, stop = () => quit(fault('stopped', 'Angehalten.')), t = setTimeout(() => quit(fault('later', 'Claude hat zu lange gebraucht.')), ms);
      signal?.addEventListener('abort', stop, { once: true }); p.stdin.on('error', () => {}); p.stdin.end(input); p.stdout.setEncoding('utf8');
      p.stdout.on('data', d => { if (!each) { out += d; return; } rest += d; const l = rest.split('\n'); rest = l.pop(); for (const x of l) if (x && !end) try { each(JSON.parse(x)); } catch (e) { if (e.kind) quit(e); } });
      p.on('error', done(e => no(e))); p.on('close', done(code => { if (end) return no(end); if (each && rest) try { each(JSON.parse(rest)); } catch (e) { if (e.kind) return no(e); } ok({ code, out }); }));
    });
  }
  async find() {
    for (const p of [this.mem.get().bin, ...this.paths]) if (p) try { fs.accessSync(p, fs.constants.X_OK); return p; } catch {}
    if (!this.shell) return null; const r = await this.run(this.shell, ['-lc', 'command -v claude'], { ms: 6000 }).catch(() => null), p = r?.out.trim().split('\n').pop(); return p?.startsWith('/') && fs.existsSync(p) ? p : null;
  }
  // Is it there and signed in? line: what the person has to put into the Terminal otherwise
  async connect() {
    const bin = await this.find(), need = (line, text) => { this.line = line; this.tell(); throw fault('login', text, { service: 'abo' }); };
    if (!bin) need(`${INSTALL} && ~/.local/bin/claude auth login`, 'Auf diesem Mac fehlt noch Claude Code.');
    let s = {}; try { s = JSON.parse((await this.run(bin, ['auth', 'status'])).out); } catch {}
    if (!s.loggedIn || !['claude.ai', 'oauth_token'].includes(s.authMethod)) need(`${quoted(bin)} auth login`, s.loggedIn ? 'Claude Code ist mit einem Schlüssel angemeldet, nicht mit deinem Abo.' : 'Claude Code ist noch nicht mit deinem Abo angemeldet.');
    await this.send(bin, { what: 'hello', system: [], messages: 'Answer with the word OK.', effort: 'low' }); // only a real answer proves that it works
    this.mem.set({ bin, plan: typeof s.subscriptionType === 'string' ? s.subscriptionType : null }); this.line = this.trouble = null; this.tell();
  }
  disconnect() { this.mem.set({}); this.trouble = this.line = null; this.until = 0; this.tell(); }
  async ask(q) {
    if (!this.on) throw fault('login', 'Dein Claude-Abo ist noch nicht verbunden.', { service: 'abo' });
    if (this.until > this.clock()) throw this.full(this.until);
    try { for (let k = 0; ; k++) try { const a = await this.send(this.mem.get().bin, q); if (this.trouble) { this.trouble = null; this.tell(); } return a; } catch (e) { if (!e.shape || k) throw e; } }
    catch (e) {
      const x = e.code === 'ENOENT' || e.code === 'EACCES' ? fault('login', 'Claude Code ist nicht mehr auf diesem Mac.') : e; this.trouble = x.kind === 'login' ? { kind: x.kind, text: x.message } : null; if (this.trouble) this.tell(); throw Object.assign(x, { service: 'abo' });
    }
  }
  // The subscription has nothing left for now
  full(until) { this.until = until > this.clock() ? until : this.clock() + WHILE; this.tell(); return fault('later', `Dein Claude-Abo ist gerade ausgeschöpft. Weiter geht es ${at(this.until)}.`, { service: 'abo', after: this.until - this.clock() }); }
  // Fable is a part of the big subscriptions only, everywhere else it costs extra. support.claude.com/en/articles/15424964, December 2026
  get fable() { return this.on && /max|ultra/i.test(this.mem.get().plan || ''); }
  // model: the one the person has chosen, a key or id of MODELS in claude.js. Then no other takes its place unseen
  async send(bin, { what, system = [], messages, schema, effort = 'medium', search = 0, model: mine, signal, onText }) {
    const own = mine && modelOf(mine), [model, other] = own ? [own.id] : MODELS(effort), craft = [...[system].flat().filter(Boolean), ...(search ? [`Search the web at most ${search} times.`] : []), `TASK: ${what}`].join('\n\n');
    // No tools, no settings, no connectors, no memory of it: it shall write, and touch nothing on this Mac
    const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--model', model, ...(other ? ['--fallback-model', other] : []), '--effort', effort, '--system-prompt', craft,
      '--tools', search ? 'WebSearch' : '', ...(search ? ['--allowedTools', 'WebSearch'] : []), '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands', '--no-session-persistence', ...(schema ? ['--json-schema', JSON.stringify(schema)] : [])];
    // Fable has a limit of its own within the subscription, and an older one may no longer be a part of it. Then the others go on
    const full = credits => own?.old && own.family !== 'fable' && credits ? fault('refused', 'Dieses Modell gehört nicht mehr zu deinem Claude-Abo. Nimm ein neueres.', { service: 'abo' }) : own?.family === 'fable' ? fault('later', 'Fable ist in deinem Claude-Abo gerade ausgeschöpft. Mit Opus geht es weiter.', { service: 'abo' }) : this.full(resets);
    let text = '', json = '', open = null, end = null, bad = null, resets = 0, used = model; const found = new Map();
    const each = m => {
      if (m.type === 'system' && m.subtype === 'init' && m.apiKeySource && m.apiKeySource !== 'none') throw fault('login', 'Claude Code würde einen Schlüssel benutzen statt deines Abos. Melde es mit dem Abo an.');
      if (m.type === 'system' && m.subtype === 'api_retry' && ['rate_limit', 'billing_error'].includes(m.error)) throw full(); // it would go on trying for minutes
      if (m.type === 'rate_limit_event') { const i = m.rate_limit_info || {}; resets = 1000 * (i.resetsAt || 0); if (i.status === 'rejected' || i.errorCode === 'credits_required' || i.isUsingOverage) throw full(i.errorCode === 'credits_required'); } // beyond the subscription it would cost money
      if (m.type === 'assistant') { if (m.error) bad = m.error; else if (m.message?.model) used = m.message.model; }
      if (m.type === 'user' && search) for (const b of [m.message?.content].flat()) if (b?.type === 'tool_result') for (const [, l] of (typeof b.content === 'string' ? b.content : (b.content || []).map(c => c.text || '').join('\n')).matchAll(/^Links: (\[.+\])\s*$/gm)) try { for (const s of JSON.parse(l)) if (s.url) found.set(s.url, { title: s.title, url: s.url }); } catch {}
      if (m.type === 'result') end = m; if (m.type !== 'stream_event') return; const e = m.event;
      if (e.type === 'content_block_start') { open = e.content_block; if (open.name === 'StructuredOutput') json = ''; }
      if (e.type === 'content_block_delta') { if (schema && open?.name === 'StructuredOutput' && e.delta.type === 'input_json_delta') onText?.(json += e.delta.partial_json); if (!schema && e.delta.type === 'text_delta') onText?.(text += e.delta.text); }
    };
    await this.run(bin, args, { input: JSON.stringify({ type: 'user', message: { role: 'user', content: told(messages) } }) + '\n', each, signal, ms: PATIENCE });
    const said = String(end?.result || '');
    if (!end || end.is_error || bad) {
      if (/^(authentication_failed|oauth_org_not_allowed|account_on_hold)$/.test(bad) || /log ?in|authenticat|oauth/i.test(said)) throw fault('login', 'Claude Code ist nicht mehr mit deinem Abo angemeldet.');
      if (/^(rate_limit|billing_error)$/.test(bad) || /hit your .*limit|usage limit/i.test(said)) throw full(); if (bad === 'invalid_request') throw fault('refused', 'Claude konnte mit dieser Anfrage nichts anfangen.', { detail: said });
      if (bad === 'model_not_found') throw fault('refused', own ? 'Dieses Modell gibt es in deinem Claude-Abo nicht. Nimm ein anderes.' : 'Claude Code kennt dieses Modell nicht. Aktualisiere es.', { detail: said });
      if (bad === 'max_output_tokens') throw fault('refused', 'Die Antwort wurde zu lang. Versuche es mit weniger auf einmal.'); if (end?.stop_reason !== 'refusal') throw fault('later', 'Claude ist gerade nicht zu erreichen.', { detail: said });
    }
    if (end.stop_reason === 'refusal') throw fault('refused', 'Claude möchte dazu nichts schreiben. Formuliere es anders.');
    const value = schema ? end.structured_output : said || text; if (schema ? value == null : !value.trim()) throw fault('later', 'Claude hat unlesbar geantwortet.', { shape: true });
    return { value, text: schema ? JSON.stringify(value) : value, usd: 0, sources: [...found.values()], model: used };
  }
}
module.exports = { Abo, told, clean, INSTALL };
