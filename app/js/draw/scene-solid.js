// The solid things of a scene: figures and chess pieces with real light on them, and places in true perspective that the camera can go into.
// Bodies are worked out once, point by point, and kept as pictures. Places are drawn anew for every frame, from the back to the front.
(() => {
  const { shapes: X, E, TAU, lerp, part, hash, noise, paper, mix, rgb, see } = Scene, clamp = SceneSpec.clamp, { add, sprite, blob, stroke, soft, label } = X.tools;

  /* ---------- light on a body ---------- */

  // v: how bright a point is (0 to 1) becomes a colour of the shot. On a light ground bodies are dark and only their rim gets lighter
  const shade = c => { const a = rgb(c.bg), b = rgb(c.fg), f = v => c.dark ? clamp(v, 0, 1) : .97 - clamp(v, 0, 1) * .52; return v => { const k = f(v); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }; };
  // The mean over e points on both sides, along lines of n points that are step apart
  function smear(from, to, n, lines, step, next, e) { for (let l = 0; l < lines; l++) { const o = l * next; let sum = 0; for (let k = 0; k < e; k++) sum += from[o + k * step]; for (let k = 0; k < n; k++) { if (k + e < n) sum += from[o + (k + e) * step]; if (k - e - 1 >= 0) sum -= from[o + (k - e - 1) * step]; to[o + k * step] = sum / (e * 2 + 1); } } }
  // Flat outlines become a body: each part swells up from its edge, and is lit from behind, more from the left than from the right. parts: [{ d: fills its outline, r: how far it is round, lit: how much light it takes, base }]
  function relief(g, W, H, parts, c) {
    const q = paper(W, H).getContext('2d', { willReadFrequently: true }), tint = shade(c), n = W * H, z = new Float32Array(n), y2 = new Float32Array(n);
    for (const p of parts) {
      q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, W, H); q.fillStyle = '#000'; p.d(q); q.setTransform(1, 0, 0, 1, 0, 0); const im = q.getImageData(0, 0, W, H), a = im.data, R = p.r, D = Math.SQRT2;
      for (let k = 0; k < n; k++) z[k] = a[k * 4 + 3] > 127 ? 1e4 : 0;
      for (let y = 1; y < H; y++) for (let x = 1, k = y * W + 1; x < W - 1; x++, k++) if (z[k]) z[k] = Math.min(z[k], z[k - 1] + 1, z[k - W] + 1, z[k - W - 1] + D, z[k - W + 1] + D);
      for (let y = H - 2; y >= 0; y--) for (let x = W - 2, k = y * W + x; x > 0; x--, k--) if (z[k]) z[k] = Math.min(z[k], z[k + 1] + 1, z[k + W] + 1, z[k + W + 1] + D, z[k + W - 1] + D);
      for (let k = 0; k < n; k++) if (z[k]) { const u = Math.min(1, z[k] / R); z[k] = R * Math.sqrt(1 - (1 - u) ** 2); }
      const e = Math.max(2, Math.round(R * .16)); for (let turn = 0; turn < 2; turn++) { smear(z, y2, W, H, 1, W, e); smear(y2, z, H, W, W, 1, e); } // smooth, or one would see the steps
      for (let y = 1; y < H - 1; y++) for (let x = 1, k = y * W + 1; x < W - 1; x++, k++) {
        const al = a[k * 4 + 3]; if (!al) continue; const dx = (z[k + 1] - z[k - 1]) * .5, dy = (z[k + W] - z[k - W]) * .5, m = 1 / Math.sqrt(dx * dx + dy * dy + 1), nx = -dx * m, ny = -dy * m, up = Math.max(0, -nx * .86 - ny * .42), back = Math.max(0, nx * .9 - ny * .3), lit = p.lit ?? 1;
        const v = (p.base ?? .045) + lit * (up ** 1.9 * 1.1 + back ** 2.4 * .42 + Math.max(0, -ny) * .06) * (1 - y / H * (p.fall ?? .25)), [r, gg, b] = tint(v); a[k * 4] = r; a[k * 4 + 1] = gg; a[k * 4 + 2] = b;
      }
      q.putImageData(im, 0, 0); g.drawImage(q.canvas, 0, 0);
    }
  }
  // A body turned on a lathe: line is its outline from the bottom to the top as [radius, height] and is seen from a little above (tilt). s: pixels per unit
  function lathe(g, W, H, line, { s, tilt = .3, albedo, c, foot }) {
    const im = g.getImageData(0, 0, W, H), d = im.data, tint = shade({ ...c, dark: true }), cx = W / 2;
    for (let k = 1; k < line.length; k++) {
      const [r0, h0] = line[k - 1], [r1, h1] = line[k], len = Math.hypot(r1 - r0, h1 - h0) * s, n = Math.max(1, Math.ceil(len * 1.7)), nh = (h1 - h0), nv = -(r1 - r0), m = 1 / (Math.hypot(nh, nv) || 1);
      for (let q = 0; q < n; q++) {
        const u = q / n, r = lerp(r0, r1, u) * s, h = lerp(h0, h1, u) * s; for (let x = -Math.floor(r); x <= r; x++) {
          const w = Math.sqrt(Math.max(0, r * r - x * x)), y = Math.round(foot - h + tilt * w), X0 = Math.round(cx + x); if (y < 0 || y >= H || X0 < 0 || X0 >= W) continue; const f = r > 0 ? 1 / r : 0, nx = nh * m * x * f, ny = nv * m, nz = nh * m * w * f + ny * tilt;
          // a large soft window on the left, a narrow one on the right, and what the floor throws back
          const rx = nx * nz * 2, ry = ny * nz * 2, high = clamp((ry + .25) * 3, 0, 1) * clamp((.62 - ry) * 4, 0, 1), key = Math.max(0, -nx * .72 + ny * .5 + nz * .28), strip = Math.exp(-((rx + .62) ** 2) * 34) * high, edge = Math.exp(-((rx - .8) ** 2) * 60) * .5 * high, rim = Math.max(0, Math.abs(nx) - .82) * 1.6 * (nx > 0 ? .8 : .5);
          const v = albedo * (.05 + key * .95) + (strip * .42 + edge * .3) * (.35 + albedo * .55) + rim * .5 + Math.max(0, ny) * .1, [R, G, B] = tint(v), o = (y * W + X0) * 4; d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255;
        }
      }
    }
    g.putImageData(im, 0, 0);
  }

  // A camera in space. x to the right, y up, z away from us. Answers a function that puts a point onto the frame: [x, y, how large one unit is there]
  X.tools.eye = eye; function eye({ W, H, at = [0, 0, 0], yaw = 0, pitch = .3, far = 10, lens = 1.2, cx = .5, cy = .5 }) {
    const cy0 = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), F = Math.min(W, H * 1.3) * lens;
    return (x, y, z) => { x -= at[0]; y -= at[1]; z -= at[2]; const a = x * cy0 - z * sy, b = x * sy + z * cy0, u = y * cp + b * sp, v = b * cp - y * sp + far, k = F / Math.max(.05, v); return [W * cx + a * k, H * cy - u * k, k, v]; };
  }
  const poly = X.tools.poly = (g, p, fill) => { g.fillStyle = fill; g.beginPath(); p.forEach((q, k) => k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };

  /* ---------- people ---------- */

  // A limb: [[x, y, half its width], …]
  const limb = (...p) => q => { for (let k = 0; k < p.length; k++) { const [x, y, r] = p[k]; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); if (!k) continue; const [a, b, s] = p[k - 1], L = Math.hypot(x - a, y - b) || 1, nx = -(y - b) / L, ny = (x - a) / L; q.beginPath(); q.moveTo(a + nx * s, b + ny * s); q.lineTo(x + nx * r, y + ny * r); q.lineTo(x - nx * r, y - ny * r); q.lineTo(a - nx * s, b - ny * s); q.fill(); } };
  const form = f => q => { q.beginPath(); f(q); q.closePath(); q.fill(); }, both = f => q => { f(q); q.save(); q.scale(-1, 1); f(q); q.restore(); }, oval = (x, y, a, b, w = 0) => q => { q.beginPath(); q.ellipse(x, y, a, b, w, 0, TAU); q.fill(); }, all = (...l) => q => l.forEach(f => f(q));
  // From behind: head, collar, shoulders, a coat that reaches over the knees
  const back = { head: all(oval(0, -43.6, 4.75, 6.5), both(oval(4.75, -42.6, .9, 1.7)), limb([0, -40, 3.5], [0, -33, 3.6])), collar: form(q => { q.moveTo(-4.4, -37.4); q.quadraticCurveTo(0, -35.4, 4.4, -37.4); q.quadraticCurveTo(6.4, -34, 8, -31.6); q.lineTo(-8, -31.6); q.quadraticCurveTo(-6.4, -34, -4.4, -37.4); }) };
  const POSES = {
    coat: (t, sway = 0) => [
      { d: all(limb([-4.4, 24, 3.3], [-4.6, 45, 2.4]), limb([4.4, 24, 3.3], [4.6, 45, 2.4])), r: 3, lit: .7 }, { d: both(form(q => { q.moveTo(2.2, 45); q.lineTo(6.6, 45); q.quadraticCurveTo(7.6, 48.4, 7.8, 50); q.lineTo(1.9, 50); q.quadraticCurveTo(2, 47.6, 2.2, 45); })), r: 2, lit: .8 },
      { d: form(q => { q.moveTo(-4, -35); q.bezierCurveTo(-8, -33.2, -13, -32.6, -14.2, -27.4); q.bezierCurveTo(-13, -20, -10.4, -12, -10, -6); q.bezierCurveTo(-10.4, 4, -12, 14, -13 + sway, 29); q.quadraticCurveTo(sway * .5, 31.4, 13 + sway, 29); q.bezierCurveTo(12, 14, 10.4, 4, 10, -6); q.bezierCurveTo(10.4, -12, 13, -20, 14.2, -27.4); q.bezierCurveTo(13, -32.6, 8, -33.2, 4, -35); }), r: 8, fall: .5 },
      { d: form(q => { q.moveTo(-.25, 4); q.lineTo(.25, 4); q.lineTo(1.1 + sway * .6, 30.4); q.lineTo(-.9 + sway * .6, 30.4); }), r: 1, lit: 0, base: 0 }, { d: form(q => { q.rect(-8.4, -7.6, 16.8, 2.2); }), r: 1.4, lit: .5 }, // the slit and the belt
      { d: both(limb([11.6, -27.4, 3.4], [14.2, -11, 3], [13.6, 4, 2.6])), r: 3.6 }, { d: both(limb([13.7, 5, 1.8], [13.3, 8.6, 1.4])), r: 1.8 }, { d: back.head, r: 4.6 }, { d: back.collar, r: 3 }],
    stand: () => [
      { d: all(limb([-4.4, 2, 5], [-4.8, 24, 3.5], [-4.8, 45, 2.5]), limb([4.4, 2, 5], [4.8, 24, 3.5], [4.8, 45, 2.5])), r: 4, lit: .8 }, { d: both(form(q => { q.moveTo(2.4, 45); q.lineTo(6.8, 45); q.quadraticCurveTo(7.8, 48.4, 8, 50); q.lineTo(2, 50); })), r: 2, lit: .8 }, { d: back.head, r: 4.6 },
      { d: form(q => { q.moveTo(-3.6, -34.4); q.bezierCurveTo(-8, -32.6, -11.6, -31.6, -12, -27); q.bezierCurveTo(-12, -18, -8.8, -10, -8.6, -4); q.lineTo(-8.8, 4); q.quadraticCurveTo(0, 6, 8.8, 4); q.lineTo(8.6, -4); q.bezierCurveTo(8.8, -10, 12, -18, 12, -27); q.bezierCurveTo(11.6, -31.6, 8, -32.6, 3.6, -34.4); }), r: 7 },
      { d: both(limb([11.4, -27.4, 3], [13.4, -11, 2.4], [12.6, 2, 1.8], [12.4, 7, 1.7])), r: 3 }],
    // From the side, one step in 24 pictures. p: how far the step is
    walk: (t, sway, p) => {
      const leg = f => { const a = Math.sin(f) * .4 + .04, bend = .1 + .72 * Math.max(0, Math.sin(f + 2.15)) ** 1.6, k = [Math.sin(a) * 22, 2 + Math.cos(a) * 22], b = a - bend, h = [k[0] + Math.sin(b) * 21, k[1] + Math.cos(b) * 21], toe = -b * .5 - Math.max(0, -Math.sin(f)) * .35; return { d: all(limb([0, 1, 5], [...k, 3.4], [...h, 2.3]), limb([h[0], h[1] + 2, 1.9], [h[0] + 5.4 * Math.cos(toe), h[1] + 2.6 + 5.4 * Math.sin(-toe) * -1, 1.4])), k, h, low: h[1] + 4 }; }, f = p * TAU, one = leg(f), two = leg(f + Math.PI), down = 50 - Math.max(one.low, two.low), arm = (s, w) => { const a = -Math.sin(f) * s * .42, e = [Math.sin(a) * 15 - .5, -27 + Math.cos(a) * 15], b = a + .28; return limb([-.5, -28, w], [...e, w * .82], [e[0] + Math.sin(b) * 14, e[1] + Math.cos(b) * 14, w * .62]); };
      const back = Math.min(one.k[0], two.k[0]), front = Math.max(one.k[0], two.k[0]), low = q => { q.translate(0, down); return q; }, put = d => q => { q.save(); low(q); d(q); q.restore(); };
      return [{ d: put(arm(-1, 2.9)), r: 2.6, lit: .5 }, { d: put(two.d), r: 3.2, lit: .55 }, { d: put(one.d), r: 3.2, lit: .85 },
        { d: put(form(q => { q.moveTo(-3, -34.6); q.bezierCurveTo(-8, -32, -8.4, -22, -7, -10); q.bezierCurveTo(-7.6, 0, -8.6 + back * .5, 10, -9.4 + back * .6, 21); q.quadraticCurveTo(0, 25, 7 + front * .6, 21.4); q.bezierCurveTo(6.6 + front * .3, 8, 6.4, 0, 6.2, -10); q.bezierCurveTo(7.4, -20, 6.8, -30, 2.6, -34.4); })), r: 6.4, fall: .4 },
        { d: put(all(form(q => { q.moveTo(-4.8, -44); q.bezierCurveTo(-5, -51, 4.4, -51.4, 4.9, -45.4); q.lineTo(6.1, -42.4); q.lineTo(4.9, -41.8); q.quadraticCurveTo(5, -38.4, 1.6, -38); q.lineTo(-3.6, -38.6); q.quadraticCurveTo(-4.8, -41, -4.8, -44); }), limb([-1, -40, 2.9], [-1.2, -33.6, 3.2]))), r: 4.4 }, { d: put(form(q => { q.moveTo(-5, -38); q.quadraticCurveTo(-1, -35.6, 3.6, -36.8); q.lineTo(4.4, -32); q.lineTo(-6.4, -31.6); })), r: 2.6 }, { d: put(arm(1, 3.3)), r: 3 }];
    },
    sit: () => [
      { d: all(q => { q.fillRect(-15, 18.6, 23, 2.4); q.fillRect(-15, 18.6, 2, 31.4); q.fillRect(5.8, 18.6, 2, 31.4); q.fillRect(-15, -10, 1.8, 30); }, q => { for (const y of [-8, -1, 6]) q.fillRect(-15.4, y, 2.6, 3.4); }), r: 1.4, lit: .8 },
      { d: all(limb([-3, 13, 5], [13.4, 13.4, 3.9], [14, 33, 2.8], [13.4, 46, 2.2]), limb([13.6, 48, 1.9], [20, 48.6, 1.3])), r: 3.6 }, { d: form(q => { q.moveTo(-10.4, 17.4); q.bezierCurveTo(-13.4, 2, -11.4, -12, -3, -17.4); q.bezierCurveTo(3.6, -16.4, 5.4, -4, 4.6, 17); }), r: 6.6 },
      { d: all(form(q => { q.moveTo(-2.2, -24); q.bezierCurveTo(-3.4, -31.6, 6.6, -34, 8.6, -28); q.lineTo(10.4, -25.4); q.lineTo(9.2, -24.6); q.quadraticCurveTo(9.4, -21, 5.6, -20.4); q.lineTo(-.2, -19.6); }), limb([1.6, -22, 2.8], [-.6, -16, 3.4])), r: 4.2 }, { d: limb([-3, -11.6, 3.3], [1.4, 3, 2.6], [13, 10.6, 1.9]), r: 2.8 }],
    kneel: () => [
      { d: all(limb([-4, 18, 5], [2, 43, 3.8]), limb([2, 45.6, 3.1], [-18, 47.4, 2.2]), limb([-19, 47, 2], [-22, 44, 1.5])), r: 3.6 }, { d: form(q => { q.moveTo(-10, 22); q.bezierCurveTo(-13.6, 8, -11, -5, -1, -10); q.bezierCurveTo(5.6, -7, 7.4, 6, 4.4, 24); }), r: 6.6 },
      { d: all(form(q => { q.moveTo(1.6, -15); q.bezierCurveTo(1.6, -22, 11, -22.6, 12.4, -15.6); q.lineTo(12.8, -11.4); q.lineTo(11.6, -11.2); q.quadraticCurveTo(10.6, -7.6, 7, -8.2); q.lineTo(3, -10); }), limb([4, -12, 2.8], [.6, -7.6, 3.4])), r: 4.2 }, { d: limb([.4, -3, 3.3], [4.6, 11, 2.6], [8.4, 23, 1.9]), r: 2.8 }],
    child: () => [
      { d: all(limb([-3.2, 26, 3.4], [-3.4, 46, 2.2]), limb([3.2, 26, 3.4], [3.4, 46, 2.2])), r: 3, lit: .8 }, { d: both(form(q => { q.moveTo(1.6, 45.4); q.lineTo(5.2, 45.4); q.lineTo(6, 50); q.lineTo(1.4, 50); })), r: 1.8, lit: .8 }, { d: all(oval(0, 1, 5.6, 6.8), both(oval(5.6, 1.8, .9, 1.6)), limb([0, 6, 2.2], [0, 11, 2.4])), r: 5 },
      { d: form(q => { q.moveTo(-2.6, 9.4); q.bezierCurveTo(-7.4, 10.4, -8.2, 14, -7.4, 20); q.lineTo(-7.8, 33); q.quadraticCurveTo(0, 35, 7.8, 33); q.lineTo(7.4, 20); q.bezierCurveTo(8.2, 14, 7.4, 10.4, 2.6, 9.4); }), r: 5 }, { d: both(limb([7.4, 13, 2.2], [9, 23, 1.8], [8.6, 31, 1.4])), r: 2.2 }],
    fall: () => [
      { d: all(limb([-2, 5, 4.6], [-15, 14, 3.4], [-26, 5, 2.3]), limb([-27, 4, 1.8], [-31, .4, 1.2])), r: 3.4, lit: .7 }, { d: limb([12, -7, 3], [23, -18, 2.4], [34, -15, 1.7]), r: 2.6, lit: .7 }, { d: all(limb([-1, 7, 4.8], [-6, 26, 3.5], [-20, 32, 2.4]), limb([-22, 32.4, 1.9], [-26, 29, 1.3])), r: 3.4 },
      { d: form(q => { q.moveTo(-6, 2); q.bezierCurveTo(-2, -8, 6, -16, 15, -17); q.bezierCurveTo(21, -14, 21, -6, 17, -2); q.bezierCurveTo(12, 6, 5, 12, -2, 13); q.bezierCurveTo(-7, 11, -8, 6, -6, 2); }), r: 6.6 }, { d: all(oval(25.6, -14.4, 6.2, 5, .7), limb([19, -11, 2.8], [22, -13, 2.7])), r: 4.2 }, { d: limb([16, -5, 3.2], [22, 10, 2.5], [36, 15, 1.7]), r: 2.8 }],
  }, STEPS = 24;
  // A figure as a picture, 100 units high. How far a step is counts only for the one that walks
  function figure(pose, c, step = 0, S = 6.4) {
    const n = pose === 'walk' ? ((Math.round(step * STEPS) % STEPS) + STEPS) % STEPS : 0, w = Math.round(84 * S), h = Math.round(106 * S);
    return sprite(['figure', pose, n, S, c.bg, c.fg].join(), w, h, g => relief(g, w, h, POSES[pose](0, 0, n / STEPS).map(p => ({ ...p, r: p.r * S, d: q => { q.setTransform(S, 0, 0, S, w / 2, h * .5 + 1.4 * S); p.d(q); } })), c));
  }
  const stand = (g, pose, c, step, S = 6.4) => g.drawImage(figure(pose, c, step, S), -42, -54.4, 84, 106);
  X.tools.stand = stand;
  add('person', (g, o) => {
    const pose = POSES[o.l[0]] ? o.l[0] : 'coat', c = o.c, S = pose === 'walk' ? 5 : o.size * o.U / 100 > 7 ? 8 : 6.4;
    if (pose !== 'fall') { g.save(); g.translate(2, 49.6); g.scale(1, .15); blob(g, '#000000', 0, 0, 34, 34, o.alpha * (c.dark ? .9 : .42)); g.restore(); if (c.dark) { g.save(); g.translate(0, 49.4); g.scale(1, .12); g.globalCompositeOperation = 'destination-over'; g.restore(); } } g.globalAlpha = o.alpha;
    if (pose === 'fall') g.rotate(noise(o.t * .3, 4) * .1); else if (pose !== 'walk') g.transform(1, 0, noise(o.t * .35, 6) * .006, 1 + Math.sin(o.t * 1.5) * .0014, 0, 0); if (c.dark) blob(g, c.fg, 0, 4, 46, 62, o.alpha * .055); g.globalAlpha = o.alpha; // a little light behind, so that a dark coat stands off the dark
    stand(g, pose, c, o.t * .78, S);
  });
  // Rows of people, seen from a little above, the last ones lost in the haze
  add('crowd', (g, o) => {
    const [r = 5, n = 9, odd = 0] = o.v, rows = clamp(Math.round(r), 2, 7), per = clamp(Math.round(n), 3, 15), pick = Math.round(odd) - 1, gone = o.l[0] === 'vanish', act = E.soft(o.act), { W, H, c } = o, tall = W < H, meRow = Math.min(rows - 1, 1), gap = 1.02, deep = 1.5;
    const view = eye({ W, H, at: [(o.cam.x - 50) * .07, 1.15, 0], pitch: .3 - clamp((o.cam.y - 50) * .008, -.22, .3), far: Math.max(4.2, per * (tall ? .5 : .62)) / 2 ** (o.cam.zoom * o.z) + 2.2, lens: 1.15, cy: tall ? .56 : .6 });
    for (let k = rows - 1; k >= 0; k--) {
      const count = per + k * 2 + (k % 2), haze = k / rows, line = view(0, 0, k * deep), S = line[2] * .0178 > 5 ? 6.4 : 4, wide = q => (q - (count - 1) / 2 + (hash(q, k) - .5) * .14) * gap, who = Math.floor((count - per) / 2) + clamp(pick, 0, per - 1);
      if (k === meRow && pick >= 0 && act > 0) { const v = view(wide(who), .9, k * deep); blob(g, c.accent, v[0], v[1], v[2] * 1.7, v[2] * 1.9, o.alpha * act * .4); const top = -H * .1, q = g.createLinearGradient(0, top, 0, v[1] + v[2]); q.addColorStop(0, see(c.accent, .34 * act)); q.addColorStop(1, see(c.accent, .05 * act)); g.globalAlpha = o.alpha * .13; g.fillStyle = q; for (let n = 1; n < 15; n++) { g.beginPath(); g.moveTo(v[0] - v[2] * .014 * n, top); g.lineTo(v[0] + v[2] * .014 * n, top); g.lineTo(v[0] + v[2] * .055 * n, v[1] + v[2] * .9); g.lineTo(v[0] - v[2] * .055 * n, v[1] + v[2] * .9); g.fill(); } }
      for (let q = 0; q < count; q++) {
        const me = pick >= 0 && k === meRow && q === who, [x, y, u] = view(wide(q), 0, k * deep + (hash(q, k + 5) - .5) * .3), s = u * .0178 * (.95 + hash(q, k + 3) * .08); if (x < -42 * s || x > W + 42 * s) continue;
        const a = me ? 1 : gone ? 1 - E.soft(clamp(o.act * 2.4 - hash(q, k + 9) * 1.4, 0, 1)) : 1; if (a <= 0) continue; g.save(); g.translate(x, y); g.save(); g.scale(1, .22); blob(g, '#000000', 0, 0, 26 * s, 26 * s, o.alpha * a * .7); g.restore(); g.translate(0, -50 * s); g.scale(s, s);
        g.globalAlpha = o.alpha * a; g.transform(1, 0, noise(o.t * .3 + q * 3, k) * .008, 1, 0, 0); stand(g, 'coat', c, 0, S); if (me && act > 0) { g.globalAlpha = o.alpha * act; stand(g, 'coat', { dark: true, bg: mix(c.bg, c.accent, .5), fg: c.accent }, 0, S); } g.restore();
      }
      if (k === meRow - 1 || (!k && !meRow)) { const v = pick >= 0 && act > 0 && view(0, 1.45, meRow * deep); if (v) { const m = view((Math.floor((per + meRow * 2 + (meRow % 2) - per) / 2) + clamp(pick, 0, per - 1) - (per + meRow * 2 + (meRow % 2) - 1) / 2) * gap, 1.45, meRow * deep); blob(g, c.accent, m[0], m[1], m[2] * .9, m[2] * .9, o.alpha * act * .3); g.globalAlpha = o.alpha; } }
      const top = view(0, 2.1, k * deep)[1], f = g.createLinearGradient(0, top, 0, line[1] + 6), fog = mix(c.bg, c.fg, c.dark ? .12 : .02); f.addColorStop(0, see(c.bg, .22 + haze * .2)); f.addColorStop(1, see(fog, .3 + haze * .34)); g.globalAlpha = o.alpha * (k ? 1 : .5); g.fillStyle = f; g.fillRect(0, top, W, H - top); // the haze lies between the rows
    }
    g.globalAlpha = o.alpha;
  }, true);

  /* ---------- chess ---------- */

  const ball = (r, y, a = -.5, b = .5, n = 26) => Array.from({ length: n + 1 }, (_, k) => { const w = lerp(a, b, k / n) * Math.PI; return [Math.cos(w) * r, y + Math.sin(w) * r]; }), curve = (a, b, bend, n = 16) => Array.from({ length: n + 1 }, (_, k) => { const u = k / n; return [lerp(a[0], b[0], u ** bend), lerp(a[1], b[1], u)]; });
  const foot = r => [[r, 0], [r, 3.4], ...ball(1.6, 5, -.5, .5, 8).map(([x, y]) => [x + r - 1.6, y]), [r - 3, 7], [r - 2.6, 9], ...ball(1.1, 10.2, -.5, .5, 6).map(([x, y]) => [x + r - 3.4, y])], ring = (r, y, h = 1.5) => ball(h, y, -.5, .5, 8).map(([x, z]) => [x + r - h, z]);
  const LINES = {
    pawn: [...foot(15), ...curve([10.4, 12], [4.8, 38], .45), ...ring(8.6, 40), [5, 42], ...ball(9, 50.5, -.3, .5)], rook: [...foot(17), ...curve([12, 12], [8.6, 44], .5), ...ring(12, 46), [11.4, 48], [12.4, 60], [12.4, 64], [9.4, 64], [9.2, 60], [0, 60]],
    bishop: [...foot(16), ...curve([11, 12], [4.8, 50], .45), ...ring(9, 52), ...ring(7.4, 55), [4.4, 57], ...X.tools.smooth([[4.8, 58], [6.8, 60.6], [8.3, 65], [7.8, 70], [5.6, 75], [3, 79], [1.6, 80.6]], 8), ...ball(2.4, 82.4, -.3, .5, 10)],
    queen: [...foot(18), ...curve([12.4, 12], [5, 60], .42), ...ring(10, 62), ...ring(8.2, 65), [5.6, 67], ...curve([5.8, 68], [11.6, 86], 1.7), [10.4, 87.4], [8, 85.4], [6.4, 87.6], [3, 89], ...ball(3, 91.6, -.3, .5, 10)], king: [...foot(18.6), ...curve([12.8, 12], [5.6, 64], .42), ...ring(10.8, 66), ...ring(8.8, 69), [6, 71], ...curve([6.2, 72], [11, 87], 1.5), [10, 89], [5, 92], [2, 93]], knight: [...foot(17), [11.6, 12], [11, 17], [9.6, 19], [0, 19]],
  };
  const horse = form(q => { q.moveTo(-9.5, -18); q.bezierCurveTo(-8, -27, -1, -33, -3.4, -40); q.bezierCurveTo(-7, -42, -10, -39, -14, -37.6); q.bezierCurveTo(-17.4, -36.4, -19.6, -39, -18.8, -42.6); q.bezierCurveTo(-17, -47, -13, -52, -10.4, -57.6); q.bezierCurveTo(-9.4, -61.4, -6.6, -64.6, -3.8, -65.4); q.lineTo(-3, -72.4); q.lineTo(1.4, -66.6); q.bezierCurveTo(9.4, -64.4, 14.4, -55, 14.2, -44); q.bezierCurveTo(14, -34, 11.4, -27, 11.2, -18); });
  // One piece as a picture: 60 units wide, 124 high, its foot 108 from the top. Drawn twice as fine and made smaller, that smooths the edges
  function man(kind, side, c, S = 5) {
    return sprite(['man', kind, side, c.bg, c.fg, S].join(), 60 * S, 124 * S, (g, w, h) => {
      const s = S * 2, W = w * 2, H = h * 2, big = paper(W, H), q = big.getContext('2d', { willReadFrequently: true }), albedo = side === 'dark' ? .1 : .82, col = { ...c, bg: c.dark ? c.bg : '#0a0a0a', fg: c.dark ? c.fg : '#ffffff' }; lathe(q, W, H, LINES[kind], { s, albedo, c: col, foot: 108 * s });
      if (kind === 'knight') { const lit = side === 'dark' ? .9 : 1, bare = { ...col, dark: true }; relief(q, W, H, [{ d: p => { p.setTransform(s, 0, 0, s, W / 2, 108 * s); horse(p); }, r: 7 * s, lit, base: albedo * .34 }, { d: p => { p.setTransform(s, 0, 0, s, W / 2, 108 * s); for (let k = 0; k < 6; k++) { p.save(); p.translate(8.4 - k * .4 + (k > 3 ? -1.2 * (k - 3) : 0), -27 - k * 6.6); p.rotate(.5 - k * .16); oval(0, 0, 5, 3.5)(p); p.restore(); } }, r: 3 * s, lit: lit * .9, base: albedo * .3 }, { d: p => { p.setTransform(s, 0, 0, s, W / 2, 108 * s); oval(-6.4, -56, 1.5, 1.1, -.4)(p); }, r: s, lit: .4, base: side === 'dark' ? .5 : .02 }], bare); }
      if (kind === 'king') relief(q, W, H, [{ d: p => { p.setTransform(s, 0, 0, s, W / 2, 108 * s); p.fillRect(-1.4, -104.6, 2.8, 13); p.fillRect(-4.4, -101.4, 8.8, 2.7); }, r: 1.4 * s, base: albedo * .5 }], { ...col, dark: true });
      if (kind === 'rook') { q.globalCompositeOperation = 'destination-out'; for (const x of [-6.6, 6.6]) q.fillRect(W / 2 + (x - 1.3) * s, (108 - 64) * s - 5 * s, 2.6 * s, 11 * s); q.globalCompositeOperation = 'source-over'; }
      g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, w, h);
    });
  }
  const NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }, put = (g, m, a = 1) => { g.globalAlpha *= a; g.drawImage(m, -30, -108, 60, 124); };
  const dim = (key, m) => sprite(key, m.width / 4, m.height / 4, (g, w, h) => { g.filter = 'blur(1.6px)'; g.drawImage(m, 0, 0, w, h); }), mirror = (key, m) => sprite(key, m.width / 2, m.height / 2, (g, w, h) => { g.filter = 'blur(1px)'; g.translate(0, h); g.scale(1, -1); g.drawImage(m, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none'; g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, 0, 0, h * .75); q.addColorStop(0, 'rgb(0 0 0 / .8)'); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  // One piece alone on a polished floor. It may fall
  add('piece', (g, o) => {
    const kind = LINES[o.l[0]] ? o.l[0] : 'pawn', side = o.l[1] === 'dark' ? 'dark' : 'light', m = man(kind, side, o.c, 8), tall = { king: 105, knight: 73 }[kind] || Math.max(...LINES[kind].map(p => p[1])) + 3, s = 100 / tall, falls = o.v[0] === 1 && o.act > 0, u = o.act, a = falls ? (u < .55 ? E.in(u / .55) * 1.5 : 1.5 - Math.abs(Math.sin((u - .55) / .45 * Math.PI * 2)) * .13 * (1 - u)) : Math.sin(o.t * .5) * .002;
    g.translate(0, 50); g.scale(s, s); const base = LINES[kind][0][0]; g.save(); g.scale(1, .3); blob(g, o.c.fg, 0, 0, 90, 90, o.alpha * (o.c.dark ? .13 : 0)); blob(g, '#000000', 4 + (falls ? E.soft(u) * 8 : 0), 6, base * 1.5 + (falls ? E.soft(u) * 26 : 0), base * 1.6, o.alpha * (o.c.dark ? .85 : .5)); g.restore(); g.globalAlpha = o.alpha;
    if (!falls) { g.save(); g.translate(0, base * .3); g.scale(1, .82); g.globalAlpha = o.alpha * .3; g.drawImage(mirror(['mirror', kind, side, o.c.bg, o.c.fg].join(), m), -30, -16 + base * .1, 60, 124); g.restore(); g.globalAlpha = o.alpha; } if (falls) g.translate(-E.both(u) * tall * .42, 0); g.translate(falls ? base : 0, 0); g.rotate(a); g.translate(falls ? -base : 0, 0); put(g, m);
  });

  add('chess', (g, o) => {
    const { W, H, c } = o, square = s => /^[a-h][1-8]$/.test(s) ? [s.charCodeAt(0) - 100.5, +s[1] - 4.5] : null, men = [], move = /^([a-h][1-8])-([a-h][1-8])$/.exec(o.l.find(x => /^[a-h][1-8]-[a-h][1-8]$/.test(x)) || ''); for (const x of o.l) { const m = /^([KQRBNPkqrbnp])([a-h][1-8])$/.exec(x); if (m) men.push({ kind: NAMES[m[1].toLowerCase()], side: m[1] === m[1].toUpperCase() ? 'light' : 'dark', sq: m[2], at: square(m[2]) }); }
    if (!men.length) men.push({ kind: 'pawn', side: 'light', sq: 'e2', at: square('e2') }); const from = move && men.find(m => m.sq === move[1]), to = move && square(move[2]), hit = to && men.find(m => m.sq === move[2] && m !== from), u = E.both(o.act), focus = from ? [lerp(from.at[0], to[0], u), lerp(from.at[1], to[1], u)] : men[0].at;
    const zoom = 2 ** (o.cam.zoom * o.z), yaw = ((o.v[0] || 0) + o.t * 1.1) * Math.PI / 180, tall = W < H, view = eye({ W, H, at: [focus[0] * .55 + (o.cam.x - 50) * .08, .2, focus[1] * .4 + .4], yaw, pitch: .27 - clamp((o.cam.y - 50) * .008, -.2, .3), far: 7.6 / zoom, lens: tall ? 1.4 : 1.32, cy: .6 });
    const dark = mix(c.bg, c.fg, c.dark ? .035 : .72), pale = mix(c.bg, c.fg, c.dark ? .3 : .1), edge = 4.45, rim = [[-edge, -edge], [edge, -edge], [edge, edge], [-edge, edge]].map(([x, z]) => view(x, -.02, z)); poly(g, rim, mix(c.bg, c.fg, c.dark ? .07 : .5)); const low = [[-edge, -edge], [edge, -edge]].map(([x, z]) => view(x, -.5, z)); poly(g, [rim[0], rim[1], low[1], low[0]], mix(c.bg, c.fg, c.dark ? .13 : .6));
    for (let z = 7; z >= 0; z--) for (let x = 0; x < 8; x++) { const p = [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]].map(([a, b]) => view(a - 4, 0, b - 4)); if (p.some(q => q[3] < .2)) continue; const d = Math.hypot(x - 3.5 - focus[0], z - 3.5 - focus[1]), lit = clamp(1.16 - d * .15, .12, 1), v = (x + z) % 2 ? pale : dark; poly(g, p, mix(c.bg, v, lit)); }
    const F = view(focus[0], 0, focus[1]); g.save(); g.translate(F[0], F[1]); g.scale(1, .3); blob(g, c.fg, 0, 0, F[2] * 3.4, F[2] * 3.4, o.alpha * (c.dark ? .16 : 0)); g.restore(); g.globalAlpha = o.alpha;
    for (const m of men) { const go = m === from ? u : 0; m.p = go ? [lerp(m.at[0], to[0], u), lerp(m.at[1], to[1], u)] : m.at; m.up = m === from ? Math.sin(Math.PI * E.soft(o.act)) * .32 : 0; m.v = view(m.p[0], 0, m.p[1]); } men.sort((a, b) => b.v[3] - a.v[3]);
    for (const m of men) { const [x, y, k, v] = m.v, s = k * .0132, out = m === hit ? E.in(part(o.act, .62, 1)) : 0; if (v < .3 || out >= 1 || x < -k || x > W + k) continue; const pic = man(m.kind, m.side, c), id = [m.kind, m.side, c.bg, c.fg].join(), off = clamp((Math.abs(v - F[3]) - 1.5) / 4.5, 0, 1); // what lies before or behind the piece one looks at is out of focus
      g.save(); g.translate(x, y); g.save(); g.scale(1, .32); blob(g, '#000000', k * .12, 0, k * .52 * (1 + m.up), k * .52, o.alpha * (.85 - m.up)); g.restore(); if (out) { g.rotate(out * 1.3); g.globalAlpha = o.alpha * (1 - out); } else g.globalAlpha = o.alpha; g.save(); g.scale(s, s * .9); g.globalAlpha *= .3 * (1 - m.up * 2); g.drawImage(mirror('mirror' + id, pic), -30, -13, 60, 124); g.restore(); g.translate(0, -m.up * k); g.scale(s, s); if (off < 1) { g.drawImage(pic, -30, -108, 60, 124); } if (off > 0) { g.globalAlpha *= off; g.drawImage(dim('dim' + id, pic), -30, -108, 60, 124); } g.restore(); }
  }, true);

  /* ---------- dominoes ---------- */

  add('dominoes', (g, o) => {
    const { W, H, c } = o, n = clamp(Math.round(o.v[0] || 24), 5, 40), zoom = 2 ** (o.cam.zoom * o.z), at = u => { const w = u * 3.1 - 1.2; return [Math.sin(w) * 4.6 + u * 2.4 - 1.6, (u - .5) * -13 + 2]; }, head = o.act * (n + 4), look = clamp((head - 2) / n, 0, 1), here = at(1 - (.24 + look * .3));
    const view = eye({ W, H, at: [here[0] * .5 + (o.cam.x - 50) * .1, .7, here[1] * .3], yaw: .2 + o.t * .012, pitch: .36 - clamp((o.cam.y - 50) * .006, -.2, .3), far: 11.5 / zoom, lens: W < H ? 1.5 : 1.25, cy: .5 }), L = [-.62, .5, -.6], list = [];
    for (let k = 0; k < n; k++) { const u = 1 - k / (n - 1), [x, z] = at(u), [x2, z2] = at(u - .01), d = Math.atan2(x2 - x, z2 - z), falls = E.in(clamp((head - k) / 3.2, 0, 1)), a = falls * (k === n - 1 ? Math.PI / 2 - .02 : 1.19), cs = Math.cos(d), sn = Math.sin(d); // leaning on the next one
      const p = (w, h, t) => { const T = t * Math.cos(a) + h * Math.sin(a), Y = h * Math.cos(a) - t * Math.sin(a) + (a ? .13 * Math.sin(a) : 0); return [x + w * cs + T * sn, Y, z - w * sn + T * cs]; }; list.push({ k, p, far: view(x, .5, z)[3], x, z, d, a, cs, sn }); }
    list.sort((a, b) => b.far - a.far); for (const m of list) { const v = view(m.x, 0, m.z); g.save(); g.translate(v[0], v[1]); g.scale(1, .34); blob(g, '#000000', v[2] * .3, v[2] * .2, v[2] * 1.1, v[2] * 1.1, o.alpha * .55); g.restore(); } g.globalAlpha = o.alpha;
    const B = [[-.5, 0], [.5, 0], [.5, 2], [-.5, 2]], t = .14; for (const m of list) {
      const faces = [[[...B[0], -t], [...B[1], -t], [...B[2], -t], [...B[3], -t]], [[...B[1], t], [...B[0], t], [...B[3], t], [...B[2], t]], [[-.5, 2, -t], [.5, 2, -t], [.5, 2, t], [-.5, 2, t]], [[.5, 0, -t], [.5, 0, t], [.5, 2, t], [.5, 2, -t]], [[-.5, 0, t], [-.5, 0, -t], [-.5, 2, -t], [-.5, 2, t]]], fog = clamp(1.25 - (m.far - 6) / 16, .2, 1);
      for (const [q, f] of faces.entries()) { const P = f.map(x => m.p(...x)), S = P.map(x => view(...x)); if (S.some(s => s[3] < .3)) continue; let area = 0; for (let k = 0; k < 4; k++) { const a = S[k], b = S[(k + 1) % 4]; area += a[0] * b[1] - b[0] * a[1]; } if (area >= 0) continue; const e = [0, 1, 2].map(k => P[1][k] - P[0][k]), h = [0, 1, 2].map(k => P[3][k] - P[0][k]), N = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]], len = Math.hypot(...N) || 1, dot = Math.abs(N[0] * L[0] + N[1] * L[1] + N[2] * L[2]) / len, v = clamp(.12 + Math.max(0, dot) * .95, 0, 1) * fog, a = c.dark ? v : .9 - v * .75, col = mix(c.bg, c.fg, a);
        const grad = g.createLinearGradient(S[0][0], S[0][1], S[3][0], S[3][1]); grad.addColorStop(0, mix(col, c.dark ? c.bg : c.fg, .42)); grad.addColorStop(1, col); poly(g, S, grad); if (q < 2 && S[0][2] > 34) { g.fillStyle = mix(col, c.dark ? c.bg : c.fg, .82); const dots = (cy, no) => { for (const [dx, dy] of [[], [[0, 0]], [[-.22, .22], [.22, -.22]], [[-.24, .24], [0, 0], [.24, -.24]], [[-.22, .22], [.22, .22], [-.22, -.22], [.22, -.22]], [[-.24, .24], [.24, .24], [0, 0], [-.24, -.24], [.24, -.24]], [[-.22, .26], [.22, .26], [-.22, 0], [.22, 0], [-.22, -.26], [.22, -.26]]][no]) { g.beginPath(); for (let w = 0; w < 10; w++) { const s = view(...m.p(dx + Math.cos(w / 10 * TAU) * .085, cy + dy + Math.sin(w / 10 * TAU) * .085, q ? t : -t)); w ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); } g.fill(); } }; dots(1.5, Math.floor(hash(m.k, 2) * 7)); dots(.5, Math.floor(hash(m.k, 5) * 7)); const s = [[-.4, 1.02], [.4, 1.02], [.4, .98], [-.4, .98]].map(([a, b]) => view(...m.p(a, b, q ? t : -t))); poly(g, s, mix(col, c.dark ? c.bg : c.fg, .6)); } }
    }
  }, true);
})();
