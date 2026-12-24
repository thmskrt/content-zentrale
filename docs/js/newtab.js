// The new-tab page. As in a browser there is a field on top and below it, as round pictures, the places one goes to: his own channels
// large, then those he observes. The field finds one of them or opens another one.

const HOSTS = [['yt', /youtu\.?be/], ['tt', /tiktok\./], ['ig', /instagram\./], ['sc', /snapchat\./], ['tw', /twitch\./], ['x', /(^|\/|\.)(x|twitter)\.com/]];
const showChannel = c => { if (S.phone || !c.open) openTab(c); else go({}, c.id); };

// The connection behind a channel. It would bring the channel back with the next numbers, so the two go together
const tied = c => S.mode === 'own' && c.own && !!WANTS[c.p] && !!stateOf(c.p).signed && (isLive(c) || !D().channels.some(x => x !== c && x.own && x.p === c.p));
async function dropChannel(c) {
  if (!c.own) { removeWatched(c); own.bare(!D().channels.length); return; }
  const d = D(), both = tied(c), name = tabName(c); if (both) try { await (c.p === 'yt' ? zentrale.signOut() : zentrale.disconnect(c.p)); } catch (e) { say(e); return; }
  const k = d.channels.indexOf(c); if (k < 0) return; d.channels.splice(k, 1); own.drop('channels', c.id); own.bare(!d.channels.length); if (S.tab === c.id) S.tab = 'alle'; draw();
  toast(both ? `${name} getrennt und entfernt` : `${name} entfernt`, both ? null : () => { d.channels.splice(k, 0, c); own.bare(false); saveChannels(); });
}
// The cross on a channel. What hangs on a connection asks first, everything else goes at once and can be taken back
function DoorX({ c }) {
  const { open, by, close, flip, room } = usePop(), name = c.own ? tabName(c) : c.name, ask = tied(c); if (ask && S.phone) return null; // the connection is on the Mac
  return html`<span class="door-out" ...${room}><button type="button" class="door-x" ref=${by} aria-label=${`${name} entfernen`} title="Entfernen" onClick=${ask ? flip : () => dropChannel(c)}><${Icon} n="x" s=${13} /></button>
    ${open && html`<${Pop} by=${by} label=${`${name} entfernen`} cls="ask-pop" onClose=${() => close()}><h3>${name} entfernen?</h3><p>Die Verbindung mit ${PLATFORMS[c.p].name} wird dabei getrennt. Deine Videos und Ideen bleiben.</p><footer><button type="button" class="pill small" data-first onClick=${() => { close(); dropChannel(c); }}>Entfernen</button><button type="button" class="pill small ghost" onClick=${() => close(true)}>Abbrechen</button></footer></${Pop}>`}</span>`;
}

function Door({ c, first }) {
  const line = c.own ? c.fans ? `${short(c.fans)} ${PLATFORMS[c.p].fans}` : '' : c.usual ? `üblich ${short(c.usual)} Aufrufe` : PLATFORMS[c.p].name;
  const name = c.own ? tabName(c) : c.name, also = c.own && c.name && !name.startsWith(c.name) && D().channels.some(x => x.own && x.name && x.name !== c.name) && c.name, join = c.own && S.mode === 'own' && !S.phone && WANTS[c.p] && !stateOf(c.p).signed;
  return html`<div class="door-w"><button type="button" class=${'door' + (first ? ' first' : '')} data-door=${c.id} aria-label=${`${name} öffnen`} onClick=${() => showChannel(c)}><${Face} c=${c} s=${S.phone ? c.own ? 84 : 60 : c.own ? 128 : 76} m=${c.own ? .3 : .36} /><span><b>${name}</b>${(line || also) && html`<em>${[line, also].filter(Boolean).join(' · ')}</em>`}<${How} c=${c} /></span></button>
    <${DoorX} c=${c} />${join && html`<button type="button" class="way" onClick=${() => openSheet({ type: 'connect', p: c.p })}>Verbinden</button>`}</div>`;
}

