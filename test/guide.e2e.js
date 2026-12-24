// The guide on the left: a narrow bar of signs that unfolds over the page. Run: xvfb-run -a node test/guide.e2e.js <electron binary> <folder for pictures>
const { channel } = require('./help.js'), PLACES = ['yt', 'tt', 'ig', 'sc', 'tw'];
(async () => {
  const t = await require('./help.js')('guide', { size: { width: 1470, height: 956 }, channels: [...PLACES.map((p, k) => channel(p, p, k + 1)), channel('v', 'yt', 9, { own: false, name: 'veritasium' })] }), { ok, w, T, p, run } = t;
  const at = (v, tab) => run(([v, tab]) => go({ v }, tab), [v, tab]).then(() => w(700)), out = () => p.mouse.move(900, 600), onto = () => p.mouse.move(36, 190), open = () => run(() => document.querySelector('.guide').hasAttribute('data-open'));
  // where everything lies: the middle of every sign, the page, what is uncovered of the guide, and whether the label of the second section is seen
  const look = () => run(() => { const r = e => e.getBoundingClientRect(), g = document.querySelector('.guide'), m = r(document.getElementById('main')); return { t: performance.now(), x: [...g.querySelectorAll('.g > :first-child')].map(e => +(r(e).x + r(e).width / 2).toFixed(2)), main: [m.x, m.y, m.width, m.height].join(), wide: +r(g.querySelector('.g-tone')).right.toFixed(1), cut: +getComputedStyle(g.querySelector('.g-in')).clipPath.match(/inset\(0px ([\d.]+)px/)?.[1] || 0, label: +getComputedStyle(g.querySelectorAll('.g > span')[1]).opacity }; });
  // every frame for a while
  const film = ms => run(ms => new Promise(done => { const l = [], t0 = performance.now(), g = document.querySelector('.guide'), f = () => { l.push([+(performance.now() - t0).toFixed(0), +g.querySelector('.g-tone').getBoundingClientRect().right.toFixed(1), ...[...g.querySelectorAll('.g > .ic')].map(e => e.getBoundingClientRect().x)]); if (performance.now() - t0 < ms) requestAnimationFrame(f); else done(l); }; f(); }), ms);

  await out(); await at('analyse', 'yt'); const shut = await look(); await t.shot('1-zu');
  ok('a bar of 72 px, only signs, all on one axis: ' + [...new Set(shut.x)].join(), shut.wide === 72 && shut.cut === 152 && shut.label === 0 && shut.x.length > 6 && shut.x.every(x => x === 36)); ok('the page begins right beside it', shut.main.startsWith('72,62,'));
  ok('what is covered does not catch the mouse', await run(() => !document.elementFromPoint(100, 163).closest('.guide') && !!document.elementFromPoint(36, 163).closest('.g')));
  ok('the names are there for VoiceOver', (await T('.guide .g').allInnerTexts()).join() === 'Start,Create,Plan,Analyse,Radar,Engine,Update,Verbinden');

  // opening and closing, every frame of it
  let run1 = film(620); await w(30); await onto(); let l = await run1; const wide = l.map(f => f[1]); await w(300); const full = await look(); await t.shot('3-auf');
  ok('the mouse unfolds it to 224 px', full.wide === 224 && full.cut === 0 && full.label === 1); ok('smoothly: ' + [...new Set(wide)].length + ' different widths, a little too far and back', [...new Set(wide)].length > 5 && Math.max(...wide) <= 224 + 16 && wide.every((x, k) => !k || x >= Math.min(222, wide[k - 1])));
  ok('no sign moves, in no frame', full.x.join() === shut.x.join() && l.every(f => f.slice(2).join() === l[0].slice(2).join())); ok('and the page stays where it is', full.main === shut.main);
  run1 = film(700); await out(); l = await run1; ok('it closes as softly', l.at(-1)[1] === 72 && [...new Set(l.map(f => f[1]))].length > 5 && l.every((f, k) => !k || f[1] <= l[k - 1][1])); await t.shot('4-wieder-zu');

  // in a hurry
  await onto(); await w(25); await out(); l = await film(400); ok('passing across does not open it', l.every(f => f[1] === 72)); await onto(); await w(900); await out(); await w(50); await onto(); l = await film(400); ok('leaving for a moment does not close it', l.every(f => f[1] === 224));
  run1 = film(1500); for (let k = 0; k < 9; k++) { await (k % 2 ? onto() : out()); await w(90 + k * 13); } l = await run1; const most = Math.max(...l.map((f, k) => k ? Math.abs(f[1] - l[k - 1][1]) / Math.max(1, (f[0] - l[k - 1][0]) / 16.7) : 0)); await w(500);
  ok(`in and out quickly ends shut, without a jump (${most.toFixed(0)} px a frame at most)`, (await look()).wide === 72 && !await open() && most < 60); await onto(); await w(900); ok('and the next time it opens', (await look()).wide === 224);

  // where one is
  const lens = () => run(() => { const a = document.querySelector('.guide .lens').getBoundingClientRect(), b = document.querySelector('.guide [aria-current="page"]').getBoundingClientRect(); return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height)); });
  await T('.guide .g').nth(4).click(); await w(150); const way = await lens(); await w(800); ok(`the tile glides to the section one opens (${way.toFixed(1)} px to go)`, way > .5 && await lens() < .6 && await run(() => here().v === 'radar')); await out(); await w(500); ok('and lies right when it is shut', await lens() < .6);
  // contrast, measured from the picture itself: the sign against what it stands on, and the tile against nothing but its neighbours
  const paint = () => run(() => { const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, px = c => { g.fillStyle = '#000'; g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); }, lum = a => .2126 * lin(a[0]) + .7152 * lin(a[1]) + .0722 * lin(a[2]), con = (a, b) => { a = lum(a); b = lum(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
    const q = document.querySelector('.guide'), on = q.querySelector('[aria-current="page"]'), off = q.querySelector('.g:not([aria-current])'), css = (e, s) => getComputedStyle(e, s), lens = q.querySelector('.lens'), tile = css(lens, '::after'), tiles = tile.backgroundImage === 'none' ? [tile.backgroundColor] : tile.backgroundImage.match(/rgba?\([^)]+\)/g), rim = css(lens, '::before'), tone = px(css(q.querySelector('.g-tone')).color);
    g.fillStyle = css(q.querySelector('.g-tone')).color; g.fillRect(0, 0, 1, 1); g.fillStyle = css(off).color; g.fillRect(0, 0, 1, 1); const rest = [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
    return { sign: Math.min(...tiles.map(c => con(px(c), px(css(on).color)))), rest: con(rest, tone), tile: Math.max(con(px(tiles[0]), tone), rim.backgroundImage === 'none' ? con(px(rim.backgroundColor), tone) : 0), tone: tone.join() }; });
  for (const c of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: c }); const tones = []; let low = { sign: 99, rest: 99, tile: 99 }; await out();
    for (const [v, tab] of [['start', 'alle'], ...PLACES.map(id => ['start', id]), ['radar', 'yt'], ['radar', 'sc'], ['radar', 'alle']]) { await at(v, tab); const x = await paint(); if (v !== 'radar') tones.push(x.tone); for (const k in low) low[k] = Math.min(low[k], x[k]); }
    ok(`${c}: the sign one is at is readable on its tile (${low.sign.toFixed(1)}), so are the others (${low.rest.toFixed(1)}), the tile stands out (${low.tile.toFixed(1)})`, low.sign >= 4.5 && low.rest >= 4.5 && low.tile >= 3); ok('every place has a tone of its own', new Set(tones).size === 6);
  }
  await p.emulateMedia({ colorScheme: 'light' }); await at('start', 'v'); ok('a watched channel is none of the sections, all of them stay in reach', await T('.guide .g').count() === 8 && await T('.guide [aria-current="page"]').count() === 0);

  // keyboard
  await at('plan', 'yt'); await run(() => document.querySelector('.guide .g').focus()); await w(300); ok('a focus that comes by itself opens nothing', !await open()); await p.keyboard.press('Tab'); await w(900); ok('the Tab key does', await open() && (await look()).wide === 224); await t.shot('5-tasten'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await w(700); ok('and Enter opens the section', await run(() => here().v === 'analyse'));
  await run(() => document.activeElement.blur()); await w(700); ok('without it the guide shuts', (await look()).wide === 72);

  // what the engine does hangs on it
  await run(() => { S.jobs = [{ id: 'j', kind: 'x', title: 'Titel', state: 'running', at: 1, step: 'idee' }]; draw(); }); await onto(); await w(500); await T('.g-jobs').click(); await w(400); await out(); await w(600); const pop = await T('.er-pop').boundingBox(); ok('it stays open as long as the list beside it is', await open() && pop.x >= 216 && pop.x < 234); await t.shot('6-liste');
  await T('.guide .g').nth(2).click(); await w(500); ok('and can be used meanwhile', await run(() => here().v === 'plan') && await T('.er-pop').count() === 0); await out(); await w(600); ok('then it shuts', !await open());

  // the smallest window, the example
  await p.setViewportSize({ width: 820, height: 600 }); await run(() => { S.jobs = [{ id: 'j', kind: 'x', title: 'Titel', state: 'running', at: 1, step: 'idee' }]; draw(); }); await w(400); await t.shot('7-klein'); const inside = () => run(() => { const q = document.querySelector('.g-in'); return q.scrollHeight <= q.clientHeight && [...q.querySelectorAll('.g')].every(e => { const r = e.getBoundingClientRect(); return r.top >= 62 && r.bottom <= innerHeight; }); }); ok('everything is in reach in the smallest window', await inside() && (await look()).main.startsWith('72,62,748'));
  await at('plan', 'yt'); await T('.tab[data-id="tt"] .tab-hit').click(); await w(700); ok('another tab begins on Create', await run(() => S.tab === 'tt' && here().v === 'start')); await T('.tab[data-id="yt"] .tab-hit').click(); await w(700); ok('also the one that stood on the plan', await run(() => S.tab === 'yt' && here().v === 'start'));
  const lights = () => run(() => document.querySelector('.tab').getBoundingClientRect().x); const logo = () => run(() => { const r = document.querySelector('.g-logo canvas').getBoundingClientRect(); return [r.x, r.x + r.width / 2, r.y, r.bottom].map(Math.round); });
  let z = await logo(); ok('the Z stands at the very top, clear of the lights of the window: ' + z, z[0] >= 78 && z[2] >= -1 && z[3] <= 63); ok('the tabs begin right behind it', await lights() === 158);
  await run(() => document.documentElement.classList.add('full')); z = await logo(); ok('in full screen it stands in the corner, above the signs: ' + z, z[1] === 36 && z[2] <= 6); await t.shot('9-vollbild'); await run(() => document.documentElement.classList.remove('full'));
  await run(() => { S.jobs = []; setMode('demo'); }); await w(900); ok('the switch of the example is not in the narrow bar', +await T('.guide .mode').evaluate(e => getComputedStyle(e).opacity) === 0); await onto(); await w(900); await t.shot('8-beispiel'); await T('.guide .mode button').last().click(); await w(700); ok('unfolded it works', await run(() => S.mode === 'own') && await inside());

  // less movement
  await out(); await w(600); await p.emulateMedia({ reducedMotion: 'reduce' }); run1 = film(400); await onto(); l = await run1; ok('with less movement it is open or shut, nothing between', l.at(-1)[1] === 224 && new Set(l.map(f => f[1])).size === 2);
  await t.end();
})();
