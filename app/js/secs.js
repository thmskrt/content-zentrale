// A script in sections, and how everything made from it is called. Used by the page, the Mac and the iPhone.
// An entry keeps `secs`: [{ id, chap?, text, bild, ton }]. A section with `chap` (its name, may be empty) begins a new part.
// The number is never stored, it follows from the place: SEC. 1.4 is the fourth section of the first part.
(root => {
const words = t => (t || '').trim() ? t.trim().split(/\s+/).length : 0;
const newId = () => 's' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);

// Text without sections, from the time before or from an older iPhone, becomes sections: one per paragraph, nothing gets lost.
// The id follows from the text and the place, so that Mac and iPhone come to the same sections without asking each other.
const hash = t => { let h = 2166136261; for (let k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619); return (h >>> 0).toString(36); };
const split = text => (text || '').split(/\n\s*\n/).map(t => t.trim()).filter(Boolean).map((text, k) => ({ id: `s${k}${hash(text)}`, text, bild: '', ton: '' }));
const secsOf = i => { const have = i.secs || [], ids = new Set(have.map(s => s.id)); return [...have, ...split(i.script).filter(s => !ids.has(s.id))]; };
// Only this one writes sections. What still lies in `script` moves over with it
function put(i, secs) { i.secs = secs; i.script = ''; }
// What is spoken, as plain text
const scriptOf = i => [...(i.secs || []).map(s => s.text.trim()), (i.script || '').trim()].filter(Boolean).join('\n\n');

function numbered(secs) {
  let part = 0, n = 0;
  return secs.map((s, k) => { if (!k || s.chap != null) { part++; n = 0; } n++; const nr = `${part}.${n}`; return { ...s, nr, name: `SEC. ${nr}`, first: n === 1, part }; });
}

// The recording and the scene in use for a section, out of the record of a video (main/engine/work.js), null while there is none
const takeOf = (w, s) => w.takes?.[s.id]?.find(t => t.id === w.take?.[s.id]) || null, sceneOf = (w, s) => w.scenes?.[s.id]?.find(x => x.id === w.scene?.[s.id]) || null;
// Whether the text has changed since it was recorded
const spoken = t => (t || '').replace(/\s+/g, ' ').trim(), oldTake = (w, s) => { const t = takeOf(w, s); return !!t && spoken(t.text) !== spoken(s.text); };

/* ---------- names on the disk ---------- */

// What Finder and every other system take as a name. No slash, no colon, no dot in front, not endless
const clean = (t, max = 90) => (t || '').normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[/\\:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, max).replace(/[ .]+$/, '');
// LAW OF ATTRACTION. The topic, or the title where there is none
const label = i => clean(i.topic || i.title, 60).toUpperCase() || 'OHNE TITEL';
// 'SEC. 1.4 LAW OF ATTRACTION SKRIPT.mp3'
const fileName = (i, nr, what, ext) => `${nr ? `SEC. ${nr} ` : ''}${label(i)}${what ? ' ' + what : ''}.${ext}`;

/* ---------- working on the sections ---------- */

// All of these answer a new list and leave the old one as it is. What is not touched keeps every letter.
// A part is its name and its sections. That way a name stays where it is when the section goes that carried it
const WPM = 150, FIELDS = ['text', 'bild', 'ton'], LONG = 75; // a picture that has to last longer than 30 seconds (75 words) gets boring
const blank = secs => !secs.some(s => FIELDS.some(f => (s[f] || '').trim()));
const parts = secs => { const out = []; secs.forEach((s, k) => { if (!k || s.chap != null) out.push({ chap: s.chap ?? null, secs: [] }); out.at(-1).secs.push(s); }); return out; };
const flat = list => list.filter(p => p.secs.length).flatMap(p => p.secs.map((s, n) => { const chap = n ? null : p.chap; if ((s.chap ?? null) === chap) return s; const { chap: _, ...rest } = s; return chap == null ? rest : { id: s.id, chap, ...rest }; }));
const find = (list, id) => { for (const p of list) { const k = p.secs.findIndex(s => s.id === id); if (k >= 0) return [p, k]; } return null; };
// Puts s before or after the section to, without one at the very beginning
function add(secs, s, to = null, side = 'after') {
  const l = parts(secs), at = to != null && find(l, to); if (!l.length) return [s];
  if (at) at[0].secs.splice(at[1] + (side === 'after' ? 1 : 0), 0, s); else l[0].secs.unshift(s); return flat(l);
}
const drop = (secs, id) => { const l = parts(secs), at = find(l, id); if (!at) return secs; at[0].secs.splice(at[1], 1); return flat(l); };
// Brings a deleted section back to where it stood in was, whatever has happened to the others since
function undrop(secs, was, id) {
  const k = was.findIndex(s => s.id === id), s = was[k]; if (!s || secs.some(x => x.id === id)) return secs; const here = x => x && secs.find(s => s.id === x.id), next = here(was[k + 1]), before = was.slice(0, k).reverse().find(here), { chap, ...bare } = s;
  if (chap != null && next && was[k + 1].chap == null) return part(add(secs, bare, next.id, 'before'), id, next.chap ?? chap); // it had handed its part on to the next one
  const l = before || !next ? add(secs, bare, before?.id) : part(add(secs, bare, next.id, 'before'), next.id, next.chap ?? null); return part(l, id, chap);
}
const move = (secs, id, to, side = 'after') => { const s = secs.find(s => s.id === id); return !s || id === to ? secs : add(drop(secs, id), s, to, side); };
// One place up (-1) or down (1). At the edge of a part it goes over into the next one
function step(secs, id, d) {
  const l = parts(secs), at = find(l, id); if (!at) return secs; const [p, k] = at, s = p.secs[k];
  if (p.secs[k + d]) { p.secs.splice(k, 1); p.secs.splice(k + d, 0, s); return flat(l); }
  const next = l[l.indexOf(p) + d]; if (!next) return secs; p.secs.splice(k, 1); d < 0 ? next.secs.push(s) : next.secs.unshift(s); return flat(l);
}
// Cuts a section where the caret stands. What was seen stays with the first half, the second gets an id of its own.
// At the very beginning an empty one comes before it, so that the recording stays with its text
function cut(secs, id, at, fresh = newId()) {
  const s = secs.find(s => s.id === id); if (!s) return secs; const a = s.text.slice(0, at).trimEnd(), b = s.text.slice(at).trimStart(), none = { id: fresh, text: '', bild: '', ton: '' };
  if (!a && b) return add(secs, none, id, 'before');
  return add(secs.map(x => x === s ? { ...s, text: a } : x), { ...none, text: b }, id);
}
const both = (a, b, by) => a && b ? a + by + b : a || b || '';
// Joins a section with the one before it. Answers { secs, id, at }: where the caret stands then
function join(secs, id) {
  const k = secs.findIndex(s => s.id === id); if (k < 1) return null; const p = secs[k - 1], s = secs[k], a = p.text.trimEnd(), one = { ...p, text: both(a, s.text, ' '), bild: both(p.bild, s.bild, '\n'), ton: both(p.ton, s.ton, '\n') };
  return { secs: drop(secs, id).map(x => x.id === p.id ? { ...one, ...(x.chap != null && { chap: x.chap }) } : x), id: p.id, at: a ? a.length + (s.text ? 1 : 0) : 0 };
}
// A part begins with this section and is called name. null: none begins here any more
const part = (secs, id, name) => secs.map(s => { if (s.id !== id) return s; const { chap, ...rest } = s; return name == null ? rest : { id, chap: name, ...rest }; });
// With numbers and with the time at which each one is spoken, in seconds
const timed = secs => { let n = 0; return numbered(secs).map(s => { const w = words(s.text), at = n / WPM * 60; n += w; return { ...s, words: w, at, dur: w / WPM * 60 }; }); };

/* ---------- what the engine would like to change ---------- */

// A change: { do: 'edit', id, was, now } (only the fields that change), { do: 'insert', id, s, chap, to, side }, { do: 'delete', id, was }, { do: 'move', id, to, side }, { do: 'part', id, was, chap }.
// The fields that somebody has changed since. These stay as they are
const clash = (c, s) => !s ? [] : c.do === 'edit' ? Object.keys(c.now).filter(f => (s[f] || '') !== c.was[f] && s[f] !== c.now[f]) : c.do === 'delete' ? FIELDS.filter(f => (s[f] || '') !== c.was[f]) : c.do === 'part' ? ((s.chap ?? null) !== c.was && (s.chap ?? null) !== c.chap ? ['chap'] : []) : [];
// order: the ids as they stood when it was proposed. When a neighbour is gone meanwhile, the one before it counts.
// Answers { secs, left }: left are the changes that were not made, by their place in the list
function change(secs, changes, order = []) {
  let l = secs; const left = [], get = id => l.find(s => s.id === id), last = new Map();
  const near = ({ to, side }) => { if (get(to)) return [to, side]; for (let k = order.indexOf(to) - 1; k >= 0; k--) if (get(order[k])) return [order[k], 'after']; return l.length ? [l[0].id, 'before'] : [null, 'after']; };
  // several that go behind the same section keep their order among each other
  const place = c => { const key = c.side + c.to, [to, side] = c.side === 'after' && get(last.get(key)) ? [last.get(key), 'after'] : near(c); last.set(key, c.id); return [to, side]; };
  changes.forEach((c, n) => {
    const s = get(c.id);
    if (c.do === 'insert') { if (!s) { l = add(l, { id: c.id, ...c.s }, ...place(c)); if (c.chap != null) l = part(l, c.id, c.chap); } return; }
    if (!s) { if (c.do !== 'delete') left.push(n); return; } const own = clash(c, secs.find(x => x.id === c.id) || s); // compared with how it stood before the steps above
    if (c.do === 'edit') { const now = Object.fromEntries(Object.entries(c.now).filter(([f]) => !own.includes(f))); if (own.length) left.push(n); if (Object.keys(now).length) l = l.map(x => x === s ? { ...s, ...now } : x); }
    else if (own.length) left.push(n);
    else if (c.do === 'delete') l = drop(l, c.id); else if (c.do === 'move') l = move(l, c.id, ...place(c)); else l = part(l, c.id, c.chap);
  });
  return { secs: l, left };
}

/* ---------- reading it through ---------- */

// What can be counted: sections that are too long for one picture, and phrases that come twice. A note: { sec, kind, quote?, with?, words? }
const tokens = t => [...(t || '').matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)].map(m => ({ w: m[0].toLowerCase().replace(/’/g, "'"), from: m.index, to: m.index + m[0].length }));
const SAME = 5; // that many words in a row are a repetition somebody hears
function flaws(secs) {
  const out = [], seen = new Map(), all = secs.map(s => tokens(s.text)), key = (t, k) => t.slice(k, k + SAME).map(x => x.w).join(' ');
  secs.forEach((s, n) => {
    const t = all[n]; if (words(s.text) > LONG) out.push({ sec: s.id, kind: 'laenge', words: words(s.text) });
    for (let k = 0; k + SAME <= t.length; k++) {
      const was = seen.get(key(t, k)); if (!was || was[0] === n) continue;
      let len = SAME; while (t[k + len] && all[was[0]][was[1] + len]?.w === t[k + len].w) len++;
      out.push({ sec: s.id, kind: 'wiederholung', with: secs[was[0]].id, quote: s.text.slice(t[k].from, t[k + len - 1].to) }); k += len - 1;
    }
    for (let k = 0; k + SAME <= t.length; k++) if (!seen.has(key(t, k))) seen.set(key(t, k), [n, k]);
  });
  return out;
}
const print = s => hash(FIELDS.map(f => s[f] || '').join('\n'));
// Whether a note still holds. It is settled as soon as its passage has changed or its section is gone
function holds(note, secs) {
  const s = secs.find(s => s.id === note.sec); if (!s || (note.asked && print(s) !== note.asked)) return false; // once it went into the conversation, any change to the section settles it
  if (note.kind === 'laenge' && note.words) return words(s.text) > LONG;
  if (note.with) { const o = secs.find(s => s.id === note.with), q = tokens(note.quote).map(x => x.w).join(' '); return !!o && [s, o].every(x => tokens(x.text).map(x => x.w).join(' ').includes(q)); }
  return note.quote ? s.text.includes(note.quote) : print(s) === note.print;
}

const Secs = { words, newId, split, secsOf, put, scriptOf, numbered, takeOf, sceneOf, oldTake, clean, label, fileName };
Object.assign(Secs, { WPM, FIELDS, LONG, blank, parts, add, drop, undrop, move, step, cut, join, part, timed, clash, change, flaws, holds, print });
if (typeof module === 'object') module.exports = Secs; else root.Secs = Secs;
})(globalThis);
