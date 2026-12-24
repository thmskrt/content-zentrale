// Everything of one channel, as on its profile: ideas, what is in the making, what is published. And the card of an idea, for every page.
// And the pictures for what has none yet: a plate drawn here from the title at once, then one painted by the Mac (main/images.js).

S.images = {}; // { on, now: the entry being painted, until, trouble, later } from the Mac, stays empty on the iPhone

// Just made: stands in front, whatever its date, so that one sees where it went
const isYoung = i => !!i.made && Date.now() - new Date(i.made) < 6e5, youngFirst = l => [...l.filter(isYoung), ...l.filter(i => !isYoung(i))];

Object.assign(ICONS, {
  'film-slate': 'M216,104H102.09L210,75.51a8,8,0,0,0,5.68-9.84l-8.16-30a15.93,15.93,0,0,0-19.42-11.13L35.81,64.74a15.75,15.75,0,0,0-9.7,7.4,15.51,15.51,0,0,0-1.55,12L32,111.56c0,.14,0,.29,0,.44v88a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V112A8,8,0,0,0,216,104ZM192.16,40l6,22.07-22.62,6L147.42,51.83Zm-66.69,17.6,28.12,16.24-36.94,9.75L88.53,67.37Zm-79.4,44.62-6-22.08,26.5-7L94.69,89.4ZM208,200H48V120H208v80Z',
  'grid-nine': 'M216,48H40A16,16,0,0,0,24,64V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V64A16,16,0,0,0,216,48ZM104,144V112h48v32Zm48,16v32H104V160ZM40,112H88v32H40Zm64-16V64h48V96Zm64,16h48v32H168Zm48-16H168V64h48ZM88,64V96H40V64ZM40,160H88v32H40Zm176,32H168V160h48v32Z',
});

/* ---------- the potential of an idea ---------- */

// 1 to 100 with its reason, judged by the engine on the Mac (main/engine/parts/idea.js): i.pot = { v, why, at, by, of }. of: title and idea as they were judged, once changed the number says nothing any more.
// Until then an idea from the radar has the value of the video it came from. null: nobody knows, and nothing is made up
const oneLine = t => (t || '').replace(/\s+/g, ' ').trim();
function radarPot(i) {
  const x = i.from && onRadar(i.from); if (!x || !(x.p.score >= 1)) return null; const f = x.p.factor;
  return { v: x.p.score, why: f >= 1.5 ? `Wert aus dem Radar: Das Vorbild lief ${nfs.format(f)}\u2011mal so gut wie dort üblich.` : 'Wert des Vorbilds aus dem Radar.', at: Date.now(), by: 'radar' };
}
const potOf = i => i.pot && (i.pot.of == null || i.pot.of === [i.title, i.premise].map(oneLine).join('\n')) ? i.pot : radarPot(i);
// Whether the engine is at it right now. Waiting for tomorrow is not
const judging = () => canEngine() && S.jobs.some(j => j.kind === 'pots' && isWorking(j) && !j.error);

/* ---------- one idea ---------- */

// Built like a video on YouTube: picture, title, and in place of views and age what it could become and when it comes out. Upright for a clip.
// start: it can be begun from here. p: the platform, where ideas of several stand together
function IdeaCard({ i, cls = '', start, p }) {
  const pot = potOf(i), at = nextPost(i)?.at, open = e => openVideo(i.id, 'idee', e.currentTarget.closest('.spark').querySelector('.spark-hit'));
  return html`<article class=${`spark${i.kind === 'clip' ? ' v' : ''} ${cls}`} data-card=${i.id}>
    <span class="thumb"><${Pic} i=${i} pos=${i.pos} /></span>${start && html`<button class="pill small glass spark-go" onClick=${() => begin(i)}>Beginnen</button>`}
    <button class="spark-hit" onClick=${open}><span class="card-title">${i.title}</span></button>
    <p class="spark-low">${p && html`<${Mark} p=${p} s=${14} />`}<span class="pot" title=${pot?.why} onClick=${open}>${pot ? html`Potential <b>${pot.v}</b>` : judging() ? 'wird bewertet' : 'Potential –'}</span><span class="spark-at">· ${at ? fShort(at) : 'TBD'}</span></p>
  </article>`;
}
// The best first, or what comes out next. What has no value or no date stands behind, the newest in front
const ideaOrder = (list, by) => { const l = sorted(list, i => i.made || '', true); return by === 'date' ? sorted(l, i => nextPost(i)?.at || '9') : sorted(l, i => potOf(i)?.v || 0, true); };

