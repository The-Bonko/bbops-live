// bbops live studio — the view camera: how the picture is looked at while you work, apart from the Camera node.
//
// The viewport of the studio looks through a camera of its own, as in Blender, Houdini or Maya. It is not in the graph:
// it has no keys, makes no undo steps and does not change how the saved work looks. An export, the Player and a render
// read the graph itself and so always look through the Camera node. Until you navigate the viewport shows what the
// Camera node shows; from the first move on it shows the view camera, and the corner of the picture says so:
//   Back to Camera    the picture of the Camera node again
//   Set Camera here   the Camera node takes this view (one undo step)
//   lock              navigating moves the Camera node itself, as the studio did before this camera came
// It works in a 3D graph without a Camera node too (straight from the front, as such a graph looks).
//
// How it is shown: the page gets a copy of the graph (viewed() in studio.js) in which every Camera stands at the numbers
// of the view camera, as a "free" camera (a place and a way to look), with its keys, Drives, wires and hand put to sleep.
// A graph without a Camera gets one in the copy, as the camera of the project. The first move builds that copy once;
// after it the numbers go along as plain values ('set'), so a drag does not build.
//
// The pose: pos, where the camera stands, and turn, tilt, roll, the way it looks (the rows of view3d.js), in % of the
// canvas height from the middle of the canvas (x right, y down, z towards you); lens, how far the picture plane is
// (the "lens" of a free Camera), zoom, flat (no vanishing point) and dist, how far in front of it the middle of the
// view lies, which it turns around when nothing is under the mouse.
//
// The sums are plain functions (exported for tools/viewcam.mjs); createViewCam(api) is the part that lives in the page.

import { dot, plus, rowsOf } from './view3d.js';

export const VIEW_ID = 'studioview'; // the Camera a graph without one gets in the copy (no '__': GLSL keeps names with two in a row for itself)
const rad = (d) => ((+d || 0) * Math.PI) / 180;
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

// (rowsOf: the rows of a camera that turns, tilts and rolls, view3d.js; exported here too for tools/viewcam.mjs)
export { rowsOf };
const toCam = (R, v) => [dot(R[0], v), dot(R[1], v), dot(R[2], v)];
const fromCam = (R, v) => [0, 1, 2].map((i) => R[0][i] * v[0] + R[1][i] * v[1] + R[2][i] * v[2]);

// A pose from the numbers of a Camera (orbit or free), or from none: straight from the front, without a vanishing point.
export function poseOf(cam) {
  if (!cam) return { pos: [0, 0, 200], turn: 0, tilt: 0, roll: 0, lens: 200, zoom: 1, flat: true, dist: 200 };
  const c = { mode: 'orbit', turn: 30, tilt: 20, roll: 0, distance: 200, zoom: 1, projection: 'perspective', right: 0, up: 0, back: 200, lens: 200, ortho: 'off', ...cam };
  const turn = +c.turn || 0, tilt = +c.tilt || 0, roll = +c.roll || 0, zoom = Math.max(+c.zoom || 1, 0.0001);
  if (c.mode === 'free') return { pos: [+c.right || 0, -(+c.up || 0), +c.back || 0], turn, tilt, roll, lens: Math.max(+c.lens || 200, 1), zoom, flat: c.ortho === 'on', dist: Math.max(+c.lens || 200, 1) };
  const far = Math.max(+c.distance || 200, 1), R = rowsOf({ turn, tilt, roll });
  return { pos: scale(R[2], far), turn, tilt, roll, lens: far, zoom, flat: c.projection === 'flat', dist: far };
}
// The numbers of a free Camera that looks as the pose does.
export function paramsOf(p) {
  return { mode: 'free', turn: p.turn, tilt: p.tilt, roll: p.roll, right: p.pos[0], up: -p.pos[1], back: p.pos[2], lens: p.lens, zoom: p.zoom, ortho: p.flat ? 'on' : 'off', projection: p.flat ? 'flat' : 'perspective', hand: 'off' };
}
// The numbers of the Camera node for "Set Camera here": an orbit camera stays one while the view still turns around the
// middle of the canvas (its line of sight goes through it); else it becomes a free camera. lim(k, v): the limits of a slider.
export function cameraHere(p, mode, lim = (k, v) => v) {
  const R = rowsOf(p), look = scale(R[2], -1), along = -dot(p.pos, look), off = len(plus(p.pos, look, along));
  if (mode !== 'free' && along > 1 && off < 0.05) {
    const distance = lim('distance', along);
    return { turn: lim('turn', wrap(p.turn)), tilt: lim('tilt', p.tilt), roll: lim('roll', wrap(p.roll)), distance, zoom: lim('zoom', p.flat ? p.zoom : (p.zoom * p.lens) / distance), projection: p.flat ? 'flat' : 'perspective' };
  }
  const q = paramsOf(p);
  return { mode: 'free', turn: lim('turn', wrap(q.turn)), tilt: lim('tilt', q.tilt), roll: lim('roll', wrap(q.roll)), right: lim('right', q.right), up: lim('up', q.up), back: lim('back', q.back), lens: lim('lens', q.lens), zoom: lim('zoom', q.zoom), ortho: q.ortho };
}

