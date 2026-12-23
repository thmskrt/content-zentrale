// The script of a video. First it is thought through, then written in sections: what is said, what is seen, what is heard.
// Whole again or section by section in the conversation, read through at the push of a button, and kept as a file in the project folder.
//
// In the record of the video (work.js) stands under `script`: {
//   plan: how the script in use is built (PLAN below),
//   draft: { run, at, target, wish, plan, parts: [{ name, secs }], done },    a script that is being written or waits for a yes. parts: what is finished, in the order of the plan
//   dropped: the last draft that was turned down,
//   notes: [{ id, sec, kind, text?, wish?, quote?, with?, words?, print?, asked? }], checked: { at, print },    what the reading has found, see Secs.holds
//   md: { file, print } }                                                    the script as a file
const fs = require('node:fs'), crypto = require('node:crypto'), Secs = require('../../../app/js/secs.js'), { ADS } = require('../rules.js');
const WPM = Secs.WPM, AT_ONCE = 700, REST = 150; // words that are written in one go, milliseconds between two looks at what is being written
const TARGET = { long: 480, clip: 35 };

/* ---------- the craft ---------- */

const CRAFT = `You write the narration for a faceless channel: one voice, and pictures that are drawn and animated for every sentence. Nobody stands in front of a camera. People listen while they watch. They cannot look back at a sentence, they cannot skim, and they can leave at any second. Everything here follows from that. Where the style of the channel (further below) says something else, the style wins.

How it sounds
- Write for the ear. Say each sentence aloud in your head. If you run out of breath, or would never say it to a friend across a table, write it again. Contractions, plain words, verbs that do something.
- Rhythm carries meaning. A longer sentence gathers, a short one lands. Sentences of the same length in a row put people to sleep, a page of three-word fragments wears them out. One hard stop per thought is enough.
- Concrete before general. Not "people fear rejection" but the phone lying face down on the kitchen table since eleven. Objects, places, times of day, amounts, what a hand is doing. A sentence that could stand in any video on this subject says nothing: make it particular or cut it.
- Join the sentences. Between two of them belongs a "but", a "so" or a "until", said or felt. Where it is only an "and then", you are reading out a list, and that is where people leave.
- Humour comes from exactness: the detail that is a little too true, the understatement, something silly taken seriously. It never announces itself, and it is never at the cost of somebody who is really hurt. Where the subject carries no humour, leave it out.

How it holds
- The first sentence is already in the middle of it. Title and thumbnail made a promise, and that is why somebody clicked. Within the first ten seconds they must recognise it: the same situation, the same question, the same tension, now a step closer. No greeting, no announcement of what the video will be about, no run-up.
- At every moment exactly one question is open, and the viewer could say which. Before you answer it, open the next. Give real answers on the way. Holding everything back until the end is as bad as telling it all at once.
- At least once the ground shifts: something they took for granted was otherwise all along, and what came before now means something new. It has to be earned. Everything needed to see it coming was there, in plain sight.
- The ending answers the question from the beginning in a way nobody could have guessed at the beginning, and then it stops. No summary, no moral spelled out, no wishes for the viewer's life. Ask for a subscription only if the style of the channel wants that.

What gives a machine away
Stock openings and hinges ("In this video", "Let's dive in", "Have you ever wondered", "But here's the thing", "That's when everything changed", "Little did they know", "What if I told you", "The truth is"). Turning things round for effect ("It's not X. It's Y."). Three parallel items where one would do. Questions that you answer yourself in the next breath, over and over. A neat aphorism at the end of every paragraph. Words nobody says aloud, such as delve, tapestry, testament, realm, unravel, intricate. Any one of them may be an accident, the pattern is what people hear. Look for it in your own text and break it.

What is true
- Facts, numbers, studies, quotations and real people appear only when they stand in the sources given to you, and only as far as the source goes. Where it helps, say in passing where it comes from.
- Everything else must be recognisable for what it is: a story, a thought experiment, a guess, an opinion. An invented person stays plainly invented, without a surname, an institute or a year that would make them look documented.
- If the script would need a fact that is not there, find a way without it. Never fill the gap.`;