/* ---------- the shelves ---------- */

const SHELF_TABS = [['ideas', 'Ideen', 'lightbulb', 'idea'], ['work', 'In Arbeit', 'film-slate', 'work'], ['online', 'Veröffentlicht', 'grid-nine', 'online']];
// The tabs of the profile, as the platform has them: words on YouTube, signs beside them where there are pictures only
function ShelfTabs({ c, all, now, onPick }) {
  const signs = ['ig', 'tt'].includes(c.p), step = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); const k = (SHELF_TABS.findIndex(t => t[0] === now) + d + 3) % 3; onPick(SHELF_TABS[k][0]); requestAnimationFrame(() => e.target.parentElement?.children[k]?.focus()); };
  return html`<div class="prof-tabs" role="tablist" aria-label="Inhalt" onKeyDown=${step}>${SHELF_TABS.map(([id, t, ic, state]) => { const n = all.filter(i => i.state === state).length; return html`<button key=${id} role="tab" data-shelf=${id} aria-selected=${now === id} tabindex=${now === id ? 0 : -1} onClick=${() => onPick(id)}>${signs && html`<${Icon} n=${ic} s=${20} />`}<span>${t}</span>${n > 0 && html`<i>${num(n)}</i>`}</button>`; })}</div>`;
}
// Nothing there yet: the frames in which it will stand, and one line that says so
const Frames = ({ tall, text }) => html`<section class=${'frames' + (tall ? ' tall' : '')}><p>${text}</p><div aria-hidden="true">${Array.from({ length: tall ? 6 : 4 }, (_, k) => html`<i key=${k} />`)}</div></section>`;

function Shelves({ c, now, not = [] }) {
  const h = here(), hide = new Set(not), all = scoped().filter(i => !hide.has(i)), wide = !!PLATFORMS[c.p].wide, room = useRef(), kinds = wide ? ['long', 'clip'] : ['clip', 'long'];
  const list = now === 'ideas' ? ideaOrder(all.filter(i => i.state === 'idea'), h.by) : now === 'work' ? youngFirst(byDate(all.filter(i => i.state === 'work'))) : all.filter(i => i.state === 'online');
  const some = Object.fromEntries(['long', 'clip'].map(k => { const l = now === 'work' ? [] : list.filter(i => i.kind === k), top = now === 'online' && l.length > 3 && l.some(i => viewsOf(i)); return [k, { all: l, top, view: useSome(now + k, now === 'ideas' ? l : top && h.sort === 'top' ? sorted(l, i => viewsOf(i), true) : byNew(l), 24) }]; }));
  useGlide(room, list); const both = kinds.every(k => some[k].all.length), name = k => k === 'long' ? 'Videos' : c.p === 'tt' ? 'TikToks' : PLATFORMS[c.p].clip, any = some.long.top || some.clip.top;
  const order = now === 'ideas' ? list.length > 1 && html`<${Seg} label="Reihenfolge" value=${h.by || 'pot'} options=${[['pot', 'Potential'], ['date', 'Datum']]} onPick=${v => act(() => { h.by = v; }, 'move')} />` : now === 'online' && any && html`<${Seg} label="Reihenfolge" value=${h.sort || 'new'} options=${[['new', 'Neueste'], ['top', 'Beliebteste']]} onPick=${v => act(() => { h.sort = v; }, 'move')} />`;
  const group = (k, first) => { const { all: l, view: [some0, end] } = some[k]; if (!l.length) return null; return html`<section key=${k} class="shelf" data-kind=${k} aria-label=${name(k)}>${(both || (first && order)) && html`<header>${both ? html`<h2>${name(k)}</h2>` : html`<span />`}${first && order}</header>`}
    <div class=${'grid' + (k === 'clip' ? ' tall' : '')}>${some0.map(i => now === 'ideas' ? html`<${IdeaCard} key=${i.id} i=${i} start />` : html`<${Card} key=${i.id} i=${i} tall=${k === 'clip'} />`)}${end}</div></section>`; };
  const first = kinds.find(k => some[k].all.length);
  return html`<div class=${'shelves of-' + now} ref=${room} role="tabpanel" aria-label=${SHELF_TABS.find(t => t[0] === now)?.[1]}>
    ${now === 'work' ? list.length ? html`<${GoOn} list=${list} />` : html`<p class="mk-none">Gerade ist nichts in Arbeit.</p>`
      : first ? kinds.map(k => group(k, k === first)) : !hide.size && html`<${Frames} tall=${!wide} text=${now === 'ideas' ? 'Noch keine Ideen. Schreib oben die erste.' : 'Noch nichts veröffentlicht.'} />`}
    ${now !== 'online' && html`<${Offer} list=${scoped().filter(i => i.state !== 'online')} />`}
  </div>`;
}

