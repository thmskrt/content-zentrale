// What the studio does with scenes: films one of them, and paints stills side by side, so that Claude can look at what it has planned.
// x: { spec, take, text, look, wide, pics: { id: { url, cut, own } } } as for Scene.load, for the film also voice: { url, at, gain } and sounds: [{ url, at, gain }]
{
  // Voice and sounds of one scene as one piece of sound, exactly as long as the scene. The last tones fade away instead of breaking off
  async function mix(x, dur, kit) {
    const R = Studio.RATE, c = new OfflineAudioContext(2, Math.round(dur * R), R), all = [x.voice && { ...x.voice, first: true }, ...(x.sounds || [])].filter(s => s?.url); if (!all.length) return null;
    for (const s of all) {
      const b = await kit.sound(s.url).catch(e => { if (s.first) throw e; return null; }); if (!b || s.at >= dur) continue; const n = c.createBufferSource(), g = c.createGain(), left = dur - s.at, v = s.gain ?? 1; n.buffer = b; n.connect(g).connect(c.destination);
      g.gain.value = v; if (!s.first && b.duration > left) { g.gain.setValueAtTime(v, Math.max(s.at, dur - .4)); g.gain.linearRampToValueAtTime(0, dur); } n.start(s.at);
    }
    return c.startRendering();
  }
  Studio.can.scene = async (x, kit) => {
    const s = await Scene.load(x, kit.picture), wide = x.wide !== false; if (s.missing.length) throw Studio.fault('gone', 'Zu dieser Szene fehlt noch ein Bild.'); await s.warm(() => kit.signal.aborted);
    return kit.film({ w: wide ? 1920 : 1080, h: wide ? 1080 : 1920, dur: s.dur, sound: await mix(x, s.dur, kit), signal: kit.signal, say: kit.say, write: kit.write, draw: async (g, t) => { if (s.seek) await s.seek(t); s.draw(g, t); } });
  };
  // Four moments of each scene in a row, with their number and the second. list: [{ name, … }]
  Studio.can.sheet = async ({ list, wide = true }, kit) => {
    const n = 4, w = wide ? 384 : 216, h = wide ? 216 : 384, c = kit.paper(n * (w + 4), list.length * (h + 20)), g = c.getContext('2d'), one = kit.paper(w, h), q = one.getContext('2d', { alpha: false }); g.fillStyle = '#777'; g.fillRect(0, 0, c.width, c.height); g.font = '600 13px sans-serif';
    for (const [row, x] of list.entries()) {
      const s = await Scene.load({ ...x, wide }, kit.picture); for (let k = 0; k < n; k++) { if (kit.signal.aborted) throw Studio.fault('stopped', 'Angehalten.'); const t = s.dur * [.12, .4, .68, .95][k]; s.draw(q, t); g.drawImage(one, k * (w + 4), row * (h + 20)); g.fillStyle = '#fff'; g.fillText(`${x.name}  ${t.toFixed(1)} s`, k * (w + 4) + 5, row * (h + 20) + h + 14); }
      await new Promise(ok => setTimeout(ok));
    }
    return { bytes: await kit.jpeg(c, .8) };
  };
}
