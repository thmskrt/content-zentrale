// What belongs to a video but not to its entry: talks with the engine, takes, scenes, earlier versions, ratings.
// One file per video, only on this Mac. The entry itself (title, script, picture) stays in data.js and travels to the iPhone.
//
// { id, folder,
//   chats:  { verpackung|skript|stimme|schnitt: [{ id, who: 'ich'|'engine', at, text, about: { id, label }|null, offer?: { state: 'open'|'taken'|'dropped', ... } }] },
//   rates:  [{ at, step, ref, what, v: 1|-1, note }],
//   past:   { [step]: [{ id, at, why, data }] },          earlier versions, newest first
//   covers: [{ id, at, cover, base, spec }],              thumbnails, newest last. cover: with writing, base: without
//   takes:  { [section]: [{ id, at, file, text, how, dur, gap, words: [[word, from, to]], guess?, own? }] }, take: { [section]: take in use },
//   scenes: { [section]: [{ id, at, by, why, spec, take, dur, file?, print? }] }, scene: { [section]: scene in use }, cut: see parts/scenes.js,
//   sound:  { music?: [{ file, from?, to?, gain, ... }] },          from and to: ids of sections
//   titles, idea: see parts/idea.js,        script: see parts/script.js,        voice: see parts/voice.js,
//   films:  [{ id, at, file, srt, dur, size, loud, marks: [{ id, nr, at, chap?, says }], of }] }
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { Pen } = require('../data.js');
const PAST = 30, OLD = 30 * 864e5, SAFE = /^[A-Za-z0-9_-]+$/;
const blank = id => ({ id, folder: null, chats: {}, rates: [], past: {}, covers: [], takes: {}, take: {}, scenes: {}, scene: {}, sound: {}, films: [] });
const newId = () => 'w' + crypto.randomUUID().slice(0, 8);

class Work {
  constructor({ dir, tell = () => {}, clock = Date.now }) { Object.assign(this, { dir: path.join(dir, 'Werkstatt'), tell, clock, all: new Map(), pens: new Map() }); fs.mkdirSync(this.dir, { recursive: true }); }
  file(id) { if (!SAFE.test(id)) throw new Error('Unbekannter Eintrag'); return path.join(this.dir, id + '.json'); }
  // The record as it is. Not to be changed, that is what change() is for
  get(id) {
    let w = this.all.get(id); if (w) return w; const file = this.file(id);
    try { w = { ...blank(id), ...JSON.parse(fs.readFileSync(file, 'utf8')), id }; } catch (e) { if (e.code !== 'ENOENT') { try { fs.renameSync(file, file + '.kaputt'); } catch { /* nothing to save */ } } w = blank(id); }
    this.all.set(id, w); return w;
  }
  // fn gets a copy it may change. Whatever it answers is handed on
  change(id, fn) {
    const w = structuredClone(this.get(id)), r = fn(w); this.all.set(id, w);
    let p = this.pens.get(id); if (!p) this.pens.set(id, p = new Pen(this.file(id), () => JSON.stringify(this.all.get(id)))); p.write().catch(e => console.error(e));
    this.tell(w); return r;
  }
  // Keeps how something was before it changes. data is whatever the step needs to bring it back
  keep(id, step, why, data) { return this.change(id, w => { const v = { id: newId(), at: this.clock(), why, data }; w.past[step] = [v, ...(w.past[step] || [])].slice(0, PAST); return v.id; }); }
  // Records of entries that have been gone for a month. The project folder is never touched
  tidy(alive) { for (const f of fs.readdirSync(this.dir)) { const p = path.join(this.dir, f); if (f.endsWith('.json') && !alive.has(f.slice(0, -5)) && this.clock() - fs.statSync(p).mtimeMs > OLD) fs.unlinkSync(p); } }
  end() { for (const p of this.pens.values()) try { p.end(); } catch (e) { console.error(e); } }
}
module.exports = { Work, newId };
