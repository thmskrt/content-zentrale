# The engine

From an idea to a finished video, led by the person. The engine proposes, the person takes, changes or drops. This file is for whoever builds a part of it.

## The rules

- **The person leads.** Nothing the person wrote or chose is ever overwritten. A change by the engine is a proposal (`Übernehmen` / `Verwerfen`), or fills a field that is empty.
- **Everything can be rated** (`Rate`), and earlier versions stay (`Versions`, `host.work.keep`). Files are never deleted, they move to `Frühere`.
- **Several videos at once.** Work is a job (`host.jobs.add`), never an `await` that the page has to sit out. After a restart a running job starts again, so it skips what it has already done.
- **Three approvals**: `idee` (idea, title, thumbnail), `skript`, `schnitt`. A step that costs money begins with `host.need(i, gate)`, so that the job waits for the approval before it.
- **The style comes from the Engine page** (`host.teach`), never from the code. There is one for all own channels, they are one brand.
- **Private things stay private.** This repository is public: no keys, no strategy, no texts of the person. Keys live only in `vault`. Audio, video, chats and takes stay on the Mac (`work.js`, project folder). The iPhone gets only the entry itself.
- Updates carry `app/`, `main/` and `package.json`. A library has to be bundled into `main/vendor` or `app/js/vendor` (`build/vendor.mjs`). No programs besides.
- Tests use stand-ins (`test/fake/`), never a paid service.

## Style of the code

As in the rest of the app: no build step, dense lines, short names, comments in English that say why. Everything the person reads is German: plain, short, no exclamation marks, no English loanwords where a German word exists, `„…“` for quotes. What the audience gets is in the language of the channel. Look: black, white, grey (the variables of `app.css`), colour only from content, every piece of information once, no wall of tiles. Use what there is: `.pill`, `.round`, `.quiet`, `.sub`, `.hint`, `.fields`, `Grow`, `Icon`, `toast(text, undo)`, `openSheet`. Everything works with the keyboard, has a label, and holds at a width of 760 px and in the dark (`data-theme`). Respect `prefers-reduced-motion`.

All scripts of the page share one global scope. Give names that nobody else has, or wrap private ones in a block. That goes for `phone/shell.js` too: a function there with a name from `app/js` silently replaces it on the iPhone (`npm test` looks for both). Load order: `app/index.html`. More icons (Phosphor, `viewBox 0 0 256 256`): see `icons.js`, add yours in your own file with `Object.assign(ICONS, { … })`.

## How it looks

A dark frame (`--side`: tabs and sections) with a lighter page in it (`--paper`). The typeface is the device's own, San Francisco, through `--font`; nothing is loaded for it, and voices are told apart by size and weight. One material, the metal of the logo, for the next step. The ball (`--ball`) marks where something stands: the step one is at, the end of a curve.

Colour always means something:

- The platform. `.on-yt`, `.on-tt` … (see `tintOf`) set `--tint` for the current section, lines and areas, and `--g1` to `--g3` for the light behind the page (`Glow`, only moved, at rest while the window is not in front). `Mark` and `Badge` draw the platforms, `Sign` the services, each in its own colours.
- The guide on the left and the tab strip take a tone of the platform, the current section is a filled tile. Closed, the guide is 72 px of signs, it unfolds over the page (`useGuide` in `ui.js`), the page never moves. The tone is only a breath of colour (7 %), close to the plain ground; stronger are only the three breathing lights in it (`.g-lights`). The page is almost black with a hint of the platform (`--k`), the mark of the platform is pressed faintly into its corner, on the house tab the Z (`Press` in `ui.js`). Another tab always begins on its first page (`visit` in `tabs.js`). The Z stands in the tab strip, as far up as anything can.
- The step of a video, like the tracks of a song. `.st-idee`, `.st-skript` … set `--c`. `Asker` shows a step or a service in a circle.
- How something stands: `--good` works, `--wait` waits for the person. Never colour alone, a word or a sign stands beside it.

