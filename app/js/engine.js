// The engine as the page sees it: what it is working on, what it has made, and how one talks with it.
// The work itself happens on the Mac (main/engine). On the iPhone and with the example entries none of this is offered.

S.engine = { writer: {}, abo: {}, claude: {}, eleven: {}, gemini: {}, painter: {}, models: [] }; // connections: { on, trouble, … }, models: which Claude one can choose
S.jobs = [];  // what is being worked on, for all videos: { id, kind, title, item, step, about, state, text, done, error, result }
S.work = {};  // per video: talks, takes, scenes, earlier versions (main/engine/work.js), loaded when somebody asks
S.live = {};  // per job: something half done to show meanwhile

const canEngine = () => S.mode === 'own' && !S.phone;
// Asks the Mac. What was typed last goes first, so that the engine knows it too. please() says it when something goes wrong
const engine = (part, what, ...a) => { own.flush(); return zentrale.engine(part, what, ...a); };
const please = (part, what, ...a) => engine(part, what, ...a).catch(say);

// Whether somebody is there who writes, and where to connect them otherwise. Google costs nothing, so it comes first
const writes = () => !!S.engine.writer?.on, writerPlace = () => S.engine.writer?.by || 'gemini';

/* ---------- what there is ---------- */

const NO_WORK = { chats: {}, rates: [], past: {}, covers: [], takes: {}, take: {}, scenes: {}, scene: {}, sound: {}, films: [] }, askedWork = new Set();
function workOf(i) {
  if (!S.work[i.id] && canEngine() && !askedWork.has(i.id)) { askedWork.add(i.id); zentrale.engine('work', 'get', i.id).then(w => { S.work[i.id] = w; draw(); }, () => askedWork.delete(i.id)); }
  return S.work[i.id] || NO_WORK;
}
const jobsOf = (i, step, about) => S.jobs.filter(j => j.item === i.id && (!step || j.step === step) && (about === undefined || j.about === about));
const isWorking = j => j.state === 'running' || j.state === 'waiting', isStuck = j => j.state === 'needs' || j.state === 'error';
// The job of one kind for a video, if there is one: working or stuck
const jobFor = (i, kind, about) => S.jobs.find(j => j.item === i.id && j.kind === kind && (about === undefined || j.about === about) && j.state !== 'ready');

const takeEngine = d => { if (d.engine) S.engine = d.engine; if (d.jobs) S.jobs = d.jobs; };
zentrale.on('engine', x => { S.engine = x; draw(); });
zentrale.on('jobs', l => { const ids = new Set(l.map(j => j.id)); for (const id in S.live) if (!ids.has(id)) delete S.live[id]; S.jobs = l; draw(); });
zentrale.on('work', w => { if (askedWork.has(w.id)) { S.work[w.id] = w; draw(); } });
zentrale.on('live', ({ job, x }) => { S.live[job] = x; draw(); });

/* ---------- small things every step uses ---------- */

// The pen: lets the engine write something. What it does is said by the label, or by the button itself (says) where it stands alone
const Pen = ({ label, says, busy, onClick, disabled }) => html`<button type="button" class=${'pen' + (busy ? ' busy' : '') + (says ? ' says' : '')} aria-label=${label} title=${label} disabled=${disabled || busy} onClick=${onClick}><${Icon} n="pen-nib" s=${says ? 18 : 20} />${says}</button>`;

