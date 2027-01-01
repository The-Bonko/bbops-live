// bbops live studio — the node editor.
//
// A graph reads from left to right: inputs of a node on its left side,
// outputs on its right. The habits are the ones node tools share:
//
//   drag the background, or the middle button     move the view
//   wheel                                         zoom at the cursor
//   Tab or double click                           add a node (type to search); with a node selected what
//                                                 usually follows it is on top, and comes wired to it
//   right click                                   the menu of what is under the mouse (studio/menu.js): a node or the
//                                                 selection it is in, a wire, a port, a frame or a note; on the empty
//                                                 canvas the add menu with a row below it (paste here, note, frame,
//                                                 tidy, fit). It never does anything by itself
//   drag from a port to a port                    wire; near a port that fits a dashed line shows where it
//                                                 will click in (Ctrl: no magnet); drop on nothing to add a node there
//   hold a wire over a node                       its sliders that take the wire show as inputs: let go on one
//   drag a wire off an input                      unplug it
//   drag a wire itself                            take the end nearest to the cursor to another port
//   hold Y and drag across wires                  cut them
//   W                                             the selected wire as a name at its input, or as a line again
//   Shift+Y                                       swap two wires of the selected node: a goes to b, b to a
//   shake a node while dragging it                shake it loose: its wires go, and
//                                                 what came in is passed on to what it fed
//   drop a loose node on a wire                   put it in between
//   T, or the small bar under the title           fold the picture of a node away
//   click, Shift+click, Shift+drag                select (Esc or a click on nothing lets go)
//   Delete                                        remove what is selected
//   Ctrl+D, Ctrl+C, Ctrl+V                        duplicate, copy, paste
//   R or V, or the blue flag, or double click     display that node on the canvas
//   Q or B, or the yellow flag                    bypass: pass the first input on
//   click a wire                                  inspect it: the numbers that run through it
//   F                                             fit the graph in view
//   L                                             tidy: lay the nodes out in columns
//   Enter or I, or the arrow in its head          dive into a node that holds a graph
//   U                                             back out, to the level above
//   Ctrl+G                                        fold what is selected into a subnet
//   G                                             a frame around what is selected (or an empty one); while a Camera is
//                                                 displayed and no other node is selected, the floor grid (studio.js)
//   O                                             the overview: the whole level as a small map; click or drag in it to go there
//   N                                             a note; double click on a note or the title of a frame to write
//
// Frames and notes (graph.notes, see edit.js) are for the reader: the runtime never looks at them. A frame is
// taken by its title or a corner, so the rest of it stays background to pan over, and what lies in it moves along.
//
// Flags, as in Houdini. Exactly one node has the display flag: the Output
// unless you give it to another node. Any node can have the bypass flag.
//
// Every wire has a type, and shows it in its colour: mono light grey, vector
// blue, color pink, a value thin and green. A port has the colour of what it
// gives or asks for. Where a wire is converted to fit its input it carries a
// small mark; click the mark to make that conversion a Convert node.
//
// A block is a Block Begin and its Block End (the Begin carries the id of the
// End, node.block). They are added as a pair, and a frame is drawn around the
// two and everything wired between them: that part runs on its own result.
//
// A node shows a small picture of what it makes (thumbs()). A wire shows
// whether anything flows through it: dim when nothing on the way to the
// displayed node uses it, solid when it carries a still picture, moving when
// what it carries changes in time.
//
// Zoomed out, a node becomes a card with its name in large letters: ports, flags and signs go away until you
// zoom in again, or have a wire in the hand. Over a node or a wire everything it reads and everything that reads
// it lights up, and the rest dims. Over an output a small picture (or the number) of what it gives appears; the
// display flag stays where it is.
//
// A subnet is a node that holds a graph (runtime/src/graph/subnet.js). The
// editor shows one level at a time: the graph itself, or the inside of the
// subnet the path leads to. Inside, an Input node on the left and an Output
// node on the right carry the ports of the subnet; a wire from or to their "+"
// makes a new port. Nothing is built again when you dive in or come out: the
// display flag is one flag for the whole graph (graph.view is a path), and
// what the editor shows of a level (types, pictures, what flows) it reads from
// the flat graph the runtime runs, in which every node inside a subnet has the
// path as a prefix of its name.
//
// The editor changes the graph object it was given and reports every change:
// onChange({ rebuild }) with rebuild = true when the kernels have to be built
// again (nodes, wires, flags) and false for a node that only moved.
//
// What an edit does to the graph is not here but in runtime/src/graph/edit.js, as functions on the plain
// JSON that a script or an agent uses too. This file adds the mouse, the keys, the selection and the drawing.
// New editing logic goes there.

import { savedNodes, keepMine, newKey, exportMine, importMine } from './mynodes.js';
import { migrate, converts, PORT, portable, paramOf, sinkOf, takesIt, seenFor } from '../runtime/src/graph/types.js';
import { ungrounded } from '../runtime/src/graph/ground.js';
import * as edit from '../runtime/src/graph/edit.js';
import { meshPort, frozenSig } from '../runtime/src/graph/freeze.js';
import * as behave from '../runtime/src/graph/behave.js';
import { syncLinked as syncLinks } from './linked.js';
import { iconOf } from './icons.js';
import { fmt, paint } from './inspect.js';
import { alive } from './points.js';
import { outName, outsOf } from '../runtime/src/graph/blendspace.js';
import { outsOf as phaseOuts } from '../runtime/src/graph/phases.js';
import { canMix, mixNode } from '../runtime/src/graph/spaceedit.js';
import { after, before, usedAfter, usedBefore, mineAfter, mineBefore } from './follow.js';
import { layout, placeChain, seen, usesSel, SEL } from '../runtime/src/graph/chain.js';
import { catalogue, find } from '../runtime/src/graph/catalogue.js';
import { trackOf } from '../runtime/src/graph/tracks.js';
import { arrangeColumns } from '../runtime/src/graph/tidy.js';
import { planWires, wirePath, wirePoints } from './cables.js';
import { driveOf, isMuted, setMute } from '../runtime/src/graph/modulate.js';
import { onClock } from '../runtime/src/graph/expr.js';
import { defOf, insideOf, ends, flatten, flatOut, flatIds, levelAt, PATH, SEP } from '../runtime/src/graph/subnet.js';
import { beyondOf } from '../runtime/src/graph/live.js';
import { closeMenu as closeContext, onMenu } from './menu.js';
import { rankOffers, wireKind, BRIGHT } from './offerrank.js';
import { swims, SWIMS } from '../runtime/src/graph/hints.js';

