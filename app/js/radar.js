// Radar: videos of other channels that do far better than usual there, and the page of one watched channel.

const RADAR = 18, factor = r => r.views / (chan(r.ch)?.usual || r.views);
const times = f => nf1.format(f) + '×';
function Out({ r, big, channel }) {
  const done = D().items.some(i => i.from === r.id);
  return html`<article class=${'out' + (big ? ' big' : '')}>
    <div class="out-pic"><span class="thumb">${r.cover && html`<${Pic} i=${r} big=${big} />`}</span><b class="x">${times(factor(r))}</b></div>
    <h3>${r.title}</h3><p class="meta">${channel && html`<span>${chan(r.ch).name}</span>`}${short(r.views)} Aufrufe · ${ago(r.at)}</p>
    ${done ? html`<p class="noted"><${Icon} n="check" s=${16} />Als Idee gemerkt</p>` : html`<button class="pill small ghost" onClick=${() => openSheet({ type: 'create', kind: 'idea', from: r.id })}>Als Idee merken</button>`}
  </article>`;
}
function Radar() {
  const c = chan(S.tab), seen = D().channels.filter(x => !x.own && (!c || x.p === c.p)), ids = seen.map(x => x.id);
  const list = sorted(D().radar.filter(r => ids.includes(r.ch) && factor(r) >= 1.5), factor, true), [some, end] = useSome('radar', list, RADAR);
  if (!list.length) return html`<div class="page radar"><header class="page-head tall"><h1>${seen.length ? 'Gerade kein Ausreißer.' : `Du beobachtest noch niemanden${c ? ' auf ' + PLATFORMS[c.p].name : ''}.`}</h1>
    <p>Hier erscheinen Videos fremder Kanäle, die weit über deren üblichen Aufrufen liegen.</p><button class="pill" onClick=${() => { S.preset = { p: c?.p, own: false }; go({}, 'neu', () => document.getElementById('new-handle')?.focus()); }}>Kanal beobachten</button></header></div>`;
  return html`<div class="page radar"><header class="page-head tall"><h1>Ausreißer</h1><p>Videos beobachteter Kanäle, die ein Vielfaches ihrer üblichen Aufrufe erreichen.</p></header>
    <div class="outs">${some.map((r, k) => html`<${Out} key=${r.id} r=${r} big=${k === 0} channel />`)}${end}</div></div>`;
}

// Tab of a channel one only watches: its uploads, newest first
function Watched({ c }) {
  const list = sorted(D().radar.filter(r => r.ch === c.id), r => r.at, true), [some, end] = useSome('watched', list, RADAR), [f, setF] = useState({ t: '', v: '' });
  const own1 = S.mode === 'own' && !S.yt.watched[c.id]?.videos;
  const add = e => { e.preventDefault(); const v = parseNum(f.v); if (!f.t.trim() || v == null) return; const r = { id: uid(), ch: c.id, title: f.t.trim(), cover: null, at: iso(new Date()), views: v }; D().radar.push(r); own.save('radar', r); setF({ t: '', v: '' }); draw(); };
  return html`<div class="page radar"><header class="page-head tall"><h1>${c.name}</h1>
    ${c.missing ? html`<p>YouTube findet keinen Kanal mit dem Namen ${c.handle}. Schließe den Tab und öffne ihn mit dem Link zum Kanal.</p>` : own1 && c.p === 'yt' && S.yt.signed ? html`<p>Die Videos werden geladen.</p>` : own1 ? html`<label class="usual" for="usual">Übliche Aufrufe je Video<input id="usual" inputmode="numeric" placeholder="0" value=${c.usual ? num(c.usual) : ''} onChange=${e => { c.usual = parseNum(e.currentTarget.value) || 0; saveChannels(); draw(); }} /></label>`
      : html`<p>${short(c.fans)} ${PLATFORMS[c.p].fans}, üblich sind ${num(c.usual)} Aufrufe je Video.</p>`}</header>
    ${own1 && !(c.p === 'yt' && S.yt.signed) && html`<form class="line-form" onSubmit=${add}><label class="sr" for="w-t">Titel des Videos</label><input id="w-t" placeholder="Titel eines Videos" autocomplete="off" value=${f.t} onInput=${e => setF({ ...f, t: e.currentTarget.value })} /><label class="sr" for="w-v">Aufrufe</label><input id="w-v" class="n" placeholder="Aufrufe" inputmode="numeric" autocomplete="off" value=${f.v} onInput=${e => setF({ ...f, v: e.currentTarget.value })} /><button class="pill">Merken</button></form>`}
    <div class="outs even">${some.map(r => html`<${Out} key=${r.id} r=${r} />`)}${end}</div></div>`;
}
