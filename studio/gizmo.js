// bbops live studio: handles on the canvas.
//
// A node can name a gizmo in its definition ("gizmo: { kind }"). For the node
// that is selected the studio draws handles over the picture; dragging one
// writes the same parameters the sliders write (so undo, saving and the panel
// all keep working). Places are parts of the canvas, so the handles stay right
// at every canvas size. A node in a block of a Layout has "area" (that block, in pixels of the canvas): its handles
// are then a part of the block. Kinds: layout (the borders between the blocks), box (Shape, Box), ramp (Gradient), transform,
// image, comp (in a block), text, camera, crop, mirror, polar, light, sun, space. A Text node can also be typed into on the canvas itself.
// A Camera in the mode "free" also flies with the arrow keys.
//
// "space" is for what stands in space (Shape 3D, Extrude, a point Light in a scene with depth): an arrow for every axis, a square
// for every two, and a middle that moves it in the plane of the screen, all seen through the camera of the picture
// (view3d.js). A ring marks every other thing in space that is in the picture: a click selects it. J (with such a thing
// selected that turns: turn, tilt and roll) shows three rings instead of the arrows, one around each axis of the world,
// just outside the shape: a drag on one turns it around that axis (Ctrl: steps of 15 degrees, Escape: back to where it
// was). J again: the arrows. (J is the one letter no other part of the studio uses: E is the colour under the mouse.)

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const rad = (d) => (d * Math.PI) / 180;
const turnBy = (a, b, deg) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return [a * c - b * s, a * s + b * c]; }; // clockwise on the screen
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

