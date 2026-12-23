// Step "Stimme".

function VoiceStep({ i }) { return wordsIn(Secs.scriptOf(i)) ? null : html`<p class="hint">Der Teleprompter zeigt dein Skript, sobald etwas darin steht.</p>`; }
function Prompter({ i }) {
  const box = useRef(), clockEl = useRef(), [run, setRun] = useState(false), [wpm, setWpm] = useState(i.wpm || WPM), text = Secs.scriptOf(i), words = wordsIn(text), total = words / wpm * 60;
  const show = () => { const e = box.current, max = e.scrollHeight - e.clientHeight; if (clockEl.current) clockEl.current.textContent = clock(max ? e.scrollTop / max * total : 0); };
  useEffect(() => {
    if (!run) return; const e = box.current; let raf, last = performance.now(), pos = e.scrollTop;
    const f = now => { const max = e.scrollHeight - e.clientHeight; if (Math.abs(e.scrollTop - pos) > 3) pos = e.scrollTop; pos += (now - last) / 1000 * max / total; last = now; e.scrollTop = pos; if (pos >= max) return setRun(false); raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [run, total]);
  useEffect(() => { const k = e => { if (e.code === 'Space' && !e.target.closest('input,textarea,button,select')) { e.preventDefault(); setRun(r => !r); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  if (!words) return html`<${Stage} i=${i} work />`;
  return html`<${Stage} i=${i} work cls="prompting"><div class="prompt" ref=${box} onScroll=${show} tabindex="0" role="region" aria-label="Teleprompter">${text.split('\n').filter(l => l.trim()).map(l => html`<p>${l}</p>`)}</div>
    <div class="prompt-ctl"><button class="round light" aria-label=${run ? 'Anhalten' : 'Abspielen'} onClick=${() => { const e = box.current; if (!run && e.scrollTop >= e.scrollHeight - e.clientHeight - 2) e.scrollTop = 0; setRun(!run); }}><${Icon} n=${run ? 'pause-fill' : 'play-fill'} s=${20} /></button>
      <p><span ref=${clockEl}>0:00</span> / ${clock(total)}</p>
      <label for="wpm">Tempo</label><input id="wpm" type="range" min="100" max="200" step="5" value=${wpm} onInput=${e => { const v = +e.currentTarget.value; setWpm(v); i.wpm = v; save(i, true); }} /><output for="wpm">${wpm} Wörter pro Minute</output></div></${Stage}>`;
}

// Choosing the voice of a channel. Stands on the Engine page (teach.js) and in the step, as long as there is none
const VoicePick = ({ c }) => null;

DESKS.stimme = { Panel: VoiceStep, Stage: Prompter };