// The line in space that is seen at a place on the screen (in % of the canvas height from the middle): { o, d }, d of
// length 1, and the place where it meets the plane at distance w in front of the camera (w along the line of sight).
export function rayOf(p, s) {
  const R = rowsOf(p);
  if (p.flat) return { o: plus(p.pos, fromCam(R, [s[0] / p.zoom, s[1] / p.zoom, 0])), d: scale(R[2], -1), at: (w) => plus(plus(p.pos, fromCam(R, [s[0] / p.zoom, s[1] / p.zoom, 0])), R[2], -w) };
  const v = fromCam(R, [s[0] / p.zoom, s[1] / p.zoom, -p.lens]), n = len(v);
  return { o: p.pos, d: scale(v, 1 / n), at: (w) => plus(p.pos, v, w / p.lens) };
}
// Where a place in space is on the screen: { s, w } (w: how far in front of the camera), or null behind it.
export function screenOf(p, P) {
  const v = toCam(rowsOf(p), plus(P, p.pos, -1)), w = -v[2];
  if (p.flat) return { s: [v[0] * p.zoom, v[1] * p.zoom], w };
  if (w <= 1e-6) return null;
  const k = (p.zoom * p.lens) / w;
  return { s: [v[0] * k, v[1] * k], w };
}
// How far in front of the camera a place lies (along the line of sight).
const depthOf = (p, P) => -dot(rowsOf(p)[2], plus(P, p.pos, -1));
// The middle of the view: what it turns around when nothing is under the mouse.
export const middleOf = (p) => plus(p.pos, rowsOf(p)[2], -p.dist);