const SERVICE = { abo: 'Claude-Abo', claude: 'Claude', eleven: 'ElevenLabs', gemini: 'Google', bilder: 'Cloudflare' };
// How a job is doing, in one line: what happens right now, or what it is waiting for and the way out
function JobLine({ j }) {
  const e = j.error, again = html`<button class="pill small ghost" onClick=${() => please('jobs', 'again', j.id)}>Noch einmal</button>`, stop = html`<button class="job-x" aria-label=${`„${j.title}“ anhalten`} title="Anhalten" onClick=${() => please('jobs', 'stop', j.id)}><${Icon} n="x" s=${14} /></button>`;
  if (j.state === 'running') return html`<div class=${'job st-' + j.step} role="status"><i class="job-spin" /><p><b>${j.title}</b>${j.text && html`<span>${j.text}</span>`}</p>${stop}${j.done > 0 && html`<span class="job-bar"><b style=${`width:${j.done * 100}%`} /></span>`}</div>`;
  if (j.state === 'waiting') return html`<div class="job" role="status"><i class="job-dot" /><p><b>${j.title}</b><span>${e ? `${e.text} ${j.until - Date.now() > 9e4 ? `Weiter ${when(new Date(j.until)).toLowerCase()} um ${fTime(j.until)}.` : 'Gleich noch einmal.'}` : 'Kommt gleich dran'}</span></p>${stop}</div>`;
  if (!isStuck(j)) return null;
  const go = e.kind === 'login' || e.kind === 'money' || e.kind === 'quota' || e.kind === 'limit', on = S.engine[e.service]?.on; // connected and still refused: there is something to read, not something to connect
  return html`<div class="job stuck" role="status"><${Asker} p=${e.service} step=${j.step} s=${36} bad /><p><b>${j.title}</b><span>${e.text}</span></p>${go && e.service && html`<button class="pill small" onClick=${() => openSheet({ type: 'connect', p: e.service })}>${e.kind === 'login' && !on ? 'Verbinden' : 'Beheben'}</button>`}${e.kind !== 'ok' && again}${stop}</div>`;
}
// Everything that is going on in a step, except what is said elsewhere
const JobLines = ({ i, step, not = [] }) => { const l = jobsOf(i, step).filter(j => j.state !== 'ready' && j.kind !== 'chat' && !not.includes(j.kind)); return l.length > 0 && html`<div class="jobs">${l.map(j => html`<${JobLine} key=${j.id} j=${j} />`)}</div>`; };

// Thumb up or down for something the engine has made. The engine learns from it (Engine page)
function Rate({ i, step, id, what }) {
  const r = workOf(i).rates.find(r => r.step === step && r.ref === id), [ask, setAsk] = useState(false), [note, setNote] = useState('');
  const put = (v, note) => { please('work', 'rate', i.id, { step, ref: id, what, v, note }); };
  const tell = e => { e.preventDefault(); setAsk(false); if (note.trim()) put(-1, note.trim()); };
  return html`<span class="rate"><button aria-label="Gefällt mir" title="Gefällt mir" aria-pressed=${r?.v === 1} onClick=${() => { setAsk(false); put(r?.v === 1 ? 0 : 1); }}><${Icon} n=${r?.v === 1 ? 'thumbs-up-fill' : 'thumbs-up'} s=${18} /></button>
    <button aria-label="Gefällt mir nicht" title="Gefällt mir nicht" aria-pressed=${r?.v === -1} onClick=${() => { setNote(r?.note || ''); setAsk(r?.v !== -1); put(r?.v === -1 ? 0 : -1); }}><${Icon} n=${r?.v === -1 ? 'thumbs-down-fill' : 'thumbs-down'} s=${18} /></button>
    ${ask && html`<form onSubmit=${tell}><label class="sr" for=${'why-' + id}>Was stört dich?</label><input id=${'why-' + id} autocomplete="off" placeholder="Was stört dich?" value=${note} onInput=${e => setNote(e.currentTarget.value)} onBlur=${tell} ref=${e => e && !e.met && (e.met = true, queueMicrotask(() => e.focus()))} /></form>`}</span>`;
}

// What the step looked like before. Going back is itself a version, so nothing is ever lost
function Versions({ i, step }) {
  const l = workOf(i).past[step] || [], [open, setOpen] = useState(false); if (!l.length) return null;
  const back = v => engine('work', 'back', i.id, step, v.id).then(was => toast('Zurückgeholt', () => please('work', 'back', i.id, step, was)), say);
  return html`<div class="past"><button class="quiet" aria-expanded=${open} onClick=${() => setOpen(!open)}><${Icon} n="clock-counter-clockwise" s=${16} />Frühere Fassungen</button>
    ${open && html`<ul>${l.map(v => html`<li key=${v.id}><span>${dayDiff(v.at) === 0 ? fTime(v.at) : fShort(v.at)}</span><p>Vor „${v.why}“</p><button class="pill small ghost" onClick=${() => back(v)}>Zurückholen</button></li>`)}</ul>`}</div>`;
}

/* ---------- what is left ---------- */

