// Titles for a topic, texts for one field, and sources. The second and third time others than before, because the earlier ones go along in the question. After that it only repeats itself.
const T = (title, angle, curiosity, clarity, fit, ads, note, say, premise, because) => ({ title, angle, curiosity, clarity, fit, ads, note, say, premise, because });
const ONE = [
  T('How the Law of Attraction Really Works', 'Mechanismus statt Versprechen', 84, 92, 80, 'yes', null, 'Er lässt offen, ob es überhaupt funktioniert, und verspricht trotzdem eine Antwort. Das Video darf beide Lager mitnehmen, Gläubige und Zweifler.', 'Wünsche ziehen nichts an. Aber wer etwas sucht, sieht plötzlich überall Türen, die vorher auch schon da waren.', 'Weil man heimlich hofft, dass doch etwas dran ist.'),
  T('You Already Attracted This', 'Du steckst mittendrin', 91, 58, 77, 'yes', null, 'Er macht den Zuschauer selbst zum Fall und lässt ihn fragen, was „this“ ist. Das Video beginnt damit ohne Anlauf.', 'Alles in deinem Zimmer war einmal ein Gedanke. Die Frage ist, wessen Gedanke.', 'Weil man wissen will, was man da angezogen haben soll.'),
  T('The Man Who Wished for Nothing', 'Eine Figur statt Theorie', 78, 81, 70, 'limited', 'Geht es um seinen Tod, wird Werbung schwierig. Erzähle ihn ruhig und ohne Einzelheiten.', 'Er erzählt das Thema an einem einzigen Menschen. Das trägt länger als jede Erklärung.', 'Ein Mann hört auf zu wünschen und bekommt alles. Dann merkt er, was ihm fehlt.', 'Weil Nichtwollen der einzige Wunsch ist, den keiner ausprobiert.'),
];
const TWO = [
  T('Your Brain Is Lying About Luck', 'Glück als Filter', 82, 85, 79, 'yes', null, 'Er dreht das Thema um: nicht das Universum wählt aus, sondern der eigene Kopf.', 'Glück ist oft nur das, was dein Kopf durchlässt.', 'Weil niemand gern belogen wird, schon gar nicht vom eigenen Kopf.'),
  T('Stop Wishing for One Week', 'Selbstversuch', 74, 90, 72, 'yes', null, 'Er stellt eine Aufgabe, die jeder sofort in Gedanken anfängt.', 'Eine Woche lang nichts wünschen. Am vierten Tag wird es unheimlich.', 'Weil man sofort prüft, ob man es selbst könnte.'),
  T('Who Pays for Your Wishes?', 'Der verschwiegene Preis', 80, 76, 83, 'no', 'So würde YouTube es als Schuldzuweisung an Kranke lesen. Bleib bei alltäglichen Wünschen.', 'Er fragt nach dem Preis, den sonst keiner nennt.', 'Wenn dein Wunsch dir etwas bringt, fehlt es woanders. Jemand zahlt mit.', 'Weil man an jemanden denkt, der verloren hat, als man selbst gewann.'),
];
const THREE = [
  T('The Diary That Came True Too Late', 'Eine Geschichte vom Ende her', 81, 74, 68, 'yes', null, 'Er lässt fragen, was im Tagebuch stand und warum es zu spät war. Das Video kann vom letzten Eintrag aus rückwärts erzählen.', 'Jemand findet zwanzig Jahre alte Wünsche wieder. Alle sind wahr geworden, nur braucht sie keiner mehr.', 'Weil man an die eigenen alten Wünsche denkt.'),
  T('Why Lucky People Look Up', 'Was Glückliche anders machen', 76, 87, 74, 'yes', null, 'Er verspricht eine Beobachtung, die jeder sofort an sich prüfen kann.', 'Wer nach unten schaut, sieht seine Schuhe. Wer hochschaut, sieht den freien Platz am Fenster.', 'Weil man wissen will, ob man selbst zu denen gehört.'),
  T('Your Vision Board Is Working Against You', 'Der Gegenbeweis', 83, 79, 77, 'yes', null, 'Er nimmt etwas Vertrautes und kehrt die Wirkung um.', 'Wer sich das Ziel zu genau ausmalt, fühlt sich schon angekommen und geht nicht los.', 'Weil viele so ein Bild an der Wand hatten.'),
];
module.exports = {
  titles: b => ({ list: structuredClone([ONE, TWO, THREE].find(l => !JSON.stringify(b.messages).includes(l[0].title)) || THREE).map((x, k, l) => l[(k + 1) % 3]) }), // not in the order of the score, the app has to sort
  'idea:words': (b, { last }) => ({ text: last().includes('"why"') ? 'Weil der Satz einem sofort selbst passiert.' : 'Ein neuer Satz, der genau zu diesem Titel passt.' }),
  // every idea once. The value goes by the length of the title, so that a test can tell which answer belongs to which idea; "Nonsense" gets a value nobody may show
  'idea:potential': (b, { last }) => ({ list: [...last().matchAll(/<idea n="(\d+)">([\s\S]*?)<\/idea>/g)].map(([, n, t]) => { const title = /^Title: (.*)$/m.exec(t)?.[1] || ''; return { n: +n, v: /Nonsense/.test(title) ? 0 : Math.min(96, 40 + title.length), why: 'Man will sofort wissen, wie es ausgeht.' }; }).reverse() }),
  'idea:sources': b => {
    b.found = [['Selective attention', 'https://plato.stanford.edu/entries/attention/#Sel'], ['Law of attraction (New Thought) - Encyclopedia', 'https://en.wikipedia.org/wiki/Law_of_attraction_(New_Thought)'], ['Unsafe page', 'http://example.org/x']].map(([title, url]) => ({ title, url }));
    return { list: [{ claim: 'Aufmerksamkeit lässt nur einen kleinen Teil dessen durch, was die Sinne liefern.', url: 'https://plato.stanford.edu/entries/attention/' }, { claim: 'Der Begriff stammt aus der Neugeist-Bewegung des 19. Jahrhunderts.', url: 'https://en.wikipedia.org/wiki/Law_of_attraction_(New_Thought)' }, { claim: 'Eine Studie der Universität belegt alles.', url: 'https://example.com/erfunden' }, { claim: 'Nicht sicher.', url: 'http://example.org/x' }], doubt: 'Dass Wünsche etwas anziehen, ist nicht belegt. Belegt ist nur, dass man eher bemerkt, wonach man sucht.' };
  },
};
