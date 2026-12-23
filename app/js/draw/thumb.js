// Thumbnails: the AI paints the picture, the writing is set here, so that it is always sharp, spelled right and can be changed.
// The studio makes the finished file with it (Studio.can.thumb), the page draws the very same thing while somebody types or drags (pack.js).
// A recipe, `spec`: { name, idea, picture: { prompt, seed, grey } | null,
//   crop: { zoom, x, y, flip }, light: { bright, contrast, vignette, shade }, text: { words, font, size, align, valign, x, y, color } }
// All numbers are percent. size: height of the capitals against the shorter side. x and y: null for the usual margin, otherwise the distance
// from the side the writing holds on to (left, right, top, bottom), or its middle.
const Thumb = (() => {
  // How heavy each typeface stands in css/fonts.css, how close its letters move together at this size, and how much the fine ones are thickened so that they last in a tiny picture
  const FONTS = { 'Playfair Display': [800, -.026, .006], 'Cormorant Garamond': [600, -.03, .026], 'Bodoni Moda': [700, -.026, .012], 'Instrument Serif': [400, -.024, .026], Anton: [400, -.004, 0], 'Archivo Black': [400, -.045, 0] };
  // What has to stay free, in percent of the picture. Wide: YouTube puts the length into the corner at the bottom right. Upright: search above, title below, buttons on the right
  const WIDE = { l: 5, r: 5, t: 8, b: 8, half: .56, over: [83, 84] }, TALL = { l: 7, r: 7, t: 11, b: 21, half: 1, over: [84, 44] };
  const LOOSE = /^(a|an|the|of|to|in|on|at|my|your|his|her|no|not|if|as|by|or|and|for|der|die|das|den|dem|ein|eine|und|im|am|zu|von|mit|ist|kein|keine)$/i; // does not end a line
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), small = Object.assign(document.createElement('canvas'), { width: 48, height: 27 }), eye = small.getContext('2d', { willReadFrequently: true });
  const caps = new Map(), face = (g, font, em) => { const [w, track] = FONTS[font] || FONTS['Archivo Black']; g.font = `${w} ${em}px "${FONTS[font] ? font : 'Archivo Black'}", sans-serif`; g.letterSpacing = `${(track * em).toFixed(2)}px`; g.fontKerning = 'normal'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; };
  const capOf = (g, font) => { if (!caps.has(font)) { face(g, font, 400); caps.set(font, g.measureText('H').actualBoundingBoxAscent / 400); } return caps.get(font); };

  /* ---------- where the letters stand ---------- */

  // All ways to break the words into lines. What the person has broken stays broken
  function* breaks(words) { const n = words.length; if (n > 11) { yield [words]; return; } for (let m = 0; m < 1 << Math.max(0, n - 1); m++) { const l = [[words[0]]]; for (let k = 1; k < n; k++) m >> (k - 1) & 1 ? l.push([words[k]]) : l.at(-1).push(words[k]); yield l; } }
  function greedy(g, words, max) { const l = [[]]; for (const w of words) { const t = [...l.at(-1), w]; if (l.at(-1).length && g.measureText(t.map(x => x.s).join(' ')).width > max) l.push([w]); else l.at(-1).push(w); } return l; }
  // Answers { lines: [{ s, from, x, y, w }], em, cap, pitch, box: { x, y, w, h } }, everything in pixels, y is the line the letters stand on. null without words
  function layout(g, W, H, t) {
    const raw = t?.words || '', parts = raw.split('\n').reduce((l, s) => { const from = l.at; l.push([...s.matchAll(/\S+/g)].map(m => ({ s: m[0], from: from + m.index, to: from + m.index + m[0].length }))); l.at = from + s.length + 1; return l; }, Object.assign([], { at: 0 })).filter(p => p.length); if (!parts.length) return null;
    const S = W >= H ? WIDE : TALL, U = Math.min(W, H), ratio = capOf(g, t.font), want = clamp(t.size, 3, 60) / 100 * U / ratio, L = S.l / 100 * W, T = S.t / 100 * H, low = t.valign !== 'top' && W < H; g.save();
    const room = W - L - (low ? W * (1 - S.over[0] / 100) : S.r / 100 * W), tall = H - T - S.b / 100 * H, span = t.align === 'center' ? room : W * S.half; face(g, t.font, want);
    const wide = new Map(), width = l => { const s = raw.slice(l[0].from, l.at(-1).to); if (!wide.has(s)) wide.set(s, ink(g, s)); return wide.get(s); };
    let best = null; const all = parts.map(p => p.length > 11 ? [greedy(g, p, span)] : [...breaks(p)]);
    const lay = (k, so) => {
      if (k < all.length) { for (const b of all[k]) lay(k + 1, [...so, ...b]); return; }
      const m = so.map(width), w = Math.max(...m.map(x => x.w)), rest = height(m, ratio * want), fit = Math.min(1, room / w, tall / rest.h), rag = m.length > 1 ? 1 - Math.min(...m.map(x => x.w)) / w : 0, loose = so.slice(0, -1).filter(l => LOOSE.test(l.at(-1).s)).length;
      const cost = -7 * Math.log(fit) + Math.max(0, w * fit / span - 1) * 2.4 + rag * .7 + loose * .5 + so.length * .06; if (!best || cost < best.cost) best = { cost, so, fit };
    }; lay(0, []);
    const em = want * best.fit; face(g, t.font, em); const m = best.so.map(l => { const s = raw.slice(l[0].from, l.at(-1).to); return { s, from: l[0].from, to: l.at(-1).to, ...ink(g, s) }; }), cap = ratio * em, { pitch, h } = height(m, cap), w = Math.max(...m.map(x => x.w));
    // The block first, then the lines in it. Letters are placed by their ink, so that a T and an H begin on the same edge
    const edge = .02 * U, n = (v, of) => v == null ? null : v / 100 * of, x = n(t.x, W), y = n(t.y, H); let right = W - (low ? W * (1 - S.over[0] / 100) : S.r / 100 * W);
    let bx = t.align === 'right' ? (x == null ? right : W - x) - w : t.align === 'center' ? (x == null ? Math.min(W / 2, right - w / 2) : x) - w / 2 : x == null ? L : x, by = t.valign === 'top' ? (y == null ? T : y) : t.valign === 'bottom' ? H - (y == null ? S.b / 100 * H : y) - h : (y == null ? H * .5 : y) - h / 2;
    if (y == null && x == null && W >= H && bx + w > S.over[0] / 100 * W && by + h > S.over[1] / 100 * H) by = S.over[1] / 100 * H - h; // out of the corner with the length
    bx = clamp(bx, edge, Math.max(edge, W - edge - w)); by = clamp(by, edge, Math.max(edge, H - edge - h));
    const lines = m.map((l, k) => ({ s: l.s, from: l.from, to: l.to, w: l.w, x: bx + (t.align === 'right' ? w - l.w : t.align === 'center' ? (w - l.w) / 2 : 0) + l.left, y: by + m[0].up + pitch * k })); g.restore();
    return { lines, em, cap, pitch, size: cap / U * 100, box: { x: bx, y: by, w, h } };
  }
  const ink = (g, s) => { const m = g.measureText(s); return { left: m.actualBoundingBoxLeft, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, up: m.actualBoundingBoxAscent, down: Math.max(0, m.actualBoundingBoxDescent) }; };
  // The distance from line to line follows the letters that are really there: capitals without tails stand closer
  function height(m, cap) { let pitch = cap * 1.12; for (let k = 1; k < m.length; k++) { const d = m[k - 1].down; pitch = Math.max(pitch, d + m[k].up + cap * (d > cap * .12 ? .07 : .18)); } return { pitch, h: m[0].up + pitch * (m.length - 1) + m.at(-1).down }; }

  /* ---------- light ---------- */

  const rgb = c => { const h = /^#([0-9a-f]{6})$/i.exec(c)?.[1] || 'ffffff'; return [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16)); }, lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, bright = ([r, g, b]) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
  // How much the ground under the writing has to give way until everybody can read it, 0 to 1. Looks at the brightest parts (or the darkest, for dark writing) and at how restless it is
  function need(c, b, ink) {
    const W = small.width, H = small.height, pad = b.h * .08; eye.drawImage(c, Math.max(0, b.x - pad), Math.max(0, b.y - pad), b.w + 2 * pad, b.h + 2 * pad, 0, 0, W, H); const d = eye.getImageData(0, 0, W, H).data, l = [];
    for (let k = 0; k < d.length; k += 4) l.push(bright([d[k], d[k + 1], d[k + 2]])); l.sort((a, b) => a - b); const light = bright(ink) > .35, busy = clamp((l[Math.floor(l.length * .9)] - l[Math.floor(l.length * .1)]) * .5, 0, .2);
    if (light) { const at = l[Math.floor(l.length * .95)], goal = (bright(ink) + .05) / 7 - .05; return at <= goal ? busy / 2 : clamp(1 - (Math.max(goal, .004) / at) ** (1 / 2.2) + busy, 0, .9); }
    const at = l[Math.floor(l.length * .08)], goal = (bright(ink) + .05) * 7 - .05; return at >= goal ? busy / 2 : clamp((Math.min(goal, .9) ** (1 / 2.2) - at ** (1 / 2.2)) / (1 - at ** (1 / 2.2)) + busy, 0, .9);
  }
  // The dark behind the writing is no box: it runs out softly, and into the edge of the picture where the writing stands near it
  function shade(g, W, H, b, ink, a) {
    if (a < .02) return; const U = Math.min(W, H), r = clamp(b.h * .42, U * .1, U * .16) * (1 + a * .7), near = U * .2, far = r * 3, out = r * .8, tone = bright(ink) > .35 ? '0 0 0' : '255 255 255';
    const x0 = b.x < near ? -far : b.x - out, y0 = b.y < near ? -far : b.y - out, x1 = W - b.x - b.w < near ? W + far : b.x + b.w + out, y1 = H - b.y - b.h < near ? H + far : b.y + b.h + out;
    g.save(); g.filter = `blur(${r}px)`; g.fillStyle = `rgb(${tone} / ${a.toFixed(3)})`; g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, r); g.fill(); g.restore();
  }

  /* ---------- the whole picture ---------- */

  // Paints onto g, W × H. bmp: the painted picture (or null for black), bare: without the writing. Answers where the writing stands
  function draw(g, W, H, bmp, spec, bare) {
    const { crop: c = {}, light: l = {}, text: t, picture } = spec || {}; g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (bmp) {
      const z = clamp(c.zoom || 100, 100, 300) / 100, k = Math.min(bmp.width / W, bmp.height / H) / z, w = W * k, h = H * k, px = c.flip ? 100 - (c.x ?? 50) : c.x ?? 50, x = clamp(px / 100 * bmp.width - w / 2, 0, bmp.width - w), y = clamp((c.y ?? 50) / 100 * bmp.height - h / 2, 0, bmp.height - h);
      g.save(); g.imageSmoothingQuality = 'high'; if (c.flip) { g.translate(W, 0); g.scale(-1, 1); }
      const f = [picture?.grey && 'grayscale(1)', (l.bright ?? 100) !== 100 && `brightness(${l.bright / 100})`, (l.contrast ?? 100) !== 100 && `contrast(${l.contrast / 100})`].filter(Boolean).join(' '); if (f) g.filter = f; g.drawImage(bmp, x, y, w, h, 0, 0, W, H); g.restore();
    }
    if (l.vignette > 0) { const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .32, W / 2, H / 2, Math.hypot(W, H) * .54), a = clamp(l.vignette, 0, 100) / 100; v.addColorStop(0, 'rgb(0 0 0 / 0)'); v.addColorStop(.55, `rgb(0 0 0 / ${(a * .3).toFixed(3)})`); v.addColorStop(1, `rgb(0 0 0 / ${(a * .92).toFixed(3)})`); g.fillStyle = v; g.fillRect(0, 0, W, H); }
    const at = bare ? null : layout(g, W, H, t);
    if (at) {
      const ink = rgb(t.color); shade(g, W, H, at.box, ink, Math.max(need(g.canvas, at.box, ink), clamp(l.shade || 0, 0, 100) / 100 * .92)); face(g, t.font, at.em); g.fillStyle = t.color;
      if (bright(ink) > .35) { g.shadowColor = 'rgb(0 0 0 / .45)'; g.shadowBlur = at.cap * .22; g.shadowOffsetY = at.cap * .03; }
      const fat = (FONTS[t.font]?.[2] || 0) * at.em * (at.size > 24 ? .6 : 1); if (fat) { g.strokeStyle = t.color; g.lineWidth = fat; g.lineJoin = 'round'; for (const n of at.lines) g.strokeText(n.s, n.x, n.y); g.shadowColor = 'transparent'; }
      for (const n of at.lines) g.fillText(n.s, n.x, n.y);
    }
    g.restore(); return at;
  }

  /* ---------- the caret, for typing right on the picture ---------- */

  // Where the caret stands before the letter k of the words: { x, y, h }. And back: which letter lies at a point
  function caret(g, at, t, k) { const n = at.lines.findLast(l => l.from <= k) || at.lines[0]; g.save(); face(g, t.font, at.em); const x = n.x + g.measureText(t.words.slice(n.from, Math.max(n.from, k))).width; g.restore(); return { x, y: n.y - at.cap * 1.12, h: at.cap * 1.24, line: at.lines.indexOf(n) }; }
  function letter(g, at, t, x, y) { const n = at.lines.reduce((a, l) => Math.abs(l.y - at.cap / 2 - y) < Math.abs(a.y - at.cap / 2 - y) ? l : a); let k = n.from, d = Infinity; g.save(); face(g, t.font, at.em); for (let q = n.from; q <= n.to; q++) { const e = Math.abs(n.x + g.measureText(t.words.slice(n.from, q)).width - x); if (e < d) { d = e; k = q; } } g.restore(); return k; }
  // Which side the writing holds on to when its box stands there, and how far from it: so it stays put when the words change
  function hold(W, H, b) { const cx = (b.x + b.w / 2) / W, cy = (b.y + b.h / 2) / H, r = v => Math.round(v * 1000) / 10, align = cx < .4 ? 'left' : cx > .6 ? 'right' : 'center', valign = cy < .38 ? 'top' : cy > .62 ? 'bottom' : 'middle'; return { align, valign, x: r(align === 'left' ? b.x / W : align === 'right' ? 1 - (b.x + b.w) / W : cx), y: r(valign === 'top' ? b.y / H : valign === 'bottom' ? 1 - (b.y + b.h) / H : cy) }; }

  const ready = () => Promise.all([...document.fonts].map(f => f.load().catch(() => {})));
  return { FONTS: Object.keys(FONTS), draw, layout, caret, letter, hold, ready };
})();
// The finished file. YouTube takes up to two megabytes
if (typeof Studio !== 'undefined') Studio.can.thumb = async ({ url, spec, w, h, bare }, kit) => {
  const c = kit.paper(w, h), at = Thumb.draw(c.getContext('2d'), w, h, await kit.picture(url), spec, bare); let q = .93, bytes; do bytes = await kit.jpeg(c, q); while (bytes.length > 1.9e6 && (q -= .1) > .3); return { bytes, box: at?.box || null, lines: at?.lines.map(l => l.s) || [] };
};
