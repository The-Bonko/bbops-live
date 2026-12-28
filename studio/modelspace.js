// bbops live studio — the workspace of a Model: shaping it in the picture (plan/modelling-step-2-28-dec-2026.md).
//
// Inside a Model (a Subnet with kind "model", runtime/src/graph/model.js) the picture becomes the place you work in:
//   - modes, by key: 1 Shape (pick, slide, size, blend), 2 Clay (later: sculpting), 3 Look (only looking and picking);
//   - the nodes step back to a fifth of their strength (they come back under the mouse), the strip of steps stays below;
//   - the part under the mouse lights up in lime with its name and size in cm; a click selects it and its node, a click
//     on nothing lets go, a double click on a Model inside this one goes into it;
//   - in Shape: dragging a part slides it over the part it sits on, so it keeps touching (Shift: along one axis, Ctrl:
//     snap to steps of 5 cm, the middle of another part, the mirror plane); the wheel over the selected part sizes it,
//     Alt + wheel sets its blend; a lime ring at the seam with what it sits on is the blend in the hand (drag outward:
//     softer), and a number typed while dragging is taken with Enter. W or G shows the arrows of the selected part, R
//     turns it by dragging, S hides or shows its size handles (the handles of studio/gizmo.js, which this reuses).
// Every hand writes a slider of a node (x, y, z, width, height, depth, turn, tilt, the blend of an input of a Volume
// Combine), with one step to go back per gesture, so an agent reads and makes the same edits from the graph file.

import { eyeOf, onPlane, plus, turned } from './view3d.js';
import { SHAPE_HANDLES } from '../runtime/src/graph/shapehandles.js';
import { cm, sizeWords, partsOf, placeParams, pick, supportOf, slide, seamOf, snapPlace, ringAround, sdf, normal, pxToUnits, unitsToPx, modelFacts, uprightTo } from './modelparts.js';

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const MODES = [{ key: '1', id: 'shape', word: 'Shape', title: 'Shape (1): pick a part, slide it over the surface, size it with the wheel, blend it with Alt + wheel or the ring' },
  { key: '2', id: 'clay', word: 'Clay', title: 'Clay (2): sculpting by hand comes in a later step', later: true },
  { key: '3', id: 'look', word: 'Look', title: 'Look (3): only looking: turn around it with Alt + drag, pick a part to read its size' }];

