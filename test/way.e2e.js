// The whole way in the real app, the way the person goes it: a topic, a title, a thumbnail, the approval, a script, a voice, scenes with music,
// the approval, the finished video. Everything by clicking, nothing by calling what lies behind. At the end the film and the folder are measured.
const fs = require('node:fs'), path = require('node:path'), { execFileSync, spawnSync } = require('node:child_process');
const probe = f => { const p = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f])); return { dur: +p.format.duration, v: p.streams.find(s => s.codec_type === 'video'), a: p.streams.find(s => s.codec_type === 'audio') }; };
const loud = f => +/I:\s+(-?[\d.]+)/.exec(spawnSync('ffmpeg', ['-i', f, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.split('Summary:').pop())?.[1];
// How bright and how varied a picture of the film is, so that a black one is noticed
const look = (f, at) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(at), '-i', f, '-frames:v', '1', '-vf', 'scale=64:36,format=gray', '-f', 'rawvideo', '-']); return Math.max(...b) - Math.min(...b); };

(async () => {
  const t = await require('./help.js')('way', { on: ['claude', 'eleven', 'gemini', 'bilder'], size: { width: 1440, height: 1000 } }), { T, ok, w, p, f } = t, t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
  const calm = (ms = 60000) => t.until(() => !S.jobs.some(j => isWorking(j)), null, ms), tasks = () => f.asked.map(a => a.task), said = kind => f.spoken.filter(s => s.kind === kind), step = n => T('.scrub .seg').filter({ hasText: n }).first().click().then(() => w(500));
  const errors = () => t.run(() => S.jobs.filter(isStuck).map(j => `${j.kind}: ${j.error.text}`).join(' | '));
  const main = () => T('.tool').innerText().then(x => x.replace(/\s+/g, ' ').slice(0, 260));

  /* 1 to 4: a topic, a title with its reasons, the two texts, a thumbnail */
  await t.run(() => go({ v: 'start' }, 'yt')); await w(700); ok('no date is set', /TBD/.test(await T('.mk-form').innerText())); await T('#make-in').fill('Law of Attraction'); await t.shot('1-create'); await T('.mk-send').click(); await T('.talk-t li').first().waitFor(); ok('the answer has the card and three titles', await T('.talk-me').innerText() === 'Law of Attraction' && await T('.talk .spark').count() === 1 && await T('.talk-t li').count() === 3); await t.shot('1-antwort'); await T('.talk .spark-hit').click(); await T('.idea-best').waitFor();
  const id = await t.run(() => here().id), rec = () => t.run(id => S.work[id], id), it = () => t.run(id => item(id), id); ok('one recommendation, two others, all with a score', await T('.idea-best .idea-v').count() === 1 && await T('.idea-xs li').count() === 2 && await T('.idea-xs .idea-q').count() === 2);
  ok('both texts are filled', await T('#f-premise').inputValue() !== '' && /^Weil/.test(await T('#f-why').inputValue())); ok('a picture comes by itself', await t.until(id => !!item(id).base, id, 20000)); await calm(); await t.shot('2-idee');
  await T('.idea-best .pill').first().click(); ok('taken', await t.until(id => item(id).title !== item(id).topic, id)); await calm(); ok('Google writes, so nothing is looked up and nothing paid', !(await it()).sources?.length && f.asked.every(a => a.by === 'google')); ok('still no date', (await it()).posts.every(p => p.at == null)); await t.shot('3-titel'); console.log('     ' + at());
  console.log('     state after the title: ' + (await it()).state); await T('.tool-head .pill').click(); await w(300); ok('begun, still without a date', (await it()).state === 'work' && (await it()).posts.every(p => p.at == null));

  /* 6: talking about the thumbnail, approval one */
  await step('Verpackung'); await t.shot('4-verpackung'); const cover = (await it()).cover; await T('#chat-in').fill('Weniger Text'); await p.keyboard.press('Enter'); await T('.offer-card').waitFor(); await T('.offer-card .pill').first().click(); ok('another thumbnail by talking', await t.until(([id, c]) => item(id).cover !== c, [id, cover], 15000));
  await calm(); ok('nothing spoken or written before the approval', !f.spoken.length && !tasks().some(x => /^script|^scenes|^voice/.test(x))); await T('.approve').click(); await w(300); ok('approved', !!(await it()).ok?.idee); await t.shot('5-freigegeben');

  /* 7: the script, approval two */
  await T('.tool-head .pill').last().click(); await w(600); ok('one button leads on to the script', await t.run(() => here().step) === 'skript'); await T('#sk-other').fill('0:15'); await p.keyboard.press('Tab'); await w(200); console.log('     length asked for: ' + (await it()).target); await t.shot('6-skript-leer');
  await T('.sk-ask .pill').first().click(); ok('it is written', await t.until(id => item(id).secs?.length > 1 && !S.jobs.some(j => j.item === id && isWorking(j)), id, 30000)); for (let n; (n = await T('.sk-sec').count()) > 2;) { await T('.sk-nr').nth(n - 1).click(); await T('.sk-menu button').filter({ hasText: 'Löschen' }).click(); await w(200); } // short, so that painting without a graphics card does not take minutes
  const secs = await t.run(id => Secs.numbered(Secs.secsOf(item(id))).map(s => ({ id: s.id, nr: s.nr, name: s.name, text: s.text, bild: s.bild })), id); ok(`${secs.length} sections, each with what one sees`, secs.every(s => s.text && s.bild)); await t.shot('7-skript');
  await T('.approve').click(); await w(400); ok('approved', !!(await it()).ok?.skript); ok('nothing spoken yet', !f.spoken.length); await T('.tool-head .pill').last().click(); await w(600); console.log('     ' + at());

  /* 8: the voice */
  ok('then the voice', await t.run(() => here().step) === 'stimme'); await t.until(() => document.querySelectorAll('.voice-list li').length > 1); await t.shot('8-stimme'); await T('.voice-list [role=radio]').first().click(); await T('.vox-go .pill').waitFor(); await w(300); await T('.vox-go .pill').click();
  ok('every section is spoken', await t.until(n => document.querySelectorAll('.vox-row.v-ok').length === n, secs.length, 40000)); await calm(); ok('few requests to Google ' + said('google').length, said('google').length > 0 && said('google').length < secs.length && !said('speech').length); await t.shot('9-gesprochen'); console.log('     ' + at());

  /* 9: the scenes, sounds and music, approval three */
  await T('.tool-head .pill').last().click(); await w(600); ok('then the cut ' + await t.run(() => here().step), await t.run(() => here().step) === 'schnitt'); await t.shot('10-schnitt'); await T('.vox-go .pill').first().click();
  ok('every section has a scene', await t.until(n => document.querySelectorAll('.scn-row.n-ok').length === n, secs.length, 60000)); ok('nothing is left to do ' + await errors(), await calm()); ok('with music', said('music').length === 1); await t.shot('11-szenen'); console.log('     ' + at());
  await T('.rolling .round.light').click(); ok('one can watch it', await t.until(() => Roll.on && !Roll.busy && Roll.pos() > .6, null, 15000)); await t.run(() => Roll.halt()); await T('.approve').click(); await w(400); ok('approved', !!(await it()).ok?.schnitt);

  /* 10: the finished video */
  await T('.tool-head .pill').last().click(); await w(600); ok('then the upload ' + await t.run(() => here().step), await t.run(() => here().step) === 'upload'); await t.shot('12-bereit'); console.log('     ' + (await T('.film-go').innerText()).replace(/\s+/g, ' ')); await T('.film-go .pill').click();
  ok('the film is there ' + await errors(), await t.until(id => S.work[id].films.length === 1 && !S.jobs.some(j => j.item === id && j.kind === 'film' && isWorking(j)), id, 90000)); await w(700); await t.shot('13-fertig'); console.log('     ' + at());
  const r = t.work(id), dir = path.join(t.folder, r.folder), film = path.join(dir, r.films[0].file), x = probe(film), want = Object.keys(r.scene).reduce((s, k) => s + r.scenes[k].find(y => y.id === r.scene[k]).dur, 0), lufs = loud(film);
  ok(`H.264 ${x.v.width}×${x.v.height}, ${x.v.r_frame_rate}, ${x.a?.codec_name} ${x.a?.sample_rate}, ${x.dur.toFixed(2)} s of ${want.toFixed(2)}, ${lufs} LUFS`, x.v.codec_name === 'h264' && x.v.width === 1920 && x.v.height === 1080 && x.a.codec_name === 'aac' && Math.abs(x.dur - want) < .1 && Math.abs(lufs + 14) < 1.5);
  const seen = r.films[0].marks.map(m => look(film, m.at + 1)); ok('something to see in every section ' + seen, seen.every(v => v > 40)); ok('sections in their order', r.films[0].marks.map(m => m.nr).join() === secs.map(s => s.nr).join());

  /* the folder */
  const files = t.files(); console.log(files.map(x => '     ' + x).join('\n')); const base = 'LAW OF ATTRACTION', here = files.map(x => x.split('/').slice(2).join('/'));
  ok('Vocal', String(here.filter(x => x.startsWith('Vocal/'))) === String(secs.map(s => `Vocal/${s.name} ${base} SKRIPT.wav`))); ok('Szenen', secs.every(s => here.includes(`Szenen/${s.name} ${base} SZENE.mp4`))); ok('Fertig', here.includes(`Fertig/${base}.mp4`) && here.includes(`Fertig/${base}.srt`)); ok('Skript and Thumbnail', here.some(x => x.startsWith('Skript/')) && here.some(x => x.startsWith('Thumbnail/')));
  ok('no leftovers', !files.some(x => /\.(teil|neu|tmp)$/.test(x)) && !fs.readdirSync(t.folder).some(x => /\.(teil|neu)$/.test(x))); console.log('     asked: ' + tasks().join(' ')); console.log(`     painted ${f.paint.length}, spoken ${f.spoken.length}, ${(await t.run(() => S.engine.claude.spent))} $`);
  await t.end();
})();
