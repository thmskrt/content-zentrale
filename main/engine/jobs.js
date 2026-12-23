// Everything the engine is working on, for several videos at once. Each lane takes a few jobs at a time, so that a long render
// does not hold up a title. The list survives a restart: what was running begins again, so a job has to skip what it has already done.
// States: waiting, running, ready (done, not looked at yet), needs (the person has to do something), error, and gone once it was seen.
const crypto = require('node:crypto'), { NEEDS, AGAIN } = require('./fault.js');
const LANES = { ki: 3, bild: 1, stimme: 2, ton: 1, film: 1 }, REST = [5e3, 2e4, 6e4, 3e5], KEEP = 60, LONG = 6e5;

class Jobs {
  // mem: box that keeps the list. tell(list): something changed. live(job, x): something half done to show meanwhile, not kept
  constructor({ mem, tell = () => {}, live = () => {}, clock = Date.now, lanes = LANES, rest = REST }) { Object.assign(this, { mem, tell, live, clock, lanes, rest, kinds: {}, stops: new Map(), runs: new Map(), timers: new Map(), told: null, list: (mem.get().list || []).map(j => j.state === 'running' ? { ...j, state: 'waiting', again: true } : j) }); }
  // A kind of work: { lane, run(job, ctx) }. What run answers is kept with the job as `result` (small!), or nothing
  learn(kinds) { Object.assign(this.kinds, kinds); }
  // Whoever waits for tomorrow still does so after a restart, everything else tries at once
  start() { this.list = this.list.filter(j => this.kinds[j.kind]); for (const j of this.list) if (j.state === 'waiting' && j.until > this.clock() + LONG) this.wait(j.id); this.keep(); this.next(); }
  // Looks at the clock now and then instead of trusting a long timer, which stands still while the Mac sleeps
  wait(id) { clearTimeout(this.timers.get(id)); const left = (this.find(id)?.until || 0) - this.clock(); if (left <= 0) { this.timers.delete(id); this.next(); } else this.timers.set(id, setTimeout(() => this.wait(id), Math.min(left, 3e4))); }
  find(id) { return this.list.find(j => j.id === id); }
  state() { return this.list.map(({ input, tries, key, ...j }) => j); }
  keep() { this.mem.set({ list: this.list }); this.say(0); }
  say(ms = 120) { if (!ms) { clearTimeout(this.told); this.told = null; this.tell(this.state()); } else this.told ||= setTimeout(() => { this.told = null; this.tell(this.state()); }, ms); }
  put(id, more) { this.list = this.list.map(j => j.id === id ? { ...j, ...more } : j); this.keep(); }

