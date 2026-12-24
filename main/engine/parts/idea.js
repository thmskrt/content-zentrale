// Step "Idee": titles for a topic, the two texts that go with a title, and sources for what is claimed.
// Kept in the record of the video (work.js):
//   titles: [{ id, at, job, topic, list: [{ id, title, angle, say, curiosity, clarity, fit, score, ads, note, texts: { premise, why } }] }]    newest first, the first of a list is the recommendation
//   idea:   { took,                                     id of the proposal the title came from
//             offers: { premise?, why?: { id, text } }, texts that wait below a field the person has written in
//             words: [{ id, at, job, k, title, text }], texts written for one field alone
//             asked, given: [url], doubt: { of, text } } the search for sources: begun by itself already, every address it ever handed over, what the sources speak against
const { ADS, WATCH } = require('../rules.js'), Signal = require('../../../app/js/signal.js');
const FIELDS = ['premise', 'why'], NAMES = { premise: 'Worum geht es?', why: 'Warum klickt jemand darauf?' }, ROUNDS = 40, LONG = 72, GIVEN = 6, SEARCHES = 4, BUNDLE = 20;

/* ---------- what Claude has to know ---------- */

const CRAFT = [`You find the title of one video, and with it what the video really is about. The person types a topic, often two or three words. A topic is not a title yet: "Sleep" names a field, "What Your Brain Does While You Fall Asleep" promises something a person wants to see kept. Your work is that step, done so well that the video deserves to travel.

Look for the video first, then for the words. Ask what about this topic is unsettled, not obvious or uncomfortable for somebody who has heard of it but never looked closer. Go through many directions before you choose, at least fifteen titles in your head, from places that really lie apart: the mechanism behind it, the contradiction everybody lives with, the price nobody mentions, the one person or the one night that stands for the whole, the viewer inside the situation, the common belief that turns out wrong, the consequence thought through to its end, the question people only ask themselves. The first ones will be what everybody thinks of. Throw those out, and everything another channel could have published word for word.

What a strong title does:
- It opens exactly one gap. Whoever reads it knows what it is about and notices what they do not know yet. If the answer already stands in it, or if nobody could say what the question is, it fails.
- It is concrete: a thing, a person, an action, a situation one can see. Vague words ("the truth", "secrets", "everything", "mindset") only work when something concrete stands beside them.
- It is understood at first reading, small, on a phone, between five others. Plain words, the telling ones in front, because the end is what gets cut off. At most 60 characters with spaces, for most titles 30 to 50 are better.
- It can be kept. Before you settle on it, name for yourself the moment in the video that redeems the promise. If there is none, or if it would need a fact you are not sure of, take another title. A title that disappoints costs more than one that is clicked less, because people leave.
- It works with a picture beside it and leaves the picture something to say.
- It does not shout: no capitals for emphasis, no emojis, no brackets with extras, no "you won't believe", no invented numbers, no fear without a reason.
- It sounds like this channel. The style of the channel stands further below and wins over everything here except honesty.

A short upright video differs in one way. Its title is read while the first second is already running, so it should be shorter still, up to about 45 characters, and the thought behind it has to fit into less than a minute: one situation, one turn.

Give exactly three proposals, the one you would publish yourself first. They come from three different angles: somebody who does not care for the first has to find a really different video in the second, not the same sentence in other words. Each has to be good enough to be published alone.`,
`Judging. Judge every title the way a stranger would who has scrolled past a thousand of them. Whole numbers from 0 to 100:
curiosity: how strongly it opens a gap that one wants closed.
clarity: how surely it is understood at first reading, also by somebody who does not know the topic.
fit: how well it suits the people this channel is made for, by its style and its numbers, not people in general.
50 is an ordinary title of a decent channel, 70 is good, 85 is one of its best of the year, more than 90 hardly ever happens. What makes a title strong in one respect usually costs it something in another, so let the three values differ where they do. The app adds them up and shows them to the person, who decides by them. A flattering number does them harm.
ads: whether the video this title promises can earn money, by the advertiser rules below. "limited" when it is open to doubt. note says in one short German sentence what the trouble is and how the video avoids it, null when ads is "yes".

What you write for the person, in German, plainly, addressed as "du" where needed:
angle: the angle in two to five words, so that the three can be told apart at a glance.
say: why they should take exactly this one, in one or two sentences: which question it leaves in the viewer's head, and what the video gains from it. It stands beside this title alone and in no fixed order, so do not mention the other proposals or the values, and do not praise.
premise: the answer to "Worum geht es?". What the video tells from the angle of this title, in one sentence, two at most, up to about 200 characters, so plain that a ten-year-old understands it. Not "In diesem Video", no teaser, but the thought itself, with the turn it takes.
because: the answer to "Warum klickt jemand darauf?". One sentence that begins with "Weil", up to about 160 characters. What happens in somebody in the second they read this title, not why the topic matters.`, WATCH, ADS];

