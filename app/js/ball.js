// The pointer on the Mac is a ball that turns round what lies below it. It hangs a little behind the hand, grows over whatever can be pressed and gives way when it is. And the wheel: every turn sets a new goal, the page runs there and comes to rest softly. The iPhone does not get this file (build/phone.mjs).

const Ball = (() => {
  const HIT = 'a[href], button, input, textarea, select, summary, label, [role="button"], [role="tab"], [role="radio"], [role="option"], [role="checkbox"], [role="menuitem"], [role="switch"], [draggable="true"], [data-press], .pick, .cut span', OWN = '.ag-grip, .pk-box, .agent-pull'; // OWN: there the arrow says in which direction something can be pulled
  const root = document.documentElement, el = document.createElement('div'); el.className = 'ball-hand'; el.popover = 'manual'; el.ariaHidden = 'true'; document.body.append(el);
  let x = 0, y = 0, down = false, raf = 0;
  const put = () => { raf = 0; el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${down ? .86 : 1})`; };
  const show = on => { el.toggleAttribute('data-on', on); };
  const over = t => { const e = t instanceof Element ? t : null, own = !!e?.closest(OWN), hit = own ? null : e?.closest(HIT), live = !!hit && !hit.matches(':disabled, [aria-disabled="true"]'); el.toggleAttribute('data-hit', live); show(!own); };
  const mouse = e => !e.pointerType || e.pointerType === 'mouse', away = () => { show(false); down = false; put(); };
  // What opens later in the top layer would lie over it, so it goes up once more
  const rise = () => { if (!root.classList.contains('balled')) return; el.hidePopover(); el.showPopover(); };
  const on = () => { const yes = !calm.matches; root.classList.toggle('balled', yes); if (yes) rise(); else { show(false); el.hidePopover(); } };
  const P = { passive: true, capture: true };
  addEventListener('pointermove', e => { if (!mouse(e)) return; x = e.clientX; y = e.clientY; over(e.target); raf ||= requestAnimationFrame(put); }, P);
  addEventListener('pointerover', e => { if (mouse(e) && el.hasAttribute('data-on')) over(e.target); }, P); // the page moved below a hand that rests
  addEventListener('pointerdown', e => { if (mouse(e)) { down = true; put(); } }, P); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (mouse(e)) { down = false; put(); } }, P);
  root.addEventListener('pointerleave', away); addEventListener('blur', away); addEventListener('dragstart', away, P);
  addEventListener('input', e => { if (e.target.matches?.('textarea, input:not([type="range"], [type="checkbox"], [type="radio"])')) show(false); }, P); // whoever writes does not want it in the way, as everywhere on the Mac
  document.addEventListener('beforetoggle', e => { if (e.target !== el && e.newState === 'open' && e.target.popover) queueMicrotask(rise); }, true); document.addEventListener('fullscreenchange', rise);
  calm.addEventListener('change', on); on();
  return { el };
})();

const Glide = (() => {
  const SECS = 1.2, ease = t => Math.min(1, 1.001 - 2 ** (-10 * t)); let run = null;
  const room = (e, d) => { const o = getComputedStyle(e).overflowY; if (o !== 'auto' && o !== 'scroll') return false; const max = e.scrollHeight - e.clientHeight, at = run?.box === e ? run.to : e.scrollTop; return max > 1 && (run?.box === e || (d < 0 ? at > 0 : at < max - 1)); };
  const stop = () => { if (run) cancelAnimationFrame(run.raf); run = null; };
  function frame(now) {
    const r = run; if (!r) return; if (!r.box.isConnected || Math.abs(r.box.scrollTop - r.set) > 1) { stop(); return; } // somebody else has moved it, the page or the bar at its side
    const t = Math.min(1, Math.max(0, now - r.t) / 1000 / SECS); r.at = r.from + (r.to - r.from) * ease(t); r.box.scrollTop = r.at; r.set = r.box.scrollTop; if (t < 1) r.raf = requestAnimationFrame(frame); else run = null;
  }
  addEventListener('wheel', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || calm.matches || document.hidden || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const d = e.deltaMode === 1 ? e.deltaY * 100 / 6 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY; let box = e.target instanceof Element ? e.target : null;
    while (box && !(box instanceof HTMLElement && room(box, d))) { if (box.scrollHeight > box.clientHeight + 1 && getComputedStyle(box).overscrollBehaviorY !== 'auto' && /auto|scroll/.test(getComputedStyle(box).overflowY)) return; box = box.parentElement; } if (!box) return;
    e.preventDefault(); if (run?.box !== box) { stop(); run = { box, at: box.scrollTop, to: box.scrollTop, set: box.scrollTop }; }
    const to = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, run.to + d)); if (to === run.to && run.raf) return;
    run.from = run.at; run.to = to; run.t = performance.now(); run.raf ||= requestAnimationFrame(frame);
  }, { passive: false });
  return { stop, moves: box => run?.box === box, up: box => run?.box === box && run.to < run.from };
})();
