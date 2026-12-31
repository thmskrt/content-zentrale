// Puts the page together, handles keys and the address bar.

function App() {
  if (!inContent() && !S.gate) return html`<${StationPage} /><${Newer} /><${Toast} />`;
  const v = S.tab === 'neu' ? NewTab : { start: Start, plan: Plan, analyse: Analyse, radar: Radar, engine: EnginePage, video: Video }[here().v] || Start;
  if (S.gate) return html`<${S.gate} />`;
  return html`<${Guide} /><${Glow} /><${Press} />
    <main id="main" class=${tintOf().trim()} tabindex="-1" aria-labelledby=${'tab-' + S.tab}><${v} key=${S.mode + S.tab + here().v + (here().id || '')} /></main>
    ${S.sheet?.type === 'create' && html`<${CreateSheet} />`}${S.sheet?.type === 'search' && html`<${SearchSheet} />`}${S.sheet?.type === 'connect' && html`<${ConnectSheet} />`}${S.sheet?.type === 'phone' && html`<${PhoneSheet} />`}${S.sheet?.type === 'seen' && html`<${SeenSheet} />`}${S.sheet?.type === 'link' && html`<${LinkSheet} />`}
    <${Newer} /><${Toast} />`;
}

const stripEl = document.getElementById('strip'), appEl = document.getElementById('app');
draw = S.phone ? () => render(html`<${S.shell} />`, appEl) : () => { render(html`<${Strip} />`, stripEl); render(html`<${App} />`, appEl); Agent.paint(); };

addEventListener('hashchange', () => {
  if (quiet) return; if (STATION && location.hash.startsWith('#station')) keepScroll(); // back or forward out of Content, its place is kept
  const was = S.world.kind; if (!readHash()) return; if (was !== 'content' || !inContent()) S.sheet = null;
  act(() => {}, 'move', () => restoreScroll());
});
addEventListener('keydown', e => {
  const typing = e.target.closest?.('input,textarea,select,[contenteditable]');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); command('search'); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); if (!S.sheet || !inContent()) command('agent'); return; }
  if (e.ctrlKey && e.key === 'Tab') { e.preventDefault(); if (!S.sheet && inContent()) stepTab(e.shiftKey ? -1 : 1); return; }
  if (e.key === 'Escape') { if (typing) typing.blur(); else if (S.sheet) closeSheet(); else if (inContent() && here().v === 'video') closeVideo(); return; }
  if (typing || S.sheet || e.metaKey || e.ctrlKey || e.altKey || !inContent()) return; // single letters and digits only work in Content, they are pressed too easily
  if (e.key === '/') { e.preventDefault(); openSheet({ type: 'search' }); }
  else if (e.key.toLowerCase() === 'n') { e.preventDefault(); openSheet({ type: 'create' }); }
  else if (/^[1-9]$/.test(e.key)) { const id = tabIds()[e.key - 1]; if (id && id !== S.tab) visit(id); }
});

const MENU = {
  start: () => goSection('start'), make: () => goSection('make'), engine: () => goSection('engine'),
  create: () => openSheet({ type: 'create' }), search: () => openSheet({ type: 'search' }), connect: (type = 'connect') => { const show = () => openSheet({ type }); if (S.mode === 'demo') { setMode('own'); setTimeout(show, 500); } else show(); },
  phone: () => MENU.connect('phone'), agent: () => Agent.flip(),
  tab: () => go({}, 'neu', () => document.getElementById('new-handle')?.focus()), demo: () => setMode(S.mode === 'demo' ? 'own' : 'demo'),
  // ⌘W: a sheet first, then out of an area to the home page, then the window. A tab is only closed where it can be seen
  close: () => inContent() ? closeCurrent() : S.sheet ? closeSheet() : S.world.kind === 'werk' ? toWorld('area', APPS_AREA) : S.world.kind === 'area' ? toHome() : window.close(),
};
// A command of the menu or its keys leads to Content from everywhere, whoever chooses it wants to be there. ⌘J then opens Claude instead of switching
function command(what) {
  if (what !== 'close' && !inContent()) { enterContent(true); if (what === 'agent') return Agent.flip(true); }
  if (MENU[what]) MENU[what](); else goSection(what);
}
zentrale.on('menu', command);
zentrale.on('yt', takeYt);
zentrale.on('update', n => { S.waits = n; draw(); });
zentrale.on('full', on => document.documentElement.classList.toggle('full', on));
// The app stays open for days: at midnight today becomes yesterday
setInterval(() => { const d = midnight(new Date()); if (+d !== +TODAY) { TODAY = d; draw(); } }, 30e3);
// A file dropped beside its place must not replace the page
for (const t of ['dragover', 'drop']) addEventListener(t, e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); } });

draw();
own.start().then(() => { if (!readHash() || (S.phone && S.tab === 'neu')) { if (S.tab === 'neu') S.tab = 'alle'; setHash(); } S.arrive?.(); draw(); });
