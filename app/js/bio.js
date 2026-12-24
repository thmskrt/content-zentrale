// The head of every channel tab, read like the bio of the channel itself: picture, name with its platform, figures, own words.

// The platform mark in its own colours
const Badge = ({ p }) => { const id = useState(() => 'ig' + ++marks)[0]; return html`<svg class="badge" viewBox=${p === 'tt' ? '-1 -1 26 26' : '0 0 24 24'} role="img" aria-label=${PLATFORMS[p].name}>${inked(p, id)}</svg>`; };

// What stands on the channel. The platform's own count comes first, without one the published entries are counted. Nothing known: no number, also no zero
const postsOf = c => D().items.filter(i => i.state === 'online' && i.posts.some(p => p.ch === c.id));
function numbersOf(c) {
  const n = c.count ?? ((c.own && postsOf(c).length) || null), fans = c.own ? Home.standing(c).fans : c.fans, liked = c.p === 'tt' && c.own ? postsOf(c).flatMap(i => i.posts).filter(p => p.ch === c.id && p.likes != null) : [];
  const F = fans != null && [num(fans), PLATFORMS[c.p].fans], N = n != null && [num(n), c.p === 'ig' ? n === 1 ? 'Beitrag' : 'Beiträge' : n === 1 ? 'Video' : 'Videos'];
  return (c.p === 'ig' ? [N, F] : [F, N, liked.length > 0 && [num(liked.reduce((a, p) => a + +p.likes, 0)), 'Likes']]).filter(Boolean);
}

// Long words are cut after a few lines and open with a click
function Words({ text }) {
  const ref = useRef(), [open, setOpen] = useState(false), [cut, setCut] = useState(false);
  useLayoutEffect(() => { const e = ref.current, look = () => { if (e.clientHeight && !e.classList.contains('open')) setCut(e.scrollHeight > e.clientHeight + 2); }; look(); const o = new ResizeObserver(look); o.observe(e); return () => o.disconnect(); }, [text]);
  return html`<div class="bio-words"><p ref=${ref} class=${open ? 'open' : ''}>${text}</p>${cut && html`<button aria-expanded=${open} onClick=${() => setOpen(!open)}>${open ? 'weniger' : 'mehr'}</button>`}</div>`;
}

// Each platform sets its profile in its own way. YouTube: one line of facts below the name. Instagram: the handle, a row of numbers, then the name above the words.
// TikTok: the handle large, the numbers, the words. The others read like YouTube. children: what a page has to add below
const PROFILE = { yt: 'yt', ig: 'ig', tt: 'tt' };
function Bio({ c, children }) {
  const src = faceOf(c, 480), text = (c.bio || '').trim().replace(/\n\s*\n+/g, '\n'), like = PROFILE[c.p] || 'yt', at = (c.handle || '').replace(/^@/, ''), big = like !== 'yt' && at, y = S.mode === 'own' && c.own && WANTS[c.p] ? stateOf(c.p) : null, stuck = y?.signed && y.trouble && !isLive(c);
  const name = big ? at : c.name, n = numbersOf(c), row = n.map(([v, t]) => html`<span key=${t}><b>${v}</b> ${t}</span>`);
  return html`<header class=${'bio bio-' + like}>
    <span class="bio-face">${src ? html`<img src=${src} alt="" draggable=${false} />` : html`<b>${(c.name || '?').replace('@', '')[0]?.toUpperCase()}</b>`}</span>
    <div class="bio-in"><div class="bio-top"><h1>${name}${'\u00a0'}<${Badge} p=${c.p} /></h1>${like === 'tt' && big && html`<p class="bio-name">${c.name}</p>`}</div>
    ${like === 'yt' ? html`<p class="bio-facts">${at && html`<span class="bio-at">@${at}</span>`}${row}</p>` : n.length > 0 && html`<p class="bio-facts nums">${row}</p>`}
    ${(like === 'ig' && big || text || children) && html`<div class="bio-low">${like === 'ig' && big && html`<p class="bio-name">${c.name}</p>`}${text && html`<${Words} key=${c.id} text=${text} />`}${children}</div>`}</div>
    ${c.own && html`<div class="bio-way">${stuck ? html`<span class="how bad" title=${y.trouble.text}><${Icon} n="warning-circle" s=${13} />${PLATFORMS[c.p].name} antwortet nicht</span>` : html`<${How} c=${c} />`}${y && !y.signed && !S.phone && html`<button class="pill small ghost" onClick=${() => openSheet({ type: 'connect', p: c.p })}>Verbinden</button>`}</div>`}
  </header>`;
}