// host: the element the handles lie in (as large as the work area).
// api: { frame(): the canvas as a rectangle on the screen with its size in
// CSS pixels, node(): { id, node, def } of the selected node or null, set(id,
// patch), done(id): the drag is over, view(id): the camera a node in space is seen through ({ cam } its numbers or null,
// { lost } a wire moves it, { flat } no depth at all), spots(): the other things in space, select(id), pointPicked(): another
// point of a Draw is in the hand (the panel shows what it is) }.
import { typing as isTyping } from './menu.js'; // (typing below is the number being typed)
import { STRETCH, familyOf, onFont, setSize } from '../runtime/src/graph/textfit.js';
import { anchorIn, dragEdge, middleIn, pinOf, screen, within } from '../runtime/src/graph/layout.js';
import { shownComp } from '../runtime/src/graph/project.js';
import { PORT } from '../runtime/src/graph/types.js';
import { readPlaces } from '../runtime/src/graph/pixeltrackers.js';
import { alongLine, dot, eyeOf, onPlane, plus, turned } from './view3d.js';
import { afterTurn, ringBasis } from './turnrings.js';
import { orbitBy } from './viewcam.js';
import { SIDES, cursorOf, inSteps, label, lockAxis, resize, rim } from './handles.js';
import { SHAPE_HANDLES, circle } from '../runtime/src/graph/shapehandles.js';
import { hitPart } from './modelparts.js';
import { areaOf as polyArea, ordered, nextPick, picks } from './pickshape.js';
import { snapAxes, rectFeatures, pointsFeatures, solidAlong, reachAlong, words, held as keysHeld, watchKeys } from './snap.js';
import { anchorsOf, writePen, pointType, setPoint, setArm, canCut, cutAt, removeAt, joinEnds, closeEnds, samePlace } from '../runtime/src/graph/draw.js';
export function createGizmos(host, api) {
  const svg = sv('svg', { class: 'gizmo' });
  host.append(svg);
  const measure = document.createElement('div');
  measure.className = 'gizmo-measure';
  host.append(measure);
  let drag = null, editing = null;
  let rotating = false; // J: the rings that turn a thing in space, instead of its arrows (in a Model: modelspace.js)
  watchKeys(window); // (X held down: no snapping while it is; before the key of the pick mode, which keeps X to itself)

  const val = (n, k) => n.node.params?.[k] ?? n.def.params[k]?.v;
  const lim = (n, k, v) => { const p = n.def.params[k]; return Math.min(p?.max ?? Infinity, Math.max(p?.min ?? -Infinity, v)); };

  // The canvas in the coordinates of the host. A drawing that follows the clock (draw(true), see below) takes the box it
  // read last, for a quarter of a second at most and until the window is sized or scrolled: reading the two boxes in
  // every frame laid the studio out every frame (tools/editorprofile.mjs). A placing of the canvas (layout() in
  // studio.js) draws anew, and every drag and click reads it fresh.
  let boxHeld = null, heldAt = 0;
  const unhold = () => { boxHeld = null; };
  addEventListener('resize', unhold); addEventListener('scroll', unhold, true);
  new ResizeObserver(unhold).observe(host);
  function F() {
    const follows = out !== svg;
    if (follows && boxHeld && performance.now() - heldAt < 250) return boxHeld;
    const f = api.frame(), h = host.getBoundingClientRect();
    const r = { l: f.left - h.left, t: f.top - h.top, w: f.width, h: f.height, k: f.width / (f.cssWidth || f.width), css: [f.cssWidth || f.width, f.cssHeight || f.height], ox: h.left, oy: h.top };
    if (follows) { boxHeld = r; heldAt = performance.now(); } else boxHeld = null;
    return r;
  }
  // The rectangle a node is a part of: the canvas, or its block.
  const areaOf = (n, f) => (n?.area ? { ...f, l: f.l + n.area.at[0] * f.k, t: f.t + n.area.at[1] * f.k, w: n.area.at[2] * f.k, h: n.area.at[3] * f.k, css: [n.area.at[2], n.area.at[3]], block: true, grow: n.area.grow, all: f } : f);
  // In a block: the middle of something of w by h on the screen, and the pin as two numbers.
  const spot = (n, f, w, h) => (f.block ? middleIn([f.l, f.t, f.w, f.h], w, h, val(n, 'pin'), val(n, 'x'), val(n, 'y')) : [X(f, val(n, 'x')), Y(f, val(n, 'y'))]);
  const held = (n, f) => (f.block && pinOf(val(n, 'pin'))) || [0, 0];
  const byHowMuch = (n, f, h) => (f.block ? within(h / f.k, val(n, 'min'), val(n, 'max')) * f.k / Math.max(h, 0.001) : 1);
  // The limits of the letters of a Text in a block, as pixels of the screen.
  const limits = (n, f) => (f.block ? [['in', '1'], ['min', val(n, 'min') * f.k / screen.k], ['max', val(n, 'max') * f.k / screen.k]] : []);
  const slid = (f, p, s) => ({ x: s.x + ((p[0] - s.p[0]) / f.w) * 100, y: s.y + ((p[1] - s.p[1]) / f.h) * 100 });
  const X = (f, pct) => f.l + (pct / 100) * f.w, Y = (f, pct) => f.t + (pct / 100) * f.h;

  // Each kind: build(n, f) gives { lines: [...], handles: [{ name, x, y, cursor }] } and
  // move(n, f, name, p, start, e) gives the parameters to write for a pointer at p.
  const penOpen = new Map(); // a Draw -> { k, head }: the path its next anchor goes on, at its start or its finish (-1: a new one)
  let picked = null; // the point of a Draw that was touched last: { id, k, i }
  const loose = new Set(); // points chosen as "corner" whose handles still happen to lie in one line
  const spotOf = (id, q) => `${id} ${q.x.toFixed(2)} ${q.y.toFixed(2)}`;
  const perPct = (f) => [f.css[0] / 100, f.css[1] / 100]; // pixels of the canvas in one % of it
  const typeOf = (id, q, f) => { const t = pointType(q, ...perPct(f)); return t === 'smooth' && loose.has(spotOf(id, q)) ? 'corner' : t; };
  const pick = (p) => { if (JSON.stringify(p) === JSON.stringify(picked)) return; picked = p; queueMicrotask(() => api.pointPicked?.()); };
  let taken = null; // a point of a Point Tracker in the hand: { id, i, x, y } in % of the canvas
  const KINDS = {
    // The points of a Point Tracker. While the picture moves they are not there (they would run behind it).
    places: {
      build(n, f) {
        const t = api.tracker(n.id), list = readPlaces(val(n, 'places')), by = val(n, 'choose') === 'by hand', shapes = [], parts = [];
        if (t.placing && by) parts.push(sv('rect', { x: f.l, y: f.t, width: f.w, height: f.h, class: 'sheet' }));
        if (!by || !(t.still || t.placing)) return { shapes, parts, handles: [] };
        const handles = list.flatMap((q, i) => {
          const now = taken?.id === n.id && taken.i === i ? [taken.x / 100, taken.y / 100, 1] : t.now?.places?.length === list.length ? t.now.places[i] : [q.x / 100, q.y / 100, 1];
          if (!now) return [];
          const at = [f.l + now[0] * f.w, f.t + now[1] * f.h], word = sv('text', { x: at[0] + 10, y: at[1] - 8, class: 'gnote' }); word.textContent = `${i + 1}${now[2] < 0.5 ? ' lost' : ''}`;
          parts.push(word);
          return [{ name: 'p' + i, at, cursor: 'move', title: `Point ${i + 1}: drag it to its detail from this picture on, double-click to take it away` }];
        });
        return { shapes, parts, handles };
      },
      start: () => ({}),
      move(n, f, name, p) { taken = { id: n.id, i: +name.slice(1), x: Math.min(100, Math.max(0, (p[0] - f.l) / f.w * 100)), y: Math.min(100, Math.max(0, (p[1] - f.t) / f.h * 100)) }; return {}; },
      drop(n) { const t = taken; taken = null; if (t) api.placeAt(t.id, t.x, t.y, t.i); },
      click: (n, f, p) => api.placeAt(n.id, (p[0] - f.l) / f.w * 100, (p[1] - f.t) / f.h * 100),
      gone: (n, name) => api.placeGone(n.id, +name.slice(1)),
    },
    // The pen of a Draw (graph/draw.js): its anchors and grips, and the canvas itself, where a click adds an anchor.
    pen: {
      // Where the next click goes on: the path and end it went on last, while that is open ("drawing": you are at it);
      // else the finish of the last one, when that is open.
      open(n, paths) {
        const was = penOpen.get(n.id);
        if (was === -1) return null;
        if (was && paths[was.k] && !paths[was.k].closed) return { ...was, drawing: true };
        return paths.length && !paths[paths.length - 1].closed ? { k: paths.length - 1, head: false, drawing: false } : null;
      },
      // What a click on point i of path k does besides picking it: 'close', 'join', 'go on' (from that end), or nothing.
      meets(n, f, paths, k, i) {
        const path = paths[k], last = (p) => p.pts.length - 1;
        if (!path || path.closed || (i !== 0 && i !== last(path))) return null;
        const now = this.open(n, paths), at = (p, head) => p.pts[head ? 0 : last(p)];
        if (!now?.drawing) return { what: 'go on', k, head: i === 0 && last(path) > 0 };
        const own = at(paths[now.k], now.head), [sx, sy] = perPct(f);
        let j = k, head = i === 0;
        if (k === now.k && i === (now.head ? 0 : last(path))) {
          // The end you are at: another end may lie exactly on it (after a cut), and then that one is meant.
          const other = paths.flatMap((p, m) => (p.closed ? [] : [true, false].map((h) => ({ m, h, q: at(p, h) })))).find((e) => e.q !== own && samePlace(e.q, own, sx, sy));
          if (!other) return null;
          j = other.m; head = other.h;
        }
        if (j !== now.k) return { what: 'join', k: now.k, head: now.head, j, jHead: head };
        return paths[j].pts.length > 2 ? { what: 'close', k: j } : null;
      },
      build(n, f) {
        const paths = anchorsOf(val(n, 'path')), at = (x, y) => [f.l + x / 100 * f.w, f.t + y / 100 * f.h], open = this.open(n, paths);
        const shapes = [], handles = [], parts = [sv('rect', { x: f.l, y: f.t, width: f.w, height: f.h, class: "sheet pen" })];
        paths.forEach(({ closed, pts }, k) => {
          const d = pts.map((q, i) => (i ? `C ${at(pts[i - 1].ox, pts[i - 1].oy)} ${at(q.ix, q.iy)} ${at(q.x, q.y)}` : `M ${at(q.x, q.y)}`)).join(' ') + (closed ? ` C ${at(pts[pts.length - 1].ox, pts[pts.length - 1].oy)} ${at(pts[0].ix, pts[0].iy)} ${at(pts[0].x, pts[0].y)} Z` : '');
          const line = sv('path', { d, fill: 'none' }); line.dataset.solid = '1'; shapes.push(line);
          pts.forEach((q, i) => {
            const a = at(q.x, q.y), meets = this.meets(n, f, paths, k, i)?.what, on = picked?.id === n.id && picked.k === k && picked.i === i;
            const grips = [];
            for (const [side, gx, gy] of [['i', q.ix, q.iy], ['o', q.ox, q.oy]]) {
              if (Math.hypot(gx - q.x, gy - q.y) < 1e-6) continue;
              const g = at(gx, gy), arm = sv('line', { x1: a[0], y1: a[1], x2: g[0], y2: g[1] }); arm.dataset.solid = '1';
              shapes.push(arm);
              grips.push({ name: `${side}${k}.${i}`, at: g, cursor: 'crosshair', small: true, title: 'Handle: drag to bend (Alt: this side only), double-click for a sharp point' });
            }
            handles.push({ name: `a${k}.${i}`, at: a, square: true, on, cursor: meets ? 'pointer' : 'move', title: meets === 'close' ? 'Click to close the path' : meets === 'join' ? 'Click to join the two lines' : meets === 'go on' ? 'Click to go on from this end, drag to move it' : 'Point: drag to move it, double-click or Alt + click for sharp or smooth, Delete takes it away, Alt + drag pulls out new handles' }, ...grips);
          });
        });
        return { shapes, parts, handles };
      },
      // How a handle moves is settled here, when it is pressed.
      start(n, f, p, name, e) {
        if (!name) return {};
        const paths = anchorsOf(val(n, 'path')), [, side, k, i] = /^([aio])(\d+)\.(\d+)$/.exec(name) || [];
        const q = paths[k]?.pts[i];
        if (!q) return {};
        pick({ id: n.id, k: +k, i: +i });
        return { linked: side !== 'a' && typeOf(n.id, q, f) === 'smooth', pull: side === 'a' && !!e?.altKey };
      },
      move(n, f, name, p, s, e) {
        const paths = anchorsOf(val(n, 'path')), [, side, k, i] = /^([aio])(\d+)\.(\d+)$/.exec(name) || [];
        const q = paths[k]?.pts[i];
        if (!q) return {};
        const x = Math.min(110, Math.max(-10, (p[0] - f.l) / f.w * 100)), y = Math.min(110, Math.max(-10, (p[1] - f.t) / f.h * 100));
        const [sx, sy] = perPct(f), arm = [(x - q.x) * sx, (y - q.y) * sy];
        if (side === 'a' && s.pull) { setArm(q, 'o', arm, sx, sy); setArm(q, 'i', [-arm[0], -arm[1]], sx, sy); loose.delete(spotOf(n.id, q)); }
        else if (side === 'a') {
          const dx = x - q.x, dy = y - q.y, was = loose.delete(spotOf(n.id, q));
          Object.assign(q, { x, y, ix: q.ix + dx, iy: q.iy + dy, ox: q.ox + dx, oy: q.oy + dy });
          if (was) loose.add(spotOf(n.id, q));
        } else {
          const other = side === 'o' ? 'i' : 'o';
          setArm(q, side, arm, sx, sy);
          if (e?.altKey || s.linked === false) loose.add(spotOf(n.id, q));
          // A new point (no "linked" yet): both handles alike. A smooth one: they stay in line, each as long as it was.
          else if (s.linked === undefined) setArm(q, other, [-arm[0], -arm[1]], sx, sy);
          else if (Math.hypot(...arm) > 0.5) {
            const len = Math.hypot((q[other + 'x'] - q.x) * sx, (q[other + 'y'] - q.y) * sy) / Math.hypot(...arm);
            setArm(q, other, [-arm[0] * len, -arm[1] * len], sx, sy);
          }
        }
        return { path: writePen(paths) };
      },
      // A click on the canvas: an anchor at the end of the open path you are on, or the first of a new one (Shift, or
      // none is open). Dragging on from there pulls out its grips.
      click(n, f, p, e) {
        const paths = anchorsOf(val(n, 'path')), x = (p[0] - f.l) / f.w * 100, y = (p[1] - f.t) / f.h * 100, pt = { x, y, ix: x, iy: y, ox: x, oy: y };
        const now = e?.shiftKey ? null : this.open(n, paths), head = !!now?.head;
        let k = now ? now.k : paths.length;
        if (!now) paths.push({ closed: false, pts: [pt] }); else paths[k].pts[head ? 'unshift' : 'push'](pt);
        const i = head ? 0 : paths[k].pts.length - 1;
        penOpen.set(n.id, { k, head });
        pick({ id: n.id, k, i });
        api.set(n.id, 'path', writePen(paths)); api.done(n.id);
        return { drag: `${head ? 'i' : 'o'}${k}.${i}` }; // (the handle that points the way you are drawing)
      },
      // Twice on a point swaps sharp and smooth, on a handle takes both away.
      gone(n, name, f) {
        const [, side, k, i] = /^([aio])(\d+)\.(\d+)$/.exec(name) || [];
        const q = anchorsOf(val(n, 'path'))[k]?.pts[i];
        if (!q) return;
        this.change(n, f, +k, +i, side === 'a' && typeOf(n.id, q, f) === 'sharp' ? 'smooth' : 'sharp');
      },
      // A click on a point, without a drag. Alt: sharp or smooth. On an end of an open line: close, join or go on.
      // True when the points got other numbers, so that a second click is not taken for a double click.
      tap(n, name, f, e) {
        const [, k, i] = /^a(\d+)\.(\d+)$/.exec(name) || [];
        if (k === undefined) return false;
        if (e.altKey) { this.gone(n, name, f); return false; }
        const paths = anchorsOf(val(n, 'path')), m = this.meets(n, f, paths, +k, +i), [sx, sy] = perPct(f);
        if (!m) return false;
        if (m.what === 'go on') { penOpen.set(n.id, { k: m.k, head: m.head }); draw(); return false; }
        if (m.what === 'close') {
          if (!closeEnds(paths[m.k], sx, sy)) return false;
          penOpen.set(n.id, -1); pick({ id: n.id, k: m.k, i: Math.min(+i, paths[m.k].pts.length - 1) % paths[m.k].pts.length });
        } else {
          const to = joinEnds(paths, m.k, m.head, m.j, m.jHead, sx, sy);
          penOpen.set(n.id, { k: to, head: m.head }); pick({ id: n.id, k: to, i: m.head ? 0 : paths[to].pts.length - 1 });
        }
        api.set(n.id, 'path', writePen(paths)); api.done(n.id); draw();
        return m.what === 'join';
      },
      // What the panel and the keys do to point i of path k: 'smooth', 'corner', 'sharp', 'cut' or 'delete'.
      change(n, f, k, i, what) {
        const paths = anchorsOf(val(n, 'path')), q = paths[k]?.pts[i];
        if (!q) return;
        if (what === 'delete') { if (removeAt(paths, k, i)) penOpen.delete(n.id); pick(null); }
        else if (what === 'cut') { if (!cutAt(paths, k, i)) return; penOpen.set(n.id, -1); pick(null); }
        else {
          loose.delete(spotOf(n.id, q));
          setPoint(paths[k], i, what, ...perPct(f));
          if (what === 'corner') loose.add(spotOf(n.id, q));
        }
        api.set(n.id, 'path', writePen(paths)); api.done(n.id);
        draw();
      },
    },
    box: {
      geo(n, f) {
        const fill = f.block && val(n, 'fit') === 'fill', t = val(n, 'turn') ?? 0; // (a Box does not turn)
        let hw = fill ? f.w / 2 : val(n, 'width') * 0.005 * f.h, hh = fill ? f.h / 2 : val(n, 'height') * 0.005 * f.h;
        const k = byHowMuch(n, f, hh * 2); hw *= k; hh *= k;
        const c = n.wired?.has('pos') ? [X(f, val(n, 'x')), Y(f, val(n, 'y'))] : spot(n, f, hw * 2, hh * 2), q = held(n, f);
        const at = (a, b) => { const [dx, dy] = turnBy(a, b, t); return [c[0] + dx, c[1] + dy]; };
        return { c, t, hw, hh, at, q, fill, side: q.map((v) => (v > 0 ? -1 : 1)) }; // side: the handles of the size stand across from where it is pinned
      },
      round: (n) => val(n, 'shape') === 'circle' || val(n, 'shape') === 'ring',
      // Its sides (studio/handles.js): on the canvas every side and corner can be held, a circle or an ellipse also by its
      // rim. In a block of a Layout the place comes from the block, so there it keeps the three handles it had.
      build(n, f) {
        const g = this.geo(n, f), turns = !!n.def.params.turn, round = this.round(n);
        const outline = round
          ? sv('ellipse', { cx: g.c[0], cy: g.c[1], rx: Math.max(g.hw, 1), ry: Math.max(g.hh, 1), transform: `rotate(${g.t} ${g.c[0]} ${g.c[1]})` })
          : sv('polygon', { points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => g.at(a * g.hw, b * g.hh).join(',')).join(' ') });
        const top = g.at(0, -g.hh), grip = g.at(0, -g.hh - 30), parts = [];
        const turnGrip = turns ? [{ name: 'turn', at: grip, cursor: 'grab', title: 'Turn (Shift or Ctrl: in steps of 15 degrees)' }] : [];
        const shapes = [outline, ...(turns ? [sv('line', { x1: top[0], y1: top[1], x2: grip[0], y2: grip[1] })] : [])];
        if (g.fill) return { shapes, handles: [{ name: 'move', at: g.c, cursor: 'move', title: 'Move (x, y)' }, ...turnGrip] };
        if (f.block) return { shapes, handles: [
          { name: 'move', at: g.c, cursor: 'move', title: 'Move (x, y)' },
          { name: 'e', at: g.at(g.side[0] * g.hw, 0), cursor: 'ew-resize', title: 'Width' },
          { name: 's', at: g.at(0, g.side[1] * g.hh), cursor: 'ns-resize', title: 'Height' },
          { name: 'se', at: g.at(g.side[0] * g.hw, g.side[1] * g.hh), cursor: g.side[0] === g.side[1] ? 'nwse-resize' : 'nesw-resize', title: 'Width and height (Shift keeps the proportions)' },
          ...turnGrip] };
        const keys = 'Alt: from the middle, Shift: keep the proportions, Ctrl: in steps of 5';
        // too small to hold by its sides: the middle, and one dot that sizes it from the middle as it is
        if (Math.min(g.hw, g.hh) < (coarse() ? 22 : 8)) return { shapes, handles: [{ name: 'move', at: g.c, cursor: 'move', title: 'Move (x, y)' },
          { name: 'rim', at: g.at(g.hw + (coarse() ? 26 : 12), 0), cursor: 'ew-resize', small: true, title: 'Size, from the middle as it is (Ctrl: in steps of 5)' }, ...turnGrip] };
        const on = drag && drag.id === n.id ? drag.name : '';
        // a side that lights up under the mouse: a wide line nobody sees to hold, over a thin one that shows
        const side = (name, d, title) => {
          const grp = sv('g', { class: 'gside' + (on === name ? ' on' : ''), 'data-h': name });
          grp.append(sv('path', { d, class: 'gside-hit' }), sv('path', { d, class: 'gedge' }));
          const t = sv('title'); t.textContent = title; grp.append(t);
          grp.style.cursor = name === 'rim' ? 'nwse-resize' : cursorOf(SIDES[name], g.t);
          parts.push(grp);
        };
        const handles = [];
        if (round) {
          const rx = Math.max(g.hw, 1), ry = Math.max(g.hh, 1), [a, b] = [g.at(-rx, 0), g.at(rx, 0)];
          side('rim', `M ${a} A ${rx} ${ry} ${g.t} 1 0 ${b} A ${rx} ${ry} ${g.t} 1 0 ${a} Z`, `The rim: the size from the middle, as it is (${keys.split(', ')[2]})`);
        } else for (const [name, a, b] of [['n', [-1, -1], [1, -1]], ['e', [1, -1], [1, 1]], ['s', [1, 1], [-1, 1]], ['w', [-1, 1], [-1, -1]]]) {
          side(name, `M ${g.at(a[0] * g.hw, a[1] * g.hh)} L ${g.at(b[0] * g.hw, b[1] * g.hh)}`, `${name === 'n' || name === 's' ? 'Height' : 'Width'}: drag this side (${keys})`);
        }
        // the dots: on the middle of every side (a circle: the ends of its axes, one axis each), and on the corners
        for (const name of ['e', 'w', 's', 'n']) handles.push({ name, at: g.at(SIDES[name][0] * g.hw, SIDES[name][1] * g.hh), cursor: cursorOf(SIDES[name], g.t), small: true, title: `${name === 'n' || name === 's' ? 'Height' : 'Width'}: this side (${keys})` });
        if (!round) for (const name of ['ne', 'nw', 'se', 'sw']) handles.push({ name, at: g.at(SIDES[name][0] * g.hw, SIDES[name][1] * g.hh), cursor: cursorOf(SIDES[name], g.t), title: `Width and height: this corner (${keys})` });
        // the round corner: a dot inside the top right corner, as far in as it rounds (at least a little, so it is not on the corner)
        const rr = this.rounding(n, f, g);
        if (rr !== null) { const r = Math.max(rr, 12); handles.push({ name: 'round', at: g.at(g.hw - r, -g.hh + r), cursor: 'crosshair', small: true, dot: true, title: 'Round the corners: drag it in (Ctrl: in steps)' }); }
        handles.push({ name: 'move', at: g.c, cursor: 'move', title: 'Move (x, y). Shift: along one axis, Ctrl: in steps of 5' }, ...turnGrip);
        return { shapes, parts, handles };
      },
      // How far in the corners are rounded, in pixels of the screen, or null: no dot (no such parameter, another shape, too
      // small to hold besides the rest: under 24 pixels a side).
      rounding(n, f, g) {
        const spec = n.def.gizmo?.round;
        if (!spec || f.block || g.fill || Object.entries(spec.when || {}).some(([k, list]) => !list.includes(val(n, k))) || Math.min(g.hw, g.hh) < 24) return null;
        const v = +val(n, spec.param) || 0, small = Math.min(g.hw, g.hh);
        return spec.part ? Math.max(0, Math.min(1, v)) * small : Math.min(v * f.k, small);
      },
      start(n, f, p) { const g0 = f && this.geo(n, f); return { x: val(n, 'x'), y: val(n, 'y'), width: val(n, 'width'), height: val(n, 'height'), turn: val(n, 'turn'), g0, r0: g0 && this.rounding(n, f, g0) }; },
      // Whether the middle can be written: not when a wire or a Drive moves it (then a side goes from the middle).
      middle: (n) => !n.wired?.has('pos') && ['x', 'y'].every((k) => { const own = n.map?.[k] || k, d = (n.outer || n.node).drives?.[own]; return !(d && !d.add) && !n.wired?.has(PORT + own) && (!n.only || n.only.includes(k)); }),
      move(n, f, name, p, s, e = {}) {
        if (f.block) return this.moveInBlock(n, f, name, p, s, e);
        const g0 = s.g0 || this.geo(n, f), p0 = s.p || p, u = turnBy(1, 0, g0.t), v = turnBy(0, 1, g0.t);
        const local = (q) => [q[0] * u[0] + q[1] * u[1], q[0] * v[0] + q[1] * v[1]];
        if (name === 'move') {
          let d = [p[0] - p0[0], p[1] - p0[1]];
          if (e.shiftKey) d = lockAxis(d);
          let x = s.x + (d[0] / f.w) * 100, y = s.y + (d[1] / f.h) * 100;
          if (e.ctrlKey) { x = inSteps(x); y = inSteps(y); }
          s.label = `x ${Math.round(x)} %  y ${Math.round(y)} %${e.shiftKey ? '  · one axis' : ''}`;
          return { x, y };
        }
        if (name === 'turn') {
          const d = [p[0] - g0.c[0], p[1] - g0.c[1]];
          let t = wrap((Math.atan2(d[1], d[0]) * 180) / Math.PI + 90);
          if (e.shiftKey || e.ctrlKey) t = Math.round(t / 15) * 15;
          s.label = `turn ${Math.round(t)}°`;
          return { turn: t };
        }
        if (name === 'round') {
          // inwards along the diagonal of the corner: each side as far as the dot goes in
          const spec = n.def.gizmo.round, small = Math.min(g0.hw, g0.hh), q = local([p[0] - p0[0], p[1] - p0[1]]), by = (-q[0] + q[1]) / 2;
          const r = Math.max(0, Math.min(small, (s.r0 || 0) + by));
          let v = spec.part ? r / Math.max(small, 1e-6) : r / f.k;
          if (e.ctrlKey) v = spec.part ? inSteps(v, 0.05) : inSteps(v, 5);
          if (s.typed != null) v = s.typed;
          s.label = label([spec.param], [v], { note: e.ctrlKey ? 'in steps' : '' }, spec.part ? '' : ' px');
          return { [spec.param]: v };
        }
        if (!SIDES[name] && name !== 'rim') return {};
        const middle = this.middle(n), unit = f.h / 100, half = [g0.hw, g0.hh];
        const r = name === 'rim'
          ? rim({ half, from: local([p0[0] - g0.c[0], p0[1] - g0.c[1]]), to: local([p[0] - g0.c[0], p[1] - g0.c[1]]), step: e.ctrlKey ? 5 : 0, unit, magnet: 6, exact: s.typed ?? null })
          : resize({ half, side: SIDES[name], d: local([p[0] - p0[0], p[1] - p0[1]]), both: !!e.altKey, keep: !!e.shiftKey, step: e.ctrlKey ? 5 : 0, unit, magnet: name.length === 2 && !this.round(n) ? 6 : 0, middle, exact: s.typed ?? null });
        const width = r.full[0] / f.h * 100, height = r.full[1] / f.h * 100, out = { width, height };
        const c = [g0.c[0] + r.shift[0] * u[0] + r.shift[1] * v[0], g0.c[1] + r.shift[0] * u[1] + r.shift[1] * v[1]];
        if (!r.both) Object.assign(out, { x: ((c[0] - f.l) / f.w) * 100, y: ((c[1] - f.t) / f.h) * 100 });
        const how = { equal: r.equal, note: name !== 'rim' && !middle ? 'its place is driven: from the middle' : e.altKey ? 'from the middle' : e.shiftKey ? 'proportions kept' : e.ctrlKey ? 'steps of 5' : '' };
        s.label = label(['width', 'height'], [width, height], how);
        return out;
      },
      // In a block: the side it is pinned to stays where it is; else its middle does.
      moveInBlock(n, f, name, p, s, e) {
        const g = this.geo(n, f), d = [p[0] - g.c[0], p[1] - g.c[1]];
        const from = name === 'turn' ? d : [d[0] - g.q[0] * g.hw, d[1] - g.q[1] * g.hh], times = g.q.map((q) => (q ? 1 : 2));
        const u = turnBy(1, 0, g.t), v = turnBy(0, 1, g.t);
        const w = (times[0] * (from[0] * u[0] + from[1] * u[1])) / f.h * 100, h = (times[1] * (from[0] * v[0] + from[1] * v[1])) / f.h * 100;
        if (name === 'move') return slid(f, p, s);
        if (name === 'e') return { width: Math.abs(w) };
        if (name === 's') return { height: Math.abs(h) };
        if (name === 'se') {
          if (!e.shiftKey) return { width: Math.abs(w), height: Math.abs(h) };
          const k = Math.max(Math.abs(w) / (s.width || 1), Math.abs(h) / (s.height || 1));
          return { width: s.width * k, height: s.height * k };
        }
        let t = (Math.atan2(d[1], d[0]) * 180) / Math.PI + 90;
        t = wrap(t);
        if (e.shiftKey) t = Math.round(t / 15) * 15;
        return { turn: t };
      },
    },
    // A Falloff: two contours in a neutral colour, where it counts fully (the shape grown by "offset") and where it has
    // faded to nothing ("reach" further); the handles move and size the shape, the one on the outer contour sets the reach.
    falloff: {
      neutral: true,
      geo(n, f) {
        const linear = val(n, 'shape') === 'linear', g = KINDS.box.geo(n, f), r = val(n, 'reach') * f.k, o = (+val(n, 'offset') || 0) * f.k;
        return { ...g, linear, r, o, far: g.at((linear ? 0 : g.hw) + o + r, 0) };
      },
      // The contour where the distance to the shape is c (screen pixels; below 0 inside).
      contour(n, g, c, dash) {
        const turned = `rotate(${g.t} ${g.c[0]} ${g.c[1]})`, small = Math.max(Math.min(g.hw, g.hh), 1), shape = val(n, 'shape');
        const s = shape === 'circle'
          ? sv('ellipse', { cx: g.c[0], cy: g.c[1], rx: Math.max(g.hw * (1 + c / small), 1), ry: Math.max(g.hh * (1 + c / small), 1), transform: turned })
          : sv('rect', { x: g.c[0] - Math.max(g.hw + c, 0.5), y: g.c[1] - Math.max(g.hh + c, 0.5), width: Math.max(g.hw + c, 0.5) * 2, height: Math.max(g.hh + c, 0.5) * 2, rx: Math.max(c, 0) + (+val(n, 'round') || 0) * small, transform: turned });
        if (dash) s.setAttribute('stroke-dasharray', '3 5'); else s.dataset.solid = '1';
        return s;
      },
      build(n, f) {
        if (n.wired?.has('distance')) return { shapes: [], handles: [] };
        const g = this.geo(n, f), edge = { name: 'reach', at: g.far, cursor: 'ew-resize', title: 'How far it fades (reach)' };
        if (g.linear) {
          const bar = (x, l, dash) => { const a = g.at(x, -l), b = g.at(x, l), s = sv('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }); if (dash) s.setAttribute('stroke-dasharray', '3 5'); else s.dataset.solid = '1'; return s; }, grip = g.at(0, -60);
          return { shapes: [bar(g.o, 60), bar(g.o + g.r, 40, true), sv('line', { x1: g.c[0], y1: g.c[1], x2: g.far[0], y2: g.far[1] })],
            handles: [{ name: 'move', at: g.c, cursor: 'move', title: 'Move (x, y)' }, edge, { name: 'turn', at: grip, cursor: 'grab', title: 'Turn (Shift snaps to 15 degrees)' }] };
        }
        const own = KINDS.box.build(n, f);
        // (the shape itself stays as the thin line the handles sit on only when "offset" moves the full contour away from it)
        const shapes = [...(g.o ? own.shapes : own.shapes.slice(1)), this.contour(n, g, g.o, false), this.contour(n, g, g.o + g.r, true)];
        if (val(n, 'shape') === 'circle') edge.at = g.at(g.hw * (1 + (g.o + g.r) / Math.max(Math.min(g.hw, g.hh), 1)), 0);
        return { shapes, parts: own.parts, handles: [...own.handles, edge] };
      },
      start: (n, f, p) => KINDS.box.start(n, f, p),
      move(n, f, name, p, s, e) {
        if (name !== 'reach') return KINDS.box.move(n, f, name, p, s, e);
        const g = this.geo(n, f), d = [p[0] - g.c[0], p[1] - g.c[1]], u = turnBy(1, 0, g.t), x = d[0] * u[0] + d[1] * u[1], small = Math.max(Math.min(g.hw, g.hh), 1);
        const far = g.linear ? x : val(n, 'shape') === 'circle' ? (Math.abs(x) / Math.max(g.hw, 1) - 1) * small : Math.abs(x) - g.hw;
        return { reach: Math.max(1, (far - g.o) / f.k) };
      },
    },
    ramp: {
      geo(n, f) {
        const c = [X(f, val(n, 'x')), Y(f, val(n, 'y'))], t = val(n, 'turn'), len = val(n, 'size') * 0.01 * f.h;
        // Gradient has "mode", Ramp has "type"; a ring for the shapes that go outward
        const kind = n.def?.params?.type ? val(n, 'type') : val(n, 'mode'), radial = kind === 'radial';
        const [dx, dy] = turnBy(len / 2, 0, radial ? 0 : t);
        return { c, t, len, e: [c[0] + dx, c[1] + dy], radial };
      },
      build(n, f) {
        if (n.wired?.has('source')) return { shapes: [], handles: [] }; // a Ramp that maps a picture has no place
        const g = this.geo(n, f), shapes = [];
        if (g.radial) shapes.push(sv('circle', { cx: g.c[0], cy: g.c[1], r: Math.max(g.len / 2, 1) }));
        else {
          const [px, py] = turnBy(0, 40, g.t), a = [2 * g.c[0] - g.e[0], 2 * g.c[1] - g.e[1]];
          shapes.push(sv('line', { x1: a[0], y1: a[1], x2: g.e[0], y2: g.e[1] }));
          for (const q of [a, g.e]) shapes.push(sv('line', { x1: q[0] - px, y1: q[1] - py, x2: q[0] + px, y2: q[1] + py }));
        }
        return { shapes, handles: [
          { name: 'move', at: g.c, cursor: 'move', title: 'Move the centre' },
          { name: 'end', at: g.e, cursor: 'grab', title: g.radial ? 'Size of the ramp' : 'Direction and length of the ramp' },
        ] };
      },
      start: (n) => ({}),
      move(n, f, name, p) {
        if (name === 'move') return { x: ((p[0] - f.l) / f.w) * 100, y: ((p[1] - f.t) / f.h) * 100 };
        const g = this.geo(n, f), d = [p[0] - g.c[0], p[1] - g.c[1]];
        const out = { size: (2 * Math.hypot(d[0], d[1])) / f.h * 100 };
        if (!g.radial) out.turn = wrap((Math.atan2(d[1], d[0]) * 180) / Math.PI);
        return out;
      },
    },
    // Corner Pin: the four corners, as long as no points are wired in.
    corners: {
      at: (n, f) => [1, 2, 3, 4].map((i) => [f.l + val(n, 'x' + i) / 100 * f.w, f.t + val(n, 'y' + i) / 100 * f.h]),
      build(n, f) {
        if (n.wired?.has('points')) return { shapes: [], handles: [] };
        const at = this.at(n, f), names = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
        return { shapes: [sv('polygon', { points: at.map((q) => q.join()).join(' ') })], handles: at.map((q, i) => ({ name: 'c' + (i + 1), at: q, cursor: 'move', title: names[i] })) };
      },
      start: () => ({}),
      move: (n, f, name, p) => ({ ['x' + name[1]]: (p[0] - f.l) / f.w * 100, ['y' + name[1]]: (p[1] - f.t) / f.h * 100 }),
    },
    transform: {
      reach: 0.18, // the handle lies this far (of the canvas height) from the centre at scale 1
      geo(n, f) {
        const c = [f.l + f.w / 2 + (val(n, 'x') / 100) * f.w, f.t + f.h / 2 + (val(n, 'y') / 100) * f.h];
        const L = this.reach * f.h, s = val(n, 'scale'), t = val(n, 'turn');
        const [dx, dy] = turnBy(L * s, 0, t);
        return { c, L, e: [c[0] + dx, c[1] + dy], s, t };
      },
      build(n, f) {
        const g = this.geo(n, f), r = Math.hypot(g.e[0] - g.c[0], g.e[1] - g.c[1]);
        return {
          shapes: [sv('circle', { cx: g.c[0], cy: g.c[1], r: Math.max(r, 1) }), sv('line', { x1: g.c[0], y1: g.c[1], x2: g.e[0], y2: g.e[1] })],
          handles: [
            { name: 'move', at: g.c, cursor: 'move', title: 'Move (x, y)' },
            { name: 'end', at: g.e, cursor: 'grab', title: 'Turn and scale (Shift: only turn, Alt: only scale)' },
          ],
        };
      },
      start: (n) => ({}),
      move(n, f, name, p, s, e) {
        const g = this.geo(n, f);
        if (name === 'move') return { x: ((p[0] - f.l - f.w / 2) / f.w) * 100, y: ((p[1] - f.t - f.h / 2) / f.h) * 100 };
        const d = [p[0] - g.c[0], p[1] - g.c[1]], out = {};
        if (!e.altKey) out.turn = wrap((Math.atan2(d[1], d[0]) * 180) / Math.PI);
        if (!e.shiftKey) out.scale = Math.hypot(d[0], d[1]) / g.L;
        return out;
      },
    },
    // Crop: the rectangle that is kept.
    crop: {
      geo(n, f) {
        const c = [X(f, val(n, 'x')), Y(f, val(n, 'y'))];
        return { c, hw: val(n, 'width') * 0.005 * f.w, hh: val(n, 'height') * 0.005 * f.h };
      },
      build(n, f) {
        const g = this.geo(n, f);
        return {
          shapes: [sv('rect', { x: g.c[0] - g.hw, y: g.c[1] - g.hh, width: g.hw * 2, height: g.hh * 2 })],
          handles: [
            { name: 'move', at: g.c, cursor: 'move', title: 'Move the rectangle (x, y)' },
            { name: 'e', at: [g.c[0] + g.hw, g.c[1]], cursor: 'ew-resize', title: 'Width' },
            { name: 's', at: [g.c[0], g.c[1] + g.hh], cursor: 'ns-resize', title: 'Height' },
            { name: 'se', at: [g.c[0] + g.hw, g.c[1] + g.hh], cursor: 'nwse-resize', title: 'Width and height' },
          ],
        };
      },
      start: () => ({}),
      move(n, f, name, p) {
        if (name === 'move') return { x: ((p[0] - f.l) / f.w) * 100, y: ((p[1] - f.t) / f.h) * 100 };
        const g = this.geo(n, f), w = (2 * Math.abs(p[0] - g.c[0])) / f.w * 100, h = (2 * Math.abs(p[1] - g.c[1])) / f.h * 100;
        return name === 'e' ? { width: w } : name === 's' ? { height: h } : { width: w, height: h };
      },
    },
    // Mirror: the line (or the two lines) the picture is mirrored across.
    // Tile has no line, so there is nothing to hold.
    mirror: {
      geo(n, f) {
        const mode = val(n, 'mode');
        return { mode, x: X(f, val(n, 'x')), y: Y(f, val(n, 'y')) };
      },
      build(n, f) {
        const g = this.geo(n, f);
        if (g.mode === 'tile') return { shapes: [], handles: [] };
        const shapes = [], vx = g.mode !== 'y', hy = g.mode !== 'x';
        if (vx) shapes.push(sv('line', { x1: g.x, y1: f.t, x2: g.x, y2: f.t + f.h }));
        if (hy) shapes.push(sv('line', { x1: f.l, y1: g.y, x2: f.l + f.w, y2: g.y }));
        const at = vx && hy ? [g.x, g.y] : vx ? [g.x, f.t + f.h / 2] : [f.l + f.w / 2, g.y];
        return { shapes, handles: [{ name: 'move', at, cursor: vx && hy ? 'move' : vx ? 'ew-resize' : 'ns-resize', title: 'Move the mirror line' }] };
      },
      start: () => ({}),
      move(n, f, name, p) {
        const mode = val(n, 'mode'), out = {};
        if (mode !== 'y') out.x = ((p[0] - f.l) / f.w) * 100;
        if (mode !== 'x') out.y = ((p[1] - f.t) / f.h) * 100;
        return out;
      },
    },
    // Polar: the middle and the size of the ring.
    polar: {
      geo(n, f) { return { c: [X(f, val(n, 'x')), Y(f, val(n, 'y'))], r: val(n, 'radius') * 0.01 * f.h }; },
      build(n, f) {
        const g = this.geo(n, f);
        return {
          shapes: [sv('circle', { cx: g.c[0], cy: g.c[1], r: Math.max(g.r, 1) })],
          handles: [
            { name: 'move', at: g.c, cursor: 'move', title: 'Move the middle (x, y)' },
            { name: 'end', at: [g.c[0] + g.r, g.c[1]], cursor: 'ew-resize', title: 'Radius of the ring' },
          ],
        };
      },
      start: () => ({}),
      move(n, f, name, p) {
        if (name === 'move') return { x: ((p[0] - f.l) / f.w) * 100, y: ((p[1] - f.t) / f.h) * 100 };
        const g = this.geo(n, f);
        return { radius: Math.hypot(p[0] - g.c[0], p[1] - g.c[1]) / f.h * 100 };
      },
    },
    // A comp in a block that it does not fill: its picture, as an Image.
    comp: {
      as(n, f) { const m = /^(\d+)x(\d+)$/.exec(shownComp(n.node)?.format || ''), all = F().css, size = { iw: m ? +m[1] : all[0], ih: m ? +m[2] : all[1] }; return { ...n, node: { ...n.node, params: { ...n.node.params, ...size } } }; },
      build(n, f) { return f.block && val(n, 'fit') !== 'fill' ? KINDS.image.build(this.as(n, f), f) : { shapes: [], handles: [] }; },
      start: () => ({}),
      move(n, f, ...rest) { return KINDS.image.move(this.as(n, f), f, ...rest); },
    },
    image: {
      geo(n, f) {
        const fit = val(n, 'fit');
        const iw = val(n, 'iw') || 1, ih = val(n, 'ih') || 1, rx = f.css[0] / iw, ry = f.css[1] / ih;
        const sx = fit === 'stretch' ? rx : fit === 'contain' ? Math.min(rx, ry) : Math.max(rx, ry);
        const sy = fit === 'stretch' ? ry : sx;
        const hw1 = (iw * sx * f.k) / 2, hh1 = (ih * sy * f.k) / 2, s = val(n, 'scale') * byHowMuch(n, f, hh1 * 2 * val(n, 'scale')), q = held(n, f);
        return { c: spot(n, f, hw1 * s * 2, hh1 * s * 2), hw1, hh1, hw: hw1 * s, hh: hh1 * s, q, side: q.map((v) => (v > 0 ? -1 : 1)) };
      },
      build(n, f) {
        const g = this.geo(n, f);
        return {
          shapes: [sv('rect', { x: g.c[0] - g.hw, y: g.c[1] - g.hh, width: g.hw * 2, height: g.hh * 2 })],
          handles: [
            { name: 'move', at: g.c, cursor: 'move', title: 'Move the picture' },
            { name: 'scale', at: [g.c[0] + g.side[0] * g.hw, g.c[1] + g.side[1] * g.hh], cursor: g.side[0] === g.side[1] ? 'nwse-resize' : 'nesw-resize', title: 'Scale the picture' },
          ],
        };
      },
      start: (n) => ({}),
      move(n, f, name, p, s) {
        if (name === 'move') return f.block ? slid(f, p, s) : { x: ((p[0] - f.l) / f.w) * 100, y: ((p[1] - f.t) / f.h) * 100 };
        const g = this.geo(n, f), base = Math.hypot(g.hw1 * (1 + Math.abs(g.q[0])), g.hh1 * (1 + Math.abs(g.q[1])));
        return { scale: Math.hypot(p[0] - g.c[0] - g.q[0] * g.hw, p[1] - g.c[1] - g.q[1] * g.hh) / Math.max(base, 1) };
      },
    },
    // A Layout: its masks, and a grip on every border between two of them (masks.js).
    layout: {
      build: (n, f) => api.masks.build(n, f),
      start: (n, f, p, name) => api.masks.border(n, f, +name.slice(4)),
      move: (n, f, name, p, s) => ({ [s.key]: dragEdge(s.text, s.edge, (s.edge.axis === 'x' ? p[0] - s.p[0] : p[1] - s.p[1]) / f.k) }),
    },
    // A sun (a Light of the kind "sun", or the default light of a Light Cast): an arrow from the middle of
    // the canvas towards where the light comes from. Its direction is "angle"; the higher the sun stands,
    // the shorter the arrow (straight above: no arrow left).
    sun: {
      reach: 0.3, // the arrow of a sun on the horizon, in canvas heights
      geo(n, f) {
        const c = [f.l + f.w / 2, f.t + f.h / 2], L = this.reach * f.h, a = rad(val(n, 'angle')), k = Math.cos(rad(val(n, 'elevation'))) * L;
        return { c, L, e: [c[0] + Math.cos(a) * k, c[1] + Math.sin(a) * k] };
      },
      build(n, f) {
        const g = this.geo(n, f);
        return {
          shapes: [sv('circle', { cx: g.c[0], cy: g.c[1], r: g.L }), sv('line', { x1: g.c[0], y1: g.c[1], x2: g.e[0], y2: g.e[1] })],
          handles: [{ name: 'end', at: g.e, cursor: 'grab', title: 'Where the light comes from (angle); nearer to the middle is higher (elevation). Shift snaps to 15 degrees' }],
        };
      },
      start: () => ({}),
      move(n, f, name, p, s, e) {
        const g = this.geo(n, f), d = [p[0] - g.c[0], p[1] - g.c[1]];
        let a = (Math.atan2(d[1], d[0]) * 180) / Math.PI;
        if (e.shiftKey) a = Math.round(a / 15) * 15;
        return { angle: wrap(a), elevation: (Math.acos(Math.min(Math.hypot(d[0], d[1]) / g.L, 1)) * 180) / Math.PI };
      },
    },
    // A Light: a point light is a lamp you drag, with a ring at its falloff radius; a sun is the arrow above.
    light: {
      geo(n, f) { return { c: [X(f, val(n, 'x')), Y(f, val(n, 'y'))], r: val(n, 'radius') * 0.01 * f.h }; },
      build(n, f) {
        if (val(n, 'kind') === 'sun') return KINDS.sun.build(n, f);
        if (n.wired?.has('pos')) return { shapes: [], handles: [] }; // its place comes from a wire
        if (deep(n)) return KINDS.space.build(n, f);
        const g = this.geo(n, f);
        return {
          shapes: [sv('circle', { cx: g.c[0], cy: g.c[1], r: Math.max(g.r, 1) }), sv('circle', { cx: g.c[0], cy: g.c[1], r: 13 })],
          handles: [
            { name: 'move', at: g.c, cursor: 'move', title: 'Move the lamp (x, y)' },
            { name: 'end', at: [g.c[0] + g.r, g.c[1]], cursor: 'ew-resize', title: 'Falloff radius: half of the light is left here' },
          ],
        };
      },
      start: (n, f, p, name) => (val(n, 'kind') !== 'sun' && deep(n) ? KINDS.space.start(n, f, p, name) : {}),
      move(n, f, name, p, s, e) {
        if (val(n, 'kind') === 'sun') return KINDS.sun.move(n, f, name, p, s, e);
        if (s.P) return KINDS.space.move(n, f, name, p, s, e);
        if (name === 'move') return { x: ((p[0] - f.l) / f.w) * 100, y: ((p[1] - f.t) / f.h) * 100 };
        const g = this.geo(n, f);
        return { radius: Math.hypot(p[0] - g.c[0], p[1] - g.c[1]) / f.h * 100 };
      },
    },
    space: {
      reach: 84, // how long an arrow is on the screen, in pixels
      // The place in space (view3d.js), from the parameters and back. A Light calls its z "height".
      place: (n, f) => [((val(n, 'x') - 50) * f.w) / f.h, val(n, 'y') - 50, +val(n, zOf(n)) || 0],
      params: (n, f, P) => ({ x: 50 + (P[0] * f.h) / f.w, y: 50 + P[1], z: P[2] }),
      screen: (f, at) => [f.l + f.w / 2 + (at[0] / 100) * f.h, f.t + f.h / 2 + (at[1] / 100) * f.h],
      ray: (f, eye, p) => eye.ray([((p[0] - f.l - f.w / 2) / f.h) * 100, ((p[1] - f.t - f.h / 2) / f.h) * 100]),
      // Which axes the hand may move: not those a wire or a Drive moves, or a subnet does not show.
      free(n) {
        return ['x', 'y', 'z'].filter((a) => {
          const k = a === 'z' ? zOf(n) : a, own = n.map?.[k] || k, d = (n.outer || n.node).drives?.[own];
          return n.def.params[k] && !(d && !d.add) && !n.wired?.has(PORT + own) && (!n.only || n.only.includes(k));
        });
      },
      build(n, f) {
        const view = api.view(n.id), shapes = [], parts = [], handles = [];
        const note = (x, y, text) => { const t = sv('text', { x, y, 'text-anchor': 'middle', class: 'gnote' }); t.textContent = text; parts.push(t); };
        if (view.lost) { note(f.l + f.w / 2, f.t + 26, 'A wire moves the camera, so there are no arrows here'); return { shapes, handles, parts }; }
        const eye = eyeOf(view.cam), P = this.place(n, f), here = eye.to(P), free = this.free(n);
        if (!here) return { shapes, handles };
        const c = this.screen(f, here.at), at = (Q) => { const q = eye.to(Q); return q && this.screen(f, q.at); };
        const L = (this.reach * 100) / (f.h * here.s); // an arrow of that many pixels, in space
        // How large the shape is: the source of a smoke is often not in the picture itself.
        if ((n.def.params.width || n.def.params.size?.tab === 'Place') && n.def.params.turn && !n.def.gizmo?.handles) { // (a Mesh In: the cube its model lies in; a Shape 3D draws its own: sides)
          const size = n.def.params.width ? ['width', 'height', 'depth'].map((k) => val(n, k) / 2) : [0, 0, 0].map(() => val(n, 'size') / 2), turn = { turn: val(n, 'turn'), tilt: val(n, 'tilt'), roll: val(n, 'roll') };
          const solid = val(n, 'solid') ?? val(n, 'shape'); // (a Falloff in space calls its shape "solid")
          if (solid === 'sphere') {
            shapes.push(sv('circle', { cx: c[0], cy: c[1], r: Math.max(1, (size[0] * here.s * f.h) / 100) }));
            // a Falloff: where it has faded to nothing, "offset" and "reach" further out (pixels of the canvas)
            if (n.def.params.reach) {
              const far = size[0] + (((+val(n, 'offset') || 0) + val(n, 'reach')) / f.css[1]) * 100, rf = Math.max(1, (far * here.s * f.h) / 100), ring = sv('circle', { cx: c[0], cy: c[1], r: rf }), rs = Math.max(1, (size[0] * here.s * f.h) / 100);
              ring.setAttribute('stroke-dasharray', '3 5'); shapes.push(ring);
              handles.push({ name: 'size', at: [c[0] + rs, c[1]], cursor: 'ew-resize', title: 'Size: where it counts fully (width, height and depth together)' }, { name: 'reach', at: [c[0] + rf, c[1]], cursor: 'ew-resize', title: 'How far it fades (reach)' });
            }
          } else if (solid === 'wipe') { /* a plane without an edge: only the arrows */ } else for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit)) {
            const [p, q] = [i, i | bit].map((k) => at(plus(P, turned(size.map((h, j) => (k & (1 << j) ? h : -h)), turn))));
            if (p && q) shapes.push(sv('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1] }));
          }
        }
        // A lamp: the ring at its falloff radius, as on a flat picture.
        if (n.def.params.radius) {
          const r = (val(n, 'radius') * here.s * f.h) / 100;
          shapes.push(sv('circle', { cx: c[0], cy: c[1], r: Math.max(r, 1) }));
          handles.push({ name: 'end', at: [c[0] + r, c[1]], cursor: 'ew-resize', title: 'Falloff radius: half of the light is left here' });
        }
        const on = drag && drag.id === n.id ? drag.name : '';
        // In the workspace of a Model (modelspace.js) a press on the part slides it: its arrows come on demand (W) and
        // its sizes are held by their dots only.
        const ws = api.shaping?.() || null;
        if (!ws || ws.sizes) this.sides(n, f, eye, P, free, on, parts, handles, shapes);
        if (ws ? ws.rings : rotating) {
          if (this.turns(n)) this.rings(f, eye, P, this.ringSize(n, f, eye, P, here), on, parts);
          else if (this.turnable(n)) note(c[0], c[1] + this.reach + 24, 'A wire or a Drive turns it: no rings');
          if (this.turnable(n) || ws) return { shapes, handles, parts };
        }
        if (ws && !ws.arrows) return { shapes, handles, parts };
        const part = (tag, name, cls, attrs, title) => { const e = sv(tag, { ...attrs, class: `axis ${cls}${on === name ? ' on' : ''}`, 'data-h': name }), t = sv('title'); t.textContent = title; e.append(t); parts.push(e); };
        const flat = (pts) => pts.map((q) => q.join(',')).join(' ');
        for (const two of ['xy', 'xz', 'yz']) {
          const [a, b] = two, N = AXES[NORMAL[two]];
          if (!free.includes(a) || !free.includes(b) || Math.abs(dot(N, eye.look)) < 0.12) continue; // seen from its side a square is nothing to hold
          const pts = [[0.3, 0.3], [0.55, 0.3], [0.55, 0.55], [0.3, 0.55]].map(([i, j]) => at(plus(plus(P, AXES[a], L * i), AXES[b], L * j)));
          if (pts.every(Boolean)) part('polygon', two, 'plane a' + NORMAL[two], { points: flat(pts) }, `Move over ${a} and ${b} (Ctrl: in steps of 5, Shift: along one of them)`);
        }
        for (const a of free) {
          const t = at(plus(P, AXES[a], L)), len = t && Math.hypot(t[0] - c[0], t[1] - c[1]);
          if (!t || len < this.reach * 0.14) continue; // it points straight at you: turn the camera to hold it
          // (in the workspace of a Model the tips are fat, as in WOMP: easy to take on a part that fills the picture)
          const fat = ws ? [16, 7.5] : [11, 5], u = [(t[0] - c[0]) / len, (t[1] - c[1]) / len], out = Math.min(10, len * 0.4), neck = [t[0] - u[0] * fat[0], t[1] - u[1] * fat[0]];
          const line = { x1: c[0] + u[0] * out, y1: c[1] + u[1] * out, x2: t[0], y2: t[1] };
          const title = `Move along ${a}${a === 'y' ? ' (up and down)' : a === 'z' ? ' (towards you and away)' : ''}. Ctrl: in steps of 5`;
          part('line', a, 'shaft a' + a, { ...line, x2: neck[0], y2: neck[1] }, title);
          part('polygon', a, 'tip a' + a, { points: flat([t, [neck[0] - u[1] * fat[1], neck[1] + u[0] * fat[1]], [neck[0] + u[1] * fat[1], neck[1] - u[0] * fat[1]]]) }, title);
          part('line', a, 'grab', line, title); // wide and unseen, easy to hit
        }
        if (free.length === (n.def.params[zOf(n)] ? 3 : 2)) handles.push({ name: 'move', at: c, cursor: 'move', ...(ws ? { square: true } : null), title: 'Move it in the plane of the screen (Ctrl: in steps of 5, Shift: along one axis)' });
        if (api.byHand(n.id)) note(c[0], c[1] + this.reach + 24, 'In your hand: its keys take over again when you let go');
        return { shapes, handles, parts };
      },
      // The handles of the size a node declares (gizmo.handles, from its own parameters: SHAPE_HANDLES in volume.js): its
      // outline as it really is, a face on every side that looks at you (it lights up, a dot in its middle; seen from its
      // edge it has none), a ring that sets a radius, a dot for one number (a wall, a top, a round corner). All of them
      // turn with the shape.
      sides(n, f, eye, P, free, on, parts, handles, shapes) {
        const spec = handlesOf(n);
        if (!spec || n.wired?.has(PORT + 'width')) return false;
        const turn = this.turnOf(n), h = ['width', 'height', 'depth'].map((k) => (+val(n, k) || 0) / 2), p = (k) => val(n, k);
        const at = (Q) => { const q = eye.to(Q); return q && this.screen(f, q.at); };
        const world = (v) => plus(P, turned(v, turn)), path = (pts, close) => { const s = pts.map((v) => at(world(v))); return s.every(Boolean) ? `M ${s.map((q) => q.join(' ')).join(' L ')}${close ? ' Z' : ''}` : null; };
        const keys = 'Alt: both sides, Shift: keep the proportions, Ctrl: in steps of 5';
        const group = (cls, name, d, title, cursor) => {
          const g = sv('g', { class: cls + (on === name ? ' on' : ''), 'data-h': name });
          g.append(sv('path', { d, class: 'gside-hit' }), sv('path', { d, class: 'gedge' }));
          const t = sv('title'); t.textContent = title; g.append(t); if (cursor) g.style.cursor = cursor; parts.push(g);
        };
        const here = eye.to(P), c = here && this.screen(f, here.at), px = here ? (here.s * f.h) / 100 : 0; // (screen pixels in one unit, at its middle)
        if (!c) return true;
        const tiny = Math.min(...h.filter((v) => v > 0)) * px < (coarse() ? 22 : 8);
        if (spec.outline) for (const line of spec.outline(h, p)) { const d = path(line); if (d) shapes.push(sv('path', { d })); }
        // In the workspace of a Model the wire of the true shape, as in WOMP: a ball as rings of latitude and longitude, seen
        // also where it sinks into a soft seam (the lines are drawn over the picture)
        if (api.shaping?.() && val(n, 'shape') === 'sphere') {
          const r = h[0], rings = [circle('y', r), circle('x', r), circle('z', r), circle('y', r * 0.866, r * 0.5), circle('y', r * 0.866, -r * 0.5)];
          for (const line of rings) { const d = path(line); if (d) { const w = sv('path', { d, class: 'gwire' }); w.dataset.solid = '1'; shapes.push(w); } }
        }
        const title = (k) => k[0].toUpperCase() + k.slice(1);
        spec.handles.forEach((s, k) => {
          const name = `h${k}`;
          if (tiny && !(s.kind === 'ring' && s.silhouette)) return; // (too small: the middle, and a sphere its rim)
          if (s.kind === 'ring' && s.silhouette) {
            const rim = silhouette(eye, here, P, h[0], (q) => this.screen(f, q)), d = `M ${rim.map((q) => q.join(' ')).join(' L ')} Z`;
            shapes.push(sv('path', { d }));
            group('gside', name, d, `The rim: the radius (${s.param}). Ctrl: in steps of 5`, 'nesw-resize');
            const top = rim.reduce((a, b) => (b[0] - b[1] > a[0] - a[1] ? b : a)); // (the dot at the top right of the rim)
            handles.push({ name, at: top, cursor: 'nesw-resize', small: true, title: `The radius (${s.param}). Ctrl: in steps of 5` });
          } else if (s.kind === 'ring') {
            const pts = circleAt(s, h, p), d = path(pts, true);
            if (!d) return;
            const right = pts.map((v) => at(world(v))).reduce((a, b) => (b[0] > a[0] ? b : a));
            group('gside', name, d, `${title(s.param)}: drag the ring (from the middle; Ctrl: in steps of 5)`, 'ew-resize');
            handles.push({ name, at: right, cursor: 'ew-resize', small: true, title: `${title(s.param)}: drag the ring (Ctrl: in steps of 5)` });
          } else if (s.kind === 'dot') {
            if (s.small && Math.min(...h) * px < s.small) return; // too small to hold besides the rest
            const q = at(world(s.at(h, p)));
            if (q) handles.push({ name, at: q, cursor: 'crosshair', small: true, dot: true, title: `${title(s.param)}: drag it` });
          } else if (s.kind === 'face') {
            const i = AXIS3[s.axis];
            for (const sign of [1, -1]) {
              const unit = [0, 0, 0]; unit[i] = sign;
              const N = turned(unit, turn);
              if (dot(N, eye.look) > -0.12) continue; // its back, or seen from its edge
              const own = s.shape ? s.shape(h, sign) : faceOf(h, i, sign), ext = s.extent ? s.extent(h) : h[i];
              const d = own && path(own, true), mid = at(plus(P, N, ext));
              if (!mid) continue;
              const fname = `${name}${sign > 0 ? '+' : '-'}`;
              if (d && !api.shaping?.()) group('gface', fname, d, `${title(s.param)}: drag this side (${keys})`, 'move'); // (a point, such as the tip of a cone, has only its dot)
              handles.push({ name: fname, at: mid, cursor: 'move', small: true, title: `${title(s.param)}: this side (${keys})` });
            }
          }
        });
        return true;
      },
      turnOf: (n) => ({ turn: val(n, 'turn') || 0, tilt: val(n, 'tilt') || 0, roll: val(n, 'roll') || 0 }),
      // Can it be turned by the rings: it has turn, tilt and roll, and none is moved by a wire or a Drive (that does not add).
      turnable: (n) => ['turn', 'tilt', 'roll'].every((k) => n.def.params[k]),
      turns(n) {
        return this.turnable(n) && ['turn', 'tilt', 'roll'].every((k) => {
          const own = n.map?.[k] || k, d = (n.outer || n.node).drives?.[own];
          return !(d && !d.add) && !n.wired?.has(PORT + own) && (!n.only || n.only.includes(k));
        });
      },
      // How large the rings are, in space: just outside the shape as it is seen (its box, a ball by its axes), with a
      // radius of at least 56 pixels, so a small shape keeps rings to hold, and at most 45 % of the picture.
      ringSize(n, f, eye, P, here) {
        const h = n.def.params.width ? ['width', 'height', 'depth'].map((k) => (+val(n, k) || 0) / 2) : [0, 0, 0].map(() => (+val(n, 'size') || 0) / 2), t = this.turnOf(n), c = this.screen(f, here.at);
        const ball = (val(n, 'shape') ?? 'sphere') === 'sphere' && n.node.type === 'shape3d';
        const pts = ball ? [0, 1, 2].flatMap((i) => [1, -1].map((s) => { const v = [0, 0, 0]; v[i] = s * h[i]; return v; })) : [0, 1, 2, 3, 4, 5, 6, 7].map((k) => h.map((v, j) => (k & (1 << j) ? v : -v)));
        let far = 0;
        for (const v of pts) { const q = eye.to(plus(P, turned(v, t))); if (q) { const s = this.screen(f, q.at); far = Math.max(far, Math.hypot(s[0] - c[0], s[1] - c[1])); } }
        const px = Math.min(Math.max(far * 1.1 + 12, this.ringPx[0]), Math.max(this.ringPx[0], this.ringPx[1] * Math.min(f.w, f.h)));
        // (seen in perspective a ring reaches further on its near side: measured and made right twice)
        let R = (px * 100) / (f.h * here.s);
        for (let k = 0; k < 2; k++) {
          let most = 0;
          for (const a of ['x', 'y', 'z']) {
            const { u, w } = ringBasis(AXES[a]);
            for (let i = 0; i < 32; i++) { const t = (i / 32) * 2 * Math.PI, q = eye.to(plus(plus(P, u, R * Math.cos(t)), w, R * Math.sin(t))); if (q) { const s = this.screen(f, q.at); most = Math.max(most, Math.hypot(s[0] - c[0], s[1] - c[1])); } }
          }
          if (most > 1) R *= px / most;
        }
        return R;
      },
      ringPx: [56, 0.45], // the least, in pixels, and the most, as a part of the picture
      // Three rings around P, one around each axis of the world (red x, green y, blue z), of radius R in space.
      rings(f, eye, P, R, on, parts) {
        const at = (Q) => { const q = eye.to(Q); return q && this.screen(f, q.at); };
        for (const a of ['x', 'y', 'z']) {
          const { u, w } = ringBasis(AXES[a]), pts = [];
          for (let i = 0; i <= 64; i++) { const t = (i / 64) * 2 * Math.PI; pts.push(at(plus(plus(P, u, R * Math.cos(t)), w, R * Math.sin(t)))); }
          if (!pts.every(Boolean)) continue;
          const d = `M ${pts.map((q) => q.join(' ')).join(' L ')} Z`, name = 'r' + a, title = `Turn around ${a}${a === 'y' ? ' (upright)' : a === 'z' ? ' (towards you)' : ''}: drag along the ring. Ctrl: in steps of 15°, Escape: back`;
          for (const cls of ['rgrab', 'ring']) {
            const e = sv('path', { d, class: `axis ${cls} a${a}${on === name ? ' on' : ''}`, 'data-h': name }), t = sv('title');
            t.textContent = title; e.append(t); parts.push(e);
          }
        }
      },
      // A drag on a ring: the angle the pointer went around the middle on the screen, the way the ring turns there.
      spin(n, f, p, s, e) {
        const r = s.ring;
        if (!r.c) return {};
        let a = Math.atan2(p[1] - r.c[1], p[0] - r.c[0]) - r.a, d = a - r.was;
        d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); // (round and round: it goes on past half a turn)
        r.was += d;
        let deg = (r.sign * r.was * 180) / Math.PI;
        if (e.ctrlKey) deg = inSteps(deg, 15);
        if (s.typed != null) deg = s.typed;
        const out = afterTurn(r.t0, AXES[r.axis], deg, r.last);
        r.last = out;
        s.label = `${r.axis} ${Math.round(deg * 10) / 10}°${e.ctrlKey ? '  steps of 15' : ''}`;
        return out;
      },
      start(n, f, p, name) {
        const eye = eyeOf(api.view(n.id).cam), P = this.place(n, f), held = HELD.exec(name || ''), ring = /^r([xyz])$/.exec(name || '');
        if (ring) { // which way round on the screen is a positive turn: as a point of the ring moves when it is turned a little
          const here = eye.to(P), c = here && this.screen(f, here.at), t0 = this.turnOf(n), r = { axis: ring[1], c, t0, last: t0, was: 0, a: 0, sign: 1 };
          if (c && p) {
            const { u, w } = ringBasis(AXES[r.axis]), L = (this.reach * 100) / (f.h * here.s), on = (t) => { const q = eye.to(plus(plus(P, u, L * Math.cos(t)), w, L * Math.sin(t))); return q && this.screen(f, q.at); };
            let sum = 0;
            for (let i = 0; i < 8; i++) {
              const t = (i / 8) * 2 * Math.PI, q0 = on(t), q1 = on(t + 0.01);
              if (q0 && q1) { let d = Math.atan2(q1[1] - c[1], q1[0] - c[0]) - Math.atan2(q0[1] - c[1], q0[0] - c[0]); d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); sum += d; }
            }
            r.sign = sum < 0 ? -1 : 1;
            r.a = Math.atan2(p[1] - c[1], p[0] - c[0]);
          }
          return { P, ring: r };
        }
        const s = { P, look: eye.look, grip: p && !['end', 'size', 'reach'].includes(name) && !held && this.grip(this.ray(f, eye, p), P, name, eye.look) };
        const spec = held && handlesOf(n), one = spec?.handles[+held[1]];
        if (!one || !p) return s;
        const turn = this.turnOf(n), h = ['width', 'height', 'depth'].map((k) => (+val(n, k) || 0) / 2), param = (k) => val(n, k), here = eye.to(P);
        s.held = { one, h, turn, c: here && this.screen(f, here.at), px: here ? (here.s * f.h) / 100 : 1, p0: p, v0: +val(n, one.param) || 0, sizes0: Object.fromEntries(['width', 'height', 'depth'].map((k) => [k, +val(n, k) || 0])) };
        if (one.kind === 'face') {
          const i = AXIS3[one.axis], unit = [0, 0, 0]; unit[i] = held[2] === '-' ? -1 : 1;
          const N = turned(unit, turn), ext = one.extent ? one.extent(h) : h[i], F0 = plus(P, N, ext);
          Object.assign(s.held, { i, N, ext, t0: alongLine(this.ray(f, eye, p), F0, N), F0 });
        } else if (one.kind === 'dot') {
          const Q0 = one.at(h, param), D = turned(one.along, turn), A0 = plus(P, turned(Q0, turn));
          Object.assign(s.held, { Q0, D, A0, t0: alongLine(this.ray(f, eye, p), A0, D) });
        } else if (one.kind === 'ring' && !one.silhouette) {
          const Cr = plus(P, turned((() => { const v = [0, 0, 0]; v[AXIS3[one.axis]] = one.at(h, param); return v; })(), turn)), cr = eye.to(Cr);
          Object.assign(s.held, { r0: one.r(h, param), cr: cr && this.screen(f, cr.at) });
        }
        return s;
      },
      // The place on the axis or the plane that the pointer is at.
      grip(ray, P, name, look) {
        if (AXES[name]) { const t = alongLine(ray, P, AXES[name]); return t === null ? null : plus(P, AXES[name], t); }
        return onPlane(ray, P, name === 'move' ? look : AXES[NORMAL[name]]);
      },
      move(n, f, name, p, s, e) {
        const eye = eyeOf(api.view(n.id).cam);
        if (name === 'end') { const here = eye.to(this.place(n, f)), c = here && this.screen(f, here.at); return c ? { radius: (Math.hypot(p[0] - c[0], p[1] - c[1]) / f.h / here.s) * 100 } : {}; }
        // (a Falloff in space: its size, as much each way, and its reach, in % of the canvas height on the screen at its depth)
        if (name === 'size' || name === 'reach') {
          const here = eye.to(this.place(n, f)), c = here && this.screen(f, here.at); if (!c) return {};
          const pct = (Math.hypot(p[0] - c[0], p[1] - c[1]) / f.h / here.s) * 100, k = (v) => Math.max(0, Math.round(v * 10) / 10);
          if (name === 'size') return { width: k(pct * 2), height: k(pct * 2), depth: k(pct * 2) };
          return { reach: Math.max(1, Math.round(((pct - val(n, 'width') / 2) / 100) * f.css[1] - (+val(n, 'offset') || 0))) };
        }
        if (s.ring) return this.spin(n, f, p, s, e);
        if (s.held) return this.hold(n, f, eye, p, s, e);
        const now = s.grip && this.grip(this.ray(f, eye, p), s.P, name, s.look);
        if (!now) return {};
        const to = this.params(n, f, plus(s.P, plus(now, s.grip, -1))), out = {}, was = this.params(n, f, s.P);
        let axes = name === 'move' || name.length === 2 ? (name === 'move' ? this.free(n) : [...name]) : [name];
        // Shift on the middle or a square: only along the axis it went furthest
        if (e.shiftKey && axes.length > 1) axes = [axes.reduce((a, b) => (Math.abs(to[b] - was[b]) > Math.abs(to[a] - was[a]) ? b : a))];
        for (const a of axes) out[a === 'z' ? zOf(n) : a] = e.ctrlKey ? inSteps(to[a]) : to[a];
        return out;
      },
      // A handle of the size in the hand (sides): what it writes for the pointer at p.
      hold(n, f, eye, p, s, e) {
        const { one, h, c, px, p0, v0 } = s.held, param = (k) => val(n, k), out = {}, names = ['width', 'height', 'depth'];
        const note = (k) => (e.altKey && one.kind === 'face' ? 'both sides' : e.shiftKey && one.kind === 'face' ? 'proportions kept' : e.ctrlKey && k ? 'steps of ' + k : '');
        if (one.kind === 'ring') {
          // from the middle: as much larger as the pointer is further from the middle of the ring than at the press
          const m = one.silhouette ? c : s.held.cr || c, k = m ? Math.hypot(p[0] - m[0], p[1] - m[1]) / Math.max(Math.hypot(p0[0] - m[0], p0[1] - m[1]), 1e-6) : 1;
          let v = one.silhouette ? v0 * k : one.to(s.held.r0 * k, h, param);
          if (e.ctrlKey) v = inSteps(v);
          if (s.typed != null) v = s.typed;
          out[one.param] = Math.max(0, v);
          s.label = label([one.param], [out[one.param]], { note: note(5) }, api.shaping?.() ? ' cm' : ' %');
          return out;
        }
        if (one.kind === 'dot') {
          const t = alongLine(this.ray(f, eye, p), s.held.A0, s.held.D);
          if (t === null || s.held.t0 === null) return {};
          const Q = plus(s.held.Q0, one.along, t - s.held.t0);
          let v = one.to(Q, h, param);
          if (e.ctrlKey && one.step) v = inSteps(v, one.step);
          if (s.typed != null) v = s.typed;
          out[one.param] = v;
          s.label = label([one.param], [v], { note: one.step ? note(one.step) : '' }, one.step ? ' %' : '');
          return out;
        }
        const { i, N, ext, t0, F0 } = s.held, t = alongLine(this.ray(f, eye, p), F0, N);
        if (t === null || t0 === null) return {};
        const middle = this.free(n).length === 3, r = resize({ half: [ext], side: [1], d: [t - t0], both: !!e.altKey, step: e.ctrlKey ? 5 : 0, middle, exact: s.typed ?? null });
        let full = r.full[0];
        const k = ext > 1e-9 ? full / (2 * ext) : 1;
        if (e.shiftKey) for (const q of names) out[q] = s.held.sizes0[q] * k; // every size as much (as it was at the press)
        out[one.param] = full;
        if (!r.both) { const to = this.params(n, f, plus(s.P, N, (full - 2 * ext) / 2)); for (const a of ['x', 'y', 'z']) out[a === 'z' ? zOf(n) : a] = to[a]; }
        const shown = e.shiftKey ? names : [one.param];
        s.label = label(shown, shown.map((q) => out[q]), { note: !middle ? 'its place is driven: both sides' : note(5) }, api.shaping?.() ? ' cm' : ' %'); // (a Model counts 1 % of the canvas height as 1 cm)
        return out;
      },
    },
    camera: {
      // Two grips in the middle of the canvas: one to look around, one to move.
      build(n, f) {
        const c = [f.l + f.w / 2, f.t + f.h / 2], free = val(n, 'mode') === 'free';
        return {
          shapes: [sv('line', { x1: c[0], y1: c[1], x2: c[0], y2: c[1] + 54 })],
          handles: [
            { name: 'move', at: c, cursor: 'grab', title: free ? 'Look around (turn, tilt). The arrow keys fly, Page Up and Page Down rise and sink' : 'Turn around the middle (turn, tilt)' },
            { name: 'go', at: [c[0], c[1] + 54], cursor: free ? 'all-scroll' : 'ns-resize', title: free ? 'Fly: up is forward, sideways is sideways' : 'Nearer or further (distance)' },
          ],
        };
      },
      start: (n) => ({ turn: val(n, 'turn'), tilt: val(n, 'tilt'), distance: val(n, 'distance'), zoom: val(n, 'zoom'), right: val(n, 'right'), up: val(n, 'up'), back: val(n, 'back') }),
      move(n, f, name, p, s) {
        const dx = p[0] - s.p[0], dy = p[1] - s.p[1], free = val(n, 'mode') === 'free';
        if (name === 'move') return free ? { turn: wrap(s.turn + dx * 0.2), tilt: s.tilt - dy * 0.2 } : (([a, b]) => ({ turn: wrap(s.turn + a), tilt: s.tilt + b }))(orbitBy(dx, dy));
        if (!free) return dolly(n, s, Math.exp(dy * 0.006));
        return fly({ ...s }, s.turn, s.tilt, (-dy / f.h) * 300, (dx / f.h) * 300, 0);
      },
    },
    // An HTML node: its block on the page. The left and right side are "width" (a side alone, Alt: both, Ctrl: steps of 5),
    // the dot at the bottom right "size" (1em: all that is in em grows with it), the middle moves it.
    html: {
      geo(n, f) {
        const W = (val(n, 'width') / 100) * f.w, H = Math.max((api.htmlHeight?.(n.id) || 0) * f.k, 24);
        const [sx, sy] = { middle: [-0.5, -0.5], 'top left': [0, 0], top: [-0.5, 0], bottom: [-0.5, -1] }[val(n, 'anchor')] || [-0.5, -0.5];
        const ax = X(f, val(n, 'x')), ay = Y(f, val(n, 'y')), L = ax + sx * W, T = ay + sy * H;
        return { ax, ay, sx, sy, W, H, L, T, R: L + W, B: T + H };
      },
      build(n, f) {
        const g = this.geo(n, f), on = drag && drag.id === n.id ? drag.name : '', parts = [], keys = 'Alt: both sides, Ctrl: in steps of 5';
        const outline = sv('rect', { x: g.L, y: g.T, width: g.W, height: g.H });
        for (const [name, x] of [['w', g.L], ['e', g.R]]) {
          const grp = sv('g', { class: 'gside' + (on === name ? ' on' : ''), 'data-h': name }), d = `M ${x} ${g.T} L ${x} ${g.B}`;
          grp.append(sv('path', { d, class: 'gside-hit' }), sv('path', { d, class: 'gedge' }));
          const t = sv('title'); t.textContent = `How wide the block is (width): this side (${keys})`; grp.append(t); grp.style.cursor = 'ew-resize'; parts.push(grp);
        }
        return { shapes: [outline], parts, handles: [
          { name: 'move', at: [g.L + g.W / 2, g.T + g.H / 2], cursor: 'move', title: 'Move (x, y). Shift: along one axis, Ctrl: in steps of 5' },
          { name: 'w', at: [g.L, g.T + g.H / 2], cursor: 'ew-resize', small: true, title: `Width: this side (${keys})` },
          { name: 'e', at: [g.R, g.T + g.H / 2], cursor: 'ew-resize', small: true, title: `Width: this side (${keys})` },
          { name: 'size', at: [g.R, g.B], cursor: 'nwse-resize', title: 'The size of 1em: all that is in em grows with it (Ctrl: in steps of 0.5)' },
        ] };
      },
      start(n, f) { return { g0: f && this.geo(n, f), size: val(n, 'size') }; },
      move(n, f, name, p, s, e = {}) {
        const d = [p[0] - s.p[0], p[1] - s.p[1]], g0 = s.g0 || this.geo(n, f);
        if (name === 'move') {
          const m = e.shiftKey ? lockAxis(d) : d;
          let x = s.x + (m[0] / f.w) * 100, y = s.y + (m[1] / f.h) * 100;
          if (e.ctrlKey) { x = inSteps(x); y = inSteps(y); }
          return { x, y };
        }
        if (name === 'size') {
          // as much larger as the block gets higher, from its top
          let size = s.size * Math.max(0.05, (g0.H + d[1]) / Math.max(g0.H, 1));
          if (e.ctrlKey) size = inSteps(size, 0.5);
          if (s.typed != null) size = s.typed;
          s.label = label(['size'], [size], {}, ' %');
          return { size };
        }
        const unit = f.w / 100, r = resize({ half: [g0.W / 2], side: [SIDES[name][0]], d: [d[0]], both: !!e.altKey, step: e.ctrlKey ? 5 : 0, unit, exact: s.typed ?? null });
        const out = { width: r.full[0] / unit };
        if (!r.both) { const L = SIDES[name][0] < 0 ? g0.R - r.full[0] : g0.L; out.x = ((L - g0.sx * r.full[0] - f.l) / f.w) * 100; }
        s.label = label(['width'], [out.width], { note: r.both ? 'both sides' : e.ctrlKey ? 'steps of 5' : '' });
        return out;
      },
    },
    text: {
      // The same box the page makes for the letters: measured with the same style.
      style(el, n, f) {
        const align = val(n, 'align');
        Object.assign(el.style, {
          position: 'absolute', margin: '0', fontFamily: familyOf({ file: val(n, 'file'), font: val(n, 'font') }), fontStretch: (STRETCH[val(n, 'stretch')] || 100) + '%',
          fontWeight: String(Math.round(val(n, 'weight'))), letterSpacing: val(n, 'tracking') + 'em', lineHeight: String(val(n, 'leading')), textAlign: align,
        });
        if (el.textContent !== val(n, 'text')) el.textContent = val(n, 'text');
        setSize(el, Object.fromEntries(['text', 'fit', 'size', 'width', 'height', 'leading'].map((k) => [k, val(n, k)]).concat(limits(n, f))), f.grow === 'x' ? f.all.w : f.w, f.grow === 'y' ? f.all.h : f.h);
        return { align, shift: { left: 0, center: -0.5, right: -1 }[align] ?? -0.5 };
      },
      geo(n, f) {
        const { align, shift } = this.style(measure, n, f);
        const bw = measure.offsetWidth, bh = measure.offsetHeight;
        const [ax, ay] = f.block ? anchorIn([f.l, f.t, f.w, f.h], bw, bh, val(n, 'pin'), val(n, 'x'), val(n, 'y'), shift) : [X(f, val(n, 'x')), Y(f, val(n, 'y'))];
        const maxW = (val(n, 'width') / 100) * f.w;
        return { ax, ay, bw, bh, left: ax + shift * bw, top: ay - bh / 2, align, maxW, edge: align === 'center' ? ax + maxW / 2 : align === 'left' ? ax + maxW : ax - maxW };
      },
      // The wrap box (wrap): its left and right side are "width", the widest a line gets, its top and bottom "height" (with
      // fit on box); the dot at the bottom right the size of the letters (fit off). A side moves alone, the side across
      // stays (Alt: both, Ctrl: steps of 5). In a block of a Layout it keeps the one handle of the width it had.
      wrap(n, f, g) {
        const a = { left: 0, center: -0.5, right: -1 }[g.align] ?? -0.5, L = g.ax + a * g.maxW, box = val(n, 'fit') === 'box';
        const H = box ? (val(n, 'height') / 100) * f.h : g.bh, T = box ? g.ay - H / 2 : g.top;
        return { a, L, R: L + g.maxW, T, B: T + H, box };
      },
      build(n, f) {
        const g = this.geo(n, f);
        const frame = sv('rect', { x: g.left - 4, y: g.top - 4, width: g.bw + 8, height: g.bh + 8, class: 'body', 'data-h': 'move' });
        if (f.block) {
          const bound = sv('line', { x1: g.edge, y1: g.top - 10, x2: g.edge, y2: g.top + g.bh + 10 });
          return { shapes: [frame, bound], handles: [{ name: 'width', at: [g.edge, g.ay], cursor: 'ew-resize', title: 'How wide a line may get' }], text: g };
        }
        const w = this.wrap(n, f, g), on = drag && drag.id === n.id ? drag.name : '', parts = [], keys = 'Alt: both sides, Ctrl: in steps of 5';
        const T = Math.min(w.T, g.top) - 6, B = Math.max(w.B, g.top + g.bh) + 6;
        const sides = [['w', w.L, T, w.L, B, 'ew-resize', 'The widest a line gets (width): this side'], ['e', w.R, T, w.R, B, 'ew-resize', 'The widest a line gets (width): this side'],
          ...(w.box ? [['n', w.L, w.T, w.R, w.T, 'ns-resize', 'How high the text may get (height): this side'], ['s', w.L, w.B, w.R, w.B, 'ns-resize', 'How high the text may get (height): this side']] : [])];
        const lines = [];
        for (const [name, x1, y1, x2, y2, cursor, title] of sides) {
          const grp = sv('g', { class: 'gside' + (on === name ? ' on' : ''), 'data-h': name }), d = `M ${x1} ${y1} L ${x2} ${y2}`;
          grp.append(sv('path', { d, class: 'gside-hit' }), sv('path', { d, class: 'gedge' }));
          const t = sv('title'); t.textContent = `${title} (${keys})`; grp.append(t); grp.style.cursor = cursor; parts.push(grp);
          lines.push(sv('line', { x1, y1, x2, y2 }));
        }
        const handles = sides.map(([name, x1, y1, x2, y2, cursor, title]) => ({ name, at: [(x1 + x2) / 2, (y1 + y2) / 2], cursor, small: true, title: `${title} (${keys})` }));
        if (val(n, 'fit') === 'off') handles.push({ name: 'size', at: [g.left + g.bw + 4, g.top + g.bh + 4], cursor: 'nwse-resize', title: 'The size of the letters: drag it (Ctrl: in steps of 1)' });
        return { shapes: [frame, ...lines], parts, handles, text: g };
      },
      start(n, f, p) { const g = f && this.geo(n, f); return g ? { g0: g, w0: this.wrap(n, f, g), size: val(n, 'size'), width: val(n, 'width'), height: val(n, 'height') } : {}; },
      move(n, f, name, p, s, e = {}) {
        if (name === 'move') {
          let d = [p[0] - s.p[0], p[1] - s.p[1]];
          if (e.shiftKey) d = lockAxis(d);
          let x = s.x + (d[0] / f.w) * 100, y = s.y + (d[1] / f.h) * 100;
          if (e.ctrlKey) { x = inSteps(x); y = inSteps(y); }
          return { x, y };
        }
        if (f.block || !s.w0) {
          const g = this.geo(n, f), w = g.align === 'center' ? 2 * Math.abs(p[0] - g.ax) : g.align === 'left' ? p[0] - g.ax : g.ax - p[0];
          return { width: (w / f.w) * 100 };
        }
        const { w0, g0 } = s, d = [p[0] - s.p[0], p[1] - s.p[1]];
        if (name === 'size') {
          // as much larger as the box of the letters gets higher, from its top
          let size = s.size * Math.max(0.05, (g0.bh + d[1]) / Math.max(g0.bh, 1));
          if (e.ctrlKey) size = inSteps(size, 1);
          if (s.typed != null) size = s.typed;
          s.label = label(['size'], [size], { note: e.ctrlKey ? 'steps of 1' : '' });
          return { size };
        }
        const across = name === 'e' || name === 'w', side = SIDES[name], i = across ? 0 : 1, unit = across ? f.w / 100 : f.h / 100;
        const r = resize({ half: [across ? (w0.R - w0.L) / 2 : (w0.B - w0.T) / 2], side: [side[i]], d: [d[i]], both: !!e.altKey, step: e.ctrlKey ? 5 : 0, unit, middle: !n.wired?.has('pos'), exact: s.typed ?? null });
        const full = r.full[0], k = across ? 'width' : 'height', out = { [k]: (full / unit) };
        if (!r.both) {
          // the anchor follows: it stands where it stood in the box (align), now in the new one
          if (across) { const L = side[0] < 0 ? w0.R - full : w0.L; out.x = ((L - w0.a * full - f.l) / f.w) * 100; }
          else { const T = side[1] < 0 ? w0.B - full : w0.T; out.y = ((T + full / 2 - f.t) / f.h) * 100; }
        }
        s.label = label([k], [out[k]], { note: r.both ? 'both sides' : e.ctrlKey ? 'steps of 5' : '' });
        return out;
      },
    },
  };

  // x to the right, y up and z towards you, as the cross of axes of the floor grid draws them.
  const AXES = { x: [1, 0, 0], y: [0, -1, 0], z: [0, 0, 1] }, NORMAL = { xy: 'z', xz: 'y', yz: 'x' };
  const zOf = (n) => (n.def.params.height?.label === 'z' ? 'height' : 'z');
  const HELD = /^h(\d+)([+-]?)$/, AXIS3 = { x: 0, y: 1, z: 2 }; // a handle of the size of a solid in space (sides)
  const faceOf = (h, i, sign) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const v = [0, 0, 0]; v[i] = sign * h[i]; v[(i + 1) % 3] = a * h[(i + 1) % 3]; v[(i + 2) % 3] = b * h[(i + 2) % 3]; return v; });
  const circleAt = (s, h, p) => circle(s.axis, s.r(h, p), s.at(h, p));
  // The handles a node declares by the name of its parameter that picks them (gizmo.handles: 'shape' on a Shape 3D, from
  // SHAPE_HANDLES; a name and not a function, as the library goes to the studio as a message).
  const handlesOf = (n) => { const by = n.def.gizmo?.handles; return by ? SHAPE_HANDLES[val(n, by)] || SHAPE_HANDLES.box : null; };
  // The outline of a ball of radius r around P on the screen (points, through screen()): the circle where the rays from
  // the eye just touch it. With a vanishing point that is a little larger than r at its depth, and an ellipse beside the
  // middle of the picture.
  const silhouette = (eye, here, P, r, screen) => {
    const ray = eye.ray(here.at), toP = plus(P, ray.o, -1), D = Math.hypot(...toP), pts = [];
    const u = ray.flat ? ray.d.map((v) => -v / Math.hypot(...ray.d)) : toP.map((v) => v / D);
    const near = ray.flat || D <= r ? P : plus(P, u, -(r * r) / D), rt = ray.flat || D <= r ? r : (r * Math.sqrt(D * D - r * r)) / D;
    const a = Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [0, u[2], -u[1]], la = Math.hypot(...a), A = a.map((v) => v / la);
    const B = [u[1] * A[2] - u[2] * A[1], u[2] * A[0] - u[0] * A[2], u[0] * A[1] - u[1] * A[0]];
    for (let k = 0; k < 64; k++) { const t = (k / 64) * 2 * Math.PI, q = eye.to(plus(plus(near, A, rt * Math.cos(t)), B, rt * Math.sin(t))); if (q) pts.push(screen(q.at)); }
    return pts;
  };
  // Does this lamp hang in a scene with depth? For a Light Cast it hangs above a flat picture.
  const deep = (n) => !api.view(n.id).flat;

  // A step of a free Camera: forward along where it looks, sideways, and straight up.
  // Nearer and further around the middle, as in Blender and Houdini: the camera itself goes nearer (distance) and keeps
  // its lens (zoom times distance), so what is in front grows. Changing the distance alone keeps the middle as large and
  // only bends the perspective. Flat has no nearer: there it is the zoom. Below the nearest distance the zoom goes on.
  function dolly(n, s, k) {
    if (val(n, 'projection') === 'flat') return { zoom: s.zoom / k };
    const [lo, hi] = [n.def.params.distance?.min ?? 20, n.def.params.distance?.max ?? 2000];
    return { distance: Math.min(hi, Math.max(lo, s.distance * k)), zoom: s.zoom / k };
  }
  function fly(at, turn, tilt, forward, side, rise) {
    const y = rad(turn), t = rad(tilt);
    return {
      right: at.right + Math.sin(y) * Math.cos(t) * forward + Math.cos(y) * side,
      up: at.up + Math.sin(t) * forward + rise,
      back: at.back - Math.cos(y) * Math.cos(t) * forward + Math.sin(y) * side,
    };
  }
  const FLY = { ArrowUp: [1, 0, 0], ArrowDown: [-1, 0, 0], ArrowLeft: [0, -1, 0], ArrowRight: [0, 1, 0], PageUp: [0, 0, 1], PageDown: [0, 0, -1] };
  let flew = null;
  window.addEventListener('keydown', (e) => {
    const step = FLY[e.key];
    if (!step || e.ctrlKey || e.metaKey || e.altKey || editing || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    const n = api.node();
    if (!n || n.def.gizmo?.kind !== 'camera' || val(n, 'mode') !== 'free' || !api.visible()) return;
    e.preventDefault();
    const size = e.shiftKey ? 20 : 5;
    const to = fly({ right: val(n, 'right'), up: val(n, 'up'), back: val(n, 'back') }, val(n, 'turn'), val(n, 'tilt'), step[0] * size, step[1] * size, step[2] * size);
    for (const [k, v] of Object.entries(to)) api.set(n.id, k, lim(n, k, v));
    flew = n.id;
  });
  window.addEventListener('keyup', (e) => { if (FLY[e.key] && flew) { api.done(flew); flew = null; } });

  // The other shapes in the picture that are not selected: a faint dot in the middle of each, as in the workspace of a
  // Model (modelspace.js, the same look: .mmark), and a click on it selects it. The things in space (Shape 3D, Mesh In,
  // Extrude, a lamp: api.spots) and the flat shapes of this level that reach the picture (Shape, Box, Text, Image,
  // HTML: candidates). One dot per shape, never a ring and a dot.
  // In a work that feels a click (runtime clicks.js) a plain click is the work's: the dots are hollow there and let it
  // pass, and Ctrl + click or X picks. With many dots only those near the pointer are clear (the others very faint).
  // The menu of the picture hides them (UI.shapeDots, studio.js).
  const DOTS = new Set(['box', 'text', 'image', 'html']), MANY = 12, NEAR = 110;
  let dotsAt = []; // [{ x, y, el }] in pixels of the window, for the pointer that comes near (many dots)
  function middleOf(c) {
    const shapes = outlineOf(c);
    if (!shapes.length) return null;
    probe ||= sv('svg', { class: 'gprobe', style: 'position: fixed; left: 0; top: 0; width: 0; height: 0; overflow: visible; visibility: hidden; pointer-events: none' });
    if (!probe.isConnected) document.body.append(probe);
    probe.replaceChildren(...shapes);
    let box = null;
    for (const x of shapes) {
      let b; try { b = x.getBBox(); } catch { continue; }
      if (b.width <= 0 && b.height <= 0) continue;
      box = box ? [Math.min(box[0], b.x), Math.min(box[1], b.y), Math.max(box[2], b.x + b.width), Math.max(box[3], b.y + b.height)] : [b.x, b.y, b.x + b.width, b.y + b.height];
    }
    probe.replaceChildren();
    return box && [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  }
  function drawSpots(f, spots) {
    dotsAt = [];
    if ((api.dotsOn && !api.dotsOn()) || xmode) return; // (X shows outlines instead)
    const marks = [], sel = api.node()?.id;
    for (const s of spots) {
      const here = eyeOf(s.cam).to(KINDS.space.place(s, f));
      if (here) marks.push({ id: s.id, title: s.title, at: KINDS.space.screen(f, here.at) });
    }
    if (DOTS.size && api.levelIds) for (const c of candidates(f)) {
      if (!DOTS.has(c.name) || c.id === sel) continue;
      const at = middleOf(c);
      if (at) marks.push({ id: c.id, title: c.n.node.name || c.n.def.title, at });
    }
    const shown = marks.filter(({ at: [cx, cy] }) => cx >= f.l && cy >= f.t && cx <= f.l + f.w && cy <= f.t + f.h);
    if (!shown.length) return;
    const passive = !!api.feelsClicks?.(), g = sv('g', { class: `gdots${passive ? ' passive' : ''}${shown.length > MANY ? ' many' : ''}` });
    for (const s of shown) {
      const [cx, cy] = s.at, ring = sv('circle', { cx, cy, r: 9, class: 'spot' }), dot = sv('circle', { cx, cy, r: 3, class: 'gdot' }), t = sv('title');
      t.textContent = passive ? `${s.title} (${s.id}): Ctrl + click or X to pick it (a plain click is the work's)` : `${s.title} (${s.id}): click to select it`; ring.append(t);
      ring.dataset.spot = s.id;
      ring.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        // Alt + drag that begins on a dot moves the camera, as anywhere else in the picture
        if (e.altKey) { if (api.camera()) { turning = { x: e.clientX, y: e.clientY }; svg.setPointerCapture?.(e.pointerId); navigate({ phase: 'start', button: 0, x: e.clientX, y: e.clientY }); } return; }
        api.select(ring.dataset.spot);
      });
      g.append(ring, dot);
      dotsAt.push({ x: cx + f.ox, y: cy + f.oy, el: dot });
    }
    out.append(g);
  }
  // Many dots: those near the pointer come out (no new drawing, only a class).
  window.addEventListener('pointermove', (e) => {
    if (dotsAt.length <= MANY) return;
    for (const d of dotsAt) d.el.classList.toggle('near', Math.hypot(d.x - e.clientX, d.y - e.clientY) < NEAR);
  }, { passive: true });
  // While the clock runs, keys can move the camera or the thing itself, and a mask can move (it, or what stands in it): drawn again only when something did move.
  let stood = '';
  const places = (n, spots) => JSON.stringify([n && ['space', 'light'].includes(n.def.gizmo?.kind) ? [n.id, n.node.params, api.view(n.id)] : 0, n?.def.gizmo?.kind === 'layout' ? api.masksNow(n) : 0, n?.area?.at, spots.map((s) => [s.id, s.cam, s.node.params])]);
  function follow() {
    if (!editing && api.visible() && places(api.node(), api.spots()) !== stood) draw(true);
  }
  // What the handles of the drawing now act on: their listeners read it here, so a drawing that only moved keeps its
  // elements (and their listeners) and takes the places of the new one.
  const cur = { n: null, kind: null, f: null };
  // The same elements in the same order (tag, class, handle, spot): then only their attributes and text are taken over.
  const sameShape = (a, b) => a.length === b.length && a.every((x, i) => { const y = b[i]; return x.nodeName === y.nodeName && (x.nodeType !== 1 ||
    (x.getAttribute('class') === y.getAttribute('class') && x.dataset.h === y.dataset.h && x.dataset.spot === y.dataset.spot && sameShape([...x.childNodes], [...y.childNodes]))); });
  function takeOver(a, b) {
    a.forEach((x, i) => {
      const y = b[i];
      if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
      for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
      for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
      takeOver([...x.childNodes], [...y.childNodes]);
    });
  }
  // again: drawn because what it shows moved while the clock runs (follow). The drawing is made as always; when it has the
  // same elements as the one on the screen, those stay and move: building the svg anew in every frame cost a part of
  // every frame while something with handles was animated (tools/editorcalm.mjs).
  // It is made away from the page (out), so the sizes it reads are not laid out again for the svg it just emptied.
  let out = svg;
  function draw(again = false) {
    if (editing) return;
    if (!again) { svg.replaceChildren(); paint(); return; }
    out = sv('g');
    try { paint(); } finally { const next = [...out.childNodes]; out = svg; if (sameShape([...svg.childNodes], next)) takeOver([...svg.childNodes], next); else svg.replaceChildren(...next); }
  }
  function paint() {
    keysBar.hidden = true;
    if (picked && api.node()?.id !== picked.id) pick(null);
    if (!api.visible()) { if (xmode) { xmode = false; host.classList.remove('picking'); } api.masks.rest(); api.askMasks(false); return; }
    const f = F();
    if (f.w < 8 || f.h < 8) return;
    const n = api.node(), spots = api.spots(), kind = n && n.def.gizmo && KINDS[n.def.gizmo.kind];
    stood = places(n, spots);
    api.askMasks(!!n && (kind === KINDS.layout || !!n.area));
    drawSpots(f, spots);
    if (xmode && !api.canPick?.()) { xmode = false; host.classList.remove('picking'); }
    if (xmode) { paintXmode(f); return; }
    if (drag?.guides && drag.moved) paintGuides(drag.guides);
    if (drag?.guides3 && drag.moved) paintGuides3(drag.guides3);
    if (kind !== KINDS.layout) api.masks.rest();
    if (!kind || Object.entries(n.def.gizmo.when || {}).some(([k, list]) => !list.includes(val(n, k)))) return; // (a Pointer only has a frame when its area is one)
    if (n.area) { // the block it stands in lights up
      const g = areaOf(n, f), t = sv('text', { x: g.l + 7, y: g.t + 17, class: 'gnote' }); t.textContent = n.area.name;
      out.append(sv('rect', { x: g.l, y: g.t, width: g.w, height: g.h, class: 'gblock' }), t);
    }
    drawNode(n, kind, areaOf(n, f));
    // What the drag in the hand changes, at the cursor (handles.js label)
    if (drag?.moved && drag.id === n.id && drag.start.label && drag.at) {
      const t = sv('text', { x: drag.at[0] + 16, y: drag.at[1] - 14, class: 'gnote glabel' });
      t.textContent = typing ? `${drag.start.label.split(' ')[0]} = ${typing}▍  Enter` : drag.start.label; out.append(t);
    }
  }
  function drawNode(n, kind, f) {
    const built = kind.build(n, f);
    // Under every line a darker, wider one, so it reads on any picture, also a white or a lime one.
    for (const s of built.shapes) { const under = s.cloneNode(); under.removeAttribute('data-h'); under.setAttribute('class', 'ghalo'); out.append(under); }
    for (const s of built.shapes) { if (!s.classList.contains('body')) s.setAttribute('class', (s.dataset.solid ? 'gline solid' : 'gline') + (kind.neutral ? ' neutral' : '') + (s.classList.contains('gwire') ? ' gwire' : '')); out.append(s); }
    for (const s of built.parts || []) out.append(s);
    // A node that shows only some of its parameters (a subnet) gets only the
    // handles that write one of those: n.only is the list.
    const writes = (h) => { try { return Object.keys(kind.move(n, f, h.name, [h.at[0] + 4, h.at[1] + 4], { ...kind.start(n, f), x: val(n, 'x'), y: val(n, 'y') }, {})); } catch { return []; } };
    const big = coarse(); svg.classList.toggle('coarse', big);
    let near = null; // where the buttons of the keys go on a touch screen: under the middle
    for (const h of built.handles) {
      if (n.only && !writes(h).some((k) => n.only.includes(k))) continue;
      if (h.name !== 'move' && h.name !== 'turn') near ||= built.handles.find((x) => x.name === 'move')?.at || h.at;
      // a grip larger than the dot: 44 pixels across for a finger, 18 for a mouse
      const hit = sv('circle', { cx: h.at[0], cy: h.at[1], r: big ? 22 : 9, class: 'ghit', 'data-h': h.name }); hit.style.cursor = h.cursor; out.append(hit);
      const r = h.name === 'move' ? 7 : h.small ? 4 : 6, shape = (size) => (h.square ? sv('rect', { x: h.at[0] - size + 1.5, y: h.at[1] - size + 1.5, width: 2 * size - 3, height: 2 * size - 3 }) : sv('circle', { cx: h.at[0], cy: h.at[1], r: size }));
      const knob = shape(r), under = shape(r);
      under.setAttribute('class', 'ghalo');
      knob.setAttribute('class', 'ghandle' + (h.name === 'move' ? ' main' : '') + (h.square ? ' anchor' : '') + (h.small ? ' grip' : '') + (h.on ? ' on' : ''));
      knob.setAttribute('data-h', h.name);
      out.append(under);
      knob.style.cursor = h.cursor;
      const t = sv('title'); t.textContent = h.title; knob.append(t);
      out.append(knob);
    }
    keysBar.hidden = !big || !near;
    if (near) Object.assign(keysBar.style, { left: Math.max(4, near[0] - 90) + 'px', top: near[1] + 34 + 'px' });
    Object.assign(cur, { n, kind, f });
    for (const el of out.querySelectorAll('[data-h]')) el.addEventListener('pointerdown', (e) => { const now = api.node(); begin(e, now?.id === cur.n.id ? now : cur.n, cur.kind, el.dataset.h); }); // (the node as it is now: a project opened with the same ids does not redraw the handles first)
    const sheet = out.querySelector('.sheet'); // a click on the picture itself
    if (sheet) sheet.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.altKey) return;
      e.preventDefault(); e.stopPropagation();
      const { n, kind, f } = cur, r = kind.click(n, f, pointer(e), e);
      if (!r?.drag) return;
      // (the pen: what was clicked is drawn, and a drag from here pulls out the grips of the anchor it made)
      draw();
      const now = api.node();
      if (now?.id !== n.id) return;
      const p = pointer(e);
      drag = { n: now, kind, name: r.drag, start: { ...kind.start(now, areaOf(now, F())), x: val(now, 'x'), y: val(now, 'y'), p }, id: now.id, moved: false, x0: e.clientX, y0: e.clientY };
      svg.setPointerCapture?.(e.pointerId);
    });
    const body = out.querySelector('.body');
    if (body) body.addEventListener('dblclick', () => edit(cur.n));
  }

  // ---------------------------------------------------------------- picking a shape in the picture
  // Ctrl + click (Cmd + click on a Mac) on a shape in the picture selects its node, so its handles show; a click on the
  // same spot again takes the one behind it (pickshape.js orders them). The shapes are those of the level shown that
  // have handles of their own: a Shape, a Box, a Text, an Image, an HTML, a Comp, and in space a Shape 3D (hit by its
  // real form, modelparts.js), a Mesh In and an Extrude (by the outline their handles draw). A copy of a Cloner or a
  // Repeat is not one: the click takes the shape it is made from. Inside a Subnet only what it shows on its level.
  const PICKS = new Set(['box', 'text', 'image', 'html', 'comp', 'space']), SOLIDS = new Set(['shape3d', 'meshin', 'extrude']);
  const CLOSED = new Set(['polygon', 'rect', 'ellipse', 'circle', 'path']);
  let probe = null, lastPick = null;
  // Does p lie in what build() draws? The area of its outline (square pixels), or 0 for no.
  function outlineHit(built, p) {
    probe ||= sv('svg', { class: 'gprobe', style: 'position: fixed; left: 0; top: 0; width: 0; height: 0; overflow: visible; visibility: hidden; pointer-events: none' });
    if (!probe.isConnected) document.body.append(probe); // (not in the svg of the handles: that one is not drawn during Play)
    probe.replaceChildren(...built.shapes);
    const pt = svg.createSVGPoint(); pt.x = p[0]; pt.y = p[1];
    let box = null, got = 0;
    for (const s of built.shapes) {
      let b; try { b = s.getBBox(); } catch { continue; }
      if (b.width <= 0 && b.height <= 0) continue;
      box = box ? { l: Math.min(box.l, b.x), t: Math.min(box.t, b.y), r: Math.max(box.r, b.x + b.width), b: Math.max(box.b, b.y + b.height) } : { l: b.x, t: b.y, r: b.x + b.width, b: b.y + b.height };
      // (isPointInFill asks in the shape's own space: a turned ellipse has a transform)
      const m = s.transform?.baseVal?.consolidate?.()?.matrix, own = m ? pt.matrixTransform(m.inverse()) : pt;
      if (!got && CLOSED.has(s.tagName) && s.isPointInFill?.(own)) got = Math.max(1, b.width * b.height);
    }
    // nothing closed (the lines of a cube around a Mesh In): the box all its lines lie in
    if (!got && box && !built.shapes.some((s) => CLOSED.has(s.tagName)) && p[0] >= box.l && p[0] <= box.r && p[1] >= box.t && p[1] <= box.b) got = Math.max(1, polyArea([[box.l, box.t], [box.r, box.t], [box.r, box.b], [box.l, box.b]]));
    probe.replaceChildren();
    return got;
  }
  // A shape in space: how far along the ray of the eye it lies under p, or null.
  function spaceHit(n, f, p) {
    const view = api.view(n.id), sp = KINDS.space;
    if (!view || view.lost) return null;
    const P = sp.place(n, f);
    const eye = eyeOf(view.cam);
    let ray = sp.ray(f, eye, p);
    if (!ray) return null;
    if (ray.flat) ray = { ...ray, o: plus(ray.o, ray.d, -1e4 / (Math.hypot(...ray.d) || 1)) }; // (a flat view: from far in front)
    if (n.node.type === 'shape3d') {
      const part = { P, h: ['width', 'height', 'depth'].map((k) => (+val(n, k) || 0) / 2), turn: { turn: +val(n, 'turn') || 0, tilt: +val(n, 'tilt') || 0, roll: +val(n, 'roll') || 0 }, shape: val(n, 'shape') || 'sphere', round: +val(n, 'round') || 0 };
      const t = hitPart(part, ray);
      return t === null ? null : { depth: t };
    }
    if (!outlineHit(sp.build(n, f), p)) return null;
    const len = Math.hypot(...ray.d) || 1;
    return { depth: dot(plus(P, ray.o, -1), ray.d) / len };
  }
  // The shapes under the point (cx, cy) of the page, in the order a click takes them: their ids.
  // The shapes of the level shown that can be picked: { id, n, name, area }.
  function candidates(f) {
    const list = [];
    if (f.w < 8 || f.h < 8 || !api.levelIds) return list;
    for (const id of api.levelIds()) {
      let n = null;
      try { n = api.nodeOf(id); } catch { n = null; }
      const name = n?.def.gizmo?.kind;
      if (!n || !PICKS.has(name)) continue;
      if (Object.entries(n.def.gizmo.when || {}).some(([k, list]) => !list.includes(val(n, k)))) continue;
      if (name === 'space' && !SOLIDS.has(n.node.type)) continue;
      list.push({ id, n, name, area: areaOf(n, f) });
    }
    return list;
  }
  function shapesAt(cx, cy) {
    const f = F(), p = [cx - f.ox, cy - f.oy], hits = [];
    for (const { id, n, name, area } of candidates(f)) {
      try {
        if (name === 'space') { const h = spaceHit(n, area, p); if (h) hits.push({ id, depth: h.depth, area: null }); }
        else { const a = outlineHit(KINDS[name].build(n, area), p); if (a) hits.push({ id, depth: null, area: a }); }
      } catch { /* a node that can not be drawn now is not picked */ }
    }
    return ordered(hits);
  }
  // Select the shape under (cx, cy): the first, or after a click on the same spot the next. Gives its id or null.
  function pickAt(cx, cy) {
    const r = nextPick(lastPick, [cx, cy], shapesAt(cx, cy));
    lastPick = r.id ? r : null;
    if (r.id) { api.select(r.id); draw(); }
    return r.id;
  }
  // The click itself, on the studio's side of the picture (the graph over it in "behind", the handles in "split"; a
  // press inside the picture's own page is caught there: studio.js). Only a click: a press that moves stays what it was
  // (Ctrl + drag on a handle: in steps). The press is not passed on, so the graph does not pan and the work gets nothing.
  let press = null;
  window.addEventListener('pointerdown', (e) => {
    press = null;
    if (e.button !== 0 || !picks(e) || !api.canPick?.() || !api.overPicture?.(e.target)) return;
    const f = F(), x = e.clientX - f.ox, y = e.clientY - f.oy;
    if (x < f.l || y < f.t || x > f.l + f.w || y > f.t + f.h) return;
    const handle = !!e.target.closest?.('[data-h], .spot, .sheet');
    press = { x: e.clientX, y: e.clientY, id: e.pointerId, handle };
    if (!handle) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('pointerup', (e) => {
    const q = press; press = null;
    if (!q || e.pointerId !== q.id || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 4) return;
    if (!q.handle) { e.preventDefault(); e.stopImmediatePropagation(); }
    pickAt(e.clientX, e.clientY);
  }, true);
  window.addEventListener('pointercancel', () => { press = null; }, true);

  // ---------------------------------------------------------------- the pick mode (key X)
  // X shows a thin outline of every shape that can be picked; the one under the mouse lights up and a click picks it,
  // which ends the mode, so its handles can be dragged at once. While it is on the work gets no pointer (a cover over the
  // picture takes it, also where the picture lies next to the graph). X again or Esc leaves it. X held down while
  // something is dragged does not switch it (that X is for the drag: snapping), and X in a field is a letter.
  let xmode = false, xHover = null, xKey = null;
  const inField = (t) => !!t?.isContentEditable || !!t?.closest?.('input, textarea, select'); // (also the text editor on the canvas, contenteditable="plaintext-only")
  function setXmode(on) {
    on = !!on && !!api.canPick?.() && api.visible();
    if (on === xmode) return;
    xmode = on; xHover = null; host.classList.toggle('picking', on); draw();
  }
  // The outline of a candidate, as lines to draw: what its handles draw around it, or for a Shape 3D the outline of the
  // box it lies in (a ball: its circle), seen through the eye.
  function outlineOf({ n, name, area: f }) {
    if (name === 'space' && n.node.type === 'shape3d') {
      const view = api.view(n.id);
      if (!view || view.lost) return [];
      const eye = eyeOf(view.cam), sp = KINDS.space, P = sp.place(n, f), h = ['width', 'height', 'depth'].map((k) => (+val(n, k) || 0) / 2);
      if ((val(n, 'shape') || 'sphere') === 'sphere') { const q = eye.to(P); if (!q) return []; const c = sp.screen(f, q.at); return [sv('circle', { cx: c[0], cy: c[1], r: (h[0] * q.s * f.h) / 100 })]; }
      const turn = { turn: +val(n, 'turn') || 0, tilt: +val(n, 'tilt') || 0, roll: +val(n, 'roll') || 0 }, pts = [];
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { const q = eye.to(plus(P, turned([a * h[0], b * h[1], c * h[2]], turn))); if (q) pts.push(sp.screen(f, q.at)); }
      const hull = hullOf(pts);
      return hull.length > 2 ? [sv('polygon', { points: hull.map((q) => q.join(',')).join(' ') })] : [];
    }
    try {
      const built = (name === 'space' ? KINDS.space : KINDS[name]).build(n, f);
      return built.shapes.filter((x) => CLOSED.has(x.tagName) || name === 'space');
    } catch { return []; }
  }
  function hullOf(pts) { // (the convex hull, Andrew's monotone chain)
    const q = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of q) { while (lo.length > 1 && cross(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
    for (const p of q.reverse()) { while (hi.length > 1 && cross(hi.at(-2), hi.at(-1), p) <= 0) hi.pop(); hi.push(p); }
    return [...lo.slice(0, -1), ...hi.slice(0, -1)];
  }
  function paintXmode(f) {
    const cover = sv('rect', { x: f.l, y: f.t, width: f.w, height: f.h, class: 'gpickcover' }), g = sv('g', { class: 'gpicks' });
    for (const c of candidates(f)) for (const x of outlineOf(c)) {
      for (const k of ['class', 'data-h', 'data-spot']) x.removeAttribute(k);
      x.setAttribute('class', 'gpick' + (c.id === xHover ? ' on' : ''));
      g.append(x);
    }
    const t = sv('text', { x: f.l + 12, y: f.t + f.h - 16, class: 'gnote gpicklabel' }); // (below: the bars of the studio lie over the top)
    t.textContent = xHover ? `Pick: ${api.nodeOf(xHover)?.node.title || api.nodeOf(xHover)?.def.title || xHover} · X or Esc to leave` : 'Pick a shape · X or Esc to leave';
    out.append(g, cover, t);
    cover.addEventListener('pointermove', (e) => { const id = shapesAt(e.clientX, e.clientY)[0] ?? null; if (id !== xHover) { xHover = id; draw(); } });
    cover.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.button !== 0) return;
      const id = pickAt(e.clientX, e.clientY);
      if (id) setXmode(false);
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && xmode) { e.preventDefault(); e.stopImmediatePropagation(); setXmode(false); return; }
    if (e.key.toLowerCase() !== 'x' || e.ctrlKey || e.metaKey || e.altKey || inField(e.target)) return;
    if (e.repeat) { if (xKey) e.preventDefault(); return; }
    if (!api.canPick?.() || !api.visible()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    xKey = { dragged: !!drag || !!press }; // (pressed while dragging: the drag's)
  }, true);
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() !== 'x' || !xKey) return;
    const k = xKey; xKey = null;
    if (!k.dragged && !e.ctrlKey && !e.metaKey && !e.altKey) setXmode(!xmode);
  }, true);
  window.addEventListener('blur', () => { xKey = null; });

  // ---------------------------------------------------------------- snapping (snap.js)
  // A flat shape that is moved, or whose side or corner is dragged, clicks onto the edges and middles of the other shapes
  // of the level (and the corners of a turned one) when it comes within a few pixels: a guide line shows where, with what
  // it lies against. Ctrl (steps) wins; X held down switches it off while it is down; the menu of the picture switches it
  // off for good (api.snapping). Alt and Shift keep their meaning: the drag is made again from a pointer that is moved by
  // as much as the snap, so "both sides" and "keep" still hold.
  const SNAPS = new Set(['box', 'text', 'image', 'html']);
  const titleOf = (c) => c.n.node.title || c.n.def.title || c.id;
  // The values of what build() draws: its box, middle, and the corners of one outline of a few points.
  function featuresOf(shapes, label) {
    probe ||= sv('svg', { class: 'gprobe', style: 'position: fixed; left: 0; top: 0; width: 0; height: 0; overflow: visible; visibility: hidden; pointer-events: none' });
    if (!probe.isConnected) document.body.append(probe);
    probe.replaceChildren(...shapes);
    let box = null, pts = null;
    for (const x of shapes) {
      let b; try { b = x.getBBox(); } catch { continue; }
      if (b.width <= 0 && b.height <= 0) continue;
      box = box ? { l: Math.min(box.l, b.x), t: Math.min(box.t, b.y), r: Math.max(box.r, b.x + b.width), b: Math.max(box.b, b.y + b.height) } : { l: b.x, t: b.y, r: b.x + b.width, b: b.y + b.height };
      if (x.tagName === 'polygon' && shapes.length === 1) pts = [...x.points].map((q) => [q.x, q.y]);
    }
    probe.replaceChildren();
    if (!box) return null;
    return pts && pts.length <= 8 ? pointsFeatures(pts, label) : rectFeatures(box, label);
  }
  const outlineNow = (c) => featuresOf(outlineOf(c).filter((x) => !x.classList?.contains('gnote')), titleOf(c));
  function snapFlat(d, m, patch) {
    d.guides = null;
    const name = d.n.def.gizmo?.kind;
    if (!SNAPS.has(name) || !(d.name === 'move' || SIDES[d.name]) || m.ctrlKey || keysHeld.x || api.snapping?.() === false) return patch;
    const f = areaOf(d.n, F());
    d.targets ||= candidates(F()).filter((c) => c.id !== d.id && c.name !== 'space').map(outlineNow).filter(Boolean);
    if (!d.targets.length) return patch;
    const at = (q) => ({ ...d.n, node: { ...d.n.node, params: { ...d.n.node.params, ...q } } });
    const mine = outlineNow({ id: d.id, n: at(patch), name, area: f });
    if (!mine) return patch;
    // which of its values move with this handle: all of them for the middle, else the side or corner held
    const dir = SIDES[d.name], pick = (list, s) => (!dir ? list : s ? list.filter((q) => q.what === 'side' && (s > 0 ? q.v === Math.max(...list.map((z) => z.v)) : q.v === Math.min(...list.map((z) => z.v)))) : []);
    const r = snapAxes([{ name: 'x', moving: pick(mine.x, dir?.[0]), targets: d.targets.flatMap((t) => t.x) }, { name: 'y', moving: pick(mine.y, dir?.[1]), targets: d.targets.flatMap((t) => t.y) }]);
    if (!r.hits.length) return patch;
    const again = d.kind.move(d.n, f, d.name, [d.at[0] + r.by.x, d.at[1] + r.by.y], d.start, m);
    const now = outlineNow({ id: d.id, n: at(again), name, area: f });
    d.guides = { hits: r.hits, box: now ? { l: Math.min(...now.x.map((q) => q.v)), r: Math.max(...now.x.map((q) => q.v)), t: Math.min(...now.y.map((q) => q.v)), b: Math.max(...now.y.map((q) => q.v)) } : null };
    return again;
  }
  // In space: a Shape 3D moved by its arrows, its squares or its middle, or one of its faces dragged, clicks onto the
  // faces that are parallel, and onto the corners, middles and outermost points of the other solids of the level (a
  // Shape 3D, and a Mesh In by the cube it lies in), along each axis it moves on. A few pixels on the screen, as many
  // units as that is at its depth along that axis. Shift on a face (every size as much) and a typed number do not snap.
  const SOLID = { shape3d: true, meshin: true };
  function partOf(n, f) {
    const sp = KINDS.space, turn = { turn: +val(n, 'turn') || 0, tilt: +val(n, 'tilt') || 0, roll: +val(n, 'roll') || 0 };
    const h = n.node.type === 'meshin' ? [0, 0, 0].map(() => (+val(n, 'size') || 0) / 2) : ['width', 'height', 'depth'].map((k) => (+val(n, k) || 0) / 2);
    return { P: sp.place(n, f), h, turn, shape: n.node.type === 'meshin' ? 'box' : val(n, 'shape') || 'sphere', round: +val(n, 'round') || 0 };
  }
  function snapSpace(d, m, patch) {
    d.guides3 = null;
    if (d.kind !== KINDS.space || d.n.node.type !== 'shape3d' || m.ctrlKey || keysHeld.x || api.snapping?.() === false || d.start.typed != null) return patch;
    const sp = KINDS.space, view = api.view(d.id);
    if (!view || view.lost) return patch;
    const f = areaOf(d.n, F()), eye = eyeOf(view.cam), z = zOf(d.n);
    const at = (q) => ({ ...d.n, node: { ...d.n.node, params: { ...d.n.node.params, ...q } } });
    d.solids ||= candidates(F()).filter((c) => c.id !== d.id && c.name === 'space' && SOLID[c.n.node.type]).map((c) => ({ part: partOf(c.n, c.area), label: titleOf(c) }));
    if (!d.solids.length) return patch;
    const me = partOf(at(patch), f), here = eye.to(me.P);
    if (!here) return patch;
    // pixels per unit along a, where the shape stands
    const pxPer = (a) => { const q = eye.to(plus(me.P, a)); return q ? Math.hypot(...[0, 1].map((i) => (q.at[i] - here.at[i]) * f.h / 100)) : 0; };
    const reachOf = (a) => 7 / Math.max(pxPer(a), 0.25);
    const held = d.start.held, face = held?.one?.kind === 'face';
    let axes;
    if (face) {
      if (m.shiftKey || held.one.extent) return patch;
      const N = held.N, sizeNow = +patch[held.one.param], c = dot(me.P, N), out = c + (Number.isFinite(sizeNow) ? sizeNow / 2 : me.h[held.i]);
      axes = [{ name: 'face', a: N, moving: [{ v: out, what: 'face' }] }];
    } else {
      const moved = [['x', [1, 0, 0]], ['y', [0, 1, 0]], [z, [0, 0, 1]]].filter(([k]) => k in patch);
      if (!moved.length) return patch;
      axes = moved.map(([k, a]) => ({ name: k, a, moving: solidAlong(me, a, '') }));
    }
    const r = snapAxes(axes.map((x) => ({ name: x.name, moving: x.moving, targets: d.solids.flatMap((o) => solidAlong(o.part, x.a, o.label)), reach: reachOf(x.a) })));
    if (!r.hits.length) return patch;
    const out = { ...patch };
    if (face) {
      const by = r.by.face, both = !!m.altKey || sp.free(d.n).length !== 3, k = held.one.param;
      out[k] = Math.max(0, (+patch[k] || 0) + (both ? 2 * by : by));
      if (!both) { const P2 = plus(me.P, held.N, by / 2), q = sp.params(d.n, f, P2); for (const a of ['x', 'y', 'z']) out[a === 'z' ? z : a] = q[a]; }
    } else {
      let P2 = me.P;
      for (const x of axes) P2 = plus(P2, x.a, r.by[x.name] || 0);
      const q = sp.params(d.n, f, P2);
      for (const x of axes) out[x.name] = q[x.name === z ? 'z' : x.name];
    }
    const after = partOf(at(out), f);
    d.guides3 = { eye, f, hits: r.hits.map((h) => ({ ...h, a: axes.find((x) => x.name === h.axis).a, me: after })) };
    return out;
  }
  // A guide in space: a line in the plane the two share, across the screen (square to the axis and to the eye), over
  // both shapes and a little past them.
  function paintGuides3({ eye, f, hits }) {
    const sp = KINDS.space, said = new Set();
    for (const h of hits) {
      const o = h.target.part;
      if (!o) continue;
      const on = (P) => plus(P, h.a, h.target.v - dot(P, h.a));
      const a3 = h.a, l = eye.look, c = [a3[1] * l[2] - a3[2] * l[1], a3[2] * l[0] - a3[0] * l[2], a3[0] * l[1] - a3[1] * l[0]], cl = Math.hypot(...c);
      const u = cl > 1e-3 ? c.map((x) => x / cl) : Math.abs(a3[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const ends = [[h.me.P, reachAlong(h.me, u)], [o.P, reachAlong(o, u)]].flatMap(([P, R]) => [-1, 1].map((k) => plus(on(P), u, k * (R + 3))));
      const along = ends.map((E) => dot(E, u)), lo = ends[along.indexOf(Math.min(...along))], hi = ends[along.indexOf(Math.max(...along))];
      const A = eye.to(lo), B = eye.to(hi);
      if (!A || !B) continue;
      const a = sp.screen(f, A.at), b = sp.screen(f, B.at);
      out.append(sv('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'gsnap' }));
      if (said.has(h.axis)) continue;
      said.add(h.axis);
      const top = a[1] < b[1] ? a : b, label = sv('text', { x: top[0] + 6, y: top[1] + 4, class: 'gnote gsnaplabel' }); // (at the end of the line, off the shapes)
      label.textContent = words(h); out.append(label);
    }
  }
  // The guide lines of a snap: along the line both shapes share, a little past both, and what it lies against.
  function paintGuides(g) {
    const said = new Set();
    for (const h of g.hits) {
      const t = h.target.box, m = g.box || t, v = h.target.v;
      const line = h.axis === 'x' ? { x1: v, x2: v, y1: Math.min(t.t, m.t) - 8, y2: Math.max(t.b, m.b) + 8 } : { y1: v, y2: v, x1: Math.min(t.l, m.l) - 8, x2: Math.max(t.r, m.r) + 8 };
      out.append(sv('line', { ...line, class: 'gsnap' }));
      const text = words(h);
      if (said.has(h.axis)) continue;
      said.add(h.axis);
      const label = sv('text', { x: h.axis === 'x' ? v + 6 : line.x2 + 6, y: h.axis === 'x' ? line.y1 - 4 : v - 6, class: 'gnote gsnaplabel' });
      label.textContent = text; out.append(label);
    }
  }

  // Who gets a click where a handle and the graph lie on top of each other:
  // the points always win; the frame of a Text gives way to a node under it
  // (studio.css, "yield"), so a node can always be clicked.
  window.addEventListener('pointermove', (e) => {
    if (xKey && (drag || e.buttons)) xKey.dragged = true;
    if (drag || !svg.querySelector('.body, .spot, .sheet, .gside, .gface, .ghit, .gpickcover')) return;
    const node = document.elementsFromPoint(e.clientX, e.clientY).some((x) => x.classList?.contains('node'));
    svg.classList.toggle('yield', node);
  });

  // The point in the hand of a Draw, for the panel and the keys.
  function point() {
    const n = api.node();
    if (!picked || n?.id !== picked.id || n.def.gizmo?.kind !== 'pen') return null;
    const f = areaOf(n, F()), path = anchorsOf(val(n, 'path'))[picked.k], q = path?.pts[picked.i];
    return q ? { n, f, type: typeOf(n.id, q, f), cut: canCut(path, picked.i) } : null;
  }
  const pointDo = (what) => { const now = point(); if (now) KINDS.pen.change(now.n, now.f, picked.k, picked.i, what); };
  // Delete and Escape are for the point first, and only then for the node (the graph has the same keys).
  window.addEventListener('keydown', (e) => {
    if (!['Delete', 'Backspace', 'Escape', 'Enter'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey || !api.visible()) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || !point()) return;
    if (e.key === 'Enter' && e.target.tagName === 'BUTTON') return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Delete' || e.key === 'Backspace') pointDo('delete');
    else { penOpen.set(picked.id, -1); pick(null); draw(); } // the path is done: the next click begins another
  }, true);
  // J: the rings that turn the selected thing in space, or its arrows again. (In the workspace of a Model the workspace
  // answers J itself.)
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'j' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || !api.visible() || api.shaping?.()) return;
    if (isTyping(e.target)) return;
    const n = api.node();
    if (!n || n.def.gizmo?.kind !== 'space' || !KINDS.space.turnable(n)) return;
    rotating = !rotating; draw();
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  // Work in the graph lets go of the point, so that Delete there means the node.
  window.addEventListener('pointerdown', (e) => { if (picked && e.target.closest?.('#graph')) { pick(null); draw(); } }, true);

  function pointer(e) { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  let pressed = null; // (the svg holds the pointer from the first press on, so a double-click never reaches the handle)
  function begin(e, n, kind, name) {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const twice = kind.gone && pressed?.id === n.id && pressed.name === name && e.timeStamp - pressed.at < 400;
    pressed = { id: n.id, name, at: e.timeStamp };
    if (twice) { pressed = null; drag = null; kind.gone(n, name, areaOf(n, F())); return; }
    if (touches.size > 1) return; // a second finger: for the view
    typing = '';
    const p = pointer(e);
    // Alt + drag is for the camera, also when it begins on an arrow.
    // (Alt on a face or a rim is the size from both sides: handles.js)
    if (e.altKey && (kind === KINDS.space || kind === KINDS.light) && !HELD.test(name) && api.camera()) { turning = { x: e.clientX, y: e.clientY }; svg.setPointerCapture?.(e.pointerId); navigate({ phase: 'start', button: 0, x: e.clientX, y: e.clientY }); return; }
    drag = { n, kind, name, start: { ...kind.start(n, areaOf(n, F()), p, name, e), x: val(n, 'x'), y: val(n, 'y'), p }, id: n.id, moved: false, x0: e.clientX, y0: e.clientY };
    svg.setPointerCapture?.(e.pointerId); // the handle is drawn again while it moves, so the svg holds the pointer
  }
  svg.addEventListener('pointermove', (e) => {
    if (turning) { turn('move', e); return; }
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 3) return;
    // The grips of a Camera you do not look through: from here on you do.
    if (!drag.moved && drag.n.def.gizmo?.kind === 'camera') api.lookThrough?.(drag.id);
    drag.moved = true;
    if (touches.size > 1) return; // two fingers: the view's
    drag.at = pointer(e); drag.e = { altKey: e.altKey, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey };
    const patch = snapSpace(drag, mods(e), snapFlat(drag, mods(e), drag.kind.move(drag.n, areaOf(drag.n, F()), drag.name, drag.at, drag.start, mods(e))));
    for (const [k, v] of Object.entries(patch)) if (Number.isFinite(v) || typeof v === 'string') api.set(drag.id, k, typeof v === 'string' ? v : lim(drag.n, k, v));
    draw();
    api.dragOver?.(reach()); // (a panel the shape is dragged under lets it be seen: studio.js)
  });
  // A number typed while a handle is held, and Enter: that number exactly (the first of what the handle changes; a width
  // for a side, a radius as its width). Escape forgets it. The drag ends with it.
  let typing = '';
  window.addEventListener('keydown', (e) => {
    if (!drag?.moved || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' && drag.start.ring) { // a ring in the hand: it goes back to how it was turned, and the drag is over
      const d = drag; drag = null; pressed = null; typing = '';
      for (const [k, v] of Object.entries(d.start.ring.t0)) api.set(d.id, k, v);
      api.done(d.id); draw();
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (/^[0-9.,-]$/.test(e.key)) typing += e.key === ',' ? '.' : e.key;
    else if (e.key === 'Backspace') typing = typing.slice(0, -1);
    else if (e.key === 'Escape') typing = '';
    else if (e.key === 'Enter' && typing && Number.isFinite(+typing)) {
      const d = drag; d.start.typed = +typing; typing = '';
      const patch = d.kind.move(d.n, areaOf(d.n, F()), d.name, d.at || d.start.p, d.start, mods(d.e || {}));
      for (const [k, v] of Object.entries(patch)) if (Number.isFinite(v) || typeof v === 'string') api.set(d.id, k, typeof v === 'string' ? v : lim(d.n, k, v));
      drag = null; pressed = null; api.done(d.id); draw();
      e.preventDefault(); e.stopPropagation(); return;
    } else return;
    e.preventDefault(); e.stopPropagation();
    if (drag.start.label !== undefined || typing) { drag.start.shown = typing; draw(); }
  }, true);
  // Touch (a finger has no Alt, Shift or Ctrl and no hover): the keys as buttons that stay on near what is selected, every
  // side drawn, and grips of 44 pixels. Two fingers are for the view: a second finger lets go of the handle.
  const sticky = { altKey: false, shiftKey: false, ctrlKey: false };
  const mods = (e) => ({ altKey: !!e.altKey || sticky.altKey, shiftKey: !!e.shiftKey || sticky.shiftKey, ctrlKey: !!e.ctrlKey || sticky.ctrlKey });
  const coarse = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches;
  const keysBar = document.createElement('div');
  keysBar.className = 'gizmo-mods'; keysBar.hidden = true;
  for (const [k, word, title] of [['altKey', 'Both sides', 'Alt: from the middle, both sides at once'], ['shiftKey', 'Keep', 'Shift: keep the proportions (on the middle: along one axis)'], ['ctrlKey', 'Steps', 'Ctrl: in steps of 5']]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = word; b.title = title; b.dataset.k = k;
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); sticky[k] = !sticky[k]; b.classList.toggle('on', sticky[k]); });
    keysBar.append(b);
  }
  host.append(keysBar);
  const touches = new Set();
  svg.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touches.add(e.pointerId); if (touches.size > 1 && drag) { const d = drag; drag = null; if (d.moved) api.done(d.id); draw(); } }, true);
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => touches.delete(e.pointerId), true);
  let turning = null; // where an Alt + drag on an arrow began
  const turn = (phase, e) => navigate({ phase, button: 0, dx: e.clientX - turning.x, dy: e.clientY - turning.y, h: api.frame().height });
  const end = (e) => {
    if (turning) { turn('end', e); turning = null; return; }
    const d = drag; drag = null;
    api.dragOver?.(null);
    if (d && !d.moved && e.type === 'pointerup' && d.kind.tap?.(d.n, d.name, areaOf(d.n, F()), e)) pressed = null;
    if (d?.moved) pressed = null; // (a drag is not half of a double click)
    if (d?.moved) { if (d.kind.drop) d.kind.drop(d.n, d.name); else api.done(d.id); draw(); }
  };
  onFont(() => { if (!editing) draw(); }); // the letters got another shape
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);

  // Typing on the canvas: an editable box over the letters, styled like them.
  function edit(n) {
    if (editing) return;
    const f = areaOf(n, F()), kind = KINDS.text, g = kind.geo(n, f);
    const box = document.createElement('div');
    box.className = 'gizmo-edit';
    box.contentEditable = 'plaintext-only';
    host.append(box);
    kind.style(box, n, f);
    const c = val(n, 'colour');
    Object.assign(box.style, { left: g.ax + 'px', top: g.ay + 'px', transform: `translate(${{ left: '0', center: '-50%', right: '-100%' }[g.align]}, -50%)`, minWidth: '1ch', color: Array.isArray(c) ? `rgb(${c.map((x) => Math.round(x * 255)).join(',')})` : c });
    editing = { box, id: n.id };
    svg.replaceChildren();
    box.focus();
    const sel = getSelection(), r = document.createRange(); r.selectNodeContents(box); sel.removeAllRanges(); sel.addRange(r);
    box.addEventListener('input', () => {
      api.set(n.id, 'text', box.textContent);
      if (val(n, 'fit') !== 'off') setSize(box, { text: box.textContent, ...Object.fromEntries(['fit', 'size', 'width', 'height', 'leading'].map((k) => [k, val(n, k)]).concat(limits(n, f))) }, f.w, f.h);
    });
    box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); box.blur(); } });
    box.addEventListener('blur', () => { box.remove(); editing = null; api.done(n.id); draw(); });
  }

  // Alt + drag in the picture, whatever is selected (see runtime/src/studio.js): a Camera on the way to the shown node.
  let nav = null;
  function navigate(m) {
    if (api.viewNav?.(m)) return; // the view camera of the studio (viewcam.js); locked to the Camera node: on here
    if (m.phase === 'start') {
      const n = api.camera?.();
      nav = n ? { n, s: KINDS.camera.start(n), moved: false } : null;
      return;
    }
    const wheel = m.phase === 'wheel';
    if (wheel && !nav) { const n = api.camera?.(); if (!n) return; nav = { n, s: KINDS.camera.start(n), moved: false, once: true }; }
    if (!nav) return;
    const { n, s } = nav, free = val(n, 'mode') === 'free', h = m.h || 600;
    let patch = {};
    if (wheel) {
      // A pinch (the wheel with Ctrl) gives small steps: it counts eight times. Lines (Firefox) are about 16 px.
      const now = KINDS.camera.start(n), k = (m.pinch ? 8 : 1) * (m.line ? 16 : 1), dy = (m.deltaY || 0) * k, dx = m.pinch ? 0 : (m.deltaX || 0) * k;
      patch = free ? fly(now, now.turn, now.tilt, (-dy / h) * 60, (dx / h) * 60, 0) : dolly(n, now, Math.exp(dy * 0.0015));
      if (!free && dx) patch.turn = wrap(now.turn - dx * 0.15); // two fingers sideways turn around the middle
    } else if (m.phase !== 'end') {
      if (m.button === 0) patch = free ? { turn: wrap(s.turn + m.dx * 0.2), tilt: s.tilt - m.dy * 0.2 } : (([a, b]) => ({ turn: wrap(s.turn + a), tilt: s.tilt + b }))(orbitBy(m.dx, m.dy));
      // nearer and further: to the right or up goes in, to the left or down goes out (as in Maya and Houdini)
      else if (m.button === 2) { const d = m.dy - m.dx; patch = free ? fly({ ...s }, s.turn, s.tilt, (-d / h) * 300, 0, 0) : dolly(n, s, Math.exp(d * 0.006)); }
      else if (m.button === 1 && free) patch = fly({ ...s }, s.turn, s.tilt, 0, (-m.dx / h) * 300, (m.dy / h) * 300);
    }
    if (!nav.moved && n.take && Object.keys(patch).length) { n.take(); n.take = null; } // seen through a Blend: look through this one from here on
    for (const [k, v] of Object.entries(patch)) if (Number.isFinite(v)) { if (n.set) n.set(k, lim(n, k, v)); else api.set(n.id, k, lim(n, k, v)); nav.moved = true; } // (set: a camera of a level around this one)
    if (m.phase === 'end' || wheel) { if (nav.moved) api.done(n.id); nav = null; }
    if (nav) draw();
  }

  // Where the arrows of the selected node stand on the screen, or null.
  function middle() {
    const n = api.node(), kind = n?.def.gizmo?.kind;
    if (!api.visible() || !(kind === 'space' || kind === 'light' && val(n, 'kind') !== 'sun' && !n.wired?.has('pos') && deep(n))) return null;
    const f = F(), view = api.view(n.id), here = !view.lost && f.h > 8 && eyeOf(view.cam).to(KINDS.space.place(n, f));
    if (!here) return null;
    const [x, y] = KINDS.space.screen(f, here.at);
    return [x + f.ox, y + f.oy];
  }

  // Where the handles of the selected node lie on the screen: the box around all that can be held ([left, top, right,
  // bottom] in pixels of the window), or null. The panel of the parameters keeps clear of it (studio.js placeFloat).
  function reach() {
    if (!cur.n || !api.visible()) return null;
    let box = null;
    for (const e of svg.querySelectorAll('[data-h]')) {
      const r = e.getBoundingClientRect(); if (!r.width && !r.height) continue;
      box = box ? [Math.min(box[0], r.left), Math.min(box[1], r.top), Math.max(box[2], r.right), Math.max(box[3], r.bottom)] : [r.left, r.top, r.right, r.bottom];
    }
    return box;
  }
  return { follow, middle, reach, point, pointDo, shapesAt, pickAt, xmode: setXmode, get picking() { return xmode; }, frame: F, nav: navigate, canNav: () => !!api.camera?.(), draw, get rotating() { return rotating; }, rotate(on) { rotating = !!on; draw(); }, edit: () => { const n = api.node(); if (n?.def.gizmo?.kind === 'text') edit(n); }, get busy() { return !!drag || !!editing; }, get shown() { return cur.n?.id ?? null; } }; // (shown: the node whose handles are drawn, for the tests)
}
