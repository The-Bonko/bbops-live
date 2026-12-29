// bbops live studio — the points on a wire as a table: a row for every point, with its numbers as they are now.
//
// The page sends the first 16,384 points a few times a second, 24 numbers each, as the kernels have them ("table" in
// compile.js, "points" in runtime/src/studio.js). Here they become a table you can sort, a point you can choose in the
// table or in the picture, and a button that keeps the numbers of one moment while the picture plays on.
//
//   createTable({ spots })      the table in a card (inspect.js)
//   createSpots(host, api)      the ring around a chosen point, over the picture; and choosing one there

import { eyeOf } from './view3d.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const sv = (tag, attrs) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
const EACH = 24, SHOWN = 100;
// Where the numbers of a point are in its 24: the six rows of four of Point (core/dialect.js).
const AT = { x: 0, y: 1, z: 2, age: 3, vx: 4, vy: 5, vz: 6, life: 7, r: 8, size: 12, turn: 13, a: 14, b: 15, c: 19, d: 23 };
export const alive = (d, i) => d[i * EACH + AT.size] > 0 && d[i * EACH + AT.life] >= 0;
// The place as the sliders of a node have it: x and y in parts of the canvas, z in parts of its height.
export const placeOf = (m, i) => { const d = m.points.data, at = i * EACH, [w, h] = m.page; return [(d[at] * m.cell / w) * 100, (d[at + 1] * m.cell / h) * 100, (d[at + 2] * m.cell / h) * 100]; };

const COLUMNS = [
  { id: 'x', help: 'place from the left, 0 to 100', of: (m, i) => placeOf(m, i)[0], digits: 1 },
  { id: 'y', help: 'place from the top, 0 to 100', of: (m, i) => placeOf(m, i)[1], digits: 1 },
  { id: 'z', help: 'towards you, in parts of the height of the canvas', of: (m, i) => placeOf(m, i)[2], digits: 1 },
  { id: 'speed', help: 'pixels per second', of: (m, i) => { const d = m.points.data, at = i * EACH; return Math.hypot(d[at + AT.vx], d[at + AT.vy], d[at + AT.vz]); }, digits: 1 },
  { id: 'age', help: 'seconds since it was born', of: (m, i) => m.points.data[i * EACH + AT.age], digits: 2 },
  { id: 'life', help: 'seconds it lives; ∞ is for ever', of: (m, i) => { const v = m.points.data[i * EACH + AT.life]; return v === 0 ? Infinity : v; }, digits: 2 },
  { id: 'size', help: 'in pixels', of: (m, i) => m.points.data[i * EACH + AT.size] * m.cell, digits: 2 },
  { id: 'turn', help: 'in degrees', of: (m, i) => (m.points.data[i * EACH + AT.turn] * 180) / Math.PI, digits: 0 },
  { id: 'colour', help: 'its colour; sorts by how light it is', colour: true, of: (m, i) => { const d = m.points.data, at = i * EACH + AT.r; return d[at] * 0.2126 + d[at + 1] * 0.7152 + d[at + 2] * 0.0722; } },
];
const say = (v, digits) => (Number.isNaN(v) ? 'NaN' : v === Infinity ? '∞' : Math.abs(v) >= 1e6 ? v.toExponential(1) : (Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v).toFixed(digits)).replace('-', '−');
const count = (n) => n.toLocaleString('en-US');
// The rows in the order of a column: the points that are not there come last, and what is no number after that.
export function order(m, column, down) {
  const n = m.points.rows, ids = Array.from({ length: n }, (_, i) => i);
  if (!column) return down ? ids.reverse() : ids;
  const key = new Float64Array(n), rank = new Uint8Array(n);
  for (const i of ids) { const v = column.of(m, i); rank[i] = !alive(m.points.data, i) ? 2 : Number.isNaN(v) ? 1 : 0; key[i] = Number.isNaN(v) ? 0 : v; }
  const way = down ? -1 : 1;
  return ids.sort((p, q) => rank[p] - rank[q] || (key[p] === key[q] ? p - q : key[p] < key[q] ? -way : way));
}

