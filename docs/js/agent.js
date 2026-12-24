// The conversation on the right, about everything (main/engine/agent.js answers). It has a place of its own beside the page and is drawn by itself,
// so that an answer that is coming in does not draw the whole page anew with every word. Only on the Mac.

Object.assign(ICONS, {
  'side-panel': 'M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM40,56H80V200H40ZM216,200H96V56H216V200Z',
  'side-panel-fill': 'M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,160H88V56H216V200Z',
  'note-pencil': 'M229.66,58.34l-32-32a8,8,0,0,0-11.32,0l-96,96A8,8,0,0,0,88,128v32a8,8,0,0,0,8,8h32a8,8,0,0,0,5.66-2.34l96-96A8,8,0,0,0,229.66,58.34ZM124.69,152H104V131.31l64-64L188.69,88ZM200,76.69,179.31,56,192,43.31,212.69,64ZM224,128v80a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V48A16,16,0,0,1,48,32h80a8,8,0,0,1,0,16H48V208H208V128a8,8,0,0,1,16,0Z',
  'copy': 'M216,32H88a8,8,0,0,0-8,8V80H40a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H168a8,8,0,0,0,8-8V176h40a8,8,0,0,0,8-8V40A8,8,0,0,0,216,32ZM160,208H48V96H160Zm48-48H176V88a8,8,0,0,0-8-8H96V48H208Z',
  'arrow-clockwise': 'M240,56v48a8,8,0,0,1-8,8H184a8,8,0,0,1,0-16H211.4L184.81,71.64l-.25-.24a80,80,0,1,0-1.67,114.78,8,8,0,0,1,11,11.63A95.44,95.44,0,0,1,128,224h-1.32A96,96,0,1,1,195.75,60L224,85.8V56a8,8,0,1,1,16,0Z',
  'dots-three': 'M140,128a12,12,0,1,1-12-12A12,12,0,0,1,140,128Zm56-12a12,12,0,1,0,12,12A12,12,0,0,0,196,116ZM60,116a12,12,0,1,0,12,12A12,12,0,0,0,60,116Z',
  'folder-simple': 'M216,72H130.67L102.93,51.2a16.12,16.12,0,0,0-9.6-3.2H40A16,16,0,0,0,24,64V200a16,16,0,0,0,16,16H216.89A15.13,15.13,0,0,0,232,200.89V88A16,16,0,0,0,216,72Zm0,128H40V64H93.33L123.2,86.4A8,8,0,0,0,128,88h88Z',
  'folder-simple-plus': 'M216,72H130.67L102.93,51.2a16.12,16.12,0,0,0-9.6-3.2H40A16,16,0,0,0,24,64V200a16,16,0,0,0,16,16H216.89A15.13,15.13,0,0,0,232,200.89V88A16,16,0,0,0,216,72Zm0,128H40V64H93.33L123.2,86.4A8,8,0,0,0,128,88h88Zm-56-56a8,8,0,0,1-8,8H136v16a8,8,0,0,1-16,0V152H104a8,8,0,0,1,0-16h16V120a8,8,0,0,1,16,0v16h16A8,8,0,0,1,160,144Z',
});

