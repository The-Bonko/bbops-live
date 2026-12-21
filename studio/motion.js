// bbops live studio — the Motion view: every number that moves, as a channel with its curve over the timeline.
//
// It lies above the line in the timeline and shares its ruler, as the strip of the Context Panel. A row is a channel:
//
//   an output       of a node that gives a number (Keys, a Drive node, a channel of a Conductor, a Pointer, a Band…)
//   a slider        of a node, moved by its keys or its Drive
//   a wire          under an output that is followed: where it goes, as much later as its delay says
//   inside          the channels inside a subnet, as "Subnet › Keys": in All, and when the subnet is selected
//
// Selected shows the node that is selected (with nothing selected, or nothing that moves in it: all of this level);
// All shows every channel of this level. Pinned channels stay on top while you select other nodes.
//
//   click a name          go to its node; in the rows of the selected node: select wires (Ctrl or Shift: more)
//   drag a name           an output onto a slider in the parameters: a wire into it
//   the pin, the dot      keep the row here; mute it (a wire as if it was not there, a slider stands still)
//   drag a wire row       its delay. Dragging one of several selected wires spreads the delays over them
//
// What goes by the clock is drawn ahead, over the whole timeline; what only the page knows, as far as it has happened.
// The number at the right is the one at the playhead. The numbers of a slider stay in the parameter panel.

import { ORDERS, channelName, channelsOf, intoSlider, turns } from '../runtime/src/graph/conductor.js';
import { DELAY_MOST, stepsOf } from '../runtime/src/graph/delay.js';
import { driveId, driveOf, everyOf, isMuted, setMute, shapeOf } from '../runtime/src/graph/modulate.js';
import { trackOf } from '../runtime/src/graph/tracks.js';
import { PORT } from '../runtime/src/graph/types.js';
import { SEP, defOf } from '../runtime/src/graph/subnet.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const PADX = 8, CHANNEL = 46, WIRE = 24, ROW = 30, OUT = '#7bd88f', HOT = '#ddff75', VALUE = 56;
const PIN = '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 7 4 4H6l4-4zM12 14v7"/></svg>';
const round = (v) => Math.round(v * 1000) / 1000;
const tidy = (v) => (Math.abs(v) >= 1000 ? v.toFixed(0) : String(+v.toPrecision(4)));

