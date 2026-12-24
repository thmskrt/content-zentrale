// The pictures of a video: one animated scene for every section, planned as a whole, written by Claude as a script of lines
// (app/js/draw/scene-spec.js), drawn by the page as a preview and by the studio as a film. Pictures come from Cloudflare, music and sounds from ElevenLabs.
//
// A scene: { id, at, by: 'plan'|'look'|'chat'|'hand', why, spec, take, dur, file?, print? }
//   spec: see scene-spec.js, and pics: { [picture]: { file?, cut, own? } }, the pictures that this scene uses. take, dur: what it was fitted to, see refit()
//   file: its film, print: of what that film was made. A film that no longer fits its print is made anew before it is used
// w.cut: {
//   plan:  { at, concept, world, motif, rhythm, style, look, ideas: { [section]: text } },
//   pics:  [{ id, name, what, cut, like, seed, file?, fail?, own? }],      all pictures of this video, painted or brought along
//   todo:  [{ sec, again?, wish? }], of,       what is still to be made, survives a restart
//   look:  [scene]                             what Claude has not looked at yet }
// w.sound.music: [{ id, name, prompt, from, to, gain, dur, file?, fail?, own? }]
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const { kindOf, lengthOf } = require('../eleven.js'), Secs = require('../../../app/js/secs.js'), SceneSpec = require('../../../app/js/draw/scene-spec.js');
const { said, plain, SHAPES, AIR, LIGHT, BEATS, LIMIT } = SceneSpec, DRAW = path.join(__dirname, '../../../app/js/draw');
const GROUP = 5, WORDS = 240, SOUNDS = 40, OLD = .6;     // so many sections and words are written at once, so many different sounds a video gets at most, below that share of its words a scene is out of date
const MUSIC = [12, 180], GAIN = .25;                     // how long a piece of music is made, in seconds, and how loud it is. A longer stretch repeats it
const CUTS = { whole: 'fills the frame', figure: 'one thing or person, cut out, can be put anywhere', glow: 'only its light is kept (smoke, fire, stars), laid over what is behind', shadow: 'only its darkness is kept, as a silhouette' };

/* ---------- the craft ---------- */

const CRAFT = `You direct and animate the pictures of a narrated essay video. A voice speaks, and for every section of the script there is one animated scene. The scenes are drawn by code, so everything can move: layers in depth, a camera, drawn things in which something happens, moving type, light, air. The best films of this kind feel as if one person had thought about every cut. That is the bar.

What makes a scene:
- One idea that can be said in one sentence, and something that happens. At the beginning things stand one way, at the end another way: a window goes dark, the piece is moved, the threads are cut, the crowd disappears. A picture that only gets slowly larger is a slideshow, and that is the one thing this must never be.
- The picture does not repeat the sentence. It shows what the sentence means, or what it leaves out, or it says the opposite. When the voice says "chains", nobody needs a chain.
- The event lands on the word that carries it, not somewhere near it. Hang it on that word. What prepares it begins earlier and is quiet.
- Depth. Something far away, the subject, and now and then something close, dark and out of focus. Air and light between them. A flat arrangement in the middle of the frame looks like a slide.
- The camera needs a reason: closer means it gets serious or intimate, away reveals how things really are, sideways lets something pass, standing still builds tension. One movement in a shot, seldom two. Small and slow is usually right (zoom 1 to 1.2 over the whole shot), a large one is an event.
- Few things at once. One subject, one thing that happens, one light. What does not serve the idea goes. Empty black space is a means, not a gap to be filled.
- Writing is rare: in about every fourth scene, one to six words, never the whole sentence and never a caption of what one sees. It is there when a word deserves to be seen: the thesis, a number, a turn. Two pieces of writing at the same time are almost always one too many.

What makes a sequence:
- A visual world with a few things of its own that come back changed. The motif is introduced small, returns when it means something, and has been turned round by the end. That is stronger than something new every time.
- Rhythm. Long calm shots and then three quick ones. After something loud, something nearly empty. A question may be followed by a second of nothing (lead before the voice, hold after it). Not every scene has an effect: beats (punch, shake, flash, invert) are for the few moments that would be weaker without them, perhaps one in six scenes.
- Neighbours differ in size, place and movement, unless the second one goes on exactly where the first one stopped. Do not use the same drawn thing in two scenes in a row by accident. When a cut goes from one form to the same form (a moon, a coin, an eye), it holds the film together.
- The first ten seconds decide. The first scene moves from its first frame and shows something one wants to understand. Never begin with a title.
- Sounds are few and physical, one that one could record: a heavy door, a chess piece set down on wood, a single low bell. Most scenes have none, none has more than two. What the voice says is never drowned.

A section may last up to thirty seconds. Then it needs more than one shot, or one shot that develops in steps. Up to about seven seconds one shot is nearly always right. No shot under a second and a half, except in a deliberate volley.`;

const table = o => Object.entries(o).map(([k, v]) => `  ${k}: ${v}`).join('\n');
const MANUAL = `How a scene is written: line by line. A line begins with what it is, then come its settings, separated by semicolons. What you leave out keeps its usual value, so write only what matters.

scene; look film; lead 0; hold 0; leave cut
  The first line. lead: seconds of picture before the voice begins (up to 6), hold: seconds after it. leave: how the scene ends: ${SceneSpec.CLOSE.join(', ')}. Usually cut, because the next scene begins with a transition of its own if it wants one.
shot start; enter cut; ground paper; light 0; sway 40
  Begins a shot, everything below belongs to it until the next one. At most ${LIMIT.shots} shots, the first is "shot start". enter: ${SceneSpec.OPEN.join(', ')}, with its seconds behind it ("enter fade 0.6"). ground: ${SceneSpec.GROUNDS.join(', ')}: paper is the ground colour of the channel, ink its opposite, for a scene in negative. light: a soft light on the ground, "light 30 50 40" is strength and place. sway: how much the camera breathes, 0 to 100.
cam start; at 50 50; zoom 1; roll 0
  A place of the camera: what it looks at and how close. A second one makes the movement: "cam w4; over 6; at 56 48; zoom 1.3" begins at that word, takes 6 seconds and ends there. "over 99" goes on to the end of the shot. All movements begin and end softly.
picture p3; at 50 50; size 100; z .6; depth floor 50 48; flip; shadow
  A painted picture from the list. size 100 fills the height of the frame, whole pictures are best at 100 to 130. depth takes it apart so that the camera really moves into it: flat, floor (the lower half lies before one), tunnel (it leads into the depth at that place), front (what stands at that place comes forward). shadow: only its silhouette.
draw chess; at 50 50; size 60; v …; l … | …; act w3 1.6; tone ink
  A drawn thing from the list below. v: its numbers, l: its words or names. act: when its event happens, and in how many seconds. tone: ${SceneSpec.TONES.join(', ')}.
text You are the pawn.; at 50 20; size 9; width 80; align center; sans; caps; tone ink; mark pawn accent w3
  Writing in the typefaces of the channel. size is the height of a line: 5 is small, 9 usual, 14 large, 25 fills the frame with one word. enter: ${SceneSpec.WRITE.join(', ')} ("words": every word appears when it is spoken, if it is spoken here, and that is almost always the best). mark: brings out a word at a moment: ${SceneSpec.MARKS.join(', ')}.
air dust; amount 40; speed 40; wind 0
light spot; at 50 75; size 40; power 60; angle 0
beat w10 punch; power 60; secs 0.4
sound a heavy wooden door closing in a stone hall; on w4; secs 3; gain 0.6
  English, as one would describe it to a sound designer. on: when it begins.

Places are given in percent of the frame, 0 0 is the upper left corner. Sizes are in percent of the shorter side of the frame. Every picture, drawing, text and light may also have: turn (degrees), alpha (0 to 100), blur (0 to 100), z (depth: 0 is fixed to the screen like writing, .3 far away, 1 the subject, 1.6 to 2.4 close in front of the camera), from and to (when it is there), enter and leave (how it comes and goes), and movements: "move w4 2: x 70, size 40, alpha 0" begins at word 4, takes 2 seconds, and names only what changes. Up to ${LIMIT.moves} moves for one thing, up to ${LIMIT.layers} things in a shot. What stands further down lies in front.
enter for pictures and drawings: ${SceneSpec.ENTER.join(', ')}. leave: ${SceneSpec.LEAVES.join(', ')}. What is there from the first frame of a shot needs "enter cut", otherwise it fades in.
Moments: start, end, w12 (when the word with the number 12 is spoken), also w12+0.4 or end-1.5. In "from", "to", "act" and "move", start and end mean the shot. When you say w12, the picture follows every new recording by itself, so use words and not seconds wherever something belongs to a word.

Things that can be drawn (draw …). In brackets of the kind v: [..] stand the numbers in their order, l: [..] the words, written "l first | second":
${table(SHAPES)}
Landscapes, rooms, chess, crowd, dominoes, maze and corridor fill the frame and are places to be in: put them first, with "enter cut", and move the camera in them.
Air (air …):
${table(AIR)}
Light (light …):
${table(LIGHT)}
Beats (beat <moment> …):
${table(BEATS)}

Three scenes that work, so that you see the density. Do not copy them:

[Words: w0 Nobody w1 asks w2 where w3 you w4 want w5 to w6 stand.]
scene; hold 0.5
shot start
cam start; at 50 46; zoom 1.3
cam start; over 5; at 50 50; zoom 1
draw crowd; enter cut; v 6 9 5; act w3 1.2
air fog; amount 30; speed 15

[Words: w0 You w1 are w2 the w3 pawn.]
scene; lead 0.4; hold 0.9
shot start
cam start; at 50 52; zoom 1.1
cam start; over 99; at 50 50; zoom 1.45
draw chess; enter cut; v -18; l Pe2 | Pd2 | Ke1 | Qd1 | ke8 | qd8 | pd7 | rh8 | e2-e4; act w3 1.4
light only; at 50 58; size 46; power 0; move w3 1.2: power 80
text You are the pawn.; at 50 18; size 12
air dust; amount 30; speed 15
sound a wooden chess piece set down firmly on a board; on w3+0.9; secs 1.5; gain 0.7

[Words: w0 So w1 who w2 opens w3 the w4 door?]
scene; lead 0.6; hold 1.4
shot start; sway 20
cam start; zoom 1
cam start; over 99; at 50 53; zoom 1.2
draw door; enter cut; size 86; l person; act w4 1.8
air dust; amount 35; z 1.5
sound old heavy door slowly opening, long creak, large hall; on w4; secs 4; gain 0.5`;

