// Step "Verpackung": the thumbnails, and the text below the video.
// Claude is the art director. It writes a recipe (`spec`, see app/js/draw/thumb.js), the image model paints the picture without any writing, the studio sets
// the words on it and does crop and light. Because the recipe of every version is kept, a wish changes only the part it means.
// w.covers: [{ id, nr, at, cover, base, spec, title, label?, file?, own?, hand?, auto?, was? }]. base: what was painted, without writing. own: a picture of the person,
// spec is null then. hand: changed by hand. auto: made without being asked. was: names its picture had before a change by hand. file: the finished one in the project folder.
// Which version is in use stands in the entry: cover, base, and drawn === cover as long as nobody has chosen it.
const crypto = require('node:crypto'), { WATCH } = require('../rules.js'), { wish } = require('../../images.js');
const FONTS = ['Playfair Display', 'Cormorant Garamond', 'Bodoni Moda', 'Instrument Serif', 'Anton', 'Archivo Black'], PLACES = ['top left', 'top center', 'top right', 'middle left', 'center', 'middle right', 'bottom left', 'bottom center', 'bottom right'];
const DAY = 864e5, SESSION = 30 * 6e4, WPM = 150, AUTOS = 3;

/* ---------- what Claude has to know ---------- */

const CRAFT = `You are the art director for the thumbnails of a video channel. You do not paint yourself, you write a recipe: an image model paints the picture without any writing, and the app sets the words on it as real type and does crop and light. So the words are always sharp and spelled right, and every part can be changed on its own.

WHAT A THUMBNAIL HAS TO DO
It is looked at for half a second, most often 168 by 94 pixels small on a phone, between others that want the same click. So: one subject, large, with an outline one recognises as a shadow. One light. One question. Whatever needs a second look is left out.
The viewer reads title and thumbnail as one sentence, so the two share the work. The picture shows the moment the title only hints at, or the one detail that makes the title strange. A picture that merely illustrates the words of the title is wasted, one that gives the answer away as well. It may promise only what the video keeps.
Look for the picture by asking what a stranger would see who opens the door at the one moment that matters here. A concrete thing with something wrong about it beats a symbol: an empty chair at a laid table, a coat still swinging on its hook. The pictures everybody thinks of first are the ones everybody has already seen: glowing brains, puzzle pieces, half-lit masks, a figure before a huge moon, a man at a crossroads, question marks, arrows, shocked faces. Take the second or third idea, unless the style of the channel asks for the first.
${WATCH}

THE WORDS IN THE PICTURE
None to four short words in the language of the channel. They add what neither title nor picture says: a time, a number, half a sentence somebody speaks, the cold other side of the thought. They never repeat a word of the title, never sum up, never name the genre. One word is often the best. When the picture is stronger alone, leave them empty. Test: read title and words after each other. If one of the two could go without loss, the words are wrong.

TYPE
Playfair Display: heavy, literary, elegant, good in upper and lower case. Bodoni Moda: colder, sharper, fashion and fate. Cormorant Garamond and Instrument Serif: quiet and fine, only large and with one to three words. Anton: tall, narrow, loud, in capitals. Archivo Black: broad, blunt, modern, in capitals or lower case.
The style of the channel names its typefaces. Stay with them, so that a viewer recognises the channel before reading.
size is the height of the capitals in percent of the shorter side of the picture. One word: 24 to 34. Two or three: 18 to 26. Four: 15 to 20. Under 14 nobody can read it on a phone.
The writing stands where the picture is empty, never on a face or on the subject. In a wide picture the corner at the bottom right is covered by the length of the video. In an upright one buttons cover the right edge of the lower half and the title the lowest fifth, so there the words stand at the top or in the middle.
White on dark, or black on light. One colour. Another one only when the style of the channel has it.

THE PROMPT FOR THE IMAGE MODEL
Plain English, 60 to 120 words, whole sentences, as one would describe a photograph to somebody who cannot see it. It listens most to the beginning, so begin with the subject: what it is, what it does, on which side it stands and how much of the frame it fills, at least half of the height. Then the place, the light (where it comes from, how hard, what stays dark), distance and lens, surface and grain, the look the channel has. Then the empty side, and what it consists of: "the left half is smooth dark plaster". The words will stand there, so it has to be calm and of one tone.
Describe only what can be seen, and only what is there. The model has no ear for "no" and "without", it paints what it reads: say "a bare wall", "a closed door", "an empty street". Quotation marks, and things that usually carry writing (signs, books, newspapers, screens, clock faces, labels), end up as garbled letters, so keep them out of the picture or turned away. Close hands, crowds, several faces and mirrors go wrong, so does more than one idea at a time.
People stay anonymous, seen from behind, as a silhouette or with the face in shadow, unless the style of the channel shows faces. Nobody real, no brand, no known character. Everyone is clothed and unhurt, a threat is shown by what is about to happen, never by wounds or weapons on somebody.`;