- What is in the way stands in one place, the list on the left (`errands` in `ui.js`): what the engine waits for, and platforms whose numbers do not come in (`troubleOf`). The house tab only shows a dot.
- What one looks at is large, the rest waits small beside or below it. Controls stand at the top right, text edges line up.
- Nothing hangs in the empty. An empty page keeps its frame, says what is known already and when it fills. An element with nothing to choose is left out, and what stands somewhere already is not said again.
- One metal button per view (`.pill`), everything else is `.ghost`, `.quiet` or `.round`. What can be done with a picture lies on it, in `.glass`. On the iPhone the way on lies at the bottom, under the thumb.
- Surfaces: `--plate` with `--edge` (a card), `--well` (a field on a card), `--float` with `--float-edge` (small windows), `.lit` (ground with a light that follows the pointer, only for the one large card). Never give a `select` its own `background`, its arrow is in there.
- One corner for everything: `border-radius: var(--r)`, with the continuous corner of Apple (`corner-shape`, set once for everything in `app.css`). No other radius, also no capsules. Really round are only faces, dots, the ball and spinners (`border-radius: 50%; corner-shape: round`), and bars thinner than 6 px keep 3 px.
- The sections on the left are always the same. Plan, Analyse, Radar and Engine exist once, for all channels, and live in the house (`S.tab === 'alle'`, `placeOf` in `store.js`). The tab of an own channel is its Create page, the tab of a watched one its videos.
- Plan is one month for all own channels (`Plan` in `views.js`, `plan.css`): the places of a video on the same day are one entry. Analyse is one page, the channel it shows is `here().ch` (null: all). `go({ v: 'analyse' }, id)` leads there from anywhere, `go({ v: 'analyse', ch: null }, 'alle')` to all of them.
- Movement only by `translate`, `scale`, `opacity` or `element.animate`, no `filter` on anything large or moving. A variable that changes while something moves is registered with `inherits: false`.
- Movement on the Mac is quiet and follows physics (`js/bubbly.js`, `css/bubbly.css`): springs without a bounce of their own (`Motion.spring`, damping .92 to 1), speed comes from the hand, and what is moving can be turned around where it is. Ways are short (6 to 40 px), sizes change by a few percent, nothing wobbles, turns or squashes. Sheets, small windows and the notice each hang on one spring, letters rise into their line, the column of the conversation and the page beside it move as one piece. New parts get it by themselves if they use `Sheet`, `Pop`, `toast` and `li`. For movements of one's own: `Bubbly.soft`, `Motion.curve`, `--calm`. What is leaving has the class `gone` and does not count any more. The pointer is a ball (`js/ball.js`, `css/ball.css`): 15 px and turned round in its colours, a stroke over a field, 35 px over a large card, whose `.thumb` it draws towards itself. Only into a real button, one that has a ground or gets one on `:hover`, it runs, into its shape (its `border-radius`), fills it out and pulls it along by up to 4 px through `translate`. This fill is the only hover: the button carries `data-ball` meanwhile, and every `:hover` rule that sets a ground, a shadow or a filter leaves it out by itself. What one ticks, links and mere text keep their own hover and the ball stays small. New clickable things that are no `button` belong in `HIT` there. The wheel runs through `Glide` in the same file (1.2 s, exponential): do not add a wheel handler or `scroll-behavior` of your own.

## The entry (`data.js`, travels to the iPhone)

`{ id, kind: 'long'|'clip', title, topic?, titles, cover, base?, drawn?, paint?, state: 'idea'|'work'|'online', posts: [{ ch, at }], tasks, premise, why, secs?, script, desc, note, moments, target?, sources?, ok?, home, parent? }`. Old entries lack the newer fields, so read them with care. A clip with a `parent` is cut from a long video and has only the steps `moment`, `schnitt`, `upload`; a Short of its own has all of them.