// api: active() whether the workspace is open (a Model is the level shown, in the graph, not playing, behind the nodes);
// editor(), def(node), host (the element of the handles), graph (the element of the nodes), frame() (the canvas in the
// host, as gizmo.js has it), view(id) (the camera a node is seen through), now(id, node), set(id, k, v), done(id),
// wired(id, k) whether a wire or a Drive moves that slider, nav(m) (the view camera), building(), changed(on) (the
// workspace opened or closed), redraw() (the handles of gizmo.js).
export function createModelSpace(api) {
  let mode = 'shape', arrows = false, turning = false, sizes = true, was = false, drawing = null;
  let hover = null, drag = null, typed = null, wheelRun = null;
  const svg = sv('svg', { class: 'modelspace' });
  const tag = el('div', { className: 'modeltag', hidden: true });
  const bar = el('div', { className: 'modelbar', hidden: true, role: 'group', ariaLabel: 'Modes of the Model' });
  const busy = el('span', { className: 'cooking', textContent: 'cooking…', hidden: true });
  const look = el('div', { className: 'modellook', hidden: true, role: 'status', ariaLabel: 'Checks of the model' });
  api.host.append(svg, tag, bar, look);
  const buttons = MODES.map((m) => {
    const b = el('button', { type: 'button', disabled: !!m.later, title: m.title }, el('kbd', { textContent: m.key }), el('span', { textContent: m.word }), m.later ? el('small', { textContent: 'later' }) : '');
    b.dataset.mode = m.id; b.onclick = () => setMode(m.id); return b;
  });
  // Draw a part: choose a shape, then click and drag on the model (the drag is its size; Ctrl: it cuts).
  const DRAWN = [['sphere', 'Ball', '<circle cx="12" cy="12" r="7"/>'], ['box', 'Box', '<rect x="5" y="5" width="14" height="14" rx="2"/>'], ['cylinder', 'Cylinder', '<ellipse cx="12" cy="6.5" rx="6.5" ry="2.5"/><path d="M5.5 6.5v11c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-11"/>']];
  const draws = DRAWN.map(([shape, word, icon]) => {
    const b = el('button', { type: 'button', className: 'draw', title: `Draw a ${word.toLowerCase()}: click and drag on the model, the drag is its size (Ctrl when you let go: it cuts in). Again or Escape: stop drawing`, innerHTML: `<svg viewBox="0 0 24 24">${icon}</svg>` });
    b.dataset.shape = shape; b.onclick = () => { drawing = drawing === shape ? null : shape; mode = 'shape'; draw(); }; return b;
  });
  bar.append(...buttons, el('span', { className: 'vdiv' }), ...draws, busy);

  // ---------------------------------------------------------------- what is where
  const F = () => api.frame();
  const parts = () => { const ed = api.editor(), f = F(); return partsOf(ed.graph, (n) => api.def(n), f.w / Math.max(f.h, 1), (id, n) => api.now(id, n)); };
  const eyeFor = (ps) => { const v = ps.length ? api.view(ps[0].id) : null; return v && !v.flat && !v.lost ? eyeOf(v.cam) : null; };
  const toScreen = (f, at) => [f.l + f.w / 2 + (at[0] / 100) * f.h, f.t + f.h / 2 + (at[1] / 100) * f.h];
  const rayAt = (f, eye, p) => eye.ray([((p[0] - f.l - f.w / 2) / f.h) * 100, ((p[1] - f.t - f.h / 2) / f.h) * 100]);
  const local = (e, f) => [e.clientX - f.ox, e.clientY - f.oy];
  const inFrame = (f, p) => p[0] >= f.l && p[0] <= f.l + f.w && p[1] >= f.t && p[1] <= f.t + f.h;
  const nameOf = (p) => p.title || (p.model ? api.editor().graph.nodes[p.id]?.title || 'Model' : p.shape[0].toUpperCase() + p.shape.slice(1));
  function under(e) {
    const f = F(), p = local(e, f);
    if (!inFrame(f, p)) return null;
    const ps = parts(), eye = eyeFor(ps);
    if (!eye) return null;
    const got = pick(ps, rayAt(f, eye, p));
    return got && { ...got, ps, eye, f, p };
  }

  // ---------------------------------------------------------------- drawing
  function outline(p, eye, f) {
    const at = (Q) => { const q = eye.to(Q); return q && toScreen(f, q.at); };
    if (p.shape === 'sphere') {
      // the circle where the rays from the eye touch the ball
      const here = eye.to(p.P); if (!here) return [];
      const ray = eye.ray(here.at), toP = plus(p.P, ray.o, -1), D = Math.hypot(...toP), r = p.h[0];
      const u = ray.flat ? ray.d.map((v) => -v / Math.hypot(...ray.d)) : toP.map((v) => v / D);
      const near = ray.flat || D <= r ? p.P : plus(p.P, u, -(r * r) / D), rt = ray.flat || D <= r ? r : (r * Math.sqrt(D * D - r * r)) / D;
      const a0 = Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [0, u[2], -u[1]], la = Math.hypot(...a0), A = a0.map((v) => v / la);
      const B = [u[1] * A[2] - u[2] * A[1], u[2] * A[0] - u[0] * A[2], u[0] * A[1] - u[1] * A[0]], pts = [];
      for (let k = 0; k <= 64; k++) { const t = (k / 64) * 2 * Math.PI, q = at(plus(plus(near, A, rt * Math.cos(t)), B, rt * Math.sin(t))); if (q) pts.push(q); }
      return [pts];
    }
    const spec = SHAPE_HANDLES[p.shape]?.outline ? SHAPE_HANDLES[p.shape] : SHAPE_HANDLES.box;
    return spec.outline(p.h, p.param).map((line) => line.map((v) => at(plus(p.P, turned(v, p.turn)))).filter(Boolean));
  }
  const path = (pts, close) => (pts.length ? `M ${pts.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join(' L ')}${close ? ' Z' : ''}` : '');
  let drawn = '';
  function draw() {
    const on = api.active();
    if (on !== was) { was = on; api.changed(on); document.getElementById('work')?.classList.toggle('modelspace', on); if (!on) { hover = null; drag = null; } }
    bar.hidden = !on; busy.hidden = !(on && api.building()); look.hidden = !on || mode !== 'look';
    if (!on) { if (drawn) { svg.replaceChildren(); tag.hidden = true; drawn = ''; } return; }
    for (const b of buttons) b.classList.toggle('on', b.dataset.mode === mode);
    for (const b of draws) { b.classList.toggle('on', b.dataset.shape === drawing); b.hidden = mode !== 'shape'; }
    api.graph.classList.toggle('drawing', !!drawing && mode === 'shape');
    const f = F();
    bar.style.left = `${f.l + f.w / 2}px`; bar.style.top = `${f.t + 10}px`;
    const ps = parts(), eye = eyeFor(ps), sel = api.editor().selected, key = JSON.stringify([ps.map((p) => [p.id, p.own, p.P, p.h, p.turn, p.blend, p.op]), eye && [eye.look], f.l, f.t, f.w, f.h, hover?.id, sel, mode, drawing, drag && [drag.kind, drag.id, drag.r, drag.cut], typed]);
    if (key === drawn) return;
    drawn = key;
    if (mode === 'look') drawLook(f);
    svg.replaceChildren();
    if (!eye) return;
    const add = (pts, cls, close) => { const d = path(pts, close); if (d) svg.append(sv('path', { d, class: cls })); };
    // the part under the mouse, in lime; the selected one as a thin line when the mouse is elsewhere
    for (const p of ps) {
      const lit = hover?.id === p.id && (!drag || drag.id === p.id), chosen = p.id === sel;
      if (!lit && !(chosen && mode === 'look')) continue;
      for (const line of outline(p, eye, f)) add(line, lit ? 'mpart lit' : 'mpart', p.shape === 'sphere');
    }
    // a part being drawn: its rim on the surface, as large as the drag
    if (drag?.kind === 'draw' && drag.r > 0) add(ringAround(drag.Q0, drag.N, drag.r).map((Q) => { const q = eye.to(Q); return q && toScreen(f, q.at); }).filter(Boolean), drag.cut ? 'mpart cut' : 'mpart lit', true);
    // the blend in the hand: a ring at the seam of the selected part with what it sits on
    const ring = mode === 'shape' && ringOf(ps, eye, f);
    if (ring) {
      const d = path(ring.pts, true), g = sv('g', { class: `mring${drag?.kind === 'blend' ? ' on' : ''}` });
      // (the band that takes a press: 14 px, 44 on a touch screen, but never over the middle of a small part, which slides)
      const rpx = ring.pts.reduce((a, q) => a + Math.hypot(q[0] - ring.c[0], q[1] - ring.c[1]), 0) / ring.pts.length, wide = matchMedia('(pointer: coarse)').matches ? 44 : 14;
      g.append(sv('path', { d, class: 'mring-hit', style: `stroke-width: ${Math.max(6, Math.min(wide, rpx * 0.8)).toFixed(1)}px` }), sv('path', { d, class: 'mring-line' }));
      const t = sv('title'); t.textContent = `Blend of ${nameOf(ring.p)} with ${nameOf(ring.on)}: ${cm(ring.units)}. Drag outward for a softer seam, inward for a harder one; Alt + wheel over the part does the same`; g.append(t);
      g.addEventListener('pointerdown', (e) => startBlend(e, ring));
      svg.append(g);
    }
  }
  // The ring of the selected part: only for a part with an op of its own on its input (union, subtract, …).
  function ringOf(ps, eye, f) {
    const sel = api.editor().selected, p = ps.find((q) => q.id === sel && !q.model);
    if (!p || !p.op || !p.of || api.wired(p.of, 'blend' + p.input)) return null;
    const on = supportOf(ps, p)?.part, seam = seamOf(p, on);
    if (!seam) return null;
    const c = eye.to(seam.K), px = c ? (c.s * f.h) / 100 : 0;
    // (10 px outside the seam and half the blend: where the part does not cover it, so a press on the part slides it)
    const units = pxToUnits(p.blend, f.css[1]), r = seam.r + units * 0.5 + 12 / Math.max(px, 1e-6);
    const pts = ringAround(seam.K, seam.N, r).map((Q) => { const q = eye.to(Q); return q && toScreen(f, q.at); }).filter(Boolean);
    return pts.length > 8 && c ? { p, on, units, pts, c: toScreen(f, c.at), px, r } : null;
  }
  function say(text, e) {
    if (!text) { tag.hidden = true; tag.textContent = ''; return; }
    const f = F(), p = e ? local(e, f) : null;
    tag.textContent = text; tag.hidden = false;
    if (p) { tag.style.left = `${p[0] + 16}px`; tag.style.top = `${p[1] + 18}px`; }
  }
  // The checks of Look (modelparts.js, checkModel): a line each, and the sentence an agent reads (tools/agent.mjs model).
  function drawLook(f) {
    const { checks } = facts(f);
    look.style.left = `${f.l + f.w - 12}px`; look.style.top = `${f.t + 52}px`;
    look.replaceChildren(el('b', { textContent: 'Look' }), ...checks.list.map((c) => el('div', { className: c.ok ? 'ok' : 'no', title: c.words }, el('i', { textContent: c.ok ? '✓' : '!' }), el('span', { textContent: c.name }), el('small', { textContent: c.words }))));
    look.dataset.sentence = checks.sentence();
  }
  const facts = (f = F()) => modelFacts(api.editor().graph, (n) => api.def(n), f.w / Math.max(f.h, 1), { outer: api.outer(), hpx: f.css[1], now: (id, n) => api.now(id, n) });
  const words = (p) => `${nameOf(p)} · ${sizeWords(p)}${p.op ? ` · ${p.op}${p.blend != null ? ' ' + cm(pxToUnits(p.blend, F().css[1])) : ''}` : ''}`;

  // ---------------------------------------------------------------- the hands
  function setMode(m) { if (MODES.find((x) => x.id === m && !x.later)) { mode = m; drag = null; api.redraw(); draw(); } }
  // Slide a part: its middle moves with the mouse in the plane of the screen and back onto the surface it sits on.
  function startSlide(e, got) {
    const p = got.part, n = api.editor().graph.nodes[p.id], on = supportOf(got.ps, p);
    const grip = onPlane(rayAt(got.f, got.eye, got.p), p.P, got.eye.look);
    if (!grip || p.model || !n) return false;
    drag = { kind: turning ? 'turn' : 'slide', id: p.id, p, P0: p.P, grip, on: on?.part || null, d0: on ? sdf(on.part, p.P) : 0, at: [e.clientX, e.clientY], t0: { ...p.turn }, moved: false };
    return true;
  }
  function moveSlide(e) {
    const f = F(), ps = parts(), eye = eyeFor(ps), d = drag;
    if (!eye) return;
    if (d.kind === 'turn') {
      const dx = e.clientX - d.at[0], dy = e.clientY - d.at[1], step = (v) => (e.ctrlKey ? Math.round(v / 15) * 15 : Math.round(v * 10) / 10);
      write(d.id, { turn: step(d.t0.turn + dx * 0.5), tilt: step(Math.max(-180, Math.min(180, d.t0.tilt + dy * 0.5))) });
      say(`turn ${Math.round(d.t0.turn + dx * 0.5)}° · tilt ${Math.round(d.t0.tilt + dy * 0.5)}°${e.ctrlKey ? ' · steps of 15°' : ''}`, e);
      return;
    }
    const now = onPlane(rayAt(f, eye, local(e, f)), d.P0, eye.look);
    if (!now) return;
    let delta = plus(now, d.grip, -1), Q, note = d.on ? `slides over ${nameOf(d.on)}` : 'moves with the screen';
    if (e.shiftKey) { const i = [0, 1, 2].reduce((a, b) => (Math.abs(delta[b]) > Math.abs(delta[a]) ? b : a), 0); delta = delta.map((v, k) => (k === i ? v : 0)); Q = plus(d.P0, delta); note = `along ${'xyz'[i]}`; }
    else Q = slide(d.P0, delta, d.on, d.d0);
    if (e.ctrlKey) { const s = snapPlace(Q, ps, d.id); Q = s.Q; note += s.why.length ? ` · ${s.why.join(', ')}` : ' · steps of 5 cm'; }
    write(d.id, placeParams(Q, f.w / f.h));
    say(`x ${cm(Q[0])} · y ${cm(-Q[1])} · z ${cm(Q[2])} · ${note}`.replace(/(\d) (cm|mm) ·/g, '$1 $2 ·'), e);
  }
  // Write what a hand gives, slider by slider (not those a wire or a Drive moves).
  function write(id, patch) {
    for (const [k, v] of Object.entries(patch)) if (Number.isFinite(v) && !api.wired(id, k)) api.set(id, k, Math.round(v * 100) / 100);
    drag && (drag.moved = true);
  }
  function startBlend(e, ring) {
    if (e.button !== 0 || e.altKey) return;
    e.preventDefault(); e.stopPropagation();
    // The part in front of the ring wins: a press on it slides it.
    const got = mode === 'shape' ? under(e) : null;
    if (got && drawing) { if (startDraw(e, got)) try { svg.setPointerCapture(e.pointerId); } catch { /* gone */ } return; }
    if (got?.part.id === ring.p.id) {
      if (startSlide(e, got)) try { svg.setPointerCapture(e.pointerId); } catch { /* gone */ }
      return;
    }
    try { svg.setPointerCapture(e.pointerId); } catch { /* gone */ }
    const f = F(), p = local(e, f);
    drag = { kind: 'blend', id: ring.p.of, k: 'blend' + ring.p.input, p: ring.p, c: ring.c, px: ring.px, u0: ring.units, r0: Math.hypot(p[0] - ring.c[0], p[1] - ring.c[1]), moved: false };
    typed = null;
    say(`blend ${cm(ring.units)}`, e);
    draw();
  }
  function moveBlend(e) {
    const f = F(), p = local(e, f), d = drag, r = Math.hypot(p[0] - d.c[0], p[1] - d.c[1]);
    let u = Math.max(0, d.u0 + ((r - d.r0) / Math.max(d.px, 1e-6)) * 2);
    if (e.ctrlKey) u = Math.round(u * 2) / 2;
    if (typed != null && typed !== '') u = +typed || 0;
    write(d.id, { [d.k]: unitsToPx(u, f.css[1]) });
    say(typed != null ? `blend = ${typed}▍ cm  Enter` : `blend ${cm(u)}${e.ctrlKey ? ' · steps of 5 mm' : ''}`, e);
  }
  // Draw a part: from the place on the surface where the press was, as large as the drag.
  function startDraw(e, got) {
    const N = normal(got.part, got.Q), c = got.eye.to(got.Q);
    if (!c) return false;
    drag = { kind: 'draw', id: null, Q0: got.Q, N, on: got.part, c: toScreen(got.f, c.at), px: (c.s * got.f.h) / 100, r: 0, cut: false, moved: false };
    return true;
  }
  function moveDraw(e) {
    const f = F(), p = local(e, f), d = drag;
    d.r = Math.hypot(p[0] - d.c[0], p[1] - d.c[1]) / Math.max(d.px, 1e-6);
    if (e.ctrlKey) d.r = Math.round(d.r * 2) / 2;
    d.cut = e.ctrlKey || e.metaKey;
    say(`${drawing === 'sphere' ? 'Ball' : drawing[0].toUpperCase() + drawing.slice(1)} ⌀ ${cm(2 * d.r)} · ${d.cut ? 'cuts in' : 'adds (Ctrl: cuts in)'}`, e);
    draw();
  }
  // What a drawn part is: its shape, its middle a little out of the surface (in, for a cut), stood up along the surface.
  function made(d) {
    const f = F(), r = d.r, C = plus(d.Q0, d.N, d.cut ? -r * 0.15 : r * 0.15), turn = uprightTo(d.N), colour = d.on.param('colour');
    const size = drawing === 'sphere' ? { width: 2 * r, height: 2 * r, depth: 2 * r } : drawing === 'box' ? { width: 2 * r, height: r, depth: 2 * r } : { width: 2 * r, height: r, depth: 2 * r };
    const params = { shape: drawing, ...placeParams(C, f.w / f.h), ...size, ...(drawing === 'sphere' ? {} : turn), ...(colour ? { colour } : {}) };
    for (const [k, v] of Object.entries(params)) if (typeof v === 'number') params[k] = Math.round(v * 100) / 100;
    return { node: { type: 'shape3d', params }, how: { op: d.cut ? 'subtract' : 'union', blend: Math.round(unitsToPx(r * 0.3, f.css[1]) * 10) / 10, near: d.on.of || null } };
  }
  function end(cancel = false) {
    const d = drag; drag = null; typed = null;
    if (!d) return;
    if (d.kind === 'draw') {
      if (!cancel && d.r >= 0.5) { const { node, how } = made(d), got = api.addPart(node, how); if (got) api.editor().select(got.id); else say('Every input of the Volume Combine is taken: add a Volume Combine for more parts'); }
      say(''); draw(); return;
    }
    if (d.kind === 'copy') {
      const n = api.editor().graph.nodes[d.id]; say('');
      if (!cancel && d.moved && n) {
        const copy = structuredClone(n); delete copy.x; delete copy.y;
        write(d.id, placeParams(d.P0, F().w / F().h)); api.done(d.id);
        const made = api.addPart(copy, { op: d.p.op || 'union', blend: d.p.blend ?? 20, near: d.p.of });
        if (made) api.editor().select(made.id); else say('Every input of the Volume Combine is taken: add a Volume Combine for more parts');
      } else if (d.moved) { write(d.id, placeParams(d.P0, F().w / F().h)); api.done(d.id); }
      draw(); return;
    }
    if (cancel && d.moved) { if (d.kind === 'blend') write(d.id, { [d.k]: unitsToPx(d.u0, F().css[1]) }); else if (d.kind === 'turn') write(d.id, { turn: d.t0.turn, tilt: d.t0.tilt }); else write(d.id, placeParams(d.P0, F().w / F().h)); }
    if (d.moved) api.done(d.id);
    say(''); draw();
  }
  // The wheel over the selected part: its size (all three as much), with Alt its blend. One step back per run of the wheel.
  function wheel(e, got) {
    const p = got.part, ed = api.editor();
    if (p.model || p.id !== ed.selected) return false;
    const f = F(), k = Math.exp(-(e.deltaY || 0) * (e.deltaMode === 1 ? 0.05 : 0.0015));
    if (e.altKey) {
      if (!p.op || !p.of || api.wired(p.of, 'blend' + p.input)) return false;
      const u = Math.max(0, pxToUnits(p.blend, f.css[1]) - (e.deltaY || 0) * (e.deltaMode === 1 ? 0.3 : 0.01));
      api.set(p.of, 'blend' + p.input, Math.round(unitsToPx(u, f.css[1]) * 100) / 100);
      say(`blend ${cm(u)}`, e);
      runOf(p.of);
    } else {
      const patch = {}, own = p.shape === 'sphere' ? ['width'] : ['width', 'height', 'depth']; // (a ball is as wide as it is high)
      for (const [i, key] of ['width', 'height', 'depth'].entries()) if (own.includes(key)) patch[key] = Math.max(0.5, p.h[i] * 2 * k);
      for (const [key, v] of Object.entries(patch)) if (!api.wired(p.id, key)) api.set(p.id, key, Math.round(v * 100) / 100);
      say(`${nameOf(p)} · ${sizeWords({ ...p, h: p.h.map((v) => Math.max(0.25, v * k)) })}`, e);
      runOf(p.id);
    }
    return true;
  }
  function runOf(id) {
    if (wheelRun && wheelRun.id !== id) { clearTimeout(wheelRun.t); api.done(wheelRun.id); }
    clearTimeout(wheelRun?.t);
    wheelRun = { id, t: setTimeout(() => { const w = wheelRun; wheelRun = null; if (w) api.done(w.id); say(''); }, 350) };
  }

  // ---------------------------------------------------------------- events
  // The empty graph over the picture: what lies between the nodes (as studio.js reads it for the Pointer).
  const empty = (t) => t === api.graph || ['world', 'nodes', 'frames', 'wires'].some((k) => t.classList?.contains(k));
  const mine = (e) => api.active() && empty(e.target);
  const mineOrRing = (e) => api.active() && (empty(e.target) || !!e.target.closest?.('.modelspace .mring'));
  api.graph.addEventListener('pointermove', (e) => {
    if (drag) return;
    if (!mine(e) || e.buttons) { if (hover) { hover = null; say(''); draw(); } return; }
    const got = under(e);
    if ((got?.part.id ?? null) !== (hover?.id ?? null)) { hover = got ? { id: got.part.id } : null; draw(); }
    if (got) say(words(got.part), e); else if (!wheelRun) say('');
  }, true);
  api.graph.addEventListener('pointerleave', () => { if (!drag && hover) { hover = null; say(''); draw(); } });
  api.graph.addEventListener('pointerdown', (e) => {
    if (!mine(e) || e.button !== 0 || e.altKey || e.metaKey) return; // (Alt: the view camera, studio.js)
    const got = under(e);
    e.preventDefault(); e.stopImmediatePropagation();
    api.graph.focus({ preventScroll: true });
    if (!got) { if (api.editor().selected) api.editor().deselect(); return; }
    if (mode === 'shape' && drawing) { if (startDraw(e, got)) try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } return; }
    if (api.editor().selected !== got.part.id) api.editor().select(got.part.id);
    if (mode === 'shape' && startSlide(e, got)) { try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } }
    draw();
  }, true);
  // Alt + drag on the selected part copies it, and the copy slides from there; Alt + drag anywhere else turns the view
  // (studio.js). On window: before that Alt + drag of the view.
  addEventListener('pointerdown', (e) => {
    if (!e.altKey || e.button !== 0 || !mineOrRing(e) || mode !== 'shape' || drawing) return;
    const got = under(e), p = got?.part, ed = api.editor(), n = p && ed.graph.nodes[p.id];
    if (!p || p.model || p.id !== ed.selected || !n || p.role !== 'part') return;
    e.preventDefault(); e.stopImmediatePropagation();
    // the part itself goes along with the hand; where it is let go a copy lands, and the part goes back (end)
    if (startSlide(e, got)) { drag.kind = 'copy'; try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } }
    say(`a copy of ${nameOf(p)}`, e); draw();
  }, true);
  const moveAny = (e) => { if (!drag || pair) return; e.stopImmediatePropagation(); if (drag.kind === 'blend') moveBlend(e); else if (drag.kind === 'draw') moveDraw(e); else moveSlide(e); };
  const upAny = (e) => { if (!drag) return; e.stopImmediatePropagation(); end(); };
  for (const t of [api.graph, svg]) { t.addEventListener('pointermove', moveAny, true); t.addEventListener('pointerup', upAny, true); t.addEventListener('pointercancel', () => end(true), true); }
  api.graph.addEventListener('dblclick', (e) => {
    if (!mine(e)) return;
    const got = under(e);
    if (!got) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (got.part.model) api.editor().enter(got.part.id);
  }, true);
  // Two fingers on the picture: the view turns with their middle and comes nearer with a pinch (the view camera of
  // viewcam.js). A part in the hand of the first finger lets go of it, back where it was.
  const touches = new Map(); let pair = null;
  const mid = () => { const [a, b] = [...touches.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
  addEventListener('pointerdown', (e) => { // (on window: before the press of one finger on the graph below)
    if (e.pointerType !== 'touch' || !api.active() || !api.graph.contains(e.target)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2 && !pair && mine(e)) {
      if (drag) end(true);
      const m = mid(); pair = { x: m.x, y: m.y, d: m.d };
      api.nav({ phase: 'start', button: 0, x: m.x, y: m.y });
      e.preventDefault(); e.stopImmediatePropagation();
    }
  }, true);
  api.graph.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || !touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!pair || touches.size < 2) return;
    e.stopImmediatePropagation();
    const m = mid(), k = m.d > 8 && pair.d > 8 ? Math.log(m.d / pair.d) : 0;
    if (Math.abs(k) > 0.015) {
      // a pinch: nearer by as much, and the turn starts again from here (it turns from where it began)
      api.nav({ phase: 'end', button: 0 }); api.nav({ phase: 'wheel', pinch: true, deltaY: -100 * k, x: m.x, y: m.y }); api.nav({ phase: 'start', button: 0, x: m.x, y: m.y });
      Object.assign(pair, { x: m.x, y: m.y, d: m.d });
    } else api.nav({ phase: 'move', button: 0, dx: m.x - pair.x, dy: m.y - pair.y, x: pair.x, y: pair.y });
  }, true);
  const lift = (e) => { if (e.pointerType !== 'touch') return; touches.delete(e.pointerId); if (pair && touches.size < 2) { api.nav({ phase: 'end', button: 0 }); pair = null; e.stopImmediatePropagation(); } };
  api.graph.addEventListener('pointerup', lift, true); api.graph.addEventListener('pointercancel', lift, true);
  // The wheel: over the selected part its size (or with Alt its blend); elsewhere on the picture the view camera comes
  // nearer, as it does over the picture without nodes. (On window, before the Alt + wheel of the view in studio.js.)
  addEventListener('wheel', (e) => {
    if (!mineOrRing(e) || e.ctrlKey) return;
    const got = under(e);
    if (got && mode === 'shape' && wheel(e, got)) { e.preventDefault(); e.stopImmediatePropagation(); draw(); return; }
    if (e.altKey) return; // (the Alt + wheel of the view)
    e.preventDefault(); e.stopImmediatePropagation();
    api.nav({ phase: 'wheel', deltaY: e.deltaY, deltaX: e.deltaX, pinch: false, line: e.deltaMode === 1, deltaMode: e.deltaMode, shift: e.shiftKey, alt: false, x: e.clientX, y: e.clientY });
  }, { capture: true, passive: false });
  // The keys of the workspace, while it is open and nothing is typed into.
  addEventListener('keydown', (e) => {
    if (!api.active() || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    const key = e.key.toLowerCase();
    if (drag?.kind === 'blend' && (/^[0-9.]$/.test(e.key) || e.key === 'Backspace' || e.key === 'Enter' || e.key === 'Escape')) {
      if (e.key === 'Escape') end(true);
      else if (e.key === 'Enter') { if (typed) { write(drag.id, { [drag.k]: unitsToPx(+typed || 0, F().css[1]) }); } end(); }
      else { typed = e.key === 'Backspace' ? (typed || '').slice(0, -1) : (typed || '') + e.key; say(`blend = ${typed}▍ cm  Enter`); }
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (drag && e.key === 'Escape') { end(true); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (drawing && e.key === 'Escape') { drawing = null; draw(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.altKey) return;
    // Escape: let go of the part, and with nothing selected back out of the Model (wherever the focus is: after a press
    // in the picture it may be on the ring)
    if (e.key === 'Escape') { if (api.editor().selected) api.editor().deselect(); else api.editor().leave(); e.preventDefault(); e.stopImmediatePropagation(); draw(); return; }
    const m = MODES.find((x) => x.key === e.key);
    if (m) { if (!m.later) setMode(m.id); }
    else if (key === 'w' || key === 'g') { arrows = !arrows; turning = false; api.redraw(); }
    else if (key === 'r') { turning = !turning; arrows = false; api.redraw(); say(turning ? 'Turn: drag a part (Ctrl: steps of 15°), R again to slide' : ''); }
    else if (key === 's' && !e.shiftKey) { sizes = !sizes; api.redraw(); }
    else return;
    e.preventDefault(); e.stopImmediatePropagation(); draw();
  }, true);

  return {
    draw,
    get mode() { return mode; }, setMode,
    // what gizmo.js shows of the selected part in the workspace: the arrows only on demand (W, G), its size handles
    // unless S hid them, and no ring at every other shape (the hover does that here)
    arrows: () => api.active() && mode === 'shape' && arrows,
    sizes: () => !api.active() || (mode === 'shape' && sizes),
    get turning() { return turning; }, get drawing() { return drawing; }, setDrawing(shape) { drawing = shape; mode = 'shape'; draw(); },
    get busy() { return !!drag; },
    parts, facts, // (for the tests)
    // where a part is on the screen (its middle, in pixels of the window), for the tests
    screenOf(id) { const ps = parts(), eye = eyeFor(ps), p = ps.find((q) => q.id === id), f = F(), q = p && eye?.to(p.P); return q ? toScreen(f, q.at).map((v, i) => v + (i ? f.oy : f.ox)) : null; },
    ring: () => { const ps = parts(), eye = eyeFor(ps), f = F(), r = eye && ringOf(ps, eye, f); if (!r) return null; const m = eye.to(r.p.P), mc = m ? toScreen(f, m.at) : r.c, far = r.pts.reduce((a, q) => (Math.hypot(q[0] - mc[0], q[1] - mc[1]) > Math.hypot(a[0] - mc[0], a[1] - mc[1]) ? q : a)); return { c: [r.c[0] + f.ox, r.c[1] + f.oy], at: [far[0] + f.ox, far[1] + f.oy], units: r.units }; }, // (at: the point of the ring furthest from the part, where it is not behind it)
    hovered: () => hover?.id ?? null, label: () => (tag.hidden ? '' : tag.textContent),
  };
}
