// Step "Upload": the finished video, where and when it goes out, and its text.

function UploadStep({ i }) {
  const fits = D().channels.filter(c => c.own && (i.kind === 'clip' || PLATFORMS[c.p].wide)), left = stepsOf(i).filter(s => share(i, s.id) < 1);
  const flip = c => { const k = i.posts.findIndex(p => p.ch === c.id); if (k < 0) i.posts.push({ ch: c.id, at: nextPost(i, 'alle')?.at || freeSlot(c.id, i.kind) }); else i.posts.splice(k, 1); save(i); draw(); };
  const publish = () => { const b = { state: i.state, posts: structuredClone(i.posts) }, now = iso(new Date()); i.state = 'online'; i.dur ||= i.kind === 'long' ? Math.round(speak(Secs.scriptOf(i))) || null : null; i.posts.forEach(p => { if (p.at > now) p.at = now; }); save(i); act(() => {}, 'move', () => restoreScroll(0)); toast('Ist online', () => { Object.assign(i, b); save(i); }); };
  return html`<${Film} i=${i} /><div class="fields"><div class="places">${fits.map(c => { const p = i.posts.find(x => x.ch === c.id); return html`<div key=${c.id} class="place"><button class="switch" role="switch" aria-checked=${!!p} aria-label=${tabName(c)} onClick=${() => flip(c)}><i /></button><p><${Mark} p=${c.p} s=${18} />${i.kind === 'clip' ? PLATFORMS[c.p].clip : tabName(c)}</p>
      ${p && html`<label class="sr" for=${'at-' + c.id}>Termin auf ${tabName(c)}</label><input id=${'at-' + c.id} type="datetime-local" value=${p.at} onChange=${e => { if (e.currentTarget.value) { p.at = e.currentTarget.value; save(i); draw(); } }} />`}</div>`; })}</div>
    <${Describe} i=${i} />
    <div class="acts"><button class="pill" disabled=${!i.posts.length} onClick=${publish}>Ist online</button>${left.length > 0 && html`<p>Noch offen: ${left.map(s => s.name).join(', ')}</p>`}</div></div>`;
}

DESKS.upload = { Panel: UploadStep };
