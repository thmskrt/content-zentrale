// The finished video without a window: subtitles, what has changed since, how the sound is put together, and the job that leads all of it.
// What the studio really writes is measured in film.e2e.js.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { setup, item, until, wait } = require('./mac.js');
const Mix = require('../app/js/draw/film.js'), FilmOf = require('../app/js/film.js'), Subs = require('../main/engine/subtitles.js'), { RATE, SEC, gain, two } = Mix, close = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what || ''} ${a} is not ${b} ± ${off}`);
const tone = (n, f, a, from = 0) => Float32Array.from({ length: n }, (_, k) => a * Math.sin(2 * Math.PI * f * (k + from) / RATE)), both = x => [x, x.slice()], cat = l => { const o = new Float32Array(l.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of l) { o.set(x, at); at += x.length; } return o; };
const all = async it => { const l = []; for await (const x of it) l.push(x); return [cat(l.map(x => x[0])), cat(l.map(x => x[1]))]; };

/* ---------- subtitles ---------- */

// Words with even times, as if somebody read them
const says = (text, from = .1, each = .36) => text.replace(/\[[^\]]*\]/g, '').split(/\s+/).filter(Boolean).map((w, k) => [w, from + k * each, from + (k + .9) * each]);
const LONG = 'Every morning somebody sets up the board again, and every evening you tell yourself that the last move was yours. It was not. In 1957, a researcher named Curt Richter put rats into jars of water and watched how long they swam. Most gave up within fifteen minutes; the ones he had once lifted out, dried and put back swam for sixty hours. Hope, it turns out, is not a feeling. It is a memory of having been saved.';
const check = (l, { line, most }) => { for (const [k, c] of l.entries()) { const rows = c.text.split('\n'); assert.ok(rows.length <= 2, c.text); for (const r of rows) assert.ok(r.length <= line, `${r.length}: ${r}`); assert.ok(c.to > c.from && c.to - c.from <= most + .01, `${c.to - c.from}`); if (l[k + 1]) assert.ok(l[k + 1].from >= c.to, 'one after the other'); } };

test('subtitles: two lines at most, never too long, whole sentences where it goes', () => {
  const l = Subs.cues([{ at: 2, words: Subs.timed(LONG, says(LONG), 40) }], { dur: 40 }); check(l, { line: 42, most: 6 });
  assert.equal(l.map(c => c.text.replace('\n', ' ')).join(' '), LONG); assert.ok(l.every(c => c.to - c.from >= 1), 'nobody has to hurry'); close(l[0].from, 2.1, 1e-6);
  assert.ok(l.some(c => c.text.endsWith('was yours.')) && l.some(c => c.text.endsWith('a feeling.')), l.map(c => c.text).join(' | ')); assert.ok(!l.some(c => /\b(the|a|of|and|you|was)$/.test(c.text)), 'nothing is torn apart');
});
test('subtitles of a Short are shorter', () => { const l = Subs.cues([{ at: 0, words: says(LONG) }], { clip: true, dur: 40 }); check(l, { line: 22, most: 2.8 }); assert.equal(l.map(c => c.text.replace('\n', ' ')).join(' '), LONG); });
test('subtitles are spelled like the script, also where the voice says it differently', () => {
  const heard = [['In', .1, .2], ['nineteen', .2, .6], ['fifty', .6, .8], ['seven', .8, 1.1], ['a', 1.2, 1.3], ['researcher', 1.3, 1.9], ['named', 1.9, 2.2], ['kurt', 2.2, 2.5], ['Richter', 2.5, 3]], w = Subs.timed('[calm] In 1957, a researcher – named Curt Richter', heard, 3.2);
  assert.deepEqual(w.map(x => x[0]), ['In', '1957,', 'a', 'researcher –', 'named', 'Curt', 'Richter']); assert.deepEqual(w[3].slice(1), [1.3, 1.9]); assert.ok(w[1][1] >= .2 && w[1][2] <= 1.2, String(w[1])); assert.ok(w.every((x, k) => x[2] >= x[1] && (!k || x[1] >= w[k - 1][2] - 1e-6)), 'in order');
  assert.deepEqual(Subs.timed('Nothing was heard here.', [], 2).map(x => x[0]).join(' '), 'Nothing was heard here.'); assert.deepEqual(Subs.timed('', [], 2), []);
});
test('subtitles as a file and back', () => { const l = [{ from: 0, to: 1.5, text: 'One.' }, { from: 3661.0666, to: 3663, text: 'Two\nlines.' }]; const t = Subs.write(l); assert.equal(t, '1\n00:00:00,000 --> 00:00:01,500\nOne.\n\n2\n01:01:01,067 --> 01:01:03,000\nTwo\nlines.\n'); assert.deepEqual(Subs.read(t.replace(/\n/g, '\r\n')), [l[0], { ...l[1], from: 3661.067 }]); });
test('a pause between two sections keeps the subtitle of the first from standing on', () => { const l = Subs.cues([{ at: 0, words: says('It was not.') }, { at: 9, words: says('And now?') }], { dur: 12 }); assert.equal(l.length, 2); assert.ok(l[0].to < 1.9, String(l[0].to)); close(l[1].from, 9.1, 1e-6); });

/* ---------- what has changed since ---------- */

const video = () => { const i = item('a', { secs: ['One.', 'Two.', 'Three.'].map((text, k) => ({ id: 's' + k, text, bild: '', ton: '' })) }), w = { takes: {}, take: {}, scenes: {}, scene: {}, sound: {}, films: [] }; for (const k of [0, 1, 2]) { w.takes['s' + k] = [{ id: 't' + k, file: `Vocal/${k}.mp3`, text: i.secs[k].text, dur: 1, gap: .3 }]; w.take['s' + k] = 't' + k; w.scenes['s' + k] = [{ id: 'x' + k, take: 't' + k, dur: 2, spec: { words: k, picture: { file: `Szenen/${k}.jpg` }, sounds: [{ file: 'Ton/a.mp3', at: .5, gain: 1 }], voice: { at: .2, gain: 1 } } }]; w.scene['s' + k] = 'x' + k; } return { i, w }; };
test('what has changed since a film', () => {
  const { i, w } = video(), film = { of: FilmOf.of(i, w) }, now = fn => { const c = { i: structuredClone(i), w: structuredClone(w) }; fn(c); const x = FilmOf.changes(c.i, c.w, film); return x && FilmOf.told(x); };
  assert.equal(now(() => {}), null); assert.equal(now(({ w }) => { w.scenes.s1[0].file = 'Szenen/neu.mp4'; w.scenes.s1[0].url = 'x'; }), null, 'where its file lies does not matter');
  assert.equal(now(({ w }) => { w.scenes.s1[0].spec.words = 9; }), 'SEC. 1.2'); assert.equal(now(({ w }) => { w.scenes.s1[0].spec.sounds[0].gain = .5; w.sound.music = [{ file: 'm.mp3', gain: 1 }]; }), 'SEC. 1.2 und die Musik'); assert.equal(now(({ i }) => { i.secs.reverse(); }), 'die Reihenfolge'); assert.equal(now(({ i }) => { i.secs.pop(); }), 'ein gestrichener Abschnitt'); assert.equal(now(({ w }) => { w.take.s0 = null; }), 'SEC. 1.1'); assert.equal(now(({ i }) => { i.kind = 'clip'; }), 'das Format');
  const a = film.of.secs[1], b = c => { const x = structuredClone(w); c(x.scenes.s1[0].spec); return FilmOf.of(i, x).secs[1]; }; assert.ok(FilmOf.seen(a, b(s => { s.sounds = []; s.voice.at = 1; }))); assert.ok(!FilmOf.seen(a, b(s => { s.picture.file = 'other.jpg'; })));
  // a new title gives all files new names, in the record and in what the film remembers
  const names = JSON.parse(JSON.stringify({ w, film }).replaceAll('Szenen/', 'Szenen/NEU ')); assert.equal(FilmOf.changes(i, names.w, names.film), null);
});
test('what is missing, in one sentence and with the step where it is made', () => {
  const { i, w } = video(), says = fn => { const c = { i: structuredClone(i), w: structuredClone(w) }; fn(c); const x = FilmOf.lacks(c.i, c.w); return x && [x.step, x.text].join(': '); };
  assert.equal(says(() => {}), null); assert.equal(says(({ i }) => { i.secs = []; }), 'skript: Es fehlt noch das Skript.'); assert.equal(says(({ w }) => { w.take = {}; }), 'stimme: Es fehlen noch die Aufnahmen.'); assert.equal(says(({ w }) => { delete w.take.s1; }), 'stimme: Es fehlt noch die Aufnahme von SEC. 1.2.'); assert.equal(says(({ w }) => { delete w.scene.s1; delete w.scene.s2; }), 'schnitt: Es fehlen noch die Szenen von SEC. 1.2 und SEC. 1.3.');
  assert.equal(says(({ i, w }) => { i.secs[1].text = '[long pause]'; delete w.take.s1; }), null, 'a scene in which nobody speaks needs no recording'); assert.equal(says(({ i }) => { i.secs.push({ id: 'z', text: '', bild: '', ton: '' }); }), null, 'an empty section is no scene');
});

/* ---------- the sound ---------- */

test('loudness after BS.1770', () => {
  const loud = (l, r = l) => new Mix.Loud().add(l, r).value; close(loud(tone(5 * SEC, 997, gain(-23))), -23, .1, 'stereo'); close(loud(tone(5 * SEC, 997, 1), new Float32Array(5 * SEC)), -3.01, .05, 'one side'); assert.equal(loud(new Float32Array(SEC)), -Infinity);
  close(loud(cat([tone(10 * SEC, 1000, gain(-36)), tone(60 * SEC, 1000, gain(-23)), tone(10 * SEC, 1000, gain(-36))])), -23, .1, 'what is much softer does not count'); close(loud(cat([tone(5 * SEC, 1000, gain(-20)), new Float32Array(20 * SEC)])), -20, .15, 'silence neither');
  const x = tone(3 * SEC, 300, .2), m = new Mix.Loud(); for (let k = 0; k < x.length; k += 777) m.add(x.subarray(k, k + 777), x.subarray(k, k + 777)); close(m.value, loud(x), 1e-6, 'in pieces');
});
test('no peak gets above the ceiling, not even between the samples', () => {
  const n = 2 * SEC, x = tone(n, RATE / 4, 1.3).map((_, k) => 1.3 * Math.sin(Math.PI / 2 * k + Math.PI / 4)); x.fill(0, 0, SEC); const quiet = tone(SEC, 440, .1); x.set(quiet); const lim = new Mix.Limit(), out = []; for (let k = 0; k < n; k += 5000) out.push(lim.push(x.slice(k, k + 5000), x.slice(k, k + 5000))); out.push(lim.end()); const y = cat(out.map(o => o[0]));
  assert.equal(y.length, n, 'not a sample more or less'); let far = 0; for (let k = 0; k < SEC * .9; k++) far = Math.max(far, Math.abs(y[k] - x[k])); assert.ok(far < 1e-7, 'what is soft stays as it is, at its place ' + far);
  let top = 0; for (let k = SEC; k < n - 40; k++) for (const f of [0, .25, .5, .75]) { let v = 0; for (let j = -31; j <= 32; j++) { const d = f - j; v += y[k + j] * (d ? Math.sin(Math.PI * d) / (Math.PI * d) : 1) * (.5 + .5 * Math.cos(Math.PI * d / 33)); } top = Math.max(top, Math.abs(v)); } assert.ok(top <= gain(-1.4), `true peak ${20 * Math.log10(top)}`); assert.ok(top > gain(-2.5), 'and not needlessly soft');
});
test('another sample rate, in windows and without a shift', () => {
  const rate = 44100, src = Float32Array.from({ length: rate }, (_, k) => Math.sin(2 * Math.PI * 1000 * k / rate)), b = Mix.bridge(rate), get = (from, n) => { const [a, m] = b.span(from, n), x = new Float32Array(m), o = new Float32Array(n); for (let k = 0; k < m; k++) x[k] = src[a + k] || 0; b.make(x, from, o); return o; };
  const whole = get(4800, 9600); let off = 0; for (let k = 0; k < whole.length; k++) off = Math.max(off, Math.abs(whole[k] - Math.sin(2 * Math.PI * 1000 * (4800 + k) / RATE))); assert.ok(off < 2e-3, String(off)); const parts = cat([get(4800, 1), get(4801, 3333), get(8134, 6266)]); assert.ok(parts.every((x, k) => x === whole[k]), 'the windows fit together');
});
const tapeOf = (l, r = l) => ({ len: l.length, read: async (from, n) => [l, r].map(x => { const o = new Float32Array(n), a = Math.max(0, from); o.set(x.subarray(a, Math.max(a, Math.min(x.length, from + n))), a - from); return o; }) });
test('music goes round and round without anyone hearing where', async () => {
  // a chord that breathes twice a second, with silence in front and a fade at its end, as such pieces come
  const n = 10 * SEC, l = Float32Array.from({ length: n }, (_, k) => { const t = k / RATE - .3; return t < 0 || t > 9.4 ? 0 : .15 * [110, 165, 220].reduce((s, f) => s + Math.sin(2 * Math.PI * f * t), 0) * (.7 + .3 * Math.cos(2 * Math.PI * 2 * t)) * Math.min(1, (9.4 - t) / 1.5, t * 20); }), tape = tapeOf(l), { env, loud } = await Mix.survey(tape), plan = await Mix.round(tape, env);
  close(plan.begin / RATE, .3, .05, 'silence in front is left out'); assert.ok(plan.end / RATE < 9, 'the fade at the end is not played, ' + plan.end / RATE); assert.ok(plan.rho > .6, 'the beats fall onto each other, ' + plan.rho);
  const total = 60 * SEC, band = new Mix.Band({ tapes: [tape, tapeOf(l)], plan, at: 0, to: total }), parts = []; for (let k = 0; k < total; k += SEC) parts.push(await band.read(k, SEC)); const y = cat(parts.map(p => p[0]));
  const near = k => { const m = new Mix.Loud().add(y.subarray(k, k + SEC), y.subarray(k, k + SEC)); return m.value; }; for (let k = SEC; k < total - 5 * SEC; k += SEC / 2) close(near(k), loud, 1.6, `at ${k / RATE} s`); let jump = 0; for (let k = 1; k < total; k++) jump = Math.max(jump, Math.abs(y[k] - y[k - 1])); let own = 0; for (let k = SEC; k < 8 * SEC; k++) own = Math.max(own, Math.abs(l[k] - l[k - 1])); assert.ok(jump < own * 1.5, `nothing crackles: ${jump} beside ${own}`);
  close(near(total - SEC / 2) === -Infinity ? 0 : y.at(-1), 0, 1e-3, 'it ends softly'); const odd = await band.read(12345, 60000); assert.ok(odd[0].every((x, k) => Math.abs(x - y[12345 + k]) < 1e-6), 'any window tells the same');
  const once = new Mix.Band({ tapes: [tape, tape], plan, at: SEC, to: 6 * SEC }); assert.ok(once.once); assert.equal(await once.read(0, SEC), null);
});
test('the music makes room before somebody speaks and waits before it comes back', () => {
  const d = Mix.dip([[2, 4], [5, 6], [12, 13]], 20), at = t => d[Math.round(t * 100)]; assert.equal(at(1), 0); assert.ok(at(1.8) > .1 && at(1.8) < 1); assert.equal(at(2), 1); assert.equal(at(4.5), 1, 'a short pause does not count'); assert.equal(at(6.2), 1); assert.ok(at(7) > 0 && at(7) < 1); assert.equal(at(9), 0); assert.equal(at(12.5), 1); let steep = 0; for (let k = 1; k < d.length; k++) steep = Math.max(steep, Math.abs(d[k] - d[k - 1])); assert.ok(steep < .04, 'never suddenly');
});
test('every recording equally loud, the whole at −14 LUFS, everything at its sample', async () => {
  const hum = (n, a) => tone(n, 200, a).map((x, k) => x * (.6 + .4 * Math.sin(2 * Math.PI * 4 * k / RATE))), sounds = { soft: both(hum(3 * SEC, .02)), loud: both(hum(3 * SEC, .4)), click: both(new Float32Array(2000).fill(.9, 100, 101)) }, loads = [], load = async k => { loads.push(k); return sounds[k]; };
  const secs = [{ at: 0, len: 4 * SEC, voice: { key: 'soft', at: .5 }, sounds: [] }, { at: 4 * SEC, len: 4 * SEC, voice: { key: 'loud', at: .5 }, sounds: [] }], music = tapeOf(tone(12 * SEC, 90, .1)), { env, loud } = await Mix.survey(music), make = (secs, total) => new Mix.Desk({ secs, load, total, bands: [new Mix.Band({ tapes: [music, music], plan: { begin: 0, again: 0, end: 12 * SEC, fade: 0, rho: 0 }, at: 0, to: total, gain: gain(Mix.FLAT - loud) * .25 })] });
  const total = 12 * SEC, desk = make(secs, total); await desk.listen(); const m = await desk.master(() => {}), [l, r] = await all(desk.run(m.gain)); assert.equal(l.length, total); assert.equal(r.length, total); const v = new Mix.Loud().add(l, r).value; close(v, -14, .5, 'the whole'); close(m.loud, v, .1, 'what is said about it');
  const part = (a, b) => new Mix.Loud().add(l.subarray(a * SEC, b * SEC), r.subarray(a * SEC, b * SEC)).value; close(part(.7, 3.3), part(4.7, 7.3), .4, 'one recording like the other'); assert.ok(part(9.5, 11.9) < part(.7, 3.3) - 8, 'music alone is softer than the voice'); assert.ok(Math.abs(l.at(-1)) < 1e-3);
  const one = new Mix.Desk({ secs: [{ at: 1000, len: SEC, sounds: [{ key: 'click', at: .5, gain: 1 }] }], load, total: 2 * SEC }); await one.listen(); const [c] = await all(one.run(1)); assert.equal(c.findIndex(x => Math.abs(x) > .3), 1000 + SEC / 2 + 100, 'to the sample');
  const still = new Mix.Desk({ secs: [{ at: 0, len: SEC, sounds: [] }], load, total: SEC }); await still.listen(); assert.equal((await still.master(() => {})).gain, 1, 'silence stays silence');
});

/* ---------- the job ---------- */

// An engine whose scenes and studio are played: every scene is a small file, a film is what the studio was told
async function stage(t, o = {}) {
  const { i, w } = video(), log = { painted: [], films: [], hold: null }, rec = structuredClone(w); i.ok = { idee: 1, skript: 1, schnitt: o.free === false ? null : 1 };
  const parts = e => ({ scenes: { jobs: {}, asks: {}, film: async (i, id, ctx) => {
    const x = e.Secs.sceneOf(e.work.get(i.id), { id }), now = JSON.stringify([x.spec, x.dur]); if (x.file && x.print === now && e.folder.has(i, x.file)) return x.file; ctx.check(); await o.paint?.(id, ctx); ctx.say(null, .5); ctx.check(); log.painted.push(id);
    const s = e.Secs.numbered(e.Secs.secsOf(i)).find(s => s.id === id), file = await e.folder.write(i, 'Szenen', e.Secs.fileName(i, s.nr, 'SZENE', 'mp4'), Buffer.from('scene ' + now)); e.work.change(i.id, w => { Object.assign(w.scenes[id][0], { file, print: now }); }); return file;
  } } });
  const m = await setup(t, { items: [i], on: false, parts, ...(o.dir && { dir: o.dir }) }), { e } = m;
  e.studio.run = async (what, x, { signal, say, write }) => { log.films.push(x); await write(0, Buffer.from('FILM')); say(null, .5); if (o.mix) await o.mix(signal); say(null, 1.5); const bytes = Buffer.from(JSON.stringify(x)); await write(4, bytes); return { size: 4 + bytes.length, dur: x.secs.length * 2, frames: x.secs.map(() => 60), loud: -14, painted: 0 }; };
  if (!o.dir) { for (const k of [0, 1, 2]) for (const [sub, name] of [['Vocal', `${k}.mp3`], ['Szenen', `${k}.jpg`]]) await e.folder.write(m.i('a'), sub, name, Buffer.from(sub + k)); await e.folder.write(m.i('a'), 'Ton', 'a.mp3', Buffer.from('noise')); await e.folder.write(m.i('a'), 'Ton', 'musik.mp3', Buffer.from('music')); e.work.change('a', w => { Object.assign(w, { ...rec, folder: w.folder, label: w.label }); w.sound = { music: [{ file: 'Ton/musik.mp3', gain: .4 }] }; }); }
  const job = () => e.jobs.list.find(j => j.kind === 'film'), root = () => e.folder.of(m.i('a')), go = async () => { e.call('film', 'start', 'a'); await until(() => !['running', 'waiting'].includes(job()?.state)); return job(); }; return { ...m, log, job, go, root, films: () => e.work.get('a').films, open: () => fs.readdirSync(e.folder.base).filter(f => f.endsWith('.teil')) };
}
test('from the scenes to the film: files, record, length', async t => {
  const s = await stage(t), j = await s.go(); assert.equal(j.state, 'ready', j.error?.text); assert.deepEqual(s.log.painted, ['s0', 's1', 's2']); const [f] = s.films(), x = s.log.films[0];
  assert.equal(f.file, 'Fertig/LAW OF ATTRACTION.mp4'); assert.equal(f.srt, 'Fertig/LAW OF ATTRACTION.srt'); assert.ok(fs.existsSync(path.join(s.root(), f.file)) && fs.statSync(path.join(s.root(), f.file)).size === f.size); assert.deepEqual(s.open(), []); assert.equal(s.i('a').dur, 6); assert.deepEqual(f.marks.map(m => [m.nr, m.at, m.says]), [['1.1', 0, 'One.'], ['1.2', 2, 'Two.'], ['1.3', 4, 'Three.']]);
  assert.equal(x.w + 'x' + x.h, '1920x1080'); assert.ok(x.secs.every(c => c.film.url.startsWith('zentrale://werk/a/Szenen/') && c.film.size > 0 && c.voice.at === .2 && c.sounds.length === 1)); assert.deepEqual([x.music[0].from, x.music[0].to, x.music[0].gain], [0, 2, .4]);
  const srt = await s.e.call('film', 'text', 'a', f.id); assert.deepEqual(srt.map(c => c.text), ['One.', 'Two.', 'Three.']); close(srt[1].from, 2.2, .02);
});
test('without the approval it waits, and goes on when it is there', async t => { const s = await stage(t, { free: false }), j = await s.go(); assert.equal(j.state, 'needs'); assert.equal(j.error.text, 'Gib zuerst den Rohschnitt frei.'); assert.equal(s.log.painted.length, 0); const i = structuredClone(s.i('a')); i.ok.schnitt = 1; s.save(i); assert.ok(await until(() => s.films().length === 1)); });
test('only what has changed is painted again, and nothing for a sound', async t => {
  const s = await stage(t); await s.go(); s.log.painted.length = 0; const change = fn => s.e.work.change('a', fn);
  change(w => { w.scenes.s1[0].spec.sounds[0].gain = .2; w.sound.music[0].gain = .1; }); let j = await s.go(); assert.equal(j.state, 'ready', j.error?.text); assert.deepEqual(s.log.painted, []); assert.equal(s.log.films[1].secs[1].sounds[0].gain, .2);
  j = await s.go(); assert.equal(j.state, 'ready', j.error?.text); assert.deepEqual(s.log.painted, [], 'nor the time after that'); change(w => { w.scenes.s1[0].spec.words = 8; }); await s.go(); assert.deepEqual(s.log.painted, ['s1']);
  assert.equal(s.films().length, 4); assert.equal(s.films()[0].file, 'Fertig/Frühere/LAW OF ATTRACTION 1.mp4'); assert.ok(s.films().every(f => fs.existsSync(path.join(s.root(), f.file)) && fs.existsSync(path.join(s.root(), f.srt)))); assert.deepEqual(s.films().map(f => !!f.of), [false, false, false, true]);
  // a new title: folder and files are called differently, the film is still the same
  const i = structuredClone(s.i('a')); i.title = 'Another Name'; i.topic = 'Another Topic'; s.save(i); assert.ok(await until(() => s.films().at(-1).file === 'Fertig/ANOTHER TOPIC.mp4')); assert.equal(FilmOf.changes(s.i('a'), s.e.work.get('a'), s.films().at(-1)), null);
});
test('what is changed while it works is in it', async t => {
  let s; const seen = []; s = await stage(t, { paint: async id => { seen.push(id); if (seen.length === 3) s.e.work.change('a', w => { w.scenes.s0[0].spec.words = 77; }); } }); assert.equal((await s.go()).state, 'ready'); assert.deepEqual(seen, ['s0', 's1', 's2', 's0']); assert.equal(FilmOf.changes(s.i('a'), s.e.work.get('a'), s.films()[0]), null); assert.equal(s.log.films.length, 1);
});
test('stopped, it leaves nothing half done and the scenes that are finished', async t => {
  const s = await stage(t, { mix: signal => new Promise((ok, no) => { if (s2.free) ok(); else signal.addEventListener('abort', () => no(Object.assign(new Error('x'), { kind: 'stopped' }))); }) }), s2 = {}; s.e.call('film', 'start', 'a'); assert.ok(await until(() => s.log.films.length === 1)); assert.equal(s.open().length, 1); s.e.call('jobs', 'stop', s.job().id); assert.ok(await until(() => !s.open().length)); assert.equal(s.films().length, 0); assert.ok(!fs.existsSync(path.join(s.root(), 'Fertig')));
  s2.free = true; await s.go(); assert.equal(s.films().length, 1); assert.deepEqual(s.log.painted, ['s0', 's1', 's2'], 'none twice');
});
test('a restart in the middle goes on by itself and clears away what was half done', async t => {
  let block = true; const a = await stage(t, { paint: (id, ctx) => id === 's2' && block ? new Promise((ok, no) => ctx.signal.addEventListener('abort', () => no(Object.assign(new Error('x'), { kind: 'stopped' })))) : null }); a.e.call('film', 'start', 'a'); assert.ok(await until(() => a.log.painted.length === 2)); await wait(60); fs.writeFileSync(path.join(a.e.folder.base, '.film-a.teil'), 'half'); a.e.end(); a.data.end?.(); await wait(60);
  const b = await stage(t, { dir: a.dir }); assert.equal(b.job().state, 'waiting'); b.e.start(); assert.ok(await until(() => b.films().length === 1), JSON.stringify(b.job())); assert.deepEqual(b.log.painted, ['s2']); assert.deepEqual(b.open(), []);
});
test('it says beforehand when the disk is too full, and what is missing', async t => {
  const s = await stage(t); s.e.parts.film.free = async () => 1e6; let j = await s.go(); assert.equal(j.state, 'error'); assert.equal(j.error.text, 'Auf der Festplatte ist zu wenig Platz. Gebraucht werden etwa 320 MB, frei sind 1 MB.'); assert.equal(s.log.painted.length, 0); s.e.parts.film.free = async () => 1e12;
  fs.unlinkSync(path.join(s.root(), 'Vocal/1.mp3')); j = await s.go(); assert.equal(j.error.text, 'Die Aufnahme von SEC. 1.2 fehlt im Projektordner.'); await s.e.folder.write(s.i('a'), 'Vocal', '1.mp3', Buffer.from('x')); s.e.work.change('a', w => { w.takes.s1[0].dur = 5; }); j = await s.go(); assert.match(j.error.text, /Die Aufnahme von SEC\. 1\.2 ist länger als ihre Szene/); s.e.work.change('a', w => { w.takes.s1[0].dur = 1; delete w.scene.s2; }); j = await s.go(); assert.equal(j.error.text, 'Es fehlt noch die Szene von SEC. 1.3.');
});
test('music from one section to another, also when one of them is gone', async t => {
  const s = await stage(t); s.e.work.change('a', w => { w.sound.music = [{ file: 'Ton/musik.mp3', from: 's1', to: 's2', gain: .5 }, { file: 'Ton/a.mp3', from: 's0', to: 'weg' }, { file: 'Ton/a.mp3', from: 'weg', to: 'fort' }]; }); await s.go(); assert.deepEqual(s.log.films[0].music.map(m => [m.from, m.to, m.gain]), [[0, 0, .25], [1, 2, .5]]);
});
