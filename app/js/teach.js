// The Engine page: what the engine is taught about a channel.

function EnginePage() { const c = chan(S.tab); return html`<div class="page engine-page"><h1>Engine</h1><p class="hint">${c?.name}</p></div>`; }

// What the page knows about the style of a channel: { look, voice, … }, asked for when somebody needs it
S.style = {};
const askedStyle = new Set();
const styleOf = c => { if (c && !S.style[c.id] && canEngine() && !askedStyle.has(c.id)) { askedStyle.add(c.id); engine('teach', 'get', c.id).then(x => { S.style[c.id] = x; draw(); }, () => askedStyle.delete(c.id)); } return S.style[c?.id] || {}; };
zentrale.on('style', x => { S.style[x.id] = x; draw(); });
