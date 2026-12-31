// The workshop of an app in the real Mac app, with a made-up app of its own that really runs. Never a real project.
// Run: node test/werkstatt.e2e.js <electron binary> <folder for pictures>
const { _electron } = require('playwright'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const [bin, shots] = process.argv.slice(2);
const APP = 'environment/app-creation-central/projects/kiste-app/';
const DE = "export const DE: Record<string, string> = {\n  'Shelf': 'Regal', 'Boxes': 'Kisten', 'Back': 'Zurück', '{n} boxes': '{n} Kisten',\n};\n";
const CSS = ':root {\n  --ground: #f2f3f5; --ink: #0b0d0f; --blue: #19a0e3;\n}\n.dark {\n  --ground: #08090a; --ink: #f4f6f7;\n}\n';
const MD = '# Kiste App\n\nEine erfundene App für Kisten.\n\n| Verwendung | Hell | Dunkel |\n|---|---|---|\n| Hintergrund | `#f2f3f5` | `#08090a` |\n| Blau: wichtige Aktion | `#19a0e3` | `#19a0e3` |\n';
// A tiny app as Vite would build it: a table of German texts, two screens in a bar, a heading, a button with a label
const MAIN = `var tn={Shelf:\`Regal\`,Boxes:\`Kisten\`,Back:\`Zurück\`,"{n} boxes":\`{n} Kisten\`};
const KEY='kiste-v1';let st={};try{st=JSON.parse(localStorage.getItem(KEY)||'{}')}catch{}
const t=(k,v)=>{const s=st.lang==='de'?tn[k]??k:k;return v?s.replace(/\\{(\\w+)\\}/g,(_,x)=>String(v[x])):s};
document.documentElement.classList.toggle('dark',st.theme==='dark');
document.body.dataset.bridge=typeof window.zentrale;document.addEventListener('securitypolicyviolation',e=>{document.body.dataset.csp=(document.body.dataset.csp||'')+e.effectiveDirective+':'+e.blockedURI+' '});
let at='shelf';const root=document.getElementById('root'),el=(tag,o={},...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(o))k==='text'?e.textContent=v:k==='on'?e.addEventListener('click',v):e.setAttribute(k,v);e.append(...kids);return e};
function paint(){root.replaceChildren(el('main',{},el('button',{'aria-label':t('Back'),class:'back',on:()=>{}},'‹'),el('h1',{text:t(at==='shelf'?'Shelf':'Boxes')}),el('p',{text:t('{n} boxes',{n:3})}),el('a',{href:'https://example.com/',class:'out'},'Außen')),
el('nav',{},...[['shelf','Shelf'],['boxes','Boxes']].map(([k,l])=>el('button',{'aria-label':t(l),...(k===at&&{'aria-current':'page'}),on:()=>{at=k;paint()}},'•'))))}
paint();console.error('Testfehler aus der App');
fetch('https://example.com/').then(()=>{document.body.dataset.net='open'},()=>{document.body.dataset.net='closed'});
`;
const FILES = {
  'playbook.md': '# Playbook\n\nStand: 01.01.2020\n\n```\nCentral Station/\n└── environment/\n    ├── app-creation-central/\n    │   └── projects/\n    │       ├── kiste-app/\n    │       └── leer-app/\n    └── content-central/\n```\n',
  'environment/content-central/content-central.md': '# Content',
  [APP + 'kiste-app.md']: MD, [APP + 'code/src/de.ts']: DE, [APP + 'code/src/index.css']: CSS,
  [APP + 'code/src/store.ts']: "type S = { lang: 'en' | 'de'; theme: 'system' | 'light' | 'dark' };\nconst KEY = 'kiste-v1';\n",
  [APP + 'code/src/shelf.tsx']: "export const Shelf = () => <h1>{t('Shelf')}</h1>;\n",
  [APP + 'code/dist/index.html']: '<!DOCTYPE html>\n<html><head>\n<meta charset="utf-8">\n<link rel="stylesheet" href="./assets/main.css">\n<script type="module" crossorigin src="./assets/app.js"></script>\n</head><body><div id="root"></div></body></html>\n',
  [APP + 'code/dist/assets/app.js']: 'import(`./main.js`);',
  [APP + 'code/dist/assets/main.js']: MAIN,
  [APP + 'code/dist/assets/main.css']: ':root{--ground:#f2f3f5;--ink:#0b0d0f;--blue:#19a0e3}.dark{--ground:#08090a;--ink:#f4f6f7}body{margin:0;background:var(--ground);color:var(--ink);font:16px system-ui}main{padding:24px}h1{font-size:34px}nav{position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:8px}nav button{flex:1;height:54px;border:0;border-radius:14px;background:var(--blue);color:#fff}',
  'environment/app-creation-central/projects/leer-app/leer-app.md': '# Leer\n\nNoch nichts.\n',
};
(async () => {
  const errs = []; let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n); return !!v; };
  fs.mkdirSync(shots, { recursive: true });
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'werk-')), root = path.join(top, 'Central Station'), dir = path.join(top, 'Profil'); fs.mkdirSync(dir);
  for (const [n, text] of Object.entries(FILES)) { const p = path.join(root, n); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); }
  fs.mkdirSync(path.join(root, 'environment/app-creation-central/projects/leer-app/code'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'zentrale.json'), JSON.stringify({ channels: [], items: [], log: [], radar: [] }));
  const file = n => fs.readFileSync(path.join(root, APP, n), 'utf8');
  const app = await _electron.launch({ executablePath: bin, args: [path.join(__dirname, '..')], env: { ...process.env, ZENTRALE_TEST: JSON.stringify({ dir, api: 'http://127.0.0.1:1', aos: root }) } });
  const p = await app.firstWindow(); p.setDefaultTimeout(8000); await p.setViewportSize({ width: 1440, height: 900 });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Testfehler|example\.com|net::ERR|Content Security Policy/.test(m.text())) errs.push('console ' + m.text()); });
  await p.waitForFunction(() => typeof S !== 'undefined' && S.own?.state === 'ok');
  const w = (ms = 500) => p.waitForTimeout(ms), shot = n => p.screenshot({ path: `${shots}/werkstatt-${n}.png` });
  const frame = () => p.frameLocator('.wk-screen iframe'), F = () => p.frames().find(f => f.url().includes('.vorschau/'));
  // A locator in the child frame reports unscaled coordinates. Click the actual point on the device.
  const touch = async selector => {
    const box = await p.locator('.wk-screen iframe').boundingBox();
    const [x,y] = await frame().locator(selector).evaluate(el => {
      const r = el.getBoundingClientRect();
      return [(r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight];
    });
    await p.mouse.click(box.x + x * box.width, box.y + y * box.height);
  };
  const ready = () => p.waitForSelector('.wk-screen iframe.on');
  try { await p.evaluate(() => { localStorage.stationWalked = '1'; }); } catch { /* the tour is not part of this */ }

  // from Apps into the workshop
  await p.evaluate(() => toWorld('area', APPS_AREA)); await p.waitForSelector('.st-unit');
  await p.locator('.st-unit[data-id="kiste-app"]').getByRole('button', { name: 'Werkstatt öffnen' }).click();
  await ready(); await w(400);
  ok('the address names the app', await p.evaluate(() => location.hash === '#werkstatt/kiste-app'));
  ok('the app runs in the device and says so', /Texte und Farben aus dem Code/.test(await p.locator('.wk-state').innerText()));
  ok('German, as the source says', await frame().locator('h1').innerText() === 'Regal');
  ok('the preview has no door to the Mac', await F().evaluate(() => document.body.dataset.bridge) === 'undefined' && await F().evaluate(() => typeof window.zentrale) === 'undefined');
  await w(600);
  // not CORS but the policy of the preview stops it: the browser says so itself
  ok('the preview reaches nothing outside', await F().evaluate(() => document.body.dataset.net) === 'closed' && /connect-src:https:\/\/example\.com/.test(await F().evaluate(() => document.body.dataset.csp || '')));
  const blocked = await F().evaluate(async () => {
    const event = new Promise(resolve => document.addEventListener('securitypolicyviolation', e => resolve(e.effectiveDirective), { once: true }));
    const failed = await fetch('zentrale://bild/x.jpg').then(() => false, () => true);
    return failed && await Promise.race([event, new Promise(r => setTimeout(r, 800))]) === 'connect-src';
  });
  ok('nor the pictures of the station', blocked);
  ok('a link out of the app goes nowhere', await (async () => { await touch('a.out'); await w(400); return F()?.url().includes('kiste-app.vorschau'); })());
  ok('its two screens are listed', (await p.locator('.wk-screens button').allInnerTexts()).join() === 'Regal,Kisten');
  await shot('1-offen');

  // screens and choosing
  await p.locator('.wk-screens button', { hasText: 'Kisten' }).click(); await w(300);
  ok('a screen in the list opens in the device', await frame().locator('h1').innerText() === 'Kisten');
  await p.locator('.wk-screens button', { hasText: 'Regal' }).click(); await w(300);
  await p.keyboard.press('v'); await w(100);
  ok('V turns on choosing', await p.locator('.wk-tools [aria-pressed="true"]').first().innerText() === 'Auswählen');
  await touch('h1'); await w(500);
  ok('the click chooses, the app does not see it', await p.locator('.wk-head h2').innerText() === 'Regal' && await p.locator('#wk-text').inputValue() === 'Regal');
  ok('its layers are shown', (await p.locator('.wk-layer').count()) >= 2);
  ok('the code view shows the line', /src\/de\.ts · Zeile 2/.test(await p.locator('.wk-file').first().innerText()));
  await shot('2-gewaehlt');

  // changing a text: at once in the device, then in the file, then shown from the file
  const before = file('code/src/de.ts');
  await p.locator('#wk-text').fill('Mein Regal'); await w(200);
  ok('the device shows the words while typing', await frame().locator('h1').innerText() === 'Mein Regal');
  await p.locator('#wk-text').press('Meta+Enter'); await ready(); await w(900);
  ok('the change is in de.ts and only there', file('code/src/de.ts') === before.replace("'Regal'", "'Mein Regal'"));
  await F().evaluate(() => parent.postMessage({ werkstatt: 1, type: 'key', key: 'undo' }, 'zentrale://app'));
  await w(250); ok('the preview cannot request a write through undo', file('code/src/de.ts') === before.replace("'Regal'", "'Mein Regal'"));
  ok('after the reload the device shows the file', await frame().locator('h1').innerText() === 'Mein Regal');
  ok('and the same element is chosen again', await p.locator('.wk-head h2').innerText() === 'Mein Regal');
  await p.getByRole('tab', { name: 'Verlauf' }).click();
  ok('the history has it', /Regal.*Mein Regal/.test(await p.locator('.wk-history li').first().innerText()));
  await shot('3-geaendert');
  await p.locator('.wk-history li').first().getByRole('button', { name: 'Zurücknehmen' }).click(); await ready(); await w(900);
  ok('taken back to the very byte', file('code/src/de.ts') === before);
  ok('and the device shows the old text', await frame().locator('h1').innerText() === 'Regal');

  // a change from outside arrives by itself
  fs.writeFileSync(path.join(root, APP, 'code/src/de.ts'), before.replace("'Regal'", "'Von außen'"));
  let outside = false; for (let k = 0; k < 30 && !outside; k++) { await w(150); try { outside = await F()?.evaluate(() => document.querySelector('h1')?.textContent) === 'Von außen'; } catch { /* reloading */ } }
  ok('a change from outside reaches the device', outside);
  fs.writeFileSync(path.join(root, APP, 'code/src/de.ts'), before); await w(1200); await ready();

  // a gap the app fills cannot be lost
  await touch('p'); await w(500);
  await p.locator('#wk-text').fill('Kisten'); await w(100);
  ok('a text without its gap cannot be saved', await p.locator('.wk-right footer .pill').isDisabled() && /muss genau so bleiben/.test(await p.locator('.wk-slots').innerText()));
  await p.keyboard.press('Escape'); await w(100); await p.keyboard.press('Escape'); await w(200);
  ok('Esc lets go of the choice', await p.locator('.wk-head').count() === 0);

  // with the keyboard only
  await frame().locator('nav button').first().focus(); await w(100); await p.keyboard.press('Enter'); await w(500);
  ok('Return chooses what has the focus', /Knopf/.test(await p.locator('.wk-head small').innerText()) && await p.locator('.wk-head h2').innerText() === 'Regal');
  await p.keyboard.press('Escape'); await w(200);

  // a colour: CSS and description change, ⌘Z takes both back
  const css = file('code/src/index.css'), md = file('kiste-app.md');
  await p.locator('.wk-color', { hasText: 'Hintergrund' }).click();
  await p.locator('.wk-pick input[type="color"]').first().evaluate(i => { i.value = '#e8eef5'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); });
  await ready(); await w(900);
  ok('the colour is in the CSS', file('code/src/index.css') === css.replace('--ground: #f2f3f5', '--ground: #e8eef5'));
  ok('and in the table of the description', file('kiste-app.md') === md.replace('| `#f2f3f5` | `#08090a` |', '| `#e8eef5` | `#08090a` |'));
  ok('the device shows it', await F().evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(232, 238, 245)');
  await shot('4-farbe');
  await p.locator('.wk-bar h1').click(); await p.keyboard.press('Meta+z'); await ready(); await w(900);
  ok('⌘Z takes both back', file('code/src/index.css') === css && file('kiste-app.md') === md);

  // an order that knows where it points
  await p.keyboard.press('v'); await touch('h1'); await w(400);
  await p.getByRole('button', { name: 'Als Auftrag festhalten' }).click();
  ok('the order form shows the place', /Regal/.test(await p.locator('.st-where').innerText()));
  await p.locator('#st-order-name').fill('Überschrift größer'); await p.getByRole('button', { name: 'Auftrag speichern' }).click(); await w(700);
  const orders = fs.readdirSync(path.join(root, APP, 'orders'));
  ok('the order is saved with its place', orders.length === 1 && /## Stelle in der App\n[\s\S]*Überschrift „Regal“/.test(fs.readFileSync(path.join(root, APP, 'orders', orders[0]), 'utf8')));
  ok('and listed in the workshop', await p.locator('.wk-orders li').count() === 1);

  // errors of the app
  await p.getByRole('tab', { name: /Fehler/ }).click();
  ok('the app’s own errors are listed', /Testfehler aus der App/.test(await p.locator('.wk-errors').innerText()));

  // dark, small, calm
  await p.locator('.wk-tools').getByRole('button', { name: 'Dunkel' }).click(); await ready(); await w(600);
  ok('the app turns dark', await F().evaluate(() => document.documentElement.classList.contains('dark')));
  await p.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' }); await w(300); await shot('5-dunkel');
  await p.setViewportSize({ width: 820, height: 600 }); await w(500); await shot('6-schmal');
  ok('everything fits in the smallest window', await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), d = r('.wk-device'), st = r('.wk-stage'); return d.left >= st.left - 1 && d.right <= st.right + 1 && d.top >= st.top - 1 && d.bottom <= st.bottom + 1 && r('.wk-right').right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }));
  await p.setViewportSize({ width: 1440, height: 900 }); await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });

  // an app without code begins with its first order
  await p.evaluate(() => MENU.close()); await p.waitForSelector('.st-unit');
  ok('⌘W leads back to Apps', await p.evaluate(() => S.world.kind === 'area'));
  await p.locator('.st-unit[data-id="leer-app"]').getByRole('button', { name: 'Werkstatt öffnen' }).click(); await w(600);
  ok('an empty app says what to do', /Hier entsteht Leer/.test(await p.locator('.wk-empty h2').innerText()));
  await p.getByRole('button', { name: 'Ersten Bildschirm beschreiben' }).click();
  ok('and the first order is ready to write', await p.locator('#st-order-name').inputValue() === 'Erster Bildschirm');
  await shot('7-leer');
  await p.keyboard.press('Escape');

  await app.close(); fs.rmSync(top, { recursive: true, force: true });
  console.log(errs.length ? [...new Set(errs)].slice(0, 8).join('\n') : 'no page errors'); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad || errs.length ? 1 : 0);
})();
process.on('unhandledRejection', e => { console.log('STOP', String(e.message || e).split('\n').slice(0, 5).join(' | ')); process.exit(1); });
