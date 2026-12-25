// bbops live studio — compare: a picture held beside the picture now, and the colour under the mouse.
//
// C holds the picture as it is and lays it over the canvas up to a line you drag: left of the line is what was held,
// right of it the picture now. So a change of a slider or a node can be judged on the same place, before and after.
// Shift + C holds the picture again, C or Esc lets it go. E shows the colour under the mouse, of the picture now and,
// while one is held, of that one too: as the screen has it (0 to 1, and as hex), not the numbers of a wire (the Lens
// shows those).
//
//   const compare = createCompare({ host, frame, grab, changed })
//     host      the element the held picture lies in, under the nodes (the stage of the canvas)
//     over      the element the line lies in, over the nodes, so it can be dragged (the layer of the handles)
//     frame()   the canvas as a rectangle on the screen (getBoundingClientRect of its box)
//     grab()    the picture as it is now, as a canvas (OffscreenCanvas), or null
//     changed() the studio draws its buttons again (on, off)
//   compare.toggle(again)  hold the picture now (again: take another while one is held) or let it go
//   compare.pick()         the colour under the mouse, on or off
//   compare.held, compare.picking, compare.at (where the line is, 0 to 1), compare.read(x, y) (for tests)

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const hex = (c) => '#' + c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('');

export function createCompare({ host, over = host, frame, grab, changed = () => {} }) {
  let held = null, at = 0.5, picking = false, loop = 0, now = null, nowAt = 0, mouse = null;
  const view = el('canvas', { className: 'compare' });
  const line = el('div', { className: 'compare-line', title: 'Drag: left of the line is the picture you held (C), right of it the picture now. Shift + C holds it again, C or Esc lets it go' });
  const tagHeld = el('span', { className: 'compare-tag', textContent: 'held' }), tagNow = el('span', { className: 'compare-tag now', textContent: 'now' });
  const readout = el('div', { className: 'pick-readout' });
  const box = el('div', { className: 'compare-box' }, view, tagHeld, tagNow), rail = el('div', { className: 'compare-rail' }, line);
  box.hidden = true; rail.hidden = true; readout.hidden = true;
  host.append(box); over.append(rail); document.body.append(readout);

  function place() {
    const r = frame();
    if (!held || !r || r.width < 8 || r.height < 8) { box.hidden = rail.hidden = true; return; }
    box.hidden = rail.hidden = false;
    for (const [e, o] of [[box, host.getBoundingClientRect()], [rail, over.getBoundingClientRect()]]) Object.assign(e.style, { left: (r.left - o.left) + 'px', top: (r.top - o.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
    const k = devicePixelRatio || 1, w = Math.round(r.width * k), h = Math.round(r.height * k);
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    const c = view.getContext('2d');
    c.clearRect(0, 0, w, h);
    c.save(); c.beginPath(); c.rect(0, 0, Math.round(w * at), h); c.clip();
    c.drawImage(held, 0, 0, held.width, held.height, 0, 0, w, h);
    c.restore();
    line.style.left = (at * 100) + '%';
  }
  function tick() { place(); loop = held ? requestAnimationFrame(tick) : 0; }

  // The picture now, kept for a moment so a mouse that moves does not draw it again for every pixel.
  function fresh() {
    const t = performance.now();
    if (!now || t - nowAt > 150) { now = grab(); nowAt = t; }
    return now;
  }
  const pixel = (c, u, v) => {
    if (!c) return null;
    const x = Math.min(c.width - 1, Math.max(0, Math.floor(u * c.width))), y = Math.min(c.height - 1, Math.max(0, Math.floor(v * c.height)));
    return [...c.getContext('2d', { willReadFrequently: true }).getImageData(x, y, 1, 1).data];
  };
  // The colours at a place of the screen: { now, held } as [r, g, b, a] of 0 to 255, or null outside the canvas.
  function read(x, y) {
    const r = frame();
    if (!r || x < r.left || y < r.top || x > r.right || y > r.bottom) return null;
    const u = (x - r.left) / r.width, v = (y - r.top) / r.height;
    return { now: pixel(fresh(), u, v), held: held ? pixel(held, u, v) : null, u, v };
  }
  function show() {
    if (!picking || !mouse) { readout.hidden = true; return; }
    const got = read(mouse.x, mouse.y);
    if (!got?.now) { readout.hidden = true; return; }
    const row = (name, c) => el('div', { className: 'pick-row' }, el('i', { style: `background:${hex(c)}` }), el('b', { textContent: name }),
      el('span', { textContent: `${c.slice(0, 3).map((v) => (v / 255).toFixed(3)).join('  ')}  ${hex(c)}` }));
    readout.replaceChildren(row('now', got.now), ...(got.held ? [row('held', got.held)] : []));
    readout.hidden = false;
    const x = Math.min(innerWidth - readout.offsetWidth - 8, mouse.x + 18), y = Math.min(innerHeight - readout.offsetHeight - 8, mouse.y + 18);
    Object.assign(readout.style, { left: x + 'px', top: y + 'px' });
  }
  let asked = 0;
  addEventListener('pointermove', (e) => {
    if (dragging) { const r = frame(); at = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); place(); }
    mouse = { x: e.clientX, y: e.clientY };
    if (picking && !asked) asked = setTimeout(() => { asked = 0; show(); }, 60);
  }, true);

  let dragging = false;
  line.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); dragging = true; line.setPointerCapture?.(e.pointerId); });
  const stop = () => { dragging = false; };
  line.addEventListener('pointerup', stop); line.addEventListener('pointercancel', stop);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && held) { toggle(); e.stopPropagation(); } }, true);

  function toggle(again = false) {
    if (held && !again) { held = null; cancelAnimationFrame(loop); loop = 0; box.hidden = rail.hidden = true; }
    else {
      const c = grab();
      if (!c) return false;
      held = c; if (!loop) tick(); else place();
    }
    changed(); show();
    return true;
  }
  function pick() { picking = !picking; if (!picking) readout.hidden = true; else show(); changed(); return picking; }

  return { toggle, pick, read, get held() { return !!held; }, get picking() { return picking; }, get at() { return at; }, set at(v) { at = Math.min(1, Math.max(0, v)); place(); } };
}