// What a step uses up, beside it and always as it is right now: { name, says, share } or null while a service is not connected. share: how much is gone, 0 to 1
const QUOTA = {
  writer: () => ({ abo: QUOTA.abo, claude: QUOTA.claude })[writerPlace()]?.() ?? QUOTA.hydrogen(),
  abo: () => { const g = S.engine.abo; return g.on && { says: g.until ? `Ausgeschöpft, weiter ${g.until}` : 'Im Abo enthalten', share: g.until ? 1 : 0 }; },
  // The best model has few requests a day. After that a simpler one goes on, and that shall not be a secret
  hydrogen: () => { const g = S.engine.gemini, m = S.engine.writer?.best; if (!g?.on || !m) return null; const n = g.used?.[m] || 0, of = g.limit?.[m]; return { says: of ? n < of ? `Noch ${of - n} Anfragen heute` : 'Für heute aufgebraucht, ein einfacheres Modell macht weiter' : !n ? 'Heute noch keine Anfrage' : n === 1 ? 'Eine Anfrage heute' : `${n} Anfragen heute`, share: of ? n / of : 0 }; },
  claude: () => { const g = S.engine.claude; return g.on && { says: `${euro(g.spent).replace(' $', '')} von ${nfs.format(g.limit)} $ diesen Monat`, share: g.limit ? g.spent / g.limit : 1 }; },
  eleven: () => { const g = S.engine.eleven, p = g.plan; return g.on && p?.of > 0 && { says: `Noch ${num(Math.max(0, p.of - p.used))} Zeichen`, share: p.used / p.of }; },
  // Google never says how much is left, only when nothing is. Until then stands here what was used
  gemini: () => { const g = S.engine.gemini; if (!g?.on) return null; const l = Object.entries(g.used || {}).filter(x => x[1] && (!g.models || g.models.includes(x[0]))), n = l.reduce((n, x) => n + x[1], 0), one = l.length === 1 && g.limit?.[l[0][0]]; return { says: one ? n < one ? `Noch ${one - n} Anfragen heute` : 'Für heute aufgebraucht' : !n ? 'Heute noch keine Anfrage' : n === 1 ? 'Eine Anfrage heute' : `${n} Anfragen heute`, share: one ? n / one : 0 }; },
  bilder: () => S.images?.on && S.images.left != null && { says: S.images.left ? `Noch ${S.images.left} Bilder heute` : 'Heute keine Bilder mehr', share: 1 - S.images.left / 61 },
};
const USES = { idee: ['writer'], verpackung: ['writer', 'bilder'], skript: ['writer'], stimme: ['writer', 'gemini', 'eleven'], schnitt: ['writer', 'bilder', 'eleven'], upload: ['writer'] };
function Quotas({ uses }) {
  const l = canEngine() ? uses.map(p => [p, QUOTA[p]()]).filter(x => x[1]) : [];
  return l.length > 0 && html`<ul class="quotas" aria-label="Was noch übrig ist">${l.map(([p, q]) => html`<li key=${p}><b>${p === 'writer' ? writerPlace() !== 'gemini' ? SERVICE[writerPlace()] : S.engine.writer.names[S.engine.writer.best] : p === 'gemini' && uses.includes('writer') ? 'Stimme' : SERVICE[p]}</b><span>${q.says}</span><i><u style=${`width:${Math.min(100, Math.max(q.share > 0 ? 1 : 0, q.share * 100))}%`} /></i></li>`)}</ul>`;
}

/* ---------- the three approvals ---------- */

// gate: what is approved, on which steps it checks everything off, and what is said
const GATES = { verpackung: { gate: 'idee', steps: ['idee', 'verpackung'], go: 'Idee freigeben', ok: i => !!i.title.trim() && !!i.cover }, skript: { gate: 'skript', steps: ['skript'], go: 'Skript freigeben', ok: i => wordsIn(Secs.scriptOf(i)) > 0 }, schnitt: { gate: 'schnitt', steps: ['schnitt'], go: 'Rohschnitt freigeben', ok: i => { const l = Secs.secsOf(i).filter(s => s.text.trim()); return l.length > 0 && l.every(s => Secs.sceneOf(workOf(i), s)); } } };
const approved = (i, gate) => !!i.ok?.[gate];
const engineOn = () => canEngine() && !!(writes() || S.engine.eleven.on || S.engine.gemini?.on);
function Approve({ i, step }) {
  const g = GATES[step]; if (!g || !engineOn()) return null; const on = approved(i, g.gate);
  const flip = () => {
    const was = { ok: i.ok, tasks: structuredClone(i.tasks) }; i.ok = { ...i.ok, [g.gate]: on ? null : iso(new Date()) }; if (!on) for (const s of g.steps) for (const t of (i.tasks[s] = tasksOf(i, s))) t.done = true; save(i); draw();
    toast(on ? 'Freigabe zurückgenommen' : 'Freigegeben', () => { Object.assign(i, was); if (!was.ok) i.ok = {}; save(i); });
  };
  return html`<button class=${'pill approve' + (on ? ' ghost' : '')} aria-pressed=${on} disabled=${!on && !g.ok(i)} title=${on ? 'Freigabe zurücknehmen' : null} onClick=${flip}><${Icon} n=${on ? 'check-circle-fill' : 'check'} s=${18} />${on ? 'Freigegeben' : g.go}</button>`;
}

