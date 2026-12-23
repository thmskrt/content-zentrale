// Subtitles out of the times of the words: easy to read, broken where the sentence breathes, and spelled like the script.
// Sizes for a wide video and for an upright one, whose writing is large: characters in a line, shortest and longest time on the screen, characters per second one can still follow
const WIDE = { line: 42, least: 1, most: 6, speed: 19 }, TALL = { line: 22, least: .7, most: 2.8, speed: 21 };
const GAP = .067, LINGER = .3; // two frames between two subtitles, and how long one stays after the last word

const bare = t => t.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
// What is spoken, word by word: without the remarks for the voice in brackets, a dash on its own belongs to the word before it
const spoken = text => (text || '').replace(/\[[^\]]*\]/g, ' ').split(/\s+/).filter(Boolean).reduce((l, w) => { if (l.length && !bare(w)) l[l.length - 1] += ' ' + w; else if (bare(w)) l.push(w); return l; }, []);

// The words of the text with the times of the recording: [[word, from, to]]. heard: what the voice or somebody listening says was spoken. It may differ, a number written out or a word misheard.
// Then the words are laid beside each other as well as they go, and those without a partner share the time between their neighbours. dur: length of the recording
function timed(text, heard, dur) {
  const want = spoken(text), have = (heard || []).filter(w => bare(w[0])), n = want.length, m = have.length; if (!n) return have.map(w => [...w]);
  if (n === m) return want.map((w, k) => [w, have[k][1], have[k][2]]);
  const at = new Array(n).fill(null); if (m) {
    const a = want.map(bare), b = have.map(w => bare(w[0])), W = m + 1, cost = new Float32Array((n + 1) * W); for (let j = 1; j <= m; j++) cost[j] = j; for (let k = 1; k <= n; k++) cost[k * W] = k;
    const pair = (x, y) => x === y ? 0 : x.startsWith(y) || y.startsWith(x) ? .6 : 1.9;
    for (let k = 1; k <= n; k++) for (let j = 1; j <= m; j++) cost[k * W + j] = Math.min(cost[(k - 1) * W + j - 1] + pair(a[k - 1], b[j - 1]), cost[(k - 1) * W + j] + 1, cost[k * W + j - 1] + 1);
    for (let k = n, j = m; k && j;) { const c = cost[k * W + j]; if (c === Math.fround(cost[(k - 1) * W + j - 1] + pair(a[k - 1], b[j - 1]))) { at[--k] = have[--j].slice(1); } else if (c === Math.fround(cost[(k - 1) * W + j] + 1)) k--; else j--; }
  }
  const end = m ? Math.max(dur || 0, have[m - 1][2]) : dur || n * .35;
  for (let k = 0; k < n; k++) {
    if (at[k]) continue; let e = k; while (e < n && !at[e]) e++; let from = k ? at[k - 1][1] : m ? Math.min(have[0][1], at[e]?.[0] ?? Infinity) : 0, to = e < n ? at[e][0] : end; const size = w => w.length + (/[.!?…,;:]["'”’»)]*$/.test(w) ? 3 : 1), all = want.slice(k, e).reduce((s, w) => s + size(w), 0);
    // nobody waits between them: too little room is taken from the neighbour before
    if (to - from < .06 * (e - k) && k) { from = Math.max(at[k - 1][0] + (at[k - 1][1] - at[k - 1][0]) / 2, to - .2 * (e - k)); at[k - 1][1] = from; } to = Math.max(to, from);
    for (let t = from; k < e; k++) { const d = (to - from) * size(want[k]) / all; at[k] = [t, t + d * .92]; t += d; } k--;
  }
  return want.map((w, k) => [w, ...at[k]]);
}

/* ---------- where to break ---------- */

const SHORT = /^(mr|mrs|ms|dr|prof|st|vs|no|etc|e\.g|i\.e|z\.b|bzw|ca|nr|\p{L})\.$/iu, END = /[.!?…]["'”’»)]*$/, REST = /[,;:]["'”’»)]*$|[–—]$/;
const BEFORE = new Set('and but or nor so yet because that which who whom whose when while where if though although unless until before after since than as with without in on at from into by for of to between under over through about against und aber oder denn weil dass der die das wenn während wo ob obwohl bevor nachdem als wie mit ohne in auf an aus von zu zwischen unter über durch gegen für'.split(' '));
const LOOSE = new Set('a an the of to in on at by for from with and or but as is are was were be my your his her its our their this that these those not no very i you he she it we they there who ich du er sie es wir ein eine einer eines einem einen der die das den dem des zu in im an am auf mit und oder aber von vom für ist sind war kein keine mein dein sein ihr'.split(' '));
// How well one can stop after this word: 0 at the end of a sentence, more where something would be torn apart
const rest = (w, next) => END.test(w) && !SHORT.test(w) ? 0 : REST.test(w) ? .5 : (LOOSE.has(bare(w)) ? 3 : 1.6) - (next && BEFORE.has(bare(next)) ? .7 : 0);

// One or two lines, the same length as far as it goes. null: it does not fit
function lines(words, line) {
  const all = words.join(' '); if (all.length <= line) return [all]; let best = null, least = Infinity;
  for (let k = 1; k < words.length; k++) { const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '); if (a.length > line || b.length > line) continue; const c = Math.abs(a.length - b.length) / line * 1.6 + (a.length > b.length ? .1 : 0) + rest(words[k - 1], words[k]); if (c < least) { least = c; best = [a, b]; } }
  return best;
}
// The subtitles of a stretch of speech that belongs together. words: [[word, from, to]] in seconds of the film. until: when the next stretch begins
function split(words, until, o) {
  const n = words.length, best = new Array(n + 1).fill(Infinity), from = new Array(n + 1).fill(0); best[0] = 0;
  for (let e = 1; e <= n; e++) for (let b = e - 1; b >= 0; b--) {
    const l = words.slice(b, e), text = l.map(w => w[0]).join(' '), alone = e - b === 1; if (!alone && (text.length > 2 * o.line + 1 || l.at(-1)[2] - l[0][1] > o.most)) break; if (!alone && !lines(l.map(w => w[0]), o.line)) continue;
    const next = e < n ? words[e][1] : until, room = Math.min(next - GAP, l.at(-1)[2] + o.least) - l[0][1]; let c = 1 + (e < n ? rest(words[e - 1][0], words[e][0]) : 0) + (alone && n > 1 ? .7 : 0) + Math.max(0, o.least - room) * 5 + Math.max(0, text.length / Math.max(.2, room) - o.speed) * .06;
    for (let k = b; k < e - 1; k++) { c += Math.max(0, words[k + 1][1] - words[k][2] - .5) * 4; if (END.test(words[k][0]) && !SHORT.test(words[k][0])) c += 1.2; }
    if (best[b] + c < best[e]) { best[e] = best[b] + c; from[e] = b; }
  }
  const l = []; for (let e = n; e; e = from[e]) l.unshift(words.slice(from[e], e)); return l;
}
// list: [{ at, words }], at: where the recording begins in the film. dur: length of the film. Answers [{ from, to, text }], text with a line break
function cues(list, { clip = false, dur = Infinity } = {}) {
  const o = clip ? TALL : WIDE, parts = list.map(s => s.words.map(([w, a, b]) => [w, s.at + a, s.at + b])).filter(l => l.length), all = parts.flatMap((l, k) => split(l, parts[k + 1]?.[0][1] ?? dur, o));
  return all.map((l, k) => { const from = Math.max(0, l[0][1]), next = all[k + 1]?.[0][1] ?? dur + GAP, said = l.at(-1)[2], to = Math.max(from + .1, Math.min(Math.max(said + LINGER, from + o.least), Math.max(said, from + o.most), next - GAP, dur)), t = l.map(w => w[0]); return { from, to, text: (lines(t, o.line) || [t.join(' ')]).join('\n') }; });
}

/* ---------- the file ---------- */

const stamp = s => { const n = Math.max(0, Math.round(s * 1000)), p = (x, l = 2) => String(x).padStart(l, '0'); return `${p(Math.floor(n / 36e5))}:${p(Math.floor(n / 6e4) % 60)}:${p(Math.floor(n / 1000) % 60)},${p(n % 1000, 3)}`; };
const write = l => l.map((c, k) => `${k + 1}\n${stamp(c.from)} --> ${stamp(c.to)}\n${c.text}\n`).join('\n');
const time = t => { const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(t); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, '0') / 1000 : 0; };
const read = text => String(text).replace(/\r/g, '').split(/\n\s*\n/).flatMap(b => { const l = b.trim().split('\n'), k = l.findIndex(x => x.includes('-->')); if (k < 0) return []; const [a, z] = l[k].split('-->'); return [{ from: time(a), to: time(z), text: l.slice(k + 1).join('\n') }]; });
module.exports = { timed, cues, lines, write, read, WIDE, TALL };