export function createTable({ spots, tint = null }) {
  const freeze = el('button', { type: 'button', className: 'pfreeze', textContent: 'Freeze', title: 'Keep the numbers of this moment in the table; the picture plays on', onclick: () => { frozen = frozen ? null : live; draw(); } });
  const pick = el('button', { type: 'button', className: 'ppick', title: 'Choose a point in the picture (Esc to leave)', ariaLabel: 'Choose a point in the picture', innerHTML: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/></svg>', onclick: () => choosing() });
  const many = el('span', { className: 'pmany' }), bar = el('div', { className: 'ptbar' }, many, pick, freeze);
  const head = el('tr'), body = el('tbody'), wrap = el('div', { className: 'pwrap', tabIndex: 0, ariaLabel: 'The points, a row each' }, el('table', { className: 'ptable' }, el('thead', {}, head), body));
  const note = el('p', { className: 'inote' }), groups = el('div', { className: 'pgroups', hidden: true }), root = el('div', { className: 'points', hidden: true }, bar, wrap, groups, note);
  const who = {}; // the name of this table with the spots

  let info = null, live = null, frozen = null, chosen = null, by = null, down = true, columns = [], said = '', list = [], seen = new Set();

  // The numbers of its own that have a name, or that something was written in.
  function own(m) {
    const names = Object.entries(m.points.names || {}), out = names.map(([name, slot]) => ({ id: name, help: `"${name}", a number of its own (kept in ${slot})`, of: (q, i) => q.points.data[i * EACH + AT[slot]], digits: 3 }));
    for (const slot of ['a', 'b', 'c', 'd']) {
      if (names.some(([, k]) => k === slot)) continue;
      if (!seen.has(slot)) for (let i = 0; i < m.points.rows; i++) if (m.points.data[i * EACH + AT[slot]] !== 0 && alive(m.points.data, i)) { seen.add(slot); break; }
      if (seen.has(slot)) out.push({ id: slot, help: `"${slot}", a number of its own`, of: (q, i) => q.points.data[i * EACH + AT[slot]], digits: 3 });
    }
    return out;
  }
  function heads() {
    const cell = (c) => el('th', { scope: 'col', className: (c?.id ?? '#') === (by ?? '') ? 'on' : '', title: `${c ? c.help : 'the row of the point: its id'}. Click to sort, again for the other way round, once more to stop` },
      el('button', { type: 'button', textContent: (c ? c.id : '#') + ((c?.id ?? '#') === by ? (down ? ' ↓' : ' ↑') : ''), onclick: () => sort(c ? c.id : '#') }));
    head.replaceChildren(cell(null), ...columns.map(cell));
  }
  function sort(id) {
    if (by !== id) { by = id; down = true; } else if (down) down = false; else by = null;
    said = ''; wrap.scrollTop = 0; draw();
  }
  function row(k) {
    const tr = body.children[k] || body.appendChild(el('tr'));
    while (tr.children.length > columns.length + 1) tr.lastChild.remove();
    while (tr.children.length < columns.length + 1) tr.append(el('td'));
    return tr;
  }
  const put = (td, text) => { if (td.textContent !== text) td.textContent = text; };
  function draw() {
    const m = frozen || live;
    if (!m) return;
    const { data, rows, total } = m.points;
    columns = [...COLUMNS, ...own(m)];
    const now = JSON.stringify([columns.map((c) => c.id), by, down]);
    if (now !== said) { said = now; heads(); }
    const column = by && by !== '#' ? columns.find((c) => c.id === by) : null;
    const all = by ? order(m, column, down) : null;
    list = all ? all.slice(0, SHOWN) : Array.from({ length: Math.min(rows, SHOWN) }, (_, i) => i);
    if (chosen !== null && chosen < rows && !list.includes(chosen)) list.unshift(chosen); // the one you chose is always there
    let there = 0;
    for (let i = 0; i < rows; i++) if (alive(data, i)) there++;
    list.forEach((i, k) => {
      const tr = row(k), on = alive(data, i);
      tr.className = (i === chosen ? 'on' : '') + (on ? '' : ' gone'); tr.dataset.id = i;
      put(tr.children[0], String(i));
      columns.forEach((c, j) => {
        const td = tr.children[j + 1];
        if (!c.colour) { td.className = ''; td.style.removeProperty('--c'); put(td, on ? say(c.of(m, i), c.digits) : '–'); return; }
        const at = i * EACH + AT.r, a = data[at + 3], part = (v) => Math.round(255 * Math.min(1, Math.max(0, a > 0 ? v / a : v)));
        put(td, ''); td.className = on ? 'pcolour' : ''; td.style.setProperty('--c', `rgba(${part(data[at])}, ${part(data[at + 1])}, ${part(data[at + 2])}, ${a > 0 ? Math.min(1, a).toFixed(3) : 1})`);
        td.title = on ? `R ${say(data[at], 3)}  G ${say(data[at + 1], 3)}  B ${say(data[at + 2], 3)}  A ${say(a, 3)} (R, G and B already times A)` : '';
      });
    });
    while (body.children.length > list.length) body.lastChild.remove();
    grouped(m);
    many.textContent = `${count(there)} of ${count(rows)}`; many.title = 'Points that are there now, of all rows. A row of which the point is not born yet, or is gone, is grey';
    freeze.classList.toggle('on', !!frozen); freeze.ariaPressed = String(!!frozen); freeze.textContent = frozen ? 'Frozen' : 'Freeze';
    const lost = chosen !== null && chosen < live.points.rows && alive(live.points.data, chosen) && spots?.why(info);
    note.textContent = [frozen ? `The numbers of ${(frozen.frame / 60).toFixed(2)} s.` : live.paused ? 'Paused: exact.' : '',
      total > rows ? `The first ${count(rows)} of ${count(total)} points.` : '', rows > SHOWN ? `${SHOWN} rows are shown${by ? ', the first of the sort' : ''}.` : '', lost || ''].filter(Boolean).join(' ');
  }
  // Points of a Mesh to Points: how many there are in each group of the mesh, by its name (@group holds their bits).
  // A click tints the faces of that group in the picture, as in the card of a mesh wire.
  function grouped(m) {
    const slot = m.points.names?.group, all = m.points.groups || [];
    if (!m.points.fromMesh || !slot || !all.length) { groups.hidden = true; return; }
    const { data, rows } = m.points, per = all.map(() => 0);
    for (let i = 0; i < rows; i++) {
      if (!alive(data, i)) continue;
      const g = Math.round(data[i * EACH + AT[slot]]);
      if (g) all.forEach(([, bit], k) => { if (Math.floor(g / 2 ** (bit - 1)) % 2) per[k]++; });
    }
    const said = JSON.stringify([per, tint?.now()]);
    if (groups.dataset.said === said && !groups.hidden) return;
    groups.dataset.said = said; groups.hidden = false;
    groups.replaceChildren(el('span', { className: 'pglabel', textContent: 'groups' }), ...all.map(([name], k) => {
      const b = el('button', { type: 'button', className: 'igroup' + (tint?.now() === name ? ' on' : ''), title: `${per[k]} points in the group "${name}"` + (tint ? '. Click to tint its faces in the picture, again for no tint' : ''),
        onclick: () => { if (!tint) return; tint.set(tint.now() === name ? null : name); groups.dataset.said = ''; grouped(frozen || live); } }, el('b', { textContent: name }), ` ${count(per[k])}`);
      b.dataset.group = name;
      return b;
    }));
  }
  function choose(id, jump = false) {
    chosen = id;
    draw(); mark();
    if (jump) body.querySelector('tr.on')?.scrollIntoView({ block: 'nearest' });
  }
  function mark() {
    const d = live?.points;
    if (chosen === null || !info || !d || chosen >= d.rows || !alive(d.data, chosen)) spots?.clear(who); else spots?.set(who, info, live, chosen);
  }
  function choosing() {
    if (spots.picking(who)) { spots.leave(); return; }
    pick.classList.add('on');
    spots.pick(who, info, () => live, (id) => choose(id, true), () => pick.classList.remove('on'));
  }
  body.addEventListener('click', (e) => { const id = e.target.closest('tr')?.dataset.id; if (id !== undefined) choose(+id === chosen ? null : +id); });
  wrap.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || !list.length) return;
    e.preventDefault(); e.stopPropagation();
    const at = list.indexOf(chosen);
    choose(list[Math.min(list.length - 1, Math.max(0, at < 0 ? 0 : at + step))], true);
  });

  return {
    root,
    // Another output: nothing chosen, nothing frozen. The sort stays, so you can go along a chain with it.
    reset(i) { info = i; live = frozen = chosen = null; seen = new Set(); list = []; body.replaceChildren(); note.textContent = many.textContent = ''; root.hidden = true; if (spots?.picking(who)) spots.leave(); spots?.clear(who); },
    hide() { root.hidden = true; spots?.clear(who); },
    update(m) { live = m; root.hidden = false; pick.hidden = !spots; if (!frozen) draw(); mark(); },
  };
}

