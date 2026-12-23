// Step "Schnitt", and for a clip the moment it begins with and how it sits on a phone.

// The script as something to cut from: a click on a sentence marks it for a clip
const sentences = l => l.match(/[^.!?]+[.!?]+[”’"]*\s*|[^.!?]+$/g) || [l];
function CutStep({ i }) {
  if (i.kind === 'clip') return html`<${ClipPreview} i=${i} />`;
  const marks = i.moments ||= [], flip = s => { const k = marks.indexOf(s); k < 0 ? marks.push(s) : marks.splice(k, 1); save(i); draw(); };
  const text = Secs.scriptOf(i); if (!wordsIn(text)) return html`<p class="hint">Steht das Skript, kannst du hier Sätze anklicken und daraus Clips machen.</p>`;
  const list = [...marks].map(t => ({ t, at: lineAt(text, t) ?? 0, clip: D().items.find(x => x.kind === 'clip' && x.parent === i.id && x.quote === t) })).sort((a, b) => a.at - b.at);
  const make = m => {
    const chs = D().channels.filter(c => c.own && c.open), base = nextPost(i)?.at || iso(addDays(TODAY, 2));
    const o = addItem({ title: m.t, kind: 'clip', state: 'work', cover: isDrawn(i) ? null : i.cover, parent: i.id }); Object.assign(o, { quote: m.t, pos: i.pos || '66% 50%', posts: chs.map((c, k) => ({ ch: c.id, at: iso(at(addDays(new Date(base), 1 + D().items.filter(x => x.parent === i.id && x !== o).length), ['12:00', '18:00', '11:00', '19:00'][k % 4])) })) });
    o.tasks.moment.forEach(t => t.done = true); save(o); draw(); toast('Clip angelegt', () => { D().items.splice(D().items.indexOf(o), 1); own.drop('items', o.id); });
  };
  return html`<h3 class="sub">Stellen für Clips</h3>
    ${list.length > 0 && html`<ul class="moments">${list.map(m => html`<li key=${m.t}><span>${clock(m.at)}</span><p>${m.t}</p>${m.clip ? html`<button class="pill small ghost" onClick=${() => openVideo(m.clip.id)}>Clip öffnen</button>` : html`<button class="pill small" onClick=${() => make(m)}><${Icon} n="scissors" s=${16} />Clip anlegen</button>`}</li>`)}</ul>`}
    <div class="cut" role="group" aria-label="Sätze im Skript">${text.split('\n').filter(l => l.trim()).map(l => html`<p>${sentences(l).map(s => { const t = s.trim(); return html`<span role="button" tabindex="0" aria-pressed=${marks.includes(t)} onClick=${() => flip(t)} onKeyDown=${e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(t); } }}>${t}</span> `; })}</p>`)}</div>`;
}

function MomentStep({ i }) {
  const p = item(i.parent);
  return html`<div class="fields"><label for="f-quote">Satz oder Szene, mit der der Clip beginnt</label><${Grow} id="f-quote" cls="big" value=${i.quote ?? i.title} placeholder="Die stärkste Stelle zuerst" onInput=${v => { if (i.title === (i.quote ?? i.title)) i.title = v; set(i, 'quote')(v); }} />
    ${p && html`<div class="ref"><span class="thumb"><${Pic} i=${p} /></span><p><b>Aus dem Video</b>${p.title}</p><button class="pill small ghost" onClick=${() => openVideo(p.id)}>Öffnen</button></div>`}</div>`;
}
// How the clip sits on a phone. The covered edges are rules of thumb in percent (top, bottom, right), the platforms name none for normal clips.
const COVERED = { tt: [5.6, 16.7, 11.1], ig: [10.9, 16.1, 7.8], yt: [6.3, 15.6, 8.9] };
function ClipPreview({ i }) { return html`<h3 class="sub">Was die Apps ungefähr verdecken</h3><div class="phones">${i.posts.map(p => { const c = chan(p.ch); if (!c) return null; const [t, b, r] = COVERED[c.p] || [13.5, 16.7, 8.3]; return html`<figure class="phone"><${Pic} i=${i} big pos=${i.pos} /><span class="safe" style=${`inset:0 0 auto;height:${t}%`} /><span class="safe" style=${`inset:auto 0 0;height:${b}%`} /><span class="safe" style=${`inset:${t}% 0 ${b}% auto;width:${r}%`} /><p>${i.quote ?? i.title}</p><figcaption><${Mark} p=${c.p} s=${16} />${PLATFORMS[c.p].clip}</figcaption></figure>`; })}</div>`; }

DESKS.schnitt = { Panel: CutStep }; DESKS.moment = { Panel: MomentStep };
