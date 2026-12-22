// The Create page of a channel: whose page this is, one place to make something new, and what is being worked on.

/* ---------- something new ---------- */

// What a channel can get, in the words of its platform. An idea becomes what the channel lives on.
const oneOf = p => ({ Shorts: 'Short', Reels: 'Reel', Clips: 'Clip', Videos: 'Clip' })[PLATFORMS[p].clip] || PLATFORMS[p].clip;
const mainOf = c => c && !PLATFORMS[c.p].wide ? 'clip' : 'long';
const kindsFor = c => [['idea', 'Idee'], ['clip', c ? oneOf(c.p) : 'Clip'], ...(mainOf(c) === 'long' ? [['long', 'Video']] : [])];

// The one way in. An idea is kept and shows up in its shelf, a clip or video gets a date and opens on its work page.
function makeItem({ title, kind, c, from, date }) {
  const idea = kind === 'idea', k = idea ? mainOf(c) : kind, ch = c?.id;
  const o = addItem({ title, kind: k, state: idea ? 'idea' : 'work', ch, from, date: date || (!idea && ch ? freeSlot(ch, k) : undefined) });
  if (!idea) { S.sheet = null; openVideo(o.id); return; }
  if (S.sheet) closeSheet(); toast(c ? `Idee für ${tabName(c)} gespeichert` : 'Als Idee gespeichert');
}

// One field, a choice of what it becomes, one button. The line between them says for whom and when.
// h keeps what is typed and chosen, so that a tab still has it when one comes back.
function Composer({ c, id, h, from, date, focus }) {
  const [, again] = useState(0), kinds = kindsFor(c), kind = kinds.some(k => k[0] === h.kind) ? h.kind : h.kind === 'long' ? 'clip' : 'idea', text = h.text || '';
  const at0 = date || (kind !== 'idea' && c && freeSlot(c.id, kind)), put = (k, v) => { h[k] = v; again(n => n + 1); };
  const add = e => { e.preventDefault(); const title = text.trim(); if (!title) return; h.text = ''; makeItem({ title, kind, c, from, date }); again(n => n + 1); };
  return html`<form class="mk-form" onSubmit=${add}>
    <label class="sr" for=${id}>Worum geht es?</label>
    <div class="grow mk-text"><div aria-hidden="true">${(text || ' ') + '\n'}</div><textarea id=${id} data-focus=${focus} rows="1" autocomplete="off" enterkeyhint="done" placeholder=${from ? 'Dein eigener Dreh' : 'Worum geht es?'} value=${text}
      onInput=${e => put('text', e.currentTarget.value.replace(/\s*\n\s*/g, ' '))} onKeyDown=${e => { if (e.key === 'Enter' && !e.isComposing) add(e); }} /></div>
    <footer>
      <${Seg} label="Was entsteht" value=${kind} options=${kinds} onPick=${v => put('kind', v)} />
      ${c && html`<p class="mk-to" aria-live="polite"><${Mark} p=${c.p} s=${18} /><span>Für ${tabName(c)}, <b>${at0 ? when(at0, true) : 'noch ohne Termin'}</b></span></p>`}
      <button class="pill light" disabled=${!text.trim()}>Erstellen</button>
    </footer>
  </form>`;
}

/* ---------- the page ---------- */

function Create({ c }) {
  const all = scoped(), work = byDate(all.filter(i => i.state === 'work')), on = work.slice(0, S.phone ? 5 : 7);
  useEffect(() => { for (const x of ownOpen()) new Image().src = metalOf(x.p); }, []); // the marks of the other tabs are ready when one gets there
  return html`<div class="page start make">
    <${Whose} c=${c} />
    <section class="mk-box" aria-label="Neu"><${Composer} c=${c} id="make-in" h=${here().make ||= { kind: 'idea' }} /></section>
    ${on.length ? html`<${GoOn} list=${on} />` : all.length > 0 && html`<p class="mk-none">Gerade ist nichts in Arbeit.</p>`}
    <${Shelves} c=${c} not=${on} />
  </div>`;
}

// Name and platform are equally large, because all three channels carry the same name and picture
const metalOf = p => `img/z/m-${p}.webp`, Metal = ({ p }) => html`<img class="mk-metal" src=${metalOf(p)} alt="" draggable=${false} />`; // made by build/marks.mjs
function Whose({ c }) {
  const src = faceOf(c, 480), n = (c.name || '').length;
  return html`<header class=${'mk-head' + (n > 30 ? ' longer' : n > 17 ? ' long' : '')}>
    <span class="mk-face">${src ? html`<img src=${src} alt="" draggable=${false} />` : html`<b>${(c.name || '?').replace('@', '')[0]?.toUpperCase()}</b>`}</span>
    <div class="mk-who"><h1><b>${c.name}</b> <span>auf ${PLATFORMS[c.p].name}</span></h1>${c.handle && html`<p>${c.handle}</p>`}</div>
    <${Metal} p=${c.p} />
  </header>`;
}

