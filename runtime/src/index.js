// bbops live — the runtime.
//
//   import { mount } from 'bbops-live';
//   const live = await mount({ feature: 'flow' });
//
// The page gives elements a role (data-live="obstacle", see ROLES.md). This
// script measures every frame where those elements are, draws a mask of them
// and runs a feature on the GPU, on a canvas behind the page. The text stays
// plain HTML.
//
// Fallback order:
//   1. WebGPU
//   2. WebGL2, with the same kernels
//   3. nothing: the page just keeps working, <html> gets class "live-none"
// With reduced motion (prefers-reduced-motion), or when the device cannot
// keep up, it becomes a still image that still follows the layout.

import { connectOsc, oscName } from './core/osc.js';
import { createScreens } from './core/screens.js';
import { createStill } from './core/still.js';
import { createSteady } from './core/steady.js';
import { linesAgain, noteLines } from './graph/textoncurve.js';
import { pane, viewOf } from './core/pane.js';
import { keysToCanvas as cmToCanvas } from './graph/modelcm.js';
import { DT, P_COUNT, compile, packCommon } from './core/dialect.js';
import { eachNames, isProject, mainGraph, mainOf, readProject, showComps } from './graph/project.js';
import { dress, readStyle, useMode } from './graph/style.js';
import { readRoles, signatures, createMask, pageIsLight } from './core/roles.js';
import { createInput } from './core/input.js';
import { createTaker, takeOf } from './core/take.js';
import { createSimCache } from './core/simcache.js';
import { midiReads } from './core/midiname.js';
import { TABLE_W, tableRows, valueAt } from './graph/tracks.js';
import { createDelays } from './graph/delay.js';
import { mixAt, springStep } from './graph/states.js';
import { createScenes, restAtStart } from './graph/scenes.js';
import { workRest } from './graph/worklight.js';
import { createSpaces } from './graph/spacelog.js';
import { numbersOf, piecesOf, pointsOf, reachOf as farOf, readNumbers } from './graph/blendspace.js';
import { createAreas, screen as looked, spreadRepeats } from './graph/layout.js';
import { createModes } from './graph/modes.js';
import { cssOf } from './graph/tokens.js';
import { createMenus, hearMenus } from './graph/menu.js';
import { createHtmls } from './graph/html.js';
import { createDirectors, laterOf, reachOf } from './graph/director.js';
import { namesHeard } from './graph/event.js';
import { createVars } from './graph/vars.js';
import { createSayLogs } from './graph/says.js';
import { createRenewal } from './graph/flowing.js';
import { anySeed, seedOf, spreadSeeds } from './graph/vary.js';
import { createClocks } from './graph/clocks.js';
import { idleHand } from './core/idle.js';
import { together } from './core/beside.js';
import { withRemedy } from './graph/remedy.js';
import { flow } from './features/flow.js';
import { smoke } from './features/smoke.js';
import { spread } from './features/spread.js';
import { upscaleOf, insideOf, drawsLines, GOVERNOR_UPSCALE } from './core/upscale.js';
import { createPics } from './core/pics.js';
import { smoothPlace, STILL_SAMPLES } from './core/smooth.js';
import { createSfx } from './core/sfx.js';
import { PER_LAYER, layerName, layerOf } from './core/letterlayers.js';
import { tiltOf } from './graph/tilt.js';

export const CONTRACT = '0.1'; // version of the roles contract in ROLES.md
export const features = { flow, smoke, spread };

// ms after the last change: the Work Light, and the picture at half size; and how many pictures the real light settles
// for after it, then it rests (see work)
const WORK_LIGHT = 300, WORK_HALF = 120, WORK_SETTLE = 64;
const SETTLE_AGAIN = 150; // simulation steps before a new still image after a layout change
const backends = {
  webgpu: () => import('./core/webgpu.js'),
  webgl2: () => import('./core/webgl2.js'),
};

// graph.detail: the size of a grid cell in CSS pixels, and the part of the
// screen's pixels the picture is drawn at.
export const DETAIL = { draft: { cell: 4, scale: 0.5 }, normal: { cell: 3, scale: 0.75 }, fine: { cell: 2, scale: 1 }, finest: { cell: 1, scale: 1 } };

let current = null;
let pageOptions = {}; // what the page last asked for; the studio starts from it

const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
function setParam(opt, k, v, quiet = false) {
  if (!(k in opt)) { if (!quiet) console.warn(`bbops live: unknown parameter "${k}"`); return false; }
  if (Array.isArray(opt[k])) {
    const c = typeof v === 'string' ? (/^#[0-9a-f]{6}$/i.test(v.trim()) ? hex(v.trim()) : v.split(',').map(Number)) : v;
    if (!Array.isArray(c) || c.length !== 3 || c.some((x) => !Number.isFinite(x))) { console.warn(`bbops live: "${k}" needs a colour like #ffaa33`); return false; }
    opt[k] = c;
  } else {
    const n = typeof v === 'number' ? v : parseFloat(v);
    if (!Number.isFinite(n)) { console.warn(`bbops live: "${k}" needs a number`); return false; }
    opt[k] = n;
  }
  return true;
}

// options
//   feature    'flow' | 'smoke' | 'spread', or a feature object      (none: without a graph, an empty graph)
//   quality    'auto' | 'low' | 'high' | 'ultra'                      ('auto')
//              'ultra' is for a render: every picture shown is exactly the next
//              step and nothing is turned down, so it may run slower than time
//   params     numbers and colours of the feature, by name
//   values     what the graph publishes (its panel, graph/published.js), by the names on the panel: a choice or a text
//              that has to be built goes in here; numbers can as well
//   into       an element or a selector to run in, instead of the whole window: its size is the canvas
//   format     '1920x1080': the canvas the graph was made on. It then looks the same at every size: the page shows that
//              canvas larger or smaller, and only its shape follows the page (core/pane.js). 'x1080': the same, for a graph
//              that was made as wide as the screen (Fit in the studio). 'fit': a pixel of the graph
//              is a pixel of the page. Without it: what the shown Output says, then the main comp of the file, else 'fit'
//   layer      'behind' (under the content) | 'front' (over it)       ('behind')
//   tone       'auto' | 'dark' | 'light': draw as light or as ink     ('auto')
//   backend    'auto' | 'webgpu' | 'webgl2' | 'none'                  ('auto')
//   still      true: always a still image
//   paused     true: no frames until run() is called
//   hold       true: start with the clock stopped (see setPaused)
//   urlParams  true: let ?q=, ?backend=, ?still=1, ?steps=1 (at most that many steps of the clock for each picture,
//              where it is otherwise up to 4 when the pictures come slowly) and feature parameters
//              in the address override the above (for testing)
//   src        address of a preset file saved by the studio (*.live.json).
//              Its feature, quality and params win over the ones given here.
//   edit       with src: a function that gets the project as it was read and gives the one to run (a page that
//              switches parts of itself off to measure them, home/graph/index.html ?off=)
//   graph      a graph of nodes instead of a feature (see graph/compile.js);
//              a preset file made with nodes carries one
//   style      colours and kinds of type with a name, for the nodes of the graph and its comps (graph/style.js); a file
//              of a project brings its own. Its values are also there for the CSS of the page, as --live-<name>
//   mode       the mode of that style to begin with, such as 'night' (a Style Mode node goes to one while it runs)
//   seed       the seed of the project: another number is another draw of everything that is left to chance (graph/vary.js).
//              A file of a project brings its own; 'new' is another one every time the page opens
//   fresh      true: the same as 'new' (a file can say so itself). A render always takes the seed there is
//   previews   true: a graph also builds a small picture of every node, for
//              the studio (see thumbs())
//   awake      names of numbers ('n1_contrast') that a graph keeps in its kernels although it says nothing about
//              them: the sliders the studio is at (see "together" in graph/nodes.js)
//   stale      a function: when it says true, this mount is not done (a newer one has overtaken it). It is asked
//              before the kernels are built and again after
//   later      true: what only the studio needs (the small pictures) may come after the picture
//   gently     true: the kernels go to the browser one per picture, beside a graph that runs (a quiet build of the studio)
//   floor      true: while a graph shows a Camera, the floor grid of the studio
//              is drawn in the picture (see graph/floor.js)
//   offline    true: for a render. Nothing runs by itself (no frames of the
//              browser, no governor, no still image for reduced motion): the
//              caller steps with step() and takes each picture with it.
//   pixelRatio with offline: pixels of the picture per CSS pixel of the page,
//              instead of what the screen and the quality make of it
//   onLost     a function: when the GPU takes the device away, the picture is removed and this is called (with the
//              name of the backend) instead of the two tries of its own. The page then mounts again when it wants
//   keep       true: a graph that replaces a running graph takes over what
//              its blocks and solvers held, for every node that is still the
//              same kind of thing (the studio asks for this when a wire or a
//              node changes, so a simulation does not start again from nothing)
// One mount at a time: a second one that starts while the first is still
// building would find nothing running, and could not take over its memory.
let mounts = Promise.resolve();
export function mount(options = {}) {
  const done = mounts.then(() => (options.stale?.() ? current : mountNow(options)));
  mounts = done.catch(() => {});
  return done;
}
// The quality: the target a graph is made for, or what fits the device.
const coarseNow = () => matchMedia('(pointer: coarse)').matches;
function levelOf(options, qs = new URLSearchParams(options.urlParams ? location.search : ''), coarse = matchMedia('(pointer: coarse)').matches) {
  const asked = qs.get('q') || options.quality || 'auto';
  return ['low', 'high', 'ultra'].includes(asked) ? asked : coarse || (!options.offline && (slowDevice() || webByGraph(options))) ? 'low' : 'high';
}
// A graph that says "level: 'web'" plays at the Web level on "auto", on every device: one whose Desktop look is hardly
// another, and that a laptop should not first have to find too slow (a heavy example on the home). Asked otherwise
// (?q=, the target of the studio, a render) it plays as asked.
const webByGraph = (options) => options.graph?.level === 'web';
// A computer whose governor once had to go to the Web level for a graph on "auto" (see govern): it begins there from
// then on, for a while, so a laptop does not have to find it out again on every page. Forgotten after a month.
const SLOW_KEY = 'bbops-live:slow-device', SLOW_DAYS = 30;
// Once it went there on this page, it stays there on this page, so the studio does not go to and fro between the two
// levels with every change. A page at the Web level by memory that runs fast after all forgets it, for the next page.
let slowHere = false;
function slowDevice() {
  if (slowHere) return true;
  try { const at = +localStorage.getItem(SLOW_KEY); return at > 0 && Date.now() - at < SLOW_DAYS * 864e5; } catch { return false; }
}
// When the person last did something here: a hand on the page, or the host saying they act (the event "bbops-acted": the
// studio sends it while a hand is on its panels, runtime/src/studio.js). On a first visit, when the governor finds this
// device too slow for the Desktop level, the build again at the Web level waits until they have been still for
// STILL_MS (at most STILL_MOST): the driver cannot stop a kernel it has begun, so a workspace or an edit they ask for in
// the meantime would wait behind it (the jar on a weak laptop, 30 Dec 2026). What they ask meanwhile is built at the
// Web level already (slowDevice), and the build again is dropped. A second visit begins at the Web level and never gets here.
let actedAt = -1e9;
const STILL_MS = 3000, STILL_MOST = 30000;
if (typeof addEventListener === 'function') for (const t of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'bbops-acted']) addEventListener(t, () => { actedAt = performance.now(); }, { capture: true, passive: true });
function rememberSlow(slow = true) {
  if (slow) slowHere = true;
  try { if (slow) localStorage.setItem(SLOW_KEY, String(Date.now())); else localStorage.removeItem(SLOW_KEY); } catch { /* a page without storage finds it out each time */ }
}
// Less to simulate (see govern): the share of the points, the smoke and the cloth that the governor came to for a
// graph. On this page by the simulations it has (their node ids), so the studio does not have to find it out again after
// every change; on this computer for 30 days by those and the number of nodes, so a laptop does not find it out again on
// every visit to the same demo (forgotten when that demo runs fast with it). ?points=0.5 asks it by hand.
// On this page a share counts for a graph whose number of nodes is within a few of the one it was found for: an edit
// keeps it (and moves the count along), another work with simulations of the same ids does not get it (12 examples
// have just "b:pointsbegin"; the governor finds out again for them). work (mount option work, the studio says which
// work the canvas shows): the share is that work's, so another work with the same simulations never gets it.
const pointsHere = new Map(), HERE_NEAR = 3, FEWER_KEY = 'bbops-live:fewer', SIM_TYPES = ['fluid3d', 'pointsbegin', 'smoke3d', 'cloth'];
function simKey(graph, work = '') {
  const ids = [];
  (function walk(g, at) { for (const [id, n] of Object.entries(g?.nodes || {})) { if (SIM_TYPES.includes(n.type)) ids.push(at + id + ':' + n.type); if (n.graph) walk(n.graph, at + id + '/'); } })(graph, '');
  const k = ids.sort().join(',');
  return k && work ? `${work}|${k}` : k;
}
// What else the governor built a graph down to on this page, beside fewer points: a coarser skin (weblimits.js
// coarserSkins) and one substep for a fluid (oneStepFluids). A build that the studio asks for again (a slider, the
// small pictures on the nodes) keeps them, as it keeps the share of points (same key, same few nodes either way); before,
// it built them fine again and the governor had to find it all out again: on the small Radeon a studio build that
// started before the step took 50 s and dropped it, so a fluid came to one substep only after 150 s (31 Dec 2026).
const stepsHere = new Map();
function heldHere(graph, work, what) {
  const k = simKey(graph, work), e = k && stepsHere.get(k);
  return !!e?.[what] && Math.abs(e.n - nodeCount(graph)) <= HERE_NEAR;
}
function holdHere(graph, work, what) {
  const k = simKey(graph, work);
  if (k) stepsHere.set(k, { ...stepsHere.get(k), [what]: true, n: nodeCount(graph) });
}
// And the levers it turned in place (the scale of the picture, steps of a simulation a picture, and the levers that
// gained nothing): a build the studio asks for again, or one of the governor's own, starts where the last one stood,
// not at the top of the ladder again, which took some 20 s each time on the small Radeon (31 Dec 2026). By the work the
// canvas shows (the studio names it) and the simulations in it, for a graph within a few nodes of the one it was found for.
const ladderHere = new Map();
const ladderKey = (graph, work) => { const k = simKey(graph, work); return work || k ? `${work || ''}|${k}` : ''; };
function heldLadder(options) {
  const k = onAutoOf(options) && ladderKey(options.graph, options.work), e = k && ladderHere.get(k);
  return e && Math.abs(e.n - nodeCount(options.graph)) <= HERE_NEAR ? e : null;
}
const storeKey = (graph, work) => { const k = simKey(graph, work); return k && `${k}|${Object.keys(graph?.nodes || {}).length}`; };
const nodeCount = (graph) => Object.keys(graph?.nodes || {}).length;
function hereShare(graph, work) {
  const k = simKey(graph, work), e = k && pointsHere.get(k);
  if (!e || Math.abs(e.n - nodeCount(graph)) > HERE_NEAR) return 0;
  e.n = nodeCount(graph);
  return e.share;
}
function fewerStored() { try { return JSON.parse(localStorage.getItem(FEWER_KEY) || '{}') || {}; } catch { return {}; } }
function storedShare(graph, work) {
  const k = storeKey(graph, work), e = k && fewerStored()[k];
  return Array.isArray(e) && e[0] > 0 && e[0] < 1 && Date.now() - e[1] < SLOW_DAYS * 864e5 ? e[0] : 0;
}
function rememberFewer(graph, share, work) {
  const page = simKey(graph, work), k = storeKey(graph, work);
  if (!page) return;
  if (share < 1) pointsHere.set(page, { share, n: nodeCount(graph) }); else pointsHere.delete(page);
  try {
    const all = fewerStored(), now = Date.now();
    for (const [x, e] of Object.entries(all)) if (!Array.isArray(e) || now - e[1] > SLOW_DAYS * 864e5) delete all[x];
    if (share < 1) all[k] = [share, now]; else delete all[k];
    localStorage.setItem(FEWER_KEY, JSON.stringify(all));
  } catch { /* a page without storage finds it out each time */ }
}
// Are the still pictures of this mount made smooth (a picture that rests: paused, or a graph that does not move)? Not in a
// render (it makes its own samples), nor in a mount that draws only when it is told (options.paused, ?paused: every test
// and checksum), nor with ?smooth=0 or smooth: false. While a picture plays nothing changes.
function smoothsAtRest(options) {
  const qs = new URLSearchParams(options.urlParams ? location.search : '');
  return !options.offline && !options.paused && !qs.has('paused') && options.smooth !== false && qs.get('smooth') !== '0';
}
// (the governor works only where the page chose the quality itself)
const onAutoOf = (options) => !!options.graph && !options.offline && !['low', 'high', 'ultra'].includes(new URLSearchParams(options.urlParams ? location.search : '').get('q') || options.quality || 'auto');
function shareOf(options) {
  if (options.offline || !options.graph) return 1;
  const qs = new URLSearchParams(options.urlParams ? location.search : ''), asked = +qs.get('points');
  if (asked > 0 && asked < 1) return asked;
  if (['low', 'high', 'ultra'].includes(qs.get('q') || options.quality || 'auto')) return 1;
  return options._points || hereShare(options.graph, options.work) || storedShare(options.graph, options.work) || 1;
}
const PHONE_RATIO = 1.5; // pixels of the picture per CSS pixel that a phone starts with, where a graph asks for every pixel
// The quality, the tone and the numbers a feature starts with.
function settings(feature, options) {
  const qs = new URLSearchParams(options.urlParams ? location.search : '');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const qName = levelOf(options, qs, coarse);
  const tone = options.tone === 'dark' || options.tone === 'light' ? options.tone : (pageIsLight() ? 'light' : 'dark');
  // How fine a graph is worked out belongs to the project (graph.detail), not
  // to the device: the same file gives the same picture on every computer. A
  // slower computer gets fewer frames, never a coarser grid. Without it the
  // grid follows the quality, as it always did.
  const detail = (options.graph && DETAIL[options.graph.detail]) || null;
  // graph.draw 'full': the picture at every pixel of the screen, whatever the quality, and the grids as the quality has
  // them (an older graph without "detail" made sharp without making its simulations heavier).
  // On a phone at the Web level that is 1.5 pixels per CSS pixel, not the 2 its screen would give (B, 24 Dec 2026): a
  // little over half the pixels to work out, on the devices that have the least to spare. The governor goes on from there.
  const ratio = Math.min((typeof devicePixelRatio === 'number' && devicePixelRatio) || 1, feature.quality[qName]?.maxDpr || 2);
  const draw = !detail && options.graph?.draw === 'full' ? { scale: qName === 'low' && coarse && ratio > PHONE_RATIO ? PHONE_RATIO / ratio : 1 } : null;
  const defaults = { ...feature.quality[qName], ...detail, ...draw, ...feature.look, ...(tone === 'light' ? feature.lookOnLight : null) };
  const opt = { ...defaults };
  for (const [k, v] of Object.entries(toAll(feature, options.params || {}))) setParam(opt, k, v);
  for (const k of Object.keys(opt)) if (qs.has(k)) setParam(opt, k, qs.get(k));
  // (the governor had come this far: see govern. What the page holds is newer than a _scale the studio still carries)
  const scaleTo = heldLadder(options)?.scale || options._scale;
  if (scaleTo > 0 && opt.scale > scaleTo) opt.scale = scaleTo;
  // A 3D scene of rays that settle over pictures (feature.refines: a Shade or a Render with its memory of light) on a
  // computer that once had to go to the Web level (slowDevice: not a phone, not a graph that asks for the Web level
  // itself) begins at one pixel per CSS pixel: its cost is rays for every pixel, and
  // the first windows of the governor would come to that anyway, seconds later. Kept as a step the governor may take up
  // again after smooth pictures (soft, see gov.kept); so not without the governor.
  const soft = qName === 'low' && !coarse && ratio > 1 && (feature.refines || 0) > 0 && onAutoOf(options) && options.governor !== false && !qs.has('nogov') && slowDevice() && opt.scale * ratio > 1.01 ? { from: opt.scale, to: 1 / ratio } : null;
  if (soft) opt.scale = soft.to;
  return { qs, qName, tone, defaults, opt, soft };
}
// A backend with the kernels of a feature, on a canvas that is not on the page yet. None when nothing can run it:
// tried then says why, and wrong which kernels did not build, by the node they came from (graphs).
const mark = (name) => { try { if (!performance.getEntriesByName(name).length) performance.mark(name); } catch { /* no marks here */ } };
// stale: a function that says when a newer graph has come; the backend then stops waiting for its kernels and this gives
// { stale: true } (a large Model under WebGL2: the studio's next graph waited some 15 s behind one it no longer wanted).
async function raise(feature, options, { qs, qName, tone, opt }, stale = null) {
  const prog = compile(feature, opt), tried = [], wrong = [];
  const want = qs.get('backend') || options.backend || 'auto';
  for (const name of want === 'auto' ? ['webgpu', 'webgl2'] : [want]) {
    if (!backends[name]) continue;
    const canvas = document.createElement('canvas');
    try {
      const { create } = await backends[name]();
      mark('bbops:compiled');
      const backend = await create(canvas, prog, opt, false, !!options.later, !!options.gently, options.offline ? null : options.later ? workRest(feature, opt) : restAtStart(feature, opt), stale);
      mark('bbops:built');
      return { prog, backend, canvas, create, tried, wrong };
    } catch (e) {
      if (e.stale) return { prog, backend: null, canvas: null, create: null, tried, wrong, stale: true };
      tried.push(`${name}: ${e.message}`);
      // The first backend that says which functions are wrong counts: the second mostly says the same again.
      if (!wrong.length) for (const w of e.wrong || []) {
        const node = feature.nodeOf?.(w.fn);
        const message = withRemedy(w.message); // (with the way out: graph/remedy.js)
        if (node && !wrong.some((x) => x.node === node && x.message === message)) wrong.push({ node, message });
      }
    }
  }
  return { prog, backend: null, canvas: null, create: null, tried, wrong };
}
// What the page or the studio says of a slider, for every node it reaches: the copies in a repeated block, and a seed as far on
// as the project moved it. keyed: these are tracks.
function toAll(feature, params, keyed = false) {
  if (feature.cmKeys) params = cmToCanvas(feature.cmKeys, params, keyed); // (a number inside a Model in cm is said in cm: graph/modelcm.js)
  if (feature.repeats) params = spreadRepeats(feature.repeats, params, keyed);
  return feature.seeds && !keyed ? spreadSeeds(feature, params) : params;
}
// The size the pane will have for these options, in its own CSS pixels, before it is set up (a Model in cm needs it to
// be built). An offline render is as large as its page (pane.format(null) below).
function sizeAhead(options) {
  if (typeof document === 'undefined') return null;
  const el = typeof options.into === 'string' ? document.querySelector(options.into) : options.into || null;
  const w = el ? Math.max(1, el.clientWidth) : innerWidth, h = el ? Math.max(1, el.clientHeight) : innerHeight;
  const out = Object.values(options.graph?.nodes || {}).find((n) => n?.type === 'output')?.params || {};
  const v = viewOf(options.offline ? null : options.format ?? (out.format === 'custom' ? `${Math.round(out.width ?? 1920)}x${Math.round(out.height ?? 1080)}` : out.format) ?? options.made, w, h);
  return [v.w, v.h];
}