// Turn around a place P: P stays where it is on the screen (its place as the camera sees it does not change).
export function orbit(p, P, dTurn, dTilt) {
  const c = toCam(rowsOf(p), plus(P, p.pos, -1));
  const q = { ...p, turn: wrap(p.turn + dTurn), tilt: clamp(p.tilt + dTilt, -90, 90) };
  return { ...q, pos: plus(P, fromCam(rowsOf(q), c), -1), dist: Math.max(1, -c[2]) };
}
// How a drag turns the view: as in Blender (turntable, as if you hold the world), the front follows the hand: right
// turns it to the right, down shows more of the top. "Invert orbit" in the camera bar flips both, kept per browser in
// localStorage bbops.orbitInvert (B, 30 Dec: the view went the other way round of what he expected). dx, dy in pixels.
export const ORBIT_KEY = 'bbops.orbitInvert';
export const orbitInverted = () => { try { return globalThis.localStorage?.getItem(ORBIT_KEY) === '1'; } catch { return false; } };
export const setOrbitInverted = (on) => { try { globalThis.localStorage?.setItem(ORBIT_KEY, on ? '1' : '0'); } catch { /* (private mode) */ } };
export function orbitBy(dx, dy, k = 0.4) { const f = orbitInverted() ? -1 : 1; return [f * dx * k, -f * dy * k]; }
// Look around from where it stands (a free camera, a drag with the right button).
export const look = (p, dTurn, dTilt) => ({ ...p, turn: wrap(p.turn + dTurn), tilt: clamp(p.tilt + dTilt, -90, 90) });
// Move sideways with the screen: ds (in % of the canvas height) at the depth w moves along with the mouse.
export function pan(p, ds, w) {
  const k = p.flat ? 1 / p.zoom : Math.max(w, 1) / (p.zoom * p.lens);
  return { ...p, pos: plus(p.pos, fromCam(rowsOf(p), [ds[0] * k, ds[1] * k, 0]), -1) };
}
// Nearer (k < 1) or further (k > 1) towards a place T on the screen at s: T stays under the mouse. Flat: the zoom.
export function dolly(p, T, s, k) {
  if (p.flat) {
    const zoom = clamp(p.zoom / k, 0.001, 1000), R = rowsOf(p), v = toCam(R, plus(T, p.pos, -1));
    const shift = [v[0] - (s[0] / zoom), v[1] - (s[1] / zoom), 0];
    return { ...p, zoom, pos: plus(p.pos, fromCam(R, shift)) };
  }
  const away = len(plus(p.pos, T, -1)), to = Math.max(away * k, 0.5);
  return { ...p, pos: plus(T, plus(p.pos, T, -1), to / Math.max(away, 1e-6)), dist: Math.max(1, p.dist * (to / Math.max(away, 1e-6))) };
}
// Fly: forward along where it looks, sideways and up in the world (y is down in this space).
export function fly(p, forward, side, rise) {
  const R = rowsOf(p);
  return { ...p, pos: plus(plus(plus(p.pos, R[2], -forward), R[0], side), [0, -1, 0], rise) };
}
// A view from the front, the top or the side, around the middle it looks at now.
export const VIEWS = { front: { turn: 0, tilt: 0 }, top: { turn: 0, tilt: -90 }, side: { turn: -90, tilt: 0 } };
export function viewFrom(p, name) {
  const mid = middleOf(p), q = { ...p, ...VIEWS[name], roll: 0 };
  return { ...q, pos: plus(mid, rowsOf(q)[2], p.dist) };
}
// Flat or with a vanishing point: what is at the middle of the view stays as large.
export function setFlat(p, flat) {
  if (!!p.flat === !!flat) return p;
  return flat ? { ...p, flat: true, zoom: (p.zoom * p.lens) / Math.max(p.dist, 1) } : { ...p, flat: false, zoom: (p.zoom * Math.max(p.dist, 1)) / p.lens };
}
// The whole of a ball (C, r) in view, from the way it looks now.
export function frameOn(p, C, r) {
  r = Math.max(r, 1);
  if (p.flat) { const zoom = 50 / (r * 1.25), dist = Math.max(p.dist, r * 3); return { ...p, zoom, dist, pos: plus(C, rowsOf(p)[2], dist) }; }
  const half = Math.atan(50 / (p.zoom * p.lens)), dist = (r * 1.15) / Math.sin(half);
  return { ...p, dist, pos: plus(C, rowsOf(p)[2], dist) };
}

// What lies under a place on the screen: the nearest of the things whose shape the studio knows (a ball, or a box that
// turns), else the plane through the middle of the view. things: [{ P, r } or { P, box: [hx, hy, hz], axes }].
export function pickAt(p, s, things = []) {
  const { o, d } = rayOf(p, s);
  let best = Infinity;
  for (const t of things) {
    let hit = null;
    if (t.box) {
      const ax = t.axes || [[1, 0, 0], [0, 1, 0], [0, 0, 1]], q = plus(o, t.P, -1);
      let lo = -Infinity, hi = Infinity;
      for (let i = 0; i < 3 && lo <= hi; i++) {
        const e = dot(ax[i], q), f = dot(ax[i], d), h = t.box[i];
        if (Math.abs(f) < 1e-9) { if (Math.abs(e) > h) lo = Infinity; continue; }
        const a = (-h - e) / f, b = (h - e) / f;
        lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
      }
      if (lo <= hi && hi > 0) hit = lo > 0 ? lo : hi;
    } else {
      const q = plus(o, t.P, -1), b = dot(q, d), c = dot(q, q) - t.r * t.r, k = b * b - c;
      if (k >= 0) { const a = -b - Math.sqrt(k), z = -b + Math.sqrt(k); hit = a > 0 ? a : z > 0 ? z : null; }
    }
    if (hit != null && hit < best) best = hit;
  }
  if (best < Infinity) return { P: plus(o, d, best), found: true };
  // nothing known there: the plane through the middle of the view, facing the camera
  return { P: rayOf(p, s).at(p.flat ? p.dist : Math.max(depthOf(p, middleOf(p)), 1)), found: false };
}

