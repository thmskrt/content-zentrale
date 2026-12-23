// Step "Verpackung": title and picture, and how they stand between other videos.

// The stage shows title and picture, below stand the title variants and the test between other videos
function PackStep({ i }) {
  const [t, setT] = useState('');
  const add = e => { e.preventDefault(); const v = t.trim(); if (!v) return; i.titles = [...(i.titles || [i.title]), v]; setT(''); save(i); draw(); };
  const edit = (k, v) => { const was = i.titles[k]; i.titles[k] = v; if (was === i.title) i.title = v; save(i, true); draw(); };
  const rivals = D().radar.filter(r => r.cover && chan(r.ch)).slice(0, 3), b = brandOf(chan(homeOf(i)));
  const feed = rivals.map(r => ({ cover: r.cover, title: r.title, who: chan(r.ch).name, sub: `${short(r.views)} Aufrufe · ${ago(r.at)}` }));
  feed.splice(1, 0, { cover: i.cover, title: i.title || 'Ohne Titel', who: b?.name || chan(homeOf(i))?.name || '', logo: b?.logo, sub: 'gerade eben' });
  return html`<div class="titles" role="radiogroup" aria-label="Titel">${(i.titles ||= [i.title]).map((x, k) => html`<div key=${k} class=${'title-row' + (x === i.title ? ' on' : '')}>
      <button role="radio" aria-checked=${x === i.title} aria-label=${`„${x}“ verwenden`} onClick=${() => { i.title = x; save(i); draw(); }}><i /></button><label class="sr" for=${'t-' + k}>Titelvariante ${k + 1}</label>
      <${Grow} id=${'t-' + k} rows=${1} value=${x} onInput=${v => edit(k, v.replace(/\n/g, ''))} />
      ${i.titles.length > 1 && x !== i.title && html`<button class="task-x show" aria-label="Variante entfernen" onClick=${() => { i.titles.splice(k, 1); save(i); draw(); toast('Variante entfernt', () => { i.titles.splice(k, 0, x); save(i); }); }}><${Icon} n="x" s=${14} /></button>`}</div>`)}
    <form class="title-row add" onSubmit=${add}><i class="ghost-dot" /><label class="sr" for="t-new">Weitere Variante</label><input id="t-new" autocomplete="off" placeholder="Weitere Variante" value=${t} onInput=${e => setT(e.currentTarget.value)} /></form>
  </div>
  <h3 class="sub">${rivals.length ? 'Fällt es zwischen den anderen auf?' : 'So steht es im Feed'}</h3>
  <div class="feed">${feed.map(f => html`<div class="fc"><span class="thumb"><${Pic} i=${f} /></span><div><span class="av">${f.logo ? html`<img src=${f.logo} alt="" />` : f.who?.[0]}</span><p><b>${f.title}</b><span>${f.who}</span><span>${f.sub}</span></p></div></div>`)}</div>`;
}
// Choosing the picture happens on the stage, by button or by dropping a file on it
async function takePicture(i, f) {
  if (!f?.type.startsWith('image/')) return;
  try { const id = await storePicture(f), old = { cover: i.cover, drawn: i.drawn }; setCover(i, id); save(i); toast(old.cover && old.drawn !== old.cover ? 'Bild ersetzt' : 'Bild gewählt', () => { Object.assign(i, old); save(i); }); } catch { toast('Das Bild ließ sich nicht speichern.'); }
}
function PicturePick({ i }) {
  const file = useRef(), [busy, setBusy] = useState(false);
  const take = async f => { setBusy(true); await takePicture(i, f); setBusy(false); };
  return html`<span class="pick"><${Painted} i=${i} /><input ref=${file} type="file" accept="image/*" class="sr" tabindex="-1" aria-hidden="true" onChange=${e => { take(e.currentTarget.files[0]); e.currentTarget.value = ''; }} />
    <button class="pill small light" disabled=${busy} onClick=${() => file.current.click()}><${Icon} n="image" s=${18} />${busy ? 'Wird gespeichert' : i.cover && !isDrawn(i) ? 'Bild ersetzen' : 'Bild wählen'}</button></span>`;
}

// Pictures are made small enough to load fast, then stored with the page. Without storage they stay in the entry itself.
async function storePicture(f) {
  const bmp = await createImageBitmap(f), at2 = max => { const k = Math.min(1, max / bmp.width), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c; };
  if (S.mode === 'demo') return URL.createObjectURL(f);
  if (own.assets) { const blob = await new Promise(r => at2(1600).toBlob(r, 'image/jpeg', .86)); return 'asset:' + (await own.assets.upload(blob)).id; }
  return at2(640).toDataURL('image/jpeg', .8);
}

// What stands below the video, in the step "Upload" (upload.js)
function Describe({ i }) {
  return html`<label for="f-desc">${i.kind === 'clip' ? 'Text zum Clip' : 'Beschreibung'}</label><${Grow} id="f-desc" value=${i.desc} rows=${4} placeholder=${i.kind === 'clip' ? 'Ein Satz reicht' : 'Die ersten zwei Zeilen sieht man, bevor jemand aufklappt'} onInput=${set(i, 'desc')} />`;
}

DESKS.verpackung = { Panel: PackStep, Pick: PicturePick, Aside: ({ i }) => html`<${Chat} i=${i} step="verpackung" />` };
