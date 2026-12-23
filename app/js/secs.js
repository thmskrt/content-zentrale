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

const Secs = { words, newId, split, secsOf, put, scriptOf, numbered, takeOf, sceneOf, oldTake, clean, label, fileName };
if (typeof module === 'object') module.exports = Secs; else root.Secs = Secs;
})(globalThis);
