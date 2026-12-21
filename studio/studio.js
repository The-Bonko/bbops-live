// bbops live studio.
//
// Starts on an empty canvas (stage.html) and builds on it with nodes. The
// picture fills the work area and the graph lies over it (or under it), the
// nodes come from the search palette (Tab), the parameters of the selected node hang next to
// that node, and one bar at the bottom holds time as a line and everything
// else. The result is saved as a small preset file (*.live.json).
//
// A page of your own is optional. Load its address and the same graph runs
// on that page, where roles in its code (data-live) tie the page to the
// graph. The studio never changes such a page. All it knows about what is in
// the frame it hears from the runtime inside it (runtime/src/studio.js), in
// messages; that also works when the page lives on another address.

import { readTable } from '../runtime/src/curves/table.js';
import { token } from './tokens.js';
import { createEditor } from './graph.js';
import { PORT, portable, sinkOf, migrate } from '../runtime/src/graph/types.js';
import { placeAll } from '../runtime/src/graph/chain.js';
import { createFollow } from './ondisk.js';
import { parseExpression } from '../runtime/src/graph/expr.js';
import { defOf, flatten, insideOf, levelAt, ends, target, PATH, SEP } from '../runtime/src/graph/subnet.js';
import { STATE, byPoint, canState, differing, differs, glides, nearest, stateable, MOST_STATES } from '../runtime/src/graph/states.js';
import { camShown as isCamShown, goState, moveState, removeState, renameState, saveState, shapeWire, splitState, writeParam } from '../runtime/src/graph/edit.js';
import { DELAY_MOST, stepsOf } from '../runtime/src/graph/delay.js';
import { advise } from '../runtime/src/graph/advice.js';
import { presetNow, presetValues, presetable, startOf } from '../runtime/src/graph/presets.js';
import { createDrives } from './drive.js';
import { createSounds } from './sound.js';
import { createMotion } from './motion.js';
import { barOf, channelsOf, conductorFor, MOST_CHANNELS, tempoAt, tempoWire } from '../runtime/src/graph/conductor.js';
import { driveId, driveOf, everyOf, isMuted, setMute } from '../runtime/src/graph/modulate.js';
import { keepFile, isLocal, localName } from '../runtime/src/core/files.js';
import { EXAMPLES } from './examples.js';
import { starts } from './recipes.js';
import { LEAST_RANGE, playRange } from '../runtime/src/graph/tracks.js';
import { compFor, knobsOf, refsOf, showComps, addComp, compOf, duplicateComp, fileOf, isPlain, isProject, mainOf, readProject, removeComp, renameComp, setFormat, setGraph, setMain } from '../runtime/src/graph/project.js';
import { createContext } from './context.js';
import { createSpots } from './points.js';
import { createReader } from './reader.js';
import { createGizmos } from './gizmo.js';
import { MIX_SLOTS, blendCams, cameraFor } from './view3d.js';
import { createRamp } from './ramp.js';
import { createModel, drawModels } from './model.js';
import { settingsOf, isStill } from './render.js';
import { createKeys } from './keys.js';
import { createThumbs } from './thumbs.js';
import { createLibrary } from './library.js';
import { createAsk } from './ask.js';
import { createRenders, describe } from './renders.js';
import { hugOf } from '../runtime/src/graph/design.js';
import { blockList, blocksFor, blocksOf, readLayout, solveLayout, tallOf, wantedOf } from '../runtime/src/graph/layout.js';

const $ = (id) => document.getElementById(id);
const frame = $('page'), box = $('frame'), stage = $('stage'), note = $('note'), panel = $('panel'), work = $('work');

const S = {
  url: '',          // the address in the frame
  page: null,       // the last "state" the page sent
  values: {},       // the current value of every parameter
  roles: [],
  origin: '*',      // the page's origin, known after its first answer
  fresh: true,      // the next state is the page as its own code started it
  baseline: '',     // the preset as last saved or loaded: decides "unsaved"
  handle: null, fileName: '',
  size: 'fit',
  graph: null,      // the graph of nodes being worked on (kept while a built-in feature runs)
  project: null,    // the comps of the project; the graph above is the one of comp "comp" (see project())
  comp: '',
  mode: 'feature',  // 'feature': one of the built-in features; 'graph': nodes
  line: { duration: 10, loop: false }, // the length of a built-in feature; a graph keeps its own
  seeking: null,    // the step the page is on its way to
  clock: { frame: 0, at: 0, paused: false }, // the last step the page reported, and when
};

// How the studio itself is laid out. Kept between visits.
const UI_KEY = 'bbops-live-studio:ui';
const UI = Object.assign({ layout: 'behind', side: 'top', graph: true, thumbs: true, map: false, floor: true, float: null, load: false, renders: false, library: false, view: 'browse', tracks: true, tracksAll: false },
  (() => { try { return JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch { return {}; } })());
const keepUI = () => localStorage.setItem(UI_KEY, JSON.stringify(UI));
let editor = null;

// ------------------------------------------------------------------ values
const isColour = (v) => Array.isArray(v);
const toHex = (c) => '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');
const fromHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const tidy = (n) => +n.toPrecision(6);
const same = (a, b) => (typeof a === 'string' ? a === b : isColour(a) ? toHex(a) === toHex(b) : Math.abs(a - b) < 1e-9);
const editable = () => Object.keys(S.page.defaults).filter((k) => !S.page.fixed.includes(k));
const changed = () => editable().filter((k) => !same(S.values[k], S.page.defaults[k]));

// What gets saved: the feature, the quality the page asks for, and only the
// values that differ from the defaults. So a preset stays readable, and a
// later version of a feature with better defaults still improves the page.
function preset() {
  const page = new URL(S.url, location.href).href;
  // A project with one comp, as it came, is the file it always was ({ graph }); with more it holds the list of comps.
  if (S.mode === 'graph') return fileOf(project(), { bbopsLive: S.page.contract, feature: 'graph', quality: S.page.qualityAsked }, { page });
  const params = {};
  for (const k of changed()) params[k] = isColour(S.values[k]) ? toHex(S.values[k]) : tidy(S.values[k]);
  // "page" is only a note for the studio: drop the file on an empty studio
  // and it knows which page to load. The runtime does not read it.
  return { bbopsLive: S.page.contract, feature: S.page.feature, quality: S.page.qualityAsked, params, page };
}
const presetText = () => JSON.stringify(preset(), null, 2) + '\n';

// ------------------------------------------------------------------- frame
// (a graph with a Comp node takes the other comps of the project along: the page builds the ones it shows)
const say = (type, data) => frame.contentWindow?.postMessage({ bbopsLive: type, ...data, ...(type === 'mount' && data?.graph && JSON.stringify(data.graph).includes('"type":"comp"') ? { comps: project().comps.filter((c) => c.id !== S.comp || data.graph !== S.graph) } : null) }, S.origin);

// The studio's own empty canvas, and the graph last made on it.
const STAGE = new URL('stage.html', location.href).pathname, CANVAS = 'bbops-live-studio:canvas';
const isStage = () => !!S.url && new URL(S.url, location.href).pathname === STAGE;
// Work made here is fine unless it says otherwise. The choice is written into
// the graph, so it looks the same wherever it is shown.
const fineByDefault = (g) => { if (g && !g.detail) g.detail = 'fine'; return g; };
const savedCanvas = () => { try { const g = JSON.parse(localStorage.getItem(CANVAS)); return g?.nodes ? g : null; } catch { return null; } };
// The length and Loop once were settings of the studio: the canvas that was made with them takes them along, once.
const ownLine = (g) => {
  if (g && (UI.duration || UI.loop)) { if (g.duration === undefined && UI.duration && UI.duration !== 10) g.duration = UI.duration; if (g.loop === undefined && UI.loop) g.loop = true; }
  delete UI.duration; delete UI.loop; keepUI();
  return g;
};
// Where the length of the line and Loop are kept: in the graph, so they travel with the project.
const line = () => (S.mode === 'graph' && S.graph ? S.graph : S.line);
const seconds = () => line().duration || 10;

function normalise(text) {
  text = text.trim();
  if (!text) return '';
  if (text.startsWith('/') || /^https?:\/\//i.test(text)) return text;
  return 'http://' + text;
}

// A page of the studio's own address, or one on this computer while the studio runs there too. Only such a page gets
// the microphone and the camera, and only such a page opens straight from a link (?page=…): the studio is public, so a
// link can come from anyone.
const onThisComputer = (host) => ['localhost', '127.0.0.1', '[::1]'].includes(host);
const ownPage = (text) => {
  try { const u = new URL(normalise(text), location.href); return u.origin === location.origin || (onThisComputer(u.hostname) && onThisComputer(location.hostname)); } catch { return false; }
};

function load(text, keepFile = false) {
  const url = normalise(text);
  if (!url) return;
  S.url = url; S.page = null; S.origin = '*'; S.fresh = true; S.booted = false; S.project = null;
  $('address').hidden = isStage();
  $('graphpane').hidden = $('split').hidden = $('nodefloat').hidden = $('pinfloat').hidden = $('viewing').hidden = true;
  if (!keepFile) { S.handle = null; S.fileName = ''; }
  $('url').value = url;
  panel.hidden = true;
  showNote('<h1>Loading…</h1>');
  frame.allow = ownPage(url) ? 'microphone; camera; autoplay' : 'autoplay';
  frame.src = url;
}

// Pages that answered before, newest first. An address is only remembered
// once its page has answered, so a wrong one never comes back by itself.
const RECENT = 'bbops-live-studio:recent';
const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT)) || []; } catch { return []; } };
function remember(url) {
  if (isStage()) { history.replaceState(null, '', location.pathname); return; }
  localStorage.setItem(RECENT, JSON.stringify([url, ...recent().filter((u) => u !== url)].slice(0, 6)));
  history.replaceState(null, '', '?page=' + encodeURIComponent(url));
}
// The way back to a page, shown on the start screen and when a page fails.
function choices() {
  const link = (u) => `<button type="button" data-load="${escapeHtml(u)}">${escapeHtml(u)}</button>`;
  const seen = recent(), examples = ['/runtime/demo/', '/runtime/demo/minimal.html'].filter((u) => !seen.includes(u));
  return '<p><button type="button" class="primary" data-load="' + STAGE + '">Empty canvas</button></p>' +
    '<p>Or drop a preset file (<code>*.live.json</code>) anywhere on this screen, or type the address of a page of your own in the bar above.</p>' +
    (seen.length ? `<h2>Pages you opened before</h2><div class="pick">${seen.map(link).join('')}</div>` : '') +
    (examples.length ? `<h2>Examples</h2><div class="pick">${examples.map(link).join('')}</div>` : '');
}
function startScreen() {
  S.url = ''; S.page = null; frame.removeAttribute('src'); panel.hidden = true;
  $('topbar').hidden = $('timeline').hidden = $('graphpane').hidden = $('split').hidden = $('nodefloat').hidden = $('pinfloat').hidden = $('viewing').hidden = true;
  $('address').hidden = false;
  clearInterval(helloTimer);
  history.replaceState(null, '', location.pathname);
  showNote('<h1>Start</h1>' + choices());
}

// Say hello until the page answers. The runtime in the page may start late
// (a page can import it only when it needs it), so keep asking.
let helloTimer = 0, asked = 0;
function hello() {
  clearInterval(helloTimer);
  asked = 0;
  helloTimer = setInterval(() => {
    if (S.page) { clearInterval(helloTimer); return; }
    say('hello');
    if (++asked === 12) showNote(
      '<h1>This page does not answer</h1>' +
      `<p><code>${escapeHtml(S.url)}</code></p>` +
      '<p><button type="button" data-again>Try again</button> <button type="button" data-start>Choose another page</button></p>' +
      '<p>The studio works with a page that runs bbops live. Check that the address is right and that the page loads the script ' +
      '(<code>src/auto.js</code> or <code>mount()</code>, see the README of the runtime).</p>' +
      '<p>A page that is not on this computer must allow the studio: <code>&lt;html data-live-studio="' + location.origin + '"&gt;</code>.</p>' +
      '<p>Some servers forbid showing a page inside a frame; the console of the browser then says so.</p>' + choices());
  }, 400);
}
frame.addEventListener('load', () => {
  if (!S.url) return;
  S.page = null; S.origin = '*'; S.fresh = true; // also after a link inside the page
  hello();
});

function showNote(html, soft = false) { note.className = 'note' + (soft ? ' soft' : ''); note.innerHTML = html; }

window.addEventListener('message', (e) => {
  if (e.source !== frame.contentWindow) return;
  const m = e.data;
  switch (m?.bbopsLive) {
    case 'state': onState(m, e.origin); break;
    case 'stats': onStats(m); break;
    case 'roles': S.roles = m.roles; drawRoles(); drawExamples(); break;
    case 'error':
      S.building = false;
      // The canvas that was kept here could not be built (a loop, a node that
      // is gone). Show it anyway, with what is wrong, instead of losing it.
      if (S.booted && !S.page && isStage()) { S.broken = { graph: savedCanvas(), why: m.message.replace(/^bbops live: /, ''), nodes: m.nodes || [] }; say('hello'); break; }
      // The same for a file that was just opened: its graph is there to mend.
      const opened = S.mode === 'graph' && editor && !S.graph && S.asked;
      if (opened) {
        S.graph = structuredClone(S.asked); S.fresh = false; S.baseline = '';
        S.pin = null; context.clear(); motion?.clear(); editor.set(S.graph); past.list = []; past.at = -1; pushHistory(); drawExport();
      }
      {
        // The page builds a graph before it takes the running one away, so a graph that fails leaves the old picture there.
        const why = m.message.replace(/^bbops live: /, ''), file = opened && S.fileName;
        const still = !m.running ? '' : opened ? 'The picture still shows the scene from before, not this one.' : 'The picture still shows the last version that worked.';
        if (S.mode === 'graph') {
          S.stuck = why; S.stuckNodes = m.nodes || [];
          S.stuckHead = (opened ? `Could not load ${file ? `"${file}"` : 'this graph'}.` : 'This graph could not be built.') + (still ? ' ' + still : '');
          showErrors();
        }
        // With the graph hidden its line with the mistake is hidden too: say it over the picture.
        if (S.mode !== 'graph' || $('graphpane').hidden) showNote(`<p><b>${escapeHtml(S.mode === 'graph' ? S.stuckHead : 'The page could not start that.' + (still ? ' ' + still : ''))}</b></p><p>${escapeHtml(why)}</p>`, true);
      }
      break;
    case 'thumbs': if (editor && S.mode === 'graph' && UI.thumbs) editor.thumbs(m); else m.bitmap?.close?.(); break;
    case 'inspected': reader.heard(m); break;
    case 'driven': drives.heard(m); keys.follow(true); break;
    case 'sounds': sounds.heard(m); drives.paint(); followTempo(); break;
    case 'take': tookTake(m); break;
    case 'livesound': sounds.heardLive(m); context.paint(); drives.paint(); break;
    case 'nav': gizmos.nav(m); break;
    case 'drag': shield(true); break; // a file is dragged over the page: catch it here
  }
});
note.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.load) load(b.dataset.load);
  else if ('again' in b.dataset) load(S.url, true);
  else if ('start' in b.dataset) startScreen();
});

function onState(m, origin) {
  S.origin = origin;
  if (!m.mounted) {
    showNote('<h1>Waiting for the page to start bbops live…</h1><p>The script is there, but <code>mount()</code> has not been called yet.</p>');
    return;
  }
  // The empty canvas has just loaded: put the graph on it that was last made
  // here, or the one to start from. Its answer is then the fresh state.
  if (S.fresh && !S.booted && !S.pending && isStage() && m.library) {
    S.booted = true; S.origin = origin; S.graph = null;
    const mine = savedCanvas(), first = fineByDefault(ownLine(mine || structuredClone(EXAMPLES.start.graph))), kept = mine && keptProject(first);
    S.project = kept ? kept.p : null; S.comp = kept ? kept.comp : '';
    say('mount', { floor: UI.floor, graph: first, quality: 'auto' });
    return;
  }
  // The page may tell about its own empty canvas once more while ours is on its way. Taken for the answer, it
  // would be shown, and kept in this browser over the canvas that was there.
  if (S.fresh && S.booted && !S.page && !S.broken && isStage() && !m.answered) return;
  S.page = m; S.building = false;
  S.paused = !!m.paused;
  S.clock = { frame: m.frame || 0, at: performance.now(), paused: !!m.paused };
  S.seeking = null;
  S.values = { ...m.values };
  // Nodes: the page says which nodes its runtime knows; the editor draws those.
  if (m.library && !editor) editor = createEditor($('graph'), { library: m.library, onChange: graphChanged, onSelect: drawNodePanel, onDraw: () => { placeFloat(); gizmos.draw(); drives.paint(); }, onWire: inspectWire, onPeek: peekOutput, onWave: (...a) => drives.view(...a), onPath: (titles) => { drawPath(titles); if (S.page) drawNodePanel(); shelves.draw(); }, onLibrary: (q) => shelves.toggle(q), starts: startsHere });
  const wasGraph = S.mode === 'graph';
  S.mode = m.graph && editor ? 'graph' : 'feature';
  if (S.drawer === undefined || (S.mode === 'graph') !== wasGraph) S.drawer = S.mode !== 'graph'; // a built-in feature has its parameters in the drawer
  syncLayout();
  $('timeline').hidden = false; $('topbar').hidden = false;
  say('previews', { on: S.mode === 'graph' && UI.thumbs && UI.graph });
  motion.again();
  say('timing', { on: !!UI.load }); reader.again();
  if (S.mode === 'graph' && (S.fresh || !S.graph || !wasGraph)) {
    // The page came with a graph of its own (a preset made with nodes).
    S.graph = S.broken?.graph || structuredClone(m.graph);
    S.pin = null; context.clear(); motion?.clear(); editor.set(S.graph);
    past.list = []; past.at = -1; pushHistory();
  }
  if (S.broken) { S.stuck = S.broken.why; S.stuckHead = ''; S.stuckNodes = S.broken.nodes || []; S.broken = null; } // stays until the graph changes
  if (S.mode === 'graph') {
    S.problems = [];
    showErrors();
  }
  if (S.fresh) remember(S.url);
  if (S.fresh && S.pending) {
    // A preset was dropped before its page was there: apply it now.
    const { p, name } = S.pending; S.pending = null;
    applyPreset(p, name);
    return;
  }
  S.pending = null;
  if (S.fresh) { S.fresh = false; S.baseline = presetText(); }
  showNote(m.backend === 'none'
    ? (S.mode === 'graph' ? '' : '<p><b>No WebGPU and no WebGL2 here.</b> The page runs without the live layer, so there is nothing to see. ' + escapeHtml((m.tried || []).join('; ')) + '</p>')
    : '', true);
  const freshGraph = S.mode === 'graph' && (!wasGraph || $('graphpane').hidden);
  syncLayout(); showViewing();
  if (freshGraph) editor.fit(); // now that the graph has its real size
  // With nodes open the panel belongs to the selected node: fold the roles away once.
  if ((S.mode === 'graph') !== wasGraph) $('roles-block').open = S.mode !== 'graph';
  $('roles-block').hidden = isStage() && !S.roles.length;
  drawSetup(); drawParams(); drawExport(); renders.draw(); drawLine(); keys.draw();
  // Leave the node panel alone while someone is typing in it (code, a number).
  if (!panels.some((p) => $(p).contains(document.activeElement) || $(p).querySelector('.dragging'))) drawNodePanel(); // a slider in use keeps the pointer
}

// ------------------------------------------------------------------- load
// What the project is made for sets the budget of a frame; the load says how
// the frame time compares and, from the kernels, which nodes take the work.
// Render has no budget: a frame may take seconds there.
const BUDGET = { low: 1000 / 60, high: 1000 / 60, ultra: null };
const TARGET = { low: 'Web', high: 'Desktop', ultra: 'Render' };
// What a Drive or the states of a node run is a part of that node: the flat name of that node (others stay as they are).
function driveOwner(id) {
  const lib = S.page?.library, parts = String(id).split(SEP);
  let g = S.graph;
  for (let i = 0; i < parts.length && g; i++) {
    const n = g.nodes?.[parts[i]];
    if (!n) {
      const own = Object.keys(g.nodes || {}).find((k) => Object.keys(g.nodes[k].drives || {}).some((p) => driveId(k, p) === parts[i]) || (g.nodes[k].states && parts[i].startsWith(k + 'S')));
      return own ? [...parts.slice(0, i), own].join(SEP) : String(id);
    }
    g = insideOf(n, lib);
  }
  return String(id);
}
// The name of a node of the running (flat) graph: inside a subnet its name is
// the path to it (n5_n3), shown as titles ("Glow › Blur").
function nodeName(id) {
  const lib = S.page?.library, names = [];
  let g = S.graph;
  for (const part of driveOwner(id).split(SEP)) {
    const n = g?.nodes?.[part];
    if (!n) break;
    names.push(defOf(n, lib)?.title || part);
    g = insideOf(n, lib);
    if (!g) break;
  }
  return names.join(' › ') || id;
}
function drawLoad(m) {
  const on = UI.load && S.mode === 'graph';
  $('b-load').classList.toggle('on', UI.load); $('b-load').hidden = S.mode !== 'graph';
  $('loadbar').hidden = !on || !(m.fps > 0); // without frames the rate itself says so
  $('l-more').hidden = !on;
  // The shares of the work: the nodes the page worked out, as parts of the whole.
  let shares = null, top = [];
  if (on && m.load?.nodes) {
    shares = {};
    for (const [id, u] of Object.entries(m.load.nodes)) shares[id] = u / m.load.total;
    const whole = {};
    for (const [id, v] of Object.entries(shares)) { const o = driveOwner(id); whole[o] = (whole[o] || 0) + v; }
    top = Object.entries(whole).sort((a, b) => b[1] - a[1]).slice(0, 5).filter(([, v]) => v >= 0.005);
  }
  const card = m.load?.measured ? m.load.total : 0; // ms per picture on the video card, where the browser can say it
  editor?.setLoad(shares, card);
  if (!on) return;
  const budget = BUDGET[m.quality] ?? null, ms = m.ms;
  const running = m.fps > 0;
  $('l-frame').textContent = running ? `${ms.toFixed(1)} ms` : '';
  $('l-budget').textContent = `${TARGET[m.quality] || m.quality}: ` + (running ? `${ms.toFixed(1)} ms a frame` : 'no frames (paused or still)') + (budget ? ` of ${budget.toFixed(1)} ms` : ' · no budget, a frame may take seconds') + (card ? ` · video card ${card.toFixed(2)} ms` : '');
  $('l-budget').title = card ? 'Measured on the video card, for the picture alone: without the small pictures on the nodes. A pass that holds several nodes is shared out over them by a guess.' : 'The shares of the nodes are a guess from their kernels.';
  const fill = $('l-fill');
  fill.style.width = budget && running ? Math.min(100, (ms / (budget * 2)) * 100) + '%' : '0';
  fill.className = budget && running ? (ms <= budget * 1.1 ? '' : ms <= budget * 1.6 ? 'warn' : 'over') : '';
  $('l-meter').style.opacity = budget ? 1 : 0.35;
  $('l-meter').title = 'The time between two frames against the budget of the target. It cannot read lower than the refresh of the screen; the white mark is the budget.';
  const max = top[0]?.[1] || 1;
  $('l-top').replaceChildren(...top.map(([id, v]) => {
    const b = el('button', { type: 'button', title: 'Select this node' }, nodeName(id), el('i', { textContent: card ? (v * card).toFixed(2) + ' ms' : Math.round(v * 100) + '%' }));
    b.firstElementChild.style.setProperty('--hue', String(210 - 210 * (v / max)));
    b.onclick = () => editor?.focus(id);
    return b;
  }));
}
$('b-load').onclick = () => { UI.load = !UI.load; keepUI(); say('timing', { on: !!UI.load }); if (S.lastStats) drawLoad(S.lastStats); else $('loadbar').hidden = !UI.load; };

