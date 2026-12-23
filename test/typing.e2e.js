// Shows a defect: whoever types without a pause while the engine writes for the same field gets both texts joined, with "vom anderen Gerät" between them.
// The Mac takes the field for empty, because typing is saved only after half a second of quiet.
const { item } = require('./help.js');
(async () => {
  const MINE = 'Das schreibe ich gerade selbst, ohne Pause und ohne aufzuhören, während die Engine noch arbeitet.', WHY = 'Weil ich es selbst besser weiß und gerade beim Schreiben bin, darum.';
  const t = await require('./help.js')('typing', { size: { width: 1440, height: 1000 }, items: [item('d', { topic: 'Law of Attraction', cover: 'chair', secs: ['One thing.', 'Another thing.', 'A third.'] })] }), { ok, w, f, T, p } = t, calm = () => t.until(() => !S.jobs.some(isWorking), null, 20000);
  f.mode.claudeWait = 1200;
  await t.video('d', 'upload'); await T('.pk-d .pen').click(); await T('#f-desc').click(); await p.keyboard.type(MINE, { delay: 40 }); await calm(); await w(900); ok('the description stays his own: ' + JSON.stringify(t.saved('d').desc.slice(0, 120)), t.saved('d').desc === MINE);
  await t.video('d', 'idee'); await T('.idea-f').filter({ has: t.p.locator('#f-why') }).locator('.pen').click(); await T('#f-why').click(); await p.keyboard.type(WHY, { delay: 40 }); await calm(); await w(900); ok('why somebody clicks stays his own: ' + JSON.stringify(t.saved('d').why), t.saved('d').why === WHY); await t.shot('1');
  await t.end();
})();
