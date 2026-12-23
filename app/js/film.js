// The finished video: one button, how far it is, and the result to watch. Stands at the top of the step "Upload".

// What a film was made of, and what has changed since. The Mac uses this too, so it knows nothing of the page (main/engine/parts/film.js).
const FilmOf = (() => {
  const X = typeof module === 'object' ? require('./secs.js') : Secs;
  // The sections that go into the film: everything with a scene, and everything that is spoken
  const list = (i, w) => X.numbered(X.secsOf(i)).filter(s => X.sceneOf(w, s) || s.text.trim());
  const hash = t => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let k = 0; k < t.length; k++) { const c = t.charCodeAt(k); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a ^ b >>> 16) >>> 0).toString(36) + ((b ^ a >>> 13) >>> 0).toString(36); };
  // Files change their names with the title. In the record they stand under `file`, there the names follow, so they are kept beside the rest and not in it
  const files = o => { const l = []; JSON.stringify(o ?? null, (k, v) => { if (k === 'file' && typeof v === 'string') l.push({ file: v }); return v; }); return l; }, rest = o => JSON.stringify(o ?? null, (k, v) => k === 'file' || k === 'url' ? undefined : v);
  // One entry per section: look (all that decides on the picture), voice and sounds (all that is only heard)
  const of = (i, w) => ({
    clip: i.kind === 'clip', music: (w.sound?.music || []).map(({ file, from, to, gain }) => ({ file, from, to, gain })),
    secs: list(i, w).map(s => { const x = X.sceneOf(w, s), { sounds = [], voice, ...spec } = x?.spec || {}; return { id: s.id, look: hash(rest([spec, x?.dur, x?.take])), files: files(spec), take: w.take?.[s.id] || null, voice: [voice?.at || 0, voice?.gain ?? 1], sounds: sounds.map(({ file, at, gain }) => ({ file, at, gain })) }; }),
  });
  const plain = o => JSON.stringify(o ?? null, (k, v) => k === 'url' ? undefined : v), same = (a, b) => plain(a) === plain(b);
  const seen = (a, b) => a.look === b.look && same(a.files, b.files), heard = (a, b) => a.take === b.take && same(a.voice, b.voice) && same(a.sounds, b.sounds);
  // null when the film is what it would be now, otherwise { secs: the sections that are different now, order, gone: how many are missing, music }
  function changes(i, w, film) {
    const was = film.of, now = of(i, w); if (!was) return null; const old = new Map(was.secs.map(s => [s.id, s])), here = new Set(now.secs.map(s => s.id));
    const secs = list(i, w).filter((s, k) => { const o = old.get(s.id); return !o || !seen(o, now.secs[k]) || !heard(o, now.secs[k]); }), gone = was.secs.filter(s => !here.has(s.id)).length, order = !same(was.secs.map(s => s.id).filter(id => here.has(id)), now.secs.map(s => s.id).filter(id => old.has(id))), music = !same(was.music, now.music);
    return secs.length || gone || order || music || was.clip !== now.clip ? { secs, gone, order, music } : null;
  }
  return { list, of, seen, changes, same };
})();
if (typeof module === 'object') module.exports = FilmOf;
