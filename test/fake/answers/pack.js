// Designs for a thumbnail, what gets changed in the conversation, and the text below a video
const D = (name, idea, prompt, words, font, size, place, color = '#ffffff', vignette = 30) => ({ name, idea, prompt, words, font, size, place, color, vignette });
const ONE = {
  topic: D('Der leere Stuhl', 'Ein Stuhl im Licht, auf dem eben noch jemand saß.', 'An empty wooden chair stands on the right in a single hard beam of light from above, filling two thirds of the height of the frame. The left half is smooth black darkness.', 'still warm', 'Playfair Display', 24, 'middle left'),
  title: D('Der letzte Zug', 'Eine Figur allein auf dem Brett, und niemand sieht die Hand, die sie führt.', 'A single white chess pawn stands on the right of a dark board, seen from very low, filling half of the height. The king is a blurred shadow far behind it. The left half is even black.', 'not your move', 'Playfair Display', 22, 'top left'),
};
const THREE = [
  D('Zwei Türen', 'Eine Tür steht offen, und die Figur geht auf die andere zu.', 'A man in a dark coat stands with his back to us before two doors in a bare grey wall. The right one is open, and hard white light falls out of it. The left half is plain dark plaster.', 'BOTH LIE', 'Anton', 26, 'top left'),
  D('Der Flur', 'Ein Gang ohne Ende, und ganz hinten steht jemand.', 'A long hotel corridor seen from the middle at eye level, dark doors on both sides, one row of ceiling lamps. Far away in the middle stands a small figure.', '', 'Bodoni Moda', 20, 'top center'),
  D('Der Stein', 'Ein Fels hängt über einem Menschen, der ihn nicht sieht.', 'A huge round boulder rests on a steep slope on the right, filling most of the height. A tiny figure stands below it. The sky on the left is an even pale grey.', 'He pushed.', 'Archivo Black', 18, 'bottom left'),
];
let n = 0; const chat = require('./chat.js');
const C = (part, value) => ({ part, value: String(value) });
module.exports = {
  thumbnail: (b, { last, all }) => { const t = last(); return { directions: /Design (\d+) thumbnails/.test(t) ? THREE : [/refused to paint/.test(t) ? { ...ONE.title, name: 'Ganz sanft', prompt: ONE.title.prompt.replace('A single', 'One calm') } : /^Title: .*(Pawn|Wish|Attracted)/m.test(t) ? ONE.title : ONE.topic] }; },
  'thumbnail check': () => ({ changes: [] }),
  'chat:verpackung': (b, x) => {
    if (!/"changes"/.test(JSON.stringify(b.output_config))) return chat['chat:*'](b, x); const { last } = x; // another desk stands there, for a test of the conversation itself
    const t = last().toLowerCase(), say = (text, label, changes, titles = []) => ({ text, offer: label ? { label, changes, titles } : null, rule: null });
    if (t.endsWith('?')) return say('Die Figur trägt das Bild. Die Worte könnten kürzer sein.');
    if (t.includes('titel')) return say('Drei andere, alle etwas kälter.', 'Weitere Titel', [], ['Nobody Moves a Pawn Back', 'You Were Never Playing', 'Your Life as a Pawn']);
    if (t.includes('weniger text')) return say('Ein Wort genügt hier.', 'Weniger Text', [C('words', 'Move.')]);
    if (t.includes('dunkler')) return say('Das Licht ist jetzt deutlich zurückgenommen.', 'Dunkler', [C('bright', 70), C('vignette', 60)]);
    if (t.includes('größer')) return say('Ich lasse es mit der Vorlage neu malen, die Figur kommt näher.', 'Figur größer', [C('rework', 'The same photograph as the reference image, but the pawn is much larger and fills three quarters of the height. Everything else stays.')]);
    if (t.includes('unsinn')) return say('Hm.', 'Unsinn', [C('font', 'Comic Sans'), C('size', 'riesig'), C('place', 'überall'), C('color', 'rot')]);
    return say('Dann etwas ganz anderes: niemand im Bild.', 'Leere Bühne', [C('repaint', `An empty stage with one hard beam of light on the right, bare boards, deep black behind it. Take ${++n}.`), C('words', 'gone')]);
  },
  description: (b, { all }) => { const ids = [...all.matchAll(/, id (\w+)\]/g)].map(m => m[1]); return { lead: 'You believe you are the one who moves.\nThe board has seen a thousand like you.', more: 'A pawn has eight squares and one direction. This video follows one of them from the first move to the last, and asks who decided on it.\n\nIt is about chess for a minute, and about habits, bosses and family for the rest.', chapters: ids.filter((x, k) => k % 2 === 0).map((id, k) => ({ id, name: ['The first square', 'Who holds the hand', 'The far side', 'What a queen costs', 'One more game'][k % 5] })).concat({ id: 'gibtsnicht', name: 'Nowhere' }), chapters_word: 'Chapters', sources_word: 'Sources', tags: ['philosophy', '#stoicism', 'chess '] }; },
  caption: () => ({ text: 'Eight squares, one direction. Count yours.', tags: ['philosophy'] }),
};
