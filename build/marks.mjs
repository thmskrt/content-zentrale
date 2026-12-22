// Makes app/img/z/m-*.webp, the platform marks in metal, from the flat marks in icons.js. Only needed when a platform is added: node build/marks.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), dir = path.resolve(import.meta.dirname, '..'), work = fs.mkdtempSync(path.join(os.tmpdir(), 'marks-'));
const { MARKS } = new Function(fs.readFileSync(path.join(dir, 'app/js/icons.js'), 'utf8') + ';return { MARKS }')();
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), p = await b.newPage();
for (const k of ['yt', 'tt', 'ig', 'sc', 'tw', 'x']) {
  const url = await p.evaluate(d => { const S = 960, m = 96, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S; g.fillRect(0, 0, S, S); g.fillStyle = '#fff'; g.translate(m, m); g.scale((S - 2 * m) / 24, (S - 2 * m) / 24); g.fill(new Path2D(d), 'evenodd'); return c.toDataURL(); }, MARKS[k]);
  fs.writeFileSync(path.join(work, k + '.png'), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close(); execFileSync('python3', [path.join(import.meta.dirname, 'marks.py'), work, path.join(dir, 'app/img/z')], { stdio: 'inherit' });
