// The Create page of a channel: its profile, a conversation in which ideas come about, and what is being worked on.

/* ---------- something new ---------- */

// What a channel can get, in the words of its platform. An idea becomes what the channel lives on.
const oneOf = p => ({ Shorts: 'Short', Reels: 'Reel', Clips: 'Clip', Videos: 'Clip' })[PLATFORMS[p].clip] || PLATFORMS[p].clip;
const mainOf = c => c && !PLATFORMS[c.p].wide ? 'clip' : 'long';
const kindsFor = c => [['idea', 'Idee'], ['clip', c ? oneOf(c.p) : 'Clip'], ...(mainOf(c) === 'long' ? [['long', 'Video']] : [])];

// The one way in. An idea is kept, a clip or video opens on its work page. Without a date of the person's own it is TBD.
// On the channel's own page the idea is answered right there (Talk), from anywhere else it is only said that it is kept
function makeItem({ title, kind, c, from, date }) {
  const idea = kind === 'idea', o = addItem({ title, kind: idea ? mainOf(c) : kind, state: idea ? 'idea' : 'work', ch: c?.id, from, date }), h = here(), seen = idea && c && S.tab === c.id && h.v === 'start';
  const p = from && radarPot(o); if (p) { o.pot = p; save(o); }
  if (!idea) { S.sheet = null; if (S.tab === c?.id) h.shelf = 'work'; openVideo(o.id); return; }
  if (S.sheet) closeSheet(); if (!seen) { toast(c ? `Idee für ${tabName(c)} gespeichert` : 'Als Idee gespeichert'); return; }
  h.shelf = 'ideas'; const m = h.make ||= { kind: 'idea' }; m.talk = [...m.talk || [], { id: o.id, text: title }].slice(-3); draw(); if (canEngine() && writes()) pitch(o);
}

// One field as in a messenger, and small below it what the message becomes and when it comes out. For whom is said above it, by the page or the sheet.
// h keeps what is typed and chosen (text, kind, at), so that a tab still has it when one comes back.
function Composer({ c, id, h, from, focus }) {
  const [, again] = useState(0), kinds = kindsFor(c), kind = kinds.some(k => k[0] === h.kind) ? h.kind : h.kind === 'long' ? 'clip' : 'idea', text = h.text || '';
  const put = (k, v) => { h[k] = v; again(n => n + 1); }, send = e => { e.preventDefault(); const title = text.trim(), date = h.at; if (!title) return; h.text = ''; h.at = null; makeItem({ title, kind, c, from, date }); again(n => n + 1); };
  return html`<form class="mk-form" onSubmit=${send}>
    <label class="sr" for=${id}>Worum geht es?</label>
    <div class="grow mk-text"><div aria-hidden="true">${(text || ' ') + '\n'}</div><textarea id=${id} data-focus=${focus} rows="1" autocomplete="off" enterkeyhint="send" placeholder=${from ? 'Dein eigener Dreh' : 'Worum geht es?'} value=${text}
      onInput=${e => put('text', e.currentTarget.value.replace(/\s*\n\s*/g, ' '))} onKeyDown=${e => { if (e.key === 'Enter' && !e.isComposing) send(e); }} /></div>
    <footer>
      <${Seg} label="Was entsteht" value=${kind} options=${kinds} onPick=${v => put('kind', v)} />
      ${c && html`<div class="mk-to"><${Termin} key=${c.id + kind} at=${h.at} ch=${c.id} kind=${kind === 'idea' ? mainOf(c) : kind} label="Wann es erscheint" onPick=${v => put('at', v)}><${Icon} n="calendar-blank" s=${17} />${h.at ? when(h.at, true) : 'TBD'}</${Termin}></div>`}
      <button class="pill light mk-send" disabled=${!text.trim()} aria-label="Erstellen" title="Erstellen"><${Icon} n="arrow-up" s=${20} /></button>
    </footer>
  </form>`;
}

/* ---------- the conversation ---------- */