const SECTION = `The script consists of sections. A section is one breath of the film: 5 to 25 seconds of speech, that is 12 to 60 words, held together by one idea for the picture. When the eye needs something new, a new section begins. Let the lengths differ, a single sentence beside one of fifty words.
Each section has three things:
- text: only the words that are spoken, in the language of the channel. No stage directions, no brackets, no headings, no names of speakers. Write numbers and signs so that they are read aloud correctly.
- bild: what one sees while hearing it, in German, two to four sentences. It will be drawn and animated from this description alone, so describe something that can be built: the one motif, what it does from the beginning of the section to its end, where the camera is and how it moves, and what light or emptiness do where that matters. The picture must not merely illustrate the nouns of the sentence. Let it show what the words leave out: the consequence, the contradiction, the thing before anyone names it. Let motifs come back changed, so that the pictures tell a story of their own. Writing in the picture only where it does what the voice cannot, then with the exact words in „…“, few of them, in the language of the channel. No faces of real people, no brands, nothing that would have to be filmed.
  What builds well: silhouettes of people (standing, walking, sitting, kneeling, falling), a crowd, puppet strings, a cage, doors, corridors, stairs, rooms, a city, a road, the sea, mountains, a forest, the moon, a tree, a wall that cracks, an eye, a candle, coins, cards, a page, clocks and hourglasses, chess boards, dominoes, mazes, scales, networks, maps, timelines, numbers that run, charts, lines and writing that draw themselves. Anything else can be painted, but a painted picture stands still in itself: it can be moved, lit, cut, or disappear, and no more. So no play of faces, no hands doing something step by step, no fights.
- ton: what one hears besides the voice, in German, one short sentence: the mood of the music or the place where it stops, one or two sounds that come from the picture. Silence is the strongest means there is. Use it where the weight lies, and rarely.`;

const PLANNING = `Before a word is written, work out how this film is built. The plan is read by the person who makes the video and by whoever writes the script afterwards, so it has to decide things instead of praising them.

Every video of this channel is built anew. YouTube takes the income away from channels whose videos could be swapped for one another, and viewers notice it even earlier. So do not reach for a form into which any subject would fit (opening, three examples, twist, lesson). Look at what this material does all by itself. Who wants something here, and what stands in the way? What gets worse with every answer? What could the viewer be made to do, to bet, to give up? What is the one thing in it that moves? Out of that comes a form that only this story could have. If your plan would work just as well for another title, it is not finished.
Below may stand how the last videos of this channel were built. This one has to differ from them in how it begins, in what drives it forward and in how it ends, not only in its subject.

Decide what the viewer learns when, and above all what they do not know yet. Every part answers one question and leaves the next one open, and each needs a reason to stand exactly there: change two parts round, and it should no longer work. Give the parts the time they deserve. The first is often the shortest, and the last is never the longest.
Use only what the sources carry. Where there are none, the film is a story, a thought experiment or a point of view, and the plan is built for that.`;

const WRITING = `You are writing the script from the plan. The plan decides what is told and when. How it is told is your work: find the sentence, the detail, the picture. If a better idea comes to you while writing, take it, as long as the parts still fit together.
When something has been written already, go on exactly where it stops, in the same voice and with the same tension. Do not introduce anything a second time, do not sum up what was said, and do not repeat phrases, comparisons or pictures, unless one comes back on purpose and changed.
Keep to the number of words you are asked for, within about a tenth. If a part does not need them, it was not thought through deeply enough: go further into the scene instead of adding more of the same.
Before you answer, read it through once with the ears of somebody who is tired and has their thumb on the screen. Wherever they would leave, write it again.`;

const READING = `You are the editor who reads this script before it is recorded. You are on the side of the viewer, and you respect the person who made it. Say only what is worth changing, the most important thing first, eight notes at most. A good script gets two notes or none. Do not invent problems, and do not praise.
Look for these things:
- hook: do the first ten seconds keep the promise of title and thumbnail, and would somebody stay?
- faden: is there always an open question? Does a passage hang in the air, does a jump lack its reason, is something resolved that was never opened, or opened and forgotten? Is the turn earned, does the ending answer the beginning?
- laenge: where does it drag? Which passage could go without anyone missing it?
- wiederholung: the same thought, the same picture, the same trick of phrasing once more. (Phrases that are repeated word for word have been counted already, leave those out.)
- fakt: claims, numbers, studies, quotations or real people that no source given here supports.
- werbung: something, above all in the first minute, that would cost the video its ads.
Each note belongs to exactly one section and says in one German sentence what is wrong there and what that does to the viewer. "quote" is the exact passage in that section, copied letter by letter and as short as possible, or null when the note is about the whole section or its picture. "wish" is the request to a writer that would solve it, in German, concrete, or null when only the person can decide it. When you speak about another section, write its id in double square brackets, like [[s12]], never its number.`;

