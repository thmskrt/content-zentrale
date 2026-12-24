// The own profile pictures: a new one shows at once everywhere, the same one changes nothing, a failure keeps the last one
const fs = require('node:fs'), path = require('node:path');
(async () => {
  const pic = n => fs.readFileSync(path.join(__dirname, '../app/img', n + '-s.jpg')), t = await require('./help.js')('faces', { on: [], channels: [] }), { f, dir, ok, run } = t;
  const shown = p => run(p => { const c = S.own.channels.find(c => c.own && c.p === p); return c?.cover; }, p), bytes = async p => { const id = await shown(p); return id && fs.readFileSync(path.join(dir, 'Bilder', id.slice(6))); }, is = async (p, n) => (await bytes(p))?.equals(pic(n)), count = () => fs.readdirSync(path.join(dir, 'Bilder')).filter(x => x.endsWith('.jpg')).length;
  const quiet = () => t.until(() => !S.yt.busy && !Object.values(S.yt.net).some(n => n.busy)), sync = async () => { await run(() => { for (const p of ['tt', 'ig']) zentrale.sync(p); }); await t.w(150); await quiet(); await t.w(250); };
  const box = n => path.join(dir, n + '.json'), read = n => JSON.parse(fs.readFileSync(box(n), 'utf8'));
  await run(() => zentrale.connect('tt', { key: 'k', secret: 's' })); await run(() => zentrale.connect('ig', { token: 'EAAnew' })); await t.w(500); await quiet(); await t.w(300);
  ok('both pictures arrive', await is('tt', 'chair') && await is('ig', 'chair'));

  f.mode.pics = { '/ich.jpg': pic('boulder') }; await sync(); ok('TikTok: same address, new picture, minutes later', await is('tt', 'boulder')); ok('Instagram: same address, new picture, minutes later', await is('ig', 'boulder'));
  await run(() => go({ v: 'start' }, S.own.channels.find(c => c.p === 'ig').id)); await t.w(500); const src = (await shown('ig')).slice(6); ok('tab and bio show it', await run(s => ['.tab.on .face-pic img', '.bio-face img'].every(q => { const i = document.querySelector(q); return i?.src.includes(s) && i.naturalWidth > 0; }), src)); await t.shot('neu');

  const n = count(), was = [await shown('tt'), await shown('ig')]; f.mode.pics['/anders.jpg'] = pic('boulder'); f.mode.ttFace = 'https://p16.tiktokcdn.com/anders.jpg'; f.mode.igFace = 'https://scontent.cdninstagram.com/anders.jpg?oe=2'; await sync();
  ok('a new address with the same picture: no new file, same entry', count() === n && was[0] === await shown('tt') && was[1] === await shown('ig'));
  f.mode.pics['/neu.jpg'] = pic('pawn'); f.mode.ttFace = 'https://p16.tiktokcdn.com/neu.jpg'; f.mode.igFace = 'https://scontent.cdninstagram.com/neu.jpg'; f.mode.insights = false; await sync();
  ok('a new address with a new picture', await is('tt', 'pawn')); ok('also when Instagram fails later on', await is('ig', 'pawn') && await run(() => S.yt.net.ig.trouble?.kind === 'service'));
  delete f.mode.insights; f.mode.face = false; f.mode.igFace = false; await sync(); ok('no answer about the picture keeps the last one', await is('tt', 'pawn') && await is('ig', 'pawn') && await run(() => !S.yt.net.ig.trouble));
  delete f.mode.face; delete f.mode.igFace; delete f.mode.ttFace; f.mode.pics['/ich.jpg'] = null; await sync(); ok('a picture that does not load keeps the last one', await is('tt', 'pawn') && await is('ig', 'pawn'));

  // As the version before has left it: an old copy under the same address, fetched ten minutes ago
  await t.close(); f.mode.pics['/ich.jpg'] = pic('hotel'); const at = Date.now() - 10 * 6e4, ago = (n, host) => { const b = read(n); b.channel.face = { id: b.channel.face.id, from: host + '/ich.jpg', at }; b.at = at; delete b.seen; fs.writeFileSync(box(n), JSON.stringify(b)); };
  ago('tiktok', 'https://p16.tiktokcdn.com'); ago('instagram', 'https://scontent.cdninstagram.com'); const deep = read('instagram').at, calls = f.log.length; await t.open(); await t.w(1200); await quiet(); await t.w(300);
  ok('after the update the old copies go by themselves', await is('tt', 'hotel') && await is('ig', 'hotel')); ok('with a light look for Instagram', !f.log.slice(calls).some(x => x.includes('/insights')) && read('instagram').at === deep && read('instagram').seen > deep);

  // Trouble does not start a loop: the window comes to the front again and again
  f.mode.tt = 'grant'; f.mode.ig = 'out'; await sync(); const k = f.log.length; for (let i = 0; i < 3; i++) { await t.app.evaluate(({ BrowserWindow }) => { for (const w of BrowserWindow.getAllWindows()) w.emit('focus'); }); await t.w(150); }
  ok('nothing is asked again after a lost sign-in', !f.log.slice(k).some(x => /tiktok|instagram|facebook/.test(x)));
  await t.end();
})();