const { PLUS, isCam, isEnd, fits } = edit;
const HOT_MS = 4; // ms on the video card that make a node red in the cost lens (Perf): a quarter of a frame at 60 per second
const SLOW_BUILD = 1000; // ms of building that make the build mark of a node orange in the cost lens (Perf)
// It shows at all from BUILD_SHOWN ms and a BUILD_PART of the whole wait: the few nodes that hold it up, not every one.
const BUILD_SHOWN = 250, BUILD_PART = 0.1;
const buildText = (ms) => (ms >= 1000 ? (ms / 1000).toFixed(ms >= 10000 ? 0 : 1) + ' s' : Math.round(ms) + ' ms');
const W = edit.NODE_WIDE, HEAD = 26, ROW = 20, PAD = 6, THUMB = 97, WAVE = 50;
const FAR = 0.6, MID = 0.8; // below this zoom a node is a card with its name; below MID the smallest signs go
// What a conversion on a wire does, in words.
const CONVERSION = { 'color>mono': 'its brightness', 'vector>mono': 'its x', 'mono>vector': '(x, x)', 'vector>color': '(x, y, 0), opaque', 'color>vector': 'its red and green' };
const conversion = (from, to) => CONVERSION[(from === 'value' ? 'mono' : from) + '>' + to] || 'converted';
const SVG = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const calm = () => matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function createEditor(root, { library, onChange, onSelect, onDraw = () => {}, onWire = () => {}, onPath = () => {}, onPeek = () => {}, onDim = () => {}, onWave = null, onLibrary = null, onNew = () => {}, starts = () => [], stopMark = null, tools = {}, commands = () => [] }) {
  // Is a Camera displayed, with nothing else selected that a frame could go around?
  const cameraKey = () => edit.camShown(whole, library) && !picked.size && [...sel].every((id) => edit.isCam(graph.nodes[id]?.type));
  let whole = { nodes: {}, wires: [] }; // the whole graph
  let graph = whole;                    // the level that is shown: the graph, or the inside of a subnet
  let path = [], prefix = '', owner = null, locked = false; // where that level is (see setLevel)
  let here = edit.levelOf(whole, path, library); // the same as edit.js wants it
  const views = [];                     // the view of every level above this one
  let flat = whole, live = new Set(), flows = new Set(); // the graph as the runtime runs it, and what is live and what moves in it
  const view = { x: 40, y: 30, k: 1 };
  const sel = new Set();
  const picked = new Set();             // the frames and notes that are selected: they go whenever the nodes are let go
  sel.clear = () => { Set.prototype.clear.call(sel); picked.clear(); };
  let editing = null;                   // the frame or note that is written in now
  let wrong = [], wrongHere = new Map(); // what is wrong, as [{ path, id, flat, message }] (see flag), and node of this level -> what is wrong with it or inside it
  let overRow = null; // the slider under a wire in the hand
  let selWire = null, drag = null, mouse = { x: 0, y: 0 }, clipboard = null, idle = new Set(), moving = new Set();
  let showThumbs = true, playing = true, cutting = false, lastClick = { id: null, at: 0 };
  const pictures = new Map(); // node id -> the canvas with its small picture
  let pictured = new Set();   // nodes the page sent a picture for
  let loadCard = 0;           // what the picture takes on the video card in ms, when it is measured
  let load = null;            // node id -> its share of the work (0..1) while the load is shown
  let cooked = new Map(), cookLens = false; // the cooked mesh nodes, by the names of the flat graph: { cooking, ms, still } (core/cooks.js)
  let loadFlat = null;        // the same as the page gave it: by the names of the flat graph
  let buildLeast = BUILD_SHOWN; // (from how many ms a node shows its build time)
  let buildFlat = null;       // how long the kernels of each node took to build, by the names of the flat graph (setBuild)
  let motionOf = null;           // what moves and why, by the flat ids, as the page built it (stillness.js; null: not known, the rule below guesses)
  let memory = null;          // the flat ids of what keeps something from one step to the next, as the page built it (null: not known)
  let tiles = [];             // the names of the flat graph the page last sent a picture for
  const typed = Object.values(library).some((d) => d.outs); // an older runtime knows no types
  // (editor.prepare, set)
  function prepared(whole) {
    whole.nodes ||= {}; whole.wires ||= [];
    if (typed) migrate(whole, library); // port names of an older graph
    // The Colour and Blend of the ground that the page once wrote into the graph (before they stayed out of it): the
    // studio's own, untouched pairs go (ground.js).
    { const u = ungrounded(whole); if (u !== whole) { whole.nodes = u.nodes; whole.wires = u.wires; } }
    // A graph from before the nodes carried a picture: give it the room.
    if (!whole.ui) {
      whole.ui = { v: 2 };
      for (const n of Object.values(whole.nodes)) { n.x = Math.round(n.x * 1.2); n.y = Math.round(n.y * 1.75); }
      // (a note about a node, such as the notes of a demo: examples/notes.js, stays just above it)
      for (const n of Object.values(whole.notes || {})) {
        const on = n.at && whole.nodes[n.at];
        if (on) { n.x = on.x - 8; n.y = on.y - n.h - 16; } else { n.x = Math.round(n.x * 1.2); n.y = Math.round(n.y * 1.75); }
      }
    }
  }
  let types = null;           // the type of every wire, worked out at every draw

  root.tabIndex = 0;
  root.classList.add('graph');
  const world = el('div', { className: 'world' });
  const wires = document.createElementNS(SVG, 'svg');
  wires.setAttribute('class', 'wires');
  const layer = el('div', { className: 'nodes' });
  const band = el('div', { className: 'band', hidden: true });
  const menu = el('div', { className: 'addmenu', hidden: true });
  const tip = el('div', { className: 'wiretip', hidden: true });
  const back = el('div', { className: 'frames' }), paper = el('div', { className: 'papers' }); // frames lie behind the wires, notes before them
  const ghosts = document.createElementNS(SVG, 'svg'); // a chain that is only proposed (see ghost)
  ghosts.setAttribute('class', 'ghosts');
  world.append(back, wires, paper, layer, ghosts);
  const map = document.createElementNS(SVG, 'svg'); // the overview
  map.setAttribute('class', 'minimap'); map.style.display = 'none';
  let mapped = false, mapArea = null; // is it shown, and the part of the level that it shows: { x, y, k }
  // Why a wire did not stay: a short word beside the mouse, for a few seconds.
  const refusal = el('div', { className: 'wiretip refuse', hidden: true });
  let refusalTimer = 0;
  // A short card over the head of a node, after a moment: one sentence, a picture, the ports, "More" (nodeCard further down).
  const card = el('div', { className: 'nodecard', hidden: true });
  card.addEventListener('pointerdown', (e) => e.stopPropagation()); // (not a pan or a pick of the graph under it)
  root.append(world, band, map, tip, refusal, card);
  document.body.append(menu); // the palette lies above everything

  const def = (id) => defOf(graph.nodes[id], library);
  // The inputs of a node: its own, then the parameters that are shown as a
  // port; on a Subnet Output a "+" that makes a new one.
  // With a number in the hand (a wire), the node under it also shows the sliders that would take it: see offers.
  const ins = (d, n, bare = false) => {
    const more = !bare && drag?.wire?.open && graph.nodes[drag.wire.open] === n ? drag.wire.offers.map((k, i) => ({ name: PORT + k, param: k, type: 'value', offer: true, dim: i >= BRIGHT, help: d.params[k]?.help || k })) : [];
    const ks = (Array.isArray(n?.ports) && !isEnd(n) ? n.ports : []).filter((k) => portable(d.params?.[k]));
    // Inputs that grow (Camera Blend, Math): the first few, and one more each time the last one shown is wired.
    let base = d.in;
    if (d.grow && n) {
      const wired = new Set(graph.wires.filter((w) => graph.nodes[w.to[0]] === n).map((w) => w.to[1]));
      const last = d.grow.names.reduce((a, name, i) => (wired.has(name) ? i : a), -1);
      const hide = new Set(d.grow.names.slice(Math.max(d.grow.min, last + 2)));
      base = d.in.filter((i) => !hide.has(i.name));
    }
    let list = ks.length ? [...base, ...ks.map((k) => ({ name: PORT + k, param: k, type: 'value', help: `drives the parameter "${k}"` + (d.params[k].help ? ': ' + d.params[k].help : '') + (d.params[k].perPixel ? '\nOf a field it takes the number at every pixel (or point) it works on.' : '\nOf a field it takes one number: the one at the middle of the canvas.') }))] : base;
    if (more.length) list = [...list, ...more];
    return n?.type === 'subout' && !locked ? [...list, { name: PLUS, type: 'any', plus: true, help: 'Drop a wire here: it becomes a new output of the subnet' }] : list;
  };
  // A field wired into a slider: a short word on the port that says what the slider makes of it. Most take one number,
  // the one at the middle of the canvas; a slider with "perPixel" takes it at every pixel (or point) it works on.
  const FIELDS = new Set(['mono', 'vector', 'color']);
  function fieldNote(id, d, p, used) {
    // A field in a material input of a Shade or Surface that stands still on the screen (hints.js): say so, and how to keep it on the shape.
    if (types && used.has(p.name) && swims(graph, library, id, p.name, types)) return [el('em', { className: 'fieldnote swims', textContent: 'on the screen', title: `This field ${SWIMS}.` })];
    if (!p.param || !types || !used.has(p.name) || !FIELDS.has(types.into(id, p.name)?.type)) return [];
    const can = !!d.params[p.param]?.perPixel, each = can && String(graph.nodes[id].params?.fieldat ?? d.params.fieldat?.v) === 'each';
    const note = el('em', { className: 'fieldnote' + (each ? ' each' : '') + (can ? ' can' : ''), textContent: each ? 'per pixel' : 'one number (middle)',
      title: (each ? 'Takes the field at every pixel or point it works on.' : 'Takes one number: the value of the field at the middle of the canvas.') + (can ? ' Click to switch.' : '') });
    // (a node made before it could, or that was switched: the word switches it, for every slider of the node that can)
    if (can && !locked) note.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (edit.setParam(here, id, 'fieldat', each ? 'middle' : 'each')) changed(true); });
    return [note];
  }
  // The outputs of a node; on a Subnet Input a "+" that makes a new one.
  // (outputs that go with inputs that grow, such as the ages of a Scenes: as many as there are wired inputs)
  const outs = (d, n) => {
    if (d.grow?.outs && n) {
      const mine = (w) => graph.nodes[w.to[0]] === n, theirs = (w) => graph.nodes[w.from[0]] === n, wired = new Set(graph.wires.filter(mine).map((w) => w.to[1])), used = new Set(graph.wires.filter(theirs).map((w) => w.from[1]));
      return d.out.filter((o) => { const i = d.grow.outs.indexOf(o); return i < 0 || i < d.grow.min || wired.has(d.grow.names[i]) || used.has(o); });
    }
    // (a Phases: a value for each phase it has, besides its points)
    if (n?.type === 'phases') { const used = new Set(graph.wires.filter((w) => graph.nodes[w.from[0]] === n).map((w) => w.from[1])), now = ['out', ...phaseOuts(n.params).map(([o]) => o)]; return d.out.filter((o) => now.includes(o) || used.has(o)); }
    if (n?.type === 'blendspace') { const used = new Set(graph.wires.filter((w) => graph.nodes[w.from[0]] === n).map((w) => w.from[1])), now = outsOf(n.params).map(([o]) => o); return d.out.filter((o) => now.includes(o) || used.has(o)); }
    // (a Director: an "on" for every state it has)
    if (d.perState && n) {
      const k = String(n.params?.states ?? d.params.states.v).split(',').filter((x) => x.trim()).length, used = new Set(graph.wires.filter((w) => graph.nodes[w.from[0]] === n).map((w) => w.from[1]));
      return d.out.filter((o) => !o.startsWith(d.perState) || +o.slice(d.perState.length) < k || used.has(o));
    }
    return n?.type === 'subin' && !locked ? [...d.out, PLUS] : d.out;
  };
  const rows = (d, n, bare) => Math.max(ins(d, n, bare).length, outs(d, n).length, 1);
  // The sliders of a node that a wire from this port could drive and that are no input yet, as the panel shows them now.
  // The "state" of a Blend Space goes into the "state" of a node, which gets one that way.
  const fromSpace = (port) => graph.nodes[port[0]]?.type === 'blendspace' && port[1] === 'state';
  function offers(port, id) {
    const n = graph.nodes[id], d = def(id), has = new Set(ins(d, n, true).map((i) => i.param));
    if (fromSpace(port)) return (n.type === 'scenes' ? ['pick'] : canMix(here, port[0], id) ? ['state'] : []).filter((k) => !has.has(k));
    const wt = (types || levelTypes()).out(...port), field = wt?.type === 'mono';
    if (isEnd(n) || (wt?.type !== 'value' && !field)) return [];
    const val = (k) => String(n.params?.[k] ?? d.params[k]?.v), all = (o) => !o || Object.entries(o).every(([k, vals]) => vals.includes(val(k)));
    const into = (k) => graph.wires.some((w) => w.to[0] === id && w.to[1] === k), takes = (t) => takesIt(d.in[0]?.takes, t) && levelTypes().into(id, d.in[0].name)?.type === t;
    const keys = Object.entries(d.params).filter(([k, p]) => portable(p) && !has.has(k) && p.says !== 'space' && all(p.when) && all(p.show) && !(p.free && into(p.free)) && !(p.needs && ![].concat(p.needs).some(into))
      && !(p.points && !takes('points')) && !(p.volume && !takes('volume') && !(p.pointsToo && takes('points'))) && !(p.picture && takes('volume')) && seenFor(p, d.in[0] && levelTypes().into(id, d.in[0].name)?.type, val) && !(p.placed && !n.params?.in) && !p.inlist && looks(id, k, p)).map(([k]) => k);
    // (most likely first, the rest dimmed: see offerrank.js)
    return rankOffers(keys, d, n.type, wireKind(`${graph.nodes[port[0]]?.type}.${port[1]}`, wt?.label, wt?.type), field);
  }
  // Whose material does this Shade light? own: the nodes that give theirs, with every surface that comes in; plain: is there anything that takes the one of the Shade?
  function looksOf(id) {
    const into = (n, k) => graph.wires.find((w) => w.to[0] === n && w.to[1] === k && !w.mute)?.from[0], own = [];
    let plain = ['source', 'depth', 'normal'].some((k) => into(id, k)), any = false;
    for (const w of graph.wires) if (w.to[0] === id && /^surface\d?$/.test(w.to[1]) && !w.mute) {
      let at = w.from[0];
      const seen = new Set();
      while (at && !seen.has(at) && (graph.nodes[at]?.type === 'null' || (graph.nodes[at]?.type === 'surface' && graph.nodes[at].bypass))) { seen.add(at); at = into(at, graph.nodes[at].type === 'null' ? 'source' : 'surface'); }
      const n = graph.nodes[at];
      any = true;
      if (n && !n.bypass && (n.type === 'surface' || n.type === 'fluidsurface')) { if (!own.includes(at)) own.push(at); } else plain = true;
    }
    return { own, plain: plain || !any };
  }
  // Do rays show the shapes of "world" in a mirror, through glass or by bounced light? There they have the gloss, rough and fresnel of the Shade.
  function inRays(id) {
    const on = (n, k) => +graph.nodes[n]?.params?.[k] > 0 || !!graph.nodes[n]?.keys?.[k]?.length || graph.wires.some((w) => w.to[0] === n && (w.to[1] === PORT + k || w.to[1] === k + 'Map'));
    return graph.wires.some((w) => w.to[0] === id && w.to[1] === 'world') && (on(id, 'reflections') || on(id, 'bounce') || looksOf(id).own.some((n) => graph.nodes[n].type === 'fluidsurface' || on(n, 'clear')));
  }
  // Does a parameter with "look" change anything here? (a Surface that says nothing of metal takes that of the Shade)
  function looks(id, k, p) {
    const n = graph.nodes[id];
    return !p.look || n.ports?.includes(k) || !!n.keys?.[k]?.length || graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k) || (p.look === 'world' && inRays(id)) || (k === 'metal' && +n.params?.metal > 0) || looksOf(id).plain;
  }
  // Which node a wire in the hand is over. The one that is open stays open while the cursor is on it or just left of it.
  function openUnder(w, cx, cy) {
    const [x, y] = toWorld(cx, cy), inside = (id, left) => { const n = graph.nodes[id]; return n && def(id) && x > n.x - left / view.k && x < n.x + W && y > n.y && y < n.y + hOf(id); };
    if (w.open && inside(w.open, 40)) return;
    w.open = null; w.offers = [];
    const id = w.fromOut && w.port[1] !== PLUS ? Object.keys(graph.nodes).reverse().find((k) => k !== w.port[0] && inside(k, 14)) : null;
    if (!id || (!given(w.port) && reach(w.port[0], true).has(id))) { stopDwell(w); return; }
    // The sliders open only when the hand rests on the node (DWELL ms within STILL px): a wire that passes over nodes on its
    // way opens none of them.
    const d = w.dwell;
    if (d?.id === id && Math.hypot(cx - d.x, cy - d.y) <= STILL) { if (d.done) open(w, id); return; }
    stopDwell(w);
    w.dwell = { id, x: cx, y: cy, done: false, timer: setTimeout(() => { if (drag?.wire !== w || w.dwell?.id !== id) return; w.dwell.done = true; if (open(w, id)) { if (!w.ctrl) w.aim = aim(drag, ...handAt); draw(); } }, DWELL) };
  }
  const DWELL = 300, STILL = 8;
  const stopDwell = (w) => { clearTimeout(w.dwell?.timer); w.dwell = null; };
  function open(w, id) {
    const list = offers(w.port, id);
    if (!list.length) return false;
    w.open = id; w.offers = list; edgePan();
    return true;
  }
  // A long list can reach below the screen: with the wire held at the edge the view goes along.
  let panning = 0, handAt = [0, 0];
  function edgePan() {
    if (panning) return;
    const step = () => {
      panning = 0;
      const w = drag?.wire; if (!w?.open) return;
      const r = root.getBoundingClientRect(), t = document.getElementById('t-tracks'), low = r.bottom - (t && !t.hidden ? t.offsetHeight : 0), n = graph.nodes[w.open];
      const top = r.top + view.y + n.y * view.k, end = top + hOf(w.open) * view.k, dy = handAt[1] > low - 40 && end > low - 12 ? -7 : handAt[1] < r.top + 90 && top < r.top + 70 ? 7 : 0;
      if (dy) { view.y += dy; w.to = toWorld(...handAt); w.aim = aim(drag, ...handAt); draw(); }
      panning = requestAnimationFrame(step);
    };
    panning = requestAnimationFrame(step);
  }
  const number = (d) => hub(d) || d.outs?.[d.out[0]]?.type === 'value'; // gives one number: nothing to draw
  const moved = new Set(['modulate', 'keys', 'lfo', 'wander', 'envelope', 'band', 'audioin', 'audiohub', 'onset', 'beat', 'sections', 'notes', 'blendspace'].map((k) => library[k]).filter(Boolean));
  const hub = (d) => d?.inside === 'conductor'; // a Conductor: a curve for every channel, beside its output
  const waves = (d) => !!onWave && (moved.has(d) || hub(d)); // one number, but how it moves can be drawn (onWave)
  const drawable = (d) => !d.sink && (!number(d) || waves(d));
  const tall = (d, n) => showThumbs && !n?.fold && drawable(d); // shows its picture
  const body = (d, n, bare) => (tall(d, n) ? Math.max(rows(d, n, bare) * ROW + PAD * 2, hub(d) ? 0 : waves(d) && d !== library.modulate && d !== library.blendspace ? WAVE : THUMB) : rows(d, n, bare) * ROW + PAD * 2);
  const height = (d, n) => HEAD + body(d, n);
  const hOf = (id) => height(def(id), graph.nodes[id]);
  const tallOf = (id) => (def(id) ? hOf(id) : 40);
  const portY = (n, i) => n.y + HEAD + PAD + ROW * i + ROW / 2;
  const inAt = (id, name) => { const n = graph.nodes[id], i = Math.max(0, ins(def(id), n).findIndex((p) => p.name === name)); return [n.x, portY(n, i)]; };
  const outAt = (id, name) => { const n = graph.nodes[id], i = Math.max(0, outs(def(id), n).indexOf(name)); return [n.x + W, portY(n, i)]; };
  const toWorld = (cx, cy) => { const r = root.getBoundingClientRect(); return [(cx - r.left - view.x) / view.k, (cy - r.top - view.y) / view.k]; };
  let quiet = true, corner = false, plan = { names: new Set(), cables: [] }; // how the wires are drawn (cables.js)
  const drawn = () => ({ quiet, ends: (w) => (def(w.from[0]) && def(w.to[0]) ? [outAt(...w.from), inAt(...w.to)] : null),
    knob: (w) => { const n = graph.nodes[w.from[0]]; return n.type === 'subin' && (w.to[1].startsWith(PORT) || !!n.knobs?.some((k) => k.name === w.from[1])); } });
  const curve = (a, b) => wirePath(a, b, corner);
  const changed = (rebuild) => { edit.adoptCamera(here); draw(); onChange({ rebuild }); };
  // The one node that is selected from here on, after an edit.
  const pickOnly = (id) => { sel.clear(); sel.add(id); selWire = null; onSelect(id); };
  // The Output that is shown: the one the graph names (graph.output), else the first.
  const sinkId = () => (path.length ? undefined : sinkOf(whole, library));
  // The display flag is one flag for the whole graph: a path ('n5/n3'). It is
  // on a node of this level, somewhere else, or (no path) on the Output.
  const full = (id) => edit.pathOf(here, id);
  const viewHere = () => {
    if (!whole.view) return null;
    const ids = String(whole.view).split(PATH), last = ids.pop();
    return ids.join(PATH) === path.join(PATH) && graph.nodes[last] && def(last) ? last : null;
  };
  const viewLost = () => !whole.view || !levelAt(whole, String(whole.view).split(PATH).slice(0, -1), library)?.g.nodes?.[String(whole.view).split(PATH).pop()];
  const shown = () => viewHere() || (viewLost() ? sinkId() : undefined);
  const holdsView = (id) => !!whole.view && !viewLost() && String(whole.view).startsWith(full(id) + PATH);
  const opens = (id) => graph.nodes[id]?.type !== 'conductor' && !!insideOf(graph.nodes[id], library); // (inside a Conductor are only its wires)
  const sizeOf = (id) => Object.keys(insideOf(graph.nodes[id], library)?.nodes || {}).length;
  const through = (id) => edit.firstWire(here, id); // what a bypassed node passes on

  // The Block End of a Block Begin, when it has one.
  const endOf = (id) => { const e = graph.nodes[id]?.block; return def(id)?.begin && e && def(e)?.end ? e : null; };
  // Every block as a box around its Begin, its End and what is wired between them.
  function frames() {
    const step = (from, forward) => { const got = new Set(); (function walk(id) { for (const w of graph.wires) { const next = forward ? (w.from[0] === id ? w.to[0] : null) : (w.to[0] === id ? w.from[0] : null); if (next && !got.has(next) && def(next)) { got.add(next); walk(next); } } })(from); return got; };
    return Object.keys(graph.nodes).filter(endOf).map((b) => {
      const e = endOf(b), after = step(b, true), before = step(e, false);
      const ids = [b, e, ...[...after].filter((id) => before.has(id))];
      const x0 = Math.min(...ids.map((id) => graph.nodes[id].x)) - 16, y0 = Math.min(...ids.map((id) => graph.nodes[id].y)) - 30;
      const x1 = Math.max(...ids.map((id) => graph.nodes[id].x + W)) + 16, y1 = Math.max(...ids.map((id) => graph.nodes[id].y + hOf(id))) + 16;
      const n = Math.round(+(graph.nodes[e].params?.iterations ?? 1));
      return `<rect class="frame" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="14"/><text class="frametag" x="${x0 + 12}" y="${y0 + 18}">Block${n > 1 ? ' · ' + n + ' times per step' : ''}</text>`;
    });
  }
  // The graph as the runtime runs it: without subnets (subnet.js). What is
  // live in it (on the way to the displayed node) and what moves in it (its
  // output changes in time) says the same about the nodes of this level.
  function readFlat() {
    try { flat = flatten(whole, library); } catch { flat = { nodes: {}, wires: [] }; }
    const fdef = (id) => library[flat.nodes[id]?.type];
    const first = (id) => { const d = fdef(id); return d?.in[0] && flat.wires.find((w) => w.to[0] === id && w.to[1] === d.in[0].name); };
    live = new Set();
    function walk(id) {
      if (!id || live.has(id) || !flat.nodes[id]) return;
      live.add(id);
      const n = flat.nodes[id], d = fdef(id);
      if (d?.begin && n.block && fdef(n.block)?.end) walk(n.block); // a Block Begin reads its End, without a wire
      if (n.bypass && !d?.sink) { walk(first(id)?.from[0]); return; }
      for (const w of flat.wires) if (w.to[0] === id) walk(w.from[0]);
    }
    // A camera that is shown is looked through: the picture still is the Output's.
    const camShown = flat.view && isCam(flat.nodes[flat.view]?.type);
    walk(flat.view && flat.nodes[flat.view] && !camShown ? flat.view : sinkOf(flat, library));
    if (camShown) walk(flat.view);
    // The project's camera is looked through by every live Render Points that has no camera wired in.
    // A shown node of points or a volume gets a reader of the moment (compile.js), and that looks through the project camera.
    const shownKind = flat.view && fdef(flat.view) && !fdef(flat.view).sink ? fdef(flat.view).outs?.[flat.viewOut && fdef(flat.view).outs[flat.viewOut] ? flat.viewOut : fdef(flat.view).out[0]]?.type : '';
    if (flat.camera && flat.nodes[flat.camera] && (shownKind === 'points' || shownKind === 'volume' || [...live].some((id) => ['renderpoints', 'renderlines', 'rendersheet', 'volumesurface', 'volumerender'].includes(flat.nodes[id].type) && !flat.wires.some((w) => w.to[0] === id && w.to[1] === 'camera')))) walk(flat.camera);
    // A node that tells the page something (Event Out) is read by nothing, and still does its work.
    for (const id of Object.keys(flat.nodes)) if (fdef(id)?.event && !flat.nodes[id].bypass) walk(id);
    const memo = new Map();
    const moves = (id, at) => {
      if (memo.has(id)) return memo.get(id);
      const n = flat.nodes[id], d = fdef(id);
      if (!d || at.has(id)) return false;
      at.add(id);
      let m;
      if (n.bypass && !d.sink) { const w = first(id); m = !!w && moves(w.from[0], at); }
      else {
        const ticks = n.type === 'math' && n.params?.op === 'expression' && onClock(n.params.expr); // it reads the clock
        const still = n.type === 'noise' && +(n.params?.speed ?? d.params.speed?.v) === 0 && !+n.params?.driftX && !+n.params?.driftY || (typeof d.moves === 'string' || Array.isArray(d.moves)) && [].concat(d.moves).every((k) => !+n.params?.[k]);
        m = (d.moves && !still) || ticks || Object.keys(n.keys || {}).some((k) => n.keys[k].length > 1) || flat.wires.some((w) => w.to[0] === id && moves(w.from[0], at));
      }
      at.delete(id);
      memo.set(id, m);
      return m;
    };
    // The build knows it better (a memory, a film, a Drive: stillness.js), for the nodes it has; a node made since then
    // goes by the rule above until the page has built again.
    flows = new Set(Object.keys(flat.nodes).filter((id) => (motionOf && (id in motionOf.all) ? !!motionOf.why[id] : moves(id, new Set()))));
  }
  const mine = (id) => flatIds(prefix, graph, id, library, flat);
  const buildOf = (id) => mine(id).reduce((a, f) => a + (buildFlat?.[f] || 0), 0); // (a subnet: all of it inside)
  // Does this node keep something from one step to the next (a simulation, a block, a Counter, a Director): of a subnet,
  // does something inside it. As the page built it, so a front, a recipe and a subnet are known by what they became.
  const remembers = (id) => !!memory && mine(id).some((f) => memory.has(f) || [...memory].some((m) => m.startsWith(f + SEP)));
  // Why a node moves or that it stands still, as the build says it (under the name of the node).
  const motionSay = (id) => { if (!motionOf) return ''; const ids = mine(id).filter((f) => f in motionOf.all); if (!ids.length) return ''; const f = ids.find((x) => motionOf.why[x]); return f ? `Moves: ${motionOf.why[f]}` : 'Stands still: it is worked out once, and again when a number before it changes'; };
  const memoryWhy = (id, d) => (opens(id) || insideOf(graph.nodes[id], library) ? 'Holds a node with memory: what it shows depends on every step before, so the graph plays from the start' : 'Has memory: it keeps something from one step to the next, so what it shows depends on every step before');
  // Nodes that nothing on the way to the displayed node uses.
  // The nodes of this level whose work reaches the picture when a node that chooses (Scenes, Switch) follows only the
  // inputs it shows now: pickOf(flatId, node) gives their names, or null when that is not known (then all of them). For
  // the dots and the picking in the picture (gizmo.js); the warnings of the graph keep "live" (every input).
  function shownIds(pickOf) {
    const fdef = (id) => library[flat.nodes[id]?.type], first = (id) => { const d = fdef(id); return d?.in[0] && flat.wires.find((w) => w.to[0] === id && w.to[1] === d.in[0].name); };
    const seen = new Set();
    function walk(id) {
      if (!id || seen.has(id) || !flat.nodes[id]) return;
      seen.add(id);
      const n = flat.nodes[id], d = fdef(id);
      if (d?.begin && n.block && fdef(n.block)?.end) walk(n.block);
      if (n.bypass && !d?.sink) { walk(first(id)?.from[0]); return; }
      let only = null;
      try { only = pickOf?.(id, n) || null; } catch { only = null; }
      const names = only && new Set([...only, ...(d?.in || []).filter((p) => !/^(scene\d+|[abcd])$/.test(p.name)).map((p) => p.name)]); // (the inputs that do not choose, a pattern, a "pick": always)
      for (const w of flat.wires) if (w.to[0] === id && (!names || names.has(w.to[1]) || w.to[1].startsWith(PORT))) walk(w.from[0]);
    }
    const camShown = flat.view && isCam(flat.nodes[flat.view]?.type);
    walk(flat.view && flat.nodes[flat.view] && !camShown ? flat.view : sinkOf(flat, library));
    if (camShown) walk(flat.view);
    return new Set(Object.keys(graph.nodes).filter((id) => graph.nodes[id].type === 'layout' || mine(id).some((f) => seen.has(f))));
  }
  const findIdle = () => new Set(Object.keys(graph.nodes).filter((id) => graph.nodes[id].type !== 'layout' && !mine(id).some((f) => live.has(f)))); // (a Layout has no wires: it works by name)
  // Nodes whose output changes in time: by themselves, or because of what comes in.
  function findMoving() {
    return new Set(Object.keys(graph.nodes).filter((id) => {
      const n = graph.nodes[id], inner = insideOf(n, library);
      const ids = inner ? mine(id).filter((f) => f.startsWith(prefix + id + SEP + ends(inner).oid + SEP)) : mine(id); // of a subnet: what leaves it
      return ids.some((f) => flows.has(f));
    }));
  }
  // What animates the sliders of a node: keys, a Drive, or a wire from a Keys or a Modulate node (also through
  // nodes that only work on that number). Of a subnet also what is animated inside it. Null when nothing does.
  // keys, drive: is there any of that kind, and is it on: 'on', 'asleep' or ''.
  function animated(g, id) {
    const n = g.nodes[id], d = defOf(n, library), by = new Map(), kind = { keys: '', drive: '' };
    const sort = (q, on) => { if (kind[q] !== 'on') kind[q] = on ? 'on' : 'asleep'; };
    const add = (k, what, on = true) => { sort(/Modulate|Drive/.test(what) ? 'drive' : 'keys', on); const r = by.get(k) || by.set(k, { how: [], on: false }).get(k); r.how.push(what); r.on ||= on; };
    const source = (from, seen, port) => {
      const s = g.nodes[from];
      if (s?.type === 'conductor') { // only the channel the wire comes from
        const way = from + '.' + port, w = g.wires.find((q) => q.to[0] === from && q.to[1] === PORT + port);
        if (seen.has(way)) return null;
        seen.add(way);
        return trackOf(s, port) || driveOf(s, port) ? defOf(s, library).title : w ? source(w.from[0], seen, w.from[1]) : null;
      }
      if (!s || seen.has(from)) return null;
      if (s.type === 'keys' || s.type === 'modulate') return defOf(s, library).title;
      const sd = defOf(s, library);
      if (!sd || !(number(sd) || typeof sd.outs?.[sd.out[0]]?.type === 'object')) return null; // a Math gives the type that comes in
      seen.add(from);
      for (const w of g.wires) if (w.to[0] === from) { const t = source(w.from[0], seen, w.from[1]); if (t) return t; }
      return null;
    };
    for (const k of Object.keys(n.keys || {})) if (trackOf(n, k)) add(k, 'keys', !isMuted(n, k));
    for (const k of Object.keys(n.drives || {})) if (driveOf(n, k)) add(k, 'Drive', !isMuted(n, k));
    for (const w of g.wires) if (w.to[0] === id && w.to[1].startsWith(PORT)) { const t = source(w.from[0], new Set(), w.from[1]); if (t) add(w.to[1].slice(PORT.length), 'wire from ' + t); }
    const inner = ['modulate', 'conductor'].includes(n.type) ? null : insideOf(n, library);
    const within = inner ? Object.keys(inner.nodes).map((i) => animated(inner, i)).filter(Boolean) : [];
    if (!by.size && !within.length) return null;
    const lines = [...by].map(([k, r]) => `${d?.params?.[k]?.label || k}: ${r.how.join(' + ')}${r.on ? '' : ' (off)'}`);
    for (const r of within) for (const q of ['keys', 'drive']) if (r[q]) sort(q, r[q] === 'on');
    if (within.length) lines.push(`${within.length} animated node${within.length > 1 ? 's' : ''} inside`);
    return { ...kind, title: 'Animated\n' + lines.join('\n') };
  }
  // In the head of the node: an orange diamond for keys and a green ~ for a Drive, the marks their sliders have.
  // A click on a mark puts the keys or Drives of the node's own sliders to sleep at once, and a second click wakes them:
  // so you see what the node does without them. (What only comes through a wire, or moves inside a subnet, stays.)
  const ownMoved = (n, q) => (q === 'keys' ? Object.keys(n.keys || {}).filter((k) => trackOf(n, k)) : Object.keys(n.drives || {}).filter((k) => driveOf(n, k)));
  const movedMarks = (id) => {
    const a = animated(graph, id), n = graph.nodes[id];
    return ['keys', 'drive'].filter((q) => a?.[q]).map((q) => {
      const own = locked ? [] : ownMoved(n, q), on = own.some((k) => !isMuted(n, k)), what = q === 'keys' ? 'keys' : 'Drive';
      const mark = el('i', { className: 'moved ' + (q === 'keys' ? 'bykeys' : 'bydrive') + ((own.length ? on : a[q] === 'on') ? '' : ' asleep') + (own.length ? ' tap' : ''), textContent: q === 'keys' ? '' : '~',
        title: a.title + (own.length ? `\n\nClick: ${on ? `switch the ${what} off, to see the node without ${q === 'keys' ? 'them' : 'it'}` : `switch the ${what} on again`}` : '') });
      if (!own.length) return mark;
      mark.dataset.mark = q; mark.dataset.id = id;
      mark.onpointerdown = (e) => e.stopPropagation(); // not a drag of the node
      mark.onclick = (e) => { e.stopPropagation(); for (const k of own) setMute(n, k, on); changed(true); };
      return mark;
    });
  };
  const levelTypes = () => edit.typesAt(here, flat); // the type of every wire of this level
  // The node of the flat graph whose picture stands for a node of this level:
  // of a subnet its first output, of an end node its first port.
  function tileOf(id) {
    const d = def(id), n = graph.nodes[id];
    if (!d) return null;
    if (n.type === 'subout') return n.ports?.[0] ? prefix + id + SEP + n.ports[0].name : null;
    if (n.type === 'subin' || insideOf(n, library)) return d.out[0] ? flatOut(prefix, graph, id, d.out[0], library)[0] : null;
    return prefix + id;
  }

  function picture(id) {
    let c = pictures.get(id);
    if (!c) { c = el('canvas', { className: 'thumb', width: 192, height: 108 }); pictures.set(id, c); }
    return c;
  }

  // The name on a card, as large as fits: it aims at 12 pixels on the screen, breaks between words, and a word stays whole.
  const pen = document.createElement('canvas').getContext('2d'), wide = new Map();
  const wordWide = (word) => { // at a size of 100
    if (!wide.has(word)) { pen.font = `600 100px ${getComputedStyle(root).fontFamily}`; wide.set(word, pen.measureText(word).width); }
    return wide.get(word);
  };
  function nameSize(title, h) {
    const words = title.split(/\s+/).filter(Boolean).map(wordWide), gap = wordWide(' '), room = W - 18;
    for (let s = Math.round(Math.min(60, 12 / view.k)); s > 13; s--) {
      const most = room * 100 / s;
      let lines = 1, x = 0;
      for (const w of words) { if (x && x + gap + w > most) { lines++; x = w; } else x += (x ? gap : 0) + w; }
      if (Math.max(...words, 0) <= most && lines * s * 1.1 <= h - 8) return s;
    }
    return 13;
  }

  // ------------------------------------------------------------------ draw
  // Where the world lies and how large: the transform, the dots behind it, and the sizes that keep a sign readable.
  function placeView() {
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`;
    const grid = 24 * view.k * (view.k < 0.35 ? 4 : view.k < 0.7 ? 2 : 1); // zoomed out there are fewer dots
    root.style.backgroundSize = `${grid}px ${grid}px`;
    root.style.backgroundPosition = `${view.x}px ${view.y}px`;
    world.style.setProperty('--up', Math.min(3, Math.max(1, 0.8 / view.k)).toFixed(2)); // the title of a frame stays readable from afar
    root.classList.toggle('mid', view.k < MID);
    world.style.setProperty('--inv', (1 / view.k).toFixed(3)); // a sign that keeps its size on the screen
    world.style.setProperty('--thick', Math.min(3, Math.max(1, 0.75 / view.k)).toFixed(2)); // wires and rings stay visible from afar
  }
    // Only the view changed (a pan, or a zoom that does not cross FAR): the world moves and the names take their size, and
  // nothing is built again. Drawing every node again on every move of the mouse held a graph of a hundred nodes 40 to
  // 90 ms a move (tools/editorcalm.mjs). Crossing FAR changes what a card shows: then everything is drawn.
  let drawnK = 0;
  function drawView() {
    const far = view.k < FAR;
    if (far !== root.classList.contains('far') || editing) { draw(); return; }
    placeView();
    if (view.k !== drawnK) {
      drawnK = view.k;
      for (const node of layer.children) {
        const id = node.dataset.id, n = graph.nodes[id], d = n && defOf(n, library);
        const size = d && (far ? nameSize(d.title, height(d, n) * (opens(id) ? 0.66 : 1)) + 'px' : Math.min(16, Math.max(13, 10.4 / view.k)).toFixed(1) + 'px');
        if (d && node.style.getPropertyValue('--name') !== size) node.style.setProperty('--name', size); // (the same size styles nothing again)
      }
      placeKnobLines();
    }
    drawMap();
    onDraw();
  }
  // Only nodes moved (a drag of the selection): those cards go to their place and the wires are drawn again.
  function drawMoved(ids, notes) {
    for (const node of layer.children) if (ids.has(node.dataset.id)) { const n = graph.nodes[node.dataset.id]; node.style.left = n.x + 'px'; node.style.top = n.y + 'px'; }
    if (notes) drawNotes();
    drawWires(view.k < FAR);
    applyLit(); applySignals(); // (the wires are new)
    drawMap();
    onDraw();
  }
  // Only the selection changed (a click on a node, or on nothing): the cards take or lose their mark, the wires and the
  // overview are drawn again. With a Layout in the graph a selected card can show more (the "to a mask" sign): then
  // everything. Drawing every card again for a click took 30 to 35 ms a click with 97 nodes at 4x.
  // What keeps memory changed (the page built another graph): only the small marks in the headers change, the cards stay.
  // (It came with every example a moment after the cards were drawn, and drew them all once more.)
  function drawMemory() {
    if (editing) { draw(); return; }
    for (const node of layer.children) {
      const id = node.dataset.id, n = id && graph.nodes[id], d = n && defOf(n, library), head = node.querySelector(':scope > header');
      if (!d || !head) continue;
      const want = !!(d.state || remembers(id)), mark = head.querySelector(':scope > i.mem');
      if (want === !!mark) continue;
      if (mark) { mark.remove(); continue; }
      const after = head.querySelector(':scope > .beyondcount, :scope > .flag.fold, :scope > .flag.display');
      head.insertBefore(el('i', { className: 'mem', title: memoryWhy(id, d) }), after);
    }
  }
  function drawSelection() {
    if (editing || Object.values(graph.nodes).some((q) => q.type === 'layout')) { draw(); return; }
    for (const node of layer.children) node.classList.toggle('sel', sel.has(node.dataset.id));
    if (Object.keys(graph.notes || {}).length) drawNotes();
    drawWires(view.k < FAR);
    applyLit(); applySignals();
    drawMap();
    onDraw();
    reportWire();
  }
  // What of a wire in the hand shows on the cards: the node that offers its sliders, and the port aimed at.
  const cardsOf = (w) => `${w.open}|${w.offers?.length}|${w.aim ? `${w.aim.id} ${w.aim.side} ${w.aim.name}` : ''}`;
  // Freeze a node, or make the mesh of a frozen one again (the studio makes the file: tools.freeze).
  const freezing = new Set();
  async function freeze(id) {
    const port = meshPort(graph, id, levelTypes()), level = graph;
    if (!port || freezing.has(id)) return;
    freezing.add(id); draw();
    try {
      // (what moves by itself there is frozen as it is at the start: kept on the node, so it can say so)
      const why = motionOf && mine(id).map((f) => motionOf.why[f]).find(Boolean);
      const got = { ...(await tools.freeze(level, id, port)), ...(why && !level.nodes[id].frozen ? { moves: why } : level.nodes[id].frozen?.moves ? { moves: level.nodes[id].frozen.moves } : null) };
      if (graph === level && graph.nodes[id] && edit.freezeNode(here, id, got)) changed(true);
      if (got.note) tools.tell?.(got.note);
    } catch (e) { tools.tell?.(`${def(id)?.title || id} could not be frozen: ${String(e?.message || e)}`); }
    freezing.delete(id); draw();
  }
  const size = (b) => (b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' kB');
  // The marks of a frozen node in its header: that it is, how large, and whether the nodes before it changed since.
  function frozenMarks(id) {
    const f = graph.nodes[id]?.frozen;
    if (freezing.has(id)) return [el('span', { className: 'cooking', textContent: 'freezing', title: 'Its mesh is made and kept' })];
    if (!f) return [];
    const stale = f.sig && frozenSig(graph, id) !== f.sig;
    return [el('i', { className: 'still frozen', textContent: `\u2744 ${f.tris.toLocaleString('en-US').replace(/,/g, '\u2009')} \u00b7 ${size(f.bytes)}`, title: `Frozen: its mesh of ${f.tris} triangles is kept with the project (${size(f.bytes)}), and the nodes before it are not worked out. Right-click: Refresh frozen mesh, or Unfreeze` }),
      ...(f.moves ? [el('i', { className: 'still froze', textContent: 'freezes motion', title: `It moved when it was frozen (${f.moves}), and stands still now, as it was at the start of the timeline. Unfreeze it to see it move, or freeze the node before the one that moves` })] : []),
      ...(stale ? [el('i', { className: 'still froze', textContent: 'changed', title: 'This node or a node before it changed since it was frozen, and that is not seen: right-click, Refresh frozen mesh', onclick: (e) => { e.stopPropagation(); freeze(id); } })] : [])];
  }
  // The marks of a cooked mesh node in its header.
  function cookMarks(id) {
    const c = mine(id).map((f) => cooked.get(f)).find(Boolean);
    if (!c) return [];
    // (a smart bake, smartbake.js: the still part of the chain up to this node is worked out once)
    if (c.auto && c.slots) return [el('i', { className: 'still' + (c.live ? ' thaw' : ''), textContent: c.live ? 'all places' : `${c.tris} of ${c.from}`, title: c.live
      ? 'The mesh chain up to here moves; the table of its real triangles is being made again, so for a moment it is worked out for every place'
      : `The mesh chain up to here moves without making or losing triangles, so it is worked out live for the ${c.tris} triangles that are really there, not for all ${c.from} places. The table is made again when a number changes which ones are there. "bake" on the Render Mesh (Advanced) switches it off` })];
    if (c.auto) return [el('i', { className: 'still baked' + (c.live ? ' thaw' : ''), textContent: '\u2744', title: c.live
      ? 'The mesh chain up to here stands still and is baked, but a number in it just changed: it is live now, and baked again a moment after the last change'
      : `Baked: the mesh chain up to here stands still, so it is worked out once and kept (${c.tris} triangles${c.from > c.tris ? `, of room for ${c.from}` : ''}). A change of a number before it is drawn at once and baked again a moment later. "bake" on the Render Mesh (Advanced) switches it off` })];
    const out = [];
    if (c.cooking) out.push(el('span', { className: 'cooking', textContent: 'cooking', title: 'It cooks in the background: what it made before stays drawn until the new one is there' }));
    else if (cookLens && c.ms >= 30) out.push(el('span', { className: 'load', style: '--heat:1', title: 'How long the last cook took, in the background (no part of a frame)', textContent: Math.round(c.ms) + ' ms cook' }));
    const froze = motionOf && (c.stillIds || []).map((s, k) => [s, c.still[k]]).filter(([s]) => motionOf.why[s]);
    if (froze?.length) out.push(el('i', { className: 'still froze', textContent: 'freezes motion', title: `It freezes a part that moves: ${froze.map(([s, name]) => `${name} (${motionOf.why[s]})`).join(', ')}. This node takes its mesh as a still copy, so what moves there by itself is not seen after it: put the node that moves after this one` }));
    else if (c.still?.length) out.push(el('i', { className: 'still', textContent: 'still', title: `It takes ${c.still.join(' and ')} as a still copy: made again when a number there changes, but what moves there by itself does not move here` }));
    if (c.from != null && !c.cooking) out.push(el('i', { className: 'still', textContent: `${c.tris} of ${c.from}`, title: `${c.tris} triangles kept of the room for ${c.from} that came in` }));
    if (c.left > 0) out.push(el('i', { className: 'still', textContent: '+' + c.left, title: `${c.left} triangles did not fit: give it more at "triangles" (Advanced)` }));
    return out;
  }
  function draw() {
    placeView(); drawnK = view.k;
    if (drag?.wire) drag.wire.cards = cardsOf(drag.wire); // (what the cards show now, also when a dwell drew them)
    drawNotes();
    const far = view.k < FAR;
    root.classList.toggle('far', far); // cards with a name; over a picture the dots show only then (studio.css)
    root.classList.toggle('wiring', !!drag?.wire);
    readFlat();
    idle = findIdle(); moving = findMoving();
    // The nodes of this level that the last error is about (or hold one that is).
    wrongHere = new Map();
    wrong.forEach((loc, index) => {
      const full = [...loc.path, loc.id];
      if (full.length <= path.length || !path.every((x, i) => full[i] === x)) return;
      const id = full[path.length];
      wrongHere.set(id, [...(wrongHere.get(id) || []), { message: loc.message, flat: loc.flat, soft: loc.soft, fix: loc.fix, index, inside: full.length > path.length + 1 }]);
    });
    types = typed ? levelTypes() : null;
    pictured = new Set(Object.keys(graph.nodes).filter((id) => waves(def(id)) || tiles.includes(tileOf(id))));
    if (loadFlat) {
      const share = {};
      for (const id of Object.keys(graph.nodes)) share[id] = mine(id).reduce((a, f) => a + (loadFlat[f] || 0), 0);
      // Measured, the colour says ms: red is HOT_MS or more, so a graph that is cheap stays cool everywhere. A guess only has
      // shares, so there the heaviest node is the red one.
      const most = Math.max(1e-9, ...Object.values(share));
      load = { share, card: loadCard, max: loadCard ? Math.max(most, HOT_MS / loadCard) : most };
    } else load = null;
    root.classList.toggle('locked', locked);
    const on = shown(), aimed = (id, side, name) => { const a = drag?.wire?.aim; return a && a.id === id && a.side === side && a.name === name ? ' aim' : ''; };
    for (const id of pictures.keys()) if (!graph.nodes[id]) pictures.delete(id);
    const beyondTotal = beyondCount();
    layer.replaceChildren(...Object.entries(graph.nodes).map(([id, n]) => {
      const d = defOf(n, library);
      if (!d) return el('div', { className: 'node unknown' + wrongClass(id), textContent: n.type, title: 'This studio does not know a node of this type', style: `left:${n.x}px;top:${n.y}px` });
      const net = opens(id), end = isEnd(n);
      const used = new Set(graph.wires.filter((w) => w.to[0] === id).map((w) => w.to[1]));
      const ports = el('div', { className: 'ports' });
      const inp = ins(d, n);
      inp.forEach((p, i) => {
        // An input that takes what comes has the colour of what is wired in.
        const t = !types ? '' : p.type !== 'any' && !(p.takes && takesIt(p.takes, types.into(id, p.name)?.type)) ? p.type : types.into(id, p.name)?.type || 'any';
        ports.append(el('div', { className: `port in t-${t}` + (p.label === 'event' ? ' ev' : '') + (p.param ? ' param' : '') + (p.plus ? ' plus' : '') + (p.offer ? ' offer' + (p.dim ? ' dim' : '') : '') + (used.has(p.name) ? ' wired' : '') + aimed(id, 'in', p.name), title: (p.help || p.name) + (types ? `\n${p.type === 'any' ? 'takes any type' : 'asks for ' + p.type}${p.takes ? ', or ' + [].concat(p.takes).join(' or ') : ''}${p.label ? ' (' + p.label + ')' : ''}` : ''), style: `top:${PAD + i * ROW}px` },
          el('i', { className: 'dot' }), el('span', { textContent: (p.param && d.params[p.param]?.label) || p.param || p.name }), ...fieldNote(id, d, p, used)));
      });
      const outp = outs(d, n);
      outp.forEach((name, i) => {
        if (name === PLUS) { ports.append(el('div', { className: 'port out plus t-any', title: 'Drag a wire from here to an input: it becomes a new input of the subnet.\nDrag it onto a slider: that parameter shows on the subnet.', style: `top:${PAD + i * ROW}px` }, el('span', { textContent: name }), el('i', { className: 'dot' }))); return; }
        const t = types?.out(id, name), knob = n.type === 'subin' && n.knobs?.some((k) => k.name === name);
        ports.append(el('div', { className: `port out t-${t?.type || ''}` + (t?.label === 'event' ? ' ev' : '') + (knob ? ' param' : '') + aimed(id, 'out', name) + (on === id && d.out.length > 1 && (whole.viewOut || d.out[0]) === name ? ' shown' : ''), style: `top:${PAD + i * ROW}px` }, el('span', { textContent: outName(n, name) }), el('i', { className: 'dot' })));
      });
      [...ports.children].forEach((p, i) => { p.dataset.node = id; p.dataset.port = i < inp.length ? inp[i].name : outp[i - inp.length]; });
      const flag = (kind, title) => { const f = el('button', { type: 'button', className: 'flag ' + kind, title }); f.dataset.flag = kind; f.dataset.id = id; return f; };
      const head = el('header', {},
        d.sink || end ? '' : flag('bypass', 'Bypass: pass the first input on unchanged (Q)'),
        el('span', { className: 'title', title: motionSay(id) }, ...(iconOf(n.type) ? [el('b', { className: 'ic', innerHTML: iconOf(n.type) })] : []), d.title),
        d.group === 'Volume' || d.title === 'Camera' || /\b3D$/.test(d.title) ? el('i', { className: 'world3d', textContent: '3D', title: 'Works in 3D space' }) : '',
        n.link ? el('i', { className: 'linked', innerHTML: LOCK, title: `Linked to "${n.link.title}" in My nodes: a change inside it goes to every copy, in every scene. Right-click: Detach` }) : '',
        net ? Object.assign(flag('dive', `Dive in: ${sizeOf(id)} nodes are inside (Enter or I, or a double click)`), { textContent: `${sizeOf(id)}${far ? ' nodes' : ''} ▸` }) : '',
        wrongHere.has(id) ? el('span', { className: 'bad', textContent: '!', title: wrongHere.get(id).map((w) => w.message).join('\n') }) : '',
        buildFlat && buildOf(id) >= buildLeast ? el('span', { className: 'build' + (buildOf(id) >= SLOW_BUILD ? ' slow' : ''), title: 'How long its kernels took to build the first time (the wait before the first picture; a kernel that holds several nodes is shared over them). On WebGL2 on Windows this is often the largest wait', textContent: buildText(buildOf(id)) + ' build' }) : '',
        load && load.share[id] >= 0.02 ? el('span', { className: 'load', title: load.card ? 'What it takes on the video card per picture' : 'A guess of its share of the work per frame', textContent: load.card ? (load.share[id] * load.card).toFixed(2) + ' ms' : Math.round(load.share[id] * 100) + '%' }) : '',
        ...frozenMarks(id),
        ...cookMarks(id),
        ...movedMarks(id),
        d.params.in?.blocks && !locked && (n.params?.in || (sel.has(id) && Object.values(graph.nodes).some((q) => q.type === 'layout'))) ? el('i', { className: 'inblock' + (n.params?.in ? '' : ' none'), textContent: n.params?.in ? 'in ' + n.params.in : 'to a mask', title: (n.params?.in ? 'It stands in the mask "' + n.params.in + '" of a Layout. ' : '') + 'Drag this onto a mask in the picture: in the middle it fills the mask, near a corner it becomes a detail there' }) : '',
        d.state || remembers(id) ? el('i', { className: 'mem', title: memoryWhy(id, d) }) : '',
        d.sink && beyondTotal ? Object.assign(el('button', { type: 'button', className: 'beyondcount', textContent: `\u25F7 ${beyondTotal}`, title: `${beyondTotal} node${beyondTotal > 1 ? 's go' : ' goes'} past realtime: render only. Click to show ${beyondTotal > 1 ? 'them' : 'it'}` }), { onpointerdown: (e) => { e.stopPropagation(); }, onclick: (e) => { e.stopPropagation(); frameBeyond(); } }) : '',
        showThumbs && drawable(d) ? flag('fold', n.fold ? 'Show the picture (T)' : 'Fold the picture away (T)') : '',
        flag('display', 'Display: show this node on the canvas (R)'));
      const inner = el('div', { className: 'body', style: `height:${body(d, n)}px;--pic:${body(d, n, true)}px` });
      if (tall(d, n)) inner.append(waves(d) ? onWave(picture(id), id, n, prefix + id, [W, body(d, n, true)]) : picture(id));
      inner.append(ports);
      const node = el('div', {
        className: `node g-${d.group.toLowerCase()}${sel.has(id) ? ' sel' : ''}${on === id ? ' shown' : ''}${whole.camera && whole.camera === full(id) ? ' through' : ''}${n.bypass && !d.sink ? ' bypassed' : ''}${net ? ' net' : ''}${end ? ' end' : ''}${holdsView(id) ? ' viewin' : ''}` +
          `${drag?.wire?.open === id ? ' offering' : ''}${idle.has(id) ? ' idle' : ''}${moving.has(id) && !idle.has(id) ? ' moving' : ''}${tall(d, n) ? ' pictured' : ''}${pictured.has(id) ? '' : ' blank'}${n.fold ? ' folded' : ''}${wrongClass(id)}${load && load.share[id] > 0 ? ' heated' : ''}`,
        style: `left:${n.x}px;top:${n.y}px;width:${W}px;height:${height(d, n)}px;--name:${far ? nameSize(d.title, height(d, n) * (net ? 0.66 : 1)) : Math.min(16, Math.max(13, 10.4 / view.k)).toFixed(1)}px` + (load && load.share[id] > 0 ? `;--heat:${(load.share[id] / load.max).toFixed(3)}` : ''),
      }, head, inner);
      if (holdsView(id)) head.title = 'The display flag is on a node inside.'; // (what the node does: the card, nodeCard)
      if (typeof n.why === 'string' && n.why && !far) node.append(el('p', { className: 'why' + (n.whyBy === 'person' ? ' asked' : ''), textContent: n.why, title: n.whyBy === 'person' ? 'Your sentence for this node: an agent reads it as what this node should do' : 'What this node does and why' })); // (text, never HTML)
      if (beyondNode(n)) {
        node.classList.add('beyond');
        const why = beyondWhy(n);
        // The clock is a pin as well (graph/live.js): "full" plays this node as asked while the rest plays at its bound.
        const pin = !!why && !locked;
        if (n.full) node.classList.add('full');
        node.append(el('i', {
          className: 'clock' + (n.full ? ' pinned' : ''), textContent: n.full ? '\u25F7 full' : '\u25F7',
          title: `Render only: past realtime${why ? ' (' + why + ')' : ', inside'}. On Render the studio plays it at the live bound while it plays, a render works it out in full; on Web it is held at the bound.` +
            (pin ? (n.full ? '\nPinned full: it plays as asked, also while the rest plays fast. Click to let it play fast again.' : '\nClick to pin it full: this node plays as asked, the rest stays fast.') : ''),
          ...(pin ? { onpointerdown: (e) => e.stopPropagation(), onclick: (e) => { e.stopPropagation(); if (edit.flagNodes(here, [id], 'full')) changed(true); } } : {}),
        }));
      }
      node.dataset.id = id;
      return node;
    }));
    drawWires(far);
    applyLit();
    applySignals();
    drawMap();
    root.classList.toggle('flowing', playing);
    onDraw();
    reportWire();
  }
  // The wires, their names and cables, and what goes along with a drag (the new wire, the cut).
  function drawWires(far) {
    plan = planWires(graph.wires, { ...drawn(), open: (w) => w === graph.wires[selWire] || w === drag?.grab });
    const cabled = new Set(plan.cables.flatMap((c) => c.wires)), flowing = new Set(), tags = [], byNode = {}; // (the names after all lines, so no line runs through one)
    const paths = frames().concat(graph.wires.map((w, i) => {
      if (!def(w.from[0]) || !def(w.to[0])) return '';
      const start = outAt(...w.from), end = inAt(...w.to), d = curve(start, end), named = plan.names.has(i), how = named ? ' named' : cabled.has(i) ? ' cabled' : '';
      // A wire is dead when its target is idle, or bypassed and this is not its first input.
      const t = graph.nodes[w.to[0]];
      const dead = idle.has(w.to[0]) || (t.bypass && !def(w.to[0]).sink && through(w.to[0]) !== w);
      const flows = !dead && !w.mute && moving.has(w.from[0]);
      if (flows) flowing.add(i);
      const info = types?.wire(w), kind = `t-${info?.from.type || ''}${dead ? ' idle' : ''}${w.mute ? ' muted' : ''}`;
      return (named ? '' : `<path class="hit${how}" data-wire="${i}" d="${d}"/>`) + `<path class="wire ${kind}${how}${selWire === i ? ' sel' : ''}${drag?.over === i ? ' drop' : ''}" data-w="${i}" d="${d}"/>` +
        (flows && !how ? `<path class="flow" data-w="${i}" d="${d}"/>` : '') + (named && (far && knobOf(w) ? (byNode[w.to[0]] ||= []).push(i) : tags.push(nameTag(w, i, end, kind, info?.converts, far))) ? '' : '') +
        // Converted on the way in: a mark in the colour of what it becomes.
        (info?.converts ? `<rect class="mark t-${info.to.type}" data-mark="${i}" x="${end[0] - 19}" y="${end[1] - 4.5}" width="9" height="9" rx="2" transform="rotate(45 ${end[0] - 14.5} ${end[1]})"><title>Converted from ${info.from.type} to ${info.to.type}: ${conversion(info.from.type, info.to.type)}. Click to make it a Convert node.</title></rect>` : '');
    }));
    // Wires between the same two nodes: one thick line with how many there are, that opens out at both ends.
    for (const c of plan.cables) {
      const of = c.wires.map((i) => graph.wires[i]), kinds = new Set(of.map((w) => types?.wire(w)?.from.type || '')), d = curve(c.a, c.b), kind = kinds.size === 1 ? 't-' + [...kinds][0] : 't-any';
      const dead = of.every((w) => idle.has(w.to[0])) ? ' idle' : '';
      paths.push(`<g class="cable" data-cable="${c.wires.join(',')}"><path class="hit" data-wire="${c.wires[0]}" d="${d}"/>` +
        of.map((w) => { const p = outAt(...w.from), q = inAt(...w.to), k = `wire t-${types?.wire(w)?.from.type || ''}${dead}`; return `<path class="${k}" d="M${p[0]} ${p[1]}L${c.a[0]} ${c.a[1]}M${c.b[0]} ${c.b[1]}L${q[0]} ${q[1]}"/>`; }).join('') +
        `<path class="wire trunk ${kind}${dead}" d="${d}"/>` + (c.wires.some((i) => flowing.has(i)) ? `<path class="flow" d="${d}"/>` : '') +
        `<circle class="count ${kind}" cx="${c.b[0]}" cy="${c.b[1]}" r="8"/><text class="count" x="${c.b[0]}" y="${c.b[1] + 3.5}">${c.wires.length}</text><title>${of.length} wires: ${of.map((w) => escapeXml(w.from[1])).join(', ')}. Click to open them</title></g>`);
    }
    paths.push(...tags);
    // From far away the sliders that come from outside are one line of names over the node they set, as large on the
    // screen as when you are near, so they can still be read (by port they would lie on top of each other).
    for (const [id, list] of Object.entries(byNode)) paths.push(knobLine(id, list));
    // On the wire that is selected: draw it as a name, or as a line again.
    if (selWire != null && !locked && !far && !drag && graph.wires[selWire] && def(graph.wires[selWire].from[0]) && def(graph.wires[selWire].to[0])) {
      const w = graph.wires[selWire], pts = along(outAt(...w.from), inAt(...w.to)), [x, y] = pts[pts.length >> 1], asName = isName(w);
      paths.push(`<g class="wireopt" data-look="1"><rect x="${x - 38}" y="${y - 11}" width="76" height="22" rx="11"/><text x="${x}" y="${y + 4}">${asName ? 'keep the line' : 'as a name'}</text><title>${asName ? 'Always draw this wire as a line (W)' : 'Draw this wire as a name at its input (W). It stays the same wire'}</title></g>`);
    }
    if (drag?.wire) {
      const { at, to, fromOut, aim: a } = drag.wire;
      paths.push(`<path class="wire new" d="${fromOut ? curve(at, to) : curve(to, at)}"/>`);
      if (a) paths.push(`<path class="wire aim" d="M${to[0]} ${to[1]}L${a.at[0]} ${a.at[1]}"/><circle class="aim" cx="${a.at[0]}" cy="${a.at[1]}" r="9"/>`);
    }
    if (drag?.cut) paths.push(`<polyline class="cut" points="${drag.cut.map((p) => p.join(',')).join(' ')}"/>`);
    flowFrom();
    wires.innerHTML = paths.join('');
    if (far) placeKnobLines();
  }

  // A wire as a name: where it comes from, beside its input. A click takes the wire, as a click on its line does.
  const escapeXml = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function nameTag(w, i, [x, y], kind, converts, far) {
    const from = def(w.from[0]), inner = graph.nodes[w.from[0]].type === 'subin', out = outName(graph.nodes[w.from[0]], w.from[1]);
    const whole = inner ? out : from.title + (from.out.length > 1 ? ' ' + out : ''), text = whole.length > 16 ? whole.slice(0, 15) + '…' : whole;
    const wide = far ? 14 : Math.round(text.length * 5.9 + 14), right = x - (converts ? 24 : 8);
    return `<g class="tag ${kind}" data-tag="${i}"><path class="stub" d="M${right} ${y}L${x} ${y}"/><rect class="hit" data-wire="${i}" x="${right - wide}" y="${y - (far ? 5 : 8)}" width="${wide}" height="${far ? 10 : 16}" rx="${far ? 5 : 8}"/>` +
      (far ? '' : `<text x="${right - wide / 2}" y="${y + 3.7}">${escapeXml(text)}</text>`) + `<title>${escapeXml(whole)}. The wire shows when you point at the node, or click here</title></g>`;
  }
  const knobOf = (w) => graph.nodes[w.from[0]]?.type === 'subin' && drawn().knob(w);
  function knobLine(id, list) {
    const all = [...new Set(list.map((i) => outName(graph.nodes[graph.wires[i].from[0]], graph.wires[i].from[1])))].join(', ');
    return `<g class="knobline" data-tags="${list.join(',')}"><text data-of="${id}" data-all="${escapeXml(all)}"></text>` +
      `<title>Sliders from outside: ${escapeXml(all)}. Zoom in to see where each goes</title></g>`;
  }
  // The line of names of a node: over it, or under it when another node lies right over it; as wide as the node at
  // most, and as large on the screen at every zoom.
  function placeKnobLines() {
    const box = (e) => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight], cards = [...layer.children].filter((e) => e.dataset.id).map((e) => [e.dataset.id, box(e)]);
    const size = 10.5 / view.k, gap = 4 / view.k;
    for (const t of wires.querySelectorAll('.knobline text')) {
      const card = cards.find(([id]) => id === t.dataset.of)?.[1]; if (!card) continue;
      const [x, y, w, h] = card, over = cards.some(([id, [a, b, c, d]]) => id !== t.dataset.of && a < x + w && a + c > x && b < y && b + d > y - size - gap);
      const most = Math.max(4, Math.floor(w / (size * 0.56)) - 2), all = t.dataset.all, text = all.length > most ? all.slice(0, most - 1) + '…' : all;
      t.textContent = '◂ ' + text; t.style.fontSize = size.toFixed(1) + 'px';
      t.setAttribute('x', x); t.setAttribute('y', over ? y + h + size + gap * 0.5 : y - gap);
    }
  }
  // Would this wire be a name when it was not the selected one?
  const isName = (w) => planWires(graph.wires, drawn()).names.has(graph.wires.indexOf(w));
  function flipLook() {
    const w = graph.wires[selWire];
    if (!w || locked) return;
    const next = isName(w) ? 'line' : 'name';
    delete w.draw;
    if ((next === 'name') !== isName(w)) w.draw = next; // (what it would be by itself needs no word)
    selWire = null; onSelect(null); changed(false);
  }

  // The wire that is selected is the one the studio inspects: say so when it
  // changes (a different wire, or none), not at every draw.
  let reported = '';
  // An output as something to look at (the "subject" of context.js).
  function outputAt(id, out) {
    const t = types?.out(id, out);
    return { from: [id, out], fromTitle: def(id).title, flat: flatOut(prefix, graph, id, out, library), type: t?.type || null, label: t?.label || null }; // flat: where the runtime has it
  }
  function reportWire() {
    const w = selWire != null && graph.wires[selWire], ok = w && def(w.from[0]) && def(w.to[0]);
    const key = ok ? `${w.from}|${w.to}` : '';
    if (key === reported) return;
    reported = key;
    if (!ok) { onWire(null); return; }
    const info = types?.wire(w);
    onWire({
      ...outputAt(...w.from), to: w.to, toTitle: def(w.to[0]).title,
      type: info?.from.type || null, label: info?.from.label || null,
      converts: info?.converts ? { to: info.to.type, how: conversion(info.from.type, info.to.type) } : null,
    });
  }

  // What moves along the wires: an animation of the stylesheet (.flow in studio.css), so the browser moves the dots and
  // nothing has to be styled again. (It was a number on the wires set every frame: every wire of the graph was styled
  // again in every frame, a tenth of the main thread with 50 nodes.) All dots start at the same phase of the clock, so a
  // redraw of the wires (while dragging a node) does not start the motion again.
  function flowFrom() { wires.style.setProperty('--flowfrom', (-(performance.now() % (16 / 0.045)) / 1000).toFixed(3) + 's'); } // a dash and its gap (16 px) at 45 px a second

  // ------------------------------------------------------ frames and notes
  function drawNotes() {
    if (editing) return; // the field that is written in stays where it is
    const lists = { frame: [], note: [] };
    for (const [id, n] of Object.entries(graph.notes || {})) {
      if (!lists[n.kind]) continue;
      const on = picked.has(id), frame = n.kind === 'frame';
      const box = el('div', { className: `n${n.kind} nc-${n.colour}${on ? ' sel' : ''}${n.text ? '' : ' empty'}`, style: `left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px` },
        el('div', { className: 'ntext', textContent: n.text || (frame ? 'Frame' : 'Note'), title: locked ? '' : frame ? 'Drag to move the frame with what is in it. Double-click to change the title.' : 'Double-click to write' }));
      box.dataset.note = id;
      if (on && !locked) {
        for (const c of ['nw', 'ne', 'sw', 'se']) { const grip = el('i', { className: 'ncorner ' + c, title: 'Drag to resize' }); grip.dataset.corner = c; box.append(grip); }
        if (picked.size === 1 && !sel.size) box.append(el('div', { className: 'nswatch' }, ...edit.NOTE_COLOURS.map((c) => { const b = el('i', { className: `nc-${c}${c === n.colour ? ' on' : ''}`, title: c }); b.dataset.colour = c; return b; })));
      }
      lists[n.kind].push(box);
    }
    // A big frame lies under a small one.
    back.replaceChildren(...lists.frame.sort((a, b) => parseFloat(b.style.width) * parseFloat(b.style.height) - parseFloat(a.style.width) * parseFloat(a.style.height)));
    paper.replaceChildren(...lists.note);
  }
  // Everything that goes along with the selection: the nodes, the frames and notes, and what lies in those frames.
  function held() {
    const nodes = new Set(sel), notes = new Set(picked);
    for (const id of picked) { const r = edit.inFrame(here, id, tallOf); r.nodes.forEach((x) => nodes.add(x)); r.notes.forEach((x) => notes.add(x)); }
    return { nodes: [...nodes], notes: [...notes] };
  }
  // The overview: every node and frame of this level as a block, and a line around what you see of it now.
  const MAP_W = 240, MAP_H = 160;
  function drawMap() {
    map.style.display = mapped ? '' : 'none';
    if (!mapped) return;
    const seen = [-view.x / view.k, -view.y / view.k, (root.clientWidth - view.x) / view.k, (root.clientHeight - view.y) / view.k], all = bounds();
    if (!drag?.map || !mapArea) { // while you drag in it the map itself stands still
      const b = all ? [Math.min(all[0], seen[0]), Math.min(all[1], seen[1]), Math.max(all[2], seen[2]), Math.max(all[3], seen[3])] : seen;
      const k = Math.min((MAP_W - 12) / Math.max(1, b[2] - b[0]), (MAP_H - 12) / Math.max(1, b[3] - b[1]));
      mapArea = { k, x: MAP_W / 2 - k * (b[0] + b[2]) / 2, y: MAP_H / 2 - k * (b[1] + b[3]) / 2 };
    }
    const { x, y, k } = mapArea, on = shown();
    const box = (cls, l, t, w, h) => `<rect class="${cls}" x="${(x + l * k).toFixed(1)}" y="${(y + t * k).toFixed(1)}" width="${Math.max(2, w * k).toFixed(1)}" height="${Math.max(2, h * k).toFixed(1)}" rx="1"/>`;
    const notes = Object.entries(graph.notes || {}).filter(([, n]) => edit.NOTE_COLOURS.includes(n.colour)).sort(([, a], [, b]) => (a.kind === 'note') - (b.kind === 'note') || b.w * b.h - a.w * a.h);
    map.setAttribute('viewBox', `0 0 ${MAP_W} ${MAP_H}`);
    map.innerHTML = notes.map(([id, n]) => box(`m${n.kind === 'frame' ? 'frame' : 'note'} nc-${n.colour}${picked.has(id) ? ' sel' : ''}`, n.x, n.y, n.w, n.h)).join('') +
      Object.entries(graph.nodes).map(([id, n]) => box('mnode' + (on === id ? ' shown' : '') + (sel.has(id) ? ' sel' : '') + wrongClass(id), n.x, n.y, W, tallOf(id))).join('') +
      box('mview', seen[0], seen[1], seen[2] - seen[0], seen[3] - seen[1]);
  }
  // Bring the place under the cursor in the map to the middle of the view.
  function goMap(e) {
    const r = map.getBoundingClientRect(), gx = ((e.clientX - r.left) / r.width * MAP_W - mapArea.x) / mapArea.k, gy = ((e.clientY - r.top) / r.height * MAP_H - mapArea.y) / mapArea.k;
    view.x = root.clientWidth / 2 - gx * view.k; view.y = root.clientHeight / 2 - gy * view.k;
    draw();
  }
  const grab = () => { if (locked) return { move: [], marks: [] }; const { nodes, notes } = held(); return { move: nodes.map((s) => [s, graph.nodes[s].x, graph.nodes[s].y]), marks: notes.map((s) => [s, graph.notes[s].x, graph.notes[s].y]) }; };
  // A new frame goes around what is selected; without a selection, and for a note, it comes at that place.
  function addNote(kind, [x, y]) {
    const id = kind === 'frame' && (sel.size || picked.size) ? edit.frameAround(here, [...sel], { notes: [...picked], tall: tallOf }) : edit.addNote(here, kind, { x, y });
    if (!id) return;
    sel.clear(); picked.add(id); selWire = null; onSelect(null);
    changed(false);
    writeNote(id);
  }
  // From a button: in the middle of what you see, or below that where nothing lies yet.
  function addNoteHere(kind) {
    const r = root.getBoundingClientRect(), [w, h] = kind === 'frame' ? [420, 260] : [200, 110];
    let [x, y] = toWorld(r.left + r.width / 2, r.top + r.height / 2).map((v, i) => Math.round(v - [w, h][i] / 2));
    const taken = [...Object.keys(graph.nodes).map((id) => edit.boxOf(here, [id], [], tallOf)), ...Object.keys(graph.notes || {}).map((id) => edit.boxOf(here, [], [id]))];
    for (let hit; (hit = taken.find((b) => b[0] < x + w + 10 && b[2] > x - 10 && b[1] < y + h + 10 && b[3] > y - 10)); ) y = Math.round(hit[3] + 20);
    if (!(kind === 'frame' && (sel.size || picked.size)) && view.y + (y + h) * view.k > r.height) view.y = r.height / 2 - (y + h / 2) * view.k; // it came below what you see: go there
    addNote(kind, [x, y]);
  }
  function writeNote(id) {
    const n = graph.notes?.[id], host = [...back.children, ...paper.children].find((x) => x.dataset.note === id);
    if (!n || !host || locked || editing) return;
    const line = n.kind === 'frame', at = here;
    const box = el(line ? 'input' : 'textarea', { className: 'nedit', value: n.text, spellcheck: false, placeholder: line ? 'Title of the frame' : 'Write a note' });
    const done = () => {
      if (editing !== box) return;
      const more = line ? 0 : box.scrollHeight + 2; // the paper grows with the text
      editing = null;
      if (box.value !== n.text) { edit.setNote(at, id, { text: box.value, h: Math.max(n.h, more) }); changed(false); } else draw();
    };
    box.onblur = done;
    box.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (line || e.ctrlKey || e.metaKey))) { e.preventDefault(); done(); root.focus({ preventScroll: true }); } };
    editing = box;
    host.querySelector('.ntext').replaceChildren(box);
    box.focus({ preventScroll: true }); box.select();
  }

  // ---------------------------------------------------------------- change
  const addable = (type) => edit.addable(here, type);
  // How far a wire of type a is from what an input of type b wants: 0 is the same, undefined does not fit.
  function cost(a, b) {
    if (!a?.type || !b?.type) return 5;
    if (!fits(a.type, b.type, b.takes)) return undefined;
    if (takesIt(b.takes, a.type)) return 4;
    return (b.type === 'any' ? 4 : converts(a.type, b.type) ? 30 : a.type !== b.type ? 6 : 0) + (a.label && b.label && a.label !== b.label ? 12 : 0);
  }
  // Every node that the node reads (up), or that reads it: a wire to one of those would make a loop.
  // (not through a number the runtime gives, such as the age of a scene: that may go back into the scene)
  const given = ([id, out]) => !!graph.nodes[id] && !!def(id)?.given?.includes(out);
  function reach(id, up) {
    const got = new Set([id]), todo = [id];
    while (todo.length) { const at = todo.pop(); for (const w of graph.wires) { if (given(w.from)) continue; const n = up ? (w.to[0] === at ? w.from[0] : null) : (w.from[0] === at ? w.to[0] : null); if (n && !got.has(n)) { got.add(n); todo.push(n); } } }
    return got;
  }
  // The magnet: the port a wire in the hand would click into when it is let go here, or null.
  // The nearest port counts, and of ports that are about as near the one that makes most sense: the
  // same type, still free, and no loop. The port right under the cursor always wins.
  const MAGNET = 130; // pixels on the screen
  function aim(d, cx, cy) {
    const w = d.wire, [x, y] = toWorld(cx, cy), me = w.port[0], side = w.fromOut ? 'in' : 'out';
    const loop = w.fromOut && given(w.port) ? new Set() : reach(me, w.fromOut), mine = w.port[1] === PLUS || !types ? null : w.fromOut ? types.out(...w.port) : types.wants(...w.port);
    const wired = new Set(graph.wires.map((v) => v.to.join(' '))), space = w.fromOut && fromSpace(w.port);
    let best = null, least = Infinity;
    for (const [id, n] of Object.entries(graph.nodes)) {
      const nd = def(id);
      if (!nd || id === me || (w.open && w.open !== id)) continue; // (an open node lies over what is under it)
      const over = x > n.x && x < n.x + W && y > n.y && y < n.y + hOf(id);
      const list = w.fromOut ? ins(nd, n).map((p) => [p.name, p.param, p.offer]) : outs(nd, n).map((name) => [name]);
      list.forEach(([name, param, offer], i) => {
        if (name === PLUS && w.port[1] === PLUS) return;
        const at = w.fromOut ? inAt(id, name) : outAt(id, name), dx = (at[0] - x) * view.k, dy = (at[1] - y) * view.k;
        const on = Math.hypot(dx, dy) < 12 || (over && Math.abs(at[1] - y) < ROW / 2 && (w.fromOut ? x < n.x + W / 2 : x > n.x + W / 2));
        // What is only offered counts on its own line, so letting go anywhere else on the node does what it always did. The
        // "state" of a Blend Space has one place to go, wherever on the node you are.
        if (offer) {
          if (!space && !(Math.abs(at[1] - y) < ROW / 2 && x > n.x - 40 / view.k && x < n.x + W)) return;
          const score = Math.hypot(dx, dy) - 500; if (score < least) { least = score; best = { id, name, at, side }; }
          return;
        }
        if (space && !on && param !== 'state' && param !== 'pick') return;
        const far = over ? Math.min(Math.hypot(dx, dy), Math.abs(dy) * 0.5) : Math.hypot(dx, dy);
        const was = d.was && d.was[0] === id && d.was[1] === name; // a wire that is pulled off must be able to leave
        if (!on && (far > Math.min(MAGNET, 200 * view.k) * (was ? 0.25 : d.unplugged ? 0.6 : 1) || loop.has(id))) return;
        const theirs = name === PLUS || !types ? null : w.fromOut ? types.wants(id, name) : types.out(id, name);
        const c = mine && theirs ? (w.fromOut ? cost(mine, theirs) : cost(theirs, mine)) : 5;
        if (c === undefined) return;
        const score = far + c + (name === PLUS ? 40 : 0) + (w.fromOut ? (wired.has(id + ' ' + name) ? 45 : 0) + (param && mine?.type !== 'value' ? 20 : 0) : Math.min(i, 3) * 6) - (on ? 1000 : 0);
        if (score < least) { least = score; best = { id, name, at, side }; }
      });
    }
    return best;
  }
  const connect = (from, to) => edit.connect(here, from, to);
  // A wire made by hand: into a slider whose range is not 0 to 1, a mask starts with the range of that slider (startRange).
  const wireByHand = (from, to) => { const done = connect(from, to); if (done) edit.startRange(here, here.g.wires.findLast((w) => w.to[0] === to[0] && w.to[1] === to[1])); return done; };
  // The small button beside a slider: show the parameter as a port, or take
  // the port (and its wire) away again.
  function togglePort(id, k) { const r = edit.togglePort(here, id, k); if (r) changed(r.wires); }
  function link(from, to) { const r = edit.linkParams(here, from, to); if (r) changed(true); return r; }
  function openDrive(id, k) {
    const made = edit.openDrive(here, id, k);
    if (made) { pickOnly(made); changed(true); }
    return made;
  }
  // The channels of a Conductor, and a slider that becomes one (edit.js).
  const conductor = {
    add: (id, more) => { const name = edit.addChannel(here, id, more); if (name) changed(true); return name; },
    set: (id, name, patch) => { if (edit.setChannel(here, id, name, patch)) changed(true); },
    move: (id, name, step) => { if (edit.moveChannel(here, id, name, step)) changed(true); },
    can: (id, k) => edit.canConduct(here, id, k),
    send(id, k, to = null) { const got = edit.sendToConductor(here, id, k, to); if (got) changed(true); return got; },
    open(id) { const ids = edit.openConductor(here, id); if (ids) { sel.clear(); for (const x of ids) sel.add(x); onSelect(ids.length === 1 ? ids[0] : null); changed(true); } return ids; },
  };
  function pullKeys(id, k) {
    const made = edit.pullKeys(here, id, k);
    if (made) { pickOnly(made); changed(true); }
  }
  // The numbers the nodes of this level give, for a Drive that listens to one: [node, output, text].
  function numbers(not) {
    const t = levelTypes();
    return Object.keys(graph.nodes).filter((id) => id !== not && def(id)).flatMap((id) => def(id).out.filter((o) => t.out(id, o).type === 'value').map((o) => [id, o, `${def(id).title}${def(id).out.length > 1 ? ' · ' + o : ''} (${id})`]));
  }
  // + - * / on a selected node: a Math node with that operation right behind its output, wired in
  // (as in cables.gl), and the cursor in the value of b, to type the number.
  const QUICK = { '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide' };
  function quickMath(op) {
    const from = [...sel][0], n = graph.nodes[from];
    if (sel.size !== 1 || !n || locked || !addable('math') || !def(from)?.out.length) return false;
    const x = n.x + W + 60;
    let y = n.y;
    while (Object.values(graph.nodes).some((o) => Math.abs(o.x - x) < W && Math.abs(o.y - y) < 70)) y += 80; // not on top of another node
    const id = edit.addNode(here, 'math', x, y);
    edit.setParam(here, id, 'op', op);
    if (!connect([from, def(from).out[0]], [id, 'a'])) { edit.removeNodes(here, [id]); return false; } // points and cameras are no numbers
    pickOnly(id);
    changed(true);
    // the panel is drawn by the studio: wait for its field, then put the cursor in it
    for (const wait of [30, 120, 300]) setTimeout(() => { const f = document.querySelector('[data-k="value"] input[type=number]'); if (f && document.activeElement !== f && !f.disabled) { f.focus(); f.select(); } }, wait);
    return true;
  }
  // The conversion on a wire becomes a node of its own, set to what the wire did.
  function insertConvert(i) {
    const w = graph.wires[i];
    if (!w || !types) return;
    const a = outAt(...w.from), b = inAt(...w.to);
    const id = edit.insertConvert(here, w, (a[0] + b[0]) / 2 - W / 2, (a[1] + b[1]) / 2 - HEAD - PAD - ROW / 2, types);
    if (id) { pickOnly(id); changed(true); }
  }
  function remove() {
    if (locked) return;
    const any = selWire != null || sel.size, noted = edit.removeNotes(here, [...picked]);
    if (selWire != null) edit.unwire(here, [graph.wires[selWire]]);
    edit.removeNodes(here, [...sel]);
    selWire = null; sel.clear(); onSelect(null);
    if (any || noted) changed(!!any);
  }
  function copy() { const { nodes, notes } = held(); if (nodes.length || notes.length) clipboard = JSON.stringify(edit.copyNodes(here, nodes, notes)); }
  function paste() {
    if (!clipboard || locked) return;
    const what = JSON.parse(clipboard), made = edit.pasteNodes(here, what), notes = edit.pasteNotes(here, what);
    sel.clear(); made.forEach((id) => sel.add(id)); notes.forEach((id) => picked.add(id)); selWire = null;
    onSelect(sel.size === 1 ? [...sel][0] : null);
    changed(made.length > 0);
  }
  function refuse(e, from, to) {
    let a, b;
    try { const t = levelTypes(); a = t.out(...from).type; b = t.wants(...to); } catch { return; }
    if (!a || !b?.type || a === b.type) return;
    const text = a === 'volume' ? 'A volume has no picture of its own. Put a Volume Render (clouds, smoke) or a Volume Surface (solids) behind it: their picture can go on to a Shade or the Output.'
      : `"${to[1]}" asks for ${b.type}, and this output gives ${a}.` + (NUMBER.includes(a) ? ' ' + ONTO : '');
    say(e, text);
  }
  // A number drives a slider: it goes onto a row in the parameters, not into a picture (a new user drags it onto the node).
  const NUMBER = ['value', 'vector'], ONTO = 'A number drives a slider: drop the wire on a row in the panel of the node, or on the small circle at the left of that row.';
  // A short note beside the pointer, for five seconds.
  function say(e, text) {
    const r = root.getBoundingClientRect();
    refusal.textContent = text; refusal.hidden = false;
    refusal.style.left = Math.max(4, Math.min(e.clientX - r.left + 14, r.width - 224)) + 'px';
    refusal.style.top = Math.max(4, Math.min(e.clientY - r.top + 14, r.height - refusal.offsetHeight - 6)) + 'px';
    clearTimeout(refusalTimer); refusalTimer = setTimeout(() => { refusal.hidden = true; }, 5000);
  }
  function setCamera(id, pick) { edit.setCamera(here, id); if (pick && id && isCam(graph.nodes[id]?.type)) pickOnly(id); changed(true); }
  // Inside a Model its own rule holds: the whole model stays in the picture, whatever is selected or added. Only the strip
  // at the bottom shows it up to a step (how.step: modelstrip.js), and a click on "Model" or Escape shows all of it again.
  const inModel = () => owner?.kind === 'model' && !locked;
  function setView(id, how = {}) {
    if (id && inModel() && !how.step && !isCam(graph.nodes[id]?.type)) return;
    const cam = id && isCam(graph.nodes[id]?.type) && whole.view !== full(id);
    if (!edit.setView(here, id)) return;
    if (cam) pickOnly(id); // a camera you look through is selected: its numbers are the ones you see move
    changed(true);
  }
  // Display one output of a node that has several (a click on its name).
  function setViewOut(id, name) { edit.setView(here, id, name); changed(true); }
  function swap(id) { if (edit.swapInputs(here, id)) { selWire = null; changed(true); } }
  function toggleBypass(ids) { if (edit.flagNodes(here, ids, 'bypass')) changed(true); }
  // The sentence of a node, written by the person here (edit.js setWhy): a wish an agent reads.
  function setWhy(id, text) { if (edit.setWhy(here, id, text, 'person')) changed(false); }
  function toggleFold(ids) { if (edit.flagNodes(here, ids, 'fold')) changed(false); }
  // A node that hangs on nothing can be dropped on a wire: this is the wire
  // under the cursor, if the node being dragged could go in between.
  function wireUnder(id, at) {
    const d = def(id);
    if (locked || !d?.in.length || !d.out.length || graph.wires.some((w) => w.from[0] === id || w.to[0] === id)) return null;
    let best = null, near = 14 / view.k;
    graph.wires.forEach((w, i) => {
      if (!def(w.from[0]) || !def(w.to[0]) || plan.names.has(i)) return;
      for (const q of along(outAt(...w.from), inAt(...w.to))) { const far = Math.hypot(q[0] - at[0], q[1] - at[1]); if (far < near) { near = far; best = i; } }
    });
    return best;
  }
  // Past realtime (runtime/src/graph/live.js): a node whose parameters go past their "live" bound, or a subnet with one inside.
  const beyondNode = (n, depth = 0) => {
    const d = defOf(n, library);
    if (!d || depth > 8) return false;
    if (beyondOf(n, d).length) return true;
    const g = insideOf(n, library);
    return !!g && Object.values(g.nodes || {}).some((q) => beyondNode(q, depth + 1));
  };
  const beyondWhy = (n) => { const d = defOf(n, library); return beyondOf(n, d).map(([k, v, to]) => `${d.params[k].label || k} ${v} (live shows ${to})`).join(', '); };
  // How many nodes of the whole graph are past it, at every level.
  const beyondCount = (g = whole, depth = 0) => Object.values(g?.nodes || {}).reduce((a, n) => { const d = defOf(n, library), inner = depth < 8 && insideOf(n, library); return a + (d && beyondOf(n, d).length ? 1 : 0) + (inner ? beyondCount(inner, depth + 1) : 0); }, 0);
  // Put the nodes past it in view, and select them.
  function frameBeyond() {
    const ids = Object.keys(graph.nodes).filter((id) => beyondNode(graph.nodes[id]));
    if (!ids.length) return;
    sel.clear(); for (const id of ids) sel.add(id); selWire = null; onSelect(ids.length === 1 ? ids[0] : null);
    fit(edit.boxOf(here, ids, [], hOf));
  }
  function fit(box = null) {
    const all = box || bounds();
    if (!all) { view.x = 40; view.y = 30; view.k = 1; draw(); return; }
    const [x0, y0, x1, y1] = all;
    const w = root.clientWidth || 800, h = root.clientHeight || 300;
    // (below the path on the edge of the graph, where there is one: inside a network, or with networks to go into)
    const strip = path.length || Object.keys(graph.nodes).some(opens) ? (parseFloat(getComputedStyle(root).getPropertyValue('--path')) || 0) + 50 : 0;
    const top = Math.max(67, Math.min(strip, h * 0.3)), high = h - top - 43;
    view.k = Math.max(0.2, Math.min(1, (w - 80) / (x1 - x0), high / (y1 - y0)));
    view.x = (w - (x1 - x0) * view.k) / 2 - x0 * view.k;
    view.y = top + (high - (y1 - y0) * view.k) / 2 - y0 * view.k;
    draw();
  }
  // Tidy: every node one column to the right of the furthest node it reads
  // from, and in its column as close as it gets to the height of its inputs.
  function tidy() {
    // A frame goes around the nodes it had, the small ones first; the notes in it move with it.
    const size = (id) => graph.notes[id].w * graph.notes[id].h;
    const around = Object.keys(graph.notes || {}).filter((id) => graph.notes[id].kind === 'frame').sort((a, b) => size(a) - size(b)).map((id) => [id, edit.inFrame(here, id, tallOf)]).filter(([, r]) => r.nodes.length);
    arrangeColumns(graph, { def, height: (id) => hOf(id) + (typeof graph.nodes[id].why === 'string' && graph.nodes[id].why ? 34 : 0) }); // (the sentence under a node: tidy.js)
    const went = new Set();
    for (const [id, { nodes, notes }] of around) {
      const f = graph.notes[id], x = f.x, y = f.y, put = () => edit.fitFrame(here, id, nodes, notes.filter((k) => went.has(k)), tallOf);
      put();
      for (const k of notes) if (graph.notes[k].kind === 'note' && !went.has(k)) { edit.moveNote(here, k, f.x - x, f.y - y); went.add(k); }
      put(); went.add(id);
    }
    fit();
    onChange({ rebuild: false });
  }

  // ------------------------------------------------------------ in and out
  // The level that is shown. locked: a node on the way here belongs to the
  // library, so this is to look at, not to change.
  function setLevel(p) {
    const at = edit.levelOf(whole, p, library);
    if (!at) return false;
    here = at; ({ path, prefix, owner, locked } = at); graph = at.g;
    return true;
  }
  // Where a node of the flat graph is in the graph as it is edited: the path of
  // subnets and the id. A node that only exists in the flat graph (the
  // knob of a subnet) comes back as the subnet itself.
  // Red for a mistake, orange for what builds but is most likely not meant (advice.js).
  const wrongClass = (id) => (!wrongHere.has(id) ? '' : wrongHere.get(id).every((w) => w.soft) ? ' soft' : ' wrong');
  function locate(flat) {
    if (typeof flat !== 'string') return null; // (a problem of the whole graph names no node)
    const p = [];
    for (;;) {
      const at = levelAt(whole, p, library);
      if (!at) return null;
      const ids = Object.keys(at.g.nodes || {});
      const same = ids.find((id) => flat === at.prefix + id);
      if (same) return { path: p, id: same };
      const into = ids.find((id) => flat.startsWith(at.prefix + id + SEP) && insideOf(at.g.nodes[id], library));
      if (!into) return p.length ? { path: p.slice(0, -1), id: p[p.length - 1] } : null;
      p.push(into);
    }
  }
  const crumbs = () => { let g = whole; return path.map((id) => { const n = g.nodes[id], t = defOf(n, library)?.title || id; g = insideOf(n, library); return t; }); };
  const bounds = () => edit.boxOf(here, Object.keys(graph.nodes).filter(def), Object.keys(graph.notes || {}), hOf);
  const at = (v) => `translate(${v.x}px, ${v.y}px) scale(${v.k})`;
  const grow = (from) => { if (!calm()) world.animate([{ transform: at(from), opacity: 0.25 }, { transform: at(view), opacity: 1 }], { duration: 230, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }); };
  // Dive into a node that holds a graph: it grows until it fills the work area.
  function enter(id) {
    if (!opens(id)) return;
    const n = graph.nodes[id], r = { x: view.x + n.x * view.k, y: view.y + n.y * view.k, w: W * view.k, h: hOf(id) * view.k };
    views.push({ ...view });
    setLevel([...path, id]);
    sel.clear(); selWire = null; pictures.clear();
    fit();
    const b = bounds();
    if (b) { const k = Math.min(r.w / (b[2] - b[0]), r.h / (b[3] - b[1])); grow({ x: r.x - b[0] * k, y: r.y - b[1] * k, k }); }
    onSelect(null); onPath(crumbs());
    root.focus({ preventScroll: true });
  }
  // Straight to another level, with the way back out as if you dived in step by step.
  function goTo(p) {
    let same = 0;
    while (same < path.length && same < p.length && path[same] === p[same]) same++;
    if (same < path.length) { const back = views[same]; setLevel(path.slice(0, same)); views.length = same; if (back) Object.assign(view, back); }
    while (path.length < p.length) { views.push({ ...view }); if (!setLevel(p.slice(0, path.length + 1))) { views.pop(); break; } fit(); }
    sel.clear(); selWire = null; pictures.clear();
    draw(); onSelect(null); onPath(crumbs());
  }
  // Back out, to the level that many steps up: the graph shrinks back into
  // the node you came from, and that one stays selected.
  function leave(depth = path.length - 1) {
    if (depth < 0 || depth >= path.length) return;
    const child = path[depth], back = views[depth];
    setLevel(path.slice(0, depth));
    views.length = depth;
    if (back) Object.assign(view, back);
    sel.clear(); selWire = null; pictures.clear();
    if (graph.nodes[child]) sel.add(child);
    draw();
    const n = graph.nodes[child];
    if (n && def(child)) {
      const r = { x: view.x + n.x * view.k, y: view.y + n.y * view.k, w: W * view.k, h: hOf(child) * view.k };
      const z = Math.min((root.clientWidth || 800) / r.w, (root.clientHeight || 400) / r.h);
      grow({ x: (view.x - r.x) * z, y: (view.y - r.y) * z, k: view.k * z });
    }
    onSelect(sel.size === 1 ? child : null); onPath(crumbs());
    root.focus({ preventScroll: true });
  }

  // "Make editable": what is looked at becomes a subnet of your own.
  function makeEditable() {
    if (!edit.makeEditable(here)) return;
    setLevel(path);
    onPath(crumbs());
    changed(true);
  }
  // Fold what is selected into a subnet.
  function collapse() {
    const { nodes, notes } = held(), sub = edit.collapse(here, nodes, tallOf, notes);
    if (sub) { pickOnly(sub); changed(true); }
  }
  // The ports and knobs of the two end nodes of this level (the parameters panel of an Input or Output node lists them).
  function endPort(id, name, patch) { if (edit.endPort(here, id, name, patch)) changed(true); }
  // Show a parameter of a node on the subnet this level is the inside of, or take it in again.
  function promote(id, k) { const r = edit.promote(here, id, k); if (r) changed(r.wires); }
  const promoted = (id, k) => edit.promoted(here, id, k);
  // The panel of the subnet this level is the inside of: the order, the sections, the help and the presets. No kernel changes.
  const panel = {
    list: () => edit.panelOf(here),
    set: (name, patch) => { if (edit.setShown(here, name, patch)) changed(false); },
    move: (name, step) => { if (edit.moveShown(here, name, step)) changed(false); },
    drop: (name) => { const r = (owner || ends(here.g).inn)?.refs?.find((x) => x.name === name); if (r) promote(r.node, r.param); },
    preset: (name, to) => { if (edit.setPreset(here, name, to)) changed(false); else draw(); },
    // At the top of a comp: the looks of the panel a page shows (published.js).
    save: (name, now) => { const made = edit.savePanelPreset(here, name, now); if (made) changed(false); return made; },
    use: (name) => { if (edit.usePanelPreset(here, name)) changed(false); },
  };
  // Keep how a subnet of your own stands now as a preset of it.
  function savePreset(id, name, now) { const made = edit.savePreset(here, id, name, now); if (made) changed(false); return made; }

  // Cut: every wire the stroke crosses goes.
  function cross(a, b, c, d) {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  }
  const along = (a, b) => wirePoints(a, b, corner);
  function cut(stroke) {
    if (locked) { draw(); return; }
    const hit = graph.wires.filter((w, n) => {
      if (!def(w.from[0]) || !def(w.to[0]) || plan.names.has(n)) return false; // (a wire that is a name has no line to cross)
      const pts = along(outAt(...w.from), inAt(...w.to));
      for (let i = 1; i < pts.length; i++) for (let j = 1; j < stroke.length; j++) if (cross(pts[i - 1], pts[i], stroke[j - 1], stroke[j])) return true;
      return false;
    });
    if (!edit.unwire(here, hit)) { draw(); return; }
    selWire = null;
    changed(true);
  }

  // -------------------------------------------------------------- add menu
  // What logically comes after the selected node: { ids, from: the output it is wired to, kind, title }, or null.
  function follows() {
    const id = sel.size === 1 ? [...sel][0] : null;
    if (!id || locked || !def(id)?.out.length || isEnd(graph.nodes[id])) return null;
    const from = [id, shown() === id && whole.viewOut ? whole.viewOut : def(id).out[0]], kind = types?.out(...from)?.type || null;
    const ids = after(graph.nodes[id].type, kind, from[1]).filter((t) => { const d = library[t]; return d && addable(t) && !(d.sink && sinkId()) && inputFor(d, kind); }).slice(0, 6);
    return { ids, from, kind, title: def(id).title };
  }
  // The search palette. Opens at a place in the graph (Tab, double click in
  // the empty, right click). `pending` is a wire that was dropped on nothing:
  // the palette then shows only what that wire can go into (or come out of),
  // and the new node is wired to it. With nothing typed it shows the nodes
  // used last and the favourites, and the shelves as filters.
  const TAKEN = 'bbops-live-studio:suggested', RECENT = 'bbops-live-studio:recent', FAVS = 'bbops-live-studio:favs';
  // (RECENT holds names of node types; until 30 Dec 2026 the studio kept the addresses of pages under the same key, so
  // what is no name of a node type is left out.)
  const stored = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? (k === RECENT ? v.filter((t) => typeof t === 'string' && !/[/.:]/.test(t)) : v) : []; } catch { return []; } };
  const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: not kept */ } };
  // Does a node take a wire of this type in, or give a wire into an input of this type?
  // "My nodes" (mynodes.js) are listed in the palette as a shelf.
  const MY = 'my:';
  const LOCK = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const mineEntries = () => savedNodes().map((e) => [MY + e.title, { ...defOf({ type: 'subnet', ...(e.kind ? { kind: e.kind } : null), ...(e.space ? { space: e.space } : null), graph: e.graph, refs: e.refs, params: e.params }, library),
    title: e.title, group: 'My nodes', help: e.help || (e.kind === 'model' ? 'A Model you saved: its knobs and presets. Add it and it is a copy of its own.' : 'A subnet you saved. Add it and it is a copy of its own.'), also: [], saved: e }]);
  // A frame and a note are in the palette too, on a shelf of their own.
  const NOTE = 'note:';
  const noteEntries = () => [
    [NOTE + 'frame', { title: 'Frame', group: 'Notes', help: 'A coloured box with a title. With nodes selected it goes around them. What lies in it moves along (G)', in: [], out: [], also: ['Box', 'Group', 'Backdrop', 'Network box'] }],
    [NOTE + 'note', { title: 'Note', group: 'Notes', help: 'A piece of paper with text in the graph (N)', in: [], out: [], also: ['Sticky', 'Comment', 'Text'] }]];
  // (a Model whose place follows its knobs keeps that: graph/modelcm.js; a Transform inside keeps its "motion" with its graph)
  const followsKnobs = (n) => (n.motion === 'always' ? { motion: 'always' } : {});
  const motion = (n) => Object.fromEntries(['keys', 'after', 'drives', 'mute', 'states', 'was'].filter((q) => n[q]).map((q) => [q, clone(n[q])]));
  function saveMine(id) {
    const n = graph.nodes[id];
    if (!n || n.type !== 'subnet' || locked) return null;
    const title = (n.title || 'Subnet').trim() || 'Subnet', was = savedNodes().find((e) => e.title === title);
    // (it is linked from now on: a change of its inside goes to My nodes and to every other copy, linked.js)
    const key = was?.key || n.link?.key || newKey(), at = Date.now(); // (saved over a block of the same name: that block, and its copies get this)
    n.link = { key, title, at };
    // (a Model keeps its kind, so it comes back as a Model, with its workspace and its Bake tab; its picture is made by
    // the library the first time it is shown, and made again when it is saved again: library.js)
    keepMine([...savedNodes().filter((e) => e.title !== title), { title, ...(n.kind ? { kind: n.kind } : null), ...(n.space ? { space: n.space } : null), ...followsKnobs(n), help: n.help || '', params: clone(n.params || {}), ...motion(n), refs: clone(n.refs || []), graph: clone(n.graph), key, at }]);
    draw();
    return title;
  }
  // The picture of a saved Model, made by the library (library.js modelPicture) and kept with it.
  function minePicture(title, src) { const all = savedNodes(), e = all.find((x) => x.title === title); if (!e || e.picture === src) return; e.picture = src; keepMine(all); }
  // The linked blocks of this graph and My nodes made to agree (linked.js): after every change. Whether the graph changed.
  function syncLinked() {
    const entries = savedNodes();
    if (!entries.some((e) => e.key)) return false;
    const r = syncLinks(whole, entries, Date.now());
    if (r.saved) keepMine(entries);
    if (r.graph) draw();
    return r.graph;
  }
  // A linked block as a copy of its own (the right-click menu): the rest of its copies and My nodes stay as they are.
  function detach(id) { const n = graph.nodes[id]; if (!n?.link || locked) return false; delete n.link; changed(false); return true; }
  // Everything that can be added on this level, as [type, what it is]: for the palette, and for the library panel.
  const stock = () => [...Object.entries(library).filter(([type]) => addable(type)), ...(locked ? [] : [...mineEntries(), ...noteEntries()])];
  const toggleFav = (type) => { const favs = stored(FAVS); keep(FAVS, favs.includes(type) ? favs.filter((t) => t !== type) : [...favs, type]); };
  const takes = (d, t) => d.net || d.in.some((i) => i.type === 'any' || takesIt(i.takes, t) || !converts(t, i.type));
  // The input of a node that suits a wire of this type best: the first that takes it as it is, else the first it can be converted for.
  const inputFor = (d, t) => {
    const main = d.in?.[0];
    if (main && (main.type || 'any') === 'any' && t !== 'points' && cost(t ? { type: t } : null, { type: 'any', takes: main.takes }) !== undefined) return main.name; // the picture it works on, before a side input of just that type
    let best = null, least = Infinity;
    for (const i of d.in || []) { const c = cost(t ? { type: t } : null, { type: i.type || 'any', takes: i.takes }); if (c !== undefined && c < least) { least = c; best = i.name; } }
    return best;
  };
  const gives = (d, t) => d.net || d.out.some((o) => { const y = d.outs?.[o]?.type; return typeof y !== 'string' || !converts(y, t); });
  // The palette (Tab). With nothing typed it is a calm list: favourites and recent, then the shelves,
  // and a shelf opens its nodes beside it (as the Tab menu of Houdini). Typing gives one flat list.
  // It hangs on the page itself, above everything (the timeline too).
  let menuAt = [0, 0], pending = null, menuNext = null, menuCounted = false, menuPick = 0, menuItems = [], menuShelf = '', subPick = -1, subItems = [], refill = null;
  function openMenu(cx, cy, wire = null, place = null, foot = null) {
    if (locked) return;
    closeContext();
    menuAt = place || toWorld(cx, cy); pending = wire; menuShelf = ''; subPick = -1;
    // What the wire in hand carries: the palette keeps to what accepts it.
    let want = null;
    if (wire && types) want = wire.fromOut ? types.out(...wire.port)?.type : types.wants(...wire.port)?.type;
    if (want === 'any') want = null;
    const suits = (d) => !pending ? true : pending.fromOut ? (want ? takes(d, want) : d.net || d.in.length) : (want ? gives(d, want) : d.net || d.out.length);
    // What logically comes next: after the selected node (a pick comes wired to it), or after the wire in the hand.
    const ahead = wire ? null : follows(), one = !!ahead, src = ahead ? ahead.from : wire?.port, srcType = src && graph.nodes[src[0]].type;
    const next = ahead ? ahead.ids : !src ? [] : (wire.fromOut ? after(srcType, src[1] !== PLUS ? types?.out(...src)?.type : null, src[1] !== PLUS ? src[1] : null) : before(srcType, src[1])).filter((t) => { const d = library[t]; return d && addable(t) && !(d.sink && sinkId()) && suits(d); }).slice(0, 6);
    menuNext = ahead;
    // How often each of those comes there in the examples and recipes (follow.js): the share shows on its row.
    const counts = !src ? new Map() : new Map((wire && !wire.fromOut ? usedBefore(srcType, src[1]) : usedAfter(srcType, src[1] !== PLUS ? src[1] : null)).map((u) => [u.type, u]));
    // What you yourself put there, in the projects you saved and My nodes (follow.js): a short row of its own, above.
    const mineFrom = !src ? [] : wire && !wire.fromOut ? mineBefore(srcType, src[1]) : mineAfter(srcType, src[1] !== PLUS ? src[1] : null);
    const minesOk = (t) => { const d = library[t]; return d && addable(t) && !(d.sink && sinkId()) && (ahead ? inputFor(d, ahead.kind) : suits(d)); };
    const yours = mineFrom.filter((u) => minesOk(u.type)).slice(0, 3), yoursOf = new Map(yours.map((u) => [u.type, u])), mineIds = yours.map((u) => u.type);
    menuCounted = counts.size > 0 || yours.length > 0;
    const search = el('input', { type: 'text', placeholder: pending ? `Add a node for this wire${want ? ' (' + want + ')' : ''}` : 'Add a node: type to search', spellcheck: false });
    const list = el('div', { className: 'list' }), sub = el('div', { className: 'sub', hidden: true });
    const all = () => stock().filter(([, d]) => suits(d));
    const tone = (g) => 'g-' + g.toLowerCase().replace(/\s+/g, '-');
    // One node as a row: its picture (or the dot of its shelf), its name, a star.
    const row = (type, d, on, hint = false, more = null, used = null, yours = false) => { // more: a choice of it, from the catalogue; used: how often it comes here
      const favs = stored(FAVS), fav = favs.includes(type);
      const star = el('span', { className: 'star' + (fav ? ' on' : ''), textContent: fav ? '★' : '☆', title: fav ? 'Take out of the favourites' : 'Keep in the favourites', onclick: (e) => { e.stopPropagation(); toggleFav(type); fill(); search.focus(); } });
      const gone = d.saved && el('span', { className: 'star', textContent: '✕', title: 'Remove from my nodes', onclick: (e) => { e.stopPropagation(); keepMine(savedNodes().filter((x) => x.title !== d.saved.title)); fill(); } });
      const ic = iconOf(type); // a small line drawing in the colour of the shelf (the pictures of thumbs.js are in the library panel)
      return el('button', { type: 'button', className: (on ? 'on ' : '') + tone(d.group), title: (used ? `Here in ${used.graphs} of the ${used.of} ${yours ? 'graphs of your saved projects and My nodes' : 'examples and recipes'} that wire this on. ` : '') + (more?.help || d.help), onclick: () => choose(type, hint, more?.params) },
        ic ? el('b', { className: 'ic', innerHTML: ic }) : el('i'), el('span', { textContent: more?.name || d.title }), used ? el('em', { className: 'used', textContent: Math.round(used.share * 100) + '%' }) : '', more ? el('em', { textContent: d.title }) : gone || star); // the word you look for first: a long title is cut off
    };
    // A whole graph to begin from, as a row.
    const startRow = (e, on) => el('button', { type: 'button', className: 'start' + (on ? ' on' : ''), title: `${e.title}. ${e.help} Adds ${Object.keys(layout(e.chain)).length} nodes.`, onclick: () => begin(e) },
      iconOf(e.types[0]) ? el('b', { className: 'ic', innerHTML: iconOf(e.types[0]) }) : el('i'), el('span', { textContent: e.short || e.title }), el('em', { textContent: e.kind })); // (an example by its short name; the sentence is on hover)
    const fill = () => {
      const q = search.value.trim().toLowerCase(), recent = stored(RECENT), favs = stored(FAVS), pool = all();
      const rows = []; // [heading or null, { type, d } or { shelf }]
      if (q) {
        // Titles that start with it first, then the rest, then the choices with that name.
        menuShelf = ''; subPick = -1;
        const byType = new Map(pool);
        find(catalogue(Object.fromEntries(pool)).filter((e) => e.kind !== 'preset'), q).forEach((e) => rows.push([null, { type: e.type, d: byType.get(e.type), more: e.kind === 'node' ? null : e }]));
        // Whole graphs to begin from: a recipe or an example. Not at the end of a wire: they have no place for it.
        if (!pending) find(starts(), q).slice(0, 5).forEach((e, i) => rows.push([i ? null : 'Recipes and examples', { start: e }]));
        // What the studio can do that sits in a menu (More, View, the format): found by its name, done at once.
        if (!pending) commands().filter((c) => !c.off && (c.title + ' ' + (c.words || '')).toLowerCase().includes(q)).slice(0, 4).forEach((c, i) => rows.push([i ? null : 'In the studio', { cmd: c }]));
      } else {
        const byType = new Map(pool);
        const top = (title, ids, used = null) => ids.filter((t) => byType.has(t)).forEach((t, i) => rows.push([i ? null : title, { type: t, d: byType.get(t), hint: !!used, used: used?.get(t) || null, yours: used === yoursOf }]));
        top('Yours', mineIds, yoursOf);
        top(src && !one && !wire.fromOut ? 'Before ' + def(src[0]).title : src ? 'After ' + def(src[0]).title : '', next.filter((t) => !mineIds.includes(t)), counts);
        const rest = (ids) => ids.filter((t) => !next.includes(t) && !mineIds.includes(t));
        top('Favourites', rest(favs)); top('Recent', rest(recent.filter((t) => !favs.includes(t))).slice(0, 4));
        [...new Set(pool.map(([, d]) => d.group))].forEach((g, i) => rows.push([i || !rows.length ? null : 'Shelves', { shelf: g, count: pool.filter(([, d]) => d.group === g).length }]));
      }
      menuItems = rows.map((x) => x[1]);
      menuPick = Math.min(menuPick, Math.max(0, menuItems.length - 1));
      if (!q && !menuItems.some((it) => it.shelf === menuShelf)) { menuShelf = ''; subPick = -1; }
      list.replaceChildren(...rows.flatMap(([head, it], i) => {
        const on = i === menuPick && subPick < 0;
        const item = it.shelf
          ? el('button', { type: 'button', className: 'shelf ' + tone(it.shelf) + (on ? ' on' : '') + (it.shelf === menuShelf ? ' open' : ''), onpointerenter: () => { if (menuShelf !== it.shelf) { menuShelf = it.shelf; menuPick = i; subPick = -1; fill(); } }, onclick: () => { menuShelf = it.shelf; menuPick = i; subPick = 0; fill(); search.focus(); } },
            el('i'), el('span', { textContent: it.shelf }), el('em', { textContent: '▸' }))
          : it.start ? startRow(it.start, on)
          : it.cmd ? el('button', { type: 'button', className: 'start' + (on ? ' on' : ''), title: it.cmd.help || it.cmd.title, onclick: () => { closeMenu(); it.cmd.run(); } }, el('i'), el('span', { textContent: it.cmd.title }), el('em', { textContent: it.cmd.where || 'studio' }))
          : row(it.type, it.d, on, it.hint, it.more, it.used, it.yours);
        if (!it.shelf) item.addEventListener('pointerenter', () => { if (menuShelf) { menuShelf = ''; subPick = -1; menuPick = i; fill(); } });
        return head ? [el('h4', { textContent: head }), item] : [item];
      }));
      if (!menuItems.length) list.replaceChildren(el('p', { className: 'none', textContent: pending && want ? `No node takes ${want} here.` : 'No node with that name.' }));
      // The open shelf: its nodes beside the list, level with its row.
      // In Recipes also the small graphs to begin from, so they are there without a word typed. (Not at the end of a wire.)
      subItems = menuShelf ? pool.filter(([, d]) => d.group === menuShelf) : [];
      if (menuShelf === 'Recipes' && !pending) subItems = [...subItems, ...starts().filter((e) => e.kind === 'recipe').map((e) => [null, e])];
      sub.hidden = !subItems.length;
      if (subItems.length) {
        subPick = Math.min(subPick, subItems.length - 1);
        sub.replaceChildren(...subItems.map(([type, d], i) => (type ? row(type, d, i === subPick) : startRow(d, i === subPick))));
        const at = list.querySelector('.shelf.open'), m = menu.getBoundingClientRect();
        const two = subItems.length > 12, whole = menuShelf === 'Recipes' && !pending; sub.classList.toggle('whole', whole); // a long shelf goes in two columns
        sub.classList.toggle('two', two); sub.style.setProperty('--rows', Math.ceil(subItems.length / 2));
        const left = m.right + (whole ? 540 : two ? 400 : 190) > innerWidth; // no room at the right: it opens to the left
        sub.style.left = left ? 'auto' : '100%'; sub.style.right = left ? '100%' : 'auto';
        sub.style.maxHeight = Math.min(innerHeight - 16, 520) + "px";
        const h = Math.min(sub.scrollHeight, innerHeight - 16, 520), want2 = (at ? at.getBoundingClientRect().top : m.top) - 6;
        sub.style.top = Math.max(8, Math.min(want2, innerHeight - 8 - h)) - m.top + 'px';
        sub.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
      }
      (subPick < 0 ? list.querySelector('.on') : null)?.scrollIntoView({ block: 'nearest' });
    };
    refill = fill;
    search.oninput = () => { menuPick = 0; fill(); };
    search.onkeydown = (e) => {
      const inSub = subPick >= 0 && subItems.length, it = menuItems[menuPick];
      if (e.key === 'ArrowDown') { if (inSub) subPick = Math.min(subPick + 1, subItems.length - 1); else { menuPick = Math.min(menuPick + 1, menuItems.length - 1); menuShelf = menuItems[menuPick]?.shelf || ''; } fill(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { if (inSub) subPick = Math.max(subPick - 1, 0); else { menuPick = Math.max(menuPick - 1, 0); menuShelf = menuItems[menuPick]?.shelf || ''; } fill(); e.preventDefault(); }
      else if (e.key === 'ArrowRight' && !search.value && it?.shelf) { menuShelf = it.shelf; subPick = 0; fill(); e.preventDefault(); }
      else if (e.key === 'ArrowLeft' && !search.value && inSub) { subPick = -1; fill(); e.preventDefault(); }
      else if (e.key === 'Enter') { if (inSub) { const [type, d] = subItems[subPick]; if (type) choose(type); else begin(d); } else if (it?.shelf) { menuShelf = it.shelf; subPick = 0; fill(); } else if (it?.start) begin(it.start); else if (it?.cmd) { closeMenu(); it.cmd.run(); } else if (it) choose(it.type, it.hint, it.more?.params); e.preventDefault(); }
      else if (e.key === 'Tab' && e.shiftKey && onLibrary) { toLibrary(); e.preventDefault(); }
      else if (e.key === 'Escape' || e.key === 'Tab') { closeMenu(); e.preventDefault(); }
      e.stopPropagation();
    };
    // The same list as a panel that stays open, with what is typed here.
    const toLibrary = () => { const q = search.value; closeMenu(); onLibrary(q); };
    const more = onLibrary && el('button', { type: 'button', className: 'tolib', title: 'Open the library: this list as a panel that stays open, with topics, presets and a deeper search (Shift+Tab)', onclick: toLibrary, innerHTML: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M10 5v14"/></svg>' });
    // (a right click on the empty canvas: what else can be done there, in a row below the list)
    const footRow = foot?.length ? el('div', { className: 'mfoot' }, ...foot.map((it) => el('button', { type: 'button', title: it.title + (it.key ? ` (${it.key})` : ''), disabled: !!it.off, onclick: () => { closeMenu(); it.run(); } }, el('span', { textContent: it.label }), el('kbd', { textContent: it.key })))) : '';
    menu.replaceChildren(el('div', { className: 'mhead' }, search, more || ''), list, sub, footRow);
    menu.hidden = false;
    document.body.classList.add('palette'); // the parameters next to a node step aside while it is open
    menuPick = 0; fill();
    const h = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(cx, innerWidth - 324)) + 'px';
    menu.style.top = Math.max(8, Math.min(cy, innerHeight - h - 8)) + 'px';
    fill(); // once more, now that the place is known (the open shelf hangs off it)
    search.focus();
  }
  const begin = (e) => { closeMenu(); addChain(e.chain); };
  function closeMenu() { if (menu.hidden) return; menu.hidden = true; refill = null; document.body.classList.remove('palette'); pending = null; root.focus({ preventScroll: true }); }
  addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest?.('.addmenu')) closeMenu(); }, true);
  addEventListener('blur', () => closeMenu()); // a click in the canvas (another window inside the page)
  // The Tab key away from the graph (over the picture, for example): the palette at that place, and
  // the new node goes behind the selected node, or to the middle of what you see of the graph.
  function palette(cx, cy) {
    if (!menu.hidden) { closeMenu(); return; }
    const r = root.getBoundingClientRect(), picked = sel.size === 1 && graph.nodes[[...sel][0]];
    const mid = toWorld(r.left + r.width / 2, r.top + r.height / 2);
    openMenu(cx, cy, null, picked ? [picked.x + W + 60 + W / 2, picked.y + HEAD + PAD + ROW / 2] : [mid[0], mid[1]]);
  }
  // The first place from (x, y) down where a new node does not lie on another one.
  function room(x, y) {
    while (Object.entries(graph.nodes).some(([id, o]) => def(id) && Math.abs(o.x - x) < W + 10 && y < o.y + hOf(id) + 16 && o.y < y + HEAD + THUMB + 30)) y += 20;
    return [x, y + HEAD + PAD + ROW / 2];
  }
  // The wire from the selected node into a new one of this type, or null: a node that makes something by itself needs none.
  function joins(type) {
    const f = follows(), d = library[type], input = f && d && !['Generate', 'Input'].includes(d.group) && inputFor(d, f.kind);
    return input ? f : null;
  }
  // The display flag goes along to a new node behind the one you are looking at, so you see what you added. That is the
  // displayed node, or the one that goes into the Output. A number, a light or a camera is no picture: it stays then.
  function lookAt(id, from, wired) {
    const d = def(id), now = shown(), kind = d?.outs?.[d.out[0]]?.type;
    if (!from || !now || !d?.out.length || d.sink || d.begin || d.end || ['value', 'light', 'camera', 'surface', 'event'].includes(kind)) return;
    if (now !== from && !(def(now)?.sink && graph.wires.some((w) => w.from[0] === from && w.to[0] === now))) return;
    if ((wired || ['Generate'].includes(d.group)) && !inModel()) edit.setView(here, id);
  }
  // Add something from the library panel. at: where it was dropped, as { x, y } on the screen (on a wire: in between),
  // or null: behind the selected node, else in the middle of what you see. next: one of follows(), wired to that node.
  // join: wire it to the selected node when it works on what that one gives.
  // False when nothing can be added here.
  function add(type, params = null, at = null, next = false, join = false) {
    if (!stock().some(([t]) => t === type)) return false;
    const r = root.getBoundingClientRect(), one = sel.size === 1 && graph.nodes[[...sel][0]], note = type.startsWith(NOTE);
    const mid = toWorld(r.left + r.width / 2, r.top + r.height / 2), p = at && toWorld(at.x, at.y);
    closeMenu(); pending = null; if (next || join) menuNext = next ? follows() : joins(type);
    menuAt = p ? (note ? p : [p[0] - W / 2, p[1] + PAD + ROW / 2]) : note ? mid : one ? room(one.x + W + 60, one.y) : room(mid[0] - W / 2, mid[1] - 60);
    choose(type, (next || join) && !!menuNext, params, p);
    return true;
  }
  // Bring a new node into view, no further than needed: clear of the edges, and below the bar and the crumbs on top
  // (an input goes in front of what it feeds, which can be above or left of what you see).
  function intoView(id) {
    const n = graph.nodes[id], r = root.getBoundingClientRect();
    if (!n) return;
    const x = view.x + n.x * view.k, y = view.y + n.y * view.k, w = W * view.k, h = hOf(id) * view.k;
    const dx = Math.min(0, r.width - 40 - x - w) || Math.max(0, 40 - x), dy = Math.min(0, r.height - 40 - y - h) || Math.max(0, 96 - y);
    if (dx || dy) { view.x += dx; view.y += dy; draw(); }
  }
  // hint: one of the suggestions behind the selected node. It comes right behind that node, wired to it.
  // params: what differs from a new node, for a choice or a preset from the catalogue. on: a place in the graph; a wire there gets the node in between.
  // ---- a chain of nodes as an answer (chain.js, ask.js): first as a ghost, then placed
  const alone = () => { const id = sel.size === 1 ? [...sel][0] : null; return id && !isEnd(graph.nodes[id]) && def(id)?.out.length ? id : null; };
  // A free place for it: to the right of the selected node, else in the middle of what you see.
  function spotFor(chain) {
    const at = Object.values(layout(chain)), id = alone(), n = id && graph.nodes[id], r = root.getBoundingClientRect(), mid = toWorld(r.left + r.width / 2, r.top + r.height / 2);
    const wide = Math.max(...at.map((p) => p[0])) + W, high = Math.max(...at.map((p) => p[1])) + HEAD + THUMB;
    const x = Math.round(n ? n.x + W + 60 : mid[0] - wide / 2);
    let y = Math.round(n ? n.y : mid[1] - high / 2);
    const hit = () => Object.entries(graph.nodes).some(([k, o]) => def(k) && at.some(([a, b]) => Math.abs(o.x - x - a) < W + 10 && y + b < o.y + hOf(k) + 16 && o.y < y + b + HEAD + THUMB + 30));
    while (hit()) y += 20;
    return [x, y];
  }
  function ghost(chain) {
    ghosts.replaceChildren();
    if (!chain || locked) return;
    const [x, y] = spotFor(chain), at = layout(chain), id = alone(), make = (tag, attrs, text = '') => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.textContent = text; return e; };
    const port = (k, out) => (k === SEL ? id && outAt(id, out) : at[k] && [x + at[k][0] + (out ? W : 0), y + at[k][1] + HEAD + PAD + ROW / 2]);
    for (const w of chain.wires) { const a = port(w.from[0], w.from[1]), b = port(w.to[0]); if (a && b) ghosts.append(make('path', { d: curve(a, b) })); }
    for (const [k, p] of Object.entries(at)) ghosts.append(make('rect', { x: x + p[0], y: y + p[1], width: W, height: HEAD + 46, rx: 8 }), make('text', { x: x + p[0] + 12, y: y + p[1] + 19 }, defOf(chain.nodes[k], library)?.title || ''));
  }
  // Gives { ids, shown } of placeChain, or null. One step to undo.
  function addChain(chain) {
    if (locked) return null;
    const made = placeChain(here, chain, ...spotFor(chain), alone());
    ghost(null);
    if (!made.ids.length) return null;
    // The Output has a picture already: the display flag goes to what was placed, so you see what you chose.
    if (!made.shown && made.end && !inModel()) made.shown = !!edit.setView(here, ...made.end);
    selWire = null; pickOnly(made.ids[0]); changed(true);
    const xs = made.ids.map((id) => graph.nodes[id].x), ys = made.ids.map((id) => graph.nodes[id].y), r = root.getBoundingClientRect();
    const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) + W, Math.max(...made.ids.map((id) => graph.nodes[id].y + hOf(id)))];
    if (x0 * view.k + view.x < 30 || y0 * view.k + view.y < 60 || x1 * view.k + view.x > r.width - 30 || y1 * view.k + view.y > r.height - 30) { // all of it in view
      view.k = Math.min(view.k, (r.width - 80) / (x1 - x0), (r.height - 130) / (y1 - y0));
      view.x = (r.width - (x0 + x1) * view.k) / 2; view.y = (r.height + 30 - (y0 + y1) * view.k) / 2; draw();
    }
    return made;
  }
  // Keep a chain in My nodes, folded into one node. question: what it answered, so Ask finds it again by that.
  function keepChain(chain, question) {
    const g = { format: 2, nodes: clone(chain.nodes), wires: clone(chain.wires) }, at = layout(chain), id = alone();
    if (usesSel(chain)) { if (!id) return null; g.nodes[SEL] = { ...clone(graph.nodes[id]), x: -240, y: 0 }; }
    for (const [k, p] of Object.entries(at)) Object.assign(g.nodes[k], { x: p[0], y: p[1] });
    for (const n of Object.values(g.nodes)) { n.x ??= 0; n.y ??= 0; }
    const made = edit.collapse(edit.levelOf(g, [], library), Object.keys(g.nodes).filter((k) => !defOf(g.nodes[k], library)?.sink)), n = g.nodes[made];
    if (!n) return null;
    const taken = new Set(savedNodes().map((e) => e.title)); let title = chain.title;
    for (let i = 2; taken.has(title); i++) title = `${chain.title} ${i}`;
    keepMine([...savedNodes(), { title, help: `${question}. ${chain.why || ''}`.trim(), params: {}, refs: [], graph: clone(n.graph) }]);
    return title;
  }
  function choose(type, hint = false, params = null, on = null) {
    if (type.startsWith(NOTE)) {
      const at = menuAt;
      keep(RECENT, [type, ...stored(RECENT).filter((t) => t !== type)].slice(0, 12));
      closeMenu(); addNote(type.slice(NOTE.length), at);
      return;
    }
    const wire = pending, next = hint ? menuNext : null, from = wire ? wire.fromOut && wire.port[0] : next ? next.from[0] : !on && sel.size === 1 && [...sel][0], behind = next && graph.nodes[next.from[0]];
    if (behind) menuAt = room(behind.x + W + 60, behind.y);
    keep(RECENT, [type, ...stored(RECENT).filter((t) => t !== type)].slice(0, 12));
    // How often a node is taken from the rows on top when they were offered (the measure of the suggestions, kept in this browser).
    if (menuCounted) { let u = {}; try { u = JSON.parse(localStorage.getItem(TAKEN)) || {}; } catch { /* not kept */ } keep(TAKEN, { offered: (u.offered || 0) + 1, taken: (u.taken || 0) + (hint ? 1 : 0) }); }
    const id = edit.addNode(here, type.startsWith(MY) ? 'subnet' : type, menuAt[0] - (wire && !wire.fromOut ? W : 0), menuAt[1] - HEAD - PAD - ROW / 2, params);
    if (type.startsWith(MY)) {
      const e = savedNodes().find((x) => MY + x.title === type);
      if (e && !e.key) { const all = savedNodes(), f = all.find((x) => x.title === e.title); if (f) { f.key = e.key = newKey(); f.at = e.at = Date.now(); keepMine(all); } }
      if (e) Object.assign(graph.nodes[id], { ...(e.kind ? { kind: e.kind } : null), ...(e.space ? { space: e.space } : null), ...followsKnobs(e), title: e.title, help: e.help || undefined, params: clone(e.params || {}), ...motion(e), refs: e.refs?.length ? clone(e.refs) : undefined, graph: clone(e.graph), ...(e.key ? { link: { key: e.key, title: e.title, at: e.at || 0 } } : null) });
    }
    const d = def(id);
    onNew(graph.nodes[id]);
    edit.addPair(here, id);
    const into = (kind) => inputFor(d, kind) || d.in[0]?.name;
    if (wire?.insert) { if (!edit.insertOn(here, wire.insert, id) && d.in.length) connect(wire.port, [id, into(types?.out(...wire.port)?.type)]); } // (Insert node here…: in between the two ends)
    else if (wire?.fromOut && d.in.length) connect(wire.port, [id, into(wire.port[1] === PLUS ? null : types?.out(...wire.port)?.type)]);
    if (wire && !wire.fromOut && d.out.length) connect([id, d.out[0]], wire.port);
    if (next) connect(next.from, [id, into(next.kind)]);
    else if (!wire) edit.feed(here, id, sel.size === 1 ? [...sel][0] : null);
    const between = on && wireUnder(id, on);
    if (between != null) edit.insertOn(here, graph.wires[between], id);
    else lookAt(id, from, graph.wires.some((w) => w.from[0] === from && w.to[0] === id));
    closeMenu();
    pickOnly(id);
    changed(true);
    if (!on) intoView(id); // (once it is drawn; a node dropped at a place is where you look)
  }

  // --------------------------------------------------------------- pointer
  root.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.addmenu, .nedit')) return;
    if (!menu.hidden) closeMenu();
    hideTip(); light(null, 0);
    root.focus({ preventScroll: true });
    if (e.target.closest('.wireopt')) { if (e.button === 0) flipLook(); return; }
    const port = e.target.closest('.port'), node = e.target.closest('.node'), flag = e.target.closest('.flag'), hit = e.target.closest('.hit');
    if (e.button === 2) return;
    const mark = e.target.closest('.mark');
    if (mark && e.button === 0 && !cutting) { insertConvert(+mark.dataset.mark); return; }
    try { root.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ }
    const start = { cx: e.clientX, cy: e.clientY };
    if (e.target.closest('.minimap')) { if (e.button === 0) { drag = { map: true, ...start }; goMap(e); } return; }
    if (cutting && e.button === 0) { drag = { cut: [toWorld(e.clientX, e.clientY)] }; return; }
    if (flag && e.button === 0) {
      const id = flag.dataset.id, kind = flag.dataset.flag;
      // The display flag sits on the right edge, where a new user reaches for a wire: it is set on letting go, and pulled
      // away it becomes a wire from the first output (see pointermove).
      if (kind === 'display') { drag = { flag: id, ...start }; return; }
      if (kind === 'fold') toggleFold([id]); else if (kind === 'dive') enter(id); else toggleBypass([id]);
      return;
    }
    const note = e.target.closest('[data-note]');
    if (note && e.button === 0) {
      const id = note.dataset.note, { colour } = e.target.dataset, { corner } = e.target.dataset;
      if (colour) { if (edit.setNote(here, id, { colour })) changed(false); return; }
      if (corner) { drag = { size: id, corner, was: { ...graph.notes[id] }, ...start }; return; }
      if (e.shiftKey) { if (picked.has(id)) picked.delete(id); else picked.add(id); }
      else if (!picked.has(id)) { sel.clear(); picked.add(id); }
      selWire = null; onSelect(sel.size === 1 ? [...sel][0] : null);
      drag = { ...grab(), note: id, ...start, moved: false, over: null, lastX: e.clientX, dir: 0, turns: [] };
      draw();
    } else if (port && e.button === 0 && locked) {
      // To look at, not to change: a click on a port is a click on its node.
      const id = port.dataset.node;
      if (!sel.has(id)) { sel.clear(); sel.add(id); }
      selWire = null; onSelect(sel.size === 1 ? [...sel][0] : null); draw();
    } else if (port && e.button === 0) {
      const p = [port.dataset.node, port.dataset.port], to = toWorld(e.clientX, e.clientY);
      if (port.classList.contains('out')) drag = { wire: { fromOut: true, port: p, at: outAt(...p), to }, ...start, pick: def(p[0]).out.length > 1 };
      else {
        // An input that is wired gives its wire back to the hand; a free one starts a new wire backwards.
        const i = graph.wires.findIndex((w) => w.to[0] === p[0] && w.to[1] === p[1]);
        if (i >= 0) { const [w] = graph.wires.splice(i, 1); drag = { wire: { fromOut: true, port: w.from, at: outAt(...w.from), to }, unplugged: true, back: [i, w], was: w.to, ...start, on: p[0] }; }
        else drag = { wire: { fromOut: false, port: p, at: inAt(...p), to }, ...start, on: p[0] };
      }
      selWire = null; draw();
    } else if (node?.dataset.id && e.button === 0) {
      const id = node.dataset.id;
      if (e.shiftKey) { if (sel.has(id)) sel.delete(id); else sel.add(id); }
      else if (!sel.has(id)) { sel.clear(); sel.add(id); }
      selWire = null;
      onSelect(sel.size === 1 ? [...sel][0] : null);
      drag = { ...grab(), ...start, moved: false, over: null, lastX: e.clientX, dir: 0, turns: [], one: id };
      drawSelection();
    } else if (hit && e.button === 0) {
      // A click selects the wire (and inspects it); a drag takes hold of it.
      sel.clear(); selWire = +hit.dataset.wire; onSelect(null);
      drag = locked ? { look: true } : { grab: graph.wires[selWire], ...start }; draw();
    } else if (e.shiftKey && e.button === 0) {
      drag = { box: true, ...start };
    } else {
      drag = { pan: true, ...start, x: view.x, y: view.y, moved: false };
    }
  });
  root.addEventListener('pointermove', (e) => {
    mouse = { x: e.clientX, y: e.clientY };
    if (!drag) { hover(e); return; }
    const dx = e.clientX - drag.cx, dy = e.clientY - drag.cy;
    if (drag.map) goMap(e);
    else if (drag.flag) {
      const id = drag.flag, out = def(id)?.out[0];
      if (Math.hypot(dx, dy) < 6 || !out) return;
      drag = { wire: { fromOut: true, port: [id, out], at: outAt(id, out), to: toWorld(e.clientX, e.clientY) }, cx: drag.cx, cy: drag.cy };
      draw();
    }
    else if (drag.grab) {
      // Pulled far enough: the wire comes loose at the end nearest to the
      // cursor and hangs from its other end, like a wire drawn from that port.
      const w = drag.grab, i = graph.wires.indexOf(w);
      if (Math.abs(dx) + Math.abs(dy) < 5 || i < 0) return;
      const at = toWorld(e.clientX, e.clientY), a = outAt(...w.from), b = inAt(...w.to);
      graph.wires.splice(i, 1); selWire = null;
      const atInput = Math.hypot(at[0] - b[0], at[1] - b[1]) <= Math.hypot(at[0] - a[0], at[1] - a[1]);
      drag = { wire: atInput ? { fromOut: true, port: w.from, at: a, to: at } : { fromOut: false, port: w.to, at: b, to: at }, unplugged: true, was: atInput ? w.to : w.from, cx: drag.cx, cy: drag.cy };
      draw();
    }
    else if (drag.cut) { drag.cut.push(toWorld(e.clientX, e.clientY)); draw(); }
    else if (drag.wire) {
      drag.wire.to = toWorld(e.clientX, e.clientY);
      // Over a panel there is no port to click into (a slider there takes the wire itself); Ctrl switches the magnet off.
      const under = document.elementFromPoint(e.clientX, e.clientY);
      handAt = [e.clientX, e.clientY];
      if (Math.hypot(dx, dy) >= 4 && root.contains(under)) openUnder(drag.wire, e.clientX, e.clientY); else { drag.wire.open = null; drag.wire.offers = []; stopDwell(drag.wire); }
      drag.wire.ctrl = e.ctrlKey; // (the sliders that open later aim as this hand does)
      drag.wire.aim = !e.ctrlKey && Math.hypot(dx, dy) >= 4 && (root.contains(under) || under?.closest?.('#gizmos')) ? aim(drag, e.clientX, e.clientY) : null;
      // The slider in a panel that it will drive when you let go here.
      const row = drag.wire.fromOut && under?.closest?.('[data-param]');
      if (row !== overRow) { overRow?.classList.remove('wireover'); row?.classList.add('wireover'); overRow = row; }
      // The cards change only when the node that offers its sliders or the port aimed at changes: else only the wires.
      if (cardsOf(drag.wire) === drag.wire.cards) { drawWires(view.k < FAR); applyLit(); applySignals(); onDraw(); } else draw();
    }
    else if (drag.size) {
      const { was, corner } = drag, x = dx / view.k, y = dy / view.k, min = edit.NOTE_MIN[was.kind], left = corner[1] === 'w', top = corner[0] === 'n';
      const w = Math.max(min[0], was.w + (left ? -x : x)), h = Math.max(min[1], was.h + (top ? -y : y));
      edit.setNote(here, drag.size, { w, h, x: left ? was.x + was.w - w : was.x, y: top ? was.y + was.h - h : was.y });
      drag.moved = true; draw();
    }
    else if (drag.move) {
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      for (const [id, x, y] of drag.move) { graph.nodes[id].x = Math.round(x + dx / view.k); graph.nodes[id].y = Math.round(y + dy / view.k); }
      for (const [id, x, y] of drag.marks) { graph.notes[id].x = Math.round(x + dx / view.k); graph.notes[id].y = Math.round(y + dy / view.k); }
      // Shaking: four quick turns from left to right and back.
      const step = e.clientX - drag.lastX;
      if (Math.abs(step) > 7 && !drag.marks.length) {
        const dir = Math.sign(step), now = performance.now();
        if (drag.dir && dir !== drag.dir) drag.turns.push(now);
        drag.dir = dir; drag.lastX = e.clientX;
        drag.turns = drag.turns.filter((t) => now - t < 550);
        if (drag.turns.length >= 4) { drag.turns = []; for (const [id] of drag.move) if (edit.shakeLoose(here, id)) drag.shaken = true; }
      }
      drag.over = drag.move.length === 1 && !drag.marks.length && !drag.shaken ? wireUnder(drag.move[0][0], toWorld(e.clientX, e.clientY)) : null;
      if (drag.shaken) draw(); else drawMoved(drag.ids ||= new Set(drag.move.map(([id]) => id)), drag.marks.length > 0);
    } else if (drag.pan) {
      if (Math.abs(dx) + Math.abs(dy) > 2) { drag.moved = true; root.classList.add('panning'); }
      view.x = drag.x + dx; view.y = drag.y + dy; drawView();
    } else if (drag.box) {
      const r = root.getBoundingClientRect();
      Object.assign(band.style, { left: Math.min(drag.cx, e.clientX) - r.left + 'px', top: Math.min(drag.cy, e.clientY) - r.top + 'px', width: Math.abs(dx) + 'px', height: Math.abs(dy) + 'px' });
      band.hidden = false;
    }
  });
  function clicked(id, e) {
    const now = performance.now();
    if (id && lastClick.id === id && now - lastClick.at < 400 && !e.shiftKey) { lastClick = { id: null, at: 0 }; if (opens(id)) enter(id); else setView(id); }
    else lastClick = { id, at: now };
  }
  root.addEventListener('pointerup', (e) => {
    const d = drag; drag = null;
    root.classList.remove('panning'); overRow?.classList.remove('wireover'); overRow = null;
    if (!d) return;
    if (d.map) { draw(); return; }
    if (d.flag) { setView(d.flag); return; } // (a click on the display flag)
    if (d.grab) { draw(); return; } // (a click on a wire: now it is selected, it says what it can become)
    if (d.cut) { cut(d.cut); return; }
    if (d.wire && d.cx !== undefined && Math.hypot(e.clientX - d.cx, e.clientY - d.cy) < 4) {
      // A click on a port without dragging is a click on its node: the ports
      // cover most of a node, and a click there must not take a wire off or
      // move the display flag. Only on the node that is displayed already, a
      // click on an output name picks that output.
      if (d.back) graph.wires.splice(d.back[0], 0, d.back[1]);
      const id = d.on || d.wire.port[0];
      if (d.pick && shown() === id) { draw(); setViewOut(id, d.wire.port[1]); return; }
      if (e.shiftKey) { if (sel.has(id)) sel.delete(id); else sel.add(id); } else if (!sel.has(id)) { sel.clear(); sel.add(id); }
      selWire = null; onSelect(sel.size === 1 ? [...sel][0] : null); draw();
      clicked(id, e);
      return;
    }
    if (d.wire) {
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const port = under?.closest?.('.port'), node = under?.closest?.('.node');
      let done = false;
      // The "state" of a Blend Space onto a node: that node gets a state for every point (spaceedit.js).
      const mixes = d.wire.fromOut && fromSpace(d.wire.port) && (d.wire.aim ? d.wire.aim.name === PORT + 'state' && d.wire.aim.id : !port && node?.dataset.id);
      if (mixes && mixNode(here, d.wire.port[0], mixes)) { changed(true); return; }
      // Dropped on a slider in the parameters: the wire drives that parameter.
      const row = !port && d.wire.fromOut && under?.closest?.('[data-param]');
      if (row && graph.nodes[row.dataset.node] && paramOf(def(row.dataset.node), PORT + row.dataset.param)) {
        done = wireByHand(d.wire.port, [row.dataset.node, PORT + row.dataset.param]);
      } else if (d.wire.aim) {
        const p = [d.wire.aim.id, d.wire.aim.name];
        done = d.wire.fromOut ? wireByHand(d.wire.port, p) : wireByHand(p, d.wire.port);
      } else if (port && port.classList.contains(d.wire.fromOut ? 'in' : 'out')) {
        const p = [port.dataset.node, port.dataset.port];
        done = d.wire.fromOut ? wireByHand(d.wire.port, p) : wireByHand(p, d.wire.port);
      } else if (node?.dataset.id && node.dataset.id !== d.wire.port[0]) {
        // Dropped on a node: take its first free input (or its first output).
        const id = node.dataset.id, nd = def(id);
        const free = nd.in.find((i) => !graph.wires.some((w) => w.to[0] === id && w.to[1] === i.name)) || (graph.nodes[id].type === 'subout' ? { name: PLUS } : nd.in[0]);
        if (d.wire.fromOut && free) done = wireByHand(d.wire.port, [id, free.name]);
        if (!d.wire.fromOut && nd.out[0]) done = wireByHand([id, nd.out[0]], d.wire.port);
      } else if (!node && !d.unplugged && root.contains(under)) {
        draw(); openMenu(e.clientX, e.clientY, d.wire);
        return;
      }
      if (!done && d.wire.fromOut) {
        const id = port?.dataset.node || node?.dataset.id, into = port?.dataset.port || (id && def(id)?.in[0]?.name);
        if (id && into && id !== d.wire.port[0] && into !== PLUS) refuse(e, d.wire.port, [id, into]);
        else if (id && !into && id !== d.wire.port[0]) { // a node that takes no wire: say so, and where a number goes
          let a = null; try { a = levelTypes().out(...d.wire.port).type; } catch { /* no types here */ }
          say(e, `"${def(id)?.title || id}" takes no wire in.` + (NUMBER.includes(a) ? ' ' + ONTO : ''));
        }
      }
      changed(done || !!d.unplugged);
    } else if (d.size) { if (d.moved) changed(false);
    } else if (d.move) {
      const w = d.over != null && graph.wires[d.over];
      if (w) {
        // Dropped on a wire: in between.
        edit.insertOn(here, w, d.move[0][0]);
        changed(true);
      } else if (d.moved || d.shaken) changed(!!d.shaken);
      else if (d.note) {
        const now = performance.now(), key = NOTE + d.note, twice = lastClick.id === key && now - lastClick.at < 400 && !e.shiftKey;
        lastClick = twice ? { id: null, at: 0 } : { id: key, at: now };
        if (twice) writeNote(d.note);
      }
      else {
        // Two clicks on the same node: display it. Counted here, because the
        // nodes are drawn again after the first click and the browser then
        // sees no double click.
        clicked(d.move.length === 1 ? d.move[0][0] : d.move.length ? false : d.one, e);
      }
    } else if (d.pan) {
      if (!d.moved && (sel.size || picked.size || selWire != null)) { sel.clear(); selWire = null; onSelect(null); drawSelection(); }
    } else if (d.box) {
      band.hidden = true;
      const a = toWorld(Math.min(d.cx, e.clientX), Math.min(d.cy, e.clientY)), b = toWorld(Math.max(d.cx, e.clientX), Math.max(d.cy, e.clientY));
      for (const [id, n] of Object.entries(graph.nodes)) {
        if (def(id) && n.x < b[0] && n.x + W > a[0] && n.y < b[1] && n.y + hOf(id) > a[1]) sel.add(id);
      }
      for (const [id, n] of Object.entries(graph.notes || {})) if (n.x > a[0] && n.y > a[1] && n.x + n.w < b[0] && n.y + n.h < b[1]) picked.add(id); // a frame only when it is in the box whole
      onSelect(sel.size === 1 ? [...sel][0] : null); draw();
    }
  });
  root.addEventListener('pointerleave', () => { hideTip(); dimAt(null); light(null); });

  // What is under the cursor lights up with everything it reads and everything that reads it.
  let lit = null, litNext = null, litWait = 0; // { id } or { wire }
  const sameLit = (a, b) => a?.id === b?.id && a?.wire === b?.wire;
  function light(what, wait = lit ? 60 : 140) { // a moment later, so nothing flickers while the cursor passes by
    if (sameLit(what, litNext) && wait) return;
    litNext = what; clearTimeout(litWait);
    const go = () => { lit = litNext; applyLit(); };
    if (wait) litWait = setTimeout(go, wait); else go();
  }
  function chain({ id, wire }) {
    const nodes = new Set(), lines = new Set();
    const walk = (from, up) => {
      const seen = new Set([from]), todo = [from];
      while (todo.length) {
        const at = todo.pop();
        nodes.add(at);
        const next = [];
        for (const w of graph.wires) if (w[up ? 'to' : 'from'][0] === at) { lines.add(w); next.push(w[up ? 'from' : 'to'][0]); }
        // A Block Begin reads its End, without a wire.
        if (up) { if (endOf(at)) next.push(endOf(at)); } else next.push(...Object.keys(graph.nodes).filter((b) => endOf(b) === at));
        for (const n of next) if (!seen.has(n)) { seen.add(n); todo.push(n); }
      }
    };
    if (wire) { lines.add(wire); walk(wire.from[0], true); walk(wire.to[0], false); } else { walk(id, true); walk(id, false); }
    return { nodes, lines };
  }
  // What the Directors and Events did, as the page says ("signals"): a wire flashes on the step its event fired (the
  // output of an Event or a Director, an input of one that fired), the output of the state a Director is in lights, and
  // a wire that stops the clock is dashed. Only the drawing: nothing of the graph changes.
  let heard = null;
  const FLASH = 18; // steps a flash lasts: 0.3 s
  function applySignals() {
    const m = heard, fresh = (step) => !!m && step > 0 && m.frame - step >= 0 && m.frame - step < FLASH;
    for (const p of wires.querySelectorAll('path.wire[data-w]')) {
      const w = graph.wires[+p.dataset.w];
      if (!w) continue;
      let on = false;
      if (m) {
        const [fid, fout] = flatOut(prefix, graph, w.from[0], w.from[1], library), from = m.nodes[fid];
        if (from) on = from.kind === 'event' ? fresh(from.step) : fout === 'age' || fout === 'state' || /^on\d$/.test(fout) ? fresh(from.step) && from.step > 0 : false;
        const to = m.nodes[prefix + w.to[0]];
        if (!on && to?.hits?.[w.to[1]] !== undefined) on = fresh(to.hits[w.to[1]]);
      }
      p.classList.toggle('flash', on);
      if (stopMark) p.classList.toggle('stopat', !!stopMark({ ...outputAt(...w.from), to: w.to, type: types?.wire(w)?.from.type || null }));
    }
    // The state a Director is in: its output "on<state>" lights.
    for (const port of layer.querySelectorAll('.port.out')) {
      const id = port.dataset.node, n = graph.nodes[id], s = m && n?.type === 'director' ? m.nodes[prefix + id] : null;
      port.classList.toggle('lit', !!s && port.dataset.port === 'on' + s.state);
    }
  }
  function applyLit() {
    const there = lit && !drag && (lit.wire ? graph.wires.includes(lit.wire) : !!graph.nodes[lit.id]);
    const on = there ? chain(lit) : null, show = !!on?.lines.size; // a node that hangs on nothing dims nothing
    root.classList.toggle('hovering', show);
    // Pointed at a node: its own wires show, also those that are a name or lie in a cable.
    const own = (w) => show && (lit.wire === w || (!!lit.id && (w.from[0] === lit.id || w.to[0] === lit.id)));
    for (const p of wires.querySelectorAll('.named[data-w], .cabled')) { const i = +(p.dataset.w ?? p.dataset.wire); p.classList.toggle('near', own(graph.wires[i]) && (!lit.wire || plan.names.has(i))); }
    for (const g of wires.querySelectorAll('[data-cable]')) { const l = g.dataset.cable.split(',').map((i) => graph.wires[+i]); g.classList.toggle('open', !!lit?.id && l.some(own)); g.classList.toggle('lit', show && l.some((w) => on.lines.has(w))); }
    for (const g of wires.querySelectorAll('[data-tag]')) g.classList.toggle('lit', show && on.lines.has(graph.wires[+g.dataset.tag]));
    for (const n of layer.children) n.classList.toggle('lit', show && on.nodes.has(n.dataset.id));
    for (const p of wires.querySelectorAll('[data-w], [data-mark]')) p.classList.toggle('lit', show && on.lines.has(graph.wires[+(p.dataset.w ?? p.dataset.mark)]));
  }

  // Over an output: what it gives. The picture of the node when that shows this output, else the page is asked
  // for it, the way it is for a wire that is inspected. Nothing is displayed or built for it.
  let peek = null, peekWait = 0; // { id, out, flat, box }
  function hideTip() { tip.hidden = true; clearTimeout(peekWait); if (peek) { const asked = peek.asked; peek = null; if (asked) onPeek(null); } }
  function peekAt(id, out) {
    if (peek?.id === id && peek.out === out) return;
    hideTip();
    peek = { id, out };
    peekWait = setTimeout(() => showPeek(id, out), 220);
  }
  function showPeek(id, out) {
    const d = def(id), n = graph.nodes[id];
    if (!d || !outs(d, n).includes(out)) { hideTip(); return; }
    const t = types?.out(id, out), own = pictured.has(id) && pictures.has(id) && d.out[0] === out && !number(d);
    const box = el('div', { className: 'peek' }), notes = [];
    if (n.type === 'subin' && n.knobs?.some((k) => k.name === out)) notes.push('A parameter of the subnet.');
    if (d.out.length > 1 && shown() === id) notes.push('Click to display this output.');
    Object.assign(peek, { box, own, flat: flatOut(prefix, graph, id, out, library) });
    tip.replaceChildren(box, el('p', { textContent: `${d.title} · ${outName(n, out)}` }),
      ...(t ? [el('p', { className: 'kind t-' + t.type, textContent: `gives ${t.type}${t.label ? ' (' + t.label + ')' : ''}` })] : []),
      ...(notes.length ? [el('small', { textContent: notes.join(' ') })] : []));
    if (own) copyPeek();
    else if (!showThumbs) box.replaceChildren(el('small', { textContent: 'Previews are off (P).' }));
    else if (!peek.flat || ['camera', 'light', 'surface', 'cells', 'curves', 'volume', 'audio', 'mesh'].includes(t?.type)) box.remove(); // no numbers at a place
    else { peek.asked = true; box.append(el('small', { textContent: 'Reading…' })); onPeek(peek.flat); }
    tip.hidden = false;
    placePeek();
  }
  // Beside the port, so the node stays in sight; at the edge of the pane on the other side of the node.
  function placePeek() {
    const r = root.getBoundingClientRect(), [x, y] = outAt(peek.id, peek.out), px = view.x + x * view.k, py = view.y + y * view.k, w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(4, px + 18 + w > r.width ? px - W * view.k - w - 12 : px + 18) + 'px';
    tip.style.top = Math.max(4, Math.min(py - 20, r.height - h - 6)) + 'px';
  }
  const canvasOf = (w, h) => { let c = peek.box.querySelector('canvas'); if (!c) { c = el('canvas'); peek.box.replaceChildren(c); } if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };
  function copyPeek() { const src = pictures.get(peek.id); if (src) canvasOf(src.width, src.height).getContext('2d').drawImage(src, 0, 0); }
  // The answer of the page (the message "inspected").
  function peeked(m) {
    if (!peek?.asked || tip.hidden || m.node !== peek.flat[0] || m.out !== peek.flat[1]) return;
    if (m.picture) canvasOf(m.picture.w, m.picture.h).getContext('2d').putImageData(paint(m), 0, 0);
    else peek.box.replaceChildren(el(m.missing || m.error ? 'small' : 'b', { textContent: m.missing || m.error ? 'This output cannot be read now.' 
      : m.points ? `${Array.from({ length: m.points.rows }, (_, i) => +alive(m.points.data, i)).reduce((a, b) => a + b, 0).toLocaleString('en-US')} of ${m.points.rows.toLocaleString('en-US')} points` : fmt(m.value) }));
    if (!peek.wire) placePeek();
  }

  // Over a mask or a field input that is wired: the picture goes dark where that input is 0, so you see where the node
  // works. The page reads that output as it does for a peek (onDim, studio.js); nothing is built for it.
  let dimmed = null, dimWait = 0; // 'node|port' of the input
  function dimAt(el) {
    const id = el?.dataset.node, name = el?.dataset.port, key = el ? id + '|' + name : null;
    if (key === dimmed) return;
    clearTimeout(dimWait);
    if (dimmed) onDim(null);
    dimmed = null;
    if (!el || !showThumbs) return;
    const w = graph.wires.find((v) => v.to[0] === id && v.to[1] === name && !v.mute), t = w && types?.into(id, name);
    if (!w || t?.type !== 'mono' || t.label === 'distance' || !def(w.from[0])) return; // (a distance is no mask: 0 is its edge)
    dimmed = key;
    const flat = flatOut(prefix, graph, w.from[0], w.from[1], library);
    if (flat) dimWait = setTimeout(() => { if (dimmed === key) onDim(flat); }, 160);
  }
  // What the points of each node carry by name ({ node: { name: slot } }), for the tip on a wire; one build per state.
  let carriedKey = null, carriedAt = null;
  function carriedOf(g) {
    const key = JSON.stringify([g.nodes, g.wires]);
    if (key !== carriedKey) { carriedKey = key; carriedAt = import('../runtime/src/graph/compile.js').then((m) => m.compileGraph(structuredClone(g)).carried).catch(() => null); }
    return carriedAt;
  }
  // Over the head of a node, after 0.6 s: what it does in one sentence, its picture of the library, its inputs and
  // outputs with their types, and "More" (or F1) for its page in the library, where the whole text is. The card can be
  // reached with the mouse; a press anywhere else, a drag or a wire takes it away.
  let cardId = null, cardWait = 0, cardGone = 0;
  const CARD_WAIT = 600;
  function hideCard() { clearTimeout(cardWait); clearTimeout(cardGone); cardWait = cardGone = 0; cardId = null; card.hidden = true; }
  function nodeCard(e) {
    if (e.target.closest?.('.nodecard')) { clearTimeout(cardGone); cardGone = 0; return; }
    const head = e.target.closest?.('.node > header'), id = head && !e.target.closest('.flag, button') ? head.parentElement.dataset.id : null;
    if (id && id === cardId) { clearTimeout(cardGone); cardGone = 0; return; }
    if (!id) { clearTimeout(cardWait); cardWait = 0; if (!card.hidden && !cardGone) cardGone = setTimeout(hideCard, 250); if (card.hidden) cardId = null; return; }
    hideCard(); cardId = id;
    cardWait = setTimeout(() => showCard(id, head), CARD_WAIT);
  }
  function showCard(id, head) {
    const n = graph.nodes[id], d = def(id);
    if (!n || !d || drag || !head.isConnected) { hideCard(); return; }
    const first = (d.help || '').split(/(?<=[.!?])\s/)[0], line = first.length > 180 ? first.slice(0, 177).replace(/\s\S*$/, '') + '…' : first;
    const type = (p) => (!types ? p.type || '' : p.type && p.type !== 'any' && !(p.takes && takesIt(p.takes, types.into(id, p.name)?.type)) ? p.type : types.into(id, p.name)?.type || p.type || '');
    const port = (name, t) => el('span', { className: 'cport' + (t ? ' t-' + t : '') }, el('i'), name, t ? el('small', { textContent: ' ' + t }) : '');
    const inputs = ins(d, n, true).filter((p) => !p.plus).map((p) => port((p.param && d.params[p.param]?.label) || p.param || p.name, type(p)));
    const outputs = outs(d, n).filter((o) => o !== PLUS).map((o) => port(outName(n, o), types?.out(id, o)?.type || ''));
    const src = tools.picture?.(n.type) || '';
    const more = tools.help ? el('button', { type: 'button', className: 'cmore', textContent: 'More', title: 'The page of this node in the library: the whole text, its inputs and parameters (F1)', onclick: () => { hideCard(); tools.help(id); } }) : '';
    card.replaceChildren(
      el('div', { className: 'chead' }, el('b', { textContent: n.title && n.title !== d.title ? n.title : d.title }), el('small', { textContent: (n.title && n.title !== d.title ? d.title + ' · ' : '') + d.group })),
      el('div', { className: 'cbody' }, ...(src ? [el('img', { src, alt: '' })] : []), el('p', { textContent: line })),
      ...[['in', inputs], ['out', outputs]].filter(([, l]) => l.length).map(([side, l]) => el('div', { className: 'cports' }, el('span', { className: 'cside', textContent: side }), ...l)),
      el('div', { className: 'cfoot' }, d.key ? el('kbd', { textContent: d.key }) : '', el('span', { className: 'grow' }), more));
    card.hidden = false;
    const r = root.getBoundingClientRect(), h = head.getBoundingClientRect(), w = card.offsetWidth, ch = card.offsetHeight;
    const below = h.bottom - r.top + 4, x = Math.max(4, Math.min(h.left - r.left, r.width - w - 4));
    card.style.left = x + 'px';
    card.style.top = (below + ch > r.height - 4 ? Math.max(4, h.top - r.top - ch - 4) : below) + 'px';
  }
  root.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.nodecard')) hideCard(); }, true);
  root.addEventListener('wheel', hideCard, { passive: true });
  root.addEventListener('pointerleave', () => { clearTimeout(cardWait); cardWait = 0; if (!card.hidden) { clearTimeout(cardGone); cardGone = setTimeout(hideCard, 250); } else cardId = null; });
  document.addEventListener('keydown', (e) => {
    if (card.hidden || !cardId) return;
    if (e.key === 'F1' && tools.help) { e.preventDefault(); e.stopPropagation(); const id = cardId; hideCard(); tools.help(id); } else if (e.key === 'Escape') hideCard();
  }, true);

  // Over a wire: what flows through it, with the picture of where it comes from.
  function hover(e) {
    nodeCard(e);
    const hit = e.target.closest?.('.hit'), w = hit && graph.wires[+hit.dataset.wire], on = e.target.closest?.('.node')?.dataset.id;
    light(w ? { wire: w } : on ? { id: on } : null);
    const port = e.target.closest?.('.port.out:not(.plus)');
    dimAt(e.target.closest?.('.port.in.wired'));
    if (port) { peekAt(port.dataset.node, port.dataset.port); return; }
    if (!w || !def(w.from[0]) || !def(w.to[0])) { hideTip(); return; }
    const r = root.getBoundingClientRect();
    if (peek?.wire === w) { tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 220) + 'px'; tip.style.top = Math.min(e.clientY - r.top + 14, r.height - 170) + 'px'; return; } // (the same wire: it stays, and keeps reading)
    if (peek) hideTip();
    const from = def(w.from[0]), to = def(w.to[0]);
    const kids = [el('p', { textContent: `${from.title} · ${w.from[1]}  →  ${to.title} · ${w.to[1]}` })];
    const src = pictures.get(w.from[0]);
    if (showThumbs && src && pictured.has(w.from[0]) && !waves(def(w.from[0])) && from.out[0] === w.from[1]) {
      const c = el('canvas', { width: src.width, height: src.height });
      c.getContext('2d').drawImage(src, 0, 0);
      kids.unshift(c);
    }
    const dead = idle.has(w.to[0]);
    const info = types?.wire(w);
    if (info) {
      const name = (t) => t.type + (t.label ? ' (' + t.label + ')' : '');
      kids.push(el('p', { className: 'kind t-' + info.from.type, textContent: name(info.from) + (info.converts ? `  →  ${info.to.type}: ${conversion(info.from.type, info.to.type)}` : '') }));
      if (info.label) kids.push(el('small', { textContent: `${to.title} expects a ${info.to.label} here. ` }));
      // (points: the numbers they carry by name, worked out by the compiler once per state of the graph, after the tip shows)
      if (info.from.type === 'points') {
        const line = el('small', { className: 'carries', textContent: '' }); kids.push(line);
        carriedOf(graph).then((c) => { const m = c?.[w.from[0]]; line.textContent = m ? 'Carries ' + Object.entries(m).map(([k, v]) => (k === v ? k : `${k} (${v})`)).join(', ') + '. ' : c ? 'Carries a, b, c, d without names. ' : ''; }, () => {});
      }
    }
    if (plan.names.has(graph.wires.indexOf(w))) kids.push(el('small', { textContent: 'Drawn as a name; click for the line. ' }));
    kids.push(el('small', { textContent: dead ? 'Not used by the displayed node' : moving.has(w.from[0]) ? 'Changes in time' : 'A still picture' }));
    // The value on the wire, as it is now: a number, read by the page while the pointer stays on it (the way an output is).
    const reads = showThumbs && ['value', 'mono', 'vector', 'color'].includes(info?.from.type), box = el('div', { className: 'peek onwire' });
    if (reads) { kids.splice(kids.length - 1, 0, box); box.append(el('small', { textContent: 'Reading…' })); }
    peek = { id: w.from[0], out: w.from[1], wire: w, box, asked: reads, flat: flatOut(prefix, graph, w.from[0], w.from[1], library) };
    if (reads) onPeek(peek.flat);
    tip.replaceChildren(...kids);
    tip.hidden = false;
    tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 220) + 'px';
    tip.style.top = Math.min(e.clientY - r.top + 14, r.height - 170) + 'px';
  }

  root.addEventListener('wheel', (e) => {
    if (e.target.closest('.addmenu')) return;
    e.preventDefault();
    const r = root.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const k = Math.min(2, Math.max(0.2, view.k * Math.exp(-e.deltaY * 0.0015)));
    hideTip();
    view.x = mx - (mx - view.x) * (k / view.k); view.y = my - (my - view.y) * (k / view.k); view.k = k;
    drawView();
  }, { passive: false });
  root.addEventListener('dblclick', (e) => {
    if (e.target.closest('.addmenu')) return;
    // The pointer is captured by the editor, so ask what lies under it.
    const under = document.elementFromPoint(e.clientX, e.clientY), node = under?.closest?.('.node');
    if (under?.closest?.('.flag, [data-note], .minimap')) return;
    if (!node && !under?.closest?.('.hit')) openMenu(e.clientX, e.clientY); // on a node: see the pointerup, which counts the clicks itself
  });
  // ------------------------------------------------------ right click
  // A right click opens the menu of what lies under the mouse (studio/menu.js) and does nothing by itself: a node (and the
  // selection it is in), a frame or a note, a wire, a port, or the empty canvas, where the add menu comes with a row below
  // it. The studio gives what only it can do (tools): the pin, the library, Inspect, Stop here.
  const act = (fn, off = false) => ({ run: fn, off });
  function nodeItems(id, only = false) { // only: this node, whatever is selected (the head of its parameters)
    if (!graph.nodes[id]) return null;
    if (!only && !sel.has(id)) { sel.clear(); sel.add(id); selWire = null; onSelect(id); draw(); }
    const ids = only ? [id] : [...sel], one = ids.length === 1, n = graph.nodes[id], d = def(id), end = isEnd(n);
    const bypassed = ids.every((x) => graph.nodes[x]?.bypass), flaggable = ids.some((x) => def(x) && !def(x).sink && !isEnd(graph.nodes[x]));
    const pinned = one && tools.pinned?.(id);
    const hold = () => { if (only) { sel.clear(); sel.add(id); selWire = null; } }; // (from the head of the parameters: this node is what it acts on)
    const items = [
      { label: 'Display', key: 'R', title: inModel() ? 'In a Model the whole model stays in the picture: a step of the strip below shows it up to there' : 'Show this node on the canvas', ...act(() => setView(id), !one || shown() === id || inModel()) },
      { label: pinned ? 'Let go of the pin' : 'Pin parameters', key: 'Shift P', title: 'Keep the parameters of this node where they are while you select or add another', ...act(() => tools.pin(id), !one || !tools.pin) },
      { label: 'Dive in', key: 'Enter', title: 'Show what is inside this node', ...act(() => enter(id), !one || !opens(id)) },
      { label: 'Help in library', title: 'The page of this node in the library: what it does, its inputs and parameters', ...act(() => tools.help(id), !one || !tools.help || end) },
      ...(one && tools.freeze && !end && !locked && (n.frozen || meshPort(graph, id, types || levelTypes())) ? (n.frozen ? [
        { label: 'Refresh frozen mesh', title: 'Make its mesh again from the nodes before it as they are now, and keep that', ...act(() => freeze(id)) },
        { label: 'Unfreeze', title: 'Let go of the mesh that was kept: the node and the nodes before it are worked out live again (the file stays in this browser until the project no longer names it)', ...act(() => { if (edit.freezeNode(here, id, null)) changed(true); }) }]
        : [{ label: 'Freeze', title: 'Keep its mesh as it is now, with the project: the nodes before it are no longer worked out at all, so a heavy chain costs nothing and opens at once. It does not follow a change before it until you Refresh it. Unfreeze makes it live again', ...act(() => freeze(id)) }]) : []),
      ...(one && n?.type === 'meshout' && tools.saveMesh ? [{ label: 'Save mesh file', title: 'The mesh that comes in, as a GLB or OBJ file (as "format" says)', ...act(() => tools.saveMesh(id)) }] : []),
      // A Model as a file: the mesh it cooked, 1 cm of the Model a centimetre in the file (index.js meshFile)
      ...(one && n?.type === 'subnet' && n.kind === 'model' && tools.saveMesh ? [
        ...(n.space !== 'cm' && tools.canvasSize ? [{ label: 'Convert to cm', title: 'Made before a Model was in cm: its parts, blends and strokes into cm of its own, as it stands on this canvas now, so it is the same shape and the same file on any canvas (one step of undo)', ...act(() => { const [w, h] = tools.canvasSize(); if (edit.modelInCm(here, id, w, h)) changed(true); }) }] : []),
        ...(n.space === 'cm' ? [{ label: n.motion === 'always' ? 'Place as fixed numbers' : 'Place follows its knobs', title: n.motion === 'always'
          ? 'Its place and scale become fixed numbers again, as in a Model made before 30 Dec: a drag builds it again, and what it hits does not know how fast it is dragged or driven (one step of undo)'
          : 'Its place and scale follow its knobs at every step, as in a new Model: a drag needs no new build, a wire into x, y, z or scale moves it, and points, smoke and fluid it hits know how fast it goes (one step of undo)',
          ...act(() => { if (edit.modelFollows(here, id, n.motion !== 'always')) changed(true); }) }] : []),
        { label: 'Save as GLB', title: 'Its mesh as a glTF file with its colours, for Blender, a web page or a game engine: in cm as the Model reads them', ...act(() => tools.saveMesh(id, { format: 'glb' })) },
        { label: 'Save as OBJ', title: 'Its mesh as an OBJ file (colours after each corner), for a 3D printer or almost any program: in cm as the Model reads them', ...act(() => tools.saveMesh(id, { format: 'obj' })) }] : []),
      { sep: true },
      { label: bypassed ? 'Bypass off' : 'Bypass', key: 'Q', title: 'Pass the first input on unchanged', ...act(() => toggleBypass(ids), locked || !flaggable) },
      { label: 'Reset all parameters', title: 'Every parameter back to where a new node starts (files, wires and keys stay)', ...act(() => { if (edit.resetParams(here, ids)) changed(true); }, locked || !ids.some((x) => Object.keys(graph.nodes[x]?.params || {}).length)) },
      { sep: true },
      { label: 'Duplicate', key: 'Ctrl D', ...act(() => { hold(); copy(); paste(); }, locked) },
      { label: 'Copy', key: 'Ctrl C', ...act(() => { hold(); copy(); }) },
      { label: 'Fold into subnet', key: 'Ctrl G', title: 'Put what is selected into a subnet of its own', ...act(() => { hold(); collapse(); }, locked || end) },
      { label: 'Frame around', key: 'G', title: 'A frame around what is selected', ...act(() => { hold(); addNote('frame', [n.x, n.y]); }, locked) },
      ...(one && n?.link ? [{ label: 'Detach', title: `Make this a copy of its own: a change inside it no longer goes to "${n.link.title}" in My nodes and its other copies, and theirs no longer come here`, ...act(() => { hold(); detach(id); }, locked) }] : []),
      { label: 'Save to My nodes', title: n?.kind === 'model' ? 'Keep this Model under "My nodes" in the Tab search and the library, in this browser: its knobs, presets and a picture' : 'Keep this subnet under "My nodes" in the Tab search, in this browser', ...act(() => saveMine(id), !one || n.type !== 'subnet' || locked) },
      { sep: true },
      { label: 'Delete', key: 'Del', ...act(() => { if (only) { sel.clear(); sel.add(id); selWire = null; } remove(); }, locked || ids.every((x) => isEnd(graph.nodes[x]))) },
    ];
    return { head: one ? n.name || n.title || d?.title || id : `${ids.length} nodes`, items };
  }
  function noteItems(id) {
    const n = graph.notes[id], frame = n.kind === 'frame';
    if (!picked.has(id)) { sel.clear(); picked.add(id); selWire = null; onSelect(null); draw(); }
    return { head: n.text ? n.text.split('\n')[0].slice(0, 40) : frame ? 'Frame' : 'Note',
      items: [
        { label: frame ? 'Rename' : 'Edit text', key: 'double-click', ...act(() => writeNote(id), locked) },
        ...(frame ? [{ label: 'Fit around what is in it', title: 'The frame takes the size of the nodes in it', ...act(() => { const r = edit.inFrame(here, id, tallOf); if (edit.fitFrame(here, id, r.nodes, r.notes, tallOf)) changed(false); }, locked) }] : []),
        { sep: true },
        { label: frame ? 'Delete the frame' : 'Delete the note', key: 'Del', title: frame ? 'What is in it stays' : '', ...act(() => { if (edit.removeNotes(here, [id])) { picked.delete(id); changed(false); } }, locked) },
      ],
      foot: locked ? null : edit.NOTE_COLOURS.map((c) => ({ label: c, cls: `nc-${c}${c === n.colour ? ' on' : ''}`, title: 'Colour: ' + c, run: () => { if (edit.setNote(here, id, { colour: c })) changed(false); } })) };
  }
  // The wire as the studio inspects it (as reportWire tells it).
  function wireSubject(w) {
    const info = types?.wire(w);
    return { ...outputAt(...w.from), to: w.to, toTitle: def(w.to[0]).title, type: info?.from.type || null, label: info?.from.label || null,
      converts: info?.converts ? { to: info.to.type, how: conversion(info.from.type, info.to.type) } : null };
  }
  function wireItems(i, cx, cy) {
    const w = graph.wires[i];
    if (!w || !def(w.from[0]) || !def(w.to[0])) return null;
    sel.clear(); selWire = i; onSelect(null); draw();
    const s = wireSubject(w), stop = tools.stopFor?.(s), name = isName(w);
    return { head: `${def(w.from[0]).title} → ${def(w.to[0]).title}${s.type ? ' · ' + s.type : ''}`,
      items: [
        { label: 'Inspect the numbers', title: 'What runs through this wire, in the Inspect view', ...act(() => tools.inspect(s), !tools.inspect) },
        { label: name ? 'Show as a line' : 'Show as a name', key: 'W', title: 'A name at its input instead of a long line, or a line again', ...act(() => { selWire = i; flipLook(); }, locked) },
        { label: stop?.on ? 'Do not stop here' : 'Stop here', title: stop?.item ? 'Stop the clock ' + stop.what : stop?.why || 'The clock can stop on an event, a cue or the number of a Value, keys or a Page In', ...act(() => stop.run(), !stop?.item) },
        { sep: true },
        { label: 'Insert node here…', title: 'Add a node in between the two ends', ...act(() => openMenu(cx, cy, { fromOut: true, port: w.from, insert: w }), locked) },
        { label: 'Make Convert node', title: s.converts ? `This wire turns ${s.type} into ${s.converts.to} (${s.converts.how}): make that a Convert node, to change it` : 'Only a wire that is converted to fit its input', ...act(() => insertConvert(i), locked || !s.converts || !library.convert) },
        { sep: true },
        { label: 'Unplug', key: 'Del', ...act(() => { edit.unwire(here, [w]); selWire = null; changed(true); }, locked) },
      ] };
  }
  function portItems(id, port, out, cx, cy) {
    const d = def(id);
    if (!d || port === PLUS) return null;
    if (!sel.has(id)) { sel.clear(); sel.add(id); selWire = null; onSelect(id); draw(); }
    const label = port.startsWith(PORT) ? port.slice(PORT.length) : port;
    if (out) {
      const wires = graph.wires.filter((w) => w.from[0] === id && w.from[1] === port), s = outputAt(id, port);
      return { head: `${d.title} · ${label}${s.type ? ' · ' + s.type : ''}`,
        items: [
          { label: 'Show this output', key: d.out.length > 1 ? '' : 'R', title: 'Show what this output gives on the canvas', ...act(() => (d.out.length > 1 ? setViewOut(id, port) : setView(id))) },
          { label: 'Pin in Inspect', title: 'Keep the numbers of this output in the Inspect view while you look at others', ...act(() => tools.pinOutput(s), !tools.pinOutput) },
          { sep: true },
          { label: 'Add node after…', title: 'A new node wired to this output', ...act(() => openMenu(cx, cy, { fromOut: true, port: [id, port] }), locked) },
          { sep: true },
          { label: wires.length > 1 ? `Unplug all ${wires.length}` : 'Unplug all', ...act(() => { edit.unwire(here, wires); changed(true); }, locked || !wires.length) },
        ] };
    }
    const w = graph.wires.find((x) => x.to[0] === id && x.to[1] === port);
    return { head: `${d.title} · ${label}`,
      items: [
        { label: 'Go to the source node', title: w ? 'Select ' + def(w.from[0])?.title + ' and bring it into view' : 'Nothing is wired in', ...act(() => { const n = graph.nodes[w.from[0]], r = root.getBoundingClientRect(); pickOnly(w.from[0]); view.x = r.width / 2 - (n.x + W / 2) * view.k; view.y = r.height / 2 - (n.y + 40) * view.k; draw(); }, !w) },
        { sep: true },
        { label: 'Add node before…', title: w ? 'A new node in between what comes in and this input' : 'A new node wired into this input', ...act(() => openMenu(cx, cy, w ? { fromOut: true, port: w.from, insert: w } : { fromOut: false, port: [id, port] }), locked) },
        { sep: true },
        { label: 'Unplug', ...act(() => { edit.unwire(here, [w]); changed(true); }, locked || !w) },
      ] };
  }
  // The row below the add menu on the empty canvas.
  function canvasRow(cx, cy) {
    const p = toWorld(cx, cy);
    return [
      { label: 'Paste here', key: 'Ctrl V', title: 'What you copied, at this place', ...act(() => pasteAt(p), locked || !clipboard) },
      { label: 'Note', key: 'N', title: 'A note at this place', ...act(() => addNote('note', p), locked) },
      { label: 'Frame', key: 'G', title: 'A frame here, or around what is selected', ...act(() => addNote('frame', p), locked) },
      { label: 'Tidy', key: 'L', title: 'Lay the nodes out in columns', ...act(tidy, locked) },
      { label: 'Fit view', key: 'F', title: 'The whole graph in view', ...act(() => fit()) },
      // (over the picture behind the graph: the shape under the mouse, as Ctrl + click takes it: studio/gizmo.js)
      ...(tools.shapeHere?.(cx, cy) || []),
    ];
  }
  function pasteAt([x, y]) {
    if (!clipboard || locked) return;
    const what = JSON.parse(clipboard), xs = [...Object.values(what.nodes || {}), ...(what.notes || [])];
    if (!xs.length) return;
    const dx = Math.round(x - Math.min(...xs.map((n) => n.x))), dy = Math.round(y - Math.min(...xs.map((n) => n.y)));
    const made = edit.pasteNodes(here, what, dx, dy), notes = edit.pasteNotes(here, what, dx, dy);
    sel.clear(); made.forEach((id) => sel.add(id)); notes.forEach((id) => picked.add(id)); selWire = null;
    onSelect(sel.size === 1 ? [...sel][0] : null);
    changed(made.length > 0);
  }
  // What a right click at this element means.
  function contextOf(e) {
    const t = e.target, cx = e.clientX, cy = e.clientY;
    if (t.closest('.addmenu, .minimap, .nedit')) return null;
    if (!menu.hidden) closeMenu();
    hideTip();
    const port = t.closest('.port'), node = t.closest('.node'), hit = t.closest('.hit'), note = t.closest('[data-note]');
    if (port?.dataset.node) return portItems(port.dataset.node, port.dataset.port, port.classList.contains('out'), cx, cy);
    if (node?.dataset.id && graph.nodes[node.dataset.id]) return nodeItems(node.dataset.id);
    if (hit) return wireItems(+hit.dataset.wire, cx, cy);
    if (note?.dataset.note && graph.notes?.[note.dataset.note]) return noteItems(note.dataset.note);
    if (locked) return { head: 'This level', items: [], foot: [canvasRow(cx, cy)[4]] };
    openMenu(cx, cy, null, null, canvasRow(cx, cy));
    return null;
  }
  onMenu(root, contextOf);
  // The keys work as soon as the cursor is over the graph, without a click first.
  root.addEventListener('pointerenter', () => { if (!document.activeElement || document.activeElement === document.body) root.focus({ preventScroll: true }); });
  const setCutting = (on) => { cutting = on; root.classList.toggle('cutting', on); };
  root.addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'y') setCutting(false); });
  root.addEventListener('blur', () => setCutting(false));
  root.addEventListener('keydown', (e) => {
    if (e.target !== root) return;
    lastClick = { id: null, at: 0 }; // a click, a key and a click are no double click
    const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
    const spot = () => { const r = root.getBoundingClientRect(), inside = mouse.x > r.left && mouse.x < r.right && mouse.y > r.top && mouse.y < r.bottom; return [inside ? mouse.x : r.left + 80, inside ? mouse.y : r.top + 60]; };
    if (e.key === 'Tab' && e.shiftKey && onLibrary) onLibrary();
    else if (e.key === 'Tab') openMenu(...spot());
    else if (e.key === 'Escape') { if (inModel() && shown() && graph.nodes[shown()] && !def(shown())?.sink) setView(shown(), { step: true }); /* (a step of the strip shown: the whole model first) */ else if (sel.size || picked.size || selWire != null) { sel.clear(); selWire = null; onSelect(null); draw(); } else if (path.length) leave(); } // let go of the selection (and its handles on the canvas); with nothing selected, back out of a subnet
    else if (e.key === 'Delete' || e.key === 'Backspace') remove();
    else if (mod && key === 'd') { copy(); paste(); }
    else if (mod && key === 'c') copy();
    else if (mod && key === 'v') paste();
    else if (mod && key === 'a') { Object.keys(graph.nodes).forEach((id) => sel.add(id)); Object.keys(graph.notes || {}).forEach((id) => picked.add(id)); onSelect(null); draw(); }
    else if (mod && key === 'g') collapse();
    else if (mod) return;
    else if ((key === 'i' || e.key === 'Enter') && sel.size === 1 && opens([...sel][0])) enter([...sel][0]);
    else if (key === 'u' && path.length) leave();
    else if (key === 'y' && e.shiftKey) { if (!e.repeat && !cutting && sel.size === 1) swap([...sel][0]); }
    else if (key === 'y') setCutting(true);
    else if (key === 'f') fit();
    else if (key === 'g' && cameraKey()) return; // the floor grid: studio.js answers it
    else if (key === 'g' || key === 'n') addNote(key === 'g' ? 'frame' : 'note', toWorld(...spot()));
    else if (key === 'l') tidy();
    else if (key === 'w' && selWire != null) flipLook();
    else if ((key === 'v' || key === 'r') && sel.size === 1) setView([...sel][0]);
    else if ((key === 'q' || key === 'b') && sel.size) toggleBypass([...sel]);
    else if (key === 't' && sel.size) toggleFold([...sel]);
    else if (QUICK[e.key] && !mod && !e.altKey && quickMath(QUICK[e.key])) { /* done */ }
    else return;
    e.preventDefault();
  });
  let wantFit = false; // set while the editor has no size yet (hidden)
  new ResizeObserver(() => { if (wantFit && root.clientWidth) { wantFit = false; fit(); } else draw(); }).observe(root);

  return {
    // What set does to a graph before it shows it (the port names of an older graph, the ground the page once wrote, the
    // room of the pictures), without showing it: the studio sends the first graph it opens to the page in this form,
    // before the editor draws it (studio.js openStart), so both have the same graph. set does it again: nothing changes.
    prepare(g) { prepared(g); },
    set(g, keepView = false) {
      whole = g;
      editing = null; lastClick = { id: null, at: 0 };
      prepared(whole);
      // The same place in the new graph (after undo), or the top when it is gone.
      const before = path.join(PATH);
      let p = keepView ? [...path] : [];
      while (p.length && !levelAt(whole, p, library)) p.pop();
      setLevel(p); views.length = p.length;
      if (p.join(PATH) !== before) { pictures.clear(); sel.clear(); }
      graph.wires.forEach((w) => edit.showPort(here, w.to));
      for (const id of [...sel]) if (!graph.nodes[id]) sel.delete(id);
      for (const id of [...picked]) if (!graph.notes?.[id]) picked.delete(id);
      selWire = null;
      if (keepView && p.join(PATH) === before) draw(); else { wantFit = !root.clientWidth; fit(); }
      onSelect(sel.size === 1 ? [...sel][0] : null);
      onPath(crumbs());
    },
    get graph() { return graph; },   // the level that is shown
    get whole() { return whole; },
    // Where the shown level is: the path of subnets, as ids and as titles, the
    // prefix its nodes have in the runtime, and the subnet node around it.
    get level() { return { path: [...path], titles: crumbs(), prefix, owner, locked }; },
    saveMine, minePicture, exportMine, importMine, syncLinked, detach, mineCount: () => savedNodes().length, def, enter, leave, collapse, makeEditable, promote, promoted, endPort, panel, savePreset,
    opens,
    togglePort, link, openDrive, pullKeys, numbers, conductor,
    // Inside a Model: a step of its trunk to another place (the strip at the bottom, modelstrip.js).
    moveStep(id, to) { const done = edit.moveStep(here, id, to); if (done) changed(true); return done; },
    addPart(node, how) { const done = edit.addPart(here, node, how); if (done) changed(true); return done; },
    // Parts made together (a picture, modelspace.js): the ones "gone" out first, then each of "list" ([{ node, how }]),
    // all of it one step back. Gives the ids made.
    swapParts(gone, list) {
      if (here.locked || here.owner?.kind !== 'model') return [];
      const ids = gone.filter((id) => graph.nodes[id]);
      if (ids.length) edit.removeNodes(here, ids);
      const made = [];
      for (const { node, how } of list) { const done = edit.addPart(here, node, how); if (!done) break; made.push(done.id); }
      if (ids.length || made.length) changed(true);
      return made;
    },
    mapPart(part, type, params) { if (here.locked || here.owner?.kind !== 'model') return null; const id = edit.mapPart(here, part, type, params); if (id) changed(true); return id; },
    addPose() { if (here.locked || here.owner?.kind !== 'model') return null; const had = Object.keys(graph.nodes).length, id = edit.addPose(here); if (id && Object.keys(graph.nodes).length !== had) changed(true); return id; },
    addClay() { const done = edit.addClay(here); if (done) changed(true); return done; },
    // A behaviour of a pin of a Model (behave.js: addBehaviour, pullKeys, removeBehaviour), as one step back undoes it.
    behave(name, ...args) { if (here.locked || here.owner?.kind !== 'model' || !['addBehaviour', 'pullKeys', 'removeBehaviour', 'removePin'].includes(name)) return null; const done = behave[name](here, ...args); if (done) changed(true); return done; },
    // Every node of the whole graph that takes a field at the middle where it could per pixel: read it per pixel (one step back undoes it).
    fieldsPerPixel() { const ids = edit.fieldsPerPixel(edit.levelOf(whole, [], library)); if (ids.length) changed(true); return ids; },
    // A wire from an output of this level into a slider, as dropping it there does (the channels of Motion).
    wireTo(from, to) { const done = connect(from, to); if (done) changed(true); return !!done; },
    shownIds,
    get selected() { return sel.size === 1 ? [...sel][0] : null; },
    get selection() { return [...sel]; },
    get pickedNotes() { return [...picked]; },
    get shown() { return shown(); },
    cameraKey,
    isIdle: (id) => idle.has(id),
    // What is wrong, as [{ node, message }] with node an id of the flat graph ([] clears it). Gives the ones that were found.
    flag(list) {
      const next = list.map(({ node, message, soft, fix }) => { const loc = locate(node); return loc && { ...loc, flat: node, message, ...(soft ? { soft } : {}), ...(fix ? { fix } : {}) }; }).filter(Boolean);
      if (JSON.stringify(next) !== JSON.stringify(wrong)) { wrong = next; draw(); }
      return wrong;
    },
    // What is wrong with a node of this level, or with a node inside it.
    wrongAt: (id) => wrongHere.get(id) || [],
    flatOf: (id) => (graph.nodes[id] ? mine(id) : []), // its names in the running graph
    // Is this node of the flat graph the node id of this level, or inside it?
    holds: (id, flat) => mine(id).includes(flat),
    // Go to one of them: its level, the node in the middle and selected.
    reveal(i = 0) {
      const loc = wrong[i];
      if (!loc) return;
      if (loc.path.join(PATH) !== path.join(PATH)) goTo(loc.path);
      this.focus(loc.id);
      root.focus({ preventScroll: true });
    },
    // A place of the shown level, from the screen and to it (the cursors of others in a live room, room.js).
    worldAt: (cx, cy) => toWorld(cx, cy),
    screenAt(x, y) { const r = root.getBoundingClientRect(); return [r.left + view.x + x * view.k, r.top + view.y + y * view.k]; },
    // Where a node is on screen, for what the studio hangs next to it.
    rectOf(id) {
      const n = graph.nodes[id], d = def(id);
      if (!n || !d) return null;
      const r = root.getBoundingClientRect(), left = r.left + view.x + n.x * view.k, top = r.top + view.y + n.y * view.k;
      return { left, top, right: left + W * view.k, bottom: top + height(d, n) * view.k };
    },
    // The small pictures: one bitmap of cols × cols tiles, ids row by row.
    // The ids are the names of the flat graph; every node of this level takes
    // the tile that stands for it (tileOf).
    thumbs({ bitmap, ids, cols, tile: [tw, th] }) {
      const before = tiles.join();
      tiles = ids;
      if (showThumbs) for (const id of Object.keys(graph.nodes)) {
        const i = ids.indexOf(tileOf(id));
        if (i < 0 || waves(def(id))) continue;
        const c = picture(id);
        if (c.width !== tw || c.height !== th) { c.width = tw; c.height = th; }
        c.getContext('2d').drawImage(bitmap, (i % cols) * tw, Math.floor(i / cols) * th, tw, th, 0, 0, tw, th);
      }
      bitmap.close?.();
      if (peek?.own && !tip.hidden) copyPeek();
      if (before !== tiles.join() || [...layer.querySelectorAll('.node.pictured.blank')].some((n) => ids.includes(tileOf(n.dataset.id)))) draw();
    },
    peeked,
    // How the wires are drawn: { quiet: names and cables, corner: straight with corners }.
    setWires(how) { if (quiet !== !!how.quiet || corner !== !!how.corner) { quiet = !!how.quiet; corner = !!how.corner; draw(); } },
    // The nodes of this level that hold a graph, the largest first: [{ id, title, count }].
    get networks() { return Object.keys(graph.nodes).filter((id) => def(id) && opens(id)).map((id) => ({ id, title: def(id).title, count: sizeOf(id) })).sort((a, b) => b.count - a.count); },
    setMap(on) { if (mapped !== !!on) { mapped = !!on; drawMap(); } },
    addNote: addNoteHere,
    setThumbs(on) { if (showThumbs !== !!on) { showThumbs = !!on; draw(); } },
    setPlaying(on) { if (playing !== !!on) { playing = !!on; root.classList.toggle('flowing', playing); } },
    // Add a node from outside (the library): at a place on screen when that
    // lies in the editor, else in the middle of what is in view.
    add(type, cx, cy) {
      const r = root.getBoundingClientRect();
      if (!addable(type)) return null;
      const inside = cx > r.left && cx < r.right && cy > r.top && cy < r.bottom;
      let [x, y] = inside ? toWorld(cx, cy) : toWorld(r.left + r.width / 2, r.top + r.height / 2);
      x -= W / 2; y -= HEAD;
      // In the middle there may be a node already: go down until there is room.
      while (!inside && Object.values(graph.nodes).some((n) => Math.abs(n.x - x) < W + 10 && Math.abs(n.y - y) < 130)) y += 140;
      const id = edit.addNode(here, type, x, y);
      onNew(graph.nodes[id]);
      edit.addPair(here, id);
      const from = edit.feed(here, id, sel.size === 1 ? [...sel][0] : null);
      if (from && !inside) { graph.nodes[id].x = graph.nodes[from].x + W + 60; graph.nodes[id].y = graph.nodes[from].y; } // next to what it shows
      pickOnly(id);
      changed(true);
      root.focus({ preventScroll: true });
      return id;
    },
    // A new node behind an output of one of this level, wired from it, under the others that are wired there already.
    addBehind(from, out, type, input, params = null) {
      const n = graph.nodes[from];
      if (!n || !addable(type) || locked) return null;
      const there = graph.wires.filter((w) => w.from[0] === from && w.from[1] === out).map((w) => graph.nodes[w.to[0]]).filter(Boolean);
      const y = there.length ? Math.max(...there.map((q) => q.y + hOf(Object.keys(graph.nodes).find((k) => graph.nodes[k] === q)))) + 24 : n.y;
      const id = edit.addNode(here, type, n.x + W + 60, y, params);
      edit.connect(here, [from, out], [id, input]);
      pickOnly(id);
      changed(true);
      return id;
    },
    // Colour the nodes by their share of the work: { id: share } or null.
    // The shares come by the names of the flat graph; a subnet shows the sum of what is inside it.
    // card: what the picture takes on the video card in ms, when that is measured (else 0: the shares are a guess).
    // What the Directors and Events did (the page says so a few times a second): flashes and the lit state.
    signals(m) { heard = m; applySignals(); },
    // What keeps memory, by the names of the flat graph (the page says so when it has built: "memory" in its state).
    setMemory(list) { const next = list ? new Set(list) : null; if (JSON.stringify(list || null) === JSON.stringify(memory ? [...memory] : null)) return; memory = next; drawMemory(); },
    hasMemory: () => !!memory?.size,
    // What moves and why, as the page built it: { flat id: why } of the nodes that move, and every flat id it built.
    setMoves(why, all) { const next = why ? { why, all: Object.fromEntries((all || []).map((k) => [k, 1])) } : null; if (JSON.stringify(next) === JSON.stringify(motionOf)) return; motionOf = next; draw(); },
    // The cooked mesh nodes (the page says so with its stats): "cooking" while one cooks, its time in the cost lens (Perf)
    // when it took 30 ms or more, and which meshes it takes as a still copy.
    freeze: (id) => freeze(id), // (Freeze or Refresh of the menu of a node; for tools)
    setCooks(list, lens = false) {
      const next = new Map(list.map((x) => [x.auto ? x.owner : x.node, { cooking: x.cooking, ms: x.ms, still: x.still, stillIds: x.stillIds, left: x.left, tris: x.tris, from: x.from, ...(x.auto ? { auto: true, live: x.live, slots: !!x.slots } : null) }]));
      if (lens === cookLens && JSON.stringify([...next]) === JSON.stringify([...cooked])) return;
      cooked = next; cookLens = lens; draw();
    },
    // How long the kernels of each node took to build (flat ids -> ms, cost.js built), with the cost lens on; null: none.
    setBuild(ms) {
      const flat = ms ? Object.fromEntries(Object.entries(ms).filter(([, v]) => v >= 1).map(([k, v]) => [k, Math.round(v / 10) * 10])) : null;
      buildLeast = Math.max(BUILD_SHOWN, BUILD_PART * Object.values(flat || {}).reduce((a, b) => a + b, 0));
      if (JSON.stringify(flat) === JSON.stringify(buildFlat)) return;
      buildFlat = flat; draw();
    },
    setLoad(shares, card = 0) {
      // A measured time is never twice the same: only a change that says something draws the nodes again.
      const near = (a, b) => Math.abs(a * card - b * loadCard) <= Math.max(0.02, 0.1 * b * loadCard);
      if (card && loadCard && shares && loadFlat && Object.keys({ ...shares, ...loadFlat }).every((k) => near(shares[k] || 0, loadFlat[k] || 0))) return;
      if (card === loadCard && JSON.stringify(shares) === JSON.stringify(loadFlat)) return;
      loadFlat = shares; loadCard = card; draw();
    },
    // Select a node and bring it into view. A name of the flat graph leads to
    // the node of this level it belongs to.
    focus(id) {
      if (!graph.nodes[id]) id = Object.keys(graph.nodes).find((k) => mine(k).includes(id));
      const n = graph.nodes[id];
      if (!n) return;
      sel.clear(); sel.add(id); selWire = null; onSelect(id);
      const r = root.getBoundingClientRect();
      view.x = r.width / 2 - (n.x + W / 2) * view.k; view.y = r.height / 2 - (n.y + 40) * view.k;
      draw();
    },
    // For "Go to the node that made this" (pixelnode.js): what the picture comes from (what goes into the shown Output,
    // or the first output of the displayed node), and the inputs of a node that a field comes in by.
    pixelStart() {
      const s = shown(), d = s && def(s);
      if (!d) return null;
      if (d.sink) { const w = graph.wires.find((x) => x.to[0] === s && !x.to[1].startsWith(PORT) && def(x.from[0])); return w ? outputAt(...w.from) : null; }
      const o = outs(d, graph.nodes[s])[0];
      return o ? outputAt(s, o) : null;
    },
    fieldInputs(id) {
      return (def(id)?.in || []).map((p) => { const w = graph.wires.find((x) => x.to[0] === id && x.to[1] === p.name); return w && def(w.from[0]) && { name: p.name, ...outputAt(...w.from) }; })
        .filter((x) => x && ['mono', 'vector', 'color'].includes(x.type));
    },
    // The first output of a node, to look at; null when it has none.
    outputOf(id) { const d = def(id), out = d && outs(d, graph.nodes[id])[0]; return out ? outputAt(id, out) : null; },
    // The way a field goes through a node, for the probe (now.js): from where it begins, through the first input that
    // is wired of every node, and on to where it is shown. [{ id, out, title, type, flat }]
    chainOf(id, out, most = 8) {
      const field = (i, o) => ['mono', 'vector', 'color'].includes(types?.out(i, o)?.type), port = (w) => !w.to[1].startsWith('p:');
      const item = (i, o) => ({ id: i, out: o, title: graph.nodes[i].name || graph.nodes[i].title || def(i).title, type: types?.out(i, o)?.type, flat: flatOut(prefix, graph, i, o, library) });
      const back = [], on = [item(id, out)], met = new Set([id]);
      const up = (i) => { for (const p of def(i)?.in || []) { const w = graph.wires.find((x) => x.to[0] === i && x.to[1] === p.name); if (w) return def(w.from[0]) && field(...w.from) && !met.has(w.from[0]) ? w : null; } return null; };
      for (let w = up(id); w && back.length < most; w = up(w.from[0])) { met.add(w.from[0]); back.unshift(item(...w.from)); }
      const goal = shown(), leads = (i, seen = new Set()) => i === goal || !seen.has(i) && (seen.add(i), graph.wires.some((w) => w.from[0] === i && port(w) && leads(w.to[0], seen)));
      for (let at = [id, out]; on.length < most;) { // where more than one wire leaves: the one that leads to what is shown
        const w = graph.wires.filter((x) => x.from[0] === at[0] && x.from[1] === at[1] && port(x) && def(x.to[0])).sort((a, b) => leads(b.to[0]) - leads(a.to[0]))[0], o = w && def(w.to[0]).out[0];
        if (!o || met.has(w.to[0]) || !field(w.to[0], o)) break;
        met.add(w.to[0]); on.push(item(w.to[0], o)); at = [w.to[0], o];
      }
      const all = [...back, ...on], start = Math.max(0, Math.min(back.length - 3, all.length - most)); // too long: the part around this node
      return all.slice(start, start + most);
    },
    // Set a parameter of a node named by its name in the running graph (the way out a hint offers): to its level first.
    setFlat(flat, key, value) {
      const loc = locate(flat);
      if (!loc || locked) return false;
      if (loc.path.join(PATH) !== path.join(PATH)) goTo(loc.path);
      if (!edit.setParam(here, loc.id, key, value)) return false;
      changed(true);
      return true;
    },
    // Go to a node by its name in the running graph, also on another level.
    goToFlat(flat) {
      const loc = locate(flat);
      if (!loc) return;
      if (loc.path.join(PATH) !== path.join(PATH)) goTo(loc.path);
      this.focus(loc.id);
    },
    // As a click on the node does: the graph stays where it is.
    select(id) { if (!graph.nodes[id]) return; sel.clear(); sel.add(id); selWire = null; onSelect(id); draw(); },
    deselectWire() { if (selWire != null) { selWire = null; draw(); } },
    // As Escape or a click on nothing does: let go of the nodes, notes and wire that are selected (studio/away.js).
    deselect() { if (sel.size || picked.size || selWire != null) { sel.clear(); picked.clear(); selWire = null; onSelect(null); draw(); } },
    // Does this node (an Adjust node) work on points now? Its panel then shows which number of them.
    onPoints: (id) => !!graph.nodes[id] && takesIt(def(id)?.in[0]?.takes, 'points') && levelTypes().into(id, def(id).in[0].name)?.type === 'points',
    // Does a volume go into a node that takes one besides a picture (a Cache)?
    looksOf, looks,
    // The type that goes into the first input of a node (its parameters with "onType" and "offType": seenFor in types.js).
    typeIn: (id) => (graph.nodes[id] && def(id)?.in[0] ? levelTypes().into(id, def(id).in[0].name)?.type ?? null : null),
    onVolume: (id) => !!graph.nodes[id] && takesIt(def(id)?.in[0]?.takes, 'volume') && levelTypes().into(id, def(id).in[0].name)?.type === 'volume',
    nodeMenu: (id, only) => nodeItems(id, only),
    draw, fit, frameBeyond, beyondCount: () => beyondCount(), inModel: () => inModel(), tidy, openMenu, palette, closePalette: closeMenu, get paletteOpen() { return !menu.hidden; }, stock, add, toggleFav, ghost, addChain, keepChain, saved: savedNodes, get subject() { const id = alone(); return id && { id, node: graph.nodes[id], seen: seen(here, id, library) }; }, get locked() { return locked; }, follows, recent: () => stored(RECENT), favourites: () => stored(FAVS), isFav: (type) => stored(FAVS).includes(type), setView, setViewOut, setCamera, toggleBypass, setWhy, toggleFold,
  };
}