// io: { S, UI, keepUI, editor(), frame(), line() { from, seconds }, duration(), tempo(node), bar(), drives, valueRow,
//       hold(e, node, move, end) a drag that a redraw does not break (holdValue), say(type, data), resized(),
//       setLate([[wire, seconds]], finished), changed() after a mute or a new wire: undo, kernels, the panels,
//       shown() the Context Panel shows the strip again }
export function createMotion(io) {
  const { S, UI } = io, $ = (id) => document.getElementById(id);
  const box = $('t-motion'), names = $('m-names'), canvas = $('m-lanes'), tools = $('m-tools'), button = $('t-motionbtn');
  let rows = [], picked = new Set(), last = null, drag = null, sig = '', recording = false, alone = false;
  const pins = new Set(); // level prefix | node | out or ~slider; as long as the project is open in this tab
  const on = () => !!UI.motion && S.mode === 'graph' && !!S.graph && !!io.editor();
  const key = (w) => w.to.join('.'); // a slider has one wire
  const label = (d, k) => d?.params?.[k]?.label || k;
  const pinOf = (r) => `${io.editor().level.prefix}|${[...(r.at?.path || []), r.id].join('/')}|${r.param !== undefined ? '~' + r.param : r.out}`;

  // ---------------------------------------------------------------- what is there
  // The outputs of a node that give a number, and its sliders that move.
  // Where a row is: this level, or a level inside a subnet of it ({ g, prefix, path, trail }).
  const here = () => { const ed = io.editor(); return { g: ed.graph, prefix: ed.level.prefix, path: [], trail: '', def: (id) => ed.def(id) }; };
  const inside = (at, id) => { const n = at.g.nodes[id], d = at.def(id); return { g: n.graph, prefix: at.prefix + id + SEP, path: [...at.path, id], trail: at.trail + (n.name || d?.title || id) + ' › ', def: (q) => defOf(n.graph.nodes[q], io.library()) }; };
  const subnets = (at) => Object.keys(at.g.nodes).filter((id) => at.g.nodes[id].type === 'subnet' && at.g.nodes[id].graph?.nodes).sort((a, b) => at.g.nodes[a].y - at.g.nodes[b].y || at.g.nodes[a].x - at.g.nodes[b].x);
  // The outputs of a node that give a number, and its sliders that move.
  function signals(id, at = here()) {
    const n = at.g.nodes[id], d = n && at.def(id);
    if (!n || !d) return { outs: [], sliders: [] };
    const outs = n.type === 'conductor' ? channelsOf(n).map((c) => c.name) : d.out.filter((o) => d.outs?.[o]?.type === 'value');
    // A channel of a Conductor and the "value" of a Keys or a Value are the output itself.
    const own = (k) => n.type === 'conductor' || (k === 'value' && (n.type === 'keys' || n.type === 'value'));
    const sliders = [...new Set([...Object.keys(n.keys || {}).filter((k) => trackOf(n, k)), ...Object.keys(n.drives || {}).filter((k) => driveOf(n, k))])].filter((k) => !own(k) && d.params?.[k]);
    return { outs, sliders };
  }
  const moves = (id, at = here()) => { const s = signals(id, at); return s.outs.length + s.sliders.length > 0; };
  const sliderWires = (id, out, at = here()) => at.g.wires.filter((w) => w.from[0] === id && w.from[1] === out && intoSlider(w) && at.g.nodes[w.to[0]]);
  function outRow(id, out, h, followed, many, at = here()) {
    const node = at.g.nodes[id], flat = at.prefix + id, d = at.def(id);
    const conductor = node.type === 'conductor', name = at.trail + (followed ? d.title : node.name || d.title);
    return { kind: 'out', id, out, node, h, followed, at: at.path.length ? at : null, flat: conductor ? channelName(flat, out) : out === 'out' ? flat : flat + ':' + out,
      title: conductor ? (followed ? out : `${name} · ${out}`) : name + (many ? ' · ' + out : '') };
  }
  function sliderRow(id, k, h, at = here()) {
    const node = at.g.nodes[id];
    return { kind: 'slider', id, param: k, node, h, at: at.path.length ? at : null, flat: driveId(at.prefix + id, k), title: `${at.trail}${node.name || at.def(id).title} · ${label(at.def(id), k)}` };
  }
  // Every channel of a level and of the subnets in it, from top to bottom; deeper first after this level.
  function every(at, push, depth = 0) {
    const ids = Object.keys(at.g.nodes).filter((id) => moves(id, at)).sort((a, b) => at.g.nodes[a].y - at.g.nodes[b].y || at.g.nodes[a].x - at.g.nodes[b].x);
    for (const id of ids) { const { outs, sliders } = signals(id, at); outs.forEach((o) => push(outRow(id, o, ROW, false, outs.length > 1, at))); sliders.forEach((k) => push(sliderRow(id, k, ROW, at))); }
    if (depth < 4) for (const id of subnets(at)) every(inside(at, id), push, depth + 1);
  }
  const anyInside = (at, id, depth = 0) => { const a = inside(at, id); return Object.keys(a.g.nodes).some((q) => moves(q, a)) || depth < 4 && subnets(a).some((q) => anyInside(a, q, depth + 1)); };
  function collect() {
    const ed = io.editor(), g = ed.graph, list = [], seen = new Set();
    const push = (r) => { r.pin = pinOf(r); if (seen.has(r.pin) && !r.wire) return null; if (!r.wire) seen.add(r.pin); list.push(r); return r; };
    // Pinned first, in the order they were pinned; those of another level wait until you are there again.
    for (const p of pins) {
      const [prefix, where, what] = p.split('|'), path = where.split('/'), id = path.pop();
      if (prefix !== ed.level.prefix) continue;
      let at = here();
      for (const q of path) at = at?.g.nodes[q]?.type === 'subnet' && at.g.nodes[q].graph?.nodes ? inside(at, q) : null;
      if (!at?.g.nodes[id]) continue;
      const s = signals(id, at);
      if (what.startsWith('~') ? s.sliders.includes(what.slice(1)) : s.outs.includes(what)) push(what.startsWith('~') ? sliderRow(id, what.slice(1), ROW, at) : outRow(id, what, ROW, false, s.outs.length > 1, at));
    }
    const pinned = list.length, chosen = ed.selected;
    const sub = !UI.motionAll && chosen && g.nodes[chosen]?.type === 'subnet' && g.nodes[chosen].graph?.nodes && anyInside(here(), chosen);
    alone = UI.motionAll || !chosen || !moves(chosen) && !sub;
    if (sub) every(inside(here(), chosen), push); // a subnet that is selected: what moves inside it
    else if (!alone) {
      const { outs, sliders } = signals(chosen);
      for (const out of outs) {
        if (!push(outRow(chosen, out, CHANNEL, true, outs.length > 1))) continue;
        const head = list.at(-1);
        const wires = sliderWires(chosen, out).sort((a, b) => { const p = g.nodes[a.to[0]], q = g.nodes[b.to[0]]; return p.y - q.y || p.x - q.x || (a.to[1] < b.to[1] ? -1 : 1); });
        for (const w of wires) { const to = g.nodes[w.to[0]], k = w.to[1].slice(PORT.length); list.push({ kind: 'wire', id: chosen, out, node: head.node, wire: w, h: WIRE, flat: head.flat, head, title: `${to.name || to.title || ed.def(w.to[0])?.title || '?'} · ${label(ed.def(w.to[0]), k)}` }); }
      }
      for (const k of sliders) push(sliderRow(chosen, k, ROW));
    } else {
      // Every node of this level that moves, from top to bottom and from left to right.
      every(here(), push);
    }
    // Nodes of the same kind get a number, from top to bottom.
    const same = Map.groupBy ? Map.groupBy(list.filter((r) => r.wire), (r) => r.out + r.title) : new Map();
    for (const q of same.values()) if (q.length > 1) q.forEach((r, i) => { r.title = r.title.replace(' · ', ` ${i + 1} · `); });
    let y = 0;
    list.forEach((r, i) => { r.y = y; y += r.h; r.edge = i === pinned && pinned > 0 || i > pinned && !!r.at && list[i - 1].at?.prefix !== r.at.prefix; });
    list.pinned = pinned;
    return list;
  }
  // How long one go of the movement is: from its first key to its last, or one round of its Drive. What "overlap" is a part of.
  function longOf(r) {
    const n = r.node, k = n.type === 'conductor' ? r.out : 'value', keys = trackOf(n, k), d = n.type === 'modulate' ? n.params || {} : driveOf(n, k);
    if (keys?.length > 1) return (keys.at(-1).f - keys[0].f) / 60;
    return d && shapeOf(d) !== 'expression' ? everyOf(d, io.duration(), io.tempo(n)) : 1;
  }
  // Only the page knows it, and it has no delay there yet.
  const deaf = (r) => !!r.wire && stepsOf(r.wire.delay) > 0 && !S.building && !!S.page?.behind && !S.page.behind.wires.includes(io.editor().level.prefix + key(r.wire));
  // Muted: a wire is left out, a slider stands still; an output when every wire into a slider that leaves it is.
  function muted(r) {
    if (r.wire) return !!r.wire.mute;
    if (r.kind === 'slider') return isMuted(r.node, r.param);
    const w = sliderWires(r.id, r.out, r.at || here());
    return w.length > 0 && w.every((q) => q.mute);
  }
  const mutable = (r) => r.kind !== 'out' || sliderWires(r.id, r.out, r.at || here()).length > 0;
  function mute(r) {
    if (io.editor().level.locked || !mutable(r)) return;
    const now = !muted(r);
    if (r.kind === 'slider') setMute(r.node, r.param, now);
    else for (const w of r.wire ? [r.wire] : sliderWires(r.id, r.out, r.at || here())) { if (now) w.mute = true; else delete w.mute; }
    sig = ''; io.changed(); draw();
  }
  function pin(r) { if (pins.has(r.pin)) pins.delete(r.pin); else pins.add(r.pin); sig = ''; draw(); }

  // ---------------------------------------------------------------- on screen
  // Gives whether there is anything to see, for the box around it (keys.js).
  function draw() {
    button.hidden = S.mode !== 'graph'; button.classList.toggle('on', !!UI.motion);
    const show = on();
    box.hidden = !show;
    if (show !== recording) { recording = show; io.say('record', { on: show }); } // the page then tells every step of what is live
    if (!show) { rows = []; return false; }
    rows = collect();
    const alive = new Set(rows.filter((r) => r.wire).map((r) => key(r.wire)));
    for (const k of picked) if (!alive.has(k)) picked.delete(k);
    const s = JSON.stringify([rows.map((r) => [r.title, r.id, r.pin, r.at?.prefix, r.wire?.delay, r.wire && key(r.wire), muted(r), r.h]), [...picked], UI.spread, !!UI.motionAll, alone]);
    if (s !== sig && !drag) { sig = s; drawNames(); drawTools(); }
    paint();
    return true;
  }
  function drawNames() {
    names.replaceChildren(...rows.map((r) => {
      const off = muted(r), go = () => (r.at ? io.editor().goToFlat(r.at.prefix + r.id) : io.editor().focus(io.editor().level.prefix + (r.wire ? r.wire.to[0] : r.id)));
      const name = el('button', { type: 'button', tabIndex: -1, className: (r.wire ? 'mwire' + (picked.has(key(r.wire)) ? ' on' : '') : r.followed ? 'mchan' : 'mone') + ' mname',
        textContent: r.title,
        title: r.wire ? 'Click to select this wire (Ctrl or Shift: more than one), double click to go to its node'
          : (r.followed ? 'Click to select every wire of this channel, double click to go to the node' : 'Click to go to the node') + (r.kind === 'out' && !r.at ? '. Drag it onto a slider in the parameters to wire it there' : ''),
        onclick: (e) => { if (names.dragged) return; if (r.followed || r.wire) choose(r, e); else go(); }, ondblclick: go });
      if (r.kind === 'out' && !r.at) name.addEventListener('pointerdown', (e) => lift(e, r)); // (one inside a subnet can not be wired from here)
      const dot = el('button', { type: 'button', tabIndex: -1, className: 'tmute', disabled: !mutable(r),
        title: !mutable(r) ? 'It goes into no slider, so there is nothing to mute' : off ? 'Let it move again' : r.kind === 'slider' ? 'Mute: the slider stands still' : r.wire ? 'Mute: this wire is left out, so the slider has its own number' : 'Mute: every wire of it into a slider is left out',
        onclick: () => mute(r) });
      const kids = [name];
      if (!r.wire) kids.push(el('button', { type: 'button', tabIndex: -1, className: 'icon mpin' + (pins.has(r.pin) ? ' on' : ''), innerHTML: PIN, title: pins.has(r.pin) ? 'Unpin' : 'Pin: keep this channel here while you select something else', ariaLabel: 'Pin this channel', onclick: () => pin(r) }));
      kids.push(dot);
      return el('div', { className: 'tline mline' + (off ? ' off' : '') + (r.edge ? ' edge' : ''), style: `height:${r.h}px` }, ...kids);
    }));
  }
  const spread = () => ({ order: 'forward', ...UI.spread });
  const chosen = () => rows.filter((r) => r.wire && picked.has(key(r.wire)));
  // The selected wires in their turn: [row, its turn], and what they have now.
  function inTurn(list = chosen()) {
    const turn = turns(list.length, spread().order), base = Math.min(...list.map((r) => r.wire.delay || 0)), most = Math.max(...turn);
    const end = list[turn.indexOf(most)], step = most ? Math.max(0, ((end?.wire.delay || 0) - base) / most) : 0;
    return { list, turn, base, most, step };
  }
  function lay({ list, turn, base, most }, step, finished) {
    step = Math.max(0, Math.min(step, (DELAY_MOST - base) / Math.max(1, most)));
    io.setLate(list.map((r, i) => [r.wire, round(base + turn[i] * step)]), finished);
  }
  function drawTools() {
    const list = chosen(), many = list.length > 1;
    const which = el('span', { className: 'seg', title: 'Whose channels: of the node that is selected, or of every node here' },
      ...[['Selected', false], ['All', true]].map(([text, all]) => el('button', { type: 'button', textContent: text, className: !!UI.motionAll === all ? 'on' : '', onclick: () => { UI.motionAll = all; io.keepUI(); sig = ''; draw(); } })));
    const lead = [which];
    if (!rows.length) { tools.replaceChildren(...lead, el('span', { textContent: 'Nothing moves here yet: give a slider keys or a Drive, or add a Conductor, a Pointer or a Band' })); return; }
    if (alone && !UI.motionAll) lead.push(el('span', { textContent: io.editor().selected ? 'Nothing moves in the selected node: all of this level' : 'All of this level' }));
    if (!many) { tools.replaceChildren(...lead, el('span', { textContent: rows.some((r) => r.wire) ? 'Drag a row to let it come later. Click a channel to select all of its wires' : 'Drag a name onto a slider to wire it there. Pin what you want to keep' })); return; }
    const now = inTurn(list), long = longOf(list[0]);
    const order = el('span', { className: 'seg', title: 'Which of them goes first' }, ...ORDERS.map((o) => el('button', { type: 'button', textContent: o, className: o === spread().order ? 'on' : '', onclick: () => { UI.spread = { order: o }; io.keepUI(); lay(inTurn(list), now.step, true); sig = ''; draw(); } })));
    const overlap = el('input', { type: 'number', step: 0.05, max: 1, value: round(1 - now.step / long), title: 'How much the next one overlaps with the one before it. 1: all at the same time. 0: the next begins when the one before it is done' });
    overlap.onchange = () => { const v = Math.min(1, +overlap.value); if (Number.isFinite(v)) lay(inTurn(chosen()), (1 - v) * long, true); sig = ''; draw(); };
    tools.replaceChildren(...lead, el('span', { textContent: `${list.length} wires` }), order, el('label', { textContent: 'overlap ' }, overlap), el('span', { className: 'mstep', textContent: `${round(now.step)} s between them` }),
      el('button', { type: 'button', textContent: 'All at once', title: 'Take the delays of these wires away', onclick: () => { io.setLate(list.map((r) => [r.wire, 0]), true); sig = ''; draw(); } }));
  }
  function choose(r, e = {}) {
    const wires = rows.filter((q) => q.wire);
    if (!r.wire) { const mine = wires.filter((q) => q.id === r.id && q.out === r.out).map((q) => key(q.wire)), all = mine.every((k) => picked.has(k)); if (!e.ctrlKey && !e.metaKey && !e.shiftKey) picked.clear(); if (!all || e.ctrlKey) mine.forEach((k) => picked.add(k)); }
    else {
      const k = key(r.wire), i = wires.indexOf(r), from = wires.findIndex((q) => key(q.wire) === last);
      if (e.shiftKey && from >= 0) for (let q = Math.min(i, from); q <= Math.max(i, from); q++) picked.add(key(wires[q].wire));
      else if (e.ctrlKey || e.metaKey) { if (picked.has(k)) picked.delete(k); else picked.add(k); }
      else { picked.clear(); picked.add(k); }
      last = k;
    }
    draw();
  }

  // ---------------------------------------------------------------- a channel onto a slider
  // Drag the name of an output and let go over a slider in the parameter panel: a wire from it into that slider.
  let over = null;
  function lift(e, r) {
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY, ghost = el('div', { className: 'mghost', textContent: r.title });
    let moving = false;
    names.dragged = false;
    const target = (m) => { const row = document.elementFromPoint(m.clientX, m.clientY)?.closest?.('[data-param]'); return row && io.editor().graph.nodes[row.dataset.node] && row.dataset.node !== r.id ? row : null; };
    const move = (m) => {
      if (!moving && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return;
      if (!moving) { moving = true; names.dragged = true; document.body.append(ghost); document.body.classList.add('mdragging'); }
      ghost.style.left = m.clientX + 12 + 'px'; ghost.style.top = m.clientY + 10 + 'px';
      const row = target(m);
      if (row !== over) { over?.classList.remove('wireover'); row?.classList.add('wireover'); over = row; }
      ghost.classList.toggle('fits', !!row);
    };
    const up = (m) => {
      removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true);
      over?.classList.remove('wireover'); over = null; ghost.remove(); document.body.classList.remove('mdragging');
      if (!moving) return;
      const row = target(m);
      if (row && io.editor().wireTo([r.id, r.out], [row.dataset.node, PORT + row.dataset.param])) { sig = ''; io.changed(); }
      setTimeout(() => { names.dragged = false; }, 0); // the click that follows is no click
      draw();
    };
    addEventListener('pointermove', move, true); addEventListener('pointerup', up, true);
  }

  // ---------------------------------------------------------------- the curves
  const X = (f, w, { from, seconds }) => PADX + (f / 60 - from) / seconds * (w - 2 * PADX);
  // frame -> number when it goes by the clock, else null.
  const aheadOf = (r) => (r.kind === 'slider' ? io.drives.aheadAt(r.id, undefined, r.param, r.at) : io.drives.aheadAt(r.id, r.node.type === 'conductor' || r.out !== 'out' ? r.out : undefined, null, r.at)).ahead;
  function paint() {
    if (!on() || box.hidden) return;
    const w = canvas.clientWidth, h = rows.length ? rows.at(-1).y + rows.at(-1).h : 0, dpr = devicePixelRatio || 1, line = io.line();
    canvas.style.height = h + 'px';
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const c = canvas.getContext('2d'), x = (f) => X(f, w, line), end = (line.from + line.seconds) * 60, start = line.from * 60, f = Math.floor(io.frame());
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.lineJoin = 'round'; c.font = '10px ui-monospace, Consolas, monospace'; c.textBaseline = 'middle';
    // Beats and bars of the tempo that counts here.
    const beat = 60 / io.tempo(rows[0].node), bar = io.bar(rows[0].node), wide = beat / line.seconds * (w - 2 * PADX);
    for (let i = Math.ceil(line.from / beat), most = (line.from + line.seconds) / beat; i <= most; i++) {
      const strong = i % bar === 0;
      if (wide * (strong ? bar : 1) < 7) continue;
      c.fillStyle = `rgba(255,255,255,${strong ? 0.12 : 0.045})`; c.fillRect(Math.round(x(i * beat * 60)), 0, 1, h);
    }
    // The number at the playhead, at the right of the row.
    const tell = (r, v) => {
      if (v === null || v === undefined || !Number.isFinite(v)) return;
      const text = tidy(v), wide = c.measureText(text).width;
      c.fillStyle = 'rgba(21,23,28,0.85)'; c.fillRect(w - VALUE, r.y + 2, VALUE, r.h - 4);
      c.fillStyle = muted(r) ? 'rgba(255,255,255,0.4)' : '#e8e8ea'; c.fillText(text, w - wide - 6, r.y + r.h / 2);
    };
    let pts = [], ahead = null, least = [];
    for (const r of rows) {
      if (r.edge) { c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(0, r.y, w, 1); }
      if (!r.wire) {
        ahead = aheadOf(r); pts = [];
        const told = io.drives.traceOf(r.flat), off = muted(r);
        c.fillStyle = r.followed ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.025)'; c.fillRect(0, r.y, w, r.h - 1);
        if (ahead) for (let q = PADX; q <= w - PADX; q++) { const v = ahead(Math.round(start + (q - PADX) / (w - 2 * PADX) * (end - start))); if (v !== null) pts.push([q, v]); }
        else pts = told.filter(([q]) => q >= start && q <= end).map(([q, v]) => [x(q), v]);
        least = pts.length ? [pts.reduce((a, p) => Math.min(a, p[1]), Infinity), pts.reduce((a, p) => Math.max(a, p[1]), -Infinity)] : [];
        c.save(); c.beginPath(); c.rect(0, r.y, w - VALUE, r.h); c.clip();
        c.strokeStyle = off ? 'rgba(255,255,255,0.3)' : OUT; c.lineWidth = r.followed ? 1.8 : 1.4; if (off) c.setLineDash([3, 3]);
        io.drives.line(c, pts, [], r.y + (r.followed ? 6 : 4), r.h - (r.followed ? 12 : 8)); c.setLineDash([]); c.restore();
        if (!pts.length) { c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillText('what it does shows here while it plays', PADX + 4, r.y + r.h / 2); }
        tell(r, ahead ? ahead(f) : told.at(-1)?.[1]);
        continue;
      }
      const n = stepsOf(r.wire.delay), shift = n / 60 / line.seconds * (w - 2 * PADX), sel = picked.has(key(r.wire)), late = deaf(r), off = !!r.wire.mute;
      if (sel) { c.fillStyle = 'rgba(123,216,143,0.1)'; c.fillRect(0, r.y, w, r.h); }
      c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(0, r.y + r.h - 1, w, 1);
      c.save(); c.beginPath(); c.rect(PADX, r.y, w - 2 * PADX, r.h); c.clip();
      // Before it has begun it stands where the movement begins.
      const moved = late ? pts : pts.map(([q, v]) => [q + shift, v]);
      if (!late && shift > 0.5 && pts.length) moved.unshift(...(ahead && start > 0 ? Array.from({ length: Math.ceil(shift) }, (_, q) => [PADX + q, ahead(Math.round(start - n + q / shift * n))]) : [[PADX, pts[0][1]]]));
      c.strokeStyle = off ? 'rgba(255,255,255,0.25)' : sel ? OUT : 'rgba(123,216,143,0.6)'; c.lineWidth = 1.3; if (late || off) c.setLineDash([3, 3]);
      io.drives.line(c, moved, least, r.y + 4, r.h - 8); c.setLineDash([]); c.restore();
      if (n) { // how much later
        const text = late ? `${r.wire.delay} s: live, arrives without a delay for now` : `+${r.wire.delay} s`, wide = c.measureText(text).width, at = late ? PADX + 6 : Math.min(w - wide - 10, PADX + shift + 5);
        c.fillStyle = HOT; if (!late) c.fillRect(PADX + shift, r.y + 3, 1.5, r.h - 7);
        c.fillStyle = 'rgba(21,23,28,0.8)'; c.fillRect(at - 2, r.y + 5, wide + 4, r.h - 11); c.fillStyle = late ? 'rgba(255,255,255,0.55)' : HOT; c.fillText(text, at, r.y + r.h / 2);
      }
    }
    c.fillStyle = HOT; c.fillRect(Math.round(x(f)) - 1, 0, 2, h);
  }

  // ---------------------------------------------------------------- the hand
  const under = (e) => { const y = e.clientY - canvas.getBoundingClientRect().top; return rows.find((r) => y >= r.y && y < r.y + r.h); };
  canvas.addEventListener('pointermove', (e) => { if (!drag) { const r = under(e); canvas.style.cursor = r?.wire && !io.editor().level.locked ? 'ew-resize' : 'default'; } });
  canvas.addEventListener('pointerdown', (e) => {
    const r = under(e);
    if (e.button !== 0 || !r) return;
    e.preventDefault(); canvas.focus({ preventScroll: true });
    if (!r.wire) { if (r.followed) choose(r, e); return; }
    if (e.ctrlKey || e.metaKey || e.shiftKey) { choose(r, e); return; }
    const alone = !picked.has(key(r.wire));
    if (alone) choose(r);
    if (io.editor().level.locked) return;
    const now = inTurn(), mine = now.turn[now.list.indexOf(r)], was = r.wire.delay || 0, x0 = e.clientX, per = io.line().seconds / (canvas.clientWidth - 2 * PADX);
    const delays = now.list.map((q) => q.wire.delay || 0);
    let moved = false;
    drag = r;
    io.hold(e, canvas, (m) => {
      const dx = m.clientX - x0;
      if (!moved && Math.abs(dx) < 3) return;
      moved = true;
      const by = dx * per * (m.shiftKey ? 0.1 : 1), fine = m.shiftKey ? 1000 : 100, snap = (v) => Math.round(v * fine) / fine;
      // The first in the row takes all of them along; any other one spreads them, so that it stays under the hand.
      if (now.list.length === 1 || !mine) { const low = Math.max(-now.base, snap(was + by) - was), up = Math.min(low, DELAY_MOST - Math.max(...delays)); io.setLate(now.list.map((q, i) => [q.wire, round(delays[i] + up)]), false); }
      else lay(now, snap(Math.max(0, was + by - now.base)) / mine, false);
      paint();
    }, () => { drag = null; if (moved) io.setLate(now.list.map((q) => [q.wire, q.wire.delay || 0]), true); else if (!alone) choose(r); sig = ''; draw(); });
  });
  canvas.addEventListener('dblclick', (e) => { const r = under(e); if (r?.at) io.editor().goToFlat(r.at.prefix + r.id); else if (r) io.editor().focus(io.editor().level.prefix + (r.wire ? r.wire.to[0] : r.id)); });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { picked.clear(); draw(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { for (const r of rows) if (r.wire) picked.add(key(r.wire)); draw(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && picked.size && !io.editor().level.locked) { io.setLate(chosen().map((r) => [r.wire, 0]), true); sig = ''; draw(); }
    else return;
    e.preventDefault(); e.stopPropagation();
  });
  const toggle = (open = !UI.motion) => { UI.motion = open; io.keepUI(); io.redraw(); io.shown?.(); };
  button.onclick = () => toggle();
  new ResizeObserver(() => paint()).observe(canvas);
  // The page that comes back after a reload has to be asked again.
  const again = () => { recording = false; if (on()) draw(); };
  // Another project: its nodes have other names.
  const clear = () => { pins.clear(); picked.clear(); sig = ''; };
  return { draw, paint, again, toggle, clear, get open() { return on(); }, get pins() { return [...pins]; }, get rows() { return rows.map(({ kind, id, out, param, title, flat }) => ({ kind, id, out, param, title, flat })); } };
}
