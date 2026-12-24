// The conversation beside the pages. "TEST {…}" is answered with exactly that, everything else with a sentence
module.exports = { 'chat:agent': (b, { last, fill }) => {
  const t = last(), v = fill(), m = /^TEST (\{[\s\S]*\})$/.exec(t), more = 'name' in v ? { name: 'Ein guter Name' } : {};
  if (m) return { text: 'Hier ist mein Vorschlag.', actions: [], ...more, ...JSON.parse(m[1]) };
  return { text: /Zahlen|laufen/.test(t) ? 'Auf YouTube sind es **0 Aufrufe** in den letzten 30 Tagen, dort steht also noch alles am Anfang.' : 'Fang mit dem Einstieg an. Der entscheidet, ob jemand bleibt.', actions: [], ...more };
} };
