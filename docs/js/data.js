// Example data. Every number on screen is derived from the per-video figures below,
// so sums, curves and comparisons always agree with each other.

const DAY = 864e5;
const midnight = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const at = (d, hm) => { const x = midnight(d); const [h, m] = hm.split(':'); x.setHours(+h, +m); return x; };
let TODAY = midnight(new Date());
// Local ISO without time zone, e.g. 2026-12-24T17:00
const iso = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

const PLATFORMS = {
  yt: { name: 'YouTube', clip: 'Shorts', fans: 'Abos', wide: true },
  tt: { name: 'TikTok', clip: 'TikTok', fans: 'Follower' },
  ig: { name: 'Instagram', clip: 'Reels', fans: 'Follower' },
  sc: { name: 'Snapchat', clip: 'Spotlight', fans: 'Abos' },
  tw: { name: 'Twitch', clip: 'Clips', fans: 'Follower', wide: true },
  x: { name: 'X', clip: 'Videos', fans: 'Follower', wide: true },
};

// Production steps. w is the share of the work, it sets the width in the progress bar.
const STEPS = {
  long: [
    { id: 'idee', name: 'Idee', go: 'Idee schärfen', w: 9 },
    { id: 'verpackung', name: 'Verpackung', go: 'Titel und Bild festlegen', w: 15 },
    { id: 'skript', name: 'Skript', go: 'Weiterschreiben', w: 25 },
    { id: 'stimme', name: 'Stimme', go: 'Einsprechen', w: 14 },
    { id: 'schnitt', name: 'Schnitt', go: 'Weiterschneiden', w: 26 },
    { id: 'upload', name: 'Upload', go: 'Upload vorbereiten', w: 11 },
  ],
  clip: [
    { id: 'moment', name: 'Moment', go: 'Moment wählen', w: 26 },
    { id: 'schnitt', name: 'Schnitt', go: 'Weiterschneiden', w: 48 },
    { id: 'upload', name: 'Upload', go: 'Upload vorbereiten', w: 26 },
  ],
};
STEPS.short = STEPS.long; // a Short of its own, not cut from a video, goes the whole way
const TASKS = {
  long: {
    idee: ['Kernfrage in einem Satz', 'Quellen geprüft'],
    verpackung: ['Titel gewählt', 'Bild gewählt'],
    skript: ['Einstieg', 'Hauptteil', 'Schluss'],
    stimme: ['Aufnahme', 'Aufnahme bereinigt'],
    schnitt: ['Rohschnitt', 'Bildmaterial', 'Musik und Geräusche', 'Untertitel'],
    upload: ['Beschreibung', 'Kapitelmarken', 'Endscreen'],
  },
  clip: { moment: ['Stelle ausgewählt'], schnitt: ['Hochkant geschnitten', 'Untertitel'], upload: ['Text zum Clip'] },
};
TASKS.short = { idee: ['Kernfrage in einem Satz', 'Quellen geprüft'], verpackung: ['Titel gewählt', 'Bild gewählt'], skript: ['Erster Satz', 'Auflösung'], stimme: ['Aufnahme'], schnitt: ['Rohschnitt', 'Untertitel'], upload: ['Text zum Clip'] };
// done: number of finished tasks per step, in order
const tasksFor = (kind, done = {}) => Object.fromEntries(Object.entries(TASKS[kind]).map(([s, list]) =>
  [s, list.map((t, i) => ({ t, done: i < (done === true ? list.length : done[s] || 0) }))]));

const WPM = 150; // calm English narration

