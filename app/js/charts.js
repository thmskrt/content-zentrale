// Charts, drawn as SVG at their real size so text never scales. Every chart can be read as a table too.

function useWidth() {
  const ref = useRef(), [w, setW] = useState(0);
  useLayoutEffect(() => {
    const e = ref.current; setW(e.clientWidth);
    const o = new ResizeObserver(() => setW(e.clientWidth)); o.observe(e); return () => o.disconnect();
  }, []);
  return [ref, w];
}
// Three round grid steps that cover max
function scale(max, n = 3) {
  if (!(max > 0)) return [1];
  const raw = max / n, e = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find(s => s * e >= raw) * e;
  const out = []; for (let k = 1; k * step < max + step * .999; k++) out.push(k * step); return out;
}
const pathOf = pts => pts.map((p, k) => `${k ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
// A smooth line through every point that never rises above or drops below its neighbours (monotone cubic)
function curveOf(p) {
  if (p.length < 3) return pathOf(p);
  const n = p.length, d = [], m = []; for (let k = 0; k < n - 1; k++) d.push((p[k + 1][1] - p[k][1]) / (p[k + 1][0] - p[k][0]));
  for (let k = 0; k < n; k++) m.push(!k ? d[0] : k === n - 1 ? d[n - 2] : d[k - 1] * d[k] <= 0 ? 0 : 2 * d[k - 1] * d[k] / (d[k - 1] + d[k]));
  return p.map((q, k) => { if (!k) return `M${q[0].toFixed(1)} ${q[1].toFixed(1)}`; const a = p[k - 1], h = (q[0] - a[0]) / 3; return `C${(a[0] + h).toFixed(1)} ${(a[1] + m[k - 1] * h).toFixed(1)} ${(q[0] - h).toFixed(1)} ${(q[1] - m[k] * h).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }).join('');
}

function Tip({ x, w, children }) { return html`<div class="tip" style=${x > w / 2 ? `right:${w - x + 14}px` : `left:${x + 14}px`}>${children}</div>`; }

// head: the figures or the title that belong to it. They stay when the picture turns into a table
function ChartFrame({ title, head, side, note, table, children }) {
  const [asTable, setT] = useState(false), flip = table.rows.length > 1;
  return html`<figure class="chart">
    <figcaption>${title && html`<h2>${title}</h2>`}${head}${(side || flip) && html`<div class="chart-r">${side}${flip && html`<button class="quiet" aria-pressed=${asTable} onClick=${() => setT(!asTable)}>${asTable ? 'Als Grafik' : 'Als Tabelle'}</button>`}</div>`}</figcaption>
    ${asTable ? html`<div class="tbl" tabindex="0"><table><thead><tr>${table.head.map(t => html`<th scope="col">${t}</th>`)}</tr></thead><tbody>${table.rows.map(r => html`<tr>${r.map((t, k) => k ? html`<td>${t}</td>` : html`<th scope="row">${t}</th>`)}</tr>`)}</tbody></table></div>` : children}
    ${note && !asTable && html`<p class="chart-note">${note}</p>`}
  </figure>`;
}

// The figures above a chart. The one the curve shows stands large, the others wait beside it. list: [id, name, figure, small print]
const Facts = ({ label, list, on, onPick }) => html`<div class="facts" role="group" aria-label=${label}>${list.map(([id, name, big, sub]) => html`<button key=${id} class="fact" aria-pressed=${id === on} data-card=${S.phone ? 'fact-' + id : null} onClick=${() => S.phone ? act(() => onPick(id), 'move') : onPick(id)}><span>${name}</span><b style=${`--len:${String(big).length}`}>${big}</b><em>${sub || '\u00a0'}</em></button>`)}</div>`;

