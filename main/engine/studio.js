// A window nobody sees, in which pictures and films are put together: the page has the typefaces, the canvas and the video encoder, the Mac has the files.
// One for pictures and one for films, so that a thumbnail does not wait for a render. Made when it is needed, closed when it has been quiet.
const { fault } = require('./fault.js');
const QUIET = 9e4;
class Studio {
  // open(slot): makes the window and answers { send(name, x), close(), gone(f) }. Its page is app/studio.html
  constructor({ open, quiet = QUIET }) { Object.assign(this, { open, quiet, rooms: new Map(), jobs: new Map(), n: 0 }); }
  async room(slot) {
    let r = this.rooms.get(slot);
    if (!r) {
      r = {}; r.ready = new Promise((ok, no) => { r.ok = ok; setTimeout(() => no(fault('later', 'Das Studio öffnet sich nicht.')), 2e4).unref?.(); }); r.ready.catch(() => {}); this.rooms.set(slot, r);
      r.win = this.open(slot); r.win.gone(() => { if (this.rooms.get(slot) === r) this.rooms.delete(slot); for (const [id, j] of this.jobs) if (j.slot === slot) { this.jobs.delete(id); j.no(fault('later', 'Das Studio wurde unterbrochen.')); } });
    }
    clearTimeout(r.timer); await r.ready; return r;
  }
  // what: a task that a script of studio.html knows (Studio.can). x: what it needs, plain data and addresses.
  // say(text, done): progress. write(position, bytes): where the task sends a big result piece by piece. Answers what the task answers
  async run(what, x, { slot = 'bild', signal, say = () => {}, write } = {}) {
    const r = await this.room(slot).catch(e => { this.rooms.get(slot)?.win?.close(); this.rooms.delete(slot); throw e; }), id = 'r' + ++this.n; if (signal?.aborted) throw fault('stopped', 'Angehalten.');
    const stop = () => { r.win.send('studio', { id, what: 'stop' }); this.jobs.get(id)?.no(fault('stopped', 'Angehalten.')); this.jobs.delete(id); };
    signal?.addEventListener('abort', stop, { once: true });
    try { return await new Promise((ok, no) => { this.jobs.set(id, { slot, ok, no, say, write }); r.win.send('studio', { id, what, x }); }); }
    finally { signal?.removeEventListener('abort', stop); if (![...this.jobs.values()].some(j => j.slot === slot)) { clearTimeout(r.timer); r.timer = setTimeout(() => { this.rooms.delete(slot); r.win.close(); }, this.quiet); r.timer.unref?.(); } }
  }
  // What comes from the window
  answer(type, id, ...a) {
    if (type === 'ready') { this.rooms.get(id)?.ok(); return; }
    const j = this.jobs.get(id); if (!j) throw fault('stopped', 'Angehalten.');
    if (type === 'say') j.say(...a); else if (type === 'write') return j.write(...a);
    else { this.jobs.delete(id); if (type === 'done') j.ok(a[0]); else j.no(fault(a[1] || 'broken', a[0])); }
  }
  end() { for (const r of this.rooms.values()) r.win?.close(); this.rooms.clear(); }
}
module.exports = { Studio };
