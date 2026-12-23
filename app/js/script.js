// Step "Skript".

// The script with a timecode beside every paragraph
function ScriptStep({ i }) {
  const text = i.secs?.length ? Secs.scriptOf(i) : i.script || ''; let words = 0;
  const lines = text.split('\n').map(l => { const at0 = words / WPM * 60; words += wordsIn(l); return { l, at: at0 }; }), total = speak(text), target = i.target || 480;
  return html`<div class="script-head"><p><b>${clock(total)}</b> von <label class="sr" for="target">Ziellänge</label><input id="target" value=${clock(target)} onChange=${e => { const m = /^(\d+)(?::(\d\d?))?$/.exec(e.currentTarget.value.trim()); if (m) { i.target = +m[1] * 60 + +(m[2] || 0); save(i); } draw(); }} /></p>
      <span class="reach" aria-hidden="true"><b style=${`width:${Math.min(1, total / target) * 100}%`} /></span></div>
    <div class="script"><div class="mirror" aria-hidden="true">${lines.map(x => html`<div data-t=${x.l.trim() ? clock(x.at) : ''}>${x.l || '\u200b'}</div>`)}</div>
      <label class="sr" for="script">Skript</label><textarea id="script" spellcheck=${false} placeholder="Der erste Satz entscheidet, ob jemand bleibt." value=${text} onInput=${e => { delete i.secs; set(i, 'script')(e.currentTarget.value); }} /></div>`;
}

DESKS.skript = { Panel: ScriptStep, Aside: ({ i }) => html`<${Chat} i=${i} step="skript" />` };