const PLANNING = `Your task now: plan the pictures of the whole video before a single scene is written. Read the script to its end first.
Find the visual world in which this film takes place, and a motif that belongs to this subject alone. Decide where it is quiet, where it is fast, where for a moment there is nothing at all, where the motif returns and what has become of it. The person has written for each section what they see there ("Picture") and hear ("Sound"): these are their ideas, keep to them wherever they work as moving pictures, and lift them where they are only an illustration.
Two things make the pictures: what can be drawn by code (see the list, it moves best and costs nothing), and painted pictures. Painted pictures are for faces of places and things that code cannot draw: a hotel at night, a throne in the rain, a hand above a table. There are few of them, so each should be good for several scenes: seen from afar the first time, close the second time, as a shadow the third. Never plan a painted picture for something the list can draw.
A picture is described in English for a painter who only sees what is there: the subject first, then where it stands, what surrounds it, where the light comes from. No names of artists, no writing in it, nothing that must "not" be there.`;

const LOOKING = `You see stills out of finished scenes, four moments of each in a row, with the number of the section and the second. Look at them like an editor before the film goes out. You are looking for what is really wrong: writing that is cut off, too small to read, or lies on top of something that makes it unreadable, two things that cover each other by accident, a subject that is out of the frame or tiny in an empty one, a scene that is the same in all four stills although something should happen, a frame that is black although something should be there, a drawn thing that contradicts what is said.
What is merely a matter of taste stays as it is. Most scenes are fine, then you leave them out. For each one that is not, write the whole scene anew with the defect repaired and everything else kept.`;

const TALKING = `This is the conversation about the pictures, the sounds and the music of the video. The person sees every scene as a moving preview and tells you what should be different. The words are not changed here: for that there is the step „Skript“.
Change only the scenes the wish is about. A wish about one scene changes that scene and no other. When it is about the whole video ("calmer", "less writing"), name every scene that needs something and leave the others out.
For every scene you change, write its whole script anew, with everything in it that shall stay the way it was, letter by letter. Only what you leave as it is stays as it is.
Use the pictures there are. Ask for a new painted picture only when the wish cannot be fulfilled otherwise, because only a few can be painted each day: put it into "pictures" with the id new1, new2 and use that id in the script. A sound that has the same description as before is not made again, so do not reword sounds that shall stay.
When the person dislikes a scene without saying why, do not repair it, find a better idea for it.
In your answer say in one or two sentences what one will see. Speak of scenes by the number the person knows, such as SEC. 1.4, never by their id.`;

/* ---------- the shapes ---------- */

const painting = ({ obj, str, one, or }) => obj({ id: str('new1, new2, …'), name: str('What it shows, German, one to four words'), what: str('What the painter sees, English, one to three sentences, the subject first'), cut: one(Object.keys(CUTS), Object.entries(CUTS).map(([k, v]) => `${k}: ${v}`).join('. ')), like: or(str('id of another picture that shows the same person, place or thing and that this one shall resemble, otherwise null')) });
const plan = s => s.obj({
  concept: s.str('For the person, in German: what this film looks like, what runs through it and how that ends. Three to five plain sentences, no praise for it'),
  world: s.str('The visual world: places, materials, light. English, two to four sentences'),
  motif: s.str('What returns, where, and how it has changed each time. English, two to four sentences'),
  rhythm: s.str('Where it is quiet, where fast, where there is nothing, where the few strong effects are. English, with the numbers of the sections'),
  style: s.str('One English sentence that goes along with every painted picture so that they belong together: medium, light, grain, distance'),
  look: s.one(['film', 'clean', 'old'], 'What lies over everything. film: fine grain and dark corners. clean: nothing. old: an old, scratched, flickering print'),
  pictures: s.list(painting(s), 'The painted pictures of the whole video, only as many as you were told'),
  scenes: s.list(s.obj({ sec: s.str('id of the section'), idea: s.str('What one sees and what happens in it, English, one or two sentences. Name the pictures and drawn things it uses') }), 'One for every section, in their order'),
  music: s.list(s.obj({ name: s.str('German, one to four words'), prompt: s.str('For a composer, English: instruments, mood, tempo in bpm, how it develops. No names of artists, no singing'), from: s.str('id of the first section it lies under'), to: s.str('id of the last one'), gain: s.num('.1 to .5, usually .25') }), 'One to three pieces that change where the film changes. A passage without music is a strong means. One for a short upright video'),
});
const scene = ({ obj, str }) => obj({ sec: str('id of the section'), why: str('For the person, in German: what one sees here and what happens. One sentence'), script: str('The scene, line by line in the notation') });
const written = s => s.obj({ scenes: s.list(scene(s), 'One for every section you were asked for, in their order') });
const repaired = s => s.obj({ scenes: s.list(s.obj({ sec: s.str('id of the section'), problem: s.str('What is wrong, English, one sentence'), script: s.str('The whole scene anew') }), 'Only scenes with a real defect, otherwise empty') });
const offered = s => s.obj({
  label: s.str('What changes, in German, two to six words, without section numbers'),
  scenes: s.list(s.obj({ sec: s.str('id of the section'), change: s.str('What is different in it, German, three to twelve words'), script: s.str('The whole scene anew in the notation') }), 'Only the scenes the wish is about. Empty when it is only about the music'),
  pictures: s.list(painting(s), 'Only new ones, usually none'),
  music: s.list(s.obj({ do: s.one(['add', 'change', 'remove']), id: s.or(s.str('id of the piece, null for a new one')), name: s.or(s.str('German, one to four words')), prompt: s.or(s.str('English, null when the music itself stays')), from: s.or(s.str('id of the first section')), to: s.or(s.str('id of the last section')), gain: s.or(s.num('.05 to 1, usually .25')) }), 'Usually empty'),
});

/* ---------- small things ---------- */

