// Talking with the engine about a step of a video. What it wants to change comes as an offer, and only the person's yes makes it so.
// Each step brings its own desk: {
//   system: what the engine has to know there, text or list,        schema: the shape of an offer (shape.obj …),
//   context(i, w, about): the state of things now, as text or as content blocks for Claude,
//   offer(i, value, ctx, about): turns Claude's value into the offer that is shown and kept, may paint or compute. null: nothing to offer. Needs a short `label`,
//   apply(i, offer): makes it so,        snapshot(i): what is needed to undo it,        restore(i, data): brings a snapshot back,
//   effort, search, for (which part of the channel's style matters, see teach.brief) }
const { newId } = require('./work.js'), { fault } = require('./fault.js');
const TALK = 24; // that many messages go along
const HOW = `You are talking with the person who makes this video, in their app. Answer in German, briefly and plainly, like a good colleague: say what you changed or think, no praise, no lists of options unless asked.
If they ask for a change, put it into "offer": it is shown to them as a proposal which they take or drop, so never claim that something has already been changed. Change exactly what was asked for and leave everything else as it is, word for word. If they only ask or think aloud, answer in "text" and leave "offer" null.
If what they say is clearly a lasting preference for all their videos ("never do …", "always …"), put it into "rule" as one short German sentence, otherwise null. It is only a proposal as well.`;

class Chats {
  constructor(host, desks) { Object.assign(this, { host, desks }); }
  desk(step) { const d = this.desks[step]; if (!d) throw new Error('Hier gibt es kein Gespräch.'); return d; }
  put(id, step, more) { return this.host.work.change(id, w => { const m = { id: newId(), at: Date.now(), ...more }; (w.chats[step] ||= []).push(m); return m; }); }
  send(id, step, text, about = null) {
    const i = this.host.item(id), t = String(text || '').trim().slice(0, 6000); if (!i || !t) return; this.desk(step);
    this.put(id, step, { who: 'ich', text: t, about }); this.start(i, step);
  }
  start(i, step) { return this.host.jobs.add({ kind: 'chat', title: 'Antwort', item: i.id, step, input: { step }, key: `chat ${i.id} ${step}` }); }
  // Answers whatever has come in since the last answer, also what is written while it thinks
  async run(job, ctx) {
    const { host } = this, { step } = job.input, d = this.desk(step), open = () => { const l = host.work.get(job.item).chats[step] || []; return l.at(-1)?.who === 'ich' ? l : null; };
    for (let list; (list = open());) {
      const i = host.item(job.item); if (!i) return; const about = list.at(-1).about, w = host.work.get(i.id), { obj, str, or } = host.shape;
      const talk = list.slice(-TALK).map(m => ({ role: m.who === 'ich' ? 'user' : 'assistant', content: [{ type: 'text', text: [m.about && `[About: ${m.about.label}]`, m.text, m.offer && `[I proposed: ${m.offer.label}. ${{ open: 'Not decided yet.', taken: 'It was taken.', dropped: 'It was dropped.' }[m.offer.state]}]`].filter(Boolean).join('\n') }] }));
      while (talk[0].role !== 'user') talk.shift(); // a conversation begins with the person
      for (let k = talk.length - 1; k > 0; k--) if (talk[k].role === talk[k - 1].role) talk[k - 1].content.push(...talk.splice(k, 1)[0].content);
      const now = await d.context(i, w, about); talk.at(-1).content.unshift(...(typeof now === 'string' ? [{ type: 'text', text: `<now>\n${now}\n</now>` }] : now));
      const { value } = await host.think(i, { what: 'chat:' + step, for: d.for || step, system: [d.system, HOW].flat(), messages: talk, schema: obj({ text: str('The answer in German'), offer: or(d.schema), rule: or(str()) }), effort: d.effort || 'medium', search: d.search, ctx });
      ctx.check(); const offer = value.offer && await d.offer(host.item(i.id) || i, value.offer, ctx, about); ctx.check();
      this.put(i.id, step, { who: 'engine', text: value.text, about, ...(offer && { offer: { state: 'open', ...offer } }) });
      if (value.rule) host.teach.propose(i, value.rule, 'gespräch');
    }
  }
  message(id, step, mid) { return this.host.work.get(id).chats[step]?.find(m => m.id === mid); }
  async take(id, step, mid) {
    const i = this.host.item(id), d = this.desk(step), offer = this.message(id, step, mid)?.offer; if (!i || offer?.state !== 'open') return null;
    const v = this.host.work.keep(id, step, offer.label, await d.snapshot(i)); await d.apply(i, offer);
    this.host.work.change(id, w => { const m = w.chats[step]?.find(m => m.id === mid); if (m?.offer) Object.assign(m.offer, { state: 'taken', before: v }); }); return v; // the version from before, for an undo
  }
  drop(id, step, mid) { this.host.work.change(id, w => { const m = w.chats[step]?.find(m => m.id === mid); if (m?.offer?.state === 'open') m.offer.state = 'dropped'; }); }
  // Back to an earlier version. What is there now is kept as a version too
  async back(id, step, vid) {
    const i = this.host.item(id), d = this.desk(step), v = this.host.work.get(id).past[step]?.find(v => v.id === vid); if (!i || !v) throw fault('gone', 'Diese Fassung gibt es nicht mehr.');
    const now = this.host.work.keep(id, step, 'Zurückgeholt', await d.snapshot(i)); await d.restore(this.host.item(id), v.data);
    this.host.work.change(id, w => { for (const m of w.chats[step] || []) if (m.offer?.before === vid) m.offer.state = 'open'; }); return now; // what was taken then is an offer again
  }
}
module.exports = { Chats };
