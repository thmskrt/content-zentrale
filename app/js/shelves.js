// Everything of one channel, sorted by what it is: ideas, Shorts, videos. Stands on the Create page below what is being made.

function Shelves({ c, not }) {
  const has = new Set([not].flat()), all = scoped(), out = byNew(all.filter(i => i.state === 'online')), work = byDate(all.filter(i => i.state === 'work' && !has.has(i))), ideas = all.filter(i => i.state === 'idea');
  const clips = [...work, ...out].filter(i => i.kind === 'clip'), long = [...work, ...out].filter(i => i.kind === 'long');
  const [ideaS, ideaE] = useSome('ideas', ideas, 12), [clipS, clipE] = useSome('clips', clips, 16), [longS, longE] = useSome('online', long);
  return html`${ideas.length > 0 && html`<${Shelf} title="Ideen"><${Rail} cls="ideas">${ideaS.map(i => html`<${Idea} key=${i.id} i=${i} />`)}${ideaE}</${Rail}></${Shelf}>`}
    ${clips.length > 0 && html`<${Shelf} title=${PLATFORMS[c.p].clip}><${Rail} cls="clips">${clipS.map(i => html`<${Card} key=${i.id} i=${i} tall />`)}${clipE}</${Rail}></${Shelf}>`}
    ${long.length > 0 && html`<${Shelf} title="Videos"><div class="grid">${longS.map(i => html`<${Card} key=${i.id} i=${i} />`)}${longE}</div></${Shelf}>`}`;
}

function begin(i) {
  const before = beginItem(i), p = i.posts[0]; openVideo(i.id, 'idee');
  toast(p ? `Geplant für ${fFull(p.at)}` : 'In Arbeit', () => { Object.assign(i, before); save(i); closeVideo(); });
}
const Idea = ({ i }) => html`<article class="idea" data-card=${i.id}>
  <button class="idea-hit" onClick=${() => openVideo(i.id, 'idee')}>${i.title}</button>
  <button class="pill small" onClick=${() => begin(i)}>Beginnen</button>
</article>`;