// ------------------------------------------------------------ wire inspector
// A selected wire is inspected: the page sends the numbers that run through it.
// With Inspect open in the context panel that follows a selected node as well, and holds what you pinned.
const reader = createReader((list) => say('inspect', { list }));
// The ring around a point that was chosen in the table of points, over the picture.
const spots = createSpots($('gizmos'), {
  frame: () => box.getBoundingClientRect(), now: () => frameNow(), visible: () => S.mode === 'graph' && !!S.graph && !UI.play,
  // The camera it is seen through; null when the output is on another level of the graph than the one you are in.
  view: (s) => (S.graph && editor?.graph?.nodes[s.from[0]] && editor.outputOf(s.from[0])?.flat?.[0] === s.flat?.[0] ? viewOf(s.from[0]) : null),
});
// What the page told about its sound (Audio In, Band).
const sounds = createSounds();
// A block of the Audio view (sound.js: { id, prefix, g }, also inside a subnet): the range of a Band and the cuts of a
// Sections, live while they are dragged, and kept (undo) when they are let go.
function setBlock(b, values, done) {
  for (const [k, v] of Object.entries(values)) { const t = aim(b.id, k, b.prefix, b.g); if (!t) continue; writeParam(t, v); say('set', { params: { [t.key]: v } }); }
  if (done) { pushHistory(); drawExport(); drawNodePanel(); editor.draw(); }
}
const onLevel = (b) => b.path.join() === editor.level.path.join();
// A take of a live Audio In came back as a file: from now on that Audio In reads the file, so it is exact again.
let takeOf = null;
function tookTake(m) {
  const src = takeOf;
  if (m.on || !src) { context.paint(); return; }
  takeOf = null;
  if (!m.src) { console.warn('bbops live: the take could not be kept'); return; }
  const n = src.owner || src.node; // (an Audio Hub keeps the parameters of the Audio In inside it)
  (n.params ||= {}).from = 'file'; n.params.src = m.src;
  pushHistory(); sendGraph(); drawNodePanel(); drawExport(); editor?.draw();
}
// A Conductor whose tempo is wired from a Beat (or a Value) takes that number over: the tempo is used when the graph is
// built (conductor.js). The Beat gives what is typed in it, else what the page found in its file.
function followTempo() {
  if (!S.graph || !S.page?.library) return;
  let moved = false;
  (function walk(g, prefix) {
    for (const [id, n] of Object.entries(g?.nodes || {})) {
      if (n.graph) walk(n.graph, prefix + id + '_');
      if (n.type !== 'conductor') continue;
      const w = tempoWire(g, id), src = w && g.nodes[w.from[0]];
      let v = null;
      if (src?.type === 'beat' && w.from[1] === 'tempo') v = +src.params?.tempo > 0 ? +src.params.tempo : sounds.column(prefix + w.from[0], 'tempo')?.[0] ?? null;
      else if (src?.type === 'value') v = +(src.params?.value ?? 0);
      if (!(v > 0)) continue;
      v = Math.round(Math.min(400, Math.max(20, v)) * 100) / 100;
      if (Math.abs(v - +(n.params?.tempo ?? 120)) > 0.004) { (n.params ||= {}).tempo = v; moved = true; }
    }
  })(S.graph, '');
  if (moved) { sendGraph(); drawNodePanel(); }
}
const context = createContext({
  host: $('context'), quick: $('wireinspect'), reader, spots,
  audio: { sounds, level: () => editor && ({ g: editor.graph, prefix: editor.level.prefix, root: S.graph, path: editor.level.path }), library: () => S.page.library, frame: () => Math.floor(frameNow()), duration: () => seconds(),
    selected: () => editor?.selected, select: (b) => onLevel(b) && editor.select(b.id),
    moveBand: (b, low, high, done) => setBlock(b, { low, high }, done), setCuts: (b, cuts, done) => setBlock(b, { cuts }, done),
    take: (src, on) => { if (on) takeOf = src; say('take', { id: src.flat, on }); },
    addBand: (src, low, high) => onLevel(src) && editor.addBehind(src.id, 'audio', 'band', 'audio', { low, high }) },
  pick(view) { if (view) { UI.graph = true; UI.view = view; } UI.library = !!view; keepUI(); syncLayout(); },
  letGo: () => editor?.deselectWire(), go: (flat) => flat && editor?.goToFlat(flat[0]),
  // The strip at the timeline: Motion is a view of this panel too, but it lies above the line and shares its ruler.
  strip: { open: () => !!UI.motion, toggle: () => motion.toggle() },
});
let wireNow = null;
function inspectWire(w) { wireNow = w; lookAlong(); }
function lookAlong() { context.follow(S.mode !== 'graph' || !editor ? null : wireNow || (editor.selected ? editor.outputOf(editor.selected) : null)); shelves.follow(); }
// The output under the cursor is read the same way, for as long as the cursor is there.
function peekOutput(flat) { if (flat) reader.read('peek', flat, (m) => editor.peeked(m)); else reader.stop('peek'); }

// ------------------------------------------------------------------- panel
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

function onStats(m) {
  if (!S.page) return;
  const was = S.lastStats;
  S.lastStats = m;
  if (S.mode === 'graph' && JSON.stringify(m.models || []) !== JSON.stringify(was?.models || [])) drawModels();
  if (S.mode === 'graph' && JSON.stringify(m.problems || []) !== JSON.stringify(S.problems || [])) { S.problems = m.problems || []; showErrors(); }
  const bits = [`<b>${escapeHtml(m.backend)}</b>`, escapeHtml(m.quality)];
  if (m.still) bits.push(`<span class="warn">still image${m.stillWhy && m.stillWhy !== 'requested' ? ` (${escapeHtml(m.stillWhy)})` : ''}</span>`);
  else bits.push(m.fps ? `<b>${m.fps.toFixed(0)}</b> fps` : 'no frames');
  // An average hides a picture that jumps: say so when a frame in the last second and a half took far longer.
  if (!m.still && m.fps && m.worst > Math.max(40, (1000 / m.fps) * 2)) bits.push(`<span class="warn" title="The slowest of the last frames. The average above hides it.">jumps to ${Math.round(m.worst)} ms</span>`);
  if (m.particles) bits.push(`${Math.round(m.particles[0] / 1000)}k particles`);
  // Only what you watch while you work; the rest is in the tooltip. Written
  // only when it changes, so nothing in the panel moves by itself.
  const html = bits.join(' · ');
  if ($('status').innerHTML !== html) $('status').innerHTML = html;
  $('b-fps').textContent = !m.still && m.fps ? Math.round(m.fps) : '';
  $('b-status').classList.toggle('bad', m.backend === 'none' || !!m.still || !m.fps);
  $('b-status').classList.toggle('slow', !!$('status').querySelector('.warn') && !m.still);
  $('status').title = `grid ${m.grid[0]}×${m.grid[1]} · page ${m.view[0]}×${m.view[1]}${m.adapter ? ' · ' + m.adapter : ''}` + (m.fallbacks || []).filter((f) => !f.node).map((f) => '\n' + f.message).join('');
  // The clock.
  S.paused = !!m.paused;
  const play = m.paused ? '▶' : '⏸';
  if ($('t-play').textContent !== play) { $('t-play').textContent = play; $('t-play').classList.toggle('on', !!m.paused); }
  // On the way to another time the page passes steps nobody asked to see.
  if (S.seeking !== null && m.frame >= S.seeking && m.frame < S.seeking + 60) S.seeking = null;
  // Unseen on its way to the start of the part that plays: the line waits there.
  S.clock = { frame: S.seeking ?? m.catching ?? (m.frame || 0), at: performance.now(), paused: !!m.paused || !!m.still, stateless: !!m.stateless, held: m.catching != null && S.seeking === null };
  $('t-time').classList.toggle('held', S.clock.held);
  $('home').classList.toggle('paused', S.clock.paused);
  if (S.clock.paused) keys.stopped();
  drawLoad(m); drawLower();
  editor?.setPlaying(!S.clock.paused);
  // At the end of the line: start again, when Loop is on. (A graph does that itself.)
  if (S.mode !== 'graph' && line().loop && !S.clock.paused && S.seeking === null && S.clock.frame >= seconds() * 60) seek(0);
  drawClock();
}

