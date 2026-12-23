// Puts the scenes of a video together to one film: the pictures as they are (app/js/draw/film.js), the sound mixed anew from its parts, subtitles beside it.
// Only scenes in which the picture has changed are painted again (scenes.js). What was only heard differently costs seconds.
const fs = require('node:fs'), path = require('node:path'), Secs = require('../../../app/js/secs.js'), FilmOf = require('../../../app/js/film.js'), Subs = require('../subtitles.js');
const BYTES = 1.65e6, SPARE = 3e8;   // what a second of film takes on the disk at most, and what has to stay free
const JOIN = .06, MUSIC = .25;       // how long a second of film takes to be mixed and joined, to begin with, and how loud music is when nobody said
const size = b => b >= 1e9 ? `${(b / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`;
const left = s => s > 90 ? `, noch etwa ${Math.round(s / 60)} Minuten` : s > 45 ? ', noch etwa eine Minute' : ', gleich fertig';

module.exports = host => {
  const { fault, folder, work } = host, OPEN = /^\.film-.+\.teil$/;
  // Says early when the disk is too full, not after an hour
  async function room(need) { const dir = folder.base; await fs.promises.mkdir(dir, { recursive: true }); const free = await part.free(dir); if (free < need + SPARE) throw fault('space', `Auf der Festplatte ist zu wenig Platz. Gebraucht werden etwa ${size(need + SPARE)}, frei sind ${size(free)}.`); }

  // The scenes as files, one after the other. Answers { i, w, list, print, files, share } of one and the same moment, whatever the person changes meanwhile
  async function scenes(id, ctx) {
    for (let go = 0; ; go++) {
      const i = host.item(id); if (!i) throw fault('stopped', 'Angehalten.'); const w = work.get(id), no = FilmOf.lacks(i, w); if (no) throw fault('gone', no.text); const list = FilmOf.list(i, w), now = FilmOf.of(i, w), last = w.films.at(-1)?.of, clip = i.kind === 'clip', files = [], scene = s => Secs.sceneOf(w, s);
      // The picture is still the one of the last film and only a sound of the scene has changed since: its file will do, because its sound is never used. old: a file kept like that
      const kept = list.map((s, k) => { const o = last?.clip === clip && last.secs.find(o => o.id === s.id), { file } = scene(s), own = file && folder.has(i, file); return o && FilmOf.seen(o, now.secs[k]) && folder.has(i, o.file) && (!own || (file === o.file && (o.old || !FilmOf.heard(o, now.secs[k])))) ? o.file : null; });
      const dur = s => scene(s).dur || 10, all = list.reduce((n, s) => n + dur(s), 0), open = list.map((s, k) => !kept[k] && !folder.has(i, scene(s).file) ? dur(s) : 0); let paint = open.reduce((a, b) => a + b, 0), done = 0, spent = 0, most = 0; const share = () => paint / (paint + all * JOIN);
      if (!go) await room((paint + all) * BYTES);
      for (const [k, s] of list.entries()) {
        ctx.check(); const t = Date.now(), tell = f => { if (f && !open[k]) paint += open[k] = dur(s); const at = done + open[k] * f, sec = spent + (open[k] ? (Date.now() - t) / 1000 : 0); ctx.say(`Szene ${k + 1} von ${list.length}${at > 4 && sec > 8 && paint > at ? left(sec / at * (paint - at) + all * JOIN) : ''}`, most = Math.max(most, paint ? share() * at / paint : 0)); }; tell(0); // one that is out of date shows it only when it is painted
        files.push(kept[k] || await host.parts.scenes.film(i, s.id, { ...ctx, say: (_, f) => tell(Math.min(1, Math.max(0, f || 0))) })); done += open[k]; if (open[k]) spent += (Date.now() - t) / 1000;
      }
      ctx.check(); const then = host.item(id), x = then && work.get(id), print = then && FilmOf.of(then, x); if (!then) throw fault('stopped', 'Angehalten.');
      if (go > 3 || FilmOf.same(print, now)) return { i: then, w: x, list, print: { ...now, secs: now.secs.map((s, k) => ({ ...s, file: files[k], ...(kept[k] && { old: true }) })) }, files, share: share() };
    }
  }
  // Everything the studio has to know, with addresses. Files that somebody has thrown away are named
  async function plan({ i, w, list, files }) {
    const at = async (file, what) => { const url = file && folder.url(i, file), s = url && await fs.promises.stat(folder.path(i, file)).catch(() => null); if (!s) throw fault('gone', `${what} fehlt im Projektordner.`); return { url, size: s.size }; }, secs = [];
    for (const [k, s] of list.entries()) {
      const x = Secs.sceneOf(w, s), take = Secs.takeOf(w, s), spec = x.spec || {}, sounds = [], begin = spec.voice?.at || 0; if (take && begin + take.dur > x.dur + .1) throw fault('gone', `Die Aufnahme von ${s.name} ist länger als ihre Szene. Bring sie im Schritt „Schnitt“ zusammen.`); for (const o of spec.sounds || []) if (o.file) sounds.push({ ...await at(o.file, `Ein Geräusch von ${s.name}`), at: o.at || 0, gain: o.gain ?? 1 });
      secs.push({ film: { ...await at(files[k], `Die Szene von ${s.name}`), dur: x.dur }, voice: take && { ...await at(take.file, `Die Aufnahme von ${s.name}`), at: begin, gain: spec.voice?.gain ?? 1 }, sounds });
    }
    // Music from one section to another. When one of them is gone, it goes on to the next piece
    const n = list.length, k = id => list.findIndex(s => s.id === id), l = (w.sound?.music || []).filter(m => m.file).map(m => ({ m, from: m.from ? k(m.from) : 0, to: m.to ? k(m.to) : n - 1 })).filter(x => x.from >= 0 || x.to >= 0).map(x => ({ ...x, order: x.from < 0 ? x.to : x.from })).sort((a, b) => a.order - b.order), music = [];
    for (const [j, x] of l.entries()) { const from = x.from < 0 ? (music.at(-1)?.to ?? -1) + 1 : x.from, to = x.to < 0 ? (l[j + 1]?.order ?? n) - 1 : x.to; if (to >= from) music.push({ ...await at(x.m.file, 'Die Musik'), from, to, gain: x.m.gain ?? MUSIC }); }
    return { secs, music };
  }
  async function make(job, ctx) {
    host.need(host.item(job.item), 'schnitt'); const got = await scenes(job.item, ctx), { share } = got, { secs, music } = await plan(got), tall = got.i.kind === 'clip', all = secs.reduce((n, s) => n + (s.film.dur || 0), 0); await room(secs.reduce((n, s) => n + s.film.size, 0) * 1.05 + all * 4e4);
    // It grows under another name, in the same place, so that no half film ever carries the right one
    const open = path.join(folder.base, `.film-${job.item}.teil`), h = await fs.promises.open(open, 'w'); let full = false, r, half = 0, since = Date.now();
    try {
      ctx.say('Der Ton wird gemischt', share); r = await host.studio.run('film', { w: tall ? 1080 : 1920, h: tall ? 1920 : 1080, title: got.i.title, secs, music }, {
        slot: 'film', signal: ctx.signal, write: (at, b) => h.write(b, 0, b.length, at).then(() => {}, e => { full = e.code === 'ENOSPC'; throw e; }),
        say: (_, d) => { const p = Math.floor(d) === 1 ? 1 : 0, f = d - p; if (p !== half) { half = p; since = Date.now(); } const sec = (Date.now() - since) / 1000; ctx.say((p ? 'Bild und Ton werden zusammengesetzt' : 'Der Ton wird gemischt') + (sec > 6 && f > .1 ? left(sec / f * (1 - f) + (p ? 0 : sec / f)) : ''), share + (1 - share) * d / 2); },
      });
      await h.sync(); await h.close(); if ((await fs.promises.stat(open)).size !== r.size) throw fault('later', 'Der Film ist nicht vollständig auf der Festplatte angekommen.');
      ctx.check(); return await keep(job.item, got, open, r);
    } catch (e) { throw full ? fault('space', 'Die Festplatte ist voll. Schaffe Platz, dann geht es weiter, fertige Szenen bleiben.') : e; }
    finally { await h.close().catch(() => {}); await fs.promises.rm(open, { force: true }).catch(() => {}); }
  }
  // Into the folder, the film from before moves aside, and into the record. The names are those the video has by now
  async function keep(id, { i: old, w, list, print }, from, r) {
    const i = host.item(id) || old, starts = []; let sum = 0; for (const n of r.frames) { starts.push(sum / 30); sum += n; }
    const talk = list.flatMap((s, k) => { const t = Secs.takeOf(w, s); return t && t.text ? [{ at: starts[k] + (Secs.sceneOf(w, s).spec?.voice?.at || 0), words: Subs.timed(t.text, t.words, t.dur) }] : []; }), cues = Subs.cues(talk, { clip: i.kind === 'clip', dur: r.dur });
    const srt = cues.length ? await folder.write(i, 'Fertig', Secs.fileName(i, '', '', 'srt'), Subs.write(cues)) : null, file = await folder.write(i, 'Fertig', Secs.fileName(i, '', '', 'mp4'), null, from);
    const film = { id: host.newId(), at: host.clock(), file, ...(srt && { srt }), dur: r.dur, size: r.size, loud: r.loud, marks: list.map((s, k) => ({ id: s.id, nr: s.nr, at: Math.round(starts[k] * 1000) / 1000, ...(s.chap != null && { chap: s.chap }), says: s.text.trim().split(/\s+/).slice(0, 9).join(' ') })), of: print };
    // Only the newest has to know what it was made of
    work.change(id, x => { x.films = [...x.films.map(({ of, ...f }) => f), film]; }); host.change(id, x => { x.dur = Math.round(r.dur); }); return { film: film.id };
  }

  const part = {
    jobs: { film: { lane: 'film', run: async (job, ctx) => {
      // A new title or another order renames the files underneath. What is done stays done, so it simply looks again
      const where = () => { const { folder, label, takes, scenes, sound } = work.get(job.item); return JSON.stringify([folder, label, takes, scenes, sound]); }; for (let go = 0; ; go++) { const was = where(); try { return await make(job, ctx); } catch (e) { if (e.kind !== 'gone' || go > 2 || was === where()) throw e; await new Promise(ok => setTimeout(ok, host.calm)); ctx.check(); } }
    } } },
    asks: {
      start: id => { const i = host.item(id); if (!i) throw new Error('Unbekannter Eintrag'); return host.jobs.add({ kind: 'film', title: 'Das Video entsteht', item: id, step: 'upload' }); },
      // The subtitles of a film, for watching it here: [{ from, to, text }]
      text: async (id, film) => { const i = host.item(id), f = i && work.get(id).films.find(f => f.id === film); if (!f?.srt || !folder.has(i, f.srt)) return []; return Subs.read(await folder.read(i, f.srt)); },
    },
    // Bytes that are free on the disk
    free: async dir => { const s = await fs.promises.statfs(dir); return s.bavail * s.bsize; },
    // What a crash has left behind
    start() { try { for (const f of fs.readdirSync(folder.base)) if (OPEN.test(f)) fs.rmSync(path.join(folder.base, f), { force: true }); } catch { /* no folder yet */ } },
  };
  return part;
};
