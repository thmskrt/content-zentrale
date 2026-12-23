// The finished film: the scenes one behind the other, without painting them again, and one sound for all of it.
// The first half is arithmetic with sound and has tests of its own without a window (test/engine-film.test.js), the second half reads and writes in the studio.
// Nothing here ever holds a whole film: pictures go through packet by packet, sound second by second.
const Mix = (() => {
const RATE = 48000, FPS = 30, HOP = RATE / 100, SEC = RATE;    // HOP: a hundredth of a second, that is how finely loudness is looked at
const GOAL = -14, CEIL = -1.6, FLAT = -14;                     // how loud the film gets (LUFS), its highest peak (dBTP, AAC adds a few tenths), and what every recording and every piece of music is brought to first
const DUCK = 9, LEAD = .45, HOLD = .3, RISE = 1.3, BRIDGE = 1.6; // music under the voice: how much softer (dB), how long before, how long it waits, how long it takes to come back, and up to which pause it stays down
const TAIL = 1;                                                // how long a sound may ring on into the next scene
const gain = dB => 10 ** (dB / 20), dB = e => 10 * Math.log10(Math.max(e, 1e-12)), swell = u => Math.sin(Math.PI / 2 * Math.min(1, Math.max(0, u))), bend = u => .5 - .5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));
const two = n => [new Float32Array(n), new Float32Array(n)];

/* ---------- loudness and peaks ---------- */

// Integrated loudness after ITU-R BS.1770: two filters for how an ear hears, blocks of 400 ms every 100 ms, silence and very soft passages do not count
class Loud {
  constructor() { this.blocks = []; this.sum = 0; this.k = 0; this.z = [0, 0, 0, 0, 0, 0, 0, 0]; }
  add(l, r, n = l.length) {
    let [a, b, c, d, e, f, g, h] = this.z, { sum, k } = this;
    for (let i = 0; i < n; i++) {
      const x = l[i], p = 1.53512485958697 * x + a; a = -2.69169618940638 * x + 1.69065929318241 * p + b; b = 1.19839281085285 * x - .73248077421585 * p;
      const q = p + c; c = -2 * p + 1.99004745483398 * q + d; d = p - .99007225036621 * q;
      const y = r[i], u = 1.53512485958697 * y + e; e = -2.69169618940638 * y + 1.69065929318241 * u + f; f = 1.19839281085285 * y - .73248077421585 * u;
      const v = u + g; g = -2 * u + 1.99004745483398 * v + h; h = u - .99007225036621 * v;
      sum += q * q + v * v; if (++k === 4800) { this.blocks.push(sum); sum = 0; k = 0; }
    }
    this.z = [a, b, c, d, e, f, g, h].map(x => Math.abs(x) < 1e-18 ? 0 : x); this.sum = sum; this.k = k; // next to nothing would only slow the processor down
    return this;
  }
  // LUFS, -Infinity for silence
  get value() {
    const s = this.blocks, z = []; if (s.length < 4) { const n = s.length * 4800 + this.k; if (n) z.push((s.reduce((a, b) => a + b, this.sum)) / n); } else for (let k = 3; k < s.length; k++) z.push((s[k] + s[k - 1] + s[k - 2] + s[k - 3]) / 19200);
    const mean = l => l.length ? -.691 + 10 * Math.log10(l.reduce((a, b) => a + b, 0) / l.length) : -Infinity, over = (l, t) => l.filter(e => -.691 + 10 * Math.log10(e) > t), loud = over(z, -70);
    return mean(over(loud, mean(loud) - 10));
  }
}
// Points between the samples, where the highest peaks hide. Twelve neighbours each
const BETWEEN = [.25, .5, .75].map(f => { const w = Array.from({ length: 12 }, (_, k) => { const x = f - (k - 5); return Math.sin(Math.PI * x) / (Math.PI * x) * (.5 + .5 * Math.cos(Math.PI * x / 6.5)); }), s = w.reduce((a, b) => a + b); return Float64Array.from(w, x => x / s); });
const REACH = 6;
// Turns down a moment before a peak and comes back slowly, so that no peak gets above the ceiling, not even between two samples, and nothing crackles.
// What goes in comes out a little later: push() answers what is ready, end() the rest
class Limit {
  constructor({ ceil = gain(CEIL), ahead = 240, back = .12 } = {}) { Object.assign(this, { ceil, ahead, skip: ahead, back: 1 - Math.exp(-1 / (back * RATE)), l: new Float32Array(ahead), r: new Float32Array(ahead), hold: 1, ring: new Float64Array(ahead + 1).fill(1), sum: ahead + 1, at: 0, lowAt: new Float64Array(ahead + 2), lowTo: new Float32Array(ahead + 2), a: 0, b: 0, k: 0 }); }
  push(l, r) {
    const { ahead: A, ceil, back, ring } = this, L = new Float32Array(this.l.length + l.length), R = new Float32Array(L.length); L.set(this.l); L.set(l, this.l.length); R.set(this.r); R.set(r, this.r.length);
    const n = Math.max(0, L.length - A - REACH), out = two(n), need = new Float32Array(n);
    for (let a = 0; a < n; a += 64) {
      const b = Math.min(n, a + 64); let most = 0; for (let i = A + a - 5, e = A + b + REACH; i < e; i++) { const x = Math.abs(L[i]), y = Math.abs(R[i]); if (x > most) most = x; if (y > most) most = y; }
      if (most < ceil * .5) { need.fill(1, a, b); continue; }
      for (let j = a; j < b; j++) {
        const i = A + j; let p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
        if (p > ceil * .5) for (const w of BETWEEN) { let x = 0, y = 0; for (let k = 0; k < 12; k++) { x += w[k] * L[i + k - 5]; y += w[k] * R[i + k - 5]; } p = Math.max(p, Math.abs(x), Math.abs(y)); }
        need[j] = p > ceil ? ceil / p : 1;
      }
    }
    // the lowest of what is needed within reach (low: places and values, rising, in a ring from a to b), back up slowly, then the mean over the same stretch: it arrives in time and never turns sharply
    const { lowAt, lowTo } = this, N = A + 2; let { hold, sum, at, a, b, k: K } = this;
    for (let j = 0; j < n; j++, K++) {
      const v = need[j]; while (b > a && lowTo[(b - 1) % N] >= v) b--; lowAt[b % N] = K; lowTo[b++ % N] = v; while (lowAt[a % N] < K - A) a++;
      const m = lowTo[a % N]; hold = Math.min(m, hold + (1 - hold) * back); sum += hold - ring[at]; ring[at] = hold; if (++at > A) at = 0;
      const g = sum / (A + 1); out[0][j] = L[j] * g; out[1][j] = R[j] * g;
    }
    Object.assign(this, { hold, sum, at, a, b, k: K, l: L.slice(n), r: R.slice(n) }); const s = Math.min(this.skip, n); this.skip -= s; return out.map(x => x.subarray(s));
  }
  end() { return this.push(...two(this.ahead + REACH)); }
}