// ---------------------------------------------------------------- timeline
// Time as a line. The page reports its step twice a second; in between the
// playhead runs on by itself. A click or a drag on the line goes to that
// time: forward by stepping on, back by starting again and stepping from 0,
// which gives the same picture because every step is the same 1/60 s.
const ruler = $('t-ruler'), PADX = 8; // the line keeps a little off the edges, so a key at 0 can be taken hold of
let ghost = null; // a time under the cursor while dragging on the line
const frameNow = () => {
  const f = S.clock.frame + (S.clock.paused || S.clock.held || S.seeking !== null ? 0 : Math.min(40, (performance.now() - S.clock.at) * 0.06)), end = seconds() * 60, part = S.clock.paused ? null : range();
  if (part) return f < part[1] ? Math.max(f, part[0]) : S.clock.stateless || !part[0] ? part[0] + (f - part[0]) % (part[1] - part[0]) : part[1] - 1; // (with a memory it first has to get there)
  return line().loop && !S.clock.paused && f >= end ? f % end : f;
};
// The part that plays again and again (graph.ui.range, see playRange in tracks.js). Only a graph has one.
const range = () => (S.mode === 'graph' && S.graph ? pulled || playRange(S.graph) : null);
let pulled = null; // the part while a grip is in the hand
function setRange(part) {
  if (S.mode !== 'graph' || !S.graph) return;
  const was = JSON.stringify(playRange(S.graph)), ui = (S.graph.ui ||= { v: 2 });
  if (part) ui.range = part.map(Math.round); else delete ui.range;
  const now = playRange(S.graph); // (all of it is no part)
  if (!now) delete ui.range;
  if (JSON.stringify(now) !== was) { say('timeline', { range: now }); pushHistory(); drawExport(); }
  drawLine();
}
const pageStart = (t) => (line().loop ? 0 : Math.floor(t / seconds()) * seconds());
function drawClock() {
  const f = Math.floor(frameNow()), t = f / 60;
  $('t-time').textContent = `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
  $('t-frame').textContent = 'frame ' + f;
  const w = ruler.clientWidth, h = ruler.clientHeight, dpr = devicePixelRatio || 1;
  if (!w) return;
  if (ruler.width !== Math.round(w * dpr)) { ruler.width = Math.round(w * dpr); ruler.height = Math.round(h * dpr); }
  const c = ruler.getContext('2d'), D = seconds(), t0 = pageStart(t), x = (s) => PADX + (s - t0) / D * (w - 2 * PADX);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(236,226,235,0.1)'; c.fillRect(0, 0, x(t), h);       // what has played
  // A label about every 70 pixels, on a round number of seconds.
  const every = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120].find((e) => e / D * w >= 70) || 300;
  const small = every / (every >= 1 ? 4 : 5);
  c.font = '10px ui-monospace, Consolas, monospace'; c.textBaseline = 'middle';
  for (let i = 0; i * small <= D + 1e-6; i++) {
    const s = t0 + i * small, big = Math.abs(s / every - Math.round(s / every)) < 1e-6, px = Math.round(x(s)) + 0.5;
    c.fillStyle = big ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.13)';
    c.fillRect(px, big ? 0 : h - 6, 1, big ? h : 6);
    if (big) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillText(`${Math.floor(s / 60)}:${(s % 60).toFixed(every < 1 ? 2 : 0).padStart(every < 1 ? 5 : 2, '0')}`, px + 4, h / 2 - 1); }
  }
  if (S.mode === 'graph' && S.graph && t0 === 0) { // the part that plays, with a grip at each end
    const part = range(), [a, b] = (part || [0, D * 60]).map((q) => x(q / 60));
    if (part) { c.fillStyle = 'rgba(13,15,20,0.6)'; c.fillRect(0, 0, a, h); c.fillRect(b, 0, w - b, h); }
    c.fillStyle = part ? '#8fc7ff' : 'rgba(255,255,255,0.16)'; c.fillRect(a, h - 2, b - a, 2);
    c.fillStyle = part ? '#8fc7ff' : 'rgba(255,255,255,0.45)';
    c.beginPath(); c.moveTo(a, h); c.lineTo(a, h - 9); c.lineTo(a + 6, h); c.fill(); c.beginPath(); c.moveTo(b, h); c.lineTo(b, h - 9); c.lineTo(b - 6, h); c.fill();
  }
  if (ghost != null) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(Math.round(x(ghost)), 0, 1, h); }
  c.fillStyle = token('--playhead'); c.fillRect(Math.round(x(t)) - 1, 0, 2, h);       // the playhead
  c.beginPath(); c.moveTo(x(t) - 5, 0); c.lineTo(x(t) + 5, 0); c.lineTo(x(t), 6); c.fill();
  keys.paint(); keys.follow(); drives.paint();
}
(function tick() { if (S.page && !S.clock.paused) { drawClock(); if (S.mode === 'graph') gizmos.follow(); } requestAnimationFrame(tick); })();
new ResizeObserver(drawClock).observe(ruler);

let seekLate = 0;
function seek(frame) {
  if (!S.page) return;
  frame = Math.max(0, Math.round(frame));
  const back = frame < S.clock.frame;
  S.seeking = frame;
  S.clock = { ...S.clock, frame, at: performance.now() };
  if (S.mode === 'graph' || !back) say('seek', { frame });
  else say('mount', { feature: S.page.feature, quality: S.page.qualityAsked, params: currentParams(), seek: frame });
  clearTimeout(seekLate);
  seekLate = setTimeout(() => { S.seeking = null; }, 4000); // the page answers sooner than this, unless it could not
  drawClock();
}
{
  const at = (e) => { const r = ruler.getBoundingClientRect(); return pageStart(frameNow() / 60) + Math.min(1, Math.max(0, (e.clientX - r.left - PADX) / (r.width - 2 * PADX))) * seconds(); };
  // A graph without memory shows every time at once: the picture goes along with the drag.
  let asked = 0;
  const scrub = () => { if (S.clock.stateless && !asked) asked = requestAnimationFrame(() => { asked = 0; if (ghost != null) seek(ghost * 60); }); };
  // The grips of the part that plays: the bottom of the line, at both ends. Let go without a drag it is a click.
  let grip = null; // { end: 0 or 1, x, part }
  const gripAt = (e) => {
    const r = ruler.getBoundingClientRect();
    if (S.mode !== 'graph' || !S.graph || pageStart(frameNow() / 60) !== 0 || e.clientY < r.bottom - 10) return null;
    const off = (range() || [0, seconds() * 60]).map((f) => e.clientX - r.left - PADX - f / 60 / seconds() * (r.width - 2 * PADX)); // (a grip points inwards)
    const i = off[0] >= -5 && off[0] <= 8 ? 0 : off[1] >= -8 && off[1] <= 5 ? 1 : -1;
    return i < 0 ? null : { end: i, x: e.clientX, part: range() || [0, Math.round(seconds() * 60)] };
  };
  const pull = (e) => {
    const end = Math.round(seconds() * 60), per = (ruler.clientWidth - 2 * PADX) / end, other = grip.part[1 - grip.end];
    let f = grip.part[grip.end] + (e.clientX - grip.x) / per;
    const near = [0, end, ...keys.cuts(), ...(S.clock.paused ? [Math.floor(frameNow())] : [])].sort((p, q) => Math.abs(p - f) - Math.abs(q - f))[0];
    if (Math.abs(near - f) * per < 6) f = near;
    f = Math.round(grip.end ? Math.min(end, Math.max(other + LEAST_RANGE, f)) : Math.max(0, Math.min(other - LEAST_RANGE, f)));
    pulled = grip.end ? [other, f] : [f, other];
    drawLine();
  };
  const letGrip = (e, keep) => {
    const part = pulled, was = grip; grip = pulled = null;
    if (keep && part) setRange(part); else if (keep) seek(was.part[was.end] - was.end); // (the last step that plays)
     else drawLine();
  };
  ruler.addEventListener('keydown', (e) => { if (e.key === 'Escape' && grip) { letGrip(e, false); e.preventDefault(); e.stopPropagation(); } });
  ruler.onpointerdown = (e) => { if (!S.page) return; ruler.setPointerCapture(e.pointerId); grip = e.button === 0 ? gripAt(e) : null; if (grip) { ruler.focus({ preventScroll: true }); return; } ghost = at(e); scrub(); drawClock(); };
  ruler.onpointermove = (e) => { if (grip) { if (pulled || Math.abs(e.clientX - grip.x) > 3) pull(e); return; } ruler.style.cursor = ghost == null && gripAt(e) ? 'col-resize' : ''; if (ghost != null) { ghost = at(e); scrub(); drawClock(); } };
  ruler.onpointerup = (e) => { if (grip) { letGrip(e, true); return; } if (ghost == null) return; const t = at(e); ghost = null; seek(t * 60); drawClock(); };
  ruler.onpointercancel = (e) => { if (grip) { letGrip(e, false); return; } ghost = null; drawClock(); };
  // The length and Loop belong to the project: they are saved with it, and a page that plays it keeps to them.
  const changedLine = () => { if (S.mode === 'graph') { say('timeline', { duration: seconds(), loop: !!line().loop, range: playRange(S.graph) }); if (JSON.stringify(S.graph).includes('"fit"')) sendGraph(); pushHistory(); drawExport(); } drawLine(); };
  const field = $('t-range'), bounded = (v) => Math.min(600, Math.max(1, v));
  field.onchange = () => { line().duration = bounded(+field.value || 10); changedLine(); };
  // Press and drag: the ladder, as on every number. A click: the usual lengths, and the field to type in.
  const list = el('div', { className: 'lengths', hidden: true });
  document.body.append(list);
  const shut = () => { list.hidden = true; };
  const pickLength = () => {
    list.replaceChildren(...[2, 3, 5, 8, 10, 15, 20, 30, 45, 60, 90, 120].map((s) => el('button', { type: 'button', className: s === seconds() ? 'on' : '', textContent: s < 60 || s % 60 ? s + ' s' : s / 60 + ' min',
      onclick: () => { field.value = s; field.onchange(); shut(); field.blur(); } })));
    list.hidden = false;
    const r = field.getBoundingClientRect();
    list.style.left = Math.max(8, Math.min(innerWidth - list.offsetWidth - 8, r.left + r.width / 2 - list.offsetWidth / 2)) + 'px';
    list.style.top = r.top - list.offsetHeight - 8 + 'px';
    field.focus({ preventScroll: true }); field.select();
  };
  list.onpointerdown = (e) => e.preventDefault(); // the field keeps the focus
  field.addEventListener('pointerdown', (e) => {
    if (e.button > 1 || field.disabled) return;
    if (e.button === 0 && document.activeElement === field && !list.hidden) return; // typing: a click places the cursor
    e.preventDefault(); shut(); field.blur();
    pullLadder(e, field, { steps: [60, 10, 1, 0.1], start: 2, above: true, value: seconds(),
      put: (v) => { v = bounded(v); if (v !== seconds()) { line().duration = v; drawLine(); } },
      done: (moved) => { if (moved) changedLine(); else if (e.button === 0) pickLength(); } });
  });
  field.addEventListener('mousedown', (e) => { if (e.button === 1 || list.hidden) e.preventDefault(); });
  field.addEventListener('blur', shut);
  field.addEventListener('keydown', (e) => { if (e.key === 'Escape') field.value = seconds(); if (e.key === 'Enter' || e.key === 'Escape') { field.blur(); e.preventDefault(); } e.stopPropagation(); });
  $('t-part').onclick = () => setRange(null);
  $('t-loop').onclick = () => { if (line().loop) delete line().loop; else line().loop = true; changedLine(); };
}
function drawLine() {
  if (+$('t-range').value !== seconds()) $('t-range').value = seconds();
  $('t-loop').classList.toggle('on', !!line().loop);
  const part = range();
  $('t-part').hidden = !part;
  if (part) { $('t-part').textContent = part.map((f) => (f / 60).toFixed(2)).join(' – ') + ' s ×'; $('t-part').title = 'Only this part plays, again and again. A render is always the whole project. Click: play everything'; }
  drawClock();
}

// --------------------------------------------------------------------- keys
// The diamonds beside the sliders and the tracks in the timeline (keys.js).
const drives = createDrives({
  valueRow: (o) => valueRow(o), say, editor: () => editor, duration: () => seconds(), frame: () => Math.floor(frameNow()),
  changed: () => { pushHistory(); drawExport(); editor.draw(); keys.draw(); }, rebuild: () => sendGraph(), redraw: () => drawNodePanel(),
  level: () => editor.graph, library: () => S.page.library, target: (id, k) => aim(id, k), tempo: (node) => tempoAt(S.graph, editor.level.path, node), painted: () => { motion.paint(); context.paint(); }, sounds, audio: () => sounds.ahead(S.graph, editor.level.path, S.page.library), liveColumn: (id) => sounds.liveColumn(S.graph, editor.level.path, id, S.page.library), resized: () => placeFloat(), renamed: (now, was) => { (S.renamed ||= {})[now] = was; },
});
// A parameter of a node of this level (target in subnet.js). In a node with states a change goes into the state it
// is at now, which keys, a Drive or a wire may have moved.
const aim = (id, k, prefix = editor.level.prefix, g = editor.graph) => {
  const t = target(prefix, g, id, k, S.page.library, (node, flat) => keys.stateNow(node, flat));
  if (t) t.again = () => aim(id, k, prefix, g); // the same slider, after its keys went for instance
  return t;
};
// Does a Drive, a wire or a number of each point move the slider "state" of this node?
const stateMoved = (node) => !!driveOf(node, STATE) || node.params?.stateby === 'name' || editor.graph.wires.some((w) => w.to[1] === PORT + STATE && editor.graph.nodes[w.to[0]] === node);
const keys = createKeys({
  S, UI, keepUI, say, seek, drives, rebuild: () => sendGraph(), editor: () => editor, frame: () => frameNow(),
  target: aim, moved: stateMoved,
  driven: (id, k) => editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k && !w.add),
  line: () => ({ from: pageStart(frameNow() / 60), seconds: seconds() }), duration: () => seconds(),
  changed: () => { pushHistory(); drawExport(); editor.draw(); }, motion: () => motion,
  redraw: () => drawNodePanel(), setRange: (part) => setRange(part), valueRow: (o) => valueRow(o),
});
// Other delays, of one wire or of many: [[wire, seconds]]. Another delay needs no new kernels, the first one and the last
// one of a wire do (runtime/src/graph/delay.js). finished: let go of, so it can be undone.
function setLate(list, finished) {
  const prefix = editor.level.prefix, late = {};
  let other = false;
  for (const [w, seconds] of list) {
    shapeWire(w, { delay: seconds });
    const name = prefix + w.to.join('.'), known = !!S.page.behind?.wires.includes(name);
    if (known && stepsOf(w.delay)) late[name] = w.delay;
    other ||= known !== !!stepsOf(w.delay);
  }
  if (Object.keys(late).length) say('timeline', { late });
  if (!finished) { if (other) sendGraph(); return; }
  pushHistory(); if (other || prefix) sendGraph(); drawExport(); editor.draw();
}
const motion = createMotion({
  S, UI, keepUI, say, editor: () => editor, frame: () => frameNow(), line: () => ({ from: pageStart(frameNow() / 60), seconds: seconds() }), duration: () => seconds(), library: () => S.page.library,
  tempo: (node) => tempoAt(S.graph, editor.level.path, node), bar: (node) => barOf(conductorFor(S.graph, editor.level.path, node)), drives,
  hold: (...a) => holdValue(...a), setLate: (list, finished) => { setLate(list, finished); if (finished) drawNodePanel(); }, redraw: () => keys.draw(),
  changed: () => { pushHistory(); sendGraph(); drawExport(); editor.draw(); drawNodePanel(); keys.draw(); }, shown: () => context.refresh(),
});
// The numbers of a node at this moment: the handles on the canvas stand where the keys put them.
function atNow(id, node, prefix, g) {
  if (!node?.keys && !node?.drives && !glides(node)) return node;
  const params = { ...node.params }, at = (k) => aim(id, k, prefix, g);
  if (glides(node)) for (const k of differing(node)) params[k] = keys.value(at(k)) ?? params[k];
  for (const [k, d] of Object.entries(node.drives || {})) { const v = !d.add && !node.mute?.[k] && drives.at(at(k), Math.floor(frameNow())); if (v || v === 0) params[k] = v; }
  for (const k of Object.keys(node.keys || {})) { const t = at(k); if (t) params[k] = keys.value(t) ?? params[k]; }
  return { ...node, params };
}
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'k' || e.ctrlKey || e.metaKey || e.altKey || S.mode !== 'graph' || UI.play || e.target.isContentEditable) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.target.readOnly) return;
  if (keys.keyUnder(mouseAt.x, mouseAt.y) || keys.keyNode()) { e.preventDefault(); e.stopPropagation(); }
}, true); // before the field that has the focus keeps it to itself

// ------------------------------------------------------------------ layout
// Where everything is: the picture behind the nodes or above them, the nodes
// shown or not, the project drawer open or not.
function syncLayout() {
  const graph = S.mode === 'graph' && !!S.page;
  work.classList.toggle('behind', UI.layout === 'behind' || !graph || !UI.graph);
  $('graphpane').hidden = !graph || !UI.graph;
  const split = graph && UI.graph && UI.layout === 'split', across = split && (UI.side === 'left' || UI.side === 'right');
  $('split').hidden = !split;
  work.dataset.side = split ? UI.side : ''; work.classList.toggle('across', !!across); work.classList.toggle('flip', split && (UI.side === 'bottom' || UI.side === 'right'));
  // The graph pane keeps its share, as a height or as a width.
  { const pane = $('graphpane'), pct = UI.graphSize || 50; pane.style.height = across ? '' : pct + '%'; pane.style.width = across ? pct + '%' : ''; }
  for (const b of $('splitctl').children) b.classList.toggle('on', b.dataset.side === UI.side);
  // With the picture next to the graph it has the mouse of its own: no Play needed.
  if (split && UI.play) setPlay(false);
  panel.hidden = !S.page || !S.drawer;
  $('layouts').classList.toggle('on', UI.layout === 'split');
  $('b-graph').classList.toggle('on', UI.graph);
  $('b-library').classList.toggle('on', UI.library && UI.view === 'browse'); $('b-thumbs').classList.toggle('on', UI.thumbs); $('b-map').classList.toggle('on', UI.map); work.classList.toggle('mapped', UI.map); $('b-project').classList.toggle('on', !!S.drawer);
  for (const id of ['b-graph', 'b-thumbs', 'b-map', 'layouts', 'b-play', 'b-renders', 'b-library']) $(id).hidden = !graph;
  { const view = graph && UI.graph && UI.library ? UI.view : null; context.show(view, graph && UI.graph); shelves.show(view === 'browse'); }
  if (!graph && renders.isOpen) renders.open(false);
  $('b-play').hidden = !graph || split;
  if (!graph && UI.play) setPlay(false);
  editor?.setThumbs(UI.thumbs); editor?.setMap(UI.map);
  if (!graph || !UI.graph) $('nodefloat').hidden = $('pinfloat').hidden = true; else if (!panels.some((p) => $(p).querySelector('.dragging'))) drawNodePanel();
  layout();
}
const flip = (key) => { UI[key] = !UI[key]; keepUI(); syncLayout(); say('previews', { on: S.mode === 'graph' && UI.thumbs && UI.graph }); };
$('b-graph').onclick = () => flip('graph');
$('b-thumbs').onclick = () => flip('thumbs');
$('b-map').onclick = () => flip('map');
// The floor grid (runtime/src/graph/floor.js): there while a Camera is displayed, and never in a render.
const camShown = () => S.mode === 'graph' && !!S.graph && !!S.page?.library && isCamShown(S.graph, S.page.library);
function flipFloor() { UI.floor = !UI.floor; keepUI(); drawFloor(); if (camShown()) sendGraph(); gizmos.draw(); }
function drawFloor() {
  const b = $('b-floor'), on = camShown();
  b.hidden = S.mode !== 'graph'; b.disabled = !on; b.classList.toggle('on', on && UI.floor);
}
// G belongs to the floor only while a Camera is displayed and no other node is selected; else it makes a frame.
function floorKey(e) {
  if (e.defaultPrevented || S.mode !== 'graph' || UI.play || !editor?.cameraKey()) return false;
  flipFloor();
  return true;
}
$('b-floor').onclick = flipFloor;
frame.addEventListener('load', () => { try { frame.contentWindow.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'g' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') && !e.target?.isContentEditable && floorKey(e)) e.preventDefault(); }); } catch { /* another address */ } });
// What lies over the bottom of the work: the overview and the line with a mistake stay above it.
{ const over = new ResizeObserver(() => { work.style.setProperty('--tracks', $('t-tracks').offsetHeight + 'px'); work.style.setProperty('--mistake', $('g-error').offsetHeight + 'px'); }); over.observe($('t-tracks')); over.observe($('g-error')); }
$('b-project').onclick = () => { S.drawer = !S.drawer; syncLayout(); };
for (const b of $('splitctl').children) b.onclick = (e) => { e.stopPropagation(); UI.side = b.dataset.side; keepUI(); syncLayout(); editor?.fit(); };
$('layouts').onclick = () => { UI.layout = UI.layout === 'split' ? 'behind' : 'split'; keepUI(); syncLayout(); editor?.fit(); };
addEventListener('keydown', (e) => {
  if (S.mode !== 'graph' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const key = e.key.toLowerCase();
  if (key === 'p' && e.shiftKey) { if (!pinHere() && !editor?.selected) return; togglePin(); }
  else if (key === 'h') flip('graph'); else if (key === 'p') flip('thumbs'); else if (key === 'o') flip('map');
  else if (key === 'g') { if (!floorKey(e)) return; }
  else if (key === 'u' && editor?.level.path.length && !e.target.closest?.('.graph')) editor.leave(); // also right after a click in the panel
  else return;
  e.preventDefault();
});

// Which node the canvas shows, when it is not the Output.
function showViewing() {
  // The flag is a path into the graph: "Displaying Glow › Blur".
  const names = [];
  let cam = null; // a camera with the display flag is looked through: the Output stays what you see
  let g = S.mode === 'graph' && S.graph?.view ? S.graph : null;
  for (const part of g ? String(S.graph.view).split(PATH) : []) {
    const n = g?.nodes?.[part];
    if (!n) { names.length = 0; break; }
    cam = ['cameraview', 'cameramix'].includes(n.type) ? part : null;
    names.push(defOf(n, S.page.library)?.title || part);
    g = insideOf(n, S.page.library);
  }
  $('viewing').hidden = !names.length;
  drawCams(); drawFloor();
  if (names.length) $('viewing').innerHTML = cam ? `Looking through <b>${names.map(escapeHtml).join(' › ')}</b> (${escapeHtml(cam)}) · click to let go`
    : `Showing <b>${names.map(escapeHtml).join(' › ')}</b> instead of the Output · click to show the Output`;
}
// Where you are, inside a subnet: <the project> › Glow. The project's own name leads (at the top level that name is the
// title above the bar, so nothing is shown there). Every crumb but the last goes back to that level.
function drawPath(titles = []) {
  const host = $('g-path');
  host.hidden = !titles.length;
  host.replaceChildren(...[sceneName(), ...titles].flatMap((t, i, all) => {
    const b = el('button', { type: 'button', textContent: t, disabled: i === all.length - 1, title: i === all.length - 1 ? 'You are here' : i === 0 ? 'Back to the top level of ' + t : 'Back to ' + t + (i === all.length - 2 ? ' (U)' : ''), onclick: () => editor.leave(i) });
    return i ? [el('i', { textContent: '›' }), b] : [b];
  }));
  if (titles.length && editor?.level.locked) host.append(
    el('span', { className: 'lock', textContent: 'from the library, to look at' }),
    el('button', { type: 'button', className: 'make', textContent: 'Make editable', title: 'Make this your own copy, to change. It no longer follows the library after that.', onclick: () => editor.makeEditable() }));
}
// Behind the nodes the graph lies over the picture: Alt + drag and Alt + wheel there are for the picture too, not for the graph.
{
  const graph = $('graph'), over = (e) => e.altKey && UI.layout === 'behind' && S.mode === 'graph' && !e.target.closest('.addmenu') && gizmos.canNav();
  let from = null;
  const tell = (phase, e) => gizmos.nav({ phase, button: from.button, dx: e.clientX - from.x, dy: e.clientY - from.y, h: box.offsetHeight });
  graph.addEventListener('pointerdown', (e) => {
    if (from || !over(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    from = { button: e.button, x: e.clientX, y: e.clientY };
    try { graph.setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ }
    tell('start', e);
  }, true);
  graph.addEventListener('pointermove', (e) => { if (from) { e.stopImmediatePropagation(); tell('move', e); } }, true);
  const stop = (e) => { if (from) { e.stopImmediatePropagation(); tell('end', e); from = null; } };
  graph.addEventListener('pointerup', stop, true); graph.addEventListener('pointercancel', stop, true);
  graph.addEventListener('contextmenu', (e) => { if (e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  graph.addEventListener('wheel', (e) => { if (!over(e)) return; e.preventDefault(); e.stopImmediatePropagation(); gizmos.nav({ phase: 'wheel', deltaY: e.deltaY, h: box.offsetHeight }); }, { capture: true, passive: false });
}
$('viewing').onclick = () => editor?.setView(null);
// The cameras of the graph (at the level you are in): pick one to look through it, or go back to the Output.
function drawCams() {
  const d = $('d-cam'), host = $('cams');
  const nodes = S.mode === 'graph' && editor && !editor.level.locked ? editor.graph.nodes : {};
  // The Outputs are those of the graph itself, also while you are inside a subnet.
  const keys = Object.keys(nodes), cams = keys.filter((k) => editor.def(k)?.gizmo?.kind === 'camera' || nodes[k].type === 'cameramix'), outs = outputIds(), top = !editor?.level.path.length;
  // The View menu also holds the previews: it is there whenever there is a graph.
  d.hidden = S.mode !== 'graph' || !editor;
  if (d.hidden) return;
  const shown = S.graph?.view && String(S.graph.view).split(PATH).pop(), name = (k) => nodes[k].name || editor.def(k).title || k;
  const back = () => editor.setView(null);
  // The camera of the project (graph.camera; an older graph showed one with the display flag).
  const through = String((cams.includes(shown) ? S.graph.view : S.graph?.camera) || '').split(PATH).pop();
  const cur = shownOutput(), own = (k) => { const s = settingsFor(k); return s.own ? ` · ${s.w} × ${s.h}` : ''; };
  host.replaceChildren(
    // Choosing an Output shows that one (and takes the display flag off any other node).
    ...outs.map((k) => el('button', { type: 'button', className: (!shown || cams.includes(shown)) && k === cur ? 'on' : '', textContent: outputLabel(k) + own(k), onclick: () => { if (top) editor.setView(k); else back(); } })),
    ...(outs.length ? [] : [el('button', { type: 'button', className: shown && !cams.includes(shown) ? '' : 'on', textContent: 'Output', onclick: back })]),
    // Which camera you look through is a choice next to that: it stays whatever node is shown, and it is what a render uses.
    ...(cams.length ? [el('hr')] : []),
    ...cams.map((k) => el('button', { type: 'button', className: through === k ? 'on' : '', textContent: 'Through ' + name(k) + (cams.length > 1 ? ' (' + k + ')' : ''), title: 'Look through this camera, whatever is wired into a Render Points and the node you show stays shown', onclick: () => editor.setCamera(k, true) })),
    ...(cams.length ? [el('button', { type: 'button', className: through ? '' : 'on', textContent: 'No camera (flat)', title: 'Look straight from the front; a camera wired into a Render Points still counts', onclick: () => editor.setCamera(null) })] : []));
}

// The parameters hang under the selected node, or beside it when there is no
// room below. Drag them by their head and they stay where you put them, for
// every node, until "At node" sends them back.
// One node can be pinned: its parameters stay where they are in a panel of their own, whatever you select or add,
// and the parameters of the selected node come beside it. The pin belongs to the session, not to the project.
const panels = ['nodepanel', 'pinpanel'];
// The pinned node, when it is on the level that is shown.
const pinHere = () => (S.pin && S.mode === 'graph' && S.graph && editor?.level.path.join(PATH) === S.pin.path && editor.graph.nodes[S.pin.id] ? S.pin.id : null);
function togglePin(id = editor.selected || pinHere()) {
  if (!id || id === pinHere()) S.pin = null;
  else {
    const f = $('nodefloat'); // it stays where it hangs now
    S.pin = { path: editor.level.path.join(PATH), id, x: f.offsetLeft / work.clientWidth, y: f.offsetTop / work.clientHeight };
  }
  drawNodePanel();
}
let floatSide = { of: '', k: 0 }; // where the panel went to keep clear of the arrows: found once per node and place, so it does not jump about
function placeFloat() {
  const pinned = $('pinfloat');
  if (!pinned.hidden && S.pin) {
    const room = work.clientHeight - ($('t-tracks').hidden ? 0 : $('t-tracks').offsetHeight);
    pinned.style.width = UI.floatWidth ? Math.min(UI.floatWidth, work.clientWidth - 16) + 'px' : '';
    pinned.style.left = Math.round(Math.max(8, Math.min(S.pin.x * work.clientWidth, work.clientWidth - pinned.offsetWidth - 8))) + 'px';
    pinned.style.top = Math.round(Math.max(8, Math.min(S.pin.y * work.clientHeight, room - pinned.offsetHeight - 8))) + 'px';
  }
  const f = $('nodefloat'), r = !f.hidden && editor?.selected && editor.rectOf(editor.selected);
  f.classList.toggle('parked', !!UI.float);
  f.style.width = UI.floatWidth ? Math.min(UI.floatWidth, work.clientWidth - 16) + 'px' : '';
  if (!r) return;
  const w = work.getBoundingClientRect(), fw = f.offsetWidth, fh = f.offsetHeight;
  const floor = w.bottom - ($('t-tracks').hidden ? 0 : $('t-tracks').offsetHeight); // the tracks lie over the work
  let x = r.left, y = r.bottom + 10;
  if (UI.float) { x = w.left + UI.float.x * w.width; y = w.top + UI.float.y * w.height; }
  else if (y + fh > floor - 8) { x = r.right + 12; y = r.top; if (x + fw > w.right - 8) x = r.left - fw - 12; }
  // Beside the overview, not over it, unless you put the panel there yourself.
  const m = !UI.float && UI.map && document.querySelector('.minimap')?.getBoundingClientRect();
  if (m?.width && x < m.right + 10 && x + fw > m.left && Math.min(y, floor - fh - 8) + fh > m.top - 10) x = m.right + 10;
  const p = !pinned.hidden && !f.classList.contains('moving') && pinned.getBoundingClientRect();
  // Not over the arrows of what stands in space either: else beside the node, or at a side of the work.
  const keep = (px, py) => [Math.min(Math.max(px, w.left + 8), w.right - fw - 8), Math.max(w.top + 8, Math.min(py, floor - fh - 8))];
  const c = !UI.float && gizmos.middle();
  if (c) {
    const spots = [[x, y], [r.right + 12, r.top], [r.left - fw - 12, r.top], [w.right - fw - 8, r.top], [w.left + 8, r.top]].map(([px, py]) => keep(px, py)), far = 100;
    const free = (good) => spots.findIndex(good), clear = ([px, py]) => c[0] + far < px || c[0] - far > px + fw || c[1] + far < py || c[1] - far > py + fh;
    const pinOver = ([px, py]) => p && px < p.right + 10 && px + fw > p.left - 10 && py < p.bottom + 10 && py + fh > p.top - 10;
    const of = [editor.selected, Math.round(r.left), Math.round(r.top), fw, Math.round(w.width), Math.round(w.height), p && [p.left, p.top]].join();
    if (!gizmos.busy && (floatSide.of !== of || S.clock.paused || !floatSide.went)) floatSide = { of, went: true, k: [free((q) => clear(q) && !pinOver(q)), free(clear), 0].find((i) => i >= 0) };
    [x, y] = spots[floatSide.k];
  }
  [x, y] = keep(x, y);
  // Beside the pinned panel, on the nearest side with room, and not over it (while you drag it, it goes where you go).
  if (p && x < p.right + 10 && x + fw > p.left - 10 && y < p.bottom + 10 && y + fh > p.top - 10) {
    const sides = [p.right + 10, p.left - fw - 10].filter((q) => q >= w.left + 8 && q + fw <= w.right - 8).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
    if (sides.length) x = sides[0];
  }
  f.style.left = Math.round(x - w.left) + 'px';
  f.style.top = Math.round(y - w.top) + 'px';
  placeEdges();
}
// The two sides of the panel can be dragged to make it wider (a ramp gets room for its stops); a double-click
// goes back to the usual width. The width goes for every node and is kept in this browser.
const edges = ['left', 'right'].map((side) => {
  const f = $('nodefloat'), edge = el('div', { className: 'floatedge', title: 'Drag to make the panel wider, double-click for the usual width' });
  f.parentElement.append(edge);
  edge.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation(); edge.setPointerCapture(e.pointerId);
    const x0 = e.clientX, w0 = f.offsetWidth, l0 = f.offsetLeft, room = side === 'left' ? l0 + w0 - 8 : work.clientWidth - l0 - 8;
    let moved = false;
    const move = (m) => {
      const dx = (m.clientX - x0) * (side === 'left' ? -1 : 1);
      if (!moved && Math.abs(dx) < 3) return;
      moved = true;
      UI.floatWidth = Math.round(Math.min(900, room, Math.max(260, w0 + dx)));
      f.style.width = UI.floatWidth + 'px';
      if (side === 'left') { f.style.left = l0 + w0 - UI.floatWidth + 'px'; UI.float = { x: (l0 + w0 - UI.floatWidth) / work.clientWidth, y: f.offsetTop / work.clientHeight }; }
      placeEdges();
    };
    const end = () => { edge.removeEventListener('pointermove', move); edge.removeEventListener('pointerup', end); edge.removeEventListener('pointercancel', end); if (moved) keepUI(); };
    edge.addEventListener('pointermove', move); edge.addEventListener('pointerup', end); edge.addEventListener('pointercancel', end);
  });
  edge.addEventListener('dblclick', (e) => { e.stopPropagation(); delete UI.floatWidth; keepUI(); placeFloat(); });
  return edge;
});
function placeEdges() {
  const f = $('nodefloat');
  edges.forEach((edge, i) => { edge.style.left = f.offsetLeft + (i ? f.offsetWidth : -7) + 'px'; edge.style.top = f.offsetTop + 'px'; edge.style.height = f.offsetHeight + 'px'; });
}
// Take a panel by its head. put(x, y): where it is now, as a part of the work area; drop(moved): let go.
function movable(f, put, dropped) {
  let grab = null;
  f.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.nodehead') || e.target.closest('button') || e.button !== 0) return;
    const r = f.getBoundingClientRect();
    grab = { dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false, x0: e.clientX, y0: e.clientY };
    f.setPointerCapture(e.pointerId);
  });
  f.addEventListener('pointermove', (e) => {
    if (!grab) return;
    if (Math.abs(e.clientX - grab.x0) + Math.abs(e.clientY - grab.y0) < 4 && !grab.moved) return;
    grab.moved = true; f.classList.add('moving');
    const w = work.getBoundingClientRect();
    put((e.clientX - grab.dx - w.left) / w.width, (e.clientY - grab.dy - w.top) / w.height);
    placeFloat();
  });
  const drop = (e) => { const g = grab; grab = null; f.classList.remove('moving'); if (g) dropped(g.moved, e.type === 'pointerup'); };
  f.addEventListener('pointerup', drop); f.addEventListener('pointercancel', drop);
}
movable($('nodefloat'), (x, y) => { UI.float = { x, y }; }, (moved) => { if (moved) { keepUI(); drawNodePanel(); } });
// A click on the head of the pinned panel goes to its node.
movable($('pinfloat'), (x, y) => { Object.assign(S.pin, { x, y }); }, (moved, up) => { if (moved) placeFloat(); else if (up && pinHere()) editor.focus(S.pin.id); });

// ------------------------------------------------------------------- clock
// Pause really stops the clock (nothing is computed ahead), Step goes one
// step of 1/60 s further, Restart starts again from time 0.
$('t-play').onclick = () => S.page && say('pause', { on: !S.paused });
$('t-step').onclick = () => { if (!S.page) return; if (!S.paused) say('pause', { on: true }); say('step', { n: 1 }); };
$('t-restart').title = 'Start again from time 0';
$('t-restart').onclick = () => S.page && restart();
addEventListener('keydown', (e) => {
  if (e.key !== ' ' || !S.page || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)) return;
  e.preventDefault(); $('t-play').click();
});
$('b-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen?.());
// The second fullscreen: the whole studio (graph, parameters, timeline) without the browser's bars. Key Z.
const wholeFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
$('b-zen').onclick = wholeFull;
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'z' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
  e.preventDefault(); wholeFull();
});
document.addEventListener('fullscreenchange', () => { const on = document.fullscreenElement === document.documentElement; $('b-zen').classList.toggle('on', on); $('b-zen').textContent = on ? 'Leave full studio' : 'Full studio'; });

// ------------------------------------------------- the bar's drop-down buttons
// Each shows the choice it holds; the choices are the buttons of the menu inside.
{
  const drops = [...document.querySelectorAll('.drop2')];
  const label = (d) => { for (const seg of d.querySelectorAll('[data-cur]')) { const on = seg.querySelector('button.on'); $(seg.dataset.cur).textContent = on ? on.dataset.label || on.textContent : ''; } };
  for (const d of drops) {
    d.querySelector('.dropbtn').onclick = (e) => { e.stopPropagation(); for (const o of drops) if (o !== d) o.classList.remove('open'); d.classList.toggle('open'); };
    d.querySelector('.menu').onclick = (e) => { if (!d.classList.contains('stay') && e.target.closest('button')) setTimeout(() => d.classList.remove('open'), 0); };
    new MutationObserver(() => label(d)).observe(d, { subtree: true, attributes: true, attributeFilter: ['class', 'data-label'] });
    label(d);
  }
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.drop2')) for (const o of drops) o.classList.remove('open'); });
}
document.addEventListener('fullscreenchange', () => layout());

function remount(feature, quality, params) {
  say('mount', { feature, quality, params });
}
const currentParams = () => preset().params || {};
// Start the current thing again: the graph when nodes are open, else the feature.
function restart(quality = S.page.qualityAsked) {
  if (S.mode === 'graph') say('mount', { floor: UI.floor, graph: S.graph, quality });
  else remount(S.page.feature, quality, currentParams());
}

function drawSetup() {
  const p = S.page, graph = S.mode === 'graph';
  const names = graph || p.features.includes(p.feature) ? p.features : [...p.features, p.feature];
  $('features').replaceChildren(...names.map((name) => el('button', {
    type: 'button', textContent: name, className: !graph && name === p.feature ? 'on' : '',
    // Another feature has other parameters, so it starts from its own defaults.
    onclick: () => { if (graph || name !== p.feature) remount(name, p.qualityAsked, {}); },
  })));
  $('features').hidden = isStage(); // the built-in features need a page with roles
  if (editor) $('features').append(el('button', {
    type: 'button', textContent: 'nodes', className: graph ? 'on' : '', title: 'Build your own from nodes',
    onclick: () => {
      if (graph) return;
      if (!S.graph) S.graph = structuredClone(EXAMPLES.spread.graph);
      say('mount', { floor: UI.floor, graph: S.graph, quality: p.qualityAsked });
    },
  }));
  $('b-reset').hidden = graph;
  // The target: what the project is made for. It is the quality of the runtime
  // (low, high, ultra), kept in the preset as "quality".
  for (const b of $('targets').children) {
    b.hidden = b.dataset.target !== 'auto' && !p.qualities.includes(b.dataset.target);
    b.classList.toggle('on', b.dataset.target === p.qualityAsked);
    b.onclick = () => restart(b.dataset.target);
  }
  // The detail: how fine the grid of this project is. It lives in the graph.
  $('details').hidden = !graph || !S.graph;
  for (const b of $('details').children) {
    b.classList.toggle('on', b.dataset.detail === (S.graph?.detail || 'normal'));
    b.onclick = () => { if (!S.graph || S.graph.detail === b.dataset.detail) return; S.graph.detail = b.dataset.detail; pushHistory(); drawExport(); restart(); };
  }
  $('b-mask').classList.toggle('on', !!p.mask);
}

$('b-mask').onclick = () => { const on = !$('b-mask').classList.contains('on'); $('b-mask').classList.toggle('on', on); say('mask', { on }); };
$('b-reset').onclick = () => {
  if (!S.page) return;
  const back = {};
  for (const k of changed()) back[k] = S.values[k] = S.page.defaults[k];
  say('set', { params: back });
  drawParams(); drawExport();
};

const SVGNS = 'http://www.w3.org/2000/svg';
// A bar needs a range. Features and nodes give one for their parameters;
// where there is none it is guessed from the default.
function rangeFor(base, v, hint) {
  let [min, max] = Array.isArray(hint) ? hint : base > 0 ? [0, base * 4] : base < 0 ? [base * 4, -base * 4] : [0, 1];
  min = Math.min(min, v); max = Math.max(max, v);
  const step = Math.pow(10, Math.floor(Math.log10((max - min) / 200)));
  return { min, max, step };
}

// Hold a value: from a press on a field, a dial or the ladder until the pointer lets go, wherever it is by then and
// also when the browser takes it away. Meanwhile the panel is not built again and the wheel scrolls nothing.
let held = 0;
const still = (e) => e.preventDefault();
function holdValue(e, node, move, end) {
  let over = false;
  const mine = (f) => (m) => { if (m.pointerId === e.pointerId) f(m); };
  const go = mine((m) => { if (!over) move(m); });
  const stop = mine(() => {
    if (over) return;
    over = true;
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) removeEventListener(t, stop, true);
    removeEventListener('pointermove', go, true); removeEventListener('wheel', still, { capture: true });
    held--;
    try { end(); } finally { if (!held && panelDue) { panelDue = false; drawNodePanel(); } }
  });
  held++;
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(t, stop, true);
  addEventListener('pointermove', go, true); addEventListener('wheel', still, { capture: true, passive: false });
  try { node.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ }
}

// The ladder of step sizes (as in Houdini), from a press on a number until the button is let go. Move up or down to
// pick a step, drag sideways to change the value in those steps.
//   steps, start   the sizes, and which one it begins at
//   above          draw it above the field (at the bottom of the window there is no room around the cursor)
//   put(v)         called while it changes;  done(moved)  at the end
function pullLadder(e, field, { steps, start, value, above = false, put, done }) {
  const rowH = 24, ladder = el('div', { className: 'ladder' }, ...steps.map((s) => el('div', { textContent: String(s) })));
  const box = field.getBoundingClientRect();
  ladder.style.left = (above ? box.left + box.width / 2 : e.clientX) + 'px';
  ladder.style.top = (above ? box.top - rowH * steps.length - 10 : e.clientY - rowH * (start + 0.5)) + 'px';
  document.body.append(ladder);
  // Near the bottom of the window a shorter way down reaches the last row.
  const below = steps.length - 1 - start, down = below ? Math.min(rowH, Math.max(6, 2 * (innerHeight - 2 - e.clientY) / (2 * below - 1))) : rowH;
  const rows = [...ladder.children];
  let pick = start, x0 = e.clientX, from = value, now = value, moved = false;
  const mark = () => rows.forEach((r, i) => r.classList.toggle('on', i === pick));
  mark();
  const move = (m) => {
    const dy = m.clientY - e.clientY, to = Math.max(0, Math.min(steps.length - 1, start + Math.round(dy / (dy > 0 ? down : rowH))));
    if (to !== pick) { pick = to; x0 = m.clientX; from = now; mark(); } // another step counts on from here
    const ticks = Math.trunc((m.clientX - x0) / 8);
    const v = tidy(from + ticks * steps[pick]);
    if (v !== now) { moved = true; now = v; put(v); }
  };
  field.classList.add('dragging');
  holdValue(e, field, move, () => { ladder.remove(); field.classList.remove('dragging'); done(moved); });
}

// One row of the panel: a number (slider and field) or a colour.
//   name, help   the label
//   value, base  what it is now and what its default is
//   range        [min, max] for the slider, or nothing to guess one
//   step         the step of the field, when it is not to be guessed (1: whole numbers, a plain field without a bar)
//   limit        [min, max]: whole numbers on a bar that snaps; a typed number stays within these
//   angle        [min, max] in degrees: the field gets a small dial
//   put(v)       called while it changes;  done()  when the change is finished
//   grown(lo, hi) the range grew because a number outside it was given; reset(): back to the default, range too
let rowIds = 0;
// How many seconds later a wire arrives. Drag over the word (Shift: finer) or type.
function delayField(port) {
  const { wire } = port, word = el('span', { className: 'wlate', textContent: 'delay', title: 'Drag to let this wire arrive later (Shift: finer)' });
  const inp = el('input', { type: 'number', step: 0.01, min: 0, max: DELAY_MOST, value: wire.delay || 0, title: `How many seconds later this wire arrives (0 to ${DELAY_MOST})` });
  const put = (v, finished) => {
    const was = wire.delay || 0; v = Math.max(0, Math.min(DELAY_MOST, Math.round((+v || 0) * 1000) / 1000));
    shapeWire(wire, { delay: v }); port.late?.(was, finished); if (finished || document.activeElement !== inp) inp.value = wire.delay || 0;
  };
  inp.oninput = () => { if (inp.value !== '') put(inp.value, false); };
  inp.onchange = () => put(inp.value, true);
  word.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX, v0 = wire.delay || 0; let moved = false;
    holdValue(e, word, (m) => { if (!moved && Math.abs(m.clientX - x0) < 3) return; moved = true; put(Math.round((v0 + (m.clientX - x0) * (m.shiftKey ? 0.001 : 0.01)) * 100) / 100, false); }, () => { if (moved) put(wire.delay || 0, true); });
  });
  return el('span', { className: 'wdelay' }, word, inp, 's');
}

function valueRow({ name, help, value, base, range, step, limit = null, put, done = () => {}, port = null, angle = null, grown = null, reset = null, anim = null }) {
  const row = el('div', { className: 'param' });
  const label = el('label', { textContent: name, title: help ? `${name}: ${help}` : name });
  const undo = el('button', { type: 'button', className: 'undo', textContent: '↺', title: 'Back to the default' });
  let now = value;
  const set = (v, finished) => { now = v; row.classList.toggle('changed', !same(now, base)); put(v); if (finished) done(); };

  if (isColour(base)) {
    const pick = el('input', { type: 'color', value: toHex(value) });
    const text = el('input', { type: 'text', value: toHex(value), spellcheck: false });
    pick.oninput = () => { text.value = pick.value; set(fromHex(pick.value)); };
    pick.onchange = () => done();
    text.onchange = () => { if (/^#[0-9a-f]{6}$/i.test(text.value.trim())) { pick.value = text.value.trim(); set(fromHex(pick.value), true); } else text.value = pick.value; };
    undo.onclick = () => { pick.value = text.value = toHex(base); set([...base], true); };
    label.htmlFor = pick.id = 'p-' + ++rowIds; // the same name can be on screen twice, with a pinned panel
    row.follow = (v) => { if (same(v, now) || document.activeElement === text) return; now = v; pick.value = text.value = toHex(v); row.classList.toggle('changed', !same(now, base)); };
    if (anim) row.classList.add('canmove');
    row.append(label, pick, text, ...(anim ? [anim(row)] : []), undo);
  } else {
    // ONE field (as in Blender): drag in it and the bar inside shows where you are; double-click
    // or Enter types a number. A count (step 1) is a plain number field, without a bar.
    row.classList.add('num');
    label.onclick = () => field.focus({ preventScroll: true });
    const r = rangeFor(base, value, range), plain = step === 1 && !limit;
    let lo = r.min, hi = r.max;
    const stepOf = () => (limit ? 1 : step || r.step);
    const bar = el('i', { className: 'bar' });
    const num = el('input', { type: 'text', inputMode: 'decimal', spellcheck: false, readOnly: true, tabIndex: -1, value: tidy(value) });
    const field = el('div', { className: 'field' + (plain ? ' plain' : ''), tabIndex: 0, title: (plain ? 'Drag to change, double-click or Enter to type' : 'Drag in the field to change it (Shift: finer), double-click or Enter to type') }, bar, num);
    const paint = () => { bar.style.width = plain ? '0' : Math.max(0, Math.min(1, (now - lo) / ((hi - lo) || 1))) * 100 + '%'; };
    // Show a value (typed values may go outside the range: the bar then grows)
    const show = (v) => { const was = lo + '|' + hi; if (v < lo) lo = v; if (v > hi) hi = v; if (grown && was !== lo + '|' + hi) grown(lo, hi); num.value = tidy(v); paint(); dial?.draw(v); };
    const snap = (v) => { const st = stepOf(); return tidy(Math.round(v / st) * st); };
    const commit = (v, finished) => { if (limit) { v = Math.min(limit[1], Math.max(limit[0], Math.round(v))); if (v === now && !finished) return; } set(v, finished); show(v); };
    // dragging
    field.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || num.disabled || field.classList.contains('editing')) return;
      const x0 = e.clientX, v0 = now, w = field.getBoundingClientRect().width || 100;
      let moved = false;
      const move = (m) => {
        const dx = m.clientX - x0;
        if (!moved && Math.abs(dx) < 3) return;
        moved = true; field.classList.add('dragging');
        const fine = m.shiftKey ? 0.1 : 1;
        // a count: one step per 6 px, and a long drag speeds up, so 3 or 12 is easy and so is 3000
        const v = plain ? v0 + Math.round(dx * fine / 6 * (1 + Math.abs(dx) * fine / 60)) * stepOf() : v0 + (dx * fine / w) * (hi - lo);
        const q = snap(Math.min(plain ? Infinity : hi, Math.max(plain ? -Infinity : lo, v)));
        if (q !== now) commit(q);
      };
      holdValue(e, field, move, () => { field.classList.remove('dragging'); if (moved) done(); });
    });
    // typing
    const edit = () => { if (num.disabled) return; field.classList.add('editing'); num.readOnly = false; num.focus(); num.select(); };
    const leave = (keep) => {
      if (!field.classList.contains('editing')) return;
      field.classList.remove('editing'); num.readOnly = true;
      const v = parseFloat(num.value);
      if (keep && Number.isFinite(v) && v !== now) commit(v, true); else num.value = tidy(now);
    };
    field.addEventListener('dblclick', edit);
    num.addEventListener('blur', () => leave(true));
    field.addEventListener('keydown', (e) => {
      if (num.disabled) return;
      if (field.classList.contains('editing')) {
        if (e.key === 'Enter' || e.key === 'Escape') { leave(e.key === 'Enter'); field.focus({ preventScroll: true }); e.preventDefault(); }
        e.stopPropagation(); return;
      }
      if (e.key === 'Enter') { edit(); e.preventDefault(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { commit(snap(now + (e.key === 'ArrowRight' ? 1 : -1) * stepOf() * (e.shiftKey ? 10 : 1)), true); e.preventDefault(); }
      else if (e.key === 'Escape') { field.blur(); $('graph')?.focus({ preventScroll: true }); }
      e.stopPropagation();
    });
    // an angle also has a small dial
    let dial = null;
    if (angle && !plain) {
      const needle = document.createElementNS(SVGNS, 'line');
      needle.setAttribute('x1', 9); needle.setAttribute('y1', 9); needle.setAttribute('x2', 9); needle.setAttribute('y2', 3);
      const ring = document.createElementNS(SVGNS, 'circle'); ring.setAttribute('cx', 9); ring.setAttribute('cy', 9); ring.setAttribute('r', 7.5);
      const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('viewBox', '0 0 18 18'); svg.append(ring, needle);
      const el1 = el('span', { className: 'dial', title: 'Drag around to turn (Shift: in steps of 15)' }, svg);
      dial = { el: el1, draw: (v) => needle.setAttribute('transform', `rotate(${v} 9 9)`) };
      el1.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || num.disabled) return;
        e.preventDefault();
        const at = (m) => {
          const b = el1.getBoundingClientRect();
          let a = Math.atan2(m.clientX - (b.left + b.width / 2), -(m.clientY - (b.top + b.height / 2))) * 180 / Math.PI; // 0 up, clockwise
          if (m.shiftKey) a = Math.round(a / 15) * 15;
          const [amin, amax] = angle; // choose the turn of a that lies in the range, nearest to where it was
          let best = a, bd = Infinity;
          for (let k = -4; k <= 4; k++) { const c = a + 360 * k; if (c < amin - 1e-9 || c > amax + 1e-9) continue; const dd = Math.abs(c - now); if (dd < bd) { bd = dd; best = c; } }
          if (bd === Infinity) best = Math.min(amax, Math.max(amin, a));
          const q = tidy(Math.round(best * 10) / 10);
          if (q !== now) commit(q);
        };
        field.classList.add('dragging');
        holdValue(e, el1, at, () => { field.classList.remove('dragging'); done(); });
        at(e);
      });
    }
    // Keys move it: show the number of this moment, unless a hand is on it.
    row.follow = (v) => { if (v === now || field.classList.contains('editing') || field.classList.contains('dragging')) return; now = v; num.value = tidy(v); paint(); dial?.draw(v); row.classList.toggle('changed', !same(now, base)); };
    // Something else moves it: the field only shows the number.
    row.still = () => { num.disabled = true; field.classList.add('off'); };
    const mid = el('div', { className: 'mid' }, ...(dial ? [dial.el] : []), field);
    undo.onclick = () => { commit(base, true); reset?.(); };
    paint(); dial?.draw(value);
    // Middle button on a number: the ladder.
    field.addEventListener('pointerdown', (e) => {
      if (e.button !== 1) return;
      e.preventDefault();
      pullLadder(e, field, { steps: [100, 10, 1, 0.1, 0.01, 0.001, 0.0001], start: 2, value: now, put: (v) => { if (v !== now) commit(v); }, done: (moved) => { if (moved) done(); } });
    });
    field.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    if (anim) row.classList.add('canmove');
    row.append(label, mid, ...(anim ? [port?.wired && !port.wire?.add ? el('span', { className: 'anim' }) : anim(row)] : []), undo);
    // A number can be driven by a wire: the button shows it as a port on the node.
    if (port) {
      row.classList.add('portable');
      row.classList.toggle('ported', port.on); row.classList.toggle('driven', port.wired);
      row.prepend(el('button', { type: 'button', className: 'toport', onclick: port.toggle,
        title: port.wired ? 'Driven by a wire. Click to take the wire and the port away.' : port.on ? 'A port on the node. Click to take it away.' : 'Make this a port on the node, so a wire (a Time, a Value) can drive it. Or drag a wire onto this slider.' }));
      if (port.wired) {
        // A wire takes the place of the slider, or adds to it: then the slider (and its keys) still counts.
        if (!port.wire?.add) { num.disabled = true; field.classList.add('off'); label.title = `${name}: driven by a wire`; }
        // What 0 and 1 on the wire become on this slider: hover 0 to 1 becomes size 1 to 1.2.
        if (port.wire) {
          const box = (i) => { const inp = el('input', { type: 'number', step: 'any', value: port.wire.range?.[i] ?? i, title: i ? 'what 1 on the wire becomes' : 'what 0 on the wire becomes' });
            inp.onchange = () => { const r = [...(port.wire.range || [0, 1])]; r[i] = +inp.value || 0; shapeWire(port.wire, { range: r }); port.rangeDone?.(); }; return inp; };
          row.append(el('div', { className: 'wrange', title: 'Range of the wire: what 0 and 1 on the wire become on this slider' }, el('span', { className: 'wends' }, '0 →', box(0), '1 →', box(1)),
            el('button', { type: 'button', className: 'wadd' + (port.wire.add ? ' on' : ''), textContent: 'add', title: 'On: what the wire gives is added to the slider and its keys. Off: the wire takes their place', onclick: () => { shapeWire(port.wire, { add: !port.wire.add }); port.rangeDone?.(); port.redraw?.(); } }),
            delayField(port)));
        }
      }
    }
  }
  row.classList.toggle('changed', !same(value, base));
  return row;
}

const paramRow = (k, hint) => valueRow({
  name: k, help: (Array.isArray(hint) ? hint[2] : hint) || '', value: S.values[k], base: S.page.defaults[k], range: hint,
  put: (v) => { S.values[k] = v; say('set', { params: { [k]: v } }); drawExport(); },
});

// The explanation of a node (and what its inputs are for) hides behind a small i.
const infoOpen = new Set(); // node types whose explanation is kept open, remembered across redraws
function nodeInfo(type, d) {
  const text = el('div', { className: 'nodeinfo' }, el('p', { textContent: d.help }),
    d.in.length ? el('ul', { className: 'inputs' }, ...d.in.map((i) => el('li', { innerHTML: `<b>${escapeHtml(i.name)}</b>${i.help ? ' · ' + escapeHtml(i.help) : ''}` }))) : '');
  const button = el('button', { type: 'button', className: 'infobtn', textContent: 'i', title: 'What this node does (click to keep it open)' });
  const show = () => { const open = infoOpen.has(type); text.classList.toggle('pinned', open); button.classList.toggle('on', open); };
  button.onclick = () => { infoOpen.has(type) ? infoOpen.delete(type) : infoOpen.add(type); show(); placeFloat(); };
  button.onmouseenter = () => text.classList.add('peek');
  button.onmouseleave = () => text.classList.remove('peek');
  show();
  return { text, button };
}

const openGroups = new Map(); // which groups are open, remembered across redraws
function drawParams() {
  if (S.mode === 'graph') { $('params').replaceChildren(); return; }
  const keys = editable(), used = new Set(), groups = [];
  for (const [title, entries] of Object.entries(S.page.ui)) {
    const rows = Object.entries(entries).filter(([k]) => keys.includes(k));
    rows.forEach(([k]) => used.add(k));
    if (rows.length) groups.push([title, rows]);
  }
  const rest = keys.filter((k) => !used.has(k)).map((k) => [k, null]);
  if (rest.length) groups.push([groups.length ? 'More' : 'Parameters', rest]);
  $('params').replaceChildren(...groups.map(([title, rows]) => {
    const d = el('details', { className: 'block', open: openGroups.get(title) ?? title !== 'More' },
      el('summary', { textContent: title }), ...rows.map(([k, hint]) => paramRow(k, hint)));
    d.ontoggle = () => openGroups.set(title, d.open);
    return d;
  }));
}

function drawRoles() {
  $('roles-count').textContent = S.roles.length ? `(${S.roles.length})` : '';
  if (!S.roles.length) {
    $('roles').replaceChildren(el('li', { className: 'off', textContent: 'No element on this page has a role yet.' }));
    return;
  }
  $('roles').replaceChildren(...S.roles.map((r) => {
    const what = el('span', { className: 'what' });
    what.append(r.text || '(no text)', ' ', el('small', { textContent: r.tag }));
    const tags = el('span', { className: 'tags' }, ...r.roles.map((name) => el('span', { className: 'tag ' + name, textContent: name })));
    if (r.roles.includes('trigger')) {
      tags.append(el('button', { type: 'button', textContent: 'Fire', title: 'Fire this trigger',
        onclick: (e) => { e.stopPropagation(); say('pulse', { index: r.index }); } }));
    }
    const li = el('li', { className: r.hidden ? 'off' : '', title: r.hidden ? 'Not shown on the page right now' : 'Click to scroll the page to it' }, what, tags);
    li.onmouseenter = () => say('highlight', { index: r.index });
    li.onmouseleave = () => say('highlight', { index: null });
    li.onclick = () => say('highlight', { index: r.index, scroll: true });
    return li;
  }));
}

// ------------------------------------------------------------------- nodes
// The graph belongs to the studio; the page only runs it. A changed number or
// colour goes to the page as it is (no rebuild, the simulation carries on). A
// changed wire, node, choice or line of code builds the kernels again.
let graphTimer = 0;
// Numbers that stay in the kernels although the graph says nothing about them: a slider of a node that was not in them
// until it was touched takes the ones that belong to it along ("together" in runtime/src/graph/nodes.js), so the
// kernels are built again once per node and not once per slider. They are not saved.
const awake = new Set();
// Was this number not in the kernels until now (t: what aim() gives)? Then they are built again with it. A drag comes here
// for every move of the mouse, so only the first one asks for it.
function wakeUp(t) {
  if (!S.page.library[t.node.type]?.params[t.param]?.wakes || (t.key in S.page.values && !S.page.asleep?.includes(t.key))) return;
  if (S.building || awake.has(t.key)) return;
  const of = t.key.slice(0, -t.param.length);
  for (const q of [t.param, ...(S.page.library[t.node.type].together || [])]) awake.add(of + q);
  sendGraph();
}
function sendGraph() {
  clearTimeout(graphTimer);
  S.stuck = ''; S.stuckNodes = []; // what was wrong was wrong with the graph before
  // The clock carries on from where it is: a new wire does not send time back to 0.
  // building: until the page answers, a number goes along even when the page did not know its node yet.
  // was: a Drive that just became a node, so that what it remembers goes along.
  graphTimer = setTimeout(() => { S.building = true; say('mount', { floor: UI.floor, graph: S.graph, awake: [...awake], quality: S.page.qualityAsked, frame: Math.floor(frameNow()), ...(S.renamed ? { was: S.renamed } : {}) }); S.renamed = null; }, 120);
}
// What is wrong with the graph: the line under it, the nodes that caused it in red, and the message in the
// panel of such a node. In this order: the graph could not be built (S.stuck), a kernel does not compile
// (wrong, by the node its function was made for), or something in a node went wrong while it runs (S.problems).
// Nodes are named by their id in the flat graph.
function showErrors() {
  if (!editor) return;
  const m = S.page || {}, fails = m.backend === 'none' && m.tried?.length;
  let text = '', list = [];
  if (S.stuck) { text = (S.stuckHead ? S.stuckHead + '\n' : '') + S.stuck; list = (S.stuckNodes || []).map((node) => ({ node, message: S.stuck })); }
  else if (m.wrong?.length) {
    list = m.wrong;
    text = (fails ? 'The kernels of this graph do not compile.\n' : `WebGPU does not take these kernels, so the graph runs on ${m.backend}.\n`) + list.map((w) => `${nodeName(w.node)}: ${w.message}`).join('\n');
  } else if (fails) text = 'The kernels of this graph do not compile:\n' + m.tried.join('\n');
  else if (S.problems?.length) { list = S.problems; text = list.map((w) => `${nodeName(w.node)}: ${w.message}`).join('\n'); }
  // What builds but is most likely not meant stands on the node only, in orange (advice.js).
  const soft = S.mode === 'graph' && S.graph && m.library ? advise(S.graph, m.library).filter((a) => !list.some((w) => w.node === a.flat)) : [];
  const spots = editor.flag([...list, ...soft.map((a) => ({ node: a.flat, message: a.message, soft: true }))]).filter((s) => !s.soft), bar = $('g-error');
  bar.hidden = !text;
  // A button for every node it is about: to its level, with the node selected.
  bar.replaceChildren(el('span', { textContent: text }), ...(spots.length ? [el('span', { className: 'spots' }, ...spots.slice(0, 8).map((s, i) =>
    el('button', { type: 'button', textContent: 'Go to ' + nodeName(s.flat), title: 'Show this node and what is wrong with it', onclick: () => editor.reveal(i) })))] : []));
  drawWrong();
}
// The same in the panel of the node (or of the subnet that holds it). Only this part is drawn again, so the code
// you are typing stays as it is.
// What runs lower than asked in this node, and why. Quiet: nothing is wrong, but the picture can be better elsewhere.
const WHY = { target: 'target', backend: 'backend', device: 'device', limit: 'limit' };
function drawLower() {
  drawLowerIn('pinpanel', pinHere()); drawLowerIn('nodepanel', editor?.selected);
  placeFloat();
}
function drawLowerIn(panel, id) {
  const host = $(panel).querySelector('.nodelower');
  if (!host) return;
  const list = id ? (S.lastStats?.fallbacks || []).filter((f) => f.node && editor.holds(id, f.node)) : [];
  const sig = JSON.stringify(list);
  if (host.dataset.sig === sig) return;
  host.dataset.sig = sig; host.hidden = !list.length;
  host.replaceChildren(...list.map((f) => el('p', { title: `Asked: ${f.asked}. Runs: ${f.runs}.` }, el('b', { textContent: f.why === 'target' ? TARGET[S.lastStats.quality] || WHY.target : WHY[f.why] || f.why }), ' ' + f.message)));
}
function drawWrong() {
  drawWrongIn('pinpanel', pinHere()); drawWrongIn('nodepanel', editor?.selected);
  placeFloat();
}
function drawWrongIn(panel, id) {
  const host = $(panel).querySelector('.nodewrong');
  if (!host) return;
  const list = id ? editor.wrongAt(id) : [];
  host.hidden = !list.length; host.classList.toggle('soft', list.every((w) => w.soft));
  host.replaceChildren(...list.map((w) => el('p', {}, el('span', { textContent: (w.inside ? nodeName(w.flat) + ': ' : '') + w.message }),
    w.inside ? el('button', { type: 'button', textContent: 'Go to it', title: 'Dive in to the node that has it', onclick: () => editor.reveal(w.index) }) : '')));
}

const past = { list: [], at: -1 }; // undo: the graph after every change
let batching = false; // a reset of many values at once is one step to go back
function pushHistory() {
  if (batching) return;
  const now = JSON.stringify(S.graph);
  if (past.list[past.at] === now) return;
  past.list.splice(past.at + 1);
  past.list.push(now);
  if (past.list.length > 200) past.list.shift();
  past.at = past.list.length - 1;
}
function travel(step) {
  const then = past.list[past.at + step];
  if (!then || S.mode !== 'graph') return;
  past.at += step;
  S.graph = JSON.parse(then);
  editor.set(S.graph, true);
  sendGraph(); drawExport(); showViewing(); drawLine();
  say('timeline', { duration: seconds(), loop: !!line().loop, range: playRange(S.graph) });
}
// ----------------------------------------------------------------- gizmos
// Handles on the canvas write the same parameters as the sliders do.
// A subnet that shows a parameter of a node with handles (a Shape's x and y,
// say) hands those handles to the subnet itself: the proxy is that inner node
// with the values of the subnet, and a drag writes to the parameters of the
// subnet. Only the parameters that are shown on the subnet can move.
function promotedGizmo(id) {
  const level = editor.level, node = editor.graph.nodes[id], lib = S.page.library;
  if (node?.type !== 'subnet') return null;
  const inner = insideOf(node, lib), { iid, inn } = ends(inner);
  for (const [cid, cn] of Object.entries(inner.nodes || {})) {
    const cd = lib[cn.type];
    if (!cd?.gizmo) continue;
    const map = {}; // parameter of the inner node -> name on the subnet
    for (const w of inner.wires || []) if (w.from[0] === iid && w.to[0] === cid && w.to[1].startsWith(PORT) && inn?.knobs?.some((x) => x.name === w.from[1])) map[w.to[1].slice(PORT.length)] = w.from[1];
    for (const r of node.refs || []) if (r.node === cid) map[r.param] = r.name;
    if (!Object.keys(map).length) continue;
    const params = {};
    for (const k of Object.keys(cd.params || {})) {
      const outer = map[k], t = outer && aim(id, outer);
      params[k] = t ? (keys.value(t) ?? (t.knob ? inn.knobs.find((x) => x.name === outer)?.v : undefined)) : cn.params?.[k];
      if (params[k] === undefined) params[k] = cd.params[k].v;
    }
    return { id, node: { params }, def: cd, map, only: Object.keys(map), outer: node };
  }
  return null;
}
// Which Cameras of this level the picture is seen through: straight (direct), or as one of the list of a Camera Blend (blended).
function seenThrough() {
  const g = editor.graph, at = (id) => String(id || '').split(PATH).pop(), type = (id) => g.nodes[id]?.type;
  const isCam = (id) => !!id && editor.def(id)?.gizmo?.kind === 'camera';
  const direct = new Set(), blended = new Set();
  const through = (id) => {
    if (isCam(id)) direct.add(id);
    else if (type(id) === 'cameramix') for (const w of g.wires) if (w.to[0] === id && isCam(w.from[0]) && !g.nodes[w.from[0]].bypass) blended.add(w.from[0]);
  };
  const shown = at(S.graph.view);
  if (type(shown) === 'cameraview' || type(shown) === 'cameramix') through(shown);
  else for (const id of Object.keys(g.nodes)) {
    if (editor.isIdle(id)) continue;
    if (type(id) === 'camera') direct.add(id); // the older Camera, which turns the points themselves
    else if (['renderpoints', 'renderlines', 'fluidsurface', 'volumesurface', 'volumerender'].includes(type(id))) through(g.wires.find((w) => w.to[0] === id && w.to[1] === 'camera')?.from[0] || at(S.graph.camera));
  }
  // A shown node of points or a volume gets a reader of the moment (compile.js): it looks through the project camera.
  const sd = editor.def(shown), sk = shown && sd && !sd.sink ? sd.outs?.[S.graph.viewOut && sd.outs[S.graph.viewOut] ? S.graph.viewOut : sd.out[0]]?.type : '';
  if ((sk === 'points' || sk === 'volume') && S.graph.camera) through(at(S.graph.camera));
  return { direct: [...direct], blended: [...blended] };
}
// The camera that the node id of this level is seen through, for what stands in space (view3d.js): { cam } with its
// numbers at this moment (null: straight from the front), { lost } when a wire moves it and only the page knows where
// it is, { flat } when nothing behind the node looks at depth. Inside a subnet the camera can be in a level around it.
function viewOf(id) {
  const lib = S.page.library, path = editor.level.path, parts = S.graph.view ? String(S.graph.view).split(PATH) : [];
  const levels = [{ g: S.graph, prefix: '', id: path[0] ?? id }];
  for (let i = 0; i < path.length; i++) { const { g, prefix } = levels[i]; levels.push({ g: insideOf(g.nodes[path[i]], lib), prefix: prefix + path[i] + SEP, id: path[i + 1] ?? id }); }
  const forced = parts.length === 1 && isCamShown(S.graph, lib) ? parts[0] : null, top = forced || (S.graph.nodes[S.graph.camera] ? S.graph.camera : null);
  let flat = true, seen = true;
  for (let i = levels.length - 1; i >= 0; i--) {
    const { g, prefix, id: at } = levels[i];
    const on = parts[i] && !forced && path.slice(0, i).every((p, k) => p === parts[k]) ? parts[i] : i ? ends(g).oid : shownOutput();
    const hit = cameraFor(g, at, g.nodes[on] ? [on] : []);
    seen &&= hit.seen; flat &&= !!hit.flat;
    if (hit.cam && !forced) return { ...numbersOf(g, prefix, hit.cam), seen };
  }
  return { ...(top ? numbersOf(S.graph, '', top) : { cam: null }), flat, seen };
}
// The numbers of a Camera or a Camera Blend at this moment.
function numbersOf(g, prefix, id) {
  const lib = S.page.library, node = g.nodes[id];
  if (node.bypass) return { cam: null };
  const wired = (n) => g.wires.some((w) => w.to[0] === n && w.to[1].startsWith(PORT) && w.to[1] !== PORT + 'fog');
  const now = (n) => { const p = atNow(n, g.nodes[n], prefix, g).params || {}; return Object.fromEntries(Object.entries(lib[g.nodes[n].type].params).map(([k, q]) => [k, p[k] ?? q.v])); };
  if (wired(id)) return { lost: true, cam: null };
  if (node.type !== 'cameramix') return { cam: now(id) };
  const list = Array.from({ length: MIX_SLOTS }, (_, i) => g.wires.find((w) => w.to[0] === id && w.to[1] === 'cam' + (i + 1))?.from[0]).filter((n) => g.nodes[n]?.type === 'cameraview' && !g.nodes[n].bypass);
  return list.some(wired) ? { lost: true, cam: null } : { cam: blendCams(list.map(now), now(id).at) };
}
// What stands in space and has keys follows the hand while the clock runs; the keys stay as they are and take over
// again when you let go. With the clock stopped a drag makes a key, as a slider does.
let hand = null; // { id, values, lent } (lent: the sliders that were taken from their keys)
function inSpace(id) {
  const kind = (editor.def(id)?.gizmo || promotedGizmo(id)?.def.gizmo)?.kind;
  return kind === 'space' || kind === 'light' && !viewOf(id).flat;
}
function byHand(id, k, t, v) {
  if (S.clock.paused && hand?.id !== id || !keys.awake(t) || t.state !== undefined || !['x', 'y', 'z', 'height'].includes(k) || !inSpace(id)) return false;
  if (hand?.id !== id) hand = { id, values: {}, lent: new Map() };
  if (!hand.lent.has(t.key)) { hand.lent.set(t.key, t); keys.lend(t, true); }
  hand.values[k] = v;
  say('set', { params: { [t.key]: v } });
  return true;
}
// The Layouts of the graph as it is now, also those inside a subnet, and the block a node stands in (runtime/src/graph/layout.js).
function layoutsNow() {
  const out = [];
  (function walk(g, prefix) {
    for (const [id, n] of Object.entries(g?.nodes || {})) {
      if (n.type === 'layout' && !n.bypass) { const p = { ...Object.fromEntries(Object.entries(S.page.library.layout.params).map(([k, q]) => [k, q.v])), ...atNow(id, n, prefix, g).params }; out.push({ ...p, id: prefix + id, wired: (g.wires || []).some((w) => w.to[0] === id && w.to[1] === PORT + 'arrange') }); }
      const inner = insideOf(n, S.page.library); if (inner) walk(inner, prefix + id + SEP);
    }
  })(S.graph, '');
  return out;
}
// Which arrangement is in the picture: a wire that says it is only known by the picture itself.
const isTall = (l, view = [box.offsetWidth, box.offsetHeight]) => !!l && (l.wired && l.choose === 'by slider' ? S.lastStats?.layouts?.[l.id] ?? 0 : wantedOf(l, view)) >= 0.5;
const blockNames = () => [...new Set(layoutsNow().flatMap((l) => [readLayout(l.rows).root, tallOf(l.rows, l.tall)?.root].filter(Boolean).flatMap(blocksOf)))];
// What the Texts in a block need (layout.js, "hug"), measured here as the page does it: also for a screen that is not there.
let hugRuler = null;
function hugNow(name, axis, across, view) {
  const found = [], d = S.page?.library?.text; if (!d) return null;
  (function walk(g, prefix) {
    for (const [id, n] of Object.entries(g?.nodes || {})) {
      if (n.type === 'text' && !n.bypass && String(n.params?.in || '').toLowerCase() === name) found.push({ ...Object.fromEntries(Object.entries(d.params).map(([k, q]) => [k, q.v])), ...atNow(id, n, prefix, g).params });
      const inner = insideOf(n, S.page.library); if (inner) walk(inner, prefix + id + SEP);
    }
  })(S.graph, '');
  if (!found.length) return null;
  if (!hugRuler) { hugRuler = el('div', { className: 'gizmo-measure' }); document.body.append(hugRuler); }
  return Math.max(...found.map((p) => hugOf(hugRuler, p, axis, across, view)));
}
// The blocks on three screens beside each other: only lines and names, so it costs nothing. A click takes that format.
const SCREENS = [['16:9', 1920, 1080], ['1:1', 1080, 1080], ['9:16', 1080, 1920]];
function layoutSketches(id) {
  const host = el('div', { className: 'sketches' });
  host.refresh = () => {
    const l = layoutsNow().find((x) => x.id === editor.level.prefix + id), first = l && readLayout(l.rows).root, second = l && tallOf(l.rows, l.tall)?.root;
    host.replaceChildren(...(l ? SCREENS : []).map(([name, w, h]) => {
      const tall = second && isTall(l, [w, h]), high = 84, k = high / Math.max(w, h), safe = (t) => t.replace(/[<>&]/g, '');
      const rects = [...solveLayout(tall ? second : first, [w, h], l.gap, l.pad, hugNow).blocks].map(([n, r]) => { const [x, y, a, b] = r.map((v) => +(v * k).toFixed(1)), short = safe(n).slice(0, Math.max(0, Math.floor(a / 4.4)));
        return `<rect x="${x}" y="${y}" width="${a}" height="${b}" rx="1.5"><title>${safe(n)}</title></rect>` + (b > 9 && short.length > 1 ? `<text x="${x + a / 2}" y="${y + b / 2 + 3}">${short}</text>` : ''); }).join('');
      return el('button', { type: 'button', title: `${name}${second ? (tall ? ', the tall arrangement' : ', the first arrangement') : ''}. Click for this format`, innerHTML: `<svg width="${w * k}" height="${h * k}" viewBox="0 0 ${w * k} ${h * k}">${rects}</svg><small>${name}${tall ? ' · tall' : ''}</small>`,
        onclick: () => document.querySelector(`#sizes [data-size="${w}x${h}"]`)?.click() });
    }));
  };
  host.refresh();
  return host;
}
function areaOf(node) {
  const name = node?.params?.in;
  if (!name || !S.page?.library?.layout) return null;
  const got = blocksFor(layoutsNow().map((l) => ({ ...l, at: +isTall(l) })), [box.offsetWidth, box.offsetHeight], hugNow).all.get(String(name).toLowerCase());
  return got ? { at: got.at, name, grow: got.grow[got.k] } : null;
}
let exportLater = 0;
const gizmos = createGizmos($('gizmos'), {
  frame: () => { const r = box.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, cssWidth: box.offsetWidth, cssHeight: box.offsetHeight }; },
  node: () => {
    const id = editor?.selected, node = S.mode === 'graph' && S.graph && id && editor.graph.nodes[id], def = node && editor.def(id);
    // The default light of a Light Cast has its arrow only while no Light is wired in.
    if (def?.gizmo?.kind === 'sun' && editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === 'light')) return null;
    // With the floor grid a flat picture stands in space as a card, so the handles of a flat node would be in the wrong place.
    if (UI.floor && camShown() && !['camera', 'sun', 'light', 'space'].includes((def?.gizmo || promotedGizmo(id)?.def.gizmo)?.kind)) return null;
    // wired: the inputs that have a wire (a Light whose "pos" is wired is not dragged by hand)
    if (!def || editor.level.locked) return null;
    const wired = new Set(editor.graph.wires.filter((w) => w.to[0] === id && !w.add).map((w) => w.to[1]));
    const found = def.gizmo ? { id, node: atNow(id, node), def } : promotedGizmo(id), n = found && { ...found, wired, area: areaOf(found.node), tall: found.node.type === 'layout' && isTall(layoutsNow().find((l) => l.id === editor.level.prefix + id)) };
    return n && hand?.id === id ? { ...n, node: { ...n.node, params: { ...n.node.params, ...hand.values } } } : n;
  },
  view: viewOf,
  hug: hugNow,
  byHand: (id) => hand?.id === id,
  select: (id) => editor.select(id),
  // Every other Shape 3D, Extrude and lamp of this level that is in the picture, as far as its place is known here.
  spots: () => {
    if (S.mode !== 'graph' || !S.graph || !S.page?.library || !editor || editor.level.locked) return [];
    const g = editor.graph, moved = (id) => g.wires.some((w) => w.to[0] === id && ['pos', ...['x', 'y', 'z', 'height'].map((k) => PORT + k)].includes(w.to[1]));
    return Object.entries(g.nodes).filter(([id, n]) => ['shape3d', 'extrude', 'lightsrc'].includes(n.type) && id !== editor.selected && !n.bypass && n.params?.kind !== 'sun' && !moved(id)).flatMap(([id, n]) => {
      const view = viewOf(id), def = editor.def(id);
      return view.seen && !view.flat && !view.lost ? [{ id, title: n.name || def.title, def, cam: view.cam, node: atNow(id, n) }] : [];
    });
  },
  // The Camera that Alt + drag in the picture moves: always one the picture is seen through, never just the
  // one that is selected. Through a Camera Blend there is no single one: then the drag takes a Camera of the
  // Blend (the selected one, else the first) and looks through it (take), so what you move is what you see.
  camera: () => {
    if (S.mode !== 'graph' || !S.graph || !editor || editor.level.locked) return null;
    const { direct, blended } = seenThrough(), sel = editor.selected;
    const id = direct.includes(sel) || blended.includes(sel) ? sel : direct[0] || blended[0];
    return id ? { id, node: atNow(id, editor.graph.nodes[id]), def: editor.def(id), take: direct.includes(id) ? null : () => editor.setCamera(id) } : null;
  },
  lookThrough: (id) => { if (editor.graph.nodes[id]?.type === 'cameraview' && !seenThrough().direct.includes(id)) editor.setCamera(id); },
  visible: () => S.mode === 'graph' && UI.graph && !UI.play,
  set(id, k, v) {
    const via = promotedGizmo(id);
    if (via) {
      // The handle moves a parameter of the inner node: write the one of the subnet.
      const name = via.map[k];
      if (!name) return;
      const t = aim(id, name);
      if (!t) return;
      const next = typeof v === 'number' ? Math.round(v * 100) / 100 : v;
      if (byHand(id, k, t, next)) return;
      if (keys.write(t, next)) { refreshPanel(id); return; }
      writeParam(t, next); wakeUp(t);
      if (t.key in S.page.values || S.building) say('set', { params: { [t.key]: t.node.params[t.param] } });
      drawExport(); refreshPanel(id);
      return;
    }
    const p = editor.def(id).params[k], t = aim(id, k);
    const next = typeof v === 'number' ? Math.round(v * 100) / 100 : v;
    if (!t || byHand(id, k, t, next)) return;
    if (keys.write(t, next)) { refreshPanel(id); return; }
    writeParam(t, next); if (!editor.isIdle(id)) wakeUp(t);
    if (t.key in S.page.values || S.building || ((p.dom || p.asset) && !editor.isIdle(id))) say('set', { params: { [t.key]: next } });
    // While a handle or the camera is dragged only the picture has to keep up. Writing the
    // project down (drawExport keeps a copy in the browser) waits until the drag pauses or ends.
    clearTimeout(exportLater); exportLater = setTimeout(drawExport, 250);
    refreshPanel(id);
  },
  done(id) {
    if (hand) { for (const t of hand.lent.values()) keys.lend(t, false); hand = null; }
    floatSide.went = false;
    clearTimeout(exportLater); if (keys.finish()) { drawExport(); pushHistory(); } drawNodePanel(); },
});
UI.play = false;
let panelAsked = false;
function refreshPanel(id) {
  if (panelAsked) return;
  panelAsked = true; // the numbers in the panel follow a drag ten times a second: building it on every frame costs the picture its smoothness
  setTimeout(() => { panelAsked = false; if (!panels.some((p) => $(p).contains(document.activeElement))) drawNodePanel(); }, 100);
}
new ResizeObserver(() => gizmos.draw()).observe(box);

