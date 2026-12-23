// Shows a defect: a video from version 1.8.0 whose picture was checked off as chosen loses it as soon as one looks at the step "Verpackung".
// Nobody has asked for another one, it costs Claude and Cloudflare, and the picture from before is not among the versions.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { item, channel } = require('./help.js');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentrale-')), name = '0000000a-0000-4000-8000-000000000000.jpg', cover = 'asset:' + name; fs.mkdirSync(path.join(dir, 'Bilder')); fs.copyFileSync(path.join(__dirname, '../app/img/chair.jpg'), path.join(dir, 'Bilder', name));
  const old = item('a', { cover, drawn: cover, script: 'One thing.\n\nAnother thing.', posts: [{ ch: 'yt', at: '2027-01-04T17:00' }], made: '2026-11-20T10:00' }); for (const s of ['idee', 'verpackung']) for (const x of old.tasks[s]) x.done = true;
  fs.writeFileSync(path.join(dir, 'zentrale.json'), JSON.stringify({ channels: [channel('yt', 'yt', 1)], items: [old], log: [], radar: [] }));
  const t = await require('./help.js')('old', { dir, size: { width: 1440, height: 1000 } }), { ok, w, f } = t; await w(2500); ok('nothing is asked or painted by the start', !f.asked.length && !f.paint.length);
  await t.video('a', 'verpackung'); await w(1500); await t.until(() => !S.jobs.some(isWorking)); await w(700); ok(`looking costs nothing: Claude ${f.asked.map(a => a.task)}, painted ${f.paint.length}`, !f.asked.length && !f.paint.length); ok('the picture he had chosen stays', t.saved('a').cover === cover);
  ok('or can at least be brought back', t.saved('a').cover === cover || (fs.existsSync(path.join(dir, 'Werkstatt', 'a.json')) && t.work('a').covers.some(c => c.cover === cover))); await t.end();
})();
