// The first minutes on the iPhone: put the app on the home screen, then scan the code from the Mac.
S.phone = true;
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const loadScanner = () => window.jsQR ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/jsqr.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
function readFrame(src, w, h) { const f = Math.min(1, 900 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * f); c.height = Math.round(h * f); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, c.width, c.height); return jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data || null; }

function Scanner({ onCode, onFail }) {
  const video = useRef();
  useEffect(() => {
    let stream, stop = false, t;
    (async () => {
      try {
        await loadScanner(); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
        const v = video.current; if (stop || !v) { stream.getTracks().forEach(x => x.stop()); return; } v.srcObject = stream; await v.play();
        const look = () => { if (stop) return; const c = v.videoWidth && readFrame(v, v.videoWidth, v.videoHeight); if (c && Abgleich.readCode(c)) { onCode(c); return; } t = setTimeout(look, 160); }; look();
      } catch (e) { if (!stop) onFail(e); }
    })();
    return () => { stop = true; clearTimeout(t); stream?.getTracks().forEach(x => x.stop()); };
  }, []);
  return html`<div class="scan"><video ref=${video} playsinline muted aria-label="Kamera" /><i /></div>`;
}

function PhoneStart() {
  const [anyway, setAnyway] = useState(installed()), [scan, setScan] = useState(false), [other, setOther] = useState(false), [asking, setAsking] = useState(false), [wrong, setWrong] = useState(''), file = useRef();
  const use = code => { setScan(false); setAsking(true); setWrong(''); zentrale.pair(code).then(() => own.start()).then(() => { S.tab = 'alle'; setHash(); draw(); }, e => setWrong(e.message)).finally(() => setAsking(false)); };
  const photo = async f => { if (!f) return; try { await loadScanner(); const b = await createImageBitmap(f), c = readFrame(b, b.width, b.height); if (c) use(c); else setWrong('Auf dem Foto ist kein Code zu erkennen. Geh etwas näher heran.'); } catch { setWrong('Das Foto ließ sich nicht lesen.'); } };
  const top = html`<${Zeichen} size=${168} big hold cls="gate-logo" />`;
  if (!anyway) return html`<main class="gate">${top}<h1>Leg die Zentrale auf deinen Home-Bildschirm.</h1>
    <ol><li>Tippe in Safari auf „Teilen“, das Quadrat mit dem Pfeil. Siehst du es nicht, steckt es hinter den drei Punkten.</li><li>Wähle „Zum Home-Bildschirm“ und dann „Hinzufügen“.</li><li>Öffne die Zentrale von dort. Koppeln kommt danach.</li></ol>
    <button class="quiet" onClick=${() => setAnyway(true)}>Im Browser weitermachen</button></main>`;
  return html`<main class="gate">${top}<h1>${asking ? 'Deine Einträge kommen.' : 'Mit deinem Mac koppeln.'}</h1>
    ${asking ? html`<p role="status">Das dauert nur einen Moment.</p>` : html`
      ${wrong && html`<p class="wrong" role="alert">${wrong}</p>`}
      ${scan ? html`<${Scanner} onCode=${use} onFail=${e => { setScan(false); setOther(true); setWrong(e.name === 'NotAllowedError' ? 'Die Kamera ist für die Zentrale gesperrt. Nimm stattdessen ein Foto auf oder setze den Code ein.' : 'Die Kamera lässt sich hier nicht öffnen. Nimm stattdessen ein Foto auf oder setze den Code ein.'); }} /><p>Halte die Kamera auf den Code am Mac.</p><button class="pill ghost" onClick=${() => setScan(false)}>Abbrechen</button>`
      : html`<p>Öffne am Mac in der Zentrale das Menü „iPhone …“. Dort steht unter „Koppeln“ ein Code.</p><button class="pill" onClick=${() => { setWrong(''); setScan(true); }}>Code scannen</button>
        ${other ? html`<button class="pill ghost" onClick=${() => file.current.click()}>Foto vom Code aufnehmen</button><form onSubmit=${e => { e.preventDefault(); use(new FormData(e.currentTarget).get('code')); }}><label class="sr" for="code">Code</label><input id="code" name="code" autocomplete="off" autocapitalize="off" spellcheck=${false} placeholder="Code einsetzen" /><button class="pill">Koppeln</button></form>` : html`<button class="quiet" onClick=${() => setOther(true)}>Geht nicht? Anderer Weg</button>`}
        <input ref=${file} type="file" accept="image/*" capture="environment" class="sr" tabindex="-1" aria-hidden="true" onChange=${e => { photo(e.currentTarget.files[0]); e.currentTarget.value = ''; }} />`}`}</main>`;
}