const TALKING = `This is the conversation about the script. The person can speak about all of it or about a single section.
A change consists of single steps. Name only the sections that really change, and give only the fields that change. Everything you do not name stays exactly as it is, so never repeat an unchanged section. For a change of tone or length throughout, change the sections that need it, not each one for the sake of it.
- edit: new content for the section "id". text, bild, ton: the complete new field, or null when it stays as it is. When the words change so much that the picture no longer fits, change the picture as well.
- insert: a new section with text, bild and ton, at "where". Several at the same place come in the order in which you list them. "part": when a new part of the film begins with it, the name of that part.
- delete: takes the section "id" out. - move: puts the section "id" to "where".
- part: a part of the film begins with the section "id" and is called "part", or no part begins there any more ("part" null).
To split a section, edit it and insert the rest after it. To join two, edit the first and delete the second.
Sections are given by id. When you talk about them in your answer, use the number the person sees, such as SEC. 1.4. Never write ids there.`;

/* ---------- the shapes ---------- */

const plan = ({ obj, list, str, int }) => obj({
  question: str('The one question that carries the video, as the viewer would ask it. German'),
  promise: str('What title and thumbnail promise, and with what the first sentences keep it. German, one or two sentences'),
  form: str('How this film is built, and why this material wants exactly that. German, two to four sentences'),
  turn: str('What turns everything round, and what has quietly prepared it before. German, one or two sentences'),
  ending: str('What it ends on. German, one or two sentences'),
  motif: str('What runs through the pictures, and how it has changed by the end. German, one or two sentences'),
  different: str('What sets this apart from the last videos of the channel. German, one sentence'),
  parts: list(obj({ name: str('Name of the part in the language of the channel, one to five words. Viewers may read it as a chapter, so it gives nothing away'), what: str('What happens in it. German, one to three sentences'), tells: str('What the viewer knows afterwards. German, one sentence'), keeps: str('Which question stays open or opens here. German, one sentence, empty for the last part'), seconds: int('How long it is') }), 'In the order in which they are told. As many as the story needs, a short upright video has exactly one'),
});
const section = ({ obj, str }) => obj({ text: str('What is spoken'), bild: str('What is seen, German'), ton: str('What is heard besides the voice, German') });
const written = s => s.obj({ parts: s.list(s.obj({ name: s.str('Name of the part as in the plan, or a better one'), sections: s.list(section(s)) }), 'The parts you were asked for, in their order') });
const found = ({ obj, list, str, one, or }) => obj({ notes: list(obj({ section: str('The id of the section'), kind: one(['hook', 'faden', 'laenge', 'wiederholung', 'fakt', 'werbung']), problem: str('One German sentence'), quote: or(str('The exact passage')), wish: or(str('The request that would solve it, German')) }), 'The most important one first. Empty when nothing is wrong') });
const offered = ({ obj, list, str, one, or }) => obj({
  label: str('What changes, in German, two to six words, without section numbers'),
  changes: list(obj({ do: one(['edit', 'insert', 'delete', 'move', 'part']), id: or(str('The section it is about, null for insert')), where: or(obj({ side: one(['before', 'after']), id: str('The section beside it') })), text: or(str()), bild: or(str()), ton: or(str()), part: or(str()) })),
});

/* ---------- small things ---------- */

const line = t => String(t || '').replace(/\s+/g, ' ').trim();
// What the voice shall say: without directions, names of speakers and dashes, which a voice stumbles over
const say = t => String(t || '').replace(/\r/g, '').replace(/^\s*(narrator|voice ?over|speaker|sprecher(?:in)?|erzähler(?:in)?)\s*:\s*/i, '').replace(/\[[^\]\n]*\]/g, ' ').replace(/[,;]?\s*—\s*/g, ', ').replace(/^, /, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/ ([,.!?])/g, '$1').trim();
const plainly = t => String(t || '').replace(/\r/g, '').trim();
const min = s => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
// JSON of which only the beginning has arrived, as far as it can be read. null while nothing can
function half(t) {
  const open = [], cuts = []; let str = false, esc = false;
  for (let k = 0; k < t.length; k++) { const c = t[k]; if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; } else if (c === '"') str = true; else if (c === '{' || c === '[') { open.push(c); cuts.push([k + 1, open.join('')]); } else if (c === '}' || c === ']') open.pop(); else if (c === ',') cuts.push([k, open.join('')]); }
  const close = (s, l) => s + [...l].reverse().map(c => c === '{' ? '}' : ']').join('');
  for (const s of [str ? t.replace(/\\(u[0-9a-f]{0,3})?$/i, '') + '"' : t, ...cuts.slice(-3).reverse()]) try { return typeof s === 'string' ? JSON.parse(close(s, open.join(''))) : JSON.parse(close(t.slice(0, s[0]), s[1])); } catch { /* a little less of it */ }
  return null;
}

