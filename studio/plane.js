// bbops live studio: the plane of a Blend Space, to work on with the mouse.
//
// The node keeps its plain parameters (the text "points", x, y, method, soft, "numbers"); this is another way to write
// them, as ramp.js is for a ramp. Drag a dot to move a point, drag anywhere else to move the stick. A click on a dot
// goes there, and what you change at the bottom then goes into that point. Double-click an empty place to keep the mix
// of that place as a new point. The same picture, small and without hands, is on the node in the graph (paintPlane).

import { ARRANGE, addNumber, addPoint, arranged, canMix, mixNode, mixedBy, mixedValue, pointerOf, removeNumber, removePoint, renameNumber, renamePoint, scenesOn, setNumber, splitAt, stateFor, unmixNode } from '../runtime/src/graph/spaceedit.js';
import { addNode, connect } from '../runtime/src/graph/edit.js';
import { METHODS, MOST_NUMBERS, MOST_POINTS, mixOf, readNumbers, reachOf, restOf, writePoints } from '../runtime/src/graph/blendspace.js';
import { canState, differing, stateTarget } from '../runtime/src/graph/states.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const round = (v) => (typeof v === 'number' ? +v.toFixed(Math.abs(v) >= 10 ? 1 : 2) : v); // (as it is shown on the way)
export const DOTS = ['#e6e8ec', '#ddff75', '#ff7a45', '#5cc8ff', '#f08ad2', '#f0d24f', '#b9a3ff', '#5fe0d0'];
const RGB = DOTS.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const PAD = 0.09, FIELD = 72, ON = 0.012; // the edge around the plane; how fine the colours are; how close to a point is on it
const SAID = { triangles: 'The three points around the stick', reach: 'Every point as far as its circle goes; the square one is what is left', nearest: 'The closest point' };

// The grip on the circle of a point: towards the middle of the plane, so it stays within reach.
const grip = (p, r) => { const a = Math.abs(p.x - 0.5) + Math.abs(p.y - 0.5) < 0.05 ? -0.8 : Math.atan2(0.5 - p.y, 0.5 - p.x) + 0.6; return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r }; };

// now: { points (their places at rest), live (where they are), pieces, method, soft, pos (null: nobody knows) }.
// size: [w, h] in CSS pixels, for the small one on a node, which has a square at its left.
export function paintPlane(cv, now, { size = null, names = !size } = {}) {
  const w = size ? size[0] : cv.clientWidth, h = size ? size[1] : w, dpr = size ? 2 : devicePixelRatio || 1;
  if (!w || !h) return;
  const { live: P, pieces, method, soft, pos } = now, W = Math.min(w, h), R = P.map((_, i) => reachOf(now.points, i)), rest = restOf(now.points);
  const sig = JSON.stringify([w, h, dpr, method, soft, pos, P, R, rest, now.off]);
  if (cv.planeSig === sig) return;
  cv.planeSig = sig; cv.sig = null;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const g = cv.getContext('2d'), span = 1 + 2 * PAD, X = (v) => ((v + PAD) / span) * W, L = (v) => (v / span) * W;
  // The colours only change with the points, not with the stick.
  const field = JSON.stringify([method, soft, P.map((p) => [p.x, p.y]), R, rest]), side = size ? 40 : FIELD;
  if (cv.planeField !== field) {
    cv.planeField = field;
    const t = (cv.planeTile ||= document.createElement('canvas')); t.width = t.height = side;
    const c = t.getContext('2d'), im = c.createImageData(side, side), how = { points: P, pieces, method, soft, reach: R };
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const v = mixOf(how, { x: ((x + 0.5) / side) * span - PAD, y: ((y + 0.5) / side) * span - PAD }), at = (y * side + x) * 4;
      for (let k = 0; k < 3; k++) im.data[at + k] = 0.46 * v.reduce((s, q, i) => s + q * RGB[i % 8][k], 0);
      im.data[at + 3] = 255;
    }
    c.putImageData(im, 0, 0);
  }
  g.scale(dpr, dpr); g.beginPath(); g.rect(0, 0, W, W); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(cv.planeTile, 0, 0, W, W);
  g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.22)'; g.strokeRect(X(0), X(0), L(1), L(1));
  if (method === 'triangles') { g.strokeStyle = 'rgba(255,255,255,.4)'; for (const q of pieces) { g.beginPath(); q.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](X(P[i].x), X(P[i].y))); g.closePath(); g.stroke(); } }
  if (method === 'reach') P.forEach((p, i) => {
    if (i === rest) return;
    g.setLineDash([4, 4]); g.strokeStyle = DOTS[i % 8]; g.beginPath(); g.arc(X(p.x), X(p.y), L(R[i]), 0, 7); g.stroke(); g.setLineDash([]);
    if (names) { const q = grip(p, R[i]); g.fillStyle = DOTS[i % 8]; g.beginPath(); g.arc(X(q.x), X(q.y), 5, 0, 7); g.fill(); }
  });
  g.font = '600 12px Inter, system-ui, sans-serif'; g.textAlign = 'center';
  P.forEach((p, i) => {
    const x = X(p.x), y = X(p.y), s = names ? 6 : 3;
    g.fillStyle = DOTS[i % 8]; g.strokeStyle = '#08090b'; g.lineWidth = 2; g.beginPath();
    if (method === 'reach' && i === rest) g.rect(x - s, y - s, 2 * s, 2 * s); else g.arc(x, y, s, 0, 7);
    g.stroke(); g.fill();
    if (!names) return;
    const half = g.measureText(p.name).width / 2 + 4, ty = p.y < 0.12 ? y + 26 : y - 17, tx = clamp(x, half, W - half);
    g.lineWidth = 3; g.strokeText(p.name, tx, ty); g.fillStyle = '#fff'; g.fillText(p.name, tx, ty);
  });
  if (!pos) return;
  const x = X(clamp(pos.x, -PAD, 1 + PAD)), y = X(clamp(pos.y, -PAD, 1 + PAD));
  g.lineWidth = names ? 5 : 3; g.strokeStyle = '#08090b'; g.beginPath(); g.arc(x, y, names ? 13 : 5, 0, 7); g.stroke();
  g.lineWidth = names ? 2.5 : 1.5; g.strokeStyle = '#fff'; g.stroke();
}

