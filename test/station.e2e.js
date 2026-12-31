// The Central Station in the real app, with a made-up folder of its own.
// Run: xvfb-run -a node test/station.e2e.js <electron binary> <folder for pictures>
const { _electron } = require('playwright'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), fake = require('./fake.js'), { item, channel } = require('./help.js');
const [bin, shots] = process.argv.slice(2);
const BOOK = '# Playbook\n\nStand: 01.01.2020\n\n```\nCentral Station/\n└── environment/\n    ├── app-creation-central/     Apps\n    │   └── projects/\n    │       └── alpha-app/\n    └── content-central/          Content\n```\n';
(async () => {
  const f = fake(), api = await f.listen(), errs = []; let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n); };
  const folder = () => {
    const root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'aos-')), 'Central Station'), put = (n, text) => { fs.mkdirSync(path.dirname(path.join(root, n)), { recursive: true }); fs.writeFileSync(path.join(root, n), text); };
    put('playbook.md', BOOK); put('environment/content-central/orders/2026-01-01-a.md', '# Auftrag: Erster Test\n\nStatus: 4 Umsetzen\n'); put('environment/app-creation-central/projects/alpha-app/alpha-app.md', '# alpha-app\n\nEine <b>erfundene</b> App. Sie zählt Dinge.\n'); put('environment/app-creation-central/projects/alpha-app/orders/2026-01-02-b.md', '# Auftrag: Zweiter Test\n\nStatus: Offene Frage\n');
    return root;
  };
  const data = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentrale-')), long = Array.from({ length: 40 }, (_, k) => 'Absatz ' + k + ' mit ein paar Worten, damit die Seite lang wird.').join('\n\n'); fs.writeFileSync(path.join(dir, 'zentrale.json'), JSON.stringify({ channels: [channel('yt', 'yt', 1)], items: [item('a', { script: long, secs: long.split('\n\n') })], log: [], radar: [] })); return dir; };
  const start = async aos => {
    const app = await _electron.launch({ executablePath: bin, args: ['--no-sandbox', path.join(__dirname, '..')], env: { ...process.env, ZENTRALE_TEST: JSON.stringify({ dir: data(), api, aos }) } }), p = await app.firstWindow(); p.setDefaultTimeout(8000); await p.setViewportSize({ width: 1360, height: 860 });
    p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1])); p.on('console', m => m.type() === 'error' && errs.push('console ' + m.text())); await p.waitForFunction(() => typeof S !== 'undefined' && S.own?.state === 'ok'); return [app, p];
  };
  const root = folder(); let [app, p] = await start(root);
  const w = (ms = 700) => p.waitForTimeout(ms), shot = n => p.screenshot({ path: `${shots}/${n}.png` }), T = s => p.locator(s).and(p.locator(':not(.gone, .gone *)'));
  const menu = label => app.evaluate(({ Menu }, l) => { const find = m => { for (const i of m.items) { if (i.label === l) return i; const s = i.submenu && find(i.submenu); if (s) return s; } }; find(Menu.getApplicationMenu()).click(); }, label);
  const at = () => p.evaluate(() => ({ world: S.world.kind, id: S.world.id, hash: location.hash, tab: S.tab, v: here().v, step: here().step, top: document.getElementById('main').scrollTop, sheet: S.sheet?.type || null }));
  const home = async () => { await p.locator('.g-logo').click(); await w(); };
  const content = async () => { await T('.st-content').click(); await w(); };

  // the first thing seen is the home page, also while the entries are still on their way
  await app.evaluate(({ ipcMain }) => {
    const real = ipcMain._invokeHandlers.get('load'), gate = new Promise(resolve => { globalThis.releaseEntries = resolve; });
    ipcMain._invokeHandlers.set('load', async (...a) => { await gate; return real(...a); });
  });
  await p.addInitScript(() => { window.SEEN = []; new MutationObserver(() => { if (document.querySelector('.guide, .tabs')) SEEN.push('content'); }).observe(document, { childList: true, subtree: true }); });
  await p.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      constructor(...args) { super(...args); window.benchAudio = this; }
    };
  });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.isVisible()).loadURL('zentrale://app/?station')); await p.waitForSelector('.st-home'); await w(300);
  ok('home page before the entries are there', await p.evaluate(() => S.own.state === 'load' && !!document.querySelector('.st-content')));
  await app.evaluate(() => globalThis.releaseEntries()); await p.waitForFunction(() => S.own.state === 'ok'); await w();
  ok('Content never showed first', await p.evaluate(() => SEEN.length === 0)); ok('the address says home', (await at()).hash === '#station'); await shot('1-home');
  const device = async (x, y) => {
    const b = await p.locator('.st-machine').boundingBox();
    await p.mouse.move(b.x + x * b.width / 1672, b.y + y * b.height / 941);
  };
  const scene = () => p.waitForSelector('.st-bench[data-ready]');
  const overview = async () => { await p.getByRole('button', { name: 'Alle Bereiche' }).click(); await p.waitForSelector('.st-tiles'); };
  const bench = async () => { await p.getByRole('button', { name: 'Werkbank', exact: true }).click(); await scene(); };
  await scene();
  const tour = name => p.locator('.st-tour').getByRole('button', { name, exact: true });
  ok('first visit introduces the film device', await T('.st-tour h2').innerText() === 'Content');
  const live = await p.locator('.st-tour [aria-live]').elementHandle();
  await tour('Weiter').press('Enter'); ok('the second step shows Apps', await T('.st-tour h2').innerText() === 'Apps');
  ok('the same live region announces the new step', await live.evaluate(el => el.isConnected && el.textContent.includes('Apps')));
  await tour('Zurück').click(); await tour('Überspringen').click(); await T('.st-replay').waitFor();
  await p.setViewportSize({ width: 760, height: 600 }); await p.emulateMedia({ reducedMotion: 'reduce' });
  await T('.st-replay').press('Enter'); await tour('Weiter').press('Enter'); await w(250); await shot('1-rundgang');
  ok('tour and devices fit together', await p.evaluate(() => {
    const bench = document.querySelector('.st-bench').getBoundingClientRect(), tour = document.querySelector('.st-tour').getBoundingClientRect();
    return bench.bottom <= tour.top + 1 && tour.bottom <= innerHeight && tour.right <= innerWidth;
  }));
  await tour('Weiter').press('Enter'); await tour('Loslegen').press('Enter'); await w(100);
  ok('tour returns keyboard focus', await p.evaluate(() => document.activeElement.matches('.st-replay') && localStorage.stationWalked === '1'));
  await p.setViewportSize({ width: 1360, height: 860 });
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await device(830, 778); await w(340);
  ok('the bench prepares sound in silence', await p.evaluate(() => window.benchAudio?.state === 'suspended'));
  const surface = () => p.locator('.st-machine').evaluate(c => {
    const q = c.getContext('2d');
    return [q.getImageData(790, 746, 1, 1).data[0], q.getImageData(703, 746, 1, 1).data[0]];
  });
  const up = await surface(); await shot('1-ready'); await p.mouse.down(); await w(350); const down = await surface(); await shot('1-pressed');
  ok('the first press starts audio', await p.evaluate(() => window.benchAudio?.state === 'running'));
  ok('holding the key moves the cap, not the plate or the route', up[0] > down[0] + 45 && Math.abs(up[1]-down[1]) < 22 && !(await at()).sheet);
  await device(1490, 856); await p.mouse.up(); await w(620);
  ok('dragging away cancels creation', !(await at()).sheet);
  await device(835, 783); await p.mouse.down(); await p.mouse.up(); await p.waitForSelector('#st-name'); await shot('1-key');
  ok('the bench key opens the real sheet', (await at()).sheet === 'new'); await p.keyboard.press('Escape'); await w(500);
  await device(656, 514); await p.mouse.down(); await p.mouse.up(); await w(330); await p.keyboard.press('Escape'); await w(1230);
  ok('escape interrupts a camera move', (await at()).world === 'home');
  await device(250, 350); await p.mouse.down(); await p.mouse.up(); await p.waitForSelector('.guide'); await w();
  ok('reel opens Content', (await at()).world === 'content'); await home(); await scene();
  ok('no repeated tour', !await T('.st-tour').count());
  await device(1330, 440); await p.mouse.down(); await p.mouse.up(); await p.waitForSelector('.st-unit'); await w();
  ok('screen opens Apps', (await at()).id === 'app-creation-central'); await home(); await scene();
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.locator('.st-key.st-apps').focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.st-unit', { timeout: 950 });
  ok('keyboard and reduced motion skip the flight', (await at()).id === 'app-creation-central'); await home(); await scene();
  await p.emulateMedia({ reducedMotion: null });
  await overview();
  const names = await p.locator('.st-tile h2').allInnerTexts(); ok('Content and Apps, new program in toolbar', names.join() === 'Content,Apps' && await p.locator('.st-tools .st-new').innerText() === 'Neues Programm');
  ok('apps and open orders on the tiles', /Alpha/.test(await p.locator('.st-tile').nth(1).innerText()) && await p.locator('.st-content .st-count').innerText() === '1');
  ok('counts work and ideas from Content', /1 in Arbeit/.test(await p.locator('.st-content').innerText()) && /0 Ideen/.test(await p.locator('.st-content').innerText()));
  await p.getByRole('button', { name: 'Listenansicht' }).click();
  ok('list view', await p.locator('.st-rows .st-area').count() === 2);
  await p.locator('.st-search').click(); await p.waitForSelector('#find');
  ok('search button opens Content search', (await at()).world === 'content' && (await at()).sheet === 'search');
  await p.keyboard.press('Escape'); await w(300); await home();
  ok('list persists across navigation', await p.getByRole('button', { name: 'Listenansicht' }).getAttribute('aria-pressed') === 'true');
  await p.getByRole('button', { name: 'Kachelansicht' }).click();

  // into Content and out again: tab, view, open video and place on the page stay
  await content(); ok('Content begins on its start', (await at()).hash === '#alle-start');
  await p.evaluate(() => openVideo('a', 'skript')); await w(1200); await p.evaluate(() => { document.getElementById('main').scrollTop = 300; }); await w(200);
  const was = await at(); ok('a video is open and scrolled ' + was.top, was.v === 'video' && was.top > 100);
  await home(); ok('the Z leads home', (await at()).hash === '#station' && await p.locator('.tabs').count() === 0 && await p.locator('.strip-name').innerText() === 'Central Station'); ok('Claude is not there', await p.locator('#agent').isHidden());
  ok('Content shows the video that will reopen', (await p.locator('.st-content').innerText()).includes('Your Life as a Pawn'));
  await content(); let now = await at(); ok('and back where one was: ' + JSON.stringify(now), now.hash === was.hash && now.step === 'skript' && Math.abs(now.top - was.top) < 3);
  await p.evaluate(() => history.back()); await w(); ok('back leads home', (await at()).world === 'home'); await p.evaluate(() => history.forward()); await w(); now = await at(); ok('forward into the video again ' + now.top, now.world === 'content' && now.v === 'video' && Math.abs(now.top - was.top) < 3);
  await p.evaluate(() => history.back()); await w(); ok('back again', (await at()).world === 'home');

  // commands and keys from the home page
  await menu('Neues Video oder neue Idee'); await w(); now = await at(); ok('⌘N leads to Content and creates there', now.world === 'content' && now.sheet === 'create'); await p.keyboard.press('Escape'); await w(300); await home();
  await p.keyboard.press('n'); await p.keyboard.press('/'); await p.keyboard.press('2'); await w(400); now = await at(); ok('single letters do nothing here', now.world === 'home' && !now.sheet);
  await p.evaluate(() => Agent.flip(false)); await w(); await p.keyboard.press('Meta+j'); await w(1000); ok('⌘J leads to Content and opens Claude', (await at()).world === 'content' && await p.locator('#agent').isVisible()); await home();
  await menu('Claude ein- oder ausblenden'); await w(); ok('and opens, not closes, when it was open', (await at()).world === 'content' && await p.locator('#agent').isVisible()); await home();
  await menu('Suchen'); await w(); now = await at(); ok('⌘K too', now.world === 'content' && now.sheet === 'search'); await p.keyboard.press('Escape'); await w(300); await home();
  await menu('Plan'); await w(); ok('a section of the menu', (await at()).hash === '#alle-plan'); await home();

  // an app: its orders, its folder, a new one
  await T('.st-tile').filter({ hasText: 'Apps' }).click(); await w(); ok('the area of the apps', (await at()).hash === '#station/app-creation-central' && /Zweiter Test/.test(await p.locator('.st-unit').innerText()) && /Offene Frage/.test(await p.locator('.st-unit').innerText()));
  ok('text from files stays text', /<b>erfundene<\/b>/.test(await p.locator('.st-says').innerText()) && await p.locator('.st-unit b').count() === 0); await shot('2-apps');
  await T('.st-unit').getByRole('button', { name: 'Im Finder zeigen' }).click(); await w(300); ok('shows the folder', (await app.evaluate(() => globalThis.SHOWN)).endsWith('alpha-app'));
  await T('.st-new').click(); await w(); await p.locator('#st-name').fill('Alpha App'); await T('.st-sheet .pill').click(); await w(); ok('a taken name is said', /gibt es schon/.test(await p.locator('.st-error').innerText()));
  await menu('Tab schließen'); await w(); now = await at(); ok('⌘W closes the sheet first', now.world === 'area' && !now.sheet);
  await T('.st-new').click(); await w(); await p.locator('#st-name').fill('Zähler'); await p.locator('#st-purpose').fill('Zählt Schritte.'); await T('.st-sheet .pill').dblclick(); await p.waitForSelector('.st-unit[data-id=zaehler]'); await w();
  ok('a new app as folder, tile and line, once', fs.existsSync(path.join(root, 'environment/app-creation-central/projects/zaehler/orders')) && await p.locator('.st-unit').count() === 2 && fs.readFileSync(path.join(root, 'playbook.md'), 'utf8').split('zaehler/').length === 2);
  ok('its tile is in front', await p.evaluate(() => document.activeElement?.dataset.id === 'zaehler' && !S.sheet)); await shot('3-neue-app');
  await T('.st-unit[data-id=zaehler]').getByRole('button', { name: 'Neuer Auftrag' }).click(); await T('#st-order-name').fill('Tagesziel'); await p.keyboard.press('Enter');
  await T('.st-unit[data-id=zaehler] .st-orders button').click(); await T('.st-brief').waitFor();
  ok('an app has its own saved order', (await T('.st-brief').innerText()).includes('Tagesziel'));
  await p.keyboard.press('Escape'); await w();
  await menu('Tab schließen'); await w(); ok('⌘W leads from an area home', (await at()).world === 'home'); ok('and closes no tab of Content', await p.evaluate(() => openTabs().length === 1));

  // a new program
  await T('.st-new').click(); await w(); await shot('4-neu'); await p.locator('#st-name').fill('Werkstatt'); await p.keyboard.press('Enter'); await p.waitForFunction(() => S.world.id === 'werkstatt'); await w();
  ok('opens its area and says it is empty', /noch leer/.test(await p.locator('.st-unit').innerText()) && await p.locator('.strip-name').innerText() === 'Werkstatt'); await shot('5-werkstatt');
  await p.getByRole('button', { name: 'Neuer Auftrag' }).press('Enter');
  await T('#st-order-name').fill('Bilder sammeln'); await T('#st-goal').fill('Nach Farben sortieren.\n<b>Text</b>');
  await T('.st-sheet .pill').dblclick(); await T('.st-brief').waitFor(); await w(); await shot('5-auftrag');
  const dir = path.join(root, 'environment/werkstatt/orders'), files = fs.readdirSync(dir);
  ok('one file and a readable brief, no markup', files.length === 1 && (await T('.st-brief').innerText()).includes('<b>Text</b>') && !await T('.st-brief b').count());
  const file = path.join(dir, files[0]); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('1 Planen', 'Offene Frage') + '\n## Frage\nWelche Farben?');
  await p.evaluate(() => dispatchEvent(new Event('focus'))); await p.getByText('Welche Farben?').waitFor();
  ok('an external update refreshes both panes', await T('.st-orders .asks').count() === 1);
  await p.setViewportSize({ width: 760, height: 600 }); await p.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' }); await w(); await shot('5-auftrag-dunkel');
  ok('the desk fits at 760', await p.locator('#main').evaluate(el => el.scrollWidth <= el.clientWidth));
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Offene Frage', 'Fertig'));
  await p.evaluate(() => dispatchEvent(new Event('focus'))); await T('.st-orders .done').waitFor();
  ok('completed work leaves the pending count', await p.evaluate(() => areaOf('werkstatt').open === 0));
  await p.setViewportSize({ width: 1360, height: 860 }); await p.emulateMedia({ colorScheme: null, reducedMotion: null });
  await home(); ok('and has its tile', (await p.locator('.st-tile h2').allInnerTexts()).includes('Werkstatt'));
  // changes from outside are there on coming back to the window
  fs.writeFileSync(path.join(root, 'environment/werkstatt/orders/2026-02-01-c.md'), '# Auftrag: Von außen\n\nStatus: 1 Planen\n'); await p.evaluate(() => dispatchEvent(new Event('focus'))); await w();
  ok('read anew', await T('.st-tile').filter({ hasText: 'Werkstatt' }).locator('.st-count').innerText() === '1');
  await p.evaluate(() => { location.hash = '#station/gibt-es-nicht'; });
  await p.waitForFunction(() => location.hash === '#station' && document.querySelector('.st-home'));
  ok('an unknown address leads home', (await at()).world === 'home' && await p.locator('.st-home').count() === 1);
  await p.setViewportSize({ width: 820, height: 600 }); await w(); await shot('6-schmal'); ok('no sideways scroll', await p.evaluate(() => { const m = document.getElementById('main'); return m.scrollWidth <= m.clientWidth; }));
  await p.evaluate(() => { const a = areaOf('werkstatt'); a.name = 'W'.repeat(80); a.says = 'W'.repeat(2000); areaOf(APPS_AREA).projects[0].name = a.name; draw(); });
  const fits = () => p.evaluate(() => [...document.querySelectorAll('#main, .st-area')].every(el => el.scrollWidth <= el.clientWidth));
  ok('long names and purposes fit on cards', await fits());
  await p.getByRole('button', { name: 'Listenansicht' }).click();
  ok('long names and purposes fit in the list', await fits());
  await bench(); await shot('6-schmal-werkbank');
  ok('entire bench fits the smaller window', await p.locator('.st-machine').evaluate(c => c.getBoundingClientRect().bottom <= innerHeight+1));
  await app.close();

  // without the folder the app starts all the same and Content works
  [app, p] = await start(path.join(os.tmpdir(), 'gibt-es-nicht-' + process.pid)); await w(); await shot('7-ohne-ordner');
  ok('says so, offers to choose', /nicht gefunden/.test(await p.locator('.st-lost').innerText()) && await p.locator('.st-tile').count() === 1); await content(); ok('Content is reachable', (await at()).world === 'content' && await p.locator('.guide').count() === 1);
  await app.close(); f.server.close(); console.log(errs.length ? [...new Set(errs)].slice(0, 8).join('\n') : 'no page errors'); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad || errs.length ? 1 : 0);
})();
process.on('unhandledRejection', e => { console.log('STOP', String(e.message || e).split('\n').slice(0, 5).join(' | ')); process.exit(1); });