async function mountNow(options) {
  // The video card wakes while the project comes and is compiled, not after: asking for it takes from 30 ms (a browser
  // that already draws with it) to 600 ms (one that just started). core/webgpu.js keeps the one device for the page.
  const wants = new URLSearchParams(options.urlParams ? location.search : '').get('backend') || options.backend || 'auto';
  if (navigator.gpu && (wants === 'auto' || wants === 'webgpu') && (options.src || options.graph)) backends.webgpu().then((m) => m.gpu()).catch(() => {});
  if (options.src) {
    try {
      const res = await fetch(options.src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // A package (core/package.js): the project with its files. Unpacked into a folder, its assets/… lie beside it.
      const { readPackage, rebase, swap, ASSETS } = await import('./core/package.js');
      let preset;
      if (/\.zip([?#]|$)/i.test(options.src) || /zip/.test(res.headers.get('content-type') || '')) {
        const { project, files } = await readPackage(await res.blob());
        const urls = new Map([...files].filter(([n]) => n.startsWith(ASSETS)).map(([n, b]) => [n, URL.createObjectURL(b)]));
        preset = swap(project, urls);
      } else preset = rebase(await res.json(), res.url || new URL(options.src, location.href).href);
      if (options.edit) preset = options.edit(preset) || preset;
      options = { ...options, feature: preset.feature || options.feature, quality: preset.quality || options.quality,
        graph: mainGraph(preset) || (preset.feature ? undefined : options.graph), // a project shows its main comp
        comps: Array.isArray(preset.comps) ? preset.comps : options.comps, // … and its Comp nodes show the others
        style: preset.style || options.style,
        poster: typeof preset.poster === 'string' ? new URL(preset.poster, res.url || new URL(options.src, location.href).href).href : options.poster,
        ...(options.seed === undefined && preset.seed ? { seed: preset.seed } : null), ...(options.seed === undefined && preset.fresh && options.fresh !== false ? { fresh: true } : null),
        made: isProject(preset) ? mainOf(readProject(preset)).format : undefined, title: options.title ?? preset.title,
        params: { ...options.params, ...preset.params } };
    } catch (e) {
      console.warn(`bbops live: could not load the preset "${options.src}" (${e.message}); using the options of the page`);
    }
  }
  // A page that names neither a graph (graph, src) nor a built-in feature shows an empty graph and says so. (Until
  // 30 Dec 2026 it ran the feature "flow"; a page that wants it says feature: 'flow', or data-live-feature="flow".)
  if (!options.graph && !options.feature) {
    console.info('bbops live: this page gives no graph, so it shows nothing. Give mount() a graph or src (a .live.json from the studio), or <html data-live-src="…">; a built-in feature is feature: \'flow\' (or smoke, spread).');
    options = { ...options, graph: { format: 2, nodes: { o: { type: 'output', x: 520, y: 120 } }, wires: [] } };
  }
  // A take of what came from outside (core/take.js) plays instead of the outside, unless the page says take: false.
  const takeRaw = options.graph?.take, takeNow = options.take === false ? null : takeOf(options.graph);
  // proxy: nodes past their "live" bound play at that bound (graph/live.js). A page or the Player does so unless it says
  // proxy: false; an offline render works them out in full; the studio says which it wants.
  // Work out what to run before the running feature is removed, so a graph
  // that cannot be built leaves the page as it was.
  let feature;
  // head: true, the graph is the whole page: its Page node (graph/pagemeta.js) gives the title and the meta tags of the document
  if (options.head && options.graph && typeof document !== 'undefined') {
    const { applyPage } = await import('./graph/pagemeta.js');
    applyPage(document, { title: options.title, graph: options.graph });
  }
  if (options.graph) {
    const { compileGraph } = await import('./graph/compile.js'); // only pages that use nodes load it
    // values: { name: value } of what the graph publishes (graph/published.js), written in before it is built: a look a client chose.
    if (options.values && Object.keys(options.values).length) { const [{ withValues }, { describe }] = await Promise.all([import('./graph/published.js'), import('./graph/nodes.js')]); options = { ...options, graph: withValues(options.graph, describe(), options.values) }; }
    // the colour behind the picture (ground.js): written in for the compiler only, so the graph the page keeps (and tells
    // the studio) stays the person's, without a Colour and a Blend of the ground in it
    const grounding = options.graph.ground ? (await import('./graph/ground.js')).grounded : (g) => g;
    let style = readStyle(options.style); if (style?.modes?.[options.mode]) style = useMode(style, options.mode); // the names of the project, as values in the graphs that use them
    if (style) options = { ...options, look: style, graph: dress(options.graph, style), comps: options.comps?.map((c) => ({ ...c, graph: dress(c.graph, style) })) };
    const seed = (options.fresh || options.seed === 'new') && !options.offline ? anySeed() : seedOf(options.seed); // the seed of the project (graph/vary.js)
    if (seed) options = { ...options, seed, graph: { ...options.graph, seed }, comps: options.comps?.map((c) => ({ ...c, graph: { ...c.graph, seed } })) };
    showComps(options.comps); // (the knobs of the comps that Comp nodes show are numbers of those nodes)
    mark('bbops:read'); // (marks of the start, for who measures a first visit: tools/phone/homes.html)
    // A Model in cm is built for the canvas it is drawn on (graph/modelcm.js): its size in CSS pixels of the pane, as
    // pane.w and pane.h will be once it is in its place.
    const cmSize = (await import('./graph/modelcm.js')).hasCm(options.graph) ? sizeAhead(options) : null;
    try { feature = compileGraph(grounding(options.graph), { ...(cmSize ? { size: cmSize } : null), listen: namesHeard(options.graph, options.comps), watch: !!options.watch, previews: !!options.previews, meters: !!options.previews, floor: !!options.floor && !options.offline, awake: options.awake, level: levelOf(options), points: shareOf(options), skins: !!options._skin || (onAutoOf(options) && heldHere(options.graph, options.work, 'skin')), solve: !!options._solve || (onAutoOf(options) && heldHere(options.graph, options.work, 'solve')), proxy: options.proxy ?? !options.offline, jitter: !!options.offline && !!options.jitter, rest: smoothsAtRest(options), ...(options.paired === false || new URLSearchParams(options.urlParams ? location.search : '').get('paired') === '0' ? { paired: false } : null), ...(options.shared === false || new URLSearchParams(options.urlParams ? location.search : '').get('shared') === '0' ? { shared: false } : null) }); } catch (e) { throw Object.assign(new Error('bbops live: ' + e.message), { nodes: e.nodes }); }
  } else {
    feature = typeof options.feature === 'object' ? options.feature : features[options.feature];
    if (!feature) throw new Error(`bbops live: no feature "${options.feature}" (there is ${Object.keys(features).join(', ')})`);
  }
  // The page's turn is given back between the compile and the kernels (each can be 60 ms on a slow processor).
  if (options.graph && !options.offline) await (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((done) => setTimeout(done, 0)));
  // The kernels are built while the graph that runs now goes on: they can take seconds, and it only goes once the new
  // one can take its place.
  const replaced = current;
  let ready = null;
  if (replaced && replaced.backend !== 'none') {
    const root = document.documentElement, lit = root.classList.contains('live-on');
    root.classList.remove('live-on'); // (how light the page is by itself)
    const set = settings(feature, options);
    root.classList.toggle('live-on', lit);
    ready = { ...set, ...await raise(feature, options, set, options.stale) };
    if (current !== replaced || options.stale?.()) { ready.backend?.destroy(); return current; }
  }
  // What the running graph remembers, read back before it goes.
  let kept = [];
  if (options.keep && feature.memory && replaced?._remember) kept = await replaced._remember(feature.memory, options.was).catch(() => []);
  if (current !== replaced) { ready?.backend?.destroy(); return current; } // replaced while reading
  // The visitor stays the same visitor: where the pointer is, when a key was
  // last pressed and the sound that plays carry over with the memory.
  const heldInput = options.keep && replaced?._handInput ? replaced._handInput() : null;
  const from = replaced?.st.frame ?? 0; // the step it stood at when it went
  // A graph the studio built again (_instant): its last picture stays, as a copy where its canvas was, until the new
  // canvas has a picture of its own. Without it the page showed nothing for a frame or two in between, black in the
  // studio (B, 30 Dec: flashes while painting in a Model, whose first dab on a part builds once).
  let hold = null;
  if (current && current === replaced && options._instant && !options.offline && replaced.backend !== 'none' && typeof document !== 'undefined') {
    try {
      replaced.picture?.((c) => {
        hold = document.createElement('canvas'); hold.width = c.width; hold.height = c.height; hold.className = 'bbops-live-hold'; hold.setAttribute('aria-hidden', 'true');
        hold.getContext('2d').drawImage(c, 0, 0);
        hold.style.cssText = c.style.cssText; hold.style.opacity = '1'; hold.style.transition = 'none'; hold.style.pointerEvents = 'none';
        c.after(hold);
      });
    } catch { hold?.remove(); hold = null; }
  }
  if (current) current.destroy();
  pane.use(options.into);
  pane.format(options.offline ? null : options.format ?? feature.format ?? options.made); // (a render is as large as its format already)
  looked.k = pane.k;
  pageOptions = options;
  // The visitor is heard from the start: a click or a key while the kernels still build counts at the first step, not never.
  const earlyInput = heldInput ? null : createTaker(createInput());
  // A still of the first picture ("poster" in the file or the options: an address, data: too). The kernels of a graph can
  // take seconds the first time a browser sees them; until the first picture is there the poster stands in its place, and
  // it goes once the canvas has come up over it. A graph that replaces another keeps the old picture until then instead,
  // unless that one never drew (held, or no backend). A page can put the poster in itself, before the runtime has loaded:
  // <img class="bbops-live-poster" data-early src="…"> (the Player, the graph home); the mount takes that one over.
  let poster = null;
  const early = typeof document !== 'undefined' ? document.querySelector('img.bbops-live-poster[data-early]') : null;
  const noPicture = !replaced || replaced.backend === 'none';
  if ((options.poster || early) && !options.offline && noPicture) {
    poster = early || new Image();
    poster.removeAttribute('data-early');
    poster.alt = ''; poster.decoding = 'async'; poster.className = 'bbops-live-poster'; poster.setAttribute('aria-hidden', 'true');
    Object.assign(poster.style, { position: pane.position(), inset: '0', width: '100%', height: '100%', objectFit: 'cover',
      zIndex: options.layer === 'front' ? '2147483000' : '-1', pointerEvents: 'none' });
    poster.onerror = () => poster?.remove();
    // (time to a picture: the poster painted, or the first live picture if that comes first; see the marks below)
    const painted = () => requestAnimationFrame(() => { mark('bbops:poster'); mark('bbops:picture'); });
    if (early && early.complete && early.naturalWidth) painted(); else poster.onload = painted;
    if (!early || (options.poster && new URL(options.poster, location.href).href !== early.src)) poster.src = options.poster || early.src;
    if (poster.parentNode !== pane.host()) pane.host().prepend(poster);
  } else early?.remove();
  if (!poster && hold) poster = hold; // (the last picture of the graph before: it goes as a poster goes)
  else hold?.remove();
  const posterGone = (now = false) => { const p = poster; poster = null; if (p) { if (now) p.remove(); else if (p === hold) requestAnimationFrame(() => p.remove()); else setTimeout(() => p.remove(), 250); } }; // (a held picture: gone once the new one is shown, so nothing of it shows through)

  const { qs, qName, tone, defaults, opt, soft } = ready || settings(feature, options);

  const st = {
    feature: feature.name, quality: qName, tone, opt, backend: 'loading', adapter: '', tried: [],
    wrong: [], // kernels that did not build, by the node they came from (graphs): [{ node, message }]
    mode: qs.get('mode') === 'boxes' ? 'boxes' : 'auto',
    still: false, stillWhy: '', settled: false,
    activeN: 0, targetN: 0, drops: 0, govNote: '',
    lost: options._lost || 0, lostAt: 0, // how many times the video card took the context away from this page, and when the last time (ms)
    levelWhy: '', // 'device': the graph asked "auto" and plays at the Web level, because this device was too slow at the Desktop level (govern); 'graph': because it says level: 'web'
    from, // the step at which the graph before this one went (studio.js)
    frame: 0, gridW: 1, gridH: 1, renderW: 0, renderH: 0,
    maskMs: 0, maskBuilds: 0, letterEls: 0, fontErr: { words: 0, mean: 0, max: 0 },
    debugMask: false, paused: false, away: false, frameTimes: [], steps: [],
    inspect: -1, // the wire the probe shows (graphs), as an index into probes
    stopped: null, // where "stop here" stopped the clock last: { kind, frame, … } (setStops)
    probed: -1,  // the wire the probe grid was last drawn for
    drawn: 0,    // how many times the picture was drawn, but for what thumbs() does
  };
  if (qName === 'low' && !options.offline && !coarseNow() && !['low', 'high', 'ultra'].includes(qs.get('q') || options.quality || 'auto')) st.levelWhy = webByGraph(options) && !slowDevice() ? 'graph' : 'device';
  const root = document.documentElement;
  // The whole API exists from the start and does nothing until a backend
  // runs, so a page never has to ask whether there is a GPU before it calls.
  const noAudio = { mic: async () => false, element: () => false, stop() {} };
  const api = {
    contract: CONTRACT, feature: feature.name, backend: 'none', st, opt, defaults, audio: noAudio,
    graph: (takeRaw && options.graph && !options.graph.take ? { ...options.graph, take: takeRaw } : options.graph) || null, seed: feature.seed || 0, // (the take goes along when the page builds it again)
    comps: options.comps || null, // (the other comps of the project, for find() by a path: embed.js)
    _feature: feature,
    set() {}, input() {}, vars: () => ({}), working: () => false, work: () => null, viewMode: () => ({ mode: 'full', view: false, shown: 'full', waiting: false, heavy: false }), gate: () => ({ on: false, busy: false }), setTimeline() {}, jump() { return false; }, async catchTo() { return false; }, catchable: false, setStill() {}, setPaused() {}, pulse() {}, setMode() {}, setDebugMask() {},
    shown: () => 0, fallbacks: () => [], async run() {}, async warmTimes() { return null; }, async step() {}, async between() {}, picture() { return false; }, tap() {}, drawText() {}, async drawHtml() { return []; }, setFormat() {}, notVector: () => 'Nothing runs here.', svg: () => '', loaded: async () => {},
    async checksum() { return ''; }, thumbs() { return null; }, async thumbsLater() { return null; }, destroy() {},
    // (what a page asks while it waits, also when no backend runs: a phone without WebGPU, tools/phone/sculpt.html)
    timing() {}, times: () => null, moved() {}, lighter() {}, lighterNow: () => false, problems: () => [], models: () => [], cooks: () => [], sculpting: () => [],
    // (every other name of the API that runs, empty: tools/apiempty.mjs keeps the two lists the same)
    stateless: false, cache: { steps: [], bytes: 0, why: null }, inView: () => null, async recordTake() { return null; }, setStops() {}, stopsAsked: [], stops: [], passes: 0,
    shutter() {}, jitter() {}, setSmooth() {}, async smoothAt() { return false; }, async refine() {}, banded: () => 0, sounds: () => null, sfxPlayed: () => [], heardLately: () => null, async meshFile() { return null; },
    track: () => Promise.reject(new Error('Nothing runs here.')), take: () => Promise.reject(new Error('Nothing runs here.')), layouts: () => ({}), layoutMoment: () => ({}),
    saved: () => Promise.resolve(), probes: null, inspect: () => null, async readWatch() { return null; }, async readProbe() { return null; }, async meshLook() { return null; }, async readTogether() { return []; },
    sculptClay: () => null, scenesShown: () => null,
  };
  current = api;
  window.bbopsLive = api;
  // What a graph puts on the page itself: its Text nodes, as real text. That
  // does not need a GPU, so it is there before (and without) a backend.
  const design = feature.attach?.() || null;

  await design?.loaded();
  await document.fonts.ready;
  // A file that travels inside the graph (SVG In) is there before the first picture; one at an address comes when it comes.
  const curves = feature.curves || null, far = [];
  if (curves) await Promise.all(curves.files().map(([id, src]) => (src.startsWith('data:') ? curves.load(id, src) : far.push([id, src]))));
  const filmKit = feature.films?.length ? await import('./core/films.js') : null; // only graphs with a film or a camera load it
  const cacheKit = feature.caches?.length ? await import('./core/caches.js') : null; // … or a Cache In
  const sculptKit = feature.sculpts?.length ? await import('./core/sculpts.js') : null; // … or a Sculpt
  const outlineKit = feature.outlines?.length ? await import('./core/outlines.js') : null; // … or a Shape 3D blown up from an outline
  const paintKit = feature.paints?.length ? await import('./core/paints.js') : null; // … or a painted part of a Model
  const meshKit = feature.meshes?.length || feature.cooks?.some((c) => c.kind === 'meshfrozen' && c.cells) ? await import('./core/meshes.js') : null; // (a frozen mesh brings pictures too) // … or a Mesh In this
  const depthKit = feature.models?.length ? await import('./core/depths.js') : null; // and only those with a Live Depth this
  const pixelKit = feature.pixels?.length ? await import('./core/pixeltrackers.js') : null; // … a Point Tracker or a Blob Tracker this
  const traceKit = feature.traces?.length ? await import('./core/traces.js') : null; // … or a Trace
  const cookKit = feature.cooks?.length ? await import('./core/cooks.js') : null; // … or a cooked mesh node (Boolean, Bevel Extrude, …)
  const trackKit = feature.trackers?.length || feature.pixels?.length && feature.models?.length || feature.traces?.length && (feature.pixels?.length || feature.models?.length) ? await import('./core/trackers.js') : null; // … or a Hand Tracker or Face Tracker this
  const walkKit = feature.walks?.length ? await import('./graph/walkplan.js') : null;
  const audioKit = feature.audio ? await import('./core/audio.js') : null; // … or an Audio In this
  const orderKit = feature.orders?.length || feature.routes?.length ? await import('./graph/orderplan.js') : null; // … or a Point Sort or Point Match
  const typeKit = feature.type?.length ? await import('./graph/type.js') : null;
  const want = qs.get('backend') || options.backend || 'auto';
  // held: the page has the graph (its nodes, its state for the studio) but builds no kernels for it, as another graph follows
  // at once (the studio's own canvas, while the studio sends the one it opens: plan/first-picture-27-dec-2026.md).
  const { prog, backend, canvas, create: createBackend, tried, wrong } = ready || (options.held ? { prog: null, backend: null, canvas: null, create: null, tried: [], wrong: [] } : await raise(feature, options, { qs, qName, tone, opt }));
  st.tried.push(...tried); st.wrong.push(...wrong);
  if (current !== api) { backend?.destroy(); design?.destroy(); posterGone(true); earlyInput?.destroy(); return api; } // replaced while loading
  if (!backend) {
    posterGone(true);
    if (!options.held) root.classList.add('live-none');
    if (feature.menus) { const menus = createMenus(feature.menus, { bar: design.bar, put() {}, direct: () => true }); hearMenus(design, feature.menus, menus.click); menus.paint(); }
    st.backend = 'none';
    heldInput?.destroy(); earlyInput?.destroy();
    api.set = (params) => { for (const [k, v] of Object.entries(params)) if (design?.has(k)) design.set(k, v); };
    api.destroy = () => { design?.destroy(); root.classList.remove('live-none'); if (current === api) current = null; };
    document.dispatchEvent(new CustomEvent('bbops-live:ready', { detail: api }));
    return api;
  }

  // The comps that Comp nodes show: each built once, beside this backend (graph/instances.js). Only graphs with one load it.
  // Only once the graph before has gone: built beside it, a comp gave other bits on WebGL2 (tools/instances.mjs, part 6).
  let again = () => {}; // draws the picture once more, once there is one
  const instances = feature.comps?.length ? await (await import('./graph/instances.js')).createInstances({ feature, comps: options.comps, offline: !!options.offline, backend, create: createBackend, canvas, quality: qName, tone, compileGraph: (await import('./graph/compile.js')).compileGraph, listen: namesHeard(options.graph, options.comps), each: eachNames(options.graph), later: options.ahead === false ? null : laterOf(feature, opt), redraw: () => again() }) : null;
  if (current !== api) { instances?.destroy(); backend.destroy(); design?.destroy(); posterGone(true); earlyInput?.destroy(); return api; } // replaced while they were built

  // A block starts from its "init" on its first step. That is the first step
  // of this mount, unless what it held was taken over from the graph before.
  const fresh = new Set(feature.blocks || []);
  if (kept.length) {
    backend.ensureGrid(Math.ceil(pane.w / opt.cell), Math.ceil(pane.h / opt.cell));
    for (const k of kept) if (backend.writeGrid(k.grid, k.w, k.h, k.data)) { fresh.delete(k.node); k.written = true; }
  }
  // How many points each Points Begin with a rate was due to make so far (by its Points End). Kept as a
  // number here: every step adds rate times time, and the kernels get the rows whose turn it is.
  const emitted = new Map();
  for (const k of kept) if (k.written && k.emitted !== undefined) emitted.set(k.node, k.emitted);
  // Until the first step these grids hold exactly what was taken over: a graph
  // that replaces this one before that gets the same numbers (see _remember).
  let carried = kept.filter((k) => k.written);
  // Everything with memory was taken over: the first picture needs no step.
  let warm = carried.length > 0 && Object.keys(feature.memory || {}).every((g) => carried.some((k) => k.grid === g) || kept.never?.has(feature.memory[g].node));

  // ---------------------------------------------------------------- canvas
  const front = options.layer === 'front';
  // "fixedclock" in the address (tools/test.mjs): the clock on the wall of a Time stands where a render starts, so a
  // countdown gives the same picture every time.
  const fixedClock = qs.has('fixedclock') || options.clock === 'fixed';
  const offline = !!options.offline, pixelRatio = offline && options.pixelRatio > 0 ? +options.pixelRatio : 0;
  // The picture made at a smaller size inside and brought to the size of the canvas (core/upscale.js): off unless asked,
  // by ?upscale=0.67 (with ?upscaler=bilinear and ?sharp=0.2), by the mount option "upscale" or by "upscale" of the graph.
  // Never in a render, nor for HTML letters on points (their pictures wait for their numbers at the size of the canvas).
  // On a phone the governor may also try it by itself (see govern); what it found goes along when it builds again
  // (_upscale: the setting it kept, or false). One that is asked for always wins, also "off".
  const upAsked = qs.has('upscale') || options.upscale !== undefined || options.graph?.upscale !== undefined;
  let upscale = offline || feature.type?.length ? null : upscaleOf(upAsked ? (qs.has('upscale') ? { scale: qs.get('upscale'), by: qs.get('upscaler'), sharp: qs.get('sharp') ?? undefined } : options.upscale ?? options.graph?.upscale) : options._upscale || null);
  // The letters a kernel draws are kept at one texel per CSS pixel; a render at more pixels keeps
  // them at more, as far as a texture goes (8192). Letters that become a solid with a smooth edge get three at least:
  // what is left of the pixels in that edge shows in a mirror.
  // Letters kept as distances (a Text of version 2) are kept at the pixels of the screen live as well, two at most: a
  // distance holds the edge, these texels the corners.
  const most = Math.floor(8192 / (Math.max(pane.w, pane.h) + opt.cell));
  const fineK = pixelRatio ? Math.max(1, Math.min(Math.max(Math.ceil(pixelRatio), feature.sharpText || 1), most)) : feature.textDistance ? Math.max(1, Math.min(2, Math.ceil(window.devicePixelRatio || 1), most)) : 1;
  if (!offline && fineK > 1) backend.fineK = fineK;
  if (offline) { backend.exact = true; backend.fineK = fineK; if (options.chunk > 0) backend.chunk = +options.chunk; } // chunk: ms, the longest a picture is drawn in one go (webgpu.js; tests)
  backend.snug = !offline && pane.k !== 1;
  canvas.className = 'bbops-live';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: pane.position(), inset: '0', width: '100%', height: '100%',
    zIndex: front ? '2147483000' : '-1', pointerEvents: 'none', opacity: '0', transition: options._instant || offline ? 'none' : 'opacity 0.15s ease' });
  pane.host().prepend(canvas); if (poster) canvas.before(poster); // (the canvas comes up over the poster)
  root.classList.add('live-on');
  // The canvas is as large as the page was when its picture was drawn. At 100% the browser stretches the old picture
  // until the next one is there, and while a window is dragged larger that is every frame: everything on it shakes.
  // (Zoomed in with two fingers, innerWidth is the part in view on some phones: then it stays 100%.)
  let canvasAs = '';
  const fitCanvas = (w = pane.cssW, h = pane.cssH) => {
    const zoomed = Math.abs((window.visualViewport?.scale || 1) - 1) > 0.01, as = zoomed ? '100%' : `${w}px ${h}px`;
    if (as === canvasAs) return;
    canvasAs = as;
    canvas.style.width = zoomed ? '100%' : w + 'px'; canvas.style.height = zoomed ? '100%' : h + 'px';
  };
  st.backend = backend.name; st.adapter = backend.adapterName;
  // Held results that stand still are kept (core/still.js): not with comps, whose backends take turns; ?reuse=0 or
  // reuse: false works everything out again, as before.
  // The numbers given with set() since this mount: a mount again by the governor (the Web level) takes them along, as
  // the page's own options do not have them.
  const given = {};
  const still = !instances && options.reuse !== false && qs.get('reuse') !== '0' ? createStill(backend, prog) : null;
  const steady = still && feature.steady?.length ? createSteady(backend, still, feature.steady) : null;
  let grabbing = false, stepGrab = false; // (api.picture, step(n, grab): the picture is drawn for whoever takes it)
  // The real picture drawn again over what else was drawn on the canvas (the tiles of thumbs(), a grab): always with the
  // pass of the picture itself, never left as the canvas shows it (compile.js), since the canvas shows something else
  // now. Else the tiles stayed on it, and a laptop that drew no picture before the next one was shown showed them
  // (one picture of a coloured block in the top left and black elsewhere, 30 Dec 2026). A picture that grew while it
  // stood still is not thrown away for it: this one counts as one more time.
  // more: after the node previews, a still picture with smooth edges (smoothRest) keeps its mean and adds one picture to it,
  // instead of starting it again (a preview every few seconds kept it from ever being smooth).
  function redrawOver(more = false) {
    if (type?.again()) return;
    keepStill = st.paused && grownStill; grabbing = true;
    const k = more && smoothing && !smoothOff && smoothK > 0 ? smoothK + 1 : 0;
    if (k) smoothNow = { at: smoothPlace(k), q: { blend: 1 / k, reset: false, clip: false } };
    try { simFrame(0, 0, true); } finally { grabbing = false; keepStill = false; if (k) { smoothNow = null; smoothK = st.smoothed = k; } }
  }
  st.activeN = st.targetN = backend.N;

  const off = [];
  const on = (target, type, fn, o) => { target.addEventListener(type, fn, o); off.push(() => target.removeEventListener(type, fn, o)); };
  let dead = false;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (offline) { /* a render is never a still image */ }
  else if (options.still || qs.has('still')) { st.still = true; st.stillWhy = 'requested'; }
  else if (reduce.matches) { st.still = true; st.stillWhy = 'reduced motion'; }
  if (!offline) on(reduce, 'change', () => api.setStill(reduce.matches, 'reduced motion'));

  const mask = createMask();
  const fineText = Object.values(prog.passes).some((p) => p.reads.some((r) => layerOf(r, 'fine') >= 0));
  const input = heldInput || earlyInput; earlyInput?.waitOne();
  // The values of the project (graph/vars.js): their start, or what the visitor had last when one is kept.
  const vars = createVars(options.graph, { input, where: options.varsKey ?? (options.work ? `${location.pathname}#${options.work}` : location.pathname), storage: options.offline ? null : (() => { try { return window.localStorage; } catch { return null; } })() });
  const keepVars = vars ? () => vars.keep(st.frame * DT) : null, varsTimer = keepVars ? setInterval(keepVars, 1000) : 0;
  if (keepVars) addEventListener('pagehide', keepVars);
  if (!input.recording) input.play(takeNow);
  if (!options.offline && feature.inputs?.some((e) => e.midi)) input.enableMidi();
  if (!options.offline && feature.tilts) input.wantTilt(); // (graph/tilt.js)
  // OSC In and OSC Out (graph/osc.js): one connection to each bridge they name, never in a render (core/osc.js).
  const oscLinks = new Map();
  if (!options.offline) {
    const heard = (address, args) => {
      const list = args.length ? args : [1];
      list.forEach((v, i) => input.give(oscName(address, i), typeof v === 'boolean' ? +v : typeof v === 'number' || typeof v === 'string' ? v : 0));
      schedule();
    };
    for (const url of new Set([...(feature.inputs || []).filter((e) => e.osc).map((e) => e.osc), ...(feature.events || []).filter((e) => e.osc).map((e) => e.osc)])) oscLinks.set(url, connectOsc(url, heard));
  }
  let inputHanded = false;
  let scene = { lamp: null, sources: [] };
  let pulses = input.pulses, levels = input.audio.level, lastItems = [];

  let cmAgain = false; // (a Model in cm is being built again for the size the canvas has now)
  let sizedAgain = false; // the canvas changed size under a graph that starts again then (feature.restarts)
  function buildMask(items) {
    const cell = opt.cell;
    const gw = Math.ceil(pane.w / cell), gh = Math.ceil(pane.h / cell);
    backend.ensureGrid(gw, gh);
    scene = mask.build(items, cell, backend.allocW, backend.allocH, st.mode);
    backend.uploadMask(mask.canvas, gw, gh);
    sendText();
    if (feature.restarts && st.gridW && (st.gridW !== gw || st.gridH !== gh)) sizedAgain = true; // (rewound in lay(), once the mask is in)
    st.gridW = gw; st.gridH = gh;
    // a Model in cm was built for a canvas of another shape or size: built again for this one (the same kernels)
    if (feature.cmSize && !cmAgain && (Math.abs(pane.w - feature.cmSize[0]) > 1 || Math.abs(pane.h - feature.cmSize[1]) > 1)) { cmAgain = true; rebuildHere({ keep: true }); }
    st.letterEls = mask.stats.letterEls; st.fontErr = mask.stats.fontErr;
  }
  // The letters of the Texts, as a picture for the kernels.
  function sendText() {
    const cell = opt.cell, gw = Math.ceil(pane.w / cell), gh = Math.ceil(pane.h / cell);
    const shaped = design?.items.filter((t) => t.channel !== null) || []; // (a Text that only gives points has no place in the mask)
    // (three Texts a picture: the 4th and on are in "text1", "fine1" and so on, letterlayers.js)
    const layers = shaped.length ? Math.floor(Math.max(...shaped.map((t) => t.channel)) / PER_LAYER) + 1 : 0;
    for (let L = 0; L < layers; L++) {
      mask.buildText(shaped, cell, backend.allocW, backend.allocH, false, null, 0, L);
      backend.uploadMask(mask.canvasOf(false, L), gw, gh, layerName('text', L));
      if (fineText) { // the same letters per CSS pixel, for the kernels that draw the picture
        mask.buildText(shaped, 1 / fineK, backend.allocW * cell * fineK, backend.allocH * cell * fineK, true, null, feature.textDistance || 0, L);
        backend.uploadMask(mask.canvasOf(true, L), gw, gh, layerName('fine', L));
      }
    }
  }

  // The picture of an Image node (graphs). It loads beside the simulation:
  // until it is there the node gives nothing.
  const PICTURE_MAX = 2048;
  let pictureSrc = null, pictureWrong = '', pictureWas = null; // pictureWas: [w, h] of the file when it was made smaller
  let pictureLoad = Promise.resolve();
  async function loadPicture(id, src) {
    pictureSrc = src; pictureWrong = ''; pictureWas = null;
    if (!src) return;
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = src;
      await img.decode();
      if (dead || pictureSrc !== src) return;
      const k = Math.min(1, PICTURE_MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      backend.uploadImage(c, c.width, c.height);
      if (k < 1) pictureWas = [img.naturalWidth, img.naturalHeight];
      opt[id + '_iw'] = c.width; opt[id + '_ih'] = c.height;
      // (not in a mount that draws nothing by itself: there run() says when, and a picture that comes in must not start
      // its clock, or the steps before run() would be as many as the file took to come)
      depths?.touch(); redraw = true; if (!options.paused && !qs.has('paused')) schedule();
    } catch (e) {
      if (pictureSrc === src) pictureWrong = `the picture "${src.slice(0, 80)}" could not be loaded`;
      console.warn(`bbops live: could not load the picture "${src.slice(0, 80)}" (${e.message})`);
    }
  }

  // The other Image nodes (core/pics.js): a texture each, loaded beside the simulation as the first one is.
  const pics = feature.pics?.length ? createPics(feature.pics, { backend, opt, max: PICTURE_MAX, gone: () => dead, changed: () => { depths?.touch(); redraw = true; if (!options.paused && !qs.has('paused')) schedule(); } }) : null;
  // Films and cameras (graphs): each fills a texture of its own before a frame is drawn.
  let turn = 0; // of the comps that hold a film: which of them ask in the same step
  // The models of the Mesh In nodes: read beside the picture, which is drawn again once one is there.
  // (a model whose rays meet its triangles and whose file has a metal or a normal map: built once more, now with them;
  // core/meshlooks.js. What it holds and its clock go along, and the picture stays until the new graph is there.)
  let relooked = false;
  const meshes = meshKit?.createMeshes(feature.meshes || [], { backend, opt, picks: feature.picks, changed: () => { if (st.paused || st.still) { redraw = true; schedule(); } }, relook: () => { if (!relooked) { relooked = true; api.relooking = true; rebuildHere({ keep: true }); } } }) || null;
  // The simulations of the Cache In nodes (core/caches.js): the pictures a step looks at are put in their grids before it.
  const caches = cacheKit?.createCaches(feature.caches, { backend, opt, DT, value: (k, step) => (tracks.has(k) ? valueAt(tracks.get(k), step, bounds(k)) : opt[k]), changed: () => { if (st.paused || st.still) { redraw = true; schedule(); } } }) || null;
  // The strokes of the Sculpt nodes (core/sculpts.js): their dabs go into the grid of each before the steps of a frame.
  const outlines = outlineKit?.createOutlines(feature.outlines, { backend, changed: () => { if (st.paused || st.still) { redraw = true; schedule(); } } }) || null;
  const paints = paintKit?.createPaints(feature.paints, { backend, changed: () => { if (st.paused || st.still) { redraw = true; schedule(); } } }) || null;
  const sculpts = sculptKit?.createSculpts(feature.sculpts, { backend, opt, still, prog, offline, aspect: () => pane.w / Math.max(pane.h, 1), changed: () => { if (st.paused || st.still) { redraw = true; schedule(); } } }) || null;
  // In a take with the picture of a live camera that camera is the film the take made: the same pictures at the same steps.
  const filmList = (feature.films || []).map((l) => (l.kind === 'camera' && takeNow?.cams?.[l.id] ? { ...l, kind: 'film', src: takeNow.cams[l.id], end: 'hold', fixed: true } : l));
  const films = feature.films?.length ? filmKit.createFilms(filmList, { opt, backend, offline, changed: () => { depths?.film(); if (st.paused || st.still) { redraw = true; schedule(); } } }) : null;
  // Sound files (Audio In): their tables stand in the grid "audio"; what you hear follows the timeline (core/audio.js).
  const audio = feature.audio ? audioKit.createAudio(feature.audio, { opt, backend, offline, changed: () => { redraw = true; schedule(); }, behind: (id) => delays?.behind(id) ?? 0, ear: input.api }) : null;
  // A model that looks at a picture of the graph: it works beside the frames, and only a step made by hand waits for it.
  const beside = feature.models?.length || feature.trackers?.length || feature.pixels?.length || feature.traces?.length ? { work: options.work || '', opt, backend, offline, own: options.models, scened: !!feature.scenes, span: () => st.duration, ready: (step) => filmsAt(step), srcOf: (id) => films?.srcOf(id) || '',
    feed: (pass, step) => { if (!sigView) lay(step); simFrame(0, 0, null, step, pass); return !scenes || !!scenes.view?.runs.has('m:' + pass.slice(5)); },
    changed: () => { if (st.paused || st.still) { redraw = true; schedule(); } } } : null;
  // (phone: a Hand or Face Tracker looks less often there, and its points glide in between: core/trackers.js)
  const runs = { ...beside, playing: () => !st.paused && !st.still, phone: qName === 'low' && !offline && coarseNow(), overlap: options.trackerOverlap !== false }, pixels = pixelKit?.createPixelTrackers(feature.pixels, runs) || null;
  // The cooked meshes: cooked beside the frames as well (core/cooks.js); a still copy of a live mesh is drawn by its own pass.
  // In the workspace of a Model (WebGPU) a picture waits until the card is done with the one before: pictures asked for
  // faster than a slow card draws them would wait in its queue, and the hand would see one of a second ago. Every
  // workspace says so (studio.js: gate), one with the Work Light always.
  const gate = { open: false, busy: false, work: false };
  // (also while a hand moves on a slow picture, see handLight: the steps of rock on the small card were handed to it six
  // pictures ahead in 30 ms, and the seventh waited 3 s for the card to be done with them)
  const gated = () => (gate.open || gate.work || handLight.lit) && st.backend === 'webgpu' && !offline;
  function sent() { if (!gated()) return; gate.busy = true; backend.done().then(() => { gate.busy = false; }); }
  // A hand works in the workspace of a Model: what can wait for it waits. With the Work Light while that stands in (see
  // work); in any other workspace for WORK_LIGHT ms after a change by hand.
  const hand = { light: false, at: -1e9, get works() { return gate.work ? this.light : gate.open && performance.now() - this.at < WORK_LIGHT; } };
  let lastU = null;
  const cooks = cookKit?.createCooks(feature.cooks, { work: options.work || '', backend, opt, atlas: meshes, run: curves, level: qName, view: () => [pane.w, pane.h], folders: [options.models, new URL('/models/manifold/', location.href).href].filter(Boolean),
    feed: (pass, step) => { if (!sigView) lay(step); simFrame(0, 0, null, step, pass); }, changed: () => { redraw = true; schedule(); },
    // (what the still copy of a smart bake reads, by the numbers of the last step: it is made again when that changes)
    // (false: it reads something nobody knows the changes of, so it is never baked)
    reads: (pass) => (still && lastU ? still.reads(pass, lastU) ?? false : null),
    // (a still copy waits while a Sculpt on bricks cooks its strokes: else it would keep the clay halfway)
    // … and while a hand works in a Model: a copy of every change of a drag would cost more than its picture
    busy: () => !!sculpts?.cooking().length || hand.works }) || null;
  const lookers = [depthKit?.createDepths(feature.models, beside), feature.trackers?.length ? trackKit.createTrackers(feature.trackers, runs) : null, pixels, traceKit?.createTraces(feature.traces, { ...runs, seen: (id, read) => curves?.seen(id, read) }) || null, cooks].filter(Boolean);
  const depths = lookers.length > 1 ? together(lookers) : lookers[0] || null;

  // ---------------------------------------------------- keys on the sliders
  // Every slider with keys is worked out from the step alone, right before the step runs (simFrame). The
  // numbers of a Text belong to the page: those follow once per picture (moveDesign).
  const tracks = new Map(), designTracks = new Map();
  const mixed = Object.entries(feature.mixes || {}).map(([k, m]) => [k, { ...m, list: [...m.list] }]);
  // The number of one state of a Text: its name is that of the slider, with _v and the place of the state. Says whether it was one.
  const setMixed = (key, v) => {
    const m = mixed.length && /^(.*)_v(\d)$/.exec(key), at = m && mixed.find(([k]) => k === m[1])?.[1];
    if (!at || !(m[2] in at.list)) return false;
    at.list[m[2]] = v;
    return true;
  };
  // A Keys node that counts on a wire: its track goes to the kernels as two rows of a table, again after every change.
  const tables = feature.tables || {}, table = new Float32Array(Object.keys(tables).length * 2 * TABLE_W * 4);
  let tableSent = '';
  function sendTable() {
    const at = `${backend.allocW} ${backend.allocH}`; // (a grid that was made again is empty)
    if (!table.length || tableSent === at) return;
    backend.writeRows('keytable', table.length / (TABLE_W * 4), table);
    tableSent = at;
  }
  // The letters of a Text as points: measured and sent again whenever they stand somewhere else.
  const lettered = design?.items.filter((t) => t.grid) || [];
  // A Render Type puts those letters on points again (graph/type.js).
  const type = feature.type?.length && typeKit ? typeKit.createType(feature.type, { backend, opt, sharp: fineK, most: offline ? 8192 : 4096, missed: () => { redraw = true; schedule(); }, fit: fitCanvas, clock: () => st.frame * DT }) : null;
  let designSig = '', lettersSent = '', lettersTurn = 0;
  const measured = new Map(); // Text -> its letters as they stand now, for the Point Walks
  let others = []; // the letters a Text does not have itself: of a Letter Swap, and of the texts that others become
  function sendLetters() {
    const at = `${designSig} ${backend.allocW} ${backend.allocH} ${type?.ends() || ''}`; // (a grid that was made again is empty)
    if (!lettered.length || lettersSent === at) return;
    for (const t of lettered) measured.set(t.id, design.letters(t));
    const become = [...(feature.walks || []).filter((w) => w.become), ...(feature.becomes || [])].flatMap((w) => measured.get(w.to)?.list.map((q) => q.text) || []);
    others = [...(feature.alphabet || []), ...new Set(become)];
    for (const t of lettered) {
      const got = measured.get(t.id), { n, rows, data } = got;
      if (n) backend.writeRows(t.grid, rows, data);
      if (t.typed || t.axed) type?.layout(t, got, others);
      opt[t.id + '_n'] = n; noteLines(t.id, got.list, got.size); // (for a Text on Curve with "fit: rings")
      const last = got.list[got.list.length - 1]; // (for a Stagger: how many words and lines)
      opt[t.id + '_words'] = last ? last.word + 1 : 0; opt[t.id + '_lines'] = last ? last.line + 1 : 0;
    }
    for (const b of feature.becomes || []) { // which letter every letter of the other text is
      const list = measured.get(b.to)?.list || [], rows = Math.max(1, Math.min(32, Math.ceil(list.length / 256))), data = new Float32Array(rows * 256 * 4);
      list.slice(0, rows * 256).forEach((q, j) => { data[j * 4] = 2 + others.indexOf(q.text, feature.alphabet?.length || 0); });
      backend.writeRows(b.grid, rows, data);
    }
    lettersSent = at; lettersTurn++;
  }
  // The ways of the Point Walks (graph/walkplan.js): worked out again only when a text, the canvas, a wall or a rule changed.
  const walkSent = new Map(), walkWrong = new Map();
  function sendWalks() {
    for (const w of feature.walks || []) {
      const a = measured.get(w.from), b = measured.get(w.to), walls = w.walls ? curves.still(w.walls) : null, o = (k) => opt[`${w.id}_${k}`];
      if (!a || !b) continue;
      const rules = { cell: o('cell'), apart: o('apart'), patience: o('patience'), seed: o('seed') }, at = `${lettersTurn} ${walls?.v} ${Object.values(rules)}`;
      if (walkSent.get(w.id) === at) continue;
      const glyph = (j) => 2 + others.indexOf(b.list[j].text, feature.alphabet?.length || 0);
      const got = walkKit.planWalk({ ...w, ...rules, glyph, from: a.list, to: b.list, walls: walls?.shapes, em: Math.max(a.size, b.size), view: [pane.w, pane.h] });
      backend.writeRows(w.grid, got.rows, got.data);
      opt[w.id + '_beats'] = got.beats; opt[w.id + '_stride'] = got.stride;
      if (got.lost.length) walkWrong.set(w.id, `${got.lost.length} of ${got.n} letters found no way and stay: make the cells smaller, or leave an opening in the walls`); else walkWrong.delete(w.id);
      walkSent.set(w.id, at);
    }
  }
  // Which point stands in which row (graph/orderplan.js).
  const orders = orderKit?.createOrders(feature.orders, { backend, opt, measured, turn: () => lettersTurn, curves, routes: feature.routes, tracked: (id) => pixels?.rows(id) });
  if (feature.routes?.length) curves?.known(orders.known);
  // Where a curve between two keys has to stay: two numbers, or the names of two numbers of the node.
  const bounds = (k) => { const l = feature.limits?.[k]; return l?.within ? { min: opt[l.within[0]], max: opt[l.within[1]] } : l; };
  const followOne = (k, track) => {
    const keys = Array.isArray(track) ? track : track?.keys, words = feature.words?.[k];
    if (!keys?.length) track = null;
    curves?.follow(k, track);
    if (k in tables) { tableRows(table, tables[k], track); tableSent = ''; return; }
    // A choice: the kernels know its words by their number. A word they do not have yet comes with the next build.
    if (track && words && !design?.has(k)) {
      if (!(k in opt) || keys.some((q) => !words.includes(String(q.v)))) return;
      const list = keys.map((q) => ({ f: q.f, v: words.indexOf(String(q.v)), to: 'constant' }));
      track = Array.isArray(track) ? list : { ...track, keys: list };
    }
    const to = design?.has(k) ? designTracks : k in opt ? tracks : null;
    if (to) { if (track) to.set(k, track); else to.delete(k); }
  };
  for (const [k, track] of Object.entries(feature.tracks || {})) followOne(k, track);
  // Wires with a delay (graph/delay.js): what lies in front of them has twins that go along with it.
  const delays = feature.delays ? createDelays(feature.delays, { tracks: feature.tracks || {}, set: followOne, put: (k, v) => { if (curves?.has(k)) setParam(curves.values, k, v); if (k in opt) opt[k] = v; } }) : null;
  curves?.delay(delays?.behind);
  const follow = (k, track) => { followOne(k, track); delays?.follow(k, track); };
  // The blocks of the Layouts (graph/layout.js): worked out again when the canvas, a border, "gap" or "pad" changed.
  const areas = feature.areas ? createAreas(feature.areas) : null;
  const spreadBlocks = (frame, page = false) => areas?.apply({ frame, still: (st.paused || st.still) && !manual, view: [pane.w, pane.h], design: page ? design : null, letters: design, keyed: (k) => tracks.has(k), num: (k) => (tracks.has(k) ? valueAt(tracks.get(k), frame, bounds(k)) : opt[k]), said: said(frame),
    put: (k, v) => { opt[k] = v; if (curves?.has(k)) setParam(curves.values, k, v); } });
  // A value per screen (core/screens.js): sliders that are other on a tall screen, after the Layouts.
  let screenAt = 0;
  // (a graph without such sliders yet still says which Layout counts: a value set live goes by it)
  const firstLayout = feature.areas?.layouts?.[0], screenInfo = feature.screens ?? (firstLayout ? { list: [], layout: firstLayout.id, ...(firstLayout.tablet ? { mid: true } : null) } : null);
  const screens = createScreens(screenInfo, {
    put: (k, v) => { if (design?.has(k)) { if (design.get(k) !== v) design.set(k, v); return; } if (k in opt) opt[k] = v; if (curves?.has(k)) setParam(curves.values, k, v); },
    base: (k) => (design?.has(k) ? design.get(k) : opt[k]),
    keyed: (k) => (tracks.has(k) ? valueAt(tracks.get(k), screenAt, bounds(k)) : designTracks.has(k) ? valueAt(designTracks.get(k), screenAt, bounds(k)) : null),
  });
  const screensAt = (frame) => { if (!screens.size) return; screenAt = frame; const l = screenInfo?.layout; screens.apply({ frame, still: (st.paused || st.still) && !manual, view: [pane.w, pane.h], layoutNow: l ? areas?.now?.[l] : undefined }); };
  // A copy whose mask went by and came back is the next one: Vary gives it the values of that one (graph/flowing.js).
  const renew = createRenewal(feature, areas, (more) => give(more, true));
  // "min" and "max" of what stands in a block count in pixels of the page (graph/layout.js).
  // The texts of a Blend Space with live places (graph/blendspace.js): other places are other numbers, so nothing is built
  // again. More or fewer points are another graph.
  function movePoints(k, v) {
    const plane = feature.planes?.find((q) => k === q.id + '_points' || k === q.id + '_numbers');
    if (!plane) return false;
    plane[k.endsWith('_points') ? 'points' : 'numbers'] = String(v);
    const points = pointsOf(plane.points), pieces = piecesOf(points);
    for (const [q, x] of Object.entries(numbersOf(points, readNumbers(plane.numbers, points.length)))) if (`${plane.id}_${q}` in opt) opt[`${plane.id}_${q}`] = x;
    const now = { points, pieces, reach: points.map((_, i) => farOf(points, i)) };
    scenes?.move(plane.id, now); mixers?.move(plane.id, now);
    return true;
  }
  const limits = (feature.areas?.placed || []).filter((p) => !p.text).flatMap((p) => [p.key + 'min', p.key + 'max']).filter((k) => k in opt);
  const limited = () => { const o = Object.create(opt); for (const k of limits) o[k] = opt[k] / looked.k; return o; };
  const blocked = !!feature.comps?.some((c) => c.place);
  // The Blend Spaces that mix the states of a Text (graph/spacelog.js), and a slider of it by their weights.
  const mixers = feature.mixers ? createSpaces(feature.mixers, backend) : null;
  function spread(m, frame) {
    const w = mixers.weights(m.space, frame, (k) => (tracks.has(k) ? valueAt(tracks.get(k), frame, bounds(k)) : opt[k]));
    if (!w) return m.list[0];
    let all = 0, sum = Array.isArray(m.list[0]) ? [0, 0, 0] : 0;
    m.of.forEach((j, i) => { const k = j >= 0 ? w[j] : 0; if (!(k > 0)) return; all += k; sum = Array.isArray(sum) ? sum.map((x, c) => x + m.list[i][c] * k) : sum + m.list[i] * k; });
    return all > 1e-6 ? (Array.isArray(sum) ? sum.map((x) => x / all) : sum / all) : m.list[0];
  }
  // A Text led by a Director (graph/states.js, resolveTextStates): where it is along its states at a step, the state of
  // the Director, on the spring of a Follow when it has one, worked out step by step from the start (so it plays back).
  const springs = new Map();
  function led(m, frame) {
    if (!directors) return 0;
    if (!m.spring) return directors.stateAt(m.director, frame);
    const key = m.director + ' ' + m.spring.time + ' ' + m.spring.bounce;
    let s = springs.get(key);
    if (!s || s.step > frame) s = { step: -1, at: null };
    for (let f = s.step + 1; f <= frame; f++) s.at = springStep(s.at, directors.stateAt(m.director, f), m.spring, DT);
    s.step = Math.max(s.step, frame); springs.set(key, s);
    return s.at ? s.at.x : 0;
  }
  function moveDesign(frame) {
    spreadBlocks(frame, true); renew?.();
    for (const [k, track] of designTracks) { const v = valueAt(track, frame, bounds(k)); if (design.get(k) !== v) design.set(k, v); }
    // A Text with states (graph/states.js): the sliders that differ, for where it is along them now. Keys on such a slider go first.
    for (const [k, m] of mixed) { if (designTracks.has(k)) continue; const v = m.space ? spread(m, frame) : mixAt(m.list, m.director ? led(m, frame) : design.get(m.by), m); if (v !== null && String(design.get(k)) !== String(v)) design.set(k, v); }
    if (areas && designTracks.size) spreadBlocks(frame, true); // (a block that hugs a Text with keys)
    screensAt(frame);
  }
  // The numbers of the Page In nodes at a step: what the page gave last, or the slider.
  // now: the moment that is drawn, when that is before "time" (a picture without a step): what came since came just now.
  const pageIn = (time, now = time) => { for (const { id, name, midi, cfg } of feature.inputs || []) { if (midi) { for (const [set, key, atKey, back] of midiReads(midi, id, cfg)) { const got = input.pageAt(key, time); opt[set] = got?.v ?? (back ? opt[back] : 0); if (atKey) opt[atKey] = got ? Math.min(got.at, now) : -1e6; } continue; } const got = input.pageAt(name, time); opt[id + '_now'] = got?.v ?? opt[id + '_value']; if (id + '_letters' in opt) opt[id + '_letters'] = got?.length ?? 0; opt[id + '_at'] = got ? Math.min(got.at, now) : -1e6; } };
  // Which scene is in view (graph/scenes.js), and with that which passes run. Only graphs with a Scenes have it.
  const pure = !!feature.graph && !Object.keys(feature.memory || {}).length;
  const inputsAt = (f) => { for (const [k, track] of tracks) opt[k] = valueAt(track, f, bounds(k)); delays?.at(f, opt, DT); pageIn(f * DT); audio?.at(f); menus?.at(f, input); };
  // The Directors (graph/director.js): which state each one is in, worked out at every step. "at end" asks how long the
  // comps last that are in view in a state: the longest of them.
  const lengthOf = (id, s) => Math.max(0, ...reachOf(feature, id, s, opt).map((x) => { const c = feature.comps?.find((y) => y.id === x), g = (options.comps || []).find((y) => y.name === c?.comp || y.id === c?.comp)?.graph; return +g?.duration || 0; }));
  // (an Event is worked out by the same clock: graph/event.js)
  // (an Event Out that a Page In of the project listens to is an Event of its own: what it lets through is given to the
  // page at the next step, event.js)
  // (a Restart and a Play Sound are heard by the runtime itself, graph/restart.js: a Restart starts again after the
  // picture of that step, a Play Sound plays at a step that was not heard before; neither while the studio catches up)
  let restartDue = false, sfxHigh = new Map(); // (the last step each Play Sound played at: two on one step both play)
  const sfx = feature.heard?.some((d) => d.does === 'sound') ? createSfx({ opt, silent: () => offline || manual || st.paused }) : null;
  const hear = (d, count, step) => {
    if (d.does === 'restart') { if (!offline && !input.recording && st.catching === null) restartDue = true; return; }
    if (d.does === 'sound') { if (st.catching === null && step > (sfxHigh.get(d.id) ?? -1)) { sfxHigh.set(d.id, step); sfx?.fire(d, count, step); } return; }
    input.giveAt(feature.heard?.find((e) => e.id === d.id)?.heard ?? d.heard, count, (step + 1) * DT); // (by the name it has now: a new name is set without a build, below)
  };
  const directors = feature.directors || feature.eventNodes || feature.heard || feature.watched ? createDirectors([...(feature.eventNodes || []), ...(feature.heard || []), ...(feature.watched || []), ...(feature.directors || [])], { backend, opt, inputsAt, lengthOf, told: hear }) : null;
  directors?.take(kept.directors);
  // The Menus (graph/menu.js): what is open and chosen, worked out at every step. In a still image a click counts at once.
  const menus = feature.menus ? createMenus(feature.menus, { bar: design.bar, put: (k, v) => { opt[k] = v; }, direct: () => st.still && !manual,
    changed: (id) => { if (id) for (const k of ['scene', 'chosen', 'opened']) { scenes?.touch(`${id}_${k}`); directors?.touch(`${id}_${k}`); } redraw = true; schedule(); } }) : null;
  // The Style Modes (graph/modes.js): the style on its way to a mode, in every field that follows it.
  const modes = feature.modes ? createModes(feature.modes, { graph: options.graph, comps: options.comps, look: options.look, num: (k) => opt[k], put: (k, v) => { opt[k] = v; },
    set: (k, v) => { if (k in opt && !curves?.has(k)) opt[k] = v; else api.set({ [k]: v }); } }) : null;
  if (options.style && options.look) { // the page can use the same values in its own CSS
    const css = cssOf(options.look), root = document.documentElement.style;
    for (const [k, v] of Object.entries(css)) root.setProperty(k, v);
    off.push(() => { for (const k of Object.keys(css)) root.removeProperty(k); });
  }
  if (modes) { modes.take(kept.modes, st.frame); off.push(modes.watch(() => { redraw = true; schedule(); })); }
  if (menus) { menus.take(kept.menus, st.frame); off.push(hearMenus(design, feature.menus, menus.click)); }
  // The HTML nodes (graph/html.js): their own HTML on the page, where it stands, and "look" as a picture.
  const htmls = feature.htmls ? createHtmls(feature.htmls, { put: (k, v) => { opt[k] = v; }, look: options.look || null, backend, changed: () => { redraw = true; schedule(); } }) : null;
  if (htmls) off.push(() => htmls.destroy());
  // What the Texts say that only the video card knows (graph/says.js), and the clock on the wall (graph/clocks.js).
  const sayLogs = feature.says ? createSayLogs(feature.says, backend) : null;
  const idler = feature.idle ? idleHand(feature.idle) : null; // an Idle Pointer that moves the pointer of the whole graph
  const clocks = feature.clocks ? createClocks(feature.clocks, { put: (k, v) => { opt[k] = v; if (curves?.has(k)) curves.values[k] = v; } }) : null;
  let asked = null; // the wires that are being read together (the scenes ask for it while they are made)
  const scenes = feature.scenes ? createScenes(feature.scenes, { backend, opt, pure, keysOf: (k) => tracks.get(k), inspected: () => asked || st.inspect, setAt: (f) => { inputsAt(f); directors?.at(f); }, cutOf: (id, f) => directors?.cutAt(id, f) || null }) : null;
  scenes?.take(kept.scenes);
  // What holds files or state of its own beside the grids (each null when the graph has none of it), and what each
  // answers: forget, what it sent the card is sent again after a jump in time (rewind, cameFrom; depths look again);
  // loaded, the page waits for its files; destroy, it goes with the page. The lists below are made from this one, in
  // this order, so a new holder is one line here. (Until 30 Dec 2026 each list named them by hand.)
  const HOLDERS = [
    ['curves', curves, { forget: true, loaded: true }], ['orders', orders, { forget: true }],
    ['films', films, { loaded: true, destroy: true }], ['meshes', meshes, { forget: true, loaded: true, destroy: true }],
    ['caches', caches, { forget: true, loaded: true, destroy: true }], ['audio', audio, { loaded: true, destroy: true }],
    ['sculpts', sculpts, { forget: true }], ['outlines', outlines, { forget: true }], ['paints', paints, { forget: true }],
    ['depths', depths, { forget: (d) => d.again(), loaded: true, destroy: true }],
    ['scenes', scenes, { destroy: true }], ['directors', directors, { destroy: true }], ['type', type, { destroy: true }],
    ['instances', instances, { loaded: true, destroy: true }], ['pics', pics, { loaded: true }],
    ['design', design, { loaded: true }], // (design goes last of all, after the backend: destroy below)
  ].filter(([, h]) => h);
  // rewound: from step 0 (a sculpt then forgets what it keeps over a jump as well)
  const forgetHeld = (rewound = false) => { for (const [name, h, does] of HOLDERS) if (does.forget) (does.forget === true ? h.forget(name === 'sculpts' ? rewound : undefined) : does.forget(h)); };
  // How many of the next n steps can be taken: not more than there are readings for (a Scenes, a Director), and not
  // into a state of a Director whose comps are still being built (they are built one cue ahead, so mostly they are there).
  const nearSig = { v: '' };
  function canStep(f, n) {
    n = Math.min(n, scenes ? scenes.ready(f) : Infinity, directors ? directors.ready(f) : Infinity, instances ? instances.ready() : Infinity);
    if (!directors || !instances?.pending().length) return n;
    for (let k = 0; k < n; k++) {
      inputsAt(f + k); directors.at(f + k);
      const ids = (feature.directors || []).flatMap((d) => reachOf(feature, d.id, directors.stateAt(d.id, f + k), opt));
      if (instances.waits(ids)) { instances.prepare(ids); return k; }
    }
    return n;
  }
  // "Stop here" (the studio, CONCEPT.md "Debugging can stop the clock"): the clock stops on exactly the step where a cue
  // fires, an Event lets one through, an input of one fires, or a number the runtime knows passes a threshold. The steps
  // a picture takes are looked at before it takes them (the Directors are worked out ahead, as canStep does), so the
  // picture that stays is the one of that step. stops: [{ kind: 'cue', node, cue (-1: any) } | { kind: 'event', node }
  // | { kind: 'fire', node, input } | { kind: 'pass', key, value }], by the ids of the flat graph.
  let stops = [], stopsAll = []; // (stopsAll: also those inside comps, instances.js)
  const passed = (key, g) => { if (g <= 0) return false; inputsAt(g - 1); directors?.at(g - 1); const a = +opt[key]; inputsAt(g); directors?.at(g); const b = +opt[key], v = stops.find((x) => x.key === key)?.value; return Number.isFinite(a) && Number.isFinite(b) && (a < v) !== (b < v); };
  function stopAt(g) {
    for (const s of stops) {
      if (s.kind === 'cue') { const c = directors?.firedAt(s.node, g); if (c && (s.cue < 0 || s.cue === c[2])) return { ...s, frame: g, state: c[1] }; }
      else if (s.kind === 'event') { if (directors?.firedAt(s.node, g)) return { ...s, frame: g }; }
      else if (s.kind === 'fire') { if (directors?.firedAt(s.node, g, s.input)) return { ...s, frame: g }; }
      else if (s.kind === 'pass' && s.key in opt && passed(s.key, g)) return { ...s, frame: g };
    }
    return null;
  }
  // How many of the next n steps to take: up to and with the first one that stops (st.stopped says which).
  function stopIn(f, n) {
    if (!stops.length || n <= 0) return n;
    for (let k = 0; k < n; k++) { inputsAt(f + k); directors?.at(f + k); const why = stopAt(f + k); if (why) { st.stopped = why; return k + 1; } }
    return n;
  }
  // After the steps: build the comps one cue away from where each Director is now, beside the picture.
  function buildNear() {
    if (!directors || !instances?.pending().length) return;
    // (a Director with ahead "asked" builds a state only when a cue goes there: canStep)
    const near = new Map([...directors.near()].filter(([id]) => feature.directors?.find((d) => d.id === id)?.ahead !== false)), sig = JSON.stringify([...near]);
    if (sig === nearSig.v) return;
    nearSig.v = sig;
    instances.prepare([...near].flatMap(([id, list]) => list.flatMap((s) => reachOf(feature, id, s, opt))));
  }
  // The length of the project, and whether it starts again at its end (a graph says so itself).
  st.duration = feature.duration || 0; st.loop = !!feature.loop;
  // range: only this part plays, again and again ([from, to] in steps). The studio asks for it while somebody works;
  // it is no part of the project, and a render knows nothing of it. A graph without memory is at its start at once. One
  // with memory starts from 0 and takes the steps up to there unseen (catchUp): the last picture stays until it is there.
  let range = null, batch = 4, waiting = false;
  st.catching = null; // the step it is on its way to
  const endAt = () => (input.recording ? Infinity : range ? range[1] : st.loop && st.duration > 0 && feature.graph && !offline ? Math.round(st.duration / DT) : Infinity);
  // Back to step 0 as after a new mount, without building anything again.
  function rewind() {
    backend.reset(sculpts?.kept());
    st.frame = 0; st.settled = false; st.watched = false; acc = 0; lastNow = 0; pendingShift = 0;
    (feature.blocks || []).forEach((b) => fresh.add(b)); carried = []; warm = false;
    evLast.clear(); sigView = ''; // the mask went with the grids
    forgetHeld(true); tableSent = ''; lettersSent = ''; // (HOLDERS)
    scenes?.reset(); directors?.reset(); input.unsay(); menus?.reset(); modes?.reset(); sayLogs?.reset(); mixers?.reset(); instances?.reset();
    restartDue = false; sfxHigh.clear();
    wasAt.clear(); emitted.clear(); // (the step before the first has no numbers of the run before: a moving Transform gets no push from the end of it)
  }
  // A Restart was heard (graph/restart.js): from step 0 again, as a new visit. A value of the project with "keep" keeps
  // what it is now, as after a reload; the others go back to their start.
  function restart() {
    if (vars?.kept.length) { const now = vars.at(st.frame * DT); vars.keep(st.frame * DT); for (const name of vars.kept) input.start(name, now[name]); }
    cache?.clear(); rewind();
    st.restarts = (st.restarts || 0) + 1; redraw = true;
  }

  // ----------------------------------------------------------- the sim cache
  // Copies of the simulation along the way (core/simcache.js), so going back starts at the nearest one: of its memory
  // grids (feature.memory), as a rebuild that keeps the simulation carries them over. Only for a graph whose memory is
  // all in its grids: the parts below keep a state of their own over steps, and have no copy (yet).
  const cacheWhy = !feature.graph ? 'no graph' : pure ? 'no memory: every step is there at once' : offline ? 'a render' : backend.N ? 'a page with roles'
    : feature.lightMemory ? 'light that settles' : instances ? 'comps' : scenes ? 'a Scenes' : directors && (feature.directors || feature.eventNodes || feature.heard) ? (feature.directors ? 'a Director' : 'an Event') : menus ? 'a Menu' : modes ? 'modes' : sayLogs ? 'Texts that keep what they said' : mixers ? 'a mixer' : !backend.keep ? 'this backend' : '';
  const cache = cacheWhy ? null : createSimCache({ backend, grids: Object.keys(feature.memory || {}), budget: ({ low: 192, high: 768, ultra: 2048 }[qName] || 768) * 2 ** 20,
    disk: { budget: 16 * 2 ** 30, every: 120 } }); // (a simulation whose one copy does not fit: on disk, see simcache.js)
  // What the steps hold besides the grids.
  // (also what the points emitted so far and the numbers of the step before: a seek back goes on as playing did)
  const cpuNow = () => ({ fresh: [...fresh], carried, warm, emitted: [...emitted], wasAt: [...wasAt] });
  // To the nearest copy at or before this step (st.frame: steps taken). Only when that is nearer than where it is now,
  // or the step is behind. Says whether it went there; then the steps up to frame are taken as before.
  // Only the memory is kept: the grids that are worked out within a step are there again after one step, so a copy is
  // always followed by at least one step (near(frame - 1)).
  function fromCache(frame) {
    const e = cache?.near(frame - 1);
    if (!e || (e.step <= st.frame && frame >= st.frame)) return false;
    if (!cache.restore(e)) { cache.clear(); return false; }
    cameFrom(e);
    return true;
  }
  // What the steps held at that copy, after its grids are back.
  function cameFrom(e) {
    st.frame = e.step; st.settled = true; acc = 0; lastNow = 0; pendingShift = 0;
    fresh.clear(); for (const b of e.cpu.fresh) fresh.add(b); carried = e.cpu.carried; warm = e.cpu.warm;
    if (e.cpu.emitted) { emitted.clear(); for (const [k, v] of e.cpu.emitted) emitted.set(k, v); }
    if (e.cpu.wasAt) { wasAt.clear(); for (const [k, v] of e.cpu.wasAt) wasAt.set(k, v); }
    evLast.clear(); sigView = ''; // (as rewind: what was drawn from the page is drawn again)
    forgetHeld(); tableSent = ''; lettersSent = ''; // (HOLDERS)
    redraw = true;
  }
  // The same, also from a copy on disk (async: it is read first).
  async function fromFar(frame) {
    const e = cache?.nearFar(frame - 1);
    if (!e?.disk) return fromCache(frame);
    if (e.step <= st.frame && frame >= st.frame) return false;
    const k = await cache.load(e);
    if (!k || dead || !backend.writeIn(k)) return false;
    cameFrom(e);
    return true;
  }
  // Numbers or keys changed: the copies go, unless every one of them only changes how it looks (feature.afterSim).
  const afterSim = new Set(feature.afterSim || []);
  const cacheGone = (keys = null) => { if (cache && (!keys || keys.some((k) => !afterSim.has(k)))) cache.clear(); };

  // ----------------------------------------------------------- one frame
  let pendingShift = 0, shot = null, drawnTile = null;
  // The canvas became wider or higher since the last step: what is in the middle moved by half of that, and what a
  // simulation of a graph holds goes along, as it does when the page scrolls. (With roles the page says where things are.)
  let sizeWas = null;
  const grown = () => { const now = [pane.w, pane.h], was = sizeWas; sizeWas = now; return !was || !feature.graph || lastItems.length ? [0, 0] : [(now[0] - was[0]) / 2, (now[1] - was[1]) / 2]; };
  const pool = Array.from({ length: backend.maxSteps }, () => new Float32Array(P_COUNT * 4));

  // What the Texts say at a step: a number of plain code, one that was read back, what the page gave.
  const sayRange = new Map((feature.says || []).map((s) => [`${s.id} ${s.name}`, s.range]));
  const said = (step) => (id, name) => { if (!sayLogs?.has(id, name)) return curves?.tell(id, name) ?? null; const v = sayLogs.value(id, name, step), r = sayRange.get(`${id} ${name}`); return v !== null && r ? +r[0] + (r[1] - r[0]) * v : v; };
  function sayWhat(step) {
    return design.fill({ known: orders?.known, time: step * DT, still: (st.paused || st.still) && !manual, word: (name) => input.wordAt(name, st.frame * DT),
      value: said(step) });
  }
  // The step of the picture on the canvas: the last one taken. st.frame counts the steps, so it is the one that comes next.
  const shown = () => Math.max(0, st.frame - 1);
  // The clicks and keys of the input for a picture without a step: what came after that step came just now, not later.
  const marksAt = (m, time) => ({ ...m, press: Math.min(m.press, time), release: Math.min(m.release, time), keys: m.keys.map((v) => Math.min(v, time)) });
  // steps simulation steps of dt seconds. dt = 0 only shifts (scrolling).
  // Without a step the picture is that of the last step again: the clock and the keys as they were then, because that is
  // what the memory of the graph holds. So a paused picture, a render and playing show the same at the same step.
  // at: the moment to draw, in steps, when it is another than that (between()).
  // feed: draw only the picture a model is going to look at.
  // asks: read these wires at the step that is on the canvas, all of the same one (readTogether below), and draw nothing.
  // For the Render target, which follows whole paths of light (graph/pathtrace.js): how many times the picture of this
  // step was drawn already. Every time adds paths to the mean; a picture that is not said to follow on one starts anew.
  let drawnBefore = 0;
  // A breather after every pass of a Render: once the GPU is done with it, as long again as it took. So a long render,
  // or a paused picture that draws on by itself, never holds the GPU at full load for minutes on end.
  let resting = false;
  // A picture that rests is made smooth: the same moment drawn again, each time shifted by another part of a pixel, and the
  // backend keeps the mean (core/smooth.js). smoothK: how many are in the mean; any other picture starts it again.
  const smoothing = smoothsAtRest(options) && Array.isArray(opt.renderJitter);
  let smoothK = 0, smoothNow = null, smoothOff = false, smoothMore = 0;
  // The Output's anti-alias "temporal": every picture drawn shifted by the next place (taaK) and mixed with the ones before
  // it (core/smooth.js); the history starts again after a jump in time (a seek, the loop of the timeline) or a new size.
  const temporal = feature.antialias === 'temporal' && !offline && Array.isArray(opt.renderJitter);
  let taaK = 0, taaAt = null, taaSig = null;
  function smoothRest() {
    if (!smoothing || smoothOff || smoothK >= STILL_SAMPLES || dead || backend.lost || !st.settled) return false;
    const k = smoothK + 1;
    smoothNow = { at: smoothPlace(k), q: { blend: 1 / k, reset: k === 1, clip: false } };
    // The light of a path tracer goes on adding rays; a still picture that grew keeps what it grew (stillPasses: -1).
    if (feature.lightPasses?.length) drawnBefore = refines + k;
    keepStill = grownStill;
    try { simFrame(0, 0, true); } finally { smoothNow = null; keepStill = false; }
    smoothK = st.smoothed = k;
    return true;
  }
  const breathe = async (t0) => { await backend.done(); await new Promise((r) => setTimeout(r, Math.min(performance.now() - t0, 4000))); };
  var tapped = null; // api.tap (var: a model may draw a step before this line is reached)
  var keepStill = false, grownStill = false; // a grab of a picture that grew while it stood still keeps it (stillPasses: -1 says so)
  function simFrame(steps, dt, present, at = null, feed = null, asks = null) {
    if (smoothing || temporal) { opt.renderJitter = smoothNow ? [...smoothNow.at, 0] : [0, 0, 0]; if (!smoothNow && present === true) smoothK = st.smoothed = 0; } // (a preview, a probe or a pass for a cook draws beside the picture: its mean stays)
    let taaNow = null;
    if (temporal && !smoothNow && present === true && !feed && !asks) {
      const next = (at ?? st.frame) + (dt > 0 ? steps : 0), cut = taaAt === null || next < taaAt || next - taaAt > Math.max(steps, 1) + 1;
      taaK++; opt.renderJitter = [...smoothPlace(taaK), 0]; taaNow = { blend: 0, reset: cut, clip: true }; taaAt = next;
    }
    // With Comp nodes the steps go one at a time: before each one the comps they show take theirs.
    if (instances && dt > 0 && steps > 1) { for (let s = 1; s < steps; s++) simFrame(1, dt, false); return simFrame(1, dt, present); }
    if ((feature.lightPasses?.length || feature.stillPasses?.length) && present === true && !feed && !asks) { const pass = dt > 0 && steps > 0 ? 0 : drawnBefore; for (const k of feature.lightPasses || []) opt[k] = pass; for (const k of feature.stillPasses || []) opt[k] = keepStill ? -1 : pass; if (!keepStill) grownStill = pass > 0; drawnBefore = 0; }
    const again = at === null && !(dt > 0 && steps > 0), moved = at !== null && at !== st.frame && !(feed && at === shown());
    at ??= again ? shown() : st.frame;
    const marks = again ? marksAt(input.marks, at * DT) : input.marks;
    const page = again ? (name, time) => { const got = input.pageAt(name, Math.abs(time - at * DT) < 1e-6 ? st.frame * DT : time); return got && { ...got, at: Math.min(got.at, time) }; } : input.pageAt;
    // A set of the small pictures (thumbs): its kernel reads how many tiles go beside each other where a probe reads which wire.
    const tilesAcross = typeof present === 'string' && feature.atlas?.passes.includes(present) ? feature.atlas.cols : null;
    const dpr = Math.min(devicePixelRatio || 1, opt.maxDpr);
    const outW = Math.max(1, Math.round(pixelRatio ? pane.cssW * pixelRatio : pane.cssW * dpr * opt.scale));
    const outH = Math.max(1, Math.round(pixelRatio ? pane.cssH * pixelRatio : pane.cssH * dpr * opt.scale));
    // (with an upscale every kernel works at the size inside; only the last step to the canvas knows the size outside)
    const up = upscale ? { ...upscale, w: outW, h: outH } : null;
    const [rw, rh] = up ? insideOf(up, outW, outH) : [outW, outH];
    const n = backend.N ? Math.max(1, Math.round(st.activeN)) : 0;
    if (dt > 0 && steps > 0) menus?.from(at);
    const views = scenes?.frame(at, dt > 0 ? steps : 0, st.paused || st.still), inView = views?.[views.length - 1].runs;
    if (views) for (const v of views) for (const b of v.fresh) if (feature.blocks.includes(b)) v.again = [...(v.again || []), b];
    if (inView) design?.show(inView, views[views.length - 1].texts);
    // A cut starts the history of the anti-alias again: another scene in front (a Scenes, also one a Director cuts; the one it fades from does not count) or a comp
    // that comes or goes. Otherwise the first pictures after it would mix in the scene before.
    if (taaNow) {
      const shownNow = views ? views[views.length - 1].show : null;
      const sig = (shownNow ? Object.entries(shownNow).map(([id, l]) => id + ':' + (l[0]?.[0] ?? -1)).join(',') : '') + '|' + (instances?.onSig?.() ?? '');
      if (taaSig !== null && sig !== taaSig) taaNow.reset = true;
      taaSig = sig;
    }
    if (taaNow?.reset) st.taaStarts = (st.taaStarts || 0) + 1; // (how often the history started again: tools/taa.mjs)
    clocks?.at(at * DT, { live: dt > 0 && steps > 0, fixed: offline || fixedClock });
    // Curves are worked out for the last step of this frame, and only drawn and uploaded when they changed.
    if (feature.routes?.length) sendLetters(); // (the ways of a Grid Route go from letter to letter)
    // A Director that drives curves has to be there before them: its step is worked out now, and looked up below.
    if (directors && curves) { const last = at + (dt > 0 ? Math.max(steps - 1, 0) : 0); inputsAt(last); directors.at(last); }
    htmls?.update({ value: said(at + (dt > 0 ? Math.max(steps - 1, 0) : 0)), word: (name) => input.wordAt(name, st.frame * DT), time: (at + (dt > 0 ? Math.max(steps - 1, 0) : 0)) * DT, w: rw, h: rh, live: !offline });
    curves?.update({ live: !offline, word: (name) => input.wordAt(name, st.frame * DT), director: (id) => [opt[id + '_now'], opt[id + '_at']], time: (at + (dt > 0 ? Math.max(steps - 1, 0) : 0)) * DT, between: moved, view: [pane.w, pane.h], pointer: input.pointer, marks, levels, scrollVel: input.scrollVel, page, still: (st.paused || st.still) && !manual, scenes: views?.[views.length - 1].numbers }, backend, rw, rh, inView);
    if (curves) st.curvesCost = curves.cost; // (what drawing and sending the curves took, in ms)
    for (const [k, v] of curves?.counts() || []) opt[k] = v; // how many rows the Tables have
    if (feature.linesAgain?.length && linesAgain(feature.linesAgain, curves, opt)) for (const k of feature.counted || []) opt[k.key] = k.count(opt);
    if (menus) design.places((id, name) => orders?.known(id, name)); // (the points a Menu stands on)
    if (design?.open && sayWhat(at + (dt > 0 ? Math.max(steps - 1, 0) : 0))) { // the Texts that say something from elsewhere
      designSig = design.signature(); sendText();
      const sig = signatures(lastItems, st.mode + designSig); sigView = sig.view; sigDoc = sig.doc; // (the rest of the mask is what it was)
    }
    const filmStep = at + (dt > 0 ? Math.max(steps - 1, 0) : 0);
    if (films) { // the keys of a film first: they say which second it has to show
      for (const l of feature.films) for (const k of [l.id + '_start', l.id + '_speed']) if (tracks.has(k)) opt[k] = valueAt(tracks.get(k), filmStep, bounds(k));
      if (scenes) Object.assign(opt, scenes.clipsAt(filmStep)); // (a film in a clip of a montage counts from that clip)
      films.update(filmStep, !manual && !st.paused && !st.still && !offline, inView, 0, at);
    }
    if (!feed) depths?.update(filmStep);
    audio?.update(filmStep, !manual && !st.paused && !st.still && !offline);
    sendTable(); sendLetters(); sendWalks(); orders?.send(); meshes?.send();
    caches?.send(Array.from({ length: asks?.length || Math.max(steps, 1) }, (_, s) => at + (dt > 0 ? s : 0)));
    sculpts?.send(); outlines?.send(); paints?.send(filmStep * DT, said(filmStep), DT);
    if (instances && !feed) {
      for (const [k, track] of tracks) if (instances.knobs.has(k)) opt[k] = valueAt(track, at, bounds(k)); // the keys on their knobs, for this step
      if (blocked) spreadBlocks(at); // the size of the blocks they stand in
      instances.step({ advance: dt > 0 && steps > 0, view: views?.[0] || null, opt, again: moved, said: said(filmStep), frame: at, page: input.pageAt, tell: input.giveAt, env: {
        viewW: pane.w, viewH: pane.h, rw, rh, debugMask: false, lamp: scene.lamp, sources: scene.sources, pointer: input.pointer, scrollVel: input.scrollVel,
        audio: levels, pulses, marks, scrollX: pane.scrollX, scrollY: pane.scrollY, ink: tone === 'light' ? 1 : 0, still: st.paused || st.still, offline, playing: !manual && !st.paused && !st.still && !offline, turn: ++turn, word: (name) => input.wordAt(name, st.frame * DT) } });
    }
    for (const id of feature.tilts || []) [opt[id + '_tx'], opt[id + '_ty']] = tiltOf(input.tilt, input.pointer, pane.w, pane.h, +opt[id + '_range'] || 30, +opt[id + '_rest'] || 0); // (graph/tilt.js)
    const params = [], grew = dt > 0 && steps > 0 ? grown() : [0, 0];
    // A slider that a hand moved since the last step (a number of feature.was without keys): it goes there over the steps
    // of this picture, not all at once in the first, so what a dragged wall hits gets an even push however many steps a
    // picture takes (a slow laptop takes two or three).
    let aim = null;
    if (feature.was && dt > 0 && steps > 1 && !asks) for (const [k] of feature.was) { const a = wasAt.get(k), b = opt[k];
      if (!tracks.has(k) && typeof a === 'number' && typeof b === 'number' && a !== b) (aim ||= []).push([k, a, b]); }
    for (let s = 0; s < (asks?.length || Math.max(steps, 1)); s++) {
      // (while nobody is there an Idle Pointer moves the pointer and presses: for this step, from the time alone)
      const hand = idler?.at((at + (dt > 0 ? s : 0)) * DT, input.pointer, marks, pane.w, pane.h);
      if (hand) opt[idler.key] = hand.idle;
      const U = packCommon(pool[s], {
        cell: opt.cell, dt,
        frame: at + (dt > 0 ? s : 0), activeN: n, totalN: backend.N,
        viewW: pane.w, viewH: pane.h, rw, rh,
        shiftX: s === 0 ? grew[0] : 0, shiftY: s === 0 && steps > 0 ? grew[1] - pendingShift : 0,
        debugMask: st.debugMask, lamp: scene.lamp, sources: scene.sources,
        pointer: hand ? hand.pointer : input.pointer, scrollVel: input.scrollVel, audio: levels, pulses, marks: hand ? hand.marks : marks,
        scrollX: pane.scrollX, scrollY: pane.scrollY, ink: tone === 'light' ? 1 : 0, inspect: tilesAcross ?? (asks ? asks[s] : st.inspect), fine: fineK,
      });
      const view = views?.[Math.min(s, views.length - 1)];
      for (const b of view?.again || []) fresh.add(b);
      for (const b of feature.blocks || []) opt[b + '_fresh'] = (view ? view.runs.has(b) : s === 0) && fresh.has(b) ? 1 : 0;
      if (view && dt > 0 && steps > 0) for (const b of view.runs) fresh.delete(b);
      for (const [k, track] of tracks) opt[k] = valueAt(track, at + (dt > 0 ? s : 0), bounds(k));
      delays?.at(at + (dt > 0 ? s : 0), opt, DT);
      if (feature.inputs) { if (again) pageIn(st.frame * DT, at * DT); else pageIn((at + (dt > 0 ? s : 0)) * DT); }
      audio?.at(at + (dt > 0 ? s : 0));
      caches?.at(at + (dt > 0 ? s : 0));
      if (s === 0) sculpts?.cook(U); // (a Sculpt on bricks: which strokes this picture works out)
      menus?.at(at + (dt > 0 ? s : 0), input);
      directors?.at(at + (dt > 0 ? s : 0));
      modes?.at(at + (dt > 0 ? s : 0));
      spreadBlocks(at + (dt > 0 ? s : 0)); // (a Director can say the arrangement)
      screensAt(at + (dt > 0 ? s : 0));
      renew?.();
      if (view) Object.assign(opt, view.numbers);
      for (const k of feature.counted || []) opt[k.key] = k.count(opt);
      // How many steps the shutter is open, for what blurs by itself: the canvas shows a picture per step.
      if (feature.shutter) { const open = shutterOpen ?? Math.min(1, Math.max(0, +(opt[feature.shutter.from] ?? 0.5))); for (const k of feature.shutter.keys) opt[k] = open; }
      for (const { end, begin, room, share } of feature.emitters || []) {
        if (view && !view.runs.has(end)) continue;
        const rows = Math.min(room, Math.max(1, Math.round(opt[begin + '_count'] * share))), was = opt[end + '_fresh'] ? 0 : emitted.get(end) || 0;
        const many = Math.max(0, opt[begin + '_rate'] * share) * dt * Math.max(0, opt[end + '_timescale']), at = Math.floor(was);
        opt[begin + '_turn'] = at % rows; opt[begin + '_part'] = was - at; opt[begin + '_many'] = Math.min(many, rows);
        if (dt > 0 && steps > 0) emitted.set(end, was + many);
      }
      if (aim) for (const [k, a, b] of aim) opt[k] = a + (b - a) * (s + 1) / steps;
      if (feature.was && dt > 0 && steps > 0) (st.wasSteps = s ? st.wasSteps : []).push(Object.fromEntries(feature.was.map(([k]) => [k, opt[k]]))); // (what each step had: for the tests)
      // (a number one step ago, for the speed of a Transform that moves: as it was at the step before, the same while it stands)
      if (feature.was) for (const [k, wk] of feature.was) opt[wk] = dt > 0 && steps > 0 && wasAt.has(k) ? wasAt.get(k) : opt[k];
      prog.lay.pack(U, looked.k === 1 || !limits.length ? opt : limited(), opt.cell);
      if (feature.was && dt > 0 && steps > 0) for (const [k] of feature.was) wasAt.set(k, opt[k]);
      params.push(U);
    }
    if (params.length) lastU = params[params.length - 1];
    menus?.paint();
    if (steps > 0) pendingShift = 0;
    if (asks) { // first every held result, as before a picture; then each wire into the probe grid, and a copy of it on its way out before the next
      const size = { gridW: st.gridW, gridH: st.gridH, activeN: n, rw, rh };
      backend.frame({ params, run: feature.plan({ steps: 0, present: 'probe', o: opt, views, size: [st.gridW, st.gridH] }), ...size });
      return asks.map((i, slot) => { backend.frame({ params, run: [{ pass: feature.probe.passOf(i), slot }], ...size }); return backend.readLater('probe'); });
    }
    // HTML letters on points: the picture waits for their numbers. With every picture still on its way this one is left out.
    let hold = null;
    if (present === true && type?.wants(inView)) { hold = type.take(); if (!hold) present = false; }
    const sizes = `${rw}x${rh},${st.gridW}x${st.gridH},${n},${opt.iters},${opt.scale}`, U = (k) => params[Math.min(k, params.length - 1)];
    // The picture itself may be left as the canvas shows it (compile.js): not while anything takes it from the canvas
    // (a grab, a clip, a render), nor while pictures are mixed (a picture that rests, temporal anti-alias) or held.
    const pictureKept = !(manual && stepGrab) && !offline && !tapped && !hold && !smoothNow && !taaNow && !grabbing;
    const keeps = still && present === true && !feed && !tilesAcross ? {
      same: (id, items) => still.same(id, items, U, id === '#image' ? `${sizes},${outW}x${outH},${up ? up.by + up.sharp : ''}` : sizes, (p) => backend.waits(p)),
      wrote: (items, by) => still.wrote(items, by),
      outside: (items, own, slot) => still.outside(items, own, (k) => params[Math.min(k, params.length - 1)], sizes),
      steady: steady ? (id, item, slot, frame) => steady.at(id, item, slot, frame, U, sizes) : null,
      image: pictureKept,
    } : still ? { same: () => false, wrote: (items, by) => still.wrote(items, by) } : null;
    if (steady && steps > 0 && !keeps?.steady) steady.forget(); // (steps that were not asked about)
    backend.frame({ ...(hold ? { hold: hold.i } : null), params, run: feature.plan({ moving: handLight.lit, steps, present, o: opt, inspect: tilesAcross ? -1 : st.inspect, views, feed, still: keeps, size: [st.gridW, st.gridH], at: dt > 0 ? at : null }), gridW: st.gridW, gridH: st.gridH, activeN: n, rw, rh , ...(up ? { up } : null), ...(smoothNow && present === true ? { smooth: smoothNow.q } : taaNow ? { smooth: taaNow } : null) });
    if (hold) type.sent(hold, inView, manual); else if (present) fitCanvas();
    if (keeps?.steady && dt > 0 && steps > 0) steady.read(at + steps - 1); // (has a Follow come to rest?)
    // The watch grids hold numbers once they were written for a picture of this graph; before that they hold zeros
    // (a pass that is still being built is left out of the run as well).
    if (present && feature.watch && !feature.watch.grids.some((g) => backend.waits(g.grid))) st.watched = true;
    if (present && !tilesAcross && feature.probe && !(st.inspect >= 0 && backend.waits(feature.probe.passOf(st.inspect)))) { st.probed = st.inspect; st.probedAt = at + (dt > 0 ? Math.max(steps - 1, 0) : 0); } // the probe grid now holds that wire, of that step
    if (present) { st.drawn++; tapped?.(canvas); if (present === true && !manual) sent(); if (!manual) handDrew(performance.now()); }
    if (dt > 0) st.frame += steps;
    if (dt > 0 && steps > 0) { if (scenes) scenes.read(); else fresh.clear(); directors?.read(); sayLogs?.read(st.frame - 1); mixers?.read(st.frame - 1); buildNear(); carried = []; cache?.passed(st.frame - steps, st.frame, cpuNow()); }
    st.renderW = rw; st.renderH = rh; st.upscale = up ? { by: up.by, scale: up.scale, inside: [rw, rh], outside: [outW, outH] } : null;
    if (restartDue) { restartDue = false; restart(); } // (a Restart was heard at a step of this picture)
    if (present && canvas.style.opacity !== '1') { // (the canvas fades in over 0.15 s, above the poster)
      canvas.style.opacity = '1'; posterGone();
      // Two marks of the start (tools/firstpicture.mjs): "picture" when something stands where the graph goes (a poster
      // that painted, or this), "live" when the graph itself is drawn.
      if (!offline) { mark('bbops:live'); mark('bbops:picture'); }
    }
  }

  // ------------------------------------------------------------- events
  // An Event Out counts in its grid how often it fired. A few times per second
  // that count is read back; each new firing becomes the event
  // "bbops-live:event" on the document, { name, count, value }.
  const evLast = new Map();
  let evBusy = false, evTick = 0;
  function pollEvents() {
    if (!feature.events?.length || evBusy || dead || backend.lost || ++evTick % 4) return;
    evBusy = true;
    (async () => {
      try {
        for (const ev of feature.events) {
          const cell = await backend.readCell(ev.grid, 0, 0);
          if (!cell) return; // (let go meanwhile)
          const n = cell[0];
          const was = evLast.get(ev.id);
          evLast.set(ev.id, n);
          if (was === undefined || n <= was) continue; // the first look, or a restart
          for (let k = 0; k < Math.min(n - was, 8); k++) {
            document.dispatchEvent(new CustomEvent('bbops-live:event', { detail: { name: ev.name, count: was + k + 1, value: was + k + 1 } }));
            if (ev.osc) oscLinks.get(ev.osc)?.send(ev.name, was + k + 1); // (an OSC Out)
          }
        }
      } catch { /* the graph was replaced while looking */ }
      evBusy = false;
    })();
  }

  // ------------------------------------------------------------ governor
  // If the device cannot hold 60, first fewer pixels in the picture, down to one for every CSS pixel, so a sharp screen
  // gives some of its sharpness first. The grids and the simulation stay as they are: the same picture, drawn with fewer
  // pixels. Then, for a graph on "auto" at the Desktop level, the Web level (weblimits.js): the graph is built again with
  // what it holds kept, and the computer remembers it (slowDevice). Then, for a fluid, half and a quarter of its points
  // (weblimits.js fewerPoints), and fewer particles. Then fewer pixels than CSS pixels, down to half of them each way:
  // softer, but it moves. These only below 28 a second, not at 30: a laptop on its battery may hold the browser at 30,
  // and none would help then. Then fewer steps of the simulation for each picture. Only if all that does not help and
  // it stays under 16 a second, a still image.
  // A step takes away a quarter of the pixels each way, or up to half where the pictures take far longer than they may: the
  // time of a slow picture goes with its pixels, so a slow phone is at the size it can hold after one window, not three.
  // The governor looks at windows of at least 1.5 seconds and 8 pictures, and at the middle one of each (the median):
  // a hitch does not count, and a slow computer is judged as soon as a fast one, not after 90 of its slow pictures.
  // Quality "ultra" is made for a render: every picture is the next step, however long it takes.
  // So nothing is skipped and nothing is turned down; played live it may stutter or run slow.
  const everyStep = qName === 'ultra';
  const gov = { win: [], sum: 0, seen: 0, start: 0, base: 0, slow: 0, most: Math.min(4, Math.max(1, Math.round(+qs.get('steps')) || heldLadder(options)?.most || options._most || 4)), taken: 0, pics: 0, off: offline || everyStep || qs.has('nogov') || options.governor === false, floor: backend.N * 0.25, scale: opt.scale,
    // up: '' (may try the upscale), 'trying', 'kept', 'tried' (it did not save enough) or 'never' (asked for, a render,
    // or a graph that draws its own letters or lines)
    up: upAsked || offline || drawsLines(feature) ? 'never' : options._upscale ? 'kept' : options._upscale === false ? 'tried' : '',
    // The work of a picture, measured now and then: the time of the tick on the processor and from its end until the card
    // has done it (landed). A picture that comes late while that work is small is held back by the browser or the screen
    // (a battery, a 30 Hz screen, a tab in the back): fewer pixels would not help, so nothing is turned down then.
    work: [], every: 0,
    // What was turned down in place and can be turned up again (pixels, particles, steps a picture): the last drop is
    // judged by the next window (back when it gained nothing, and that lever is not used again on this page: it turns
    // at most once to and fro), the ones
    // kept are tried up again, last first, after upWait of smooth pictures; a try up that is slow again goes back and
    // doubles the wait. judge, trial: the drop or the try up the next window looks at.
    kept: [], useless: new Set(heldLadder(options)?.useless || []), judge: null, trial: null, smooth: 0, upWait: 2000 };
  // (what the page held goes up again as a drop that was kept does, after smooth pictures: to where the first build stood)
  const held = heldLadder(options);
  gov.top = held?.top ?? (soft ? Math.max(opt.scale, soft.from) : opt.scale);
  if (soft && !held && opt.scale < soft.from * 0.99) { const to = opt.scale; gov.kept.push({ kind: 'soft', note: 'one pixel per CSS pixel to begin with', undo: () => leversTo({ ...leversNow(), scale: soft.from }), redo: () => leversTo({ ...leversNow(), scale: to }) }); }
  if (held && (held.scale < gov.top * 0.99 || held.most < 4)) gov.kept.push({ kind: 'held', note: 'what this page held', undo: () => leversTo({ scale: Math.max(opt.scale, gov.top), n: st.targetN, most: 4 }), redo: () => leversTo({ scale: held.scale, n: st.targetN, most: held.most }) });
  function workOf(w0) {
    if (gov.off || manual || ++gov.every % 6 || !backend.landed) return;
    const cpu = performance.now() - w0, g0 = performance.now(), mine = current;
    backend.landed().then((done) => { if (done !== null && mine === current) { gov.work.push(cpu + performance.now() - g0); if (gov.work.length > 12) gov.work.shift(); } }, () => {});
  }
  // The levers that are turned in place: what they are now, and back to that.
  const leversNow = () => ({ scale: opt.scale, n: st.targetN, most: gov.most });
  const leversTo = (l) => { opt.scale = l.scale; st.targetN = l.n; gov.most = l.most; redraw = true; };
  // A drop in place: done by f, judged by the next window.
  function dropIn(kind, mid, f) {
    const was = leversNow(), work = gov.work.length >= 3 ? [...gov.work].sort((a, b) => a - b)[gov.work.length >> 1] : null;
    f(); const now = leversNow(); gov.work = [];
    gov.judge = { kind, before: mid, work, note: st.govNote, undo: () => leversTo(was), redo: () => leversTo(now) };
  }
  const onAuto = onAutoOf(options);
  const autoLevel = onAuto && qName === 'high', byMemory = onAuto && qName === 'low' && !coarseNow() && !slowHere && st.levelWhy !== 'graph'; // (at the Web level because the graph asks: that says nothing of the device)
  const SOFTEST = 0.5; // the fewest pixels per CSS pixel, each way
  const liveCamera = !offline && (feature.films || []).some((l) => l.kind === 'camera');
  const simulates = !!feature.fewer; // (a fluid, smoke, cloth or block of points: steps that cost, see weblimits.js)
  const fewerLeft = onAuto && qName === 'low' && !!feature.fewer && feature.fewer.share > 0.25 && !!simKey(pageOptions?.graph);
  // (less to simulate by the memory of this computer, not by this page: forgotten again when it runs fast with it)
  const fewerByMemory = onAuto && feature.fewer?.share < 1 && !pageOptions?._points && !hereShare(pageOptions?.graph, pageOptions?.work);
  // The same graph built again in its place, with the scale the governor has come to. keep: what it holds goes along,
  // and the clock goes on where it was, as the studio does after a change; numbers that came while it was built go along too.
  function rebuildHere(extra) {
    const was = pageOptions, scale = opt.scale;
    setTimeout(() => {
      if (current !== api) return;
      // (the numbers among them: the words of a Text, a file or a name are no parameter of the build, and come after it)
      mount({ ...was, params: { ...was.params, ...Object.fromEntries(Object.entries(given).filter(([k]) => k in opt)) }, _scale: scale, _most: gov.most, ...(gov.up ? { _upscale: gov.up === 'kept' ? GOVERNOR_UPSCALE : false } : null), stale: () => current !== api, ...extra })
        .then((next) => { if (next && next !== api && next.st) { if (extra.keep) next.st.frame = Math.max(next.st.frame, st.frame); if (Object.keys(given).length) next.set({ ...given }, true); } })
        .catch(() => {});
    }, 0);
  }
  // (the build again for the Web level, once the person is still: see actedAt; dropped when another build came meanwhile)
  function whenStill(go, since) {
    if (current !== api) return;
    const now = performance.now();
    if (now - actedAt >= STILL_MS || now - (since ?? now) >= STILL_MOST) return go();
    if (since === undefined) st.govNote += ', built again once you are still';
    setTimeout(() => whenStill(go, since ?? now), 250);
  }
  // What the page keeps of the ladder after each window: the levers as they stand, and what gained nothing.
  function govern(ms) {
    const was = gov.windows;
    judge(ms);
    if (gov.windows === was || current !== api) return;
    const k = ladderKey(pageOptions?.graph, pageOptions?.work);
    if (!k || !onAuto) return;
    const l = leversNow(); // (a drop the next window would have judged counts: what the page held goes up again as it may)
    ladderHere.set(k, { scale: l.scale, most: l.most, top: gov.top, useless: [...gov.useless], n: nodeCount(pageOptions.graph) });
  }
  function judge(ms) {
    if (gov.off || (manual && !manualGoverned) || !(ms > 0)) return;
    ms = Math.min(ms, 1000); // (a picture that took longer is a hitch, or this device is far too slow either way)
    gov.start += ms;
    // Far too slow: three pictures in a row of over 100 ms each are a window of their own, also at the start (on the
    // small Radeon a 3D scene came to its first verdict after some 15 s). A hitch among fast pictures is one, not three.
    if (ms > 100) { (gov.lead ||= []).push(ms); if (gov.lead.length > 3) gov.lead.shift(); } else gov.lead = [];
    const quick = gov.lead.length === 3;
    if (++gov.seen <= 45 && gov.start < 1500 && !quick) return; // start-up does not count
    if (quick) { gov.win = gov.lead; gov.sum = gov.win.reduce((a, b) => a + b, 0); gov.lead = []; }
    else { gov.win.push(ms); gov.sum += ms; if (gov.win.length < 8 || gov.sum < 1500) return; }
    const mid = gov.win.sort((a, b) => a - b)[gov.win.length >> 1];
    gov.lastSum = gov.sum; gov.windows = (gov.windows || 0) + 1;
    const each = gov.pics ? gov.taken / gov.pics : 1; // steps of the simulation in a picture, over this window
    gov.win.length = 0; gov.sum = 0; gov.taken = 0; gov.pics = 0;
    if (gov.up === 'trying') {
      // The window with the upscale that was tried (the time of a whole picture, so with what the upscale costs itself):
      // kept when a picture costs a fifth less, else off again, for good
      // on this page (it goes along when the governor builds again), so it never goes to and fro.
      if (mid <= gov.upFrom * GOVERNOR_UPSCALE.keep) { gov.up = 'kept'; st.govNote = `the picture at ${Math.round(GOVERNOR_UPSCALE.scale * 100)} % inside, brought to the canvas by FSR 1: ${gov.upFrom.toFixed(0)} ms a picture, now ${mid.toFixed(0)}`; }
      else { gov.up = 'tried'; upscale = null; redraw = true; st.govNote = `no upscale: ${gov.upFrom.toFixed(0)} ms a picture without it, ${mid.toFixed(0)} with it`; }
      return;
    }
    const real = !manualGoverned; // (run(n, ms, true) makes a device slow by hand: its pictures take no longer for more pixels, and have no work to measure)
    const span = gov.lastSum; // (how long that window was)
    if (real && gov.judge) {
      // (by the work of a picture where that was measured on both sides: the time between pictures goes in steps of the
      // screen's frames and jumps with a hitch; else by that time)
      const j = gov.judge, wNow = gov.work.length >= 3 ? [...gov.work].sort((a, b) => a - b)[gov.work.length >> 1] : null;
      const worse = mid > j.before * 0.5 && (j.work !== null && wNow !== null ? wNow > j.work * 0.9 : mid > j.before * 0.9); // (pictures twice as fast: it helped, whatever the work says)
      if (!j.waited && j.work !== null && wNow === null) { j.waited = true; return; } // (one window more, for the work to be measured)
      gov.judge = null;
      if (worse) { j.undo(); gov.useless.add(j.kind); st.govNote = `${j.note}: it gained nothing (${j.before.toFixed(0)} ms a picture, then ${mid.toFixed(0)}), so back`; return; }
      gov.kept.push(j);
    }
    if (real && gov.trial) {
      const t = gov.trial; gov.trial = null;
      if (mid > 21) { t.redo(); gov.kept.push(t); gov.upWait = Math.min(64000, gov.upWait * 2); st.govNote = `${t.note}: tried more again, too slow (${mid.toFixed(0)} ms a picture), so back for ${Math.round(gov.upWait / 1000)} s`; return; }
      st.govNote = `back up: ${mid.toFixed(0)} ms a picture`;
    }
    if (real && mid <= 18 && gov.kept.length) {
      gov.smooth += span;
      if (gov.smooth >= gov.upWait) { gov.smooth = 0; gov.trial = gov.kept.pop(); gov.trial.undo(); st.govUps = (st.govUps || 0) + 1; st.govNote = `trying more again after ${(gov.upWait / 1000).toFixed(0)} s of smooth pictures`; return; }
    } else gov.smooth = 0;
    if (byMemory && mid < 8 && opt.scale >= gov.scale * 0.99) rememberSlow(false); // (fast at the Web level: maybe not at Desktop)
    if (fewerByMemory && mid < 8 && opt.scale >= gov.scale * 0.99) { rememberFewer(pageOptions.graph, 1, pageOptions.work); pointsHere.set(simKey(pageOptions.graph, pageOptions.work), { share: feature.fewer.share, n: nodeCount(pageOptions.graph) }); } // (fast with less: maybe with all of it, on the next visit; on this page it stays)
    if (mid <= 21) { gov.slow = 0; return; }
    // Held back, not slow: the work of a picture is under half of the time between pictures (and less than a frame at 60).
    const work = gov.work.length >= 3 ? [...gov.work].sort((a, b) => a - b)[gov.work.length >> 1] : null;
    st.govWork = work;
    if (real && work !== null && work < mid * 0.5 && work < 14) { gov.slow = 0; st.govNote = `held at ${Math.round(1000 / mid)} a second by the browser or the screen: a picture takes ${work.toFixed(1)} ms of work`; return; }
    // (a phone that may come to the upscale: its passes are made beside the pictures from the first slow window on)
    if (!gov.up && coarseNow() && qName === 'low') backend.upReady?.(GOVERNOR_UPSCALE.by);
    // The first slow window within six seconds of the start gets a second look: on a first visit the video card still
    // builds what it draws for the first time and the pictures of the page still come in, and what is turned down for
    // that never comes back (the S24, 26 Dec 2026: 13 pictures a second on a first visit, 50 on the second).
    // A build that began before the governor took a step on this page (a studio build, which waits its turn): the step
    // again at once, without the ladder of steps and pixels before it.
    const late = onAuto && qName === 'low' && mid > 36 && current === api && pageOptions?.graph
      && ((feature.skins && !feature.skins.coarse && heldHere(pageOptions.graph, pageOptions.work, 'skin')) || (feature.solve && !feature.solve.one && heldHere(pageOptions.graph, pageOptions.work, 'solve')));
    if (late) { gov.off = true; st.drops++; st.govNote = 'what this device needed on this page before (a coarser skin, one substep for the fluid)'; rebuildHere({ keep: true }); return; }
    if (gov.start < 6000 && !gov.early) { gov.early = true; return; }
    if (!gov.base) gov.base = mid; // this slow at full quality
    const dpr = Math.min(devicePixelRatio || 1, opt.maxDpr), least = 1 / dpr;
    if (mid > 36 && each > 1.5 && gov.most > 1 && simulates && !liveCamera && !gov.useless.has('first steps')) {
      // A graph that simulates and takes more than one step in a picture to keep up with the clock: those steps are what
      // makes the picture slow, and every slower picture asks for more of them. So first fewer steps for each picture
      // (it runs slower than the clock, as a simulation that takes one step a frame does), before pixels or a level,
      // which would be judged by a time that is mostly the steps. Not at 30 a second (mid > 36): a laptop on its battery
      // may hold the browser there, and two steps a picture are then what real time asks for (28 Dec 2026).
      dropIn('first steps', mid, () => { gov.most = Math.max(1, Math.min(gov.most >> 1, Math.floor(each))); st.drops++; st.govNote = `${gov.most} step${gov.most > 1 ? 's' : ''} of the simulation at most for each picture: this device could not keep up`; });
    } else if (!pixelRatio && opt.scale > least * 1.01 && !gov.useless.has('pixels')) {
      dropIn('pixels', mid, () => { opt.scale = Math.max(least, opt.scale * Math.min(0.75, Math.max(0.5, Math.sqrt(21 / mid)))); st.drops++; st.govNote = `the picture at ${(opt.scale * dpr).toFixed(2)} pixels per CSS pixel`; });
      redraw = true;
    } else if (autoLevel && mid > 36 && current === api) { // (not at 30 a second: a laptop on its battery may hold the browser there)
      // the same graph again, at the Web level: what it holds goes along (keep), and so does the scale it has come to
      gov.off = true; st.drops++; st.govNote = 'the Web level: this device could not keep up at the Desktop level';
      rememberSlow();
      // Far too slow (under 10 a second) with a fluid: half of its points in the same build, which saves a build of
      // some seconds on the computers that can least spare them (the simulation starts again, as below).
      if (mid > 100 && feature.fewer && simKey(pageOptions?.graph)) {
        st.govNote += ', and half as much to simulate';
        rememberFewer(pageOptions.graph, 0.5, pageOptions.work);
        whenStill(() => rebuildHere({ keep: false, _points: 0.5 }));
      } else whenStill(() => rebuildHere({ keep: true }));
    } else if (onAuto && qName === 'low' && feature.skins && !feature.skins.coarse && mid > 36 && current === api) {
      // At the Web level and still too slow, with a Fluid Surface: its skin a quarter as fine (weblimits.js
      // coarserSkins). It is the part of a fluid that fewer pixels do not make cheaper, and the simulation goes on as it
      // was (keep), where fewer points start it again. So before fewer points.
      // Far too slow (under 10 a second) with a fluid that may also take one substep: both in one build, which can take
      // most of a minute on the computers that need them (the small Radeon, 31 Dec 2026).
      const both = mid > 100 && feature.solve && !feature.solve.one;
      gov.off = true; st.drops++; st.govNote = `a coarser skin on the fluid${both ? ' and one substep for it' : ''}: this device could not keep up`;
      holdHere(pageOptions.graph, pageOptions.work, 'skin'); if (both) holdHere(pageOptions.graph, pageOptions.work, 'solve');
      rebuildHere({ keep: true, _skin: true, ...(both ? { _solve: true } : null) });
    } else if (onAuto && qName === 'low' && feature.solve && !feature.solve.one && mid > 36 && current === api) {
      // At the Web level and still too slow, with a Fluid 3D that takes more than one substep: one substep with pressure
      // "solve" (weblimits.js oneStepFluids), about a quarter of the simulation. The points go on where they were (keep),
      // where fewer points start it again. So before fewer points.
      gov.off = true; st.drops++; st.govNote = 'one substep for the fluid: this device could not keep up';
      holdHere(pageOptions.graph, pageOptions.work, 'solve');
      rebuildHere({ keep: true, _solve: true });
    } else if (!gov.up && coarseNow() && qName === 'low' && mid > GOVERNOR_UPSCALE.over && current === api && backend.upReady?.(GOVERNOR_UPSCALE.by)) {
      // A phone at the Web level that still misses the frame: the picture at two thirds of its pixels each way inside,
      // brought to the canvas by FSR 1 (core/upscale.js). It changes nothing that is built and nothing that is held, so
      // it is tried in place, and judged by the next window (above). It saves most where the cost is pixels (settle on
      // the S24: 49 to 30 ms), nothing where the cost is a simulation, so it is measured and not assumed.
      gov.up = 'trying'; gov.upFrom = mid; upscale = upscaleOf(GOVERNOR_UPSCALE); st.drops++; redraw = true;
      st.govNote = `trying the picture at ${Math.round(GOVERNOR_UPSCALE.scale * 100)} % inside, with FSR 1`;
    } else if (fewerLeft && mid > 36 && current === api) {
      // At the Web level and still too slow, where the cost is points that pour into a Fluid 3D: half of them, then a
      // quarter, each larger, so they fill the same shape (weblimits.js fewerPoints). The simulation starts again with
      // them: what it held has the points it had. Before softer pixels, which do nothing for a simulation.
      const share = feature.fewer.share / 2;
      gov.off = true; st.drops++; st.govNote = `${share === 0.5 ? 'half' : 'a quarter'} as much to simulate: this device could not keep up`;
      rememberFewer(pageOptions.graph, share, pageOptions.work);
      rebuildHere({ keep: false, _points: share });
    } else if (backend.N && st.targetN > gov.floor && !gov.useless.has('particles')) {
      dropIn('particles', mid, () => { st.targetN = Math.max(gov.floor, st.targetN * 0.7); st.drops++; st.govNote = 'fewer particles: this device could not keep up'; });
    } else if (!pixelRatio && mid > 36 && opt.scale > least * SOFTEST * 1.01 && !gov.useless.has('softer')) {
      dropIn('softer', mid, () => { opt.scale = Math.max(least * SOFTEST, opt.scale * Math.min(0.8, Math.max(0.6, Math.sqrt(34 / mid)))); st.drops++; st.govNote = `the picture at ${(opt.scale * dpr).toFixed(2)} pixels per CSS pixel: this device could not keep up`; });
      redraw = true;
    } else if (mid > 36 && gov.most > 1 && !liveCamera && !gov.useless.has('steps')) {
      // fewer steps of the simulation for each picture: it runs slower than the clock, but every picture costs less.
      // Not where a live camera is watched: there the picture has to keep up with the person in front of it (a hand that
      // paints would leave its paint behind), and a picture that costs less helps nothing when the camera is the cost.
      dropIn('steps', mid, () => { gov.most = gov.most >> 1; st.drops++; st.govNote = `${gov.most} step${gov.most > 1 ? 's' : ''} of the simulation at most for each picture: this device could not keep up`; });
    } else if (mid > 60 && !liveCamera) { // (a still picture of a camera is no use either)
      // Only under 16 a second: a fluid at 20 a second, in slow motion, is better than a picture that stands (27 Dec 2026).
      if (++gov.slow >= 2) api.setStill(true, 'too slow');
    } else if (backend.N && mid > gov.base * 0.9) {
      // Fewer particles made no difference: the display or the browser caps
      // the fps (power saving, for example). Turn everything back on.
      st.targetN = backend.N; opt.scale = gov.scale; redraw = true; gov.off = true; st.govNote = 'fps capped by the device';
    }
  }

  // ---------------------------------------------------------------- loop
  let sigView = '', sigDoc = '', lastNow = 0, acc = 0, redraw = false;
  // A paused picture with a memory of light is drawn again until that has settled: every time adds rays. Not in a
  // Render, where nothing is kept, and not in a mount that draws nothing by itself (options.paused: run() says when).
  const refines = (everyStep && !feature.lightPasses?.length) || offline || options.paused || qs.has('paused') ? 0 : feature.refines || 0;
  let refine = 0;
  // The Work Light of the workspace of a Model (graph/worklight.js, only in the copy the studio sends): while a hand changes
  // something and WORK_LIGHT ms after, the quick light with the real one asleep, and for WORK_HALF ms the picture at half
  // its size inside (core/upscale.js); then the real light, at the full size, settling as it always did. lock: the quick
  // light always (key L in the studio).
  // The Viewport Switch of a Shade (viewport.js, only in the copy the studio sends with its switch Viewport / Auto / Full)
  // works the same way, with view: mode 'viewport' shows the viewport mode always, 'full' never (but while the full light
  // is still being built), 'auto' while a hand moves on a slow picture (handLight) and while a picture too slow to follow
  // plays on a light that changes (heavy), the full light at rest.
  const work = feature.work && !offline ? { key: feature.work.key, keys: feature.work.keys || [feature.work.key], view: !!feature.work.view, mode: options._held?.viewport || 'auto', at: -1e9, lock: false, hand: false, small: false, light: false, half: false, wake: 0, base: upscale, waiting: false } : null;
  const workOn = (v) => { for (const k of work.keys) opt[k] = v; };
  if (work) { if (!work.view) backend.upReady?.('fsr'); gate.work = !work.view; }
  // (from the first picture on: the real light that is still being built is not asked for, which would wait for it)
  if (work && backend.resting?.()) { work.waiting = work.light = true; workOn(1); }
  const HEAVY = 150; // (ms a full picture: slower than that, Auto shows the viewport mode while it plays and the light changes)
  const heavyNow = () => work.mode === 'auto' && handLight.pic > HEAVY && !st.paused && !st.still && !manual && feature.lightCalm?.() !== true;
  function workNow(now = performance.now()) {
    if (!work) return;
    // (waiting: the passes of the real light are still being built behind the pictures, worklight.js workRest: the work
    // light meanwhile, at the full size)
    work.waiting = !!backend.resting?.();
    const since = now - work.at;
    const light = work.view ? work.waiting || work.mode === 'viewport' || (work.mode === 'auto' && (handLight.lit || heavyNow())) 
      // (the Work Light of a workspace follows the same switch: Viewport holds it as L does, Full only while the real light is built)
      : work.mode === 'full' ? work.waiting : work.mode === 'viewport' || work.lock || work.hand || work.waiting || since < WORK_LIGHT;
    const half = !work.view && light && (work.small || since < WORK_HALF);
    if (light !== work.light || half !== work.half) {
      work.light = light; work.half = half; hand.light = light && !work.lock && !work.waiting && work.mode !== 'viewport'; workOn(light ? 1 : 0); redraw = true;
      upscale = half ? upscaleOf({ scale: 0.5, by: backend.upReady?.('fsr') ? 'fsr' : 'bilinear' }) : work.base;
    }
    // (wake up at the next change of the two)
    const next = work.view ? [work.waiting ? 250 : 0, work.mode === 'auto' && !light && handLight.pic > HEAVY && !st.paused ? 500 : 0].filter((x) => x > 0)
      : [WORK_HALF - since, WORK_LIGHT - since, work.waiting ? 250 : 0].filter((x) => x > 0); // (and while the real light is built: now and then, whether it is there)
    clearTimeout(work.wake);
    if (next.length) work.wake = setTimeout(() => { if (!dead) { workNow(); schedule(); } }, Math.min(...next) + 2);
  }
  // A lighter picture while a hand moves (fix E, plan/speed-top10-31-dec-2026.md). While the studio changes a number by
  // hand (a slider, the view turned, a gizmo: every "set" it sends) and for HAND_MS after, and only where a picture took
  // longer than HAND_SLOW the last time it was drawn in full: the bounce of the Shades is left as it was (a schedule, no
  // kernel of its own: compile.js plan "moving"), and the picture is made at half its size inside (core/upscale.js, as
  // the Work Light does). On release the full picture and the bounce come back, and the light settles on the picture it
  // always comes to rest on. on: the studio's choice (View, "Lighter while moving"); forced: a probe or a test.
  const HAND_MS = 300, HAND_SLOW = 50;
  const handLight = {
    on: true, forced: null, at: -1e9, lit: false, half: false, base: null, last: 0, pic: 0, wake: 0,
    // (the hand counts as moving for HAND_MS after its last change, and for two pictures where a picture takes longer:
    // the changes of a hand come no faster than the page draws, and a lighter picture that went off between two of them
    // drew every other picture at the full size. gap: the last picture, lighter or not, so it ends soon after the hand)
    gap: 0, recent: [],
    hold() { return Math.max(HAND_MS, 2 * Math.min(this.gap, 1500)); },
    now() { return this.forced ?? (this.on && !offline && this.pic > HAND_SLOW && performance.now() - this.at < this.hold()); },
  };
  st.govOff = gov.off; // (whether the governor watches this page: a measurement records it, tools/speedaudit.mjs)
  function handNow() {
    const lit = handLight.now();
    if (lit !== handLight.lit) {
      handLight.lit = lit; redraw = true;
      // (half: not in the workspace of a Model, which has its own, nor where an upscale was asked for)
      if (lit && !work && !upAsked && !feature.type?.length) { handLight.half = true; handLight.base = upscale; upscale = upscaleOf({ scale: 0.5, by: 'bilinear' }); }
      else if (!lit && handLight.half) { handLight.half = false; upscale = handLight.base; handLight.base = null; }
      if (work?.view) workNow(); // (Auto: the viewport mode of the Shades while the hand moves)
      schedule();
    }
    clearTimeout(handLight.wake);
    if (lit && handLight.forced == null) handLight.wake = setTimeout(() => { if (!dead) handNow(); }, Math.max(0, handLight.hold() - (performance.now() - handLight.at)) + 2);
  }
  // (what a picture in full costs: the time from one picture to the next, while they follow each other)
  // (pic: the mean of the last 8 pictures drawn at the full size, not a median: on WebGPU a slow card is handed several
  // pictures in a few ms and then one waits seconds for all of them, so most intervals say nothing of what a picture costs)
  function handDrew(t) {
    const d = t - handLight.last;
    if (handLight.last) handLight.gap = d;
    if (handLight.last && d < 5000 && !handLight.lit && !(work?.view && work.light)) { const w = handLight.recent; w.push(d); if (w.length > 8) w.shift(); handLight.pic = w.reduce((a, b) => a + b, 0) / w.length; }
    handLight.last = t;
  }
  let remembered = false; // the backend holds the state from before the last step (see between)
  const wasAt = new Map(); // what each number of feature.was was at the last step
  let shutterOpen = null; // steps the shutter is open for what blurs by itself, when a render says so (see shutter)
  let settle = 0, scrolledAt = 0, scheduled = false, manual = false, manualGoverned = false;
  // Put the page as it is at a moment: the Texts with keys, and the mask when anything in it changed.
  function lay(frame) {
    looked.k = pane.k;
    moveDesign(frame);
    const items = lastItems = readRoles();
    designSig = design ? design.signature() : '';
    const sig = signatures(items, st.mode + designSig);
    const maskChanged = sig.view !== sigView, layoutChanged = sig.doc !== sigDoc;
    if (maskChanged) {
      const t0 = performance.now();
      buildMask(items);
      st.maskMs = performance.now() - t0; st.maskBuilds++;
      sigView = sig.view; sigDoc = sig.doc;
      // (the mask goes with the grids, so it is built once more: the first step after it has its letters, as after jump(0))
      if (sizedAgain) { sizedAgain = false; cacheGone(); rewind(); buildMask(items); sizedAgain = false; sigView = sig.view; }
    }
    return { items, maskChanged, layoutChanged };
  }
  design?.onChange(() => { redraw = true; schedule(); });
  design?.onType((name, text) => { input.give(name, text); schedule(); });
  const schedule = () => { if (!scheduled && !manual && !dead && !offline) { scheduled = true; requestAnimationFrame(tick); } };

  // Steps that nobody sees, up to the start of the range. One by one, each with the page as it is at that step, so the
  // simulation is the same as when it plays. As many at a time as fit in about two pictures, and never more
  // than one such batch on its way to the video card.
  // One step without a picture: what catchUp and catchTo take at each step.
  // What makes a step need more than the simulation (catchTo takes no steps then).
  const catchWhy = () => Object.entries({ films, depths, instances, directors, htmls, mixers, sayLogs, scenes, events: feature.events?.length, temporal }).filter(([, v]) => v).map(([k]) => k);
  function stepUnseen() {
    const { items } = lay(st.frame);
    pulses = input.updatePulses(items, st.frame, opt.cell); levels = input.readAudio(); input.stamp(st.frame * DT);
    feature.observe?.({ backend, items, pulses, st, opt, DT });
    simFrame(1, DT, false);
  }
  function catchUp() {
    lastNow = 0; acc = 0;
    if (waiting) { schedule(); return; }
    const t0 = performance.now(), goal = st.catching;
    let n = 0;
    while (n < batch && st.frame < goal && canStep(st.frame, 1) >= 1) { stepUnseen(); n++; }
    if (st.frame >= goal) { st.catching = null; st.settled = true; redraw = true; }
    else if (n) { // (none: it waits for a number from the video card)
      waiting = true;
      const took = () => { waiting = false; const ms = performance.now() - t0; batch = Math.round(Math.min(64, Math.max(1, batch * Math.min(2, 30 / Math.max(ms, 1))))); };
      backend.done().then(took, took);
    }
    schedule();
  }

  function tick(now, byHand = false) {
    scheduled = false;
    if (dead || backend.lost) return;
    if (st.away && !manual) return; // (comes back by itself: see the IntersectionObserver)
    if (manual && !byHand) return; // a frame of the browser's own while run() is stepping: its time is another clock
    // (one picture at a time: see gate)
    if (gate.busy && gated()) { schedule(); return; }
    const elapsed = lastNow ? Math.min(Math.max(now - lastNow, 0) / 1000, 0.1) : DT; // (the clock of run() can be ahead of the browser's)
    const dy = input.sample(st.still ? DT : elapsed);
    if (dy && !pane.el) { pendingShift += dy; scrolledAt = now; }
    if (!manual && !st.still && !st.paused && st.frame >= endAt()) { if (range && pure) st.frame = range[0]; else if (!(range && fromCache(range[0]))) rewind(); }
    if (!manual && !st.still && !st.paused && range && st.frame < range[0]) { if (pure) { st.frame = range[0]; acc = 0; } else { fromCache(range[0]); if (st.frame < range[0]) st.catching = range[0]; } }
    if (st.catching !== null && !manual) { catchUp(now); return; }
    workNow(); // (performance.now: the time a tick is given may run ahead of it)
    // The page as it is at the step that comes now, or as it was at the last one when this picture takes no step.
    const goes = manual ? true : st.paused ? !st.settled && !warm : st.still ? !st.settled || settle > 0 : acc + elapsed >= DT;
    const { items, maskChanged, layoutChanged } = lay(goes ? st.frame : shown());
    pulses = input.updatePulses(items, st.frame, opt.cell);
    levels = input.readAudio();
    input.stamp(st.frame * DT);
    feature.observe?.({ backend, items, pulses, st, opt, DT });

    // Paused: time stands still, but the picture still follows the layout and
    // the parameters. run() steps on from here.
    if (st.paused && !manual) {
      lastNow = 0; acc = 0;
      // The first picture of a paused mount takes one step, so every grid holds
      // something; not when all memory was taken over, or each change to the
      // graph would move a paused simulation a step on.
      const first = !st.settled && !warm;
      if (dy || maskChanged || redraw || !st.settled) { redraw = false; refine = work?.light ? 0 : work && !work.view ? Math.min(refines, WORK_SETTLE) : refines; simFrame(first ? 1 : (st.settled && dy ? 1 : 0), first ? DT : 0, true); st.settled = true; depths?.live(shown(), scenes?.view?.runs, true); }
      else if (refine > 0 && !resting) {
        const t0 = performance.now();
        refine--; drawnBefore = refines - refine; simFrame(0, 0, true);
        if (feature.lightPasses?.length) { resting = true; breathe(t0).then(() => { resting = false; if (!dead) schedule(); }); }
      } else if (refine <= 0 && !resting) {
        const t0 = performance.now();
        if (smoothRest()) { resting = true; breathe(t0).then(() => { resting = false; if (!dead) schedule(); }); }
      }
      st.refining = refine > 0 || resting; // (how a test knows the picture has come to rest)
      if (refine > 0 && !resting) schedule();
      return;
    }

    if (!st.still) {
      if (lastNow) { if (!handLight.lit && !(work?.view && work.light)) govern(now - lastNow); st.frameTimes.push(now - lastNow); if (st.frameTimes.length > 600) st.frameTimes.shift(); } // (the lighter pictures of a hand say nothing of this device)
      lastNow = now; acc += elapsed;
      let steps = 0;
      // (while a hand moves on a slow picture, one step a picture: on the small card a step of rock took 0.8 s, and the
      // four of a picture that had fallen behind made a turn of the view wait 3 s. The time it falls behind is let go.)
      const most = handLight.lit ? 1 : gov.most;
      while (acc >= DT && steps < most) { acc -= DT; steps++; }
      if (steps === most) acc = Math.min(acc, DT);
      if (everyStep && steps > 1) { steps = 1; acc = 0; } // never more than real time, never a step unseen
      if (!manual) steps = Math.min(steps, endAt() - st.frame); // the last step before the end is shown, then it starts again
      { const can = canStep(st.frame, steps); if (steps > can) { acc += (steps - can) * DT; steps = can; } } // a step waits for its number
      const stopsAt = stops.length && !manual ? stopIn(st.frame, steps) : steps; if (stopsAt < steps) steps = stopsAt;
      st.activeN += (st.targetN - st.activeN) * 0.05;
      gov.taken += steps; gov.pics++;
      const w0 = performance.now();
      simFrame(steps, DT, true);
      workOf(w0);
      if (st.stopped && st.stopped.frame === st.frame - 1 && !st.stopped.held) { st.stopped.held = true; api.setPaused(true); acc = 0; } // (stop here: this picture stays)
      { const own = instances?.stopped(); if (own && !manual) { st.stopped = { ...own, held: true }; api.setPaused(true); acc = 0; } } // (… or inside a comp: after the step it fired at)
      if (!manual) depths?.live(st.frame, scenes?.view?.runs);
      pollEvents();
      st.steps.push([now, steps]); if (st.steps.length > 600) st.steps.shift();
      st.settled = true;
      schedule();
      return;
    }

    // Still image: compute without showing, then show once and wait.
    lastNow = 0; acc = 0;
    if (!st.settled) { if (!settle) settle = feature.settle || 300; }
    else if (layoutChanged) settle = Math.max(settle, SETTLE_AGAIN);
    if (scrolledAt && now - scrolledAt > 200) { scrolledAt = 0; settle = Math.max(settle, SETTLE_AGAIN); }
    if (settle > 0) {
      const n = canStep(st.frame, Math.min(settle, 8));
      if (!n) { schedule(); return; }
      settle -= n;
      simFrame(n, DT, settle === 0);
      if (settle === 0) st.settled = true;
      schedule();
    } else if (dy || maskChanged || redraw) {
      redraw = false;
      simFrame(dy ? 1 : 0, 0, true);
    } else if (!resting && !scrolledAt) {
      const t0 = performance.now();
      if (smoothRest()) { resting = true; breathe(t0).then(() => { resting = false; if (!dead) schedule(); }); }
    }
    if (!manual && settle <= 0) depths?.live(shown(), scenes?.view?.runs, true);
    if (scrolledAt) schedule();
  }
  // No rAF runs in a still image. Check now and then that the layout still fits.
  const watch = setInterval(() => { if (st.still || st.paused) schedule(); }, 250);
  // What the page does by itself (its size, its scroll, coming into view) asks for a look, never for the clock: a mount
  // that draws nothing by itself (options.paused: run() says when) would start to play at the first of these. An element
  // that is watched for its size says so once when the watching begins, so a mount "into" a part of a page played as
  // soon as its steps by hand were done, where that word came late (WebGL2, which takes longer to begin).
  const byHand = !!options.paused || qs.has('paused');
  const ambient = () => { if (!byHand || st.paused || st.still) schedule(); };
  on(window, 'resize', ambient);
  if (pane.el) {
    const seen = new ResizeObserver(ambient); seen.observe(pane.el); off.push(() => seen.disconnect());
    // Scrolled out of view nothing is worked out: the time of the graph, its films and its sound stand still, and go on
    // from the same step a little before it comes into view. Steps by hand and a render do not look at this.
    const near = new IntersectionObserver((list) => {
      const out = !list[list.length - 1].isIntersecting;
      if (out === st.away || offline) return;
      st.away = out;
      if (out) { films?.update(st.frame, false); instances?.rest(); audio?.update(st.frame, false); } else { lastNow = 0; acc = 0; input.forget(); ambient(); }
    }, { rootMargin: '100px' });
    near.observe(pane.el); off.push(() => near.disconnect());
  }
  on(window, 'scroll', ambient, { passive: true });

  // The GPU can take the context away (driver reset, too many tabs). Start
  // again, at most twice in a row; if that fails too, the page carries on without the layer. A picture that
  // ran for a minute counts as a new row, so a screen that is on all day comes back after every reset.
  // A page that must never give up (the Player) passes onLost and starts again itself.
  backend.onReady = () => { if (dead) return; if (st.inspect >= 0) { redraw = true; schedule(); } if (work?.waiting && !backend.resting?.()) { workNow(); schedule(); } }; // the kernel of the wire that is asked for has come, or the real light (work)
  if (work?.waiting) backend.onReady(); // (the real light may have come before anyone listened)
  const born = performance.now();
  // A context that went within a minute of the start while the page was in view all that time went, most likely, because
  // the work of a picture took the video card too long and the system reset it: the same work again would take it again,
  // so the next try draws half the pixels each way and, where the graph simulates, half as much (on this page only). A
  // context that a phone takes from a page that was out of sight (another app, the screen off) says nothing about the
  // work: that one starts again as it was, and so does one that ran for longer.
  let hid = typeof document !== 'undefined' && document.hidden;
  on(document, 'visibilitychange', () => { if (document.hidden) hid = true; });
  backend.onLost = () => {
    const early = performance.now() - born <= 60000, retry = early ? (options._retry || 0) + 1 : 1;
    st.lost = (options._lost || 0) + 1; st.lostAt = Math.round(performance.now());
    api.destroy();
    if (options.onLost) options.onLost(backend.name);
    else if (retry <= 2) {
      const lower = early && !offline && !hid && !document.hidden ? { _scale: opt.scale * 0.5, ...(feature.fewer && simKey(pageOptions?.graph) ? { _points: Math.max(0.25, (feature.fewer.share || 1) / 2) } : null) } : null;
      setTimeout(() => mount({ ...options, ...lower, _retry: retry, _lost: st.lost }), 800);
    }
  };

  // Every film at the picture of a step that is made by hand, so it does not matter how fast it loads.
  async function filmsAt(step, again = false) {
    if (instances?.filmed) {
      for (const [k, track] of tracks) if (instances.knobs.has(k)) opt[k] = valueAt(track, step, bounds(k));
      await instances.exact(++turn, opt, said(step), again);
    }
    if (!films) return;
    for (const l of feature.films) for (const k of [l.id + '_start', l.id + '_speed']) if (tracks.has(k)) opt[k] = valueAt(tracks.get(k), step, bounds(k));
    if (scenes) Object.assign(opt, scenes.clipsAt(step));
    await films.exact(step);
  }

  // ----------------------------------------------------------------- api
  // Values into the running picture, each where it lives. (api.set first sees to the copies and the seed.)
  function give(params, quiet = false) {
    for (const [k, v] of Object.entries(params)) {
      // A value on a tall screen or a tablet ("key@tall", "key@tablet"; null: the same as the others again), and the
      // value of the others.
      if (k.endsWith('@tall')) { screens.tall(k.slice(0, -5), v); redraw = true; continue; }
      if (k.endsWith('@tablet')) { screens.tablet(k.slice(0, -7), v); redraw = true; continue; }
      if (screens.has(k)) screens.base(k, v);
      if (k.startsWith('comp:')) { const [, id, ...key] = k.split(':'); instances?.give(id, key.join(':'), v); continue; } // in a comp that Comp nodes show
      delays?.give(k, v);
      if (films?.has(k)) { films.load(k, String(v)); continue; }
      if (meshes?.has(k)) { meshes.load(k, String(v)); continue; }
      if (caches?.has(k)) { caches.load(k, String(v)); continue; }
      if (sculpts?.has(k)) { sculpts.load(k, String(v)); continue; }
      if (outlines?.has(k)) { outlines.load(k, String(v)); continue; }
      if (paints?.has(k)) { paints.load(k, String(v)); continue; }
      if (/_(paint|pose|pins|bones|tracks)$/.test(k) && typeof v === 'string') continue; // (the first dab, or a Pose: its row comes with the graph that is built for it) // (the first dab of a part: its row comes with the graph that is built for it)
      if (pixels?.has(k)) { pixels.give(k, String(v)); continue; }
      if (audio?.has(k)) { audio.load(k, String(v)); continue; }
      if (curves?.isFile(k)) { curves.load(k, String(v), () => { redraw = true; schedule(); }); continue; }
      if (clocks?.has(k)) { clocks.set(k, v); redraw = true; continue; }
      if (curves?.isTable(k)) { curves.setTable(k, v); continue; }
      if (curves?.isWord(k)) { curves.setWord(k, v); redraw = true; continue; } // (the path of a Draw, as the pen writes it) // (its numbers glide to these, on the clock)
      if (curves?.has(k)) { setParam(curves.values, k, v); if (!(k in opt)) continue; }
      if (areas?.has(k)) { areas.set(k, v); continue; } // the blocks of a Layout
      if (htmls?.has(k)) { htmls.set(k, v); continue; } // the HTML and CSS of an HTML node
      if (movePoints(k, v)) continue; // the points of a Blend Space
      if (setMixed(k, v)) continue;
      if (instances?.has(k)) { instances.set(k, v); continue; } // what a comp puts outside that lives on the page (the words of a Text)
      // took: one of these had it (the words of a Text, a name), so it is no unknown parameter when it has no number too
      let took = true;
      if (['particles', 'cell', 'scale', 'maxDpr'].includes(k)) console.warn(`bbops live: "${k}" needs a new mount()`);
      else if (design?.has(k)) design.set(k, v);
      else if (feature.image && k === feature.image.id + '_src') pictureLoad = loadPicture(feature.image.id, String(v));
      else if (pics?.has(k)) pics.load(k, String(v));
      else if (feature.inputs?.some((e) => e.key === k && !e.midi)) { const e = feature.inputs.find((q) => q.key === k && !q.midi); e.name = e.osc ? oscName(String(v), e.arg) : String(v); }
      else if (feature.inputs?.some((e) => e.midi && Object.values(e.keys).includes(k))) { const e = feature.inputs.find((q) => q.midi && Object.values(q.keys).includes(k)); e.cfg[k.slice(e.id.length + 1)] = v; }
      else if (feature.events?.some((e) => e.key === k)) feature.events.find((e) => e.key === k).name = String(v);
      else took = false;
      if (feature.heard?.some((e) => e.key === k)) feature.heard.find((e) => e.key === k).heard = String(v);
      else { setParam(opt, k, v, quiet || took); if (st.paused) { scenes?.touch(k); directors?.touch(k); } }
    }
  }
  // (warmTimes, below: the steps back to back with the clocks on, and back to step at)
  async function warmSteps(at, n, sleep) {
      backend.timing(false);
      await api.run(3); // (the card wakes up)
      backend.timing(true);
      await api.run(n); await backend.done();
      let t = backend.times?.() || null;
      for (let i = 0; i < 40 && !t && !dead; i++) { await sleep(10); t = backend.times?.() || null; }
      backend.timing(false);
      if (dead) return null;
      if (!fromCache(at)) { cache.clear(); rewind(); } // (the copy went meanwhile: from the start, as a change of a number does)
      if (st.frame < at) await api.run(at - st.frame);
      redraw = true; schedule();
      return t ? { times: t, steps: n } : null;
  }
  // Whether a take is made now, and whether one plays (core/take.js).
  Object.defineProperties(api, { taking: { get: () => input.recording, configurable: true }, takePlays: { get: () => input.playing, configurable: true } });
  Object.assign(api, {
    backend: backend.name,
    audio: input.api,
    // A number for every Page In with this name (graph/nodes.js). It counts from the next step on.
    input(name, value) { input.give(name, value); schedule(); },
    // The values of the project (graph/vars.js) as they are now, { name: number or words }; {} when it has none.
    vars() { return vars ? vars.at(st.frame * DT) : {}; },
    // The short sounds a Play Sound played lately (core/sfx.js): { node, step, count, what, semitones }, also where nothing may sound.
    sfxPlayed: () => sfx?.played.slice() || [],
    // Change numbers and colours of the feature while it runs. quiet: say nothing about a name it does not know.
    set(params, quiet = false) {
      depths?.touch();
      hand.at = performance.now();
      if (work) { work.at = performance.now(); workNow(work.at); }
      Object.assign(given, params);
      if (input.recording) for (const [k, v] of Object.entries(params)) input.knob(k, v, st.frame, opt[k]);
      params = toAll(feature, params);
      give(params, quiet);
      cacheGone(Object.keys(params)); // (what was simulated with other numbers is no longer right)
      redraw = true; schedule();
    },
    // Keys that change while it runs: { name: track }, null takes one away. And the length of the project.
    // range: the part that plays again and again, [from, to] in steps; null plays everything.
    // late: other delays, { name of the wire: seconds } (graph/delay.js), for wires that had one already.
    setTimeline({ tracks: t, duration, loop, range: part, late } = {}) {
      depths?.touch();
      if (t) t = toAll(feature, t, true);
      for (const [k, track] of Object.entries(t || {})) { follow(k, track); if (st.paused) { scenes?.touch(k); directors?.touch(k); } }
      if (late) delays?.change(late);
      if (late) cacheGone(); else if (t) cacheGone(Object.keys(t));
      if (duration > 0) st.duration = duration;
      if (loop !== undefined) st.loop = !!loop;
      if (part !== undefined && feature.graph && !offline) { range = part && part[1] > part[0] ? [Math.max(0, Math.round(part[0])), Math.round(part[1])] : null; st.catching = null; }
      redraw = true; schedule();
    },
    // The step of the picture on the canvas: 0 is the first. (st.frame is how many steps were taken: one more.)
    shown,
    // To where it is after so many steps, at once: the picture of run(frame). A graph without memory is there as soon as it is drawn; one with memory can only
    // go back to the start (frame 0) and has to be stepped from there. Says whether it did.
    stateless: pure,
    // The sim cache (core/simcache.js): steps: the steps it keeps a copy of; why: why this graph has none ('' when it
    // has one); restore(frame): to the nearest copy at or before that many steps taken, when that is nearer than where it
    // is (says whether it went); clear(): throw every copy away.
    cache: { get steps() { return cache?.steps || []; }, get bytes() { return cache?.bytes || 0; }, why: cacheWhy,
      restore(frame) { st.catching = null; const went = fromCache(Math.round(frame)); if (went) schedule(); return went; }, clear: cacheGone,
      // The same, also from a copy on disk: a promise of whether it went. disk: { steps, bytes } of those, or null.
      async reach(frame) { st.catching = null; const went = await fromFar(Math.round(frame)); if (went) schedule(); return went; },
      get disk() { return cache?.disk || null; } },
    // What a Scenes has in view now, for the load of the nodes (studio.js).
    inView: () => scenes?.view || null,
    jump(frame) {
      st.catching = null;
      if (!feature.graph || (!api.stateless && frame > 0)) return false;
      if (api.stateless && st.settled) { st.frame = Math.max(0, Math.round(frame)); acc = 0; } else if (frame > 0) return false; else rewind();
      redraw = true; schedule();
      return true;
    },
    // The Work Light (see work): { lock } holds it on or lets it go, { small } the picture at half size, { touch } is a
    // change by hand. Says what it is now.
    gate(open) { if (open !== undefined) { gate.open = !!open; if (!open) gate.busy = false; } return { on: gated(), busy: gate.busy, open: gate.open }; }, // (the workspace of a Model is open: one picture at a time, see gate)
    working: () => (work?.view ? handLight.lit : !!work?.light), // (a hand works in the workspace of a Model: the small pictures of the nodes wait, studio.js)
    // The studio's switch above the picture (viewport.js): 'auto', 'viewport' or 'full'. Says what is shown now.
    viewMode(mode) {
      if (mode !== undefined) { handLight.on = mode !== 'full'; if (work) work.mode = mode; handNow(); if (work) { workNow(); schedule(); } }
      return { mode: work?.view ? work.mode : handLight.on ? 'auto' : 'full', view: !!work?.view, shown: work?.view && work.light ? 'viewport' : 'full', waiting: !!work?.waiting, heavy: !!work?.view && heavyNow() };
    },
    work(m = {}) {
      // (rest: every Pose shows the figure straight, as if it had no pins: the workspace of a Model outside Move, B 30 Dec;
      // a number in its grid, no new kernels, and the walk of the Pose ends at its first texel)
      if (m.rest !== undefined && paints?.rest(!!m.rest)) { redraw = true; schedule(); }
      if (!work) return null;
      if (m.lock !== undefined) work.lock = !!m.lock;
      // (hand: a hand is down in the workspace, or the studio builds the next graph: the quick light stays the whole time,
      // also between two dabs of a slow stroke, and the real light only comes WORK_LIGHT ms after it lets go; B, 30 Dec:
      // flashes in Paint, the look going from the work light to the real one and back between dabs)
      if (m.hand !== undefined && work.hand !== !!m.hand) { work.hand = !!m.hand; work.at = performance.now(); redraw = true; }
      if (m.small !== undefined) work.small = !!m.small; // (the small picture held as well: for a measure, tools/modelspeed.mjs)
      if (m.touch) { work.at = performance.now(); redraw = true; }
      if (m.settle) { work.at = -1e9; redraw = true; } // (the real light now: a material was chosen, which the work light does not show)
      workNow(); schedule();
      return { light: work.light, half: work.half, lock: work.lock, hand: work.hand, rest: !!paints?.resting(), busy: gate.busy, scale: upscale?.scale ?? 1, waiting: work.waiting };
    },
    setStill(still, why = 'requested') {
      st.still = still; st.stillWhy = still ? why : '';
      root.classList.toggle('live-still', still);
      if (!still) { gov.off = gov.off || why === 'requested'; }
      redraw = true; schedule();
    },
    // A take (core/take.js). take(true) starts again from step 0 and keeps what comes from outside from there on,
    // with the sound of a live Audio In as a file of its own; take(false) stops and gives
    // { take, knobs: { name: [[step, value], …] }, sound: 'local:…' or null }: the numbers that were set on the way
    // become keys in the studio. Nothing plays the take until it is in the graph.
    async recordTake(on) {
      if (on) {
        if (input.recording || !feature.graph) return false;
        rewind(); range = null; st.catching = null; st.paused = false; lastNow = 0; acc = 0;
        input.forget(); input.record();
        await audio?.record(true);
        await films?.record(true);
        redraw = true; schedule();
        return true;
      }
      if (!input.recording) return null;
      const { take, knobs } = input.stop();
      const sound = (await audio?.record(false)) || null;
      const cams = (await films?.record(false)) || {};
      if (take && Object.keys(cams).length) take.cams = cams;
      return { take, knobs, sound };
    },
    // Stop the clock, or let it run again. Unlike a still image nothing is
    // computed ahead: the picture stays exactly where it was. run(1) while
    // paused is one step forward.
    setPaused(paused) { st.paused = !!paused; refine = st.paused ? refines : 0; schedule(); },
    // Stop the clock on the step where something happens (see stopIn above); [] lets it play on. stopped(): the last one.
    setStops(list) { const all = Array.isArray(list) ? list.filter((s) => s && s.kind) : []; stops = all.filter((s) => !s.comp); instances?.setStops(all.filter((s) => s.comp)); stopsAll = all; },
    get stopsAsked() { return stopsAll; },
    get stops() { return stops; },
    // Fire a trigger by hand: the element must have data-live="trigger".
    pulse(el) { input.fire(el); schedule(); },
    // For testing: obstacles as boxes instead of letters, and the mask on screen.
    setMode(mode) { st.mode = mode; sigView = ''; cacheGone(); redraw = true; schedule(); },
    setDebugMask(show) { st.debugMask = show; redraw = true; schedule(); },
    // n frames by hand, for a hidden tab where rAF stands still, for
    // measurements and for offline rendering: time is then fixed, so every
    // run is the same. governed = true lets the governor watch, to test it
    // with a simulated slow device.
    async run(n, msPerFrame = 1000 / 60, governed = false) {
      manual = true; manualGoverned = governed; st.catching = null;
      let t = lastNow || 1000;
      if (feature.probe && st.inspect >= 0) await backend.prepare(feature.probe.passOf(st.inspect));
      for (let i = 0; i < n && !dead; i++) { t += msPerFrame; await filmsAt(st.frame); await scenes?.settle(); if (directors) await directors.settle(); if (instances) await instances.settleHeard(); if (sayLogs) await sayLogs.settle(); if (htmls) await htmls.settle(); if (mixers) await mixers.settle(); if (dead) break; await depths?.exact(st.frame); if (dead) break;
        if (depths) { lastNow = 0; acc = 0; } // (a model looks at every step: one tick is one step, as in step())
        tick(t, true); await backend.done(); if (type) await type.settle(); }
      manual = false;
      if (st.paused) schedule();
    },
    // The steps up to `frame` unseen: a step without a picture, as the part that plays catches up (catchUp), and a wait
    // for the card only after a batch of them, where run() takes a whole picture and a wait at every step (rings on the
    // small card: 2.3 s to step 120 before, 0.2 s now). For a seek of the studio (runtime/src/studio.js forward); it
    // leaves the last step to run(), so the picture there is taken as before and the same to the bit. False, and nothing
    // done, where a step needs more than the simulation itself: a film, a model that looks, a comp, a Director or an
    // Event, HTML, a sound log, Scenes, or temporal antialiasing (drawn letters and the smoothing at rest belong to the
    // picture only). Light that builds up over the pictures (the memory of a Shade, a path tracer) does not stop it: the
    // simulation is the same to the bit, and the light builds up again from the step it came to, as after any jump; the
    // picture is the same as before once it has rested, within what two seeks by run() differ (plan/seek-light-30-dec-2026.md).
    // ms and stop: for a drag along the timeline, give up after so long (at least one batch is taken), or as soon as
    // stop() says so (a newer time was asked); it is then on its way, at a step it would have shown when playing.
    async catchTo(frame, { ms = Infinity, stop = null } = {}) {
      frame = Math.round(frame);
      const why = catchWhy();
      st.catchWhy = why.join(' '); // (what kept a seek to run(): a test reads it)
      if (dead || manual || !feature.graph || frame <= st.frame || why.length) return false;
      manual = true; manualGoverned = false; st.catching = null;
      try {
        const start = performance.now();
        while (st.frame < frame && !dead && !backend.lost) {
          const t0 = performance.now();
          let n = 0;
          while (n < 16 && st.frame < frame && performance.now() - t0 < Math.min(25, ms)) { stepUnseen(); n++; }
          await backend.done();
          if (performance.now() - start >= ms || stop?.()) break;
        }
      } finally { manual = false; lastNow = 0; acc = 0; redraw = true; schedule(); }
      return st.frame >= frame;
    },
    // Whether catchTo can take the steps of this graph unseen (else a seek goes by run()).
    get catchable() { return !!feature.graph && !catchWhy().length; },
    // What every pass takes on a card that is awake: n steps back to back with the clocks on, then back to the step it
    // was at through the sim cache (and the steps from the copy up to it again, so it is the same to the bit). Live at 60
    // pictures a second a fast card rests between pictures and starts each at a lower clock, and its times count that
    // (plan/smoke-on-webgl2-29-dec-2026.md). Only paused, and where the sim cache has a copy at or before this step:
    // null otherwise. Gives { times, steps }.
    async warmTimes(n = 32) { // (core/times.js says nothing before 30 pictures)
      if (dead || !st.paused || manual || !cache || !backend.timing || st.frame < 1 || !cache.near(st.frame - 1)) return null;
      const at = st.frame, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      // The picture stays as it is meanwhile: a copy of the canvas lies over it, so the steps ahead are not seen.
      let cover = null;
      try {
        api.picture((c) => {
          cover = document.createElement('canvas'); cover.width = c.width; cover.height = c.height; cover.className = 'bbops-live-hold'; cover.setAttribute('aria-hidden', 'true');
          cover.getContext('2d').drawImage(c, 0, 0);
          cover.style.cssText = c.style.cssText; cover.style.opacity = '1'; cover.style.pointerEvents = 'none';
          c.after(cover);
        });
      } catch { cover?.remove(); cover = null; }
      try { return await warmSteps(at, n, sleep); } finally { if (cover) requestAnimationFrame(() => requestAnimationFrame(() => cover.remove())); } // (gone once the picture of that step is on the canvas again)
    },
    // For a render: exactly n steps of 1/60 s, whatever clock the browser has. After the last step
    // grab(canvas) is called while the picture is still on the canvas (a canvas of the GPU holds its
    // picture only until the browser has shown it).
    // remember: keep what the graph held before that last step, for between().
    async step(n = 1, grab = null, remember = false) {
      manual = true; manualGoverned = false; stepGrab = !!grab;
      if (feature.probe && st.inspect >= 0) await backend.prepare(feature.probe.passOf(st.inspect));
      for (let i = 0; i < n && !dead; i++) {
        await filmsAt(st.frame); await scenes?.settle(); if (directors) await directors.settle(); if (instances) await instances.settleHeard(); if (sayLogs) await sayLogs.settle(); if (htmls) await htmls.settle(); if (mixers) await mixers.settle(); if (instances?.pending().length) await instances.settle(); if (dead) break;
        await depths?.exact(st.frame); if (dead) break;
        if (i === n - 1) { remembered = remember && st.frame > 0; if (remembered) backend.remember(feature.blends || []); }
        lastNow = 0; acc = 0; // so this tick is one step, not what the time since the last one makes of it
        tick(1000, true);
        if (type) await type.settle(); // (the picture, when it waits for its letters)
        if (grab && i === n - 1) grab(canvas);
        await backend.done();
      }
      manual = false; stepGrab = false;
      if (st.paused) schedule();
    },
    // For a render with motion blur: the picture at a moment within the last step, handed to
    // grab(canvas). part 1 is the picture that step itself gave, 0 the one before it. What follows
    // from the time is worked out for that moment. What is remembered is mixed from how it was before
    // and after the step, so the simulation itself is never asked for a smaller step (that would
    // be another simulation). Needs step(n, grab, true) right before it.
    // times: for the Render target, how many times that moment is drawn (see refine).
    async between(part, grab, times = 1) {
      if (dead || backend.lost || !st.settled) return;
      const p = Math.min(1, Math.max(0, part)), at = Math.max(0, st.frame - 2 + p);
      await filmsAt(at, true); if (dead) return;
      lay(at);
      await depths?.exact(at, false); if (dead) return;
      backend.between(feature.blends || [], remembered ? p : 1);
      simFrame(0, 0, true, at);
      for (let i = 1, t0 = performance.now(); i < times && feature.lightPasses?.length && !dead; i++) { await breathe(t0); t0 = performance.now(); drawnBefore = i; simFrame(0, 0, true, at); }
      if (type) await type.settle();
      grab(canvas);
      backend.between([], 1);
      await backend.done();
    },
    // For a render at the Render target, where a Shade follows whole paths of light: the picture of this step drawn
    // "times" times more, each with new paths that add to the mean of all of them (graph/pathtrace.js). The last one is
    // handed to grab(canvas). from: how many times it was drawn before. Says false when this graph has no such light.
    get passes() { return feature.lightPasses?.length || 0; },
    // For a render: how many steps the shutter is open for what blurs by itself (a Render Points with streaks "blur"),
    // in the pictures that follow. A film at 30 pictures a second has it open twice as long as the canvas; a picture
    // in between of a render with motion blur only for its own part of the time. null: as the canvas does.
    shutter(steps) { shutterOpen = steps === null || steps === undefined ? null : Math.max(0, +steps || 0); },
    // For a render mounted with "jitter": shift the picture by x and y pixels for the next picture drawn (a sample of a smooth
    // edge). Nothing is simulated with it: set it back to 0 before a step that the graph keeps.
    // Make pictures that rest smooth (on), or leave them as they are drawn (st.smoothed: how many shifted pictures the one shown is
    // the mean of). smoothAt(x, y): this moment drawn once, shifted by x and y pixels, for a reference (tools/stillsmooth.mjs, taa.mjs).
    setSmooth(on) { smoothOff = !on; smoothK = st.smoothed = 0; redraw = true; schedule(); },
    async smoothAt(x = 0, y = 0) { if (!smoothing && !temporal) return false; smoothNow = { at: [x, y], q: { blend: 1, reset: true, clip: false } }; if (smoothing && feature.lightPasses?.length) drawnBefore = refines + STILL_SAMPLES + (++smoothMore); keepStill = smoothing && grownStill; try { simFrame(0, 0, true); } finally { smoothNow = null; keepStill = false; } smoothK = st.smoothed = STILL_SAMPLES; await backend.done(); return true; },
    jitter(x = 0, y = 0) { if (Array.isArray(opt.renderJitter)) opt.renderJitter = [+x || 0, +y || 0, 0]; },
    async refine(times, grab = null, from = 1) {
      if (dead || backend.lost || !st.settled || !feature.lightPasses?.length) return false;
      manual = true;
      for (let i = 0; i < times && !dead; i++) {
        const t0 = performance.now();
        drawnBefore = from + i;
        simFrame(0, 0, true);
        if (type) await type.settle();
        if (grab && i === times - 1) grab(canvas);
        await breathe(t0);
      }
      manual = false;
      return true;
    },
    // grab(canvas) after every picture that is drawn, in the same turn, so the canvas can still be read; null stops.
    tap(grab) { tapped = grab; },
    // The picture as it is now, without a step: drawn again and handed to grab(canvas).
    picture(grab) {
      if (dead || backend.lost || !st.settled) return false;
      redrawOver();
      grab(canvas);
      return true;
    },
    // Another format for the canvas ("format" of mount()), while it runs.
    setFormat(f) { pane.format(offline ? null : f); backend.snug = !offline && pane.k !== 1; redraw = true; schedule(); },
    // The Text nodes as they stand on the page, drawn into a picture (a file has no HTML):
    // k pixels of the picture per CSS pixel.
    // The real HTML of the HTML nodes over a picture of the canvas (html.js drawOn): the ids it drew.
    drawHtml: async (ctx, w, h) => (htmls ? htmls.drawOn(ctx, w, h) : []),
    drawText(ctx, k = 1) { if (design?.items.length) mask.drawTexts(ctx, design.items, k); if (design?.bars) design.drawBars(ctx, k, (list) => mask.drawTexts(ctx, list, k)); type?.draw(ctx, k); },
    // Why the Output cannot be an SVG file, or '' when it can: only curves stay lines (curves/svgout.js).
    notVector() {
      if (!feature.vector) return 'An SVG file needs a graph of nodes.';
      try { feature.vector(); return ''; } catch (e) { return e.message; }
    },
    // The picture that was made last as the text of an SVG file. background: a colour, or '' for none.
    svg(background = '') { return feature.vector()(opt, [pane.w, pane.h], background); },
    // What runs lower than asked, or lower than the best it can do: [{ node, what, asked, runs, why, message }].
    // node: the node it is about, or null for the whole picture. why: 'target' (the quality that was chosen),
    // 'backend' (WebGPU or WebGL2), 'device' (its speed or its settings) or 'limit' (the same everywhere).
    fallbacks() {
      const list = [], add = (node, what, asked, runs, why, message) => list.push({ node, what, asked, runs, why, message });
      const missed = want === 'auto' && st.tried.find((t) => t.startsWith('webgpu'));
      if (missed && st.backend === 'webgl2') add(null, 'backend', 'webgpu', 'webgl2', 'backend', `It runs on WebGL2, because WebGPU did not start (${missed.slice(8).split('\n')[0]}).`);
      if (st.still && st.stillWhy === 'reduced motion') add(null, 'motion', 'moving', 'still', 'device', 'It is a still image, because this device asks for less motion.');
      if (st.still && st.stillWhy === 'too slow') add(null, 'motion', 'moving', 'still', 'device', 'It is a still image, because this device could not keep up.');
      if (backend?.coarse) add(null, 'adding', '32 bits', '16 bits', 'device', 'Points are added up in 16 bits, because this device cannot do it in 32: where very many come together, some are not counted.');
      if (st.levelWhy === 'graph') add(null, 'level', 'high', 'low', 'graph', 'It plays at the Web level, because the graph asks for it (level: web).');
      else if (st.levelWhy) add(null, 'level', 'high', 'low', 'device', 'It plays at the Web level, because this device could not keep up at the Desktop level.');
      if (feature.fewer?.share < 1) add(null, 'points', 1, feature.fewer.share, 'device', `It simulates ${feature.fewer.share === 0.5 ? 'half' : feature.fewer.share === 0.25 ? 'a quarter' : Math.round(feature.fewer.share * 100) + ' %'} as much (fewer, larger points in a fluid or a block of points, a coarser smoke or cloth), because this device could not keep up.`);
      if (feature.skins?.coarse) add(null, 'skin', 'fine', 'full', 'device', 'The skin of the fluid is worked out a quarter as fine, because this device could not keep up.');
      if (feature.solve?.one) add(null, 'substeps', 4, 1, 'device', 'The fluid takes one substep a frame, with its pressure worked out in all cells together (pressure "solve"), because this device could not keep up.');
      if (st.opt.particles && st.targetN < backend.N) add(null, 'particles', backend.N, Math.round(st.targetN), 'device', `It draws ${Math.round(st.targetN)} of ${backend.N} particles, because this device could not keep up.`);
      const full = Math.round(pane.cssW * (pixelRatio || devicePixelRatio || 1));
      if (st.renderW && st.renderW < full - 1) add(null, 'picture', full, st.renderW, 'target', `The picture is worked out ${st.renderW} pixels wide and shown at ${full}.`);
      for (const f of feature.lower?.(opt) || []) list.push(f);
      if (pictureWas && feature.image) add(feature.image.id, 'size', pictureWas.join('×'), `${opt[feature.image.id + '_iw']}×${opt[feature.image.id + '_ih']}`, 'limit', `The file is ${pictureWas.join('×')}. It is used at ${opt[feature.image.id + '_iw']}×${opt[feature.image.id + '_ih']}, because ${PICTURE_MAX} is the longest side.`);
      return list;
    },
    // How long every pass takes on the video card, in ms per picture: timing(true) starts counting, times() gives
    // { pass: ms } after half a second or so, and null before that or where the browser cannot say.
    // An offline render: how many pictures were drawn in bands, so that no list of work took too long (core/webgpu.js).
    banded: () => backend.banded || 0,
    timing: (on) => backend.timing?.(!!on),
    // A hand changes something now (the studio, with every number it sends): see handLight. lighter: the studio's choice;
    // lighter(true/false, true) forces it (a probe or a test), lighter(null, true) lets go of that.
    moved: () => { handLight.at = performance.now(); handNow(); },
    lighter: (on, force = false) => { if (force) handLight.forced = on == null ? null : !!on; else handLight.on = !!on; handNow(); },
    lighterNow: () => handLight.lit,
    times: () => backend.times?.() || null,
    // What is wrong now in a node while the rest runs on (a file that is not there): [{ node, message }].
    problems: () => [...(modes?.problems() || []), ...(instances?.problems || []), ...(areas?.problems || []), ...(feature.halves || []), ...(feature.directors || []).flatMap((d) => d.wrong.map((m) => [d.id, `A cue is not understood: ${m}.`])), ...(feature.spaces || []).flatMap((d) => d.wrong.map((m) => [d.id, `A point is not understood: ${m}.`])), ...(design?.problems() || []), ...(htmls?.problems || []), ...(clocks?.problems || []), ...(pictureWrong ? [[feature.image.id, pictureWrong]] : []), ...(pics?.problems() || []), ...(films?.problems || []), ...(meshes?.problems || []), ...(caches?.problems || []), ...(audio?.problems || []), ...(curves?.problems || []), ...walkWrong, ...(orders?.wrong || []), ...(depths?.problems || []),
      // (WebGPU dropped a picture and said so only in the console: core/webgpu.js)
      ...(backend?.refused ? [[null, `The video card refused to draw this (WebGPU), so the picture may be empty or stand still: ${backend.refused.message}`]] : [])].map(([node, message]) => ({ node, message })),
    // Resolves when the picture of an Image node is there (or could not be loaded).
    loaded: () => Promise.all([pictureLoad, ...HOLDERS.filter(([, , does]) => does.loaded).map(([, h]) => h.loaded())]), // (HOLDERS)
    // The sound of every Audio In and the numbers of every Band, for the Audio view of the studio. version goes up when they change.
    sounds: () => (audio ? { version: audio.version, tables: audio.tables(), columns: audio.columns(), marks: audio.marks(), live: audio.live() } : null),
    // What the live Audio In nodes heard lately (core/audio.js), or null.
    heardLately: (n) => (audio ? audio.recent(n) : null),
    // How the nodes with a model (Live Depth, the trackers) are doing: [{ node, state, missing (bytes), size, ms, perSecond, quality }]. A Live Depth has made, reused and kept too.
    // made, reused: how many depths came out of the model and how many were there already. kept: { count, bytes } of this film.
    models: () => depths?.status() || [],
    cooks: () => cooks?.cooks() || [], // the cooked mesh nodes: cooking now, the time of the last cook (core/cooks.js)
    sculpting: () => sculpts?.cooking() || [], // the Sculpts on bricks that are still working strokes out: [{ id, done, of, full }] (core/sculpts.js)
    // The mesh that goes into a Mesh Out (graph/meshout.js) as a file: { bytes, name, type, triangles }, or null when there
    // is no such node. ask: { format ('glb' or 'obj'), name, metres, facets }, else the node's own; it is drawn once as it is now
    // and read back.
    // The mesh wire the studio inspects (graph.meshLook, compile.js): what is in it, counted from one read of the video
    // card. Only a graph that was built with meshLook has it; null otherwise.
    async meshLook() {
      const o = feature.meshLook;
      if (!o || dead || backend.lost) return null;
      const count = o.count ? o.count(opt) : o.n, rows = Math.max(1, Math.ceil(count / o.across));
      if (!sigView) lay(shown());
      simFrame(0, 0, null, shown(), 'meshlook'); // (the step of the picture you see)
      const got = await backend.readLater('meshlook', rows);
      if (!got) throw new Error('the video card was let go');
      const { lookStats } = await import('./core/meshlook.js');
      return { ...lookStats(got.data, count, o), node: o.node, out: o.out, old: o.old || [], frame: st.frame, cooks: (cooks?.cooks() || []).filter((c) => o.cooked.includes(c.node)) };
    },
    async meshFile(id, ask = {}) {
      const o = (feature.meshOuts || []).find((x) => x.id === id) || (!id && feature.meshOuts?.[0]);
      if (!o) return null;
      const p = { ...(feature.graph?.nodes?.[o.id]?.params || {}), ...ask }, kind = p.format === 'obj' ? 'obj' : 'glb';
      if (!sigView) lay(shown());
      simFrame(0, 0, null, shown(), o.pass); // (the step of the picture you see, not the one after it)
      const got = await backend.readGrid(o.grid);
      if (!got) throw new Error('the video card was let go');
      // (the triangles as the cook grid has them: for Freeze, and for tests; of a Mesh Out of whole triangles also the pictures)
      if (ask.raw) return { soup: got.data, n: o.n, ...(o.cells ? { tex: (await backend.readGrid('meshtex'))?.data || new Float32Array(1024 * 1024 * 4) } : null) };
      const { toGLB, toOBJ } = await import('./core/meshfile.js'), name = String(p.name || 'mesh').trim() || 'mesh';
      const opts = { name, metres: +(p.metres ?? 1), smooth: p.facets === 'smooth', groups: o.groups || [] };
      const bytes = (kind === 'obj' ? toOBJ : toGLB)(got.data, o.n, opts);
      let triangles = 0; for (let t = 0; t < o.n; t++) if (got.data[(t + 1) * 40 + 39] > 0.5) triangles++;
      return { bytes, name: name + '.' + kind, type: kind === 'obj' ? 'text/plain' : 'model/gltf-binary', triangles };
    },
    // The saved track of a Point Tracker or a Blob Tracker, as the text its "track" holds (core/pixeltrackers.js): track() goes
    // through a film once, take(id, true) and take(id, false) record what one sees of a camera.
    track: (id, options) => (pixels ? pixels.track(id, options) : Promise.reject(new Error('there is no tracker in this graph'))),
    // take(true) and take(false) do the same for the live Audio In nodes, and give the address of the file. (Two keys
    // "take" stood here, so the second hid the first: a take of sound was refused.)
    take: (id, on) => (typeof id === 'boolean' ? (audio ? audio.record(id) : Promise.resolve(null)) : pixels ? pixels.take(id, on) : Promise.reject(new Error('there is no tracker in this graph'))),
    layouts: () => areas?.now || {}, // how far every Layout is towards its tall arrangement
    layoutMoment: () => areas?.moment || {}, // the numbers every Layout is worked out with at this step (graph/layout.js)
    // Resolves when every depth that was made of a film is in the storage of this browser: before a page goes away.
    saved: () => depths?.saved() || Promise.resolve(),
    // What runs through a wire of a graph (mounted with previews: true): the
    // wires that can be inspected, as [node, output], and the one shown now.
    // The probe is a coarse grid of the wire's values, drawn only while one
    // wire is asked for (see "probe" in compile.js).
    probes: feature.probe ? feature.probe.list : null,
    inspect(index) {
      if (st.inspect === index) return;
      st.inspect = index; redraw = true; schedule();
    },
    // What every Modulate and Drive gives now (mounted with previews: true), by name; null when there are none.
    // later: without holding up the picture, for who asks all the time; 'calm': and in no hurry (see readLater in webgl2.js).
    async readWatch(later = false) {
      if (dead || backend.lost || !feature.watch || !st.settled || !st.watched) return null;
      const got = {};
      for (const { grid, list } of feature.watch.grids) {
        if (backend.broken.has(grid)) continue;
        const r = await (later ? backend.readLater(grid, 0, 0, later === 'calm') : backend.readGrid(grid));
        if (!r) return null;
        list.forEach((name, i) => { got[name] = r.data[i * 4]; });
      }
      return got;
    },
    // The values of the wire asked for, as floats: one cell for a value, else
    // the whole grid ({ w, h, data }). A frame or two behind the picture.
    async readProbe(single = false) {
      if (dead || backend.lost || !feature.probe || st.inspect < 0 || st.probed !== st.inspect || !st.settled) return null;
      if (backend.broken.has(feature.probe.passOf(st.inspect))) throw new Error('This wire cannot be read: the kernel that reads it does not build on this video card.');
      const points = feature.probe.rows(st.inspect, opt);
      if (points) { // a row of 24 numbers for every point: see Point in core/dialect.js
        const w = feature.grids.table.size[0], frame = st.probedAt, r = await backend.readLater('table', Math.max(1, Math.ceil(points.rows / (w / 6))));
        return r && { w: 6, h: points.rows, data: r.data.slice(0, points.rows * 24), points, frame, cell: opt.cell };
      }
      if (single) { const data = await backend.readCell('probe', 0, 0); return data && { w: 1, h: 1, data }; }
      return trim(await backend.readGrid('probe'));
    },
    // Several wires of one and the same step, so that they can be compared while the picture moves: { frame, list } with a
    // grid ({ w, h, data }) for each, or null where it cannot be read. list: indices in probes, of fields. Null: not now.
    async readTogether(list) {
      if (dead || backend.lost || !feature.probe || !st.settled || !list.length || list.length > pool.length) return null;
      const pass = (i) => feature.probe.passOf(i), good = list.filter((i) => !backend.broken.has(pass(i)));
      if (good.map((i) => backend.waits(pass(i))).some(Boolean)) return null; // (each of them begins to be built)
      const frame = shown(); let reads = [];
      asked = good;
      try { if (good.length) reads = simFrame(0, 0, 'probe', null, null, good); } finally { asked = null; }
      // The grid holds another wire now: the one that is inspected is drawn again.
      st.probed = -1; if (st.inspect >= 0 && (st.paused || st.still)) { redraw = true; schedule(); }
      const got = (await Promise.all(reads)).map((r) => r && trim(r));
      return { frame, cell: opt.cell * feature.grids.probe.scale, page: [pane.w, pane.h], list: list.map((i) => got[good.indexOf(i)] || null) };
    },
    // A small picture of every node of a graph (mounted with previews: true),
    // all in one bitmap of cols × cols tiles; ids says which node is in which
    // tile, row by row. The tiles are drawn on the canvas and copied off it,
    // and the real picture is drawn again before the browser shows anything.
    // A graph that reads many textures draws its tiles in a few sets, one over the other (see "spread" in
    // compile.js). A set that does not build here has no tiles: null in ids.
    thumbs(box = 192) {
      const a = feature.atlas;
      if (!a || dead || backend.lost || !st.settled || a.passes.some((pass) => backend.waits(pass))) return null;
      const k = Math.min(box / pane.w, box / pane.h), was = st.drawn; // (the picture is not another one for it)
      const tw = Math.max(8, Math.round(pane.w * k)), th = Math.max(8, Math.round(pane.h * k));
      shot ||= new OffscreenCanvas(1, 1);
      if (shot.width !== a.cols * tw || shot.height !== a.cols * th) { shot.width = a.cols * tw; shot.height = a.cols * th; }
      const ids = [...a.ids];
      // Each set draws its tiles from the top left, one after the other; here every one goes to its own place.
      // (each cell first alone, at the size it was drawn, then made small: so nothing of the tile beside it comes along at an edge)
      const to = shot.getContext('2d'), cw = canvas.width / a.cols, ch = canvas.height / a.cols;
      drawnTile ||= new OffscreenCanvas(1, 1);
      const one = drawnTile.getContext('2d');
      to.clearRect(0, 0, shot.width, shot.height);
      a.passes.forEach((pass, k) => {
        if (backend.broken.has(pass)) { for (const i of a.tiles[k]) ids[i] = null; if (k) return; } // (the first one also makes what the others read)
        simFrame(0, 0, pass);
        if (backend.broken.has(pass)) return;
        a.tiles[k].forEach((i, j) => {
          const x0 = Math.round((j % a.cols) * cw), y0 = Math.round(Math.floor(j / a.cols) * ch), w = Math.max(1, Math.round((j % a.cols + 1) * cw) - x0), h = Math.max(1, Math.round((Math.floor(j / a.cols) + 1) * ch) - y0);
          if (drawnTile.width !== w || drawnTile.height !== h) { drawnTile.width = w; drawnTile.height = h; } else one.clearRect(0, 0, w, h);
          one.drawImage(canvas, x0, y0, w, h, 0, 0, w, h);
          to.drawImage(drawnTile, 0, 0, w, h, (i % a.cols) * tw, Math.floor(i / a.cols) * th, tw, th);
        });
      });
      for (const [id, i] of a.drawn) curves?.tile(shot.getContext('2d'), id, (i % a.cols) * tw, Math.floor(i / a.cols) * th, tw, th);
      redrawOver(true);
      st.drawn = was;
      return { bitmap: shot.transferToImageBitmap(), ids, cols: a.cols, tile: [tw, th] };
    },
    // The same a moment later, where the backend can make the tiles small on the video card (WebGL2: atlasBegin): nothing
    // of the picture is copied to the processor while the page waits. Elsewhere it is thumbs().
    async thumbsLater(box = 192) {
      if (!backend.atlasBegin) return this.thumbs(box);
      const a = feature.atlas;
      if (!a || dead || backend.lost || !st.settled || a.passes.some((pass) => backend.waits(pass))) return null;
      const k = Math.min(box / pane.w, box / pane.h), was = st.drawn;
      const tw = Math.max(8, Math.round(pane.w * k)), th = Math.max(8, Math.round(pane.h * k)), W = a.cols * tw, H = a.cols * th;
      const ids = [...a.ids], cw = canvas.width / a.cols, ch = canvas.height / a.cols;
      backend.atlasBegin(W, H);
      a.passes.forEach((pass, k) => {
        if (backend.broken.has(pass)) { for (const i of a.tiles[k]) ids[i] = null; if (k) return; }
        simFrame(0, 0, pass);
        if (backend.broken.has(pass)) return;
        a.tiles[k].forEach((i, j) => {
          const x0 = Math.round((j % a.cols) * cw), y0 = Math.round(Math.floor(j / a.cols) * ch), w = Math.max(1, Math.round((j % a.cols + 1) * cw) - x0), h = Math.max(1, Math.round((Math.floor(j / a.cols) + 1) * ch) - y0);
          backend.atlasTile([x0, y0, w, h], [(i % a.cols) * tw, Math.floor(i / a.cols) * th, tw, th]);
        });
      });
      redrawOver(true);
      st.drawn = was;
      const got = await backend.atlasRead();
      if (!got || dead) return null;
      // The canvas holds its colours premultiplied, an ImageData not.
      const d = got.data;
      for (let i = 3; i < d.length; i += 4) { const al = d[i]; if (al && al < 255) { const f = 255 / al; d[i - 3] *= f; d[i - 2] *= f; d[i - 1] *= f; } }
      shot ||= new OffscreenCanvas(1, 1);
      if (shot.width !== W || shot.height !== H) { shot.width = W; shot.height = H; }
      const to = shot.getContext('2d');
      to.putImageData(new ImageData(d, W, H), 0, 0);
      for (const [id, i] of a.drawn) curves?.tile(to, id, (i % a.cols) * tw, Math.floor(i / a.cols) * th, tw, th);
      return { bitmap: shot.transferToImageBitmap(), ids, cols: a.cols, tile: [tw, th] };
    },
    // What the grids with memory hold right now, for a graph that is about to
    // replace this one: only the grids it names, and only where the node is
    // still the same kind (see "memory" in compile.js).
    // was: { name: the one it had }, for nodes inside one that got another name (a Drive that became a node).
    async _remember(wanted, was = null) {
      const out = [];
      if (dead || backend.lost || !feature.memory) return out;
      // Not stepped since it took these over itself (two changes in a row): pass them on.
      for (const k of carried) if (wanted[k.grid] && feature.memory[k.grid]?.kind === wanted[k.grid].kind) out.push({ ...k, node: wanted[k.grid].node, written: false });
      if (directors) { await directors.settle(); out.directors = directors.hand(); }
      if (menus) out.menus = menus.hand();
      if (modes) out.modes = modes.hand();
      if (scenes) { await scenes.settle(); out.scenes = scenes.hand(); out.never = new Set(feature.scenes.memory ? Object.entries(wanted).filter(([g, w]) => feature.memory[g]?.kind === w.kind && !scenes.ran(feature.memory[g].node)).map(([, w]) => w.node) : []); }
      if (out.length || !st.settled) return out;
      for (const [grid, w] of Object.entries(wanted)) {
        const name = Object.keys(was || {}).find((k) => w.node.startsWith(k + '_')), old = name ? grid.replace(w.node, was[name] + w.node.slice(name.length)) : grid;
        if (feature.memory[old]?.kind !== w.kind || out.never?.has(w.node)) continue; // (one that never ran has nothing, and still has to begin)
        const r = await backend.readGrid(old);
        if (r) out.push({ grid, node: w.node, ...r, ...(emitted.has(w.node) ? { emitted: emitted.get(w.node) } : {}) });
      }
      return out;
    },
    // The input goes on to the graph that replaces this one (see "keep").
    _handInput() { inputHanded = true; return input; },
    _done: () => backend.done(),
    _counts: () => (backend.counts ? { ...backend.counts, waited: backend.waited || 0 } : null), // for tools/phone/homes.html: passes, targets, programs, ms asked
    _memory: () => (backend.memory?.() ?? 0) + (instances?.memory() || 0), // for the tests: bytes of the textures on the card
    _built: () => (backend.built?.() ?? 0) + (instances?.built() || 0), // … and the kernels that were built into programs or pipelines
    _steady: (all) => steady?.stats(all) || null, // which Follows are at rest (core/steady.js, tools/settle.mjs)
    _still: () => still?.stats || null, // how many held results were kept and how many worked out (core/still.js, tools/still.mjs)
    _fresh: () => (backend.fresh?.() ?? 0), // … and how many of those were not kept from a graph before (tools/rebuild.mjs)
    _buildMs: () => ({ ...backend.buildMs }), // … and how long the driver took over each (WebGL2; tools/buildtime.mjs)
    _builds: () => ({ ...(backend.buildSpan || {}) }), // … and when each pass was handed over and was done, on both backends (the Perf panel: feature.built)
    _instances: instances, // … and the comps that Comp nodes show
    _menus: menus,
    _directors: directors, // … and where the Directors are
    _read: (grid) => backend.readGrid(grid), // for the tests: what a grid holds
    _sculpts: sculpts, // for the tests: the Sculpts on bricks (core/sculpts.js)
    // The clay of a Sculpt on bricks as shown, read back once (core/sculpts.js): null while it cooks.
    sculptClay: (id) => sculpts?.readClay(id) ?? null,
    // The scenes each Scenes shows now, by its id in the flat graph ({ id: [numbers] }), or null without Scenes.
    scenesShown: () => scenes?.shown() ?? null,
    _rewind: () => { rewind(); redraw = true; schedule(); }, // for the tests: what the end of a loop does
    _paints: paints, // for the tests: the paint of the parts of a Model (core/paints.js)
    _outlines: outlines, // for the tests: the outlines of Shape 3D nodes on "outline" (core/outlines.js)
    _prog: prog, // … and the program the backend runs (tools/cpuproof.mjs runs its point kernels on the processor as well)
    _watch(f) { const frame = backend.frame.bind(backend); backend.frame = (x) => { f(x); return frame(x); }; }, // … and every frame the backend is given, before it runs it
    // Checksum over the whole state: two equal runs give the same number.
    // For a test: the checksum of every grid on its own (which of them a change touched).
    _readState: (n) => backend.readState(n), // for a test: a grid as it is held, bit for bit (tools/paired.mjs)
    async _stateSums() { const out = {}; for (const name of Array.isArray(feature.state) ? feature.state : [feature.state]) { const u = await backend.readState(name); let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); out[name] = (h >>> 0).toString(16); } return out; },
    async checksum() {
      // feature.state: the grid to read, or several (a graph: all its grids).
      const names = Array.isArray(feature.state) ? feature.state : [feature.state];
      if (!names.length && !curves) return '';
      let h = 2166136261;
      for (const name of names) {
        const u = await backend.readState(name);
        for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619);
      }
      if (curves) h = curves.digest(h, st.renderW, st.renderH);
      return (h >>> 0).toString(16).padStart(8, '0');
    },
    destroy() {
      if (dead) return;
      dead = true;
      if (keepVars) { keepVars(); clearInterval(varsTimer); removeEventListener('pagehide', keepVars); }
      for (const l of oscLinks.values()) l.close();
      posterGone(true);
      clearInterval(watch);
      off.forEach((f) => f());
      if (!inputHanded) input.destroy();
      for (const [, h, does] of HOLDERS) if (does.destroy) h.destroy(); // (HOLDERS)
      cache?.clear(); // (and its files on disk)
      backend.destroy();
      design?.destroy();
      canvas.remove();
      if (current === api) pane.leave();
      root.classList.remove('live-on', 'live-still', 'live-audio');
      if (current === api) current = null;
    },
  });
  root.classList.toggle('live-still', st.still);
  if (!front && !pane.el) warnIfHidden();
  // The probe grid may be bigger than the page needs (it keeps the biggest size it had): keep what the last picture drew.
  function trim(r) {
    if (!r) return null;
    const sc = feature.grids.probe.scale, w = Math.min(r.w, Math.ceil(st.gridW / sc)), h = Math.min(r.h, Math.ceil(st.gridH / sc));
    if (w === r.w && h === r.h) return r;
    const data = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) data.set(r.data.subarray(y * r.w * 4, y * r.w * 4 + w * 4), y * w * 4);
    return { w, h, data };
  }
  again = () => { redraw = true; schedule(); };
  for (const [id, src] of far) curves.load(id, src, () => { redraw = true; schedule(); });
  if (feature.image) pictureLoad = loadPicture(feature.image.id, feature.image.src);
  if (options.hold) st.paused = true;
  if (!options.paused && !qs.has('paused')) schedule(); // (never by itself when offline: see schedule)
  // A page that goes for good (not into the back-forward cache) gives its video memory back at once: on a phone a page
  // that is opened again, or a frame that is taken away, otherwise shares the card with the old context until it is collected.
  on(window, 'pagehide', (e) => { if (!e.persisted) api.destroy(); });
  // What a studio holds for the page beside the graph (runtime/src/studio.js held): a build starts with it, also one the
  // page makes of its own, which takes it over from the options of the build before (rebuildHere, onLost).
  { const h = options._held; if (h) { if (h.open) api.gate(true); if (h.lock || h.rest || h.hand) api.work({ lock: h.lock, rest: h.rest, hand: h.hand }); if (h.lighter === false) api.lighter(false); if (h.viewport) api.viewMode(h.viewport); } }
  document.dispatchEvent(new CustomEvent('bbops-live:ready', { detail: api }));
  return api;
}

