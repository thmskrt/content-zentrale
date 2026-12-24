// A whole engine without a window, for the tests of its parts: const { setup, item, until, wait } = require('./mac.js')
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), fake = require('./fake.js');
const { Data } = require('../main/data.js'), { Images } = require('../main/images.js'), { Engine } = require('../main/engine/index.js');
const item = (id, o) => ({ id, kind: 'long', state: 'work', title: 'Your Life as a Pawn', topic: 'Law of Attraction', cover: null, posts: [], tasks: { idee: [{ t: 'Quellen geprüft', done: false }] }, script: '', home: 'yt', ...o }), wait = ms => new Promise(ok => setTimeout(ok, ms));
const until = async (f, ms = 3000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return true; await wait(8); } return false; };

// A whole engine in a folder of its own, with stand-ins and no window
async function setup(t, { items = [item('a')], mode = {}, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-')), on = true, parts } = {}) {
  const f = fake(mode), api = await f.listen(), said = [], boxes = {}, get = (u, o) => fetch(api + '/' + encodeURIComponent(u), o), box = n => ({ get: () => (boxes[n] ||= fs.existsSync(`${dir}/${n}.box`) ? JSON.parse(fs.readFileSync(`${dir}/${n}.box`)) : {}), set: x => { boxes[n] = x; fs.writeFileSync(`${dir}/${n}.box`, JSON.stringify(x)); } });
  if (!fs.existsSync(path.join(dir, 'zentrale.json'))) fs.writeFileSync(path.join(dir, 'zentrale.json'), JSON.stringify({ channels: [{ id: 'yt', p: 'yt', own: true, name: 'The Antagonist' }], items, log: [], radar: [] }));
  const data = new Data(dir), adopt = l => { data.saveMany(l.map(([k, id, , now]) => [k, id, now])); said.push(['adopt', l]); }, images = new Images({ vault: box('v-bilder'), mem: box('bilder'), fetch: get, items: () => [], save: () => '', done: () => {} });
  const e = new Engine({ dir, abo: { paths: [require('./fake/abo.js').bin(dir, api)], shell: null }, base: path.join(dir, 'Filme'), data, adopt, vault: n => box('v-' + n), shelf: box, fetch: get, images, picture: b => data.addPicture(b), say: (n, x) => said.push([n, x]), room: () => { throw new Error('no window here'); }, rest: [10, 10, 10, 10], retries: 0, calm: 10 }); data.after = (l, b) => e.changed(l, b);
  Object.assign(e.parts, parts?.(e)); if (parts) { e.chats.desks = Object.assign({}, ...Object.values(e.parts).map(p => p.chat || {})); for (const p of Object.values(e.parts)) e.jobs.learn(p.jobs || {}); }
  if (on) { if (!e.claude.on) await e.claude.connect(f.CLAUDE); if (!e.eleven.on) await e.eleven.connect('  ' + f.ELEVEN + ' '); images.vault.set({ token: f.KEY, account: f.ACCOUNT }); }
  t.after(async () => { e.end(); f.server.close(); f.server.closeAllConnections(); });
  return { e, f, data, dir, said, boxes, i: id => data.all.items.find(i => i.id === id), save: x => data.save('items', x.id, x) };
}
module.exports = { setup, item, until, wait };
