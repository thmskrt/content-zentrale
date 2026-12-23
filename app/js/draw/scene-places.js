// Places in a scene that the camera can go into: a maze, a city at night, a corridor, stairs, a door that opens, a room. All of them fill the frame.
(() => {
  const { shapes: X, E, TAU, lerp, part, hash, noise, mix, see } = Scene, clamp = SceneSpec.clamp, { add, sprite, blob, stroke, eye, poly, stand } = X.tools;
  const ramp = (g, x0, y0, x1, y1, ...stops) => { const q = g.createLinearGradient(x0, y0, x1, y1); for (const [k, c] of stops) q.addColorStop(clamp(k, 0, 1), c); return q; };
  // How bright a surface is: 0 the ground of the shot, 1 full light. On a light ground it is turned around, places get their depth from grey then
  const tones = c => c.dark ? v => mix(c.bg, c.fg, clamp(v, 0, 1)) : v => mix(c.fg, c.bg, clamp(.3 + v * .9, 0, 1));

  /* ---------- a maze ---------- */

  const mazes = new Map();
  // A way through every cell, dug at random. walls: [x0, z0, x1, z1], way: from the lower left to the upper right
  function dig(n, seed) {
    const key = n + ' ' + seed; if (mazes.has(key)) return mazes.get(key); const open = new Set(), was = new Map([['0,0', null]]), stack = [[0, 0]]; let s = 0;
    while (stack.length) { const [x, z] = stack.at(-1), near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, z + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !was.has(a + ',' + b)); if (!near.length) { stack.pop(); continue; } const to = near[Math.floor(hash(s++, seed) * near.length)]; was.set(to.join(), [x, z]); open.add([x, z, ...to].join()); open.add([...to, x, z].join()); stack.push(to); }
    const walls = []; for (let k = 0; k <= n; k++) for (const flat of [true, false]) { let from = null; for (let q = 0; q <= n; q++) { const [a, b] = flat ? [[q, k - 1], [q, k]] : [[k - 1, q], [k, q]], shut = q < n && (k === 0 || k === n ? !((flat && k === 0 && q === 0) || (flat && k === n && q === n - 1)) : !open.has([...a, ...b].join())); if (shut) from ??= q; else if (from != null) { walls.push(flat ? [from, k, q, k] : [k, from, k, q]); from = null; } } }
    const way = [[n - .5, n + .6]]; for (let at = [n - 1, n - 1]; at; at = was.get(at.join())) way.push([at[0] + .5, at[1] + .5]); way.push([.5, -.6]); way.reverse(); const m = { walls, way }; mazes.set(key, m); return m;
  }
  add('maze', (g, o) => {
    const { W, H, c } = o, n = clamp(Math.round(o.v[0] || 9), 6, 14), { walls, way } = dig(n, o.seed), tone = tones(c), zoom = 2 ** (o.cam.zoom * o.z), p = E.both(o.act), tall = W < H, len = way.length - 1, at = u => { const k = Math.min(len - 1, Math.floor(u * len)), f = u * len - k; return [lerp(way[k][0], way[k + 1][0], f), lerp(way[k][1], way[k + 1][1], f)]; }, tip = at(p);
    const view = eye({ W, H, at: [lerp(n / 2, tip[0], .25) + (o.cam.x - 50) * .06 * n / 9, 0, lerp(n / 2, tip[1], .2)], yaw: .32 + o.t * .012, pitch: .86 - clamp((o.cam.y - 50) * .008, -.3, .3), far: n * (tall ? 2.1 : 1.24) / zoom, lens: 1.15, cy: .5 }), h = .72, w = .075, light = (x, z) => clamp(1.25 - Math.hypot(x - n * .32, z - n * .66) / n * .95, .1, 1);
    poly(g, [[-.8, -.8], [n + .8, -.8], [n + .8, n + .8], [-.8, n + .8]].map(([x, z]) => view(x, 0, z)), tone(.045)); const L = view(n * .32, 0, n * .66); g.save(); g.translate(L[0], L[1]); g.scale(1, .7); blob(g, c.dark ? c.fg : c.bg, 0, 0, L[2] * n * .55, L[2] * n * .55, o.alpha * .16); g.restore(); g.globalAlpha = o.alpha;
    if (p > 0) { const P = Array.from({ length: Math.max(2, Math.ceil(len * 4 * p) + 1) }, (_, k, l) => at(Math.min(p, k / (len * 4)))).map(([x, z]) => view(x, .02, z)); P[P.length - 1] = view(tip[0], .02, tip[1]); for (const [k, a] of [[.52, .1], [.26, .2], [.09, 1]]) { g.globalAlpha = o.alpha * a; stroke(g, P, { w: L[2] * k, c: c.accent }); } const T = P.at(-1); blob(g, c.accent, T[0], T[1], L[2] * .9, L[2] * .9, o.alpha * .9); g.globalAlpha = o.alpha; }
    // from the back to the front, first the side one sees, then the top
    for (const [x0, z0, x1, z1] of walls.slice().sort((a, b) => view((b[0] + b[2]) / 2, 0, (b[1] + b[3]) / 2)[3] - view((a[0] + a[2]) / 2, 0, (a[1] + a[3]) / 2)[3])) {
      const a = x0 - w, b = x1 + w, d = z0 - w, e = z1 + w, l = light((x0 + x1) / 2, (z0 + z1) / 2), side = (P, v) => { const S = P.map(q => view(...q)), q = g.createLinearGradient(S[0][0], S[0][1], S[3][0], S[3][1]); q.addColorStop(0, tone(v * .25 * l)); q.addColorStop(1, tone(v * l)); poly(g, S, q); };
      side([[a, 0, d], [a, 0, e], [a, h, e], [a, h, d]], .5); side([[b, 0, d], [b, 0, e], [b, h, e], [b, h, d]], .07); side([[a, 0, d], [b, 0, d], [b, h, d], [a, h, d]], .2); poly(g, [[a, h, d], [b, h, d], [b, h, e], [a, h, e]].map(q => view(...q)), tone(.86 * l));
    }
  }, true);

  /* ---------- a city at night ---------- */

  const ROWS = 4, GROUPS = 6;
  // One row of houses. what: -1 the houses themselves, 0 to 5 a sixth of the lit windows, 6 the one window that stays
  const houses = (o, row, what) => sprite(['city', row, what, o.W, o.seed, o.c.bg, o.c.fg].join(), o.W * .8, o.H * .5, (g, w, h) => {
    const near = row / (ROWS - 1), tone = tones(o.c), unit = lerp(3.2, 9, near) * (o.W < o.H ? 1.5 : 1), lamp = o.c.dark ? o.c.fg : '#ffffff'; let x = -hash(row, o.seed) * 40, k = 0;
    while (x < w) {
      const s = row * 97 + k++ + o.seed * 7, wide = Math.round(lerp(5, 11, hash(s, 1))) * unit, tall = lerp(.24, .96, hash(s, 2) ** 1.5) * h * lerp(1, .7, near) * (1 - .5 * Math.abs((x + wide / 2) / w - .42) * (1 - near)), y = h - tall;
      if (what < 0) { const v = lerp(.16, .028, near); g.fillStyle = ramp(g, 0, y, 0, h, [0, tone(v)], [1, tone(v + .1 * (1 - near * .6))]); g.fillRect(x, y, wide, tall); g.fillStyle = tone(v * .55); g.fillRect(x + wide * .78, y, wide * .22, tall); if (hash(s, 3) > .55) g.fillRect(x + wide * .3, y - unit * 2.4, wide * .34, unit * 2.5); if (hash(s, 4) > .74) { g.fillStyle = tone(v * 1.4); g.fillRect(x + wide * .48, y - unit * 6, Math.max(1, unit * .22), unit * 6); } }
      else { const cols = Math.floor(wide * .74 / unit), rows = Math.floor((tall - unit * 2) / (unit * 1.6)); for (let b = 0; b < rows; b++) for (let a = 0; a < cols; a++) { const q = hash(a + b * 31, s), one = row === 2 && what === GROUPS && !g.canvas.lone && x > w * .42 && tall > h * .2 && a === 1 && b === 1; if (one) g.canvas.lone = [(x + unit * 1.96) / w, (y + unit * 3.4) / h]; if (what === GROUPS ? !one : q > .36 || Math.floor(hash(a * 7 + b * 13, s + 5) * GROUPS) !== what) continue; g.globalAlpha = one ? 1 : lerp(.3, .92, hash(a + b, s + 9)) * lerp(.55, 1, near); g.fillStyle = lamp; g.fillRect(x + unit * (.7 + a), y + unit * (1.4 + b * 1.6), unit * .52, unit * .86); } g.globalAlpha = 1; }
      x += wide + (hash(s, 6) > .7 ? unit * lerp(1, 3, hash(s, 7)) : 0);
    }
  });
  add('city', (g, o) => {
    const { W, H, c } = o, how = o.l[0] || 'out', tone = tones(c), base = H * (W < H ? .8 : .9); g.fillStyle = ramp(g, 0, H * .3, 0, base, [0, see(tone(.2), 0)], [1, tone(.2)]); g.fillRect(0, H * .3, W, base - H * .3);
    for (let row = 0; row < ROWS; row++) {
      const near = row / (ROWS - 1), depth = lerp(.25, 1.1, near) * o.z, zoom = 2 ** (o.cam.zoom * depth) * (1 + o.t * .0035 * (1 + near * 3)), w = W * 1.6 * zoom, h = H * zoom, x = W / 2 - w / 2 - (o.cam.x - 50) / 100 * W * depth * zoom, y = base + H * .1 * near - h * (.98 - near * .06) - (o.cam.y - 50) / 100 * H * depth * zoom + (h - H) * .32;
      g.globalAlpha = o.alpha; g.drawImage(houses(o, row, -1), x, y, w, h); g.fillStyle = tone(lerp(.2, .02, near)); g.fillRect(0, y + h - 1, W, H); g.globalCompositeOperation = c.dark ? 'screen' : 'source-over';
      for (let q = 0; q < GROUPS; q++) { const u = E.soft(clamp(o.act * 1.5 - (hash(q, row + 3) * .7 + (1 - near) * .3) * .9, 0, .25) * 4), a = (how === 'on' ? u : 1 - u) * (1 - .1 * Math.max(0, noise(o.t * .5, q + row * 9))); if (a > .01) { g.globalAlpha = o.alpha * a; g.drawImage(houses(o, row, q), x, y, w, h); } }
      if (how === 'one' && row === 2) { const pic = houses(o, row, GROUPS); if (pic.lone) { const [a, b] = pic.lone, u = W * .0055 * zoom, live = 1 + noise(o.t * 1.4, 3) * .08; blob(g, c.dark ? c.fg : '#ffffff', x + a * w, y + b * h, u * 9, u * 9, o.alpha * (.12 + .5 * E.soft(o.act)) * live); g.globalAlpha = o.alpha; g.fillStyle = c.dark ? c.fg : '#ffffff'; g.fillRect(x + a * w - u * .5, y + b * h - u * .8, u, u * 1.6); } }
      g.globalCompositeOperation = 'source-over'; const fog = g.createLinearGradient(0, y + h * .45, 0, y + h); fog.addColorStop(0, see(tone(.3), 0)); fog.addColorStop(1, see(tone(.3), .5 * (1 - near))); g.globalAlpha = o.alpha; g.fillStyle = fog; g.fillRect(0, y + h * .45, W, H);
    }
    g.globalAlpha = o.alpha;
  }, true);

  /* ---------- inside ---------- */

  // One looks along a tunnel: x and y from -1 to 1 are its walls, z how far away. The middle wanders against the camera, near walls more than far ones
  const along = (o, { wide = 1, high = .62, cy = .5 } = {}) => { const { W, H } = o, F = Math.max(W, H * 1.25) * .62, zoom = 2 ** (o.cam.zoom * o.z), dx = (o.cam.x - 50) / 50 * .5, dy = (o.cam.y - 50) / 50 * .4; return (x, y, z) => { const k = F * zoom / z; return [W / 2 + (x * wide - dx) * k + dx * F * .35, H * cy + (y * high - dy) * k + dy * F * .3, k, z]; }; };
  add('corridor', (g, o) => {
    const { W, H, c } = o, tone = tones(c), view = along(o, { wide: .92, high: .8, cy: .48 }), v = (o.v[0] ?? 30) / 100 * 3.4, off = (o.t * v) % 4, n = 15, D = 2, dark = o.l[0] === 'dark', far = n * D, Q = (P, f) => { poly(g, P.map(p => view(...p)), f); };
    g.fillStyle = tone(.012); g.fillRect(0, 0, W, H); const lampAt = k => !dark ? 1 - .06 * Math.max(0, noise(o.t * 7, k)) : clamp(1 - (o.act * (n / 2 + 2) - (n / 2 - k)) * 2.4, 0, 1) * (o.act > 0 && o.act * (n / 2 + 2) - (n / 2 - k) > -.5 ? .5 + hash(Math.floor(o.t * 18), k) * .5 : 1); // the last lamp goes out first, each flickers before
    for (let k = n; k >= -1; k--) {
      const z0 = k * D - off + 1, z1 = z0 + D, a = Math.max(.34, z0), b = Math.max(.34, z1); if (b <= .34) continue; const odd = (k + 100) % 2 === 0, l = lampAt(k / 2), near = lampAt((k + 1) / 2), fog = Math.exp(-Math.max(0, z0) * .085), lit = Math.max(.07, odd ? l : (l + near) / 2) * fog;
      const wall = (x, m) => { const S = view(x, 0, a), T = view(x, 0, b), q = g.createLinearGradient(S[0], 0, T[0], 0), at = odd ? [.2, .62, .34] : [.34, .16, .2]; at.forEach((w, i) => q.addColorStop(i / 2, tone(w * lit * m + .01))); Q([[x, -1, a], [x, 1, a], [x, 1, b], [x, -1, b]], q); }; wall(-1, .62); wall(1, .5);
      const S = view(0, 1, a)[1], T = view(0, 1, b)[1], fl = g.createLinearGradient(0, S, 0, T); (odd ? [.1, .44, .2] : [.2, .07, .1]).forEach((w, i) => fl.addColorStop(i / 2, tone(w * lit + .008))); Q([[-1, 1, a], [1, 1, a], [1, 1, b], [-1, 1, b]], fl); Q([[-1, -1, a], [1, -1, a], [1, -1, b], [-1, -1, b]], tone(.12 * lit + .006));
      for (const x of [-1, 1]) if (!odd) { const d0 = Math.max(.34, z0 + .52), d1 = Math.max(.34, z0 + 1.48); if (d1 > d0) { Q([[x, -.56, d0 - .07], [x, 1, d0 - .07], [x, 1, d1 + .07], [x, -.56, d1 + .07]].map(p => [p[0] * .998, p[1], Math.max(.34, p[2])]), tone(.3 * lit + .012)); Q([[x * .99, -.5, d0], [x * .99, 1, d0], [x * .99, 1, d1], [x * .99, -.5, d1]], tone(.045 * lit + .006)); const K = view(x * .985, .3, x < 0 ? d1 - .1 : d0 + .1); g.fillStyle = tone(.7 * lit); g.beginPath(); g.arc(K[0], K[1], K[2] * .017, 0, TAU); g.fill(); } }
      if (odd && z0 > .3) { const m = z0 + 1, P = view(0, -1, m); if (l > .02) { blob(g, c.dark ? c.fg : '#ffffff', P[0], P[1] + P[2] * .03, P[2] * .62, P[2] * .4, o.alpha * l * fog * .62); g.globalAlpha = o.alpha; } Q([[-.2, -.985, m - .34], [.2, -.985, m - .34], [.2, -.985, m + .34], [-.2, -.985, m + .34]], tone(.05 + .95 * l * fog)); }
    }
    const end = view(0, 0, far); blob(g, c.bg, end[0], end[1], end[2] * 3, end[2] * 3, o.alpha * .8); g.globalAlpha = o.alpha;
  }, true);
  add('stairs', (g, o) => {
    const { W, H, c } = o, tone = tones(c), v = (o.v[0] ?? 25) / 100 * 1.8, run = o.t * v, off = run % 1, n = 26, view = along(o, { wide: .86, high: 1, cy: .66 }), rise = .19, deep = .42, level = .62; g.fillStyle = tone(.01); g.fillRect(0, 0, W, H);
    const top = view(0, level - n * rise, .9 + n * deep), door = [top[0], top[1] - top[2] * .34]; blob(g, c.dark ? c.fg : '#ffffff', ...door, H * .62, H * .62, o.alpha * .3); g.globalAlpha = o.alpha;
    for (let k = n; k >= -2; k--) {
      const q = k - off, y = level - q * rise, z = .9 + q * deep; if (z < .16) continue; const l = clamp(.1 + (1 - Math.abs(q - n) / n) ** 2 * .8 + .1, 0, 1), P = (x, yy, zz) => view(x, yy, Math.max(.16, zz)), tread = [P(-1, y, z), P(1, y, z), P(1, y, z + deep), P(-1, y, z + deep)], riser = [P(-1, y, z), P(1, y, z), P(1, y + rise, z), P(-1, y + rise, z)], f = (m, e) => { const m0 = tread[0][0], m1 = tread[1][0]; return ramp(g, m0, 0, m1, 0, [0, tone(m * .16 * e)], [.36, tone(m * .8 * e)], [.52, tone(m * e)], [.68, tone(m * .8 * e)], [1, tone(m * .16 * e)]); };
      for (const s of [-1, 1]) poly(g, [P(s, y - 2.4, z), P(s, y + rise, z), P(s, y + rise, z + deep), P(s, y - 2.4, z + deep)], tone(.02 + l * .055)); poly(g, tread, f(l * .95, 1)); poly(g, riser, f(l * .3, 1)); g.fillStyle = f(l * 1.5, 1); g.fillRect(tread[0][0], tread[0][1] - 1, tread[1][0] - tread[0][0], Math.max(1.4, tread[0][2] * .008));
    }
    const w = top[2] * .52, h = top[2] * 1.05; g.fillStyle = tone(.98); g.fillRect(door[0] - w / 2, top[1] - h, w, h + 2); blob(g, c.dark ? c.fg : '#ffffff', door[0], top[1] - h * .5, w * 2.4, h * 1.4, o.alpha * .75); g.globalAlpha = o.alpha;
  }, true);
  add('door', (g, o) => {
    const { W, H, c } = o, tone = tones(c), zoom = 2 ** (o.cam.zoom * o.z), x0 = W * o.x / 100 - (o.cam.x - 50) / 100 * W * o.z * zoom, fy = H * (W < H ? .7 : .76) - (o.cam.y - 50) / 100 * H * o.z * zoom + (zoom - 1) * H * .2, h = Math.min(H * .56, W * .9) * zoom * o.size / 80, w = h * .46, p = E.both(o.act), a = p * 1.32, live = 1 + noise(o.t * 1.3, 4) * .03, X0 = x0 - w / 2, X1 = x0 + w / 2, lamp = c.dark ? c.fg : '#ffffff';
    g.fillStyle = ramp(g, 0, 0, 0, fy, [0, tone(.018)], [1, tone(.055 + p * .03)]); g.fillRect(0, 0, W, fy); g.fillStyle = ramp(g, 0, fy, 0, H, [0, tone(.07 + p * .03)], [1, tone(.015)]); g.fillRect(0, fy, W, H - fy); g.fillStyle = tone(.1); g.fillRect(0, fy - h * .045, W, h * .045); g.fillStyle = tone(.015); g.fillRect(0, fy - 2, W, 3);
    // the light on the floor widens with the gap, then the frame, what lies behind, and the door itself
    if (p > 0) { const gap = X0 + w * (1 - Math.cos(a) * .98), spread = 1 + (H - fy) / h * 1.5; for (let k = 0; k < 7; k++) { const m = k / 6, l = 1 + m * .16, y = H + 10; g.fillStyle = ramp(g, 0, fy, 0, y, [0, see(lamp, .17 * live)], [.5, see(lamp, .07 * live)], [1, see(lamp, .015)]); g.beginPath(); g.moveTo(X1 - (X1 - gap) * 0 + m * 5, fy); g.lineTo(lerp(X1, X0, p) - m * 5, fy); g.lineTo(x0 + (lerp(X1, X0, p) - x0) * spread * l - w * .34 * p, y); g.lineTo(x0 + (X1 - x0) * spread * l - w * .34 * p, y); g.closePath(); g.fill(); } }
    const fr = h * .036; g.fillStyle = tone(.2); g.fillRect(X0 - fr, fy - h - fr, w + fr * 2, h + fr); g.fillStyle = tone(.05); g.fillRect(X0 - fr * .3, fy - h - fr * .3, w + fr * .6, h + fr * .3);
    g.save(); g.beginPath(); g.rect(X0, fy - h, w, h); g.clip(); g.fillStyle = p > 0 ? tone(clamp(.5 + p * .5, 0, 1) * live) : tone(.0); g.fillRect(X0, fy - h, w, h); g.restore();
    if (p > 0) { blob(g, lamp, x0, fy - h * .52, w * (1 + p * 1.5), h * (.7 + p * .35), o.alpha * p * .42 * live); g.globalAlpha = o.alpha; }
    if (p > 0 && o.l[0] === 'person') { g.save(); g.beginPath(); g.rect(X0 + Math.max(0, Math.cos(a) * w), fy - h, w, h * 2); g.clip(); const s = h * .0084, x = x0 + w * .1; g.fillStyle = ramp(g, 0, fy, 0, H, [0, 'rgb(0 0 0 / .8)'], [1, 'rgb(0 0 0 / 0)']); g.beginPath(); g.moveTo(x - 9 * s, fy); g.lineTo(x + 9 * s, fy); g.lineTo(x + 22 * s, H); g.lineTo(x - 40 * s, H); g.fill(); g.translate(x, fy - 49 * s); g.scale(s, s); stand(g, 'coat', c.dark ? c : { ...c, dark: true, bg: '#000000', fg: '#ffffff' }, 0); g.restore(); }
    const cw = Math.cos(a) * w, d = Math.sin(a) * w * .32, leaf = [[X0, fy - h], [X0 + cw, fy - h - d * .9], [X0 + cw, fy + d], [X0, fy]], at = (u, t) => [X0 + cw * u, lerp(fy - h - d * .9 * u, fy + d * u, t)], face = (u0, t0, u1, t1, f) => poly(g, [at(u0, t0), at(u1, t0), at(u1, t1), at(u0, t1)], f), m = 1 - p * .55; // it opens towards us, so its near edge grows
    poly(g, leaf, ramp(g, X0, 0, X0 + cw, 0, [0, tone(.13 * m)], [1, tone(.085 * m)])); for (const [t0, t1] of [[.07, .46], [.54, .93]]) { face(.14, t0, .86, t1, tone(.05 * m)); face(.17, t0 + .016, .86, t1, tone(.115 * m)); face(.17, t0 + .016, .83, t1 - .016, tone(.075 * m)); } const kn = at(.92, .52); g.fillStyle = tone(.75); g.beginPath(); g.arc(kn[0], kn[1], h * .013, 0, TAU); g.fill(); if (p <= 0) { g.fillStyle = see(lamp, .5 * live); g.fillRect(X0, fy - 2, w, 2.5); blob(g, lamp, x0, fy, w * .62, h * .035, o.alpha * .3 * live); } // a line of light under the closed door
    g.globalAlpha = o.alpha;
  }, true);
  add('room', (g, o) => {
    const { W, H, c } = o, tone = tones(c), view = along(o, { wide: 1.5, high: .86, cy: .47 }), near = .8, far = 3.3, Q = (P, f) => poly(g, P.map(p => view(...p)), f), live = 1 + noise(o.t * .25, 6) * .12, lamp = c.dark ? c.fg : '#ffffff', A = view(-1, -1, far), B = view(1, 1, far);
    Q([[-1, -1, near], [1, -1, near], [1, -1, far], [-1, -1, far]], tone(.03)); Q([[-1, 1, near], [1, 1, near], [1, 1, far], [-1, 1, far]], ramp(g, 0, H, 0, B[1], [0, tone(.03)], [1, tone(.12)])); Q([[-1, -1, far], [1, -1, far], [1, 1, far], [-1, 1, far]], ramp(g, A[0], 0, B[0], 0, [0, tone(.05)], [.6, tone(.12)], [1, tone(.16)])); Q([[1, -1, near], [1, 1, near], [1, 1, far], [1, -1, far]], ramp(g, W, 0, B[0], 0, [0, tone(.05)], [1, tone(.14)])); Q([[-1, -1, near], [-1, 1, near], [-1, 1, far], [-1, -1, far]], ramp(g, 0, 0, A[0], 0, [0, tone(.012)], [1, tone(.035)]));
    for (let k = 1; k < 9; k++) { const x = -1 + k / 4.5; stroke(g, [view(x, 1, near), view(x, 1, far)], { w: 1.6, c: tone(.02) }); } Q([[-1, .93, far], [1, .93, far], [1, 1, far], [-1, 1, far]], tone(.19)); Q([[1, .93, near], [1, .93, far], [1, 1, far], [1, 1, near]], tone(.12));
    const Z = [1.75, 2.85], Y = [-.7, .2]; for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) { // the window on the left, each pane throws its own light across the floor and up the wall
      const z0 = lerp(Z[0], Z[1], a / 2) + .016, z1 = lerp(Z[0], Z[1], (a + 1) / 2) - .016, y0 = lerp(Y[0], Y[1], b / 3) + .014, y1 = lerp(Y[0], Y[1], (b + 1) / 3) - .014; Q([[-.998, y0, z0], [-.998, y1, z0], [-.998, y1, z1], [-.998, y0, z1]], tone(.95)); const land = (y, z) => { const t = (1 - y) / 1.02; return [-1 + t * .86, 1, z - t * .22]; }; g.globalAlpha = o.alpha * .62 * live; Q([land(y0, z0), land(y1, z0), land(y1, z1), land(y0, z1)], tone(.86)); g.globalAlpha = o.alpha;
      g.globalCompositeOperation = c.dark ? 'screen' : 'source-over'; for (const zz of [z0, z1]) { const S = [[-.998, y0, zz], [-.998, y1, zz], land(y1, zz), land(y0, zz)].map(p => view(...p)); poly(g, S, ramp(g, S[0][0], S[0][1], S[3][0], S[3][1], [0, see(lamp, .1 * live)], [1, see(lamp, .012)])); } g.globalCompositeOperation = 'source-over';
    }
    const P = view(-.1, 1, 2); g.save(); g.translate(P[0], P[1]); g.scale(1, .3); blob(g, lamp, 0, 0, W * .4, W * .4, o.alpha * .16 * live); g.restore(); const L = view(-1, -.2, 2.3); blob(g, lamp, L[0], L[1], H * .5, H * .5, o.alpha * .22 * live); g.globalAlpha = o.alpha;
  }, true);
})();