// Play: the mouse goes to the work instead of the graph.
function setPlay(on) {
  UI.play = !!on && S.mode === 'graph';
  work.classList.toggle('playing', UI.play);
  $('b-play').classList.toggle('on', UI.play);
  $('playing').hidden = !UI.play;
  if (UI.play) { try { frame.contentWindow.focus(); } catch { /* another address */ } } // keys go to the canvas (Key node)
  gizmos.draw();
}
$('b-play').onclick = () => setPlay(!UI.play);
$('playing').onclick = () => setPlay(false);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && UI.play) setPlay(false);
  else if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey && S.mode === 'graph' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.target.isContentEditable) { setPlay(!UI.play); e.preventDefault(); }
});
frame.addEventListener('load', () => { try { frame.contentWindow.addEventListener('keydown', (e) => { if (e.key === 'Escape' && UI.play) setPlay(false); }); } catch { /* another address */ } });

// The Tab key opens the palette wherever the mouse is, over the picture too (a key cannot be meant
// for something you click in the work). The graph itself answers Tab when the mouse is over it.
// Not while playing: then the keys are for the work.
const mouseAt = { x: innerWidth / 2, y: innerHeight / 3 };
addEventListener('pointermove', (e) => { mouseAt.x = e.clientX; mouseAt.y = e.clientY; }, true);
function tabKey(e) {
  if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey || S.mode !== 'graph' || !editor || UI.play) return;
  const t = e.target;
  if (t?.closest?.('.graph, .addmenu') || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t?.tagName || '') || t?.isContentEditable) return;
  e.preventDefault();
  if (e.shiftKey) shelves.toggle(); else editor.palette(mouseAt.x, mouseAt.y);
}
addEventListener('keydown', tabKey);
frame.addEventListener('load', () => {
  try {
    const win = frame.contentWindow;
    win.addEventListener('keydown', tabKey);
    win.addEventListener('pointermove', (e) => { const r = frame.getBoundingClientRect(), k = r.width / (win.innerWidth || 1); mouseAt.x = r.left + e.clientX * k; mouseAt.y = r.top + e.clientY * k; }, true);
  } catch { /* another address: its keys are its own */ }
});