/* ---------- talking ---------- */

// The conversation beside a step. about: { id, label } when it is only about one section or scene, onAbout(null) lets go of it.
// Offer: how a proposal of this step is shown, gets { i, m, offer }. hints: what one could say, as long as nothing has been said
function Chat({ i, step, about = null, onAbout, Offer, hints = [] }) {
  const w = workOf(i), list = w.chats[step] || [], mine = S.jobs.find(j => j.item === i.id && j.kind === 'chat' && j.step === step && j.state !== 'ready'), h = here(), key = `say-${i.id}-${step}`, text = h[key] || '', end = useRef(), n = list.length;
  useEffect(() => { const e = end.current; if (e) e.scrollTop = e.scrollHeight; }, [n, mine?.state]);
  const put = t => { h[key] = t; draw(); }, send = t => { if (!t.trim()) return; put(''); please('chat', 'send', i.id, step, t.trim(), about); };
  const take = m => engine('chat', 'take', i.id, step, m.id).then(v => v && toast('Übernommen', () => please('work', 'back', i.id, step, v)), say);
  return html`<aside class="chat" aria-label="Gespräch mit der Engine">
    <header><h2>Engine</h2><${Versions} i=${i} step=${step} /></header>
    ${n > 0 && html`<div class="talk" ref=${end} role="log">${list.map(m => html`<article key=${m.id} class=${'say ' + (m.who === 'ich' ? 'me' : 'it')}>${m.about && html`<em>${m.about.label}</em>`}<p>${m.text}</p>
      ${m.offer && html`<div class=${'offer-card ' + m.offer.state}>${Offer ? html`<${Offer} i=${i} m=${m} offer=${m.offer} />` : html`<p><b>${m.offer.label}</b></p>`}
        ${m.offer.state === 'open' ? html`<footer><button class="pill small" onClick=${() => take(m)}>Übernehmen</button><button class="pill small ghost" onClick=${() => please('chat', 'drop', i.id, step, m.id)}>Verwerfen</button></footer>` : html`<footer><span>${m.offer.state === 'taken' ? 'Übernommen' : 'Verworfen'}</span></footer>`}</div>`}</article>`)}
      ${mine && isWorking(mine) && html`<p class="thinks" role="status"><i /><span>${mine.text || (mine.error ? 'Versucht es gleich noch einmal' : 'Denkt nach')}</span></p>`}</div>`}
    ${mine && isStuck(mine) && html`<${JobLine} j=${mine} />`}
    ${!writes() ? html`<div class="chat-off"><p>Verbinde Google, dann änderst du hier alles im Gespräch.</p><button class="pill small" onClick=${() => openSheet({ type: 'connect', p: writerPlace() })}>Verbinden</button></div>`
      : html`<form class="chat-in" onSubmit=${e => { e.preventDefault(); send(text); }}>
        ${about && html`<p class="chat-about">Nur ${about.label}<button type="button" aria-label="Wieder alles" onClick=${() => onAbout?.(null)}><${Icon} n="x" s=${12} /></button></p>`}
        <div class="grow"><div aria-hidden="true">${(text || ' ') + '\n'}</div><textarea id="chat-in" rows="1" aria-label="Was soll anders werden?" placeholder=${n ? 'Antworten' : 'Was soll anders werden?'} value=${text} onInput=${e => put(e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(text); } }} /></div>
        <button class="round light" aria-label="Senden" disabled=${!text.trim()}><${Icon} n="arrow-up" s=${18} /></button></form>
      ${!n && hints.length > 0 && html`<ul class="hints">${hints.map(t => html`<li key=${t}><button onClick=${() => { put(t); document.getElementById('chat-in')?.focus(); }}>${t}</button></li>`)}</ul>`}`}
    <${Quotas} uses=${USES[step] || []} />
  </aside>`;
}