// What was written stands on the right, on the left the finished card answers, and the titles the engine finds for it. A tap takes one
function Talk({ list, onEnd }) {
  const l = list.map(m => ({ ...m, i: item(m.id) })).filter(m => m.i), end = useRef(), n = useRef(0);
  useEffect(() => { if (l.length > n.current) end.current?.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); n.current = l.length; }, [l.length, l.at(-1)?.id]);
  if (!l.length) return null;
  return html`<section class="talk" aria-label="Unterhaltung"><button class="talk-x" aria-label="Unterhaltung schließen" title="Zu den Ideen legen" onClick=${onEnd}><${Icon} n="x" s=${14} /></button>
    ${l.map(m => html`<div class="talk-m" key=${m.id}><p class="talk-me">${m.text}</p><${Answer} i=${m.i} /></div>`)}<i ref=${end} class="talk-end" /></section>`;
}
function Answer({ i }) {
  const on = canEngine(), r = on && workOf(i).titles?.[0], j = on && jobFor(i, 'titles'), done = on && jobsOf(i, 'idee').some(j => j.state === 'ready');
  useEffect(() => { if (done) please('jobs', 'seen', i.id, 'idee'); }, [done, i.id]);
  return html`<div class=${'talk-z' + (i.kind === 'clip' ? ' v' : '')} role="status"><${IdeaCard} i=${i} start />
    ${on && html`<div class="talk-t">${r && html`<p>Welcher Titel passt?</p><ul>${r.list.map(x => { const has = i.title === x.title; return html`<li key=${x.id}><button aria-pressed=${has} title=${x.say} onClick=${() => !has && takeTitle(i, x)}><span>${x.title}</span>${has ? html`<${Icon} n="check" s=${17} />` : html`<b title="Catching Score">${x.score}</b>`}</button></li>`; })}</ul>`}
      ${j ? html`<${JobLine} j=${j} />` : !r && html`<${Pen} label="Titel vorschlagen lassen" says="Titel vorschlagen" onClick=${() => pitch(i)} />`}</div>`}</div>`;
}

/* ---------- the page ---------- */

// Read like the profile on the platform itself: whose it is, its tabs, and below them the pictures
function Create({ c }) {
  const h = here(), all = scoped(), m = h.make ||= { kind: 'idea' }, now = h.shelf || 'ideas', talk = now === 'ideas' && m.talk || [];
  // Whoever goes to another channel has finished talking, what was said lies with the ideas
  useEffect(() => () => { if (S.tab !== c.id) { const x = S.at[c.id]?.make; if (x) delete x.talk; } }, []);
  return html`<div class=${'page start make in-' + c.p}>
    <${Bio} c=${c} />
    <${ShelfTabs} c=${c} all=${all} now=${now} onPick=${v => { if (v !== now) act(() => { h.shelf = v; delete h.many; }); }} />
    ${now !== 'online' && html`<div class="mk-chat"><${Talk} list=${talk} onEnd=${() => { delete m.talk; draw(); }} /><section class="mk-box" aria-label="Neu"><${Composer} c=${c} id="make-in" h=${m} /></section></div>`}
    <${Shelves} key=${now} c=${c} now=${now} not=${talk.map(x => item(x.id))} />
  </div>`;
}

/* ---------- what is being made ---------- */

function due(i, brief) {
  const p = nextPost(i); if (!p) return 'TBD'; if (p.at > iso(new Date())) return when(p.at, !brief);
  const n = dayDiff(p.at); return `Überfällig seit ${n === 0 ? `${fTime(p.at)} Uhr` : n === -1 ? 'gestern' : `dem ${fDate(p.at)}`}`;
}
const goOf = i => stepNow(i)?.go || 'Veröffentlichen';