function demoData() {
  // The next release is always two days away, one video a week. That keeps the example the same on every day it is opened.
  const next = addDays(TODAY, 2);
  const week = (n, hm = '17:00') => iso(at(addDays(next, n * 7), hm));
  const day = (n, hm) => iso(at(addDays(next, n), hm));

  const brands = [{ id: 'ant', name: 'The Antagonist', logo: 'img/logo.svg' }];
  const channels = [
    { id: 'yt', p: 'yt', brand: 'ant', name: 'The Antagonist', handle: '@an-tag-o-nist', bio: 'You are not the hero of this story.\nThought experiments and paradoxes, told to you. A new one every week.', own: true, open: true, takt: 1, fans0: 0, goals: { fans: 1000, hours: 8000 } },
    { id: 'tt', p: 'tt', brand: 'ant', name: 'The Antagonist', handle: '@an.tag.o.nist', bio: 'You are not the hero of this story.', own: true, open: true, takt: 3, fans0: 0 },
    { id: 'ig', p: 'ig', brand: 'ant', name: 'The Antagonist', handle: '@an.tag.o.nist', bio: 'You are not the hero of this story.\nFull videos on YouTube.', own: true, open: true, takt: 3, fans0: 0 },
    { id: 'sc', p: 'sc', brand: 'ant', name: 'The Antagonist', handle: '@an.tag.o.nist', own: true, open: false, closed: 1, takt: 2, fans0: 0 },
    { id: 'qp', p: 'yt', name: 'Quiet Paradox', handle: '@quietparadox', bio: 'Paradoxes for people who cannot sleep.', cover: 'stairs', own: false, open: true, usual: 48200, fans: 412000, news: 1 },
    { id: 'se', p: 'yt', name: 'Second Person', handle: '@secondperson', bio: 'Stories in which everything happens to you.', cover: 'taster', own: false, open: true, usual: 126000, fans: 1180000, news: 2 },
  ];

  const long = (id, title, extra) => ({ id, kind: 'long', title, titles: [title], cover: id, note: '', script: '', premise: '', why: '', desc: '', moments: [], ...extra });
  const items = [
    long('villain', 'You Are the Villain in Someone’s Story', {
      state: 'work', posts: [{ ch: 'yt', at: week(0) }], target: 270,
      titles: ['You Are the Villain in Someone’s Story', 'Someone Is Telling a Story About You Tonight', 'Why Nobody Thinks They Are the Bad Guy'],
      tasks: tasksFor('long', { idee: 2, verpackung: 2, skript: 3, stimme: 2, schnitt: 2 }),
      premise: 'Jeder hält sich für die Hauptfigur. In mindestens einer Geschichte bist du der Grund, warum jemand gehen musste.',
      why: 'Weil jedem sofort ein Name einfällt.',
      script: SCRIPT_VILLAIN,
      moments: ['You will never hear it.', 'Nothing happened that day.', 'He thinks the scene was about something else.'],
      desc: 'Somewhere tonight, someone is telling a story, and you are in it. A thought experiment about the people we never meant to hurt.',
    }),
    long('pawn', 'Your Life as a Pawn', {
      state: 'work', posts: [{ ch: 'yt', at: week(1) }], target: 420,
      titles: ['Your Life as a Pawn', 'You Can Only Go Forward'],
      tasks: tasksFor('long', { idee: 2, verpackung: 2, skript: 1 }),
      premise: 'Acht Figuren dürfen nie zurück. Eine davon kann Königin werden.',
      why: 'Weil sich jeder schon einmal wie die kleinste Figur gefühlt hat.',
      script: SCRIPT_PAWN,
    }),
    long('doors', 'Three Doors. Everyone Picks Wrong.', {
      state: 'work', posts: [{ ch: 'yt', at: week(2) }], target: 480,
      titles: ['Three Doors. Everyone Picks Wrong.', 'The Door You Should Have Switched To'],
      tasks: tasksFor('long', { idee: 2, verpackung: 1 }),
      premise: 'Wechseln verdoppelt deine Chance, und trotzdem bleibt fast jeder stehen.',
      why: 'Weil man sofort selbst eine Tür wählt.',
    }),
    long('boulder', 'The Man Who Pushes Forever', {
      state: 'work', posts: [{ ch: 'yt', at: week(3) }], target: 480,
      titles: ['The Man Who Pushes Forever'],
      tasks: tasksFor('long', { idee: 1 }),
      premise: 'Sisyphos hat als Einziger ein Ziel, das ihm niemand nehmen kann.',
    }),

    ...[
      ['teleporter', 'The Teleporter Kills You Every Time', 84, 'Jeder hat sofort eine Meinung, ob er noch derselbe wäre.'], ['shadow', 'Your Life as a Shadow', 58, 'Schönes Bild, aber die Frage dahinter ist noch offen.'], ['midnight', 'What If Everyone Forgot You at Midnight?', 77, 'Der Schrecken ist in einer Sekunde verstanden.'],
      ['liars', 'The Town Where Nobody Can Lie', 71, 'Man denkt sofort an die eigene kleine Lüge von heute.'], ['mars', 'Your Life as the Second Person on Mars', 66, 'Der Zweite ist spannender als der Erste, das Thema ist aber oft erzählt.'],
    ].map(([id, t, v, why], i) => long(id, t, { state: 'idea', cover: null, posts: [], tasks: tasksFor('long'), made: iso(addDays(TODAY, -i - 1)), pot: { v, why, at: +TODAY, by: 'engine' }, ...(id === 'mars' && { from: 'r2' }) })),

    // published: weeks ago, length, views, click rate, average share watched, subscribers per view
    ...[
      ['cave', 'The Cave You Call Reality', 1, '9:48', 7920, 6.8, 41, .0090, [.25, 3, 2]],
      ['lighthouse', 'Your Life as a Lighthouse Keeper', 2, '12:37', 26410, 8.9, 51, .0125, [.85, 6, 2.6]],
      ['ship', 'If You Replace Every Part, Is It Still You?', 3, '10:24', 6130, 4.6, 55, .0130, [.12, 9, 4]],
      ['mary', 'The Room Without Color', 4, '8:56', 4260, 5.2, 58, .0140, [.18, 12, 5]],
      ['facade', 'Your Life as the Last Human Awake', 5, '11:18', 11870, 7.4, 47, .0110, [.55, 11, 4]],
      ['hotel', 'The Hotel That Is Always Full', 6, '8:31', 1560, 2.8, 52, .0120, [.05, 14, 5]],
      ['rails', 'Five Strangers or One Friend', 7, '9:05', 1940, 3.9, 44, .0100, [.10, 20, 6]],
      ['cat', 'The Cat Is Both. Until You Look.', 8, '7:42', 1180, 3.1, 38, .0090, [.05, 16, 6]],
    ].map(([id, title, wk, dur, views, ctr, hold, rate, wave]) => long(id, title, {
      state: 'online', dur: secs(dur), tasks: tasksFor('long', true),
      posts: [{ ch: 'yt', at: week(-wk), views, ctr, hold, fans: Math.round(views * rate) }], wave,
    })),
  ];
  const by = Object.fromEntries(items.map(i => [i.id, i]));
  by.lighthouse.note = 'Der erste Satz stellt sofort eine Situation hin, keine Begrüßung. So wieder machen.';
  by.hotel.note = 'Wer klickt, bleibt. Titel verrät zu viel, neues Bild testen.';

  // clips: one entry, several platforms
  const clip = (id, from, title, sec, state, posts, pos, done) => ({ id, kind: 'clip', parent: from, title, titles: [title], quote: title, cover: from, pos, dur: sec, state, note: '', desc: '', tasks: tasksFor('clip', state === 'online' ? true : done || {}), posts });
  const seen = (wk, n, y, t, i) => [
    { ch: 'yt', at: iso(at(addDays(next, -7 * wk + n), '12:00')), views: y, stay: 0 }, { ch: 'tt', at: iso(at(addDays(next, -7 * wk + n), '18:00')), views: t },
    ...(i ? [{ ch: 'ig', at: iso(at(addDays(next, -7 * wk + n + 1), '11:00')), views: i }] : []),
  ];
  const clips = [
    clip('c11', 'villain', 'Nothing happened that day.', 41, 'work', [{ ch: 'yt', at: day(1, '12:00') }, { ch: 'tt', at: day(1, '18:00') }, { ch: 'ig', at: day(2, '11:00') }], '66% 50%', { moment: 1, schnitt: 1 }),
    clip('c10', 'cave', 'They were wrong about the fire.', 36, 'work', [{ ch: 'tt', at: day(-1, '18:00') }, { ch: 'ig', at: day(0, '11:00') }, { ch: 'yt', at: day(0, '12:00') }], '76% 50%', { moment: 1, schnitt: 2 }),
    clip('c9', 'cave', 'You have only ever seen shadows.', 38, 'online', seen(1, 1, 6120, 12940, 3810), '44% 50%'),
    clip('c8', 'lighthouse', 'The light has to keep moving.', 29, 'online', seen(2, 3, 9730, 22600, 34180), '30% 50%'),
    clip('c7', 'lighthouse', 'Day four, alone in the tower.', 44, 'online', seen(2, 1, 41020, 126800, 15340), '64% 50%'),
    clip('c6', 'ship', 'Which one is the real ship?', 33, 'online', seen(3, 1, 3240, 7710, 2430), '34% 50%'),
    clip('c5', 'mary', 'She had never seen red.', 31, 'online', seen(4, 1, 8790, 31480, 21900), '62% 50%'),
    clip('c4', 'facade', '3:12 a.m. One light is still on.', 27, 'online', seen(5, 1, 12410, 84320, 6680), '72% 50%'),
    clip('c3', 'hotel', 'The hotel is full. You still get a room.', 46, 'online', seen(6, 1, 1910, 4130, 1120), '50% 50%'),
    clip('c2', 'rails', 'Would you pull the lever?', 35, 'online', seen(7, 1, 5580, 18240, 2210), '28% 50%'),
    clip('c1', 'cat', 'He is dead. And alive.', 30, 'online', seen(8, 1, 2130, 3390, 940), '58% 50%'),
  ];
  // how clips hold up: stays past the first seconds / watches to the end, in percent
  const feel = { c9: [58, 41], c8: [74, 52], c7: [81, 47], c6: [52, 49], c5: [77, 63], c4: [79, 58], c3: [44, 36], c2: [66, 38], c1: [41, 30] };
  clips.forEach(c => c.posts.forEach((p, k) => { if (feel[c.id] && p.views) { const j = { yt: -4, tt: 0, ig: 3 }[p.ch]; p.stay = feel[c.id][0] + j; p.full = feel[c.id][1] + Math.round(j / 2); p.likes = Math.round(p.views * { yt: .042, tt: .118, ig: .064 }[p.ch] * p.stay / 65); } }));

  const radar = [
    ['r1', 'qp', 'The Staircase That Only Goes Down', 'stairs', 4, 404900],
    ['r2', 'se', 'Your Life as a Royal Food Taster', 'taster', 6, 781000],
    ['r3', 'se', 'Your Life in the Last Hour of Earth', 'moon', 2, 390600],
    ['r4', 'qp', 'The Chair Nobody Is Allowed to Use', 'chair', 11, 101200],
    ['r5', 'qp', 'What the Last Domino Knows', 'dominoes', 18, 53000],
    ['r6', 'se', 'Your Life Inside a Maze With No Exit', 'maze', 13, 327600],
    ['r7', 'qp', 'You Have Ninety Seconds Left', 'hourglass', 25, 38600],
  ].map(([id, ch, title, cover, d, views]) => ({ id, ch, title, cover, at: iso(at(addDays(TODAY, -d), '16:00')), views }));

  // Channels the radar has found by itself, in the shape main/radar.js gives them. hits: the topics they share with his videos
  const found = [
    ['n1', 'Midnight Thesis', 'facade', 42000, 61000, 180000, 84, null, [['f:life', 'Your Life as …', 'Your Life as a Lighthouse Keeper'], ['philosoph', 'philosophy']], [['Your Life as the Last Night Guard', 'facade', 5, 486000], ['The Room You Can Never Describe', 'mary', 19, 214000]]],
    ['n2', 'Third Lever', 'rails', 230000, 88000, 142000, 77, 'Quiet Paradox', [['moral dilemma', 'moral dilemma'], ['trolle problem', 'trolley problem']], [['The Trolley Problem Has a Third Lever', 'rails', 9, 611000], ['One of These Doors Was Never Closed', 'doors', 30, 158000]]],
    ['n3', 'Small Infinity', 'hotel', 12400, 9800, 27500, 71, null, [['paradox', 'paradox'], ['thought experiment', 'thought experiment']], [['A Thought Experiment You Cannot Win', 'hotel', 12, 96000], ['The Ship of Theseus Has a Twin', 'ship', 26, 31000]]],
    ['n4', 'Hollow Hours', 'cat', 91000, 58000, 74000, 63, 'Second Person', [['f:are', 'You Are …', 'You Are the Villain in Someone’s Story']], [['You Are Awake in the Wrong House', 'cat', 15, 163000]]],
    ['n5', 'Uphill', 'boulder', 318000, 104000, 121000, 55, null, [['existential', 'existential'], ['philosoph', 'philosophy']], [['Why You Keep Pushing the Same Stone', 'boulder', 21, 266000]]],
  ].map(([id, name, face, fans, usual, typical, score, tip, hits, videos]) => ({ id, name, handle: '@' + name.replace(/ /g, '').toLowerCase(), face, fans, usual, typical, score, near: score / 100, ...(tip && { tip }), hits: hits.map(([id, say, like]) => ({ id, say, like })), videos: videos.map(([title, cover, d, views], k) => ({ vid: id + k, title, cover, at: iso(at(addDays(TODAY, -d), '16:00')), views })) }));

  return { brands, channels, items: [...items, ...clips], radar, found, log: [] };
}