/* ---------- other sample rates ---------- */

// Reads a stretch at 48 kHz out of sound with another rate. src(from, n): that many samples of one channel, silent outside of the file
function bridge(rate) {
  if (rate === RATE) return { pad: 0, step: 1, make: (x, at, out) => out.set(x.subarray(0, out.length)), span: (from, n) => [from, n] };
  const gcd = (a, b) => b ? gcd(b, a % b) : a, d = gcd(rate, RATE), p = rate / d, q = RATE / d, cut = Math.min(1, q / p) * .96, H = Math.ceil(16 / cut), W = 2 * H, tables = new Map();
  // one set of weights per place between two samples, made when it is needed
  const table = f => { let t = tables.get(f); if (!t) { t = new Float32Array(W); let s = 0; for (let k = 0; k < W; k++) { const x = f / q - (k - H + 1), w = Math.abs(x) >= H ? 0 : .5 + .5 * Math.cos(Math.PI * x / H); s += t[k] = (x ? Math.sin(Math.PI * cut * x) / (Math.PI * x) : cut) * w; } for (let k = 0; k < W; k++) t[k] /= s; tables.set(f, t); } return t; };
  return {
    span: (from, n) => { const a = Math.floor(from * p / q) - H + 1; return [a, Math.floor((from + n - 1) * p / q) + H + 1 - a]; },
    make: (x, from, out) => { const a = Math.floor(from * p / q) - H + 1; for (let j = 0; j < out.length; j++) { const m = (from + j) * p, i = Math.floor(m / q), t = table(m - i * q), o = i - H + 1 - a; let s = 0; for (let k = 0; k < W; k++) s += t[k] * x[o + k]; out[j] = s; } },
  };
}

