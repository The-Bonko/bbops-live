// bbops live studio — the inspector of a wire.
//
// Click a wire and this shows what really runs through it, as numbers: the
// page draws the wire into a coarse grid of floats and sends it back a few
// times a second (see "inspected" in runtime/src/studio.js). What you see
// depends on the type of the wire:
//
//   value   the number, and a line of its last ten seconds
//   mono    the picture in grey (a distance as bands, with the inside blue),
//           the number under the mouse, lowest, highest and mean
//   vector  the picture as a colour wheel (angle is the hue, length the
//           brightness), x, y and length under the mouse
//   color   the picture on a chequerboard, R, G, B and A under the mouse
//   points  a table, one row per point (points.js)
//   mesh    what it holds: triangles (and the room for them), faces, objects, the size of its box, its groups with how
//           many faces each (a click tints one in the picture) and which rows it carries; live or cooked
//
// context.js makes the cards: one for the selection, and one for every output that is pinned.
//
// The numbers are one or two frames behind the picture; paused they are exact.

import { createTable } from './points.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const PIN = '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 7 4 4H6l4-4zM12 14v7"/></svg>';
const NOT_REACHED = 1e8; // a distance that was never reached is 1e9

// A number as it reads best: four digits, no trailing zeros.
export function fmt(v) {
  if (v == null || Number.isNaN(v)) return '–';
  if (Math.abs(v) >= NOT_REACHED) return v > 0 ? 'not reached' : '−∞';
  if (v === 0) return '0';
  const a = Math.abs(v);
  const s = a >= 10000 || a < 0.001 ? v.toExponential(2) : String(+v.toPrecision(4));
  return s.replace('-', '−');
}

const hsv = (h, s, v) => {
  const f = (n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)];
};

// The picture of a field, into an ImageData the size of the field.
// scale: [black, white] for a mono, when it has to be drawn on the same scale as another one.
export function paint(m, scale = null) {
  const { w, h, data: d } = m.picture;
  const img = new ImageData(w, h), px = img.data;
  const put = (i, r, g, b) => { px[i * 4] = Math.round(255 * Math.min(1, Math.max(0, r))); px[i * 4 + 1] = Math.round(255 * Math.min(1, Math.max(0, g))); px[i * 4 + 2] = Math.round(255 * Math.min(1, Math.max(0, b))); px[i * 4 + 3] = 255; };
  const [lo, hi] = scale || [m.lo[0], m.hi[0]];
  const direct = !scale && lo >= 0 && hi <= 1, span = (hi - lo) || 1;
  const step = (hi - lo) > 0 ? Math.pow(10, Math.floor(Math.log10((hi - lo) / 6))) : 1; // a band of 1, 2, 5 … units
  const longest = Math.max(m.length?.[1] || 0, 1e-9);
  for (let i = 0; i < w * h; i++) {
    const x = d[i * 4], y = d[i * 4 + 1], z = d[i * 4 + 2], a = d[i * 4 + 3];
    if (m.type === 'mono') {
      if (Math.abs(x) >= NOT_REACHED || !Number.isFinite(x)) { put(i, 0.35, 0.05, 0.08); continue; }
      if (m.label === 'distance') {
        const band = ((x / step) % 1 + 1) % 1, k = 0.18 + 0.5 * band;
        if (x < 0) put(i, k * 0.45, k * 0.75, k * 1.15); else put(i, k * 1.1, k * 0.9, k * 0.7);
        if (Math.abs(x) < step * 0.08) put(i, 1, 1, 1);
      } else { const t = direct ? x : (x - lo) / span; put(i, t, t, t); }
    } else if (m.type === 'vector') {
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) >= NOT_REACHED) { put(i, 0.35, 0.05, 0.08); continue; }
      const len = Math.hypot(x, y), [r, g, b] = hsv(((Math.atan2(y, x) / (2 * Math.PI)) + 1) % 1, 1, Math.min(1, len / longest));
      put(i, r, g, b);
    } else {
      const check = (((i % w) >> 2) + (Math.floor(i / w) >> 2)) & 1 ? 0.27 : 0.16; // premultiplied: colour plus what shows through
      put(i, x + check * (1 - a), y + check * (1 - a), z + check * (1 - a));
    }
  }
  return img;
}

