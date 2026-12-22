// The Create page of a channel: what is made here, and for whom.

function Create({ c }) {
  const all = scoped(), work = byDate(all.filter(i => i.state === 'work')), main = PLATFORMS[c.p].wide ? 'long' : 'clip';
  const hero = work.find(i => i.kind === main) || work[0];
  return html`<div class="page start create">
    ${hero ? html`<${Stage} key=${hero.id} i=${hero} />` : html`<${First} main=${main} any=${all.some(i => i.state === 'online')} />`}
    <${Shelves} c=${c} not=${hero} />
  </div>`;
}

// The big picture on top: the next release, on the work page the video itself
function Stage({ i, work, children, cls = '' }) {
  const p = nextPost(i), st = stepNow(i), h = here(), clip = i.kind === 'clip';
  const pick = (id, el) => work ? (h.step = id, draw()) : openVideo(i.id, id, el);
  return html`<section class=${`stage ${work ? 'work' : 'next'}${clip ? ' clip' : ''}${i.cover ? '' : ' bare'} ${cls}`} data-id=${i.id}>
    ${i.cover && html`<div class="stage-pic">${clip && html`<${Blur} src=${coverUrl(i.cover, false, 480)} />`}<${Pic} key=${i.cover} i=${i} big pos=${clip ? i.pos : FOCUS[i.cover]} /></div>`}
    ${children || html`<div class="stage-in">
      <p class="stage-when">${p ? html`${S.tab === 'alle' && html`<${Glyphs} posts=${i.posts.filter(q => q.at === p.at)} />`}${when(p.at, true)}` : i.state === 'idea' ? 'Idee' : 'Noch ohne Termin'}</p>
      <h1>${i.title}</h1>
      ${!work && html`<button class="pill light" onClick=${e => openVideo(i.id, null, e.currentTarget)}><${Icon} n="play-fill" s=${18} />${st ? st.go : 'Veröffentlichen'}</button>`}
    </div>`}
    <${Scrub} i=${i} now=${work ? h.step : null} onPick=${pick} />
  </section>`;
}

function NewIdea() {
  const [t, setT] = useState('');
  const add = e => { e.preventDefault(); if (!t.trim()) return; const c = chan(S.tab); addItem({ title: t.trim(), kind: c?.own && !PLATFORMS[c.p].wide ? 'clip' : 'long', ch: c?.own ? c.id : undefined }); setT(''); draw(); };
  return html`<form class="idea new" onSubmit=${add}>
    <label class="sr" for="idea-in">Neue Idee</label>
    <textarea id="idea-in" rows="3" placeholder="Neue Idee" value=${t} onInput=${e => setT(e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey) add(e); }} />
    <button class="round light" aria-label="Idee speichern" disabled=${!t.trim()}><${Icon} n="arrow-up" s=${18} /></button>
  </form>`;
}
function begin(i) {
  const before = beginItem(i), p = i.posts[0]; openVideo(i.id, 'idee');
  toast(p ? `Geplant für ${fFull(p.at)}` : 'In Arbeit', () => { Object.assign(i, before); save(i); closeVideo(); });
}
const Idea = ({ i }) => html`<article class="idea" data-card=${i.id}>
  <button class="idea-hit" onClick=${() => openVideo(i.id, 'idee')}>${i.title}</button>
  <button class="pill small" onClick=${() => begin(i)}>Beginnen</button>
</article>`;

// Nothing in production: the stage itself asks for the next video
function First({ main, any }) {
  const [t, setT] = useState('');
  const go2 = e => { e.preventDefault(); if (!t.trim()) return; const c = chan(S.tab), ch = c?.id || D().channels.find(x => x.own && (main === 'clip' || PLATFORMS[x.p].wide))?.id; const o = addItem({ title: t.trim(), kind: main, state: 'work', ch }); if (ch) { o.posts = [{ ch, at: freeSlot(ch) }]; save(o); } openVideo(o.id, stepsOf(o)[0].id); };
  return html`<form class="stage next bare first" onSubmit=${go2}>${S.phone ? html`<${Room} />` : html`<${Zeichen} size=${Math.round(Math.min(430, Math.max(260, innerWidth * .27)))} big follow hold cls="first-z" />`}<div class="stage-in">
    <label class="first-q" for="first-in">${any ? 'Was kommt als Nächstes?' : 'Was wird dein erstes Video?'}</label>
    <input id="first-in" autocomplete="off" placeholder="Arbeitstitel" value=${t} onInput=${e => setT(e.currentTarget.value)} />
    <button class="pill light" disabled=${!t.trim()}><${Icon} n="play-fill" s=${18} />Anfangen</button>
  </div></form>`;
}

/* ---------- the sheet for something new ---------- */

function CreateSheet() {
  const s = S.sheet, c = chan(S.tab), ref = s.from && D().radar.find(r => r.id === s.from);
  const clipOnly = c?.own && !PLATFORMS[c.p].wide;
  const [kind, setKind] = useState(s.kind || (s.date ? (clipOnly ? 'clip' : 'long') : 'idea')), [text, setText] = useState('');
  const kinds = [['idea', 'Idee'], ...(clipOnly ? [] : [['long', 'Video']]), ['clip', c?.own ? { yt: 'Short', ig: 'Reel' }[c.p] || 'Clip' : 'Clip']];
  const submit = e => {
    e.preventDefault(); const title = text.trim(); if (!title) return;
    const isClip = kind === 'clip' || (kind === 'idea' && clipOnly);
    const ch = s.ch || (c?.own ? c.id : D().channels.find(x => x.own && (isClip || PLATFORMS[x.p].wide))?.id);
    const o = addItem({ title, kind: isClip ? 'clip' : 'long', state: kind === 'idea' ? 'idea' : 'work', ch, from: s.from, date: s.date });
    if (kind === 'idea') { closeSheet(); toast('Als Idee gespeichert'); }
    else { if (!o.posts.length) { o.posts = [{ ch, at: freeSlot(ch) }]; save(o); } S.sheet = null; openVideo(o.id); }
  };
  return html`<${Sheet} label="Erstellen" cls="create-sheet">
    <form onSubmit=${submit}>
      ${ref && html`<div class="ref"><span class="thumb"><${Pic} i=${ref} /></span><p>${ref.title}</p></div>`}
      <label class="sr" for="new-title">Arbeitstitel</label>
      <input id="new-title" data-focus class="giant" autocomplete="off" placeholder=${ref ? 'Dein eigener Dreh' : 'Worum geht es?'} value=${text} onInput=${e => setText(e.currentTarget.value)} />
      <footer>
        <${Seg} label="Was entsteht" value=${kind} options=${kinds} onPick=${setKind} />
        ${s.date && html`<p class="sheet-date">${when(s.date, true)}</p>`}
        <button class="pill" disabled=${!text.trim()}>Anlegen</button>
      </footer>
    </form>
  </${Sheet}>`;
}