- `topic`: what the person typed first ("Law of Attraction"). Gives files their name. `title`: the chosen title.
- `secs: [{ id, chap?, text, bild, ton }]`: the script in sections, only through `Secs` (`app/js/secs.js`): `Secs.secsOf(i)` to read (turns an old `script` into sections), `Secs.put(i, secs)` to write, `Secs.numbered(secs)` for `nr` ('1.4') and `name` ('SEC. 1.4'), `Secs.scriptOf(i)` for what is spoken. Numbers are never stored, everything refers to the `id`.
- `sources: [{ claim, title, url }]`, `target`: wanted length in seconds, `ok: { idee, skript, schnitt }`: time of the approval or null.
- Page: change the object, then `save(i)` (`save(i, true)` while typing). Mac: `host.change(id, i => { … })`.

## The record (`main/engine/work.js`, stays on the Mac)

Its shape is described at the top of `work.js`. `host.work.get(id)`, `host.work.change(id, w => { … })`, `host.work.keep(id, step, why, data)`. A `file` is a path below the folder of the video. On the page `workOf(i)`, there every object with `file` also has `url`.

## Files (`main/engine/folder.js`)

`<Filme>/Content-Zentrale/<channel>/<title>/` with `Thumbnail`, `Skript`, `Vocal`, `Szenen`, `Ton`, `Fertig`. Names: `Secs.fileName(i, '1.4', 'SKRIPT', 'mp3')` → `SEC. 1.4 LAW OF ATTRACTION SKRIPT.mp3`. `await host.folder.write(i, 'Vocal', name, bytes)` answers the relative path; what was there moves to `Frühere`. When title, topic or order change, `follow()` renames folder and files, also in the record.

## A part on the Mac (`main/engine/parts/<part>.js`)

```js
module.exports = host => ({
  jobs: { voice: { lane: 'stimme', run: async (job, ctx) => { … } } },   // kinds of work, lanes: ki 3, lesen 1, bild 1, stimme 2, ton 1, film 1 at a time
  asks: { start: (id, …) => { … } },                                     // page: engine('voice', 'start', id, …)
  chat: { stimme: { system, schema, context, offer, apply, snapshot, restore } }, // see chat.js
  changed(was, now) { … },                                                // an entry has changed, whoever did it. was: null when it is new
  start() { … },                                                          // once, when the app is up
});
```