function graphChanged({ rebuild }) {
  followTempo();
  pushHistory();
  if (rebuild) sendGraph();
  else showErrors(); // the marks follow the nodes
  drawNodePanel(); drawExport(); showViewing();
  drawPath(editor.level.titles);
  layout(); renders.draw(); // another Output may be shown now, with a format of its own
}

// A picture file as text for inside the preset, at most 1600 pixels wide or high.
async function embed(file, accept) {
  // An SVG for the Curves stays the drawing it is: its own text, not a picture of it.
  if (/svg/.test(accept) && (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name))) return 'data:image/svg+xml,' + encodeURIComponent(await file.text());
  // A Lottie file for the Curves as well: small enough to travel in the project.
  if (/lottie/.test(accept)) {
    if (file.size > 8e6) throw new Error('a Lottie file of more than 8 MB is too large to travel in a project: give its address');
    if (/\.json$/i.test(file.name)) { let read; try { read = JSON.parse(await file.text()); } catch { throw new Error('this is not a Lottie file'); } return 'data:application/json,' + encodeURIComponent(JSON.stringify(read)); }
    const data = await new Promise((done, no) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => no(r.error); r.readAsDataURL(file); });
    return 'data:application/zip' + data.slice(data.indexOf(';'));
  }
  if (/video|audio/.test(accept)) return keepFile(file); // too large for a project file: it stays in this browser
  if (/woff/.test(accept)) {
    if (file.size > 4e6) throw new Error('a font of more than 4 MB is too large to travel in a project: give its address, or make a WOFF2 of it');
    const data = await new Promise((done, no) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => no(r.error); r.readAsDataURL(file); });
    return 'data:font/' + (/\.(woff2?|ttf|otf)$/i.exec(file.name)?.[1].toLowerCase() || 'ttf') + data.slice(data.indexOf(';'));
  }
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/webp', 0.9);
}

// The states of a node: the positions it was kept in, above its parameters. A click on a name puts the node there,
// and what you change from then on goes into that state. The slider "state" below glides along them.
function statesOf(id, node, d) {
  const g = { g: editor.graph, library: S.page.library, locked: editor.level.locked };
  const done = (build = true) => { pushHistory(); if (build) sendGraph(); drawExport(); editor.draw(); drawNodePanel(); };
  const there = () => (glides(node) ? keys.stateNow(node, editor.level.prefix + id) : 0);
  // To a state. With keys on "state" that is a key at this time. A Drive or a wire that moves it goes to sleep, so the
  // node stands still while you work on it.
  const go = (i, built = false) => { // built: the kernels are about to be built again anyway
    const t = aim(id, STATE), dr = driveOf(node, STATE), wire = editor.graph.wires.find((w) => w.to[0] === id && w.to[1] === PORT + STATE);
    const asleep = isMuted(node, STATE), hold = !asleep && (byPoint(node) || (dr && !dr.add) || (wire && !wire.add));
    if (!hold && keys.awake(t)) { if (!keys.write(t, i)) return; if (keys.finish()) done(false); return; }
    if (hold) setMute(node, STATE, true);
    goState(g, id, i);
    if (!hold && !built) say('set', { params: { [aim(id, STATE).key]: i } });
    done(hold || built);
  };
  const keep = (e) => {
    const was = node.was || {}, moved = Object.keys(was).some((k) => canState(d).includes(k) && !same(was[k] ?? d.params[k].v, node.params[k]));
    if (node.states && !differing(node).length && !moved) { // it would be the same state twice
      const b = e.target, text = b.textContent; b.textContent = 'First change a slider'; setTimeout(() => { if (b.isConnected) b.textContent = text; }, 1600);
      return;
    }
    const now = {}, from = node.states ? nearest(node, there()) : undefined;
    for (const k of differing(node)) now[k] = keys.value(aim(id, k));
    const i = saveState(g, id, { now, from });
    if (i == null) return;
    if (i > 0) go(i, true);
    done(i > 0);
  };
  const title = 'Keep the node as it stands now as a state. Change some sliders, save again, and the slider "state" glides from one to the other';
  if (!node.states) return { button: el('button', { type: 'button', className: 'addstate', textContent: '+ State', title, onclick: keep }) };
  const chips = node.states.map((s, i) => {
    const b = el('button', { type: 'button', className: 'stchip', textContent: s.name, title: `${i} on the slider "state". Click: go there, changes then go into this state. Double click: another name` });
    b.onclick = () => { if (glides(node) && (there() !== i || stateMoved(node) && !isMuted(node, STATE))) go(i); };
    b.ondblclick = () => {
      const inp = el('input', { type: 'text', className: 'stname', value: s.name, spellcheck: false });
      let over = false;
      const leave = (ok) => { if (over) return; over = true; if (ok) renameState(g, id, i, inp.value); done(false); };
      inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') leave(e.key === 'Enter'); };
      inp.onblur = () => leave(true);
      row.querySelectorAll('.stchip')[i].replaceWith(inp); inp.focus(); inp.select();
    };
    return b;
  });
  // The tools of the state you are on.
  const tool = (text, title, run) => el('button', { type: 'button', className: 'sttool', textContent: text, title, onclick: () => { const i = nearest(node, there()); if (run(i)) done(); } });
  const tools = el('span', { className: 'sttools' },
    ...(glides(node) ? [tool('‹', 'This state one place earlier in the list', (i) => moveState(g, id, i, i - 1)), tool('›', 'This state one place later in the list', (i) => moveState(g, id, i, i + 1))] : []),
    tool('×', 'Take this state away', (i) => removeState(g, id, i)));
  const row = el('div', { className: 'states' }, el('label', { textContent: 'States', title: 'The positions this node was kept in. A state holds only the sliders that differ (the filled dots); all others count for every state' }), ...chips,
    node.states.length < MOST_STATES ? el('button', { type: 'button', className: 'stsave', textContent: '+ Save state', title, onclick: keep }) : '', tools,
    isMuted(node, STATE) && (stateMoved(node) || node.keys?.[STATE]) ? el('button', { type: 'button', className: 'stwake', textContent: 'Let it move again', title: 'What moves "state" is asleep, so the node stands still while you work on it', onclick: () => { setMute(node, STATE, false); done(); } }) : '');
  const show = () => { const at = there(), i = nearest(node, at); chips.forEach((c, j) => { c.classList.toggle('on', j === i); c.classList.toggle('near', j === i && at !== i); }); };
  show(); keys.also(show);
  // The dot in front of a slider: filled when it differs between the states.
  const mark = !glides(node) ? null : (line, k) => {
    const on = differs(node, k);
    line.classList.toggle('instate', on);
    line.querySelector('label').prepend(el('button', { type: 'button', className: 'stdot', tabIndex: -1, title: on ? 'Every state has its own number. Click: the same in all states' : 'The same in all states. Click: a number of its own in every state',
      onclick: (e) => { e.preventDefault(); if (splitState(g, id, k, !on, nearest(node, there()))) done(); } }));
  };
  return { row, mark };
}

