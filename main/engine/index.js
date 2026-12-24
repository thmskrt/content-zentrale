// The engine: from an idea to a finished video, led by the person. This file is the host. It holds what all parts share
// and hands every question of the page to the part it is meant for. See ENGINE.md for how a part is built.
const fs = require('node:fs'), path = require('node:path');
const { fault } = require('./fault.js'), { Claude, MODELS, shape } = require('./claude.js'), { Eleven } = require('./eleven.js'), { Gemini } = require('./gemini.js'), { Writer } = require('./writer.js'), { Abo } = require('./abo.js'), { Jobs } = require('./jobs.js'), { Work, newId } = require('./work.js'), { Folder } = require('./folder.js'), { Studio } = require('./studio.js'), { Chats } = require('./chat.js'), { Agent } = require('./agent.js'), Secs = require('../../app/js/secs.js');
const PARTS = ['teach', 'idea', 'pack', 'script', 'voice', 'scenes', 'film'];
const GATES = { idee: 'Gib zuerst Idee, Titel und Thumbnail frei.', skript: 'Gib zuerst das Skript frei.', schnitt: 'Gib zuerst den Rohschnitt frei.' };
const WHO = `You are the content engine inside a private app in which one person makes videos. That person leads: you propose, they take, change or drop. Everything you write for the audience (titles, scripts, writing in pictures) is in the language of the channel, everything you say to the person is in German.
Never invent facts, numbers, studies, quotes or people. What is not certain is left out or marked as uncertain. Write like a person who has something to say: no filler, no stock phrases, no "it's not X, it's Y", no em dashes, no lists of three for the sake of rhythm.`;

class Engine {
  // dir: the app's data folder. base: where the project folders go. data: the entries. adopt(patches): changes entries here and on the page.
  // images: main/images.js, holds the key for painting. picture(bytes): stores a picture and answers its name. grey(bytes), fit(bytes, side): changed copies.
  // abo: where Claude Code may be, for the tests
  // say(name, x): tells the page. room(slot): makes a studio window. seen(): what the radar and the channel's numbers know, for ideas. youtube(id): title, numbers and picture of any video, fails without access to Google
  constructor({ dir, base, data, adopt, vault, shelf, fetch, images, picture, grey = b => b, fit = b => b, say = () => {}, room, seen = () => ({}), youtube, show = () => {}, abo = {}, clock = Date.now, rest, retries, calm = 1500 }) {
    Object.assign(this, { dir, data, adopt, shelf, fetch, images, picture, grey, fit, say, seen, youtube, show, clock, calm, shape, Secs, newId, fault, late: new Map() });
    const tell = () => this.tell();
    this.claude = new Claude({ vault: vault('claude'), mem: shelf('claude'), fetch, tell, clock, retries });
    this.eleven = new Eleven({ vault: vault('elevenlabs'), fetch, tell });
    this.gemini = new Gemini({ vault: vault('gemini'), mem: shelf('gemini'), fetch, tell, clock });
    this.abo = new Abo({ mem: shelf('abo'), dir: path.join(dir, 'Claude'), tell, clock, ...abo });
    this.writer = new Writer({ mem: shelf('schreiber'), abo: this.abo, claude: this.claude, gemini: this.gemini, clock });
    this.work = new Work({ dir, clock, tell: w => say('work', this.shown(w)) });
    this.folder = new Folder({ base, work: this.work, channel: i => this.channelOf(i)?.name || '' });
    this.studio = new Studio({ open: room });
    this.jobs = new Jobs({ mem: shelf('auftraege'), clock, ...(rest && { rest }), tell: l => say('jobs', l), live: (j, x) => j && say('live', { job: j.id, item: j.item, step: j.step, about: j.about, x }) });
    this.parts = Object.fromEntries(PARTS.map(p => [p, require(`./parts/${p}.js`)(this)])); this.teach = this.parts.teach;
    this.chats = new Chats(this, Object.assign({}, ...Object.values(this.parts).map(p => p.chat || {})));
    this.agent = new Agent(this); this.jobs.learn({ chat: { lane: 'ki', run: (j, ctx) => this.chats.run(j, ctx) } }); for (const p of Object.values(this.parts)) this.jobs.learn(p.jobs || {});
  }
  start() { this.work.tidy(new Set(this.data.all.items.map(i => i.id))); this.jobs.start(); for (const p of Object.values(this.parts)) p.start?.(); this.moved(); if (this.eleven.on) this.eleven.look().catch(() => {}); }
  leave(ms) { return this.jobs.leave(ms); }
  end() { this.jobs.end(); this.agent.end(); this.work.end(); this.studio.end(); }

  /* ---------- entries ---------- */