function begin(i) {
  const h = here(), before = beginItem(i), p = i.posts[0]; if (h.v === 'start' && h.make) { h.shelf = 'work'; h.make.talk &&= h.make.talk.filter(m => m.id !== i.id); } openVideo(i.id, 'idee');
  toast(p?.at ? `Geplant für ${fFull(p.at)}` : 'In Arbeit', () => { Object.assign(i, before); save(i); h.shelf = 'ideas'; closeVideo(); });
}

// Something new comes in at its place, the others make room for it. Measured only when something new is there
function useGlide(ref, list) {
  const ids = list.map(i => i.id), k = useRef({}).current, fresh = k.ids && ids.filter(id => !k.ids.has(id)), go = fresh?.length > 0 && fresh.length < 4 && !calm.matches && here().v !== 'video';
  if (go && ref.current) k.was = new Map([...ref.current.querySelectorAll('[data-card]')].map(e => [e.dataset.card, e.getBoundingClientRect()]));
  useLayoutEffect(() => {
    k.ids = new Set(ids); const was = k.was; k.was = null; if (!was) return;
    for (const e of ref.current.querySelectorAll('[data-card]')) {
      const b = e.getBoundingClientRect(), a = was.get(e.dataset.card); if (b.top > innerHeight || b.left > innerWidth || b.bottom < 0) continue;
      if (!a) { if (fresh.includes(e.dataset.card)) e.animate([{ opacity: 0, transform: 'translateY(14px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 560, easing: SPRING }); }
      else if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 1) e.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, { transform: 'none' }], { duration: 560, easing: SPRING });
    }
  });
}
const SPRING = 'cubic-bezier(.22,1.12,.36,1)';

/* ---------- plates: what stands there without a picture ---------- */

// Small stages of light and shadow, cut from a few flat shapes. The title chooses the scene, by one of its words or else by its letters,
// so the same title always gets the same plate. W and H are the picture's sides, x where the subject stands.
const poly = (fill, ...p) => `<path fill="${fill}" d="M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z"/>`, rect = (fill, x, y, w, h) => poly(fill, [x, y], [x + w, y], [x + w, y + h], [x, y + h]), disc = (fill, x, y, rx, ry = rx) => `<ellipse fill="${fill}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}"/>`;
// Somebody in a long coat, h tall, standing on y
const man = (fill, x, y, h) => `<path fill="${fill}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${h.toFixed(2)})" d="M0-1a.072.08 0 0 1 .04.147L.05-.82Q.13-.81.15-.75L.185-.25H.1L.09 0H.015L.01-.25H-.01L-.015 0H-.09L-.1-.25H-.185L-.15-.75Q-.13-.81-.05-.82L-.04-.853A.072.08 0 0 1 0-1Z"/>`;
const BLACK = '#0b0b0c', NIGHT = '#161618', DUSK = '#29292c', HAZE = '#4a4a4e', PALE = '#b9b9bb', LIGHT = '#f1f1ef';
const SCENES = [
  [/\b(door|room|hotel|house|home|key|cho(ose|ice)|pick|leave|tür|haus)/i, (W, H, r, x) => { const y = H * .74, w = Math.min(W, H) * .2, h = w * 2.15; return rect(NIGHT, 0, 0, W, y) + rect(BLACK, 0, y, W, H) + poly(DUSK, [x - w / 2, y], [x + w / 2, y], [x + w * 1.7, H], [x - w * 2.1, H]) + rect(LIGHT, x - w / 2, y - h, w, h) + poly(PALE, [x + w / 2, y - h], [x + w * .86, y - h * 1.06], [x + w * .86, y + h * .08], [x + w / 2, y]) + man(BLACK, x - w * .12, y + H * .012, h * .8) + poly(BLACK, [x - w * .2, y], [x - w * .04, y], [x - w * .1, y + H * .16], [x - w * .42, y + H * .16]); }],
  [/\b(town|city|street|window|night|awake|neighbou?r|stadt|nacht)/i, (W, H, r) => { const n = W > H ? 11 : 6, a = W / n, m = Math.ceil(H / (a * 1.25)), p = Math.floor(n * (.55 + r() * .3)), q = Math.floor(m * (.3 + r() * .35)); let d = ''; for (let k = 0; k < n; k++) for (let l = 0; l < m; l++) if (k !== p || l !== q) d += `M${(k * a + a * .24).toFixed(1)} ${(l * a * 1.25 + a * .22).toFixed(1)}h${(a * .52).toFixed(1)}v${(a * .74).toFixed(1)}h-${(a * .52).toFixed(1)}z`; const X = p * a + a * .24, Y = q * a * 1.25 + a * .22; return rect(DUSK, 0, 0, W, H) + `<path fill="${BLACK}" d="${d}"/>` + rect(LIGHT, X, Y, a * .52, a * .74) + man(BLACK, X + a * .28, Y + a * .74, a * .56); }],
  [/\b(moon|mars|space|planet|earth|world|star|universe|god|mond|erde|welt)/i, (W, H, r, x) => { const s = Math.min(W, H) * .37, y = H * .82; return rect(BLACK, 0, 0, W, H) + disc(LIGHT, x, y - s * .82, s) + disc(PALE, x + s * .34, y - s * 1.18, s * .17) + disc(PALE, x - s * .42, y - s * .92, s * .1) + disc(PALE, x + s * .2, y - s * .66, s * .08) + `<path fill="${NIGHT}" d="M0 ${y}Q${x} ${y - H * .09} ${W} ${y + H * .03}V${H}H0Z"/>` + man(NIGHT, x - s * .12, y - H * .03, s * .62); }],
  [/\b(stair|climb|rise|king|queen|success|boss|rich|down|top|treppe)/i, (W, H, r, x) => { const n = W > H ? 9 : 8, a = W * .74 / n, b = H * .62 / n, x0 = W * .3, y0 = H * .92; let p = [[x0, H]], y = y0; for (let k = 0; k < n; k++) { p.push([x0 + k * a, y], [x0 + (k + 1) * a, y]); y -= b; } const k = n - 4; return rect(LIGHT, 0, 0, W, H) + rect(PALE, 0, y0, W, H) + poly(BLACK, ...p, [W + 1, y + b], [W + 1, H]) + man(BLACK, x0 + (k + .5) * a, y0 - k * b + .3, Math.min(W, H) * .3); }],
  [/\b(forever|endless|infinite|last|death|dead|die|dying|kills?|end|exit|maze|corridor|ewig|tod)/i, (W, H, r, x) => { const y = H * .47, s = Math.min(W, H) * .085, h = s * 2.1; return rect(NIGHT, 0, 0, W, H) + poly(DUSK, [0, 0], [x - s, y - h * .55], [x - s, y + h * .45], [0, H]) + poly(BLACK, [0, H], [x - s, y + h * .45], [x + s, y + h * .45], [W, H]) + poly(BLACK, [0, 0], [x - s, y - h * .55], [x + s, y - h * .55], [W, 0]) + poly(HAZE, [x - s * .5, y + h * .45], [x + s * .5, y + h * .45], [x + W * .13, H], [x - W * .13, H]) + rect(LIGHT, x - s, y - h * .55, s * 2, h) + man(BLACK, x, y + h * .5, h * .72); }],
  [/\b(villain|enemy|someone|strangers?|friends?|shadow|twin|liars?|lies?|love|people|hero|judge|schatten)/i, (W, H, r, x) => { const s = Math.min(W, H) * .52, y = H * .84; return rect(BLACK, 0, 0, W, H) + disc(DUSK, x, y - s * .72, s * 1.12, s * 1.04) + disc(LIGHT, x, y - s * .72, s * .86, s * .8) + rect(NIGHT, 0, y, W, H) + man(BLACK, x - s * .16, y + H * .01, s * 1.16) + man(HAZE, x + s * .3, y + H * .03, s * .42); }],
  [/\b(trolley|train|rails?|road|path|way|walk|travel|teleport\w*|lever|track|zug|weg)/i, (W, H, r, x) => { const y = H * .56, a = W * .3; let d = ''; for (let k = 1; k < 9; k++) { const t = (k / 8) ** 1.9, w = a * t * 1.25, z = y + (H - y) * t, q = Math.max(.35, 3.2 * t); d += `M${(x - w).toFixed(1)} ${z.toFixed(1)}h${(w * 2).toFixed(1)}v${q.toFixed(1)}h-${(w * 2).toFixed(1)}z`; } return rect(PALE, 0, 0, W, y) + disc(LIGHT, x, y - H * .1, Math.min(W, H) * .13) + rect(HAZE, 0, y, W, H) + `<path fill="${NIGHT}" d="${d}"/>` + poly(BLACK, [x - .4, y], [x, y], [x - a * .84, H], [x - a, H]) + poly(BLACK, [x, y], [x + .4, y], [x + a, H], [x + a * .84, H]) + man(BLACK, x - Math.min(W, H) * .34, y + H * .05, Math.min(W, H) * .24); }],
  [/\b(light\w*|sea|ship|ocean|water|island|storm|signal|meer|licht)/i, (W, H, r, x) => { const u = Math.min(W, H), y = H * .84, t = y - u * .56; return rect(NIGHT, 0, 0, W, H) + poly(HAZE, [x, t], [-1, t - u * .5], [-1, t - u * .1]) + poly(LIGHT, [x, t], [-1, t - u * .37], [-1, t - u * .23]) + poly(HAZE, [x, t], [W + 1, t + u * .02], [W + 1, t + u * .24]) + rect(BLACK, 0, y, W, H) + poly(BLACK, [x - u * .035, t + u * .04], [x + u * .035, t + u * .04], [x + u * .07, y], [x - u * .07, y]) + rect(LIGHT, x - u * .028, t - u * .03, u * .056, u * .06) + poly(BLACK, [x - u * .045, t - u * .03], [x, t - u * .08], [x + u * .045, t - u * .03]) + rect(BLACK, x - u * .05, t + u * .03, u * .1, u * .02) + `<path fill="${BLACK}" d="M${x - u * .4} ${y}Q${x} ${y - u * .14} ${x + u * .4} ${y}Z"/>`; }],
  [/\b(time|clock|seconds?|minutes?|hours?|days?|years?|sun|hole|eyes?|see|watch|midnight|zeit|tag)/i, (W, H, r, x) => { const s = Math.min(W, H) * .33, y = H * .45; return rect(BLACK, 0, 0, W, H) + disc(DUSK, x, y, s * 1.3) + disc(LIGHT, x, y, s) + disc(BLACK, x - s * .09, y + s * .07, s * .97) + rect(NIGHT, 0, H * .88, W, H) + man(HAZE, x, H * .9, s * .4); }],
  [/\b(chair|question|stage|alone|pawn|single|only|nobody|frage)/i, (W, H, r, x) => { const u = Math.min(W, H), y = H * .83, a = u * .3; const c = u * .1; return rect(BLACK, 0, 0, W, H) + poly(DUSK, [x - a * .22, -1], [x + a * .22, -1], [x + a, y], [x - a, y]) + disc(LIGHT, x, y, a, a * .2) + (r() < .5 ? man(BLACK, x, y + u * .015, u * .42) : `<path fill="${BLACK}" d="M${x - c * .7} ${y - c * 3.1}h${c * .26}v${c * 1.45}h${c * 1.2}v${c * 1.75}h-${c * .24}v-${c * 1.45}h-${c * .96}v${c * 1.45}h-${c * .26}z"/>`); }],
];
const plates = new Map();
function plateOf(title, clip) {
  const key = (clip ? 'v' : 'w') + title; if (plates.has(key)) return plates.get(key); if (plates.size > 500) plates.clear();
  const r = rng(title.toLowerCase()), W = clip ? 90 : 160, H = clip ? 160 : 90, by = SCENES.find(([re]) => re.test(title)), n = Math.floor(r() * SCENES.length), x = W * (clip ? .42 + r() * .16 : .58 + r() * .14);
  const p = { box: `0 0 ${W} ${H}`, art: (by || SCENES[n])[1](W, H, r, x) }; plates.set(key, p); return p;
}
function Plate({ i }) {
  const p = plateOf(i.title || '', i.kind === 'clip'), now = !!i.id && (S.images.now === i.id || !!jobFor(i, 'cover') && isWorking(jobFor(i, 'cover')));
  return html`<span class=${'nopic' + (now ? ' painting' : '')}><svg viewBox=${p.box} preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: p.art }} />${now && html`<em>Wird gemalt</em>`}</span>`;
}

/* ---------- painted pictures ---------- */

// Only as long as the entry shows exactly the painted one. Whatever comes after, chosen or from the platform, is the real one
const isDrawn = i => !!i.cover && i.drawn === i.cover;
function setCover(i, cover) { i.cover = cover; delete i.drawn; delete i.paint; }
// What each entry showed last, so that a picture that arrives while one looks fades in over it
const shown = new Map();
const cameOver = i => i.id && isDrawn(i) && shown.has(i.id) && shown.get(i.id) !== i.cover ? shown.get(i.id) : null;
function settle(e, i, came) {
  if (!i.id) return; if (came == null || calm.matches) { shown.set(i.id, i.cover); return; }
  // the light goes out on the old one and comes back on the new one, the two never show through each other
  e.previousElementSibling?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'forwards' });
  e.animate([{ opacity: 0 }, { opacity: 0, offset: .36 }, { opacity: 1 }], { duration: 1050, easing: 'ease-out' }).finished.catch(() => {}).then(() => { shown.set(i.id, i.cover); draw(); });
}
zentrale.on('images', x => { S.images = x; draw(); });

