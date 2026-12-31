// The Mac home page. Every resource, listener and animation belongs to this mount.
function stationBench(host, open, fallback) {
  const life = new AbortController(),
    {
      signal
    } = life;
  const on = (el, name, fn) => el.addEventListener(name, fn, {
    signal
  });
  const cv = host.querySelector('canvas'),
    c = cv.getContext('2d', {
      alpha: false
    }),
    img = new Image(),
    W = 1672,
    H = 941;
  const {
      sin,
      cos,
      PI,
      exp,
      pow,
      abs
    } = Math,
    tau = 2 * PI,
    clamp = (a, b = 0, d = 1) => Math.min(d, Math.max(a, b)),
    mix = (a, b, s) => a + (b - a) * s;
  const ease = n => (n = clamp(n), n * n * (3 - 2 * n)),
    smooth = (t, a, b) => ease((t - a) / (b - a)),
    pulse = (t, a, b, d, e) => smooth(t, a, b) * (1 - smooth(t, d, e));
  const reduced = calm,
    sound = host.querySelector('.st-sound');
  const path = d => new Path2D(d);

  function stops(g, colors) {
    colors.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (colors.length - 1), s));
    return g;
  }

  function linear(x, y, u, v, ...colors) {
    return stops(c.createLinearGradient(x, y, u, v), colors);
  }

  function radial(x, y, r, ...colors) {
    return stops(c.createRadialGradient(x, y, 0, x, y, r), colors);
  }

  function poly(v) {
    const p = new Path2D();
    v.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y));
    p.closePath();
    return p;
  }

  function round(x, y, w, h, r) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    return p;
  }

  function oval(x, y, r, h = r) {
    const p = new Path2D();
    p.ellipse(x, y, r, h, 0, 0, tau);
    return p;
  }

  function fill(p, f) {
    c.fillStyle = f;
    c.fill(p);
  }

  function stroke(p, s, w = 1) {
    c.lineWidth = w;
    c.strokeStyle = s;
    c.stroke(p);
  }

  function box(x, y, w, h, f) {
    c.fillStyle = f;
    c.fillRect(x, y, w, h);
  }

  function withClip(p, fn) {
    c.save();
    c.clip(p);
    fn();
    c.restore();
  }

  function alpha(a, fn) {
    if (a <= .0001) return;
    c.save();
    c.globalAlpha *= clamp(a);
    fn();
    c.restore();
  }

  function glow(x, y, w, h, col, a) {
    if (a < .001) return;
    c.save();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha *= clamp(a);
    c.translate(x, y);
    c.scale(w, h);
    box(-1, -1, 2, 2, radial(0, 0, 1, col, col + '78', col + '00'));
    c.restore();
  }

  function words(txt, x, y, size, color, weight = 650, face = 'Arial', spacing = 0, align = 'center') {
    c.fillStyle = color;
    c.font = weight + ' ' + size + 'px ' + face;
    c.textAlign = align;
    c.textBaseline = 'middle';
    if ('letterSpacing' in c) c.letterSpacing = spacing + 'px';
    c.fillText(txt, x, y);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
  }

  function seed(n) {
    return () => (n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 4294967296;
  }

  function surface(w, h) {
    let s = document.createElement('canvas');
    s.width = w;
    s.height = h;
    return [s, s.getContext('2d')];
  }
  if (!c) {
    fallback();
    return;
  }
  try {
    sound.setAttribute('aria-pressed', String(localStorage.stationSound !== 'off'));
  } catch {}
  on(sound, 'click', () => {
    let enabled = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', String(enabled));
    if (enabled && !context) warmup = requestIdleCallback(prepareSound);
    if (!enabled && context) {
      context.close().catch(() => {});
      context = null;
    }
    try {
      localStorage.stationSound = enabled ? 'on' : 'off';
    } catch {}
  });

  // Silhouettes include the reel guard, metal bumpers, feet and the open space in the arm.
  const filmCase = path('M16 343 Q10 307 32 273 Q48 244 98 239 C156 175 257 162 339 205 L392 200 Q410 184 437 197 L486 192 C526 189 524 156 555 125 Q577 100 611 98 L818 82 C884 77 926 137 934 185 L951 291 Q960 343 940 372 L930 386 L974 524 Q989 534 986 567 L978 618 Q976 643 950 647 Q944 671 891 664 L875 651 L643 684 Q638 702 607 705 Q581 741 522 724 Q508 723 492 693 L469 650 C452 663 403 666 321 679 Q288 687 266 657 L194 671 Q184 715 139 715 L101 717 Q99 731 65 722 L45 711 Q28 699 26 664 L8 474 Q3 437 16 397 Z');
  const testCase = path('M973 393 C971 346 988 333 1014 315 L1031 307 L1044 247 Q1050 207 1086 206 L1095 205 L1196 103 Q1217 73 1251 87 Q1268 94 1277 118 Q1301 144 1281 173 L1270 188 L1274 239 Q1295 244 1297 268 L1298 283 L1403 269 Q1428 267 1460 277 Q1485 268 1502 286 L1508 299 Q1530 304 1548 341 L1573 397 L1587 396 L1592 439 L1582 443 L1648 568 Q1677 614 1662 673 L1650 709 Q1642 732 1600 739 L1212 788 Q1174 808 1145 790 L1103 768 Q1073 746 1066 710 L989 465 Q971 441 973 393 Z M1116 308 L1204 298 L1200 274 Q1197 255 1221 248 L1223 193 L1149 255 Q1147 282 1116 308 Z');
  const newCase = path('M641 740 Q636 700 684 696 L944 684 Q990 682 1001 717 L1035 843 Q1046 890 998 895 L693 898 Q651 898 649 866 Z');
  const hitRegions = [filmCase, testCase, newCase];
  const mounts = [{
    x: 758.8,
    y: 277.6,
    w: 212.3,
    h: 110.6,
    roll: -.149,
    slant: .074,
    r: 4,
    hue: '#ff9d38',
    edge: '#ffcd8b'
  }, {
    x: 1321.5,
    y: 436.1,
    w: 318,
    h: 165.5,
    roll: -.112,
    slant: .205,
    r: 18,
    hue: '#42bdff',
    edge: '#a1ecff'
  }, {
    x: 834.5,
    y: 788,
    w: 247,
    h: 118,
    roll: -.039,
    slant: .082,
    r: 8,
    hue: '#ff7818',
    edge: '#ffbb6d'
  }];
  const hardLight = ['#ffab4a', '#5ab8ff', '#ff872d'];
  const contour = [];

  function buildContours() {
    for (let i = 0; i < 3; i++) {
      const p = hitRegions[i],
        [a, q] = surface(W, H),
        m = mounts[i];
      q.lineCap = 'round';
      q.lineJoin = 'round';
      q.shadowColor = m.hue;
      for (let [width, blur, col] of [[10, 36, m.hue + '75'], [5, 12, m.hue + 'e0'], [2.65, 4, m.edge], [1.3, 1, '#fffcf0']]) {
        q.shadowBlur = blur;
        q.lineWidth = width;
        q.strokeStyle = col;
        q.stroke(p);
      }
      contour.push(a);
    }
  }

  function outline(i, intensity, travel) {
    const p = hitRegions[i],
      m = mounts[i];
    alpha(intensity, () => {
      c.drawImage(contour[i], 0, 0);
      c.save();
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.lineWidth = 3.4;
      c.strokeStyle = '#fffcec';
      const l = [2640, 2340, 1080][i];
      c.setLineDash([l * .108, l]);
      c.lineDashOffset = -l * 1.12 * travel;
      c.globalAlpha *= sin(travel * PI);
      c.stroke(p);
      c.restore();
    });
  }
  const names = ['Content', 'Apps', 'Neues Programm'];
  const grain = (() => {
    let [a, q] = surface(240, 240),
      r = seed(912);
    let im = q.createImageData(240, 240);
    for (let i = 0; i < im.data.length; i += 4) {
      let v = r() > .5 ? 0 : 255;
      im.data.set([v, v, v, Math.round(r() * 28)], i);
    }
    q.putImageData(im, 0, 0);
    return c.createPattern(a, 'repeat');
  })();
  const spoolTexture = (() => {
    const [a, q] = surface(400, 350),
      r = seed(311);
    q.translate(190, 170);
    q.scale(1, .855);
    q.fillStyle = '#0c0604';
    q.fillRect(-200, -210, 400, 420);
    for (let i = 1; i < 188; i += .92) {
      q.beginPath();
      q.arc(0, 0, i, 0, tau);
      let l = r();
      q.strokeStyle = 'rgb(' + [26 + 36 * l, 12 + 19 * l, 6 + 12 * l].join(',') + ')';
      q.lineWidth = .25 + r() * .65;
      q.stroke();
    }
    let s = q.createLinearGradient(-155, -95, 100, 150);
    s.addColorStop(0, '#0000006e');
    s.addColorStop(.4, '#0000000e');
    s.addColorStop(1, '#00000068');
    q.fillStyle = s;
    q.fillRect(-200, -210, 400, 420);
    return a;
  })();
  const machining = (() => {
    const [a, q] = surface(388, 336),
      r = seed(857);
    q.translate(194, 168);
    q.scale(1, .86);
    for (let j = 0; j < 3900; j++) {
      let v = r() * tau;
      q.beginPath();
      q.arc(0, 0, 35 + r() * 153, v, v + .025 + r() * .39);
      q.strokeStyle = r() < .5 ? '#ffdab51b' : '#0d030120';
      q.lineWidth = .15 + r() * .52;
      q.stroke();
    }
    return a;
  })();
  // Project the spinning reel onto its tilted axle. The light stays fixed above it.

  function reel(angle, lit) {
    const project = (x, y) => {
      let k = 1 / (1 - y * .00036);
      return [243 + (x + .018 * y) * k, 331 + y * .855 * k];
    };
    const holes = [];
    for (let i = 0; i < 4; i++) {
      let th = angle + .245 + i * PI * .5,
        cs = cos(th),
        sn = sin(th);
      const p = new Path2D(),
        ring = [];
      for (let [x, y] of [[-50, -76], [-59, -88], [-65, -114], [-62, -131], [-50, -145], [-27, -153], [0, -155], [27, -153], [50, -145], [62, -131], [65, -114], [59, -88], [50, -76], [34, -61], [17, -55], [0, -54], [-17, -55], [-34, -61]]) {
        ring.push(project(x * cs - y * sn, x * sn + y * cs));
      }
      let n = ring.length;
      for (let j = 0; j < n; j++) {
        let [u, v] = ring[j],
          [a, b] = ring[(j + 1) % n];
        if (j === 0) p.moveTo((u + ring[n - 1][0]) / 2, (v + ring[n - 1][1]) / 2);
        p.quadraticCurveTo(u, v, (u + a) / 2, (v + b) / 2);
      }
      p.closePath();
      holes.push(p);
    }
    const rim = oval(243, 342, 181.6, 155.4),
      hub = oval(245, 331, 41.5, 41);
    const metal = linear(108, 210, 353, 487, '#efaa56', '#9b6540', [.26, '#6f4934'], [.47, '#47322a'], [.67, '#322c2e'], [.88, '#63534b'], '#a6836a');
    const mask = new Path2D(rim);
    mask.addPath(hub);
    c.save();
    c.clip(mask, 'evenodd');
    fill(rim, metal);
    let spec = c.createConicGradient(.1, 244, 332);
    stops(spec, ['#06111b22', '#ffeed719', '#14080525', '#16090240', '#ffd2a411', '#0c060422', '#ffbf5d36', '#ffe4c60c', '#02071118', '#06111b22']);
    fill(rim, spec);
    c.drawImage(machining, 49, 174);
    alpha(.26, () => fill(rim, grain));
    glow(159, 208, 112, 64, '#ffb545', .19 + lit * .23);
    for (const p of holes) {
      fill(p, '#080402');
      stroke(p, linear(191, 210, 240, 480, '#ffcd87', '#daab82', '#635151', '#e1b395'), 2.1);
      withClip(p, () => {
        c.save();
        c.translate(1, 7);
        c.clip(p);
        c.drawImage(spoolTexture, 54, 170);
        c.restore();
        c.shadowColor = '#000';
        c.shadowBlur = 15;
        c.shadowOffsetY = 6;
        stroke(p, '#050302', 4.5);
        c.shadowBlur = 0;
        c.shadowOffsetY = 0;
        stroke(p, linear(244, 211, 240, 463, '#332014', '#180e07', '#c19b78'), 1);
      });
    }
    stroke(hub, '#08030088', 3);
    stroke(oval(243, 342, 179.6, 153.6), '#f8deb328', .7);
    for (let j = 0; j < 3; j++) {
      let a = angle + j * tau / 3;
      let pt = project(cos(a) * 168, sin(a) * 168);
      fill(oval(...pt, 1.35, 1.1), '#170e0cb8');
    }
    c.restore();
  }
  const filmBand = path('M425 369L467 348L483 337L505 329L517 370L488 383L462 398L409 425Z M532 329L573 307L621 285L634 332L592 350L546 375Z');

  function film(angle) {
    withClip(filmBand, () => {
      c.save();
      c.transform(.894, -.447, .269, .94, 411, 377);
      box(-30, -12, 300, 72, linear(0, -5, 0, 50, '#110602', '#2a1107', '#110605', '#080304'));
      for (let i = -1; i < 8; i++) {
        let x = i * 56 - angle * 158 % 56;
        box(x, 5, 54, 37, linear(x, 0, x + 55, 0, '#190c06', '#110706', '#21100b'));
        box(x + 54, 2, .8, 43, '#692e103d');
      }
      for (let i = -2; i < 32; i++) {
        let x = i * 8 - angle * 158 % 8;
        for (let y of [0, 43]) fill(round(x, y, 4.4, 3.8, .7), '#bd661e9c');
      }
      c.restore();
    });
  }

  function playKey(press, shine) {
    const cap = path('M631 489Q628 480 636 479L672 474Q679 473 682 481L699 531Q702 540 695 541L657 546Q650 547 648 540Z');
    const foot = path('M625 492Q622 481 635 478L674 473Q681 472 684 480L702 531L701 552L654 564Z');
    alpha(clamp(press * 6), () => {
      fill(foot, '#160d08');
      stroke(foot, '#070300', 3);
      c.save();
      c.translate(press * 1.8, press * 12);
      fill(cap, linear(633, 481, 693, 543, '#ff9a19', '#eb6610', '#bb3d05'));
      stroke(cap, '#ffb346', 1.45);
      let trig = poly([[652, 499], [659, 522], [678, 506]]);
      fill(trig, '#3a1104');
      stroke(trig, '#ffa341', 1.2);
      c.restore();
    });
    glow(661, 514 + press * 12, 60, 55, '#ff6403', shine * .37);
  }

  function cube(scene, ux, uy, size, ry, rx, explode, lit) {
    let sy = sin(ry),
      cy = cos(ry),
      sx = sin(rx),
      cx = cos(rx),
      rot = ([x, y, z]) => [x * cy + z * sy, y * cx - (-x * sy + z * cy) * sx, y * sx + (-x * sy + z * cy) * cx];
    const persp = ([x, y, z]) => [ux + size * x / (1 + z * .035), uy + size * y / (1 + z * .035)];
    const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
      vs = [];
    for (let a of [-1, 1]) for (let b of [-1, 1]) for (let d of [-1, 1]) {
      let half = .5 - .031 * explode,
        centered = [a, b, d].map(u => u * (.5 + explode * .29));
      for (let j = 0; j < 3; j++) for (let sign of [-1, 1]) {
        let normal = rot(axes[j].map(n => n * sign));
        if (normal[2] >= -.001) continue;
        const square = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
          let p = centered.slice();
          p[j] += sign * half;
          p[(j + 1) % 3] += u * half;
          p[(j + 2) % 3] += v * half;
          return rot(p);
        });
        let L = clamp(-normal[0] * .37 - normal[1] * .83 - normal[2] * .31);
        vs.push({
          square,
          z: square.reduce((s, p) => s + p[2], 0) / 4,
          light: L
        });
      }
    }
    vs.sort((a, b) => b.z - a.z);
    for (let {
      square,
      z,
      light: l
    } of vs) {
      let pts = square.map(persp),
        p = poly(pts),
        shade = clamp(.19 + l * .79 + .06 * lit - z * .045);
      let rgb = lum => 'rgb(' + [8 + 90 * lum, 46 + 145 * lum, 85 + 168 * lum].map(v => Math.round(v)).join(',') + ')';
      let top = mix(uy - size, Math.min(...pts.map(p => p[1])), explode),
        bot = mix(uy + size, Math.max(...pts.map(p => p[1])), explode);
      fill(p, linear(0, top, 0, bot, rgb(shade + .09), rgb(shade - .095)));
      stroke(p, 'rgba(177,235,255,' + (.055 + .35 * explode) + ')', .85);
      if (explode < .93) alpha(.65 * (1 - explode), () => {
        for (let i = 0; i < 4; i++) {
          let v = square[i],
            w = square[(i + 1) % 4],
            e1 = pts[i],
            e2 = pts[(i + 1) % 4];
          if (Math.hypot(...v) > 1.38 && Math.hypot(...w) > 1.38) {
            let a = new Path2D();
            a.moveTo(...e1);
            a.lineTo(...e2);
            stroke(a, '#c7f5ff', 1.12);
          }
        }
      });
    }
  }

  // The art on each panel is rendered at camera resolution, even in the closest shot.

  function title(str, x, y, size, color, dir = 'left') {
    c.save();
    c.shadowColor = '#03040a88';
    c.shadowBlur = 15;
    c.shadowOffsetY = 3;
    words(str, x, y, size, color, 400, '"Archivo Black"', -size * .03, dir);
    c.restore();
  }
  const ranges = [];

  function mountainLayers() {
    const random = seed(571);
    for (let i = 0; i < 7; i++) {
      const p = new Path2D(),
        shape = [],
        height = [545, 588, 583, 672, 744, 788, 878][i];
      const anchors = [[30, -10, -20, -99, 35, -52, -180, -111, -160, -209, -64, -99, -126, -175, -60, 40], [-75, -162, -101, -45, -66, -128, -75, -80, -170, -116, -99, -206, -133, -25, 0, -36], [50, 10, 10, -60, -46, 45, 33, -65, -105, -241, -310, -124, -200, -108, -30, 10], [-175, -190, -124, -118, -46, -26, -72, 5, -58, -58, -125, -218, -143, -182, -190, -12], [-170, -180, -132, -55, -68, 12, 25, -25, -90, -50, -123, -178, -226, -177, -155, -127], [-215, -142, -143, -106, -28, -20, -15, 47, 5, -40, -77, -141, -106, -183, -155, -168], [-185, -201, -155, -135, -80, -65, 0, 9, 47, 25, -15, -112, -153, -202, -251, -196]][i];
      function edge(a, b, u, v, level) {
        if (level > 0) {
          let m = (a + b) * .5,
            k = (u + v) * .5 + (random() - .5) * (b - a) * (.47 - i * .034);
          edge(a, m, u, k, level - 1);
          edge(m, b, k, v, level - 1);
        } else shape.push([a, u]);
      }
      for (let j = 0; j < anchors.length - 1; j++) edge(-380 + j * 175, -380 + (j + 1) * 175, height + anchors[j], height + anchors[j + 1], 6);
      p.moveTo(-380, 1300);
      for (let [x, y] of shape) {
        p.lineTo(x, y);
        if (i >= 4 && random() > .56) {
          let h = (i === 4 ? 8 : i === 5 ? 18 : 48) * (.13 + .89 * random()),
            w = h * .141;
          p.lineTo(x - w, y + 1);
          for (let j = 0; j < 4; j++) {
            p.lineTo(x - w * (.32 - j * .08), y - h * (.3 + j * .17));
            p.lineTo(x - w * (.72 - j * .17), y - h * (.22 + j * .17));
          }
          p.lineTo(x, y - h);
          for (let j = 3; j >= 0; j--) {
            p.lineTo(x + w * (.72 - j * .17), y - h * (.22 + j * .17));
            p.lineTo(x + w * (.32 - j * .08), y - h * (.3 + j * .17));
          }
          p.lineTo(x + w, y + 1);
        }
      }
      p.lineTo(2320, 1300);
      p.closePath();
      ranges.push(p);
    }
  }

  function landscape(t, travel, focus, freeze) {
    const f = travel,
      drift = freeze ? 0 : Math.min(1, t / 7),
      sx = 1155 + 110 * f,
      sy = 249 - 45 * f;
    box(-120, -120, 1940, 1210, linear(0, -12, 0, 867, '#a34422', '#f58639', '#ffbb5c', '#ffe59a', '#f99f47', '#b75b21'));
    glow(sx, sy, 640, 485, '#ffb216', .75);
    glow(sx, sy, 331, 323, '#ffdc6b', .62);
    fill(oval(sx, sy, 116 - 21 * f), '#fff7c0');
    const r = seed(817);
    for (let i = 0; i < 21; i++) {
      let y = 125 + r() * 356,
        h = r() * 16,
        w = r() * 360 + 85,
        x = r() * 2290 - 335 - 46 * f - 43 * drift;
      fill(poly([[x, y], [x + w * .64, y - h * .41], [x + w * .81, y - h], [x + w, y], [x + w * .52, y + h * .06]]), '#fff0b82c');
    }
    let colors = [['#d5662a', '#ffcb67'], ['#b65825', '#ffa94b'], ['#9b3b19', '#ff963c'], ['#74301a', '#e2772f'], ['#512118', '#a1441a'], ['#2c1511', '#612310'], ['#140f0f', '#211411']];
    for (let j = 0; j < 7; j++) {
      c.save();
      c.translate(-f * (j * 22 + 14) - drift * (j * j * 1.27), f * (j * 9 - 19));
      const [col1, col2] = colors[j];
      fill(ranges[j], linear(0, 320 + j * 46, 0, 660 + j * 52, col1, col2));
      if (j === 2) glow(sx + 74, sy + 40, 401, 317, '#ff8e25', .55);
      c.restore();
    }
    for (let i = 0; i < 5; i++) {
      let x = 558 + i * 73 + 135 * f + drift * 189,
        y = 246 - i * 12 + i % 3 * 26 - 15 * f;
      let wing = 12 * sin(5 * t - i * .91),
        sz = 1.1 - .09 * i;
      c.save();
      c.translate(x, y);
      c.scale(sz, sz);
      let g = new Path2D();
      g.moveTo(-28, wing);
      g.quadraticCurveTo(-9, -7, 0, 6);
      g.quadraticCurveTo(9, -7, 28, wing + 1);
      g.quadraticCurveTo(9, -3, 0, 11);
      g.quadraticCurveTo(-8, -3, -28, wing);
      fill(g, '#441d12');
      c.restore();
    }
    box(-100, 187, 1900, 909, linear(0, 237, 0, 955, '#17050000', '#18060145', '#110809ce'));
    let size = mix(272, 164, f),
      x = mix(121, 117, f),
      y = mix(632, 705, f);
    title('Content', x, y, size, '#fff6dc');
    alpha(f, () => {
      let cursor = 113 + Math.min(1430, t * 203);
      box(116, 844, 1440, 2, '#ffd89957');
      box(116, 843, cursor - 113, 4, '#ffbe61');
      fill(oval(cursor, 845, 6), '#fff2bd');
      for (let j = 0; j <= 60; j++) box(116 + 24 * j, 866, 1.5, j % 5 ? 6 : 14, '#ffd78b96');
    });
    alpha(focus * (1 - f), () => {
      fill(poly([[1390, 523], [1390, 715], [1543, 619]]), '#fff4d9');
    });
  }

  function grid(t, f, orange) {
    let col = orange ? '#fa8426' : '#68c4ff',
      a = orange ? 412 : 490;
    let x0 = orange ? 1220 : 484;
    for (let j = -22; j <= 22; j++) {
      let x = x0 + j * 122;
      stroke(poly([[x0 + (x - x0) * .43, a - 170], [x0 + (x - x0) * 1.78, 1150]]), col + (j % 4 ? '22' : '42'), j % 4 ? 1.5 : 2.6);
    }
    for (let j = 0; j < 13; j++) {
      let n = j + t * .44 % 1,
        y = a - 170 + 19 * n + n * n * 3.48;
      box(-120, y, W + 240, 1.6, col + '32');
    }
  }

  function blueScreen(t, f, h, still) {
    const explode = still ? 0 : clamp(.17 * h + .9 * pulse(t, .05, .69, 1.02, 1.98) + .24 * f);
    const x = 430 + f * 32,
      y = 466 - (still ? 0 : sin(t * 2.7) * 11) - f * 32;
    box(-260, -160, 2310, 1300, radial(552, 710, 1180, '#136393', '#07365e', '#03152b', '#020917'));
    alpha(.76, () => grid(t, f, false));
    box(-125, 0, 1950, 680, linear(0, 75, 0, 617, '#031022f8', '#031329e6', '#04163300'));
    glow(x, y, 550, 544, '#087dfc', .48);
    fill(oval(x, 752, 387, 82), radial(x, 752, 360, '#020a1bec', '#00111d00'));
    alpha(f, () => {
      for (let j = 0; j < 3; j++) {
        const r = 295 + j * 61;
        c.setLineDash(j === 1 ? [4, 8] : []);
        stroke(oval(x, 768, r, r * .244), '#6dd8ff7c', 2);
      }
      c.setLineDash([]);
      for (let i = 0; i < 35; i++) {
        let a = t * .3 + i * tau / 35;
        fill(oval(x + 350 * cos(a), 768 + 86 * sin(a), i % 4 ? 2 : 4), '#9de2ffbd');
      }
    });
    glow(x, 750, 227, 49, '#11aaff', .49 * explode);
    const roll = .75 + (still ? 0 : .11 * sin(t * 1.3) + 1.58 * smooth(t, .11, 1.6) + .14 * t);
    cube(c, x, y, 185 - 34 * explode + f * 8, roll, .388 + (still ? 0 : .051 * sin(t * 2) + .32 * explode), explode, 1);
    title('Apps', mix(877, 992, f), mix(475, 484, f), mix(276, 199, f), '#e7f8ff');
    alpha(f, () => {
      box(1004, 658, 486, 3, '#5089a890');
      box(1004, 658, 138, 3, '#9bdeff');
      for (let j = 0; j < 3; j++) fill(oval(1009 + j * 28, 302, 5), '#84ceff');
    });
    if (t > 0 && !still) alpha(pulse(t, .2, .4, .82, 1.14), () => {
      let y = 930 - 935 * smooth(t, .16, 1.2);
      box(-60, y - 85, 1838, 88, linear(0, y - 85, 0, y + 3, '#167aff00', '#259fff55'));
      box(-60, y, 1820, 3, '#b1ebffd8');
    });
  }
  const cross = path('M-50 -174 Q-47 -187 -33 -187 L33 -187 Q50 -187 50 -170 L50 -52 L170 -52 Q187 -52 187 -36 L187 35 Q187 52 170 52 L50 52 L50 170 Q50 187 33 187 L-33 187 Q-50 187 -50 170 L-50 52 L-170 52 Q-187 52 -187 35 L-187 -35 Q-187 -52 -170 -52 L-50 -52 Z');
  const scenes = [landscape, blueScreen];

  // The glass has its own local frame and recess. The camera squares up as it approaches.

  function panel(i, s, cam) {
    const m = mounts[i],
      {
        hot,
        t,
        still
      } = s,
      f = cam.f,
      level = smooth(f, .18, .95),
      a = 1 - level;
    const w = m.w,
      h = m.h,
      r = m.r,
      lift = m.slant * a;
    c.save();
    c.translate(m.x, m.y);
    c.rotate(m.roll);
    c.transform(1, 0, lift, 1, 0, 0);
    const edge = round(-w / 2, -h / 2, w, h, r);
    const shadow = round(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, r + 2);
    fill(shadow, '#060507');
    stroke(shadow, i === 1 ? '#8197a138' : '#f7b57851', 1);
    c.save();
    c.clip(edge);
    fill(edge, '#06070a');
    let aw = m.w,
      ah = m.h;
    const initial = Math.max(aw / W, ah / H),
      end = 1 / (Math.max(W / aw, H / ah) * 1.12);
    let zoom = initial * pow(end / initial, f);
    c.scale(zoom, zoom);
    c.translate(-W * .5, -H * .5);
    const dt = still ? 0 : (i === 1 ? 0 : s.idle * .14) + t;
    scenes[i](dt, f, hot, still);
    alpha((1 - f) * .52 + .22, () => box(-100, -100, 1970, 1240, grain));
    if (f < .99) {
      alpha(a, () => {
        let inc = i === 0 ? 16 : 12;
        for (let j = 1; j < 965; j += inc) box(-20, j, 1720, 2.1, i === 0 ? '#57240040' : '#80dfff21');
        box(-75, -30, 1820, 1020, linear(0, -32, 0, 976, '#0000006e', '#00000000', [.42, '#00000000'], [.93, '#00000000'], '#0000004b'));
        let x = -415 + 2600 * smooth(f, .1, .79);
        box(-85, -20, 1840, 1100, linear(x - 201, 0, x + 252, 185, '#fff0d000', '#fff8e525', '#fffce600'));
      });
    }
    c.restore();
    const rim = linear(-w * .5, -h * .5, w * .5, h * .5, '#fff0c994', '#25151540', '#00000070', i === 1 ? '#71ccffc4' : '#ffc3789c');
    stroke(edge, rim, 1.05);
    if (i === 1) {
      for (let px of [-88, 121]) {
        let y = h * .5 - 5 + 7 * level;
        fill(round(px - 20, y, 44, 16, 3), '#191e22');
        fill(round(px - 21, y, 43, 12, 2), linear(px - 20, y, px + 17, y + 14, '#dbc7b2', '#887c75', '#506072', '#a1b3c2'));
        stroke(round(px - 21, y, 43, 12, 2), '#a6bdc499', 1.25);
      }
    }
    c.restore();
    if (f < .82) glow(m.x, m.y, w * .89, h * 1.1, m.hue, (.057 + .066 * hot + .105 * sin(f * PI)) * (1 - smooth(f, .35, .82)));
  }
  // A sealed momentary key. All metalwork stays fixed to the plate. The stem
  // travels perpendicular to the plate, shortening the visible skirt and shadow.

  function switchBay(s, cam) {
    const d = s.depth,
      lit = clamp(.12 + .25 * s.hot + .72 * d + .72 * cam.f);
    const height = 13 - d * 10.4,
      ux = -.145 * height,
      uy = -height;
    c.save();
    c.translate(835, 795);
    c.rotate(-.048);
    c.transform(1, 0, .115, 1, 0, 0);
    const rect = (w, h, r) => round(-w / 2, -h / 2, w, h, r);
    const bezel = rect(207, 115, 21),
      socket = rect(181, 94, 15),
      key = rect(168, 82, 12);
    const metal = linear(-89, -35, 96, 44, '#e6b684', '#564338', '#241f1f', '#3d3635', '#847668', '#302c2e', '#74818c');
    c.shadowBlur = 6 * cam.z;
    c.shadowOffsetY = 4 * cam.z;
    c.shadowColor = '#080401cf';
    fill(bezel, '#181413');
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.shadowColor = 'transparent';
    stroke(bezel, '#090705', 3);
    stroke(rect(205, 113, 20), metal, 2.1);
    fill(rect(201, 109, 18), linear(0, -54, 0, 53, '#564237', '#352a23', '#241f1e', '#19181b'));
    alpha(.6, () => fill(bezel, grain));
    stroke(rect(187, 99, 16), linear(0, -44, 0, 50, '#0e0907', '#130c09', '#957964'), 2.3);
    fill(socket, '#080504');
    // Contact shadow cast by the upper-left lamp. The lip hides the plunger at bottom-out.
    c.save();
    c.translate(ux + height * .31, uy + .59 * height);
    c.shadowColor = '#000d';
    c.shadowBlur = (height * .55 + 1) * cam.z;
    c.shadowOffsetY = height * .5 * cam.z;
    fill(key, '#050302');
    c.restore();
    const skirt = linear(-84, 0, 84, 0, '#1c0903', [.04, '#973807'], [.075, '#642307'], [.24, '#782206'], [.88, '#461302'], [.959, '#752204'], '#26100a');
    for (let z = 0; z < height; z += .65) {
      c.save();
      c.translate(-z * .145, -z);
      fill(key, skirt);
      c.restore();
    }
    c.save();
    c.translate(ux, uy);
    fill(key, linear(0, -40, 0, 42, '#ffb74b', '#d85c10', '#ad3301', '#652005'));
    stroke(key, linear(-77, -41, -34, 40, '#ffdf84', '#ff9136', '#ff730f', '#762903'), 1.3);
    const shoulder = rect(164, 78, 10);
    fill(shoulder, linear(-74, -41, 67, 61, '#ff9b27', '#c9530b', '#ac3701', '#782005'));
    stroke(shoulder, linear(0, -38, 0, 39, '#ffd680', '#ef8b27', '#f4831d'), 1.2);
    const top = rect(155, 69, 7);
    fill(top, linear(-56, -39, 64, 39, '#e5781f', '#d45a0c', '#c54405', '#a93503'));
    stroke(top, linear(0, -34, 0, 34, '#ca4a04', '#e77611', '#ff9b31'), 1.4);
    withClip(top, () => {
      glow(0, 0, 108, 58, '#ff960e', lit * .91);
      fill(top, linear(-71, -25, 55, 33, '#ffeca235', '#ffdb890a', '#3711011f'));
      alpha(.8, () => fill(top, grain));
      // Moulded legend, with the catching edge on the side opposite the light.
      for (const [dy, col] of [[1.1, '#ffbe5eaa'], [0, '#3b1608'], [-.65, '#20120a']]) {
        c.save();
        c.translate(-48, dy);
        c.scale(.078, .078);
        fill(cross, col);
        c.restore();
        words('NEU', 18, 2 + dy, 30, col, 400, '"Archivo Black"', 1.15);
      }
      alpha(.22 + clamp(d) * .55, () => fill(top, linear(0, -35, 0, -13, '#5920039a', '#49170000')));
    });
    c.restore();
    alpha(.35 + lit * .6, () => {
      c.shadowBlur = 5 * cam.z;
      c.shadowColor = '#ff7807';
      fill(round(-18, 50, 36, 2, 1), '#ffb547');
    });
    c.restore();
    glow(834, 790, 169, 96, '#ff730f', lit * .135);
  }

  function home(i, s, cam) {
    let {
        hot,
        depth,
        t,
        still
      } = s,
      run = cam.focus;
    if (i === 0) {
      if (cam.f < .58) {
        let angle = still ? 0 : .154 * hot + s.idle * .031 + tau * 1.56 * smooth(t, .005, 1.28);
        alpha(hot, () => {
          reel(angle, run);
          film(angle);
        });
        playKey(depth, hot * .7 + run * .3);
        glow(412, 214, 78, 66, '#ff9b14', .18 + hot * .4 + run * .32);
        glow(415, 214, 25, 19, '#fff48a', .26 + hot * .32 + run * .33);
      }
      panel(0, s, cam);
    } else if (i === 1) {
      panel(1, s, cam);
      for (let n = 0; n < 3; n++) {
        let d = n * .129,
          light = pulse(t, d, .1 + d, .28 + d, .59 + d);
        let x = [1267, 1391, 1517][n],
          y = [646, 634, 617][n];
        glow(x, y, 57, 51, '#1894ff', light * .62 + .144 * hot + .083 + depth * .32);
        glow(x - 7, y - 10, 23, 17, '#bfeaff', light * .67 + depth * .35);
      }
    } else switchBay(s, cam);
  }

  function lens(i, travel, focus) {
    // Optical travel is logarithmic so the second half does not race through the glass.
    let m = mounts[i],
      f = travel,
      z = i === 2 ? 1 + .64 * f : pow(Math.max(W / m.w, H / m.h) * 1.12, f);
    const settling = 1 - 1 / pow(1 + (z - 1) * (i === 2 ? .107 : .34), 3.18);
    const center = i === 2 ? f * .248 : mix(settling, 1, smooth(f, .46, .98));
    const ex = mix(m.x, W / 2, center),
      ey = mix(m.y, H / 2, center);
    const roll = i === 2 ? 0 : -m.roll * smooth(f, .06, .93);
    return {
      i,
      f,
      z,
      focus,
      ex,
      ey,
      roll
    };
  }

  function paint(cam, point) {
    let {
        i,
        f,
        z,
        ex,
        ey,
        roll,
        focus
      } = cam,
      m = mounts[i];
    c.resetTransform();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'medium';
    box(0, 0, W, H, '#030507');
    c.save();
    c.translate(ex, ey);
    c.rotate(roll);
    c.scale(z, z);
    c.translate(-m.x, -m.y);
    if (f < .994 || i === 2) {
      c.drawImage(img, 0, 0, W, H);
      let ambience = focus * .58 + .04;
      if (ambience > .05) {
        c.save();
        let mask = new Path2D();
        mask.rect(-5, -5, W + 10, H + 10);
        mask.addPath(hitRegions[i]);
        c.clip(mask, 'evenodd');
        box(0, 0, W, H, 'rgba(2,5,11,' + ambience + ')');
        c.restore();
      }
      for (let k = 0; k < 3; k++) {
        if (f > .67 && i !== k && i !== 2) continue;
        withClip(hitRegions[k], () => {
          let v = state[k].hot;
          c.globalCompositeOperation = 'screen';
          c.globalAlpha = .13 + .12 * v;
          c.drawImage(img, 0, 0, W, H);
          c.globalCompositeOperation = 'source-over';
          c.globalAlpha = 1;
          if (k === 1) glow(1440, 453, 520, 528, '#349fee', .102 + v * .056);
          if (k === 0) glow(313, 313, 509, 503, '#ffad5c', .06 + v * .075);
          if (point && v > .01 && f < .04) glow(point[0] - 22, point[1] - 29, 194, 163, hardLight[k], v * .126);
        });
        let dim = k !== i ? .81 * focus : 0;
        home(k, state[k], k === i ? cam : {
          f: 0,
          z,
          focus: 0
        });
        if (dim) alpha(dim, () => {
          c.fillStyle = '#02060d9c';
          c.fill(hitRegions[k], 'evenodd');
        });
        if (f < .22) outline(k, state[k].hot * (1 - smooth(f, 0, .16)), smooth(state[k].idle, 0, .61));
      }
    } else panel(i, state[i], cam);
    c.restore();
    if (f > 0 && f < 1) {
      let strength = sin(f * PI);
      alpha(.67 * strength, () => box(0, 0, W, H, radial(ex, ey, 1098, '#02030500', '#05050600', '#03040658', '#020408ee')));
      let gleam = i === 2 ? 0 : pulse(f, .49, .79, .8, .99);
      glow(ex, ey - 156, 982, 49, i === 1 ? '#9bddff' : '#ffaf62', .17 * gleam);
      glow(ex, ey - 141, 657, 382, i === 1 ? '#47bcff' : '#ff9c34', .124 * gleam);
    }
  }
  let context, warmup;

  // The first Core Audio connection can block the renderer for over 100 ms.
  // Prepare it between interactions and keep it silent until a real press.
  function prepareSound() {
    if (signal.aborted || context || held >= 0 || active >= 0 || sound.getAttribute('aria-pressed') !== 'true') return;
    try {
      context = new AudioContext();
      context.suspend().catch(() => {});
    } catch { /* fx can try again on the first gesture */ }
  }

  function mechanism(ctx, key, time) {
    const out = ctx.createGain(),
      sr = ctx.sampleRate,
      r = seed(228);
    out.gain.value = .41;
    out.connect(ctx.destination);
    function noise(delay, dur, volume, type, freq, q, attack = .001, tail = .1) {
      const size = Math.ceil(dur * sr),
        buffer = ctx.createBuffer(1, size, sr),
        data = buffer.getChannelData(0);
      for (let j = 0; j < size; j++) data[j] = r() * 2 - 1;
      let src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        amp = ctx.createGain();
      src.buffer = buffer;
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      let t = time + delay;
      amp.gain.setValueAtTime(.0001, t);
      amp.gain.linearRampToValueAtTime(volume, t + attack);
      amp.gain.exponentialRampToValueAtTime(Math.max(.0001, volume * tail), t + dur * .91);
      amp.gain.linearRampToValueAtTime(0, t + dur);
      src.connect(filter);
      filter.connect(amp);
      amp.connect(out);
      src.start(t);
    }
    function knock(t, v) {
      noise(t, .084, v, 'lowpass', 750, 1.8, .001, .005);
      noise(t + .003, .038, v * .45, 'bandpass', 3800, 1.2, .001, .005);
      noise(t + .011, .12, v * .75, 'bandpass', 287, 5, .001, .001);
    }
    if (key === 3) {
      knock(.038, .7);
      knock(.059, .19);
      return;
    }
    if (key === 2) {
      knock(.024, .37);
      noise(.004, .042, .28, 'bandpass', 1970, 2.2);
      return;
    }
    knock(0, .82);
    knock(.084, .28);
    const offset = .08;
    noise(.23 + offset, 1.08, .41, 'lowpass', 288, 1.56, .54, .008);
    noise(.34 + offset, .92, .162, 'bandpass', 1190, 1.16, .41, .007);
    if (key === 0) {
      noise(.084, 1.68, .37, 'bandpass', 492, 2.8, .24, .14);
      noise(.12, 1.3, .09, 'highpass', 5100, .3, .16, .03);
      for (let j = 0; j < 25; j++) noise(.085 + .045 * j + .0007 * j * j, .042, (1 - j / 31) * .29, 'bandpass', 1100 + r() * 580, 1.35, .001, .009);
      knock(1.46, .42);
    } else if (key === 1) {
      noise(.048, 1.09, .21, 'bandpass', 1900, 2.6, .38, .01);
      noise(.19, .59, .22, 'bandpass', 534, 2.4, .15, .004);
      for (let j = 0; j < 3; j++) {
        knock(.12 + j * .132, .22);
        knock(.911 + j * .046, .27);
      }
    }
  }

  function fx(key) {
    if (sound.getAttribute('aria-pressed') !== 'true') return;
    try {
      context ??= new AudioContext();
      context.resume().catch(() => {});
      mechanism(context, key, context.currentTime + .006);
    } catch {}
  }
  const keys = [...host.querySelectorAll('[data-work]')],
    state = keys.map(() => ({
      hot: 0,
      t: 0,
      idle: 0,
      depth: 0,
      still: false,
      downAt: -9,
      upAt: -9
    }));
  let hover = -1,
    guide = -1,
    keyboard = -1,
    active = -1,
    held = -1,
    raf = 0,
    last = 0,
    point = null,
    ready = false,
    origin = 0,
    returnAt = -1,
    from = 0,
    pointerID = null,
    launched = false;
  const now = () => performance.now() * .001;
  const lengthOf = i => i === 2 ? .49 : 1.24;

  function schedule() {
    if (!raf && ready && !signal.aborted) raf = requestAnimationFrame(step);
  }

  function strokeAt(s, time) {
    if (time < s.downAt || s.downAt < 0) return 0;
    const push = time - s.downAt,
      release = time - s.upAt;
    if (reduced.matches) return release < 0 ? 1 : 0;
    // Hard stop at the socket, then a short damped spring return on release.
    if (release < 0) return 1 - pow(1 - clamp(push / .066), 2);
    if (release > .24) return 0;
    return exp(-release * 29) * (cos(36 * release) + .806 * sin(36 * release)) * (1 - smooth(release, .17, .24));
  }

  function step() {
    raf = 0;
    const time = now(),
      dt = Math.min(.05, Math.max(0, time - last));
    last = time;
    let again = false,
      still = reduced.matches;
    let t = active >= 0 ? Math.max(0, time - origin) : 0;
    if (returnAt >= 0) {
      const duration = clamp(from * .54, .16, .68),
        s = clamp((time - returnAt) / duration);
      t = still ? 0 : from * (1 - s);
      if (s >= 1 || still) {
        active = -1;
        returnAt = -1;
        held = -1;
        launched = false;
        t = 0;
        host.removeAttribute('data-entering');
      }
    }
    const hotIndex = active >= 0 ? active : held >= 0 ? held : keyboard >= 0 ? keyboard : hover >= 0 ? hover : guide;
    const index = hotIndex >= 0 ? hotIndex : state.reduce((a, s, j) => s.hot > state[a].hot ? j : a, 0);
    const f = active >= 0 && !still ? smooth(t, index === 2 ? .093 : .08, lengthOf(index)) : 0;
    for (let j = 0; j < 3; j++) {
      let s = state[j],
        look = hotIndex === j;
      s.still = still;
      s.t = active === j && !still ? t : 0;
      s.depth = strokeAt(s, time);
      s.hot = still ? +look : mix(s.hot, +look, 1 - exp(-dt * (look ? 21 : 15)));
      if (abs(s.hot - +look) < .003) s.hot = +look;
      if (!s.hot) {
        s.idle = 0;
      } else if (!still) {
        s.idle = Math.min(3.1, s.idle + dt);
      }
      if (s.hot !== +look || s.hot && !still && s.idle < 3.1 || s.downAt >= 0 && (time < s.upAt + .25 && time >= s.upAt || time < s.downAt + .1)) again = true;
    }
    let focus = (.51 + .46 * smooth(t, .01, .305)) * state[index].hot;
    paint(lens(index, f, focus), point);
    if (active >= 0 && returnAt < 0 && !launched && (still || f === 1)) {
      launched = true;
      if (!S.sheet && S.world.kind === 'home') open(index);
      if (!signal.aborted && (index === 2 || S.sheet)) reverse(time);
      return;
    }
    if (again || active >= 0 && !launched || returnAt >= 0) schedule();
  }

  function target(e) {
    const r = cv.getBoundingClientRect();
    point = [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
    return hitRegions.findIndex(p => c.isPointInPath(p, ...point, 'evenodd'));
  }

  function over(k) {
    hover = k;
    cv.style.cursor = k === -1 ? 'default' : 'pointer';
    schedule();
  }

  function begin(k, time) {
    if (!ready || k < 0 || held !== -1 || active !== -1 || S.sheet) return;
    held = k;
    let s = state[k];
    s.downAt = time;
    s.upAt = Infinity;
    if (k === 2) fx(3);
    schedule();
  }

  function finish(allow, time) {
    if (held < 0) return;
    const i = held,
      s = state[i];
    held = -1;
    s.upAt = Math.max(s.downAt + .085, time);
    if (allow && !S.sheet) {
      active = i;
      origin = time;
      returnAt = -1;
      hover = -1;
      keyboard = -1;
      host.dataset.entering = names[i];
      fx(i);
    }
    schedule();
  }

  function reverse(time) {
    if (active < 0 || returnAt >= 0) return;
    from = clamp(time - origin, 0, lengthOf(active));
    returnAt = time;
    point = null;
    over(-1);
  }

  function cancel() {
    if (pointerID !== null && cv.hasPointerCapture(pointerID)) cv.releasePointerCapture(pointerID);
    pointerID = null;
    if (held !== -1) finish(false, now());
    point = null;
    over(-1);
  }
  on(cv, 'pointermove', e => {
    if (active !== -1 || e.pointerType === 'touch' || !e.isPrimary) return;
    keyboard = -1;
    over(target(e));
  });
  on(cv, 'pointerleave', () => {
    point = null;
    if (pointerID === null) over(-1);
  });
  on(cv, 'pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || pointerID !== null || active !== -1 || !ready || S.sheet) return;
    const i = target(e);
    if (i < 0) {
      over(-1);
      return;
    }
    pointerID = e.pointerId;
    cv.setPointerCapture(pointerID);
    keyboard = -1;
    over(i);
    begin(i, now());
  });
  on(cv, 'pointerup', e => {
    if (e.pointerId !== pointerID) return;
    let i = target(e),
      ok = i === held;
    pointerID = null;
    finish(ok, now());
    if (!ok) over(e.pointerType === 'touch' ? -1 : i);
  });
  on(cv, 'pointercancel', cancel);
  on(cv, 'lostpointercapture', e => {
    if (pointerID === e.pointerId) cancel();
  });
  on(window, 'blur', cancel);
  keys.forEach((b, j) => {
    on(b, 'focus', () => {
      point = null;
      keyboard = j;
      hover = -1;
      schedule();
    });
    on(b, 'blur', () => {
      keyboard = -1;
      if (held === j && pointerID === null) finish(false, now());
      schedule();
    });
    on(b, 'keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) begin(j, now());
      }
    });
    on(b, 'keyup', e => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (held === j) finish(true, now());
      }
    });
    on(b, 'click', () => {
      if (active < 0) {
        begin(j, now());
        finish(true, now());
      }
    });
  });
  on(window, 'keydown', e => {
    if (e.key === 'Escape' && (active !== -1 || held !== -1) && !S.sheet) {
      cancel();
      reverse(now());
    }
  });
  on(host, 'stationlight', e => { guide = e.detail; schedule(); });
  on(reduced, 'change', schedule);
  img.src = 'img/station.webp';
  Promise.all([document.fonts.load('400 38px "Archivo Black"').catch(() => {}), img.decode()]).then(() => {
    if (signal.aborted) return;
    mountainLayers();
    buildContours();
    ready = true;
    last = now();
    step();
    host.dataset.ready = 'true';
    warmup = requestIdleCallback(prepareSound);
  }).catch(() => {
    if (!signal.aborted) fallback();
  });
  return () => {
    life.abort();
    if (warmup != null) cancelIdleCallback(warmup);
    cancelAnimationFrame(raf);
    context?.close().catch(() => {});
  };
}