  // kind, title (what the person reads), item and step (where it belongs), about (a section or scene), input (what run needs).
  // key: only one with the same key at a time, a second one replaces one that waits or has failed and joins one that runs.
  add({ kind, title, item = null, step = null, about = null, input = null, key = [kind, item, about].filter(Boolean).join(' '), quiet }) {
    if (!this.kinds[kind]) throw new Error('Unbekannter Auftrag: ' + kind);
    const same = this.list.find(j => j.key === key); if (same?.state === 'running') return same.id; if (same) this.list = this.list.filter(j => j !== same);
    const j = { id: 'a' + crypto.randomUUID().slice(0, 8), kind, key, title, item, step, about, input, state: 'waiting', at: this.clock(), done: 0, text: '', ...(quiet && { quiet: true }) };
    this.list = [...this.list, j].slice(-KEEP * 4); this.keep(); this.next(); return j.id;
  }
  next() {
    if (this.ending) return; for (const j of this.list) {
      if (j.state !== 'waiting' || this.timers.has(j.id)) continue;
      const { lane } = this.kinds[j.kind], busy = this.list.filter(x => x.state === 'running' && this.kinds[x.kind].lane === lane).length;
      if (busy < (this.lanes[lane] || 1)) { const p = this.run(j).finally(() => { if (this.runs.get(j.id) === p) this.runs.delete(j.id); }); this.runs.set(j.id, p); }
    }
  }
  async run(j) {
    const stop = new AbortController(); this.stops.set(j.id, stop); this.put(j.id, { state: 'running', error: null, done: 0, text: '', since: this.clock() });
    const ctx = {
      signal: stop.signal,
      // text: what is happening right now. done: 0 to 1, when it is known
      say: (text, done) => { const x = this.find(j.id); if (x?.state !== 'running') return; if (text != null) x.text = text; if (done != null) x.done = done; this.say(); },
      live: x => { if (!stop.signal.aborted) this.live(this.find(j.id), x); },
      check: () => { if (stop.signal.aborted) throw Object.assign(new Error('Angehalten.'), { kind: 'stopped' }); if (this.ending) throw Object.assign(new Error('Geht nach dem nächsten Start weiter.'), { kind: 'ending' }); },
    };
    try {
      const result = await this.kinds[j.kind].run(this.find(j.id), ctx); ctx.check();
      this.stops.delete(j.id); if (j.quiet) this.drop(j.id); else this.put(j.id, { state: 'ready', done: 1, text: '', result: result ?? null, tries: 0, ended: this.clock() });
    } catch (e) {
      this.stops.delete(j.id); const x = this.find(j.id); if (!e.kind) console.error(e);
      if (!x) { /* thrown away meanwhile */ }
      else if (stop.signal.aborted || e.kind === 'stopped') this.drop(j.id);
      else if (e.kind === 'ending') this.put(j.id, { state: 'waiting', again: true });
      else {
        // Without a net it goes on trying, and a wait until tomorrow is no failed attempt
        const long = e.after > LONG, tries = long ? x.tries || 0 : e.kind === 'offline' ? Math.min((x.tries || 0) + 1, this.rest.length) : (x.tries || 0) + 1, error = { kind: e.kind || 'other', text: e.kind ? e.message : 'Das hat nicht geklappt.', ...(e.service && { service: e.service }) };
        if (AGAIN.includes(e.kind) && tries <= this.rest.length) { const ms = Math.max(e.after || 0, this.rest[tries - 1] || 0); this.put(j.id, { state: 'waiting', tries, error, until: this.clock() + ms }); this.wait(j.id); }
        else this.put(j.id, { state: NEEDS.includes(e.kind) ? 'needs' : 'error', error, tries: 0 });
      }
    }
    this.next();
  }
  drop(id) { clearTimeout(this.timers.get(id)); this.timers.delete(id); this.list = this.list.filter(j => j.id !== id); this.keep(); }
  stop(id) { const s = this.stops.get(id); if (s) s.abort(); this.drop(id); this.next(); }
  again(id) { const j = this.find(id); if (!j || j.state === 'running') return; clearTimeout(this.timers.get(id)); this.timers.delete(id); this.put(id, { state: 'waiting', error: null, tries: 0 }); this.next(); }
  // The person has looked at it: what is done goes off the list
  seen(item, step) { const n = this.list.length; this.list = this.list.filter(j => !(j.state === 'ready' && j.item === item && (!step || j.step === step))); if (this.list.length !== n) this.keep(); }
  // An entry is gone: nobody waits for its results any more
  forget(item) { for (const j of this.list.filter(j => j.item === item)) this.stop(j.id); }
  // A key was renewed or a limit raised: whatever waited for that goes on
  wake(kinds) { for (const j of this.list.filter(j => j.state === 'needs' && kinds.includes(j.error?.kind))) this.again(j.id); }
  running(kind, item) { return this.list.some(j => j.kind === kind && (!item || j.item === item) && ['waiting', 'running'].includes(j.state)); }
  // Quitting: what is being paid for right now may still arrive, nothing new begins. Never takes longer than ms
  leave(ms) { this.ending = true; const l = this.list.filter(j => j.state === 'running' && ['stimme', 'ton', 'bild'].includes(this.kinds[j.kind].lane)).map(j => this.runs.get(j.id)); return l.length ? Promise.race([Promise.allSettled(l), new Promise(ok => setTimeout(ok, ms))]) : null; }
  end() { this.keep = () => {}; for (const t of this.timers.values()) clearTimeout(t); for (const s of this.stops.values()) s.abort(); } // what runs now stays on the list, it goes on after the next start
}
module.exports = { Jobs, LANES };