const CHANGES = `CHANGING A RECIPE
You change a thumbnail by listing only the parts that shall be different. Whatever you do not list stays exactly as it is, so never list a part that stays. Each change names one part and its new value, written as text:
words: the words in the picture. With a line break where a line has to end, otherwise the app breaks them itself. Empty takes the writing away.
font: ${FONTS.join(', ')}.
size: height of the capitals in percent of the shorter side, 8 to 45.
place: ${PLACES.join(', ')}.
color: like #ffffff.
zoom: 100 shows the whole painting, 130 goes closer. Above 140 it gets soft, then rework is better.
focus: the point that zoom moves to the middle, as percent from the left and from the top: 70 40.
flip: yes or no, whether the painting is mirrored.
bright and contrast: 100 is as painted, 75 clearly darker or softer, 125 clearly lighter or harder.
vignette: 0 to 100, how dark the edges get.
shade: 0 to 100, how dark it is behind the writing. The app darkens as much as reading needs by itself, set it only when somebody wants more.
repaint: a new picture. The value is the whole prompt for the image model.
rework: the picture painted again with the present one as its model, for things inside the picture: a larger figure, another coat, something gone, light from the other side. The value is the whole prompt again. It begins with "The same photograph as the reference image", then says what is different, then what stays.
grey: yes for black and white, no for colour. Only together with repaint or rework.
Painting uses up a small daily allowance and always changes a little of everything. Take the smallest change that does what is meant: less text is words, darker is bright or vignette, a little closer is zoom, more room for the writing is place, zoom or flip. Paint only when the content of the picture itself has to change.`;

const TALK = `YOU ARE TALKING ABOUT THE THUMBNAIL
You see the one in use now, exactly as it stands in the feed, and its recipe. "changes" holds the parts to change, "label" says in two to five German words what is different ("Weniger Text", "Dunkler", "Figur größer"). If several things are asked for, put them all into one proposal.
What the person means counts more than what they say: "zu voll" can mean fewer words or a calmer picture, look at it and decide, and say in one sentence what you did. If they want something altogether different, find a new direction by the rules above and repaint.
A picture marked as their own was chosen by them. You may set words on it and change crop and light, but repaint only when they ask for another picture.
If they ask for other titles, put up to five into "titles": they are added to their list of variants, nothing is replaced. Otherwise leave it empty.`;

const CHECK = `YOU LOOK AT WHAT CAME OUT
This is your own design, painted and set, as it would go online. Judge it the way a stranger sees it, small and for half a second, and correct only what is wrong: words on the subject or on something restless, subject and words on the same side, writing too small or too large for its place, a subject too small or cut off, a picture so dark that nothing can be recognised on a phone, black writing where white is needed. Often the place, a flip or a slight zoom is enough. Use repaint only when the painting itself is spoiled: garbled letters in it, a body that is wrong, the subject missing. Leave the words themselves alone. If it is good, answer with an empty list, that is the usual case.`;

const TEXT = `You write the text below a YouTube video.
The first two lines are all that most people ever see, in search and under the player before they unfold it, so they are the ones that count: up to about 200 characters together, starting with the thought itself, in the words somebody would type who is looking for it. Not a summary of the title, no "In this video", no greeting, no question that answers itself, no call to subscribe.
Below that two to four short paragraphs: what the video is about and why it matters, close to the script, with the names and terms people search for where they fit naturally. No new facts, no promises the video does not keep, no lists of keywords.
Chapters: a name for the parts of the video, for somebody who decides where to jump in. Three to eight, two to six words each, concrete, without giving the ending away. Name each by the id of the section it begins with. If the script already has chapters, begin yours where they begin. The first one begins with the first section. The app works out the times and adds the sources itself, so write neither of them.
Hashtags: none to three, only words people really follow. Without the # sign.
Write in the language of the channel, plainly, without emojis, dashes for effect, or exclamation marks. "chapters_word" and "sources_word" are the headings for chapters and sources in that language.`;
const SHORT = `You write the caption of a short upright video. One or two short sentences in the language of the channel, together under 150 characters, that work before the video starts: they add a thought or open a question the video answers, instead of repeating its title or its first line. No "Watch till the end", no emojis, no exclamation marks, no call to follow. Hashtags: none to three, only words people really follow, without the # sign.`;

/* ---------- recipes ---------- */

