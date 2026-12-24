// Puts the page together, handles keys and the address bar.

function App() {
  const v = S.tab === 'neu' ? NewTab : { start: Start, plan: Plan, analyse: Analyse, radar: Radar, engine: EnginePage, video: Video }[here().v] || Start;
  if (S.gate) return html`<${S.gate} />`;
  return html`<${Guide} /><${Glow} /><${Press} />
    <main id="main" class=${tintOf().trim()} tabindex="-1" aria-labelledby=${'tab-' + S.tab}><${v} key=${S.mode + S.tab + here().v + (here().id || '')} /></main>
    ${S.sheet?.type === 'create' && html`<${CreateSheet} />`}${S.sheet?.type === 'search' && html`<${SearchSheet} />`}${S.sheet?.type === 'connect' && html`<${ConnectSheet} />`}${S.sheet?.type === 'phone' && html`<${PhoneSheet} />`}${S.sheet?.type === 'seen' && html`<${SeenSheet} />`}${S.sheet?.type === 'link' && html`<${LinkSheet} />`}
    <${Newer} /><${Toast} />`;
}

const stripEl = document.getElementById('strip'), appEl = document.getElementById('app');
draw = S.phone ? () => render(html`<${S.shell} />`, appEl) : () => { render(html`<${Strip} />`, stripEl); render(html`<${App} />`, appEl); };

addEventListener('hashchange', () => { if (!quiet && readHash()) act(() => {}, 'move', () => restoreScroll()); });
addEventListener('keydown', e => {
  const typing = e.target.closest?.('input,textarea,select,[contenteditable]');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSheet({ type: 'search' }); return; }
  if (e.ctrlKey && e.key === 'Tab') { e.preventDefault(); if (!S.sheet) stepTab(e.shiftKey ? -1 : 1); return; }
  if (e.key === 'Escape') { if (typing) typing.blur(); else if (S.sheet) closeSheet(); else if (here().v === 'video') closeVideo(); return; }
  if (typing || S.sheet || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); openSheet({ type: 'search' }); }
  else if (e.key.toLowerCase() === 'n') { e.preventDefault(); openSheet({ type: 'create' }); }
  else if (/^[1-9]$/.test(e.key)) { const id = tabIds()[e.key - 1]; if (id && id !== S.tab) visit(id); }
});

const MENU = {
  start: () => go({ v: 'start' }, 'alle'), make: () => { const c = chan(S.tab); go({ v: 'start' }, c?.own ? c.id : ownOpen()[0]?.id || 'neu'); },
  engine: () => { const c = chan(S.tab); go({ v: 'engine' }, c?.own ? c.id : ownOpen()[0]?.id || 'neu'); },
  create: () => openSheet({ type: 'create' }), search: () => openSheet({ type: 'search' }), connect: (type = 'connect') => { const show = () => openSheet({ type }); if (S.mode === 'demo') { setMode('own'); setTimeout(show, 500); } else show(); },
  phone: () => MENU.connect('phone'),
  tab: () => go({}, 'neu', () => document.getElementById('new-handle')?.focus()), close: closeCurrent, demo: () => setMode(S.mode === 'demo' ? 'own' : 'demo'),
};
zentrale.on('menu', what => { if (MENU[what]) MENU[what](); else { const c = chan(S.tab), tab = S.tab === 'neu' || (c && !c.own) ? 'alle' : S.tab; go({ v: what }, tab); } });
zentrale.on('yt', takeYt);
zentrale.on('update', n => { S.waits = n; draw(); });
zentrale.on('full', on => document.documentElement.classList.toggle('full', on));
// The app stays open for days: at midnight today becomes yesterday
setInterval(() => { const d = midnight(new Date()); if (+d !== +TODAY) { TODAY = d; draw(); } }, 30e3);
// A file dropped beside its place must not replace the page
for (const t of ['dragover', 'drop']) addEventListener(t, e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); } });

draw();
own.start().then(() => { if (!readHash() || (S.phone && S.tab === 'neu')) { if (S.tab === 'neu') S.tab = 'alle'; setHash(); } S.arrive?.(); draw(); });