  item(id) { return this.data.all.items.find(i => i.id === id); }
  channel(id) { return this.data.all.channels.find(c => c.id === id); }
  // Whose video this is. The page works it out the same way (homeOf in store.js)
  channelOf(i) { const own = this.data.all.channels.filter(c => c.own); return this.channel(i.home) || this.channel(i.posts?.[0]?.ch) || own.find(c => i.kind === 'clip' || c.p === 'yt') || own[0]; }
  // fn gets a copy it may change. Answers how the entry is afterwards, null when it is gone. The person's typing at the same moment is joined with it on the page
  change(id, fn) { const was = this.item(id); if (!was) return null; const now = structuredClone(was); fn(now); if (JSON.stringify(was) !== JSON.stringify(now)) this.adopt([['items', id, was, now]]); return now; }
  // Whether the engine makes the picture of this entry itself, then the painter of placeholders (images.js) leaves it alone
  covers(i) { return !!this.parts.pack.covers?.(i); }
  // Checks off a task of a step, if it is there
  tick(id, step, name) { this.change(id, i => { const t = i.tasks?.[step]?.find(t => t.t === name); if (t) t.done = true; }); }
  // The three approvals: 'idee' (idea, title, thumbnail), 'skript', 'schnitt'. What costs money waits for the one before it
  allowed(i, gate) { return !!i.ok?.[gate]; }
  need(i, gate) { if (!this.allowed(i, gate)) throw fault('ok', GATES[gate]); }

  // Entries have changed, whoever did it: names on the disk follow, and what waited for an approval goes on
  changed(list, before) {
    for (const [kind, id, now] of list) {
      if (kind !== 'items') continue; const was = before.items.find(i => i.id === id);
      if (!now) { if (was) { this.jobs.forget(id); clearTimeout(this.late.get(id)); this.late.delete(id); } continue; }
      if (was && JSON.stringify(was.ok || {}) !== JSON.stringify(now.ok || {})) for (const j of this.jobs.list.filter(j => j.item === id && j.state === 'needs' && j.error?.kind === 'ok')) this.jobs.again(j.id);
      if (was && (was.title !== now.title || was.topic !== now.topic || was.secs !== now.secs)) { clearTimeout(this.late.get(id)); this.late.set(id, setTimeout(() => { this.late.delete(id); const i = this.item(id); if (i) this.folder.follow(i); }, this.calm)); }
      for (const p of Object.values(this.parts)) try { p.changed?.(was || null, now); } catch (e) { console.error(e); }
    }
  }

  // Another voice, model or key: a recording that waits for tomorrow or has failed may work now
  voiceChanged(ch) { for (const j of this.jobs.list.filter(j => j.kind === 'voice' && j.error && ['waiting', 'needs', 'error'].includes(j.state))) { const i = this.item(j.item); if (i && (!ch || this.channelOf(i)?.id === ch)) this.jobs.again(j.id); } }

  // Somebody else writes now: what waited for the other one goes on
  moved() { if (this.writer.on) for (const j of this.jobs.list.filter(j => j.state === 'needs' && ['login', 'money', 'limit'].includes(j.error?.kind) && ['abo', 'claude', 'gemini'].includes(j.error.service) && j.error.service !== this.writer.by && j.kind !== 'voice')) this.jobs.again(j.id); for (const p of Object.values(this.parts)) p.moved?.(); this.tell(); }

  /* ---------- asking for a text ---------- */

  // A question about a video (i) or a channel (channel: id). for: which part of the style matters, see teach.brief.
  // The steady texts come first and are cached: who the engine is, the craft of the step, the style of the channel.
  think(i, { what, for: part, system = [], ctx, channel, ...rest }) { return this.writer.ask({ what, system: [WHO, ...[system].flat(), this.teach.brief(channel || this.channelOf(i)?.id, part)], signal: ctx?.signal, ...rest }); }
  // What is known about a video, as text for a question
  facts(i, { script = false } = {}) {
    const c = this.channelOf(i), secs = Secs.numbered(Secs.secsOf(i)), line = (k, v) => v && `${k}: ${v}`;
    return [line('Channel', c && `${c.name} on ${c.p}`), `Format: ${i.kind === 'clip' ? 'short upright video (9:16)' : 'long video (16:9)'}`, line('Topic', i.topic), line('Title', i.title), line('What it is about', i.premise), line('Why somebody clicks', i.why), line('Wanted length', i.target && `${Math.round(i.target / 6) / 10} minutes`),
      i.sources?.length && `Sources:\n${i.sources.map(s => `- ${s.claim ? s.claim + ' ' : ''}(${s.title || ''} ${s.url || ''})`).join('\n')}`,
      script && secs.length && `Script:\n${secs.map(s => `${s.first && s.chap ? `## ${s.chap}\n` : ''}[${s.name}, id ${s.id}]\nSpoken: ${s.text}${s.bild ? `\nPicture: ${s.bild}` : ''}${s.ton ? `\nSound: ${s.ton}` : ''}`).join('\n\n')}`].filter(Boolean).join('\n');
  }

