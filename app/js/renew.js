// The button in the guide that looks for a newer version of the app and, once one has been fetched, starts it.

// state: 'idle' | 'look' | 'same' | 'go'. ready: a version waits for the next start, known here even after the bar about it was closed
const renewal = { state: 'idle', ready: false, timer: 0, set(state) { clearTimeout(this.timer); this.state = state; draw(); } };

// The symbol turns until the returned function is called, then it runs out softly and comes to rest upright. Not a jump, even when the answer is there at once
function turning(el) {
  if (!el || calm.matches) return () => new Promise(r => setTimeout(r, 700));
  const T = 900, run = el.animate({ rotate: ['0deg', '360deg'] }, { duration: T, iterations: Infinity });
  return async () => {
    const at = (run.currentTime || 0) % T / T * 360, to = at > 160 ? 720 : 360, ms = (to - at) / 360 * T * 1.5; run.cancel(); // the curve begins as fast as the turning was
    await Promise.race([el.animate({ rotate: [at + 'deg', to + 'deg'] }, { duration: ms, easing: 'cubic-bezier(.24, .36, .4, 1)' }).finished.catch(() => {}), new Promise(r => setTimeout(r, ms + 300))]);
  };
}

async function lookForNew(el) {
  if (renewal.state === 'look' || renewal.state === 'go') return;
  if (renewal.ready) { renewal.set('go'); own.flush(); zentrale.restart(); return; }
  renewal.set('look'); const rest = turning(el); let a, bad; try { a = await zentrale.update(); } catch (e) { bad = e; } await rest();
  if (a?.state === 'new') renewal.ready = true;
  if (a?.state === 'same' && !renewal.ready) { renewal.set('same'); renewal.timer = setTimeout(() => renewal.set('idle'), 4000); toast(`Du hast die neueste Fassung (${a.version})`); return; }
  renewal.set('idle'); if (renewal.ready) return; // the bar at the bottom says so already
  if (bad) say(bad); else toast('Das Update braucht eine neue Installation. Lade die App neu herunter, deine Einträge bleiben.');
}

function Renew() {
  if (S.waits) renewal.ready = true;
  const s = renewal.state === 'look' ? 'look' : renewal.ready ? 'new' : renewal.state;
  const [t, name] = { idle: ['Update', 'Nach Updates suchen'], look: ['Sucht …', 'Sucht nach Updates …'], same: ['Aktuell', 'Aktuell, noch einmal nach Updates suchen'], new: ['Neu starten', 'Neue Fassung bereit, neu starten'] }[s];
  return html`<button class="g g-renew" data-is=${s} aria-label=${name} aria-busy=${s === 'look' ? 'true' : null} onClick=${e => lookForNew(e.currentTarget.querySelector('.ic'))}><${Icon} n="nav-update" s=${24} /><span>${t}</span></button>`;
}