function NewTab() {
  const pre = S.preset || {}, [t, setT] = useState(''), [p, setP] = useState(pre.p || 'yt'), [said, setMine] = useState(pre.own);
  useEffect(() => { delete S.preset; }, []);
  const all = D().channels, q = t.trim().toLowerCase().replace(/^@/, ''), exactly = /[@/]/.test(t), found = c => !q || [c.name, c.handle, PLATFORMS[c.p].name].some(x => x?.toLowerCase().includes(q));
  const mine0 = all.filter(c => c.own), own0 = sorted(mine0, c => isLive(c) ? 0 : 1).filter(found), seen = sorted(all.filter(c => !c.own), c => c.closed || 0, true).filter(found), hit = q && !exactly ? own0[0] || seen[0] : null;
  // A platform that is connected already has its channel. A new name there is most likely somebody else's
  const mine = said ?? !mine0.some(c => c.p === p && isLive(c)), missing = S.mode === 'own' && !S.phone && !q ? ['yt', ...NETS].filter(x => !stateOf(x).signed && !mine0.some(c => c.p === x)) : [];
  const type = v => { setT(v); const f = HOSTS.find(([, re]) => re.test(v.toLowerCase())); if (f) setP(f[0]); };
  const handle = (/@([\w.-]+)/.exec(t) || /\/([\w.-]+)\/?$/.exec(t.trim()) || [, t.trim().replace(/\s+/g, '')])[1];
  const add = () => {
    if (!handle) return; const old = all.find(c => c.p === p && c.handle?.toLowerCase() === '@' + handle.toLowerCase());
    // a platform the brand is not on yet joins the brand, a second channel on the same platform stands for itself
    const kin = mine && all.find(x => x.own && x.brand && !all.some(y => y.own && y.brand === x.brand && y.p === p));
    const c = old || { id: 'k' + uid().slice(1), p, ...(kin && { brand: kin.brand }), name: /[@/]/.test(t) ? handle : t.trim(), handle: '@' + handle, own: mine, takt: PLATFORMS[p].wide ? 1 : 3, usual: 0, fans: 0 };
    if (!old) all.push(c); own.bare(false); openTab(c);
  };
  return html`<div class="page newtab"><form onSubmit=${e => { e.preventDefault(); hit ? showChannel(hit) : add(); }}>
    <h1 class="sr"><label for="new-handle">Welcher Kanal?</label></h1>
    <input id="new-handle" class="giant" aria-describedby="new-how" autocomplete="off" autocapitalize="off" spellcheck=${false} placeholder="Welcher Kanal?" value=${t} onInput=${e => type(e.currentTarget.value)} /><p id="new-how">Name, @name oder Link</p></form>
  ${own0.length + missing.length > 0 && html`<section class="shelf"><h2 class="sr">Deine Kanäle</h2><div class="doors big">${own0.map(c => html`<${Door} key=${c.id} c=${c} first=${c === hit} />`)}
    ${missing.map(x => html`<div class="door-w" key=${x}><button type="button" class="door off" onClick=${() => openSheet({ type: 'connect', p: x })}><span class="door-m"><${Mark} p=${x} s=${S.phone ? 30 : 44} /></span><span><b>${PLATFORMS[x].name}</b><em>Verbinden</em></span></button></div>`)}</div></section>`}
  ${seen.length > 0 && html`<section class="shelf"><header><h2>Beobachtet</h2></header><div class="doors">${seen.map(c => html`<${Door} key=${c.id} c=${c} first=${c === hit} />`)}</div></section>`}
  ${q && html`<section class="shelf other"><header><h2>${hit ? `Oder „${handle}“ neu öffnen` : `„${handle}“ öffnen`}</h2></header>
    <div class="plats" role="group" aria-label="Plattform">${Object.entries(PLATFORMS).map(([id, x]) => html`<button type="button" key=${id} aria-pressed=${p === id} onClick=${() => setP(id)}><${Mark} p=${id} s=${28} /><span>${x.name}</span></button>`)}</div>
    <footer><${Seg} label="Wem gehört der Kanal" value=${mine} options=${[[true, 'Mein Kanal'], [false, 'Nur beobachten']]} onPick=${setMine} /><button type="button" class=${'pill' + (hit ? ' ghost' : '')} disabled=${!handle} onClick=${add}>Öffnen</button></footer></section>`}
  </div>`;
}