const WORDS = `You write one short text for the plan of a video, in German, for the person who makes it. The title is settled, the text has to suit it and nothing else.
"premise" answers "Worum geht es?": what the video tells from the angle of this title, in one sentence, two at most, up to about 200 characters, so plain that a ten-year-old understands it. Not "In diesem Video", no teaser, but the thought itself, with the turn it takes.
"why" answers "Warum klickt jemand darauf?": one sentence that begins with "Weil", up to about 160 characters. What happens in somebody in the second they read this title, not why the topic matters.
It guides everything that comes later, script and pictures. So be concrete: a thought one could disagree with is worth more than one that suits every video.`;

const SOURCES = `You check the ground a video stands on before its script is written. Think about which facts this video will most likely state: what is said to be true about its topic, who found it out, when and how much, and above all what a doubting viewer would look up. Then search the web for exactly that. You have ${SEARCHES} searches, so choose them well.
Take what can carry a claim: the study itself, an encyclopedia of philosophy or science, a university, a public body, a library, a serious newspaper. Leave out forums, shops, coaching pages, texts that only repeat each other, and videos.
Give three to five claims, fewer if fewer hold. claim: one German sentence the script can rely on, saying no more than the source does. url: the address of the page that says so, exactly as the search returned it. Only claims you have really seen supported in a result.
doubt: when title or description claim something the sources contradict or leave open, say so in one or two plain German sentences and name how it would be right. Otherwise null.`;

const JUDGE = `You look at ideas for videos before anybody has worked on them, and say how much each of them could become on the channel described below. The person decides by it what to make next, so the numbers have to tell the ideas apart.
v: one whole number from 1 to 100. Ask three things: how many people outside the subscribers would stop for this thought, whether it opens a question one wants answered, and how well it suits this channel. 50 is an ordinary idea of a decent channel, 70 is good, 85 is one of the best of a year, more than 90 hardly ever happens, below 35 stands what hardly anybody would look for. Judge the thought and not the polish of the words: a rough note can hold a strong idea, and a single word that says nothing yet is worth little. Use the whole range where the ideas differ, and do not put them all between 60 and 80. A flattering number does the person harm.
why: one short German sentence, at most 110 characters, that names what lifts or holds back exactly this idea. Concrete, no praise, no advice, no numbers.
Answer every idea once, with its n.`;

/* ---------- judging ---------- */

// The catching score: curiosity makes people click, but only what is understood at once and meant for them. Shown together with the three values, so it can be checked
const WEIGHT = { curiosity: .45, clarity: .3, fit: .25 }, LESS = { yes: 0, limited: 10, no: 30 };
const percent = n => Math.min(100, Math.max(0, Math.round(+n || 0)));
const scoreOf = x => Math.round(Object.entries(WEIGHT).reduce((s, [k, w]) => s + x[k] * w, 0));
// What to recommend: the score, less what is lost when it earns little or nothing
const worth = x => x.score - LESS[x.ads];