// ------------------------------------------------------------------ in the studio
// api: real() the Camera node the picture is seen through ({ id, node, def, name } with its numbers now) or null;
// deep() whether the graph is 3D without one; locked() / setLocked(on); rebuild(); set(params) for numbers that go
// along; things() and chosen(): what the studio knows of the shapes in space (pickAt), the selected one first;
// box() the rect of the canvas on the screen; drawn() after every change (the handles follow); write(params, made) for
// "Set Camera here"; on() whether the studio shows a graph it can navigate (not playing).
export function createViewCam(api) {
  let pose = null; // null: the viewport shows the Camera node
  let built = ''; // what the copy the page has was made for: the choices (a flat one builds again)
  const state = { get active() { return !!pose; }, get pose() { return pose; } };
  const changed = (rebuild) => {
    const sig = pose ? (pose.flat ? 'flat' : 'deep') : '';
    // A page that takes the view as live numbers (a View Switch) builds nothing: not the first time, not for Flat.
    if (api.live?.() && !rebuild) { built = sig; api.set(paramsOf(pose)); }
    else if (rebuild || sig !== built) { built = sig; api.rebuild(); } else api.set(paramsOf(pose));
    api.drawn();
  };
  const begin = () => {
    if (!pose) { const r = api.real(); pose = poseOf(r?.node.params ? r.node.params : null); built = ''; }
    return pose;
  };
  function back() { if (!pose) return; pose = null; built = ''; if (api.live?.()) api.set(null); else api.rebuild(); api.drawn(); }
  // The screen, in % of the canvas height from its middle, of a place in pixels of the studio window.
  const screenAt = (x, y) => { const b = api.box(); return [((x - b.left - b.width / 2) / b.height) * 100, ((y - b.top - b.height / 2) / b.height) * 100]; };
  const middle = () => { const b = api.box(); return [b.left + b.width / 2, b.top + b.height / 2]; };

  // One gesture: a drag, or a run of wheel events close together. from: the pose it began with; at: the place it turns
  // around or goes towards, and where that is on the screen.
  let drag = null, roll = null, rollAt = 0;
  const pickHere = (p, s) => pickAt(p, s, api.things());
  function nav(m) {
    if (api.locked() && api.real()) return false; // the Camera node itself (gizmo.js, navigate)
    if (!api.on()) return false;
    const h = api.box().height || m.h || 600, px = m.x ?? middle()[0], py = m.y ?? middle()[1];
    if (m.phase === 'start') {
      const p = begin(), s = screenAt(px, py);
      drag = { from: p, button: m.button, s, pick: pickHere(p, s), moved: false };
      return true;
    }
    if (m.phase === 'wheel') { if (flying) flyWheel(m.deltaY || 0); else wheel(m, px, py, h); return true; }
    if (!drag) return true;
    if (m.phase === 'end') { drag = null; return true; }
    const dx = m.dx || 0, dy = m.dy || 0, { from } = drag;
    if (drag.button === 1 || (drag.button === 0 && m.shift)) pose = pan(from, [(dx / h) * 100, (dy / h) * 100], depthOf(from, drag.pick.P));
    else if (drag.button === 2) pose = dolly(from, drag.pick.P, drag.s, Math.exp((dy - dx) * 0.006));
    else pose = orbit(from, drag.pick.P, ...orbitBy(dx, dy));
    drag.moved = true;
    changed();
    return true;
  }
  // The wheel: a mouse wheel goes nearer and further towards the mouse; two fingers on a trackpad turn (Shift: move),
  // a pinch (the browser gives it as the wheel with Ctrl) goes nearer. A mouse wheel comes in whole lines or in large
  // steps without a sideways part; a trackpad in small steps, often sideways too. A run of events keeps what its first was.
  function wheel(m, px, py, h) {
    m = { ...m, ctrl: m.ctrl || m.pinch, deltaMode: m.deltaMode ?? (m.line ? 1 : 0), deltaX: m.deltaX || 0 };
    const now = performance.now(), fresh = !roll || now - rollAt > 160;
    rollAt = now;
    const p = begin(), s = screenAt(px, py);
    if (fresh) roll = { from: p, s, pick: pickHere(p, s), pad: !m.ctrl && m.deltaMode === 0 && (m.deltaX !== 0 || Math.abs(m.deltaY) < 50 || !Number.isInteger(m.deltaY)), dx: 0, dy: 0 };
    const unit = m.deltaMode === 1 ? 16 : m.deltaMode === 2 ? h : 1;
    if (m.ctrl) { pose = dolly(p, roll.pick.P, roll.s, Math.exp((m.deltaY || 0) * unit * 0.01)); roll.from = pose; roll.dx = roll.dy = 0; }
    else if (roll.pad && !m.alt) {
      roll.dx -= (m.deltaX || 0) * unit; roll.dy -= (m.deltaY || 0) * unit;
      pose = m.shift ? pan(roll.from, [(roll.dx / h) * 100, (roll.dy / h) * 100], depthOf(roll.from, roll.pick.P)) : orbit(roll.from, roll.pick.P, ...orbitBy(roll.dx, roll.dy));
    } else {
      // (a run of the mouse wheel towards a new place: pick where the mouse is now)
      const pick = fresh ? roll.pick : pickHere(p, s);
      pose = dolly(p, pick.P, s, Math.exp((m.deltaY || 0) * unit * 0.0015)); roll.from = pose;
    }
    changed();
  }
  // Fly: hold the right button and steer with W A S D, Q and E down and up (Shift faster), look around by moving the
  // mouse; the wheel sets how fast. It runs on the frames of the page, by the time that passed, so it is as fast on any screen.
  let flying = null; // { held: Set of keys, last, moved, keys, x, y, shift }
  const KEYS = { w: [1, 0, 0], s: [-1, 0, 0], a: [0, -1, 0], d: [0, 1, 0], e: [0, 0, 1], q: [0, 0, -1] };
  let speed = 60; // % of the canvas height per second
  function flyStart(x, y) {
    if (!api.on() || (api.locked() && api.real())) return false;
    flying = { held: new Set(), last: 0, moved: false, keys: false, x, y, x0: x, y0: y, shift: false };
    return true;
  }
  function flyMove(x, y) {
    if (!flying) return;
    if (!flying.moved && Math.hypot(x - flying.x0, y - flying.y0) < 4) return;
    const h = api.box().height || 600, dx = x - flying.x, dy = y - flying.y;
    flying.x = x; flying.y = y; flying.moved = true;
    pose = look(begin(), (dx / h) * 60, -(dy / h) * 60);
    changed();
  }
  function flyKey(key, down, shift) {
    if (!flying) return false;
    const k = key.toLowerCase();
    if (!KEYS[k]) return false;
    flying.shift = shift;
    if (down) { flying.held.add(k); flying.keys = true; if (!flying.last) { flying.last = performance.now(); requestAnimationFrame(flyStep); } }
    else flying.held.delete(k);
    return true;
  }
  function flyStep(t) {
    if (!flying || !flying.held.size) { if (flying) flying.last = 0; return; }
    const dt = Math.min(0.1, Math.max(0, (t - flying.last) / 1000)); flying.last = t;
    const v = [0, 0, 0]; for (const k of flying.held) for (let i = 0; i < 3; i++) v[i] += KEYS[k][i];
    const go = speed * (flying.shift ? 3 : 1) * dt;
    if (go > 0) { pose = fly(begin(), v[0] * go, v[1] * go, v[2] * go); changed(); }
    requestAnimationFrame(flyStep);
  }
  const flyWheel = (deltaY) => { if (!flying) return false; speed = clamp(speed * Math.exp(-deltaY * 0.002), 2, 5000); flying.keys = true; return true; };
  // true: the right button did fly, so it opens no menu
  const flyEnd = () => { const f = flying; flying = null; return !!f && (f.moved || f.keys); };

  // F: the selected thing, or the whole work, in view.
  function frame() {
    if (!api.on() || (api.locked() && api.real())) return false;
    const list = api.chosen() || api.things(), p = begin();
    if (!list.length) pose = frameOn(p, [0, 0, 0], 55);
    else {
      const ext = list.map((t) => ({ P: t.P, r: t.r ?? len(t.box) })), lo = [0, 1, 2].map((i) => Math.min(...ext.map((t) => t.P[i] - t.r))), hi = [0, 1, 2].map((i) => Math.max(...ext.map((t) => t.P[i] + t.r)));
      const C = scale(plus(lo, hi), 0.5);
      pose = frameOn(p, C, len(plus(hi, lo, -1)) / 2);
    }
    changed();
    return true;
  }
  function view(name) { if (api.locked() && api.real()) return; pose = viewFrom(begin(), name); changed(); }
  function flat(on) { if (api.locked() && api.real()) return; pose = setFlat(begin(), on); changed(); }
  // Set Camera here: the Camera node takes this view, and you look through it again.
  function setHere() {
    if (!pose) return;
    const r = api.real(), p = pose;
    pose = null; built = '';
    api.write(r, p); // (one undo step; it builds the graph again)
    api.drawn();
  }
  // A graph that comes anew (another file, an example, another comp): the Camera node again, without building twice.
  const reset = () => { pose = null; built = ''; drag = null; roll = null; flying = null; };
  Object.assign(state, { nav, frame, view, flat, back, reset, setHere, flyStart, flyMove, flyKey, flyWheel, flyEnd,
    params: () => (pose ? paramsOf(pose) : null) });
  // (getters: Object.assign would read them once)
  return Object.defineProperties(state, { flying: { get: () => !!flying }, dragging: { get: () => !!drag } });
}

