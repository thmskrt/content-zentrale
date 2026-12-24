// What fits this person, and how much a foreign video promises. No page and no Electron in here:
// the page, the iPhone, the search on the Mac (main/radar.js) and the tests all work with the same rules.
(root => {
const DAY = 864e5, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/* ---------- words ---------- */

const set = s => new Set(s.split(' '));
const STOP = set('a an the and or but nor so of to in on at by for from with without as is are was were be been being am do does did done has have had having will would can could should may might must shall not no yes it its this that these those there here he him his she her they them their we us our you your i me my mine who whom whose what which when where why how if then than because while until into onto over under about after before again against between through during each every all any both few more most other some such only own same too very just now up down out off also once ever never always nobody everyone someone anyone nothing everything something one two s t re ll ve d m im youre dont cant wont isnt arent didnt doesnt');
// Words that stand in every second title. They say next to nothing about a topic
const COMMON = set('life day days time times people person man woman men women world thing things way ways year years hour hours minute minutes night make makes made making get gets got getting go goes going gone know knows think thinking thought want wants need needs take takes find finds look looks see sees say says tell tells first last next best worst new old big small good bad great real really true story stories video videos full episode part explained explain everything watch inside behind against around even still back long short live lives living human humans happen happens happened actually question answer reason reasons fact facts thats let lets pick picks');
const FOREIGN = set('der die das und ist nicht ein eine einen dem den mit von auf für wie warum wenn du dein deine sich auch wir ich el la los las que una uno por para con como del est les des une dans pour avec sur qui não uma com mais seu são della che non per sono');

const flat = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").replace(/\byou're\b/g, 'you are').replace(/\bi'm\b/g, 'i am').replace(/'s\b/g, '').replace(/'/g, '');
const tokens = t => flat(t).match(/[a-z0-9]+/g) || [];
// paradoxes and paradox, philosophy and philosophical are the same topic
const stem = w => { let x = w; if (x.length > 4) x = x.replace(/(ss|us|is)$/, '$1.').replace(/(x|ch|sh)es$/, '$1').replace(/([^.])s$/, '$1').replace('.', ''); if (x.length > 6) x = x.replace(/(ically|ical|ies|ers?|y)$/, ''); return x; };

// English or not, told by the small words. A title without any of them passes
function english(t) {
  const raw = String(t || ''), letters = (raw.match(/\p{L}/gu) || []).length, latin = (raw.match(/\p{Script=Latin}/gu) || []).length; if (letters && latin / letters < .8) return false;
  let en = 0, not = 0; for (const w of raw.toLowerCase().match(/\p{L}+/gu) || []) { if (STOP.has(w)) en++; else if (FOREIGN.has(w)) not++; } return en >= not;
}

/* ---------- topics ---------- */

// Ways to build a title, known by their opening. w: how much sharing it says, q: what to search for
const FORMS = [
  { id: 'f:life', say: 'Your Life as …', w: 1, q: '"your life as a"', at: /^(\d+ (hours|days) )?your (last |first |whole )?(life|day|night|hour)s? (as|in|inside|on|at)\b/ },
  { id: 'f:if', say: 'What If …', w: .75, q: '"what if" you philosophy', at: /^what (if|happens (if|when))\b/ },
  { id: 'f:are', say: 'You Are …', w: .8, q: '"you are the" second person story', at: /^(pov )?you (are|were|wake|have|can|will|die|only)\b/ },
  { id: 'f:why', say: 'Why You …', w: .6, q: 'why you psychology explained', at: /^why (you|your|we|nobody|no one|everyone)\b/ },
  { id: 'f:that', say: 'The … That …', w: .5, most: .32, at: /^the \w+( \w+)? (that|who|nobody|where|everyone|without)\b|^the \w+ you\b/ }, // half of all documentaries are called like this
];
// What the channel is about, as long as there is little of his own to read it from
const SEED = [
  ['thought experiment', .95, 'thought experiment'], ['paradox', .8, 'philosophical paradox explained'], ['philosophy', .75, 'existential philosophy explained'], ['psychology', .55, 'psychology of the self'],
  ['free will', .8, 'free will philosophy'], ['consciousness', .7, 'consciousness thought experiment'], ['identity', .55, 'personal identity philosophy'], ['trolley problem', .9, 'trolley problem moral dilemma'],
  ['moral dilemma', .85, 'moral dilemma you decide'], ['ship of theseus', .85], ['simulation theory', .6, 'simulation theory philosophy'], ['existential', .7], ['human nature', .6, 'human nature psychology explained'], ['reality', .4], ['self', .3],
];

// The topics in one title: how it is built, and its runs of telling words. Map from id to { say, w }
function termsOf(title) {
  const out = new Map(), t = tokens(title), line = t.join(' '), put = (id, o) => { if (!out.has(id)) out.set(id, o); };
  for (const f of FORMS) if (f.at.test(line)) { put(f.id, { say: f.say, w: f.w, q: f.q, most: f.most }); break; }
  for (let a = 0; a < t.length; a++) {
    if (STOP.has(t[a]) && !(t[a + 1] === 'will' && t[a] === 'free')) continue;
    for (let n = 1; n <= 3 && a + n <= t.length; n++) {
      const part = t.slice(a, a + n), end = part[n - 1], fixed = PHRASES.has(part.map(stem).join(' ')); if ((STOP.has(end) || /^\d+$/.test(end)) && !fixed) { if (n < 3) continue; break; } // "ship of theseus" may hold a small word, "free will" may end in one
      if (n > 1 && !fixed && part.some(w => STOP.has(w))) continue;
      const weak = part.filter(w => COMMON.has(w)).length; if (n === 1 && (end.length < 4 && !fixed)) continue; if (weak === n && !fixed) { if (n === 1) put(stem(end), { say: end, w: .04 }); continue; }
      put(part.map(stem).join(' '), { say: part.join(' '), w: n === 1 ? .42 : weak ? .6 : .9 });
    }
  }
  return out;
}
const PHRASES = new Set(SEED.map(([say]) => tokens(say).map(stem).join(' ')));

// Verdicts on suggested channels lie beside the daily figures, see note() in js/radar.js: { radar: 'yes' | 'no' | 'off', words }
const judged = log => (log || []).filter(l => l.radar);
// Each no makes the topics that led to it count less, each yes more. It never goes to nothing, so a topic can come back
function learnt(log) {
  const n = new Map(); for (const v of judged(log)) if (v.radar !== 'off') for (const w of v.words || []) { const x = n.get(w) || { yes: 0, no: 0 }; x[v.radar === 'yes' ? 'yes' : 'no']++; n.set(w, x); }
  return new Map([...n].map(([w, x]) => [w, clamp((2 + x.yes) / (2 + x.no), .25, 1.6)]));
}

// His topics with their weight from 0 to 1. like: the title of his own video a topic comes from.
// A watched channel he has hidden on the radar (mute) teaches nothing about him.
// items, channels, radar, log: the entries as the app keeps them, radar with the latest videos of watched channels
function topics({ items = [], channels = [], radar = [], log = [] }) {
  const map = new Map(), add = (id, t, w, like) => { const o = map.get(id) || { id, say: t.say, q: t.q, w: 0, n: 0, own: 0 }; o.w = Math.min(t.most || 1, 1 - (1 - o.w) * (1 - Math.min(.92, w))); o.n++; if (like) { o.own++; o.like ||= like; } map.set(id, o); };
  const mine = items.filter(i => i.kind === 'long' && i.title && english(i.title)).sort((a, b) => (a.made || '') < (b.made || '') ? 1 : -1).slice(0, 120), fade = Math.max(.45, 1 - mine.length / 60);
  for (const i of mine) { for (const [id, t] of termsOf(i.title)) add(id, t, t.w * .62, i.title); if (i.premise && english(i.premise)) for (const [id, t] of termsOf(i.premise)) if (!id.startsWith('f:')) add(id, t, t.w * .22); }
  const usual = new Map(channels.filter(c => !c.own && !c.mute).map(c => [c.id, c.usual]));
  for (const r of radar) { const u = usual.get(r.ch); if (u && r.views >= 1.5 * u) for (const [id, t] of termsOf(r.title)) add(id, t, t.w * .28); }
  for (const [say, w, q] of SEED) add(tokens(say).map(stem).join(' '), { say, q }, w * fade); for (const f of FORMS) if (f.id !== 'f:that') add(f.id, f, f.w * .7 * fade);
  const l = learnt(log); for (const [id, f] of l) { const o = map.get(id); if (o) o.w = clamp(o.w * f); }
  return map;
}

// How close a title is to his topics: 0 far away, 1 right in the middle. hits: the topics it shares, strongest first
function near(title, topics) {
  const found = []; for (const [id, t] of termsOf(title)) { const o = topics.get(id); if (o) found.push({ id, say: o.say, like: o.like, w: o.w * (t.w < .1 ? .1 : 1) }); }
  // "thought experiment" already contains "experiment"
  const hits = found.filter(h => h.id.startsWith('f:') || !found.some(x => x !== h && x.id.length > h.id.length && ` ${x.id} `.includes(` ${h.id} `))).sort((a, b) => b.w - a.w || (a.id < b.id ? -1 : 1));
  return { f: 1 - Math.exp(-1.7 * hits.reduce((s, h) => s + h.w, 0)), hits: hits.filter(h => h.w > .12) };
}
// A whole channel: the closer half of its titles counts, its own description adds a little
function nearChannel(titles, desc, topics) {
  if (!titles.length) return { f: 0, hits: [] };
  const l = titles.map(t => near(t, topics)), top = l.map(x => x.f).sort((a, b) => b - a).slice(0, Math.max(1, Math.ceil(l.length / 2))), d = near((desc || '').slice(0, 400), topics).f, n = new Map();
  for (const x of l) for (const h of x.hits) { const o = n.get(h.id) || { ...h, n: 0 }; o.n++; n.set(h.id, o); }
  const hits = [...n.values()].sort((a, b) => b.w * Math.sqrt(b.n) - a.w * Math.sqrt(a.n) || (a.id < b.id ? -1 : 1));
  return { f: clamp(top.reduce((a, b) => a + b, 0) / top.length * .88 + d * .12), hits: hits.slice(0, 4) };
}

/* ---------- potential of a video, 0 to 100 ---------- */

// lift   40  views against what is usual on that channel. The same as usual gives nothing, ten times as much gives all.
//            Below 1000 usual views the channel is too small to compare with, there it counts from 1000.
// fit    25  closeness to his topics, near() above
// fresh  20  halves every 30 days: what runs now has not been told by everybody yet
// reach  15  views against subscribers. A tenth of them gives nothing, five times as many gives all: YouTube carried it far beyond the fans.
// What is not known (hidden subscribers, no usual figure) is left out and the rest stretched to 100, it does not count as zero.
const MOST = { lift: 40, fit: 25, fresh: 20, reach: 15 }, BASE = 1000, OUTLIER = 1.5;
function potential({ views, usual, fans, at, fit }, now = Date.now()) {
  const days = Math.max(0, (now - new Date(at)) / DAY), part = {}, v = Math.max(1, +views || 0);
  if (usual > 0) part.lift = clamp(Math.log10(v / Math.max(usual, BASE)));
  if (fit != null) part.fit = clamp(fit);
  part.fresh = .5 ** (days / 30);
  if (fans > 0) part.reach = clamp((Math.log10(v / Math.max(fans, 100)) + 1) / (1 + Math.log10(5)));
  let sum = 0, most = 0; for (const k in part) { sum += part[k] * MOST[k]; most += MOST[k]; }
  return { score: Math.round(sum / most * 100), part, factor: usual > 0 ? v / usual : null, days, perDay: v / Math.max(1, days), perFan: fans > 0 ? v / fans : null };
}
// An idea is worth showing when the audience has voted for it: well above usual, and not from last year
const outlier = ({ views, usual, at }, now = Date.now()) => usual > 0 && views >= OUTLIER * Math.max(usual, BASE) && now - new Date(at) < 180 * DAY;

/* ---------- a new channel, 0 to 100 ---------- */

// fit    30  closeness of its titles to his topics
// reach  30  typical recent views against subscribers: a tenth gives nothing, four times as many gives all
// lift   10  its best recent video against its usual
// rhythm 10  one long video a week or more gives all
// size   10  small channels show what works without a big name: under 30,000 subscribers all, from 2 million nothing
// tip    10  recommended by a channel he watches
function rate({ near, typical, usual, best, fans, month, tip }) {
  const part = { fit: clamp(near), reach: fans > 0 ? clamp((Math.log10(Math.max(1, typical) / Math.max(fans, 100)) + 1) / (1 + Math.log10(4))) : .4, lift: usual > 0 ? clamp(Math.log10(Math.max(1, best) / Math.max(usual, BASE))) : 0, rhythm: clamp(month / 4), size: fans > 0 ? clamp(1 - Math.log10(Math.max(fans, 3e4) / 3e4) / Math.log10(2e6 / 3e4)) : .5, tip: tip ? 1 : 0 };
  return { score: Math.round(part.fit * 30 + part.reach * 30 + (part.lift + part.rhythm + part.size + part.tip) * 10), part };
}

/* ---------- order ---------- */

// Strongest first, but in every group of "size" at most "per" of one channel, as long as others are left
function deal(list, of, { size = 3, per = 2 } = {}) {
  const left = [...list], out = [];
  while (left.length) {
    const from = out.length - out.length % size, now = out.slice(from), k = left.findIndex(x => now.filter(y => of(y) === of(x)).length < per); out.push(...left.splice(Math.max(0, k), 1));
  }
  return out;
}
// Each further channel with the same main topic has to be clearly better than one with a new topic
function mixed(list, score, topic, less = .86) {
  const left = [...list], out = [], seen = new Map();
  while (left.length) { let k = 0, best = -1; left.forEach((x, n) => { const s = score(x) * less ** (seen.get(topic(x)) || 0); if (s > best + 1e-9) { best = s; k = n; } }); const [x] = left.splice(k, 1); seen.set(topic(x), (seen.get(topic(x)) || 0) + 1); out.push(x); }
  return out;
}

const Signal = { tokens, stem, english, termsOf, topics, learnt, judged, near, nearChannel, potential, outlier, rate, deal, mixed, MOST, OUTLIER };
if (typeof module === 'object') module.exports = Signal; else root.Signal = Signal;
})(globalThis);