const plain = t => String(t || '').replace(/\s+/g, ' ').trim(), cut = (t, n) => { t = plain(t); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '') + ' …'; };
const bare = t => plain(t).replace(/^["“”„«»]+|["“”«»]+$/g, '').trim();
// The same title in other words, as far as that can be told by the words
function alike(a, b) { const [x, y] = [a, b].map(t => new Set(Signal.tokens(t).map(Signal.stem))), both = [...x].filter(w => y.has(w)).length; return plain(a).toLowerCase() === plain(b).toLowerCase() || (both > 0 && both / (x.size + y.size - both) >= .7); }

// Claude's answer, as far as it can be used. known: titles that are there already. Answers [usable, what is wrong with the others]
function sift(list, known) {
  const out = [], no = [];
  for (const x of list || []) {
    const title = bare(x.title), like = [...known, ...out.map(o => o.title)].find(t => alike(t, title));
    if (title.length < 4) no.push('One was empty.'); else if (title.length > LONG) no.push(`"${title}" is too long with ${title.length} characters.`); else if (like) no.push(`"${title}" is too close to "${like}".`);
    else { const o = { title, angle: cut(x.angle, 60), say: cut(x.say, 420), curiosity: percent(x.curiosity), clarity: percent(x.clarity), fit: percent(x.fit), ads: x.ads, note: x.ads === 'yes' ? null : cut(x.note, 220) || 'YouTube könnte die Werbung einschränken.', texts: { premise: cut(x.premise, 400), why: cut(x.because, 300) } }; o.score = scoreOf(o); out.push(o); }
  }
  return [out, no];
}

