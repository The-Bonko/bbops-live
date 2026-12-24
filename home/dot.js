// The home on a phone: one lime dot instead of the bar. A tap orders the world the next way (or closes an open example);
// holding it opens a small ring of instruments, which you can reach by sliding the finger there and letting go, or by tapping.
// A first visit gets one quiet line, which never comes back once the dot has been used. The bar's own buttons do the work,
// so everything they do (and their state) stays in one place.
(() => {
  const phone = matchMedia('(max-width:600px)');
  const stage = document.getElementById('stage'), bar = document.getElementById('bar');
  if (!stage || !bar) return;
  const HOLD = 380, R = 98, KEY = 'bbops.home.dot';
  const seen = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const remember = (k) => { if (seen[k]) return; seen[k] = 1; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch {} };
  const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };

  const dot = document.createElement('button');
  dot.className = 'ui'; dot.id = 'dot'; dot.setAttribute('aria-label', 'Order it another way · hold for the instruments');
  dot.innerHTML = '<svg class="halo" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17" pathLength="1"/></svg><i class="core"></i><i class="wave"></i>';
  const ring = document.createElement('div');
  ring.className = 'ui'; ring.id = 'ring'; ring.setAttribute('role', 'menu');
  const scrim = document.createElement('div'); scrim.className = 'ui'; scrim.id = 'scrim';
  const word = document.createElement('div'); word.className = 'ui'; word.id = 'ringword';
  const hint = document.createElement('div'); hint.className = 'ui'; hint.id = 'dothint';
  stage.append(scrim, ring, word, dot, hint);

  // the instruments, as chips that mirror the bar's buttons
  const src = ['rain', 'paint', 'sound', 'search'].map((t) => bar.querySelector(`[data-t=${t}]`)).concat(document.getElementById('qm')).filter(Boolean);
  const n = src.length, a0 = -160, a1 = -20;   // an arc over the dot, from left to right
  const chips = src.map((b, i) => {
    const c = document.createElement('button'); c.className = 'chip'; c.setAttribute('role', 'menuitem'); c.setAttribute('aria-label', b.getAttribute('aria-label'));
    const a = (a0 + (a1 - a0) * (i / (n - 1))) * Math.PI / 180;
    c.style.setProperty('--x', `${(Math.cos(a) * R).toFixed(1)}px`); c.style.setProperty('--y', `${(Math.sin(a) * R).toFixed(1)}px`);
    c.style.setProperty('--d', `${Math.abs(i - (n - 1) / 2) * 34}ms`);   // the middle ones first, then outwards
    c.style.setProperty('--dc', `${((n - 1) / 2 - Math.abs(i - (n - 1) / 2)) * 22}ms`);   // and back in from the ends
    const svg = b.querySelector('svg').cloneNode(true); svg.querySelectorAll('path,circle,rect,line').forEach((p) => { if (!p.hasAttribute('fill')) p.setAttribute('pathLength', '1'); });
    c.append(svg); c.src = b; ring.append(c);
    const sync = () => { c.classList.toggle('on', b.getAttribute('aria-pressed') === 'true'); c.style.setProperty('--brush', getComputedStyle(b).getPropertyValue('--brush') || '#DDFF75'); c.classList.toggle('darkbrush', b.classList.contains('darkbrush')); };
    new MutationObserver(sync).observe(b, { attributes: true }); sync();
    return c;
  });

  // tap: the next way of ordering
  const ORDER = ['swarm', 'free', 'families', 'pattern'];
  let pats = 0;   // the pattern lens has three shapes: spiral, rings, wall
  function next() {
    if (stage.classList.contains('isopen')) { document.getElementById('close')?.click(); return; }
    const now = stage.dataset.lens;
    if (now === 'pattern' && pats < 2) { pats++; bar.querySelector('[data-l=pattern]').click(); return; }
    const nx = ORDER[(ORDER.indexOf(now) + 1) % ORDER.length]; if (nx === 'pattern') pats = 0;
    bar.querySelector(`[data-l=${nx}]`)?.click();
  }

  let isOpen = false, press = null, over = null;
  function openRing() { isOpen = true; stage.classList.add('ringon'); dot.setAttribute('aria-expanded', 'true'); buzz(10); remember('hold'); quietHint(); }
  function closeRing() { isOpen = false; stage.classList.remove('ringon'); dot.setAttribute('aria-expanded', 'false'); setOver(null); }
  function setOver(c) { if (c === over) return; over?.classList.remove('over'); over = c; if (c) { c.classList.add('over'); word.textContent = c.getAttribute('aria-label'); word.classList.add('on'); buzz(4); } else word.classList.remove('on'); }
  function choose(c) { closeRing(); c.src.click(); }
  const chipAt = (x, y) => { let best = null, d = 34; for (const c of chips) { const r = c.getBoundingClientRect(), dd = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y); if (dd < d) { d = dd; best = c; } } return best; };

  dot.addEventListener('pointerdown', (e) => {
    e.preventDefault(); try { dot.setPointerCapture(e.pointerId); } catch {}
    dot.classList.remove('pop'); dot.classList.add('down');
    if (isOpen) { press = { id: e.pointerId, wasOpen: true }; return; }
    press = { id: e.pointerId, t: performance.now(), held: false };
    dot.classList.add('holding');
    press.timer = setTimeout(() => { if (!press) return; press.held = true; dot.classList.remove('holding'); openRing(); }, HOLD);
  });
  dot.addEventListener('pointermove', (e) => { if (press && isOpen && !press.wasOpen) setOver(chipAt(e.clientX, e.clientY)); });
  const up = (e, cancel) => {
    if (!press || e.pointerId !== press.id) return;
    clearTimeout(press.timer); dot.classList.remove('down', 'holding');
    const p = press; press = null;
    if (cancel) return;
    if (p.wasOpen) { closeRing(); return; }
    if (p.held) { if (over) choose(over); else setOver(null); return; }   // slid to an instrument and let go, or left the ring open to tap
    void dot.offsetWidth; dot.classList.add('pop'); next(); remember('tap'); quietHint();
  };
  dot.addEventListener('pointerup', (e) => up(e));
  dot.addEventListener('pointercancel', (e) => up(e, true));
  dot.addEventListener('contextmenu', (e) => e.preventDefault());
  dot.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ContextMenu') { e.preventDefault(); isOpen ? closeRing() : openRing(); } });
  chips.forEach((c) => { c.onclick = () => choose(c); });
  scrim.addEventListener('pointerdown', (e) => { e.preventDefault(); closeRing(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) closeRing(); });

  // the one line of a first visit: what the dot does, then what holding does, then never again
  let hintT = 0;
  function quietHint() {
    clearTimeout(hintT); hint.classList.remove('on');
    if (!phone.matches || isOpen) return;
    const line = !seen.tap ? 'tap to order it another way' : !seen.hold ? 'hold for more' : '';
    if (!line) return;
    hintT = setTimeout(() => { if (isOpen) return; hint.textContent = line; hint.classList.add('on'); dot.classList.add('call'); setTimeout(() => dot.classList.remove('call'), 2400); }, seen.tap ? 2200 : 3200);
  }

  const mode = () => { stage.classList.toggle('dotmode', phone.matches); if (!phone.matches) closeRing(); };
  phone.addEventListener?.('change', mode); mode(); quietHint();
})();
