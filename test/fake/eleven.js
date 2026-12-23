// A stand-in for ElevenLabs with the shapes from its documentation. Speech is a tone as long as the text would take, with a time for every character.
// mode.eleven: 'login', 'quota', 'plan', 'busy' (once), 'down', 'alone' (takes no text around). mode.elevenWait: milliseconds. spoken: every request that made sound
const fs = require('node:fs'), path = require('node:path'), KEY = 'sk_' + '0a1b2c3d'.repeat(6), tone = fs.readFileSync(path.join(__dirname, 'ton.mp3'));
// Whole frames of the tone, so that the file has the length that was asked for
const frames = []; for (let k = 0; k + 4 < tone.length;) { const n = Math.floor(144 * 128000 / 44100) + (tone[k + 2] >> 1 & 1); frames.push(tone.subarray(k, k + n)); k += n; }
const mp3 = s => Buffer.concat(Array.from({ length: Math.max(1, Math.round(s * 44100 / 1152)) }, (_, k) => frames[2 + k % (frames.length - 4)]));
const PER = .065; // seconds per character
module.exports = (mode, spoken) => async (u, body, q) => {
  if (u.host === 'storage.googleapis.com' && u.pathname.startsWith('/eleven-public-prod/')) return { status: 200, type: 'audio/mpeg', body: mp3(2) }; // how a voice sounds
  if (u.host !== 'api.elevenlabs.io') return null; const json = (status, d) => ({ status, type: 'application/json', body: JSON.stringify(d) }), no = (status, code, message) => json(status, { detail: { status: code, message } });
  if (q.headers['xi-api-key'] !== KEY || mode.eleven === 'login') return no(401, 'invalid_api_key', 'Invalid API key'); const p = u.pathname, d = body ? JSON.parse(body) : null;
  if (p === '/v2/voices') return json(200, { voices: [['v1', 'Adam', 'deep, calm'], ['v2', 'Clara', 'warm'], ['v3', 'Finn', 'young']].map(([voice_id, name, x]) => ({ voice_id, name, description: x, category: 'premade', labels: { accent: 'american', use_case: 'narration' }, preview_url: `https://storage.googleapis.com/eleven-public-prod/${voice_id}.mp3`, settings: null })), has_more: false, total_count: 3, next_page_token: null });
  if (p === '/v1/user/subscription') return json(200, { tier: 'creator', character_count: 1200 + spoken.reduce((n, s) => n + (s.kind === 'speech' ? [...s.text].length : 100), 0), character_limit: 100000, next_character_count_reset_unix: Math.round(Date.now() / 1000) + 9e5 });
  if (mode.eleven === 'quota') return no(401, 'quota_exceeded', 'This request exceeds your quota.'); if (mode.eleven === 'plan') return no(402, 'payment_required', 'Upgrade your plan'); if (mode.eleven === 'down') return no(500, 'internal', 'x'); if (mode.eleven === 'busy') { mode.eleven = null; return no(429, 'too_many_concurrent_requests', 'x'); }
  if (mode.elevenWait) await new Promise(ok => setTimeout(ok, mode.elevenWait)); const tts = /^\/v1\/text-to-speech\/([^/]+)\/with-timestamps$/.exec(p);
  if (tts) { if (!d.text) return no(400, 'empty', 'x'); if (mode.eleven === 'alone' && (d.previous_text || d.next_text)) return no(400, 'unsupported_parameter', 'previous_text is not supported for this model'); spoken.push({ kind: 'speech', voice: decodeURIComponent(tts[1]), ...d }); let t = 0, off = false; const from = [], to = [], c = [...d.text]; for (const x of c) { if (x === '[') off = true; from.push(+t.toFixed(3)); if (!off) t += PER; to.push(+t.toFixed(3)); if (x === ']') off = false; } const a = { characters: c, character_start_times_seconds: from, character_end_times_seconds: to }; return json(200, { audio_base64: mp3(t + .1).toString('base64'), alignment: a, normalized_alignment: a }); }
  if (p === '/v1/sound-generation') { spoken.push({ kind: 'sound', ...d }); return { status: 200, type: 'audio/mpeg', body: mp3(d.duration_seconds || 3) }; }
  if (p === '/v1/music') { spoken.push({ kind: 'music', ...d }); return { status: 200, type: 'audio/mpeg', body: mp3(d.music_length_ms / 1000) }; }
  return no(404, 'not_found', p);
};
module.exports.KEY = KEY; module.exports.mp3 = mp3;