// The canvas sits behind the content (z-index -1). It shows through
// everything that has no background of its own. If both <html> and <body>
// have a background colour, <body> paints over it.
function warnIfHidden() {
  const solid = (el) => { const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g); return m && !(m.length > 3 && +m[3] === 0); };
  if (solid(document.documentElement) && solid(document.body)) {
    console.warn('bbops live: <html> and <body> both have a background colour, so <body> covers the live layer. ' +
      'Keep the colour on <html> only, or mount with layer: "front".');
  }
}

// ------------------------------------------------------------------ studio
// The studio shows the page in a frame and talks to this script with
// messages. Nothing of it is loaded until a studio says hello, and only a
// studio on this computer (or on the page's own address) is answered, unless
// the page allows another one: <html data-live-studio="https://studio.example">
// ("*" allows any, "off" none).
function studioAllowed(origin) {
  const allow = (document.documentElement.dataset.liveStudio || '').split(/\s+/).filter(Boolean);
  if (allow.includes('off')) return false;
  if (allow.includes('*') || allow.includes(origin) || origin === location.origin) return true;
  try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname); } catch { return false; }
}
let studio = null;
if (typeof window !== 'undefined' && window.parent !== window) {
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || e.data?.bbopsLive !== 'hello' || studio) return;
    if (!studioAllowed(e.origin)) { console.warn(`bbops live: a studio at ${e.origin} is not allowed (see data-live-studio)`); return; }
    studio = import('./studio.js').then((m) => m.connect({
      origin: e.origin, mount, features, contract: CONTRACT,
      live: () => current, options: () => pageOptions,
    }));
  });
}
