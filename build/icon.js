// Draws the app icon from the channel's logo and packs it in Apple's icon format. node build/icon.js
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path');
(async () => {
  const svg = fs.readFileSync(path.join(__dirname, '../app/img/logo.svg'), 'utf8'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  // Apple's grid: the tile is 824 of 1024 wide, with a soft shadow below
  await p.setContent(`<style>body{margin:0;background:transparent}div{position:absolute;left:100px;top:100px;width:824px;height:824px;border-radius:185px;overflow:hidden;box-shadow:0 12px 24px rgb(0 0 0/.3)}svg{width:824px;height:824px;display:block}</style><div>${svg}</div>`);
  const png = {}; const big = (await p.screenshot({ omitBackground: true })).toString('base64');
  for (const s of [16, 32, 64, 128, 256, 512, 1024]) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>body{margin:0;background:transparent}img{width:${s}px;height:${s}px;display:block}</style><img src="data:image/png;base64,${big}">`); await p.waitForTimeout(80); png[s] = await p.screenshot({ omitBackground: true }); }
  await b.close();
  const parts = [['icp4', 16], ['icp5', 32], ['ic11', 32], ['ic12', 64], ['ic07', 128], ['ic13', 256], ['ic08', 256], ['ic14', 512], ['ic09', 512], ['ic10', 1024]].map(([t, s]) => { const h = Buffer.alloc(8); h.write(t, 'latin1'); h.writeUInt32BE(png[s].length + 8, 4); return Buffer.concat([h, png[s]]); });
  const body = Buffer.concat(parts), head = Buffer.alloc(8); head.write('icns', 'latin1'); head.writeUInt32BE(body.length + 8, 4);
  fs.writeFileSync(path.join(__dirname, 'icon.icns'), Buffer.concat([head, body])); fs.writeFileSync(path.join(__dirname, 'icon.png'), png[512]);
})();