/* ---------- music ---------- */

// Energy per hundredth of a second and loudness of something that is read piece by piece: { len, read(from, n) }
async function survey(tape, check = () => {}) {
  const env = new Float32Array(Math.ceil(tape.len / HOP)), loud = new Loud();
  for (let at = 0; at < tape.len; at += SEC) { check(); const n = Math.min(SEC, tape.len - at), [l, r] = await tape.read(at, n); loud.add(l, r); energy(l, r, env, at / HOP); }
  return { env, loud: loud.value };
}
function energy(l, r, env, at = 0) { for (let k = 0; k * HOP < l.length && at + k < env.length; k++) { let s = 0; const e = Math.min(l.length, (k + 1) * HOP); for (let i = k * HOP; i < e; i++) s += l[i] * l[i] + r[i] * r[i]; env[at + k] = s / (e - k * HOP); } return env; }
const alike = (a, i, b, j, n) => { let ma = 0, mb = 0; for (let k = 0; k < n; k++) { ma += a[i + k]; mb += b[j + k]; } ma /= n; mb /= n; let x = 0, y = 0, z = 0; for (let k = 0; k < n; k++) { const u = a[i + k] - ma, v = b[j + k] - mb; x += u * v; y += u * u; z += v * v; } return y && z ? x / Math.sqrt(y * z) : 0; };

// How a piece of music is repeated so that nobody hears where. It plays from `begin` to `end`, the last `fade` samples lie over the first ones from `again` on.
// The end is moved to where its beat falls onto the beat of the beginning, first roughly, then to the sample. rho: how alike both are there, for an even crossfade
async function round(tape, env) {
  const N = env.length, soft = new Float32Array(N); let s = 0; for (let k = 0; k < N + 20; k++) { if (k < N) s += env[k]; if (k >= 40) s -= env[k - 40]; if (k >= 20) soft[k - 20] = dB(Math.max(0, s) / 40); }
  const heard = [...soft].filter(x => x > -60).sort((a, b) => a - b), usual = heard[heard.length >> 1] ?? -99, first = env.findIndex(e => e > 1e-6), begin = first > 20 ? first - 2 : 0; let S = Math.max(begin, soft.findIndex(x => x >= usual - 9)), E = N; while (E > S && soft[E - 1] < usual - 6) E--;
  if (E - S < 200) { S = begin; E = N; } const len = E - S, X = Math.min(400, Math.floor(len / 5)), far = Math.min(600, Math.floor(len / 5)); if (X < 5) return { begin: 0, again: 0, end: tape.len, fade: 0, rho: 0 };
  const flux = new Float32Array(N); for (let k = 1; k < N; k++) flux[k] = Math.max(0, dB(env[k] + 1e-7) - dB(env[k - 1] + 1e-7)); const mean = a => { let t = 0; for (let k = a; k < a + X; k++) t += env[k]; return dB(t / X); }, head = mean(S);
  let end = E, best = -9; for (let e = E; e >= E - far; e--) { const v = alike(flux, e - X, flux, S, X) - Math.abs(mean(e - X) - head) * .05 - (E - e) * 1e-5; if (v > best) { best = v; end = e; } }
  const n = Math.min(2 * SEC, X * HOP), mid = (X * HOP - n) >> 1, mono = async (at, n) => { const [l, r] = await tape.read(at, n), o = new Float32Array(n >> 2); for (let k = 0; k < o.length; k++) for (let i = 0; i < 4; i++) o[k] += l[4 * k + i] + r[4 * k + i]; return o; };
  const a = await mono((end - X) * HOP + mid - 480, n + 960), b = await mono(S * HOP + mid, n); let rho = -1, shift = 0; for (let d = -120; d <= 120; d++) { const v = alike(a, 120 + d, b, 0, b.length); if (v > rho) { rho = v; shift = d * 4; } }
  return { begin: begin * HOP, again: S * HOP, end: Math.min(tape.len, end * HOP + shift), fade: X * HOP, rho: Math.max(0, rho) };
}
// One piece of music in its place in the film (samples): plays once when it is long enough, otherwise round and round. tapes: the same piece twice, because the end and the beginning sound together
class Band {
  constructor({ tapes, plan, at, to, gain = 1, rise = .02, fall = 3 }) { const long = to - at; Object.assign(this, { tapes, plan, at, to, gain, rise: Math.min(rise * RATE, long / 4), fall: Math.min(fall * RATE, long / 3), once: tapes[0].len - plan.begin >= long || !plan.fade }); }
  async read(from, n) {
    const a = Math.max(from, this.at), b = Math.min(from + n, this.to); if (a >= b) return null; const out = two(n), { begin, again, end, fade, rho } = this.plan, o = a - from, m = b - a;
    const lay = async (tape, src, dst, count, shape) => { const [l, r] = await tape.read(src, count); for (let k = 0; k < count; k++) { const g = shape ? shape(src + k) : 1; out[0][dst + k] += l[k] * g; out[1][dst + k] += r[k] * g; } };
    if (this.once) await lay(this.tapes[0], begin + a - this.at, o, m); else {
      const lap = end - fade - again, off = end - fade - begin, p = a - this.at; // where the second time begins, and how far the times are apart
      for (let c = Math.max(0, Math.floor((p - off - fade) / lap)); ; c++) {
        const start = c ? off + (c - 1) * lap : 0, src = c ? again : begin, stop = start + end - src; if (start >= p + m) break; if (stop <= p) continue;
        const x = Math.max(p, start), y = Math.min(p + m, stop); await lay(this.tapes[c % 2], src + x - start, o + x - p, y - x, i => { const u = (i - (end - fade)) / fade, v = c ? (i - again) / fade : 1; let g = 1; if (u > 0) g = Math.cos(Math.PI / 2 * u) / even(u, rho); if (v < 1) g *= swell(v) / even(v, rho); return g; });
      }
    }
    for (let k = 0; k < m; k++) { const x = a + k - this.at, y = this.to - a - k, g = this.gain * (x < this.rise ? swell(x / this.rise) : 1) * (y < this.fall ? swell(y / this.fall) : 1); out[0][o + k] *= g; out[1][o + k] *= g; }
    return out;
  }
}
const even = (u, rho) => Math.sqrt(1 + 2 * rho * Math.sin(Math.PI / 2 * u) * Math.cos(Math.PI / 2 * u));

