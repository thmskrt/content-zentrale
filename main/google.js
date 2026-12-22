// Sign-in with Google in the person's own browser. The app only ever gets a key that can read YouTube numbers.
const crypto = require('node:crypto'), { askInBrowser, NeedsLogin } = require('./login.js');

const SCOPES = ['https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/yt-analytics.readonly'];
const b64 = b => Buffer.from(b).toString('base64url');

// The file Google offers for download after creating a "Desktop app" client
function readClient(text) {
  let d; try { d = JSON.parse(text); } catch { throw new Error('Das ist nicht die Datei von Google. Sie heißt client_secret_….json.'); }
  if (d?.web) throw new Error('Dieser Zugang ist vom Typ „Webanwendung“. Lege bitte einen vom Typ „Desktop-App“ an.');
  const c = d?.installed; if (!c?.client_id || !c?.client_secret) throw new Error('In der Datei fehlt der Zugang. Lade sie bei Google noch einmal herunter.');
  return { id: c.client_id, secret: c.client_secret };
}

class Google {
  // vault: { get(), set(o) } keeps client and key encrypted on this Mac
  constructor({ vault, fetch, open, urls = {} }) {
    Object.assign(this, { vault, fetch, open }); this.access = null; this.pending = null;
    this.urls = { auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', ...urls };
  }
  get hasClient() { return !!this.vault.get().client; }
  get signedIn() { return !!this.vault.get().refresh; }
  setClient(text) { this.vault.set({ client: readClient(text) }); this.access = null; }
  signOut() { this.cancel(); this.access = null; this.vault.set({ client: this.vault.get().client }); }
  cancel() { this.pending?.(); this.pending = null; }

  async signIn() {
    const { client } = this.vault.get(); if (!client) throw new Error('Es fehlt noch die Datei von Google.');
    this.cancel();
    const verifier = b64(crypto.randomBytes(48)), challenge = b64(crypto.createHash('sha256').update(verifier).digest());
    const { code, redirect } = await askInBrowser({ keeper: this, open: this.open, link: (redirect, state) => `${this.urls.auth}?${new URLSearchParams({ client_id: client.id, redirect_uri: redirect, response_type: 'code', scope: SCOPES.join(' '), state, code_challenge: challenge, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent' })}` });
    const t = await this.token({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect });
    if (!SCOPES.every(s => (t.scope || '').split(' ').includes(s))) throw new Error('Google hat nicht beide Häkchen bekommen. Bitte bei der Anmeldung beide Zugriffe erlauben.');
    this.vault.set({ client, refresh: t.refresh_token }); this.keep(t);
  }
  keep(t) { this.access = { token: t.access_token, until: Date.now() + (t.expires_in - 90) * 1000 }; }
  async token(more) {
    const { client } = this.vault.get();
    const r = await this.fetch(this.urls.token, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, ...more }).toString() });
    const d = await r.json().catch(() => ({}));
    if (r.ok) return d;
    if (d.error === 'invalid_grant') throw new NeedsLogin();
    throw new Error(d.error === 'invalid_client' ? 'Google kennt diesen Zugang nicht mehr. Lade die Datei bitte neu herunter.' : `Google antwortet nicht wie erwartet (${d.error || r.status}).`);
  }
  async bearer() {
    if (this.access && Date.now() < this.access.until) return this.access.token;
    const { refresh } = this.vault.get(); if (!refresh) throw new NeedsLogin();
    this.keep(await this.token({ grant_type: 'refresh_token', refresh_token: refresh })); return this.access.token;
  }
  // GET (or POST with body) that returns JSON, or text for report files
  async call(url, { body, text } = {}, again) {
    const r = await this.fetch(url, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + await this.bearer(), ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
    if (r.status === 401 && !again) { this.access = null; return this.call(url, { body, text }, true); }
    if (r.status === 401) throw new NeedsLogin();
    if (r.ok) return text ? r.text() : r.json();
    const d = await r.json().catch(() => ({})), why = d.error?.errors?.[0]?.reason || d.error?.details?.find(x => x.reason)?.reason || d.error?.status || '';
    const e = new Error(d.error?.message || `Fehler ${r.status}`); e.status = r.status;
    if (/accessNotConfigured|SERVICE_DISABLED/.test(why)) { e.kind = 'disabled'; e.message = `Bei Google ist die ${/reporting/.test(url) ? 'YouTube Reporting API' : /analytics/i.test(url) ? 'YouTube Analytics API' : 'YouTube Data API v3'} noch nicht eingeschaltet.`; }
    else if (/quota|rateLimit/i.test(why)) { e.kind = 'quota'; e.message = 'Das Tageskontingent bei Google ist aufgebraucht. Morgen geht es weiter.'; }
    throw e;
  }
}
module.exports = { Google, readClient };
