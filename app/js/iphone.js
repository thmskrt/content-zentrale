// The iPhone and the Mac show the same entries. Here: taking over what changed on the other device, and pairing.

S.phone ||= false;               // true on the iPhone, set by its own start script
S.pair = { on: false };          // state of the sync

// Entries are open on the page while others arrive. What stands there and is not saved yet is joined with the news.
function adopt(patches) {
  if (S.own.state !== 'ok' || S.gate) return;
  const out = [];
  for (const [kind, id, was, now] of patches) {
    const list = S.own[kind], k = list.findIndex(x => x.id === id), o = list[k];
    if (!now) { if (k >= 0 && !own.timers.has(kind + '/' + id)) list.splice(k, 1); continue; }
    if (!o) { kind === 'items' && now.state === 'idea' ? list.unshift(structuredClone(now)) : list.push(structuredClone(now)); continue; }
    const next = structuredClone(was ? Abgleich.merge(was, JSON.parse(JSON.stringify(o)), now) : now); // without "was" ours is only the suggested first channel
    for (const key of Object.keys(o)) if (!(key in next)) delete o[key]; Object.assign(o, next); out.push([kind, id, o]);
  }
  S.own.channels.sort((a, b) => (a.n ?? 0) - (b.n ?? 0));
  if (S.mode === 'own') { const h = here(), c = chan(S.tab); if (h.v === 'video' && !item(h.id)) { h.v = 'start'; delete h.id; } if (S.tab !== 'alle' && S.tab !== 'neu' && !c?.open) { S.tab = 'alle'; setHash(); } }
  if (out.length) own.many(out);
  seriesCache.clear(); draw();
}
zentrale.on('adopt', adopt);
zentrale.on('phone', x => { S.pair = x; draw(); });
zentrale.on('picture', id => { for (const i of document.querySelectorAll(`img[src*="${CSS.escape(id)}"]`)) { const s = i.src, l = i.srcset; i.removeAttribute('srcset'); i.removeAttribute('src'); i.style.visibility = ''; if (l) i.srcset = l; i.src = s; } });

const syncedAt = at => `${dayDiff(at) === 0 ? 'heute' : when(at).toLowerCase()} um ${fTime(at)}`;
const HUB = 'https://github.com/', WEB = 'https://thmskrt.github.io/content-zentrale/';
const LINKS = { store: HUB + 'new?name=zentrale-daten&visibility=private', key: HUB + 'settings/personal-access-tokens/new?name=Content-Zentrale&description=Abgleich+mit+dem+iPhone&expires_in=none&contents=write' };

function Qr({ text, label }) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return html`<svg class="qr" viewBox=${`0 0 ${n + 8} ${n + 8}`} role="img" aria-label=${label} shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff" /><path d=${d} fill="#000" /></svg>`;
}

