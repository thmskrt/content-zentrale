// Shows a defect: a proposal of the conversation in "Schnitt" that is taken before the script is approved buys sounds and music at ElevenLabs.
const scenes = require('./fake/answers/scenes.js'); scenes['chat:schnitt'] = () => ({ text: 'Eine Glocke.', offer: { label: 'Mit Glocke', scenes: [{ sec: 's0', change: 'Eine Glocke', script: 'scene\nshot start\ndraw chess; enter cut; v -18; l Pe2 | Ke1\nsound a single low bell in a stone hall; on w1; secs 3; gain 0.6' }], pictures: [], music: [{ do: 'add', id: null, name: 'Streicher', prompt: 'Low strings, slow', from: null, to: null, gain: .25 }] }, rule: null }); // before help.js reads the answers
const { item } = require('./help.js');
(async () => {
  const t = await require('./help.js')('gate', { items: [item('d', { cover: 'chair', secs: ['One thing is here.', 'Another thing.'] })] }), { ok, w, f, T, p } = t;
  await t.video('d', 'schnitt'); await T('#chat-in').fill('Mit einer Glocke'); await p.keyboard.press('Enter'); await T('.offer-card').waitFor(); await T('.offer-card .pill').first().click(); await w(2500);
  ok('not approved', !t.saved('d').ok?.skript); ok('nothing is bought before the script is approved: ' + f.spoken.map(s => s.kind), !f.spoken.length); await t.end();
})();
