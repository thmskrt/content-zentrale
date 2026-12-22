// Puts the current state into update/, from where every installed app fetches it: node build/publish.mjs "What is new" ["more"]
// Raise the version in package.json first. Raise gen here and in main/boot.js together when a new installation is needed.
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const dir = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.env.OUT || path.join(dir, 'update')), { version } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'))), files = {};
const add = d => { for (const e of fs.readdirSync(path.join(dir, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) add(p); else if (!e.name.startsWith('.')) files[p] = fs.readFileSync(path.join(dir, p)).toString('base64'); } };
add('app'); add('main'); files['package.json'] = fs.readFileSync(path.join(dir, 'package.json')).toString('base64');
const gz = zlib.gzipSync(JSON.stringify(files), { level: 9 }), notes = process.argv.slice(2), gen = +/gen: (\d+)/.exec(fs.readFileSync(path.join(dir, 'main/boot.js'), 'utf8'))[1];
fs.mkdirSync(out, { recursive: true }); for (const f of fs.readdirSync(out)) if (f.endsWith('.gz')) fs.rmSync(path.join(out, f));
fs.writeFileSync(path.join(out, version + '.gz'), gz);
fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({ version, gen, sha256: crypto.createHash('sha256').update(gz).digest('hex'), notes }, null, 2) + '\n');
if (fs.existsSync(path.join(dir, 'phone'))) await import('./phone.mjs');
console.log(version, (gz.length / 1e6).toFixed(1) + ' MB');