// How far the music is down (0 to 1), for every hundredth of a second of the film. talk: where somebody speaks, [from, to] in seconds, in order.
// Because the voice is known beforehand, the music is already down when it begins. It stays down in the pauses of a speaker and comes back only when there is really nothing
function dip(talk, dur) {
  const d = new Float32Array(Math.ceil(dur * 100) + 2), l = []; for (const [a, b] of talk) { const last = l.at(-1); if (last && a - last[1] < BRIDGE) last[1] = Math.max(last[1], b); else l.push([a, b]); }
  for (const [a, b] of l) for (let k = Math.max(0, Math.floor((a - LEAD) * 100)); k < d.length && k / 100 < b + HOLD + RISE; k++) { const t = k / 100; d[k] = Math.max(d[k], t < a ? bend((t - a + LEAD) / LEAD) : t <= b + HOLD ? 1 : bend(1 - (t - b - HOLD) / RISE)); }
  return d;
}
// Where in a recording somebody speaks, in seconds. loud: its loudness
function talking(env, loud) {
  const l = []; let from = -1; for (let k = 0; k <= env.length; k++) { const on = k < env.length && dB(env[k]) > loud - 24; if (on && from < 0) from = k; if (!on && from >= 0) { const last = l.at(-1); if (last && from - last[1] < 12) last[1] = k; else l.push([from, k]); from = -1; } }
  return l.filter(([a, b]) => b - a > 4).map(([a, b]) => [a / 100, b / 100]);
}

/* ---------- everything together ---------- */

