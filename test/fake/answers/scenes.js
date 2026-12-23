// What the stand-in for Claude answers about the pictures. It reads the sections out of the question, like the real one, and writes scenes in the real notation
const all = b => b.messages.map(m => typeof m.content === 'string' ? m.content : m.content.filter(c => c.type === 'text').map(c => c.text).join('\n')).join('\n\n');
const SCENES = [
  (n, p) => `scene; lead 0.3; hold 0.4\nshot start\ncam start; at 50 52; zoom 1.1\ncam start; over 99; at 50 50; zoom 1.4\ndraw chess; enter cut; v -18; l Pe2 | Ke1 | ke8 | qd8 | e2-e4; act w${Math.min(3, n)} 1.2\nair dust; amount 30\nsound a wooden chess piece set down firmly on a board; on w${Math.min(3, n)}; secs 1.5`,
  (n, p) => `scene; hold 0.5\nshot start\ncam start; at 50 46; zoom 1.3\ncam start; over 5; at 50 50; zoom 1\ndraw crowd; enter cut; v 6 9 5; act w1 1.2\nair fog; amount 30; speed 15`,
  (n, p) => p ? `scene\nshot start\ncam start; zoom 1\ncam start; over 99; zoom 1.3\npicture ${p}; enter cut; size 104; depth tunnel 50 50\nair dust; amount 25\ntext It never trembles.; at 50 80; size 7; from w${Math.max(0, n - 3)}` : `scene\nshot start\ndraw corridor; enter cut; v 30`,
  (n, p) => `scene; hold 1; leave black\nshot start\ndraw door; enter cut; size 86; l person; act w2 1.5\nsound a wooden chess piece set down firmly on a board; on w0; secs 1.5`,
];
const label = { ruhiger: 'Ruhigere Kamera', Musik: 'Leisere Musik' };
module.exports = {
  'scenes:plan': b => {
    const t = all(b), secs = [...t.matchAll(/\[SEC\. [\d.]+, id ([\w-]+)\]\nSpoken: /g)].map(m => m[1]), room = +(/At most (\d+) painted/.exec(t)?.[1] || 0);
    return { concept: 'Ein Schachbrett bei Nacht. Die Figur, die am Anfang gezogen wird, steht am Ende allein vor einer offenen Tür.', world: 'A chessboard at night, stone, one lamp.', motif: 'The pawn: moved, lost among others, alone.', rhythm: 'Quiet at first, nothing at all before the end.', style: 'Black and white film still, one hard lamp, fine grain.', look: 'film',
      pictures: [{ id: 'new1', name: 'Hand über dem Brett', what: 'A hand above a chessboard, seen from the side, one lamp above it', cut: 'whole', like: null }, { id: 'new2', name: 'Leeres Brett', what: 'The same chessboard, empty', cut: 'whole', like: 'new1' }].slice(0, room),
      scenes: secs.map((sec, k) => ({ sec, idea: `Idea ${k + 1}${k === 2 && room ? ', with new1' : ''}` })), music: [{ name: 'Tiefe Streicher', prompt: 'Low strings, 60 bpm, slowly growing', from: secs[0], to: secs.at(-1), gain: .2 }] };
  },
  'scenes:write': b => {
    const t = all(b), ask = t.slice(t.indexOf('Write the scene')), p = /^- (p\d+) /m.exec(t)?.[1], again = /want(?:s)? another one/.test(t), broken = /Some of it cannot be used/.test(t);
    return { scenes: [...ask.matchAll(/\[SEC\. ([\d.]+), id ([\w-]+)\][^\n]*\n([^\n]*)/g)].map(m => { const n = (m[3].match(/\bw\d+ /g) || []).length - 1, k = +m[2].slice(1) || 0; return { sec: m[2], why: again ? 'Alles ist anders als vorher.' : 'Man sieht, wer hier zieht.', script: /Unsinn/.test(m[3]) && !broken ? 'draw unicorn; size 90' : again ? `scene\nshot start\ndraw maze; enter cut; v 9; act w1 2` : SCENES[k % 4](n, p) }; }) };
  },
  'scenes:look': b => { const t = all(b), m = /\[SEC\. 1\.2, id ([\w-]+)\]/.exec(t); return { scenes: m && /draw crowd/.test(t) ? [{ sec: m[1], problem: 'The crowd is too small.', script: SCENES[1](3).replace('zoom 1.3', 'zoom 1.6') }] : [] }; },
  'chat:schnitt': (b, { last }) => {
    const t = last(), now = all(b), of = [...now.matchAll(/\[SEC\. ([\d.]+), id ([\w-]+)\] "[^\n]*\n((?:(?!\n\n)[\s\S])*)/g)].map(m => ({ nr: m[1], id: m[2], script: m[3].split('\n').filter(l => /^(scene|shot|cam|draw|air|light|text|beat|sound|picture)\b/.test(l)).join('\n') }));
    const only = /only about SEC\. [\d.]+ \(id ([\w-]+)\)/.exec(now)?.[1], s = of.find(s => s.id === only) || of[0], offer = (label, scenes, more = {}) => ({ text: 'So wird es klarer.', offer: { label, scenes, pictures: [], music: [], ...more }, rule: null });
    if (t.endsWith('?')) return { text: 'Man sieht ein Schachbrett.', offer: null, rule: null };
    if (/Musik/.test(t)) return offer('Leisere Musik', [], { music: [{ do: 'change', id: /Music:\n- .*?\(id ([\w-]+)\)/.exec(now)?.[1] || null, name: null, prompt: null, from: null, to: null, gain: .1 }] });
    if (/neues Bild/.test(t)) return offer('Ein Turm im Regen', [{ sec: s.id, change: 'Ein Turm im Regen statt des Bretts', script: 'scene\nshot start\npicture new1; enter cut; size 106; depth front 50 40\nair rain; amount 50' }], { pictures: [{ id: 'new1', name: 'Turm im Regen', what: 'A lone tower in the rain at night', cut: 'whole', like: null }] });
    if (/\balle\b/.test(t)) return offer('Alles ruhiger', of.map(s => ({ sec: s.id, change: 'Die Kamera steht fast still', script: s.script.replace(/zoom 1\.[2-9]\d*/g, 'zoom 1.05') })));
    return offer('Der König fällt', [{ sec: s.id, change: 'Statt des Bretts fällt eine einzelne Figur', script: 'scene; hold 0.6\nshot start\ndraw piece; enter cut; at 50 55; size 80; v 1; l king | light; act w1 0.9\nlight spot; at 50 80; size 50' }]);
  },
};