/* ---------- what is being made ---------- */

function due(i, brief) {
  const p = nextPost(i); if (!p) return 'Noch ohne Termin'; if (p.at > iso(new Date())) return when(p.at, !brief);
  const n = dayDiff(p.at); return `Überfällig seit ${n === 0 ? `${fTime(p.at)} Uhr` : n === -1 ? 'gestern' : `dem ${fDate(p.at)}`}`;
}
const goOf = i => stepNow(i)?.go || 'Veröffentlichen';

// The most urgent one is large and leads into every step, the others are one line each. A video without a picture has its title there, so it is not said twice.
function GoOn({ list: [i, ...rest] }) {
  const clip = i.kind === 'clip', bare = !i.cover && !clip;
  return html`<${Shelf} title="Weitermachen">
    <article class=${'mk-next' + (clip ? ' clip' : '')} data-card=${i.id}>
      <button class="mk-pic" tabindex="-1" aria-hidden="true" onClick=${e => openVideo(i.id, null, e.currentTarget)}><span class="thumb"><${Pic} i=${i} pos=${clip ? i.pos : null} /></span></button>
      <div class="mk-in"><p class="mk-due">${due(i)}</p><h3 class=${bare ? 'sr' : ''}>${i.title}</h3>
        <button class="pill" onClick=${e => openVideo(i.id, null, e.currentTarget)}><${Icon} n="play-fill" s=${18} />${goOf(i)}</button>
        <${Scrub} i=${i} onPick=${(step, el) => openVideo(i.id, step, el)} /></div>
    </article>
    ${rest.length > 0 && html`<ul class="mk-list">${rest.map(x => html`<li key=${x.id} data-card=${x.id}><button class=${'mk-row' + (x.kind === 'clip' ? ' clip' : '')} onClick=${e => openVideo(x.id, null, e.currentTarget)}>
      <span class="thumb"><${Pic} i=${x} pos=${x.pos} /></span><span class="mk-t"><b>${x.title}</b><span>${S.phone ? `${stepNow(x)?.name || 'Bereit'} · ${due(x, true)}` : due(x)}</span></span><span class="pill small ghost">${goOf(x)}</span></button></li>`)}</ul>`}
  </${Shelf}>`;
}

/* ---------- a video before its release ---------- */

// The big picture on top of the work page, with the way into every step
function Stage({ i, children, cls = '' }) {
  const p = nextPost(i), h = here(), clip = i.kind === 'clip';
  return html`<section class=${`stage work${clip ? ' clip' : ''}${i.cover ? '' : ' bare'} ${cls}`} data-id=${i.id}>
    ${i.cover && html`<div class="stage-pic">${clip && html`<${Blur} src=${coverUrl(i.cover, false, 480)} />`}<${Pic} key=${i.cover} i=${i} big pos=${clip ? i.pos : FOCUS[i.cover]} /></div>`}
    ${children || html`<div class="stage-in">
      <p class="stage-when">${p ? html`${S.tab === 'alle' && html`<${Glyphs} posts=${i.posts.filter(q => q.at === p.at)} />`}${when(p.at, true)}` : i.state === 'idea' ? 'Idee' : 'Noch ohne Termin'}</p>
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
  const h = useState(() => ({ kind: s.kind || (s.date ? mainOf(c) : 'idea') }))[0];
  return html`<${Sheet} label="Erstellen" cls="create-sheet">
    ${list.length > 1 ? html`<div class="mk-for" role="group" aria-label="Für welchen Kanal">${list.map(x => html`<button type="button" key=${x.id} aria-pressed=${x === c} onClick=${() => { s.to = x.id; draw(); }}><${Face} c=${x} s=${44} /><span><b>${PLATFORMS[x.p].name}</b>${x.name}</span></button>`)}</div>`
      : c && html`<div class="mk-one"><${Metal} p=${c.p} /><p><b>${c.name}</b><b>auf ${PLATFORMS[c.p].name}</b></p></div>`}
    ${ref && html`<div class="ref"><span class="thumb"><${Pic} i=${ref} /></span><p>${ref.title}</p></div>`}
    <${Composer} c=${c} id="new-title" h=${h} from=${s.from} date=${s.date} focus />
  </${Sheet}>`;
}