// secs: [{ at, len, voice?: { key, at, gain }, sounds: [{ key, at, gain }] }], at and len of the scene in samples of the film, at of the others in seconds from its beginning.
// load(key): the whole sound as [left, right] at 48 kHz, they are short and only the last ones are kept. bands: the music. total: samples of the film
class Desk {
  constructor({ secs, load, total, bands = [] }) { Object.assign(this, { secs, total, bands, load, kept: new Map(), lens: new Map(), said: new Map(), under: null }); }
  async get(key) {
    const { kept, lens } = this; let d = kept.get(key); if (d) { kept.delete(key); kept.set(key, d); return d; } d = await this.load(key); kept.set(key, d); lens.set(key, d[0].length);
    let sum = 0; for (const [l] of kept.values()) sum += l.length; for (const [k, [l]] of kept) { if (sum < 120 * RATE || k === key) break; kept.delete(k); sum -= l.length; } return d;
  }
  // Listens to every recording: all of them are brought to the same loudness, and the music learns where somebody speaks
  async listen(check = () => {}, say = () => {}) {
    const talk = [];
    for (const [k, s] of this.secs.entries()) {
      check(); say(k / this.secs.length); if (!s.voice) continue; const [l, r] = await this.get(s.voice.key), loud = new Loud().add(l, r).value, from = s.at + Math.round((s.voice.at || 0) * RATE);
      this.said.set(s, loud > -65 ? gain(Math.min(26, FLAT - loud)) * (s.voice.gain ?? 1) : 1); if (loud > -65) for (const [a, b] of talking(energy(l, r, new Float32Array(Math.ceil(l.length / HOP))), loud)) talk.push([from / RATE + a, from / RATE + b]);
    }
    this.under = dip(talk.sort((a, b) => a[0] - b[0]), this.total / RATE).map(d => gain(-DUCK * d));
  }
  // Lays n samples of a sound that begins at `start` of the film into the window that begins at `from`. stop: it ends there at the latest, softly
  lay(out, from, [l, r], start, g, stop = Infinity) {
    const n = out[0].length, end = Math.min(start + l.length, stop), a = Math.max(from, start), b = Math.min(from + n, end), soft = Math.min(TAIL * RATE, stop - start);
    for (let k = a; k < b; k++) { const i = k - start, o = k - from; let h = g; if (i < 96) h *= (i + .5) / 96; const rest = start + l.length - k; if (rest < 384) h *= rest / 384; if (stop - k < soft) h *= bend((stop - k) / soft); out[0][o] += l[i] * h; out[1][o] += r[i] * h; }
  }
  async read(from, n) {
    const out = two(n), to = from + n;
    for (const s of this.secs) {
      if (s.at >= to) break; const stop = s.at + s.len + TAIL * RATE;
      const lay = async (x, g, stop) => { const a = s.at + Math.round((x.at || 0) * RATE); if (a < to && a + (this.lens.get(x.key) ?? Infinity) > from) this.lay(out, from, await this.get(x.key), a, g, stop); };
      if (s.voice) await lay(s.voice, this.said.get(s) ?? 1); if (stop > from) for (const x of s.sounds || []) await lay(x, x.gain ?? 1, stop);
    }
    for (const b of this.bands) { const m = await b.read(from, n); if (!m) continue; for (let k = 0; k < n; k++) { const t = (from + k) / HOP, i = Math.floor(t), g = this.under ? this.under[i] + (this.under[i + 1] - this.under[i]) * (t - i) : 1; out[0][k] += m[0][k] * g; out[1][k] += m[1][k] * g; } }
    const rest = this.total - from; if (rest <= n + 480) for (let k = Math.max(0, rest - 480); k < n; k++) { const g = Math.max(0, (rest - k) / 480); out[0][k] *= g; out[1][k] *= g; } // the last hundredth of a second fades, so that the end does not click
    return out;
  }
  // The finished sound, second by second: with that much more or less, below the ceiling
  async *run(g, check = () => {}) {
    const lim = new Limit(); for (let at = 0; at < this.total; at += SEC) { check(); const [l, r] = await this.read(at, Math.min(SEC, this.total - at)); if (g !== 1) for (let k = 0; k < l.length; k++) { l[k] *= g; r[k] *= g; } yield lim.push(l, r); } yield lim.end();
  }
  // By how much everything has to be raised or lowered. The limiter takes a little away, so it is asked with it, a second time when the first step was a big one
  async master(check, say = () => {}) {
    let g = 1, got = -Infinity; for (let k = 0; k < 3; k++) { const m = new Loud(); let n = 0; for await (const [l, r] of this.run(g, check)) { m.add(l, r); n += l.length; say(k, n / this.total); } got = m.value; if (got === -Infinity) return { gain: 1, loud: got }; const d = Math.min(GOAL - got, 26 - 20 * Math.log10(g)); g *= gain(d); got += d; if (Math.abs(d) < 1) break; }
    return { gain: g, loud: got };
  }
}
return { RATE, FPS, SEC, HOP, FLAT, Loud, Limit, bridge, survey, round, Band, dip, talking, energy, Desk, gain, two };
})();
if (typeof module === 'object') module.exports = Mix;