- `host.jobs.add({ kind, title, item, step, about, input, key, quiet })`. `title` is what the person reads, `step` one of `idee verpackung skript stimme schnitt upload`, `about` the id of a section. Input small and plain.
- `ctx`: `signal`, `say(text, done)` progress, `live(x)` something half done for the page (`S.live[job.id]`), `check()` throws when stopped.
- `host.think(i, { what, for, system, messages, schema, effort, search, max, ctx, onText })` asks whoever writes and answers `{ value, text, sources, usd }`. That is `host.writer` (`main/engine/writer.js`): Claude through the person's subscription (`abo.js`, starts the official Claude Code on the Mac, no key, nothing on top), else Google with Gemini 4 Hydrogen, free of charge, else Claude with a key, or whichever the person picks. Never go over to the key by yourself, that costs money, and never read or keep the sign-in of Claude Code. Google allows few requests a day per model, so `what` decides which models may answer, and a new task that writes for the audience belongs in `TEXT` there. `host.writer.on` says whether anybody writes, `host.writer.search` whether they can look things up (only Claude can, both ways). `what` is the name of the task (`'titles'`, the stand-in answers by it). `for` is one of `titel verpackung skript stimme schnitt`: which part of the style goes along. `system`: your craft, steady text first (it is cached). Shapes: `const { obj, list, str, int, bool, one, or } = host.shape`, no minimum or maximum, say it in the description. Check what comes back, a model can answer nonsense within the shape.
- `host.facts(i, { script: true })`: what is known about a video as text. `require('../rules.js')`: `ADS`, `WATCH`.
- `host.teach`, one record for the whole brand: whichever own channel is named, every one of these reads and writes the same (somebody else's channel has none). `brief(channelId, for)`, `look(channelId)` → `{ font, second, paper, ink, accent, bw }`, `voice(channelId)`, `setVoice`, `pictures(channelId, like)` → bytes, `propose(i, rule, from)`, `rated(i, rate)`.
- `host.paint({ prompt, w, h, refs, seed, signal })` → bytes (jpeg or png). `host.savePicture(bytes)` → `'asset:…'`, `host.readPicture(cover)`, `host.pictureUrl(cover)`, `host.grey(bytes)`.
- `host.eleven`: `sound`, `music`, and `speak`, `voices` for whoever wants a voice from there. `host.gemini`: `speak`, `voices`, the usual voice. `host.studio.run(what, x, { slot: 'bild'|'film', signal, say, write })`.
- `host.need(i, gate)`, `host.allowed(i, gate)`, `host.tick(id, step, taskName)`, `host.channelOf(i)`, `host.seen()` → `{ radar, found, numbers }` (watched videos of the person, what the radar search has found with its potential, numbers of the own channels: see `radar.js`, `main/scout.js`, `main/youtube.js`). `host.youtube(id)` → title, channel and description of a single YouTube video.
- Something went wrong: `throw host.fault(kind, 'deutscher Satz')`. `login money limit quota ok` wait for the person, `later offline` try again by themselves, `refused gone broken` are final. The services throw these already.

### What the parts promise each other

- `idea`: `pitch(i)` on the page starts the titles, also from the Create page. Sources go to `i.sources`.
- `teach`: `host.teach` as above. On the page `styleOf(channel)` → `{ look, voice, … }`, the same for every own channel, `engine('teach', 'voice', channelId, { id, name, settings })`. `stil.json` is `{ alle: record }`. An older one with a record per channel is put together at the start by `main/engine/brand.js`, after a copy was laid into `Sicherungen/stil-je-kanal.json`; the files of the pieces stay in their old folder (`dir` of the piece), new ones go to `Stilproben/alle`. The page has the parts `style look voice rules feed probe`, `go({ v: 'engine', part: 'rules' }, 'alle')` opens one, `enginePart(job)` says which one a job belongs to.
- `voice`: `VoicePick({ c })` chooses the voice, one for all channels (`c` only gives the sentence to try it with), stands on the Engine page and in the step while there is none. A take: `{ id, at, file, text, how, dur, words: [[word, from, to]], guess?, gap, own? }`, `text` is what the section said then, `gap` the silence behind it in seconds, `guess`: the times of the words are estimated. A voice is `{ id, name, by: 'gemini' | 'eleven', model?, settings: { speed, stability, manner? } }`, without `by` it is ElevenLabs. Google counts requests per day and tells no times: sections that wait side by side are spoken in one request and cut apart by their silences (`main/engine/pcm.js`), when that is not clear with fewer at a time. When the day is used up, the job waits for the next one. `Spoken` in `voice.js` plays them on the page. `Secs.takeOf(w, s)`, `Secs.oldTake(w, s)`.
- `scenes`: a scene is `{ id, at, spec, take, dur, file? }`. `take`: id of the take it was made for. `dur` is a whole number of frames at 30 per second and covers the take and the pause behind it. `spec.sounds: [{ file, at, gain }]` in seconds from the beginning of the scene, `spec.voice: { at, gain }` where the voice begins. `file`: `Szenen/SEC. … SZENE.mp4`, H.264, 30 frames, 1920×1080 or 1080×1920, always written by `kit.film` with the same settings, with voice and sounds but without music. Transitions lie within the scenes. `host.parts.scenes.film(i, sectionId, ctx)` makes sure the file is there and up to date, and answers it. The plan of the pictures, what is still to be made and the pictures themselves stand in `w.cut`, see the top of `scenes.js`. `print` says of what the file was made. `w.sound.music: [{ file, from, to, gain }]`, `from` and `to` are ids of sections, without them the music runs through.
- `film`: puts the files of the scenes together without painting them again, mixes the sound from the takes, the sounds and the music. A film also has `loud` (LUFS) and `marks: [{ id, nr, at, chap?, says }]`, where every section begins in it.
- `pack`: `Describe({ i })` is the text below the video, stands in the step "Upload".

## The studio (`app/studio.html`)

A window nobody sees. `Studio.can.<what> = async (x, kit) => result` in `app/js/draw/*.js`, with `kit.picture(url)` → ImageBitmap, `kit.sound(url)` → AudioBuffer (48 kHz), `kit.paper(w, h)` → canvas, `kit.jpeg(canvas)` → bytes, `kit.film({ w, h, fps, dur, draw(g, t), sound, rate, signal, say, write })` writes an MP4. All typefaces of `css/fonts.css` are loaded. In it stand only `secs.js`, `studio.js` and the files of `draw/`; a drawing function that the page needs as well (a live preview) goes into `draw/` and is also loaded in `index.html`.

## The page

`engine(part, what, …)` asks, `please(…)` asks and shows an error. `workOf(i)`, `jobsOf(i, step, about)`, `jobFor(i, kind, about)`, `isWorking(j)`, `isStuck(j)`, `S.live[job.id]`, `canEngine()` (own entries, on the Mac), `writes()` (somebody is connected who writes), `writerPlace()` (who, for the connect sheet). Building blocks: `Pen`, `JobLine`, `JobLines`, `Rate`, `Versions`, `Approve`, `Chat`, `Quotas` (in the card it belongs to, `Chat` brings its own), `Medal` and `LinkRow` for connections. A step registers itself: `DESKS.stimme = { Panel, Stage, Pick, Aside, wide }`. Tasks, approval and the way on stand above it by themselves (`ToolHead`). Beside it stands the conversation or what comes next, with `wide` that goes below. Without the engine (iPhone, example entries, nothing connected) every step works as it did before.

The column of the conversation is Claude's own room and the one place with other colours: `#agent` sets warm greys, Claude's orange and the serif `--says` under the names the app uses, so building blocks in it follow by themselves.

The conversation beside the pages (`Agent`) sends model and effort with every question; `main/engine/agent.js` checks both. Fable is offered only when `abo.fable` says that the subscription has it, never with the key. Which Claude there are stands only in `MODELS` in `main/engine/claude.js`, the page gets the list with `S.engine.models`.

The conversation: `Aside: ({ i }) => html\`<${Chat} i=${i} step="stimme" about=${…} onAbout=${…} Offer=${VoiceOffer} hints=${['ruhiger']} />\``. What one could be talking about right now is kept in `here()`, so that it survives a redraw.

## The conversation (`main/engine/agent.js`, `app/js/agent.js`)

A column beside every page, only on the Mac. One file per chat in `Gespraeche/`, projects in `projekte.json`. What it knows is put together in `now()`, field by field: nothing gets in that is not named there, and foreign text sits in `<foreign>`. It never changes anything by itself: `check()` turns an answer into proposals, and only a click on `Übernehmen` calls `take`. To let it propose something new, add it to the schema, to `check()`, `take`, `undo` and to `Proposal` on the page. Never add deleting, publishing or buying. The column takes width from the page, so `shift()` moves the page's `@media` limits along; `100vw` has to be `var(--page-w, 100vw)`.

## Tests

`test/engine-<part>.test.js` (node, no window, with `const { setup, item, until, wait } = require('./mac.js')`) and `test/<part>.e2e.js` (real app, `test/help.js`). Answers of the stand-ins for Claude and Google: `test/fake/answers/<part>.js`, by `what`. `t.f.asked` holds every request to Claude or Google for a text (`by: 'google'`, `by: 'abo'`), `t.f.spoken` every one to ElevenLabs and Google (`kind: 'google'`).

    npm test
    NODE_PATH=<global node_modules with playwright> xvfb-run -a node test/<part>.e2e.js node_modules/electron/dist/electron <folder for pictures>