// The most urgent one is large and leads into every step, the others are one line each. A video without a picture has its title there, so it is not said twice.
function GoOn({ list: [i, ...rest] }) {
  const clip = i.kind === 'clip', bare = !i.cover && !clip, [some, end] = useSome('work', rest, 24);
  return html`<section class="mk-on" aria-label="In Arbeit">
    <article class=${'mk-next lit' + (clip ? ' clip' : '')} data-card=${i.id}>
      <button class="mk-pic" tabindex="-1" aria-hidden="true" onClick=${e => openVideo(i.id, null, e.currentTarget)}><span class="thumb"><${Pic} i=${i} pos=${clip ? i.pos : null} /></span></button>
      <div class="mk-in"><p class="mk-due">${due(i)}</p><h3 class=${bare ? 'sr' : ''}>${i.title}</h3>
        <button class="pill" onClick=${e => openVideo(i.id, null, e.currentTarget)}><${Icon} n="play-fill" s=${18} />${goOf(i)}</button>
        <${Scrub} i=${i} onPick=${(step, el) => openVideo(i.id, step, el)} /></div>
    </article>
    ${rest.length > 0 && html`<ul class="mk-list">${some.map(x => html`<li key=${x.id} data-card=${x.id}><button class=${'mk-row' + (x.kind === 'clip' ? ' clip' : '')} onClick=${e => openVideo(x.id, null, e.currentTarget)}>
      <span class="thumb"><${Pic} i=${x} pos=${x.pos} /></span><span class="mk-t"><b>${x.title}</b><span><em class=${`st-${stepNow(x)?.id}`}>${goOf(x)}</em>${due(x, true)}</span></span><${Icon} n="caret-right" s=${16} /></button></li>`)}${end}</ul>`}
  </section>`;
}

/* ---------- a video before its release ---------- */

// The picture that fills a stage. The title stands large on it, so the one without the writing of the thumbnail is taken (pack.js)
function StagePic({ i, plain = true }) {
  const clip = i.kind === 'clip', pic = plain && i.base ? { ...i, id: i.id + '/', cover: i.base, drawn: isDrawn(i) && i.base } : i;
  return i.cover ? html`<div class="stage-pic">${clip && html`<${Blur} src=${coverUrl(pic.cover, false, 480)} />`}<${Pic} key=${pic.cover} i=${pic} big pos=${clip ? i.pos : FOCUS[i.cover]} /></div>` : null;
}
// On top of the work page, with the way into every step
function Stage({ i, children, cls = '' }) {
  const { at, chs } = placesOf(i), h = here(), clip = i.kind === 'clip';
  return html`<section class=${`stage work${clip ? ' clip' : ''}${i.cover ? '' : ' bare'} ${cls}`} data-id=${i.id}>
    <${StagePic} i=${i} />
    ${children || html`<div class="stage-in">
      <div class="stage-when">${i.state === 'idea' && html`<span>Idee</span>`}${S.tab === 'alle' && html`<${Glyphs} posts=${chs.map(ch => ({ ch }))} />`}<${Termin} at=${at} ch=${chs[0]} kind=${i.kind} label="Wann es erscheint" onPick=${v => { setDate(i, chs, v); draw(); }} /></div>
      <h1>${i.title}</h1>
    </div>`}
    <${Scrub} i=${i} now=${h.step} onPick=${id => { h.step = id; draw(); }} />
  </section>`;
}

/* ---------- the sheet for something new ---------- */

// For whom is settled by the tab or the day in the plan. From the house or a watched channel one chooses.
function CreateSheet() {
  const s = S.sheet, t = chan(S.tab), ref = s.from && D().radar.find(r => r.id === s.from), fixed = chan(s.ch) || (t?.own ? t : null);
  const open = ownOpen(), list = fixed ? [] : open.length ? open : D().channels.filter(x => x.own), c = fixed || chan(s.to) || list.find(x => PLATFORMS[x.p].wide) || list[0];
  const h = s.h ||= { kind: s.kind || (s.date ? mainOf(c) : 'idea'), at: s.date || null }; // kept with the sheet, so that it is still there after a way round
  return html`<${Sheet} label="Erstellen" cls="create-sheet">
    ${list.length > 1 ? html`<div class="mk-for" role="group" aria-label="Für welchen Kanal">${list.map(x => html`<button type="button" key=${x.id} aria-pressed=${x === c} onClick=${() => { s.to = x.id; draw(); }}><${Face} c=${x} s=${44} /><span><b>${PLATFORMS[x.p].name}</b>${x.name}</span></button>`)}</div>`
      : c && html`<div class="mk-one"><b>${c.name}${'\u00a0'}<${Badge} p=${c.p} /></b></div>`}
    ${ref && html`<div class="ref"><span class="thumb"><${Pic} i=${ref} /></span><p>${ref.title}</p></div>`}
    <div class="mk-box"><${Composer} c=${c} id="new-title" h=${h} from=${s.from} focus /></div>
  </${Sheet}>`;
}
