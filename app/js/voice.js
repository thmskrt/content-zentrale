// Step "Stimme": a voice speaks the approved script section by section, or the person speaks and drops the recordings in here.
// First what the Mac has to know as well (main/engine/parts/voice.js reads it from here), then the page.

// What is spoken and how. A direction stands in [brackets], it colours the voice and is never heard.
const Spoken = (() => {
  const flat = t => (t || '').replace(/\s+/g, ' ').trim(), blank = t => (t || '').replace(/\[[^\]]*\]/g, m => ' '.repeat(m.length)), bare = t => flat(blank(t)), size = t => [...(t || '')].length;
  // The words one hears. Commas, dots and capitals may change, they are how something is said, a word may not
  const tokens = t => bare(t).normalize('NFC').toLowerCase().replace(/[’ʼ`]/g, "'").match(/\p{N}+(?:[.,:]\p{N}+)*|[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*|[%&@#§°+=]|\p{Sc}/gu) || [], same = (a, b) => tokens(a).join('\n') === tokens(b).join('\n');
  const sentences = t => (t || '').trim().split(/(?<=[.!?…]["'”’»)]*)\s+/), LEAD = /^\s*((?:\[[^\]]*\]\s*)+)/, lead = t => LEAD.exec(t || '')?.[1].trim() || '', relead = (t, l) => `${l} ${(t || '').replace(LEAD, '')}`.trim();
  // The directions for a text go over to its newer version: every sentence that has stayed keeps its own, and so does the beginning
  function carry(text, was, now) {
    if (!text) return (now || '').trim(); if (flat(was) === flat(now)) return text;
    const kept = new Set(sentences(was).map(flat)), had = sentences(text), out = sentences(now).map(l => kept.has(flat(l)) && had.find(h => same(h, l)) || l).join(' ');
    return lead(text) && !lead(out) ? `${lead(text)} ${out}` : out;
  }
  // A long text in pieces that end with a sentence, each begins with the direction of the first
  function pieces(t, max) {
    if (size(t) <= max) return [t]; const out = []; let now = '';
    for (const l of sentences(t).flatMap(l => size(l) <= max ? [l] : l.match(new RegExp(`[\\s\\S]{1,${max}}(?=\\s|$)|\\S{1,${max}}`, 'g')).map(x => x.trim()))) { if (now && size(now) + size(l) >= max) { out.push(now); now = ''; } now += (now ? ' ' : '') + l; }
    out.push(now); const first = lead(t); return out.map((p, k) => k && first && !lead(p) ? `${first} ${p}` : p);
  }

  /* how lively a voice is: the three steps ElevenLabs knows, in words */
  const MOODS = { steady: { stability: 1, style: 0 }, natural: { stability: .5, style: 0 }, lively: { stability: 0, style: .4 } }, BASE = { ...MOODS.natural, similarity_boost: .75, speed: 1 }, SPEED = [.7, 1.2];
  const moodOf = s => { const n = s?.stability ?? .5; return n > .75 ? 'steady' : n < .25 ? 'lively' : 'natural'; }, pace = n => Math.round(Math.min(SPEED[1], Math.max(SPEED[0], n)) * 100) / 100;
  // What a section wants differently (tune: { speed, mood }) goes on top of how the voice of the channel is set
  const settings = (voice, tune = {}) => ({ ...BASE, ...voice?.settings, ...MOODS[tune.mood], ...(tune.speed && { speed: pace(tune.speed) }) });

  // What a section will be spoken with: the wish that waits (x), else the last recipe, else the bare text
  function recipe(w, s, x) {
    const l = w.takes?.[s.id] || [], use = l.find(t => t.id === w.take?.[s.id]), t = use && !use.own ? use : l.findLast(t => !t.own), h = t?.how || {};
    return { text: x?.text ? carry(x.text, x.of, s.text) : carry(h.text, t?.text, s.text), tune: x?.tune || h.tune || {}, gap: x?.gap ?? use?.how?.gap ?? w.voice?.gap?.[s.id] ?? null };
  }

  // The silence after a section, in seconds, as long as nobody has wished for another: from how it ends and whether a new part begins. A Short breathes faster
  function gapAfter(s, next, clip) {
    const end = bare(s.text).replace(/["'”’»)\s]+$/, '').at(-1) || '.', g = !next ? 1 : next.part !== s.part ? 1.2 : end === '…' ? .9 : end === '?' ? .8 : '.!'.includes(end) ? .5 : ':;'.includes(end) ? .35 : .2;
    return Math.round(g * (clip ? 60 : 100)) / 100;
  }

  /* a time for every word of the text, [[word, from, to]]. The words are always exactly those of bare(text) */
  const ms = n => Math.round(n * 1000) / 1000;
  // From what the voice service has heard, null where it does not fit
  function align(text, heard) {
    const slots = [], out = []; let at = 0, last = 0;
    for (const [w, a, z] of heard) { const n = tokens(w).length; for (let k = 0; k < n; k++) slots.push([a + (z - a) * k / n, a + (z - a) * (k + 1) / n]); }
    for (const w of bare(text).split(' ')) { const n = tokens(w).length; if (n) { if (at + n > slots.length) return null; out.push([w, ms(slots[at][0]), ms(last = slots[at + n - 1][1])]); at += n; } else if (w) out.push([w, ms(last), ms(last)]); }
    return at === slots.length ? out : null;
  }
  // Guessed for a recording of one's own: as long as a word is, with a breath after a comma and a longer one after a sentence
  function guess(text, dur) {
    const l = bare(text).split(' ').filter(Boolean).map(w => [w, size(w), /[.!?…]["'”’»)]*$/.test(w) ? 6 : /[,;:–—]$/.test(w) ? 3 : 1]), all = l.reduce((n, x) => n + x[1] + x[2], 0) - (l.at(-1)?.[2] || 0); let at = 0;
    return l.map(([w, n, rest]) => { const from = at; at += n + rest; return [w, ms(from / all * dur), ms((from + n) / all * dur)]; });
  }
  return { flat, blank, bare, size, tokens, same, sentences, lead, relead, carry, pieces, MOODS, BASE, SPEED, moodOf, pace, settings, recipe, gapAfter, align, guess };
})();
if (typeof module === 'object') module.exports = Spoken;
