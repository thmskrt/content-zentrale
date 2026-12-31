// Builds docs/, the app for the iPhone, from app/ and phone/. GitHub Pages serves it. publish.mjs calls this: node build/phone.mjs
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
const dir = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.env.PHONE_OUT || path.join(dir, 'docs')), at = (...p) => path.join(dir, ...p), files = {};
const put = (name, b) => { files[name] = b; fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true }); fs.writeFileSync(path.join(out, name), b); };
fs.rmSync(out, { recursive: true, force: true });
let page = fs.readFileSync(at('app/index.html'), 'utf8'); const swap = (a, b) => { if (!page.includes(a)) throw new Error('index.html: ' + a); page = page.replace(a, b); };
swap(/content="default-src[^"]*"/.exec(page)[0], `content="default-src 'self'; img-src 'self' data: blob: https://*.ytimg.com https://yt3.ggpht.com https://yt3.googleusercontent.com; connect-src 'self' https://api.github.com; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'"`);
swap('<link rel="stylesheet" href="css/fonts.css">\n', '');
swap('<html lang="de">', '<html lang="de" class="phone">');
swap('<link rel="stylesheet" href="css/radar.css">', `<link rel="stylesheet" href="css/radar.css">
<link rel="stylesheet" href="css/phone.css">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="img/icon-180.png">
<link rel="icon" href="img/icon-192.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Zentrale">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#000000">
<meta name="format-detection" content="telephone=no">
<meta name="robots" content="noindex">`);
page = page.replace(/<script src="js\/draw\/[^"]+"><\/script>\n/g, ''); // pictures and scenes are put together on the Mac
swap('<script src="js/vendor/qrcode.js"></script>\n', ''); swap('<script src="js/sync.js"></script>', '<script src="js/sync.js"></script>\n<script src="js/bridge.js"></script>'); swap('<script src="js/iphone.js"></script>', '<script src="js/iphone.js"></script>\n<script src="js/start.js"></script>');
for (const n of ['bubbly', 'ball', 'station', 'werkstatt']) { swap(`<link rel="stylesheet" href="css/${n}.css">\n`, ''); swap(`<script src="js/${n}.js"></script>\n`, ''); } // it moves by itself already, with the finger. The Central Station lies on the Mac
swap('<script src="js/app.js"></script>', '<script src="js/shell.js"></script>\n<script src="js/app.js"></script>');
for (const f of fs.readdirSync(at('app/img/z'))) put('img/z/' + f, fs.readFileSync(at('app/img/z', f)));
put('index.html', page); for (const f of fs.readdirSync(at('app/css'))) if (!['fonts.css', 'bubbly.css', 'ball.css', 'station.css', 'werkstatt.css'].includes(f)) put('css/' + f, fs.readFileSync(at('app/css', f))); put('css/phone.css', fs.readFileSync(at('phone/phone.css'))); for (const f of ['logo.svg', 'grain.png']) put('img/' + f, fs.readFileSync(at('app/img', f)));
for (const m of page.matchAll(/<script src="(js\/[^"]+)"/g)) put(m[1], fs.readFileSync(fs.existsSync(at('app', m[1])) ? at('app', m[1]) : at('phone', path.basename(m[1])))); put('js/jsqr.js', fs.readFileSync(at('phone/jsqr.js')));
for (const s of [180, 192, 512]) put(`img/icon-${s}.png`, fs.readFileSync(at(`phone/icon-${s}.png`)));
put('manifest.webmanifest', JSON.stringify({ name: 'Content-Zentrale', short_name: 'Zentrale', lang: 'de', start_url: './', scope: './', display: 'standalone', background_color: '#000000', theme_color: '#000000', icons: [192, 512].map(s => ({ src: `img/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }, null, 2));
const h = crypto.createHash('sha256'); for (const k of Object.keys(files).sort()) h.update(k).update(files[k]); const list = ['./', ...Object.keys(files).filter(f => f !== 'index.html')], sw = fs.readFileSync(at('phone/sw.js'), 'utf8'); h.update(sw);
put('sw.js', sw.replace('__VERSION__', h.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(list))); put('.nojekyll', '');
for (const f of fs.readdirSync(at('phone/pages'))) fs.copyFileSync(at('phone/pages', f), path.join(out, f)); // terms and privacy, which TikTok and Google ask for. Not part of the app, so not in its cache
console.log('docs', Object.keys(files).length, 'Dateien');