module.exports = host => {
  const { obj, list, str, int, one, or } = host.shape, { newId } = host, ALL = 'Whole number from 0 to 100';
  const THREE = obj({ list: list(obj({ title: str('In the language of the channel, at most 60 characters'), angle: str('German, two to five words'), curiosity: int(ALL), clarity: int(ALL), fit: int(ALL), ads: one(['yes', 'limited', 'no']), note: or(str('German, one short sentence')), say: str('German, one or two sentences'), premise: str('German, one or two sentences'), because: str('German, begins with "Weil"') }), 'Exactly three proposals') });
  const state = w => w.idea ||= { took: null, offers: {}, words: [] };
  const topicOf = i => plain(i.topic) || plain(i.title), named = i => !!plain(i.title) && plain(i.title) !== topicOf(i), find = (w, pid) => (w.titles || []).flatMap(r => r.list).find(x => x.id === pid);
  // Whether a text is still word for word one of the engine's. One changed letter makes it the person's own. This holds after a restart and for what the iPhone has changed
  const ours = (w, k, t) => [...(w.titles || []).flatMap(r => r.list.map(x => x.texts[k])), ...(w.idea?.words || []).filter(x => x.k === k).map(x => x.text)].some(x => plain(x) === plain(t));
  // Nobody has chosen a title yet, the topic only stands in for it
  const undecided = i => !named(i) && !i.ok?.idee && !(i.titles?.length > 1 && i.titles.includes(i.title)) && !ticks(i).some(t => t.t === 'Titel gewählt' && t.done);
  const snapshot = i => { const { took = null, offers = {}, asked } = host.work.get(i.id).idea || {}; return { title: i.title, titles: i.titles, topic: i.topic, premise: i.premise, why: i.why, done: ticks(i).filter(t => t.done).map(t => t.t), took, offers, asked: !!asked }; };
  const ticks = i => [...(i.tasks?.idee || []).filter(t => t.t === 'Kernfrage in einem Satz'), ...(i.tasks?.verpackung || []).filter(t => t.t === 'Titel gewählt')];

  // Puts texts where nothing stands or one of the engine's own. What the person has written stays, there the new text waits below the field.
  // i is the entry being changed, w its record, id says which proposal the texts belong to
  function write(i, w, id, texts) {
    const s = state(w); for (const k of FIELDS) { const t = texts[k]; if (!t) continue; delete s.offers[k]; if (!plain(i[k]) || ours(w, k, i[k])) i[k] = t; else if (plain(i[k]) !== plain(t)) s.offers[k] = { id, text: t }; }
  }
  // Entry and record change together
  let mine = false; // while it is this part that changes an entry
  const both = (id, fn) => { const w = structuredClone(host.work.get(id)); mine = true; try { host.change(id, i => fn(i, w)); } finally { mine = false; } host.work.change(id, now => { now.titles = w.titles; now.idea = w.idea; }); };

  /* ---------- what is known ---------- */

  // Videos that did far better than usual on their channel, the closest to this topic first. Few, because they shall show the way and not be copied
  function strong(i) {
    const { radar = [], found, numbers } = host.seen(), { items, channels, log } = host.data.all, now = host.clock(), watched = numbers?.watched || {}, no = new Set(Signal.judged(log).filter(l => l.radar !== 'yes').map(l => l.id.slice(2)));
    const seen = channels.filter(c => !c.own && !c.mute).map(c => { const v = watched[c.id]?.videos || [], ids = new Set(v.map(x => x.vid)); return { id: c.id, usual: watched[c.id]?.usual || c.usual, videos: [...v, ...radar.filter(r => r.ch === c.id && !ids.has(r.vid))] }; }), src = [...seen, ...(found?.found || []).filter(f => !no.has(f.id))];
    const his = Signal.topics({ items, log, channels: seen, radar: seen.flatMap(s => s.videos.map(v => ({ ...v, ch: s.id }))) }), here = new Map([...Signal.termsOf(`${topicOf(i)} ${named(i) ? i.title : ''}`)].map(([id, t]) => [id, { id, say: t.say, w: t.w }]));
    const all = src.flatMap(s => (s.videos || []).filter(v => v.title && Signal.outlier({ ...v, usual: s.usual }, now)).map(v => { const close = Signal.near(v.title, here).f, fit = Signal.near(v.title, his).f, lift = v.views / s.usual; return { title: plain(v.title), of: s.id, lift, close, fit, w: 1.6 * close + .7 * fit + .5 * Math.min(1, Math.log10(lift)) }; })).filter(x => x.close > .1 || x.fit > .3).sort((a, b) => b.w - a.w);
    const n = {}; return all.filter((x, k) => all.findIndex(y => y.title === x.title) === k && (n[x.of] = (n[x.of] || 0) + 1) <= 3).slice(0, 8).map(x => `- "${x.title}": ${x.lift < 10 ? x.lift.toFixed(1) : Math.round(x.lift)} times the usual views of its channel`);
  }
  // What the channel itself has published, with numbers, best first, and what is planned
  function own(i) {
    const home = host.channelOf(i)?.id, mine = host.data.all.items.filter(x => x.id !== i.id && x.kind === i.kind && plain(x.title)), seen = mine.filter(x => x.state === 'online').map(x => ({ title: plain(x.title), p: (x.posts || []).filter(p => p.views != null).sort((a, b) => (b.ch === home) - (a.ch === home) || b.views - a.views)[0] })).filter(x => x.p).sort((a, b) => b.p.views - a.p.views);
    const line = ({ title, p }) => `- "${title}": ${[`${Math.round(p.views).toLocaleString('en')} views`, p.ctr != null && `${p.ctr} % clicked`, p.hold != null && `${Math.round(p.hold)} % of it watched`, p.stay != null && `${Math.round(p.stay)} % stayed past the first seconds`].filter(Boolean).join(', ')}`;
    return { best: (seen.length > 11 ? [...seen.slice(0, 8), ...seen.slice(-3)] : seen).map(line), next: mine.filter(x => x.state !== 'online').slice(-14).map(x => `- "${plain(x.title)}"`), titles: seen.map(x => x.title) };
  }
  // What has been proposed for this video, and what the person thought of it
  function before(w) {
    return (w.titles || []).slice(0, 8).flatMap(r => r.list.map(x => { const v = w.rates.find(v => v.ref === x.id); return `- "${x.title}" (${x.angle})${v ? v.v < 0 ? `: disliked${v.note ? `, because: ${plain(v.note)}` : ''}` : ': liked' : ''}${w.idea?.took === x.id ? ', taken as the title for now' : ''}`; }));
  }
  const block = (tag, lines, say) => lines.length > 0 && `<${tag}>\n${say ? say + '\n' : ''}${[].concat(lines).join('\n')}\n</${tag}>`;
  // The entry without what the engine wrote itself, otherwise it would only repeat its last thought
  const known = (i, w) => host.facts({ ...i, topic: topicOf(i), title: named(i) && !(w.titles || []).some(r => r.list.some(x => x.title === i.title)) ? i.title : '', premise: ours(w, 'premise', i.premise) ? '' : i.premise, why: ours(w, 'why', i.why) ? '' : i.why });

  // The video on the radar the person had this idea from
  function spark(i) { const r = i.from && host.data.all.radar.find(r => r.id === i.from); return r ? [`"${plain(r.title)}"${r.who || host.channel(r.ch)?.name ? ` by ${plain(r.who || host.channel(r.ch).name)}` : ''}${r.views ? `, ${Math.round(r.views).toLocaleString('en')} views` : ''}`] : []; }

  function question(i, w) {
    const o = own(i), fixed = FIELDS.some(k => plain(i[k]) && !ours(w, k, i[k]));
    return [block('video', known(i, w)), `Today is ${new Date(host.clock()).toLocaleDateString('en', { month: 'long', year: 'numeric' })}.`,
      fixed && 'What stands under "What it is about" and "Why somebody clicks" was written by the person. It is settled, the titles have to suit it.',
      named(i) && !(w.titles || []).some(r => r.list.some(x => x.title === i.title)) && 'The title there is by the person. See what they are after with it. Propose what does the same better, or what goes about it in a really different way, not the title itself.',
      block('sparked_by', spark(i), 'The person had this idea when they saw this video of another channel. Something in it is what they are after. Find out what, and do not tell the same thing again.'),
      block('strong_elsewhere', strong(i), 'Videos of other channels that did far better than their channel usually does. They show which promises people take up at the moment. Learn from how they work, never take their wording.'),
      block('own_videos', o.best, 'What this channel has published, with its numbers. This is the best evidence for who watches here. While the numbers are small, chance plays a part.'),
      block('planned', o.next, 'Already planned on this channel. Do not come too close to any of them.'),
      block('proposed_before', before(w), 'Your earlier proposals for this video. The person has seen them and wants others. Do not repeat them or turn their words around, go to angles that are not here yet. What was disliked tells you what to stay away from altogether, what was liked tells you the direction.'),
      'Find the three titles.'].filter(Boolean).join('\n\n');
  }

  /* ---------- the work ---------- */

  async function titles(job, ctx) {
    let i = host.item(job.item), w = host.work.get(job.item); if (!i) return;
    let round = w.titles?.find(r => r.job === job.id); // paid for already before a restart
    if (!round) {
      const text = question(i, w), taken = [...(w.titles || []).flatMap(r => r.list.map(x => x.title)), ...(named(i) ? [i.title] : []), ...own(i).titles], topic = topicOf(i), say = () => ctx.say('Schreibt die Vorschläge auf');
      const ask = messages => host.think(i, { what: 'titles', for: 'titel', system: CRAFT, messages, schema: THREE, effort: 'high', ctx, onText: say }); ctx.say('Geht viele Richtungen durch');
      const first = await ask(text); let [l, no] = sift(first.value.list, taken); ctx.check();
      if (l.length < 3) { // rare: too long, or too close to one that is there
        ctx.say('Sucht noch einen besseren'); const more = await ask([{ role: 'user', content: text }, { role: 'assistant', content: first.text }, { role: 'user', content: `Not all of these can be used. ${no.join(' ') || 'There have to be three.'}${l.length ? ` These stay: ${l.map(x => `"${x.title}"`).join(', ')}.` : ''} Give three new proposals from other angles.` }]).catch(e => { if (e.kind === 'stopped' || !l.length) throw e; return null; });
        if (more) l.push(...sift(more.value.list, [...taken, ...l.map(x => x.title)])[0]); ctx.check();
      }
      if (!l.length) throw host.fault('refused', 'Diesmal war kein guter Titel dabei. Versuche es noch einmal.');
      round = { id: newId(), at: host.clock(), job: job.id, topic, list: l.slice(0, 3).sort((a, b) => worth(b) - worth(a)).map(x => ({ id: newId(), ...x })) };
      host.work.change(job.item, w => { w.titles = [round, ...(w.titles || [])].slice(0, ROUNDS); });
    }
    // As long as no title is chosen, the texts of the recommendation stand in the two fields. Only where nothing is, or one of the engine's
    i = host.item(job.item); if (!i) return; if (undecided(i)) both(i.id, (i, w) => { const free = Object.fromEntries(FIELDS.filter(k => !plain(i[k]) || ours(w, k, i[k])).map(k => [k, round.list[0].texts[k]])); write(i, w, round.list[0].id, free); });
    return { id: round.id };
  }

  // One text for one field, for the title as it stands
  async function words(job, ctx) {
    const { k } = job.input, i = host.item(job.item), w = host.work.get(job.item); if (!i || !FIELDS.includes(k)) return;
    let x = w.idea?.words?.find(x => x.job === job.id);
    if (!x) {
      const old = w.rates.filter(r => r.v < 0 && r.step === 'idee' && String(r.ref).endsWith('-' + k)).map(r => `- ${r.what}${r.note ? ` Because: ${plain(r.note)}` : ''}`), now = plain(i[k]);
      const { value } = await host.think(i, { what: 'idea:words', for: 'titel', system: WORDS, schema: obj({ text: str(k === 'premise' ? 'German, one or two sentences' : 'German, one sentence that begins with "Weil"') }), effort: 'medium', ctx,
        messages: [block('video', host.facts({ ...i, topic: topicOf(i), [k]: '' })), now && `This is what stands there at the moment. Write something that is really different and suits the title better:\n${now}`, block('disliked', old, 'The person did not like these:'), `Write "${k}".`].filter(Boolean).join('\n\n') });
      ctx.check(); const text = cut(value.text, k === 'premise' ? 400 : 300); if (!text) throw host.fault('refused', 'Dazu fiel der Engine nichts ein. Versuche es noch einmal.');
      x = { id: newId(), at: host.clock(), job: job.id, k, title: i.title, text };
    }
    const is = host.item(job.item); if (!is) return; if (plain(is[k]) && plain(is[k]) !== plain(x.text) && ours(host.work.get(is.id), k, is[k])) host.work.keep(is.id, 'idee', NAMES[k], snapshot(is));
    both(is.id, (i, w) => { const s = state(w); write(i, w, x.id, { [k]: x.text }); if (!s.words.some(y => y.id === x.id)) s.words = [...s.words, x].slice(-ROUNDS); });
  }

  // What the video will claim, with pages that carry it. Only addresses that really came out of the search
  const same = u => String(u || '').replace(/#.*$/, '').replace(/[?&]utm_[^&]*/g, '').replace(/\/$/, '');
  async function sources(job, ctx) {
    const i = host.item(job.item), w = host.work.get(job.item); if (!i || (host.writer.on && !host.writer.search)) return; ctx.say('Liest nach, was belegt ist');
    const have = i.sources || [], gone = (w.idea?.given || []).filter(u => !have.some(s => same(s.url) === same(u)));
    const { value, sources: seen } = await host.think(i, { what: 'idea:sources', for: 'titel', system: SOURCES, search: SEARCHES, effort: 'medium', ctx, schema: obj({ list: list(obj({ claim: str('German, one sentence'), url: str('Exactly as the search returned it') })), doubt: or(str('German')) }),
      messages: [block('video', host.facts({ ...i, topic: topicOf(i) })), have.length > 0 && 'The sources listed there are in place already. Look for what they leave open.', block('removed', gone.map(u => '- ' + u), 'The person has thrown these pages out. Do not bring them back.'), 'Find the sources.'].filter(Boolean).join('\n\n') });
    ctx.check(); const by = new Map(seen.filter(s => /^https:\/\//.test(s.url)).map(s => [same(s.url), s])), skip = new Set([...have.map(s => same(s.url)), ...gone.map(same)]), add = [];
    for (const x of value.list) { const s = by.get(same(x.url)), claim = cut(x.claim, 300); if (!s || !claim || skip.has(same(s.url)) || add.length >= GIVEN) continue; skip.add(same(s.url)); add.push({ claim, title: cut(s.title, 160) || new URL(s.url).hostname, url: s.url }); }
    if (add.length) host.change(i.id, i => { i.sources = [...(i.sources || []), ...add]; });
    host.work.change(i.id, w => { const s = state(w); s.given = [...(s.given || []), ...add.map(x => x.url)]; s.asked = true; s.none = !add.length; s.doubt = value.doubt ? { of: [i.title, i.premise].join('\n'), text: cut(value.doubt, 500) } : null; });
  }

  /* ---------- the potential of an idea ---------- */

  // i.pot: { v, why, at, by, of }. by: 'engine', or 'radar' for the value of the video it came from, which only stands in until this here is done.
  // of: title and idea as they were judged. Only when one of them has changed it is asked again. The page compares the same way (potOf in shelves.js)
  const basis = i => [i.title, i.premise].map(plain).join('\n'), left = new Map(); // left: what no answer came for, so that it is not asked for ever
  const open = () => host.data.all.items.filter(i => i.state === 'idea' && plain(i.title) && !(i.pot?.by === 'engine' && i.pot.of === basis(i)) && left.get(i.id) !== basis(i));
  const hunted = i => host.jobs.list.some(j => j.item === i.id && j.kind === 'titles' && j.state === 'running'); // its texts are about to change
  let moved = 0; // when an idea has changed at last
  const judge = () => { if (host.writer.on && open().length) host.jobs.add({ kind: 'pots', title: 'Bewertet deine Ideen', quiet: true }); };
  const rest = (ms, signal) => new Promise(ok => { const t = setTimeout(ok, ms); signal.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true }); });
  // All open ones in one request, by a small model, and not before the person has stopped writing. Nobody waits for it, so what goes wrong is not reported either: the next change or start tries again
  async function pots(job, ctx) {
    const hold = host.calm * 4;
    for (;;) {
      for (let ms; (ms = moved + hold - host.clock()) > 0;) { await rest(ms, ctx.signal); ctx.check(); }
      const all = open(), l = all.filter(i => !hunted(i)).slice(0, BUNDLE); if (!all.length || !host.writer.on) return; if (!l.length) { await rest(hold, ctx.signal); ctx.check(); continue; }
      const seen = [...new Set(l.map(i => i.kind))].flatMap(kind => own({ id: null, kind, home: l[0].home }).best.slice(0, 6)), of = l.map(basis); let value;
      try {
        ({ value } = await host.think(l[0], { what: 'idea:potential', for: 'titel', system: JUDGE, effort: 'low', ctx, schema: obj({ list: list(obj({ n: int('Number of the idea'), v: int('Whole number from 1 to 100'), why: str('German, one short sentence') })) }),
          messages: [block('own_videos', seen, 'What has been published, with its numbers. This is the best evidence for who watches here. While the numbers are small, chance plays a part.'), ...l.map((i, k) => block(`idea n="${k + 1}"`, [host.facts({ ...i, sources: null, target: null }), ...spark(i).map(t => 'Sparked by ' + t)]).replace(/<\/idea [^>]*>$/, '</idea>')), 'Judge these ideas.'].filter(Boolean).join('\n\n') }));
      } catch (e) { if (['stopped', 'ending', 'later', 'offline'].includes(e.kind)) throw e; return; }
      ctx.check(); const at = host.clock();
      l.forEach((i, k) => {
        const x = value.list.find(x => x.n === k + 1), v = Math.round(x?.v), why = cut(x?.why, 200); if (!(v >= 1 && v <= 100) || !why) { left.set(i.id, of[k]); return; }
        host.change(i.id, i => { if (basis(i) === of[k]) i.pot = { v, why, at, by: 'engine', of: of[k] }; });
      });
    }
  }

  /* ---------- what the person does ---------- */

  const entry = id => { const i = host.item(id); if (!i) throw host.fault('gone', 'Diesen Eintrag gibt es nicht mehr.'); return i; };
  const search = i => host.jobs.add({ kind: 'sources', title: 'Quellen', item: i.id, step: 'idee', quiet: true });
  return {
    jobs: { titles: { lane: 'ki', run: titles }, words: { lane: 'ki', run: words }, sources: { lane: 'ki', run: sources }, pots: { lane: 'still', run: pots } }, // a lane of its own, so that it never keeps a title waiting
    moved: judge,
    asks: {
      titles: id => { const i = entry(id), topic = topicOf(i); if (!topic) throw new Error('Schreib zuerst ein Thema hin.'); return host.jobs.add({ kind: 'titles', title: `Titel für „${cut(topic, 60)}“`, item: id, step: 'idee' }); },
      // Takes a proposal: title, variants, and the texts that go with it. Answers the version from before, for an undo
      take: (id, pid) => {
        const i = entry(id), w0 = host.work.get(id), x = find(w0, pid); if (!x) throw host.fault('gone', 'Diesen Vorschlag gibt es nicht mehr.'); if (i.title === x.title && w0.idea?.took === pid) return null;
        const v = host.work.keep(id, 'idee', x.title, snapshot(i)), first = host.writer.on && host.writer.search && !w0.idea?.asked && !i.sources?.length;
        both(id, (i, w) => {
          const l = (i.titles?.length ? i.titles : [i.title]).filter(t => t !== i.title || i.topic == null || !undecided(i)); // a topic alone is no variant, it stands in its own field
          if (!l.includes(x.title)) l.push(x.title); i.topic ??= i.title; i.titles = l; i.title = x.title;
          write(i, w, x.id, x.texts); state(w).took = pid; if (first) w.idea.asked = true; for (const t of ticks(i)) if (t.t === 'Titel gewählt' || plain(i.premise)) t.done = true;
        });
        if (first) search(i); return v;
      },
      // A new text for one field, for the title as it stands now
      words: (id, k) => { entry(id); if (!FIELDS.includes(k)) throw new Error('Unbekanntes Feld'); return host.jobs.add({ kind: 'words', title: NAMES[k], item: id, step: 'idee', about: k, input: { k }, quiet: true }); },
      // The text that waits below a field: into the field, or away with it
      offer: (id, k, yes) => { const i = entry(id), o = FIELDS.includes(k) && host.work.get(id).idea?.offers?.[k]; if (!o) return null; const v = yes ? host.work.keep(id, 'idee', NAMES[k], snapshot(i)) : null; both(id, (i, w) => { if (yes) i[k] = o.text; delete w.idea.offers[k]; }); return v; },
      sources: id => { const i = entry(id); if (host.writer.on && !host.writer.search) throw new Error('Quellen im Netz sucht nur Claude. Bei Google ist das nicht kostenlos.'); return search(i); },
    },
    // One of the proposals has become the title in another way, in the packaging or on the iPhone: its texts come along
    changed(was, now) {
      if (now.state === 'idea' && open().some(i => i.id === now.id)) { moved = host.clock(); judge(); }
      if (mine || !was || was.title === now.title) return; const w = host.work.get(now.id), x = (w.titles || []).flatMap(r => r.list).find(x => x.title === now.title); if (!x || w.idea?.took === x.id) return;
      both(now.id, (i, w) => { write(i, w, x.id, x.texts); state(w).took = x.id; });
    },
    // No conversation here, but the same way back to earlier versions as everywhere (chat.js, back)
    chat: { idee: { snapshot, restore: (i, d) => {
      if (!d.asked && host.work.get(i.id).idea?.asked) for (const j of host.jobs.list.filter(j => j.item === i.id && j.kind === 'sources')) host.jobs.stop(j.id); // the search had begun with the title that is taken back now
      both(i.id, (i, w) => { Object.assign(i, { title: d.title, titles: d.titles, premise: d.premise, why: d.why }); if (d.topic == null) delete i.topic; else i.topic = d.topic; for (const t of ticks(i)) t.done = d.done.includes(t.t); Object.assign(state(w), { took: d.took, offers: d.offers, asked: d.asked }); });
    } } },
  };
};
Object.assign(module.exports, { scoreOf, sift, alike, WEIGHT });