/* ---------- what stands in a step ---------- */

// Every step of a video registers itself here from its own file: { Panel, Stage?, Pick?, Aside?, wide? }
// Panel: the tool below the picture. Stage: takes the place of the picture. Pick: controls on it. Aside: the conversation beside the tool, the queue otherwise. wide: the tool has two halves of its own
const DESKS = {};

/* ---------- connecting ---------- */

const saidBy = x => x.message.replace(/^Error invoking.*?Error: /, '');
const PLACES = {
  abo: { name: 'Claude-Abo', does: 'Schreibt alles, in deinem Abo enthalten', title: 'Dein Claude-Abo schreibt.', about: 'Titel, Skripte und Gespräche kommen von Claude Opus. Das zählt zu den Grenzen deines Abos und kostet nichts extra. Die Zentrale startet dafür Claude Code auf diesem Mac, angemeldet bist du nur dort.' },
  gemini: { name: 'Google AI Studio', icon: 'user-sound', does: 'Schreibt und spricht, kostenlos', title: 'Google schreibt und spricht.', about: 'Gemini 4 Hydrogen schreibt Titel, Skripte und Gespräche, eine Stimme von Google spricht sie ein. Kostenlos bis zu einer Tagesmenge, die Google festlegt. Danach hilft ein einfacheres Modell aus, oder es geht am nächsten Tag von selbst weiter. Der Schlüssel bleibt verschlüsselt auf diesem Mac.', field: 'Schlüssel, beginnt mit AIza oder AQ.',
    steps: [['Schlüssel erstellen', 'Melde dich mit deinem Google-Konto an, wähle „API-Schlüssel erstellen“ und kopiere ihn. Eine Zahlungsart brauchst du nicht.', 'https://aistudio.google.com/api-keys']] },
  claude: { name: 'Claude mit Schlüssel', icon: 'pen-nib', does: 'Mit Schlüssel, zusätzlich zum Abo zu bezahlen', title: 'Claude schreibt mit.', about: 'Titel, Skripte und alle Gespräche kommen dann von Claude, über deinen eigenen Zugang. Bezahlt wird nach Verbrauch, ein ganzes Video kostet ungefähr zwei bis vier Dollar. Der Schlüssel bleibt verschlüsselt auf diesem Mac.', field: 'Schlüssel, beginnt mit sk-ant-',
    steps: [['Konto anlegen und Guthaben aufladen', 'Das ist ein eigenes Konto bei Anthropic, unabhängig von deinem Claude-Abo. Fünf Dollar reichen für den Anfang.', 'https://platform.claude.com/settings/billing'], ['Schlüssel erstellen', 'Wähle „Create Key“, nenne ihn „Content-Zentrale“ und kopiere ihn. Er wird nur einmal gezeigt.', 'https://platform.claude.com/settings/keys']] },
  eleven: { name: 'ElevenLabs', icon: 'waveform', does: 'Musik, Geräusche und Stimmen', title: 'ElevenLabs macht Musik und Geräusche.', about: 'Von dort kommen die Musik und die Geräusche, auf Wunsch auch andere Stimmen. Für Videos, mit denen du Geld verdienst, brauchst du mindestens den Tarif „Starter“. Der Schlüssel bleibt verschlüsselt auf diesem Mac.', field: 'Schlüssel, beginnt mit sk_',
    steps: [['Konto anlegen', 'Mit dem kostenlosen Tarif kannst du Stimmen ausprobieren, Musik gibt es erst ab „Starter“.', 'https://elevenlabs.io/app/subscription'], ['Schlüssel erstellen', 'Wähle „Create API Key“. Erlaube Text to Speech, Sound Effects, Music Generation und Voices (Read), dazu User (Read) für das Guthaben.', 'https://elevenlabs.io/app/settings/api-keys']] },
};
const euro = n => new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' $';
const placeSays = p => { const g = S.engine[p] || {}; return !g.on ? PLACES[p].does : g.trouble ? g.trouble.text : p === 'abo' ? QUOTA.abo().says : p === 'claude' ? `${euro(g.spent)} diesen Monat` : g.plan ? `${num(g.plan.of - g.plan.used)} Zeichen übrig` : p === 'gemini' ? QUOTA.hydrogen().says : 'Verbunden'; };
const EngineLinks = ({ pick }) => canEngine() && Object.entries(PLACES).map(([p, x]) => html`<${LinkRow} key=${p} on=${S.engine[p]?.on} bad=${!!S.engine[p]?.trouble} sign=${html`<${Sign} p=${p} s=${21} />`} name=${x.name} says=${placeSays(p)} to=${pick(p)} />`);
// Who writes, when there is a choice
const WhoWrites = () => { const l = [['abo', 'Claude-Abo'], ['gemini', 'Google, kostenlos'], ['claude', 'Claude mit Schlüssel']].filter(([k]) => S.engine[k].on); return l.length > 1 && html`<div class="cap who"><span>Es schreibt</span><${Seg} label="Wer schreibt" value=${writerPlace()} options=${l} onPick=${k => please('writer', 'choose', k)} /></div>`; };
// The subscription has no key. What is missing is one line for the Terminal, and after that it connects by itself
function ConnectAbo() {
  const x = PLACES.abo, g = S.engine.abo, t = g.trouble, [busy, setBusy] = useState(false), [bad, setBad] = useState(''), line = g.line, open = !g.on || !!t;
  const link = quiet => { if (!quiet) { setBusy(true); setBad(''); } return engine('abo', 'connect').then(() => { setBad(''); toast('Dein Claude-Abo ist verbunden.'); }, e => { if (!quiet || !S.engine.abo.line) setBad(saidBy(e)); }).finally(() => setBusy(false)); };
  useEffect(() => { if (!open || !line) return; let off = false, timer; const again = () => { timer = setTimeout(() => link(true).finally(() => !off && again()), 4000); }; again(); return () => { off = true; clearTimeout(timer); }; }, [open, line]);
  if (!open) return html`<section class="connect done"><${Medal} on><${Sign} p="abo" s=${40} /></${Medal}><h1>Dein Claude-Abo ist verbunden.</h1><p>${g.until ? `Es ist gerade ausgeschöpft. Weiter geht es ${g.until}, von selbst.` : 'Es kostet nichts extra. Ist die Grenze deines Abos erreicht, wartet die Zentrale, bis es wieder frei ist.'}</p><${WhoWrites} />
    <footer><button class="pill" data-focus onClick=${closeSheet}>Fertig</button><button class="quiet" onClick=${() => { please('abo', 'off'); closeSheet(); }}>Trennen</button></footer></section>`;
  return html`<section class="connect"><${Medal}><${Sign} p="abo" s=${24} /></${Medal}><h1>${t ? 'Melde dich noch einmal an.' : x.title}</h1><p>${t ? t.text : x.about}</p>
    ${line && html`<ol><li><div><h2>Zeile kopieren</h2><${Copy} text=${line} /><p>${line.startsWith('curl') ? 'Sie lädt Claude Code von Anthropic und startet die Anmeldung.' : 'Sie startet die Anmeldung.'}</p></div></li><li><div><h2>Im Terminal einfügen</h2><p>Öffne das Programm „Terminal“, füge die Zeile ein und drück die Eingabetaste.</p></div></li><li><div><h2>Im Browser anmelden</h2><p>Nimm das Konto mit deinem Abo. Danach verbindet sich die Zentrale von selbst.</p></div></li></ol>`}
    ${bad && !line && html`<p class="key-bad" role="alert">${bad}</p>`}<footer><button class="pill" data-focus disabled=${busy} onClick=${() => link()}>${busy ? 'Wird geprüft' : line ? 'Jetzt prüfen' : 'Verbinden'}</button>${g.on && html`<button class="quiet" onClick=${() => { please('abo', 'off'); closeSheet(); }}>Trennen</button>`}</footer></section>`;
}
function ConnectPlace({ p }) {
  const x = PLACES[p], g = S.engine[p] || {}, [key, setKey] = useState(''), [again, setAgain] = useState(false), [busy, setBusy] = useState(false), [limit, setLimit] = useState(null), [bad, setBad] = useState(''), t = g.trouble, id = 'key-' + p;
  const link = e => { e.preventDefault(); if (busy || !key.trim()) return; setBusy(true); setBad(''); engine(p, 'connect', key).then(() => { setKey(''); setAgain(false); toast(`${x.name} ist verbunden.`); }, x => { say(x); setBad(saidBy(x)); }).finally(() => setBusy(false)); };
  const cap = e => { const n = parseNum(e.currentTarget.value); setLimit(null); if (n >= 0) please('claude', 'limit', n); };
  // The key is right and still refused: what Google says, what helps, and a way to try the same key again
  const retry = () => { setBusy(true); setBad(''); engine(p, 'check').then(() => toast('Es geht wieder.'), x => setBad(saidBy(x))).finally(() => setBusy(false)); };
  if (g.on && !again && t?.help) return html`<section class="connect done"><span class="medal"><${Asker} p=${p} s=${92} bad /></span><h1>${t.text}</h1><p>${t.help}</p>${bad && html`<p class="key-bad" role="alert">${bad === `${t.text} ${t.help}` ? 'Gerade noch einmal geprüft: Es ist noch nicht behoben.' : bad}</p>`}
    <footer><button class="pill" data-focus onClick=${() => zentrale.open(t.to).catch(say)}>${/aistudio/.test(t.to) ? 'AI Studio öffnen' : /myaccount/.test(t.to) ? 'Google-Konto öffnen' : 'Google Cloud öffnen'}</button><button class="pill ghost" disabled=${busy} onClick=${retry}>${busy ? 'Wird geprüft' : 'Noch einmal prüfen'}</button><button class="quiet" onClick=${() => setAgain(true)}>Neuer Schlüssel</button><button class="quiet" onClick=${() => { please(p, 'off'); closeSheet(); }}>Trennen</button></footer></section>`;
  if (g.on && !again) return html`<section class="connect done"><${Medal} on=${t?.kind !== 'login'}><${Sign} p=${p} s=${40} /></${Medal}><h1>${t?.kind === 'login' ? `${x.name} braucht einen neuen Schlüssel.` : `${x.name} ist verbunden.`}</h1><p>${t ? t.text : p === 'eleven' && g.plan ? `${num(g.plan.used)} von ${num(g.plan.of)} Zeichen verbraucht${g.plan.until ? `, neu ab ${fDate(g.plan.until)}` : ''}.` : p === 'claude' ? `Diesen Monat bisher ${euro(g.spent)}.` : p === 'gemini' ? `Texte mit ${S.engine.writer.names[S.engine.writer.best]}: ${QUOTA.hydrogen().says}. Stimme: ${QUOTA.gemini().says}. Neu gezählt wird morgens um neun.` : ''}</p>
    ${p === 'claude' && html`<p class="cap"><label for="cap">Höchstens im Monat</label><input id="cap" inputmode="decimal" value=${limit ?? nfs.format(g.limit)} onInput=${e => setLimit(e.currentTarget.value)} onChange=${cap} /><span>Dollar. Dann hält die Engine an und fragt dich.</span></p>`}
    ${(p === 'gemini' || p === 'claude') && html`<${WhoWrites} />`}
    <footer><button class="pill" data-focus onClick=${t?.kind === 'login' ? () => setAgain(true) : closeSheet}>${t?.kind === 'login' ? 'Schlüssel erneuern' : 'Fertig'}</button>${t?.kind !== 'login' && html`<button class="pill ghost" onClick=${() => setAgain(true)}>Neuer Schlüssel</button>`}<button class="quiet" onClick=${() => { please(p, 'off'); closeSheet(); }}>Trennen</button></footer></section>`;
  return html`<section class="connect"><${Medal}><${Sign} p=${p} s=${24} /></${Medal}><h1>${x.title}</h1><p>${x.about}</p>
    <ol>${x.steps.map(([h, t, to]) => html`<li key=${h}><div><h2>${h}</h2><p>${t}</p></div><${Out2} to=${to}>Öffnen</${Out2}></li>`)}
      <li class="drop keys"><form onSubmit=${link}><h2>Schlüssel einsetzen</h2><div><label for=${id}><span class="sr">Schlüssel</span><input id=${id} type="password" autocomplete="off" spellcheck=${false} placeholder=${x.field} value=${key} onInput=${e => setKey(e.currentTarget.value)} /></label><button class="pill" disabled=${!key.trim() || busy}>${busy ? 'Wird geprüft' : 'Verbinden'}</button></div>${bad && html`<p class="key-bad" role="alert">${bad}</p>`}</form></li></ol></section>`;
}