const Agent = (() => {
  const { useMemo } = htmPreact, WIDE = 380, MIN = 320, MAX = 560, PAGE = 720, NARROW = 1100; // PAGE: what the page keeps at least, NARROW: below that the column lies over it
  const kept = (() => { try { return JSON.parse(localStorage.agent) || {}; } catch { return {}; } })();
  // open: beside the page, remembered. over: above it in a narrow window, only for now. view: 'chat', 'list' or { project }
  const A = { open: kept.open !== false, over: false, width: kept.width || WIDE, model: kept.model || null, effort: kept.effort || null, chat: kept.chat || null, view: 'chat', chats: [], projects: [], data: {}, live: {}, text: {}, into: null, asked: false, hits: null, q: '', edit: null, blind: null }; // edit: the message that is being put differently. blind: the video that shall not go along
  const keep = () => { try { localStorage.agent = JSON.stringify({ open: A.open, width: A.width, model: A.model, effort: A.effort, chat: A.chat }); } catch { /* then not */ } };
  const narrow = () => innerWidth < NARROW, shows = () => !S.phone && !S.gate && (narrow() ? A.over : A.open);
  const ask = (what, ...a) => engine('agent', what, ...a), does = (what, ...a) => ask(what, ...a).catch(e => toast(saidBy(e))), view = () => { const h = here(); return { tab: S.tab, v: h.v === 'video' && A.blind === h.id ? null : h.v, id: h.id, step: h.step }; };

  /* ---------- the place beside the page ---------- */

  const root = document.createElement('aside'); root.id = 'agent'; root.setAttribute('aria-label', 'Claude'); root.hidden = true;
  root.addEventListener('keydown', e => { if (e.key !== 'Escape' || S.sheet) return; e.stopPropagation(); if (A.over && narrow()) flip(false); else e.target.blur?.(); });
  const wide = () => A.free ?? Math.round(Math.max(MIN, Math.min(MAX, A.width, narrow() ? innerWidth - 80 : innerWidth - PAGE)));
  // The pages ask how wide the window is. Beside the column they have less, so their limits move by as much
  const limits = new Map(); let moved = 0;
  function shift(by) {
    if (by === moved) return; moved = by;
    if (!limits.size) for (const s of document.styleSheets) for (const r of s.cssRules) if (r instanceof CSSMediaRule && /-width:\s*([7-9]\d\d|\d{4})px/.test(r.media.mediaText)) limits.set(r, r.media.mediaText);
    for (const [r, was] of limits) r.media.mediaText = was.replace(/(-width:\s*)(\d+)px/g, (all, a, n) => +n < 700 ? all : `${a}${+n + by}px`);
  }
  function place() { const on = shows(), dock = on && !narrow(), w = wide(), html = document.documentElement; html.classList.toggle('with-agent', dock); html.classList.toggle('agent-over', on && !dock); html.style.setProperty('--chat', (on ? w : 0) + 'px'); root.hidden = !on; shift(dock ? w : 0); }
  // Until it is out it slides, what the spring overshoots becomes width
  const drawn = w => { const l = []; for (let k = 0, q = .38, z = .5, o = 2 * Math.PI / q, d = o * Math.sqrt(1 - z * z); k <= 40; k++) { const t = k / 40 * .9, x = k === 40 ? 0 : Math.exp(-z * o * t) * (Math.cos(d * t) + z * o / d * Math.sin(d * t)); l.push({ transform: x > 0 ? `translateX(${(x * w).toFixed(2)}px)` : `scaleX(${(1 - x * .32).toFixed(4)})` }); } return l; };
  function flip(to) {
    const on = shows(), next = to ?? !on; if (next === on) return; const from = root.getBoundingClientRect(), leaf = on && !calm.matches && !document.hidden ? root.firstElementChild?.cloneNode(true) : null, back = !next && root.contains(document.activeElement);
    if (narrow()) A.over = next; else A.open = next; keep(); draw(); if (next) document.getElementById('agent-in')?.focus({ preventScroll: true }); else if (back) document.querySelector('.strip-agent')?.focus(); if (calm.matches || document.hidden) return;
    // A drawer: it shoots out, stretches a little against its rail and settles. Its rail is the edge of the window, so there is never a gap
    if (next) root.firstElementChild?.animate(drawn(root.offsetWidth), { duration: 900 });
    else if (leaf) { const gone = document.createElement('div'); gone.className = 'agent-gone gone'; gone.inert = true; gone.style.cssText = `left:${from.x}px;top:${from.y}px;width:${from.width}px;height:${from.height}px`; for (const x of leaf.querySelectorAll('[id]')) x.removeAttribute('id'); gone.append(leaf); document.body.append(gone); leaf.querySelector('.ag-talk')?.scrollTo(0, 1e6); const off = () => gone.remove(); gone.animate([{ transform: 'none' }, { transform: 'scaleX(1.035)', offset: .3, easing: 'cubic-bezier(.5, 0, .9, .4)' }, { transform: `translateX(${from.width + 60}px)` }], { duration: 340, easing: 'ease-out', fill: 'forwards' }).finished.then(off, off); }
    if (!narrow()) { const main = document.getElementById('main'); if (main) Bubbly.beads(main).filter(b => b.y - main.scrollTop < main.clientHeight && b.y + b.h > main.scrollTop).forEach((b, k) => b.e.animate([{ translate: `${(next ? 1 : -1) * (22 + Math.min(k, 9) * 5)}px 0` }, { translate: '0 0' }], { duration: 900, easing: Bubbly.soft })); }
  }
  addEventListener('resize', () => { if (!narrow()) A.over = false; if (!S.phone) { place(); paint(); } });
  let back = null;
  function Grip() {
    const set = w => { A.width = Math.max(MIN, Math.min(MAX, Math.round(w))); place(); paint(); }, most = () => Math.min(MAX, narrow() ? innerWidth - 80 : innerWidth - PAGE);
    // Beyond its limits it stretches like rubber and springs back when it is let go
    const loose = w => { const hi = Math.max(MIN, most()), over = w > hi ? w - hi : w < MIN ? w - MIN : 0; A.free = over && !calm.matches ? Math.round((over > 0 ? hi : MIN) + Motion.rubber(over, 90)) : null; A.width = Math.max(MIN, Math.min(MAX, Math.round(w))); place(); paint(); };
    const hold = e => { if (e.button) return; e.preventDefault(); back?.stop(); const el = e.currentTarget, off = new AbortController(), o = { signal: off.signal }, speed = Motion.track(); let next = null, x = 0; el.setPointerCapture(e.pointerId); document.documentElement.classList.add('agent-pull');
      const end = () => {
        off.abort(); cancelAnimationFrame(next); document.documentElement.classList.remove('agent-pull'); if (!x) return; loose(innerWidth - x); const at = wide(), v = A.free ? 0 : Math.max(-900, Math.min(900, -speed.v)); A.free = null; A.width = wide(); keep(); const to = A.width; if (calm.matches || (at === to && Math.abs(v) < 60)) { place(); paint(); return; }
        back = Motion.spring(at, { rest: .4, on: w => { A.free = Math.round(w); place(); } }).to(to, { response: .4, damping: .42, velocity: v, done: () => { A.free = null; place(); paint(); } });
      };
      el.addEventListener('pointermove', q => { x = q.clientX; speed.add(x, q.timeStamp); next ||= requestAnimationFrame(() => { next = null; loose(innerWidth - x); }); }, o); el.addEventListener('pointerup', end, o); el.addEventListener('pointercancel', end, o); };
    return html`<div class="ag-grip" role="separator" aria-orientation="vertical" aria-label="Breite" tabindex="0" aria-valuemin=${MIN} aria-valuemax=${MAX} aria-valuenow=${wide()} onPointerDown=${hold} onDblClick=${() => { set(WIDE); keep(); }}
      onKeyDown=${e => { const d = { ArrowLeft: 20, ArrowRight: -20 }[e.key]; if (d) { e.preventDefault(); set(wide() + d); keep(); } }} />`;
  }

  /* ---------- what is written ---------- */

  // Markdown becomes elements, never markup: whatever is not known here stays text. Links only go to https, into the browser, and show where they lead
  const goes = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password ? x : null; } catch { return null; } };
  const Way = ({ to, children }) => { const u = goes(to), said = String(children); return !u ? children : html`<a href=${u.href} title=${u.href} rel="noreferrer" onClick=${e => { e.preventDefault(); zentrale.open(to).catch(x => toast(saidBy(x))); }}>${children}</a>${!said.includes(u.host) && html`<small> (${u.host})</small>`}`; };
  const INLINE = /`([^`\n]+)`|!?\[([^\]\n]{1,400})\]\(([^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\)|\*\*(?=\S)([^\n]*?\S)\*\*|(?<![\w*])\*(?=[^\s*])([^*\n]*[^\s*])\*(?![\w*])|(?<!\w)_(?=[^\s_])([^_\n]*[^\s_])_(?!\w)|https:\/\/[^\s<>()[\]"'`]*[^\s<>()[\]"'`.,;:!?*_]/g;
  function words(t, deep = 0) {
    if (deep > 3) return t; const out = []; let at = 0;
    for (const m of t.matchAll(INLINE)) { if (m.index > at) out.push(t.slice(at, m.index)); at = m.index + m[0].length; out.push(m[1] != null ? html`<code>${m[1]}</code>` : m[2] != null ? html`<${Way} to=${m[3]}>${m[2]}</${Way}>` : m[4] != null ? html`<b>${words(m[4], deep + 1)}</b>` : m[5] != null || m[6] != null ? html`<em>${words(m[5] ?? m[6], deep + 1)}</em>` : html`<${Way} to=${m[0]}>${m[0]}</${Way}>`); }
    if (at < t.length) out.push(t.slice(at)); return out;
  }
  function marks(text) {
    const l = String(text || '').split('\n'), out = [], ITEM = /^(\s*)(?:[-*•+]|(\d{1,4})[.)])\s+(.*)$/, cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()), odd = x => /^\s*(```|#{1,6}\s|>)/.test(x) || ITEM.test(x) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(x);
    for (let k = 0; k < l.length;) {
      const x = l[k]; let m; if (!x.trim()) { k++; continue; }
      if (/^\s*```/.test(x)) { const c = []; for (k++; k < l.length && !/^\s*```\s*$/.test(l[k]); k++) c.push(l[k]); k++; out.push(html`<pre><code>${c.join('\n')}</code></pre>`); continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(x)) { out.push(html`<hr />`); k++; continue; }
      if ((m = /^\s*#{1,6}\s+(.*)$/.exec(x))) { out.push(html`<h4>${words(m[1].replace(/\s+#+$/, ''))}</h4>`); k++; continue; }
      if (/^\s*>/.test(x)) { const c = []; for (; k < l.length && /^\s*>/.test(l[k]); k++) c.push(l[k].replace(/^\s*>\s?/, '')); out.push(html`<blockquote>${words(c.join(' '))}</blockquote>`); continue; }
      if (x.includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/.test(l[k + 1] || '')) { const head = cells(x), rows = []; for (k += 2; k < l.length && l[k].includes('|') && l[k].trim(); k++) rows.push(cells(l[k])); out.push(html`<div class="ag-table"><table><thead><tr>${head.map(c => html`<th>${words(c)}</th>`)}</tr></thead><tbody>${rows.map(r => html`<tr>${head.map((_, n) => html`<td>${words(r[n] || '')}</td>`)}</tr>`)}</tbody></table></div>`); continue; }
      if (ITEM.test(x)) { const c = [], num = ITEM.exec(x)[2] != null; while (k < l.length) { if ((m = ITEM.exec(l[k]))) c.push([Math.min(3, m[1].length >> 1), m[2], m[3]]); else if (l[k].trim() && /^\s+/.test(l[k])) c.at(-1)[2] += ' ' + l[k].trim(); else if (l[k].trim() || !ITEM.test(l[k + 1] || '')) break; k++; } out.push(html`<ul class=${num ? 'num' : ''}>${c.map(([d, n, t]) => html`<li style=${d ? `margin-left:${d * 16}px` : null}><i aria-hidden=${n ? null : 'true'}>${n ? n + '.' : ''}</i><span>${words(t)}</span></li>`)}</ul>`); continue; }
      const c = [x]; for (k++; k < l.length && l[k].trim() && !odd(l[k]); k++) c.push(l[k]); out.push(html`<p>${c.map((t, n) => html`${n > 0 && html`<br />`}${words(t.trim())}`)}</p>`);
    }
    return out;
  }
  const Written = ({ text }) => useMemo(() => marks(text), [text]);

  /* ---------- proposals ---------- */

  const DO = { idee: 'Neue Idee', termin: 'Termin', titel: 'Titel', notiz: 'Notiz', beschreibung: 'Beschreibung' }, day = d => d ? when(d, true) : 'TBD';
  function Proposal({ c, m, a }) {
    const i = item(a.do === 'idee' ? a.made : a.video), ch = chan(a.channel), chs = (a.chs || []).map(chan).filter(Boolean), back = () => does('undo', c.id, m.id, a.id);
    const take = () => ask('take', c.id, m.id, a.id, { long: tasksFor('long'), clip: tasksFor('short') }).then(ok => ok && toast('Übernommen', back), e => toast(saidBy(e)));
    return html`<section class=${'ag-card ' + a.state} aria-label=${`Vorschlag: ${DO[a.do]}`}>
      <p class="ag-what">${DO[a.do]}${a.do !== 'idee' && a.do !== 'titel' && html`<span>${i ? i.title : 'Eintrag gelöscht'}</span>`}</p>
      ${a.do === 'idee' && html`<h3>${a.title}</h3>${a.premise && html`<p>${a.premise}</p>`}<p class="ag-low">${ch && html`<${Mark} p=${ch.p} s=${15} />`}${[ch && (a.kind === 'clip' ? oneOf(ch.p) : 'Video'), day(a.date)].filter(Boolean).join(', ')}</p>`}
      ${a.do === 'titel' && html`<p class="ag-was">${a.was}</p><h3>${a.title}</h3>`}
      ${a.do === 'termin' && html`<p class="ag-was">${day(a.was)}</p><h3>${day(a.date)}</h3>${chs.length > 0 && html`<p class="ag-low">${chs.map(x => html`<${Mark} key=${x.id} p=${x.p} s=${15} />`)}${chs.map(tabName).join(', ')}</p>`}`}
      ${(a.do === 'notiz' || a.do === 'beschreibung') && html`<p class="ag-long" tabindex="0">${a.note || a.desc}</p>${a.was && a.state === 'open' && html`<p class="ag-low">Ersetzt, was dort steht.</p>`}`}
      <footer>${a.state === 'open' ? html`<button class="pill small" onClick=${take}>Übernehmen</button><button class="pill small ghost" onClick=${() => does('drop', c.id, m.id, a.id)}>Verwerfen</button>`
        : a.state === 'stale' ? html`<span>Passt nicht mehr</span>` : html`<span>${a.state === 'taken' && html`<${Icon} n="check" s=${15} />`}${a.state === 'taken' ? 'Übernommen' : 'Verworfen'}</span><button class="quiet" onClick=${back}>Rückgängig</button>${a.state === 'taken' && i && html`<button class="quiet" onClick=${() => openVideo(i.id)}>Öffnen</button>`}`}</footer></section>`;
  }

  /* ---------- who answers ---------- */

  const FAMILY = { fable: ['Fable', 'Am stärksten, verbraucht mehr'], opus: ['Opus', 'Klug, für fast alles'], sonnet: ['Sonnet', 'Schnell und stark'], haiku: ['Haiku', 'Am schnellsten'] };
  // How long it thinks before it answers. Google knows only the first three
  const EFFORT = [['low', 'Schnell'], ['medium', 'Normal'], ['high', 'Gründlich'], ['xhigh', 'Sehr gründlich'], ['max', 'Maximal']];
  // Through whom a Claude would answer, as decided on the Mac (way in main/engine/agent.js)
  const through = () => { const e = S.engine; return e.writer?.by === 'claude' && e.claude?.on ? 'claude' : e.abo?.on ? 'abo' : e.claude?.on ? 'claude' : null; };
  const googles = () => S.engine.writer?.names?.[S.engine.writer.best] || 'Gemini';
  const claudes = () => { const w = through(); return (S.engine.models || []).filter(x => w && (x.family !== 'fable' || w === 'abo' && S.engine.abo.fable)); }; // Fable only where the subscription has it
  const choice = () => [...claudes().map(x => x.key), ...(S.engine.gemini?.on ? ['gemini'] : [])];
  const model = () => { const l = choice(); return l.includes(A.model) ? A.model : writerPlace() === 'gemini' && l.includes('gemini') ? 'gemini' : l.includes('opus') ? 'opus' : l[0]; };
  const chosen = m => S.engine.models?.find(x => x.key === m), level = e => EFFORT.findIndex(x => x[0] === e);
  const efforts = () => model() === 'gemini' ? EFFORT.slice(0, 3) : chosen(model())?.few ? EFFORT.filter(x => x[0] !== 'xhigh') : EFFORT, effort = () => { const k = level(A.effort); return efforts().findLast(x => level(x[0]) <= (k < 0 ? 1 : k)); }; // what a model does not know becomes the next lower one
  const named = m => m === 'gemini' ? googles() : (x => x && `${FAMILY[x.family][0]} ${x.version}`)(chosen(m));
  const who = () => model() === 'gemini' ? 'Gemini' : 'Claude';
  // The slider as in Claude: a dot for every step, coloured up to where it stands. The real one lies unseen above it, so mouse, keys and VoiceOver work as always
  const Deep = ({ l, now, onPick }) => { const k = l.findIndex(x => x[0] === now), z = l.length - 1; return html`<div class="ag-slide" style=${`--k:${k / z}`}><i />${l.map((x, n) => html`<span key=${x[0]} class=${n <= k ? 'on' : ''} style=${`--k:${n / z}`} />`)}<b />
    <input id="ag-deep" type="range" min="0" max=${z} step="1" value=${k} aria-valuetext=${l[k][1]} onInput=${e => onPick(l[+e.currentTarget.value][0])} /></div>`; };
  function Models() {
    const { open, by, close, flip, room } = usePop(), now = model(), l = choice(), way = through(), g = QUOTA.abo(), [old, setOld] = useState(false), [deep, says] = effort(), pick = x => { Object.assign(A, x); keep(); paint(); }; // stays open, there are two things to choose
    const one = (m, name, about) => html`<button type="button" role="menuitemradio" key=${m} data-first=${m === now} aria-checked=${m === now} onClick=${() => pick({ model: m })}><span><b>${name}</b>${about}</span>${m === now && html`<${Icon} n="check" s=${16} />`}</button>`;
    return html`<span ...${room}><button type="button" class="ag-model" ref=${by} aria-haspopup="menu" aria-expanded=${open} aria-label=${`Modell: ${named(now)}, Denktiefe: ${says}`} onClick=${() => { setOld(!!chosen(now)?.old); flip(); }}><span>${named(now)}</span><i>${says}</i><${Icon} n="caret-down" s=${12} /></button>
      ${open && html`<${Pop} by=${by} label="Modell und Denktiefe" cls="ag-pop" onClose=${() => close()}>${way && html`<div role="menu"><p>${way === 'abo' ? `Dein Claude-Abo${g?.share ? ', gerade ausgeschöpft' : ''}` : `Mit deinem Schlüssel, ${QUOTA.claude()?.says || ''}`}</p>${claudes().filter(x => x.old === old).map(x => one(x.key, named(x.key), !old && FAMILY[x.family][1]))}
          <button type="button" class="ag-turn" key="turn" onClick=${() => setOld(!old)}>${old && html`<${Icon} n="caret-left" s=${12} />`}<span>${old ? 'Neueste Modelle' : 'Ältere Modelle'}</span>${!old && html`<${Icon} n="caret-right" s=${12} />`}</button></div>`}${l.includes('gemini') && html`<div role="menu"><p>Google, kostenlos</p>${one('gemini', googles(), null)}</div>`}
        <div class="ag-deep"><p><label for="ag-deep">Denktiefe</label><output for="ag-deep">${says}</output></p><${Deep} l=${efforts()} now=${deep} onPick=${e => pick({ effort: e })} /><p aria-hidden="true"><span>Schneller</span><span>Klüger</span></p></div></${Pop}>`}</span>`;
  }

  /* ---------- moving about ---------- */

  const read = id => ask('get', id).then(c => { A.data[id] = c; if (c.live != null) A.live[id] = c.live; paint(); }, () => { delete A.data[id]; if (A.chat === id) { A.chat = null; keep(); } paint(); });
  function open(id, into = null) { Object.assign(A, { edit: null, chat: id, view: 'chat', into: id ? null : into }); keep(); if (id && !A.data[id]) read(id); paint(); document.getElementById('agent-in')?.focus({ preventScroll: true }); }
  const key = () => A.chat || 'neu';
  async function send(text = A.text[key()] || '') {
    const t = text.trim(), k = key(), m = model(); if (!t || !m || A.data[A.chat]?.live != null || A.sending) return;
    if (/^\/(modell?|effort|denktiefe)\b/i.test(t)) { A.text[k] = ''; paint(); document.querySelector('.ag-model[aria-expanded="false"]')?.click(); return; } // as one knows it from Claude Code
    A.sending = true; A.text[k] = '';
    try { const id = await ask('send', A.chat, { text: t, model: m, effort: effort()[0], project: A.into, here: view() }); if (!A.chat && k === 'neu') { A.chat = id; A.into = null; keep(); } } catch (e) { A.text[k] = t; toast(saidBy(e)); }
    A.sending = false; paint();
  }
  const remove = c => { does('remove', c.id).then(() => toast('Gespräch gelöscht', () => does('remove', c.id, false).then(() => open(c.id)))); if (A.chat === c.id) { A.chat = null; keep(); } delete A.data[c.id]; paint(); };

  /* ---------- the chat ---------- */

  function Fault({ c, m }) {
    const e = m.error, fix = ['login', 'money', 'limit', 'quota'].includes(e.kind) && e.service, on = S.engine[e.service]?.on;
    return html`<div class="ag-bad" role="alert"><p>${e.text}</p>${m === c.messages.at(-1) && html`<footer>${fix && html`<button class="pill small" onClick=${() => openSheet({ type: 'connect', p: e.service })}>${e.kind === 'login' && !on ? 'Verbinden' : 'Beheben'}</button>`}<${Again} c=${c} /></footer>`}</div>`;
  }
  const how = () => ({ model: model(), effort: effort()[0], here: view() }), again = (c, whole) => does('again', c.id, { ...how(), whole });
  const Again = ({ c }) => model() && html`<button class="pill small ghost" onClick=${() => again(c)}>Noch einmal</button>`;
  // Claude's sign, or Google's when it answers
  const Spark = ({ s, busy }) => html`<span class=${'ag-spark' + (busy ? ' busy' : '')}><${Sign} p=${model() === 'gemini' ? 'gemini' : 'claude'} s=${s} /></span>`;
  const Bit = ({ n, label, onClick }) => html`<button type="button" class="ag-bit" aria-label=${label} title=${label} onClick=${onClick}><${Icon} n=${n} s=${16} /></button>`;
  function Copied({ text }) {
    const [did, set] = useState(false), t = useRef(); useEffect(() => () => clearTimeout(t.current), []);
    return html`<${Bit} n=${did ? 'check' : 'copy'} label=${did ? 'Kopiert' : 'Kopieren'} onClick=${() => zentrale.copy(text).then(() => { set(true); clearTimeout(t.current); t.current = setTimeout(() => set(false), 1600); }, say)} />`;
  }
  // The person's last message, open to be put differently
  function Rewrite({ c, m }) {
    const [t, set] = useState(m.text), ref = useRef(), end = () => { A.edit = null; paint(); document.getElementById('agent-in')?.focus({ preventScroll: true }); };
    const go = e => { e?.preventDefault(); if (t.trim()) ask('edit', c.id, { text: t, ...how() }).then(end, x => toast(saidBy(x))); };
    useLayoutEffect(() => { const e = ref.current; e.focus(); e.setSelectionRange(e.value.length, e.value.length); }, []);
    return html`<form class="ag-in ag-re" onSubmit=${go}><label class="sr" for="agent-re">Nachricht ändern</label><textarea id="agent-re" ref=${ref} rows="1" maxlength="8000" value=${t} onInput=${e => set(e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) go(e); }} />
      <footer><button type="button" class="pill small ghost" onClick=${end}>Abbrechen</button><button class="pill small" disabled=${!t.trim()}>Senden</button></footer></form>`;
  }
  // How long it has been thinking, once that is worth saying
  function Thinks({ c }) {
    const [, tick] = useState(0), s = Math.round((Date.now() - c.at) / 1000); useEffect(() => { const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, []);
    return html`<p class="thinks" role="status"><${Spark} s=${22} busy /><span>Denkt nach</span>${s > 3 && html`<span aria-hidden="true">${s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`}</span>`}</p>`;
  }
  // Whether the last exchange can still be done differently: not while it answers, and not when something of it already counts
  const loose = c => c.live == null && model() && !c.messages.at(-1)?.actions?.some(a => a.state === 'taken');
  function Said({ c, m, before }) {
    const last = m === c.messages.at(-1);
    if (m.who === 'ich') return A.edit === m.id ? html`<${Rewrite} c=${c} m=${m} />` : html`<article class="ag-me"><p>${m.text}</p><footer class="ag-foot"><time>${fTime(m.at)}</time>${m === c.messages.findLast(x => x.who === 'ich') && loose(c) && html`<${Bit} n="pencil-simple" label="Ändern" onClick=${() => { A.edit = m.id; paint(); }} />`}<${Copied} text=${m.text} /></footer></article>`;
    if (m.error) return html`<${Fault} c=${c} m=${m} />`;
    return html`<article class="ag-it">${m.text && html`<div class="ag-md"><${Written} text=${m.text} /></div>`}
      ${m.actions?.map(a => html`<${Proposal} key=${a.id} c=${c} m=${m} a=${a} />`)}${m.lost > 0 && html`<p class="ag-low">${m.lost > 1 ? `${m.lost} Vorschläge passten nicht und sind weggefallen.` : 'Ein Vorschlag passte nicht und ist weggefallen.'}</p>`}
      ${m.stopped ? html`<footer class="ag-end"><span>Angehalten</span>${last && html`<${Again} c=${c} />`}</footer>` : html`<footer class=${'ag-foot' + (last || before && before !== m.by ? ' stay' : '')}><${Copied} text=${m.text} />${last && loose(c) && html`<${Bit} n="arrow-clockwise" label="Neu antworten" onClick=${() => again(c, true)} />`}<span>${(m.by || '').replace(/^Claude /, '')}</span></footer>`}</article>`;
  }
  // What one could ask, from where one is, each with a sign
  function hints() {
    const i = here().v === 'video' && item(here().id); if (i) return i.state === 'online' ? [['chart-line-up', 'Was lerne ich aus diesem Video?'], ['lightbulb', 'Welche Idee passt als Nächstes?']] : [['pencil-simple', 'Finde einen stärkeren Titel'], ['list-checks', 'Was fehlt diesem Video noch?']];
    const own = D().items.filter(i => i.state !== 'online'); if (sectionNow() === 'plan') return [['calendar-blank', 'Verteile meine Ideen auf die nächsten Wochen'], ['list-checks', 'Ist mein Plan zu schaffen?']]; if (sectionNow() === 'analyse') return [['chart-line-up', 'Wie laufen meine Kanäle?'], ['magic-wand', 'Was sollte ich ändern?']];
    return own.length ? [['list-checks', 'Woran soll ich heute arbeiten?'], ['lightbulb', 'Schlag mir drei neue Ideen vor'], ['calendar-blank', 'Ist mein Plan zu schaffen?']] : [['lightbulb', 'Schlag mir drei Ideen vor'], ['list-checks', 'Womit fange ich an?']];
  }
  function Talk({ c }) {
    const box = useRef(), low = useRef(true), [far, setFar] = useState(false), n = c.messages.length, live = c.live != null ? A.live[c.id] || '' : null, waits = live == null && c.messages.at(-1)?.who === 'ich'; let by = null;
    useEffect(() => { const e = box.current, o = new ResizeObserver(() => { if (low.current) e.scrollTop = e.scrollHeight; }); o.observe(e); return () => o.disconnect(); }, []); // the field below it grows and shrinks
    useLayoutEffect(() => { low.current = true; }, [c.id, n]);
    useLayoutEffect(() => { const e = box.current; if (low.current) e.scrollTop = e.scrollHeight; }, [c.id, n, live]);
    return html`<div class="ag-stage"><div class="ag-talk" ref=${box} tabindex="-1" onScroll=${e => { const x = e.currentTarget; const d = x.scrollHeight - x.scrollTop - x.clientHeight; low.current = d < 40; setFar(d > 160); }}>
      ${c.messages.map(m => { const was = by; if (m.by) by = m.by; return html`<${Said} key=${m.id} c=${c} m=${m} before=${was} />`; })}
      ${live != null && (live ? html`<article class="ag-it" aria-busy="true"><div class="ag-md"><${Written} text=${live} /></div><${Spark} s=${20} busy /></article>` : html`<${Thinks} c=${c} />`)}
      ${waits && html`<div class="ag-end"><span>Keine Antwort bekommen</span><${Again} c=${c} /></div>`}</div>
      ${far && html`<button type="button" class="ag-down" aria-label="Zum Ende" title="Zum Ende" onClick=${() => box.current.scrollTo({ top: box.current.scrollHeight, behavior: calm.matches ? 'auto' : 'smooth' })}><${Icon} n="arrow-down" s=${17} /></button>`}</div>`;
  }
  function Box() {
    const k = key(), text = A.text[k] || '', busy = A.data[A.chat]?.live != null, i = here().v === 'video' && item(here().id), off = i && A.blind === i.id;
    return html`<form class="ag-in" onSubmit=${e => { e.preventDefault(); busy ? does('stop', A.chat) : send(); }}><label class="sr" for="agent-in">Nachricht an ${who()}</label>
      ${i && html`<button type="button" class="ag-sees" aria-pressed=${!off} title=${off ? 'Wieder mitgeben' : `${who()} liest dieses Video mit. Klicken, um es wegzulassen`} onClick=${() => { A.blind = off ? null : i.id; paint(); }}><${Icon} n=${off ? 'plus' : 'eye'} s=${14} /><span>${i.title || 'Ohne Titel'}</span></button>`}
      <textarea id="agent-in" rows="1" maxlength="8000" placeholder=${A.chat ? 'Antworten' : 'Wie kann ich dir helfen?'} value=${text} onInput=${e => { A.text[k] = e.currentTarget.value; paint(); }} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) send(); } const c = A.data[A.chat], m = c?.messages.findLast(x => x.who === 'ich'); if (e.key === 'ArrowUp' && !text && m && loose(c)) { e.preventDefault(); A.edit = m.id; paint(); } }} />
      <footer><${Models} />${busy ? html`<button class="round ag-go" aria-label="Anhalten" title="Anhalten"><${Icon} n="stop-fill" s=${14} /></button>` : html`<button class="round ag-go" aria-label="Senden" title="Senden" disabled=${!text.trim()}><${Icon} n="arrow-up" s=${18} /></button>`}</footer></form>`;
  }
  const Missing = () => html`<div class="ag-off"><p>Verbinde dein Claude-Abo, dann kannst du hier mit Claude über alles reden, was in der Zentrale steht.</p><button class="pill small" onClick=${() => openSheet({ type: 'connect', p: 'abo' })}>Verbinden</button></div>`;

  // A name that can be changed where it stands
  function Name({ value, label, onSet, edit, onDone }) {
    const [t, setT] = useState(value), end = ok => { onDone(); if (ok && t.trim() && t.trim() !== value) onSet(t.trim()); }, ref = useRef(), over = useRef(false);
    useLayoutEffect(() => { if (edit) { over.current = false; setT(value); ref.current?.focus(); ref.current?.select(); } }, [edit]); if (!edit) return null;
    return html`<input ref=${ref} aria-label=${label} maxlength="80" value=${t} onInput=${e => setT(e.currentTarget.value)} onBlur=${() => { if (!over.current) { over.current = true; end(true); } }} onKeyDown=${e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); over.current = true; end(e.key === 'Enter'); } }} />`;
  }
  const Sq = ({ n, label, ...x }) => html`<button type="button" class="ag-b" aria-label=${label} title=${label} ...${x}><${Icon} n=${n} s=${19} /></button>`;
  const Shut = () => narrow() && html`<${Sq} n="x" label="Schließen" onClick=${() => flip(false)} />`;
  function More({ c, onName }) {
    const { open, by, close, flip, room } = usePop(), to = p => { close(true); does('move', c.id, p); }, here = A.chats.find(x => x.id === c.id)?.project || null;
    return html`<span ...${room}><button type="button" class="ag-b" ref=${by} aria-label="Mehr" title="Mehr" aria-haspopup="menu" aria-expanded=${open} onClick=${flip}><${Icon} n="dots-three" s=${20} /></button>
      ${open && html`<${Pop} by=${by} label="Gespräch" cls="ag-pop" onClose=${() => close()}><div role="menu"><button type="button" role="menuitem" data-first onClick=${() => { close(); onName(); }}><${Icon} n="pencil-simple" s=${17} />Umbenennen</button><button type="button" role="menuitem" onClick=${() => { close(); remove(c); }}><${Icon} n="trash" s=${17} />Löschen</button></div>
        <div role="menu"><p>Projekt</p>${A.projects.map(p => html`<button type="button" role="menuitemradio" key=${p.id} aria-checked=${p.id === here} onClick=${() => to(p.id === here ? null : p.id)}><${Icon} n="folder-simple" s=${17} /><span>${p.name}</span>${p.id === here && html`<${Icon} n="check" s=${16} />`}</button>`)}<button type="button" role="menuitem" onClick=${() => { close(); ask('project', null, {}).then(p => does('move', c.id, p).then(() => project(p, true))); }}><${Icon} n="folder-simple-plus" s=${17} />Neues Projekt</button></div></${Pop}>`}</span>`;
  }
  const greets = () => { const h = new Date().getHours(); return h < 5 ? 'Noch wach?' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend'; }, lately = c => dayDiff(c.at) === 0 ? fTime(c.at) : dayDiff(c.at) === -1 ? 'Gestern' : fShort(c.at);
  function ChatView() {
    const c = A.chat && A.data[A.chat], [edit, setEdit] = useState(false), p = A.projects.find(p => p.id === (c ? A.chats.find(x => x.id === c.id)?.project : A.into)), any = choice().length > 0, late = c || A.chat ? [] : A.chats.filter(x => !p || x.project === p.id).slice(0, 3); useEffect(() => setEdit(false), [A.chat]);
    return html`<header class="ag-head"><${Sq} n="clock-counter-clockwise" label="Alle Gespräche" onClick=${() => { A.view = 'list'; paint(); }} />
        <div class="ag-title">${c ? html`<${Name} value=${c.title} label="Name des Gesprächs" edit=${edit} onDone=${() => setEdit(false)} onSet=${t => does('name', c.id, t)} />${!edit && html`<h2 title=${c.title} onDblClick=${() => setEdit(true)}>${c.title}</h2>`}` : html`<h2>${who()}</h2>`}${p && html`<button type="button" onClick=${() => project(p.id)}>${p.name}</button>`}</div>
        ${c && html`<${Sq} n="note-pencil" label="Neues Gespräch" onClick=${() => open(null, p?.id)} /><${More} c=${c} onName=${() => setEdit(true)} />`}<${Shut} /></header>
      ${c ? html`<${Talk} c=${c} />` : html`<div class="ag-new">${any && !A.chat && html`<div class="ag-hello"><${Spark} s=${38} /><h3>${p ? `Worum geht es bei ${p.name}?` : greets()}</h3><p>${who()} kennt deine Kanäle, Ideen und Termine.</p></div>
        ${late.length > 0 && html`<section class="ag-late"><h4>Zuletzt</h4><ul>${late.map(c => html`<li key=${c.id}><button type="button" onClick=${() => open(c.id)}><${Icon} n="chat-circle" s=${17} /><span>${c.title}</span><time>${lately(c)}</time></button></li>`)}</ul></section>`}
        <ul class="ag-hints">${hints().map(([n, t]) => html`<li key=${t}><button type="button" onClick=${() => send(t)}><${Icon} n=${n} s=${17} /><span>${t}</span></button></li>`)}</ul>`}</div>`}
      ${any ? html`<${Box} />` : html`<${Missing} />`}`;
  }

  /* ---------- all chats, and projects ---------- */

  const Row = ({ c, name }) => html`<li><button type="button" class="ag-row" onClick=${() => open(c.id)}><b>${c.title}</b><span>${c.busy ? 'Antwortet' : [lately(c), name].filter(Boolean).join(', ')}</span></button><button type="button" class="ag-b" aria-label=${`„${c.title}“ löschen`} title="Löschen" onClick=${() => remove(c)}><${Icon} n="trash" s=${17} /></button></li>`;
  const project = (id, fresh) => { A.view = { project: id, fresh }; paint(); };
  function List() {
    const q = A.q.trim(), at = Object.fromEntries(A.projects.map(p => [p.id, p.name])), l = q ? A.chats.filter(c => A.hits?.includes(c.id)) : A.chats, ps = q ? A.projects.filter(p => p.name.toLowerCase().includes(q.toLowerCase())) : A.projects;
    const find = t => { A.q = t; paint(); ask('find', t).then(h => { if (A.q === t) { A.hits = h; paint(); } }, () => {}); };
    return html`<header class="ag-head"><${Sq} n="caret-left" label="Zurück" onClick=${() => { A.view = 'chat'; paint(); }} /><div class="ag-title"><h2>Gespräche</h2></div><${Sq} n="note-pencil" label="Neues Gespräch" onClick=${() => open(null)} /><${Shut} /></header>
      <label class="ag-find"><${Icon} n="magnifying-glass" s=${17} /><span class="sr">Gespräche durchsuchen</span><input id="agent-find" autocomplete="off" placeholder="Suchen" value=${A.q} onInput=${e => find(e.currentTarget.value)} /></label>
      <div class="ag-list">
        ${(ps.length > 0 || !q) && html`<section><h3>Projekte</h3><ul>${ps.map(p => { const n = A.chats.filter(c => c.project === p.id).length; return html`<li key=${p.id}><button type="button" class="ag-row ag-pro" onClick=${() => project(p.id)}><${Icon} n="folder-simple" s=${19} /><b>${p.name}</b><span>${n || ''}</span></button></li>`; })}
          ${!q && html`<li><button type="button" class="ag-row ag-pro new" onClick=${() => ask('project', null, {}).then(id => project(id, true), e => toast(saidBy(e)))}><${Icon} n="folder-simple-plus" s=${19} /><b>Neues Projekt</b></button></li>`}</ul></section>`}
        ${l.length > 0 && html`<section><h3>Gespräche</h3><ul>${l.map(c => html`<${Row} key=${c.id} c=${c} name=${at[c.project]} />`)}</ul></section>`}
        ${q ? !l.length && !ps.length && html`<p class="ag-low">Nichts gefunden für „${q}“.</p>` : !l.length && html`<p class="ag-low">Deine Gespräche stehen später hier.</p>`}</div>`;
  }
  function Project({ p }) {
    const [name, setName] = useState(p.name), [rules, setRules] = useState(p.rules), late = useRef(), l = A.chats.filter(c => c.project === p.id), now = useRef(); now.current = { name, rules };
    const put = () => { clearTimeout(late.current); late.current = null; does('project', p.id, now.current); }, soon = () => { clearTimeout(late.current); late.current = setTimeout(put, 600); };
    useEffect(() => { if (A.view.fresh) { const e = document.getElementById('agent-pro'); e?.focus(); e?.select(); } return () => { if (late.current) put(); }; }, []);
    const drop = () => { clearTimeout(late.current); late.current = null; A.view = 'list'; does('dropProject', p.id).then(() => toast('Projekt gelöscht, die Gespräche bleiben', () => does('dropProject', p.id, false))); };
    return html`<header class="ag-head"><${Sq} n="caret-left" label="Alle Gespräche" onClick=${() => { A.view = 'list'; paint(); }} /><div class="ag-title"><label class="sr" for="agent-pro">Name des Projekts</label><input id="agent-pro" maxlength="80" value=${name} onInput=${e => { setName(e.currentTarget.value); soon(); }} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} onBlur=${() => late.current && put()} /></div><${Sq} n="trash" label="Projekt löschen" onClick=${drop} /><${Shut} /></header>
      <div class="ag-list"><section class="ag-rules"><label for="agent-rules">Anweisungen</label><textarea id="agent-rules" maxlength="6000" placeholder="Was soll Claude in diesem Projekt immer beachten?" value=${rules} onInput=${e => { setRules(e.currentTarget.value); soon(); }} onBlur=${() => late.current && put()} /></section>
        <section><h3>Gespräche</h3><ul>${l.map(c => html`<${Row} key=${c.id} c=${c} />`)}<li><button type="button" class="ag-row ag-pro new" onClick=${() => open(null, p.id)}><${Icon} n="note-pencil" s=${19} /><b>Neues Gespräch</b></button></li></ul></section></div>`;
  }

  /* ---------- drawing ---------- */

  function Column() {
    const p = A.view.project && A.projects.find(p => p.id === A.view.project);
    return html`<${Grip} /><div class="ag">${S.mode === 'demo' ? html`<header class="ag-head"><div class="ag-title"><h2>Claude</h2></div><${Shut} /></header><div class="ag-new" /><div class="ag-off"><p>Claude spricht nur über deine eigenen Einträge, nicht über das Beispiel.</p><button class="pill small" onClick=${() => setMode('own')}>Zu meinen</button></div>`
      : p ? html`<${Project} key=${p.id} p=${p} />` : A.view === 'list' || A.view.project ? html`<${List} />` : html`<${ChatView} />`}</div>`;
  }
  function paint() {
    if (S.phone) return; if (!root.isConnected) { document.body.append(root); Bubbly.watch(root); } place(); if (!shows()) { render(null, root); return; }
    if (S.own.state === 'ok' && !A.asked) { A.asked = true; ask('all').then(x => { Object.assign(A, x); if (A.chat) read(A.chat); paint(); }, () => { A.asked = false; }); }
    render(html`<${Column} />`, root);
  }
  zentrale.on('agent', x => {
    if (x.live) A.live[x.live.id] = x.live.text; if (x.chats) { A.chats = x.chats; A.projects = x.projects; }
    if (x.chat) { const { id } = x.chat; if (x.chat.live == null) delete A.live[id]; if (A.data[id] || A.chat === id || A.sending) A.data[id] = x.chat; }
    if (x.chats && !A.chats.some(c => c.id === A.chat) && !A.sending) { A.chat = null; keep(); } if (!x.live || x.live.id === A.chat) paint();
  });
  const Button = () => { const on = shows(); return html`<button class="strip-btn strip-agent" aria-label="Claude" title=${`Claude ${on ? 'ausblenden' : 'einblenden'} ( ⌘ J )`} aria-expanded=${on} aria-controls="agent" onClick=${() => flip()}><${Icon} n=${on ? 'side-panel-fill' : 'side-panel'} s=${18} /></button>`; };
  return { paint, flip, Button, marks, state: A };
})();