let shades = 0; // every chart fades out by its own gradient, one taken away must not leave another without
// One line over time. rows: { d, v, p? }, p is the same day one period earlier.
// goal: { v, at, label } draws the target and a dashed way there.
function LineChart({ rows, fmt, prev, marks = [], goal, label, dots, height = 340 }) {
  const [ref, w] = useWidth(), [k, setK] = useState(null), [shade] = useState(() => 'shade' + ++shades);
  const small = w < 560, H = small ? 260 : height, T = 14, B = marks.length ? 66 : 30;
  const t0 = +rows[0].d, tN = +rows.at(-1).d, tEnd = goal?.at ? Math.max(tN, +goal.at) : tN, span = Math.max(tEnd - t0, DAY);
  const ticks = scale(Math.max(...rows.map(r => Math.max(r.v, r.p || 0)), goal ? goal.v * 1.02 : 0)), top = ticks.at(-1);
  const R = goal?.at ? 4 : 8, X = d => rows.length < 2 ? w / 2 : (+d - t0) / span * (w - R - 2) + 1, Y = v => T + (1 - v / top) * (H - T - B), base = H - B;
  const pts = rows.map(r => [X(r.d), Y(r.v)]), last = pts.at(-1), cur = k != null && rows[k];
  const move = e => { const b = ref.current.getBoundingClientRect(), t = t0 + (e.clientX - b.left) / (w - R) * span; let n = 0; rows.forEach((r, j) => { if (Math.abs(r.d - t) < Math.abs(rows[n].d - t)) n = j; }); setK(n); };
  const keys = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setK(n => Math.min(rows.length - 1, Math.max(0, (n ?? rows.length - 1) + d))); } if (e.key === 'Escape') setK(null); };
  const days = Math.round(span / DAY), every = Math.max(1, Math.ceil(days / (small ? 3 : 6))), dates = []; for (let d = 0; d <= (rows.length > 1 ? days : 0); d += every) dates.push(addDays(rows[0].d, d));
  const mw = small ? 30 : 48, mh = mw * 9 / 16;
  const peak = prev && rows.reduce((a, r, j) => (r.p || 0) > (rows[a].p || 0) ? j : a, 0);
  const here = cur && marks.filter(m => +midnight(m.d) === +midnight(cur.d)), at = cur ? pts[k] : last;
  return html`<div class="plot" ref=${ref} style=${`height:${H}px`}>${w > 0 && html`
    <svg width=${w} height=${H} role="img" aria-label=${label} tabindex="0" onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setK(null)} onKeyDown=${keys} onBlur=${() => setK(null)}>
      ${ticks.map(v => html`<line class="grid" x1="0" x2=${w} y1=${Y(v)} y2=${Y(v)} />`)}<line class="base" x1="0" x2=${w} y1=${base} y2=${base} />
      ${rows.length > 1 && html`<linearGradient id=${shade} class="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".28" /><stop offset="1" stop-color="currentColor" stop-opacity="0" /></linearGradient><path class="area" style=${`fill:url(#${shade})`} d=${curveOf(pts) + `L${last[0]} ${base}L${pts[0][0]} ${base}Z`} />`}
      ${marks.map(m => { const n = rows.findIndex(r => +midnight(r.d) === +midnight(m.d)); return n >= 0 && html`<line class="stem" x1=${pts[n][0]} x2=${pts[n][0]} y1=${pts[n][1]} y2=${base} />`; })}
      ${prev && html`<path class="line prev" d=${curveOf(rows.map(r => [X(r.d), Y(r.p || 0)]))} />`}
      ${goal && html`<line class="goal" x1="0" x2=${w} y1=${Y(goal.v)} y2=${Y(goal.v)} />${goal.at && html`<path class="line way" d=${`M${last[0]} ${last[1]}L${X(goal.at)} ${Y(goal.v)}`} /><circle class="dot ring" cx=${X(goal.at)} cy=${Y(goal.v)} r="5" />`}`}
      ${rows.length > 1 && html`<path class="line now" pathLength="1" d=${curveOf(pts)} />`}
      ${ticks.map(v => html`<text class="tick" x="0" y=${Y(v) - 6}>${fmt(v)}</text>`)}
      ${prev && html`<text class="tick" x=${Math.min(w - 30, Math.max(30, X(rows[peak].d)))} y=${Y(rows[peak].p || 0) - 9} text-anchor="middle">${prev.toLowerCase()}</text>`}
      ${goal && html`<text class="goal-t" x=${goal.at ? Math.max(X(goal.at) - 12, 120) : w - 4} y=${Y(goal.v) - 10} text-anchor="end">${goal.label}</text>`}
      ${dates.map(d => html`<text class="tick" x=${X(d)} y=${H - 6} text-anchor=${X(d) < 24 ? 'start' : X(d) > w - 28 ? 'end' : 'middle'}>${fShort(d)}</text>`)}
      ${cur && html`<line class="cross" x1=${at[0]} x2=${at[0]} y1=${T} y2=${base} />`}${dots && pts.map(p => html`<circle class="dot" cx=${p[0]} cy=${p[1]} r="4" />`)}
    </svg><i class="ball" aria-hidden="true" style=${`translate:${at[0].toFixed(1)}px ${at[1].toFixed(1)}px`} />
    ${marks.map(m => { const x = Math.min(w - mw, Math.max(0, X(m.d) - mw / 2)); return html`<button key=${m.i.id} class="mark" style=${`left:${x}px;top:${base + 7}px;width:${mw}px;height:${mh}px`} aria-label=${`${m.i.title}, erschienen am ${fDate(m.d)}`} onClick=${e => openVideo(m.i.id)} onPointerEnter=${() => { const n = rows.findIndex(r => +midnight(r.d) === +midnight(m.d)); if (n >= 0) setK(n); }} onPointerLeave=${() => setK(null)}><${Pic} i=${m.i} /></button>`; })}
    ${cur && html`<${Tip} x=${pts[k][0]} w=${w}><b>${fmt(cur.v)}</b><span>${fDay(cur.d)}</span>${prev && cur.p != null && html`<span>${prev}: ${fmt(cur.p)}</span>`}${here?.map(m => html`<em>${m.i.title}</em>`)}</${Tip}>`}`}
  </div>`;
}

// A channel in a chart has the colour of its platform, a second one there a lighter shade of it
const SHADES = { ...GLOWS, yt: '#ff2d4d', tt: '#25d3cd', ig: '#d94a8c', sc: '#f2d91f' };
const shadeOf = (series, k) => { const p = series[k].c?.p, n = series.slice(0, k).filter(s => s.c?.p === p).length, c = SHADES[p] || 'var(--faint)'; return `--c:${n ? `color-mix(in srgb, ${c} ${Math.max(35, 100 - n * 38)}%, var(--ink))` : c}`; };

// Several channels on top of each other. series: { id, name, rows: number[] }
function StackChart({ days, series, lit, label, height = 340 }) {
  const [ref, w] = useWidth(), [k, setK] = useState(null);
  const small = w < 560, H = small ? 260 : height, T = 14, B = 30, W = Math.max(10, w), base = H - B;
  const sum = days.map((_, d) => series.reduce((a, s) => a + s.rows[d], 0)), ticks = scale(Math.max(...sum)), top = ticks.at(-1);
  const X = d => days.length < 2 ? 0 : d / (days.length - 1) * W, Y = v => T + (1 - v / top) * (base - T);
  const low = days.map(() => 0), bands = series.map(s => { const a = low.map((v, d) => [X(d), Y(v)]); s.rows.forEach((v, d) => low[d] += v); const b = low.map((v, d) => [X(d), Y(v)]); return { s, d: curveOf(b) + curveOf(a.reverse()).replace('M', 'L') + 'Z' }; });
  const move = e => { const b = ref.current.getBoundingClientRect(); setK(Math.min(days.length - 1, Math.max(0, Math.round((e.clientX - b.left) / W * (days.length - 1))))); };
  const keys = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setK(n => Math.min(days.length - 1, Math.max(0, (n ?? days.length - 1) + d))); } };
  const every = Math.max(1, Math.ceil((days.length - 1) / (small ? 3 : 6)));
  return html`<div class="plot" ref=${ref} style=${`height:${H}px`}>${w > 0 && html`
    <svg width=${w} height=${H} role="img" aria-label=${label} tabindex="0" onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setK(null)} onKeyDown=${keys} onBlur=${() => setK(null)}>
      ${ticks.map(v => html`<line class="grid" x1="0" x2=${W} y1=${Y(v)} y2=${Y(v)} />`)}<line class="base" x1="0" x2=${W} y1=${base} y2=${base} />
      ${bands.map((b, n) => html`<path class=${`band${lit && lit !== b.s.id ? ' dim' : ''}`} style=${shadeOf(series, n)} d=${b.d} />`)}
      ${ticks.map(v => html`<text class="tick" x="0" y=${Y(v) - 6}>${short(v)}</text>`)}
      ${days.map((d, n) => n % every === 0 && html`<text class="tick" x=${X(n)} y=${H - 6} text-anchor=${n === 0 ? 'start' : X(n) > w - 40 ? 'end' : 'middle'}>${fShort(d)}</text>`)}
      ${k != null && html`<line class="cross" x1=${X(k)} x2=${X(k)} y1=${T} y2=${base} />`}
    </svg>
    ${k != null && html`<${Tip} x=${X(k)} w=${w}><b>${num(sum[k])}</b><span>${fDay(days[k])}</span>${[...series].reverse().map(s => html`<span class="tip-r"><i style=${shadeOf(series, series.indexOf(s))} />${s.name}<b>${num(s.rows[k])}</b></span>`)}</${Tip}>`}`}
  </div>`;
}