// The preset of a large node: a place to start from. Choosing one writes the sliders once, as a hand would; with keys
// on a slider that is a key at this time. The word shows which one the node stands at, until a slider moves.
// val, put, live: how the panel reads and writes a parameter. own: a subnet of your own, which can keep new ones.
let namePreset = null; // the subnet whose new preset is being given a name
function presetRow(id, d, { val, put, live, own }) {
  const list = d.presets || [], CUSTOM = '\u0000', DEFAULT = '';
  const pick = el('select', {}, el('option', { value: CUSTOM, textContent: 'Custom', hidden: true }), el('option', { value: DEFAULT, textContent: 'Default' }),
    ...list.map((s) => el('option', { value: 'p' + s.name, textContent: s.name, title: s.help || '' })));
  const show = () => { const s = presetNow(d, (k) => val(k, d.params[k])); pick.value = s === undefined ? CUSTOM : s ? 'p' + s.name : DEFAULT; pick.title = s?.help || ''; };
  pick.onchange = () => {
    const s = pick.value === DEFAULT ? null : list.find((x) => 'p' + x.name === pick.value);
    let build = false;
    for (const [k, v] of Object.entries(presetValues(d, s))) {
      const p = d.params[k];
      if (same(val(k, p), v)) continue;
      put(k, v);
      if (p.choice && !p.dom) build = true; else live(k, p, v);
    }
    if (build) sendGraph();
    if (keys.finish()) pushHistory(); // else the clock stops first, and keys.js finishes it
    drawExport(); drawNodePanel();
  };
  const label = el('label', { textContent: 'Preset', title: 'A place to start from: it sets the sliders once, and then they are yours. Ctrl+Z takes it back' });
  const row = el('div', { className: 'param choice presets' }, label, pick);
  if (own && namePreset === id) {
    const name = el('input', { type: 'text', className: 'stname', spellcheck: false, placeholder: 'Name of the preset' });
    let over = false;
    const leave = (ok) => {
      if (over) return;
      over = true; namePreset = null;
      const now = Object.fromEntries(presetable(d).map((k) => [k, structuredClone(val(k, d.params[k]))]));
      if (!ok || !editor.savePreset(id, name.value, now)) drawNodePanel();
    };
    name.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') leave(e.key === 'Enter'); };
    name.onblur = () => leave(!!name.value.trim());
    pick.replaceWith(name);
    setTimeout(() => name.focus());
  } else if (own) {
    row.classList.add('own');
    row.append(el('button', { type: 'button', className: 'stsave', textContent: '+ Save', title: 'Keep the sliders as they stand now as a preset of this subnet. Its names are in the Input node inside', onclick: () => { namePreset = id; drawNodePanel(); } }));
  }
  show(); keys.also(show);
  return { row, show };
}

const openShown = new Set(); // parameters whose section and help are open, in the panel of an Input node
// The panels: that of the pinned node, and that of the selected node when it is another one.
let panelDue = false; // a redraw was asked for while a value was held
function drawNodePanel() {
  // Building the panel takes the field out of the page, and the pointer with it: that waits until the value is let go.
  if (held) { panelDue = true; return; }
  // A pinned node that is gone lets go of the pin: a new node can get the same id.
  if (S.pin && S.graph && S.page?.library && !levelAt(S.graph, S.pin.path ? S.pin.path.split(PATH) : [], S.page.library)?.g.nodes[S.pin.id]) S.pin = null;
  const pin = pinHere(), id = editor?.selected;
  keys.fresh(); keys.draw();
  drawPanel(pin, $('pinpanel'), $('pinfloat'));
  drawPanel(id === pin ? null : id, $('nodepanel'), $('nodefloat'));
  lookAlong();
  drawWrong(); drawLower();
  keys.follow(true); drives.paint();
  gizmos.draw();
}
// Another tempo: everything that counts in beats gets its seconds again, without new kernels.
function sayTempo() {
  const flat = flatten(S.graph, S.page.library).nodes, params = {};
  for (const [f, n] of Object.entries(flat)) if (f.endsWith('_in_every') && n.type === 'value' && `${f}_value` in S.page.values) params[`${f}_value`] = n.params.value;
  if (Object.keys(params).length) say('set', { params });
  drives.paint();
}
// The channels of a Conductor: a name, a range and a place in the row for each, behind a fold; their sliders are above.
const openChannels = { on: false };
function channelRows(id, node, locked) {
  const list = channelsOf(node), tools = el('div', { className: 'chtools' },
    ...(locked ? [] : [el('button', { type: 'button', className: 'make', textContent: '+ Channel', disabled: list.length >= MOST_CHANNELS, title: 'One more slider here, with an output of its own', onclick: () => { openChannels.on = true; const name = editor.conductor.add(id); if (name) $('nodepanel').querySelector(`[data-channel="${name}"] input`)?.select(); } }),
      ...(list.length && !glides(node) ? [el('button', { type: 'button', className: 'make', textContent: 'Open as nodes', title: 'Make a Keys, a Modulate or a Value of every channel, with the same wires', onclick: () => editor.conductor.open(id) })] : [])]));
  if (locked || !list.length) return [tools];
  const step = (text, name, n, title) => el('button', { type: 'button', className: 'endmove', textContent: text, title, onclick: () => editor.conductor.move(id, name, n) });
  const rows = list.map((c) => {
    const name = el('input', { type: 'text', value: c.name, spellcheck: false, title: 'The name of this channel, its slider and its output', onchange: () => editor.conductor.set(id, c.name, { name: name.value }) });
    const nums = ['min', 'max'].map((f) => { const n = el('input', { type: 'number', step: 'any', value: c[f], title: f === 'min' ? 'the lowest it can be' : 'the highest it can be', onchange: () => { const x = parseFloat(n.value); if (Number.isFinite(x)) editor.conductor.set(id, c.name, { [f]: x, soft: undefined }); else n.value = c[f]; } }); return n; });
    const row = el('div', { className: 'endrow channel' }, el('span', { className: 'endtools' }, step('↑', c.name, -1, 'Up'), step('↓', c.name, 1, 'Down')), name, ...nums,
      el('button', { type: 'button', className: 'undo', textContent: '×', title: 'Take this channel away, with its wires', onclick: () => editor.conductor.set(id, c.name, null) }));
    row.dataset.channel = c.name;
    return row;
  });
  const fold = el('details', { className: 'chfold', open: openChannels.on }, el('summary', { textContent: 'Names and ranges' }), el('div', { className: 'endrow channel chhead' }, el('span'), el('span', { textContent: 'name' }), el('span', { textContent: 'min' }), el('span', { textContent: 'max' }), el('span')), ...rows);
  fold.ontoggle = () => { openChannels.on = fold.open; placeFloat(); };
  return [fold, tools];
}
function drawPanel(id, host, float) {
  let outInfo = null; // (an Output) writes the line that says what its render will be
  const node = S.mode === 'graph' && S.graph && editor && id && editor.graph.nodes[id], d = node && editor.def(id);
  float.hidden = !d || !UI.graph;
  if (!d) { host.replaceChildren(); return; }
  const level = editor.level, lib = S.page.library, end = node.type === 'subin' || node.type === 'subout';
  if (!level.locked) node.params ||= {};
  // A parameter of a subnet is a parameter of a node inside it (or a knob of
  // its Input): tgt says where its value is kept and what the runtime calls it.
  const tgt = (k) => aim(id, k);
  const val = (k, p) => { const t = tgt(k); return (t && keys.value(t)) ?? node.params?.[k] ?? p.v; };
  let preset = null; // the row with the presets, which follows the sliders
  const put = (k, v) => { write(k, v); preset?.show(); };
  const write = (k, v) => { const t = tgt(k) || { node, param: k }; if (keys.awake(t) && (same(keys.value(t), v) || keys.write(t, v))) return; writeParam(t, v); if (k === STATE) keys.follow(true); };
  // A choice: with keys the new word is a key at this time, else the kernels are built again with it.
  const choose = (k, v, build = true) => {
    const moves = !!keys.awake(tgt(k));
    put(k, v);
    if (!moves) { if (build) sendGraph(); else live(k, d.params[k], v); } else if (!keys.finish()) return; // the clock stops first; keys.js finishes it
    pushHistory(); drawExport();
  };
  // The diamond of a choice, and how it follows the time.
  const withKeys = (row, k, p, show) => {
    if (level.locked || end || !keys.keyable(p)) return row;
    row.classList.add('canmove'); row.follow = show;
    row.append(keys.controls(id, k, p, row));
    return row;
  };
  const chip = (text, cls, on, title, onclick) => el('button', { type: 'button', textContent: text, className: cls + (on ? ' on' : ''), title, onclick });
  // What the node does is behind a small i: on hover it floats over the parameters, a click keeps it open.
  const info = nodeInfo(node.type, d);
  const head = el('div', { className: 'nodehead g-' + d.group.toLowerCase() }, el('i'), el('b', { textContent: d.title }), el('small', { textContent: d.group }), info.button, el('span', { className: 'grow' }));
  if (editor.opens(id)) head.append(chip('Dive in', '', false, 'Show what is inside this node (Enter or I)', () => editor.enter(id)));
  if (node.type === 'subnet' && !level.locked) head.append(chip('Save', '', false, 'Keep this subnet under "My nodes" in the Tab search, in this browser', (e) => { const t = editor.saveMine(id); if (t) { e.target.textContent = 'Saved'; setTimeout(() => { if (e.target.isConnected) e.target.textContent = 'Save'; }, 1500); } }));
  const states = !end && !level.locked && canState(d).length ? statesOf(id, node, d) : null;
  if (states?.button) head.append(states.button);
  if (!d.sink && !end && !level.locked) head.append(keys.headControl(id));
  if (!d.sink && !end) head.append(chip('Bypass', 'byp', !!node.bypass, 'Pass the first input on unchanged (Q)', () => editor.toggleBypass([id])));
  head.append(chip('Display', 'show', editor.shown === id, 'Show this node on the canvas (R)', () => editor.setView(id)),
    UI.float && id !== pinHere() ? chip('At node', '', false, 'Hang the parameters next to the node again', () => { UI.float = null; keepUI(); drawNodePanel(); }) : '');
  const pinned = id === pinHere();
  head.append(el('button', { type: 'button', className: 'pinbtn' + (pinned ? ' on' : ''), innerHTML: '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 7 4 4H6l4-4zM12 14v7"/></svg>', onclick: () => togglePin(id),
    title: pinned ? 'Pinned: these parameters stay here. Click to let go (Shift+P)' : 'Pin: keep these parameters here while you look for or add another node, to wire it into a slider (Shift+P)' }));
  head.title = pinned ? 'Drag to put the parameters somewhere else, click to go to the node' : 'Drag to put the parameters somewhere else';
  const block = el('section', { className: 'block' }, head, el('div', { className: 'nodewrong', hidden: true }), info.text, el('div', { className: 'nodelower', hidden: true }));
  if (editor.isIdle(id)) block.append(el('p', { className: 'nodehelp', innerHTML: '<span class="warn">Not on the way to the displayed node, so it does nothing.</span>' }));
  // Where the look of a surface is set: on the node that makes it, and the light on the Shade. Each panel says so.
  const go = (to) => el('button', { type: 'button', className: 'make', textContent: 'Go to ' + nodeName(editor.level.prefix + to), onclick: () => editor.focus(to) });
  if (node.type === 'shade' || node.type === 'surface' || node.type === 'fluidsurface') {
    const at = editor.graph, own = node.type === 'shade' ? [...new Set(at.wires.filter((w) => w.to[0] === id && /^surface\d?$/.test(w.to[1]) && ['fluidsurface', 'surface'].includes(at.nodes[w.from[0]]?.type)).map((w) => w.from[0]))] : [];
    for (const from of own) block.append(el('p', { className: 'nodehelp looks' }, `The look of ${nodeName(editor.level.prefix + from)} is set on that node: ${at.nodes[from].type === 'surface' ? 'gloss, rough' : 'gloss'}, fresnel, clear, refraction, reach and haze here do not change it. `, go(from)));
    const by = node.type !== 'shade' && at.wires.find((w) => w.from[0] === id && w.from[1] === 'surface' && at.nodes[w.to[0]]?.type === 'shade')?.to[0];
    if (by) block.append(el('p', { className: 'nodehelp looks' }, 'Its look is set here. The lamps and what is behind it are those of the Shade. ', go(by)));
  }
  // A Camera that the picture is not seen through: its numbers move, the picture does not. Say so, with the way out.
  if (node.type === 'cameraview' && !level.locked) {
    const { direct, blended } = seenThrough();
    if (!direct.includes(id)) block.append(el('p', { className: 'nodehelp' },
      el('span', { className: 'warn', textContent: blended.includes(id) ? 'The picture goes through a Camera Blend: this camera counts only while the Blend is near it. ' : 'You are not looking through this camera. ' }),
      el('button', { type: 'button', className: 'make', textContent: 'Look through it', onclick: () => editor.setCamera(id, true) })));
  }
  if (node.type === 'keys' && editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === 'time')) block.append(el('p', { className: 'nodehelp',
    textContent: 'These keys count on what is wired into "time": 0:00 in the timeline is where that is 0, a click for instance. The slider shows the keys where the timeline stands.' }));
  // A parameter of an element on the page (a Text node) is live as well, but
  // only once the node takes part; until then it travels with the next build.
  const blockNow = () => (node.type === 'layout' ? blockList(node.params?.rows ?? d.params.rows.v, node.params?.tall ?? '').join().toLowerCase() : '');
  let blocksWere = blockNow();
  const columnsNow = () => (node.type === 'table' ? readTable(node.params?.rows ?? d.params.rows.v).columns.map((c) => c.kind + c.name).join() : '');
  let columnsWere = columnsNow();
  const live = (k, p, v) => { const key = tgt(k)?.key || `${id}_${k}`;
    if (node.type === 'layout') { // the blocks on the canvas go along
      gizmos.draw(); sketches?.refresh();
      // Another block has numbers of its own in the kernels: they are built again, with it.
      const names = blockNow(); if (['rows', 'tall'].includes(k) && names !== blocksWere) { blocksWere = names; sendGraph(); return; }
    }
    // Other columns in a Table: the nodes behind it know them by their names, so they are built again.
    if (p.table) { const names = columnsNow(); if (names !== columnsWere) { columnsWere = names; sendGraph(); return; } }
    // The words, colours and sizes of a recipe say what is inside it.
    else if (d.inside === 'made' && !(key in S.page.values) && !editor.isIdle(id)) { sendGraph(); return; }
    // A number that was not in the kernels until now (p.wakes): they are built again, with it.
    if (p.wakes && (!(key in S.page.values) || S.page.asleep?.includes(key)) && !editor.isIdle(id)) {
      const t = tgt(k), of = t?.key?.slice(0, -t.param.length);
      for (const q of (of && S.page.library[t.node.type]?.together) || []) awake.add(of + q);
      sendGraph(); return;
    }
    if (node.type === 'conductor' && k === 'tempo') { sayTempo(); return; }
    // The seconds of a round follow from how often it fits, or from how many beats it takes.
    const round = node.type === 'modulate' && ['times', 'beats'].includes(k) ? { [tgt('every').key]: everyOf(node.params, seconds(), tempoAt(S.graph, level.path)) } : null;
    if (key in S.page.values || S.building || round || ((p.dom || p.asset) && !editor.isIdle(id))) say('set', { params: { [key]: v, ...round } }); };
  // A subnet of your own has a name.
  if (node.type === 'subnet') {
    const name = el('input', { type: 'text', value: node.title || '', spellcheck: false, placeholder: 'Subnet' });
    name.onchange = () => { node.title = name.value.trim() || 'Subnet'; pushHistory(); drawExport(); editor.draw(); drawNodePanel(); };
    block.append(el('div', { className: 'param line' }, el('label', { textContent: 'name', title: 'What this subnet is called' }), name));
    if (!Object.keys(d.params).length) block.append(el('p', { className: 'nodehelp', textContent: 'No parameters yet. Dive in and use the small arrow beside a parameter to show it here.' }));
  }
  // A Comp node: the comp it shows, and the values of what that comp puts outside.
  if (node.type === 'comp') {
    const others = project().comps.filter((c) => c.id !== S.comp), shown = compFor(others, node.params?.comp ?? '');
    const pick = el('select', {}, el('option', { value: '', textContent: others.length ? 'choose a comp' : 'no other comp yet' }), ...others.map((c) => el('option', { value: c.name, textContent: c.name })));
    pick.value = shown ? shown.name : '';
    pick.onchange = () => { node.params = { ...node.params, comp: pick.value }; pushHistory(); sendGraph(); drawExport(); editor.draw(); drawNodePanel(); };
    block.append(el('div', { className: 'param choice' }, el('label', { textContent: 'comp', title: d.params.comp.help, style: 'cursor:help' }), pick));
    if (!others.length) block.append(el('p', { className: 'nodehelp', textContent: 'This project has one comp. Make another with the menu of comps in the bar at the top (New comp), then choose it here.' }));
    if (shown) {
      block.append(el('div', { className: 'buttons' }, el('button', { type: 'button', textContent: `Open ${shown.name}`, title: 'Go to the comp this node shows', onclick: () => openComp(shown.id) })));
      if (!knobsOf(shown).length && !refsOf(shown).length) block.append(el('p', { className: 'nodehelp', textContent: `${shown.name} puts nothing outside yet. Open it and use the small arrow beside a parameter (a number, a colour, a text, a choice): every Comp node then has its own value for it.` }));
    }
  }
  // The two ends of a subnet: their ports are the ports of the subnet.
  if (end) {
    const row = (it, knob) => {
      const name = el('input', { type: 'text', value: it.name, spellcheck: false, title: 'The name of this ' + (knob ? 'parameter' : 'port') });
      name.onchange = () => editor.endPort(id, it.name, { name: name.value });
      const bits = [name];
      if (knob) for (const f of ['min', 'max', 'v']) {
        const n = el('input', { type: 'number', step: 'any', value: it[f] ?? '', title: f === 'v' ? 'default' : f, placeholder: f === 'v' ? 'default' : f });
        n.onchange = () => { const x = parseFloat(n.value); editor.endPort(id, it.name, { [f]: Number.isFinite(x) ? x : undefined }); };
        bits.push(n);
      }
      bits.push(el('button', { type: 'button', className: 'undo', textContent: '×', title: 'Take it away, with its wires', onclick: () => editor.endPort(id, it.name, null) }));
      return el('div', { className: 'endrow' + (knob ? ' knob' : '') }, ...bits);
    };
    const ports = node.ports || [], knobs = node.knobs || [];
    if (ports.length) block.append(el('h3', { className: 'endhead', textContent: node.type === 'subin' ? 'Inputs of the subnet' : 'Outputs of the subnet' }), ...ports.map((p) => row(p, false)));
    // The panel of the subnet: what it shows, from top to bottom, with its sections.
    const shown = node.type === 'subin' && !level.locked ? editor.panel.list() : [], tabs = [...new Set(shown.map((p) => p.tab).filter(Boolean))];
    if (shown.length) {
      block.append(el('h3', { className: 'endhead', textContent: 'Parameters of the subnet · name, min, max, default' }));
      const words = el('datalist', { id: 'endtabs' }, ...[...new Set([...tabs, 'Advanced'])].map((t) => el('option', { value: t })));
      let tab = '';
      for (const p of shown) {
        if (p.tab !== tab) { tab = p.tab; block.append(el('h4', { className: 'endtab', textContent: tab })); }
        const r = p.knob ? row(knobs.find((k) => k.name === p.name), true) : el('div', { className: 'endrow ref' },
          el('input', { type: 'text', value: p.name, spellcheck: false, title: 'The name of this parameter', onchange: (e) => editor.panel.set(p.name, { name: e.target.value }) }),
          el('span', { textContent: 'of a node inside' }),
          el('button', { type: 'button', className: 'undo', textContent: '×', title: 'Take it off the subnet', onclick: () => editor.panel.drop(p.name) }));
        const key = id + '/' + p.name, open = openShown.has(key), step = (text, n, title) => el('button', { type: 'button', className: 'endmove', textContent: text, title, onclick: () => editor.panel.move(p.name, n) });
        r.prepend(el('span', { className: 'endtools' }, step('↑', -1, 'Up. The first of a section takes its section along'), step('↓', 1, 'Down. The last of a section takes its section along'),
          el('button', { type: 'button', className: 'endmove' + (open ? ' on' : ''), textContent: '…', title: 'Its section and its help', onclick: () => { if (open) openShown.delete(key); else openShown.add(key); drawNodePanel(); } })));
        r.dataset.shown = p.name;
        block.append(r);
        if (!open) continue;
        const sect = el('input', { type: 'text', value: p.tab, spellcheck: false, placeholder: 'none: a main parameter, on top', onchange: (e) => editor.panel.set(p.name, { tab: e.target.value.trim() }) });
        sect.setAttribute('list', 'endtabs');
        block.append(el('div', { className: 'endmore' }, el('label', { textContent: 'section' }), sect,
          el('label', { textContent: 'help' }), el('input', { type: 'text', value: p.help, placeholder: 'what it does, in a few words', onchange: (e) => editor.panel.set(p.name, { help: e.target.value.trim() }) })));
      }
      block.append(words);
    } else if (knobs.length) block.append(el('h3', { className: 'endhead', textContent: 'Parameters of the subnet · name, min, max, default' }), ...knobs.map((k) => row(k, true)));
    if (node.type === 'subin' && node.presets?.length) block.append(el('h3', { className: 'endhead', textContent: 'Presets of the subnet' }), ...node.presets.map((s) => el('div', { className: 'endrow' },
      el('input', { type: 'text', value: s.name, spellcheck: false, title: 'The name of this preset', onchange: (e) => { editor.panel.preset(s.name, e.target.value); drawNodePanel(); } }),
      el('button', { type: 'button', className: 'undo', textContent: '×', title: 'Take this preset away', onclick: () => editor.panel.preset(s.name, null) }))));
  }
  // One section per mechanism when the node names them (tab), so a node with
  // many parameters stays readable; with many rows there is a filter as well.
  // (a parameter with "when" only exists while a choice of the node has one of its values)
  const onPoints = editor.onPoints(id), onVolume = editor.onVolume(id);
  const shownParams = Object.entries(d.params).filter(([k, p]) => !p.hidden &&
    // "points": only while Points go into this Adjust node (which number of every point it works on)
    (!p.points || onPoints) &&
    // "volume", "picture": only while a volume goes into this node, or only while none does (a Cache)
    (!p.volume || onVolume) && (!p.picture || !onVolume) &&
    // "placed": only while it stands in a block of a Layout
    (!p.placed || val('in', d.params.in)) &&
    (!p.when || Object.entries(p.when).every(([k, vals]) => vals.includes(String(val(k, d.params[k]))))) &&
    // "free": only while nothing is wired into that input (the default light of a Light Cast)
    (!p.free || !editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === p.free)) &&
    // "needs": only while something is wired into that input, or into one of them (what a scene of a Scenes does when it comes back)
    (!p.needs || editor.graph.wires.some((w) => w.to[0] === id && [].concat(p.needs).includes(w.to[1])) || [].concat(p.needs).some((k) => typeof d.params[k]?.v === 'string' && String(node.params?.[k] ?? '').trim())) &&
    // "show" only tidies the panel (a parameter that is a port, or has a wire, stays)
    (!p.show || node.ports?.includes(k) || Object.entries(p.show).every(([c, vals]) => vals.includes(String(val(c, d.params[c]))))))
    .sort(([, a], [, b]) => !!a.tab - !!b.tab); // the main parameters on top, whatever the order in the node
  const sections = new Map();
  const section = (name) => {
    if (!sections.has(name)) {
      const key = node.type + '/' + name;
      const sect = el('details', { className: 'sect', open: openGroups.get(key) ?? d.tabs?.[name] ?? (name !== 'Advanced' && name !== 'Numbers') }, el('summary', { textContent: name }));
      sect.ontoggle = () => { openGroups.set(key, sect.open); placeFloat(); };
      sections.set(name, sect); block.append(sect);
    }
    return sections.get(name);
  };
  let chooser = null;
  if (shownParams.length > 9) {
    const find = el('input', { type: 'text', className: 'pfilter', placeholder: 'Filter parameters', spellcheck: false });
    find.oninput = () => {
      const q = find.value.trim().toLowerCase();
      for (const row of block.querySelectorAll('[data-k]')) row.hidden = !!q && !row.dataset.k.includes(q);
      for (const sect of sections.values()) { sect.hidden = !!q && ![...sect.querySelectorAll('[data-k]')].some((r) => !r.hidden); if (q) sect.open = true; }
      placeFloat();
    };
    chooser = el('select', { className: 'pgroup', title: 'Go to a section', hidden: true });
    block.append(el('div', { className: 'pfind' }, find, chooser));
  }
  if (states?.row) block.append(states.row);
  const own = node.type === 'subnet' && presetable(d).length > 0;
  if (!end && !level.locked && (d.presets?.length || own)) { preset = presetRow(id, d, { val, put: write, live, own }); block.append(preset.row); }
  // How a Modulate moves, with more room than the Drive of a slider has.
  if (node.type === 'modulate') block.append(drives.view(el('canvas', { className: 'nwave', title: 'How it moves over the timeline; of what nobody can know ahead, what it did until now' }), id, node, level.prefix + id), drives.meter(el('canvas', { className: 'dmeter' }), () => node.params || {}, level.prefix + id, () => !!node.keys || !!node.drives || editor.graph.wires.some((w) => w.to[0] === id && w.to[1].startsWith(PORT))));
  // A node with an editor of its own (the bar of a Colour ramp) above its parameters.
  if (node.type === 'conductor' && !channelsOf(node).length) block.append(el('p', { className: 'nodehelp', textContent: 'No channels yet. Add one, or choose Send to Conductor at a slider.' }));
  const ramp = d.panel === 'ramp' ? createRamp({
    id, node, def: d,
    // quiet: the kernels are about to be built again, and a new stop is not known to the running one
    now: () => atNow(id, node),
    put: (patch, quiet) => { for (const [k, v] of Object.entries(patch)) { put(k, v); if (!quiet) live(k, d.params[k], v); } drawExport(); },
    rebuild: () => { pushHistory(); sendGraph(); drawExport(); drawNodePanel(); },
    done: () => { if (keys.finish()) pushHistory(); drawNodePanel(); },
    resized: placeFloat, hold: holdValue,
  }) : null;
  if (ramp) { block.append(ramp); if (node.keys) keys.also(() => ramp.refresh()); }
  // The files of the model a node works with: whether they are here, and a button to fetch them.
  const model = d.panel === 'model' ? createModel({ kind: d.model, which: () => (d.params.weights ? val('weights', d.params.weights) : 'full'), status: () => S.lastStats?.models?.find((m) => editor.flatOf(id).includes(m.node)), resized: placeFloat }) : null;
  if (model) block.append(model.box);
  // What belongs together goes on one row: x, y (z) and width, height (depth), when they follow each other.
  const isNum = (p) => !p.file && !p.text && !p.choice && !p.code && !isColour(p.v);
  const SETS = [['x', 'y', 'z'], ['width', 'height', 'depth']], groupOf = new Map();
  shownParams.forEach(([k, p], i) => {
    const set = SETS.findIndex((g) => g.includes(k));
    if (set < 0 || !isNum(p) || groupOf.has(k)) return;
    const run = [k];
    for (let j = i + 1; j < shownParams.length; j++) { const [k2, p2] = shownParams[j]; if (!SETS[set].includes(k2) || !isNum(p2) || (p2.tab || '') !== (p.tab || '')) break; run.push(k2); }
    if (run.length > 1) run.forEach((x) => groupOf.set(x, run[0]));
  });
  // A node that says the order of its sections (tabs): what has none first, then section by section.
  if (d.tabs) { const at = ([, p]) => (p.tab ? Object.keys(d.tabs).indexOf(p.tab) : -1); shownParams.sort((x, y) => at(x) - at(y)); }
  const sketches = node.type === 'layout' ? layoutSketches(id) : null;
  if (sketches) block.append(sketches);
  let lastGroup = null, line = null; // line: the row of parameters that stand on one line (p.row)
  for (const [k, p] of shownParams) {
    let into = p.tab ? section(p.tab) : block;
    if (p.row) {
      // Above the first line, what its columns are; it answers to the filter like the parameters do.
      if (!line) {
        const head = el('div', { className: 'stophead' }, ...['', '', 'at', shownParams.some(([x]) => x === 'alpha0') ? 'alpha' : '', 'to next'].map((t) => el('span', { textContent: t })));
        head.dataset.k = 'colour at alpha ease'; into.append(head);
      }
      if (line?.name !== p.row) { line = { name: p.row, box: el('div', { className: 'stoprow' }, el('span', { textContent: p.row })) }; into.append(line.box); }
      into = line.box;
    } else line = null;
    const had = into.children.length;
    let made1 = null; // a number row put in a group: the one row it made
    if (p.file) {
      // A file from this computer travels inside the graph (made smaller when
      // it is large), so the preset stays one file. An address works too.
      const now = () => val(k, p);
      const show = (v) => (isLocal(v) ? `${localName(v)} (kept in this browser)` : v.startsWith('data:') ? `(a file, ${Math.round(v.length * 0.75 / 1024)} kB, inside the preset)` : v);
      const box = el('input', { type: 'text', value: show(now()), spellcheck: false, placeholder: /video/.test(p.file) ? 'address of a film' : /audio/.test(p.file) ? 'address of a sound file' : /lottie/.test(p.file) ? 'address of a Lottie file' : /svg/.test(p.file) ? 'address of an SVG file' : /woff/.test(p.file) ? 'address of a font' : 'address of a picture' });
      const putFile = (v) => { put(k, v); box.value = show(v); live(k, p, v); pushHistory(); drawExport(); gizmos.draw(); };
      box.onchange = () => { if (box.value !== show(now())) putFile(box.value.trim()); };
      const pick = el('button', { type: 'button', textContent: 'Choose a file…', onclick: () => {
        const input = el('input', { type: 'file', accept: p.file });
        input.onchange = async () => {
          if (!input.files[0]) return;
          try { putFile(await embed(input.files[0], p.file)); } catch (e) { box.value = `this file could not be used: ${e.message || e}`; }
        };
        input.click();
      } });
      into.append(el('div', { className: 'param line' }, el('label', { textContent: k, title: p.help || k }), box), el('div', { className: 'buttons filepick' }, pick));
    } else if (p.blocks) {
      // The block of a Layout it stands in. One that is not there (any more) stays in the list, so nothing is lost.
      const now = val(k, p), names = node.type === 'layout' ? blockList(node.params?.rows ?? d.params.rows.v, node.params?.tall ?? '') : blockNames(), known = names.find((x) => x.toLowerCase() === String(now).toLowerCase());
      const pick = el('select', {}, el('option', { value: '', textContent: typeof p.blocks === 'string' ? p.blocks : names.length || now ? 'canvas' : 'canvas (add a Layout for blocks)' }), ...names.map((x) => el('option', { value: x, textContent: x })), ...(now && !known ? [el('option', { value: now, textContent: `${now} (not there)` })] : []));
      pick.value = known || now;
      pick.onchange = () => { put(k, pick.value); pushHistory(); sendGraph(); drawExport(); editor.draw(); drawNodePanel(); };
      into.append(el('div', { className: 'param choice' }, el('label', { textContent: k, title: `${k}: ${p.help}`, style: 'cursor:help' }), pick));
    } else if (p.text) {
      const box = el(p.lines ? 'textarea' : 'input', { value: val(k, p), spellcheck: false });
      if (!p.lines) box.type = 'text';
      else if (p.table) box.rows = 7;
      if (node.type === 'layout') { // how far in a line stands counts here: Enter goes on as far in, Tab goes further in
        box.style.height = Math.min(14, box.value.split('\n').length + 1) * 1.45 + 'em';
        box.onkeydown = (e) => {
          const more = e.key === 'Enter' ? '\n' + /^ */.exec(box.value.slice(0, box.selectionStart).split('\n').pop())[0] : e.key === 'Tab' && !e.shiftKey ? '  ' : null;
          if (more === null || e.ctrlKey || e.metaKey) return;
          e.preventDefault(); box.setRangeText(more, box.selectionStart, box.selectionEnd, 'end'); box.oninput();
        };
      }
      box.oninput = () => { put(k, box.value); live(k, p, box.value); drawExport(); };
      box.onchange = () => { pushHistory(); if (p.out) { showViewing(); renders.draw(); } };
      into.append(p.lines ? el('div', { className: 'textbox' }, box)
        : el('div', { className: 'param line' }, el('label', { textContent: k, title: p.help ? `${k}: ${p.help}` : k }), box));
    } else if (p.choice && p.dom) {
      const pick = el('select', {}, ...p.choice.map((c) => el('option', { value: c, textContent: c })));
      pick.value = val(k, p);
      pick.onchange = () => { choose(k, pick.value, false); if (Object.values(d.params).some((q) => q.show?.[k])) drawNodePanel(); };
      into.append(withKeys(el('div', { className: 'param choice' }, el('label', { textContent: p.label || k, title: p.help ? `${p.label || k}: ${p.help}` : (p.label || k), style: p.help ? 'cursor:help' : '' }), pick), k, p, (v) => { pick.value = v; }));
    } else if (p.choice && p.out) {
      // A choice of the render: nothing is built again, but the format of the canvas may follow.
      const pick = el('select', {}, ...p.choice.map((c) => el('option', { value: c, textContent: c })));
      pick.value = val(k, p);
      pick.onchange = () => { put(k, pick.value); pushHistory(); drawExport(); layout(); showViewing(); renders.draw(); drawNodePanel(); };
      into.append(el('div', { className: 'param choice' }, el('label', { textContent: p.label || k, title: p.help ? `${p.label || k}: ${p.help}` : (p.label || k), style: p.help ? 'cursor:help' : '' }), pick));
    } else if (p.choice && p.choice.length === 2 && ['off/on', 'no/yes'].includes(p.choice.join('/'))) {
      // on or off: a checkbox
      const box = el('input', { type: 'checkbox', checked: val(k, p) === p.choice[1] });
      box.onchange = () => choose(k, p.choice[+box.checked]);
      const lab = el('label', { textContent: p.label || k, title: p.help ? `${p.label || k}: ${p.help}` : (p.label || k), style: p.help ? 'cursor:help' : '' });
      lab.htmlFor = box.id = `p-${id}-${k}`;
      into.append(withKeys(el('div', { className: 'param check' }, lab, box), k, p, (v) => { box.checked = v === p.choice[1]; }));
    } else if (p.choice && p.count) {
      // A count: a slider over whole numbers. It is built into the kernels, so they are built again.
      const own = k === 'stops' && ramp, all = p.choice.map(Number);
      const row = valueRow({
        name: k, help: p.help, value: +val(k, p), base: +startOf(d, k), limit: [all[0], all[all.length - 1]], range: node.ranges?.[k] || p.count,
        grown: (lo, hi) => { if (!level.locked) { (node.ranges ||= {})[k] = [lo, hi]; } },
        reset: () => { if (node.ranges) { delete node.ranges[k]; if (!Object.keys(node.ranges).length) delete node.ranges; } },
        put: (v) => { if (own) ramp.setCount(v); else put(k, String(v)); sendGraph(); drawExport(); },
        done: () => {
          pushHistory();
          if (!own) return;
          const here = row.contains(document.activeElement);
          drawNodePanel(); // a line for every stop
          if (here) host.querySelector('[data-k="stops"] .field')?.focus({ preventScroll: true });
        },
      });
      into.append(row);
    } else if (p.choice) {
      // per: what there is to choose from depends on another choice (the shapes of a Modulate on its source)
      const list = p.per?.lists[val(p.per.param, d.params[p.per.param])] || p.choice;
      const pick = el('select', {}, ...list.map((c) => el('option', { value: c, textContent: c })));
      pick.value = val(k, p);
      pick.onchange = () => {
        if (keys.awake(tgt(k))) { choose(k, pick.value); return; }
        put(k, pick.value);
        for (const [q, o] of Object.entries(d.params)) if (o.per?.param === k && !o.per.lists[pick.value].includes(val(q, o))) put(q, o.per.lists[pick.value][0]);
        pushHistory(); sendGraph(); drawExport();
      };
      into.append(withKeys(el('div', { className: 'param choice' }, el('label', { textContent: p.label || k, title: p.help ? `${p.label || k}: ${p.help}` : (p.label || k), style: p.help ? 'cursor:help' : '' }), pick), k, p, (v) => { pick.value = v; }));
    } else if (p.code && p.line) {
      // One line of kernel text (an expression): applied when you leave it, with what is wrong said under it
      const box = el('input', { type: 'text', value: val(k, p), spellcheck: false, placeholder: k === 'expr' ? 'a + b * c' : 'a name' });
      const err = el('p', { className: 'nodehelp bad' });
      const check = () => { if (k !== 'expr') { err.hidden = true; return; } try { parseExpression(box.value); err.textContent = ''; } catch (e) { err.textContent = e.message; } err.hidden = !err.textContent; };
      const apply = () => { check(); if (val(k, p) === box.value) return; put(k, box.value); pushHistory(); sendGraph(); drawExport(); };
      box.oninput = check; box.onchange = apply;
      box.onkeydown = (e) => { if (e.key === 'Enter') { apply(); box.blur(); } };
      check();
      into.append(el('div', { className: 'param line' }, el('label', { textContent: k, title: p.help ? `${k}: ${p.help}` : k }), box), err);
    } else if (p.code) {
      const text = el('textarea', { value: val(k, p), spellcheck: false });
      const apply = () => { if (val(k, p) === text.value) return; put(k, text.value); pushHistory(); sendGraph(); drawExport(); };
      text.onkeydown = (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { apply(); e.preventDefault(); }
        if (e.key === 'Tab') { e.preventDefault(); text.setRangeText('  ', text.selectionStart, text.selectionEnd, 'end'); }
      };
      into.append(el('div', { className: 'codebox' }, text,
        el('div', { className: 'buttons' }, el('button', { type: 'button', textContent: 'Apply', title: 'Ctrl+Enter', onclick: apply }))));
    } else {
      const base = startOf(d, k);
      let value = val(k, p);
      if (isColour(base) && typeof value === 'string') value = fromHex(value);
      const numRow = valueRow({
        // the range of the field: the one this node grew to, else the soft range of the parameter, else all of it
        name: p.label || k, help: p.help, value, base, range: isColour(base) ? null : node.ranges?.[k] || p.soft || [p.min, p.max], step: p.step,
        grown: (lo, hi) => { if (!level.locked) { (node.ranges ||= {})[k] = [tidy(lo), tidy(hi)]; drawExport(); } },
        reset: () => { if (node.ranges?.[k]) { delete node.ranges[k]; if (!Object.keys(node.ranges).length) delete node.ranges; drawExport(); drawNodePanel(); } },
        angle: !isColour(base) && /^(turn|tilt|roll|direction|angle|pan|yaw|pitch)$/.test(k) && p.max - p.min >= 90 ? [p.min, p.max] : null,
        put: (v) => {
          put(k, isColour(v) ? v.map((x) => +x.toFixed(4)) : tidy(v));
          live(k, p, v); // without a rebuild
          drives.paint();
          if (p.row) ramp?.refresh();
          drawExport();
          if (p.out) { outInfo?.(); layout(); renders.draw(); }
        },
        done: () => { if (keys.finish()) pushHistory(); },
        anim: !level.locked && !end && keys.keyable(p) ? (row) => keys.controls(id, k, p, row) : null,
        port: !isColour(base) && portable(p) ? {
          on: !!node.ports?.includes(k), wired: editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k),
          toggle: () => editor.togglePort(id, k),
          wire: editor.graph.wires.find((w) => w.to[0] === id && w.to[1] === PORT + k),
          rangeDone: () => { pushHistory(); sendGraph(); drawExport(); }, redraw: () => drawNodePanel(),
          // Another delay needs no new kernels, the first one and the last one do (runtime/src/graph/delay.js).
          late: (was, finished) => {
            const w = editor.graph.wires.find((q) => q.to[0] === id && q.to[1] === PORT + k);
            setLate([[w, w.delay || 0]], finished); if (finished) keys.draw(); else motion.paint();
          },
        } : null,
      });
      const gid = groupOf.get(k);
      if (gid) {
        if (!(lastGroup && lastGroup.gid === gid && lastGroup.into === into)) { lastGroup = { gid, into, box: el('div', { className: 'pgroup' }) }; into.append(lastGroup.box); }
        lastGroup.box.append(numRow); lastGroup.long = Math.max(lastGroup.long || 0, (p.label || k).length); lastGroup.box.style.setProperty('--least', `${80 + 6 * lastGroup.long}px`);
      } else into.append(numRow);
      made1 = numRow;
      if (!level.locked && !end && keys.keyable(p) && portable(p)) {
        const t = tgt(k), dr = t && !editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k && !w.add) && drives.of(t);
        if ((dr && !dr.add && !t.node.mute?.[t.param]) || (p.states && byPoint(node))) numRow.still();
        if (dr && drives.isOpen(t)) (gid ? into : numRow.parentElement).append(drives.panel(id, k, p, t));
      }
      // A port that nothing is wired into yet: a wire from a channel is one click away.
      if (!gid && node.ports?.includes(k) && editor.conductor.can(id, k) && !drives.of(tgt(k)) && !editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k)) numRow.append(el('div', { className: 'chsend' }, el('button', { type: 'button', className: 'make', textContent: 'Send to Conductor', title: 'Make this slider a channel of the Conductor, with a wire back', onclick: () => drives.send(id, k) })));
      if (portable(p)) { numRow.dataset.param = k; numRow.dataset.node = id; }
      if (p.states && keys.keyable(p) && editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k && !w.add)) keys.watch(id, k, p, numRow);
      if (states?.mark && stateable(p, k)) states.mark(numRow, k);
    }
    const made = made1 ? [made1] : [...into.children].slice(had);
    for (const row of made) { row.dataset.k = (p.label && p.label !== k ? `${k} ${p.label}` : k).toLowerCase(); if (p.row) row.classList.add('at-' + k.replace(/(\d+|High)$/, '').replace(/^(low|high)$/, 'colour')); }
    // Inside a subnet: the small arrow shows this parameter on the subnet itself.
    if (level.owner && !level.locked && !end && made[0] && !p.file) {
      const out = editor.promoted(id, k);
      made[0].classList.add('canout'); made[0].classList.toggle('isout', out);
      made[0].append(el('button', { type: 'button', className: 'toout', textContent: '↗', onclick: () => editor.promote(id, k),
        title: out ? `Shown on ${level.titles[level.titles.length - 1]}. Click to take it back in.` : `Show this parameter on ${level.titles[level.titles.length - 1]}` + (portable(p) ? ' (a wire from its Input then drives it)' : '') }));
    }
    // At the top of a comp, in a project with more comps: the arrow puts a parameter outside the comp, where every Comp node that shows it has its own value
    // (a number as a knob of its Input node, a colour, a text or a choice by its name).
    else if (!level.owner && !level.locked && !end && made[0] && (portable(p) || !(p.file || p.out || p.hidden || p.code || p.wire === false)) && node.type !== 'comp' && project().comps.length > 1) {
      const out = editor.promoted(id, k), name = compOf(project(), S.comp)?.name || 'this comp';
      made[0].classList.add('canout'); made[0].classList.toggle('isout', out);
      made[0].append(el('button', { type: 'button', className: 'toout', textContent: '↗', onclick: () => editor.promote(id, k),
        title: out ? `A parameter of ${name}: every Comp node that shows it sets its own value. Click to take it back in.` : `Make this a parameter of ${name}: every Comp node that shows it then sets its own value` }));
    }
  }
  // An Output is also a render: what it will make, and the button that makes it.
  if (d.sink && !level.path.length && S.graph.nodes[id] === node) {
    const info = el('p', { className: 'nodehelp renderinfo' });
    outInfo = () => { info.textContent = describe(settingsFor(id), frameAt()); };
    outInfo();
    section('Render').append(info, el('div', { className: 'buttons' },
      el('button', { type: 'button', className: 'primary', textContent: 'Render', title: 'Render this Output to a file. It runs beside your work, from time 0, with the fixed step.', onclick: () => renders.add(id) }),
      el('button', { type: 'button', textContent: 'Renders…', title: 'The queue and what was made', onclick: () => renders.open(true) })));
  }
  // Something of the library: to look at. "Make editable" turns it into your own.
  if (level.locked) for (const x of block.querySelectorAll('input, select, textarea, .toport, .undo')) x.disabled = true;
  if (node.type === 'conductor') { const rows = channelRows(id, node, level.locked), first = block.querySelector(':scope > .sect'); if (first) first.before(...rows); else block.append(...rows); }
  // Sections: a chooser next to the filter that opens one section and closes the rest.
  if (chooser && sections.size > 1) {
    chooser.append(el('option', { value: '', textContent: 'All sections' }), ...[...sections.keys()].map((n) => el('option', { value: n, textContent: n })));
    chooser.hidden = false;
    chooser.onchange = () => {
      for (const [n, sect] of sections) { sect.open = !chooser.value || n === chooser.value; openGroups.set(node.type + '/' + n, sect.open); }
      if (chooser.value) sections.get(chooser.value).scrollIntoView({ block: 'nearest' });
      placeFloat();
    };
  }
  // The ... menu of the panel: reset what was changed, and the width.
  if (!end) {
    const changed = () => [...block.querySelectorAll('.param.changed .undo:not(:disabled)')];
    const menu = el('div', { className: 'pmenu', hidden: true });
    const item = (text, title, on, off) => { const b = el('button', { type: 'button', textContent: text, title, onclick: () => { menu.hidden = true; on(); } }); if (off) b.disabled = true; return b; };
    const wide = UI.floatWidth !== undefined;
    // What has no ↺ of its own: the choices, and what is out of sight because of a choice.
    const others = () => Object.entries(d.params).filter(([k, p]) => {
      if (p.hidden || p.states || p.file || p.text || p.code || p.out || k === STATE) return false;
      const base = startOf(d, k), v = val(k, p);
      return !same(isColour(base) && typeof v === 'string' ? fromHex(v) : v, base);
    });
    const reset = () => {
      const rows = changed(); if (!rows.length && !others().length) return;
      let build = false;
      batching = true;
      try {
        rows.forEach((b) => b.click());
        for (const [k, p] of others()) {
          const moves = !!keys.awake(tgt(k)), v = startOf(d, k);
          put(k, v);
          if (p.choice && !p.dom) build ||= !moves; else live(k, p, v);
        }
        if (build) sendGraph();
      } finally { batching = false; }
      if (keys.finish()) pushHistory(); // else the clock stops first, and keys.js finishes it
      drawExport(); drawNodePanel();
    };
    const more = el('button', { type: 'button', className: 'morebtn', textContent: '⋯', title: 'More: reset values, reset the width', 'aria-label': 'Panel options', onclick: (e) => {
      e.stopPropagation(); menu.hidden = !menu.hidden;
      if (!menu.hidden) {
        menu.replaceChildren(
          item('Reset values', 'Every changed value and choice of this node back to what a new node starts with (one step in Undo)', reset, level.locked || !(changed().length || others().length)),
          ...(sections.size ? [item('Close all sections', 'Fold every section', () => { for (const [n, sect] of sections) { sect.open = false; openGroups.set(node.type + '/' + n, false); } placeFloat(); }), item('Open all sections', 'Unfold every section', () => { for (const [n, sect] of sections) { sect.open = true; openGroups.set(node.type + '/' + n, true); } placeFloat(); })] : []),
          item('Reset width', 'The usual width of the panel again', () => { delete UI.floatWidth; keepUI(); placeFloat(); }, !wide));
        const away = (m) => { if (menu.contains(m.target) || m.target === more) return; menu.hidden = true; removeEventListener('pointerdown', away, true); };
        addEventListener('pointerdown', away, true);
      }
    } });
    head.querySelector('.pinbtn')?.after(more);
    block.append(menu);
  }
  host.replaceChildren(block);
  if (node.keys || glides(node)) keys.also(() => gizmos.draw()); // the handles go along with the time
}