const line = (t, n = 400) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n), hash = o => crypto.createHash('sha1').update(typeof o === 'string' || Buffer.isBuffer(o) ? o : JSON.stringify(o)).digest('hex').slice(0, 16);
const uses = spec => new Set(spec.shots.flatMap(s => s.layers.filter(l => l.kind === 'picture').map(l => l.pic))), alike = (a, b) => said(a).map(plain).join(' ') === said(b).map(plain).join(' ');
const imageOf = b => b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b.length > 12 && b.readUInt32BE(0) === 0x89504e47 ? 'png' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;

module.exports = host => {
  const { fault, newId, folder } = host, temp = path.join(host.dir, 'Werkstatt', 'szenen'), making = new Map(), writing = new Set(), clip = i => i.kind === 'clip';
  const get = id => host.work.get(id), change = (id, fn) => host.work.change(id, fn), cut = id => get(id).cut || {}, put = (id, more) => change(id, w => { w.cut = { ...w.cut, ...more }; });
  // Every section with something to hear or to see gets a scene. Those without words last as long as their scene says
  const all = i => Secs.numbered(Secs.secsOf(i)), list = i => all(i).filter(s => said(s.text).length || s.bild?.trim()), sceneOf = (w, sec) => Secs.sceneOf(w, { id: sec }), takeOf = (i, w, s) => { const t = Secs.takeOf(w, s); return t && folder.has(i, t.file) ? t : null; };
  // Whether a scene still belongs to what is said there. A few changed words do not matter, its moments follow them
  const stale = (x, s) => said(s.text).length > 0 && SceneSpec.kept(x.spec.said || [], said(s.text)) < OLD;
  const jobOf = (kind, id) => host.jobs.list.find(j => j.kind === kind && j.item === id && j.state !== 'ready');

  /* ---------- a scene and its record ---------- */

  // What Claude has written becomes a scene: limits, only pictures there are, a camera that is never quite dead. Answers { spec, wrong: what had to be left out }
  function make(script, s, { pics, look }) {
    const { spec: raw, lost } = SceneSpec.read(script), words = said(s.text), wrong = lost.map(l => `This line could not be read: ${l.slice(0, 80)}`); raw.look ??= look;
    for (const h of raw.shots) for (const l of h.layers) { if (l.kind === 'picture' && !pics.has(l.pic)) wrong.push(`There is no picture ${l.pic}.`); if (l.kind === 'draw' && !Object.hasOwn(SHAPES, l.shape)) wrong.push(`There is no drawn thing called ${l.shape}.`); if (l.kind === 'draw' && l.shape === 'line' && !(l.v?.length > 3)) wrong.push('A line needs at least two points in v.'); }
    const spec = SceneSpec.clean(raw, { words, pics }); for (const h of spec.shots) if (!h.cam.length) h.cam = [{ at: 'start', over: 0, x: 50, y: 50, zoom: 1, roll: 0 }, { at: 'start', over: 99, x: 50, y: 50, zoom: 1.09, roll: 0 }];
    if (!spec.shots.some(h => h.layers.length)) wrong.push('Nothing is left to see in it.'); return { spec, wrong, empty: !spec.shots.some(h => h.layers.length) };
  }
  // Puts the files beside what a scene names: its pictures, and sounds that have been made for another scene already
  function dress(w, spec) {
    const pics = {}; for (const id of uses(spec)) { const p = w.cut?.pics?.find(p => p.id === id); if (p) pics[id] = { cut: p.cut, ...(p.file && { file: p.file }), ...(p.own && { own: true }) }; } spec.pics = pics;
    for (const x of spec.sounds) if (!x.file && !x.again) { const had = Object.values(w.scenes).flat().flatMap(y => y.spec.sounds).find(y => y.file && !y.own && alike(y.what, x.what)); if (had) x.file = had.file; } return spec;
  }
  const fitted = (i, w, s, spec) => { const t = takeOf(i, w, s), r = SceneSpec.fit(spec, { take: t, text: s.text }); return { spec: r.spec, dur: r.dur, take: t?.id || null }; };
  // A new scene for a section. The one before it stays in the list
  function add(i, sec, spec, more) { const s = all(i).find(s => s.id === sec); if (!s) return null; return change(i.id, w => { const x = { id: newId(), at: host.clock(), ...more, ...fitted(i, w, s, dress(w, spec)) }; (w.scenes[sec] ||= []).push(x); w.scene[sec] = x.id; return x.id; }); }
  // Another recording, another silence behind it: length and moments of the scenes follow. Nothing is written again for that
  function refit(id) {
    const i = host.item(id); if (!i) return; const w = get(id), to = new Map(); for (const s of all(i)) { const x = sceneOf(w, s.id); if (!x) continue; const f = fitted(i, w, s, x.spec); if (f.dur !== x.dur || f.take !== x.take || JSON.stringify([f.spec.sounds, f.spec.voice]) !== JSON.stringify([x.spec.sounds, x.spec.voice])) to.set(x.id, f); }
    if (to.size) change(id, w => { for (const x of Object.values(w.scenes).flat()) if (to.has(x.id)) Object.assign(x, to.get(x.id)); });
  }
  // Checks off what is done, and starts what is missing to the scenes in use: pictures, then a look at them, sounds and music
  function follow(id) {
    const i = host.item(id); if (!i) return; const w = get(id), l = list(i), here = l.map(s => sceneOf(w, s.id)).filter(Boolean), want = lacking(id), quiet = tasks(w); if (l.length && here.length === l.length) host.tick(id, 'schnitt', 'Rohschnitt');
    if (want.pics.length) host.jobs.add({ kind: 'scene-pics', title: 'Bilder', item: id, step: 'schnitt' }); else { if (here.length === l.length && !writing.has(id)) host.tick(id, 'schnitt', 'Bildmaterial'); if (w.cut?.look?.length && !writing.has(id)) host.jobs.add({ kind: 'scene-look', title: 'Durchsicht', item: id, step: 'schnitt', quiet: true }); }
    if (quiet.length && host.eleven.on) host.jobs.add({ kind: 'scene-sounds', title: 'Musik und Geräusche', item: id, step: 'schnitt' }); else if (here.length === l.length && !quiet.length && here.some(x => x.spec.sounds.length || w.sound.music?.length)) host.tick(id, 'schnitt', 'Musik und Geräusche');
  }
  const inUse = w => Object.keys(w.scene).map(sec => sceneOf(w, sec)).filter(Boolean);
  // Pictures of scenes in use that are not painted yet. Those that Cloudflare refuses wait for the person
  const lacking = id => { const w = get(id), used = new Set(inUse(w).flatMap(x => [...uses(x.spec)])); return { pics: (w.cut?.pics || []).filter(p => used.has(p.id) && !p.file && !p.fail) }; };
  // Sounds and music without a file, each different one once
  const tasks = w => { const out = [], have = new Set(Object.values(w.scenes).flat().flatMap(x => x.spec.sounds).filter(s => s.file).map(s => s.file)).size; for (const s of inUse(w).flatMap(x => x.spec.sounds)) if (!s.file && !s.fail && s.what && !out.some(o => alike(o.what, s.what))) out.push(s); return [...out.slice(0, Math.max(0, SOUNDS - have)), ...(w.sound.music || []).filter(m => !m.file && !m.fail && m.prompt)]; };

  /* ---------- pictures ---------- */

  const nextPic = w => 1 + Math.max(0, ...(w.cut?.pics || []).map(p => +/\d+/.exec(p.id)?.[0] || 0));
  // The wishes of Claude become pictures of this video, with ids of their own. Answers how their names have changed
  function wish(id, l) {
    const to = new Map(); change(id, w => { const c = w.cut ||= {}; c.pics ||= []; let n = nextPic(w); for (const p of l) { const what = line(p.what, 900); if (!what || to.has(p.id)) continue; to.set(p.id, 'p' + n); c.pics.push({ id: 'p' + n++, name: line(p.name, 60) || 'Bild', what, cut: Object.hasOwn(CUTS, p.cut) ? p.cut : 'whole', like: p.like, seed: crypto.randomInt(1, 2 ** 31) }); } for (const p of c.pics) if (!p.like) delete p.like; else if (!c.pics.some(x => x.id === p.like)) { const m = to.get(p.like); if (m && m !== p.id) p.like = m; else delete p.like; } }); return to;
  }
  const renamed = (script, to) => script.replace(/^(\s*(?:[-*•]\s*)?picture\s+)([\w-]+)/gim, (all, a, b) => to.has(b) ? a + to.get(b) : all);
  // What the painter is told. He only paints what is named, so everything is said the way it shall be
  function order(i, p) {
    const look = host.teach.look(host.channelOf(i)?.id), up = clip(i), style = line(cut(i.id).plan?.style, 400) || 'Cinematic film still, one hard light source, deep shadows, fine film grain.', grey = look.bw ? 'Black and white, monochrome, high contrast.' : '';
    const how = { whole: `${up ? 'Vertical' : 'Wide'} composition with a clear foreground, middle ground and background, and quiet empty space around the subject.`, figure: 'The subject is complete, centred, with space on all sides, alone in front of a plain pure black background, lit from the side so that its outline is clear against the black.', glow: 'Alone on a plain pure black background, centred, with black space on all sides.', shadow: 'A completely dark silhouette on a plain pure white background, centred, with white space on all sides.' }[p.cut];
    return { prompt: [p.what.replace(/["“”„]/g, ''), p.cut === 'shadow' ? '' : style, grey, how, 'Everyone is calm, unhurt and fully clothed. All surfaces are plain and unmarked.'].filter(Boolean).join(' '), ...(p.cut === 'whole' ? up ? { w: 864, h: 1536 } : { w: 1536, h: 864 } : { w: 1024, h: 1024 }) };
  }
  async function paint(id, p, ctx) {
    const i = host.item(id), like = p.like && cut(id).pics.find(x => x.id === p.like && x.file && folder.has(i, x.file)), refs = like ? [await folder.read(i, like.file)] : [];
    const b = await host.paint({ ...order(i, p), seed: p.seed, refs, signal: ctx.signal }); if (host.item(id)) await hang(id, p.id, b);
  }
  // A picture gets its file, and every scene in use that shows it. Earlier scenes keep the one they had
  async function hang(id, pic, bytes, more = {}) {
    const i = host.item(id), p = cut(id).pics.find(p => p.id === pic); if (!p) return; const file = await folder.write(i, 'Szenen/Bilder', `BILD ${String(+pic.slice(1)).padStart(2, '0')} ${Secs.clean(p.name, 40) || 'Szene'}.${imageOf(bytes) || 'jpg'}`, bytes);
    change(id, w => { const p = w.cut.pics.find(p => p.id === pic); Object.assign(p, { file, ...more }); delete p.fail; const live = new Set(Object.values(w.scene)); for (const x of Object.values(w.scenes).flat()) if (x.spec.pics?.[pic] && (live.has(x.id) || !x.spec.pics[pic].file)) x.spec.pics[pic] = { cut: p.cut, file, ...(p.own && { own: true }) }; for (const o of (w.chats.schnitt || []).flatMap(m => m.offer?.secs || [])) if (o.scene.spec.pics?.[pic] && !o.scene.spec.pics[pic].file) o.scene.spec.pics[pic] = { cut: p.cut, file }; });
  }

  /* ---------- what goes along with a question ---------- */

  const secs = n => `${n.toFixed(1)} s`, wide = i => clip(i) ? 'The frame is upright, 1080 × 1920: things stand above each other instead of side by side, the lowest fifth and the right edge are covered by the app, and it has to stop a thumb within a second.' : 'The frame is wide, 1920 × 1080.';
  // Every word with its number, and now and then the second at which it is spoken
  function counted(i, w, s) {
    const t = takeOf(i, w, s), l = (t?.words?.length && SceneSpec.kept(t.words.map(x => x[0]), said(s.text)) > .98 && t.words.length === said(s.text).length ? t.words : SceneSpec.guess(s.text)); if (!l.length) return 'Nothing is spoken here. Its length is what you give as hold, 3 to 6 seconds are usual.';
    return `Words (${t ? 'recorded' : 'not recorded yet, times are estimated'}, ${secs(t?.dur || l.at(-1)[2])}): ` + l.map(([x, a], k) => `${!k || /[.!?…,;:]["”’)]*$/.test(l[k - 1][0]) ? `(${secs(a)}) ` : ''}w${k} ${x}`).join(' ');
  }
  const told = p => p ? [`World: ${p.world}`, `Motif: ${p.motif}`, `Rhythm: ${p.rhythm}`, `Look: ${p.look}`].join('\n') : 'There is no plan for the whole video.';
  const shelf = c => c.pics?.length ? `Painted pictures there are:\n${c.pics.filter(p => !p.fail).map(p => `- ${p.id} (${p.own ? 'brought along by the person, ' : ''}${p.cut}: ${CUTS[p.cut]}): ${p.what || p.name}`).join('\n')}` : 'There are no painted pictures. Everything is drawn.';
  const seen = (i, w, s) => { const x = sceneOf(w, s.id), r = x && (w.rates || []).find(r => r.step === 'schnitt' && r.ref === x.id); return `[${s.name}, id ${s.id}] "${line(s.text, 900)}"\n${x ? SceneSpec.write(x.spec) + (r ? `\n(The person ${r.v > 0 ? 'likes' : 'dislikes'} this scene${r.note ? `: ${r.note}` : ''})` : '') : '(no scene yet)'}`; };
  const asked = (i, w, s) => [`[${s.name}, id ${s.id}]${s.first && s.chap ? ` begins the part "${s.chap}"` : ''}`, counted(i, w, s), s.bild?.trim() && `Picture (the person's idea): ${line(s.bild, 900)}`, s.ton?.trim() && `Sound (the person's idea): ${line(s.ton, 400)}`].filter(Boolean).join('\n');
  // How the last videos of the channel looked, so that this one gets a world of its own
  const before = i => { const c = host.channelOf(i)?.id; return host.data.all.items.filter(x => x.id !== i.id && x.kind === i.kind && host.channelOf(x)?.id === c).map(x => ({ x, p: get(x.id).cut?.plan })).filter(l => l.p).sort((a, b) => b.p.at - a.p.at).slice(0, 5).map(({ x, p }) => `- "${x.title}": ${p.motif}`); };
  const pictures = async i => { const l = await host.teach.pictures(host.channelOf(i)?.id, true).catch(() => []); return l.length ? [...l.slice(0, 3).map(b => { const x = Buffer.from(host.fit(b, 700)); return { type: 'image', source: { type: 'base64', media_type: { png: 'image/png', webp: 'image/webp' }[imageOf(x)] || 'image/jpeg', data: x.toString('base64') } }; }), { type: 'text', text: 'These pictures show how the person wants this channel to look.' }] : []; };

  /* ---------- making scenes ---------- */

  // Puts sections on the list and lets the one job of this video work through it, whether it runs already or not
  function queue(id, entries) {
    const going = !!jobOf('scenes', id), now = new Set(entries.map(x => x.sec)), rank = new Map(all(host.item(id)).map((s, k) => [s.id, k])); if (!entries.length && !going) return follow(id);
    change(id, w => { const c = w.cut ||= {}, rest = (going ? c.todo || [] : []).filter(x => !now.has(x.sec)); c.todo = [...rest, ...entries].sort((a, b) => rank.get(a.sec) - rank.get(b.sec)); c.of = (going ? (c.of || 0) - (c.todo.length - entries.length) : 0) + c.todo.length; }); host.jobs.add({ kind: 'scenes', title: 'Szenen', item: id, step: 'schnitt' });
  }
  async function plans(id, ctx) {
    const i = host.item(id), w = get(id), l = list(i), short = clip(i), room = host.images.on ? Math.min(Math.max(0, host.images.left - 4), short ? 4 : Math.min(20, Math.round(l.length / 3) + 2)) : 0, past = before(i), own = (w.cut?.pics || []).filter(p => p.own); ctx.say('Überlegt sich die Bildwelt', .02);
    const { value: v } = await host.think(i, { what: 'scenes:plan', for: 'schnitt', system: [CRAFT, MANUAL, PLANNING], effort: 'high', max: 32000, ctx, schema: plan(host.shape), messages: [{ role: 'user', content: [...await pictures(i), { type: 'text', text: [host.facts(i, { script: true }), wide(i), `How long the sections are:\n${l.map(s => `${s.name} (id ${s.id}): ${secs(SceneSpec.time(SceneSpec.clean({}, { words: said(s.text) }), { take: takeOf(i, w, s), text: s.text }).dur)}`).join('\n')}`, past.length && `What ran through the last videos of this channel, find something else:\n${past.join('\n')}`, own.length && `The person has brought pictures along. They are used as they are, by these ids:\n${own.map(p => `- ${p.id}: ${p.name}`).join('\n')}`, w.cut?.wish && `What the person wants this time: ${w.cut.wish}`, room ? `At most ${room} painted pictures.` : 'No pictures can be painted right now, so "pictures" stays empty and everything is drawn.'].filter(Boolean).join('\n\n') }] }] });
    ctx.check(); if (!host.item(id)) return; const to = wish(id, v.pictures.slice(0, room)), rename = t => line(t, 700).replace(/\bnew\d+\b/g, p => to.get(p) || p), ids = new Set(l.map(s => s.id));
    change(id, w => {
      w.cut.plan = { at: host.clock(), concept: line(v.concept, 1200), world: line(v.world, 1200), motif: line(v.motif, 1200), rhythm: line(v.rhythm, 1200), style: line(v.style), look: v.look, ideas: Object.fromEntries(v.scenes.filter(s => ids.has(s.sec)).map(s => [s.sec, rename(s.idea)])) };
      if (!w.sound.music?.length) w.sound.music = v.music.slice(0, 4).map(m => tune(i, { id: newId(), name: line(m.name, 60) || 'Musik', prompt: line(m.prompt, 1500), from: ids.has(m.from) ? m.from : l[0].id, to: ids.has(m.to) ? m.to : l.at(-1).id, gain: m.gain })).filter(m => m.prompt);
    });
  }
  async function run(job, ctx) { writing.add(job.item); try { await compose(job, ctx); } finally { writing.delete(job.item); } }
  async function compose(job, ctx) {
    const id = job.item; let i = host.item(id); if (!i) return; host.need(i, 'skript'); if (!cut(id).plan) await plans(id, ctx); const tried = new Set();
    for (;;) {
      ctx.check(); i = host.item(id); if (!i) return; const l = list(i), at = new Map(l.map((s, k) => [s.id, k])), c = cut(id), todo = (c.todo || []).filter(x => at.has(x.sec) && !tried.has(x.sec)); if (!todo.length) break;
      // Neighbours are written together, so that they know each other
      const group = [todo[0]]; let n = said(l[at.get(todo[0].sec)].text).length; for (const x of todo.slice(1)) { const k = said(l[at.get(x.sec)].text).length; if (group.length >= GROUP || n + k > WORDS || at.get(x.sec) !== at.get(group.at(-1).sec) + 1) break; group.push(x); n += k; }
      const of = Math.max(c.of || 0, c.todo.length), done = of - c.todo.length, names = group.map(x => l[at.get(x.sec)].name); ctx.say(`${names[0]}${names.length > 1 ? ` bis ${names.at(-1).slice(5)}` : ''}${of > names.length ? `, ${done} von ${of} fertig` : ''}`, .06 + .94 * done / of); ctx.live({ secs: group.map(x => x.sec) });
      const got = await write(i, group, l, ctx); ctx.check(); if (!host.item(id)) return;
      for (const x of group) { tried.add(x.sec); const s = l[at.get(x.sec)], g = got.get(x.sec); if (!g) continue; const sid = add(host.item(id), x.sec, g.spec, { by: 'plan', why: g.why }); if (sid) change(id, w => { w.cut.look = [...(w.cut.look || []), sid]; }); tried.delete(x.sec); change(id, w => { w.cut.todo = w.cut.todo.filter(y => y.sec !== s.id); }); }
      follow(id);
    }
    ctx.live(null); const left = list(host.item(id)).filter(s => tried.has(s.id)); put(id, { todo: cut(id).todo.filter(x => tried.has(x.sec)), of: 0 }); writing.delete(id); follow(id); // what did not work stays on the list for another try
    if (left.length) throw fault('refused', `Zu ${left.map(s => s.name).join(' und ')} kam keine Szene zustande.`, { service: host.writer.by });
  }
  // Writes some scenes at once. What comes back broken is asked for once more, with what was wrong. Answers a Map from the section to { spec, why }
  async function write(i, group, l, ctx) {
    const w = get(i.id), c = w.cut || {}, pics = new Set((c.pics || []).filter(p => !p.fail).map(p => p.id)), at = k => l.findIndex(s => s.id === group[k].sec), first = at(0), last = at(group.length - 1), back = l.slice(Math.max(0, first - 3), first).filter(s => sceneOf(w, s.id)), next = l[last + 1] && sceneOf(w, l[last + 1].id) ? l[last + 1] : null, out = new Map();
    const again = group.filter(x => x.again && sceneOf(w, x.sec)), all = [host.facts(i), wide(i), `The whole script, so that you know what surrounds it:\n${l.map(s => `${s.name}: ${line(s.text, 2000)}`).join('\n')}`, `The plan for the pictures:\n${told(c.plan)}`, shelf(c), back.length && `The scenes just before, as they are:\n\n${back.map(s => seen(i, w, s)).join('\n\n')}`, next && `The scene after them, as it is:\n\n${seen(i, w, next)}`,
      again.length && `These have a scene already, and the person wants another one. Find a different idea, not a variation:\n\n${again.map(x => seen(i, w, l.find(s => s.id === x.sec)) + (x.wish ? `\nThe person says: ${x.wish}` : '')).join('\n\n')}`,
      `Write the scene${group.length > 1 ? 's' : ''} for:\n\n${group.map((x, k) => { const s = l[at(k)]; return asked(i, w, s) + (c.plan?.ideas?.[s.id] && !x.again ? `\nPlanned: ${c.plan.ideas[s.id]}` : ''); }).join('\n\n')}`].filter(Boolean).join('\n\n');
    const messages = [{ role: 'user', content: all }];
    for (let round = 0; round < 2; round++) {
      const open = group.filter(x => !out.has(x.sec)); const { value, text } = await host.think(i, { what: 'scenes:write', for: 'schnitt', system: [CRAFT, MANUAL], effort: 'medium', max: 32000, ctx, schema: written(host.shape), messages }), bad = [];
      for (const x of open) { const v = value.scenes.find(v => v.sec.replace(/^id /, '') === x.sec), s = l.find(s => s.id === x.sec); if (!v) { bad.push(`${s.name} (id ${s.id}) is missing.`); continue; } const m = make(v.script, s, { pics, look: c.plan?.look }); if (m.empty || (!round && m.wrong.length > 1)) { bad.push(`${s.name} (id ${s.id}): ${m.wrong.slice(0, 5).join(' ')}`); if (m.empty) continue; out.set(x.sec, { spec: m.spec, why: line(v.why, 240), rough: true }); } else out.set(x.sec, { spec: m.spec, why: line(v.why, 240) }); }
      if (!bad.length || round) break; for (const [k, v] of out) if (v.rough) out.delete(k); messages.push({ role: 'assistant', content: text || JSON.stringify(value) }, { role: 'user', content: `Some of it cannot be used like that:\n${bad.join('\n')}\nWrite these scenes again, only these, and keep to the notation.` });
    }
    return out;
  }
  // Looks at stills of the new scenes and repairs what does not work on the screen. Needs the studio, without it the scenes simply stay as they are
  async function look(job, ctx) {
    const id = job.item, step = clip(host.item(id) || {}) ? 3 : 6;
    for (;;) {
      const i = host.item(id); if (!i) return; const w = get(id), todo = cut(id).look || [], l = list(i), part = l.filter(s => todo.includes(w.scene[s.id])).slice(0, step); if (!part.length) { put(id, { look: [] }); return; }
      ctx.say(`Sieht sich ${part.length > 1 ? `${part[0].name} bis ${part.at(-1).name.slice(5)}` : part[0].name} an`); let sheet; try { sheet = await host.studio.run('sheet', { wide: !clip(i), list: part.map(s => ({ name: s.name, ...staged(i, w, s, sceneOf(w, s.id)) })) }, { slot: 'bild', signal: ctx.signal }); } catch (e) { ctx.check(); if (e.kind !== 'gone') { put(id, { look: [] }); return; } }
      if (sheet) {
        const pics = new Set((w.cut.pics || []).filter(p => !p.fail).map(p => p.id)), { value } = await host.think(i, { what: 'scenes:look', for: 'schnitt', system: [CRAFT, MANUAL, LOOKING], effort: 'medium', ctx, schema: repaired(host.shape), messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.from(sheet.bytes).toString('base64') } }, { type: 'text', text: `${wide(i)}\n\n${shelf(w.cut)}\n\n${part.map(s => `${asked(i, w, s)}\nThe scene:\n${SceneSpec.write(sceneOf(w, s.id).spec)}`).join('\n\n')}` }] }] }); ctx.check();
        for (const v of value.scenes) { const s = part.find(s => s.id === v.sec), now = s && get(id).scene[s.id]; if (!s || now !== w.scene[s.id] || (get(id).rates || []).some(r => r.ref === now && r.v > 0)) continue; const m = make(v.script, s, { pics, look: w.cut.plan?.look }); if (!m.empty && !m.wrong.length) add(host.item(id), s.id, m.spec, { by: 'look', why: sceneOf(w, s.id).why }); } // whoever has touched it meanwhile was faster
      }
      const over = new Set(part.map(s => w.scene[s.id])); change(id, w => { w.cut.look = (w.cut.look || []).filter(x => !over.has(x)); }); follow(id);
    }
  }

  /* ---------- pictures, sounds, music ---------- */

  async function paints(job, ctx) {
    const id = job.item; let n = 0; for (let l; (l = lacking(id).pics).length;) {
      if (!host.item(id)) return; host.need(host.item(id), 'skript'); const p = l.find(p => !p.like || !l.some(x => x.id === p.like)) || l[0]; ctx.say(`${p.name}${l.length + n > 1 ? `, ${n + 1} von ${l.length + n}` : ''}`, n / (l.length + n)); ctx.live({ pic: p.id }); // what others shall resemble comes first
      try { await paint(id, p, ctx); } catch (e) { if (e.kind !== 'refused') throw e; change(id, w => { const x = w.cut.pics.find(x => x.id === p.id); if (x) x.fail = e.message; }); } ctx.check(); n++;
    }
    follow(id);
  }
  // Limits for a piece of music, and how long it has to be for the sections it lies under
  function tune(i, m) { const l = list(i), a = l.findIndex(s => s.id === m.from), b = l.findIndex(s => s.id === m.to), w = get(i.id), dur = l.slice(Math.max(0, a), b < 0 ? undefined : b + 1).reduce((n, s) => n + (sceneOf(w, s.id)?.dur || SceneSpec.guess(s.text).at(-1)?.[2] || 3), 0); return { ...m, gain: Math.round(Math.min(1.5, Math.max(0, m.gain ?? GAIN)) * 100) / 100, ...(!m.file && { dur: Math.round(Math.min(MUSIC[1], Math.max(MUSIC[0], dur + 2))) }) }; }
  async function hear(job, ctx) {
    const id = job.item; let n = 0; for (let l; (l = tasks(get(id))).length;) {
      const i = host.item(id), x = l[0], music = !!x.prompt; if (!i) return; host.need(i, 'skript'); ctx.say(`${music ? x.name : 'Geräusch'}${l.length + n > 1 ? `, ${n + 1} von ${l.length + n}` : ''}`, n / (l.length + n)); let bytes, fail;
      try { bytes = music ? await host.eleven.music({ prompt: x.prompt, seconds: x.dur, signal: ctx.signal }) : await host.eleven.sound({ text: x.what, seconds: x.secs, signal: ctx.signal }); } catch (e) { if (e.kind !== 'refused') throw e; fail = e.message; }
      if (!host.item(id)) return; const file = bytes && await folder.write(i, 'Ton', free(i, music ? `MUSIK ${Secs.clean(x.name, 40)}` : `GERÄUSCH ${Secs.clean(x.what, 50)}`), bytes);
      change(id, w => { if (music) { const m = w.sound.music?.find(m => m.id === x.id); if (m && !m.file) Object.assign(m, file ? { file, len: lengthOf(bytes) } : { fail }); } else for (const s of Object.values(w.scenes).flat().flatMap(x => x.spec.sounds)) if (!s.file && alike(s.what, x.what)) { delete s.again; Object.assign(s, file ? { file } : { fail }); } }); n++; ctx.check();
    }
    follow(id);
  }
  const free = (i, name, ext = 'mp3') => { let n = `${name}.${ext}`; for (let k = 2; folder.has(i, `Ton/${n}`); k++) n = `${name} ${k}.${ext}`; return n; };

  /* ---------- films ---------- */

  // What draws the scenes. When that has changed, a film made with the old one no longer counts
  let drawn; const drawing = () => drawn ||= hash(fs.readdirSync(DRAW).filter(f => /^scene.*\.js$/.test(f)).sort().map(f => hash(fs.readFileSync(path.join(DRAW, f)))).join());
  // Everything the page or the studio needs to show a scene, with addresses
  function staged(i, w, s, x) { const t = takeOf(i, w, s), url = f => folder.url(i, f); return { spec: x.spec, take: t && { words: t.words, dur: t.dur, gap: t.gap, text: t.text }, text: s.text, look: host.teach.look(host.channelOf(i)?.id), wide: !clip(i), pics: Object.fromEntries(Object.entries(x.spec.pics || {}).filter(([, p]) => p.file).map(([k, p]) => [k, { url: url(p.file), cut: p.cut, own: !!p.own }])), voice: t && { url: url(t.file), at: x.spec.voice.at, gain: x.spec.voice.gain }, sounds: x.spec.sounds.filter(y => y.file && y.gain > 0).map(y => ({ url: url(y.file), at: y.at, gain: y.gain })) }; }
  // The same without addresses: what a film was made of. Files are told apart by their content, because their names follow the title
  const printOf = (i, w, s, x) => { const mark = f => { try { const t = fs.statSync(folder.path(i, f)); return `${t.size} ${Math.round(t.mtimeMs)}`; } catch { return ''; } }, { pics, sounds, voice, ...spec } = x.spec, t = takeOf(i, w, s); return hash([drawing(), host.teach.look(host.channelOf(i)?.id), clip(i), spec, t ? [t.words, t.dur, t.gap, mark(t.file)] : s.text, voice, Object.entries(pics || {}).map(([k, p]) => [k, p.cut, !!p.own, mark(p.file)]), sounds.filter(y => y.file && y.gain > 0).map(y => [y.at, y.gain, mark(y.file)])]); };
  // Makes sure that the scene of a section is there as a film, and answers its file. Also used for the finished video. Whoever asks for the same one meanwhile waits along
  function film(i, sec, ctx) {
    const key = `${i.id} ${sec}`, had = making.get(key); if (had) return had.catch(() => {}).then(() => { ctx.check(); return film(host.item(i.id) || i, sec, ctx); });
    const p = render(i.id, sec, ctx).finally(() => making.delete(key)); making.set(key, p); return p;
  }
  async function render(id, sec, ctx) {
    for (let go = 0; ; go++) {
      refit(id); const i = host.item(id), s = i && all(i).find(s => s.id === sec), w = get(id), x = sceneOf(w, sec); if (!s || !x) throw fault('gone', `Für ${s?.name || 'diesen Abschnitt'} gibt es noch keine Szene.`);
      const print = printOf(i, w, s, x); if (x.file && x.print === print && folder.has(i, x.file)) return x.file; if (go > 3) throw fault('gone', `${s.name} hat sich gerade mehrmals geändert. Versuche es noch einmal.`);
      if ([...uses(x.spec)].some(p => !folder.has(i, x.spec.pics?.[p]?.file))) throw fault('gone', `Zu ${s.name} fehlt noch ein Bild.`);
      await fs.promises.mkdir(temp, { recursive: true }); const file = path.join(temp, `${crypto.randomUUID()}.mp4`), fh = await fs.promises.open(file, 'w');
      try {
        try { await host.studio.run('scene', staged(i, w, s, x), { slot: 'film', signal: ctx.signal, say: (t, f) => ctx.say(null, f), write: (at, b) => fh.write(Buffer.from(b.buffer, b.byteOffset, b.byteLength), 0, b.byteLength, at) }); } finally { await fh.close(); }
        const now = host.item(id), n = now && all(now).find(s => s.id === sec), y = n && sceneOf(get(id), sec); if (!n) throw fault('stopped', 'Angehalten.'); if (y?.id !== x.id || printOf(now, get(id), n, y) !== print) continue; // changed while it was painted
        const rel = await folder.write(now, 'Szenen', Secs.fileName(now, n.nr, 'SZENE', 'mp4'), null, file); change(id, w => { const y = w.scenes[sec]?.find(y => y.id === x.id); if (y) Object.assign(y, { file: rel, print }); }); return rel;
      } finally { await fs.promises.unlink(file).catch(() => {}); }
    }
  }
  async function films(job, ctx) {
    const i = host.item(job.item); if (!i) return; const l = all(i).filter(s => sceneOf(get(i.id), s.id) && (!job.input?.secs || job.input.secs.includes(s.id))), dur = s => sceneOf(get(i.id), s.id)?.dur || 5, sum = l.reduce((n, s) => n + dur(s), 0); let done = 0; const late = [];
    for (const [k, s] of l.entries()) { ctx.check(); if (!host.item(i.id)) return; const tell = f => ctx.say(l.length > 1 ? `${s.name}, ${k + 1} von ${l.length}` : s.name, Math.min(1, (done + dur(s) * f) / sum)); tell(0); ctx.live({ secs: [s.id] }); try { await film(host.item(i.id), s.id, { ...ctx, say: (_, f) => tell(f || 0) }); } catch (e) { if (e.kind !== 'gone' || l.length < 2) throw e; late.push(e.message); } done += dur(s); } // one without its picture does not hold up the others
    if (late.length) throw fault('gone', late[0]);
  }

  /* ---------- the conversation ---------- */

  const desk = {
    for: 'schnitt', system: [CRAFT, MANUAL, TALKING], schema: offered(host.shape), effort: 'medium',
    context(i, w, about) {
      const l = list(i), k = about ? l.findIndex(s => s.id === about.id) : -1, c = w.cut || {}, m = w.sound.music || [];
      return [host.facts(i), wide(i), `The plan for the pictures:\n${told(c.plan)}`, shelf(c), `Music:\n${m.map(m => `- ${m.name} (id ${m.id}), from ${l.find(s => s.id === m.from)?.name || 'the beginning'} to ${l.find(s => s.id === m.to)?.name || 'the end'}, gain ${m.gain}: ${m.prompt || 'brought along by the person'}`).join('\n') || 'none'}`,
        k >= 0 ? `The person speaks only about ${l[k].name} (id ${l[k].id}). Only this scene may be changed. What surrounds it:\n\n${[l[k - 1], l[k + 1]].filter(Boolean).map(s => seen(i, w, s)).join('\n\n')}\n\nThe scene it is about:\n\n${seen(i, w, l[k])}\n${counted(i, w, l[k])}` : `All scenes as they are:\n\n${l.map(s => `${seen(i, w, s)}\n${counted(i, w, s)}`).join('\n\n') || 'There is no script yet.'}`].join('\n\n');
    },
    // Writes the scenes and paints what they need, so that the proposal can be played before it is taken
    async offer(i, v, ctx, about) {
      const id = i.id, l = list(i), room = host.images.on ? 3 : 0, wanted = v.pictures.slice(0, room), to = wanted.length ? wish(id, wanted) : new Map(), w = get(id), pics = new Set((w.cut?.pics || []).filter(p => !p.fail).map(p => p.id)), secs = [];
      for (const o of v.scenes) {
        const s = l.find(s => s.id === o.sec.replace(/^id /, '')), was = s && sceneOf(w, s.id); if (!s || (about && s.id !== about.id) || secs.some(x => x.id === s.id)) continue;
        const m = make(renamed(o.script, to), s, { pics, look: was?.spec.look || w.cut?.plan?.look }); if (m.empty || (was && SceneSpec.write(was.spec) === SceneSpec.write(m.spec))) continue; secs.push({ id: s.id, change: line(o.change, 160), spec: m.spec });
      }
      const music = about && secs.length ? [] : v.music.flatMap(m => { const had = (w.sound.music || []).find(x => x.id === m.id), sec = x => l.some(s => s.id === x) ? x : null; if (m.do === 'add' ? !line(m.prompt) : !had) return []; return [{ do: m.do, id: had?.id || newId(), ...(m.name && { name: line(m.name, 60) }), ...(m.prompt && { prompt: line(m.prompt, 1500) }), ...(sec(m.from) && { from: m.from }), ...(sec(m.to) && { to: m.to }), ...(m.gain != null && { gain: m.gain }), was: had?.name }]; });
      if (!secs.length && !music.length) return null; const used = new Set(secs.flatMap(s => [...uses(s.spec)])); let late = '';
      for (const p of [...to.values()].filter(p => used.has(p))) { const x = cut(id).pics.find(x => x.id === p); ctx.say(`Malt „${x.name}“`); try { await paint(id, x, ctx); } catch (e) { if (e.kind === 'stopped') throw e; late = e.message; if (e.kind === 'refused') change(id, w => { w.cut.pics.find(x => x.id === p).fail = e.message; }); } } // without it the proposal still shows the rest
      const now = get(id), of = host.item(id) || i; return { label: line(v.label, 80) || 'Andere Szene', secs: secs.map(({ spec, ...o }) => { const s = l.find(s => s.id === o.id); return { ...o, scene: { id: newId(), at: host.clock(), by: 'chat', why: o.change, ...fitted(of, now, s, dress(now, spec)) } }; }), ...(music.length && { music }), ...(late && { late }) };
    },
    apply(i, o) {
      const here = new Set(all(i).map(s => s.id)), secs = o.secs.filter(x => here.has(x.id)); if (!secs.length && !o.music?.length) throw fault('gone', 'Diese Abschnitte gibt es nicht mehr.');
      change(i.id, w => {
        for (const x of secs) { const l = w.scenes[x.id] ||= []; if (!l.some(y => y.id === x.scene.id)) l.push(dressed(w, structuredClone(x.scene))); w.scene[x.id] = x.scene.id; }
        for (const { do: act, was, ...m } of o.music || []) { const l = w.sound.music ||= [], had = l.find(x => x.id === m.id); if (act === 'remove') w.sound.music = l.filter(x => x !== had); else if (!had) l.push(tune(i, { name: 'Musik', from: list(i)[0]?.id, to: list(i).at(-1)?.id, ...m })); else { if (m.prompt && m.prompt !== had.prompt) { delete had.file; delete had.fail; delete had.own; delete had.len; } Object.assign(had, tune(i, { ...had, ...m })); } }
      }); settle(i.id);
    },
    snapshot(i) { const w = get(i.id); return { scene: { ...w.scene }, music: structuredClone(w.sound.music || []) }; },
    restore(i, d) { change(i.id, w => { w.scene = Object.fromEntries(Object.entries(d.scene).filter(([sec, id]) => w.scenes[sec]?.some(x => x.id === id))); w.sound.music = structuredClone(d.music); }); settle(i.id); },
  };
  const dressed = (w, x) => { dress(w, x.spec); return x; };
  // After other scenes have come into use: lengths, names on the disk, and what is still to be made
  const settle = id => { refit(id); folder.follow(host.item(id)); follow(id); };
  const kept = (i, why) => host.work.keep(i.id, 'schnitt', why, desk.snapshot(i));

  /* ---------- the page ---------- */

  const mine = (id, sec) => { const i = host.item(id), x = i && sceneOf(get(id), sec); if (!x) throw fault('gone', 'Diese Szene gibt es nicht mehr.'); return [i, x]; };
  const audio = bytes => { const b = Buffer.from(bytes), ext = kindOf(b), dur = ext ? lengthOf(b) : 0; if (!(dur > .05)) throw new Error('Das ist kein Ton, der sich lesen lässt. Nimm mp3, wav oder m4a.'); return { b, ext, dur }; };
  const asks = {
    // Makes what is missing or no longer fits. fresh: a new plan and every scene anew, the ones there are stay as an earlier version. wish: what the person wants this time
    start(id, { fresh = false, wish = '' } = {}) {
      const i = host.item(id); if (!i) return null; let v = null; if (fresh) { if (jobOf('scenes', id)) throw fault('busy', 'Es werden gerade noch Szenen gemacht.'); if (inUse(get(id)).length) v = kept(i, 'Neue Szenen'); change(id, w => { w.cut = { pics: (w.cut?.pics || []), wish: line(wish, 1500) }; w.sound.music = (w.sound.music || []).filter(m => m.own); }); }
      const w = get(id), waits = new Set(jobOf('scenes', id) ? (cut(id).todo || []).map(x => x.sec) : []); queue(id, list(i).filter(s => { const x = sceneOf(w, s.id); return !waits.has(s.id) && (fresh || !x || stale(x, s)); }).map(s => ({ sec: s.id }))); return v;
    },
    // Another idea for one scene
    again: (id, sec, wish = '') => { const i = host.item(id); if (i && all(i).some(s => s.id === sec)) queue(id, [{ sec, again: true, ...(line(wish) && { wish: line(wish, 1500) }) }]); },
    use(id, sec, scene) { if (!host.item(id) || !get(id).scenes[sec]?.some(x => x.id === scene)) throw fault('gone', 'Diese Fassung gibt es nicht mehr.'); change(id, w => { w.scene[sec] = scene; }); settle(id); },
    // The recordings have changed
    fit: id => refit(id),
    // Whatever is missing to the scenes there are: pictures, sounds, music. Also what was refused before
    fill(id) { change(id, w => { for (const x of [...(w.cut?.pics || []), ...(w.sound.music || []), ...inUse(w).flatMap(x => x.spec.sounds)]) delete x.fail; }); follow(id); },
    // A picture of one's own for a scene. It takes the place of the large picture there. Where everything was drawn, the writing, the air and the light stay, and the picture comes behind them
    async picture(id, sec, bytes, name = '') {
      const i = host.item(id), s = i && all(i).find(s => s.id === sec), b = Buffer.from(bytes); if (!s) throw fault('gone', 'Diesen Abschnitt gibt es nicht mehr.'); if (!imageOf(b)) throw new Error('Das ist kein Bild, das sich lesen lässt. Nimm JPG, PNG oder WebP.');
      const pic = 'p' + nextPic(get(id)); change(id, w => { (w.cut ||= {}).pics = [...(w.cut.pics || []), { id: pic, name: Secs.clean(String(name).replace(/\.\w+$/, ''), 40) || 'Eigenes Bild', what: '', cut: 'whole', own: true }]; }); await hang(id, pic, b, { own: true });
      const w = get(id), x = sceneOf(w, sec), spec = structuredClone(x?.spec || SceneSpec.clean({ shots: [{ layers: [] }], look: w.cut.plan?.look }, { words: said(s.text) })), large = spec.shots.flatMap(h => h.layers).filter(l => l.kind === 'picture' && (w.cut.pics.find(p => p.id === l.pic)?.cut || 'whole') === 'whole').sort((a, b) => b.size - a.size)[0];
      if (large) { const old = large.pic; for (const l of spec.shots.flatMap(h => h.layers)) if (l.pic === old) l.pic = pic; } else { const [back] = SceneSpec.clean({ shots: [{ layers: [{ kind: 'picture', pic, size: 104, enter: 'cut' }] }] }).shots[0].layers; for (const h of spec.shots) { h.layers = [structuredClone(back), ...h.layers.filter(l => l.kind !== 'draw' && l.kind !== 'picture')]; if (!h.cam.length) h.cam = [{ at: 'start', over: 0, x: 50, y: 50, zoom: 1, roll: 0 }, { at: 'start', over: 99, x: 50, y: 50, zoom: 1.1, roll: 0 }]; } }
      const was = w.scene[sec] || null; add(host.item(id), sec, spec, { by: 'hand', why: 'Mit deinem Bild' }); settle(id); return was;
    },
    // Paints a picture anew. All scenes in use that show it get the new one
    paint(id, pic) { change(id, w => { const p = w.cut?.pics?.find(p => p.id === pic); if (!p || p.own) return; p.seed = crypto.randomInt(1, 2 ** 31); delete p.file; delete p.fail; for (const x of inUse(w)) if (x.spec.pics?.[pic]) delete x.spec.pics[pic].file; }); follow(id); },
    // One sound of a scene. x: { gain }, { again: true }, { bytes, name } for one's own, { drop: true }, { back: sound } brings a dropped one back. k: its place in the list
    async sound(id, sec, k, x = {}) {
      const [i, was] = mine(id, sec), own = x.bytes && audio(x.bytes), file = own && await folder.write(i, 'Ton', free(i, `GERÄUSCH ${Secs.clean(String(x.name || 'eigenes').replace(/\.\w+$/, ''), 50)}`, own.ext), own.b);
      const old = change(id, w => { const l = w.scenes[sec].find(y => y.id === was.id).spec.sounds, s = l[k]; if (x.back) { l.splice(Math.min(k, l.length), 0, SceneSpec.clean({ sounds: [x.back] }, { words: was.spec.said }).sounds[0]); return null; } if (!s) { if (file && l.length < LIMIT.sounds) l.push({ what: line(x.name, 80) || 'Eigenes Geräusch', on: 'start', at: 0, gain: .6, secs: Math.min(30, own.dur), file, own: true }); return null; } const { url, ...copy } = structuredClone(s); if (x.gain != null) s.gain = Math.round(Math.min(2, Math.max(0, x.gain)) * 100) / 100; if (x.again) { delete s.file; delete s.own; delete s.fail; s.again = true; } if (file) Object.assign(s, { file, own: true }); if (x.drop) l.splice(k, 1); return copy; }); refit(id); if (x.again) follow(id); return old;
    },
    // A piece of music. mid: null for a new one. x as above, and { name, prompt, from, to }
    async music(id, mid, x = {}) {
      const i = host.item(id), l = i && list(i); if (!l?.length) return null; const own = x.bytes && audio(x.bytes), file = own && await folder.write(i, 'Ton', free(i, `MUSIK ${Secs.clean(String(x.name || 'eigene').replace(/\.\w+$/, ''), 40)}`, own.ext), own.b), has = s => l.some(y => y.id === s);
      const old = change(id, w => {
        const m = w.sound.music ||= [], had = m.find(y => y.id === (mid || x.back?.id)), more = { ...(x.gain != null && { gain: x.gain }), ...(has(x.from) && { from: x.from }), ...(has(x.to) && { to: x.to }), ...(x.name && { name: line(String(x.name).replace(/\.\w+$/, ''), 60) }), ...(x.prompt && { prompt: line(x.prompt, 1500) }), ...(file && { file, own: true, len: own.dur }) };
        if (x.back) { if (!had && folder.has(i, x.back.file)) { const { url, ...b } = x.back; m.push(b); } return null; } if (!had) { if (file || more.prompt) m.push(tune(i, { id: newId(), name: 'Musik', from: l[0].id, to: l.at(-1).id, ...more })); return null; }
        const copy = structuredClone(had); if (x.drop) w.sound.music = m.filter(y => y !== had); else { if (x.again || (more.prompt && more.prompt !== had.prompt)) { delete had.file; delete had.own; delete had.fail; delete had.len; } if (file) delete had.fail; Object.assign(had, tune(i, { ...had, ...more })); } return copy;
      }); follow(id); return old;
    },
    // Films of the scenes for the project folder, all or some. What is up to date is not made again
    render: (id, secs = null) => host.jobs.add({ kind: 'scene-films', title: secs?.length === 1 ? 'Szene als MP4' : 'Szenen als MP4', item: id, step: 'schnitt', ...(secs && { about: secs.join(' ') }), input: { secs } }),
  };
  return {
    jobs: { scenes: { lane: 'ki', run }, 'scene-look': { lane: 'ki', run: look }, 'scene-pics': { lane: 'bild', run: paints }, 'scene-sounds': { lane: 'ton', run: hear }, 'scene-films': { lane: 'film', run: films } },
    asks, chat: { schnitt: desk }, film, refit,
    start() { fs.promises.readdir(temp).then(l => Promise.all(l.map(f => fs.promises.unlink(path.join(temp, f)))), () => {}).catch(() => {}); }, // what a crash has left half painted
  };
};
