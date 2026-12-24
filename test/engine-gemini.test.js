// The voice of Google: few requests a day, so sections are spoken together and cut apart. What is left waits for the next day.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const { setup, item, until, wait } = require('./mac.js'), Pcm = require('../main/engine/pcm.js'), { newDay, VOICES } = require('../main/engine/gemini.js'), Spoken = require('../app/js/voice.js'), Secs = require('../app/js/secs.js');
const TEXTS = ['You are the pawn. Nobody asks you.', 'So who moves you, then?', 'Look at the hand above the board. It never trembles.', 'And now the board is empty.'], VOICE = { id: 'Charon', name: 'Charon', by: 'gemini', model: 'gemini-3.8-flash-tts', settings: { ...Spoken.BASE, speed: .9, manner: 'calm, dark' } };
const video = (texts = TEXTS) => item('a', { secs: texts.map((text, k) => ({ id: 's' + k, text, bild: '', ton: '' })), ok: { skript: '2026-12-01T10:00' }, tasks: { stimme: [{ t: 'Aufnahme', done: false }] } });
const begin = async (t, { texts, ...o } = {}) => { const x = await setup(t, { items: [video(texts)], ...o }); if (!x.e.gemini.on) await x.e.gemini.connect(` ${x.f.GEMINI} `); x.e.teach.setVoice('yt', VOICE); x.v = x.e.parts.voice.asks; x.w = () => x.e.work.get('a'); x.job = () => x.e.jobs.list.find(j => j.kind === 'voice'); x.done = () => until(() => { const j = x.job(); return !j || j.state === 'ready'; }, 8000); x.said = () => x.f.spoken.filter(s => s.kind === 'google'); x.take = id => Secs.takeOf(x.w(), { id }); return x; };