/* ---------- in the studio ---------- */

if (typeof Studio === 'object') (() => {
const { RATE, FPS, SEC } = Mix, M = Mediabunny, BIT = 12e6;
// A file of the project folder, read in pieces of a few megabytes
const reach = ({ url, size }, cache = 24) => new M.CustomSource({ getSize: () => size, maxCacheSize: cache * 2 ** 20, prefetchProfile: 'network', read: async (a, b) => { const r = await fetch(url, { headers: { range: `bytes=${a}-${b - 1}` } }).catch(() => null); if (r?.status !== 206) throw Studio.fault('gone', 'Eine Datei fehlt im Projektordner.'); return r.body; } });
const hold = kit => { if (kit.signal.aborted) throw Studio.fault('stopped', 'Angehalten.'); };

// Sound that is too long to be held as a whole: { len, read(from, n) } at 48 kHz, one stretch after the other. Going back begins anew
class Tape {
  static async open(source) {
    const input = new M.Input({ source, formats: M.ALL_FORMATS }), track = await input.getPrimaryAudioTrack().catch(e => { if (e.kind) throw e; return null; }); if (!track || !await track.canDecode()) { input.dispose(); throw Studio.fault('broken', 'Eine Musikdatei lässt sich nicht lesen.'); }
    const rate = await track.getSampleRate(); return Object.assign(new Tape(), { input, sink: new M.AudioSampleSink(track), rate, len: Math.floor(await track.computeDuration() * RATE), turn: Mix.bridge(rate), have: Mix.two(0), at: 0, it: null });
  }
  async read(from, n) { if (!n) return Mix.two(0); const [a, m] = this.turn.span(from, n), src = await this.fetch(a, m); return src.map(x => { const o = new Float32Array(n); this.turn.make(x, from, o); return o; }); }
  // n samples from a on, as they are in the file, silent where there are none
  async fetch(a, n) {
    const to = a + n, first = Math.max(0, a); if (!this.it || first < this.at || first > this.at + this.have[0].length + 2 * this.rate) { this.it?.return(); const t = Math.max(0, first / this.rate - .25); this.it = this.sink.samples(t); this.at = Math.round(t * this.rate); this.have = Mix.two(0); }
    const more = []; let end = this.at + this.have[0].length; while (end < to) { const { value: s, done } = await this.it.next(); if (done) break; const p = Math.round(s.timestamp * this.rate), c = s.numberOfFrames, l = new Float32Array(c); s.copyTo(l, { planeIndex: 0, format: 'f32-planar' }); let r = l; if (s.numberOfChannels > 1) { r = new Float32Array(c); s.copyTo(r, { planeIndex: 1, format: 'f32-planar' }); } s.close(); if (p + c > end) { more.push([p, l, r]); end = p + c; } }
    const keep = Math.min(first, end), old = this.have, have = Mix.two(end - keep); old.forEach((x, c) => have[c].set(x.subarray(Math.min(x.length, keep - this.at)))); for (const [p, l, r] of more) [l, r].forEach((x, c) => { const cut = Math.max(0, keep - p); if (cut < x.length) have[c].set(x.subarray(cut), p + cut - keep); }); this.at = keep; this.have = have;
    return have.map(x => { const o = new Float32Array(n), s = x.subarray(Math.max(0, a - keep), Math.max(0, to - keep)); o.set(s, Math.max(0, keep - a)); return o; });
  }
  close() { this.it?.return(); this.input.dispose(); }
}

// The pictures of one scene. fits: they can be taken over as they are, one every thirtieth of a second. words: what a decoder has to know to read them.
// A file is only open while it is read, otherwise forty of them would lie in memory
class Reel {
  constructor(make) { this.make = make; }
  async track() { this.input ||= new M.Input({ source: this.make(), formats: [M.MP4, M.QTFF] }); const t = await this.input.getPrimaryVideoTrack(); if (!t) throw Studio.fault('broken', 'Eine Szene lässt sich nicht lesen.'); return t; }
  close() { this.input?.dispose(); this.input = null; }
  // dur: how long the scene should be, in case its pictures do not tell
  async look(w, h, dur) {
    const t = await this.track(), stamps = []; let key; for await (const p of new M.EncodedPacketSink(t).packets(undefined, undefined, { metadataOnly: true })) { key ??= p.type === 'key'; stamps.push(p.timestamp); }
    if (!stamps.length) throw Studio.fault('broken', 'Eine Szene lässt sich nicht lesen.'); stamps.sort((a, b) => a - b); this.first = stamps[0]; this.frames = stamps.length; this.config = await t.getDecoderConfig(); const d = this.config?.description; this.words = d ? (ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d)).join() : '';
    this.fits = await t.getCodec() === 'avc' && await t.getDisplayWidth() === w && await t.getDisplayHeight() === h && !await t.getRotation() && key && !!this.words && stamps.every((t, k) => Math.abs(t - this.first - k / FPS) < .004);
    if (!this.fits) { if (!await t.canDecode()) throw Studio.fault('broken', 'Eine Szene lässt sich nicht lesen.'); this.frames = Math.max(1, Math.round((dur || await t.computeDuration() - this.first) * FPS)); } this.close(); return this;
  }
  // Every picture in turn, painted onto g. For scenes that have to be written anew
  async *paint(g, w, h) {
    const { first, frames: n } = this, sink = new M.VideoSampleSink(await this.track()); let k = 0;
    for await (const s of sink.samplesAtTimestamps(function* () { for (let k = 0; k < n; k++) yield first + (k + .5) / FPS; }())) { if (s) { const f = Math.max(w / s.displayWidth, h / s.displayHeight), a = s.displayWidth * f, b = s.displayHeight * f; s.draw(g, (w - a) / 2, (h - b) / 2, a, b); s.close(); } yield k++; }
  }
}
// A scene that does not fit is written anew, the way all of them are
async function anew(reel, x, kit) {
  const parts = [], c = kit.paper(x.w, x.h), it = reel.paint(c.getContext('2d', { alpha: false }), x.w, x.h);
  const { size, dur } = await kit.film({ w: x.w, h: x.h, fps: FPS, dur: reel.frames / FPS, rate: BIT, signal: kit.signal, write: (at, b) => { parts.push([at, b.slice()]); }, draw: async g => { await it.next(); g.drawImage(c, 0, 0); } }); await it.return();
  const file = new Uint8Array(size); for (const [at, b] of parts) file.set(b, at); reel.close(); const blob = new Blob([file]); return new Reel(() => new M.BlobSource(blob)).look(x.w, x.h, dur);
}

// x: { w, h, title, secs: [{ film: { url, size, dur }, voice?: { url, at, gain }, sounds: [{ url, at, gain }] }], music: [{ url, size, from, to, gain }] }, from and to of the music: the first and the last scene it belongs to.
// Writes the film through kit.write and answers { size, dur, frames: how many every scene has, loud, painted: how many scenes had to be written anew }.
// say: 0 to 1 while the sound is measured, 1 to 2 while everything is written
Studio.can.film = async (x, kit) => {
  const reels = [], tapes = [], check = () => hold(kit), say = d => kit.say(null, d); let out;
  try {
    for (const s of x.secs) { check(); const r = new Reel(() => reach(s.film)); reels.push(r); await r.look(x.w, x.h, s.film.dur); }
    // What most scenes have in common is what the film gets. The others are written anew, and if even that does not match, all of them
    const votes = new Map(); for (const r of reels) if (r.fits) votes.set(r.words, (votes.get(r.words) || 0) + r.frames); const usual = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0]; let painted = 0;
    if (usual) for (const [k, r] of reels.entries()) if (!r.fits || r.words !== usual) { check(); reels[k] = await anew(r, x, kit); painted++; } const whole = !usual || reels.some(r => !r.fits || r.words !== usual); if (whole) painted = reels.length;
    let sum = 0; const starts = reels.map(r => { const s = sum; sum += r.frames; return s; }), per = RATE / FPS, total = sum * per, ends = k => k + 1 < starts.length ? starts[k + 1] * per : total;

    const bands = [], loop = new Map(); for (const [k, m] of x.music.entries()) {
      let at = starts[m.from] * per, to = ends(m.to), rise = at ? 1.5 : .02, fall = to === total ? 3 : 2; if (at >= to) continue;
      const next = x.music[k + 1], last = x.music[k - 1]; if (next && ends(m.to) === starts[next.from] * per) { to = Math.min(total, to + SEC); fall = 2; } if (last && ends(last.to) === at && at) { at -= SEC; rise = 2; } // one goes over into the next
      const pair = []; for (let c = 0; c < 2; c++) { const t = await Tape.open(reach(m, 4)); tapes.push(t); pair.push(t); } if (!loop.has(m.url)) { const v = await Mix.survey(pair[0], check); loop.set(m.url, { ...await Mix.round(pair[0], v.env), loud: v.loud }); }
      const plan = loop.get(m.url); if (plan.loud > -65) bands.push(new Mix.Band({ tapes: pair, plan, at, to, gain: Mix.gain(Mix.FLAT - plan.loud) * m.gain, rise, fall }));
    }
    const load = async url => { const b = await kit.sound(url), l = b.getChannelData(0); return [l, b.numberOfChannels > 1 ? b.getChannelData(1) : l]; }, key = v => ({ ...v, key: v.url });
    const desk = new Mix.Desk({ total, bands, load, secs: x.secs.map((s, k) => ({ at: starts[k] * per, len: reels[k].frames * per, voice: s.voice && key(s.voice), sounds: s.sounds.map(key) })) });
    await desk.listen(check, d => say(d * .3)); const master = await desk.master(check, (k, d) => say(.3 + (k ? .4 + .3 * d : .4 * d)));

    // The encoder of the app, not the one of the system: this one says how much it puts in front, so that sound and picture stay together to the sample
    M.registerAacEncoder(); let size = 0; out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'reserve' }), target: new M.StreamTarget(new WritableStream({ async write({ data, position }) { size = Math.max(size, position + data.byteLength); await kit.write(position, data); } }), { chunked: true, chunkSize: 4 * 2 ** 20 }) });
    const c = whole && kit.paper(x.w, x.h), g = c && c.getContext('2d', { alpha: false }), video = whole ? new M.CanvasSource(c, { codec: 'avc', quality: new M.Quality({ bitrate: BIT }), keyFrameInterval: 2 }) : new M.EncodedVideoPacketSource('avc'), audio = new M.AudioSampleSource({ codec: 'aac', quality: new M.Quality({ bitrate: 256e3 }) });
    out.addVideoTrack(video, { frameRate: FPS, maximumPacketCount: sum + 8 }); out.addAudioTrack(audio, { maximumPacketCount: Math.ceil(total / 1024) + 16 }); if (x.title) out.setMetadataTags({ title: x.title }); await out.start(); say(1);
    const pictures = (async function* () {
      let n = 0; for (const [k, r] of reels.entries()) {
        if (whole) for await (const f of r.paint(g, x.w, x.h)) { await video.add((starts[k] + f) / FPS, 1 / FPS); yield ++n; }
        else for await (const p of new M.EncodedPacketSink(await r.track()).packets()) { await video.add(p.clone({ timestamp: (starts[k] + Math.round((p.timestamp - r.first) * FPS)) / FPS, duration: 1 / FPS, sequenceNumber: n }), n ? undefined : { decoderConfig: r.config }); yield ++n; }
        r.close();
      }
    })();
    let at = 0, seen = 0; for await (const [l, r] of desk.run(master.gain, check)) { // a second of sound, then the pictures that go with it
      if (l.length) { const data = new Float32Array(2 * l.length); data.set(l); data.set(r, l.length); const s = new M.AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: at / RATE }); await audio.add(s); s.close(); at += l.length; }
      while (seen < Math.min(sum, at / per)) { const { value, done } = await pictures.next(); if (done) break; seen = value; if (!(seen % 30)) { check(); say(1 + seen / sum); if (whole) await new Promise(ok => setTimeout(ok)); } }
    }
    check(); await out.finalize(); return { size, dur: sum / FPS, frames: reels.map(r => r.frames), loud: Math.round(master.loud * 10) / 10, painted };
  } catch (e) { await out?.cancel().catch(() => {}); throw kit.signal.aborted ? Studio.fault('stopped', 'Angehalten.') : e; } finally { for (const x of [...reels, ...tapes]) x.close(); }
};
})();
