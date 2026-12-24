// The channels of the person are one brand, so there is one record of what the engine has learned. Before there was one per channel: this puts them together.
// Nothing here touches the disk but keep(), which lays a copy of the old state aside before anything changes. The files of the pieces stay in the folders they are in,
// each piece remembers its own (dir). So whatever breaks off in between, the old state is whole, and the same comes out when it runs once more.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { writeSafely } = require('../data.js');
const HOME = 'alle'; // the name of the one record, no channel can be called that

// Whether there is anything besides the one record
const split = all => Object.keys(all).some(k => k !== HOME);

// Lays the state aside, once: the same is not kept twice, another one never replaces it. Throws when the disk refuses, then nothing may be changed
function keep(dir, all) {
  const text = JSON.stringify(all), name = k => path.join(dir, `stil-je-kanal${k > 1 ? ' ' + k : ''}.json`); fs.mkdirSync(dir, { recursive: true });
  for (let k = 1; ; k++) { const f = name(k); if (!fs.existsSync(f)) { writeSafely(f, text); return f; } if (fs.readFileSync(f, 'utf8') === text) return f; }
}

const time = x => +x?.at || 0, latest = r => Math.max(0, ...['rules', 'offers', 'feed', 'probes'].flatMap(k => (r[k] || []).map(x => Math.max(time(x), +x.read || 0, +x.rated || 0)))), byTime = l => l.map((x, k) => [x, k]).sort((a, b) => time(a[0]) - time(b[0]) || a[1] - b[1]).map(x => x[0]);
const plain = t => t.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim(), wide = (a = [], b = []) => a.length && b.length ? [...new Set([...a, ...b])] : [];
// Two texts to the same question stand one below the other, unless one says nothing the other does not. A list (never) keeps every line once
function join(a, b, list) {
  if (!b?.trim()) return a; if (!a?.trim()) return b; const key = l => plain(l) || l.trim(), lines = t => t.split('\n').filter(l => l.trim()), had = new Set(lines(a).map(key)), has = new Set(lines(b).map(key)), more = lines(b).filter(l => !had.has(key(l)));
  return !more.length ? a : list ? [a.trimEnd(), ...more].join('\n') : [...had].every(l => has.has(l)) ? b : `${a.trim()}\n\n${b.trim()}`;
}
// The same id for two different things would confuse the page. A new one is worked out and not thrown, so that the same comes out every time
const apart = l => { const ids = new Set(); return l.map(x => { let id = x.id; for (let k = 1; !id || ids.has(id); k++) id = 'l' + crypto.createHash('sha1').update(`${k} ${JSON.stringify(x)}`).digest('hex').slice(0, 8); ids.add(id); return id === x.id ? x : { ...x, id }; }); };

// all: { channel: record }. order: the channels as they stand, the first one leads. same(a, b): whether two rules say the same. used(channel, voice): when a voice was last heard, 0 for never.
// Where only one can hold (voice, language, look), it is the one used last, for a voice by its recordings. Everything else is joined
function merge(all, { order = [], same = (a, b) => plain(a) === plain(b), used = () => 0 } = {}) {
  const rank = id => id === HOME ? -1 : order.includes(id) ? order.indexOf(id) : order.length, ids = Object.keys(all).filter(id => all[id] && typeof all[id] === 'object').sort((a, b) => rank(a) - rank(b)), l = ids.map(id => ({ id, r: all[id] })); if (!l.length) return {};
  const dirs = (id, feed = []) => feed.map(p => id === HOME || p.dir ? p : { ...p, dir: id }), late = [...l].sort((a, b) => latest(b.r) - latest(a.r)), every = k => l.flatMap(x => x.r[k] || []), out = Object.assign({}, ...[...late].reverse().map(x => x.r)); // so that a field nobody here knows stays as well
  if (l.length === 1) return { ...l[0].r, ...(l[0].r.feed && { feed: dirs(l[0].id, l[0].r.feed) }) };

  const voices = l.filter(x => x.r.voice).map(x => ({ v: x.r.voice, at: used(x.id, x.r.voice), last: latest(x.r) })).sort((a, b) => b.at - a.at || b.last - a.last); if (voices.length) out.voice = voices[0].v;
  const lang = late.find(x => x.r.lang)?.r.lang; if (lang) out.lang = lang; out.look = Object.assign({}, ...[...late].reverse().map(x => x.r.look || {}));
  out.words = {}; for (const { r } of l) for (const [k, v] of Object.entries(r.words || {})) out.words[k] = join(out.words[k], v, k === 'never');

  // The lower rule counts where two contradict each other, so the newer ones stand below. One that was there twice stands where the newer stood, and holds wherever one of them did
  const rules = []; for (const r of byTime(every('rules'))) { const k = rules.findIndex(o => same(o.text, r.text)); if (k < 0) rules.push(r); else { const [old] = rules.splice(k, 1); rules.push({ ...r, for: wide(old.for, r.for) }); } }
  out.rules = apart(rules); out.no = [...new Set(every('no'))].filter(t => !rules.some(r => same(r.text, t)));
  const offers = []; for (const o of byTime(every('offers'))) if (![...rules, ...offers].some(r => same(r.text, o.text)) && !out.no.some(t => same(t, o.text))) offers.push(o); out.offers = apart(offers);

  // The same piece shown on two channels counts once: the one that is still there, with the person's own words before those of the engine, and both notes
  const feed = [], worth = p => (p.gone ? 0 : 4) + (p.own ? 2 : 0) + (p.read ? 1 : 0);
  for (const p of byTime(l.flatMap(x => dirs(x.id, x.r.feed)))) { const k = p.mark ? feed.findIndex(o => o.mark === p.mark) : -1; if (k < 0) { feed.push(p); continue; } const o = feed[k], [best, other] = worth(p) > worth(o) ? [p, o] : [o, p]; feed[k] = { ...best, ...(!other.gone && { note: join(best.note, other.note) || '', for: wide(best.for, other.for) }) }; }
  out.feed = apart(feed); out.probes = apart(byTime([...new Map(every('probes').map(p => [`${p.id} ${p.text}`, p])).values()])); out.heard = [...new Set(every('heard'))];
  out.looked = Math.min(...l.filter(x => x.r.heard?.length || x.r.looked).map(x => x.r.looked || 0)); if (!Number.isFinite(out.looked)) delete out.looked; // rather look at a rating twice than never: what is known is not proposed again
  return out;
}
module.exports = { HOME, split, keep, merge };