// Two rates against each other, the pictures are the points. The cross is the channel's own middle.
function MapChart({ pts, x, y, corners, tall, label }) {
  const [ref, w] = useWidth(), [on, setOn] = useState(null);
  const small = w < 560, H = small ? 380 : 460, pw = tall ? (small ? 30 : 38) : small ? 58 : 92, ph = tall ? pw * 16 / 9 : pw * 9 / 16, L = 6, B = 34, T = 10, W = Math.max(10, w - L);
  const span = f => { const v = pts.map(f), a = Math.min(...v), b = Math.max(...v), g = (b - a || 1) * .2; return [a - g, b + g]; };
  const mid = f => { const v = pts.map(f).sort((a, b) => a - b), n = v.length >> 1; return v.length % 2 ? v[n] : (v[n - 1] + v[n]) / 2; };
  const [x0, x1] = span(p => p.x), [y0, y1] = span(p => p.y), X = v => L + (v - x0) / (x1 - x0) * W, Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const mx = X(mid(p => p.x)), my = Y(mid(p => p.y));
  // Pictures push each other aside. Worked out once per width and set of numbers, not with every movement of the pointer
  const kept = useRef({}).current, key = w + pts.map(p => p.i.id + p.x + ' ' + p.y).join(), known = !w || kept.key === key, at = !w ? [] : known ? kept.at : pts.map(p => ({ x: X(p.x), y: Y(p.y) })); let moved = !known;
  for (let r = 0; r < 120 && moved; r++) { moved = false; const row = [...at].sort((a, b) => a.x - b.x); for (let n = 0; n < row.length; n++) for (let k = n + 1; k < row.length; k++) {
    const a = row[n], b = row[k], dx = b.x - a.x; if (dx > pw + 8) break; const dy = b.y - a.y, qx = pw + 8 - Math.abs(dx), qy = ph + 8 - Math.abs(dy); if (qx <= 0 || qy <= 0) continue; moved = true;
    if (qx < qy) { const m = qx / 2 * (dx < 0 ? -1 : 1); a.x -= m; b.x += m; } else { const m = qy / 2 * (dy < 0 ? -1 : 1); a.y -= m; b.y += m; }
  } }
  if (!known) at.forEach(a => { a.x = Math.min(w - pw / 2 - 2, Math.max(pw / 2 + 2, a.x)); a.y = Math.min(H - B - ph / 2 - 4, Math.max(T + ph / 2, a.y)); });
  if (w) { kept.key = key; kept.at = at; } at.forEach((a, k) => { a.p = pts[k]; });
  const cur = at.find(a => a.p.i.id === on);
  return html`<div class="plot map" ref=${ref} style=${`height:${H}px`}>${w > 0 && html`
    <svg width=${w} height=${H} role="img" aria-label=${label}>
      <rect class="field" x="0" y=${T - 10} width=${w} height=${H - B - T + 10} rx="18" />
      <line class="cut" x1=${mx} x2=${mx} y1=${T - 10} y2=${H - B} /><line class="cut" x1="0" x2=${w} y1=${my} y2=${my} />
      <text class="tick" x="2" y=${H - 8}>${x.label} ${x.fmt(Math.min(...pts.map(p => p.x)))}</text><text class="tick" x=${w - 2} y=${H - 8} text-anchor="end">${x.fmt(Math.max(...pts.map(p => p.x)))}</text>
    </svg>
    <span class="cn tl">${corners[0]}</span><span class="cn tr">${corners[1]}</span><span class="cn bl">${corners[2]}</span><span class="cn br">${corners[3]}</span>
    ${at.map(a => html`<button key=${a.p.i.id} class=${'pt' + (on === a.p.i.id ? ' on' : '')} style=${`left:${a.x - pw / 2}px;top:${a.y - ph / 2}px;width:${pw}px;height:${ph}px`} aria-label=${`${a.p.i.title}: ${x.label} ${x.fmt(a.p.x)}, ${y.label} ${y.fmt(a.p.y)}`}
      onPointerEnter=${() => setOn(a.p.i.id)} onPointerLeave=${() => setOn(null)} onFocus=${() => setOn(a.p.i.id)} onBlur=${() => setOn(null)} onClick=${() => openVideo(a.p.i.id)}><${Pic} i=${a.p.i} pos=${tall ? a.p.i.pos : null} /></button>`)}
    ${cur && html`<div class="tip still" style=${`${cur.x > w / 2 ? `right:${w - cur.x + pw / 2 + 10}px` : `left:${cur.x + pw / 2 + 10}px`};top:${Math.min(H - 150, Math.max(4, cur.y - 40))}px`}><b>${cur.p.i.title}</b><span>${x.label}: ${x.fmt(cur.p.x)}</span><span>${y.label}: ${y.fmt(cur.p.y)}</span></div>`}`}
  </div>`;
}

// Share of viewers still watching, second by second (example videos). Its mean is the share watched.
function retention(i) {
  const p = i.posts.find(q => q.hold) || {}, r = rng('ret' + i.id), n = 140, bumps = [.09, .24, .37, .55, .69, .84].map(c => [c + r() * .07, .02 + r() ** 2 * .3, .00025 + r() * .0022]);
  let drift = 0; const f = [...Array(n + 1)].map((_, k) => { const t = k / n; drift = drift * .9 + (r() - .5) * .012; return Math.min(1, .46 + .54 * Math.exp(-t / .03)) * (1 - .58 * t ** .85) * (1 + drift + bumps.reduce((a, [c, h, w]) => a + h * Math.exp(-((t - c) ** 2) / w), 0)) * (t > .95 ? 1 - (t - .95) * 11 : 1); }); f[0] = 1;
  let lo = .05, hi = 4; for (let k = 0; k < 40; k++) { const e = (lo + hi) / 2, m = f.reduce((a, v) => a + v ** e, 0) / f.length * 100; m > p.hold ? lo = e : hi = e; }
  return f.map(v => Math.min(1, v ** lo));
}