// The examples that read the roles of a page are only listed when there is such a page.
function drawExamples() {
  $('g-example').replaceChildren(el('option', { value: '', textContent: 'Start from…' }),
    ...Object.entries(EXAMPLES).filter(([, e]) => !e.page || S.roles?.length).map(([k, e]) => el('option', { value: k, textContent: e.title })));
}
drawExamples();
$('g-example').onchange = () => {
  const pick = EXAMPLES[$('g-example').value];
  $('g-example').value = '';
  if (!pick || !editor) return;
  S.project = null; // an example is a project of its own
  S.graph = fineByDefault(structuredClone(pick.graph));
  // … with the comps it brings, that its Comp nodes show.
  if (pick.comps) { S.project = readProject({ main: 'main', comps: [{ id: 'main', name: 'Main', graph: S.graph }, ...structuredClone(pick.comps)] }); S.comp = S.project.main; pasts.clear(); }
  S.pin = null; context.clear(); motion?.clear(); editor.set(S.graph);
  setScene(pick.title);
  pushHistory(); sendGraph(); drawExport();
};
$('g-add').onclick = () => { const r = $('graph').getBoundingClientRect(); editor?.openMenu(r.left + 60, r.top + 40); };
$('g-note').onclick = () => editor?.addNote('note');
$('g-frame').onclick = () => editor?.addNote('frame');
$('g-fit').onclick = () => editor?.fit();
$('g-tidy').onclick = () => editor?.tidy();
$('g-undo').onclick = () => travel(-1);
$('g-redo').onclick = () => travel(1);
addEventListener('keydown', (e) => {
  if (S.mode !== 'graph' || !(e.ctrlKey || e.metaKey) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const key = e.key.toLowerCase();
  if (key === 'z') { travel(e.shiftKey ? 1 : -1); e.preventDefault(); }
  else if (key === 'y') { travel(1); e.preventDefault(); }
});

// The bar between the page and the graph: drag it to give either more room.
{
  $('split').onpointerdown = (e) => {
    if (e.target.closest('button')) return;
    $('split').setPointerCapture(e.pointerId);
    frame.style.pointerEvents = 'none'; // the page in the frame would swallow the drag
    const move = (m) => {
      const r = work.getBoundingClientRect(), across = work.classList.contains('across'), flip = work.classList.contains('flip');
      const total = across ? r.width : r.height, at = across ? m.clientX - r.left : m.clientY - r.top;
      const size = flip ? at : total - at; // the room of the graph, from its own side
      UI.graphSize = Math.round(Math.min(total - 90, Math.max(across ? 200 : 120, size)) / total * 100);
      const pane = $('graphpane');
      if (across) pane.style.width = UI.graphSize + '%'; else pane.style.height = UI.graphSize + '%';
    };
    const up = () => {
      $('split').removeEventListener('pointermove', move); $('split').removeEventListener('pointerup', up);
      frame.style.pointerEvents = '';
      keepUI();
    };
    $('split').addEventListener('pointermove', move); $('split').addEventListener('pointerup', up);
  };
}

// ------------------------------------------------------------------- comps
// A project holds comps: graphs with a name, a format and a timeline of their own (runtime/src/graph/project.js).
// S.graph is always the graph of the comp that is open; the others wait in S.project. Every edit of the list is a
// function of project.js, so an agent makes the same edits.
const PROJECT = 'bbops-live-studio:project';
const pasts = new Map(); // undo, for every comp its own
let showSize = () => {}; // the format of a comp in the bar at the top (set where the formats are)
function project() { const p = projectNow(); showComps(p.comps); return p; } // (what a Comp node shows follows the comps there are)
function projectNow() {
  if (!S.graph) return S.project || readProject({ graph: null });
  if (!S.project || !compOf(S.project, S.comp)) { S.project = readProject({ graph: S.graph }); S.comp = S.project.main; pasts.clear(); }
  else if (compOf(S.project, S.comp).graph !== S.graph) S.project = setGraph(S.project, S.comp, S.graph);
  return S.project;
}
// The project that was kept in this browser, around the graph that was open.
function keptProject(graph) {
  try {
    const k = JSON.parse(localStorage.getItem(PROJECT));
    if (!k || !Array.isArray(k.comps)) return null;
    const p = readProject({ main: k.main, comps: k.comps.map((c) => (c.id === k.comp ? { ...c, graph } : c)) });
    return compOf(p, k.comp) ? { p, comp: k.comp } : null;
  } catch { return null; }
}
function keepProject() {
  try {
    const p = project();
    if (isPlain(p)) localStorage.removeItem(PROJECT);
    else localStorage.setItem(PROJECT, JSON.stringify({ main: p.main, comp: S.comp, comps: p.comps.map((c) => (c.id === S.comp ? { ...c, graph: 0 } : c)) }));
  } catch { try { localStorage.removeItem(PROJECT); } catch { /* no storage */ } }
}
// Another comp on the canvas. It starts at time 0, with its own undo, its own format and its own timeline.
function openComp(id) {
  const p = project();
  if (id === S.comp || !compOf(p, id) || !editor || !S.page) return;
  clearTimeout(graphTimer);
  pasts.set(S.comp, { list: past.list, at: past.at });
  S.comp = id; S.graph = compOf(p, id).graph;
  const was = pasts.get(id); past.list = was?.list || []; past.at = was?.at ?? -1;
  S.pin = null; context.clear(); motion?.clear(); editor.set(S.graph); pushHistory();
  S.stuck = ''; S.stuckNodes = [];
  showSize(compOf(p, id).format);
  S.building = true; say('mount', { floor: UI.floor, graph: S.graph, quality: S.page.qualityAsked });
  drawExport(); drawLine(); showViewing();
}
function drawComps(renaming = false) {
  const host = $('d-comp'), menu = $('comp-menu');
  host.hidden = S.mode !== 'graph' || !S.graph;
  if (host.hidden || (!renaming && menu.querySelector('input'))) return; // a name is being typed
  const p = project(), cur = compOf(p, S.comp), close = () => host.classList.remove('open');
  $('g-comp').textContent = cur.name + ' ▾';
  $('g-comp').title = `The comp you are working in: ${cur.name}. A project holds one or more comps, each with its own graph, format and timeline. Click for the list.`;
  const put = (next, id) => { S.project = next; if (id) openComp(id); drawExport(); };
  const rows = p.comps.map((c) => {
    if (renaming && c.id === S.comp) {
      const field = el('input', { type: 'text', value: c.name, spellcheck: false, maxLength: 80, ariaLabel: 'Name of the comp' });
      let done = false;
      const finish = (keep) => { if (done) return; done = true; field.remove(); if (keep) S.project = renameComp(project(), c.id, field.value); drawExport(); };
      field.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); };
      field.onblur = () => finish(true);
      setTimeout(() => { field.focus(); field.select(); }, 0);
      return field;
    }
    return el('button', { type: 'button', className: 'comp' + (c.id === S.comp ? ' on' : ''), title: c.id === S.comp ? 'You are here' : 'Open ' + c.name, onclick: () => { close(); openComp(c.id); } },
      el('span', { textContent: c.name }), el('i', { textContent: [c.id === p.main && p.comps.length > 1 ? 'main' : '', c.format && c.format !== 'fit' ? c.format.replace('x', ' × ') : ''].filter(Boolean).join(' · ') }));
  });
  const act = (text, title, onclick, off = false) => el('button', { type: 'button', textContent: text, title, onclick, disabled: off });
  menu.replaceChildren(...rows, el('hr'),
    act('New comp', 'An empty comp, in the format of this one', () => { const { project: next, id } = addComp(p, { format: cur.format }); close(); put(next, id); }),
    act('Duplicate', 'A copy of this comp, to change on its own', () => { const { project: next, id } = duplicateComp(p, S.comp); close(); put(next, id); }),
    act('Rename', 'Another name for this comp', () => drawComps(true)),
    act('Make main', 'The main comp is the one a page shows when it opens this project', () => put(setMain(p, S.comp)), p.main === S.comp),
    act(menu.dataset.sure === S.comp ? 'Click again to delete' : 'Delete', 'Take this comp out of the project. That cannot be undone.', () => {
      if (menu.dataset.sure !== S.comp) { menu.dataset.sure = S.comp; drawComps(); return; }
      const gone = S.comp, to = p.comps.find((c) => c.id !== gone && c.id === p.main) || p.comps.find((c) => c.id !== gone);
      delete menu.dataset.sure; close(); openComp(to.id); pasts.delete(gone); put(removeComp(project(), gone));
    }, p.comps.length < 2));
  if (menu.dataset.sure && menu.dataset.sure !== S.comp) delete menu.dataset.sure;
}
$('d-comp').addEventListener('pointerleave', () => { if ($('comp-menu').dataset.sure) { delete $('comp-menu').dataset.sure; drawComps(); } });