// Where the picture has its weight when the stage crops it
const FOCUS = { villain: '72% 34%', pawn: '80% 78%', doors: '75% 62%', boulder: '69% 66%', ship: '30% 62%', mary: '69% 66%', lighthouse: '72% 22%', facade: '81% 40%', cat: '74% 26%', cave: '50% 74%', rails: '56% 70%', hotel: '50% 60%' };

function secs(s) { const [m, x] = String(s).split(':'); return +m * 60 + +x; }

/* ---------- daily series for the example channels ---------- */

function rng(seed) { let a = 0; for (const c of String(seed)) a = (a * 31 + c.charCodeAt(0)) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Splits a total over its days: launch, optional second wave, long tail. The days add up to the total exactly.
function spread(total, days, seed, wave = [.1, 8, 3], quick = 2.4) {
  if (days < 1) return [];
  const r = rng(seed), w = [];
  for (let d = 0; d < days; d++) w.push(((d ? 1 : .55) * Math.exp(-d / quick) + wave[0] * Math.exp(-((d - wave[1]) ** 2) / (2 * wave[2] ** 2)) + .045 * Math.exp(-d / 22)) * (.86 + .28 * r()));
  const s = w.reduce((a, b) => a + b, 0); let acc = 0, given = 0;
  return w.map(x => { acc += x / s * total; const n = Math.round(acc) - given; given += n; return n; });
}

// One row per day up to yesterday: views, hours (long videos only), fans, click rate
function demoSeries(data, ch) {
  const rows = new Map(), row = d => { const k = +d; if (!rows.has(k)) rows.set(k, { d, views: 0, short: 0, hours: 0, fans: 0, likes: 0, clicks: 0, shown: 0 }); return rows.get(k); };
  const yest = addDays(TODAY, -1);
  for (const it of data.items) for (const p of it.posts) {
    if (p.ch !== ch.id || !p.views) continue;
    const d0 = midnight(p.at), n = Math.round((yest - d0) / DAY) + 1;
    const long = it.kind === 'long', part = spread(p.views, n, it.id + ch.id, long ? it.wave : [.5, 2, 1.6], long ? 2.4 : 1.7);
    part.forEach((v, i) => {
      const r = row(addDays(d0, i)); long ? r.views += v : r.short += v;
      if (long) { r.hours += v * it.dur * p.hold / 100 / 3600; r.fans += v * p.fans / p.views; r.clicks += v * .62; r.shown += v * .62 / (p.ctr / 100); }
      else { r.fans += v * { yt: .0004, tt: .0069, ig: .0068, sc: .004 }[ch.p]; r.likes += v * p.likes / p.views; }
    });
  }
  if (!rows.size) return [];
  const first = addDays(new Date(Math.min(...rows.keys())), -4), out = []; // the channels opened a few days before their first video
  for (let d = first; d <= yest; d = addDays(d, 1)) out.push(row(d));
  return out;
}

/* ---------- example scripts ---------- */

var SCRIPT_VILLAIN = `Somewhere tonight, someone is telling a story, and you are in it. You don’t get a name. You are “that guy from work”, or “my ex”, or “the girl who laughed”. And in this story you are not the hero. You are the reason the hero had to leave.

You will never hear it. You will never get to correct a single detail. And here is the part that should bother you: there is a good chance the story is true.

Let’s start with something simple. Think of the worst thing anyone ever did to you. Not the most dramatic one. The one you still replay in the shower. You remember the room. You remember their face. You remember exactly what they said.

Now here is the experiment. Call that person tonight and ask them about it. There is a good chance you will hear four words. “I don’t remember that.”

They are not lying. For you it was a chapter. For them it was a Tuesday.

In 1990, the psychologist Roy Baumeister asked people to write down two true stories. One about a time someone made them angry. One about a time they made someone else angry. The same people, telling both sides.

As victims, they wrote about damage that was still there. As the one who did it, they wrote about something small, something understandable, something that was over. Same people. Two different worlds. He later called it the magnitude gap.

Let me give you a scene. You are nine. You invite your whole class to your birthday. Eleven children say yes. Two come. Your mother says the traffic must be bad. You will remember that table for the rest of your life.

Now be one of the other nine. You were sick, or you forgot, or your parents had a fight in the car and turned around. You ate noodles. You watched a cartoon. Nothing happened that day. That is the whole problem. Nothing happened.

This is how most villains are made. Not with a plan. With a small absence, at the exact moment someone was looking for you.

So do the math on your own life. You can probably name five people who hurt you. How many names are on the list of people you hurt? If yours is shorter, there are two explanations. Either you are unusually kind. Or you are on a list you have never seen.

Think about every film you love. The villain gets four minutes of screen time. We never see his kitchen. We never see him buy bread. If we did, the film would fall apart, because a person who buys bread is hard to hate.

And the strange thing is, the villain almost never knows he is in the story. He goes home. He sleeps well. He thinks the scene was about something else.

Now turn it around. The person you have been angry at for years is at home right now. And they are the hero of a story in which you barely appear. They have a version of you as well. In it you are cold, or loud, or gone. You would not recognise yourself.

You would want to say: wait, that was the week my father was in hospital. But there is nobody to say it to. The story is already being told.

That does not make what they did okay. It only means that the one person still keeping that scene alive is the one who remembers the room.

So who is the antagonist here? The dictionary says: the one standing between you and who you could become. Look at your own story again. Look at who is standing in the door.

Usually, it is you.`;

var SCRIPT_PAWN = `You are made of wood. You are four centimetres tall. And the first thing you learn is that everyone behind you is worth more than you.

There are eight of you in a row. Nobody gives you a name. They give you a letter. You are E.

You can only go forward. It is the one rule that was written just for you. The queen may change her mind. The bishop may change his mind. You may not.

On the first move, someone picks you up. For a moment you are the only one on the board who is moving. Two squares. It feels like flying. Then you are put down, alone, in the middle of everything, and you understand why it had to be you.

The horse behind you whispers that this is an honour. The horse can jump.`;