  /* ---------- pictures ---------- */

  // Paints with Cloudflare. refs: pictures it shall go by (bytes, made small here). Answers bytes
  paint({ refs = [], ...o }) { return this.images.paint({ ...o, refs: refs.map(b => this.fit(b, 500)) }); }
  // 'asset:…' for the entry, from bytes and back
  savePicture(bytes) { return 'asset:' + this.picture(bytes); }
  pictureFile(cover) { return cover?.startsWith('asset:') ? path.join(this.data.pictures, path.basename(cover.slice(6))) : null; }
  readPicture(cover) { return fs.promises.readFile(this.pictureFile(cover)); }
  // Where the page and the studio find a picture
  pictureUrl(cover) { return cover?.startsWith('asset:') ? `zentrale://bild/${path.basename(cover.slice(6))}` : null; }

  /* ---------- the page ---------- */

  state() { return { writer: this.writer.state(), abo: this.abo.state(), claude: this.claude.state(), eleven: this.eleven.state(), gemini: this.gemini.state(), painter: { on: this.images.on, trouble: this.images.trouble }, models: MODELS }; }
  tell() { clearTimeout(this.told); this.told = setTimeout(() => this.say('engine', this.state()), 30); }
  // The record as the page gets it: with an address beside every file that is there
  shown(w) {
    const i = this.item(w.id); if (!i) return w; const walk = o => Array.isArray(o) ? o.map(walk) : o && typeof o === 'object' ? { ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, walk(v)])), ...(typeof o.file === 'string' && { url: this.folder.url(i, o.file) }) } : o;
    return walk(w);
  }
  asks = {
    abo: { connect: async () => { await this.abo.connect(); this.writer.choose('abo'); this.jobs.wake(['login']); this.moved(); }, off: () => { this.abo.disconnect(); this.writer.forget('abo'); this.moved(); } },
    claude: { connect: async key => { await this.claude.connect(key); this.jobs.wake(['login', 'money']); this.moved(); }, off: () => { this.claude.disconnect(); this.writer.forget('claude'); this.moved(); }, limit: n => { this.claude.setLimit(n); this.jobs.wake(['limit']); } },
    eleven: { connect: async key => { await this.eleven.connect(key); this.jobs.wake(['login', 'money', 'quota']); }, off: () => this.eleven.disconnect(), look: () => this.eleven.look(), voices: q => this.eleven.voices(q) },
    gemini: { connect: async key => { await this.gemini.connect(key); this.jobs.wake(['login', 'money']); this.voiceChanged(); this.moved(); }, check: () => this.asks.gemini.connect(this.gemini.key), off: () => { this.gemini.disconnect(); this.writer.forget('gemini'); this.moved(); } },
    writer: { choose: by => { this.writer.choose(by); this.moved(); } },
    jobs: { stop: id => this.jobs.stop(id), again: id => this.jobs.again(id), seen: (item, step) => this.jobs.seen(item, step) },
    work: {
      get: id => this.shown(this.work.get(id)),
      // v: 1 or -1, 0 takes it back. ref: what was rated, e.g. the id of a take. what: in words, for the engine
      rate: (id, { step, ref, what, v, note }) => { this.work.change(id, w => { w.rates = w.rates.filter(r => !(r.step === step && r.ref === ref)); if (v) w.rates.push({ at: this.clock(), step, ref, what, v, note }); }); const i = this.item(id); if (v && i) this.teach.rated(i, { step, what, v, note }); },
      back: (id, step, version) => this.chats.back(id, step, version),
      // Shows the folder of a video, or one file in it, in Finder
      show: (id, file) => { const i = this.item(id); if (!i) return; this.show(file && this.folder.has(i, file) ? this.folder.path(i, file) : this.folder.make(i), !!file); },
    },
    agent: Object.fromEntries(['all', 'get', 'send', 'again', 'edit', 'stop', 'take', 'drop', 'undo', 'name', 'move', 'remove', 'project', 'dropProject', 'find'].map(k => [k, (...a) => this.agent.asks[k](...a)])),
    chat: { send: (...a) => this.chats.send(...a), take: (...a) => this.chats.take(...a), drop: (...a) => this.chats.drop(...a) },
    studio: Object.fromEntries(['ready', 'say', 'write', 'done', 'fail'].map(t => [t, (...a) => this.studio.answer(t, ...a)])),
  };
  call(part, what, ...a) { const f = (Object.hasOwn(this.asks, part) && Object.hasOwn(this.asks[part], what) && this.asks[part][what]) || (Object.hasOwn(this.parts, part) && Object.hasOwn(this.parts[part].asks || {}, what) && this.parts[part].asks[what]); if (!f) throw new Error('Unbekannter Auftrag'); return f(...a); }
}
module.exports = { Engine, PARTS };
