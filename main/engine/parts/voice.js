// The voice: speaks the approved script section by section, keeps every recording, takes in what the person has spoken,
// and turns wishes ("calmer, a longer pause before the last sentence") into directions for the voice. The words themselves are never touched.
//
// A take: { id, at, file, text, dur, words, gap, how, own?, guess? }
//   dur: length of the file in seconds. words: [[word, from, to]], exactly the words of the text without directions. guess: the times are only estimated
//   gap: silence after it in seconds, always there. how.gap only when the person has wished for one, otherwise it follows from the text (Spoken.gapAfter)
//   how: the recipe { text with directions, tune: { speed, mood } where the section differs from the channel, settings as sent, seed, gap, voice: { id, name, by?, model? } }
// w.voice: { todo: [{ sec, seed, again?, text?, of?, tune?, gap? }], of, gap: { [section]: seconds } }: what is still to be recorded, survives a restart
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const { lengthOf, kindOf, framesOf } = require('../eleven.js'), Pcm = require('../pcm.js'), { VOICES, sampleOf } = require('../gemini.js'), { BEFORE } = require('../folder.js'), Secs = require('../../../app/js/secs.js'), Spoken = require('../../../app/js/voice.js');
const { bare, flat, same, size, lead, relead, pace } = Spoken, LONG = 2800, AROUND = 400, OLD = 14 * 864e5, NONE = 'Such zuerst eine Stimme für diesen Kanal aus.', MOODS = Object.keys(Spoken.MOODS);

const DIRECT = `You direct the voice of a narrated video. A synthetic voice speaks the script section by section, every section is a recording of its own. The person tells you how it should sound, you turn that into directions for the voice, the way a good audiobook director would.

What you can work with:
- Directions in square brackets inside the text of a section, in English whatever language the script is in. They are not spoken. They colour what comes after them, until the next direction or the end of the section. Good ones name a state or a manner an actor can play: [calm], [quietly], [whispers], [serious], [warmly], [curious], [tense], [resigned], [dryly], [amused], [slowly], [sighs], [exhales], [short pause], [pause], [long pause]. Vague or technical ones ([good], [professional voice], [volume 50%]) do nothing.
- Punctuation and capitals. An ellipsis lets the voice hang and gives weight to what follows, a dash breaks off, a full stop where a comma was lets the voice sink, a single word in capitals is stressed.
- speed: 0.7 to 1.2, 1 is normal. Differences below 0.05 are not heard, below 0.85 it begins to drag.
- mood: how much the voice acts. "steady" keeps one even tone and hardly reacts to directions, "natural" is the usual, "lively" acts out directions strongly and varies most. "lively" suits single moments, not a whole script.
- gap: the silence after a section, in seconds. About 0.3 is a breath, 0.5 usual, 1 noticeable, 2 heavy. It costs nothing, because nothing is recorded again. A pause between two sections is always a gap. A pause within a section is a direction.
- again: the same recipe once more, for another reading. Right when somebody dislikes a recording without saying what should be different, or when a word came out badly.

How to judge it:
Every section begins from nothing, it does not know the direction of the one before. A mood that shall hold over several sections has to stand at the beginning of each of them. Put a direction directly in front of the words it is meant for. One or two in a section are usually enough: a voice that is told everything sounds told. Leave out what the text does by itself, and never put directions together that contradict each other. Quiet only works next to something that was not quiet, so when everything shall become calmer, take pace and pressure out, do not make everything whisper.
Build on the recipe a section already has. Keep its directions unless the wish speaks against them.
Each section that is recorded again costs its characters. Change only the sections the wish is about, and when it is about one spot, only the section that spot is in. When the last sentence stands in one section with the sentence before it, a pause before it is a direction there. When it opens its section, it is the gap of the section before.

The words are not yours. In "text" every word of the section stands as it is, in the same order and the same spelling, nothing added, nothing left out. This is compared word by word, and a text that differs is thrown away. When the person wants other words, tell them to change them in the step „Skript“ and leave the offer null. You cannot spell a word differently to get it pronounced right either: suggest another reading, or a different word in the script.
Sections the person has spoken themselves stay as they are, only their gap can be changed.
In your answer say in one or two sentences what you would do and what you want to reach with it. The costs are shown to the person anyway.`;