const num = (v, a, b, d) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? Math.min(b, Math.max(a, Math.round(n * 10) / 10)) : d; };
const color = (v, d) => { const m = /#([0-9a-f]{6}|[0-9a-f]{3})\b/i.exec(v || ''); return !m ? d : '#' + (m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]).toLowerCase(); };
const spot = p => { const [, v, h] = /^(top|middle|bottom)?\s*(left|center|right)?$/.exec(p) || []; return { valign: v || 'middle', align: h || 'center' }; }, placeOf = t => t.valign === 'middle' && t.align === 'center' ? 'center' : `${t.valign} ${t.align}`;
const lines = (t, max = 80) => String(t || '').replace(/["“”„«»]/g, '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, max);
const prompt = t => String(t || '').replace(/["“”„«»]/g, '').replace(/\s+/g, ' ').trim().slice(0, 2400);
const seed = () => crypto.randomInt(1, 2 ** 31), plain = look => ({ name: '', idea: '', picture: null, crop: { zoom: 100, x: 50, y: 50, flip: false }, light: { bright: 100, contrast: 100, vignette: 0, shade: 0 }, text: { words: '', font: look.font, size: 20, align: 'left', valign: 'middle', x: null, y: null, color: look.ink } });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Changes from Claude become a new recipe. Only what is named is touched, everything else stays as it was. What makes no sense is left out.
// Answers { spec, paint: 'new' | 'like' | null, touched: the parts }
function change(spec, list, { not = [] } = {}) {
  const s = structuredClone(spec), t = s.text, c = s.crop, l = s.light, yes = v => /^(yes|true|ja|1)$/i.test(String(v).trim()), touched = []; let paint = null, grey = null;
  const set = {
    words: v => { t.words = lines(v); }, font: v => { const f = FONTS.find(f => f.toLowerCase() === v.trim().toLowerCase()); if (f) t.font = f; }, size: v => { t.size = num(v, 6, 45, t.size); }, color: v => { t.color = color(v, t.color); },
    place: v => { const p = v.trim().toLowerCase(); if (PLACES.includes(p)) Object.assign(t, spot(p), { x: null, y: null }); },
    zoom: v => { c.zoom = num(v, 100, 220, c.zoom); }, focus: v => { const [x, y] = v.match(/\d+(\.\d+)?/g) || []; c.x = num(x, 0, 100, c.x); c.y = num(y, 0, 100, c.y); }, flip: v => { c.flip = yes(v); },
    bright: v => { l.bright = num(v, 40, 170, l.bright); }, contrast: v => { l.contrast = num(v, 40, 170, l.contrast); }, vignette: v => { l.vignette = num(v, 0, 100, l.vignette); }, shade: v => { l.shade = num(v, 0, 100, l.shade); },
    repaint: v => { if (prompt(v)) { paint = 'new'; s.picture = { ...s.picture, prompt: prompt(v), seed: seed() }; } }, rework: v => { if (prompt(v) && paint !== 'new') { paint = 'like'; s.picture = { ...s.picture, prompt: prompt(v), seed: seed() }; } }, grey: v => { grey = yes(v); },
  };
  for (const { part, value } of list || []) if (Object.hasOwn(set, part) && !not.includes(part)) { set[part](String(value ?? '')); touched.push(part); }
  if (paint) { if (grey != null) s.picture.grey = grey; s.picture.grey ??= false; if (paint === 'new' && !touched.includes('zoom') && !touched.includes('focus')) s.crop = { zoom: 100, x: 50, y: 50, flip: false }; } // a new painting is composed anew, the old crop means nothing to it
  return { spec: s, paint, touched };
}
// What comes from the page is taken apart and put together again, the picture itself it cannot change
function hand(was, x) {
  const t = x?.text || {}, c = x?.crop || {}, l = x?.light || {}, w = was, one = (v, l, d) => l.includes(v) ? v : d, at = (v, d) => v === null ? null : v === undefined ? d : num(v, -20, 120, null);
  return { ...w, crop: { zoom: num(c.zoom, 100, 220, w.crop.zoom), x: num(c.x, 0, 100, w.crop.x), y: num(c.y, 0, 100, w.crop.y), flip: typeof c.flip === 'boolean' ? c.flip : w.crop.flip }, light: { bright: num(l.bright, 40, 170, w.light.bright), contrast: num(l.contrast, 40, 170, w.light.contrast), vignette: num(l.vignette, 0, 100, w.light.vignette), shade: num(l.shade, 0, 100, w.light.shade) },
    text: { words: typeof t.words === 'string' ? lines(t.words, 200) : w.text.words, font: one(t.font, FONTS, w.text.font), size: num(t.size, 4, 60, w.text.size), align: one(t.align, ['left', 'center', 'right'], w.text.align), valign: one(t.valign, ['top', 'middle', 'bottom'], w.text.valign), x: at(t.x, w.text.x), y: at(t.y, w.text.y), color: color(t.color, w.text.color) } };
}
const said = ({ text: t, crop: c, light: l, picture: p }) => [`words: ${t.words.replace(/\n/g, ' / ') || '(none)'}`, `font: ${t.font}`, `size: ${t.size}`, `place: ${placeOf(t)}${t.x != null || t.y != null ? ' (moved by hand)' : ''}`, `color: ${t.color}`, `zoom: ${c.zoom}`, `focus: ${c.x} ${c.y}`, `flip: ${c.flip ? 'yes' : 'no'}`, `bright: ${l.bright}`, `contrast: ${l.contrast}`, `vignette: ${l.vignette}`, `shade: ${l.shade}`, p ? `painted from: ${p.prompt}\ngrey: ${p.grey ? 'yes' : 'no'}` : 'painted from: nothing, the picture is the person\'s own'].join('\n');

// Whether two titles tell something different. A corrected word is no reason for a new picture
const tokens = t => new Set(String(t || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []), far = (a, b) => { const x = tokens(a), y = tokens(b); let n = 0; for (const w of x) if (y.has(w)) n++; return n < Math.max(x.size, y.size) / 2; };
const repeats = (words, title) => { const w = tokens(words), t = tokens(title); return w.size > 0 && [...w].every(x => t.has(x)); };

/* ---------- chapters ---------- */

const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; }, STAMP = /^(?:\d+:)?\d?\d:\d\d(?=\s)/;

module.exports = host => {
  const { obj, list, str, int, one } = host.shape, { Secs, newId, fault } = host, soon = new Map(), turns = new Map(), begun = new Set(), rec = id => host.work.get(id), busy = (kind, id) => host.jobs.running(kind, id);
  const CHANGE = obj({ part: one(['words', 'font', 'size', 'place', 'color', 'zoom', 'focus', 'flip', 'bright', 'contrast', 'vignette', 'shade', 'repaint', 'rework', 'grey']), value: str('The new value of this part, as text') });
  const DIRECTION = obj({ idea: str('One short German sentence for the person: what can be seen and why somebody clicks'), name: str('Two to four German words that name this direction'), prompt: str('The picture for the image model, in English'), words: str('The words in the picture, empty for none'), font: one(FONTS), size: int('Height of the capitals in percent of the shorter side'), place: one(PLACES), color: str('Colour of the words, like #ffffff'), vignette: int('How dark the edges get, 0 to 100, usually 20 to 45') });

  const ready = () => host.claude.on && host.images.on, up = i => i.kind === 'clip', size = i => up(i) ? [720, 1280] : [1280, 720], look = i => host.teach.look(host.channelOf(i)?.id);
  // Whether this entry has the step at all: a video, or a Short that is not cut from one
  const mine = i => ['idea', 'work'].includes(i.state) && !!i.title?.trim() && (!up(i) || !i.parent && !i.quote && !i.tasks?.moment?.some(t => t.done));
  const has = (c, name) => !!name && (c.cover === name || !!c.was?.includes(name)), version = i => rec(i.id).covers.find(c => c.cover === i.cover) || rec(i.id).covers.find(c => has(c, i.cover)) || null;
  // Nobody has chosen a picture yet, so the engine may put one there
  const open = i => mine(i) && (!i.cover || i.drawn === i.cover) && !host.allowed(i, 'idee') && !(i.cover && i.tasks?.verpackung?.some(t => t.t === 'Bild gewählt' && t.done));
  // The title a picture has to go with. As long as only a topic stands there, it is the one the engine recommends (parts/idea.js), so the picture fits already when it is taken
  const topical = i => !!i.topic && i.title === i.topic && !i.ok?.idee && !(i.titles?.length > 1 && i.titles.includes(i.title)) && !i.tasks?.verpackung?.some(t => t.t === 'Titel gewählt' && t.done), aim = i => { const r = topical(i) && rec(i.id).titles?.[0]; return r && r.topic === i.topic && r.list?.[0]?.title || i.title; };

  /* ---------- versions ---------- */

  const add = (id, c) => host.work.change(id, w => { const old = w.covers.find(x => x.id === c.id || (c.cover && x.cover === c.cover)); if (old) return old; const x = { nr: Math.max(0, ...w.covers.map(x => x.nr || 0)) + 1, at: host.clock(), ...c }; w.covers.push(x); return x; });
  const put = (id, c, chosen) => { const i = host.item(id); if (!chosen || i?.drawn === i?.cover) aside(i); host.change(id, i => { i.cover = c.cover; if (c.own) delete i.base; else i.base = c.base; if (chosen) delete i.drawn; else i.drawn = c.cover; delete i.paint; }); };
  // A picture of the person's own is a version like the others, so it can be brought back
  function own(i) { if (i.cover && i.drawn !== i.cover) aside(i); }
  function aside(i) { if (i?.cover?.startsWith('asset:') && !rec(i.id).covers.some(c => has(c, i.cover))) add(i.id, { id: newId(), cover: i.cover, base: i.cover, spec: null, own: true, title: i.title, ...(i.drawn === i.cover && { label: 'Bisheriges Bild' }) }); }
  // The finished pictures for the project folder: every version of what is being made. An idea gets a folder when somebody chooses a picture for it. One after the other
  function files(id) {
    const run = async () => {
      for (const { id: k } of rec(id).covers) {
        const i = host.item(id), c = rec(id).covers.find(c => c.id === k); if (!i || !c || c.file || !(i.state === 'work' || (c.cover === i.cover && i.drawn !== i.cover))) continue;
        try {
          const bytes = c.own ? (await render(i, c.base, plain(look(i)))).bytes : await host.readPicture(c.cover), file = await host.folder.write(i, 'Thumbnail', Secs.fileName(i, null, `THUMBNAIL ${c.nr}`, 'jpg'), bytes);
          host.work.change(id, w => { const x = w.covers.find(x => x.id === k); if (x && x.cover === c.cover) x.file = file; });
        } catch (e) { if (e.code === 'ENOENT') { later('files', id, host.calm * 4, () => files(id)); return; } if (!['stopped', 'later'].includes(e.kind)) console.error(e); } // the folder was just taking another name
      }
    }, p = (turns.get(id) || Promise.resolve()).then(run, run); turns.set(id, p); return p;
  }
  // Something shall happen to an entry in a while. A second call moves it
  function later(what, id, ms, fn) { const k = what + id; clearTimeout(soon.get(k)); const t = setTimeout(() => { soon.delete(k); fn(); }, ms); t.unref?.(); soon.set(k, t); }

  /* ---------- making one ---------- */

  const image = b => ({ type: 'image', source: { type: 'base64', media_type: b[0] === 0x89 ? 'image/png' : b[0] === 0x52 ? 'image/webp' : 'image/jpeg', data: Buffer.from(b).toString('base64') } }), text = t => ({ type: 'text', text: t });
  const house = i => { const l = look(i); return `Typefaces of the channel: ${l.font}, beside it ${l.second}. Ink ${l.ink}, ground ${l.paper}${l.accent && l.accent !== l.ink ? `, accent ${l.accent}` : ''}. ${l.bw ? 'Pictures are black and white.' : 'Pictures are in colour.'}\nShape: ${up(i) ? 'upright, 9:16' : 'wide, 16:9'}.`; };
  const before = i => { const w = rec(i.id), l = w.covers.filter(c => c.spec); return l.length ? `Versions there are:\n${l.map(c => { const r = w.rates.find(r => r.step === 'verpackung' && r.ref === c.id); return `${c.nr}. ${c.label || c.spec.name || 'Version'}${c.cover === i.cover ? ' (in use)' : ''}: ${c.spec.idea || ''}${c.spec.text.words ? ` Words: ${c.spec.text.words.replace(/\n/g, ' ')}.` : ' No words.'}${r ? ` The person ${r.v > 0 ? 'likes' : 'does not like'} it${r.note ? `: ${r.note}` : ''}.` : ''}`; }).join('\n')}` : ''; };
  async function style(i) { const c = host.channelOf(i)?.id, get = async (like, n) => (await host.teach.pictures(c, like).catch(() => [])).slice(0, n), yes = await get(true, 4), no = await get(false, 2); return [...(yes.length ? [text('Thumbnails that show the style of this channel, for look and mood, not to be copied:'), ...yes.map(b => image(host.fit(b, 640)))] : []), ...(no.length ? [text('And how it shall not look:'), ...no.map(b => image(host.fit(b, 640)))] : [])]; }

  // n directions as recipes. refused: a prompt the image model did not want to paint
  async function directions(i, n, ctx, refused) {
    const ask = refused ? `The image model refused to paint this: ${refused}\nFind one direction with the same tension that shows nobody hurt, undressed or in danger.` : n > 1 ? `Design ${n} thumbnails for this video that really are different directions: another subject, another moment, another composition each, and the words on other places. Not three variations of one idea, and none of the versions there are.` : 'Design one thumbnail for this video. Think of several directions, then give the strongest.';
    const { value } = await host.think(i, { what: 'thumbnail', for: 'verpackung', system: CRAFT, messages: [{ role: 'user', content: [...await style(i), text([host.facts({ ...i, title: aim(i) }, { script: true }), house(i), before(i), ask].filter(Boolean).join('\n\n'))] }], schema: obj({ directions: list(DIRECTION, `Exactly ${n}`) }), ctx });
    const l = look(i), out = value.directions.filter(d => prompt(d.prompt)).slice(0, n).map(d => { const s = plain(l), w = lines(d.words, 48); return { ...s, name: lines(d.name, 60), idea: lines(d.idea, 240), picture: { prompt: prompt(d.prompt), seed: seed(), grey: !!l.bw }, light: { ...s.light, vignette: num(d.vignette, 0, 80, 30) }, text: { ...s.text, words: tokens(w).size > 6 || repeats(w, aim(i)) ? '' : w, font: d.font, size: num(d.size, 12, 40, 20), ...spot(d.place), color: color(d.color, l.ink) } }; });
    if (!out.length) throw fault('later', 'Claude hat kein Bild entworfen.'); return out;
  }
  // The picture without writing, a little larger than needed: it costs the same and leaves room for getting closer. Answers 'asset:…'
  async function paint(i, p, from, signal) {
    const [w, h] = up(i) ? [864, 1536] : [1536, 864], bw = p.grey && !/black.and.white|monochrome/i.test(p.prompt) ? ' Black and white photograph.' : '', refs = from ? [await host.readPicture(from)] : [];
    const b = await host.paint({ prompt: `${p.prompt.replace(/([^.!?])$/, '$1.')}${bw} All surfaces are plain and unmarked.`, w, h, seed: p.seed, refs, signal }); return host.savePicture(p.grey ? host.grey(b) : b);
  }
  const render = (i, base, spec, signal) => { const [w, h] = size(i), url = host.pictureUrl(base); if (!url) throw fault('gone', 'Auf dieses Bild lässt sich nichts schreiben. Wähle es noch einmal aus.'); return host.studio.run('thumb', { url, spec, w, h }, { signal }); };
  // Claude looks at what came out and corrects what is wrong. Only a help: when it fails, the picture is good enough as it is
  async function check(i, x, bytes, ctx) {
    try {
      const { value } = await host.think(i, { what: 'thumbnail check', for: 'verpackung', effort: 'low', system: [CRAFT, CHANGES, CHECK], messages: [{ role: 'user', content: [text([host.facts({ ...i, title: x.title || i.title }), house(i), `The recipe:\n${said(x.spec)}`].join('\n\n')), image(host.fit(bytes, 768)), text('Is anything wrong with it?')] }], schema: obj({ changes: list(CHANGE) }), ctx });
      return change(x.spec, value.changes, { not: ['words', 'font', 'rework', ...(x.not || [])] });
    } catch (e) { if (e.kind === 'stopped') throw e; return { spec: x.spec, paint: null, touched: [] }; }
  }
  // From a recipe to a finished picture. x: { spec, base?, seen?, not? }, keep(x) remembers how far it has come, so that nothing is painted twice
  async function finish(i, x, ctx, keep = () => {}) {
    if (!x.base) { x.base = await paint(i, x.spec.picture, null, ctx.signal); keep(x); } ctx.check?.();
    let r = await render(i, x.base, x.spec, ctx.signal);
    if (!x.seen) {
      const n = await check(i, x, r.bytes, ctx); ctx.check?.(); x.seen = true;
      if (n.paint) try { const base = await paint(i, n.spec.picture, null, ctx.signal); Object.assign(x, { base, spec: n.spec }); } catch (e) { if (e.kind === 'stopped') throw e; } else x.spec = n.spec;
      if (n.touched.length) { keep(x); r = await render(i, x.base, x.spec, ctx.signal); }
    }
    return { ...x, cover: host.savePicture(r.bytes) };
  }

  async function run(job, ctx) {
    const { n = 1, auto } = job.input || {}, id = job.item, sketches = () => rec(id).making?.[job.id]; let i = host.item(id); if (!i) return null;
    const note = fn => host.work.change(id, w => { fn((w.making ||= {})[job.id] ||= [], w.making); });
    if (!sketches()) {
      if (auto && !open(i)) return null; if (!host.images.on) throw fault('login', 'Cloudflare ist noch nicht verbunden, von dort kommen die Bilder.', { service: 'bilder' }); // before Claude is paid for a design nobody can paint
      ctx.say(n > 1 ? 'Entwirft drei Richtungen' : 'Entwirft das Bild'); const title = aim(i), l = await directions(i, n, ctx); ctx.check();
      note((s, all) => { for (const k in all) if (!host.jobs.find(k)) delete all[k]; s.push(...l.map(spec => ({ id: newId(), spec, title }))); });
    }
    const all = sketches().map(x => structuredClone(x)), errs = []; let made = 0; const tell = () => ctx.say(n > 1 ? `Malt ${Math.min(made + 1, n)} von ${n}` : 'Malt das Bild', (made + .3 + n - all.length) / (n + .3)); tell();
    await Promise.all(all.map(async x => {
      const keep = x => { ctx.check(); note(s => { const k = s.findIndex(y => y.id === x.id); if (k >= 0) s[k] = structuredClone(x); }); };
      for (;;) try {
        const d = await finish(i, x, ctx, keep); ctx.check(); i = host.item(id); if (!i) return;
        const c = add(id, { id: x.id, cover: d.cover, base: d.base, spec: d.spec, title: x.title, ...(auto && { auto: true }) }); note(s => { const k = s.findIndex(y => y.id === x.id); if (k >= 0) s.splice(k, 1); });
        if (open(i) && (!i.base || i.paint || (n === 1 && (!auto || far(version(i)?.title, aim(i)))))) put(id, c); made++; tell(); return;
      } catch (e) {
        if (e.kind !== 'refused' || x.mild || !x.spec.picture) { errs.push(e); return; }
        try { const [spec] = await directions(i, 1, ctx, x.spec.picture.prompt); Object.assign(x, { spec, mild: true }); delete x.base; keep(x); } catch (e) { errs.push(e); return; }
      }
    }));
    files(id); const e = errs.find(e => e.kind !== 'refused') || (!made && errs[0]); if (e) throw e;
    host.work.change(id, w => { delete w.making?.[job.id]; }); if (auto) renew(id); return { made };
  }

  const begin = (id, n, auto) => host.jobs.add({ kind: 'cover', title: n > 1 ? 'Drei neue Richtungen' : 'Thumbnail', item: id, step: 'verpackung', input: { n, ...(auto && { auto: true }) }, key: `cover ${id}` });
  const untouched = id => !rec(id).covers.length && !host.jobs.list.some(j => j.kind === 'cover' && j.item === id);
  // The first picture of a new entry. While the engine is still looking for titles it waits a moment, a title says more than a topic
  function first(id, tries = 0) {
    later('first', id, host.calm, () => {
      const i = host.item(id); if (!i || !open(i) || !ready() || !untouched(id)) return;
      if (tries < 100 && host.jobs.list.some(j => j.item === id && j.step === 'idee' && (j.state === 'running' || (j.state === 'waiting' && !j.error)))) first(id, tries + 1); else begin(id, 1, true);
    });
  }
  // The title says something else now, and the picture in use is still the one the engine made by itself: a new one, the old one stays.
  // While somebody types, every letter moves it. When there is one for this title already, that one comes back
  function renew(id) {
    later('renew', id, host.calm * 4, () => { const i = host.item(id), c = i && i.base && open(i) && version(i); if (!c?.spec?.picture || !far(c.title, aim(i)) || busy('cover', id)) return;
      const auto = rec(id).covers.filter(c => c.auto), there = auto.findLast(c => !far(c.title, aim(i))); if (there) put(id, there); else if (ready() && auto.length < AUTOS) begin(id, 1, true); });
  }

  /* ---------- the text below the video ---------- */

  // Where every section begins. From its scene, else its recording, else from the number of its words, then all times are only rough
  function times(i, w = rec(i.id)) {
    let at = 0, rough = false; const l = Secs.secsOf(i).map(s => { const take = Secs.takeOf(w, s), scene = Secs.sceneOf(w, s), dur = scene?.dur > 0 && (!take || scene.take === take.id) ? scene.dur : take?.dur > 0 ? take.dur + (take.gap || 0) : 0; if (!dur || Secs.oldTake(w, s)) rough = true; const x = { id: s.id, chap: s.chap, at }; at += dur || Math.max(1, Secs.words(s.text) / WPM * 60); return x; }); return { l, dur: at, rough };
  }
  // Rules of YouTube: the first at 0:00, at least three, each at least ten seconds long. Otherwise none
  function chapters(i, names) {
    const { l, dur, rough } = times(i), known = new Map(names.map(c => [c.id, c.name])), out = []; if (!l.length) return { lines: [], rough };
    for (const [k, s] of l.entries()) { const at = Math.round(s.at), name = known.get(s.id) || (!k && (s.chap || i.title)); if (name && (!out.length || at - out.at(-1).at >= 10)) out.push({ at, id: s.id, name }); }
    while (out.length > 1 && Math.floor(dur) - out.at(-1).at < 10) out.pop(); return { lines: out.length < 3 ? [] : out, rough };
  }
  const flat = (t, max) => String(t || '').replace(/[<>]/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max), tags = l => (l || []).map(t => String(t).replace(/[^\p{L}\p{N}_]/gu, '')).filter(Boolean).slice(0, 3).map(t => '#' + t).join(' ');
  async function describe(job, ctx) {
    const i = host.item(job.item); if (!i) return null; const parent = i.parent && host.item(i.parent); let words, names = [];
    const facts = [host.facts(i, { script: true }), i.quote && `Said in it: ${i.quote}`, parent && `Cut from the video: ${parent.title}`, version(i)?.spec?.text.words && `Words in the thumbnail: ${version(i).spec.text.words}`].filter(Boolean).join('\n');
    if (up(i)) { const { value: v } = await host.think(i, { what: 'caption', for: 'titel', effort: 'low', system: SHORT, messages: facts, schema: obj({ text: str('The caption'), tags: list(str()) }), ctx }); words = [flat(v.text, 600), tags(v.tags)].filter(Boolean).join('\n'); }
    else {
      const { value: v } = await host.think(i, { what: 'description', for: 'titel', system: TEXT, messages: facts, schema: obj({ lead: str('The first two lines'), more: str('What follows, with empty lines between paragraphs'), chapters: list(obj({ id: str('id of the section it begins with'), name: str() })), chapters_word: str(), sources_word: str(), tags: list(str()) }), ctx });
      names = v.chapters.map(c => ({ id: c.id, name: flat(c.name, 80).replace(/\n/g, ' ').replace(STAMP, '').trim() })).filter(c => c.name && Secs.secsOf(i).some(s => s.id === c.id)); const ch = chapters(i, names).lines, seen = new Set(), src = (i.sources || []).filter(s => s.url && !seen.has(s.url) && seen.add(s.url));
      words = [flat(v.lead, 400), flat(v.more, 2600), ch.length && `${flat(v.chapters_word, 40).replace(/:$/, '') || 'Chapters'}:\n${ch.map(c => `${clock(c.at)} ${c.name}`).join('\n')}`, src.length && `${flat(v.sources_word, 40).replace(/:$/, '') || 'Sources'}:\n${src.map(s => [flat(s.title, 160), s.url].filter(Boolean).join(': ')).join('\n')}`, tags(v.tags)].filter(Boolean).join('\n\n').slice(0, 5000);
    }
    ctx.check(); const free = !host.item(i.id)?.desc?.trim(), x = { id: newId(), at: host.clock(), text: words, chapters: names, open: !free }; if (!words) throw fault('later', 'Claude hat nichts geschrieben.');
    host.work.change(i.id, w => { w.text = x; }); if (free) say(i.id, x); return null; // what somebody has written stays, then this is only a proposal beside it
  }
  function say(id, x) { host.change(id, i => { i.desc = x.text; }); host.tick(id, 'upload', 'Beschreibung'); host.tick(id, 'upload', 'Text zum Clip'); const c = chapters(host.item(id), x.chapters); if (c.lines.length && !c.rough) host.tick(id, 'upload', 'Kapitelmarken'); }
  // The chapter lines in the text as it stands now, with the times they should have by now: whatever else was changed by hand stays
  function timed(id) {
    const i = host.item(id), x = rec(id).text; if (!i?.desc || !x?.chapters?.length) return null; const { lines: l, rough } = chapters(i, x.chapters), at = new Map(l.map(c => [c.name, clock(c.at)])); let n = 0;
    const desc = i.desc.split('\n').map(s => { const m = STAMP.exec(s), name = m && s.slice(m[0].length).trim(); if (!m || !at.has(name)) return s; n++; return at.get(name) + s.slice(m[0].length); }).join('\n'); return n ? { desc, rough, off: desc !== i.desc } : null;
  }

  /* ---------- what the host asks for ---------- */

  const find = (id, cid) => { const c = rec(id).covers.find(c => c.id === cid); if (!host.item(id) || !c) throw fault('gone', 'Diese Fassung gibt es nicht mehr.'); return c; };
  function choose(id, c) { put(id, c, true); host.tick(id, 'verpackung', 'Bild gewählt'); files(id); }

  return {
    jobs: { cover: { lane: 'ki', run }, describe: { lane: 'ki', run: describe } },
    // While the engine is at it, or has made one, the painter of placeholders has nothing to do here
    covers: i => mine(i) && (!i.cover || !!i.paint) && ready() && (soon.has('first' + i.id) || busy('cover', i.id) || rec(i.id).covers.length > 0),
    asks: {
      // Somebody looks at the step: what has no picture of its own yet gets one, a picture of the person's becomes a version
      open: id => { const i = host.item(id); if (!i || !host.claude.on) return; own(i); for (const c of rec(id).covers) if (c.due) settle(id, c.id).catch(e => console.error(e)); if (rec(id).covers.some(c => !c.file)) files(id); if (open(i) && ready() && untouched(id) && !soon.has('first' + id) && !begun.has(id)) { begun.add(id); begin(id, 1, true); } }, // once, whoever stops it does not want it
      make: (id, n) => { if (host.item(id)) begin(id, n === 3 ? 3 : 1); },
      choose: (id, cid) => choose(id, find(id, cid)),
      // Changed by hand: { crop, light, text }. The first change makes a version of its own, the next ones within half an hour belong to it. Answers its id
      hand: async (id, cid, x) => {
        const c = find(id, cid), i = host.item(id), spec = hand(c.spec || plain(look(i)), x), on = c.hand && host.clock() - c.at < SESSION; if (c.spec && same(spec, c.spec)) return c.id;
        const v = on ? c : add(id, { id: newId(), base: c.base, spec, title: i.title, label: c.own ? 'Mit Schrift' : 'Von Hand', hand: true }); host.work.change(id, w => { Object.assign(w.covers.find(x => x.id === v.id), { spec, due: true }); }); await settle(id, v.id); return v.id;
      },
      describe: id => { if (host.item(id)) host.jobs.add({ kind: 'describe', title: up(host.item(id)) ? 'Text' : 'Beschreibung', item: id, step: 'upload' }); },
      // Takes or drops the proposal beside the text. Taking answers what stood there before
      text: (id, yes) => { const x = rec(id).text, was = host.item(id)?.desc || ''; if (!x?.open) return null; host.work.change(id, w => { w.text.open = false; }); if (yes) say(id, x); return yes ? was : null; },
      times: id => { const t = timed(id); return t && { rough: t.rough, off: t.off }; },
      retime: id => { const t = timed(id), was = host.item(id)?.desc; if (!t) return null; host.change(id, i => { i.desc = t.desc; }); if (!t.rough) host.tick(id, 'upload', 'Kapitelmarken'); return was; },
    },
    chat: { verpackung: {
      system: [CRAFT, CHANGES, TALK], schema: obj({ label: str('Two to five German words that say what is different'), changes: list(CHANGE, 'Only the parts that shall be different'), titles: list(str(), 'New titles, only when asked for') }),
      context: async i => {
        const c = version(i), b = i.cover?.startsWith('asset:') && await host.readPicture(i.cover).catch(() => null);
        return [text(`<now>\n${[host.facts(i, { script: true }), i.titles?.length > 1 && `Title variants: ${i.titles.join(' | ')}`, house(i), before(i), !b ? 'There is no picture yet, so a proposal needs repaint.' : c?.spec ? `The recipe of the one in use:\n${said(c.spec)}` : i.drawn === i.cover ? 'The picture in use is only a placeholder. A proposal needs repaint.' : `The picture in use was chosen by the person, it is their own. Its recipe:\n${said(plain(look(i)))}`].filter(Boolean).join('\n\n')}\n</now>`), ...(b ? [text('The thumbnail in use now:'), image(host.fit(b, 960))] : [])];
      },
      offer: async (i, v, ctx) => {
        const c = version(i), titles = [...new Set((v.titles || []).map(t => lines(t, 120).replace(/\n/g, ' ')))].filter(t => t && !i.titles?.includes(t)).slice(0, 5), was = c?.spec || plain(look(i)), base = c?.base || (i.drawn !== i.cover && host.pictureUrl(i.cover) ? i.cover : null); let list = v.changes || [];
        if (list.length && !base && !list.some(x => x.part === 'repaint')) list = [...list, { part: 'repaint', value: wish(i) }];
        const n = change(was, list), label = lines(v.label, 60).replace(/\n/g, ' ') || 'Neue Fassung'; if (n.paint && n.spec.picture && !was.picture && !list.some(x => x.part === 'grey')) n.spec.picture.grey = !!look(i).bw;
        const more = titles.length && { titles }; if (same(n.spec, was)) return titles.length ? { label: lines(v.label, 60) || 'Weitere Titel', titles } : null;
        if (!n.paint) return { label, base, spec: n.spec, cover: host.savePicture((await render(i, base, n.spec, ctx.signal)).bytes), ...more };
        ctx.say?.('Malt das Bild'); n.spec.name = label; if (n.paint === 'like' && base) { const b = await paint(i, n.spec.picture, base, ctx.signal); return { label, base: b, spec: n.spec, cover: host.savePicture((await render(i, b, n.spec, ctx.signal)).bytes), ...more }; }
        n.spec.idea = ''; const d = await finish(i, { spec: n.spec, not: n.touched }, ctx); return { label, base: d.base, spec: d.spec, cover: d.cover, ...more };
      },
      apply: (i, o) => {
        if (o.titles) host.change(i.id, x => { x.titles = [...new Set([...(x.titles || [x.title]), ...o.titles])]; }); if (!o.cover) return;
        own(i); choose(i.id, add(i.id, { id: newId(), cover: o.cover, base: o.base, spec: o.spec, label: o.label, title: i.title }));
      },
      snapshot: i => ({ cover: i.cover || null, base: i.base || null, drawn: i.drawn || null, titles: i.titles || null, version: structuredClone(version(i)) }),
      restore: (i, d) => {
        if (d.version && d.cover === d.version.cover && !rec(i.id).covers.some(c => c.cover === d.cover)) { const { nr, file, was, ...v } = d.version; add(i.id, { ...v, id: newId() }); } // it was changed by hand since, so the way it was becomes a version again
        host.change(i.id, x => { x.cover = d.cover; for (const k of ['base', 'drawn']) if (d[k]) x[k] = d[k]; else delete x[k]; if (d.titles) x.titles = (x.titles || []).filter(t => t === x.title || d.titles.includes(t)); }); files(i.id);
      },
    } },
    changed(was, now) {
      if (!mine(now)) return; if (!was) { if (!now.cover && ready() && host.clock() - new Date(now.made) < 2 * DAY) first(now.id); return; }
      if (was.cover !== now.cover) { if (host.claude.on) own(now); if (now.base && version(now)?.base !== now.base) host.change(now.id, i => { delete i.base; }); } // the picture was replaced, so what lay under the old one is no longer true
      if (was.title !== now.title && now.base && now.drawn === now.cover) renew(now.id);
      if (now.paint && !was.paint && now.base && now.drawn === now.cover && ready() && !busy('cover', now.id)) begin(now.id, 1); // asked for on the iPhone
      if (now.base && now.drawn && !host.allowed(was, 'idee') && host.allowed(now, 'idee')) host.change(now.id, i => { delete i.drawn; }); // approved is as good as chosen
      if (was.state === 'idea' && now.state === 'work' && rec(now.id).covers.length) files(now.id);
    },
    // What was made shortly before the app was closed still waits for its first picture
    start() { for (const i of host.data.all.items) if (i.base && open(i)) renew(i.id); else if (!i.cover && ready() && mine(i) && host.clock() - new Date(i.made) < 2 * DAY && untouched(i.id)) first(i.id); },
  };

  // Sets a version that was changed by hand anew. When it was changed again meanwhile, the later one counts
  async function settle(id, cid) {
    const i = host.item(id), c = find(id, cid), spec = JSON.stringify(c.spec), { bytes } = await render(i, c.base, c.spec); if (JSON.stringify(rec(id).covers.find(x => x.id === cid)?.spec) !== spec || !host.item(id)) return;
    const cover = host.savePicture(bytes); host.work.change(id, w => { const x = w.covers.find(x => x.id === cid); if (x.cover) x.was = [...(x.was || []), x.cover].slice(-60); x.cover = cover; delete x.due; delete x.file; });
    put(id, rec(id).covers.find(x => x.id === cid), true); later('files', id, host.calm * 2, () => files(id));
  }
};
Object.assign(module.exports, { change, hand, far, plain });