module.exports = host => {
  const { newId, fault } = host, of = id => host.work.get(id).script || {}, put = (id, more) => host.work.change(id, w => { w.script = { ...w.script, ...more }; });
  const wanted = i => i.target > 0 ? i.target : TARGET[i.kind] || TARGET.long, isShort = i => i.kind === 'clip';

  /* ---------- what goes along with a question ---------- */

  // The thumbnail, so that the beginning can keep what it promises
  async function thumbnail(i) {
    if (!host.pictureFile(i.cover)) return [];
    try { const b = Buffer.from(host.fit(await host.readPicture(i.cover), 700)); return [{ type: 'image', source: { type: 'base64', media_type: b[0] === 0x89 ? 'image/png' : 'image/jpeg', data: b.toString('base64') } }, { type: 'text', text: 'This is the thumbnail.' }]; } catch { return []; }
  }
  const told = p => [`Question: ${p.question}`, `Promise: ${p.promise}`, `How it is built: ${p.form}`, `The turn: ${p.turn}`, `The ending: ${p.ending}`, `Through the pictures: ${p.motif}`, ...p.parts.map((x, k) => `Part ${k + 1}, "${x.name}", about ${x.seconds} seconds: ${x.what} Afterwards the viewer knows: ${x.tells}${x.keeps ? ` Open: ${x.keeps}` : ''}`)].join('\n');
  // How the last videos of the same channel were built, so that this one gets a build of its own. Those without a plan are told by their beginning and end
  function before(i) {
    const c = host.channelOf(i)?.id, list = host.data.all.items.filter(x => x.id !== i.id && x.kind === i.kind && !x.parent && host.channelOf(x)?.id === c).map(x => { const s = of(x.id), secs = Secs.numbered(Secs.secsOf(x)).filter(s => s.text.trim()); return { x, plan: s.plan, secs, at: s.plan?.at || Date.parse(x.made || 0) || 0 }; });
    return list.filter(l => l.plan || l.secs.length > 2).sort((a, b) => b.at - a.at).slice(0, 6).map(({ x, plan: p, secs }) => `"${x.title}": ` + (p ? `${p.form} Turn: ${p.turn} Ending: ${p.ending}` : '') + (secs.length ? ` It begins: „${line(secs[0].text).slice(0, 220)}“${p ? '' : ` It ends: „${line(secs.at(-1).text).slice(-180)}“`}` : ''));
  }
  // The script as Claude reads it: ids to name sections by, numbers as the person sees them, and how long each one is
  const shown = secs => Secs.timed(secs).map(s => `${s.first && s.chap != null ? `## Part ${s.part}${s.chap ? `: ${s.chap}` : ''}\n` : ''}[id ${s.id}, ${s.name}, ${s.words} words, ${Math.round(s.dur)} s, begins at ${min(s.at)}]\ntext: ${s.text}\nbild: ${s.bild || '(empty)'}\nton: ${s.ton || '(empty)'}`).join('\n\n');
  const length = secs => { const n = Secs.words(secs.map(s => s.text).join(' ')); return `${n} words, ${min(n / WPM * 60)} at ${WPM} words a minute`; };
  // Shows what is being written, but not with every letter
  const watch = (ctx, make) => { let last = 0; return all => { if (Date.now() - last < REST) return; const v = half(all); if (v) { last = Date.now(); ctx.live(make(v)); } }; };

  /* ---------- writing ---------- */

  // What was asked for must have come: parts with a time that adds up to the length somebody wanted
  function settle(p, i, target) {
    let parts = p.parts.filter(x => line(x.name) || line(x.what)).slice(0, 14); if (!parts.length) throw fault('later', 'Der Plan kam leer zurück.');
    if (isShort(i) && parts.length > 1) parts = [{ name: '', what: parts.map(x => line(x.what)).join(' '), tells: line(parts.at(-1).tells), keeps: '', seconds: target }];
    const sum = parts.reduce((n, x) => n + Math.max(5, x.seconds), 0); return { ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'string' ? plainly(v) : v])), at: host.clock(), parts: parts.map(x => ({ name: line(x.name), what: plainly(x.what), tells: line(x.tells), keeps: line(x.keeps), seconds: Math.max(5, Math.round(Math.max(5, x.seconds) * target / sum)) })) };
  }
  const flatten = d => d.parts.flatMap(p => p.secs.map((s, k) => k || d.plan.parts.length < 2 ? s : { id: s.id, chap: p.name, ...s }));
  async function write(job, ctx) {
    const id = job.item, { run } = job.input, i = host.item(id); if (!i) return; host.need(i, 'idee');
    const draft = () => of(id).draft; if (draft()?.run !== run) put(id, { ...(draft()?.parts.length && { dropped: draft() }), draft: { run, at: host.clock(), target: job.input.target || wanted(i), wish: job.input.wish || '', plan: null, parts: [], done: false } });
    const { target, wish } = draft(), total = Math.round(target / 60 * WPM), secs = Secs.secsOf(i), shape = host.shape;
    const known = [host.facts({ ...i, target }), wish && `What the person wants this time: ${wish}`, !Secs.blank(secs) && `There is a script already. The person asks for a new one, so do not retell it. Lines that are plainly their own and strong may live on. The old one:\n${Secs.numbered(secs).map(s => s.text).filter(Boolean).join('\n\n')}`].filter(Boolean).join('\n\n');

    if (!draft().plan) {
      ctx.say('Denkt sich den Aufbau aus', .02); const past = before(i);
      const { value } = await host.think(i, { what: 'script:plan', for: 'skript', system: [CRAFT, ADS, PLANNING], effort: 'high', ctx, schema: plan(shape), onText: watch(ctx, v => ({ plan: v })),
        messages: [{ role: 'user', content: [...await thumbnail(i), { type: 'text', text: `${known}\n\n${past.length ? `How the last videos of this channel were built:\n${past.map(t => '- ' + t).join('\n')}` : 'This is the first script of the channel that you see.'}\n\nPlan this video. It shall be ${min(target)} long, that is about ${total} spoken words.${isShort(i) ? ' It is a short upright video: one single movement from the first word to the last, one part. The first sentence has to stop a thumb, and the end may lead back into the beginning.' : ''}` }] }] });
      ctx.check(); put(id, { draft: { ...draft(), plan: settle(value, i, target) } });
    }
    for (let round = 0; draft().parts.length < draft().plan.parts.length; round++) {
      const { plan: p, parts } = draft(), n = parts.length, done = flatten(draft()), count = Secs.words(done.map(s => s.text).join(' ')); if (round > p.parts.length + 2) throw fault('refused', 'Das Skript wurde nicht fertig. Versuche es noch einmal.');
      // Whatever is left of the length is shared out anew, so that a part that became too long does not make the whole video too long
      const rest = p.parts.slice(n), share = Math.max(rest.length * 15, total - count) / rest.reduce((a, x) => a + x.seconds, 0), size = rest.map(x => Math.max(12, Math.round(x.seconds * share))); let take = 1, sum = size[0]; while (take < rest.length && sum + size[take] <= AT_ONCE) sum += size[take++];
      ctx.say(p.parts.length < 2 || take === p.parts.length ? 'Schreibt' : take > 1 ? `Schreibt Teil ${n + 1} bis ${n + take} von ${p.parts.length}` : `Schreibt Teil ${n + 1} von ${p.parts.length}`, .08 + .9 * Math.min(1, count / total));
      const ask = `Write ${p.parts.length < 2 ? 'the whole script' : take === p.parts.length ? 'the whole script, all its parts' : `${take > 1 ? `the parts ${n + 1} to ${n + take}` : `part ${n + 1}`} now`}, about ${sum} spoken words${take > 1 ? ` (${size.slice(0, take).map((w, k) => `part ${n + k + 1}: ${w}`).join(', ')})` : ''}.${n + take < p.parts.length ? ' The story goes on after that, so do not bring it to an end.' : ' With that it ends.'}`;
      const { value } = await host.think(i, { what: 'script:write', for: 'skript', system: [CRAFT, ADS, SECTION, WRITING], effort: 'high', max: 48000, ctx, schema: written(shape), onText: watch(ctx, v => ({ n, parts: v.parts })),
        messages: `${known}\n\nThe plan:\n${told(p)}\n\n${done.length ? `Written so far (${count} words):\n${shown(done)}\n\n` : ''}${ask}` });
      ctx.check(); const fresh = clean(value.parts, take, rest); if (!fresh.length) throw fault('later', 'Dieser Teil kam leer zurück.');
      put(id, { draft: { ...draft(), parts: [...parts, ...fresh] } }); ctx.live(null);
    }
    put(id, { draft: { ...draft(), done: true } });
    // Where nothing stood, nothing can be lost: it goes straight in. Otherwise it waits for a yes
    const all = flatten(draft()); let free = false; host.change(id, x => { if (Secs.blank(Secs.secsOf(x))) { free = true; Secs.put(x, all); } }); if (free) put(id, { plan: draft().plan, draft: null, notes: [], checked: null });
    return { taken: free };
  }
  // No empty sections, no directions in the spoken text, every one with an id. More parts than asked for belong to the last one
  function clean(list, take, plan) {
    const parts = list.map(p => ({ name: line(p.name), secs: p.sections.map(s => ({ id: Secs.newId(), text: say(s.text), bild: plainly(s.bild), ton: plainly(s.ton) })).filter(s => s.text) })).filter(p => p.secs.length);
    if (parts.length > take) parts.splice(take - 1, parts.length, { name: parts[take - 1].name, secs: parts.slice(take - 1).flatMap(p => p.secs) }); return parts.map((p, k) => ({ ...p, name: p.name || plan[k].name }));
  }
  const free = id => { if (host.jobs.running('script', id)) throw fault('busy', 'Es wird gerade noch geschrieben.'); };

  /* ---------- reading ---------- */

  async function read(job, ctx) {
    const i = host.item(job.item); if (!i) return; const secs = Secs.secsOf(i); if (Secs.blank(secs)) return;
    const counted = Secs.flaws(secs), nr = new Map(Secs.numbered(secs).map(s => [s.id, s])); ctx.say('Liest das Skript');
    const { value } = await host.think(i, { what: 'script:check', for: 'skript', system: [CRAFT, ADS, READING], effort: 'high', ctx, schema: found(host.shape), messages: [{ role: 'user', content: [...await thumbnail(i), { type: 'text', text: `${host.facts(i)}\n\nThe script has ${length(secs)}.\n\n${shown(secs)}${counted.length ? `\n\nAlready counted, leave these out:\n${counted.map(n => n.quote ? `- ${n.sec} repeats "${n.quote}" from ${n.with}` : `- ${n.sec} is too long for one picture`).join('\n')}` : ''}` }] }] });
    const now = host.item(i.id); if (!now) return; const seen = new Set(), notes = value.notes.slice(0, 8).flatMap(n => {
      const s = nr.get(line(n.section).replace(/^id /, '')), text = line(n.problem).replace(/\[\[(?:id )?([^\]]+)\]\]/g, (_, id) => nr.has(id) ? `[[${id}]]` : 'eine andere Stelle'); if (!s || !text || seen.has(s.id + text)) return []; seen.add(s.id + text);
      const quote = n.quote && s.text.includes(n.quote.trim()) ? n.quote.trim() : null; return [{ sec: s.id, kind: n.kind, text, ...(quote ? { quote } : { print: Secs.print(s) }), ...(n.wish?.trim() && { wish: line(n.wish) }) }];
    });
    put(i.id, { notes: [...notes, ...counted].map(n => ({ id: newId(), ...n })), checked: { at: host.clock(), print: Secs.print({ text: JSON.stringify(secs) }) } });
  }

  /* ---------- the script as a file ---------- */

  let row = Promise.resolve(); const timers = new Map(), print = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 12);
  function page(i) {
    const secs = Secs.timed(Secs.secsOf(i)), n = secs.reduce((n, s) => n + s.words, 0), many = secs.some(s => s.chap != null);
    return [`# ${i.title || 'Ohne Titel'}`, `${min(n / WPM * 60)} Minuten, ${n} Wörter`, ...secs.flatMap(s => [many && s.first && `## ${s.chap || `Teil ${s.part}`}`, `### ${s.name} (${min(s.at)})`, s.text.trim(), s.bild && `**Bild:** ${s.bild.trim()}`, s.ton && `**Ton:** ${s.ton.trim()}`]), i.sources?.length && `## Quellen\n\n${i.sources.map(s => `- ${[s.claim, s.title, s.url].filter(Boolean).join(', ')}`).join('\n')}`].filter(Boolean).join('\n\n') + '\n';
  }
  // Follows the script. The file is written over in its place, only what somebody has changed in it by hand is put aside first
  async function file(id) {
    const i = host.item(id); if (!i || Secs.blank(Secs.secsOf(i)) || !(host.allowed(i, 'skript') || (host.folder.of(i) && fs.existsSync(host.folder.of(i))))) return;
    const name = Secs.fileName(i, null, 'SKRIPT', 'md'), text = page(i), md = of(id).md; let rel = md?.file;
    if (rel && rel !== `Skript/${name}` && host.folder.has(i, rel)) { host.folder.rename(i, [[rel, `Skript/${name}`]]); rel = of(id).md.file; }
    const there = rel && host.folder.has(i, rel) ? String(await host.folder.read(i, rel)) : null; if (there === text) return;
    if (there != null && print(there) === md.print) { const p = host.folder.path(i, rel); fs.writeFileSync(p + '.neu', text); fs.renameSync(p + '.neu', p); } else rel = await host.folder.write(i, 'Skript', name, Buffer.from(text));
    put(id, { md: { file: rel, print: print(text) } });
  }
  const soon = id => { clearTimeout(timers.get(id)); timers.set(id, setTimeout(() => { timers.delete(id); row = row.then(() => file(id)).catch(e => console.error(e)); }, host.calm * 1.5)); }; // after folder.follow, which may rename it
  const filed = i => JSON.stringify([i.title, i.topic, i.secs, i.script, i.sources, !!i.ok?.skript]);

  /* ---------- talking ---------- */

  // The steps Claude proposes, as far as they make sense, each with how it was. A step beside the section one talks about is left out
  function steps(secs, list, about) {
    const by = new Map(secs.map(s => [s.id, s])), at = secs.findIndex(s => s.id === about?.id), only = at >= 0 && about.id, out = [], gone = new Set();
    const beside = w => !only || w.id === only || (w.side === 'after' && secs[at - 1]?.id === w.id) || (w.side === 'before' && secs[at + 1]?.id === w.id);
    for (const c of list) {
      const s = by.get(line(c.id).replace(/^id /, '')), where = c.where && by.has(line(c.where.id)) ? { to: line(c.where.id), side: c.where.side } : null;
      if (c.do === 'insert') { const text = say(c.text), x = { text, bild: plainly(c.bild), ton: plainly(c.ton) }; if (Secs.blank([x]) || (where && !beside({ id: where.to, side: where.side }))) continue; out.push({ do: 'insert', id: Secs.newId(), s: x, ...(c.part?.trim() && { chap: line(c.part) }), ...(where || { to: only || secs.at(-1)?.id || null, side: 'after' }) }); continue; }
      if (!s || gone.has(s.id) || (only && s.id !== only)) continue;
      if (c.do === 'edit') {
        const now = Object.fromEntries(Secs.FIELDS.filter(f => c[f] != null).map(f => [f, f === 'text' ? say(c[f]) : plainly(c[f])]).filter(([f, v]) => v !== (s[f] || ''))); if (!Object.keys(now).length || Secs.blank([{ ...s, ...now }])) continue;
        const old = out.find(o => o.do === 'edit' && o.id === s.id), was = Object.fromEntries(Object.keys(now).map(f => [f, s[f] || ''])); if (old) { Object.assign(old.now, now); Object.assign(old.was, was); } else out.push({ do: 'edit', id: s.id, was, now });
      } else if (c.do === 'delete') { gone.add(s.id); out.splice(0, out.length, ...out.filter(o => o.id !== s.id), { do: 'delete', id: s.id, was: Object.fromEntries(Secs.FIELDS.map(f => [f, s[f] || ''])) }); }
      else if (c.do === 'move') { if (where && where.to !== s.id) out.push({ do: 'move', id: s.id, ...where }); }
      else { const chap = c.part == null ? null : line(c.part); if (chap !== (s.chap ?? null)) out.push({ do: 'part', id: s.id, was: s.chap ?? null, chap }); }
    }
    return out;
  }
  const desk = {
    for: 'skript', system: [CRAFT, SECTION, TALKING], schema: offered(host.shape),
    context(i, w, about) {
      const secs = Secs.secsOf(i), s = about && Secs.numbered(secs).find(s => s.id === about.id), { plan: p, notes = [] } = w.script || {}, open = notes.filter(n => n.text && Secs.holds(n, secs));
      return [host.facts(i), `Now it has ${length(secs)}.`, p && `How it was planned:\n${told(p)}`, `The script as it stands now:\n${Secs.blank(secs) ? '(still empty)' : shown(secs)}`, open.length && `Open notes of the last reading:\n${open.map(n => `- ${n.sec}: ${n.text}`).join('\n')}`,
        s && `The last message is only about the section with the id ${s.id}, which is ${s.name}. Change this one alone. New sections directly beside it are fine, for example when it is split.`].filter(Boolean).join('\n\n');
    },
    offer(i, v, ctx, about) { const secs = Secs.secsOf(i), changes = steps(secs, v.changes, about); return changes.length ? { id: newId(), label: line(v.label).slice(0, 80) || 'Skript geändert', changes, order: secs.map(s => s.id) } : null; },
    // What the person has written meanwhile stays. If nothing else is left, nothing happens and the proposal stays open
    apply(i, offer) {
      let r; host.change(i.id, x => { const l = Secs.secsOf(x); r = Secs.change(l, offer.changes, offer.order); if (r.left.length < offer.changes.length || r.secs !== l) Secs.put(x, r.secs); });
      const note = w => { const m = w.chats.skript?.find(m => m.offer?.id === offer.id); if (m) m.offer.left = r.left; };
      if (r && r.left.length === offer.changes.length && same(r.secs, Secs.secsOf(i))) { host.work.change(i.id, w => { w.past.skript?.shift(); }); throw fault('gone', 'Das hast du inzwischen selbst geändert. Dein Text bleibt, frag die Engine noch einmal.'); }
      host.work.change(i.id, note);
    },
    snapshot: i => ({ secs: Secs.secsOf(i), plan: of(i.id).plan || null }),
    restore(i, d) {
      host.change(i.id, x => { Secs.put(x, d.secs); if (d.ok) x.ok = { ...x.ok, skript: d.ok }; }); put(i.id, { plan: d.plan || null, ...(d.draft && !of(i.id).draft && !host.jobs.running('script', i.id) && { draft: d.draft }) });
    },
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  return {
    jobs: { script: { lane: 'ki', run: write }, 'script-check': { lane: 'ki', run: read } },
    asks: {
      // Writes a new script, or goes on with the one that was begun. x: { target, wish, on }
      write(id, { target, wish, on } = {}) {
        const i = host.item(id); if (!i) return null; const d = of(id).draft; target = Math.round(target) > 4 ? Math.min(7200, Math.round(target)) : wanted(i); if (!on && target !== i.target) host.change(id, x => { x.target = target; });
        return host.jobs.add({ kind: 'script', title: 'Skript', item: id, step: 'skript', input: on && d && !d.done ? { run: d.run } : { run: newId(), target, wish: line(wish).slice(0, 1500) } });
      },
      // The new script takes the place of the old one, which stays as a version. It has not been read by the person yet, so the approval of the old one does not count for it
      take(id) {
        free(id); const i = host.item(id), d = of(id).draft; if (!i || !d?.parts.length) return null;
        const v = host.work.keep(id, 'skript', 'Neues Skript', { ...desk.snapshot(i), draft: d, ...(i.ok?.skript && { ok: i.ok.skript }) }); host.change(id, x => { Secs.put(x, flatten(d)); if (x.ok?.skript) x.ok = { ...x.ok, skript: null }; }); put(id, { plan: d.plan, draft: null, notes: [], checked: null }); return v;
      },
      drop(id) { free(id); const d = of(id).draft; for (const j of host.jobs.list.filter(j => j.kind === 'script' && j.item === id)) host.jobs.stop(j.id); if (d) put(id, { draft: null, dropped: d }); }, undrop(id) { const s = of(id); if (s.dropped && !s.draft) put(id, { draft: s.dropped, dropped: null }); },
      check: id => host.item(id) && host.jobs.add({ kind: 'script-check', title: 'Prüfung', item: id, step: 'skript', quiet: true }),
      // A note goes into the conversation. As soon as the section changes after that, it counts as settled
      ask(id, note, text, about) { const i = host.item(id), s = i && Secs.secsOf(i).find(s => s.id === about?.id); if (!s) return; put(id, { notes: (of(id).notes || []).map(n => n.id === note ? { ...n, asked: Secs.print(s) } : n) }); host.chats.send(id, 'skript', text, about); },
      // The person has settled a note. Without an id the whole list goes
      settle(id, note) { const s = of(id); put(id, note ? { notes: (s.notes || []).filter(n => n.id !== note) } : { notes: [], checked: null }); },
    },
    chat: { skript: desk },
    changed(was, now) { if (!was || filed(was) !== filed(now)) soon(now.id); },
    start() { for (const i of host.data.all.items) if (host.allowed(i, 'skript') || host.work.get(i.id).folder) soon(i.id); },
    half, page, flatten,
  };
};
