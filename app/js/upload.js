// Step "Upload": the finished video, where and when it goes out, and its text.

function UploadStep({ i }) {
  const fits = D().channels.filter(c => c.own && (i.kind === 'clip' || PLATFORMS[c.p].wide)), left = stepsOf(i).filter(s => share(i, s.id) < 1);
  const flip = c => { const k = i.posts.findIndex(p => p.ch === c.id); if (k < 0) i.posts.push({ ch: c.id, at: null }); else i.posts.splice(k, 1); save(i); draw(); };
  const like = p => { const o = i.posts.find(q => q !== p && q.at && q.at !== p.at && chan(q.ch)); return o && { name: tabName(chan(o.ch)), at: o.at }; };
  const publish = () => { const b = { state: i.state, posts: structuredClone(i.posts) }, now = iso(new Date()); i.state = 'online'; i.dur ||= i.kind === 'long' ? Math.round(speak(Secs.scriptOf(i))) || null : null; i.posts.forEach(p => { if (!p.at || p.at > now) p.at = now; }); save(i); act(() => {}, 'move', () => restoreScroll(0)); toast('Ist online', () => { Object.assign(i, b); save(i); }); };
  return html`<div class="halves ship"><div><${Film} i=${i} /><div class="fields"><${Describe} i=${i} /></div></div>
    <aside class="plate ship-to" aria-label="Wo es erscheint"><div class="places">${fits.map(c => { const p = i.posts.find(x => x.ch === c.id); return html`<div key=${c.id} class="place"><button class="switch" role="switch" aria-checked=${!!p} aria-label=${tabName(c)} onClick=${() => flip(c)}><i /></button><p><${Mark} p=${c.p} s=${18} />${i.kind === 'clip' ? PLATFORMS[c.p].clip : tabName(c)}</p>
        ${p && html`<${Termin} at=${p.at} ch=${c.id} kind=${i.kind} like=${like(p)} label=${`Termin auf ${tabName(c)}`} onPick=${v => { setDate(i, [c.id], v); draw(); }} />`}</div>`; })}</div>
      <div class="acts">${left.length > 0 && html`<p>Noch offen: ${left.map(s => s.name).join(', ')}</p>`}<button class="pill" disabled=${!i.posts.length} onClick=${publish}>Ist online</button></div>
      <${Quotas} uses=${USES.upload} /></aside></div>`;
}

DESKS.upload = { Panel: UploadStep, wide: true };