function repaint(i) { i.paint = true; save(i); draw(); }
// Beside "Bild wählen": says that this one is a placeholder, and asks for another
function Painted({ i }) {
  const asked = useRef(null), g = S.images, can = g.on || S.phone, busy = !!i.paint || (g.now === i.id);
  useEffect(() => { const old = asked.current; if (!old || i.cover === old || !isDrawn(i)) return; asked.current = null; setTimeout(toast, 0, 'Neu gemalt', () => { i.cover = i.drawn = old; save(i); }); }, [i.cover]); // later: an effect may run within a render, and a toast draws at once
  if (!isDrawn(i)) return g.now === i.id && html`<span class="pick-say">Wird gemalt</span>`;
  return html`<span class="pick-say">Platzhalter</span>${can && html`<button class="pill small glass" disabled=${busy} onClick=${() => { asked.current = i.cover; repaint(i); }}>${!busy ? 'Neu malen' : S.phone ? 'Kommt vom Mac' : g.now !== i.id && g.until ? 'Kommt später' : 'Wird gemalt'}</button>`}`;
}

// Offered once, in one line, as long as something stands there without a picture
function Offer({ list }) {
  const g = S.images; if (S.mode !== 'own' || g.on !== false || g.later || !list.some(i => !i.cover)) return null;
  const never = () => { g.later = true; draw(); zentrale.images('later').catch(say); };
  return html`<p class="offer">Eine KI kann zu jedem neuen Titel ein Platzhalterbild malen, kostenlos.<button class="quiet" onClick=${() => openSheet({ type: 'connect', p: 'bilder' })}>Einrichten</button><button class="offer-x" aria-label="Nicht mehr anbieten" title="Nicht mehr anbieten" onClick=${never}><${Icon} n="x" s=${14} /></button></p>`;
}

