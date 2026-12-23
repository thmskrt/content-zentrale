// Step "Idee": what the video is about and why somebody clicks.

function IdeaStep({ i }) {
  const r = i.from && D().radar.find(x => x.id === i.from);
  return html`<div class="fields">
    <label for="f-premise">Worum geht es?</label><${Grow} id="f-premise" cls="big" value=${i.premise} placeholder="Ein Satz, den auch ein Zehnjähriger versteht" onInput=${set(i, 'premise')} />
    <label for="f-why">Warum klickt jemand darauf?</label><${Grow} id="f-why" cls="big" value=${i.why} placeholder="Weil …" onInput=${set(i, 'why')} />
    ${r && html`<div class="ref"><span class="thumb"><${Pic} i=${r} /></span><p><b>Ausgelöst von</b>${r.title}<span>${chan(r.ch)?.name || r.who}</span></p></div>`}
    <div class="acts">${i.state === 'idea' ? html`<button class="pill" onClick=${() => { const b = beginItem(i); draw(); toast(i.posts[0]?.at ? `Geplant für ${fFull(i.posts[0].at)}` : 'In Arbeit', () => { Object.assign(i, b); save(i); }); }}>Beginnen</button>` : html`<button class="pill ghost" onClick=${() => { const b = { state: i.state, posts: i.posts }; i.state = 'idea'; i.posts = []; save(i); closeVideo(); toast('Zurück bei den Ideen', () => { Object.assign(i, b); save(i); }); }}>Zurück zu den Ideen</button>`}</div>
  </div>`;
}

// Lets the engine find titles for a topic. Also called from the Create page
const pitch = i => please('idea', 'titles', i.id);

DESKS.idee = { Panel: IdeaStep };
