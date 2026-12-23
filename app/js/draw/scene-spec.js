// What a scene is made of, as plain data. Claude fills it in, the person changes it by talking, and nothing in it is trusted:
// clean() puts every value into its limits, time() turns what hangs on spoken words into seconds. Used by the page, the studio and the Mac.
//
// spec: { why, lead, hold, look: 'film'|'clean'|'old', shots: [{ at, enter, over, ground, light, lx, ly, sway, cam: [key], layers: [layer] }], beats: [{ at, what, secs, power }], leave,
//         sounds: [{ id?, what, on, at, gain, secs, file?, own? }], voice: { at, gain } }
// A place is given in percent of the frame, a size in percent of its shorter side. A moment is a text: 'start', 'end', 'w12' (word 12 begins), 'w12+0.4', 'end-1'.
// So a scene follows its recording: another take moves the words, and everything that hangs on them.
(root => {
const FPS = 30, GAP = .35, LEAVE = .5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d, a, b) => clamp(typeof v === 'number' && isFinite(v) ? v : d, a, b), pick = (l, v, d) => l.includes(v) ? v : d, text = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/* ---------- what there is ---------- */

const ENTER = ['cut', 'fade', 'rise', 'drop', 'grow', 'stamp', 'focus', 'wipe', 'draw'], WRITE = ['words', 'rise', 'fade', 'type', 'track', 'focus', 'stamp', 'cut'], LEAVES = ['cut', 'fade', 'fall', 'rise', 'shrink', 'wipe', 'focus'];
const OPEN = ['cut', 'fade', 'black', 'flash', 'wipe', 'iris', 'whip', 'through', 'rise'], CLOSE = ['cut', 'black', 'flash', 'iris', 'whip', 'through'];
const TONES = ['ink', 'dim', 'faint', 'accent', 'paper'], GROUNDS = ['paper', 'ink', 'grey'], DEPTH = ['flat', 'floor', 'tunnel', 'front'], MARKS = ['accent', 'strike', 'under', 'ring', 'box'];
const AIR = { dust: 'slow motes in the light', fog: 'drifting banks of fog', rain: 'rain', snow: 'snow', embers: 'sparks rising', smoke: 'smoke rising from x,y', stars: 'a night sky that turns slowly', birds: 'a distant flock crossing', leaves: 'leaves blown across', paper: 'sheets of paper falling' };
const LIGHT = { spot: 'a cone from above onto x,y with a pool on the ground', glow: 'a soft round light around x,y', beam: 'one long beam from x,y, turning like a lighthouse', window: 'light falling through a window as a slanted pattern at x,y', only: 'everything goes dark except a soft circle around x,y (relights any picture)', side: 'light from one side, the other falls into shadow; angle 0 = from the left, 180 = from the right', sweep: 'a band of light passing once across', flicker: 'a failing lamp around x,y', shadow: 'a large soft shadow passing over' };
const BEATS = { invert: 'black and white change places for secs (0 = until the end of the shot)', flash: 'one bright frame that fades', black: 'nothing for secs, the hardest cut there is', punch: 'the camera jerks closer', shake: 'the frame shakes and settles', dim: 'the light goes down for secs (0 = until the end of the shot)' };
// Drawn things. act: when what they do happens, over: how long it takes. v: values, l: labels
const SHAPES = {
  line: 'a line that draws itself. v: x,y pairs in percent of the frame (2 to 12 points), they count instead of x,y,size. l: "arrow", "dash" or "thread" (hanging, slack until act, then taut)',
  ring: 'a circle drawn by hand around something. v: [height in percent of the width]', cross: 'two strokes that cross something out', box: 'a frame drawn by hand. v: [height in percent of the width]',
  path: 'any drawing of your own as an SVG path (M L C Q Z, absolute, inside a box from 0 0 to 100 100). l[0]: the path. l[1]: "fill" for a solid silhouette, otherwise it draws itself as a line. Good for simple recognisable outlines only',
  clock: 'a clock face. v: [hour it shows, hour it runs to in act], decimals allowed', hourglass: 'an hourglass, the sand runs for the whole time. v: [percent gone at first, at the end]', pendulum: 'a long pendulum that swings, in act it stops',
  timeline: 'a line in time across the frame. l: 2 to 7 names or years, v: their places 0 to 100; in act a light travels from the first to the last', tally: 'tally marks scratched one after the other during act. v: [how many, up to 60]',
  counter: 'a number that runs. v: [from, to, decimals]. l: [before, after], e.g. ["", "%"]. Runs during act', bars: 'a bar chart that grows. v: 2 to 8 values, l: a name for each, "*" before a name lights it up in act', curve: 'a line chart that draws itself during act. v: 3 to 24 values, l: [caption at the left end, at the right end]',
  dots: 'one dot per person. v: [how many (4 to 400), how many are lit in act]', share: 'a ring of which a part is lit in act. v: [percent]. l: [words in the middle]', balance: 'a pair of scales. v: [tilt at first, tilt after act], -100 left is heavy, 100 right is heavy. l: [left, right], short words',
  person: 'one person as a silhouette. l[0]: "coat" (from behind, long coat), "stand", "walk" (walks on the spot, move it with moves), "sit", "kneel", "child", "fall"', crowd: 'rows of people in fog, all alike. v: [rows 2 to 7, people per row 3 to 15, which one is different (0 = nobody)]; in act that one lights up. l[0]: "vanish" lets all the others disappear in act',
  chess: 'a chessboard in deep perspective. l: pieces as in "Ke1", "Pe2" (capital: light side) or "qd8", "pd7" (small: dark side), up to 16, and the move of act as "e2-e4". v: [turn of the board in degrees]', piece: 'one chess piece, large, polished. l: ["pawn"|"knight"|"bishop"|"rook"|"queen"|"king", "light"|"dark"]. In act it falls over if v[0] is 1',
  dominoes: 'a long curved row of dominoes, in act they fall one after the other. v: [how many, up to 40]', maze: 'a maze from above at an angle, in act the way through it is drawn as a line of light. v: [cells per side, 6 to 14]', city: 'a city at night to fly over. In act: l[0] "out" windows go dark, "on" they light up, "one" only one stays lit',
  corridor: 'an endless corridor with doors and lamps that one floats along. v: [speed 0 to 100]. In act l[0] "dark" switches the lamps off one after the other', stairs: 'stairs leading up into the dark, one climbs them slowly. v: [speed 0 to 100]', door: 'a closed door in a dark wall, in act it opens and light falls across the floor. l[0]: "person" puts somebody into the light', room: 'an empty room with light from a window',
  mountains: 'ridges behind ridges in mist', sea: 'open sea at night with a path of light. v: [height of the waves 0 to 100]', forest: 'tall trunks in fog, one glides past them', road: 'a road to the horizon that one drives along. v: [speed 0 to 100]', moon: 'the moon. v: [how much is lit 0 to 100]', tree: 'a bare tree that grows during act',
  map: 'a map of contour lines, in act a route is drawn. l: [start, goal]', network: 'points that connect. v: [how many, 6 to 70]; in act one lights up and it spreads from there', orbit: 'circles around a centre. l: [centre, further out, …], up to 5', spiral: 'a turning spiral that pulls inwards', wave: 'a line that beats. l[0]: "voice", "pulse" or "calm"; in act it goes flat', eye: 'one large eye, in act it opens (l[0] "close": it closes)',
  strings: 'puppet strings from a cross above down to x,y, moving gently; in act they are cut. l[0]: "person" hangs somebody on them', cage: 'iron bars, in act they come down', candle: 'a candle, in act it goes out and smokes', card: 'a card that turns over in act. l: [front, back], a word or two each', coin: 'a coin that spins during act and falls on one side. l: [one side, the other], one or two letters each', page: 'a sheet of paper that fills with handwriting during act. l: up to 5 short lines, or none for scribble', crack: 'cracks that spread from x,y in act', wall: 'one or a few words repeated as a wall of moving lines. l: the words. In act all lines stop, one stays lit',
};
const LIMIT = { shots: 6, layers: 9, moves: 5, cam: 5, beats: 6, sounds: 5, marks: 4 };

/* ---------- words and moments ---------- */

const plain = w => String(w).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
const said = t => String(t || '').replace(/\[[^\]]*\]/g, ' ').split(/\s+/).filter(Boolean);
// How a text will be spoken, roughly, as long as nobody has spoken it: 150 words a minute, a breath at commas, a pause at full stops
function guess(t) { let x = 0; return said(t).map(w => { const d = .13 + .047 * [...w].length, from = x; x += d + (/[.!?…]["”’)]*$/.test(w) ? .42 : /[,;:–—]["”’)]*$/.test(w) ? .2 : .035); return [w, +from.toFixed(3), +(from + d).toFixed(3)]; }); }
// Which word of b each word of a has become. Words that are gone take the place of the next one that is left
function follow(a, b) {
  const A = a.map(plain), B = b.map(plain), n = A.length, m = B.length, map = new Array(n).fill(-1); if (n === m && A.every((w, k) => w === B[k])) return A.map((_, k) => k);
  let lo = 0, hi = 0; while (lo < n && lo < m && A[lo] === B[lo]) map[lo] = lo++; while (hi < n - lo && hi < m - lo && A[n - 1 - hi] === B[m - 1 - hi]) { map[n - 1 - hi] = m - 1 - hi; hi++; }
  const N = n - lo - hi, M = m - lo - hi;
  if (N && M && N * M < 4e6) { const L = Array.from({ length: N + 1 }, () => new Uint16Array(M + 1)); for (let x = N - 1; x >= 0; x--) for (let y = M - 1; y >= 0; y--) L[x][y] = A[lo + x] === B[lo + y] ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]); for (let x = 0, y = 0; x < N && y < M;) if (A[lo + x] === B[lo + y]) map[lo + x++] = lo + y++; else if (L[x + 1][y] >= L[x][y + 1]) x++; else y++; }
  let next = m - 1; for (let k = n - 1; k >= 0; k--) if (map[k] < 0) map[k] = Math.max(0, next); else next = map[k]; return map;
}
const kept = (a, b) => { const B = new Map(); for (const w of b.map(plain)) B.set(w, (B.get(w) || 0) + 1); let n = 0; for (const w of a.map(plain)) if (B.get(w)) { n++; B.set(w, B.get(w) - 1); } return a.length ? n / a.length : 1; };
// Puts a moment into its one way of writing. A word may also be given as it is spoken: 'king', 'king#2', 'the king+0.3'
function moment(v, words, d = 'start') {
  const t = String(v ?? '').trim(); let m = /^(start|end|w\d+)\s*(?:([+-])\s*(\d*\.?\d+)\s*s?)?$/i.exec(t), at = m && m[1].toLowerCase();
  if (!m) {
    if (/^\d*\.?\d+\s*s?$/.test(t)) return 'start+' + +clamp(parseFloat(t), 0, 600).toFixed(2);
    m = /^(.*?)(?:#(\d+))?\s*(?:([+-])\s*(\d*\.?\d+)\s*s?)?$/.exec(t); const l = said(m[1]).map(plain).filter(Boolean); if (!l.length) return d; const W = words.map(plain), hits = W.flatMap((_, k) => l.every((w, n) => W[k + n] === w) ? [k] : []); if (!hits.length) return d; at = 'w' + (hits[(m[2] || 1) - 1] ?? hits.at(-1)); m = [0, 0, m[3], m[4]];
  }
  if (at[0] === 'w') { if (!words.length) return d; at = 'w' + clamp(+at.slice(1), 0, words.length - 1); }
  const off = +clamp(parseFloat(m[3]) || 0, 0, 60).toFixed(2); return at + (off ? (m[2] || '+') + off : '');
}

/* ---------- limits ---------- */

const place = o => ({ x: num(o.x, 50, -60, 160), y: num(o.y, 50, -60, 160), size: num(o.size, 60, 1, 400), turn: num(o.turn, 0, -720, 720), alpha: num(o.alpha, 100, 0, 100), blur: num(o.blur, 0, 0, 100) });
// What a move does not name stays as it was before it
const moves = (l, w, base) => { let p = base; return (Array.isArray(l) ? l : []).slice(0, LIMIT.moves).map(m => { p = place({ ...p, ...Object.fromEntries(Object.entries(m || {}).filter(([, v]) => typeof v === 'number')) }); return { at: moment(m?.at, w), over: num(m?.over, 1, 0, 99), ...p }; }); };
const nums = (l, n, a = -1e12, b = 1e12) => (Array.isArray(l) ? l : []).filter(v => typeof v === 'number' && isFinite(v)).slice(0, n).map(v => clamp(v, a, b)), names = (l, n, max) => (Array.isArray(l) ? l : []).slice(0, n).map(v => text(v, max));
// Only what an SVG path consists of. Everything has to stay near its box
const svg = t => { const d = String(t || '').slice(0, 4000); return /^[\sMLHVCSQTAZmlhvcsqtaz0-9.,eE+-]*$/.test(d) && /^\s*[Mm]/.test(d) && (d.match(/-?\d*\.?\d+/g) || []).every(n => Math.abs(n) <= 400) ? d.trim() : ''; };
function layer(o, w, pics) {
  if (!o || typeof o !== 'object') return null; const base = { from: moment(o.from, w), to: moment(o.to, w, 'end') };
  if (o.kind === 'picture') return !pics || pics.has(o.pic) ? { kind: 'picture', pic: o.pic, ...place({ size: 100, ...o }), z: num(o.z, .6, 0, 2.5), depth: pick(DEPTH, o.depth, 'flat'), fx: num(o.fx, 50, 0, 100), fy: num(o.fy, 50, 0, 100), as: pick(['itself', 'shadow'], o.as, 'itself'), flip: !!o.flip, enter: pick(ENTER, o.enter, 'fade'), leave: pick(LEAVES, o.leave, 'cut'), ...base, moves: moves(o.moves, w, place({ size: 100, ...o })) } : null;
  if (o.kind === 'text') { const t = text(o.text, 140); return t ? { kind: 'text', text: t, ...place({ size: 9, ...o, size: num(o.size, 9, 2.4, 60) }), z: num(o.z, 0, 0, 2.5), font: pick(['serif', 'sans'], o.font, 'serif'), caps: !!o.caps, tone: pick(TONES, o.tone, 'ink'), align: pick(['left', 'center', 'right'], o.align, 'center'), width: num(o.width, 80, 10, 96), enter: pick(WRITE, o.enter, 'words'), leave: pick(LEAVES, o.leave, 'fade'), ...base, marks: (Array.isArray(o.marks) ? o.marks : []).slice(0, LIMIT.marks).filter(m => said(t).some(x => said(m.word).some(y => plain(x) === plain(y)))).map(m => ({ word: text(m.word, 60), how: pick(MARKS, m.how, 'accent'), at: moment(m.at, w) })), moves: moves(o.moves, w, place({ size: 9, ...o })) } : null; }
  if (o.kind === 'draw') {
    if (!Object.hasOwn(SHAPES, o.shape)) return null; const v = nums(o.v, 24), l = o.shape === 'path' ? [svg(o.l?.[0]), text(o.l?.[1], 8)] : names(o.l, 16, 40); if (o.shape === 'path' && !l[0]) return null; if (o.shape === 'line' && v.length < 4) return null;
    return { kind: 'draw', shape: o.shape, ...place(o), z: num(o.z, 1, 0, 2.5), tone: pick(TONES, o.tone, 'ink'), v, l, act: moment(o.act, w), over: num(o.over, 1.6, .1, 60), enter: pick(ENTER, o.enter, 'fade'), leave: pick(LEAVES, o.leave, 'fade'), ...base, moves: moves(o.moves, w, place(o)) };
  }
  if (o.kind === 'air') return Object.hasOwn(AIR, o.what) ? { kind: 'air', what: o.what, amount: num(o.amount, 40, 1, 100), speed: num(o.speed, 40, 0, 100), wind: num(o.wind, 0, -100, 100), x: num(o.x, 50, -20, 120), y: num(o.y, 60, -20, 120), z: num(o.z, 1.2, 0, 2.5), ...base } : null;
  if (o.kind === 'light') return Object.hasOwn(LIGHT, o.what) ? { kind: 'light', what: o.what, ...place({ size: 50, ...o }), angle: num(o.angle, 0, -360, 360), power: num(o.power, 60, 0, 100), z: num(o.z, .8, 0, 2.5), enter: pick(['cut', 'fade'], o.enter, 'fade'), leave: pick(['cut', 'fade'], o.leave, 'fade'), ...base, moves: moves(o.moves, w, place({ size: 50, ...o })) } : null;
  return null;
}
// words: what is spoken here. pics: a Map or Set of the pictures there are, without it none is looked up
function clean(spec, { words = [], pics } = {}) {
  const s = spec && typeof spec === 'object' ? spec : {}, w = words;
  const shots = (Array.isArray(s.shots) ? s.shots : []).slice(0, LIMIT.shots).map((o, k) => ({ at: k ? moment(o.at, w) : 'start', enter: pick(OPEN, o.enter, 'cut'), over: num(o.over, .6, .1, 2.5), ground: pick(GROUNDS, o.ground, 'paper'), light: num(o.light, 0, 0, 100), lx: num(o.lx, 50, -20, 120), ly: num(o.ly, 40, -20, 120), sway: num(o.sway, 40, 0, 100),
    cam: (Array.isArray(o.cam) ? o.cam : []).slice(0, LIMIT.cam).map(c => ({ at: moment(c.at, w), over: num(c.over, 0, 0, 99), x: num(c.x, 50, -20, 120), y: num(c.y, 50, -20, 120), zoom: num(c.zoom, 1, .4, 8), roll: num(c.roll, 0, -45, 45) })), layers: (Array.isArray(o.layers) ? o.layers : []).map(l => layer(l, w, pics)).filter(Boolean).slice(0, LIMIT.layers) })).filter((o, k) => !k || o.layers.length || o.light);
  return { why: text(s.why, 240), lead: num(s.lead, 0, 0, 6), hold: num(s.hold, 0, 0, 12), look: pick(['film', 'clean', 'old'], s.look, 'film'), shots: shots.length ? shots : [{ at: 'start', enter: 'cut', over: .6, ground: 'paper', light: 0, lx: 50, ly: 40, sway: 40, cam: [], layers: [] }], leave: pick(CLOSE, s.leave, 'cut'),
    beats: (Array.isArray(s.beats) ? s.beats : []).slice(0, LIMIT.beats).filter(b => Object.hasOwn(BEATS, b.what)).map(b => ({ at: moment(b.at, w), what: b.what, secs: num(b.secs, 0, 0, 20), power: num(b.power, 60, 0, 100) })),
    sounds: (Array.isArray(s.sounds) ? s.sounds : []).slice(0, LIMIT.sounds).filter(x => text(x.what, 10) || x.file).map(x => ({ ...(x.id && { id: String(x.id) }), what: text(x.what, 300), on: moment(x.on ?? x.at, w), at: num(x.at, 0, 0, 600), gain: num(x.gain, .6, 0, 2), secs: num(x.secs, 3, .5, 30), ...(typeof x.file === 'string' && { file: x.file }), ...(x.own && { own: true }), ...(x.fail && { fail: text(x.fail, 200) }) })),
    voice: { at: num(s.lead, 0, 0, 6), gain: num(s.voice?.gain, 1, 0, 2) }, said: w };
}

/* ---------- as lines of text ---------- */

// The same as a script one can read and write: a line for each thing, what is not said stays at its usual value. Claude writes scenes like this, and gets them back like this
//   scene; look old; lead .4            shot w7; enter fade .5; ground ink; light 30 50 40            cam w3; over 6; at 56 48; zoom 1.6
//   draw chess; l Pe2 | ke8 | e2-e4; act w3 1.6            text You are the pawn.; at 50 20; size 13; mark pawn accent w3            move w4 2: x 70, alpha 0
const HOME = { picture: { size: 100, z: .6, enter: 'fade', leave: 'cut' }, text: { size: 9, z: 0, enter: 'words', leave: 'fade' }, draw: { size: 60, z: 1, enter: 'fade', leave: 'fade' }, air: { y: 60, z: 1.2 }, light: { size: 50, z: .8, enter: 'fade', leave: 'fade' } };
const no = v => { const n = parseFloat(v); return isFinite(n) ? n : undefined; }, all = v => (String(v).match(/-?\d*\.?\d+/g) || []).map(Number), row = l => l.map(v => +(+v).toFixed(2)).join(' ');
// Takes everything it understands. Answers the spec as it was written (clean() still has to look at it) and the lines nobody could make sense of
function read(t) {
  const s = { shots: [], beats: [], sounds: [] }, lost = []; let shot = null; const here = () => { if (!shot) s.shots.push(shot = { at: 'start', layers: [], cam: [] }); return shot; };
  for (const line of String(t || '').split(/\r?\n/).map(l => l.replace(/^[\s\-*•]+/, '').replace(/\s+/g, ' ').trim()).filter(Boolean)) {
    const [head, ...rest] = line.split(/\s*;\s*/), [, kind, name = ''] = /^(\S+)\s*(.*)$/.exec(head), k = kind.toLowerCase().replace(/:$/, ''), o = {}, many = { move: [], mark: [] };
    for (const p of rest) { const m = /^([a-z]+)\s*:?\s*(.*)$/i.exec(p); if (!m) continue; const q = m[1].toLowerCase(); if (many[q]) many[q].push(m[2]); else o[q] = m[2]; }
    const n = q => o[q] == null ? undefined : no(o[q]), at = o.at != null ? all(o.at) : [], two = q => o[q]?.split(' ') || [];
    const base = () => ({ x: n('x') ?? at[0], y: n('y') ?? at[1], size: n('size') ?? at[2], turn: n('turn'), alpha: n('alpha'), blur: n('blur'), z: n('z'), enter: two('enter')[0], leave: two('leave')[0], from: o.from, to: o.to, moves: many.move.map(m => { const [, when, over, what] = /^(\S+(?:\s*[+-]\s*[\d.]+)?)(?:\s+(?:over\s+)?([\d.]+)\s*s?)?\s*[:,]?\s+(.*)$/i.exec(m) || [0, m, 1, '']; return { at: when, over: no(over), ...Object.fromEntries([...what.matchAll(/(x|y|size|turn|alpha|blur)\s*(-?\d*\.?\d+)/gi)].map(m => [m[1].toLowerCase(), +m[2]])) }; }) });
    const add = l => here().layers.push(Object.fromEntries(Object.entries({ kind: k, ...base(), ...l }).filter(([, v]) => v !== undefined)));
    if (k === 'scene') Object.assign(s, { look: o.look, lead: n('lead'), hold: n('hold'), leave: o.leave, ...(o.voice != null && { voice: { gain: n('voice') } }) });
    else if (k === 'shot') { const [e, over] = two('enter'), [a, x, y] = all(o.light || ''); s.shots.push(shot = { at: name, enter: e, over: no(over) ?? n('over'), ground: o.ground, light: a, lx: x, ly: y, sway: n('sway'), cam: [], layers: [] }); }
    else if (k === 'cam') here().cam.push({ at: name, over: n('over'), x: at[0], y: at[1], zoom: n('zoom'), roll: n('roll') });
    else if (k === 'picture') { const [d, x, y] = two('depth'); add({ pic: name.split(' ')[0], depth: d, fx: no(x), fy: no(y), flip: 'flip' in o || undefined, as: 'shadow' in o ? 'shadow' : undefined }); }
    else if (k === 'text') add({ text: name.replace(/^["“„](.*)["”“]$/, '$1'), font: 'sans' in o ? 'sans' : o.font, caps: 'caps' in o || undefined, tone: o.tone, align: o.align, width: n('width'), marks: many.mark.map(m => { const [, word, how, when] = /^(.*?)\s+(accent|strike|under|ring|box)(?:\s+(.*))?$/i.exec(m) || [0, m]; return { word, how: how?.toLowerCase(), at: when }; }) });
    else if (k === 'draw') { const [, when, over] = /^(\S+(?:\s*[+-]\s*[\d.]+)?)(?:\s+(?:over\s+)?([\d.]+)\s*s?)?$/i.exec(o.act || '') || []; add({ shape: name.split(' ')[0].toLowerCase(), v: o.v == null ? undefined : all(o.v), l: o.l == null ? undefined : o.l.split(/\s*\|\s*/), tone: o.tone, act: when, over: no(over) ?? n('over') }); }
    else if (k === 'air' || k === 'light') add({ what: name.split(' ')[0].toLowerCase(), amount: n('amount'), speed: n('speed'), wind: n('wind'), angle: n('angle'), power: n('power') });
    else if (k === 'beat') { const [, when, what] = /^(.*?)\s+(\w+)$/.exec(name) || []; s.beats.push({ at: when, what: what?.toLowerCase(), secs: n('secs'), power: n('power') }); }
    else if (k === 'sound') s.sounds.push({ what: name, on: o.on, secs: n('secs'), gain: n('gain') });
    else lost.push(line);
  }
  return { spec: s, lost };
}
function write(s) {
  const semi = t => String(t).replace(/;/g, ','), put = (head, ...l) => [head, ...l.filter(Boolean)].join('; '), is = (k, v, d) => v !== d && `${k} ${typeof v === 'number' ? row([v]) : v}`, base = l => { const h = { x: 50, y: 50, turn: 0, alpha: 100, blur: 0, from: 'start', to: 'end', ...HOME[l.kind] }; let was = l; return [(l.x !== h.x || l.y !== h.y) && `at ${row([l.x, l.y])}`, ...['size', 'turn', 'alpha', 'blur', 'z', 'enter', 'leave', 'from', 'to'].map(k => k in l && is(k, l[k], h[k])), ...(l.moves || []).map(m => { const t = `move ${m.at} ${row([m.over])}: ${['x', 'y', 'size', 'turn', 'alpha', 'blur'].filter(k => m[k] !== was[k]).map(k => `${k} ${row([m[k]])}`).join(', ')}`; was = m; return t; })]; };
  const out = [put('scene', is('look', s.look, 'film'), is('lead', s.lead, 0), is('hold', s.hold, 0), is('leave', s.leave, 'cut'), is('voice', s.voice?.gain ?? 1, 1))];
  for (const h of s.shots) {
    out.push(put(`shot ${h.at}`, h.enter !== 'cut' && `enter ${h.enter} ${row([h.over])}`, is('ground', h.ground, 'paper'), h.light && `light ${row([h.light, h.lx, h.ly])}`, is('sway', h.sway, 40))); for (const c of h.cam) out.push(put(`cam ${c.at}`, c.over && `over ${row([c.over])}`, `at ${row([c.x, c.y])}`, `zoom ${row([c.zoom])}`, is('roll', c.roll, 0)));
    for (const l of h.layers) {
      if (l.kind === 'picture') out.push(put(`picture ${l.pic}`, ...base(l), l.depth !== 'flat' && `depth ${l.depth} ${row([l.fx, l.fy])}`, l.flip && 'flip', l.as === 'shadow' && 'shadow'));
      else if (l.kind === 'text') out.push(put(`text ${semi(l.text)}`, ...base(l), l.font === 'sans' && 'sans', l.caps && 'caps', is('tone', l.tone, 'ink'), is('align', l.align, 'center'), is('width', l.width, 80), ...l.marks.map(m => `mark ${semi(m.word)} ${m.how} ${m.at}`)));
      else if (l.kind === 'draw') out.push(put(`draw ${l.shape}`, ...base(l), l.v.length && `v ${row(l.v)}`, l.l.some(Boolean) && `l ${l.l.map(semi).join(' | ')}`, is('tone', l.tone, 'ink'), (l.act !== 'start' || l.over !== 1.6) && `act ${l.act} ${row([l.over])}`));
      else if (l.kind === 'air') out.push(put(`air ${l.what}`, ...base(l), is('amount', l.amount, 40), is('speed', l.speed, 40), is('wind', l.wind, 0))); else out.push(put(`light ${l.what}`, ...base(l), is('power', l.power, 60), is('angle', l.angle, 0)));
    }
  }
  for (const b of s.beats) out.push(put(`beat ${b.at} ${b.what}`, b.secs && `secs ${row([b.secs])}`, is('power', b.power, 60))); for (const x of s.sounds) out.push(put(`sound ${semi(x.what)}`, `on ${x.on}`, is('secs', x.secs, 3), is('gain', x.gain, .6))); return out.join('\n');
}

/* ---------- seconds ---------- */

const whole = s => Math.ceil(s * FPS - 1e-6) / FPS;
// Everything with seconds instead of moments. take: the recording ({ words, dur, gap? }), without one the text is guessed. text: what is spoken
function time(spec, { take = null, text = '' } = {}) {
  const from = spec.lead || 0, own = take?.words?.length ? take.words : guess(take ? take.text ?? text : text), run = take?.dur || own.at(-1)?.[2] || 2.5, dur = whole(Math.max(1, from + run + (take?.gap ?? GAP) + (spec.hold || 0)));
  const words = own.map(([w, a, b]) => [w, a + from, b + from]), map = follow(spec.said || [], words.map(w => w[0]));
  const when = (m, a = 0, b = dur) => { const [, at, sign, off] = /^(start|end|w\d+)(?:([+-])([\d.]+))?$/.exec(m) || [0, 'start'], base = at === 'start' ? a : at === 'end' ? b : words[map[+at.slice(1)] ?? 0]?.[1] ?? a; return clamp(base + (off ? (sign === '-' ? -off : +off) : 0), 0, dur); };
  const starts = spec.shots.map((s, k) => k ? when(s.at) : 0); for (let k = 1; k < starts.length; k++) starts[k] = clamp(starts[k], starts[k - 1] + .6, Math.max(starts[k - 1] + .6, dur - .6)); // no shot shorter than one can see
  const shots = spec.shots.map((s, k) => {
    const a = Math.min(starts[k], dur), b = k + 1 < starts.length ? Math.min(starts[k + 1], dur) : dur, tail = k + 1 < starts.length && spec.shots[k + 1].enter !== 'cut' ? spec.shots[k + 1].over : 0, at = m => clamp(when(m, a, b), a, b), end = m => m === 'end' ? b + tail : at(m); // the next one comes over it, so it stays until then
    return { ...s, from: a, to: b, over: Math.min(s.over, (b - a) * .8), cam: s.cam.map(c => ({ ...c, at: at(c.at) })), layers: s.layers.map(l => { const f = at(l.from), t = end(l.to), to = t - f < .5 ? b + tail : t; return { ...l, from: f, to, ...(l.to === 'end' && { leave: 'cut' }), ...(l.moves && { moves: l.moves.map(m => ({ ...m, at: at(m.at) })) }), ...(l.act && { act: l.act === 'start' ? f : clamp(when(l.act, f, b), f, b), over: l.over }), ...(l.marks && { marks: l.marks.map(m => ({ ...m, at: Math.max(f, at(m.at)) })) }) }; }) };
  });
  return { dur, words, shots, leave: spec.leave, look: spec.look, beats: spec.beats.map(b => ({ ...b, at: when(b.at) })), sounds: spec.sounds.map(s => ({ ...s, at: +Math.min(when(s.on), dur - .05).toFixed(3) })) };
}
// The spec for one certain take: the seconds of the sounds are worked out, that is what the mix needs (spec.sounds[].at, spec.voice.at)
const fit = (spec, o) => { const t = time(spec, o); return { spec: { ...spec, sounds: t.sounds, voice: { ...spec.voice, at: spec.lead || 0 } }, dur: t.dur }; };

const SceneSpec = { FPS, GAP, LEAVE, ENTER, WRITE, LEAVES, OPEN, CLOSE, TONES, GROUNDS, DEPTH, MARKS, AIR, LIGHT, BEATS, SHAPES, LIMIT, clamp, plain, said, guess, follow, kept, moment, clean, read, write, time, fit };
if (typeof module === 'object') module.exports = SceneSpec; else root.SceneSpec = SceneSpec;
})(globalThis);
