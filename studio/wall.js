// bbops live studio — the wall: the same work live in several formats side by side, as Framer shows a design on
// a desktop, a tablet and a phone at once.
//
// Every tile is a page of its own (the page the canvas shows, in a small frame), which hears what the canvas hears:
// the graph when it is built again, every slider while it is dragged, play, pause and a jump in time. Only the format
// is its own: 16:9, 1:1 and 9:16, and every Output that has a format of its own shows itself in that one. So a Layout,
// a Text and whatever is "different on a tall screen" can be seen in all of them while you work. A click on a tile
// takes that format (or that Output) on the canvas, and closes the wall.
//
//   const wall = createWall({ host, over, frame, src, formats, choose, changed })
//     host        the element the tiles lie in (the stage of the canvas, under the nodes)
//     over        the element their names lie in, over the nodes, so they can be clicked (the layer of the handles)
//     frame()     the canvas as a rectangle on the screen: the tiles take its place
//     src()       the address of the page the canvas shows
//     formats()   [{ label, format: '1920x1080', view }]: view, the Output a tile shows (null: what the canvas shows)
//     choose(t)   a click on tile t
//     changed()   the studio draws its button again
//   wall.hear(message)   every message the studio sends the canvas (studio.js say())
//   wall.toggle(), wall.open, wall.tiles (for tests: [{ label, format, frame }])

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// What a tile is told as well. The rest (previews, inspect, masks, takes, trackers) is for the canvas alone.
const FORWARD = new Set(['set', 'pause', 'seek', 'step', 'timeline', 'still']);
const MOST = 4;

export function createWall({ host, over = host, frame, src, formats, choose = () => {}, changed = () => {} }) {
  let open = false, last = null, since = [], tiles = [], loop = 0, sig = '';
  // The pictures lie under the nodes; what can be clicked (the name of a tile, and the tile where no node covers it)
  // lies over them in a layer of the same shape.
  const box = el('div', { className: 'wall' }), rail = el('div', { className: 'wall rail' });
  box.hidden = rail.hidden = true;
  host.append(box); over.append(rail);

  // What a tile needs to start where the canvas is: the last graph, and what changed since.
  function remember(m) {
    if (m.bbopsLive === 'mount') { last = m; since = []; }
    else if (FORWARD.has(m.bbopsLive) && m.bbopsLive !== 'step') { since.push(m); if (since.length > 400) since.splice(0, since.length - 400); }
  }
  const forTile = (t, m) => (m.bbopsLive === 'mount' ? { ...m, format: t.format, graph: m.graph && t.view ? { ...m.graph, view: t.view } : m.graph } : m);
  const post = (t, m) => { if (t.ready) t.frame.contentWindow?.postMessage(forTile(t, m), location.origin === 'null' ? '*' : location.origin); };

  function build() {
    const list = formats().slice(0, MOST);
    const now = JSON.stringify([src(), list]);
    if (now === sig && tiles.length) return;
    sig = now;
    for (const t of tiles) { clearInterval(t.hello); t.frame.src = 'about:blank'; }
    tiles = list.map((f) => {
      const t = { ...f, ready: false };
      t.frame = el('iframe', { title: `The work at ${f.label}`, tabIndex: -1, allow: 'autoplay' });
      t.frame.src = src();
      // Say hello until the page answers, as the studio does to the canvas: the runtime connects on the first one.
      t.hello = setInterval(() => { if (t.ready || !open) { clearInterval(t.hello); return; } t.frame.contentWindow?.postMessage({ bbopsLive: 'hello' }, '*'); }, 300);
      t.tag = el('button', { type: 'button', className: 'wall-tag', textContent: f.label, title: `Take ${f.label} on the canvas`, onclick: () => choose(t) });
      t.el = el('div', { className: 'wall-tile' }, t.frame, el('span', { className: 'wall-tag' }));
      t.ghost = el('div', { className: 'wall-tile' }, el('span', { className: 'wall-gap' }), t.tag);
      return t;
    });
    box.replaceChildren(...tiles.map((t) => t.el)); rail.replaceChildren(...tiles.map((t) => t.ghost));
    place(true);
  }
  // The tiles side by side in the rectangle of the canvas, each in its own shape, as large as they all fit.
  function place(force) {
    const r = frame();
    if (!open || !r || r.width < 40 || r.height < 40) { box.hidden = rail.hidden = true; return; }
    box.hidden = rail.hidden = false;
    for (const [e, o] of [[box, host.getBoundingClientRect()], [rail, over.getBoundingClientRect()]]) Object.assign(e.style, { left: (r.left - o.left) + 'px', top: (r.top - o.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
    const key = `${r.width}x${r.height}x${tiles.length}`;
    if (!force && box.dataset.at === key) return;
    box.dataset.at = key;
    const gap = 14, label = 22, shapes = tiles.map((t) => { const [w, h] = t.format.split('x').map(Number); return w / h; });
    // One row, or two: whichever lets the tiles be largest.
    let best = null;
    for (const rows of [1, 2]) {
      const per = Math.ceil(tiles.length / rows), lines = Array.from({ length: rows }, (_, i) => shapes.slice(i * per, (i + 1) * per)).filter((l) => l.length);
      const hRow = Math.min((r.height - gap * (lines.length + 1)) / lines.length - label, ...lines.map((l) => (r.width - gap * (l.length + 1)) / l.reduce((a, s) => a + s, 0)));
      if (!best || hRow > best.h) best = { h: hRow, per };
    }
    const h = Math.max(20, Math.floor(best.h));
    box.style.setProperty('--per', best.per);
    tiles.forEach((t, i) => { for (const e of [t.el, t.ghost]) Object.assign(e.style, { width: Math.floor(h * shapes[i]) + 'px', height: (h + label) + 'px' }); });
  }
  function tick() { place(); if (open) build(); loop = open ? setTimeout(tick, 400) : 0; }

  const wall = {
    get open() { return open; },
    get tiles() { return tiles.map(({ label, format, view, frame: f }) => ({ label, format, view, frame: f })); },
    hear(m) {
      if (!m?.bbopsLive) return;
      remember(m);
      if (!open) return;
      if (m.bbopsLive === 'mount' || FORWARD.has(m.bbopsLive)) for (const t of tiles) post(t, m);
    },
    toggle(on = !open) {
      if (on === open) return;
      open = on;
      if (open) { sig = ''; build(); tick(); }
      else { clearTimeout(loop); loop = 0; for (const t of tiles) { clearInterval(t.hello); t.frame.src = 'about:blank'; } tiles = []; box.replaceChildren(); rail.replaceChildren(); box.hidden = rail.hidden = true; }
      changed();
    },
  };
  // A tile is ready once its page speaks (as the canvas is: studio.js waits for its "state" too).
  addEventListener('message', (e) => {
    const t = tiles.find((q) => q.frame.contentWindow === e.source);
    if (!t || t.ready || !e.data?.bbopsLive) return;
    t.ready = true;
    if (last) post(t, last);
    for (const m of since) post(t, m);
  });
  addEventListener('resize', () => place(true));
  addEventListener('keydown', (e) => { if (open && e.key === 'Escape') wall.toggle(false); });
  return wall;
}