// One card. go(subject): its name was clicked; onPin, onClose: the buttons, left out when there is none.
export function createInspector(root, { onClose, onPin, go, pinned = false, spots = null, stopRow = null, tint = null, renumber = null }) {
  const head = el('div', { className: 'ihead' });
  const buttons = [
    ...(onPin ? [el('button', { type: 'button', className: 'icon pinbtn', title: 'Pin: keep this output in the panel while you select something else', ariaLabel: 'Pin this output', innerHTML: PIN, onclick: () => onPin(info) })] : []),
    ...(onClose ? [el('button', { type: 'button', className: 'icon', title: pinned ? 'Take this one out of the panel' : 'Stop inspecting (Esc)', ariaLabel: pinned ? 'Unpin' : 'Stop inspecting', textContent: '×', onclick: () => onClose() })] : [])];
  const route = el('button', { type: 'button', className: 'iroute', title: 'Go to the node it comes from', onclick: () => go(info) });
  const view = el('canvas', { className: 'ipic' });
  const line = el('canvas', { className: 'iline', width: 236, height: 46 });
  const big = el('div', { className: 'ibig' });
  const read = el('p', { className: 'iread' });
  const stats = el('table', { className: 'istats' });
  const note = el('p', { className: 'inote' });
  const table = createTable({ spots, tint });
  const stopBox = el('div', { className: 'istops' }); // (stop here: stops.js)
  root.replaceChildren(head, route, big, view, line, read, stats, table.root, note, stopBox);

  let info = null, shown = '', last = null, hist = [], over = null;

  // The type at the top. A pinned output can get another type while it stands here (a Switch), so the page has the last word.
  let named = '';
  function name(type, label) {
    const now = (type || 'wire') + (label ? ` (${label})` : '');
    if (now === named) return;
    named = now; head.replaceChildren(el('i', { className: `t-${type || 'any'}` }), el('b', { textContent: now }), ...buttons);
  }
  function show(i, canRead = true) {
    const key = JSON.stringify([i, canRead]);
    // (the row of "stop here" is asked again each time: what it can stop on depends on the graph, not only on the wire)
    const row = stopRow?.(i); stopBox.replaceChildren(...(row ? [row] : []));
    if (key === shown) return; // the same once more keeps its line
    shown = key; info = i; last = null; hist = []; over = null; named = '';
    root.hidden = false;
    name(i.type, i.label);
    route.textContent = `${i.fromTitle} · ${i.from[1]}` + (i.to ? `  →  ${i.toTitle} · ${i.to[1]}` : '');
    big.textContent = ''; read.textContent = canRead ? 'Waiting for the numbers…' : i.flat ? `${i.type[0].toUpperCase()}${i.type.slice(1)} cannot be shown as numbers yet.` : 'Nothing runs through this one.';
    stats.replaceChildren(); note.textContent = '';
    view.hidden = true; line.hidden = true; big.hidden = true; read.hidden = false; table.reset(i);
  }
  function hide() { if ((info?.type === 'mesh' || info?.type === 'points') && tint?.now()) tint.set(null); table.reset(null); info = null; shown = ''; last = null; root.hidden = true; }

  function update(m) {
    if (!info) return;
    last = m;
    if (m.missing || m.error) {
      table.hide(); read.hidden = false; view.hidden = line.hidden = big.hidden = true; stats.replaceChildren();
      read.textContent = m.error ? m.error : 'This cannot be read: the node it comes from is not there, or not built (it may be on a branch that fails).';
      note.textContent = '';
      return;
    }
    name(m.type, m.label);
    const conv = info.converts ? `Into ${info.toTitle} it becomes ${info.converts.to}: ${info.converts.how}. ` : '';
    note.textContent = conv + (pinned ? '' : m.paused ? 'Paused: exact.' : 'One or two frames behind; pause for exact numbers.') +
      (m.bad ? ` ${m.bad} of ${m.total} places have no number (not reached, or NaN); they are left out below.` : '');
    if (m.type !== 'points') { table.hide(); read.hidden = false; }
    if (m.type === 'mesh') mesh(m); else if (m.type === 'points') points(m); else if (m.type === 'value') value(m); else field(m);
  }

  // A mesh: counted on the page from one read of its triangles (runtime core/meshlook.js).
  function mesh(m) {
    view.hidden = line.hidden = true; big.hidden = false; read.hidden = false;
    const x = m.mesh, n = (v) => v.toLocaleString('en-US'), size = (v) => fmt(+v.toFixed(2));
    big.textContent = `${n(x.real)} triangles`;
    const cooking = x.cooks?.find((c) => c.cooking), times = x.cooks?.filter((c) => c.ms > 0).map((c) => c.ms);
    read.textContent = x.cooks?.length ? (cooking ? 'Cooked: cooking now…' : `Cooked${times?.length ? `: ${times.map((v) => fmt(v)).join(' + ')} ms` : ''}, still until its numbers change`) : 'Live: made on the video card every frame';
    const rows = [
      ['triangles', `${n(x.real)} of ${n(x.slots)} places`],
      ['faces', n(x.faces)],
      ['objects', x.copies > 1 ? `${n(x.objects)}, ${n(x.copies)} copies` : n(x.objects)],
      ['size', x.box ? x.box.size.map(size).join(' × ') + ' % of the height' : '–'],
      ['uv', x.rows.uv ? (x.rows.uv === x.real ? 'yes' : `on ${n(x.rows.uv)}`) : 'no'],
      ['normals', x.rows.smooth ? (x.rows.smooth === x.real ? 'smooth' : `smooth on ${n(x.rows.smooth)}`) : 'flat'],
      ['edges', `${n(x.rows.outer)} with an outer edge${x.rows.hard ? `, ${n(x.rows.hard)} with a hard one` : ''}`],
      ['corner colours', x.rows.corners ? `on ${n(x.rows.corners)}` : 'no'],
    ];
    stats.replaceChildren(...rows.map(([k, v]) => el('tr', {}, el('th', { textContent: k }), el('td', { textContent: v, colSpan: 3 }))));
    const groups = (x.groups || []).filter((g) => g.tris);
    if (groups.length) {
      stats.append(el('tr', {}, el('th', { textContent: 'groups', colSpan: 4 })));
      for (const g of groups) {
        const b = el('button', { type: 'button', className: 'igroup' + (tint?.now() === g.name ? ' on' : ''), textContent: g.name, title: tint ? 'Tint this group orange in the picture (click again: no tint)' : '', onclick: () => { if (!tint) return; tint.set(tint.now() === g.name ? null : g.name); mesh(last); } });
        b.dataset.group = g.name;
        stats.append(el('tr', {}, el('th', {}, b), el('td', { textContent: `${n(g.faces)} faces, ${n(g.tris)} triangles`, colSpan: 3 })));
      }
    }
    note.textContent = (x.groups || []).some((g) => !g.tris) ? `Made in the graph but not here: ${x.groups.filter((g) => !g.tris).map((g) => g.name).join(', ')}.` : '';
    // a Poly Extrude of before numbers its faces "times four": some walls share a number, so fewer faces are counted
    if (x.old?.length) {
      note.append(' Old face numbering on ' + x.old.join(', ') + ': some walls share a number, so the faces are fewer than there are. ');
      if (renumber) note.append(el('button', { type: 'button', className: 'igroup', textContent: 'Number anew', title: 'Give every face a number of its own ("numbers: kept"). Mesh Group "index" and Mesh to Points then count every wall; the picture stays', onclick: () => x.old.forEach(renumber) }));
    }
  }
  function points(m) {
    view.hidden = line.hidden = big.hidden = true; stats.replaceChildren(); read.hidden = true; note.textContent = '';
    table.update(m);
  }
  function value(m) {
    view.hidden = true; line.hidden = false; big.hidden = false;
    if (hist.length && m.frame < hist[hist.length - 1].f) hist = []; // the clock went back
    if (!hist.length || m.frame !== hist[hist.length - 1].f) hist.push({ f: m.frame, v: m.value });
    hist = hist.filter((p) => p.f > m.frame - 600); // ten seconds
    big.textContent = fmt(m.value);
    const vs = hist.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs);
    const ctx = line.getContext('2d'), W = line.width, H = line.height;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(0, H - 0.5); ctx.lineTo(W, H - 0.5); ctx.stroke();
    ctx.strokeStyle = '#8fe08a'; ctx.lineWidth = 1.5; ctx.beginPath();
    const f0 = m.frame - 600, span = hi - lo || 1;
    hist.forEach((p, k) => { const x = ((p.f - f0) / 600) * W, y = hi === lo ? H / 2 : H - 4 - ((p.v - lo) / span) * (H - 8); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
    read.textContent = hist.length > 1 ? `last ${(Math.min(600, m.frame - hist[0].f) / 60).toFixed(1)} s: ${fmt(lo)} … ${fmt(hi)}` : 'one number for the whole canvas';
    stats.replaceChildren();
  }

  function field(m) {
    big.hidden = true; line.hidden = true; view.hidden = false;
    const { w, h } = m.picture;
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    view.getContext('2d').putImageData(paint(m), 0, 0);
    const names = m.type === 'mono' ? ['value'] : m.type === 'vector' ? ['x', 'y'] : ['R', 'G', 'B', 'A'];
    const rows = [['', 'lowest', 'highest', 'mean']];
    names.forEach((n, k) => rows.push([n, fmt(m.lo[k]), fmt(m.hi[k]), fmt(m.mean[k])]));
    if (m.type === 'vector' && m.length) rows.push(['length', fmt(m.length[0]), fmt(m.length[1]), '']);
    stats.replaceChildren(...rows.map((r, k) => el('tr', {}, ...r.map((c, j) => el(k ? (j ? 'td' : 'th') : 'th', { textContent: c })))));
    if (m.type === 'mono' && !(m.lo[0] >= 0 && m.hi[0] <= 1) && m.label !== 'distance') note.textContent += ' Shown from the lowest (black) to the highest (white).';
    if (m.type === 'color') note.textContent += ' R, G and B are already times A; where A is 0 the colour adds light.';
    if (m.label === 'depth') note.textContent += ' A depth counts from the camera; where nothing is (dark red) it is 1e9, written as "not reached".';
    if (m.label === 'distance') note.textContent += ' Bands are equal distances: blue inside, orange outside, white on the edge.';
    readout();
  }

  // The number under the mouse, from the picture that was sent.
  function readout() {
    if (!last?.picture) return;
    if (!over) { read.textContent = 'Move over the picture to read a place.'; return; }
    const { w, h, data } = last.picture, x = Math.min(w - 1, Math.max(0, Math.floor(over[0] * w))), y = Math.min(h - 1, Math.max(0, Math.floor(over[1] * h)));
    const i = (y * w + x) * 4, [a, b, c, d] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    const at = `(${over[0].toFixed(2)}, ${over[1].toFixed(2)})`;
    if (last.type === 'mono') read.textContent = `${at}  ${fmt(a)}`;
    else if (last.type === 'vector') read.textContent = `${at}  x ${fmt(a)}  y ${fmt(b)}  length ${fmt(Math.hypot(a, b))}`;
    else read.textContent = `${at}  R ${fmt(a)}  G ${fmt(b)}  B ${fmt(c)}  A ${fmt(d)}`;
  }
  view.addEventListener('pointermove', (e) => { const r = view.getBoundingClientRect(); over = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; readout(); });
  view.addEventListener('pointerleave', () => { over = null; readout(); });

  return { show, hide, update, get open() { return !!info; } };
}