// Two codes: the first brings the app onto the phone, the second connects it with this Mac
function PairCodes() {
  const [code, setCode] = useState(null), [before] = useState(S.pair.met || 0), done = (S.pair.met || 0) !== before; // compared with the last note, not with this Mac's clock
  useEffect(() => { zentrale.phone('code').then(setCode, say); }, []);
  useEffect(() => { if (done) return; const t = setInterval(() => zentrale.phone('look').then(x => { S.pair = x; draw(); }, () => {}), 4000); return () => clearInterval(t); }, [done]);
  if (done) return html`<section class="connect done"><${Medal} on><${Icon} n="device-mobile" s=${40} /></${Medal}><h1>Dein iPhone ist gekoppelt.</h1><p>Was du hier änderst, steht kurz darauf auch dort, und umgekehrt.</p><footer><button class="pill" onClick=${closeSheet}>Fertig</button></footer></section>`;
  return html`<section class="connect pair"><h1>Jetzt das iPhone.</h1>
    <ol><li><div><h2>App laden</h2><p>Öffne die Kamera, halte sie auf den Code und tippe auf den Link. In Safari dann auf „Teilen“ und „Zum Home-Bildschirm“.</p></div><${Qr} text=${WEB} label="Adresse der App" /></li>
      <li><div><h2>Koppeln</h2><p>Öffne die Zentrale vom Home-Bildschirm und tippe dort auf „Code scannen“. Zeig diesen Code sonst niemandem, er öffnet deine Einträge.</p><button class="quiet" onClick=${() => zentrale.copy(code).then(() => toast('Kopiert. Auf dem iPhone kannst du ihn einsetzen.'), say)}>Code kopieren</button></div>${code ? html`<${Qr} text=${code} label="Code zum Koppeln" />` : html`<span class="qr" />`}</li></ol>
    ${before ? html`<p class="wait-line" role="status">Ein iPhone ist schon gekoppelt. Die Codes brauchst du nur für ein weiteres Gerät.</p>` : html`<p class="wait-line" role="status">Warte auf dein iPhone.</p>`}<footer><button class="pill ghost" onClick=${closeSheet}>Schließen</button></footer></section>`;
}
function PhoneSheet() {
  const p = S.pair, [codes, setCodes] = useState(false), [renewing, setRenewing] = useState(false), [key, setKey] = useState(''), [asking, setAsking] = useState(false), bad = ['login', 'rights'].includes(p.trouble?.kind);
  const link = e => { e.preventDefault(); if (!key.trim() || asking) return; setAsking(true); zentrale.phone('connect', key).then(x => { S.pair = x; setKey(''); setRenewing(false); setCodes(true); draw(); }, say).finally(() => setAsking(false)); };
  let body;
  if (codes) body = html`<${PairCodes} />`;
  else if (p.on && !renewing) body = html`<section class="connect done"><${Medal} on=${!bad && p.met > 0}><${Icon} n="device-mobile" s=${40} /></${Medal}><h1>${bad ? 'GitHub braucht einen neuen Schlüssel.' : p.met ? 'Dein iPhone ist gekoppelt.' : 'Es fehlt nur noch das iPhone.'}</h1><p>${p.trouble ? p.trouble.text + ' ' : ''}${bad ? 'Danach koppelst du das iPhone einmal neu. Deine Einträge bleiben auf beiden Geräten.' : p.at ? `Zuletzt abgeglichen ${syncedAt(p.at)}.` : ''}</p>
    <footer>${bad ? html`<button class="pill" onClick=${() => setRenewing(true)}>Schlüssel erneuern</button>` : html`<button class="pill" data-focus onClick=${p.met ? closeSheet : () => setCodes(true)}>${p.met ? 'Fertig' : 'Codes zeigen'}</button>${p.met > 0 && html`<button class="pill ghost" onClick=${() => setCodes(true)}>Codes zeigen</button>`}`}<button class="quiet" onClick=${() => { zentrale.phone('off').catch(say); closeSheet(); }}>Trennen</button></footer></section>`;
  else body = html`<section class="connect"><${Medal}><${Icon} n="device-mobile" s=${26} /></${Medal}><h1>Die Zentrale auf deinem iPhone.</h1><p>Beide Geräte treffen sich in einem privaten Speicher in deinem GitHub-Konto. Alles darin ist verschlüsselt, lesen können es nur dieser Mac und dein iPhone.</p>
    <ol><li><div><h2>Speicher anlegen</h2><p>Alles ist schon ausgefüllt. Prüfe, dass „Private“ gewählt ist, und klicke unten auf „Create repository“.</p></div><${Out2} to=${LINKS.store}>Öffnen</${Out2}></li>
      <li><div><h2>Schlüssel erstellen</h2><p>Wähle bei „Repository access“ den Punkt „Only select repositories“ und dort zentrale-daten. Der Rest ist ausgefüllt. Unten auf „Generate token“, dann kopieren.</p></div><${Out2} to=${LINKS.key}>Öffnen</${Out2}></li>
      <li class="drop keys"><form onSubmit=${link}><h2>Schlüssel einsetzen</h2><p>Er beginnt mit github_pat_ und bleibt auf diesem Mac und deinem iPhone.</p><div><label for="key-hub"><span class="sr">Schlüssel von GitHub</span><input id="key-hub" type="password" autocomplete="off" spellcheck=${false} placeholder="Schlüssel von GitHub" value=${key} onInput=${e => setKey(e.currentTarget.value)} /></label><button class="pill" disabled=${!key.trim() || asking}>${asking ? 'Wird geprüft' : 'Verbinden'}</button></div></form></li></ol></section>`;
  return html`<${Sheet} label="iPhone" cls="connect-sheet">${body}</${Sheet}>`;
}

/* ---------- on the iPhone ---------- */

// Signing in to the services stays on the Mac
const AtMac = ({ p, onSkip }) => html`<section class="connect done"><${Medal}><${Mark} p=${p} s=${34} /></${Medal}><h1>${PLATFORMS[p].name} verbindest du am Mac.</h1><p>Öffne dort die Zentrale und wähle im Menü „Verbindungen“. Die Zahlen erscheinen danach auch hier.</p>${onSkip && html`<footer><button class="pill ghost" onClick=${onSkip}>Von Hand eintragen</button></footer>`}</section>`;
function PhoneLine() {
  const p = S.pair, bad = p.trouble && p.trouble.kind !== 'offline';
  return html`<p class="foot link-line" role="status">${p.trouble ? p.trouble.text + ' ' : ''}${p.at ? `${bad || p.trouble ? 'Zuletzt mit' : 'Mit'} deinem Mac abgeglichen ${syncedAt(p.at)}.` : ''} <button class="quiet" onClick=${() => openSheet({ type: 'link' })}>Verbindung</button></p>`;
}
const LinkSheet = () => html`<${Sheet} label="Verbindung zum Mac" cls="connect-sheet"><section class="connect done"><h1>Mit deinem Mac verbunden.</h1><p>${S.pair.trouble ? S.pair.trouble.text + ' ' : ''}Änderungen gehen in beide Richtungen, auch wenn der Mac gerade aus ist. Zahlen holt der Mac.</p>
  <footer><button class="pill" data-focus onClick=${() => { zentrale.phone('run'); closeSheet(); }}>Jetzt abgleichen</button><button class="quiet" onClick=${() => { closeSheet(); zentrale.phone('off'); }}>Dieses iPhone trennen</button></footer></section></${Sheet}>`;
