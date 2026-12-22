// The radar in the real app, with a stand-in for YouTube. Run: xvfb-run node test/radar.e2e.js <electron binary> <folder for pictures> [phone]
// With "phone" as well: what the Mac has found also stands on the iPhone. CHROMIUM=<binary> when Playwright brings none.
const { _electron, chromium } = require('playwright'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), { execFileSync } = require('node:child_process'), fake = require('./fake.js');
const [bin, shots, more] = process.argv.slice(2), errs = [], PICS = path.join(__dirname, '../app/img');
(async () => {
  const f = fake(), api = await f.listen(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentrale-')); let app, p;
  const ok = (n, v) => { console.log((v ? 'ok   ' : 'FAIL ') + n); if (!v) process.exitCode = 1; }, w = ms => new Promise(r => setTimeout(r, ms)), read = () => JSON.parse(fs.readFileSync(path.join(dir, 'zentrale.json'), 'utf8'));
  const until = async (n, g, ms = 9000) => { const t = Date.now(); let v; while (!(v = await Promise.resolve().then(g).catch(() => false)) && Date.now() - t < ms) await w(120); ok(n, v); };
  // Pictures of videos and channels come from the folder of the example
  const pics = fs.readdirSync(PICS).filter(x => /^[a-z]+\.jpg$/.test(x)), route = c => c.route(/ytimg\.com|ggpht\.com|googleusercontent\.com/, r => r.fulfill({ path: path.join(PICS, pics[[...r.request().url()].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) % pics.length]) }));
  const start = async () => { app = await _electron.launch({ executablePath: bin, args: ['--no-sandbox', path.join(__dirname, '..')], env: { ...process.env, ZENTRALE_TEST: JSON.stringify({ dir, api, radar: true }) } }); await route(app.context()); p = await app.firstWindow(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1])); await p.waitForTimeout(900); await p.setViewportSize({ width: 1360, height: 880 }); };
  const T = s => p.locator(s), shot = n => p.screenshot({ path: `${shots}/${n}.png` }), radar = async () => { await p.evaluate(() => go({ v: 'radar' }, 'alle')); await w(500); }, scan = () => p.evaluate(() => S.yt.radar), text = s => T(s).innerText();
  const undo = () => T('.toast button').last().click();

  // Not connected: says what is missing, a channel can be entered all the same
  await start(); await radar(); await shot('r1-ohne-youtube'); ok('says what it needs', (await text('.radar h1')).includes('YouTube')); ok('nothing to search with', await T('.status').count() === 0 && await T('.dot').count() === 0);
  await T('#radar-add').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ'); await p.keyboard.press('Enter'); ok('a link to a video is explained', (await text('.wrong')).includes('Link zu einem Video') && await p.evaluate(() => !D().channels.some(c => !c.own)));
  await T('#radar-add').fill('https://www.tiktok.com/@thinker?lang=de'); await p.keyboard.press('Enter'); await w(300); const tt = () => p.evaluate(() => D().channels.find(c => c.p === 'tt' && !c.own)); ok('a TikTok channel enters without a tab', (await tt())?.handle === '@thinker' && (await tt()).open === false && await T('.tab').filter({ hasText: 'thinker' }).count() === 0); ok('and says what TikTok does not give', (await text('.listed')).includes('TikTok verrät nichts'));
  await T('.drop-x').click(); await w(200); ok('removed', await T('.listed').count() === 0); await undo(); await w(200); ok('and back again', await T('.listed').count() === 1); await T('.drop-x').click(); await w(200);

  // The first search, nobody watched yet
  f.mode.slow = 250; await p.evaluate(async () => { await zentrale.client('{"installed":{"client_id":"id","client_secret":"x"}}'); await zentrale.signIn(); });
  await until('searches by itself after signing in', async () => (await scan())?.busy && await T('.scope.busy').count() === 1); await shot('r2-erste-suche'); ok('the page says so', (await text('.radar h1')).includes('erste Suche'));
  await until('three ideas without watching anybody', async () => await T('.out.top').count() === 3, 20000); await until('then it is still', async () => await T('.scope.busy').count() === 0); f.mode.slow = 0; await w(900); await shot('r3-drei-ideen');
  const seen = await p.evaluate(() => [...document.querySelectorAll('.out.top')].map(e => ({ n: +e.querySelector('.score b').textContent, who: e.querySelector('.who b').textContent, why: e.querySelectorAll('.why li').length }))); ok('strongest first, with reasons ' + seen.map(x => x.n), seen.every((x, k) => x.n > 0 && x.n <= 100 && x.why >= 3 && (!k || x.n <= seen[k - 1].n)) && Math.max(...seen.map(x => seen.filter(y => y.who === x.who).length)) <= 2);
  ok('one dot for each video, and it leads there', await (async () => { const n = await T('.dot').count(); if (n < 4) return false; await T('.dot').first().click(); await w(300); return p.evaluate(() => document.activeElement.classList.contains('out')); })());
  const searches = f.log.filter(x => x.includes('/search')).length; ok(`frugal: ${searches} searches`, searches > 2 && searches <= 10); ok('nobody unfit among them', !(await scan()).found.some(c => /Giant|Pasta|Fragen|Quiet|Fast/.test(c.name)));

  // His own channels
  const add = async h => { await T('#radar-add').fill(h); await p.keyboard.press('Enter'); }, line = n => T('.listed').filter({ hasText: n });
  await add('youtube.com/@veritasium'); await until('a channel fills itself', async () => /üblich .*Aufrufe/.test(await line('Veritasium').innerText())); ok('without a tab', await T('.tab').filter({ hasText: 'Veritasium' }).count() === 0);
  await add('@veritasium'); ok('the same one twice is explained', (await text('.wrong')).includes('steht schon hier')); await add('@gibtsnicht'); await until('an unknown name is explained', async () => (await line('gibtsnicht').innerText()).includes('findet diesen Namen nicht')); await T('.wrong').count(); await shot('r4-kanaele');
  await T('.list li').filter({ hasText: 'gibtsnicht' }).locator('.drop-x').click(); await w(200); await line('Veritasium').click(); await w(600); ok('a click opens it as a tab', await T('.tab').filter({ hasText: 'Veritasium' }).count() === 1 && await T('.one .out').count() > 3); await shot('r5-kanal'); await radar();

  // More, one at a time
  const n0 = await T('.reads > .tops .out, .reads > .outs .out').count(); await T('.reads > .load').click(); await w(300); const n1 = await T('.reads > .tops .out, .reads > .outs .out').count(); ok(`more on demand ${n0} to ${n1}`, n0 === 3 && n1 > 3 && n1 <= 7); await shot('r6-mehr');

  // Remember one as an idea
  const title = await T('.out.top h3').first().innerText(), source = seen[0].who; await T('.out.top .pill').first().click(); await w(300); await p.keyboard.type('Mein Dreh'); await p.keyboard.press('Enter'); await w(500); await radar();
  await until('idea keeps its source', () => { const d = read(), i = d.items.find(i => i.title === 'Mein Dreh'); return i?.from && d.radar.some(r => r.id === i.from && r.title === title && r.who); });

  // Suggestions
  const fresh = () => p.evaluate(() => [...document.querySelectorAll('.fresh-ch h3')].map(e => e.textContent)), card = n => T('.fresh-ch').filter({ hasText: n }); const [a, b] = (await fresh()).filter(n => n !== source); ok('new channels with reasons ' + (await fresh()).join(', '), !!b && (await card(a).locator('ul li').count()) >= 1);
  await card(a).getByRole('button', { name: 'Beobachten' }).click(); await w(300); ok('watched now', !(await fresh()).includes(a) && await line(a).count() === 1); await until('with its own videos', () => p.evaluate(n => { const c = D().channels.find(c => c.name === n); return D().radar.filter(r => r.ch === c.id).length > 5 && c.usual > 0; }, a));
  await card(b).getByRole('button', { name: 'Nicht für mich' }).click(); await w(300); ok('gone', !(await fresh()).includes(b)); await undo(); await w(300); ok('undone', (await fresh()).includes(b)); await card(b).getByRole('button', { name: 'Nicht für mich' }).click(); await w(300);
  const id = await p.evaluate(n => D().log.find(l => l.radar === 'no' && l.name === n)?.id.slice(2), b); ok('its videos are gone too', !!id && !(await p.evaluate(n => [...document.querySelectorAll('.who b')].some(e => e.textContent === n), b)));

  // Searching on, then the day's quota is gone
  await T('.status .pill').click(); await until('searches on', async () => f.log.filter(x => x.includes('/search')).length > searches && !(await scan()).busy); ok('the refused one stays away', !(await scan()).found.some(c => c.id === id) && !(await fresh()).includes(b)); ok('the watched one too', !(await fresh()).includes(a));
  f.mode.search = 'quota'; await T('.status .pill').click(); await until('used up for today, and no button', async () => (await text('.status')).includes('genug gesucht') && await T('.status .pill').count() === 0); ok('what is there stays', await T('.out.top').count() === 3); await shot('r7-kontingent'); f.mode.search = null;

  // After a restart
  await app.close(); await start(); await radar(); await w(600); ok('all still there after a restart', await T('.out.top').count() === 3 && !(await fresh()).includes(b) && !(await fresh()).includes(a) && await line(a).count() === 1); ok('the idea no longer stands among the suggestions, its dot is hollow', !(await p.evaluate(t => [...document.querySelectorAll('.reads > .tops h3')].some(e => e.textContent === t), title)) && await T('.dot.done').count() === 1);
  await T('.dot.done').click(); await w(600); ok('and leads to the idea', await p.evaluate(() => here().v === 'video')); await radar(); ok('no sideways scroll, and the window itself stands still', await p.evaluate(() => { const m = document.getElementById('main'), h = document.documentElement; return m.scrollWidth <= m.clientWidth && h.scrollHeight <= innerHeight && !h.scrollTop; }));
  await p.setViewportSize({ width: 820, height: 600 }); await w(400); await shot('r8-schmal'); ok('nor in the smallest window', await p.evaluate(() => { const m = document.getElementById('main'); return m.scrollWidth <= m.clientWidth; }));

  if (more === 'phone') {
    const docs = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-')), TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp' }; execFileSync('node', [path.join(__dirname, '../build/phone.mjs')], { env: { ...process.env, PHONE_OUT: docs } });
    const web = http.createServer((q, r) => { const x = path.join(docs, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!fs.existsSync(x)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[x.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(x)); }); await new Promise(r => web.listen(0, '127.0.0.1', r));
    await p.evaluate(() => zentrale.phone('connect', 'github_pat_11AAAAAAA0123456789abcdef')); await until('the Mac fills the storage', () => f.hub.files.has('zahlen.bin')); const code = await p.evaluate(() => zentrale.phone('code'));
    const b2 = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), c = await b2.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'de-DE' }); await route(c);
    await c.route('https://api.github.com/**', async r => { const q = r.request(), x = await fetch(api + '/' + encodeURIComponent(q.url()), { method: q.method(), headers: q.headers(), body: q.postData() || undefined }); await r.fulfill({ status: x.status, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'ETag', ...(x.headers.get('etag') && { etag: x.headers.get('etag') }) }, body: Buffer.from(await x.arrayBuffer()) }); });
    const ph = await c.newPage(); ph.setDefaultTimeout(5000); ph.on('pageerror', e => errs.push('iphone ' + e.message)); await ph.goto(`http://127.0.0.1:${web.address().port}/`); await ph.waitForTimeout(700); while (await ph.locator('.gate .quiet').count()) { await ph.locator('.gate .quiet').first().click(); await ph.waitForTimeout(250); if (await ph.locator('#code').count()) break; } await ph.locator('#code').fill(code); await ph.locator('.gate form .pill').click();
    const P = '.pane[data-v=radar] '; await until('paired', async () => await ph.locator('.dock').count() === 1); await ph.evaluate(() => go({ v: 'radar' }, 'alle')); await until('the iPhone shows the three ideas', async () => await ph.locator(P + '.out.top').count() === 3); await ph.waitForTimeout(900); await ph.screenshot({ path: `${shots}/r9-iphone.png` });
    ok('without a search button', await ph.locator(P + '.status .pill').count() === 0 && (await ph.locator(P + '.status').innerText()).length > 10); ok('no sideways scroll there', await ph.evaluate(s => { const e = document.querySelector(s.trim()); return e.scrollWidth <= e.clientWidth && document.documentElement.scrollWidth <= innerWidth; }, P));
    ok('the refused one is away there too', !(await ph.locator(P + '.fresh-ch h3').allInnerTexts()).includes(b)); const next = (await ph.locator(P + '.fresh-ch h3').allInnerTexts())[0];
    if (next) { await ph.locator(P + '.fresh-ch').first().getByRole('button', { name: 'Nicht für mich' }).click(); await until('refused on the iPhone, gone on the Mac', async () => { await ph.evaluate(() => zentrale.sync()); await p.evaluate(() => zentrale.phone('run')); return p.evaluate(n => D().log.some(l => l.radar === 'no' && l.name === n) && ![...document.querySelectorAll('.fresh-ch h3')].some(e => e.textContent === n), next); }); }
    await b2.close(); web.close();
  }
  await app.close(); console.log(errs.length ? 'FAIL page errors\n' + [...new Set(errs)].slice(0, 8).join('\n') : 'no page errors'); process.exit(errs.length ? 1 : process.exitCode || 0);
})().catch(e => { console.log([...new Set(errs)].slice(0, 6).join('\n')); console.log('STOP', e.message.split('\n').slice(0, 5).join(' | '), (e.stack.match(/radar\.e2e\.js:\d+:\d+/) || [''])[0]); process.exit(1); });
