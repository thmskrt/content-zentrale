// The studio: a page nobody sees that puts pictures and films together for the Mac (main/engine/studio.js).
// A script adds what it can do: Studio.can.thumb = async (x, kit) => result. x is plain data, the result as well (bytes as Uint8Array).
// kit: { signal, say(text, done), write(position, bytes), picture(url), sound(url), paper(w, h), jpeg(canvas) } and what stands in Studio itself.
const Studio = (() => {
  const RATE = 48000, can = {}, going = new Map(), pictures = new Map();
  const fault = (kind, message) => Object.assign(new Error(message), { kind });
  const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const load = async url => { const r = await fetch(url); if (!r.ok) throw fault('gone', 'Eine Datei fehlt im Projektordner.'); return r; };
  // The last ones are kept, a scene asks for the same picture again and again
  function picture(url) {
    if (!pictures.has(url)) { const p = load(url).then(r => r.blob()).then(createImageBitmap); p.catch(() => pictures.delete(url)); pictures.set(url, p); if (pictures.size > 24) { const [k, old] = pictures.entries().next().value; pictures.delete(k); old.then(b => b.close(), () => {}); } }
    return pictures.get(url);
  }
  const sound = async url => new OfflineAudioContext(2, RATE, RATE).decodeAudioData(await (await load(url)).arrayBuffer());
  const jpeg = async (c, q = .92) => new Uint8Array(await (await new Promise(ok => c.toBlob(ok, 'image/jpeg', q))).arrayBuffer());
  // All typefaces of css/fonts.css are ready before anything is written with them
  const fonts = () => Promise.all([...document.fonts].map(f => f.load()));

  // Films: draw(g, t) paints the moment t (seconds) onto a canvas, frame after frame, sound is an AudioBuffer or null. Writes an MP4 with H.264 and AAC through write(position, bytes).
  // Answers { size, dur }. Much faster than the film itself, and the window stays usable because it breathes between the frames
  let aac = null;
  async function film({ w, h, fps = 30, dur, draw, sound = null, rate = 12e6, signal, say = () => {}, write }) {
    const M = Mediabunny, frames = Math.max(1, Math.round(dur * fps)), c = paper(w, h), g = c.getContext('2d', { alpha: false }); let size = 0;
    if (sound && !await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: RATE })) await (aac ||= M.registerAacEncoder());
    const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: false }), target: new M.StreamTarget(new WritableStream({ async write({ data, position }) { size = Math.max(size, position + data.byteLength); await write(position, data); } }), { chunked: true, chunkSize: 4 * 2 ** 20 }) });
    const video = new M.CanvasSource(c, { codec: 'avc', quality: new M.Quality({ bitrate: rate }), keyFrameInterval: 2 }), audio = sound && new M.AudioBufferSource({ codec: 'aac', quality: new M.Quality({ bitrate: 192e3 }) });
    out.addVideoTrack(video, { frameRate: fps }); if (audio) out.addAudioTrack(audio);
    try {
      await out.start(); let heard = 0;
      for (let k = 0; k < frames; k++) {
        if (signal?.aborted) throw fault('stopped', 'Angehalten.');
        g.save(); await draw(g, k / fps); g.restore(); await video.add(k / fps, 1 / fps);
        if (audio && k % fps === 0) { const from = Math.round(k / fps * RATE), n = Math.min(Math.round((k + fps) / fps * RATE), Math.round(frames / fps * RATE)) - from; await audio.add(piece(sound, from, n)); heard += n; }
        if (k % 10 === 0) { say(null, k / frames); await new Promise(ok => setTimeout(ok)); }
      }
      await out.finalize(); return { size, dur: frames / fps };
    } catch (e) { await out.cancel().catch(() => {}); throw e; }
  }
  // A stretch of a sound, silent where it is over
  function piece(b, from, n) { const x = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE }); for (let k = 0; k < 2; k++) if (from < b.length) x.copyToChannel(b.getChannelData(Math.min(k, b.numberOfChannels - 1)).subarray(from, from + n), k); return x; }

  const tell = (type, id, ...a) => zentrale.engine('studio', type, id, ...a);
  zentrale.on('studio', async ({ id, what, x }) => {
    if (what === 'stop') { going.get(id)?.abort(); return; }
    const stop = new AbortController(); going.set(id, stop); let said = 0;
    const kit = { signal: stop.signal, picture, sound, paper, jpeg, film, say: (text, done) => { const t = performance.now(); if (text == null && t - said < 200) return; said = t; tell('say', id, text, done).catch(() => {}); }, write: (position, bytes) => tell('write', id, position, bytes) };
    try { if (!can[what]) throw new Error('Unbekannter Auftrag: ' + what); await fonts(); await tell('done', id, await can[what](x, kit)); }
    catch (e) { if (!e.kind) console.error(e); tell('fail', id, e.kind ? e.message : 'Das Studio konnte das nicht zusammensetzen.', e.kind || 'broken').catch(() => {}); }
    going.delete(id);
  });
  addEventListener('load', () => tell('ready', location.hash.slice(1)));
  return { can, RATE, fault };
})();
// Two seconds of film, to see that this Mac can do it
Studio.can.probe = async ({ sound }, kit) => kit.film({ w: 1920, h: 1080, dur: 2, sound: sound ? await kit.sound(sound) : null, signal: kit.signal, say: kit.say, write: kit.write, draw: (g, t) => { g.fillStyle = '#000'; g.fillRect(0, 0, 1920, 1080); g.fillStyle = '#fff'; g.fillRect(200 + t * 600, 400, 280, 280); } });