// The copy of a graph the page shows while the view camera is on: every Camera of it (also inside a subnet) stands at
// these numbers, with what moves them asleep; a graph without one gets one as the camera of the project. Gives the keys
// of the numbers that go along with 'set' (the name a slider has in the flat graph), into keys.
// mute(node, k): put the keys and Drive of a slider to sleep (modulate.js); port: what a wire into a slider is called.
export const CAMERA_TYPES = ['cameraview', 'camera'];
const NUMBERS = ['turn', 'tilt', 'roll', 'right', 'up', 'back', 'lens', 'zoom'];
export function viewCopy(copy, params, { mute, port, sep, deep = false }) {
  const keys = [];
  let found = false;
  (function walk(g, prefix) {
    for (const [id, n] of Object.entries(g?.nodes || {})) {
      if (CAMERA_TYPES.includes(n.type) && !n.bypass) {
        found = true;
        n.params = { ...(n.params || {}), ...params };
        for (const k of [...NUMBERS, 'distance']) mute(n, k, true);
        g.wires = (g.wires || []).filter((w) => !(w.to[0] === id && w.to[1].startsWith(port)));
        for (const k of NUMBERS) keys.push(`${prefix}${id}_${k}`);
      }
      if (n.graph) walk(n.graph, prefix + id + sep);
    }
  })(copy, '');
  if (deep) { // (no Camera the picture is seen through: this one is, as the camera of the project)
    copy.nodes[VIEW_ID] = { type: 'cameraview', x: 0, y: 0, params: { ...params } };
    copy.camera = VIEW_ID;
    for (const k of NUMBERS) keys.push(`${VIEW_ID}_${k}`);
  }
  return keys;
}