module.exports = host => {
  const { fault } = host, { obj, list, str, num, bool, one, or } = host.shape, stash = path.join(host.dir, 'Werkstatt', 'stimme');
  const busy = new Map(), asked = new Map(), held = new Map(), late = new Map(), heard = new Map(), samples = new Map();
  const tail = t => t.length > AROUND ? t.slice(-AROUND).replace(/^\S*\s/, '') : t; // the end of what was said before, from a whole word on
  const all = i => Secs.numbered(Secs.secsOf(i)), spoken = i => all(i).filter(s => bare(s.text)), voiceOf = i => host.teach.voice(host.channelOf(i)?.id);
  const there = (i, t) => !!t && host.folder.has(i, t.file), good = (i, w, s) => { const t = Secs.takeOf(w, s); return there(i, t) && !Secs.oldTake(w, s); }, his = (i, w, s) => { const t = Secs.takeOf(w, s); return !!t?.own && there(i, t); };
  const todo = id => host.work.get(id).voice?.todo || [], jobOf = id => host.jobs.list.find(j => j.kind === 'voice' && j.item === id && j.state !== 'ready'), seed = () => crypto.randomInt(2 ** 31);

  /* ---------- what is to be recorded ---------- */

  // Puts sections on the list and lets the one job of this video work through it, whether it runs already or not
  function queue(id, entries) {
    if (!entries.length) { const j = jobOf(id); if (j && ['needs', 'error'].includes(j.state)) host.jobs.again(j.id); return; } const secs = new Set(entries.map(x => x.sec)), rank = new Map(all(host.item(id)).map((s, k) => [s.id, k])), going = !!jobOf(id);
    host.work.change(id, w => { const v = w.voice ||= {}, had = going ? v.todo || [] : [], rest = had.filter(x => !secs.has(x.sec)); v.of = (going ? v.of || 0 : 0) - (had.length - rest.length) + entries.length; v.todo = [...rest, ...entries].sort((a, b) => rank.get(a.sec) - rank.get(b.sec)); });
    host.jobs.add({ kind: 'voice', title: 'Aufnahme', item: id, step: 'stimme' });
  }
  // Takes sections off the list. The one that is being spoken lets go, and with the last one the job is over
  function prune(id, keep) {
    const was = todo(id), now = was.filter(keep); if (now.length === was.length) return; host.work.change(id, w => { w.voice.of -= was.length - now.length; w.voice.todo = now; });
    const j = jobOf(id); if (!now.length) { if (j) host.jobs.stop(j.id); } else held.get(id)?.(now);
  }

  /* ---------- speaking ---------- */

  // What was paid for lies on the disk before anything else happens to it, so that a crash or a full disk does not cost it twice
  async function once(q) {
    const key = crypto.createHash('sha256').update(JSON.stringify(q)).digest('hex').slice(0, 24), file = path.join(stash, key + '.json');
    try { const r = JSON.parse(await fs.promises.readFile(file, 'utf8')); return { ...r, bytes: Buffer.from(r.bytes, 'base64'), file }; } catch { /* not yet */ }
    if (!asked.has(key)) asked.set(key, host.eleven.speak(q).then(async r => { await fs.promises.mkdir(stash, { recursive: true }); await fs.promises.writeFile(file, JSON.stringify({ ...r, bytes: r.bytes.toString('base64') })); return { ...r, file }; }).finally(() => asked.delete(key)));
    return asked.get(key);
  }
  // Google allows few requests a day, so what stands next to each other in the script and still waits is spoken in one go and cut apart afterwards.
  // Every piece lies on the disk like one that was asked for alone, and its section finds it there when its turn comes
  const keyOf = q => crypto.createHash('sha256').update(JSON.stringify(q)).digest('hex').slice(0, 24), fileOf = q => path.join(stash, keyOf(q) + '.wav'), found = q => fs.promises.readFile(fileOf(q)).catch(() => null);
  const order = (i, s, x, voice) => { const r = Spoken.recipe(host.work.get(i.id), s, x), settings = Spoken.settings(voice, r.tune); return { s, r, settings, q: { by: 'gemini', voice: voice.id, model: Spoken.modelOf(voice), text: r.text, settings, seed: x.seed } }; };
  async function sayAll(l) {
    const { voice, model } = l[0].q, own = o => Spoken.parts(o.r.text, o.settings), store = async (o, pcm, rate) => { await fs.promises.mkdir(stash, { recursive: true }); const f = fileOf(o.q); await fs.promises.writeFile(f + '.neu', Pcm.wav(pcm, rate)); await fs.promises.rename(f + '.neu', f); };
    if (l.length === 1) {
      const o = l[0], got = []; for (const t of Spoken.pieces(o.r.text, Spoken.AT_ONCE)) { const g = await host.gemini.speak({ voice, model, parts: Spoken.parts(t, o.settings) }); got.push({ ...g, pcm: Pcm.trim(g.pcm, g.rate) }); }
      return store(o, got.length > 1 ? Buffer.concat(got.flatMap((g, k) => k ? [Buffer.alloc(Math.round(g.rate * .3) * 2), g.pcm] : [g.pcm])) : got[0].pcm, got[0].rate);
    }
    const parts = l.flatMap((o, k) => { const p = own(o); if (k < l.length - 1) p.at(-1).text += ' <long pause>'; return p; }), { pcm, rate } = await host.gemini.speak({ voice, model, parts }), cut = Pcm.cut(pcm, rate, l.map(o => bare(o.r.text)));
    if (cut) { for (const [k, o] of l.entries()) await store(o, cut[k], rate); return; } const half = Math.ceil(l.length / 2); await sayAll(l.slice(0, half)); await sayAll(l.slice(half)); // not clear where one ends: fewer at a time
  }
  async function google(i, s, x, voice) {
    const me = order(i, s, x, voice), key = keyOf(me.q); let b = await found(me.q);
    if (!b) {
      if (!asked.has(key)) {
        const l = spoken(i), wait = new Map(todo(i.id).map(y => [y.sec, y])), with_ = [me]; let n = size(me.r.text);
        for (let k = l.findIndex(y => y.id === s.id) + 1; k > 0 && k < l.length; k++) { const y = wait.get(l[k].id), o = y && !y.bad && y.seed !== x.seed && order(i, l[k], y, voice); if (!o || (n += size(o.r.text)) > Spoken.AT_ONCE || asked.has(keyOf(o.q)) || await found(o.q)) break; with_.push(o); }
        if (!asked.has(key)) { const p = sayAll(with_).finally(() => { for (const o of with_) if (asked.get(keyOf(o.q)) === p) asked.delete(keyOf(o.q)); }); for (const o of with_) asked.set(keyOf(o.q), p); }
      }
      try { await asked.get(key); } catch (e) { if (!(b = await found(me.q))) throw e; } b ||= await found(me.q); if (!b) throw fault('later', 'Google hat keinen Ton geschickt.', { service: 'gemini' });
    }
    const { pcm, rate } = Pcm.unwav(b); return { ...me, bytes: b, dur: Pcm.lasts(pcm, rate), words: Pcm.times(bare(s.text), pcm, rate), files: [fileOf(me.q)] };
  }
  async function buy({ text, before, after, ...q }) {
    const parts = Spoken.pieces(text, LONG), got = []; for (const [k, p] of parts.entries()) got.push(await once({ ...q, text: p, before: k ? tail(bare(parts[k - 1])) : before, after: k < parts.length - 1 ? bare(parts[k + 1]).slice(0, AROUND) : after }));
    const files = got.map(g => g.file); if (got.length === 1) return { ...got[0], files };
    let at = 0; const words = [], bytes = []; for (const g of got) { const f = framesOf(g.bytes), dur = lengthOf(Buffer.concat(f.list)); words.push(...g.words.map(([w, a, z]) => [w, a + at, z + at])); bytes.push(...f.list); at += dur; }
    return { bytes: Buffer.concat(bytes), words, dur: at, files };
  }
  // Records one section and keeps it. This is never broken off: what has been asked for is paid for, so it is kept even when the person stops meanwhile
  async function record(id, s, x) {
    const i = host.item(id), voice = voiceOf(i); if (!voice) throw fault('gone', NONE);
    if (Spoken.byOf(voice) === 'gemini') {
      const g = await google(i, s, x, voice); if (!host.item(id)) return;
      await keep(id, s, { bytes: g.bytes, ext: 'wav', seed: x.seed, dur: g.dur, words: g.words || Spoken.guess(s.text, g.dur), guess: true, how: { text: g.r.text, tune: g.r.tune, settings: g.settings, seed: x.seed, ...(g.r.gap != null && { gap: g.r.gap }), voice: { id: voice.id, name: voice.name, by: 'gemini', model: Spoken.modelOf(voice) } } });
      host.work.pens.get(id)?.write().then(() => { for (const f of g.files) fs.promises.unlink(f).catch(() => {}); }, () => {}); return;
    }
    const l = spoken(i), k = l.findIndex(y => y.id === s.id), text = y => bare(y.text), r = Spoken.recipe(host.work.get(id), s, x), settings = Spoken.settings(voice, r.tune);
    const got = await buy({ voice: voice.id, text: r.text, before: tail(l.slice(0, k).map(text).join(' ')) || undefined, after: l.slice(k + 1).map(text).join(' ').slice(0, AROUND) || undefined, settings, seed: x.seed });
    if (!host.item(id)) return; const words = Spoken.align(s.text, got.words);
    await keep(id, s, { bytes: got.bytes, ext: 'mp3', seed: x.seed, dur: got.dur, words: words || Spoken.guess(s.text, got.dur), ...(!words && { guess: true }), how: { text: r.text, tune: r.tune, settings, seed: x.seed, ...(r.gap != null && { gap: r.gap }), voice: { id: voice.id, name: voice.name } } });
    host.work.pens.get(id)?.write().then(() => { for (const f of got.files) fs.promises.unlink(f).catch(() => {}); }, () => {}); // not before the record lies on the disk as well
  }
  // A new recording under the name the section has now. The one before moves aside. What arrives although nobody waits for it any more only joins the earlier ones
  async function keep(id, s, { bytes, ext, seed, ...t }) {
    const i = host.item(id), now = all(i).find(y => y.id === s.id), wanted = now && (t.own || todo(id).some(x => x.seed === seed) || (!good(i, host.work.get(id), now) && !his(i, host.work.get(id), now)));
    let name = Secs.fileName(i, (now || s).nr, 'SKRIPT', ext); if (!wanted) for (let k = 1, base = name; host.folder.has(i, `Vocal/${BEFORE}/${name}`); k++) name = base.replace(/(\.\w+)$/, ` ${k}$1`);
    const file = await host.folder.write(i, wanted ? 'Vocal' : `Vocal/${BEFORE}`, name, bytes), take = { id: host.newId(), at: host.clock(), file, text: s.text, gap: 0, ...t };
    host.work.change(id, w => { (w.takes[s.id] ||= []).push(take); if (wanted) w.take[s.id] = take.id; if (w.voice?.todo) w.voice.todo = w.voice.todo.filter(x => x.seed !== seed); if (w.voice?.gap) delete w.voice.gap[s.id]; });
    settle(id); return take.id;
  }

  /* ---------- order ---------- */

  // After anything has changed: every recording in use has its pause, only those lie in the folder itself, and a complete set checks off the task
  function settle(id) { const i = host.item(id); if (!i) return; gaps(i); sweep(i); const w = host.work.get(id), l = spoken(i); if (l.length && l.every(s => good(i, w, s))) { if (i.kind === 'clip' && !i.tasks?.stimme) host.change(id, i => { (i.tasks ||= {}).stimme = [{ t: 'Aufnahme', done: false }]; }); host.tick(id, 'stimme', 'Aufnahme'); if (!l.some(s => his(i, w, s))) host.tick(id, 'stimme', 'Aufnahme bereinigt'); } } // a made voice has nothing to clean
  function gaps(i) {
    const w = host.work.get(i.id), l = spoken(i), to = new Map(); l.forEach((s, k) => { const t = Secs.takeOf(w, s), g = t && (t.how?.gap ?? Spoken.gapAfter(s, l[k + 1], i.kind === 'clip')); if (t && t.gap !== g) to.set(t.id, g); });
    if (to.size) host.work.change(i.id, w => { for (const t of Object.values(w.takes).flat()) if (to.has(t.id)) t.gap = to.get(t.id); });
  }
  function sweep(i) {
    const w = host.work.get(i.id); if (!w.folder) return; const used = new Set(all(i).map(s => Secs.takeOf(w, s)?.file));
    try { for (const t of Object.values(w.takes).flat()) if (t.file.startsWith('Vocal/') && !t.file.includes(`/${BEFORE}/`) && !used.has(t.file)) host.folder.moved(i, host.folder.retire(i, t.file)); } catch (e) { console.error(e); } // Finder holds on to it, next time then
  }
  const lookAgain = (id, ms = host.calm + 60) => { clearTimeout(late.get(id)); const t = setTimeout(() => { late.delete(id); const i = host.item(id); if (i) { gaps(i); sweep(i); } }, ms); t.unref?.(); late.set(id, t); };
  const setGap = (id, sec, gap) => { const i = host.item(id); if (!i) return; host.work.change(id, w => { const t = Secs.takeOf(w, { id: sec }), n = gap == null ? null : Math.round(Math.min(10, Math.max(0, gap)) * 100) / 100; if (t) { t.how = { ...t.how }; if (n == null) delete t.how.gap; else t.how.gap = n; } else { const v = w.voice ||= {}; v.gap = { ...v.gap, [sec]: n }; } }); gaps(host.item(id)); };

  /* ---------- the conversation ---------- */

  const change = { speed: or(num('0.7 to 1.2, null leaves it as it is')), mood: or(one(MOODS, 'null leaves it as it is')) };
  const desk = {
    system: DIRECT, effort: 'medium',
    schema: obj({
      label: str('The change as a headline of two to six words, in German, without a full stop. Example: Ruhiger, Pause vor dem Schluss'),
      all: or(obj({ lead: or(str('Directions at the very beginning of every section, for example [calm]. They take the place of those that stand there now. An empty text takes them away, null leaves them')), ...change })),
      sections: list(obj({ id: str('id of the section'), change: str('What changes here, in German, a few words. Example: längere Pause vor dem letzten Satz'), text: or(str('The whole text of the section with its directions, null when it stays as it is')), ...change, gap: or(num('Seconds of silence after it, null leaves it')), again: bool('Another reading of the same') }), 'Only sections that need something of their own. For a wish about the whole script use "all" and leave this empty, or add the exceptions'),
    }),
    context(i, w, about) {
      const v = voiceOf(i), rates = new Map((w.rates || []).filter(r => r.step === 'stimme').map(r => [r.ref, r])), l = spoken(i);
      const line = s => {
        const t = Secs.takeOf(w, s), r = Spoken.recipe(w, s), rate = t && rates.get(t.id), is = !t ? 'not recorded yet' : `${t.own ? 'spoken by the person' : 'recorded'}, ${t.dur.toFixed(1)} s, gap ${t.gap} s${Secs.oldTake(w, s) ? ', its text has changed since' : ''}`;
        return [`${s.first && s.chap ? `## ${s.chap}\n` : ''}[${s.name}, id ${s.id}] (${is})`, `Words: ${flat(s.text)}`, flat(r.text) !== flat(s.text) && `Recipe: ${flat(r.text)}`, (r.tune.speed || r.tune.mood) && `Set for this section: ${[r.tune.speed && `speed ${r.tune.speed}`, r.tune.mood && `mood ${r.tune.mood}`].filter(Boolean).join(', ')}`, rate && `The person ${rate.v > 0 ? 'likes' : 'dislikes'} this recording${rate.note ? `: ${rate.note}` : ''}`].filter(Boolean).join('\n');
      };
      return [host.facts(i), v ? `Voice of the channel: ${v.name}, speed ${v.settings?.speed ?? 1}, mood ${Spoken.moodOf(v.settings)}${v.settings?.manner ? `, manner of the whole channel: ${v.settings.manner}` : ''}` : 'No voice has been chosen yet.', v && Spoken.byOf(v) === 'gemini' && 'This voice is Google Gemini. It knows no exact speeds, only very slow (0.75), slow (0.9), normal (1) and brisk (1.1). A direction holds until the next one and is best a short manner in two to five words ([quiet and serious]). Sounds and pauses it can do: [short pause], [long pause], [sighs], [exhales], [chuckles], [gasps].', `The script as it is spoken:\n\n${l.map(line).join('\n\n') || 'There is no script yet.'}`, about && `The person speaks only about ${about.label} (id ${about.id}). Everything else is there so that you know what surrounds it, nothing in it may be changed.`].filter(Boolean).join('\n\n');
    },
    // Turns the wish into recipes per section, checks that no word has moved, and counts what it costs
    async offer(i, v, ctx, about) {
      const w = host.work.get(i.id), l = spoken(i).filter(s => !about || s.id === about.id), of = new Map(v.sections.map(x => [x.id, x])), wrong = l.filter(s => { const x = of.get(s.id); return x?.text && !his(i, w, s) && !same(x.text, s.text); });
      if (wrong.length) {
        const { value } = await host.think(i, { what: 'voice:words', for: 'stimme', system: DIRECT, ctx, effort: 'low', schema: obj({ sections: list(obj({ id: str(), text: str('Every word of the section as it is, with the directions') })) }), messages: `In these sections your text does not have the words of the script any more. Write each again: your directions, punctuation and stress, but exactly the words of the script.\n\n${wrong.map(s => `[id ${s.id}]\nWords: ${flat(s.text)}\nYours: ${flat(of.get(s.id).text)}`).join('\n\n')}` });
        for (const s of wrong) { const t = value.sections.find(x => x.id === s.id)?.text; of.get(s.id).text = t && same(t, s.text) ? t : null; of.get(s.id).lost = !of.get(s.id).text; }
      }
      const secs = [], lost = []; // a direction without its brackets would be spoken, so it gets them
      for (const s of l) {
        const x = of.get(s.id), a = v.all, mine = his(i, w, s), had = Spoken.recipe(w, s), t = Secs.takeOf(w, s), tune = { ...had.tune }; if (!x && !a) continue; if (x?.lost && !mine) lost.push(s.name);
        for (const c of [a, x]) { if (c?.speed != null) tune.speed = pace(c.speed); if (c?.mood) tune.mood = c.mood; }
        const text = x?.text || (a?.lead != null ? relead(had.text, bare(a.lead) ? `[${a.lead.replace(/[[\]]/g, ' ').replace(/\s+/g, ' ').trim()}]` : a.lead.trim()) : had.text), gap = x?.gap != null ? Math.round(Math.min(10, Math.max(0, x.gap)) * 100) / 100 : had.gap, was = Spoken.settings(voiceOf(i), had.tune), is = Spoken.settings(voiceOf(i), tune);
        const says = !mine && (flat(text) !== flat(had.text) || (Spoken.byOf(voiceOf(i)) === 'gemini' ? Spoken.slowly(was.speed) !== Spoken.slowly(is.speed) : was.speed !== is.speed) || was.stability !== is.stability || (x?.again && !!t)), rests = x?.gap != null && gap !== (t ? t.gap : had.gap); if (!says && !rests) continue;
        secs.push({ id: s.id, change: x?.change || '', ...(rests && { gap }), ...(says && { seed: seed(), text, of: s.text, tune, chars: size(text) }) });
      }
      if (!secs.length) { if (lost.length) throw fault('refused', `Dabei hätte sich der Wortlaut von ${lost.join(' und ')} geändert. Das geht nur im Skript.`); return null; }
      return { label: v.label.trim() || 'Andere Aufnahme', secs, chars: secs.reduce((n, x) => n + (x.chars || 0), 0), ...(lost.length && { lost }) };
    },
    apply(i, o) {
      const secs = new Map(spoken(i).map(s => [s.id, s])), known = o.secs.filter(x => secs.has(x.id)), list = known.filter(x => !x.seed || !his(i, host.work.get(i.id), secs.get(x.id))); if (!list.length) throw fault('gone', known.length ? 'Das hast du inzwischen selbst gesprochen.' : 'Diese Abschnitte gibt es nicht mehr.'); if (list.some(x => x.seed) && !voiceOf(i)) throw fault('gone', NONE);
      for (const x of list) if (!x.seed) setGap(i.id, x.id, x.gap);
      const w = host.work.get(i.id), made = new Map(list.filter(x => x.seed).map(x => [x, (w.takes[x.id] || []).find(t => t.how?.seed === x.seed && flat(t.text) === flat(secs.get(x.id).text) && there(i, t))])); // taken once before and gone back since: that recording is still there
      for (const [x, t] of made) if (t) use(i.id, x.id, t.id); queue(i.id, [...made].filter(([, t]) => !t).map(([x]) => ({ sec: x.id, seed: x.seed, again: true, text: x.text, of: x.of, tune: x.tune, ...(x.gap != null && { gap: x.gap }) })));
    },
    snapshot(i) { const w = host.work.get(i.id); return { take: { ...w.take }, gap: Object.fromEntries(Object.keys(w.take).map(id => Secs.takeOf(w, { id })).filter(Boolean).map(t => [t.id, t.how?.gap ?? null])), todo: todo(i.id).map(x => x.seed) }; },
    restore(i, d) {
      host.work.change(i.id, w => { for (const [s, id] of Object.entries(d.take)) if (w.takes[s]?.some(t => t.id === id)) w.take[s] = id; for (const t of Object.values(w.takes).flat()) if (t.id in d.gap) { t.how = { ...t.how }; if (d.gap[t.id] == null) delete t.how.gap; else t.how.gap = d.gap[t.id]; } });
      prune(i.id, x => d.todo.includes(x.seed)); host.folder.follow(i); settle(i.id);
    },
  };

  /* ---------- the page ---------- */

  function use(id, sec, take) { const i = host.item(id), t = host.work.get(id).takes[sec]?.find(t => t.id === take); if (!i || !t) return; if (!there(i, t)) throw fault('gone', 'Diese Aufnahme liegt nicht mehr im Projektordner.'); prune(id, x => x.sec !== sec); host.work.change(id, w => { w.take[sec] = take; }); host.folder.follow(i); settle(id); }
  // How a voice of Google sounds: the thirty have a recording that Google shows itself, one from the library speaks a sentence once, and that is kept
  async function proof(id) {
    if (VOICES.some(v => v.id === id)) { const r = await host.fetch(sampleOf(id)).catch(() => null); if (!r?.ok) throw fault('offline', 'Das Beispiel ließ sich nicht laden.'); return new Uint8Array(await r.arrayBuffer()); }
    const dir = path.join(host.dir, 'Werkstatt', 'proben'), file = path.join(dir, crypto.createHash('sha256').update(id).digest('hex').slice(0, 24) + '.wav'), had = await fs.promises.readFile(file).catch(() => null); if (had) return new Uint8Array(had);
    const lang = /^[a-z]{2,3}(?=-)/i.exec(id)?.[0].toLowerCase(), { pcm, rate } = await host.gemini.speak({ voice: id, parts: [{ text: lang === 'de' ? 'Du stehst schon die ganze Zeit hier. Sieh noch einmal genau hin.' : 'You have been standing here the whole time. Now look again.' }] }), b = Pcm.wav(Pcm.trim(pcm, rate), rate); await fs.promises.mkdir(dir, { recursive: true }); await fs.promises.writeFile(file, b); return new Uint8Array(b);
  }
  const asks = {
    // Records what is missing or out of date, or exactly the given sections once more
    start: (id, secs = null) => {
      const i = host.item(id); if (!i) return; if (!voiceOf(i)) throw fault('gone', NONE); const w = host.work.get(id), waits = new Set(jobOf(id) ? todo(id).map(x => x.sec) : []);
      queue(id, spoken(i).filter(s => secs ? secs.includes(s.id) : !waits.has(s.id) && !good(i, w, s) && !his(i, w, s)).map(s => ({ sec: s.id, seed: seed(), ...(secs && { again: true }) })));
    },
    skip: (id, sec) => prune(id, x => x.sec !== sec),
    use, gap: setGap,
    // A recording of one's own for a section, as bytes. Free of charge and free of the approval, and the engine never records over it by itself
    own: async (id, sec, bytes) => {
      const b = Buffer.from(bytes), kind = kindOf(b), dur = kind ? lengthOf(b) : 0; if (!(dur > .1)) throw new Error('Das ist keine Aufnahme, die sich lesen lässt. Nimm mp3, wav oder m4a.');
      const s = all(host.item(id) || {}).find(s => s.id === sec); if (!s) throw fault('gone', 'Diesen Abschnitt gibt es nicht mehr.');
      prune(id, x => x.sec !== sec); return keep(id, s, { bytes: b, ext: kind, dur, words: Spoken.guess(s.text, dur), guess: true, own: true, how: { ...(host.work.get(id).voice?.gap?.[sec] != null && { gap: host.work.get(id).voice.gap[sec] }) } });
    },
    // Answers { list, … }. sample: true when there is one, 'made' when it has to be spoken first
    voices: async (search = '', by = 'eleven', f = {}) => { if (by === 'gemini') { const got = await host.gemini.voices({ q: String(search).trim().slice(0, 80), sex: String(f.sex || ''), pitch: String(f.pitch || ''), lang: String(f.lang || '') }); return { ...got, list: got.list.map(v => ({ ...v, sample: v.base ? true : 'made' })) }; } const l = await host.eleven.voices(String(search).trim().slice(0, 80)); for (const v of l) if (v.sample?.startsWith('https://')) samples.set(v.id, v.sample); return { list: l.map(({ sample, ...v }) => ({ ...v, sample: !!sample })), more: 0 }; },
    // How a voice sounds, as bytes. The page may not load from elsewhere, and only addresses that ElevenLabs has named are fetched
    sample: async (voice, by = 'eleven') => { if (by === 'gemini') return proof(String(voice)); if (!samples.has(voice)) await asks.voices(); const u = samples.get(voice); if (!u) throw fault('gone', 'Zu dieser Stimme gibt es kein Beispiel.'); const r = await host.fetch(u).catch(() => null); if (!r?.ok) throw fault('offline', 'Das Beispiel ließ sich nicht laden.'); return new Uint8Array(await r.arrayBuffer()); },
    // One sentence spoken by a voice as it is set right now. The same again costs nothing
    try: async (voice, settings, text) => { const by = Spoken.byOf(voice), t = String(text || '').trim().slice(0, 300), q = { voice: String(voice?.id), text: t, settings: Spoken.settings({ by, settings }), ...(by === 'gemini' && { model: Spoken.modelOf(voice) }) }, key = JSON.stringify(q); if (!t) return null; if (!heard.has(key)) { const p = by === 'gemini' ? host.gemini.speak({ voice: q.voice, model: q.model, parts: Spoken.parts(t, q.settings) }).then(r => new Uint8Array(Pcm.wav(Pcm.trim(r.pcm, r.rate), r.rate))) : host.eleven.speak(q).then(r => new Uint8Array(r.bytes)); heard.set(key, p); p.catch(() => heard.delete(key)); if (heard.size > 12) heard.delete(heard.keys().next().value); } return heard.get(key); },
  };

  const jobs = {
    voice: {
      lane: 'stimme',
      async run(job, ctx) {
        const id = job.item; let no = 0; if (todo(id).some(x => x.bad)) host.work.change(id, w => { for (const x of w.voice.todo) delete x.bad; });
        const drop = x => host.work.change(id, w => { w.voice.todo = w.voice.todo.filter(y => y.seed !== x.seed); });
        for (let x; (x = todo(id).find(x => !x.bad));) {
          ctx.check();
          const i = host.item(id); if (!i) return; host.need(i, 'skript'); const w = host.work.get(id), s = spoken(i).find(s => s.id === x.sec), key = id + ' ' + x.sec;
          if (!s || (!x.again && !busy.has(key) && (good(i, w, s) || his(i, w, s)))) { drop(x); continue; }
          const of = Math.max(w.voice.of || 0, w.voice.todo.length); ctx.say(of > 1 ? `${s.name}, ${of - w.voice.todo.length + 1} von ${of}` : s.name, (of - w.voice.todo.length) / of); ctx.live({ sec: s.id });
          // One that was let go of may still be on its way. It is waited for, then looked at again
          const had = busy.get(key), p = had || record(id, s, x).finally(() => busy.delete(key)); busy.set(key, p);
          try {
            await new Promise((ok, no) => { p.then(ok, no); const stop = () => no(fault('stopped', 'Angehalten.')); if (ctx.signal.aborted) stop(); ctx.signal.addEventListener('abort', stop, { once: true }); held.set(id, left => { if (!left.some(y => y.seed === x.seed)) ok(); }); }); no = 0; const j = host.jobs.find(job.id); if (j) j.tries = 0; // it goes on, so the next hiccup counts from the beginning
          } catch (e) { if (had && !ctx.signal.aborted) continue; if (e.kind !== 'refused' || ++no > 1) throw e; host.work.change(id, w => { const y = w.voice.todo.find(y => y.seed === x.seed); if (y) y.bad = e.message; }); } // the others are not held up by one that is refused
          finally { held.delete(id); }
        }
        const bad = todo(id); if (bad.length) { const l = spoken(host.item(id)); throw fault('refused', `${bad.map(x => l.find(s => s.id === x.sec)?.name).filter(Boolean).join(' und ')}: ${bad[0].bad}`, { service: Spoken.byOf(voiceOf(host.item(id)) || {}) }); }
        settle(id);
      },
    },
  };
  return {
    jobs, asks, chat: { stimme: desk },
    changed(was, now) { if (was?.secs === now.secs && was?.script === now.script) return; if (Object.keys(host.work.get(now.id).takes).length) lookAgain(now.id); },
    start() { fs.promises.readdir(stash).then(l => Promise.all(l.map(async f => { const p = path.join(stash, f); if (host.clock() - (await fs.promises.stat(p)).mtimeMs > OLD) await fs.promises.unlink(p); }))).catch(() => {}); },
  };
};
