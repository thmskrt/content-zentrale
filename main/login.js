// Signing in through the person's own browser: waits on this Mac for the answer and hands back the code.
const http = require('node:http'), crypto = require('node:crypto');

const page = (title, text) => `<!doctype html><html lang="de"><meta charset="utf-8"><title>${title}</title><style>:root{color-scheme:light dark}body{font:500 17px/1.5 -apple-system,sans-serif;display:grid;place-content:center;min-height:100vh;margin:0;text-align:center}h1{font-size:44px;letter-spacing:-.035em;margin:0 0 8px}p{margin:0;opacity:.65}</style><h1>${title}</h1><p>${text}</p></html>`;

// link(redirect, state) builds the address to open. keeper.pending ends the wait from outside.
function askInBrowser({ keeper, open, link, path = '/' }) {
  const state = crypto.randomBytes(24).toString('base64url');
  return new Promise((resolve, reject) => {
    let redirect;
    const server = http.createServer((q, r) => {
      const u = new URL(q.url, 'http://127.0.0.1'), send = (n, t, x) => { r.writeHead(n, { 'content-type': 'text/html; charset=utf-8', connection: 'close' }); r.end(page(t, x)); };
      if (u.pathname !== path || u.searchParams.get('state') !== state) return send(404, 'Nichts hier', 'Diese Adresse gehört zur Anmeldung der Content-Zentrale.');
      const code = u.searchParams.get('code');
      if (u.searchParams.get('error') || !code) { send(200, 'Abgebrochen', 'Du kannst dieses Fenster schließen.'); done(reject, new Error('Die Anmeldung wurde abgebrochen.')); }
      else { send(200, 'Verbunden', 'Du kannst dieses Fenster schließen und zur Zentrale zurückgehen.'); done(resolve, { code, redirect }); }
    });
    const wait = setTimeout(() => done(reject, new Error('Die Anmeldung hat zu lange gedauert. Bitte noch einmal starten.')), 5 * 60e3);
    const done = (f, v) => { clearTimeout(wait); server.close(); keeper.pending = null; f(v); };
    keeper.pending = () => done(reject, Object.assign(new Error('Abgebrochen'), { kind: 'cancelled' }));
    server.on('error', e => done(reject, e));
    server.listen(0, '127.0.0.1', () => { redirect = `http://127.0.0.1:${server.address().port}${path === '/' ? '' : path}`; open(link(redirect, state)); });
  });
}
class NeedsLogin extends Error { constructor(m = 'Anmeldung nötig') { super(m); this.kind = 'login'; } }
module.exports = { askInBrowser, NeedsLogin };
