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
// (view3d.js). A ring marks every other thing in space that is in the picture: a click selects it.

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
import { STRETCH, familyOf, onFont, setSize } from '../runtime/src/graph/textfit.js';
import { anchorIn, dragEdge, middleIn, pinOf, screen, within } from '../runtime/src/graph/layout.js';
import { shownComp } from '../runtime/src/graph/project.js';
import { PORT } from '../runtime/src/graph/types.js';
import { readPlaces } from '../runtime/src/graph/pixeltrackers.js';
import { alongLine, dot, eyeOf, onPlane, plus, turned } from './view3d.js';
import { anchorsOf, writePen, pointType, setPoint, setArm, canCut, cutAt, removeAt, joinEnds, closeEnds, samePlace } from '../runtime/src/graph/draw.js';
export function createGizmos(host, api) {
  const svg = sv('svg', { class: 'gizmo' });
  host.append(svg);
  const measure = document.createElement('div');
  measure.className = 'gizmo-measure';
  host.append(measure);
  let drag = null, editing = null;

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
      build(n, f) {
        const g = this.geo(n, f), turns = !!n.def.params.turn, round = val(n, 'shape') === 'circle' || val(n, 'shape') === 'ring';
        const outline = round
          ? sv('ellipse', { cx: g.c[0], cy: g.c[1], rx: Math.max(g.hw, 1), ry: Math.max(g.hh, 1), transform: `rotate(${g.t} ${g.c[0]} ${g.c[1]})` })
          : sv('polygon', { points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => g.at(a * g.hw, b * g.hh).join(',')).join(' ') });
        const top = g.at(0, -g.hh), grip = g.at(0, -g.hh - 30);
        return {
          shapes: [outline, ...(turns ? [sv('line', { x1: top[0], y1: top[1], x2: grip[0], y2: grip[1] })] : [])],
          handles: [
            { name: 'move', at: g.c, cursor: 'move', title: 'Move (x, y)' },
            ...(g.fill ? [] : [
              { name: 'e', at: g.at(g.side[0] * g.hw, 0), cursor: 'ew-resize', title: 'Width' },
              { name: 's', at: g.at(0, g.side[1] * g.hh), cursor: 'ns-resize', title: 'Height' },
              { name: 'se', at: g.at(g.side[0] * g.hw, g.side[1] * g.hh), cursor: g.side[0] === g.side[1] ? 'nwse-resize' : 'nesw-resize', title: 'Width and height (Shift keeps the proportions)' },
            ]),
            ...(turns ? [{ name: 'turn', at: grip, cursor: 'grab', title: 'Turn (Shift snaps to 15 degrees)' }] : []),
          ],
        };
      },
      start: (n) => ({ x: val(n, 'x'), y: val(n, 'y'), width: val(n, 'width'), height: val(n, 'height'), turn: val(n, 'turn') }),
      move(n, f, name, p, s, e) {
        const g = this.geo(n, f), d = [p[0] - g.c[0], p[1] - g.c[1]];
        // Pinned, the side it holds to stays where it is; else its middle does.
        const from = name === 'turn' ? d : [d[0] - g.q[0] * g.hw, d[1] - g.q[1] * g.hh], times = g.q.map((q) => (q ? 1 : 2));
        const u = turnBy(1, 0, g.t), v = turnBy(0, 1, g.t);
        const w = (times[0] * (from[0] * u[0] + from[1] * u[1])) / f.h * 100, h = (times[1] * (from[0] * v[0] + from[1] * v[1])) / f.h * 100;
        if (name === 'move' && f.block) return slid(f, p, s);
        if (name === 'move') return { x: ((p[0] - f.l) / f.w) * 100, y: ((p[1] - f.t) / f.h) * 100 };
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
        return { shapes, handles: [...own.handles, edge] };
      },
      start: (n) => KINDS.box.start(n),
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
        if ((n.def.params.width || n.def.params.size?.tab === 'Place') && n.def.params.turn) { // (a Mesh In: the cube its model lies in)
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
        const part = (tag, name, cls, attrs, title) => { const e = sv(tag, { ...attrs, class: `axis ${cls}${on === name ? ' on' : ''}`, 'data-h': name }), t = sv('title'); t.textContent = title; e.append(t); parts.push(e); };
        const flat = (pts) => pts.map((q) => q.join(',')).join(' ');
        for (const two of ['xy', 'xz', 'yz']) {
          const [a, b] = two, N = AXES[NORMAL[two]];
          if (!free.includes(a) || !free.includes(b) || Math.abs(dot(N, eye.look)) < 0.12) continue; // seen from its side a square is nothing to hold
          const pts = [[0.3, 0.3], [0.55, 0.3], [0.55, 0.55], [0.3, 0.55]].map(([i, j]) => at(plus(plus(P, AXES[a], L * i), AXES[b], L * j)));
          if (pts.every(Boolean)) part('polygon', two, 'plane a' + NORMAL[two], { points: flat(pts) }, `Move over ${a} and ${b} (Shift: in steps of 5)`);
        }
        for (const a of free) {
          const t = at(plus(P, AXES[a], L)), len = t && Math.hypot(t[0] - c[0], t[1] - c[1]);
          if (!t || len < this.reach * 0.14) continue; // it points straight at you: turn the camera to hold it
          const u = [(t[0] - c[0]) / len, (t[1] - c[1]) / len], out = Math.min(10, len * 0.4), neck = [t[0] - u[0] * 11, t[1] - u[1] * 11];
          const line = { x1: c[0] + u[0] * out, y1: c[1] + u[1] * out, x2: t[0], y2: t[1] };
          const title = `Move along ${a}${a === 'y' ? ' (up and down)' : a === 'z' ? ' (towards you and away)' : ''}. Shift: in steps of 5`;
          part('line', a, 'shaft a' + a, { ...line, x2: neck[0], y2: neck[1] }, title);
          part('polygon', a, 'tip a' + a, { points: flat([t, [neck[0] - u[1] * 5, neck[1] + u[0] * 5], [neck[0] + u[1] * 5, neck[1] - u[0] * 5]]) }, title);
          part('line', a, 'grab', line, title); // wide and unseen, easy to hit
        }
        if (free.length === (n.def.params[zOf(n)] ? 3 : 2)) handles.push({ name: 'move', at: c, cursor: 'move', title: 'Move it in the plane of the screen (Shift: in steps of 5)' });
        if (api.byHand(n.id)) note(c[0], c[1] + this.reach + 24, 'In your hand: its keys take over again when you let go');
        return { shapes, handles, parts };
      },
      start(n, f, p, name) {
        const eye = eyeOf(api.view(n.id).cam), P = this.place(n, f);
        return { P, look: eye.look, grip: p && !['end', 'size', 'reach'].includes(name) && this.grip(this.ray(f, eye, p), P, name, eye.look) };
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
        const now = s.grip && this.grip(this.ray(f, eye, p), s.P, name, s.look);
        if (!now) return {};
        const to = this.params(n, f, plus(s.P, plus(now, s.grip, -1))), out = {};
        for (const a of name === 'move' ? this.free(n) : name) out[a === 'z' ? zOf(n) : a] = e.shiftKey ? Math.round(to[a] / 5) * 5 : to[a];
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
        if (name === 'move') return free ? { turn: wrap(s.turn + dx * 0.2), tilt: s.tilt - dy * 0.2 } : { turn: wrap(s.turn - dx * 0.4), tilt: s.tilt + dy * 0.4 };
        if (!free) return dolly(n, s, Math.exp(dy * 0.006));
        return fly({ ...s }, s.turn, s.tilt, (-dy / f.h) * 300, (dx / f.h) * 300, 0);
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
      build(n, f) {
        const g = this.geo(n, f);
        const frame = sv('rect', { x: g.left - 4, y: g.top - 4, width: g.bw + 8, height: g.bh + 8, class: 'body', 'data-h': 'move' });
        const bound = sv('line', { x1: g.edge, y1: g.top - 10, x2: g.edge, y2: g.top + g.bh + 10 });
        return { shapes: [frame, bound], handles: [{ name: 'width', at: [g.edge, g.ay], cursor: 'ew-resize', title: 'How wide a line may get' }], text: g };
      },
      start: (n) => ({}),
      move(n, f, name, p, s) {
        if (name === 'move') return { x: s.x + ((p[0] - s.p[0]) / f.w) * 100, y: s.y + ((p[1] - s.p[1]) / f.h) * 100 };
        const g = this.geo(n, f), w = g.align === 'center' ? 2 * Math.abs(p[0] - g.ax) : g.align === 'left' ? p[0] - g.ax : g.ax - p[0];
        return { width: (w / f.w) * 100 };
      },
    },
  };

  // x to the right, y up and z towards you, as the cross of axes of the floor grid draws them.
  const AXES = { x: [1, 0, 0], y: [0, -1, 0], z: [0, 0, 1] }, NORMAL = { xy: 'z', xz: 'y', yz: 'x' };
  const zOf = (n) => (n.def.params.height?.label === 'z' ? 'height' : 'z');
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

  // The other things in space that are in the picture: a ring at each, a click selects it.
  function drawSpots(f, spots) {
    for (const s of spots) {
      const here = eyeOf(s.cam).to(KINDS.space.place(s, f));
      if (!here) continue;
      const [cx, cy] = KINDS.space.screen(f, here.at);
      if (cx < f.l || cy < f.t || cx > f.l + f.w || cy > f.t + f.h) continue;
      const ring = sv('circle', { cx, cy, r: 6, class: 'spot' }), t = sv('title');
      t.textContent = `${s.title} (${s.id}): click to move it`; ring.append(t);
      ring.dataset.spot = s.id;
      ring.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        // Alt + drag that begins on a ring moves the camera, as anywhere else in the picture
        if (e.altKey) { if (api.camera()) { turning = { x: e.clientX, y: e.clientY }; svg.setPointerCapture?.(e.pointerId); navigate({ phase: 'start', button: 0, x: e.clientX, y: e.clientY }); } return; }
        api.select(ring.dataset.spot);
      });
      out.append(ring);
    }
  }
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
    if (picked && api.node()?.id !== picked.id) pick(null);
    if (!api.visible()) { api.masks.rest(); api.askMasks(false); return; }
    const f = F();
    if (f.w < 8 || f.h < 8) return;
    const n = api.node(), spots = api.spots(), kind = n && n.def.gizmo && KINDS[n.def.gizmo.kind];
    stood = places(n, spots);
    api.askMasks(!!n && (kind === KINDS.layout || !!n.area));
    drawSpots(f, spots);
    if (kind !== KINDS.layout) api.masks.rest();
    if (!kind || Object.entries(n.def.gizmo.when || {}).some(([k, list]) => !list.includes(val(n, k)))) return; // (a Pointer only has a frame when its area is one)
    if (n.area) { // the block it stands in lights up
      const g = areaOf(n, f), t = sv('text', { x: g.l + 7, y: g.t + 17, class: 'gnote' }); t.textContent = n.area.name;
      out.append(sv('rect', { x: g.l, y: g.t, width: g.w, height: g.h, class: 'gblock' }), t);
    }
    drawNode(n, kind, areaOf(n, f));
  }
  function drawNode(n, kind, f) {
    const built = kind.build(n, f);
    // Under every line a darker, wider one, so it reads on any picture, also a white or a lime one.
    for (const s of built.shapes) { const under = s.cloneNode(); under.removeAttribute('data-h'); under.setAttribute('class', 'ghalo'); out.append(under); }
    for (const s of built.shapes) { if (!s.classList.contains('body')) s.setAttribute('class', (s.dataset.solid ? 'gline solid' : 'gline') + (kind.neutral ? ' neutral' : '')); out.append(s); }
    for (const s of built.parts || []) out.append(s);
    // A node that shows only some of its parameters (a subnet) gets only the
    // handles that write one of those: n.only is the list.
    const writes = (h) => { try { return Object.keys(kind.move(n, f, h.name, [h.at[0] + 4, h.at[1] + 4], { ...kind.start(n, f), x: val(n, 'x'), y: val(n, 'y') }, {})); } catch { return []; } };
    for (const h of built.handles) {
      if (n.only && !writes(h).some((k) => n.only.includes(k))) continue;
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
    Object.assign(cur, { n, kind, f });
    for (const el of out.querySelectorAll('[data-h]')) el.addEventListener('pointerdown', (e) => begin(e, cur.n, cur.kind, el.dataset.h));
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

  // Who gets a click where a handle and the graph lie on top of each other:
  // the points always win; the frame of a Text gives way to a node under it
  // (studio.css, "yield"), so a node can always be clicked.
  window.addEventListener('pointermove', (e) => {
    if (drag || !svg.querySelector('.body, .spot, .sheet')) return;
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
    const p = pointer(e);
    // Alt + drag is for the camera, also when it begins on an arrow.
    if (e.altKey && (kind === KINDS.space || kind === KINDS.light) && api.camera()) { turning = { x: e.clientX, y: e.clientY }; svg.setPointerCapture?.(e.pointerId); navigate({ phase: 'start', button: 0, x: e.clientX, y: e.clientY }); return; }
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
    const patch = drag.kind.move(drag.n, areaOf(drag.n, F()), drag.name, pointer(e), drag.start, e);
    for (const [k, v] of Object.entries(patch)) if (Number.isFinite(v) || typeof v === 'string') api.set(drag.id, k, typeof v === 'string' ? v : lim(drag.n, k, v));
    draw();
  });
  let turning = null; // where an Alt + drag on an arrow began
  const turn = (phase, e) => navigate({ phase, button: 0, dx: e.clientX - turning.x, dy: e.clientY - turning.y, h: api.frame().height });
  const end = (e) => {
    if (turning) { turn('end', e); turning = null; return; }
    const d = drag; drag = null;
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
      if (m.button === 0) patch = free ? { turn: wrap(s.turn + m.dx * 0.2), tilt: s.tilt - m.dy * 0.2 } : { turn: wrap(s.turn - m.dx * 0.4), tilt: s.tilt + m.dy * 0.4 };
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

  return { follow, middle, point, pointDo, frame: F, nav: navigate, canNav: () => !!api.camera?.(), draw, edit: () => { const n = api.node(); if (n?.def.gizmo?.kind === 'text') edit(n); }, get busy() { return !!drag || !!editing; } };
}