// ------------------------------------------------------------------ export
// The name of the project: the example it started from, else the file, else the canvas kept in this browser.
const SCENE = 'bbops-live-studio:scene';
try { S.scene = localStorage.getItem(SCENE) || ''; } catch { S.scene = ''; }
function setScene(title) { S.scene = title || ''; try { localStorage.setItem(SCENE, S.scene); } catch { /* no storage */ } }
const sceneName = () => S.scene || (S.fileName || '').replace(/(\.live)?\.json$/i, '') || 'Untitled';
function drawScene() {
  const name = S.mode !== 'graph' ? '' : sceneName();
  for (const e of [$('scene'), $('scene2')]) { e.textContent = name; if (name) e.title = e === $('scene') ? name + ' (click to rename)' : name; }
  if (editor) drawPath(editor.level.titles);
}
// Click the name to rename it: Enter keeps it, Escape leaves it, an empty name goes back to the file's name.
$('scene').onclick = () => {
  const host = $('scene'); if (host.querySelector('input') || !S.page) return;
  const was = sceneName(), field = el('input', { type: 'text', value: was, spellcheck: false, maxLength: 80, ariaLabel: 'Name of the project' });
  let done = false;
  const finish = (keep) => {
    if (done) return; done = true;
    const name = field.value.trim();
    if (keep && name !== was) { setScene(name); }
    drawScene(); drawExport();
  };
  field.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); };
  field.onblur = () => finish(true);
  host.replaceChildren(field); field.focus(); field.select();
};
function drawExport() {
  if (!S.page) return;
  drawScene();
  const p = preset(), name = S.fileName || `${p.feature}.live.json`;
  // A graph does not fit in an attribute: it is always a file.
  for (const n of document.querySelectorAll('.nofile')) n.hidden = S.mode === 'graph';
  // (A graph with large pictures in it may not fit; then it is simply not kept.)
  if (isStage() && S.mode === 'graph' && S.graph) { try { localStorage.setItem(CANVAS, JSON.stringify(S.graph)); } catch { /* too large */ } keepProject(); }
  drawComps();
  const dirty = presetText() !== S.baseline;
  $('dirty').hidden = $('dirty2').hidden = !dirty;
  document.title = (dirty ? '● ' : '') + 'bbops live studio';
  $('file').textContent = S.fileName ? `${S.fileName}${dirty ? ', with changes that are not saved' : ', saved'}`
    : dirty ? 'Changes that are not saved yet.' : 'As the page has it now.';
  const pairs = Object.entries(p.params || {});
  const attr = [`data-live-feature="${p.feature}"`];
  if (p.quality !== 'auto') attr.push(`data-live-quality="${p.quality}"`);
  if (pairs.length) attr.push(`data-live-params="${pairs.map(([k, v]) => `${k}: ${v}`).join('; ')}"`);
  const js = [`feature: '${p.feature}'`];
  if (p.quality !== 'auto') js.push(`quality: '${p.quality}'`);
  if (pairs.length) js.push(`params: { ${pairs.map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v}'` : v}`).join(', ')} }`);
  $('s-src').textContent = (isStage() ? `On its own, without the studio (the file next to stage.html):\n\n${new URL(STAGE, location.href).href}?src=${name}\n\nor on a page of your own:\n\n` : '') + `<html data-live-src="${name}">\n\nor, where the page calls mount() itself:\n\nconst live = await mount({ src: '${name}' });`;
  $('s-html').textContent = `<html ${attr.join('\n      ')}>`;
  $('s-js').textContent = `const live = await mount({\n  ${js.join(',\n  ')},\n});`;
  $('s-json').textContent = presetText();
}

// The same id for every file dialog: the browser then opens it in the folder
// you used last, so you do not have to find the way again.
const fileTypes = [{ description: 'bbops live preset', accept: { 'application/json': ['.json'] } }];
const picker = { id: 'bbops-live-preset', types: fileTypes };
async function save(as) {
  if (!S.page) return;
  const text = presetText();
  try {
    if (window.showSaveFilePicker) {
      if (!S.handle || as) {
        S.handle = await showSaveFilePicker({ ...picker, suggestedName: S.fileName || (S.scene ? S.scene.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() + '.live.json' : `${S.page.feature}.live.json`) });
        S.fileName = S.handle.name; setScene('');
      }
      const w = await S.handle.createWritable();
      await w.write(text); await w.close();
      await follow.opened(await S.handle.getFile());
    } else {
      // No direct file access in this browser: a download instead.
      S.fileName = S.fileName || `${S.page.feature}.live.json`;
      const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: S.fileName });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    S.baseline = text;
  } catch (e) {
    if (e.name !== 'AbortError') showNote(`<p><b>Could not save.</b> ${escapeHtml(e.message)}</p>`, true);
  }
  drawExport();
}

// With a page loaded, the preset goes onto that page. On an empty studio the
// preset brings its own page along (the "page" note in the file).
function applyPreset(p, name) {
  if (!p || typeof p !== 'object' || !p.feature) throw new Error('this is not a bbops live preset');
  if (!S.page) {
    if (!p.page) throw new Error('this preset does not say which page it belongs to; load the page first, then drop the file again');
    const handle = S.handle;
    load(p.page);
    S.handle = handle; S.pending = { p, name };
    return;
  }
  S.fileName = name; setScene(''); awake.clear();
  S.fresh = true; // what the page makes of this file is the saved state
  clearTimeout(graphTimer); // a change to the graph that was open is not sent after this one
  S.stuck = ''; S.stuckNodes = [];
  if (p.graph || isProject(p)) {
    // A project opens on its main comp.
    S.project = readProject(p); S.comp = S.project.main; pasts.clear();
    const first = mainOf(S.project);
    for (const c of S.project.comps) placeAll(c.graph); // written by hand it may have no places
    S.graph = null; S.asked = first.graph; showSize(first.format);
    say('mount', { floor: UI.floor, graph: first.graph, quality: p.quality || 'auto' });
  }
  else remount(p.feature, p.quality || 'auto', p.params || {});
}
// The open file changed on disk (ondisk.js): the same project, with what is new in it. The view, the selection and the
// comp you are in stay, and the change is one step to undo in every comp that has a past here.
function takeFile(p) {
  if (!p || typeof p !== 'object' || p.feature !== 'graph' || !(p.graph?.nodes || isProject(p))) throw new Error('there is no graph in it');
  if (p.quality && p.quality !== S.page.qualityAsked) { applyPreset(p, S.fileName); return; }
  const next = readProject(p), here = compOf(next, S.comp) || mainOf(next);
  for (const c of next.comps) { migrate(c.graph, S.page.library); placeAll(c.graph); }
  pushHistory();
  if (here.id !== S.comp) { pasts.set(S.comp, { list: past.list, at: past.at }); const was = pasts.get(here.id); past.list = was?.list || []; past.at = was?.at ?? -1; }
  S.project = next; S.comp = here.id; S.graph = here.graph;
  editor.set(S.graph, true); pushHistory();
  showSize(here.format); sendGraph(); drawLine(); showViewing(); drawNodePanel();
  S.baseline = presetText(); drawExport();
}
const follow = createFollow({
  host: $('filebar'), handle: () => S.handle, take: takeFile,
  ready: () => !!S.page && S.mode === 'graph' && !!S.graph && !!editor && !S.fresh && !S.pending, dirty: () => presetText() !== S.baseline,
});
async function open() {
  try {
    let file;
    if (window.showOpenFilePicker) {
      const [handle] = await showOpenFilePicker(picker);
      S.handle = handle; file = await handle.getFile(); follow.opened(file);
    } else {
      file = await new Promise((done) => { const i = el('input', { type: 'file', accept: '.json' }); i.onchange = () => done(i.files[0]); i.click(); });
    }
    applyPreset(JSON.parse(await file.text()), file.name);
  } catch (e) {
    if (e.name !== 'AbortError') showNote(`<p><b>Could not open that file.</b> ${escapeHtml(e.message)}</p>`, true);
  }
}
$('b-save').onclick = () => save(false);
$('b-saveas').onclick = () => save(true);
$('b-open').onclick = open;
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(e.shiftKey); } });
for (const b of document.querySelectorAll('[data-copy]')) {
  b.onclick = async () => {
    await navigator.clipboard.writeText($(b.dataset.copy).textContent);
    b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1200);
  };
}

// ------------------------------------------------------------------- drop
// Drag a preset file from the file explorer onto the studio. The page in the
// frame would swallow the drop, so a shield goes over it while a file hangs
// above the window (the page tells us when the drag starts over it).
const drop = $('drop');
let shieldOff = 0;
function shield(on) {
  clearTimeout(shieldOff);
  drop.hidden = !on;
  if (on) shieldOff = setTimeout(() => shield(false), 4000); // the drag left without telling
}
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', (e) => { if (hasFiles(e)) { e.preventDefault(); shield(true); } });
addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; shield(true); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) shield(false); });
addEventListener('drop', async (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  shield(false);
  const item = [...e.dataTransfer.items].find((i) => i.kind === 'file');
  const file = item?.getAsFile();
  // The handle lets Save write back to the very file that was dropped.
  const handle = item?.getAsFileSystemHandle ? item.getAsFileSystemHandle() : null;
  try {
    if (!file) return;
    if (/\.html?$/i.test(file.name)) throw new Error('that is a page, not a preset. A page has to be served: type its address (for example localhost:8000/…) in the bar above.');
    const p = JSON.parse(await file.text());
    const h = await handle?.catch(() => null);
    S.handle = h?.kind === 'file' ? h : null; if (S.handle) follow.opened(file);
    applyPreset(p, file.name);
  } catch (err) {
    const text = `<p><b>Could not open ${escapeHtml(file?.name || 'that')}.</b> ${escapeHtml(err.message)}</p>`;
    if (S.page) showNote(text, true); else showNote('<h1>Start</h1>' + text + choices());
  }
});

// ----------------------------------------------------------------- renders
// Every Output of the graph is a render: its node holds the format, the frames
// and the kind of file. The panel at the left renders them and keeps what was made.
const outputIds = () => (S.mode === 'graph' && S.graph && S.page?.library ? Object.keys(S.graph.nodes).filter((k) => S.page.library[S.graph.nodes[k].type]?.sink) : []);
const shownOutput = () => (S.graph && S.page?.library ? sinkOf(S.graph, S.page.library) : undefined);
// The format in the top bar: what an Output with format "canvas" gets.
const canvasSize = () => (S.size === 'fit' ? [stage.clientWidth, stage.clientHeight] : S.size.split('x').map(Number));
const settingsFor = (id) => settingsOf(S.graph.nodes[id], S.page.library[S.graph.nodes[id].type], canvasSize());
const ownFormat = () => { const id = S.mode === 'graph' ? shownOutput() : null, s = id && settingsFor(id); return s?.own ? [s.w, s.h] : null; };
const frameAt = () => Math.max(0, Math.floor(frameNow()));
const projectName = () => (S.fileName || 'canvas').replace(/(\.live)?\.json$/i, '');
function outputLabel(id) {
  const ids = outputIds(), name = String(S.graph.nodes[id]?.params?.name || '').trim();
  return name || (ids.length > 1 ? 'Output ' + (ids.indexOf(id) + 1) : 'Output');
}
// The recipes and examples that can be placed in a graph, for Tab and the library. (One with comps is a project of its own.)
let begins = null;
function startsHere() { return S.page?.library ? (begins ||= starts(S.page.library, EXAMPLES).filter((e) => !e.comps)) : []; }
// The library panel, and its small pictures: made once per entry, off screen, and never while a render runs.
const thumbs = createThumbs({ library: () => S.page?.library, backend: () => (!S.page || S.page.backend === 'none' ? 'auto' : S.page.backend), busy: () => renders.running, ready: () => shelves.pictures() });
const ask = createAsk({ editor: () => editor, library: () => S.page?.library || {}, thumbs, examples: () => EXAMPLES, undo: () => travel(-1), redraw: () => shelves.fill() });
const shelves = createLibrary({
  host: $('library'), thumbs, ask, starts: startsHere, editor: () => editor, back: () => $('graph').focus({ preventScroll: true }),
  onOpen(on) { context.pick(on ? 'browse' : null); },
});
$('b-library').onclick = () => shelves.toggle();
const renders = createRenders({
  host: $('renders'), play: $('playback'),
  outputs: () => outputIds().map((id) => ({ id, label: outputLabel(id), settings: settingsFor(id), frame: frameAt(), shown: id === shownOutput() })),
  // Everything one render needs: a copy of the graph as it is now, so working on does not change it.
  job(id) {
    if (!S.page || !S.graph?.nodes[id]) return null;
    const s = settingsFor(id), frame = frameAt();
    const name = s.name || projectName() + (outputIds().length > 1 ? '_' + outputLabel(id).replace(/\s+/g, '') : '');
    return { ...s, graph: structuredClone(S.graph), output: id, frame, backend: S.page.backend === 'none' ? 'auto' : S.page.backend, target: S.page.quality,
      name: name + (isStill(s.file) ? '_f' + String(frame).padStart(4, '0') : '') };
  },
  // The picture on the canvas right now, with its text. Only the studio's own canvas can be read (a page of another address cannot).
  snapshot() {
    try {
      const win = frame.contentWindow, l = win.bbopsLive;
      let c = null;
      l.picture((canvas) => {
        c = new OffscreenCanvas(canvas.width, canvas.height);
        const x = c.getContext('2d', { willReadFrequently: true });
        x.fillStyle = win.getComputedStyle(win.document.documentElement).backgroundColor; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(canvas, 0, 0);
        l.drawText(x, canvas.width / win.innerWidth);
      });
      return c ? { canvas: c, name: `${projectName()}_snapshot_f${String(frameAt()).padStart(4, '0')}` } : null;
    } catch { return null; }
  },
  // While a render runs the canvas you work on stands still: the video card is for the render.
  busy(on) {
    if (on && !S.heldForRender && S.page && !S.paused) { S.heldForRender = true; say('pause', { on: true }); }
    else if (!on && S.heldForRender) { S.heldForRender = false; say('pause', { on: false }); }
  },
  onOpen(on) { UI.renders = on; keepUI(); $('b-renders').classList.toggle('on', on); },
});
$('b-renders').onclick = () => renders.open(!renders.isOpen);

// ---------------------------------------------------------------- the stage
// "Fit" gives the page the whole stage. A fixed size shows the page at that
// size, scaled down when it does not fit, so the layout is the real one.
function layout() {
  const sw = stage.clientWidth, sh = stage.clientHeight;
  // The Output that is shown may have a format of its own: the canvas then is that format.
  const own = ownFormat();
  $('size-own').hidden = !own;
  if (own) $('size-own').textContent = `Output: ${own[0]} × ${own[1]}`;
  const mine = own ? 'own' : UI.sizeOwn ? 'custom' : S.size;
  for (const o of $('sizes').querySelectorAll('[data-size]')) o.classList.toggle('on', o.dataset.size === mine);
  if ((S.size === 'fit' && !own) || document.fullscreenElement === stage) {
    Object.assign(box.style, { width: sw + 'px', height: sh + 'px', transform: 'none' });
    gizmos.draw();
    return;
  }
  const [w, h] = own || S.size.split('x').map(Number);
  const k = Math.min(1, (sw - 24) / w, (sh - 24) / h);
  Object.assign(box.style, { width: w + 'px', height: h + 'px',
    transform: `translate(${Math.round((sw - w * k) / 2)}px, ${Math.round((sh - h * k) / 2)}px) scale(${k})` });
  gizmos.draw();
}
new ResizeObserver(layout).observe(stage);
// The format of the canvas: a ready one, or a size of your own. Kept between visits (UI.size, UI.sizeOwn, UI.custom).
{
  const W = $('size-w'), H = $('size-h'), fixed = (s) => /^\d+x\d+$/.test(s || '');
  const show = () => { [W.value, H.value] = UI.custom; $('size-custom').dataset.label = UI.custom.join(' × '); };
  const pick = (size, own = false) => {
    S.size = UI.size = size; UI.sizeOwn = own; keepUI();
    show(); layout(); showViewing(); renders.draw();
    // The format belongs to the comp that is open.
    if (S.mode === 'graph' && S.graph && S.page) { S.project = setFormat(project(), S.comp, size); drawExport(); }
  };
  // The format a comp was made in, when it has one: shown as if it was picked, without writing it again.
  showSize = (size) => {
    if (!size || (size !== 'fit' && !fixed(size)) || size === S.size) return;
    const own = !$('sizes').querySelector(`[data-size="${size}"]`);
    if (own) UI.custom = size.split('x').map(Number);
    S.size = UI.size = size; UI.sizeOwn = own; keepUI();
    show(); layout(); showViewing(); renders.draw();
  };
  const typed = () => {
    const n = (f, old) => (f.value.trim() && Number.isFinite(+f.value) ? Math.min(7680, Math.max(16, Math.round(+f.value))) : old);
    UI.custom = [n(W, UI.custom[0]), n(H, UI.custom[1])];
    pick(UI.custom.join('x'), true);
  };
  if (!Array.isArray(UI.custom) || UI.custom.length !== 2 || !UI.custom.every((v) => v >= 16 && v <= 7680)) UI.custom = [1200, 800];
  if (fixed(UI.size)) S.size = UI.size; else UI.sizeOwn = false;
  for (const b of $('sizes').querySelectorAll('[data-size]')) b.onclick = () => {
    if (b.dataset.size === 'own') return; // that one only says what the Output asks for
    if (b.dataset.size === 'custom') typed(); else pick(b.dataset.size);
  };
  for (const f of [W, H]) { f.onchange = typed; f.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { typed(); $('d-out').classList.remove('open'); } }; }
  // On its side: the ready format of that size when there is one, else a size of your own.
  $('size-swap').onclick = () => {
    const [w, h] = fixed(S.size) ? S.size.split('x').map(Number) : UI.custom, turned = `${h}x${w}`;
    if (!UI.sizeOwn && $('sizes').querySelector(`[data-size="${turned}"]`)) pick(turned);
    else { UI.custom = [h, w]; pick(turned, true); }
  };
  show(); layout();
}

// For tests and for the curious: the studio's own state.
// The graph's bar keeps clear of the bar at the top right, however wide that one gets.
new ResizeObserver(() => document.documentElement.style.setProperty('--topbar', $('topbar').offsetWidth + 'px')).observe($('topbar'));

// The edge of the context panel: drag it to see more of a table; a double click puts it back.
{
  const edge = $('contextedge'), panel = $('context'), wide = (w) => { panel.style.width = w ? w + 'px' : ''; };
  wide(UI.contextWidth);
  edge.onpointerdown = (e) => { edge.setPointerCapture(e.pointerId); const from = e.clientX - panel.offsetWidth; edge.onpointermove = (q) => wide(UI.contextWidth = Math.round(Math.min(innerWidth * 0.6, Math.max(240, q.clientX - from)))); e.preventDefault(); };
  edge.onpointerup = edge.onpointercancel = () => { edge.onpointermove = null; keepUI(); };
  edge.ondblclick = () => { UI.contextWidth = 0; wide(0); keepUI(); };
}
window.studio = { S, preset, load, say, sendGraph, applyPreset, renders, thumbs, keys, gizmos, sounds, motion, drives, get editor() { return editor; } };

// ------------------------------------------------------------------- start
$('address').onsubmit = (e) => { e.preventDefault(); load($('url').value); };
$('reload').onclick = () => S.url && load(S.url, true);
$('home').onclick = startScreen;
// An empty canvas, unless the address asks for a page (?page=…).
{
  const page = new URLSearchParams(location.search).get('page');
  if (page && !ownPage(page) && !recent().includes(page)) { startScreen(); $('url').value = page; } // filled in; you decide
  else load(page || STAGE);
}
