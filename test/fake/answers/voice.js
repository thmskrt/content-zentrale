// What the stand-in for Claude answers about the voice. It reads the sections out of the question, like the real one
const parts = b => [...JSON.stringify(b.messages.at(-1).content).replace(/\\n/g, '\n').matchAll(/\[SEC\. ([\d.]+), id ([\w-]+)\][^\n]*\nWords: ([^\n]*)/g)].map(m => ({ nr: m[1], id: m[2], words: m[3].replace(/\\"/g, '"') }));
const one = (id, o) => ({ id, change: '', text: null, speed: null, mood: null, gap: null, again: false, ...o }), offer = (label, sections, all = null) => ({ text: 'So bekommt der Schluss mehr Gewicht.', offer: { label, all, sections }, rule: null });
const split = t => { const l = t.split(/(?<=[.!?])\s+/); return [l.slice(0, -1).join(' '), l.at(-1)]; };
module.exports = {
  'chat:stimme': (b, { last }) => {
    const t = last(), l = parts(b), s = l.find(s => JSON.stringify(b.messages.at(-1)).includes(`speaks only about SEC. ${s.nr} `)) || l.at(-1), [head, end] = split(s.words);
    if (t.endsWith('?')) return { text: 'Die Stimme liest es ruhig.', offer: null, rule: null };
    if (/falsch/.test(t)) return offer('Andere Wörter', [one(s.id, { change: 'andere Wörter', text: '[calm] ' + s.words.replace(/\w+/, 'Somebody') })]);
    if (/ruhiger/.test(t)) return offer('Ruhiger, Pause vor dem Schluss', [one(s.id, { change: 'längere Pause vor dem letzten Satz', text: `[calm] ${head} [long pause] ${end}`.replace('  ', ' ') })], { lead: '[calm]', speed: .92, mood: null });
    if (/ernst/i.test(t)) return offer('Alles ernster', [], { lead: 'serious', speed: null, mood: null });
    if (/Pause/.test(t)) return offer('Mehr Luft danach', [one(s.id, { change: 'zwei Sekunden Stille danach', gap: 2 })]);
    if (/anders|noch einmal/i.test(t)) return offer('Noch eine Lesart', [one(s.id, { change: 'eine andere Lesart', again: true })]);
    return offer('Nichts davon', []);
  },
  // Writes the text again with the right words, unless the person insists
  'voice:words': (b, { all }) => ({ sections: [...JSON.stringify(b.messages).replace(/\\n/g, '\n').matchAll(/\[id ([\w-]+)\]\nWords: ([^\n]*)/g)].map(m => ({ id: m[1], text: `[calm] ${m[2].replace(/\\"/g, '"')}${/Unsinn/.test(m[2]) ? ' More.' : ''}` })) }),
};