const CLOUD = 'https://dash.cloudflare.com/';
const imagesSay = () => { const g = S.images, t = g.trouble; return t?.kind === 'login' ? 'Bitte Schlüssel erneuern' : t?.kind === 'quota' && g.until ? `Weiter ${when(new Date(g.until)).toLowerCase()} um ${fTime(g.until)}` : g.now ? 'Malt gerade' : g.on ? g.left != null ? g.left ? `Noch ${g.left} Bilder heute` : 'Heute keine Bilder mehr' : 'Bilder sind verbunden' : 'Bilder für neue Titel, kostenlos'; };
const ImagesLink = ({ pick }) => html`<${LinkRow} on=${S.images.on} bad=${S.images.trouble?.kind === 'login'} sign=${html`<${Sign} p="bilder" s=${22} />`} name="Cloudflare" says=${imagesSay()} to=${pick('bilder')} />`;
function ConnectImages() {
  const g = S.images, t = g.trouble, [f, setF] = useState({}), [again, setAgain] = useState(false), [busy, setBusy] = useState(false), id = useRef();
  const put = k => e => setF({ ...f, [k]: e.currentTarget.value });
  const link = e => { e.preventDefault(); if (busy || !f.token?.trim()) return; setBusy(true); zentrale.images('connect', f).then(x => { S.images = x; setF({}); setAgain(false); toast('Verbunden. Neue Titel bekommen jetzt ein Bild.'); }, x => { say(x); if (x.kind === 'account') id.current?.focus(); }).finally(() => setBusy(false)); };
  if (g.on && !again) return html`<section class="connect done"><${Medal} on=${t?.kind !== 'login'}><${Sign} p="bilder" s=${40} /></${Medal}><h1>${t?.kind === 'login' ? 'Cloudflare braucht einen neuen Schlüssel.' : 'Neue Titel bekommen ein Bild.'}</h1>
    <p>${t && (t.kind !== 'quota' || g.until) ? `${t.text} ${g.until ? `Weiter geht es ${when(new Date(g.until)).toLowerCase()} um ${fTime(g.until)} von selbst.` : ''}` : 'Gemalt wird, solange die Zentrale auf diesem Mac läuft. Ein eigenes Bild oder das echte von der Plattform ersetzt den Platzhalter.'}</p>
    <footer><button class="pill" data-focus onClick=${t?.kind === 'login' ? () => setAgain(true) : closeSheet}>${t?.kind === 'login' ? 'Schlüssel erneuern' : 'Fertig'}</button>${t?.kind !== 'login' && html`<button class="pill ghost" onClick=${() => setAgain(true)}>Neuer Schlüssel</button>`}<button class="quiet" onClick=${() => { zentrale.images('off').then(x => { S.images = x; draw(); }, say); closeSheet(); }}>Trennen</button></footer></section>`;
  return html`<section class="connect"><${Medal}><${Icon} n="image" s=${26} /></${Medal}><h1>Ein Bild zu jedem Titel.</h1><p>Eine KI bei Cloudflare malt Platzhalter in deinem Stil, bis du ein eigenes Bild wählst. Das ist kostenlos, bis zu vierzig Bilder am Tag. Cloudflare bekommt dafür den Titel und, wenn er da ist, den Satz „Worum geht es?“.</p>
    <ol><li><div><h2>Konto anlegen</h2><p>Der kostenlose Tarif genügt. Hast du schon ein Konto bei Cloudflare, geh gleich weiter.</p></div><${Out2} to=${CLOUD + 'sign-up'}>Öffnen</${Out2}></li>
      <li><div><h2>Schlüssel erstellen</h2><p>Wähle „Use REST API“, dann „Create a Workers AI API Token“. Alles ist ausgefüllt, bestätige mit „Create API Token“.</p></div><${Out2} to=${CLOUD + '?to=/:account/ai/workers-ai'}>Öffnen</${Out2}></li>
      <li class="drop keys"><form onSubmit=${link}><h2>Beides einsetzen</h2><p>Schlüssel und Account ID stehen auf derselben Seite. Sie bleiben verschlüsselt auf diesem Mac.</p>
        <div><label for="key-token"><span class="sr">API Token</span><input id="key-token" type="password" autocomplete="off" spellcheck=${false} placeholder="API Token" value=${f.token || ''} onInput=${put('token')} /></label><label for="key-account"><span class="sr">Account ID</span><input id="key-account" ref=${id} autocomplete="off" spellcheck=${false} placeholder="Account ID" value=${f.account || ''} onInput=${put('account')} /></label><button class="pill" disabled=${!f.token?.trim() || busy}>${busy ? 'Wird geprüft' : 'Verbinden'}</button></div></form></li></ol></section>`;
}