// io: { id, node, at() (the level, as edit.js wants it), now(), stick(x, y) (writes the place), try(x, y | null) (only while a
// hand is down), hold(on), points(text) (writes them while it runs), changed(rebuild), done(), say(key, v), title(id), open(id),
// flat(id), key(param), valueRow, holdValue, resized }
export function createPlane(io) {
  const { id, node } = io, at = io.at, locked = at().locked;
  const pad = el('canvas', { className: 'planepad', tabIndex: 0, title: 'Drag a dot to move a point, drag anywhere else to move the stick. Click a dot to go there. Double-click an empty place to keep a point there' });
  pad.setAttribute('role', 'application'); pad.setAttribute('aria-label', 'The plane of the Blend Space. The arrow keys move the stick, Shift takes larger steps');
  const box = el('div', { className: 'plane' });
  const onPoint = (n) => (n.pos ? n.points.findIndex((_, i) => far(n.live[i], n.pos) < ON) : -1);
  const act = (fn) => { if (fn()) io.changed(true); };
  // Another place for the points is only other numbers; a graph from before gets those with its next build.
  const move = (points) => { node.params.points = writePoints(points); io.points(node.params.points); };

  // ---- how it mixes, and where the points stand
  const worlds = scenesOn(at(), id), seg = el('div', { className: 'seg' }, ...METHODS.map((m) => {
    const off = worlds && m !== 'triangles', b = el('button', { type: 'button', textContent: m[0].toUpperCase() + m.slice(1), disabled: off || locked, title: off ? 'Not with a Scenes on it: at most three scenes are worked out at once, and only triangles keep to that' : SAID[m] });
    b.classList.toggle('on', (node.params?.method ?? 'triangles') === m);
    b.onclick = () => { if ((node.params.method ?? 'triangles') === m) return; node.params.method = m; node.params.places = 'live'; io.changed(true); };
    return b;
  }));
  const how = el('select', { disabled: locked, title: 'Put the points you have in a shape. It adds none and takes none away' }, el('option', { value: '', textContent: 'Arrange' }), ...Object.keys(ARRANGE).map((k) => el('option', { value: k, textContent: k })));
  how.onchange = () => {
    const n = io.now(), on = onPoint(n), to = arranged(n.points, how.value);
    move(to); if (on >= 0) io.stick(to[on].x, to[on].y);
    io.done();
  };
  const count = el('span', { className: 'planecount' });
  const free = el('button', { type: 'button', className: 'stwake', textContent: 'Let it move again', title: 'It stands still on this place while you work on a point. Click: what is wired into "pos", and "wander", move it again', onclick: () => io.hold(false) });
  box.append(seg, pad, el('div', { className: 'planeline' }, how, count, free));
  // ---- where on the canvas it listens: the area of the Pointer on "pos", said here because this is where you look for it
  const hand = pointerOf(at(), id), wired = at().g.wires.some((w) => w.to[0] === id && w.to[1] === 'pos');
  if (hand) {
    const p = at().g.nodes[hand], areas = { 'whole canvas': 'Whole canvas', frame: 'A frame you drag', block: 'A mask of a Layout' };
    const area = el('select', { disabled: locked, title: 'Where on the canvas the pointer moves the stick. It is the "area" of the Pointer' }, ...Object.entries(areas).map(([value, textContent]) => el('option', { value, textContent })));
    area.setAttribute('aria-label', 'Hitbox'); area.value = p.params?.area ?? 'whole canvas';
    area.onchange = () => { (p.params ||= {}).area = area.value; io.changed(true); if (area.value !== 'whole canvas') io.open(hand); };
    box.append(el('div', { className: 'planehit' }, 'Hitbox', area, el('button', { type: 'button', textContent: 'Edit', title: 'Go to the Pointer: its frame shows on the canvas, to drag', onclick: () => io.open(hand) })));
  } else if (!wired && !locked) {
    box.append(el('div', { className: 'planehit' }, el('button', { type: 'button', textContent: '+ Move it with the pointer', title: 'Puts a Pointer in front of it, on "pos". After that you choose here where on the canvas it listens', onclick: () => act(() => { const l = at(), p = addNode(l, 'pointer', node.x - 260, node.y); return connect(l, [p, 'pos'], [id, 'pos']); }) })));
  }
  if (worlds) box.append(el('p', { className: 'planenote', textContent: 'A Scenes hangs on it, so it mixes by triangles: at most three scenes are worked out at once.' }));

  // ---- the hands
  const place = (e) => { const r = pad.getBoundingClientRect(), k = 1 + 2 * PAD; return { x: ((e.clientX - r.left) / r.width) * k - PAD, y: ((e.clientY - r.top) / r.height) * k - PAD, px: r.width / k }; };
  const goTo = (i) => { const p = io.now().points[i]; io.hold(true); io.stick(p.x, p.y); io.done(); };
  if (!locked) pad.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); pad.focus({ preventScroll: true });
    const n = io.now(), q = place(e), i = n.live.findIndex((p) => far(p, q) * q.px < (e.pointerType === 'touch' ? 14 : 10)), rest = restOf(n.points);
    const r = n.method === 'reach' && i < 0 ? n.points.findIndex((_, j) => j !== rest && far(grip(n.live[j], reachOf(n.points, j)), q) * q.px < 12) : -1;
    const points = n.points.map((p) => ({ ...p })), rides = i >= 0 && n.pos && far(n.live[i], n.pos) < ON, test = n.moved;
    let moved = false;
    const stick = (to) => { const near = points.find((p) => far(p, to) * to.px < 6), p = near || { x: clamp(to.x), y: clamp(to.y) }; if (test) io.try(p.x, p.y); else io.stick(+p.x.toFixed(4), +p.y.toFixed(4)); };
    if (i < 0 && r < 0) stick(q);
    io.holdValue(e, pad, (m) => {
      if (!moved && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 4) return;
      moved = true;
      const to = place(m);
      if (i >= 0) { points[i].x = +clamp(to.x).toFixed(4); points[i].y = +clamp(to.y).toFixed(4); move(points); if (rides && !test) io.stick(points[i].x, points[i].y); }
      else if (r >= 0) { points[r].reach = +clamp(far(n.live[r], to), 0.05, 1.2).toFixed(3); move(points); }
      else stick(to);
      refresh();
    }, () => {
      if (i >= 0 && !moved) { goTo(i); return; }
      if (i < 0 && r < 0) { if (test) io.try(null); else io.done(true); } else io.done(); // (the plane stays where it is under a double click)
      refresh();
    });
    refresh();
  };
  const keepHere = (p) => act(() => {
    const n = io.now(), to = p || n.pos;
    if (!to || n.points.length >= MOST_POINTS || n.points.some((q) => far(q, to) < 0.02)) return false;
    const i = addPoint(at(), id, { x: clamp(to.x), y: clamp(to.y), weights: mixOf({ points: n.live, pieces: n.pieces, method: n.method, soft: n.soft }, to) });
    if (i == null) return false;
    const [x, y] = [clamp(to.x), clamp(to.y)];
    io.hold(true, true); io.stick(+x.toFixed(4), +y.toFixed(4));
    return true;
  });
  if (!locked) {
    pad.ondblclick = (e) => { const q = place(e), n = io.now(); if (!n.live.some((p) => far(p, q) * q.px < 14)) keepHere({ x: +clamp(q.x).toFixed(4), y: +clamp(q.y).toFixed(4) }); };
    pad.onkeydown = (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], n = d && io.now();
      if (!d || !n.pos || n.moved) return;
      e.preventDefault(); e.stopPropagation();
      const k = e.shiftKey ? 0.1 : 0.02; io.stick(+clamp(n.pos.x + d[0] * k).toFixed(4), +clamp(n.pos.y + d[1] * k).toFixed(4)); refresh();
    };
    pad.onkeyup = (e) => { if (/^Arrow/.test(e.key)) io.done(true); };
  }

  // ---- the points by name
  const first = io.now(), named = (inp, was, write) => { // a name that is written when you leave the field
    let over = false;
    inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); if (e.key === 'Escape') { over = true; inp.value = was; inp.blur(); } };
    inp.onblur = () => { if (!over && inp.value.trim() !== was) act(() => write(inp.value) || (inp.value = was, false)); over = false; };
    return inp;
  };
  const rows = first.points.map((p, i) => {
    const go = el('button', { type: 'button', className: 'planedot', title: `Go to "${p.name}": what you change below then goes into it`, onclick: () => goTo(i) }), bar = el('i'), num = el('em');
    go.setAttribute('aria-label', 'Go to ' + p.name); go.style.setProperty('--dot', DOTS[i % 8]);
    const name = named(el('input', { type: 'text', className: 'planename', value: p.name, spellcheck: false, maxLength: 24, readOnly: locked, title: 'Its name: also that of its output, and of the states it goes with' }), p.name, (v) => renamePoint(at(), id, i, v));
    name.setAttribute('aria-label', 'Name of point ' + (i + 1));
    const gone = el('button', { type: 'button', className: 'planegone', textContent: '×', title: `Take "${p.name}" away`, disabled: locked || first.points.length < 2, onclick: () => act(() => removePoint(at(), id, i)) });
    gone.setAttribute('aria-label', 'Take ' + p.name + ' away');
    const row = el('div', { className: 'planerow' }, go, name, el('span', { className: 'planeweight' }, bar), num, gone);
    bar.style.background = DOTS[i % 8];
    return Object.assign(row, { bar, num });
  });
  const keep = el('button', { type: 'button', className: 'planekeep', textContent: '+ Keep as a point here', title: 'Keep the mix as it is at the stick as a new point: in every node below, and in the numbers', onclick: () => keepHere() });
  box.append(el('div', { className: 'planelist' }, ...rows), keep);

  // ---- what the points hold: the sliders of the nodes on it, and numbers of its own
  const look = el('div', { className: 'planelook' }), title = el('b'), hint = el('small'), sliders = [];
  look.append(el('div', { className: 'planehead' }, title, hint));
  for (const other of mixedBy(at(), id)) {
    const o = at().g.nodes[other], d = io.def(other), list = differing(o), can = canState(d).filter((k) => !list.includes(k) && !d.params[k].hidden);
    const add = el('select', { title: 'Let every point have its own number for another slider of this node' }, el('option', { value: '', textContent: '+ Slider' }), ...can.map((k) => el('option', { value: k, textContent: d.params[k].label || k })));
    add.onchange = () => act(() => splitAt(at(), id, other, add.value));
    const off = el('button', { type: 'button', className: 'planegone', textContent: '×', title: 'Take this node off the Blend Space. It stays as it looks now', onclick: () => act(() => unmixNode(at(), id, other, io.now().weights)) });
    off.setAttribute('aria-label', 'Take ' + io.title(other) + ' off');
    look.append(el('div', { className: 'planenode' }, el('button', { type: 'button', className: 'planeopen', textContent: io.title(other), title: 'Go to this node', onclick: () => io.open(other) }), ...(locked ? [] : [can.length ? add : '', off])));
    if (!list.length) look.append(el('p', { className: 'planenote', textContent: 'Choose a slider that every point has its own number for.' }));
    for (const k of list) {
      const p = d.params[k], value = () => { const n = io.now(), on = onPoint(n), s = on >= 0 ? stateFor({ ...at(), locked: true }, id, other, on) : -1; return s >= 0 ? o.states[s].params[k] : round(mixedValue(o, k, n.points, n.weights)); };
      const row = io.valueRow({
        name: p.label || k, help: p.help, value: value(), base: p.v, range: Array.isArray(p.v) ? null : p.soft || [p.min, p.max], step: p.step,
        put: (v) => {
          const n = io.now(), on = onPoint(n); if (on < 0) return;
          const had = o.states.length, s = stateFor(at(), id, other, on); if (s < 0) return;
          o.states[s].params[k] = Array.isArray(v) ? v.map((x) => +x.toFixed(4)) : v; delete o.was;
          const t = stateTarget(o, k, io.flat(other), !!p.dom, s);
          if (o.states.length !== had) io.changed(true); else if (t) io.say(t.key, o.states[s].params[k]);
        },
        done: () => io.done(true),
      });
      row.value = value; sliders.push(row); look.append(row);
    }
  }
  readNumbers(node.params?.numbers, first.points.length).forEach((q, j) => {
    const value = () => { const n = io.now(), on = onPoint(n), v = readNumbers(node.params.numbers, n.points.length)[j]?.values || []; return on >= 0 ? v[on] : round(v.reduce((s, x, i) => s + x * (n.weights[i] || 0), 0)); };
    const name = named(el('input', { type: 'text', className: 'planename', value: q.name, spellcheck: false, maxLength: 20, readOnly: locked, title: 'A number of its own. It comes out of the node by this name' }), q.name, (v) => renameNumber(at(), id, j, v));
    const off = el('button', { type: 'button', className: 'planegone', textContent: '×', title: 'Take this number away', disabled: locked, onclick: () => act(() => removeNumber(at(), id, j)) });
    name.setAttribute('aria-label', 'Name of this number'); off.setAttribute('aria-label', 'Take ' + q.name + ' away');
    const row = io.valueRow({ name: 'value', help: 'what this number is at the point you are on', value: value(), base: 0, range: [0, 1], put: (v) => { const on = onPoint(io.now()); if (on >= 0 && setNumber(at(), id, j, on, v)) io.say(io.key('numbers'), node.params.numbers); }, done: () => io.done(true) });
    row.value = value; sliders.push(row); look.append(el('div', { className: 'planenode' }, name, off), row);
  });
  if (!locked) {
    const others = Object.keys(at().g.nodes).filter((o) => canMix(at(), id, o)), adds = el('div', { className: 'planeadd' });
    if (others.length && first.points.length > 1) {
      const pick = el('select', { title: 'Let the points mix the sliders of another node. (Or drag a wire from "state" onto it.)' }, el('option', { value: '', textContent: '+ Node' }), ...others.map((o) => el('option', { value: o, textContent: io.title(o) })));
      pick.onchange = () => act(() => mixNode(at(), id, pick.value));
      adds.append(pick);
    }
    if (readNumbers(node.params?.numbers, 1).length < MOST_NUMBERS) adds.append(el('button', { type: 'button', textContent: '+ Own number', title: 'A number that every point has its own value for. It comes out of the node mixed, for any slider', onclick: () => act(() => addNumber(at(), id)) }));
    look.append(adds);
  }
  if (look.childElementCount > 1) box.append(look);

  function refresh() {
    const n = io.now(), on = onPoint(n);
    paintPlane(pad, n);
    rows.forEach((r, i) => { const w = n.weights[i] || 0; r.bar.style.width = w * 100 + '%'; r.num.textContent = w.toFixed(2); r.classList.toggle('on', i === on); });
    count.textContent = `${n.weights.filter((w) => w > 0.005).length} of ${n.points.length} count here`;
    free.hidden = !n.held;
    keep.disabled = locked || !n.pos || on >= 0 || n.points.length >= MOST_POINTS;
    keep.textContent = n.points.length >= MOST_POINTS ? `${MOST_POINTS} points is the most` : '+ Keep as a point here';
    title.textContent = on >= 0 ? `At "${n.points[on].name}"` : 'Mixed'; hint.textContent = !sliders.length ? '' : on >= 0 ? 'changes go into this point' : 'click a point to change it';
    for (const s of sliders) { s.inert = on < 0 || locked; s.classList.toggle('planeoff', on < 0); const v = s.value(); if (v !== undefined) s.follow?.(v); }
  }
  box.refresh = refresh;
  refresh(); // (its words now, so the panel is as high as it stays; the picture when it has a width)
  requestAnimationFrame(() => { if (box.isConnected) refresh(); });
  new ResizeObserver(() => { if (box.isConnected) refresh(); }).observe(pad);
  return box;
}