test('gemini: directions become a manner, pauses and sighs stand in the text', () => {
  const set = Spoken.settings(VOICE), p = t => Spoken.parts(t, set).map(x => [x.style, x.text]);
  assert.deepEqual(p('You are the pawn.'), [['calm, dark, speaking slowly', 'You are the pawn.']]); assert.deepEqual(p('[tense] [quietly] Run. [pause] Now. [warmly] Stay.'), [['calm, dark, speaking slowly, tense, quietly', 'Run. <short pause> Now.'], ['calm, dark, speaking slowly, warmly', 'Stay.']]);
  assert.deepEqual(p('[calm] [long pause] And <b> now.'), [['calm, dark, speaking slowly, calm', '<long pause> And b now.']]); assert.equal(Spoken.settings({ id: 'v1', settings: VOICE.settings }).manner, undefined, 'ElevenLabs does not know it'); assert.equal(Spoken.rounds([500, 200, 200, 900, 100]), 5); assert.equal(Spoken.rounds([200, 200, 200]), 1);
});
test('gemini: a recording is cut where one section ends, or not at all', async t => {
  const x = await begin(t), say = async mode => { x.f.mode.gemini = mode; return x.e.gemini.speak({ voice: 'Charon', parts: TEXTS.map((t, k) => ({ text: t + (k < 3 ? ' <long pause>' : '') })) }); };
  const a = await say(null), l = Pcm.cut(a.pcm, a.rate, TEXTS); assert.equal(l.length, 4); l.forEach((p, k) => assert.ok(Math.abs(Pcm.lasts(p, a.rate) - TEXTS[k].length * .062 - .2) < .6, 'section ' + k)); const b = await say('hurry'); assert.equal(Pcm.cut(b.pcm, b.rate, TEXTS), null);
  const w = Pcm.times(TEXTS[0], l[0], a.rate), t2 = Pcm.talk(l[0], a.rate); assert.deepEqual(w.map(x => x[0]), TEXTS[0].split(' ')); assert.ok(w.every((x, k) => x[2] > x[1] && (!k || x[1] >= w[k - 1][2] - .001))); assert.ok(Math.abs(w[4][1] - t2[1][0]) < .15, 'the second sentence begins behind the silence'); assert.equal(Pcm.unwav(Buffer.from('x')), null);
});
test('gemini: a whole script in one request, every section its own file', async t => {
  const x = await begin(t); x.v.start('a'); assert.ok(await x.done()); assert.equal(x.said().length, 1); assert.equal(x.said()[0].voice, 'Charon'); assert.equal(x.said()[0].parts[0].speech_metadata.style, 'calm, dark, speaking slowly');
  for (const [k, s] of TEXTS.entries()) { const a = x.take('s' + k); assert.equal(a.text, s); assert.equal(path.extname(a.file), '.wav'); assert.deepEqual(a.words.map(w => w[0]), s.split(' ')); assert.ok(a.words.at(-1)[2] <= a.dur + .01); assert.ok(Spoken.asSet(VOICE, a.how)); assert.ok(!Spoken.asSet({ ...VOICE, id: 'Kore' }, a.how) && !Spoken.asSet({ ...VOICE, settings: { ...VOICE.settings, manner: 'warm' } }, a.how)); }
  assert.ok(x.i('a').tasks.stimme[0].done); assert.ok(await until(() => !fs.readdirSync(path.join(x.dir, 'Werkstatt', 'stimme')).length)); assert.equal(x.e.gemini.state().used['gemini-3.8-flash-tts'], 1);
  x.v.start('a', ['s1']); await until(() => x.said().length === 2); await x.done(); assert.equal(x.said()[1].text, TEXTS[1], 'one alone when one is asked for'); assert.equal(x.w().takes.s1.length, 2);
});
test('gemini: not clear where one ends, then fewer at a time', async t => { const x = await begin(t, { mode: { gemini: 'hurry' } }); x.v.start('a'); assert.ok(await x.done()); assert.ok(x.said().length > 1); for (const [k, s] of TEXTS.entries()) assert.ok(Math.abs(x.take('s' + k).dur - s.length * .062) < .6, 'section ' + k); });
test('gemini: hiccups pass by themselves, long texts go in several requests', async t => {
  const long = Array.from({ length: 30 }, (_, k) => `Sentence number ${k} stands here and waits.`).join(' '); for (const m of ['minute', 'silent', 'broken']) { const x = await begin(t, { mode: { gemini: m } }); x.v.start('a'); assert.ok(await x.done(), m); assert.ok(x.take('s3') && x.take('s0').dur > 1.5, m); }
  const x = await begin(t, { texts: [long, 'And then.'] }); x.v.start('a'); assert.ok(await x.done()); assert.ok(x.said().every(s => s.text.length < 900)); assert.ok(Math.abs(x.take('s0').dur - long.length * .062) < 15); assert.equal(x.take('s0').words.length, long.split(' ').length);
});
test('gemini: the day is used up, it waits, and another model goes on', async t => {
  const x = await begin(t, { texts: Array.from({ length: 6 }, (_, k) => `${'This is a rather long section. '.repeat(12)}Number ${k}.`), mode: { geminiLeft: { 'gemini-3.8-flash-tts': 1 } } }); x.v.start('a'); assert.ok(await until(() => x.job()?.state === 'waiting' && x.job().error)); const j = x.job(); assert.match(j.error.text, /für heute aufgebraucht/); assert.ok(j.until > Date.now() && j.until <= newDay(Date.now()) + 1000); assert.equal(Object.keys(x.w().take).length, 2, 'what was spoken stays'); assert.equal(x.e.gemini.state().limit['gemini-3.8-flash-tts'], 10);
  x.e.call('teach', 'voice', 'yt', { ...VOICE, model: 'gemini-3.8-flash-lite-tts' }); assert.ok(await x.done()); assert.equal(Object.keys(x.w().take).length, 6); assert.equal(x.said().at(-1).model, 'gemini-3.8-flash-lite-tts');
  const at = Date.parse('2026-12-23T12:00:00Z'); assert.equal(new Date(newDay(at)).toISOString(), '2026-12-24T08:01:00.000Z');
});
test('gemini: voices, samples, trying one, and the key', async t => {
  const x = await begin(t), all = await x.v.voices('', 'gemini'); assert.equal(VOICES.length, 30); assert.equal(all.list.length, 60); assert.equal(all.more, 53); assert.deepEqual(all.langs, ['de', 'en', 'es']); assert.equal(all.list.filter(v => v.id === 'Kore').length, 1); assert.equal(all.list[0].sample, true);
  assert.deepEqual((await x.v.voices('narrator', 'gemini', { lang: 'en', sex: 'm', pitch: 'low' })).list.map(v => [v.name, v.sample]), [['Marlowe', 'made']]); assert.equal((await x.v.voices('', 'gemini', { lang: 'all', sex: 'f' })).list.length, 14);
  assert.ok((await x.v.sample('Kore', 'gemini')).length > 1000); assert.equal(x.said().length, 0, 'the thirty cost nothing'); await x.v.sample('de-DE-narrator-2', 'gemini'); await x.v.sample('de-DE-narrator-2', 'gemini'); assert.equal(x.said().length, 1); assert.match(x.said()[0].text, /^Du stehst/);
  await x.v.try(VOICE, VOICE.settings, 'Now.'); await x.v.try(VOICE, VOICE.settings, 'Now.'); assert.equal(x.said().length, 2); await assert.rejects(x.e.gemini.connect('hello'), /kein Schlüssel/); await assert.rejects(x.e.gemini.connect('AIza' + 'x'.repeat(35)), /kennt diesen Schlüssel nicht/); assert.ok(x.e.gemini.on);
  x.f.mode.gemini = 'login'; x.v.start('a'); assert.ok(await until(() => x.job()?.state === 'needs')); assert.equal(x.job().error.service, 'gemini'); x.f.mode.gemini = null; await x.e.call('gemini', 'connect', x.f.GEMINI); assert.ok(await x.done()); await wait(5);
});

test('Google knows the key and refuses all the same: why, what helps, and no word of being connected', async t => {
  const x = await begin(t), g = x.e.gemini, m = x.f.mode, no = () => assert.rejects(g.connect(x.f.GEMINI), e => { no.said = e.message; return true; });
  for (const [words, is, fresh] of [['Your project has been denied access. Please contact support.', /Projekt gesperrt.*selben Projekt hilft nicht/s, false], ['The Gemini API free tier is not available for this project.', /nicht kostenlos frei.*Geburtsdatum/s, false], ['Your API key was reported as leaked. Please use another API key.', /öffentlich.*neuen/s, true], ['FREE_TIER_VERIFICATION_REQUIRED', /Handy/, false], ['Gemini API has not been used in project 1 before or it is disabled.', /ausgeschaltet/, false], ['Your prepayment credits are depleted. Please go to AI Studio to manage your project and billing.', /ohne Guthaben.*Abrechnung aus.*Aufladen musst du nichts/s, false], ['Something nobody knows', /Google sagt dazu: „Something nobody knows“/, true]]) {
    m.barred = words; await no(); assert.match(no.said, is); await assert.rejects(g.speak({ voice: 'Charon', parts: [{ text: 'Hi.' }] })); const w = g.state().trouble; assert.match(`${w.text} ${w.help}`, is); assert.equal(!!w.fresh, fresh); assert.match(w.to, /^https:\/\/(aistudio|console\.cloud|myaccount)\.google\.com\//);
  }
  m.barred = null; await x.e.call('gemini', 'check'); assert.equal(g.state().trouble, null, 'the same key, tried once more');
});
