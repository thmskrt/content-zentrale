// Draws one scene at any moment of its time. The page plays it live with this, the studio films it.
// const s = await Scene.load({ spec, take, text, look, wide, pics: { id: { url, cut } } }, url => picture);  s.draw(g, t) paints the moment t (seconds).
// Nothing is remembered from one frame to the next, so one can jump anywhere. What never changes is painted once and kept (sprites, cut-outs, blurred copies).
const Scene = (() => {
  const TAU = Math.PI * 2, { clamp, plain, said } = SceneSpec, lerp = (a, b, k) => a + (b - a) * k, part = (t, a, b) => clamp((t - a) / (b - a || 1e-6), 0, 1);
  const E = { in: k => k * k * k, out: k => 1 - (1 - k) ** 3, both: k => k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2, soft: k => k * k * (3 - 2 * k), expo: k => k >= 1 ? 1 : 1 - 2 ** (-9 * k), back: k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2 };
  // Chance that is the same every time: hash of a number, and a soft curve through such numbers
  const hash = (n, s = 0) => { const x = Math.sin(n * 127.1 + s * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); }, noise = (t, s = 0) => { const k = Math.floor(t), f = t - k; return lerp(hash(k, s), hash(k + 1, s), f * f * (3 - 2 * f)) * 2 - 1; };
  const paper = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const rgb = c => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c) || [0, '80', '80', '80']; return [1, 2, 3].map(k => parseInt(m[k], 16)); }, mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, n) => Math.round(clamp(lerp(v, B[n], k), 0, 255)).toString(16).padStart(2, '0')).join(''); };
  const see = (c, a) => { const [r, g, b] = rgb(c); return `rgb(${r} ${g} ${b} / ${a})`; }, light = c => { const [r, g, b] = rgb(c); return (r * .3 + g * .59 + b * .11) / 255; };
  const shapes = {}; // name → (g, o), in scene-shapes.js and scene-solid.js

  /* ---------- movement ---------- */

  // One curve through all places of a thing: it starts softly, runs through what lies between without stopping, and is still moving when the shot is cut. list: [[t, value]]
  function curve(list, open) {
    const p = []; for (const x of list) if (p.length && x[0] - p.at(-1)[0] < 1e-3) p.at(-1)[1] = x[1]; else p.push([...x]); if (p.length < 2) return () => p[0][1];
    const d = p.slice(1).map((x, k) => (x[1] - p[k][1]) / (x[0] - p[k][0])), m = p.map((_, k) => k === 0 ? d[0] * .3 : k === p.length - 1 ? (open ? d.at(-1) * .55 : 0) : d[k - 1] * d[k] <= 0 ? 0 : 2 * d[k - 1] * d[k] / (d[k - 1] + d[k]));
    return t => { if (t <= p[0][0]) return p[0][1]; if (t >= p.at(-1)[0]) return p.at(-1)[1]; let k = 0; while (t > p[k + 1][0]) k++; const h = p[k + 1][0] - p[k][0], u = (t - p[k][0]) / h, a = 1 - u; return (1 + 2 * u) * a * a * p[k][1] + u * a * a * h * m[k] + u * u * (3 - 2 * u) * p[k + 1][1] - u * u * a * h * m[k + 1]; };
  }
  // moves: [{ at (it begins), over (it takes, 0 = at once), … }] become one curve for each property
  function track(base, moves, props, from, to) {
    return Object.fromEntries(props.map(k => {
      const list = [[from, base[k]]]; let v = base[k], end = from;
      for (const m of [...moves].sort((a, b) => a.at - b.at)) { let a = clamp(m.at, from, to); if (a < end - .01) { v = curve(list)(a); while (list.length && list.at(-1)[0] >= a) list.pop(); } if (!list.length || a > list.at(-1)[0] + .001) list.push([a, v]); const b = Math.min(to, a + Math.max(.001, m.over)); list.push([Math.max(b, a + .001), m[k]]); v = m[k]; end = b; }
      return [k, curve(list, end >= to - .1)];
    }));
  }
  const at = (tr, t) => { const o = {}; for (const k in tr) o[k] = tr[k](t); return o; };

  /* ---------- pictures ---------- */

  // A painted picture is made ready once. whole: as it is. figure: what stands before pure black (or white) is cut out, by filling the ground from the edge.
  // glow: light on black, only the light stays. shadow: something dark on white, only the dark stays
  function ready(b, cut, bw) {
    const c = paper(b.width, b.height), g = c.getContext('2d', { willReadFrequently: cut !== 'whole' }), W = c.width, H = c.height; if (bw) g.filter = 'grayscale(1)'; g.drawImage(b, 0, 0); g.filter = 'none'; if (cut === 'whole') return c;
    const im = g.getImageData(0, 0, W, H), d = im.data, n = W * H, L = new Uint8Array(n); for (let k = 0; k < n; k++) L[k] = (d[k * 4] * 77 + d[k * 4 + 1] * 150 + d[k * 4 + 2] * 29) >> 8;
    if (cut === 'glow' || cut === 'shadow') { const dark = cut === 'shadow'; for (let k = 0; k < n; k++) { const x = k % W, y = (k / W) | 0, edge = Math.min(1, Math.min(x, y, W - 1 - x, H - 1 - y) / (H * .07)), a = clamp(((dark ? 250 - L[k] : L[k]) - 14) / 226, 0, 1) * edge; if (dark) { d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = 0; } else for (let q = 0; q < 3; q++) d[k * 4 + q] = Math.min(255, d[k * 4 + q] / Math.max(.02, L[k] / 255)); d[k * 4 + 3] = a * 255; } g.putImageData(im, 0, 0); return c; }
    let edge = 0; for (let x = 0; x < W; x += 7) edge += L[x]; const white = edge / Math.ceil(W / 7) > 150, T = white ? 226 : 26, bare = white ? k => L[k] > T : k => L[k] < T, out = new Uint8Array(n), stack = new Int32Array(n); let s = 0; const push = k => { if (!out[k] && bare(k)) { out[k] = 1; stack[s++] = k; } };
    for (let x = 0; x < W; x++) { push(x); push(n - 1 - x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (s) { const k = stack[--s], x = k % W; if (x) push(k - 1); if (x < W - 1) push(k + 1); if (k >= W) push(k - W); if (k < n - W) push(k + W); }
    // The edge gets soft: as much as its neighbours belong to it, and nearly bare pixels at the border give way
    const A = new Float32Array(n); for (let k = 0; k < n; k++) A[k] = out[k] ? 0 : 1; const B = new Float32Array(n); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0, m = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) { v += A[Y * W + X]; m++; } } B[y * W + x] = v / m; }
    for (let k = 0; k < n; k++) d[k * 4 + 3] = clamp((B[k] - .3) / .7, 0, 1) * 255; g.putImageData(im, 0, 0); return c;
  }
  // The same, small and blurred. Stretched it looks out of focus, and costs nothing
  function soften(b, f, px) { const c = paper(b.width / f + 8, b.height / f + 8), g = c.getContext('2d'); g.filter = `blur(${px}px)`; g.imageSmoothingQuality = 'high'; g.drawImage(b, 4, 4, c.width - 8, c.height - 8); return c; }
  function mask(b, paint) { const c = paper(b.width, b.height), g = c.getContext('2d'); g.drawImage(b, 0, 0); g.globalCompositeOperation = 'destination-in'; paint(g, c.width, c.height); return c; }
  // One picture in several depths, each cut out softly around the point (fx, fy) and moved more than the one behind it
  function slices(b, kind, fx, fy) {
    const grad = (g, W, H, r, a, b) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(Math.max(0, a), kind === 'front' ? '#000' : 'transparent'); q.addColorStop(Math.min(1, b), kind === 'front' ? 'transparent' : '#000'); g.translate(W * fx / 100, H * fy / 100); g.scale(r * W, r * W * (kind === 'front' ? .92 : .72)); g.fillStyle = q; g.fillRect(-20, -20, 40, 40); };
    if (kind === 'tunnel') return [[b, .72], ...[[.1, .22], [.2, .36], [.34, .54], [.5, .76]].map(([a, z], k) => [mask(b, (g, W, H) => grad(g, W, H, 1, a, z)), .84 + k * .14])];
    if (kind === 'front') return [[b, .8], [mask(b, (g, W, H) => grad(g, W, H, .3, .62, 1)), 1.06]];
    if (kind === 'floor') { const y = fy / 100, n = 5; return [[b, .8], ...Array.from({ length: n }, (_, k) => { const a = lerp(y, 1, k / n), z = lerp(y, 1, (k + .9) / n); return [mask(b, (g, W, H) => { const q = g.createLinearGradient(0, a * H, 0, z * H); q.addColorStop(0, 'transparent'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, W, H); }), .86 + k * .1]; })]; }
    return [[b, 1]];
  }

  /* ---------- one scene ---------- */

  async function load({ spec, take = null, text = '', look = {}, wide = true, pics = {} }, picture) {
    const W = wide ? 1920 : 1080, H = wide ? 1080 : 1920, U = 10.8, L = { font: 'Playfair Display', second: 'Archivo Black', paper: '#000000', ink: '#ffffff', accent: '#ffffff', bw: true, ...look }, T = SceneSpec.time(spec, { take, text }), art = new Map(), missing = [];
    const need = new Set(T.shots.flatMap(s => s.layers).filter(l => l.kind === 'picture').map(l => l.pic));
    await Promise.all([...need].map(async id => { const p = pics[id]; if (!p?.url) { missing.push(id); return; } try { const b = await picture(p.url), video = b.at ? b : null; art.set(id, video ? { video } : { b: ready(b, p.cut || 'whole', L.bw && !p.own), cut: p.cut || 'whole' }); } catch (e) { if (e.kind === 'stopped') throw e; missing.push(id); } }));
    const sharp = (a, l) => a.parts?.[l.depth + l.fx + l.fy] || ((a.parts ||= {})[l.depth + l.fx + l.fy] = slices(a.b, l.depth, l.fx, l.fy)), shade = a => a.shade ||= (() => { const c = paper(a.b.width, a.b.height), g = c.getContext('2d'); g.drawImage(a.b, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); return c; })(), blurred = b => b.soft ||= [soften(b, 4, 2.5), soften(b, 8, 5)];
    // Which colours a shot has: on ink everything turns around, so writing can always be read
    const colours = s => { const bg = s.ground === 'ink' ? L.ink : s.ground === 'grey' ? mix(L.paper, L.ink, light(L.paper) > .5 ? .22 : .16) : L.paper, fg = s.ground === 'ink' ? L.paper : L.ink, accent = Math.abs(light(L.accent) - light(bg)) < .12 ? fg : L.accent; return { bg, fg, accent, dark: light(bg) < .5, tone: t => ({ ink: fg, dim: mix(bg, fg, .56), faint: mix(bg, fg, .24), accent, paper: bg }[t] || fg) }; };
    const shots = T.shots.map(s => ({ ...s, layers: s.layers.map(l => ({ ...l, ...(l.kind === 'text' && lines(l = { ...l })), ...(l.kind === 'text' && { x: l.x, y: l.y, half: l.half }) })) })).map(apart).map((s, n) => ({ ...s, n, c: colours(s), eye: track({ x: s.cam[0]?.x ?? 50, y: s.cam[0]?.y ?? 50, zoom: Math.log2(s.cam[0]?.zoom ?? 1), roll: s.cam[0]?.roll ?? 0 }, s.cam.slice(1).map(c => ({ ...c, zoom: Math.log2(c.zoom) })), ['x', 'y', 'zoom', 'roll'], s.from, s.to + .8), things: s.layers.map((l, k) => ({ ...l, seed: n * 31 + k * 7 + 3, way: track(l, l.moves || [], l.moves ? ['x', 'y', 'size', 'turn', 'alpha', 'blur'] : [], l.from, l.to) })) }));

    /* writing: broken into lines once, every word with its place and the moment it is spoken */
    function face(l, px) { const f = l.font === 'sans' ? L.second : L.font; return `${{ 'Playfair Display': 800, 'Cormorant Garamond': 600, 'Bodoni Moda': 700 }[f] || 400} ${px}px "${f}", ${l.font === 'sans' ? 'sans-serif' : 'serif'}`; }
    function lines(l) {
      const g = paper(8, 8).getContext('2d'), px = 100; g.font = face(l, px); const tight = l.font === 'sans' ? -.02 : -.012; g.letterSpacing = tight * px + 'px'; const words = l.text.split(' ').map(w => l.caps ? w.toUpperCase() : w), gap = g.measureText(' ').width, wd = words.map(w => g.measureText(w).width), max = Math.max(W * l.width / 100 / (l.size * U / px), Math.max(...wd) * 1.001);
      const wrap = m => { const out = [[]]; let x = 0; words.forEach((w, k) => { if (x && x + gap + wd[k] > m) { out.push([]); x = 0; } out.at(-1).push(k); x += (x ? gap : 0) + wd[k]; }); return out; };
      let rows = wrap(max); if (rows.length > 1) { let a = max * .45, b = max; for (let k = 0; k < 9; k++) { const m = (a + b) / 2; wrap(Math.max(m, Math.max(...wd) * 1.001)).length > rows.length ? a = m : b = m; } rows = wrap(Math.max(b, Math.max(...wd) * 1.001)); } // lines of about the same length
      const lh = l.font === 'sans' ? 1.04 : 1.12, long = r => r.reduce((n, k) => n + wd[k], 0) + gap * (r.length - 1), full = Math.max(...rows.map(long)), tall = rows.length * lh * px, fit = Math.min(1, W * .94 / (full * l.size * U / px), H * .86 / (tall * l.size * U / px));
      // when each word is spoken: the words of the line are looked for in what is said from now on
      const say = T.words.filter(w => w[1] > l.from - .6 && w[1] < l.to), map = new Map(); let from = 0; words.forEach((w, k) => { const n = say.slice(from).findIndex(x => plain(x[0]) === plain(w)); if (n >= 0 && plain(w)) { map.set(k, Math.max(l.from, say[from + n][1])); from += n + 1; } });
      const spoken = l.enter === 'words' && map.size >= Math.max(1, words.length * .5); let last = l.from; const when = words.map((_, k) => { if (spoken && map.has(k)) return last = map.get(k); const next = [...map].find(([q]) => q > k)?.[1]; return last = spoken ? Math.min(last + .14, next ?? 1e9) : l.from + k * .085; });
      const box = []; rows.forEach((r, y) => { let x = l.align === 'left' ? 0 : l.align === 'right' ? -long(r) : -long(r) / 2; r.forEach(k => { box.push({ w: words[k], x, y: (y - (rows.length - 1) / 2) * lh * px, wide: wd[k], line: y, at: when[k], n: k }); x += wd[k] + gap; }); });
      // Writing stays off the edges, unless it moves. On a phone the lowest sixth lies under buttons
      if (!l.moves.length) { const s = l.size * U / px * fit, w = full * s / W * 100, h = tall * s / H * 100, side = wide ? 4 : 6, x = l.align === 'left' ? [side, 100 - side - w] : l.align === 'right' ? [side + w, 100 - side] : [side + w / 2, 100 - side - w / 2], y = wide ? [6 + h / 2, 94 - h / 2] : [9 + h / 2, 82 - h / 2], into = (v, [a, b]) => a > b ? (a + b) / 2 : clamp(v, a, b); l.x = into(l.x, x); l.y = into(l.y, y); l.half = [w / 2, h / 2, y]; }
      const mark = l.marks.map(m => { const l = said(m.word).map(plain); return { ...m, of: box.filter(b => l.includes(plain(b.w))) }; }); return { box, mark, fit, full, tall, tight, rows: rows.length };
    }

    // Two pieces of writing that are there at the same time do not lie on top of each other: the later one gives way, down or up
    function apart(s) {
      const done = [], mid = l => l.align === 'left' ? l.x + l.half[0] : l.align === 'right' ? l.x - l.half[0] : l.x;
      for (const l of s.layers.filter(l => l.half)) { for (const o of done) { const need = l.half[1] + o.half[1] + 1.5; if (l.from >= o.to || o.from >= l.to || Math.abs(l.y - o.y) >= need || Math.abs(mid(l) - mid(o)) >= l.half[0] + o.half[0]) continue; const [a, b] = l.half[2], down = o.y + need, up = o.y - need, first = l.y >= o.y ? [down, up] : [up, down]; l.y = first.find(y => y >= a && y <= b) ?? l.y; } done.push(l); } return s;
    }

    /* the frame */
    function frame(g, l, o, z, cam, more = 1) { // moves the canvas to where a thing stands. z: how near it is, 0 stands still, 1 goes with the camera
      const zoom = 2 ** (cam.zoom * z), x = 50 + (o.x - 50 - (cam.x - 50) * z) * zoom, y = 50 + (o.y - 50 - (cam.y - 50) * z) * zoom, r = cam.roll * Math.min(1, z) * Math.PI / 180, X = (x - 50) / 100 * W, Y = (y - 50) / 100 * H, c = Math.cos(r), s = Math.sin(r);
      g.translate(W / 2 + X * c - Y * s, H / 2 + X * s + Y * c); g.rotate(r + (o.turn || 0) * Math.PI / 180); g.scale(zoom * more, zoom * more); return zoom;
    }
    function ground(g, s, cam, t) {
      const { bg, fg, dark } = s.c; g.fillStyle = bg; g.fillRect(0, 0, W, H); if (!s.light) return;
      const x = (50 + (s.lx - 50 - (cam.x - 50) * .3)) / 100 * W, y = (50 + (s.ly - 50 - (cam.y - 50) * .3)) / 100 * H, r = Math.hypot(W, H) * .66, a = s.light / 100 * (dark ? .34 : .3) * (1 + noise(t * .5, 5) * .04), q = g.createRadialGradient(x, y, 0, x, y, r); for (let k = 0; k <= 6; k++) q.addColorStop(k / 6, see(fg, a * (1 - E.soft(k / 6)) * (dark ? 1 : 0) + (dark ? 0 : a * E.soft(k / 6)))); g.fillStyle = q; g.fillRect(0, 0, W, H);
    }
    const covers = (l, a) => a.video || (a.cut === 'whole' && l.size >= 90);
    function image(g, s, l, o, t, cam, k, S) {
      const a = art.get(l.pic); if (!a) return; const b = a.video ? a.video.at(t - l.from) : a.b; if (!b) return; const bw = b.width || b.videoWidth, bh = b.height || b.videoHeight;
      if (covers(l, a)) {
        const fill = Math.max(W / bw, H / bh) * o.size / 100, parts = a.video ? [[b, 1]] : sharp(a, l), soft = clamp(o.blur / 50, 0, 2); if (l.flip) { g.translate(W, 0); g.scale(-1, 1); }
        for (const [part, deep] of parts) {
          const z = l.z * deep, zoom = 2 ** (cam.zoom * z), k0 = Math.max(fill * zoom, W / bw, H / bh) * 1.006, w = bw * k0, h = bh * k0, dx = -(cam.x - 50) * z * zoom / 100 * W * (l.flip ? -1 : 1) + (o.x - 50) / 100 * W, dy = -(cam.y - 50) * z * zoom / 100 * H + (o.y - 50) / 100 * H; // the picture always reaches over the edges
          const px = (l.fx / 100 - .5) * w * (1 - 1 / (zoom || 1)) * 0, X = clamp((W - w) / 2 + dx + px, W - w, 0), Y = clamp((H - h) / 2 + dy, H - h, 0), roll = cam.roll * Math.min(1, z) * Math.PI / 180, over = 1 + Math.abs(Math.sin(roll)) * (W / H + .1);
          const put = (q, al) => { if (al <= 0) return; g.globalAlpha = k * al; if (roll) { g.save(); g.translate(W / 2, H / 2); g.rotate(roll); g.scale(over, over); g.translate(-W / 2, -H / 2); g.drawImage(q, X, Y, w, h); g.restore(); } else g.drawImage(q, X, Y, w, h); };
          if (soft < 1) put(part, 1); if (soft > 0 && !a.video) { const [one, two] = blurred(part); if (soft < 2) put(one, Math.min(1, soft)); if (soft > 1) put(two, soft - 1); }
        }
        return;
      }
      frame(g, l, o, l.z, cam); if (l.flip) g.scale(-1, 1); const inset = a.cut === 'whole', h = o.size * U, w = h * bw / bh, soft = clamp(o.blur / 50, 0, 2), src = l.as === 'shadow' ? shade(a) : b;
      if (inset) { g.shadowColor = 'rgb(0 0 0 / .55)'; g.shadowBlur = 60 * S; g.shadowOffsetY = 24 * S; g.globalAlpha = k; g.fillStyle = s.c.tone('ink'); g.fillRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 24); g.shadowColor = 'transparent'; }
      if (l.as === 'shadow') { const key = s.c.dark ? 'shadeD' : 'shadeL'; let c = a[key]; if (!c) { c = a[key] = paper(b.width, b.height); const q = c.getContext('2d'); q.drawImage(src, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = s.c.dark ? mix(s.c.bg, s.c.fg, .03) : s.c.fg; q.fillRect(0, 0, c.width, c.height); } if (soft < 1) { g.globalAlpha = k; g.drawImage(c, -w / 2, -h / 2, w, h); } if (soft > 0) { g.globalAlpha = k * Math.min(1, soft); g.drawImage(blurred(c)[soft > 1 ? 1 : 0], -w / 2, -h / 2, w, h); } return; }
      if (soft < 1) { g.globalAlpha = k * (soft > 0 ? 1 - soft * .5 : 1); g.drawImage(b, -w / 2, -h / 2, w, h); } if (soft > 0) { const [one, two] = blurred(b); if (soft < 2) { g.globalAlpha = k * Math.min(1, soft); g.drawImage(one, -w / 2, -h / 2, w, h); } if (soft > 1) { g.globalAlpha = k * (soft - 1); g.drawImage(two, -w / 2, -h / 2, w, h); } }
    }
    function writing(g, s, l, o, t, k) {
      const f = o.size * U / 100 * l.fit, ink = s.c.tone(l.tone), px = 100; g.scale(f, f); g.font = face(l, px); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; const mid = px * .34, step = l.enter;
      const marked = b => { let m = null; for (const x of l.mark) if (t >= x.at && x.of.includes(b)) m = x; return m; }, chars = step === 'type' ? Math.floor((t - l.from) * 26) : 0; let typed = 0;
      for (const m of l.mark) if (m.how === 'box' && t >= m.at) for (const b of m.of) { const q = E.expo(part(t, m.at, m.at + .5)); g.globalAlpha = k; g.fillStyle = s.c.accent; g.fillRect(b.x - 12, b.y - mid - 10 - px * .06, (b.wide + 24) * q, px * 1.02); }
      for (const b of l.box) {
        const begin = step === 'words' || step === 'rise' || step === 'stamp' ? b.at : l.from, p = part(t, begin, begin + ({ words: .42, rise: .75, stamp: .3, fade: .8, track: 1.6, focus: .9 }[step] || .01)); if (t < begin && step !== 'cut') continue; g.save(); let x = b.x, y = b.y + mid, a = k, word = b.w; g.letterSpacing = l.tight * px + 'px';
        if (step === 'words') { const q = E.out(p); a *= E.soft(p); y += (1 - q) * 22; } else if (step === 'rise') { g.beginPath(); g.rect(b.x - 20, b.y - px * .72, b.wide + 40, px * 1.12); g.clip(); y += (1 - E.expo(p)) * px * 1.15; } else if (step === 'fade') a *= E.soft(p);
        else if (step === 'stamp') { const q = 1 + (1 - E.out(p)) * .5; a *= Math.min(1, p * 2.4); g.translate(b.x + b.wide / 2, b.y); g.scale(q, q); g.translate(-b.x - b.wide / 2, -b.y); } else if (step === 'track') { const q = E.out(p), wide = (1 - q) * .34 * px; a *= E.soft(Math.min(1, p * 1.6)); g.letterSpacing = l.tight * px + wide + 'px'; x = b.x * (1 + (1 - q) * .55) - wide * b.w.length * .3; }
        else if (step === 'type') { const n = [...b.w].length; if (chars < typed) { g.restore(); break; } word = [...b.w].slice(0, chars - typed).join(''); typed += n + 1; }
        const m = marked(b), q = m ? E.soft(part(t, m.at, m.at + .3)) : 0; g.fillStyle = m?.how === 'accent' ? mix(ink, s.c.accent === ink ? s.c.fg : s.c.accent, q) : m?.how === 'box' ? mix(ink, light(s.c.accent) > .5 ? '#000000' : '#ffffff', q) : l.mark.some(x => x.how === 'accent' && t >= x.at) && s.c.accent === s.c.fg ? mix(ink, s.c.tone('dim'), E.soft(part(t, l.mark[0].at, l.mark[0].at + .3))) : ink; g.globalAlpha = a; if (word) g.fillText(word, x, y);
        if (m?.how === 'strike') { g.globalAlpha = k; g.strokeStyle = s.c.accent; g.lineWidth = px * .075; g.lineCap = 'round'; const q = E.both(part(t, m.at, m.at + .4)); g.beginPath(); g.moveTo(b.x - 10, b.y + 6); g.lineTo(b.x - 10 + (b.wide + 20) * q, b.y + 6 - 7 * q); if (q > 0) g.stroke(); }
        g.restore(); if (step === 'type' && chars >= typed - 1 - [...b.w].length && chars < typed && (t * 2.4 % 1 < .62)) { g.globalAlpha = k; g.fillStyle = ink; g.fillRect(b.x + g.measureText(word).width + 6, b.y - px * .4, px * .05, px * .86); }
      }
      for (const m of l.mark) if (t >= m.at && m.of.length && (m.how === 'under' || m.how === 'ring')) { const a = m.of[0], b = m.of.filter(x => x.line === a.line).at(-1), w = b.x + b.wide - a.x, q = part(t, m.at, m.at + .7); g.globalAlpha = k; if (m.how === 'under') shapes.stroke(g, [[a.x - 4, a.y + px * .47], [a.x + w * .4, a.y + px * .43], [a.x + w + 6, a.y + px * .46]], { p: E.both(q), w: px * .055, c: s.c.accent, t, seed: l.seed, wob: 1.2 }); else shapes.stroke(g, Array.from({ length: 40 }, (_, k) => { const u = k / 39 * 1.12 * TAU - 2.1, r = 1 + k / 39 * .07; return [a.x + w / 2 + Math.cos(u) * (w / 2 + 26) * r, a.y + Math.sin(u) * px * .66 * r]; }), { p: E.both(q), w: px * .045, c: s.c.accent, t, seed: l.seed, wob: 1.4 }); }
    }
    // How a thing comes and goes: answers how visible it is, and moves, turns or clips the canvas
    function come(l, t) { const fast = l.kind === 'draw' ? .8 : .7, p = part(t, l.from, l.from + fast), q = part(t, l.to - SceneSpec.LEAVE, l.to), o = { a: 1, x: 0, y: 0, s: 1, blur: 0, clip: null }, e = l.enter, v = l.leave;
      if (l.kind !== 'text') { if (e === 'fade' || e === 'draw') o.a = E.soft(p); else if (e === 'rise') { o.a = E.soft(Math.min(1, p * 1.8)); o.y = (1 - E.expo(p)) * 16; } else if (e === 'drop') { o.y = -(1 - E.back(p)) * 70; o.a = Math.min(1, p * 4); } else if (e === 'grow') { o.s = lerp(.72, 1, E.expo(p)); o.a = E.soft(Math.min(1, p * 2)); } else if (e === 'stamp') { o.s = lerp(1.35, 1, E.out(Math.min(1, p * 2.2))); o.a = Math.min(1, p * 5); } else if (e === 'focus') { o.blur = (1 - E.soft(p)) * 100; o.a = E.soft(Math.min(1, p * 1.6)); } else if (e === 'wipe') o.clip = E.both(p); } else if (e === 'focus') { o.blur = (1 - E.soft(p)) * 90; o.a = E.soft(p); }
      if (q > 0) { if (v === 'fade') o.a *= 1 - E.soft(q); else if (v === 'fall') { o.y += E.in(q) * 46; o.a *= 1 - E.in(q); } else if (v === 'rise') { o.y -= E.in(q) * 18; o.a *= 1 - E.soft(q); } else if (v === 'shrink') { o.s *= 1 - E.in(q) * .3; o.a *= 1 - E.soft(q); } else if (v === 'focus') { o.blur = Math.max(o.blur, E.soft(q) * 100); o.a *= 1 - E.in(q); } else if (v === 'wipe') o.clip = 1 + E.both(q); } return o; }
    const small = { c: null };
    function thing(g, s, l, t, cam, S) {
      if (t < l.from || t > l.to || (t === l.to && l.to < T.dur)) return; const w = come(l, t), o = { ...l, ...at(l.way, t) }; o.x += w.x; o.y += w.y; o.size *= w.s; o.blur = Math.max(o.blur || 0, w.blur); const k = (o.alpha ?? 100) / 100 * w.a; if (k <= .003) return; g.save();
      if (w.clip != null) { const c = w.clip; g.beginPath(); c <= 1 ? g.rect(0, 0, W * c, H) : g.rect(W * (c - 1), 0, W, H); g.clip(); }
      if (l.kind === 'picture') image(g, s, l, o, t, cam, k, S);
      else if (l.kind === 'air') { g.globalAlpha = k; shapes.air(g, { ...o, W, H, U, s, t: t - l.from + 40, cam, k, S, dur: l.to - l.from }); }
      else if (l.kind === 'light') shapes.light(g, { ...o, W, H, U, s, t, cam, k, S, p: part(t, l.from, l.to), frame: () => frame(g, l, o, l.z, cam) });
      else {
        const paint = g => { if (l.kind === 'text') { frame(g, l, o, l.z, cam); writing(g, s, l, o, t, g === small.g ? 1 : k); } else { g.globalAlpha = g === small.g ? 1 : k; const act = part(t, l.act, l.act + l.over), full = { ...o, W, H, U, s, c: s.c, t: t - l.from, T: t, p: l.enter === 'cut' ? 1 : part(t, l.from, l.from + 1.5), act, alpha: g === small.g ? 1 : k, cam, S, dur: l.to - l.from, font: (sans, px) => face({ font: sans ? 'sans' : 'serif' }, px) }; if (!shapes[l.shape].wide) { frame(g, l, o, l.z, cam); g.scale(o.size * U / 100, o.size * U / 100); } shapes[l.shape](g, full); } };
        if (o.blur > 1) { const f = o.blur > 55 ? 8 : 4, c = small[f] ||= paper(1, 1), cw = Math.round(W * S / f), ch = Math.round(H * S / f); if (c.width !== cw) { c.width = cw; c.height = ch; } const q = small.g = c.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, cw, ch); q.setTransform(S / f, 0, 0, S / f, 0, 0); paint(q); small.g = null; const d = small['b' + f] ||= paper(1, 1); if (d.width !== cw) { d.width = cw; d.height = ch; } const b = d.getContext('2d'); b.clearRect(0, 0, cw, ch); b.filter = `blur(${(o.blur / 100 * 34 * S / f).toFixed(2)}px)`; b.drawImage(c, 0, 0); b.filter = 'none'; g.globalAlpha = k; g.drawImage(d, 0, 0, W, H); }
        else paint(g);
      }
      g.restore();
    }
    const beat = (what, t) => T.beats.filter(b => b.what === what && t >= b.at);
    function shot(g, s, t, S) {
      const cam = at(s.eye, t), w = s.sway / 100; cam.x += noise(t * .16, 1) * 1.1 * w; cam.y += noise(t * .14, 2) * .9 * w; cam.zoom += noise(t * .11, 3) * .012 * w; cam.roll += noise(t * .12, 4) * .28 * w;
      for (const b of beat('punch', t)) if (b.at >= s.from && t < s.to) cam.zoom += b.power / 100 * .22 * Math.exp(-(t - b.at) * 3.2) * E.out(part(t, b.at, b.at + .06)); for (const b of beat('shake', t)) { const e = b.power / 100 * Math.exp(-(t - b.at) * 4.4); if (e > .004) { cam.x += noise(t * 26, 7) * 2.6 * e; cam.y += noise(t * 26, 8) * 3 * e; cam.roll += noise(t * 22, 9) * 1.2 * e; } }
      g.save(); ground(g, s, cam, t); g.restore(); for (const l of s.things) thing(g, s, l, t, cam, S);
    }
    /* from one shot to the next, and at both ends of the scene. p runs from 0 to 1 */
    const spare = {}; const copy = (name, S, f) => { const c = spare[name] ||= paper(1, 1), w = Math.round(W * S), h = Math.round(H * S); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d', { alpha: false }); g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; f(g); return c; };
    function change(g, how, p, old, next, S, bg, fg) { // old and next paint one side each
      const put = (c, x = 0, y = 0, z = 1, a = 1) => { g.globalAlpha = a; g.drawImage(c, W / 2 - W * z / 2 + x, H / 2 - H * z / 2 + y, W * z, H * z); };
      if (how === 'fade') { old(g); put(copy('b', S, next), 0, 0, 1, E.soft(p)); }
      else if (how === 'black' || how === 'flash') { (p < .5 ? old : next)(g); g.globalAlpha = how === 'flash' ? (p < .5 ? E.in(p * 2) : 1 - E.soft((p - .5) * 2)) : 1 - Math.abs(E.soft(p) * 2 - 1); g.fillStyle = how === 'flash' ? fg : bg; g.fillRect(0, 0, W, H); }
      else if (how === 'wipe') { old(g); const c = copy('b', S, next), x = E.both(p) * (W * 1.16), n = 14; for (let k = 0; k < n; k++) { g.save(); g.beginPath(); g.rect(0, 0, x - W * .16 * k / n, H); g.clip(); put(c, 0, 0, 1, k ? 1 - (1 - 1 / (n - k + 1)) : 1 / n); g.restore(); } g.save(); g.beginPath(); g.rect(0, 0, x - W * .16, H); g.clip(); put(c); g.restore(); }
      else if (how === 'iris') { old(g); const c = copy('b', S, next); g.save(); g.beginPath(); g.arc(W / 2, H / 2, E.both(p) * Math.hypot(W, H) / 2 + .1, 0, TAU); g.clip(); put(c); g.restore(); }
      else if (how === 'whip') { const x = E.both(p) * W, v = Math.sin(p * Math.PI), a = copy('a', S, old), b = copy('b', S, next), n = 9; g.fillStyle = bg; g.fillRect(0, 0, W, H); for (let k = 0; k < n; k++) { const d = (k / (n - 1) - .5) * v * W * .3; put(a, -x + d, 0, 1, 1 / (k + 1)); put(b, W - x + d, 0, 1, 1 / (k + 1)); } }
      else if (how === 'through') { const a = copy('a', S, old), b = copy('b', S, next); if (p < .5) { const q = E.in(p * 2), n = 4; put(a, 0, 0, 1 + q * 2.2); for (let k = 1; k < n; k++) put(a, 0, 0, 1 + q * 2.2 * (1 + k * .06), .4 / k); g.globalAlpha = q * .5; g.fillStyle = bg; g.fillRect(0, 0, W, H); } else { const q = 1 - E.expo((p - .5) * 2); put(b, 0, 0, 1 + q * .55); if (q > .02) put(b, 0, 0, 1 + q * .66, .4); g.globalAlpha = q * .5; g.fillStyle = bg; g.fillRect(0, 0, W, H); } }
      else if (how === 'rise') { const a = copy('a', S, old), b = copy('b', S, next), q = E.both(p); put(a, 0, -H * .3 * q); g.globalAlpha = q * .6; g.fillStyle = bg; g.fillRect(0, 0, W, H); put(b, 0, H * (1 - q)); }
      else next(g); g.globalAlpha = 1;
    }
    function draw(g, t) {
      const S = g.canvas.width / W; t = clamp(t, 0, T.dur); g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high';
      let n = 0; while (n + 1 < shots.length && t >= shots[n + 1].from) n++; const s = shots[n], was = shots[n - 1], now = q => shot(q, s, t, S), bare = q => { q.fillStyle = L.paper; q.fillRect(0, 0, W, H); }, p = part(t, s.from, s.from + s.over), end = T.leave !== 'cut' ? part(t, T.dur - .45, T.dur) : 0;
      const { bg, fg } = s.c, edge = how => how === 'fade' ? 'black' : how; g.save();
      if (end > 0) change(g, T.leave, end * .5, now, bare, S, L.paper, L.ink); else if (p < 1 && s.enter !== 'cut') was ? change(g, s.enter, p, q => shot(q, was, t, S), now, S, bg, fg) : change(g, edge(s.enter), .5 + p / 2, bare, now, S, L.paper, L.ink); else now(g); g.restore();
      grade(g, t, S, s);
      // what happens to the whole frame at once
      for (const b of T.beats) { if (t < b.at) continue; const u = t - b.at, home = shots.findLast(x => x.from <= b.at + .001) || shots[0], until = b.secs || Math.max(.05, home.to - b.at); g.setTransform(S, 0, 0, S, 0, 0);
        if (b.what === 'invert' && u < until) { g.globalCompositeOperation = 'difference'; g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); } else if (b.what === 'flash' && u < .6) { g.globalAlpha = b.power / 100 * (1 - E.out(u / .6)); g.fillStyle = fg; g.fillRect(0, 0, W, H); } else if (b.what === 'black' && u < (b.secs || .5)) { g.globalAlpha = 1; g.fillStyle = L.paper; g.fillRect(0, 0, W, H); } else if (b.what === 'dim' && u < until) { g.globalAlpha = b.power / 100 * .9 * E.soft(Math.min(1, u / .35)) * (b.secs ? 1 - E.soft(part(u, until - .5, until)) : 1); g.fillStyle = L.paper; g.fillRect(0, 0, W, H); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    }
    /* what makes a film of it: bright things glow a little, the corners fall away, and there is grain */
    function grade(g, t, S, s) {
      if (T.look === 'clean') return; const { dark } = s.c, old = T.look === 'old', bw = W / 8, bh = H / 8, a = spare.glow ||= paper(bw, bh), q = a.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); const cw = g.canvas.width, ch = g.canvas.height;
      if (dark) { q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.filter = 'blur(5px)'; q.drawImage(g.canvas, 0, 0, bw, bh); q.filter = 'none'; q.globalCompositeOperation = 'multiply'; q.drawImage(a, 0, 0); g.globalCompositeOperation = 'screen'; g.globalAlpha = .3; g.drawImage(a, 0, 0, cw, ch); g.globalCompositeOperation = 'source-over'; }
      const v = spare['v' + dark] ||= (() => { const c = paper(W / 6, H / 6), q = c.getContext('2d'), r = Math.hypot(c.width, c.height) / 2, d = q.createRadialGradient(c.width / 2, c.height / 2, r * .42, c.width / 2, c.height / 2, r * 1.04); for (let k = 0; k <= 5; k++) d.addColorStop(k / 5, `rgb(0 0 0 / ${E.soft(k / 5) * (dark ? .62 : .26)})`); q.fillStyle = d; q.fillRect(0, 0, c.width, c.height); return c; })(); g.globalAlpha = old ? 1 : .85; g.drawImage(v, 0, 0, cw, ch);
      const N = 256, tile = grain.t ||= (() => { const c = paper(N, N), q = c.getContext('2d'), im = q.createImageData(N, N); for (let k = 0; k < N * N; k++) { const v = (hash(k, 1) + hash(k, 2) + hash(k, 3)) / 1.5 - 1; im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = v > 0 ? 255 : 0; im.data[k * 4 + 3] = Math.abs(v) * 64; } q.putImageData(im, 0, 0); return c; })(), n = Math.floor(t * 18), ox = Math.floor(hash(n, 4) * N), oy = Math.floor(hash(n, 5) * N), z = Math.max(1, S * 1.35);
      g.globalAlpha = old ? .5 : .26; g.setTransform(z, 0, 0, z, -ox * z, -oy * z); const pat = grain.p.get(g) || (grain.p.set(g, g.createPattern(tile, 'repeat')), grain.p.get(g)); g.fillStyle = pat; g.fillRect(ox, oy, cw / z, ch / z); g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha = 1;
      if (old) { const f = Math.floor(t * 14), dirt = s.c.fg; g.globalAlpha = .05 + hash(f, 6) * .07; g.fillStyle = hash(f, 7) > .5 ? '#fff' : '#000'; g.fillRect(0, 0, W, H); for (let k = 0; k < 3; k++) if (hash(f, 10 + k) > .62) { g.globalAlpha = .28; g.fillStyle = dirt; const x = hash(Math.floor(t * 3), 20 + k) * W; g.fillRect(x + noise(t * 9, k) * 6, 0, 1.4, H); } for (let k = 0; k < 5; k++) if (hash(f, 30 + k) > .7) { g.globalAlpha = .5; g.beginPath(); g.ellipse(hash(f, 40 + k) * W, hash(f, 50 + k) * H, 2 + hash(f, 60 + k) * 6, 1.5 + hash(f, 70 + k) * 3, hash(f, k) * 3, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    }
    const clips = [...art.values()].map(a => a.video).filter(Boolean);
    // Everything that has to be worked out once is worked out before it is seen, in small steps, so that nothing stands still in the middle
    async function warm(stop = () => false) {
      const g = paper(W / 8, H / 8).getContext('2d', { alpha: false }), at = shots.flatMap(s => [s.from + .02, (s.from + s.to) / 2, s.to - .05, ...s.things.filter(l => l.kind === 'draw' && l.shape === 'person' && l.l[0] === 'walk').flatMap(l => Array.from({ length: 24 }, (_, k) => l.from + (k + .5) / 24 / .78))]);
      for (const t of at) { if (stop()) return; draw(g, t); await new Promise(ok => setTimeout(ok)); }
    }
    return { W, H, dur: T.dur, time: T, missing, draw, warm, clips, shots, seek: clips.length ? t => Promise.all(shots.flatMap(s => s.things.filter(l => l.kind === 'picture' && art.get(l.pic)?.video && t >= l.from - .1 && t <= l.to).map(l => art.get(l.pic).video.seek?.(Math.max(0, t - l.from))))) : null };
  }
  const grain = { t: null, p: new WeakMap() };
  // A moment that shows a scene well: late in its longest shot, when everything has arrived
  const best = s => { const l = [...s.time.shots].sort((a, b) => (b.to - b.from) - (a.to - a.from))[0]; return l.from + (Math.min(l.to, s.dur) - l.from) * .78; };
  return { load, shapes, best, E, TAU, lerp, part, hash, noise, paper, rgb, mix, see, light, ready };
})();
