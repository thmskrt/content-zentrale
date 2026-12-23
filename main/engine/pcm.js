// Spoken sound as plain samples (16 bit, one channel): reading and writing wav, finding the silences, and cutting one recording
// into the sections that were spoken in it. The voice of Google tells no times, so everything here is heard from the sound itself.
const STEP = .01, REST = .12, BREAK = .2; // seconds: one look at the sound, what counts as a silence, what can part two sections

// Answers { pcm, rate }, null when it is no wav of this kind
function unwav(b) {
  if (b.length < 44 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') return null; let rate = 0;
  for (let k = 12; k + 8 <= b.length;) { const name = b.toString('latin1', k, k + 4), size = b.readUInt32LE(k + 4); if (name === 'fmt ') { if (b.readUInt16LE(k + 10) !== 1 || b.readUInt16LE(k + 22) !== 16) return null; rate = b.readUInt32LE(k + 12); } if (name === 'data') return rate ? { pcm: b.subarray(k + 8, k + 8 + (Math.min(size, b.length - k - 8) & ~1)), rate } : null; k += 8 + size + (size & 1); }
  return null;
}
function wav(pcm, rate) { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); }
const lasts = (pcm, rate) => pcm.length / 2 / rate, slice = (pcm, rate, from, to) => pcm.subarray(Math.max(0, Math.round(from * rate)) * 2, Math.min(pcm.length / 2, Math.round(to * rate)) * 2);

// Where somebody speaks: [[from, to]] in seconds. Shorter breaks belong to the words
function talk(pcm, rate) {
  const n = Math.round(rate * STEP), l = []; for (let k = 0; k + n <= pcm.length / 2; k += n) { let x = 0; for (let j = k; j < k + n; j++) { const v = pcm.readInt16LE(j * 2); x += v * v; } l.push(Math.sqrt(x / n)); }
  const loud = [...l].sort((a, b) => a - b)[Math.floor(l.length * .9)] || 0, bar = Math.max(40, loud * .04), out = [];
  l.forEach((x, k) => { if (x < bar) return; const at = k * STEP, now = out.at(-1); if (now && at - now[1] < REST) now[1] = at + STEP; else out.push([at, at + STEP]); }); return out.filter(([a, z]) => z - a > .03); // a click is no word
}
// Without the silence around it, only a breath stays
function trim(pcm, rate) { const t = talk(pcm, rate); return t.length ? slice(pcm, rate, t[0][0] - .06, t.at(-1)[1] + .14) : pcm; }

// Cuts a recording into texts.length pieces, null when it is not clear where. In the time that is really spoken every text takes about as much as
// it is long, and between two of them it was asked to be silent. Both together say where the border is. A border that could as well be elsewhere is none
function cut(pcm, rate, texts) {
  if (texts.length < 2) return [trim(pcm, rate)]; const t = talk(pcm, rate), gaps = []; let sum = 0; t.forEach(([a, z], k) => { sum += z - a; if (t[k + 1]?.[0] - z >= BREAK) gaps.push({ at: (z + t[k + 1][0]) / 2, said: sum, len: t[k + 1][0] - z }); });
  const n = texts.length, m = gaps.length; if (m < n - 1) return null; const size = texts.map(x => [...x].length), all = size.reduce((a, b) => a + b, 0), most = Math.max(...gaps.map(g => g.len));
  const miss = (k, said) => { const e = size[k] / all * sum; return Math.abs(said - e) / (.25 + .14 * e); }, still = g => 2.5 * Math.log(most / g.len), INF = Infinity;
  // the best way to every border from the front and from the back
  const to = [], from = []; for (let k = 0; k < n - 1; k++) to.push(gaps.map((g, j) => still(g) + (k ? Math.min(INF, ...gaps.slice(0, j).map((h, i) => to[k - 1][i] + miss(k, g.said - h.said) ** 2)) : miss(0, g.said) ** 2)));
  for (let k = n - 2; k >= 0; k--) from[k] = gaps.map((g, j) => k === n - 2 ? miss(n - 1, sum - g.said) ** 2 : Math.min(INF, ...gaps.slice(j + 1).map((h, i) => from[k + 1][j + 1 + i] + still(h) + miss(k + 1, h.said - g.said) ** 2)));
  const at = []; for (let k = 0; k < n - 1; k++) { const l = gaps.map((g, j) => [to[k][j] + from[k][j], j]).sort((a, b) => a[0] - b[0]); if (!(l[0][0] < INF) || (l[1] && l[1][0] - l[0][0] < 1.5)) return null; at.push(l[0][1]); }
  const said = [0, ...at.map(j => gaps[j].said), sum]; if (at.some((j, k) => k && j <= at[k - 1]) || size.some((_, k) => miss(k, said[k + 1] - said[k]) > 1.6)) return null;
  const cuts = [0, ...at.map(j => gaps[j].at), lasts(pcm, rate)]; return size.map((_, k) => trim(slice(pcm, rate, cuts[k], cuts[k + 1]), rate));
}
// A time for every word, [[word, from, to]]: spread over what is really spoken, so that no word lies in a silence.
// The end of a sentence is held to the silence that is heard close by, that way nothing drifts
function times(text, pcm, rate) {
  const words = text.split(/\s+/).filter(Boolean), t = talk(pcm, rate), sum = t.reduce((n, [a, z]) => n + z - a, 0), size = words.map(w => [...w].length + 1), all = size.reduce((a, b) => a + b, 0); if (!sum || !words.length) return null;
  const rests = []; let n = 0; for (const [a, z] of t.slice(0, -1)) rests.push(n += z - a); const ends = []; n = 0; for (const x of size) ends.push(n += x);
  const pins = [[0, 0]]; words.forEach((w, k) => {
    const near = /[.!?…]["'”’»)]*$/.test(w) ? .6 : /[,;:–—]$/.test(w) ? .3 : 0; if (!near || k === words.length - 1) return; const [n0, x0] = pins.at(-1), x = x0 + (ends[k] - n0) / (all - n0) * (sum - x0);
    const r = rests.filter(r => r > x0 + .05 && r < sum - .05 && Math.abs(r - x) < near).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]; if (r) pins.push([ends[k], r]);
  }); pins.push([all, sum]);
  const said = n => { const k = Math.max(1, pins.findIndex(p => p[0] >= n)), [a, x] = pins[k - 1], [b, y] = pins[k]; return x + (n - a) / (b - a) * (y - x); };
  const real = (x, end) => { for (const [a, z] of t) { const d = z - a; if (end ? x <= d + 1e-6 : x < d - 1e-6) return a + Math.max(0, x); x -= d; } return t.at(-1)[1]; }, ms = n => Math.round(n * 1000) / 1000;
  return words.map((w, k) => { const a = real(said(k ? ends[k - 1] : 0)), z = real(said(ends[k]), true); return [w, ms(a), ms(Math.max(a, z))]; });
}
module.exports = { unwav, wav, lasts, talk, trim, cut, times };
