// The head of every channel tab, read like the bio of the channel itself: picture, name with its platform, figures, own words.

// The platform mark in its own colours
let badges = 0;
function Badge({ p }) {
  const id = useState(() => 'ig' + ++badges)[0], d = MARKS[p];
  return html`<svg class="badge" viewBox=${p === 'tt' ? '-1 -1 26 26' : '0 0 24 24'} role="img" aria-label=${PLATFORMS[p].name}>${{
    yt: html`<path fill="#fff" d="M8 7h9v10H8z" /><path fill="#f03" d=${d} />`,
    tt: html`<path fill="#25f4ee" transform="translate(-.9 -.8)" d=${d} /><path fill="#fe2c55" transform="translate(.9 .8)" d=${d} /><path fill="currentColor" d=${d} />`,
    ig: html`<defs><radialGradient id=${id} cx=".27" cy="1.08" r="1.12"><stop offset="0" stop-color="#fd5" /><stop offset=".2" stop-color="#fd5" /><stop offset=".48" stop-color="#ff543e" /><stop offset=".72" stop-color="#c837ab" /><stop offset="1" stop-color="#5b51d8" /></radialGradient></defs><path fill=${`url(#${id})`} d=${d} />`,
    sc: html`<path fill="#fffc00" stroke="#000" stroke-width=".9" d=${d} />`,
    tw: html`<path fill="#9146ff" d=${d} />`,
  }[p] || html`<path fill="currentColor" d=${d} />`}</svg>`;
}

// What stands on the channel. The platform's own count comes first, without one the published entries are counted.
function countOf(c) {
  const n = c.count ?? (c.own ? D().items.filter(i => i.state === 'online' && i.posts.some(p => p.ch === c.id)).length : 0);
  return n > 0 && `${num(n)} ${c.p === 'ig' ? n === 1 ? 'Beitrag' : 'Beiträge' : n === 1 ? 'Video' : 'Videos'}`;
}

// Long words are cut after a few lines and open with a click
function Words({ text }) {
  const ref = useRef(), [open, setOpen] = useState(false), [cut, setCut] = useState(false);
  useLayoutEffect(() => { const e = ref.current, look = () => { if (e.clientHeight && !e.classList.contains('open')) setCut(e.scrollHeight > e.clientHeight + 2); }; look(); const o = new ResizeObserver(look); o.observe(e); return () => o.disconnect(); }, [text]);
  return html`<div class="bio-words"><p ref=${ref} class=${open ? 'open' : ''}>${text}</p>${cut && html`<button aria-expanded=${open} onClick=${() => setOpen(!open)}>${open ? 'weniger' : 'mehr'}</button>`}</div>`;
}

// children: what a page has to add below
function Bio({ c, children }) {
  const src = faceOf(c, 480), fans = c.own ? Home.standing(c).fans : c.fans, count = countOf(c), text = (c.bio || '').trim().replace(/\n\s*\n+/g, '\n');
  return html`<header class="bio">
    <span class="bio-face">${src ? html`<img src=${src} alt="" draggable=${false} />` : html`<b>${(c.name || '?').replace('@', '')[0]?.toUpperCase()}</b>`}</span>
    <div class="bio-top"><h1>${c.name}${'\u00a0'}<${Badge} p=${c.p} /></h1>
      <p class="bio-facts">${c.handle && html`<span>${c.handle}</span>`}${fans != null && html`<span><b>${num(fans)}</b> ${PLATFORMS[c.p].fans}</span>`}${count && html`<span>${count}</span>`}</p></div>
    ${(text || children) && html`<div class="bio-low">${text && html`<${Words} key=${c.id} text=${text} />`}${children}</div>`}
  </header>`;
}