// The rings over the picture. api: frame() as gizmo.js has it, view(info): the camera (viewOf) or null when this
// output is on another level than the one you are in, now(): the frame that is on screen, visible().
export function createSpots(host, api) {
  const svg = sv('svg', { class: 'ptrings' }), marks = new Map(); // who -> { info, m, i, been: the last places, [frame, place] }
  host.append(svg);
  let busy = false, hunt = null;
  // From a place (x, y in parts of the canvas, z in parts of its height) to the host, as the camera has it.
  function lens(info) {
    const v = api.view(info);
    if (!v || v.lost) return null;
    const f = api.frame(), h = host.getBoundingClientRect(), eye = eyeOf(v.cam), l = f.left - h.left, t = f.top - h.top;
    return (p) => {
      const q = eye.to([((p[0] - 50) * f.width) / f.height, p[1] - 50, p[2]]);
      return q && [l + f.width / 2 + (q.at[0] / 100) * f.height, t + f.height / 2 + (q.at[1] / 100) * f.height, q.s * f.height / 100];
    };
  }
  function ring([x, y, s], m, i, cls) {
    const r = Math.max(7, (m.points.data[i * EACH + AT.size] * m.cell / m.page[1]) * 100 * s + 4);
    const text = sv('text', { x: x + r + 4, y: y + 4 }); text.textContent = i;
    const g = sv('g', { class: cls, 'data-id': i });
    g.append(sv('circle', { cx: x, cy: y, r, class: 'under' }), sv('circle', { cx: x, cy: y, r }), text);
    return g;
  }
  function draw() {
    svg.replaceChildren();
    if (!api.visible()) return;
    for (const { info, m, i, been } of marks.values()) {
      const at = lens(info);
      if (!at) continue;
      // The numbers are a few frames old: go on along the curve through the last places, so the ring stays on the point.
      const f = m.paused ? m.frame : m.frame + Math.min(20, Math.max(0, api.now() - m.frame));
      const q = at([0, 1, 2].map((k) => been.reduce((sum, [a, p]) => sum + p[k] * been.reduce((t, [b]) => (a === b ? t : (t * (f - b)) / (a - b)), 1), 0)));
      if (q) svg.append(ring(q, m, i, 'spot'));
    }
    if (hunt?.near) svg.append(ring(hunt.near.at, hunt.near.m, hunt.near.i, 'spot near'));
  }
  function tick() { busy = false; draw(); if (marks.size || hunt) wake(); }
  const wake = () => { if (!busy) { busy = true; requestAnimationFrame(tick); } };
  const leave = () => { if (!hunt) return; const h = hunt; hunt = null; h.pane.remove(); removeEventListener('keydown', h.keys, true); h.end(); wake(); };

  return {
    set(who, info, m, i) {
      const was = marks.get(who), age = m.points.data[i * EACH + AT.age], last = was?.been.at(-1);
      // Another point, a jump in time, or born again: nothing to go on from.
      const on = was?.i === i && m.frame >= last[0] && m.frame - last[0] < 60 && age >= was.age;
      const been = on ? [...was.been.filter(([f]) => f !== m.frame), [m.frame, placeOf(m, i)]].slice(-3) : [[m.frame, placeOf(m, i)]];
      marks.set(who, { info, m, i, age, been }); wake();
    },
    clear(who) { if (marks.delete(who)) wake(); },
    // Why there is no ring, in words; or nothing.
    why(info) { const v = api.view(info); return !v ? 'The point is on another level of the graph, so it is not marked in the picture.' : v.lost ? 'A wire moves the camera, so the point cannot be marked in the picture.' : ''; },
    picking: (who) => hunt?.who === who,
    // The next click in the picture takes the point that is nearest, within reach of the mouse.
    pick(who, info, live, done, end) {
      leave();
      const pane = el('div', { className: 'spotpick', title: 'Click a point (Esc to leave)' }), f = api.frame(), h = host.getBoundingClientRect();
      Object.assign(pane.style, { left: f.left - h.left + 'px', top: f.top - h.top + 'px', width: f.width + 'px', height: f.height + 'px' });
      const find = (e) => {
        const m = live(), at = m && lens(info), b = host.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
        let best = null, far = 30;
        if (at) for (let i = 0; i < m.points.rows; i++) if (alive(m.points.data, i)) { const q = at(placeOf(m, i)); if (!q) continue; const d = Math.hypot(q[0] - x, q[1] - y); if (d < far) { far = d; best = { i, m, at: q }; } }
        return best;
      };
      const keys = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); leave(); } };
      pane.onpointermove = (e) => { if (hunt) hunt.near = find(e); };
      pane.onpointerleave = () => { if (hunt) hunt.near = null; };
      pane.onclick = (e) => { const hit = find(e); if (hit) { leave(); done(hit.i); } };
      addEventListener('keydown', keys, true);
      host.append(pane); hunt = { who, pane, keys, end, near: null }; wake();
    },
    leave,
  };
}
