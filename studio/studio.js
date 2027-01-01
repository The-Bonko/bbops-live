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

import { savedNodes } from './mynodes.js';
import { chainFeelsClicks, feelsClicks } from '../runtime/src/graph/clicks.js';
import { groupsUp } from '../runtime/src/graph/groups.js';
import { readTable } from '../runtime/src/curves/table.js';
import { token } from './tokens.js';
import { createEditor } from './graph.js';
import { PORT, portable, sinkOf, migrate, seenFor } from '../runtime/src/graph/types.js';
import { placeAll } from '../runtime/src/graph/chain.js';
import { addressHandle, createFollow } from './ondisk.js';
import { parseExpression } from '../runtime/src/graph/expr.js';
import { defOf, flatten, insideOf, levelAt, ends, target, PATH, SEP } from '../runtime/src/graph/subnet.js';
import { STATE, byPoint, canState, differing, differs, directorInto, followersOf, glides, nearest, stateable, MOST_STATES } from '../runtime/src/graph/states.js';
import { mirrorParams } from './modelparts.js';
import { camShown as isCamShown, levelOf, addNode as addNodeAt, connect as connectAt, setCamera as chooseCamera, goState, moveState, removeState, renameState, saveState, addInteraction, saveDirectorState, goDirectorState, differInInstance, differsFromComp, resetToComp, shapeWire, splitState, writeParam } from '../runtime/src/graph/edit.js';
import { writeScreen } from '../runtime/src/graph/edit.js';
import { DELAY_MOST, stepsOf } from '../runtime/src/graph/delay.js';
import { advise } from '../runtime/src/graph/advice.js';
import { softened } from '../runtime/src/graph/hints.js';
import { beyondLive, renderOnly } from '../runtime/src/graph/live.js';
import { viewNumbers } from '../runtime/src/graph/viewswitch.js';
import { presetNow, presetValues, presetable, startOf } from '../runtime/src/graph/presets.js';
import { createDrives } from './drive.js';
import { createSounds, fileStep, hubIn, listenersOf } from './sound.js';
import { createMotion } from './motion.js';
import { barOf, channelsOf, conductorFor, MOST_CHANNELS, tempoAt, tempoWire } from '../runtime/src/graph/conductor.js';
import { driveId, driveOf, everyOf, isMuted, setMute } from '../runtime/src/graph/modulate.js';
import { keepFile, isLocal, localName } from '../runtime/src/core/files.js';
import { EXAMPLES, SHOWN, shortOf, movedTo } from './examples.js';
// What usually comes after a node, for the palette: counted over the examples the studio lists (their comps too) and the recipes.
learn([...Object.values(SHOWN).flatMap((e) => [e.graph, ...Object.values(e.comps || {}).map((c) => c.graph || c)]), ...recipeGraphs()]);
// And what you do, as a row of its own ("Yours"): counted over the projects you saved and My nodes, when the studio opens,
// never while you build. A project is kept by its file name, as types and wires only, so saving it again replaces it.
const MYWORK = 'bbops-live-studio:mywork', MYWORK_MOST = 60;
const bareGraphs = (x, out = []) => { // every graph in a project (its comps, subnets inside them), as types and wires
  if (!x || typeof x !== 'object') return out;
  if (x.nodes && Array.isArray(x.wires)) {
    out.push({ nodes: Object.fromEntries(Object.entries(x.nodes).map(([id, n]) => [id, n?.graph ? { type: n.type, graph: bareGraphs(n.graph)[0] } : { type: n?.type }])), wires: x.wires.map((w) => ({ from: w.from, to: w.to })) });
    return out;
  }
  for (const v of Object.values(x)) if (v && typeof v === 'object') bareGraphs(v, out);
  return out;
};
function rememberWork(name, p) {
  try {
    const all = JSON.parse(localStorage.getItem(MYWORK) || '{}');
    delete all[name]; all[name] = { at: Date.now(), graphs: bareGraphs(p) };
    const names = Object.keys(all); for (const k of names.slice(0, Math.max(0, names.length - MYWORK_MOST))) delete all[k]; // the oldest go first
    localStorage.setItem(MYWORK, JSON.stringify(all));
  } catch { /* no room or no storage: the row just knows less */ }
}
try {
  const work = Object.values(JSON.parse(localStorage.getItem(MYWORK) || '{}')).flatMap((w) => w.graphs || []);
  const saved = savedNodes().map((e) => e.graph); // (mynodes.js)
  learnMine([...work, ...saved]);
} catch { /* nothing of your own counted */ }
import { arrangeExamples } from '../runtime/src/graph/tidy.js';
import { ADDED } from './added.js';
import { starts, recipeGraphs } from './recipes.js';
import { usedIn } from '../runtime/src/graph/contents.js';
import { learn, learnMine, declareAfter } from './follow.js';
import { declareIcons } from './icons.js';
import { LEAST_RANGE, playRange } from '../runtime/src/graph/tracks.js';
import { compFor, knobsOf, refsOf, showComps, addComp, compOf, duplicateComp, fileOf, isPlain, isProject, mainOf, readProject, removeComp, renameComp, setFormat, setGraph, setMain, setSeed, setStyle } from '../runtime/src/graph/project.js';
import { dressHere, followed, partOf } from '../runtime/src/graph/style.js';
import { createStyle } from './style.js';
import { createSeed, varyRows } from './vary.js';
import { varyOf, variedValue } from '../runtime/src/graph/vary.js';
import { motionOf } from '../runtime/src/graph/flowing.js';
import { menuList } from './menulist.js';
import { scenesFor } from '../runtime/src/graph/menu.js';
import { createContext } from './context.js';
import { createStops } from './stops.js';
import { talkOf } from '../runtime/src/graph/event.js';
import { createFloats } from './float.js';
import { createSpot } from './now.js';
import { createSpots } from './points.js';
import { createReader } from './reader.js';
import { createGizmos } from './gizmo.js';
import { createCompare } from './compare.js';
import { createWall } from './wall.js';
import { screenByShape } from '../runtime/src/core/screens.js';
import { createMasks } from './masks.js';
import { MIX_SLOTS, blendCams, cameraFor, turned } from './view3d.js';
import { createViewCam, viewCopy, cameraHere, VIEW_ID, orbitInverted, setOrbitInverted } from './viewcam.js';
import { createRamp } from './ramp.js';
import { createPlane, paintPlane } from './plane.js';
import { mixOf, outsOf, piecesOf, pointsOf, restOf, roomsOf, wandered } from '../runtime/src/graph/blendspace.js';
import { spaceFor, spacePoints, stateAt } from '../runtime/src/graph/spaceedit.js';
import { createModel, drawModels } from './model.js';
import { createModelStrip } from './modelstrip.js';
import { createVariants } from './modelvariants.js';
import { saySentence } from './modelsay.js';
import { createModelSpace } from './modelspace.js';
import { createTrack, drawTracks } from './trackpanel.js';
import { readPlaces, writePlaces } from '../runtime/src/graph/pixeltrackers.js';
import { settingsOf, isStill, jobsOf, memoryOf, openStage } from './render.js';
import { isModel, modelFileGraph } from '../runtime/src/graph/model.js';
import { freezeGraph, frozenFile, frozenSig } from '../runtime/src/graph/freeze.js';
import { createKeys } from './keys.js';
import { createThumbs, graphAround } from './thumbs.js';
import { createEvolve } from './evolve.js';
import { linkOf, sharedIn, readLink, localFiles } from './share.js';
import { createRoom, roomIn, MARK as ROOM_MARK } from './room.js';
import { genes as genesIn, hostOf } from '../runtime/src/graph/evolve.js';
import { createLibrary } from './library.js';
import { createAsk } from './ask.js';
import { createRenders, describe } from './renders.js';
import { createKeep } from './keep.js';
import { createKeptBar } from './keptbar.js';
import { readSnapshot, writeSnapshot, signOf } from './snapshot.js';
import { createProjects } from './projects.js';
import { createAssets } from './assets.js';
import { viewOf as canvasOf } from '../runtime/src/core/pane.js';
import { hugOf } from '../runtime/src/graph/design.js';
import { AGAIN, baseOf, blockList, blocksFor, blocksOf, classOf, hasTablet, keyOf, readLayout, screen, solveLayout, tallOf, timesOf, wantedOf } from '../runtime/src/graph/layout.js';
import { closeMenu as closeContext, menuOpen, onMenu, quietBrowserMenu, showMenu, typing } from './menu.js';
import { popup, watchPicture, watchStudio } from './away.js';
import { whoMade } from './pixelnode.js';
import { picks, isMac } from './pickshape.js';
import { liveKindOf, MATERIALS, MATERIAL } from '../runtime/src/graph/volume.js';
let studioTitle; // the title in the tab: that of studio/index.html, with ● while there are changes that are not saved

let floats = null; // the panels that can float (float.js), made at the end
const $ = (id) => document.getElementById(id) || floats?.find(id) || null; // (a panel can be in another window)
const frame = $('page'), box = $('frame'), stage = $('stage'), note = $('note'), panel = $('panel'), work = $('work');
// The still that studioposter.js put in the frame before this module loaded (fix A, plan/speed-top10-31-dec-2026.md). It
// goes once the page shows a picture of its own, its poster (the same still: nothing to see) or its live picture, and at
// once when the studio opens something else or has something to say instead. The height of the time bar is kept for
// the next start, which keeps its room free under the poster (dockShown).
const earlyHeld = () => document.documentElement.classList.contains('early-poster');
function earlyGone(now = false) {
  if (!earlyHeld()) return;
  document.documentElement.classList.remove('early-poster');
  for (const i of box.querySelectorAll('img.studio-poster')) { if (now) i.remove(); else { i.style.opacity = '0'; setTimeout(() => i.remove(), 300); } }
}
// The room for the time bar goes once the bar is there (or the page of its own has none); its height is kept for the next start.
function dockShown() {
  const html = document.documentElement, dock = $('timeline');
  if (!html.classList.contains('early-dock')) return;
  html.classList.remove('early-dock');
  const h = dock.hidden ? 0 : dock.getBoundingClientRect().height; // (not offsetHeight, which rounds: a pixel would move)
  if (h) try { localStorage.setItem('bbops-live-studio:dock', h.toFixed(2)); } catch { /* not kept */ }
}
// The first graph the studio opens is drawn in the editor after the page has drawn it (fix B, plan/speed-top10-31-dec-2026.md):
// the page and the studio share one thread, and the graph view with its panels took some 0.7 s of it on a slow computer
// before the page could build. Meanwhile the graph pane is empty and takes no clicks (an edit there would be of the empty
// canvas); a page that does not draw (kernels that do not compile, no backend) shows it at its answer, and 6 s at most.
let lateEditor = 0;
// Has the page in the frame set this mark (performance.mark of index.js)? Never for a page of another origin.
function frameMarked(name) { try { return frame.contentWindow?.performance.getEntriesByName(name).length > 0; } catch { return false; } }
function editorLate() {
  const id = ++lateEditor, t0 = performance.now();
  $('graph').classList.add('late');
  // (a hand that begins to work before that: the graph at once, before its key or click is taken)
  for (const t of ['keydown', 'pointerdown']) addEventListener(t, editorNow, { capture: true, once: true });
  const tick = () => { if (id !== lateEditor) return; if (frameMarked('bbops:live') || performance.now() - t0 > 6000) editorNow(); else setTimeout(tick, 50); };
  setTimeout(tick, 50);
}
function editorNow() {
  if (!$('graph').classList.contains('late')) return;
  lateEditor++; $('graph').classList.remove('late');
  for (const t of ['keydown', 'pointerdown']) removeEventListener(t, editorNow, { capture: true });
  if (!editor || !S.graph) return;
  editor.set(S.graph); editor.fit();
  drawNodePanel(); showErrors(); drawExport(); // (drawExport: what the editor knows of linked blocks, and the canvas kept)
}
{ const watch = () => { if (!earlyHeld()) return; if (frameMarked('bbops:picture')) earlyGone(); else setTimeout(watch, 50); }; watch(); }

const S = {
  url: '',          // the address in the frame
  page: null,       // the last "state" the page sent
  values: {},       // the current value of every parameter
  roles: [],
  origin: '*',      // the page's origin, known after its first answer
  fresh: true,      // the next state is the page as its own code started it
  baseline: '',     // the preset as last saved or loaded: decides "unsaved"
  handle: null, fileName: '',
  size: 'fit',      // 'x1080' (Fit), '1920x1080', or 'fit': Fit as it was, in pixels of the screen (work from before)
  wasFit: false,    // this work came in as 'fit': the choice stays in the list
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
const UI = Object.assign({ layout: 'behind', side: 'top', graph: true, thumbs: true, map: false, quiet: true, corner: false, floor: true, float: null, load: false, renders: false, library: false, view: 'browse', tracks: true, tracksAll: false, floats: {} },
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
  // A canvas with a format says so in the file, so a page of any size shows it as it stands here.
  if (S.mode === 'graph') return fileOf(S.size !== 'fit' && !compOf(project(), S.comp)?.format ? setFormat(project(), S.comp, S.size) : project(), { bbopsLive: S.page.contract, feature: 'graph', quality: S.page.qualityAsked }, { page });
  const params = {};
  for (const k of changed()) params[k] = isColour(S.values[k]) ? toHex(S.values[k]) : tidy(S.values[k]);
  // "page" is only a note for the studio: drop the file on an empty studio
  // and it knows which page to load. The runtime does not read it.
  return { bbopsLive: S.page.contract, feature: S.page.feature, quality: S.page.qualityAsked, params, page };
}
const presetText = () => JSON.stringify(preset(), null, 2) + '\n';

// ------------------------------------------------------------------- frame
// (a graph with a Comp node takes the other comps of the project along: the page builds the ones it shows)
// Past realtime (runtime/src/graph/live.js). On target Render the studio plays the nodes past their "live" bound at that
// bound (a proxy), unless Full is on. Standing still, a graph whose amber nodes have no memory is shown in full: the
// same picture, only finer. A simulation is never swapped: at another size it is another simulation.
function proxyWanted(quality) {
  const q = quality ?? S.page?.qualityAsked;
  if (q !== 'ultra' || UI.fullPlay) return false;
  const b = S.page?.beyond;
  if (b && b.pinned?.length >= b.nodes.length) return false; // (every node past realtime is pinned full: there is nothing to play fast)
  return !(S.clock.paused && b && !b.memory.length);
}
let costTimer = 0, costBytes = 0; // (the cost of the destination: drawCost, further down)
// Everything the canvas is told; the wall of formats (wall.js) hears it too.
// posterNext: a still that the next mount shows until it is built, where the page has no picture yet (an example that the
// address opens: its poster, tools/posters.mjs; a canvas kept in this browser: its snapshot). Sent once.
// The switch of the view camera is in the first build of a graph with a Camera (?viewfirst=0: only in a quiet build after
// its first picture, viewSoon). On WebGL2 it cost the first picture 0 to 3 % (jar, rock, softbox), and the quiet build
// held up whatever came next, a workspace of 15 s (plan/model-webgl2-build-30-dec-2026.md).
const VIEW_FIRST = !/[?&]viewfirst=0\b/.test(location.search);
let viewFirstSent = null; // (what was asked when the studio put the switch into a first build: built again without it if that fails)
const say = (type, data) => { if (type === 'mount' && data?.graph && (data.graph === S.graph || data.graph === viewedPlain)) viewCam?.reset(); if (type === 'mount' && S.posterNext) { data = { ...data, poster: S.posterNext }; S.posterNext = ''; } if (type === 'step') letGo(); if (type === 'mount' && data?.graph) costLater(data.graph); const m = { bbopsLive: type, ...data, ...(type === 'mount' && data?.graph ? { proxy: proxyWanted(data.quality) } : null), ...(type === 'mount' ? { format: madeFor(), look: S.project?.style || undefined, seed: S.project?.seed || undefined, work: workId() } : null), ...(type === 'mount' && data?.graph && JSON.stringify(data.graph).includes('"type":"comp"') ? { comps: project().comps.filter((c) => c.id !== S.comp || data.graph !== S.graph && data.graph !== viewedLast) } : null) }; if (m.bbopsLive === 'mount' && m.graph && !m.gently) { if (!m.graph.viewLive && VIEW_FIRST && !viewRefused && !viewCam?.active && hasType(m.graph, VIEW_CAMS) && !m.graph.nodes?.[VIEW_ID]) { m.graph = { ...m.graph, viewLive: viewNumbers(null) }; viewUpgraded = true; } if (m.graph.viewLive && VIEW_FIRST && !viewCam?.active) { const { viewLive, ...plain } = m.graph; viewFirstSent = { ...data, graph: plain }; } else viewFirstSent = null; } /* the switch of the view camera in the first build (VIEW_FIRST) */  if (m.bbopsLive === 'mount' && m.graph) { clearTimeout(viewLater); if (!m.graph.viewLive) viewUpgraded = false; if (!m.gently) { S.viewUpgrading = false; S.lookQuiet = false; } if (!sendingGraph && !m.gently) looksSent = { at: null, looks: '' }; } /* a graph sent without the switch of the view camera gets it again later (viewSoon) */ if (m.bbopsLive === 'mount' && m.graph && S.mode === 'graph' && !m.graph.viewTwin && !modelOpen()) m.graph = { ...m.graph, viewTwin: true }; /* the layer chosen above the picture, shown as a display flag would (drawLayers) */ if (m.bbopsLive === 'mount' && m.graph && S.mode === 'graph' && S.layer && !m.graph.view && m.graph.nodes?.[S.layer.id] && layerOk(m.graph)) m.graph = { ...m.graph, view: S.layer.id, viewOut: S.layer.out }; /* every Shade with rays gets its viewport twin, for Viewport / Auto / Full (viewport.js; not in the workspace of a Model, which has its Work Light) */ frame.contentWindow?.postMessage(m, S.origin); wallHear?.(m); };
let wallHear = null; // (the wall is made further down)

// The studio's own empty canvas, and the graph last made on it.
const STAGE = new URL('stage.html', location.href).pathname;
const isStage = () => !!S.url && new URL(S.url, location.href).pathname === STAGE;
// Work made here is fine unless it says otherwise. The choice is written into
// the graph, so it looks the same wherever it is shown.
const fineByDefault = (g) => { if (g && !g.detail) g.detail = 'fine'; return g; };
// What the canvas kept in this browser (keep.js): the graph and the project around it, read once when the studio opens.
let keptNow = null, keptRead = false;
// The bar of kept versions (keptbar.js), and the store it shows (keep.js).
const { restoreKept, keepSaid, drawKept, markKept, offerKept } = createKeptBar({ S, $: (id) => $(id), el: (...a) => el(...a), keep: () => keep, setDoc: (d) => setDoc(d), save: (as) => save(as) });
const keep = createKeep({ failed: (why) => keepSaid(why), kept: () => keepSaid('') });
// … and the still of that canvas as it was last seen (snapshot.js): its poster while it builds. Never waited for long.
let snapNow = null;
const snapRead = Promise.race([readSnapshot(), new Promise((r) => setTimeout(r, 1500, null))]).then((r) => { snapNow = r; });
const bootRead = Promise.all([keep.ready, snapRead]);
bootRead.then(([k]) => { keptNow = k; keptRead = true; });
const savedCanvas = () => (keptNow?.canvas?.nodes ? structuredClone(keptNow.canvas) : null);
// The length and Loop once were settings of the studio: the canvas that was made with them takes them along, once.
const ownLine = (g) => {
  if (g && (UI.duration || UI.loop)) { if (g.duration === undefined && UI.duration && UI.duration !== 10) g.duration = UI.duration; if (g.loop === undefined && UI.loop) g.loop = true; }
  delete UI.duration; delete UI.loop; keepUI();
  return g;
};
// Where the length of the line and Loop are kept: in the graph, so they travel with the project.
const line = () => (S.mode === 'graph' && S.graph ? S.graph : S.line);
const T = { recording: false }; // a take that is being made (see drawTake)
const seconds = () => line().duration || 10;

function normalise(text) {
  text = text.trim();
  if (!text) return '';
  // The studio itself in its own frame would wait for an answer that never comes: its canvas is the stage.
  const own = (() => { try { return new URL(text, location.href); } catch { return null; } })(), dir = new URL('./', location.href).pathname;
  if (own?.origin === location.origin && [dir, dir.slice(0, -1), dir + 'index.html'].includes(own.pathname)) return STAGE;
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

let liveRoom = null; // the live room (room.js), made once the studio is there
// ?backend=webgpu or webgl2 in the address of the studio: the canvas uses that backend (stage.html); anything else, the
// usual choice (WebGPU where there is one).
const BACKEND = ['webgpu', 'webgl2'].find((b) => new URLSearchParams(location.search).get('backend') === b) || '';
// ?nogov in the address of the studio: the canvas plays without its governor, at the level and scale it began with (a
// measurement that compares runs, tools/speedaudit.mjs --gate).
const NOGOV = new URLSearchParams(location.search).has('nogov');
function withBackend(url) {
  if ((!BACKEND && !NOGOV) || !url) return url;
  try { const u = new URL(url, location.href); if (u.pathname !== STAGE || (BACKEND ? u.searchParams.has('backend') : u.searchParams.has('nogov'))) return url; if (BACKEND) u.searchParams.set('backend', BACKEND); if (NOGOV) u.searchParams.set('nogov', ''); return u.origin === location.origin ? u.pathname + u.search + u.hash : u.href; } catch { return url; }
}
function load(text, keepFile = false) {
  const url = withBackend(normalise(text));
  if (!url) return;
  S.url = url; S.page = null; S.origin = '*'; S.fresh = true; S.booted = false; S.project = null;
  $('address').hidden = isStage();
  if (!isStage()) showSize(bare()); // a page of your own is as it was made: in its own pixels, until you choose otherwise
  $('graphpane').hidden = $('split').hidden = $('nodefloat').hidden = $('pinfloat').hidden = $('viewing').hidden = true;
  if (!keepFile) { S.handle = null; S.fileName = ''; stops.clear(); }
  $('url').value = url;
  panel.hidden = true;
  if (earlyHeld() && !isStage()) earlyGone(true); // (a page of its own: the still was of the canvas)
  showNote(earlyHeld() ? '' : '<h1>Loading…</h1>');
  frame.allow = ownPage(url) ? 'microphone; camera; midi; autoplay' : 'autoplay';
  frame.classList.toggle('own', !isStage()); // white behind a page of your own, as a browser has it; the canvas page paints its own dark
  frame.src = url;
}

// Pages that answered before, newest first. An address is only remembered
// once its page has answered, so a wrong one never comes back by itself.
// (Until 30 Dec 2026 they were kept under "bbops-live-studio:recent", which the palette of graph.js also used for the
// node types added last: the addresses in it are taken over once, the names of node types left to the palette.)
const RECENT = 'bbops-live-studio:pages', SHARED_BEFORE = 'bbops-live-studio:recent';
const isAddress = (u) => typeof u === 'string' && /[/.:]/.test(u);
const recent = () => {
  try {
    const kept = localStorage.getItem(RECENT);
    if (kept !== null) return (JSON.parse(kept) || []).filter(isAddress);
    return (JSON.parse(localStorage.getItem(SHARED_BEFORE)) || []).filter(isAddress).slice(0, 6);
  } catch { return []; }
};
function remember(url) {
  if (isStage()) { history.replaceState(null, '', location.pathname); return; }
  try { localStorage.setItem(RECENT, JSON.stringify([url, ...recent().filter((u) => u !== url)].slice(0, 6))); } catch {} // (storage full or blocked: the page still opens)
  history.replaceState(null, '', '?page=' + encodeURIComponent(url));
}
// The way back to a page, shown on the start screen and when a page fails.
// back: the start screen was asked from a canvas. The stage keeps that canvas, so its button says it goes back to it.
function choices(back = false) {
  const link = (u) => `<button type="button" data-load="${escapeHtml(u)}">${escapeHtml(u)}</button>`;
  const seen = recent(), examples = ['/runtime/demo/', '/runtime/demo/minimal.html'].filter((u) => !seen.includes(u));
  return '<p><button type="button" class="primary" data-load="' + STAGE + '">' + (back ? 'Back to the canvas' : 'Empty canvas') + '</button></p>' +
    '<p>Or drop a preset file (<code>*.live.json</code>) anywhere on this screen, or type the address of a page of your own in the bar above.</p>' +
    (seen.length ? `<h2>Pages you opened before</h2><div class="pick">${seen.map(link).join('')}</div>` : '') +
    (examples.length ? `<h2>Examples</h2><div class="pick">${examples.map(link).join('')}</div>` : '');
}
function startScreen() {
  const back = isStage();
  S.url = ''; S.page = null; frame.removeAttribute('src'); panel.hidden = true;
  $('topbar').hidden = $('timeline').hidden = $('graphpane').hidden = $('split').hidden = $('nodefloat').hidden = $('pinfloat').hidden = $('viewing').hidden = true; dockShown();
  $('address').hidden = false;
  clearInterval(helloTimer);
  // From a canvas, the start screen is a step in the history: the Back of the browser brings the canvas back.
  // (after the frame let go of its page: that is a step of the frame in the history too, and Back would undo only that)
  if (back) { let done = false; const push = () => { if (done || S.url) return; done = true; history.pushState({ start: true }, '', location.pathname); }; frame.addEventListener('load', push, { once: true }); setTimeout(push, 400); }
  else history.replaceState(null, '', location.pathname);
  showNote('<h1>Start</h1>' + choices(back));
}
// A hand on the studio (not on the canvas: the page sees that itself) is told to the page, at most twice a second: a
// first visit that finds this device too slow waits with its build for the Web level until the hand is still (index.js actedAt).
{ let told = 0; const acting = () => { const now = performance.now(); if (now - told > 500 && S.page?.mounted) { told = now; say('acting'); } }; for (const t of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(t, acting, { capture: true, passive: true }); }
addEventListener('popstate', () => { if (!S.url && !history.state?.start) load(STAGE); });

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

// A note for after the next canvas is built (a canvas that is built clears the note).
const takeTold = () => { const t = S.told || ''; S.told = ''; return t; };
function showNote(html, soft = false) { if (html && earlyHeld()) earlyGone(true); note.className = 'note' + (soft ? ' soft' : ''); note.innerHTML = html; }

let heardLibrary = null;
window.addEventListener('message', (e) => {
  if (e.source !== frame.contentWindow) return;
  const m = e.data;
  switch (m?.bbopsLive) {
    case 'state': // (the page sends its library once; a studio that did not hear it asks for all of it again)
      if (m.library) heardLibrary = m.library; else if (m.sameLibrary) { if (!heardLibrary) { say('hello'); break; } m.library = heardLibrary; }
      onState(m, e.origin); break;
    case 'stats': onStats(m); break;
    case 'stopped': stops.heard(m); break; // (stop here: stops.js)
    case 'vars': context.values(m.values); break; // (the values of the project as they are now: runtime/src/studio.js)
    case 'signals': S.signals = m; context.signals(m); editor?.signals?.(m); if (S.clock?.paused) drawClock(); break; // (what the Directors and Events did: runtime/src/studio.js)
    case 'masks': if (masksAsked) { S.masksNow = m.layouts; gizmos.follow(); } break;
    case 'roles': S.roles = m.roles; drawRoles(); drawExamples(); break;
    case 'error':
      S.building = false;
      // The build that put in the switch of the view camera could not be made: the work runs on as it was, and the view
      // camera builds a copy when it moves, as without the switch.
      if (S.lookQuiet) S.lookQuiet = false; // (the quiet build of the first material: what is wrong is shown as for any build)
      if (S.viewUpgrading) { S.viewUpgrading = false; viewUpgraded = false; viewRefused = true; console.warn('bbops live: the view camera stays without live numbers:', m.message); break; }
      if (viewFirstSent) { const again = viewFirstSent; viewFirstSent = null; viewUpgraded = false; viewRefused = true; console.warn('bbops live: the view camera stays without live numbers:', m.message); S.building = true; say('mount', again); break; } // (the same without the switch put in by the studio)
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
    case 'together': reader.heardTogether(m); break;
    case 'spot': reader.heardSpot(m); break;
    case 'driven': drives.heard(m); keys.follow(true); break;
    case 'sounds': sounds.heard(m); drives.paint(); followTempo(); keys.draw(); break;
    case 'take': tookTake(m); break;
    case 'meshfile': gotMeshFile(m); break;
    case 'takerec': tookTakeRec(m); break;
    case 'tracked': tracked(m); break;
    case 'midi': learnMidi(m); break;
    case 'livesound': sounds.heardLive(m); context.paint(); drives.paint(); break;
    case 'nav': if (navEaten) { if (m.phase === 'end') navEaten = false; break; } gizmos.nav(navAt(m)); break;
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

// The handles on the canvas after the graph was drawn: in the next picture, so the sizes they read are laid out once with
// the new cards instead of at once, in the same task (an example drew its cards and then laid out the whole studio for the
// gizmos: 40 ms more at 4x, tools/editorcalm.mjs).
let gizmosAsked = false;
function gizmosSoon() { if (gizmosAsked) return; gizmosAsked = true; requestAnimationFrame(() => { gizmosAsked = false; gizmos.draw(); }); }
function onState(m, origin) {
  S.origin = origin;
  if (!m.mounted) {
    showNote('<h1>Waiting for the page to start bbops live…</h1><p>The script is there, but <code>mount()</code> has not been called yet.</p>');
    return;
  }
  if (m.library) { declareAfter(m.library); declareIcons(m.library); } // (what a node says about itself: its usual next steps and its drawing)
  if (m.library && !S.arranged) { S.arranged = true; arrangeExamples(EXAMPLES, m.library); } // (the examples lie as the Lay out button would put them; once: a page that
  // loads again sends its library again, and every example was laid out anew, 40 ms at 4x)
  // The empty canvas has just loaded: put the graph on it that was last made
  // here, or the one to start from. Its answer is then the fresh state.
  // straight: an example by its address is sent to the page from this very answer, not after a held canvas of its own and
  // the answer to that: its build begins a round trip and a drawing of the editor sooner (fix B, plan/speed-top10-31-dec-2026.md).
  let straight = false;
  if (S.fresh && !S.booted && !S.pending && isStage() && m.library) {
    if (!keptRead) { bootRead.then(() => { if (!S.booted) onState(m, origin); }); return; } // (it is read from IndexedDB)
    S.booted = true; S.origin = origin; S.graph = null;
    const mine = savedCanvas(), mineSign = mine ? signOf(mine) : '', first = fineByDefault(ownLine(mine || structuredClone(EXAMPLES.rings.graph))), kept = mine && keptProject(first);
    S.project = kept ? kept.p : null; S.comp = kept ? kept.comp : '';
    if (!mine) { if (S.size === 'fit') steady('x1080'); S.project = readProject({ graph: first }); S.comp = S.project.main; if (S.size !== 'fit') S.project = setFormat(S.project, S.comp, S.size); S.wasFit = false; }
    else if (kept && compOf(kept.p, kept.comp).format === 'x1080') { showSize('x1080'); S.wasFit = false; } // (back from a page of your own)
    // An example that the address opens right after this is the only graph built: this one is held (its nodes are there,
    // its kernels are not built), so a first visit does not build two graphs one after the other.
    // So is a work in the link (#live=) or a file to follow (?follow=): if that cannot be opened, this one is built after
    // all (buildHeld), and nothing of it is written or lost either way.
    const example = !!S.opening?.startsWith('example/') && !!EXAMPLES[S.opening.slice(8)];
    const opens = example || !!S.sharing || !!S.following;
    S.heldStart = opens && !example;
    // The canvas kept here shows the still of it that was taken last (snapshot.js), if that still is of this same graph.
    if (!opens && mine && snapNow?.sign === mineSign) S.posterNext = URL.createObjectURL(snapNow.blob);
    else if (!opens && !mine) S.posterNext = 'demos/posters/rings.webp'; // (the example it starts with: studioposter.js showed it already)
    if (example) straight = true; // (this answer is taken as that of the empty canvas, and the example goes out from it: below)
    else {
      say('mount', { floor: UI.floor, graph: first, quality: 'auto', ...(opens ? { held: true } : null) });
      if (!opens) offerKept(); // (another work opens at once: what was kept before is not its business)
      return;
    }
  }
  // The page may tell about its own empty canvas once more while ours is on its way. Taken for the answer, it
  // would be shown, and kept in this browser over the canvas that was there.
  if (S.fresh && S.booted && !S.page && !S.broken && isStage() && !m.answered && !straight) return;
  const quiet = (S.viewUpgrading || S.lookQuiet) && !!m.graph; // (the answer to the quiet build of the switch: nothing else changed)
  S.page = m; S.building = false; S.viewUpgrading = false; S.lookQuiet = false; viewFirstSent = null;
  // The answer to the quiet build that put in the switch of the view camera (viewSoon): the graph, its panels and its
  // errors are what they were, so only what the page now holds is taken. Drawing every panel again held the picture,
  // which runs in this same thread, for a moment.
  if (quiet) {
    S.paused = !!m.paused; S.clock = { frame: m.frame || 0, at: performance.now(), paused: !!m.paused }; S.values = { ...m.values };
    stops.again(); editor?.setMemory(m.memory || null); editor?.setMoves(m.moves || null, m.built); motion.again(); reader.again();
    queueMicrotask(() => sendView());
    return;
  }
  navPlain = null; queueMicrotask(sayNavPlain); queueMicrotask(() => sendView());
  if (viewAssumed && viewCam?.active && !viewLiveNow()) { viewAssumed = false; queueMicrotask(() => sendGraph()); } else viewSoon(); // (the page could not take the view as live numbers) // (a page that was built again knows nothing yet)
  S.paused = !!m.paused;
  S.clock = { frame: m.frame || 0, at: performance.now(), paused: !!m.paused };
  S.seeking = null;
  S.values = { ...m.values };
  // Nodes: the page says which nodes its runtime knows; the editor draws those.
  if (m.library && !editor) editor = createEditor($('graph'), { library: m.library, onChange: graphChanged, onSelect: chosen, onDraw: () => { placeFloat(); gizmosSoon(); drives.paint(); drawPath(); modelStrip.draw(); modelVariants.draw(); liveRoom?.redraw(); blankAsk(); }, onWire: inspectWire, onPeek: peekOutput, onDim: dimInput, onWave: (...a) => drives.view(...a), onPath: () => { drawPath(); modelStrip.draw(); if (S.page) drawNodePanel(); shelves.draw(); }, onLibrary: (q) => shelves.toggle(q), onNew: styleNew, starts: startsHere, stopMark: (s) => stops.marks(s), tools: editorTools, commands: studioCommands });
  stops.again(); editor?.setMemory(m.graph ? m.memory || null : null); editor?.setMoves(m.graph ? m.moves || null : null, m.built); S.memory = m.graph ? (m.memory || []).length > 0 : false; $('t-fromstart').hidden = !S.memory; // (the marks on what keeps something from step to step)
  const wasGraph = S.mode === 'graph';
  S.mode = m.graph && editor ? 'graph' : 'feature';
  if (S.drawer === undefined || (S.mode === 'graph') !== wasGraph) S.drawer = S.mode !== 'graph'; // a built-in feature has its parameters in the drawer
  syncLayout();
  $('timeline').hidden = false; $('topbar').hidden = false; dockShown();
  say('previews', { on: S.mode === 'graph' && UI.thumbs && UI.graph });
  say('viewport', { mode: lightMode() }); drawLightMode();
  motion.again();
  say('timing', { on: !!UI.load }); if (masksAsked) say('masks', { on: true }); reader.again();
  if (S.mode === 'graph' && (S.fresh || !S.graph || !wasGraph)) {
    // The page came with a graph of its own (a preset made with nodes).
    S.graph = S.broken?.graph || structuredClone(m.graph); delete S.graph.viewLive; // (the switch of the view camera is the studio's, never the work's)
    delete S.graph.viewLive; // (the studio's, never the work's)
    if (!S.project && m.style) { S.project = readProject({ graph: S.graph, style: m.style }); S.comp = S.project.main; }
    S.pin = null; context.clear(); motion?.clear(); editor.set(S.graph);
    past.list = []; past.at = -1; pushHistory();
  }
  if (S.broken) { S.stuck = S.broken.why; S.stuckHead = ''; S.stuckNodes = S.broken.nodes || []; S.broken = null; } // stays until the graph changes
  if (S.mode === 'graph') {
    S.problems = [];
    showErrors();
  }
  if (m.wrong?.length || m.backend === 'none' || S.stuck) editorNow(); // (a page that will not draw it: the graph at once)
  if (S.fresh) remember(S.url);
  if (S.fresh && S.pending) {
    // A preset was dropped before its page was there: apply it now.
    const { p, name } = S.pending; S.pending = null;
    applyPreset(p, name);
    return;
  }
  S.pending = null;
  if (S.rooming && S.mode === 'graph' && editor) { const code = S.rooming; S.rooming = null; history.replaceState(null, '', location.pathname + location.search); setTimeout(() => liveRoom.join(code)); } // (#room=: a live room)
  if (S.sharing && S.mode === 'graph' && editor) { const code = S.sharing; S.sharing = null; setTimeout(() => openShared(code)); } // (#live=: a work in the link)
  if (S.fresh && S.following && S.mode === 'graph' && editor) { const address = S.following; S.following = null; setTimeout(() => followAddress(address)); } // (?follow=: the file of an agent)
  const before = straight ? presetText() : null; // (what counts as unsaved stays as it was: measured against the canvas before)
  if (S.fresh && S.opening && S.mode === 'graph' && editor) { // (once, after the first canvas: what the address asked for)
    const pick = openingOf(S.opening, S.page.library);
    const key = S.opening.startsWith('example/') ? S.opening.slice(8) : '';
    if (pick) window.bbCount?.(S.opening.startsWith('example/') ? S.opening : 'open/' + S.opening);
    S.opening = null;
    history.replaceState(null, '', location.pathname + location.search.replace(/[?&]open=[^&]*/, '').replace(/^&/, '?') + location.hash);
    if (pick && straight) openStart(pick, key, true); // (the graph goes to the page before the editor draws it)
    else if (pick) setTimeout(() => openStart(pick, key));
  }
  if (S.fresh) { S.fresh = false; S.baseline = before ?? presetText(); if (S.mode === 'graph') assets.check(true); }
  showNote(m.backend === 'none'
    ? (S.mode === 'graph' ? '' : '<p><b>No WebGPU and no WebGL2 here.</b> The page runs without the live layer, so there is nothing to see. ' + escapeHtml((m.tried || []).join('; ')) + '</p>')
    : takeTold(), true);
  const freshGraph = S.mode === 'graph' && (!wasGraph || $('graphpane').hidden);
  syncLayout(); showViewing();
  if (freshGraph) editor.fit(); // now that the graph has its real size
  // With nodes open the panel belongs to the selected node: fold the roles away once.
  if ((S.mode === 'graph') !== wasGraph) $('roles-block').open = S.mode !== 'graph';
  $('roles-block').hidden = isStage() && !S.roles.length;
  drawSetup(); drawParams(); drawExport(); renders.draw(); drawLine(); keys.draw();
  // Leave the node panel alone while someone is typing in it (code, a number).
  if (!panels.some((p) => $(p).contains($(p).ownerDocument.activeElement) || $(p).querySelector('.dragging'))) drawNodePanel(); // a slider in use keeps the pointer
}

// ------------------------------------------------------------------- load
// What the project is made for sets the budget of a frame; the load says how
// the frame time compares and, from the kernels, which nodes take the work.
// Render has no budget: a frame may take seconds there.
const BUDGET = { low: 1000 / 60, high: 1000 / 60, ultra: null };
const TARGET = { low: 'Web', high: 'Screen', ultra: 'Render' };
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
  editor?.setBuild(on ? m.built?.nodes || null : null);
  editor?.setCooks(m.cooks || [], !!on); // (the cooked mesh nodes and the bakes: cooking now, how many triangles, live or baked)
  if (!on) return;
  const budget = BUDGET[m.quality] ?? null, ms = m.ms;
  const running = m.fps > 0;
  $('l-frame').textContent = running ? `${ms.toFixed(1)} ms` : '';
  $('l-budget').textContent = `${TARGET[m.quality] || m.quality}: ` + (running ? `${ms.toFixed(1)} ms a frame` : 'no frames (paused or still)') + (budget ? ` of ${budget.toFixed(1)} ms` : ' · no budget, a frame may take seconds') + (card ? ` · video card ${card.toFixed(2)} ms${m.warm ? ' (warm)' : running ? ' (resting between frames)' : ''}` : '')
    // Past realtime (graph/live.js): on Web they are held at the bound, on Screen they run in full and may not keep up, on Render they play fast.
    + (S.page?.beyond ? ` · ${S.page.beyond.nodes.length} past realtime (amber): ${m.quality === 'low' ? 'held at their live bound' : m.quality === 'ultra' ? (S.page.beyond.proxied ? 'played fast at their bound, rendered in full' : 'played in full') : 'played in full, it may not keep up'}` : '');
  // How long the kernels took to build (cost.js built): the wait before the first picture, on this backend.
  const bt = m.built;
  if (bt?.total >= 1) $('l-budget').textContent += ` · built in ${buildSaid(bt.wait || bt.total)} on ${m.backend === 'webgl2' ? 'WebGL2' : 'WebGPU'}` + (bt.kept ? ` (${bt.kept} of ${bt.count} kernels kept from before)` : '');
  $('l-budget').title = card ? 'Measured on the video card, for the picture alone: without the small pictures on the nodes. The list says the heaviest passes, with the node and its part.' + (m.warm ? ` Measured warm: ${m.warm} steps back to back while paused, then back to this step.` : ' While it plays a fast card rests between frames and starts each at a lower clock, so these times are higher than the work itself. Pause: a moment later they are measured warm.') : 'The shares of the nodes are a guess from their kernels.';
  const fill = $('l-fill');
  fill.style.width = budget && running ? Math.min(100, (ms / (budget * 2)) * 100) + '%' : '0';
  fill.className = budget && running ? (ms <= budget * 1.1 ? '' : ms <= budget * 1.6 ? 'warn' : 'over') : '';
  $('l-meter').style.opacity = budget ? 1 : 0.35;
  $('l-meter').title = 'The time between two frames against the budget of the target. It cannot read lower than the refresh of the screen; the white mark is the budget.';
  // Measured: the heaviest passes on the video card, each with its node and what part of it (Shade, bounce light).
  const passes = card && m.load?.passes?.length ? m.load.passes.filter((x) => x.ms >= 0.005).slice(0, 5) : null;
  if (passes) {
    const most = passes[0].ms || 1;
    $('l-top').replaceChildren(...passes.map((x) => {
      const owner = x.node ? driveOwner(x.node) : null;
      const b = el('button', { type: 'button', title: (owner ? 'Select this node. ' : '') + `Measured on the video card: ${x.passes} pass${x.passes > 1 ? 'es' : ''}.` + (x.inside?.length ? ' The nodes inside are worked out in the same kernel; they are named by a guess of their part.' : '') + (owner ? sizeText(m.load?.sizes?.[x.node]) : '') }, (owner ? nodeName(x.node) : 'Output') + (x.part ? ', ' + x.part : '') + (x.inside?.length ? ` (with ${x.inside.map((id) => nodeName(id)).join(', ')} inside)` : ''), el('i', { textContent: x.ms.toFixed(2) + ' ms' }));
      b.firstElementChild.style.setProperty('--hue', String(210 - 210 * (x.ms / most)));
      if (owner) b.onclick = () => editor?.focus(x.node);
      return b;
    }), ...buildRow(bt));
    return;
  }
  const max = top[0]?.[1] || 1;
  $('l-top').replaceChildren(...top.map(([id, v]) => {
    const b = el('button', { type: 'button', title: 'Select this node' + sizeText(m.load?.sizes?.[id]) }, nodeName(id), el('i', { textContent: card ? (v * card).toFixed(2) + ' ms' : Math.round(v * 100) + '%' }));
    b.firstElementChild.style.setProperty('--hue', String(210 - 210 * (v / max)));
    b.onclick = () => editor?.focus(id);
    return b;
  }), ...buildRow(m.built));
}
const buildSaid = (ms) => (ms >= 1000 ? (ms / 1000).toFixed(ms >= 10000 ? 0 : 1) + ' s' : Math.round(ms) + ' ms');
// The kernel that took longest to build, beside the heaviest nodes: with its node, and the nodes it holds as well.
function buildRow(bt) {
  const x = bt?.top?.[0];
  if (!x || !(x.ms >= 50)) return [];
  const owner = x.node ? driveOwner(x.node) : null;
  const b = el('button', { type: 'button', className: 'lbuild', title: `Longest to build: what this kernel added to the wait before the first picture (the browser builds several side by side; these times add up to the whole wait).${x.inside?.length ? ' One kernel holds the nodes named in it.' : ''}${owner ? ' Click to select the node.' : ''}` },
    'Slowest to build: ' + (owner ? nodeName(x.node) : 'Output') + (x.part && x.part !== 'the picture' ? ', ' + x.part : '') + (x.inside?.length ? ` (with ${x.inside.map((id) => nodeName(id)).join(', ')} inside)` : ''), el('i', { textContent: buildSaid(x.ms) }));
  if (owner) b.onclick = () => editor?.focus(x.node);
  return [b];
}
$('b-load').onclick = () => { UI.load = !UI.load; $('b-load').classList.toggle('on', UI.load); keepUI(); say('timing', { on: !!UI.load }); if (S.lastStats) drawLoad(S.lastStats); else $('loadbar').hidden = !UI.load; };

// ------------------------------------------------------------ wire inspector
// A selected wire is inspected: the page sends the numbers that run through it.
// With Inspect open in the context panel that follows a selected node as well, and holds what you pinned.
const reader = createReader((list) => say('inspect', { list }), (ask) => say('together', ask));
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
// The trackers without a model (runtime/src/graph/pixeltrackers.js). placing: the Point Tracker whose points are put in the
// picture by clicks. toTrack: the node that waits for its track.
let placing = null, toTrack = null;
const trackerNow = (id) => S.lastStats?.models?.find((m) => m.pixels && editor.flatOf(id).includes(m.node));
function askTracker(id, what) {
  const s = trackerNow(id); if (!s) return;
  if (what !== 'stop') toTrack = { node: editor.graph.nodes[id], id: s.node };
  if (what === 'track' || what === 'take') setPlacing(null);
  say('tracker', { id: s.node, what });
}
// A MIDI In with "learn" on takes the next control that moves: its kind, number and channel, and learn goes off again.
function learnMidi(m) {
  if (!editor || S.mode !== 'graph' || editor.level?.locked) return;
  const learning = Object.entries(editor.graph?.nodes || {}).filter(([, n]) => ['midiin', 'mididevice'].includes(n.type) && n.params?.learn === 'on' && (n.type === 'midiin' || m.kind === 'cc'));
  if (!learning.length) return;
  for (const [, n] of learning) { n.params = { ...n.params, ...(n.type === 'midiin' ? { kind: m.kind, control: m.control } : { first: m.control }), channel: m.channel }; delete n.params.learn; }
  pushHistory(); sendGraph(); drawExport(); drawNodePanel();
}
function tracked(m) {
  const t = toTrack; if (!t || t.id !== m.id) return;
  toTrack = null;
  if (m.wrong) { console.warn('bbops live: ' + m.wrong); return; }
  if (m.text) keepTrack(t.node, m.text);
}
function keepTrack(node, text) {
  node.params = { ...node.params, track: text };
  if (!text) delete node.params.track;
  pushHistory(); sendGraph(); drawExport(); drawNodePanel();
}
function setPlacing(id) {
  if (placing === id) return;
  placing = id;
  const s = id && trackerNow(id);
  if (id && !s?.live && !S.paused) say('pause', { on: true }); // (a detail that stands still can be clicked)
  gizmos.draw(); drawTracks();
}
// The points of a Point Tracker after a click, a drag or a double-click: another list is another graph, and an old track goes.
function setPlaces(id, change) {
  const node = editor.graph.nodes[id], s = trackerNow(id), list = change(readPlaces(node.params?.places), s?.step ?? Math.floor(frameNow()));
  if (!list) return;
  node.params = { ...node.params, places: writePlaces(list) };
  delete node.params.track;
  pushHistory(); sendGraph(); drawExport(); drawNodePanel();
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && placing) { e.stopPropagation(); setPlacing(null); } }, true);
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
// "Stop here" (stops.js): what the clock stops on, by the ids of the flat graph. The page keeps it over a new build.
const stops = createStops({ say: (t, d) => say(t, d), level: () => editor && ({ g: editor.graph, prefix: editor.level.prefix }), library: () => S.page?.library || {}, changed: () => { editor?.draw(); context.states(); },
  told: (m) => { const t = $('t-stopped'); t.hidden = false; t.textContent = `stopped at step ${m.frame}`; t.title = `The clock stopped on the step where ${m.kind === 'cue' ? 'a cue fired' : m.kind === 'event' ? 'the Event let one through' : m.kind === 'fire' ? `an event came into "${m.input}"` : `the number passed ${m.value}`}. Play goes on from here`; clearTimeout(t.wait); t.wait = setTimeout(() => { t.hidden = true; }, 6000); } });
const context = createContext({
  host: $('context'), quick: $('wireinspect'), reader, spots,
  // a group clicked in the Inspect card of a mesh: tinted in the picture until it is clicked again (tintNow)
  tint: { now: () => tintPicked, set: (name) => { tintPicked = name; retint(); } },
  // a Poly Extrude with the face numbers of before, from the Inspect card of a mesh: numbered anew ("kept")
  renumber: (id) => { const n = S.graph?.nodes?.[id]; if (!n || n.type !== 'polyextrude') return; n.params = { ...(n.params || {}), numbers: 'kept' }; pushHistory(); sendGraph(); drawNodePanel(); editor.draw(); },
  audio: { sounds, level: () => editor && ({ g: editor.graph, prefix: editor.level.prefix, root: S.graph, path: editor.level.path }), library: () => S.page.library, frame: () => Math.floor(frameNow()), duration: () => seconds(),
    selected: () => editor?.selected, select: (b) => onLevel(b) && editor.select(b.id),
    moveBand: (b, low, high, done) => setBlock(b, { low, high }, done), setCuts: (b, cuts, done) => setBlock(b, { cuts }, done),
    take: (src, on) => { if (on) takeOf = src; say('take', { id: src.flat, on }); },
    addBand: (src, low, high) => onLevel(src) && editor.addBehind(src.id, 'audio', 'band', 'audio', { low, high }) },
  pick(view) { if (view) { UI.graph = true; UI.view = view; } UI.library = !!view; keepUI(); syncLayout(); },
  summary: { editor: () => editor, library: () => S.page?.library || {}, spot: createSpot($('gizmos'), { frame: () => box.getBoundingClientRect(), visible: () => S.mode === 'graph' && !!S.graph && !UI.play }) },
  letGo: () => editor?.deselectWire(), go: (flat) => flat && editor?.goToFlat(flat[0]),
  // The strip at the timeline: Motion is a view of this panel too, but it lies above the line and shares its ruler.
  strip: { open: () => !!UI.motion, toggle: () => motion.toggle() },
  // The States view (states.js): a Director as boxes and arrows. It writes only the lines of its cues.
  states: {
    level: () => editor && ({ g: editor.graph, prefix: editor.level.prefix }), library: () => S.page?.library || {},
    select: (id) => editor?.select(id),
    // Stop here (stops.js): a cue of a Director, and the row in the Inspect card of a wire.
    stopCue: (flat, k, comp) => stops.cue(flat, k, comp), stopsOn: (flat, k, comp) => stops.has({ kind: 'cue', node: flat, cue: k, ...(comp ? { comp } : null) }),
    // (the comp a Comp node on this level shows: its Directors are in the States view too)
    compOf: (id) => { const n = editor?.graph.nodes[id]; return n?.type === 'comp' ? compFor(project().comps, n.params?.comp) : null; }, stopRow: (s) => { const a = stops.ui(s), b = talkRow(s); if (!a || !b) return a || b; const d = document.createElement('div'); d.append(a, b); return d; },
    setCues(id, text) { const n = editor?.graph.nodes[id]; if (!n || editor.level.locked) return; (n.params ||= {}).cues = text; pushHistory(); sendGraph(); drawNodePanel(); editor.draw(); },
    // A state across the followers of a Director (edit.js): the nodes it drives, put on one of its states, or kept there.
    followers: (id) => (editor ? followersOf(editor.graph, id).map((f) => ({ id: f, title: editor.graph.nodes[f].name || S.page?.library?.[editor.graph.nodes[f].type]?.title || f })) : []),
    goFollowers(id, j) { if (!editor || editor.level.locked) return 0; const n = goDirectorState({ g: editor.graph, library: S.page.library, locked: false }, id, j).length; if (n) { pushHistory(); sendGraph(); drawNodePanel(); editor.draw(); } return n; },
    saveFollowers(id, j) {
      if (!editor || editor.level.locked) return 0;
      const nowOf = (f) => Object.fromEntries(differing(editor.graph.nodes[f]).map((k) => [k, keys.value(aim(f, k))]));
      const n = saveDirectorState({ g: editor.graph, library: S.page.library, locked: false }, id, j, nowOf).length;
      if (n) { pushHistory(); sendGraph(); drawNodePanel(); editor.draw(); }
      return n;
    },
  },
  // The Values view (values.js): the values of the project, kept in the graph the page plays.
  values: {
    graph: () => S.graph, locked: () => !S.graph || !!editor?.level?.locked,
    write(list) { if (!S.graph) return; if (list) S.graph.vars = list; else delete S.graph.vars; pushHistory(); sendGraph(); context.valuesChanged(); },
  },
});
// Who sends and who listens by the name of an Event Out or a Page In, in the whole project (event.js): an Event Out is heard
// by every Page In of that name, in this comp and in the comps a Comp node shows.
function talkRow(s) {
  const l = editor?.level, id = s?.flat?.[0];
  if (!l || !id?.startsWith(l.prefix)) return null;
  const n = editor.graph?.nodes[id.slice(l.prefix.length)];
  if (!n || !['eventout', 'pagein'].includes(n.type)) return null;
  const name = String(n.params?.name ?? (n.type === 'eventout' ? 'event' : 'scene'));
  const p = project(), here = p.comps.find((c) => c.id === S.comp);
  const comps = p.comps.map((c) => (c.id === S.comp ? { ...c, graph: S.graph } : c));
  const t = talkOf({}, comps)[name] || { send: [], listen: [] };
  const who = (list) => list.map((x) => (x.comp === (here?.name || here?.id) ? `${x.node} (here)` : `${x.node} in ${x.comp}`)).join(', ') || 'nobody';
  const row = document.createElement('p');
  row.className = 'istop talk';
  row.textContent = `"${name}": sent by ${who(t.send)}; heard by ${who(t.listen)}. A Page In hears an Event Out of the same name one step later (four more from the video card).`;
  return row;
}
// What sits in a menu of the bar is found by its name in the Tab search too (graph.js, "In the studio"): the button
// itself is pressed, so it does what a click there does.
function studioCommands() {
  const WHERE = { 'd-more': 'More', 'd-file': 'File', 'd-cam': 'View', 'd-full': 'Full screen' };
  return [['b-style', 'Style of the project', 'style colours colors type fonts space theme brand palette'], ['b-renders', 'Renders', 'render export film movie video picture sequence'],
    ['g-library', 'Library', 'library nodes browse'], ['g-projects', 'Projects', 'projects my work open recent'], ['g-saveas', 'Save as', 'save as new file download'], ['layouts', 'Picture beside the graph', 'layout split side by side beside picture graph'], ['b-keys', 'Keys and mouse', 'keys shortcuts hotkeys mouse help keyboard'], ['g-share', 'Share a link', 'share link send url'], ['g-kept', 'Versions kept in this browser', 'versions history kept restore backup'],
    ['g-perpixel', 'Read fields per pixel', 'field per pixel map mapping falloff middle one number each'], ['g-assets', 'Files of the project', 'files package zip assets missing collect'], ['b-compare', 'Compare with a held picture', 'compare hold'], ['b-pick', 'Colour under the mouse', 'colour color pick picker eyedropper'],
    ['b-wall', 'All formats side by side', 'formats wall sizes'], ['b-floor', 'Floor grid', 'floor grid'], ['b-vp-viewport', 'Viewport light', 'viewport fast light workbench solid matcap clay preview shading'], ['b-vp-auto', 'Auto light', 'auto viewport lighter fast faster light hand moving drag orbit quality pixels'], ['b-vp-full', 'Full light', 'full light rays render quality shading'], ['b-full', 'Present', 'full screen fullscreen presentation present picture only canvas only'], ['b-zen', 'Full studio', 'full screen zen fullscreen'],
    ['b-player', 'Open in Player', 'player window show'], ['b-web', 'Export for web', 'export web zip site embed']]
    .map(([id, title, words]) => { const b = $(id); return b && { title, words, help: b.title, where: WHERE[b.closest('.drop2')?.id] || 'studio', off: b.hidden || b.disabled, run: () => b.click() }; }).filter(Boolean);
}
// Mesh Out (graph/meshout.js): the page makes the file, the studio saves it where you say.
const meshAsked = []; // (the asks that wait for their file, oldest first: the page answers them in turn)
function askMeshFile(id, extra = {}) {
  const n = editor?.graph?.nodes?.[id];
  if (isModel(n)) return modelMeshFile(n, extra);
  say('meshfile', { id: editor.level.prefix + id, ask: { ...(n?.params || {}), ...extra } });
  return new Promise((done) => { meshAsked.push(done); });
}
// The answer of the page (or of a Model made off screen: done is its own): saved where you say.
async function gotMeshFile(m, done = meshAsked.shift()) {
  if (m.wrong || !m.file) { done?.(false); alert('The mesh file could not be made: ' + (m.wrong || 'nothing came back')); return; }
  done?.(true);
  const { bytes, name, type } = m.file, blob = new Blob([bytes], { type }), ext = name.split('.').pop();
  try {
    if (window.showSaveFilePicker) { const h = await showSaveFilePicker({ id: 'bbops-live-mesh', suggestedName: name, types: [{ description: ext === 'obj' ? 'OBJ mesh' : 'glTF binary', accept: { [type]: ['.' + ext] } }] }); const w = await h.createWritable(); await w.write(blob); await w.close(); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
// A Model as a file ("Save as GLB" or "Save as OBJ" on it): the Model by itself with a Mesh Out on its mesh (model.js
// modelFileGraph), built off screen on a canvas of the size of this one (a part placed in % of the width is as far out
// as it is seen here), cooked, and written as a Mesh Out writes it: 1 cm of the Model is 1 cm in the file.
async function modelMeshFile(n, extra) {
  try { const file = await modelFile(n, extra); await gotMeshFile(file ? { file } : { wrong: 'its mesh was not made' }, null); return !!file; }
  catch (e) { await gotMeshFile({ wrong: String(e?.message || e) }, null); return false; }
}
// The file itself: { bytes, name, type, triangles, w, h } (w, h: the canvas it was made on). Also for tools/modelasset.mjs.
async function modelFile(n, extra = {}) {
  const { graph, id } = modelFileGraph(n), [w, h] = canvasSize();
  const stage = await openStage({ graph, w, h, ratio: 1, quality: 'high', backend: !S.page || S.page.backend === 'none' ? 'auto' : S.page.backend });
  try {
    const l = stage.live;
    for (let i = 0; i < 600 && (!l.cooks().length || l.cooks().some((k) => k.cooking || !k.tris)); i++) { await l.run(1); await new Promise((r) => setTimeout(r, 25)); }
    const file = await l.meshFile(id, { name: (n.title || 'model').trim() || 'model', ...extra });
    return file && { ...file, w, h };
  } finally { stage.close(); }
}
// Freeze a mesh node (runtime/src/graph/freeze.js): the node with the nodes before it, built off screen at the target
// of now, its mesh read back and kept as a file in this browser (a package takes it along). level: the graph the node
// is in. Gives what the node keeps of it: { src, tris, bytes, sig }. At the start of the timeline: what moves before
// it is frozen as it is there.
async function freezeMesh(level, id, port) {
  const { graph, out, full } = freezeGraph(level, id, port, S.graph), [w, h] = canvasSize(), q = S.lastStats?.quality;
  const stage = await openStage({ graph, w, h, ratio: 1, quality: ['low', 'high', 'ultra'].includes(q) ? q : 'high', backend: !S.page || S.page.backend === 'none' ? 'auto' : S.page.backend });
  try {
    const l = stage.live;
    await l.loaded?.(); // (a model that is still being read)
    await l.run(2); // (a step that is exact waits for every cook before it)
    const got = await l.meshFile(out, { raw: true }), wrong = (l.problems?.() || []).map((p) => p[1] || p.message || '').filter(Boolean)[0];
    if (!got) throw new Error('its mesh was not made');
    const made = frozenFile(got.soup, got.n, full ? got.tex : null);
    if (!made.n) throw new Error(wrong || 'its mesh has no triangles now');
    const file = new File([made.bytes], `${(level.nodes[id].title || id).trim().replace(/[^\w-]+/g, '-') || id}.bbmesh`, { type: 'application/octet-stream' });
    return { src: await keepFile(file), tris: made.n, bytes: file.size, sig: frozenSig(level, id), ...(made.full ? { full: true } : null), ...(wrong ? { note: wrong } : null) };
  } finally { stage.close(); }
}
// What only the studio can do, for the menus of a right click in the graph (graph.js, contextOf).
const editorTools = {
  freeze: (level, id, port) => freezeMesh(level, id, port),
  tell: (text) => alert(text),
  saveMesh: (id, extra) => askMeshFile(id, extra),
  canvasSize: () => canvasSize(), // (the canvas drawn on now: Convert to cm on a Model keeps it where it is there)
  pin: (id) => togglePin(id), pinned: (id) => id === pinHere(),
  // (the graph over the picture: its menu also has the lines of the shapes in the picture, the select, the snap, the dots)
  shapeHere: (cx, cy) => (UI.layout === 'behind' ? pictureItems([0, 0], [cx, cy]).items.filter((it) => /^Select the shape here$|snapping shapes|^Snap shapes|dots of the shapes/.test(it.label) && !it.off) : []),
  picture: (type) => thumbs.cache[type] || '', // (the picture of the library, only when it is made already: a card asks nothing to be drawn)
  help: (id) => { const d = editor?.def(id); if (d) { if (shelves.isOpen) shelves.toggle(); shelves.toggle(d.title); } },
  inspect: (s) => { context.pick('inspect'); inspectWire(s); },
  pinOutput: (s) => { context.pin(s); context.pick('inspect'); },
  stopFor: (s) => { const f = stops.forWire(s); return f && { ...f, on: !!f.item && stops.has(f.item), run: () => stops.toggle(f.item) }; },
};
let wireNow = null;
function inspectWire(w) { wireNow = w; lookAlong(); }
function lookAlong() { context.follow(S.mode !== 'graph' || !editor ? null : wireNow || (editor.selected ? editor.outputOf(editor.selected) : null)); shelves.follow(); }
// The output under the cursor is read the same way, for as long as the cursor is there.
function peekOutput(flat) { if (flat) reader.read('peek', flat, (m) => editor.peeked(m)); else reader.stop('peek'); }
// Over a mask or a field input in the graph: the picture goes dark where that input is 0 (graph.js, dimAt). The page
// reads the output on the wire as a coarse grid; it is laid over the canvas, dark where the number is 0, clear at 1.
const dimmer = Object.assign(document.createElement('canvas'), { className: 'dimmer', hidden: true });
$('gizmos').prepend(dimmer); // (under the handles)
function dimInput(flat) {
  if (!flat) { reader.stop('dim'); dimmer.hidden = true; return; }
  reader.read('dim', flat, (m) => {
    if (!m.picture) { dimmer.hidden = true; return; }
    const { w, h, data } = m.picture, img = new ImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = data[i * 4]; img.data[i * 4 + 3] = Math.round(200 * (1 - Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0)))); }
    if (dimmer.width !== w || dimmer.height !== h) { dimmer.width = w; dimmer.height = h; }
    dimmer.getContext('2d').putImageData(img, 0, 0);
    const r = box.getBoundingClientRect(), host = $('gizmos').getBoundingClientRect(), v = canvasView(), page = m.page || [v.w, v.h];
    // (the grid covers the page; the canvas shows a part of it of v.w by v.h css pixels, from its top left)
    const sx = r.width / v.w, sy = r.height / v.h;
    Object.assign(dimmer.style, { left: r.left - host.left + 'px', top: r.top - host.top + 'px', width: page[0] * sx + 'px', height: page[1] * sy + 'px' });
    dimmer.hidden = false;
  });
}

// ------------------------------------------------------------------- panel
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// How fine the surface of the Work Light is (viewed): half the grid of the picture, as it was; once the page keeps up
// while a hand works (a picture in under 17.5 ms, not at the Web level) it tries the full grid, one build, and goes back
// to half for good when that is slower than 25 ms. (Full from the start made the stand-in for a weak laptop draw half
// as many pictures, and a turn of the view built nothing that could notice.)
let workGridNow = 'half', workTried = false, workAt = 0; // (workAt: when it went full; judged 3 s later, past the build)
const workGrid = () => (S.lastStats?.quality === 'web' ? 'half' : workGridNow);
function onStats(m) {
  if (!S.page) return;
  if (m.working && m.ms > 0 && modelOpen() && !S.building && m.quality !== 'web') {
    if (workGridNow === 'half' && !workTried && m.ms < 17.5) { workGridNow = 'full'; workTried = true; workAt = performance.now(); sendGraph(); }
    else if (workGridNow === 'full' && performance.now() - workAt > 3000 && m.ms > 25) { workGridNow = 'half'; sendGraph(); }
  }
  { const t = screenNow(); if (tallWas !== null && t !== tallWas && editor?.selected) drawNodePanel(); tallWas = t; }
  const was = S.lastStats;
  S.lastStats = m;
  if (m.shownAs !== was?.shownAs) drawLightMode();
  if (S.mode === 'graph' && JSON.stringify(m.models || []) !== JSON.stringify(was?.models || [])) { drawModels(); drawTracks(); if (editor?.selected && editor.def(editor.selected)?.gizmo?.kind === 'places' && !gizmos.busy) gizmos.draw(); }
  if (S.mode === 'graph' && JSON.stringify(m.problems || []) !== JSON.stringify(S.problems || [])) { S.problems = m.problems || []; showErrors(); }
  else if (S.mode === 'graph' && (JSON.stringify(m.keepable || []) !== JSON.stringify(was?.keepable || []) || JSON.stringify(m.often || []) !== JSON.stringify(was?.often || []))) showErrors(); // (a chain slow to build, or run many times: compile.js keepable, often)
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
  if (S.paused !== !!m.paused) { S.paused = !!m.paused; liveRoom?.timeChanged(); } // (a live room follows the pilot's clock)
  const play = m.paused ? '▶' : '⏸';
  if ($('t-play').textContent !== play) { $('t-play').textContent = play; $('t-play').classList.toggle('on', !!m.paused); }
  // On the way to another time the page passes steps nobody asked to see.
  if (S.seeking !== null && m.frame >= S.seeking && m.frame < S.seeking + 60) S.seeking = null;
  // Unseen on its way to the start of the part that plays: the line waits there.
  S.clock = { frame: S.seeking ?? m.catching ?? (m.frame || 0), at: performance.now(), paused: !!m.paused || !!m.still, stateless: !!m.stateless, catchable: !!m.catchable, held: m.catching != null && S.seeking === null };
  S.cached = m.cached || [];
  // Play: the camera follows its animation again. (A step and the timeline say so themselves: see say() and seek(). The
  // frame is no sign of it: a graph with a Time in it may come back from its copy at another one.)
  if (byEye && !byEye.hand && !S.building && !S.clock.paused) letGo();
  $('t-time').classList.toggle('held', S.clock.held);
  $('home').classList.toggle('paused', S.clock.paused);
  if (S.clock.paused) keys.stopped();
  drawLoad(m); drawLower(); drawProxy(); drawCost();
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
// The size of the ruler, from an observer: drawClock runs every frame, and a clientWidth read there, after the studio
// wrote something, made the browser lay out the whole studio once more in that frame.
let rulerW = ruler.clientWidth, rulerH = ruler.clientHeight;
const says = (e, text) => { if (e.textContent !== text) e.textContent = text; };
function drawClock() {
  const f = Math.floor(frameNow()), t = f / 60;
  says($('t-time'), `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`);
  says($('t-frame'), 'frame ' + f);
  const w = rulerW, h = rulerH, dpr = devicePixelRatio || 1;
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
  // The sim cache: up to where a jump back is quick, and a mark at every kept copy of the simulation.
  if (S.mode === 'graph' && S.cached?.length && t0 === 0) {
    const last = S.cached[S.cached.length - 1];
    c.fillStyle = token('--accent'); c.globalAlpha = 0.45; c.fillRect(x(0), 0, x(last / 60) - x(0), 2); c.globalAlpha = 0.9;
    for (const f of S.cached) c.fillRect(Math.round(x(f / 60)) - 1, 0, 2, 4);
    c.globalAlpha = 1;
  }
  // The steps where a Director's cue fired or an Event let one through (signals): a small lime tick at the top.
  if (S.mode === 'graph' && S.signals?.nodes) {
    c.fillStyle = token('--accent'); c.globalAlpha = 0.85;
    for (const n of Object.values(S.signals.nodes)) for (const f of n.ticks || []) { const px = Math.round(x(f / 60)); if (px >= 0 && px <= w) c.fillRect(px, 0, 1, 7); }
    c.globalAlpha = 1;
  }
  if (ghost != null) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(Math.round(x(ghost)), 0, 1, h); }
  c.fillStyle = token('--playhead'); c.fillRect(Math.round(x(t)) - 1, 0, 2, h);       // the playhead
  c.beginPath(); c.moveTo(x(t) - 5, 0); c.lineTo(x(t) + 5, 0); c.lineTo(x(t), 6); c.fill();
  keys.paint(); keys.follow(); drives.paint();
  for (const p of planes) if (p.isConnected) p.refresh(); else planes.delete(p);
}
(function tick() { if (S.page && !S.clock.paused) { if (S.mode === 'graph') gizmos.follow(); drawClock(); } requestAnimationFrame(tick); })(); // (the gizmos first: they read sizes, the clock writes)
new ResizeObserver(() => { rulerW = ruler.clientWidth; rulerH = ruler.clientHeight; drawClock(); }).observe(ruler);

let seekLate = 0;
function seek(frame, live = false) { // live: a time under a drag, that the page goes to as far as it gets in a frame
  if (!S.page) return;
  letGo(); // the timeline: the camera follows its animation again
  frame = Math.max(0, Math.round(frame));
  const back = frame < S.clock.frame;
  S.seeking = frame;
  S.clock = { ...S.clock, frame, at: performance.now() };
  if (S.mode === 'graph' || !back) say('seek', live ? { frame, live } : { frame });
  else say('mount', { feature: S.page.feature, quality: S.page.qualityAsked, params: currentParams(), seek: frame });
  clearTimeout(seekLate);
  seekLate = setTimeout(() => { S.seeking = null; }, 4000); // the page answers sooner than this, unless it could not
  drawClock();
  liveRoom?.timeChanged();
}
{
  const at = (e) => { const r = ruler.getBoundingClientRect(); return pageStart(frameNow() / 60) + Math.min(1, Math.max(0, (e.clientX - r.left - PADX) / (r.width - 2 * PADX))) * seconds(); };
  // A graph without memory shows every time at once: the picture goes along with the drag. One with memory goes along
  // too where its steps can be taken unseen (catchable): the page gets there as far as a frame allows, and on.
  let asked = 0;
  const along = () => S.clock.stateless || (S.clock.catchable && S.mode === 'graph');
  const scrub = () => { if (along() && !asked) asked = requestAnimationFrame(() => { asked = 0; if (ghost != null) seek(ghost * 60, !S.clock.stateless); }); };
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
  // A right click on the line: go there, the part that plays, the loop (studio/menu.js). It does not move the time itself.
  onMenu(ruler, (e) => {
    if (!S.page) return null;
    const f = Math.round(at(e) * 60), end = Math.round(seconds() * 60), part = range(), graph = S.mode === 'graph' && !!S.graph;
    const [a, b] = part || [0, end], tell = (s) => `${(s / 60).toFixed(2)} s`;
    return { head: 'Timeline at ' + tell(f), items: [
      { label: 'Go to this time', run: () => seek(f) },
      { sep: true },
      { label: 'Start the part that plays here', title: 'The part that plays again and again begins here', run: () => setRange([f, b]), off: !graph || f > b - LEAST_RANGE },
      { label: 'End the part that plays here', run: () => setRange([a, f]), off: !graph || f < a + LEAST_RANGE },
      { label: 'Play all of it', title: 'No part: the whole length plays', run: () => setRange(null), off: !part },
      { sep: true },
      { label: line().loop ? 'Loop off' : 'Loop', run: () => $('t-loop').click() },
    ] };
  });
  ruler.onpointerdown = (e) => { if (!S.page || e.button === 2) return; ruler.setPointerCapture(e.pointerId); grip = e.button === 0 ? gripAt(e) : null; if (grip) { ruler.focus({ preventScroll: true }); return; } ghost = at(e); scrub(); drawClock(); };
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
    if (e.button === 0 && field.ownerDocument.activeElement === field && !list.hidden) return; // typing: a click places the cursor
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
  drawTake();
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
  plane: (cv, id, node, flat, size) => paintPlane(cv, spaceNow(id, node), { size }),
});
// ---- a Blend Space at this moment (blendspace.js): where its points and its stick are, and what weight every point has.
// What only the page knows (a wire into "pos", points that wander) comes back with the numbers of the Drives.
const cuts = new Map(); // text of points -> what follows from it
const planes = new Set(); // the planes in a panel: they go along with every picture
let trying = null; // the stick under a hand while a wire moves it: { id, x, y }
function spaceNow(id, node = editor.graph.nodes[id]) {
  const p = atNow(id, node, editor.level.prefix, editor.graph).params || {}, d = S.page.library.blendspace.params, v = (k) => p[k] ?? d[k].v, text = String(v('points'));
  let cut = cuts.get(text);
  if (!cut) { if (cuts.size > 200) cuts.clear(); const points = pointsOf(text), pieces = piecesOf(points); cuts.set(text, cut = { points, pieces, rooms: roomsOf(points, pieces) }); }
  const flat = editor.level.prefix + id, f = Math.floor(frameNow()), into = (k) => editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === k && !w.mute), heard = (k) => drives.last(flat + ':' + k, f);
  const held = +v('held') > 0.5, wired = into('pos') && !held, off = wired || into(PORT + 'x') || into(PORT + 'y'), hand = trying?.id === id ? trying : null;
  const x = heard('px'), y = heard('py'), pos = hand ? { x: hand.x, y: hand.y } : !off ? { x: +v('x'), y: +v('y') } : x !== null && y !== null ? { x, y } : null;
  const far = heard('far'), live = held || hand || far === null ? cut.points : wandered(cut.points, cut.rooms, +v('wander'), far), method = v('method'), soft = +v('soft');
  return { points: cut.points, live, pieces: cut.pieces, method, soft, pos, held, moved: off, weights: pos ? mixOf({ points: live, pieces: cut.pieces, method, soft }, pos) : cut.points.map((_, i) => heard('w' + i) ?? 0) };
}
// The state a node on a Blend Space is closest to: changes go into that one. null: no Blend Space mixes it.
function mixedState(node) {
  if (!editor || !node?.states || S.mode !== 'graph') return null;
  const g = editor.graph, id = Object.keys(g.nodes).find((k) => g.nodes[k] === node), bs = id && spaceFor({ g }, id);
  if (!bs) return null;
  const { points, weights } = spaceNow(bs), i = weights.indexOf(Math.max(...weights)), s = stateAt(node, points, i);
  return s >= 0 ? s : 0;
}
// The plane in the panel of a Blend Space (plane.js). put, live: how the panel writes a slider and tells the page.
function planeOf(id, node, d, { put, live }) {
  const key = (k) => aim(id, k)?.key || editor.level.prefix + id + '_' + k, tell = (k, v) => say('set', { params: { [key(k)]: v } });
  const done = () => { if (keys.finish()) pushHistory(); drawExport(); editor.draw(); };
  const box = createPlane({
    id, node, at: () => ({ g: editor.graph, library: S.page.library, locked: editor.level.locked, prefix: editor.level.prefix }), now: () => spaceNow(id, node), def: (o) => editor.def(o),
    title: (o) => editor.graph.nodes[o].title || editor.def(o).title, open: (o) => editor.focus(o), flat: (o) => editor.level.prefix + o, key, valueRow, holdValue,
    stick(x, y) { for (const [k, v] of [['x', x], ['y', y]]) { put(k, v); live(k, d.params[k], v); box.parentElement?.querySelector(`[data-k="${k}"]`)?.follow?.(v); } },
    try(x, y) { const back = x === null; trying = back ? null : { id, x, y }; say('set', { params: { [key('held')]: back ? +node.params.held || 0 : 1, [key('x')]: back ? +(node.params.x ?? 0.5) : x, [key('y')]: back ? +(node.params.y ?? 0.5) : y } }); },
    hold(on, quiet) {
      const moves = editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === 'pos') || +node.params.wander > 0;
      if (on === +node.params.held > 0.5 || on && !moves) return;
      if (on) node.params.held = 1; else delete node.params.held;
      if (!quiet) { tell('held', on ? 1 : 0); if (!on) done(); box.refresh(); }
    },
    points(text) { if (node.params.places !== 'live') { node.params.places = 'live'; sendGraph(); } else tell('points', text); drawExport(); editor.draw(); },
    changed(build) { pushHistory(); if (build) sendGraph(); drawExport(); editor.draw(); drawNodePanel(); },
    done(quiet) { done(); if (quiet) keys.follow(true); else drawNodePanel(); }, say: (k, v) => { say('set', { params: { [k]: v } }); drawExport(); },
  });
  return box;
}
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
  target: aim, moved: stateMoved, mixed: (node) => mixedState(node),
  driven: (id, k) => editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k && !w.add),
  line: () => ({ from: pageStart(frameNow() / 60), seconds: seconds() }), duration: () => seconds(),
  changed: () => { pushHistory(); drawExport(); editor.draw(); }, motion: () => motion,
  redraw: () => drawNodePanel(), setRange: (part) => setRange(part), valueRow: (o) => valueRow(o),
  setLength: (v) => { line().duration = Math.min(600, Math.max(1, +v.toFixed(3))); say('timeline', { duration: seconds(), loop: !!line().loop, range: playRange(S.graph) }); drawLine(); },
  addClip: (m, file, type) => addClip(m, file, type),
  addLayer: (m) => addLayer(m),
  marks: (m) => soundMarks(m.here ? editor.level.path : []),
});
// The beats, the first beats of the bars and the borders of the parts that the sound on a level gives, as steps of the
// timeline, for the row of clips to lie on (keys.js). Every Beat and Sections behind every Audio In of that level, where
// its column changes. null: none.
let marksMemo = null; // { key, cols, got }: worked out again only when the length, the sound or its columns change
function soundMarks(path) {
  const lib = S.page?.library, at = lib && S.graph && levelOf(S.graph, path, lib);
  if (!at) return null;
  const end = Math.round(seconds() * 60), jobs = [];
  for (const [id, n] of Object.entries(at.g.nodes)) {
    const src = n.type === 'audioin' ? { id, path, flat: at.prefix + id, node: n } : n.type === 'audiohub' ? hubIn(S.graph, path, id, lib) : null;
    if (!src) continue;
    for (const b of listenersOf(S.graph, src.path, src.id, lib)) for (const [out, kind] of b.node.type === 'beat' ? [['beat', 'beats'], ['bar', 'bars']] : b.node.type === 'sections' ? [['index', 'parts']] : []) {
      const col = sounds.column(b.flat, out);
      if (col) jobs.push({ col, kind, node: src.node });
    }
  }
  const key = [path.join('/'), end, ...jobs.map((j) => j.kind + JSON.stringify([j.node.params?.start, j.node.params?.end]))].join('|');
  if (marksMemo?.key === key && marksMemo.cols.length === jobs.length && marksMemo.cols.every((c, i) => c === jobs[i].col)) return marksMemo.got;
  const out = { beats: new Set(), bars: new Set(), parts: new Set() };
  for (const { col, kind, node } of jobs) {
    let was = null;
    for (let f = 0; f < end; f++) { const k = fileStep(f, node, lib, col.length), v = k < 0 ? null : col[k]; if (f && v !== null && was !== null && v !== was) out[kind].add(f); was = v; }
  }
  const sorted = (x) => [...x].sort((a, b) => a - b);
  const got = out.beats.size || out.parts.size ? { beats: sorted(out.beats), bars: sorted(out.bars), parts: sorted(out.parts) } : null;
  marksMemo = { key, cols: jobs.map((j) => j.col), got };
  return got;
}
// A file dropped on the row of scenes (keys.js): a Film In or an Image of its own, wired into the first free input of
// that Scenes. Gives { slot, seconds } (seconds: how long a film is), or null with a note that says why.
async function addClip(m, file, type) {
  const lib = S.page.library, at = levelOf(S.graph, m.here ? editor.level.path : [], lib), node = at?.g.nodes[m.id];
  if (!node) return null;
  const taken = new Set(at.g.wires.filter((w) => w.to[0] === m.id).map((w) => w.to[1])), named = String(node.params?.names || '').split(',').map((x) => x.trim());
  const slot = Array.from({ length: 8 }, (_, i) => i).find((i) => !taken.has('scene' + i) && named[i] !== 'empty'); // ("empty": the clear place of a layer)
  if (slot === undefined) { showNote('<p><b>This Scenes has all eight inputs in use.</b> A clip can use a scene again: put a key on "pick" with its number, or chain a second Scenes into one of its inputs.</p>', true); return null; }
  let src, long = 0;
  try { src = await embed(file, type === 'filmin' ? 'video/*' : 'image/*'); } catch (e) { showNote(`<p><b>${escapeHtml(file.name)} could not be used.</b> ${escapeHtml(e.message || String(e))}</p>`, true); return null; }
  if (type === 'filmin') long = await new Promise((done) => { const v = document.createElement('video'), url = URL.createObjectURL(file); v.preload = 'metadata'; v.onloadedmetadata = () => { done(v.duration || 0); URL.revokeObjectURL(url); }; v.onerror = () => { done(0); URL.revokeObjectURL(url); }; v.src = url; });
  const below = Math.max(node.y ?? 0, ...Object.values(at.g.nodes).filter((n) => (n.x ?? 0) < (node.x ?? 0)).map((n) => (n.y ?? 0) + 180)); // under what feeds it already
  const id = addNodeAt(at, type, (node.x ?? 0) - 300, below, { src });
  if (!connectAt(at, [id, 'out'], [m.id, 'scene' + slot])) { delete at.g.nodes[id]; return null; }
  const names = String(node.params?.names || '').split(',').map((x) => x.trim());
  while (names.length < slot) names.push('scene ' + names.length);
  names[slot] = file.name.replace(/\.[^.]+$/, '').replace(/,/g, ' ').slice(0, 24);
  (node.params ||= {}).names = names.join(', ');
  sendGraph(); editor.draw();
  return { slot, seconds: long };
}
// A new layer over the montage m: a Scenes of its own, whose first place is "empty" (nothing wired: clear), laid over m
// with a Blend where m went to. Its clips are laid over the row (keys.js), so the layer below shows where it is empty.
function addLayer(m) {
  const lib = S.page.library, at = levelOf(S.graph, editor.level.path, lib), node = at?.g.nodes[m.id];
  if (!node) return null;
  const out = at.g.wires.find((w) => w.from[0] === m.id && w.from[1] === 'out');
  if (!out) { showNote('<p><b>This Scenes goes nowhere yet.</b> Wire it into an Output first: the new layer is laid over it there.</p>', true); return null; }
  const to = [...out.to], x = node.x ?? 0, y = node.y ?? 0;
  const id = addNodeAt(at, 'scenes', x, y + 340, { transition: 'cut', names: 'empty' });
  at.g.nodes[id].keys = { pick: [{ f: 0, v: 0, to: 'constant' }] };
  const blend = addNodeAt(at, 'blend', x + 300, y + 170, { mode: 'over' });
  if (!connectAt(at, [m.id, 'out'], [blend, 'a']) || !connectAt(at, [id, 'out'], [blend, 'b']) || !connectAt(at, [blend, 'out'], to)) { delete at.g.nodes[id]; delete at.g.nodes[blend]; at.g.wires = at.g.wires.filter((w) => ![id, blend].includes(w.from[0]) && ![id, blend].includes(w.to[0])); if (!at.g.wires.includes(out)) at.g.wires.push(out); return null; }
  pushHistory(); sendGraph(); drawExport(); editor.select(id); keys.draw();
  return id;
}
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
  // A camera on a wire: where the wire has it now, when that can be worked out ahead (a Time, a Keys, an Oscillator
  // and the sums between them; ahead.js), so a hand that takes it begins there. What only the page knows stays the slider.
  const level = g || editor?.graph, wired = node?.type === 'cameraview' && level ? (level.wires || []).filter((w) => w.to[0] === id && level.nodes[id] === node && w.to[1].startsWith(PORT) && !w.mute).map((w) => w.to[1].slice(PORT.length)) : [];
  if (!node?.keys && !node?.drives && !glides(node) && !wired.length) return node;
  const params = { ...node.params }, at = (k) => aim(id, k, prefix, g);
  for (const k of wired) { const a = drives.aheadAt(id, undefined, k, g && g !== editor.graph ? { g, prefix } : null).ahead, v = a?.(Math.floor(frameNow())); if (Number.isFinite(v)) params[k] = v; }
  if (glides(node)) for (const k of differing(node)) params[k] = keys.value(at(k)) ?? params[k];
  for (const [k, d] of Object.entries(node.drives || {})) { const v = !d.add && !node.mute?.[k] && drives.at(at(k), Math.floor(frameNow())); if (v || v === 0) params[k] = v; }
  for (const k of Object.keys(node.keys || {})) { const t = at(k); if (t) params[k] = keys.value(t) ?? params[k]; }
  if (byEye?.of.has(node)) Object.assign(params, byEye.of.get(node)); // a camera in the hand stands where the hand put it
  return { ...node, params };
}
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'k' || e.ctrlKey || e.metaKey || e.altKey || S.mode !== 'graph' || UI.play || e.target.isContentEditable) return;
  if (typing(e.target) && !e.target.readOnly) return;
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
  $('stylepanel').hidden = !graph || !S.styling; $('b-style').hidden = !graph; $('b-style').classList.toggle('on', graph && !!S.styling); styles.draw(); drawSeed();
  $('layouts').classList.toggle('on', UI.layout === 'split');
  $('b-graph').classList.toggle('on', UI.graph);
  $('g-library').classList.toggle('on', UI.library && UI.view === 'browse'); $('b-thumbs').classList.toggle('on', UI.thumbs); $('b-map').classList.toggle('on', UI.map); work.classList.toggle('mapped', UI.map); $('b-project').classList.toggle('on', !!S.drawer);
  for (const id of ['b-graph', 'b-thumbs', 'b-map', 'layouts', 'b-play', 'b-renders']) $(id).hidden = !graph;
  placeViewing();
  { const view = graph && UI.graph && UI.library ? UI.view : null; context.show(view, graph && UI.graph); shelves.show(view === 'browse'); }
  if (!graph && renders.isOpen) renders.open(false);
  $('b-play').hidden = !graph || split;
  if (!graph && UI.play) setPlay(false);
  floats?.sync();
  editor?.setThumbs(UI.thumbs); editor?.setMap(UI.map); editor?.setWires(UI);
  $('b-quiet').classList.toggle('on', UI.quiet); $('b-corner').classList.toggle('on', UI.corner);
  if (!graph || !UI.graph) $('nodefloat').hidden = $('pinfloat').hidden = true; else if (!panels.some((p) => $(p).querySelector('.dragging'))) drawNodePanel();
  layout();
}
// Nodes in view without their small picture (another level, a new node): the page makes a set only when it drew something
// new since the last one (runtime/src/studio.js), so it is asked once for these.
let blankSaid = '';
function blankAsk() {
  if (!UI.thumbs || S.mode !== 'graph') return;
  const ids = [...document.querySelectorAll('#graph .node.pictured.blank')].map((n) => n.dataset.id).join(',');
  if (ids && ids !== blankSaid) say('previews', { on: S.mode === 'graph' && UI.thumbs && UI.graph, again: true });
  blankSaid = ids;
}
const flip = (key) => { UI[key] = !UI[key]; keepUI(); syncLayout(); say('previews', { on: S.mode === 'graph' && UI.thumbs && UI.graph }); };
$('b-graph').onclick = () => flip('graph');
$('b-thumbs').onclick = () => flip('thumbs');
$('b-map').onclick = () => flip('map');
$('b-quiet').onclick = () => flip('quiet');
$('b-corner').onclick = () => flip('corner');
// The floor grid (runtime/src/graph/floor.js): there while a Camera is displayed, and never in a render.
const camShown = () => S.mode === 'graph' && !!S.graph && !!S.page?.library && isCamShown(S.graph, S.page.library);
// How the light of a Shade is worked out, above the picture: Viewport, Auto or Full (runtime/src/graph/viewport.js, the page
// switches: index.js viewMode). The choice of this browser; Auto unless chosen. It took the place of "Lighter while moving"
// (31 Dec 2026), whose lighter picture of a hand goes on in Auto and Viewport; an "off" there is Full now.
const LIGHT_MODES = ['auto', 'viewport', 'full'];
const lightMode = () => (LIGHT_MODES.includes(UI.lightMode) ? UI.lightMode : UI.lighter === false ? 'full' : 'auto');
function drawLightMode() {
  drawLayers();
  const seg = $('lightmode'); if (!seg) return;
  seg.hidden = S.mode !== 'graph';
  const shown = S.lastStats?.shownAs;
  for (const b of seg.querySelectorAll('button')) { b.classList.toggle('on', b.dataset.mode === lightMode()); b.classList.toggle('now', b.dataset.mode === 'auto' && lightMode() === 'auto' && shown === 'viewport'); }
}
// A layer of the picture (plan/viewport-1-jan-2027.md, "Render layers"): Beauty, or one output of a node that draws a
// surface on the way to the Output (its depth, normal, id, …), shown on the canvas as the display flag shows an output.
// Not saved with the graph, and only what is shown is worked out (compile.js isAsked). Left out while a node is displayed.
const LAYER_OUTS = ['depth', 'normal', 'id', 'position', 'albedo', 'color', 'emission', 'glow', 'diffuse', 'specular', 'shadow', 'motion', 'thickness', 'mask', 'material'];
function layerChoices(g = S.graph) {
  const lib = S.page?.library || {}, out = Object.keys(g?.nodes || {}).find((id) => lib[g.nodes[id].type]?.sink);
  if (!out) return [];
  const seen = new Set([out]), todo = [out], list = [];
  while (todo.length) {
    const at = todo.shift();
    for (const w of g.wires || []) if (w.to[0] === at && g.nodes[w.from[0]] && !seen.has(w.from[0])) { seen.add(w.from[0]); todo.push(w.from[0]); }
  }
  for (const id of seen) {
    const d = lib[g.nodes[id].type]; if (!d || id === out) continue;
    for (const k of LAYER_OUTS) if (d.outs?.[k] && k !== d.out?.[0]) list.push({ id, out: k, name: `${g.nodes[id].title || d.title} · ${d.outs[k].label || k}` });
  }
  return list;
}
const layerOk = (g = S.graph) => !!S.layer && layerChoices(g).some((l) => l.id === S.layer.id && l.out === S.layer.out);
function drawLayers() {
  const sel = $('layerpick'); if (!sel) return;
  const list = S.mode === 'graph' ? layerChoices() : [];
  if (S.layer && !layerOk()) S.layer = null;
  sel.hidden = !list.length;
  const sig = JSON.stringify(list) + (S.layer ? S.layer.id + '.' + S.layer.out : '');
  if (sel.dataset.sig === sig) return; sel.dataset.sig = sig;
  sel.replaceChildren(el('option', { value: '', textContent: 'Beauty' }), ...list.map((l) => el('option', { value: l.id + '.' + l.out, textContent: l.name })));
  sel.value = S.layer ? S.layer.id + '.' + S.layer.out : '';
  sel.classList.toggle('on', !!S.layer);
}
$('layerpick').onchange = (e) => { const [id, out] = e.target.value.split('.'); S.layer = id ? { id, out } : null; drawLayers(); sendGraph(); };
function setLightMode(mode) { UI.lightMode = mode; delete UI.lighter; keepUI(); drawLightMode(); say('viewport', { mode }); }
for (const b of $('lightmode').querySelectorAll('button')) b.onclick = () => setLightMode(b.dataset.mode);
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'z' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || S.mode !== 'graph' || typing(e.target)) return;
  e.preventDefault(); setLightMode(LIGHT_MODES[(LIGHT_MODES.indexOf(lightMode()) + 1) % 3]);
});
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
// The menu of the browser never shows in the studio, also not over the picture, except in a text field (studio/menu.js).
quietBrowserMenu(document);
frame.addEventListener('load', () => { try { quietBrowserMenu(frame.contentDocument); pictureMenu(frame.contentWindow); awayFromPicture(frame.contentWindow); pickInPicture(frame.contentWindow); } catch { /* another address */ } });
// A click on the picture closes whatever popup is open, as a click on the graph does: one rule for every popup, in
// studio/away.js. The picture is a window of its own, so the studio's own listeners never hear that click, and the blur
// of the studio window does not come when the work keeps the focus (a camera that orbits, a shape that is dragged).
// A menu closes and the press does nothing else; the parameters of a selected node close on a click, not on a drag.
popup({ name: 'palette', open: () => !!editor?.paletteOpen, close: () => editor?.closePalette(), inside: (t) => !!t.closest?.('.addmenu') });
popup({ name: 'right-click menu', open: () => menuOpen(), close: () => closeContext(), inside: (t) => !!t.closest?.('.rowmenu') });
popup({ name: 'menus of the top bar', open: () => !!document.querySelector('.drop2.open'), close: () => { for (const o of document.querySelectorAll('.drop2.open')) o.classList.remove('open'); }, inside: (t) => !!t.closest?.('.drop2') });
popup({ name: 'keys and mouse (?)', here: true, open: () => !!document.querySelector('details.keys[open]'), close: () => { for (const d of document.querySelectorAll('details.keys[open]')) d.open = false; }, inside: (t) => !!t.closest?.('details.keys') });
popup({ name: 'cut or key on the timeline', open: () => keys.popOpen(), close: () => keys.closePops(), inside: (t) => !!t.closest?.('.curvepop') });
popup({ name: 'parameters of the selected node', kind: 'panel',
  // (a node that feels a click, itself or through what flows into it, keeps its parameters: the click is tried while it is tuned)
  open: () => S.mode === 'graph' && !!editor && (!!editor.selected && !$('nodefloat').hidden && !floats?.isOut('params') && !chainFeelsClicks(editor.graph, S.page?.library, editor.selected, S.project?.comps || []) || !$('wireinspect').hidden),
  close: () => editor.deselect(),
  inside: (t) => !!t.closest?.('#nodefloat, #wireinspect, #gizmos') });
// Alt + drag tumbles the camera: the page hears that press before this listener does and reports the drag by
// message, so the drag of a press that closed a popup is dropped where the messages come in (case 'nav').
let navEaten = false;
// A drag or the wheel the page reports, in pixels of the studio window (x, y: where the mouse is; dx, dy: how far it went).
function navAt(m) {
  if (m.cx === undefined) return m;
  const f = frame.getBoundingClientRect(), k = m.h ? f.height / m.h : 1;
  return { ...m, x: f.left + m.cx * k, y: f.top + m.cy * k, dx: (m.dx || 0) * k, dy: (m.dy || 0) * k };
}
// Ctrl + click (Cmd + click on a Mac) in the picture's own page (the picture next to the graph, or Play): the shape under
// it is selected (gizmo.js pickAt) and the work does not get the press, its click or its mouse events. Another press
// goes on as always, so a Button in the work keeps working.
function pickInPicture(win) {
  let q = null;
  const eat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  win.addEventListener('pointerdown', (e) => { q = null; if (e.button !== 0 || !picks(e) || !canPick()) return; eat(e); q = { x: e.clientX, y: e.clientY, id: e.pointerId }; }, true);
  win.addEventListener('pointerup', (e) => {
    const p = q; q = null;
    if (!p || e.pointerId !== p.id) return;
    eat(e);
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 4) return;
    const r = frame.getBoundingClientRect();
    gizmos.pickAt(r.left + e.clientX, r.top + e.clientY);
  }, true);
  for (const t of ['mousedown', 'mouseup', 'click', 'dblclick', 'auxclick']) win.addEventListener(t, (e) => { if (e.button === 0 && picks(e) && canPick()) eat(e); }, true);
  // X (the pick mode, gizmo.js) and Esc while it is on, pressed while the picture has the focus: the studio's (not in a
  // field of the work).
  const pass = (e) => {
    if (typing(e.target)) return;
    if (e.key.toLowerCase() !== 'x' && !(e.key === 'Escape' && gizmos.picking)) return;
    const { key, code, repeat, ctrlKey, metaKey, altKey, shiftKey } = e;
    window.dispatchEvent(new KeyboardEvent(e.type, { key, code, repeat, ctrlKey, metaKey, altKey, shiftKey }));
  };
  win.addEventListener('keydown', pass, true); win.addEventListener('keyup', pass, true);
}
function awayFromPicture(win) { watchPicture(win, { play: () => !!UI.play, eaten: (alt) => { navEaten = alt; } }); }
// Over the picture the studio draws its own handles (#gizmos), and around the canvas lies the stage: a press there is
// a press on the picture too. A handle of the selected node is that node's own: its panel stays.
watchStudio(window, { picture: (t) => !!t.closest?.('#stage, #gizmos'), handle: (t) => !!t.closest?.('#gizmos'), play: () => !!UI.play });
// A right click on the picture that does not move (a right drag, or Alt with it, stays the camera's) has a menu: probe
// here, the colour, compare, the Output, all formats. None in Play mode: the work has the mouse then.
function pictureMenu(win) {
  let down = null;
  win.addEventListener('pointerdown', (e) => { if (e.button === 2) down = [e.clientX, e.clientY]; }, true);
  win.addEventListener('contextmenu', (e) => {
    const still = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5; down = null;
    if (!still || e.altKey || UI.play || !S.page || viewFlew() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable) return;
    e.preventDefault();
    const f = frame.getBoundingClientRect(), b = box.getBoundingClientRect(), cx = f.left + e.clientX, cy = f.top + e.clientY;
    const at = [(cx - b.left) / b.width, (cy - b.top) / b.height].map((v) => Math.min(1, Math.max(0, v)));
    const m = pictureItems(at, [cx, cy]);
    showMenu(document, cx, cy, m.items, m);
  });
}
let clickMemo = {};
// What a node that chooses shows now, for the dots and the picking in the picture (graph.js shownIds): the inputs of a
// Scenes in view as the page has them (two during a transition), the input of a Switch its "pick" chooses. Null when it
// is not known (a wire or a drive on the pick of a Switch, a page that has no answer): then every input counts.
function choosing(id, n) {
  if (n.type === 'scenes') {
    let now = null;
    try { now = frame.contentWindow?.bbopsLive?.scenesShown?.()?.[id]; } catch { now = null; }
    return Array.isArray(now) && now.length ? now.map((i) => 'scene' + i) : null;
  }
  if (n.type === 'switch') {
    // (only a Switch of the top level: inside a subnet its wires are those of the flat graph, not known here)
    const top = editor.level.path.length === 0 && editor.graph.nodes[id] === n;
    if (!top || n.drives?.pick || editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + 'pick')) return null;
    const k = +(atNow(id, n).params?.pick ?? 0);
    if (!Number.isFinite(k) || k > 3.5) return null; // (past "d" a Point Switch goes round: not ours to guess)
    return [k < 0.5 ? 'a' : k < 1.5 ? 'b' : k < 2.5 ? 'c' : 'd'];
  }
  return null;
}
function pictureItems(at, client) {
  const graph = S.mode === 'graph' && !!editor && !!S.graph, picked = graph && editor.selected;
  const under = client && canPick() ? gizmos.shapesAt(...client) : [];
  const colour = () => { const c = canvasNow(); if (!c) return null; const d = c.getContext('2d').getImageData(Math.min(c.width - 1, Math.floor(at[0] * c.width)), Math.min(c.height - 1, Math.floor(at[1] * c.height)), 1, 1).data; return '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join(''); };
  return { head: `Picture at ${Math.round(at[0] * 100)} %, ${Math.round(at[1] * 100)} %`, items: [
    { label: 'Select the shape here', key: isMac() ? '⌘ click' : 'Ctrl click', title: under.length > 1 ? `The shape under the mouse, and its handles (${under.length} lie here: a click with ${isMac() ? 'Cmd' : 'Ctrl'} on the same spot takes the next)` : 'The shape under the mouse, and its handles', off: !under.length,
      run: () => gizmos.pickAt(...client) },
    { label: UI.shapeSnap === false ? 'Snap shapes to each other' : 'Stop snapping shapes', title: UI.shapeSnap === false ? 'Shapes that are dragged click onto the edges, corners and middles of the others again' : 'Shapes that are dragged no longer click onto the others (X held down during a drag does this for a moment)', off: !graph,
      run: () => { UI.shapeSnap = UI.shapeSnap === false; keepUI(); } },
    { label: UI.shapeDots === false ? 'Show the dots of the shapes' : 'Hide the dots of the shapes', title: UI.shapeDots === false ? 'A faint dot in the middle of every shape that is not selected again: a click on it selects it' : 'No faint dots in the middle of the shapes that are not selected (Ctrl + click and X still pick)', off: !graph,
      run: () => { UI.shapeDots = UI.shapeDots === false; keepUI(); gizmos.draw(); } },
    { label: 'Go to the node that made this', title: 'Walk back from the picture and select the node this pixel comes from (flat pictures; a 3D render stops at the node that renders)', off: !graph || !editor.pixelStart(),
      run: async () => { const r = await whoMade({ editor, reader, at }); if (r.made) editor.focus(r.made); S.madeBy = r; } },
    { label: 'Probe here', title: picked ? 'What every node on the way to the picture is at this point (the summary of the selected node)' : 'Select a node first: the probe follows its chain', off: !picked,
      run: () => { if (!UI.library) context.pick(UI.view || 'inspect'); context.now.probe(at); } },
    { label: 'Copy colour', title: 'The colour here as the screen has it, as #rrggbb', run: () => { const c = colour(); if (c) navigator.clipboard?.writeText(c).catch(() => {}); } },
    { label: compare.held ? 'Stop comparing' : 'Compare with now', key: 'C', title: 'Hold the picture as it is and compare it with the picture now', run: () => compare.toggle() },
    { sep: true },
    { label: 'Show Output', title: 'Show the Output instead of the node with the display flag', run: () => editor.setView(null), off: !graph || !S.graph.view },
    { label: 'All formats', key: 'S', title: 'The work live in every format side by side', run: () => wall.toggle() },
  ] };
}
frame.addEventListener('load', () => { try { frame.contentWindow.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'g' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target) && floorKey(e)) e.preventDefault(); }); } catch { /* another address */ } });
// What lies over the bottom of the work: the overview and the line with a mistake stay above it.
{ const over = new ResizeObserver(() => { work.style.setProperty('--tracks', $('t-tracks').offsetHeight + 'px'); work.style.setProperty('--mistake', $('g-error').offsetHeight + 'px'); }); over.observe($('t-tracks')); over.observe($('g-error')); }
$('b-project').onclick = () => { S.drawer = !S.drawer; S.styling = false; syncLayout(); };
$('b-style').onclick = () => { S.styling = !S.styling; if (S.styling) S.drawer = false; syncLayout(); };
for (const b of $('splitctl').children) b.onclick = (e) => { e.stopPropagation(); UI.side = b.dataset.side; keepUI(); syncLayout(); editor?.fit(); };
// Compare (compare.js): a held picture beside the picture now, and the colour under the mouse.
const compare = createCompare({ host: stage, over: $('gizmos'), frame: () => box.getBoundingClientRect(), grab: () => canvasNow(),
  changed: () => { $('b-compare').classList.toggle('on', compare.held); $('b-pick').classList.toggle('on', compare.picking); } });
$('b-compare').onclick = () => compare.toggle(); $('b-pick').onclick = () => compare.pick();
// The wall (wall.js): the work live in 16:9, 9:16, 4:3 and 1:1, and in every Output with a format of its own.
const wall = createWall({ host: stage, over: $('gizmos'), frame: () => box.getBoundingClientRect(), src: () => frame.src, formats: wallFormats,
  choose: (t) => { wall.toggle(false); if (t.view) editor?.setView(t.view); else document.querySelector(`#sizes [data-size="${t.format}"]`)?.click(); },
  changed: () => $('b-wall').classList.toggle('on', wall.open) });
$('b-wall').onclick = () => wall.toggle();
wallHear = (m) => wall.hear(m);
function wallFormats() {
  if (S.mode !== 'graph' || !S.graph || !S.page?.library) return [];
  const list = [], shapes = [], near = (a) => shapes.some((b) => Math.abs(a / b - 1) < 0.02);
  for (const id of outputIds()) { const s = settingsFor(id); if (!s.own || near(s.w / s.h)) continue; shapes.push(s.w / s.h); list.push({ label: `${outputLabel(id)} · ${s.w} × ${s.h}`, format: `${s.w}x${s.h}`, view: outputIds().length > 1 ? id : null }); }
  // (wide and tall first: with an Output of its own there is room for four)
  for (const [label, w, h] of [...SCREENS].sort((a, b) => WALL_FIRST.indexOf(a[0]) - WALL_FIRST.indexOf(b[0]))) if (!near(w / h)) { shapes.push(w / h); list.push({ label: `${label} · ${w} × ${h}`, format: `${w}x${h}`, view: null }); }
  return list.slice(0, 4);
}
$('layouts').onclick = () => { UI.layout = UI.layout === 'split' ? 'behind' : 'split'; keepUI(); syncLayout(); editor?.fit(); };
addEventListener('keydown', (e) => {
  if (S.mode !== 'graph' || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
  const key = e.key.toLowerCase();
  if (key === 'p' && e.shiftKey) { if (!pinHere() && !editor?.selected) return; togglePin(); }
  else if (key === 'h') flip('graph'); else if (key === 'p') flip('thumbs'); else if (key === 'o') flip('map');
  else if (key === 'g') { if (!floorKey(e)) return; }
  else if (key === 'c' && !e.target.isContentEditable) compare.toggle(e.shiftKey);
  else if (key === 'e' && !e.target.isContentEditable) compare.pick();
  else if (key === 's' && !e.shiftKey && !e.target.isContentEditable) wall.toggle();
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
  const v = $('viewing');
  v.hidden = !names.length;
  drawCams(); drawFloor();
  // (a quiet status beside the path, not a warning: a blue dot for the display flag, the name, and ↩ back to the Output;
  // the whole sentence is its tooltip)
  if (names.length) {
    const said = names.join(' › ');
    v.innerHTML = `<i class="sdot"></i>${cam ? '<span>through</span> ' : ''}<b>${names.map(escapeHtml).join(' › ')}</b><span class="sback">↩</span>`;
    v.title = cam ? `Looking through ${said} (${cam}). Click to let go: the Output is shown again` : `Showing ${said} instead of the Output (its display flag is on). Click to show the Output`;
    v.setAttribute('aria-label', v.title);
  }
  placeViewing();
}
// It sits at the end of the path of the graph; where the path is not there (the nodes hidden), in the place of the path.
function placeViewing() {
  const v = $('viewing'), path = $('g-path'), into = !path.hidden && path.offsetParent ? path : $('playing').parentElement; // (at home beside Playing)
  if (v.parentElement !== into) into.append(v);
  v.classList.toggle('alone', into !== path);
}
// Where you are, on the upper edge of the graph: <the project> › Glow, and behind it the networks you can dive into from
// here, the largest first. Every crumb goes back to its level. It is the one place the name of the project stands; at the
// top level a click on it renames it.
let whyOpen = null, whyBox = null; // { id, focus }: the node whose note box "Add note" opened and is still empty; the box shown last (drawNodePanel)
let pathNow = '', allNets = false;
// Variants an agent offers for the Model that is open: pictures above the strip (modelvariants.js). Their sentences
// (modelsay.js) are done on a copy for the picture, and for real on a click.
const ownerAt = (g, path) => { let n = null; for (const id of path) { n = g?.nodes?.[id]; g = n?.graph; } return n; };
function sayAll(root, path, text) {
  const at = levelAt(root, path, S.page.library);
  if (!at) throw new Error('no Model there');
  const lvl = { g: at.g, library: S.page.library, owner: ownerAt(root, path) };
  for (const line of (String(text).replace(/'/g, '"').match(/(?:"(?:\\.|[^"\\])*"|[^;\n"])+/g) || []).map((l) => l.trim()).filter(Boolean))
    if (!saySentence(line, () => lvl)) throw new Error(`"${line}" is no sentence of a Model`);
}
const modelVariants = createVariants({ host: $('g-variants'), thumbs: { sheet: (...a) => thumbs.sheet(...a) }, io: { // (thumbs comes later in this file)
  model: () => { if (!modelOpen() || !S.graph) return null; const path = editor.level.path, node = ownerAt(S.graph, path); return node ? { id: path.join(PATH), node } : null; },
  job(text) {
    const g = structuredClone(S.graph);
    try { sayAll(g, editor.level.path, text); } catch { return null; }
    const comps = JSON.stringify(g).includes('"type":"comp"') ? structuredClone(project().comps.filter((c) => c.id !== S.comp)) : undefined;
    return { graph: g, comps, look: structuredClone(S.project?.style || undefined), seed: S.project?.seed };
  },
  size() { const [w, h] = canvasSize(); return [160, Math.max(60, Math.min(160, Math.round(160 * h / w)))]; },
  use(i) {
    const node = ownerAt(S.graph, editor.level.path), v = node?.variants?.[i];
    if (!v) return;
    try { sayAll(S.graph, editor.level.path, v.do); } catch (e) { showNote(`<p>That variant does not fit the Model as it is now: ${escapeHtml(e.message)}</p>`, true); return; }
    delete node.variants; editor.set(S.graph, true); graphChanged({ rebuild: true }); modelVariants.draw();
  },
  clear() { const node = ownerAt(S.graph, editor.level.path); if (!node?.variants) return; delete node.variants; graphChanged({ rebuild: false }); modelVariants.draw(); },
} });
// Inside a Model: its steps as a strip along the lower edge of the graph (modelstrip.js).
const modelStrip = createModelStrip($('g-model'), () => (S.mode === 'graph' ? editor : null), () => S.page?.library, { set: (id, k, v) => gizmoSet(id, k, v), done: (id) => gizmoDone(id), cooking: () => { try { return frame.contentWindow?.bbopsLive?.sculpting?.() || []; } catch { return []; } }, changed: () => { pushHistory(); drawExport(); editor.draw(); }, agent: () => agentStep });
function drawPath() {
  const host = $('g-path');
  if (!editor || S.mode !== 'graph') { host.hidden = true; pathNow = ''; placeViewing(); return; }
  const { titles, path, locked } = editor.level, nets = editor.networks, name = sceneName(), key = JSON.stringify([name, titles, path, locked, nets, allNets]);
  if (key === pathNow) return; // (this runs at every draw)
  if (path.join(PATH) !== host.dataset.at) { host.dataset.at = path.join(PATH); allNets = false; }
  pathNow = key;
  host.hidden = false;
  host.classList.toggle('plain', !titles.length && !nets.length);
  const next = () => el('i', { textContent: '›' }), shown = allNets || nets.length <= 4 ? nets : nets.slice(0, 3);
  { const v = $('viewing'); if (v?.parentElement === host) $('playing').parentElement.append(v); } // (the sign of what is shown lives at its end: out of the way first)
  host.replaceChildren(...[name, ...titles].flatMap((t, i, all) => {
    if (!i && !titles.length) return [el('span', { id: 'scene', className: 'here', role: 'button', tabIndex: 0, textContent: t, title: longName(t) + ' (click to rename)', onclick: renameScene, onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); e.stopPropagation(); renameScene(); } } })];
    const b = el('button', { type: 'button', textContent: t, disabled: i === all.length - 1, title: i === all.length - 1 ? t + ': you are here' : i === 0 ? 'Back to the top level of ' + t : 'Back to ' + t + (i === all.length - 2 ? ' (U)' : ''), onclick: () => editor.leave(i) });
    return i ? [next(), b] : [b];
  }), ...(nets.length ? [next()] : []), ...shown.map((n) => el('button', { type: 'button', className: 'dive', title: `Dive into ${n.title}: ${n.count} nodes are inside`, onclick: () => editor.enter(n.id) }, n.title, el('small', { textContent: n.count }))),
  ...(shown.length < nets.length ? [el('button', { type: 'button', className: 'more', textContent: `+${nets.length - shown.length}`, title: nets.slice(shown.length).map((n) => n.title).join(', '), onclick: () => { allNets = true; drawPath(); } })] : []));
  if (titles.length && locked) host.append(
    el('span', { className: 'lock', textContent: 'from the library, to look at' }),
    el('button', { type: 'button', className: 'make', textContent: 'Make editable', title: 'Make this your own copy, to change. It no longer follows the library after that.', onclick: () => editor.makeEditable() }));
  placeViewing();
}
// Behind the nodes the graph lies over the picture: Alt + drag and Alt + wheel there are for the picture too, not for the graph.
{
  const graph = $('graph'), over = (e) => e.altKey && UI.layout === 'behind' && S.mode === 'graph' && !e.target.closest('.addmenu') && gizmos.canNav();
  let from = null;
  const tell = (phase, e) => gizmos.nav({ phase, button: from.button, dx: e.clientX - from.x, dy: e.clientY - from.y, h: box.offsetHeight, x: from.x, y: from.y, shift: e.shiftKey });
  graph.addEventListener('pointerdown', (e) => {
    if (from || !over(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    from = { button: e.button, x: e.clientX, y: e.clientY };
    try { graph.setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ }
    tell('start', e);
  }, true);
  graph.addEventListener('pointermove', (e) => { if (from) { e.stopImmediatePropagation(); tell('move', e); } }, true);
  // The mouse over the empty space between the nodes is over the picture too: it moves the pointer of the work (a Pointer,
  // a Screen to 3D), so a shape follows it without Play. Over a node, a wire or a panel it stays where it was.
  // A click there (a press that does not move and is let go soon) is given to the work too, after the graph had it, when
  // the work has a node that feels clicks (a Button, a Hotspot, Point Buttons, Object Pick: clicks.js): a Button in the
  // picture can be clicked without Play. A drag stays the graph's (it pans); Play (M) gives the work every
  // press. Without this a Button under the graph seemed to do nothing (Spring button, 28 Dec 2026).
  const empty = (t) => t === graph || ['world', 'nodes', 'frames', 'wires'].some((k) => t.classList?.contains(k));
  const inBox = (e) => { const r = box.getBoundingClientRect(); return r.width >= 1 && r.height >= 1 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom ? { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height } : null; };
  const behindNow = () => UI.layout === 'behind' && S.mode === 'graph' && !UI.play;
  graph.addEventListener('pointermove', (e) => {
    if (from || e.buttons || !behindNow() || !empty(e.target) || modelOpen()) return; // (in the workspace of a Model the mouse is its own: no picture again for a hover)
    const at = inBox(e);
    if (at) say('hover', at);
  });
  let press = null; // a press on the empty graph over the picture that may be a click
  graph.addEventListener('pointerdown', (e) => {
    press = !from && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && behindNow() && empty(e.target) && inBox(e) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
  });
  graph.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 4) press = null; }); // (a pan that comes back is no click)
  graph.addEventListener('pointerup', (e) => {
    const p = press; press = null;
    if (!p || e.button !== 0 || !behindNow() || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 4 || performance.now() - p.t > 600) return;
    const at = inBox(e);
    // only to a work that feels a click (clicks.js): a click that deselects a node puts no dot in a Brush
    if (at && feelsClicks(S.graph, S.page?.library, S.project?.comps || [])) say('click', at);
  });
  graph.addEventListener('pointercancel', () => { press = null; });
  const stop = (e) => { if (from) { e.stopImmediatePropagation(); tell('end', e); from = null; } };
  graph.addEventListener('pointerup', stop, true); graph.addEventListener('pointercancel', stop, true);
  graph.addEventListener('contextmenu', (e) => { if (e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // A pinch of a trackpad (the wheel with Ctrl) on the empty graph over the picture comes nearer too; two fingers that
  // scroll stay the graph's.
  const pinch = (e) => e.ctrlKey && !e.altKey && behindNow() && empty(e.target) && !!inBox(e) && gizmos.canNav();
  graph.addEventListener('wheel', (e) => { if (!over(e) && !pinch(e)) return; e.preventDefault(); e.stopImmediatePropagation(); gizmos.nav({ phase: 'wheel', deltaY: e.deltaY, deltaX: e.deltaX, pinch: e.ctrlKey, line: e.deltaMode === 1, deltaMode: e.deltaMode, shift: e.shiftKey, alt: e.altKey, h: box.offsetHeight, x: e.clientX, y: e.clientY }); }, { capture: true, passive: false });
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
  const here = [...(editor?.level.path || []), ''].join(PATH), full = String((cams.includes(shown) ? S.graph.view : S.graph?.camera) || ''), through = full.startsWith(here) && !full.slice(here.length).includes(PATH) ? full.slice(here.length) : '';
  const cur = shownOutput(), own = (k) => { const s = settingsFor(k); return s.own ? ` · ${s.w} × ${s.h}` : ''; };
  // The cameras of the levels around this one stay in reach.
  const around = [];
  for (let i = (editor?.level.path.length || 0) - 1; i >= 0; i--) {
    const at = levelOf(S.graph, editor.level.path.slice(0, i), S.page.library);
    if (at && !at.locked) for (const k of Object.keys(at.g.nodes)) if (['cameraview', 'cameramix'].includes(at.g.nodes[k].type)) around.push({ at, k, id: [...at.path, k].join(PATH), title: at.g.nodes[k].name || S.page.library[at.g.nodes[k].type].title });
  }
  const chosen = String(S.graph?.camera || '');
  host.replaceChildren(
    // Choosing an Output shows that one (and takes the display flag off any other node).
    ...outs.map((k) => el('button', { type: 'button', className: (!shown || cams.includes(shown)) && k === cur ? 'on' : '', textContent: outputLabel(k) + own(k), onclick: () => { if (top) editor.setView(k); else back(); } })),
    ...(outs.length ? [] : [el('button', { type: 'button', className: shown && !cams.includes(shown) ? '' : 'on', textContent: 'Output', onclick: back })]),
    // Which camera you look through is a choice next to that: it stays whatever node is shown, and it is what a render uses.
    ...(cams.length || around.length ? [el('hr')] : []),
    ...around.map((c) => el('button', { type: 'button', className: chosen === c.id ? 'on' : '', textContent: `Through ${c.title} (${c.at.path.length ? 'around this' : 'top level'}${around.filter((o) => o.title === c.title).length > 1 ? ', ' + c.k : ''})`, title: 'Look through this camera of a level around the one you are in. Alt + drag in the picture moves it from here as well', onclick: () => { chooseCamera(c.at, c.k); pushHistory(); sendGraph(); drawExport(); editor.draw(); drawCams(); drawNodePanel(); } })),
    ...cams.map((k) => el('button', { type: 'button', className: through === k ? 'on' : '', textContent: 'Through ' + name(k) + (cams.length > 1 ? ' (' + k + ')' : ''), title: 'Look through this camera, whatever is wired into a Render Points and the node you show stays shown', onclick: () => editor.setCamera(k, true) })),
    ...(cams.length ? [el('button', { type: 'button', className: chosen ? '' : 'on', textContent: 'No camera (flat)', title: 'Look straight from the front; a camera wired into a Render Points still counts', onclick: () => editor.setCamera(null) })] : []));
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
  const out = floats?.isOut('params'); // in a window of its own: nothing to place here
  if (out) placeEdges();
  const f = $('nodefloat'), r = !out && !f.hidden && editor?.selected && editor.rectOf(editor.selected);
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
  // … nor over the project or the style, while one of them is open.
  const side = ['panel', 'stylepanel'].map((id) => $(id)).find((e) => !e.hidden && !e.classList.contains('floated')), right = side ? side.getBoundingClientRect().left : w.right;
  // … nor under the bars at the top: the bar of the graph, its path and the bar of the studio (they lie above it).
  const bars = [document.querySelector('.gbar'), $('g-path'), $('topbar')].map((e) => e && !e.hidden && e.getBoundingClientRect()).filter((b) => b?.width);
  const under = (px) => Math.max(w.top + 8, ...bars.filter((b) => px < b.right + 8 && px + fw > b.left - 8).map((b) => b.bottom + 8));
  const keep = (px, py) => { const kx = Math.max(w.left + 8, Math.min(px, right - fw - 8)); return [kx, Math.max(under(kx), Math.min(py, floor - fh - 8))]; };
  // The handles of a shape (gizmos.reach) and the arrows of what stands in space (gizmos.middle): the panel goes to the
  // spot beside the node that covers least of them, the middle of the arrows above all.
  const c = !UI.float && gizmos.middle(), hb = !UI.float && gizmos.reach?.();
  if (c || hb) {
    const spots = [[x, y], [r.right + 12, r.top], [r.left - fw - 12, r.top], [right - fw - 8, r.top], [w.left + 8, r.top]].map(([px, py]) => keep(px, py)), far = 100, pad = 16;
    const over = (q, [l, t, rr, b]) => Math.max(0, Math.min(q[0] + fw, rr) - Math.max(q[0], l)) * Math.max(0, Math.min(q[1] + fh, b) - Math.max(q[1], t));
    const cost = (q) => (c ? 1e3 * over(q, [c[0] - far, c[1] - far, c[0] + far, c[1] + far]) : 0) + (hb ? over(q, [hb[0] - pad, hb[1] - pad, hb[2] + pad, hb[3] + pad]) : 0);
    const pinOver = ([px, py]) => p && px < p.right + 10 && px + fw > p.left - 10 && py < p.bottom + 10 && py + fh > p.top - 10;
    const of = [editor.selected, Math.round(r.left), Math.round(r.top), fw, Math.round(w.width), Math.round(w.height), p && [p.left, p.top], !!hb].join(); // (not the box itself: a shape that moves would move the panel; a drag that ends looks again)
    const score = (q) => cost(q) + (pinOver(q) ? 1 : 0), now = floatSide.of === of && floatSide.went ? score(spots[floatSide.k]) : Infinity;
    // again for another node or place, while it stands still, and when what it keeps clear of has come under it
    if (!gizmos.busy && (floatSide.of !== of || S.clock.paused || !floatSide.went || now > 1)) {
      // the first spot that covers none; else the one that covers least (the pinned panel counts as a little cover),
      // and only when it is clearly better than where it is, so a shape that moves does not make it jump to and fro
      const all = spots.map(score), none = all.findIndex((v) => v === 0), best = none >= 0 ? none : all.indexOf(Math.min(...all));
      if (!(all[best] > now * 0.7)) floatSide = { of, went: true, k: best };
    }
    [x, y] = spots[floatSide.k];
  }
  [x, y] = keep(x, y);
  f.style.maxHeight = Math.round(Math.max(160, floor - under(x) - 8)) + 'px'; // (below the bars it is shorter, and scrolls)
  // Beside the pinned panel, on the nearest side with room, and not over it (while you drag it, it goes where you go).
  if (p && x < p.right + 10 && x + fw > p.left - 10 && y < p.bottom + 10 && y + fh > p.top - 10) {
    const sides = [p.right + 10, p.left - fw - 10].filter((q) => q >= w.left + 8 && q + fw <= right - 8).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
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
  const f = $('nodefloat'), out = !!floats?.isOut('params');
  for (const edge of edges) edge.style.display = out ? 'none' : '';
  edges.forEach((edge, i) => { edge.style.left = f.offsetLeft + (i ? f.offsetWidth : -7) + 'px'; edge.style.top = f.offsetTop + 'px'; edge.style.height = f.offsetHeight + 'px'; });
}
// Take a panel by its head. put(x, y): where it is now, as a part of the work area; drop(moved): let go.
function movable(f, put, dropped) {
  let grab = null;
  f.addEventListener('pointerdown', (e) => {
    if (f.classList.contains('popped') || !e.target.closest('.nodehead') || e.target.closest('button') || e.button !== 0) return;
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
// Open in Player: the project as it stands now, in a window of its own (player.html), to put full screen on another
// screen. The Player says when it is there, and gets the file then; a second click sends it again.
let playerWindow = null;
$('b-player').onclick = () => {
  if (!S.page || !isStage() || S.mode !== 'graph') { showNote('<p>The Player plays a graph on the empty canvas. Make or open one first.</p>', true); return; }
  playerWindow = window.open(new URL('player.html?studio', location.href).href, 'bbops-live-player');
  // Past realtime (graph/live.js): the Player, like a page, plays the live version, with those nodes at their bound.
  const n = editor?.beyondCount() || 0;
  if (n) showNote(`<p><b>${n} node${n > 1 ? 's' : ''} past realtime</b> (amber) play${n > 1 ? '' : 's'} at the live bound in the Player, so it keeps up. For the full look, render the Output as a film in Renders and play that.</p>`, true);
};
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || !playerWindow || e.source !== playerWindow || e.data?.bbopsPlayer !== 'ready') return;
  playerWindow.postMessage({ bbopsPlayer: 'work', text: presetText(), name: S.fileName || (S.scene ? S.scene + '.live.json' : '') }, location.origin);
});
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'z' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || typing(e.target)) return;
  e.preventDefault(); wholeFull();
});
document.addEventListener('fullscreenchange', () => { const on = document.fullscreenElement === document.documentElement; $('b-zen').classList.toggle('on', on); $('b-zen').textContent = on ? 'Leave full studio' : 'Full studio'; });
// With the picture behind the nodes, the graph takes every move of the mouse, so a Pointer, Point Grab or a comb
// never feels it. The full studio is for looking at the work and playing with it: it starts with the nodes hidden
// (H shows them again), and leaving it brings them back if they were shown before.
{
  let hid = false;
  document.addEventListener('fullscreenchange', () => {
    const on = document.fullscreenElement === document.documentElement;
    if (on && UI.graph && UI.layout === 'behind' && S.mode === 'graph') { hid = true; flip('graph'); }
    else if (!on && hid) { hid = false; if (!UI.graph) flip('graph'); }
  });
}

// ------------------------------------------------- the bar's drop-down buttons
// Each shows the choice it holds; the choices are the buttons of the menu inside.
{
  const drops = [...document.querySelectorAll('.drop2')];
  const label = (d) => { for (const seg of d.querySelectorAll('[data-cur]')) { const on = seg.querySelector('button.on'); $(seg.dataset.cur).textContent = on && !('quiet' in on.dataset) ? on.dataset.label || on.textContent : ''; } }; // (what is chosen by itself is not named)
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
  if (S.mode === 'graph') { clearTimeout(graphTimer); say('mount', { floor: UI.floor, graph: viewed(S.graph), quality }); } // (a change still on its way is in this build, at the new quality)
  else remount(S.page.feature, quality, currentParams());
}

function drawSetup() {
  const p = S.page, graph = S.mode === 'graph';
  // (No row of built-in features any more: a page with roles and no graph gets an empty graph of its own (index.js), and
  // a page that names a feature itself runs it; until 30 Dec 2026 the studio switched such pages between flow, smoke and spread.)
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
  // The ground: the colour behind the picture (runtime/src/graph/ground.js). It lives in the graph; new projects start light.
  $('grounds').hidden = !graph || !S.graph;
  for (const b of $('grounds').children) {
    b.classList.toggle('on', b.dataset.ground === (S.graph?.ground || ''));
    b.onclick = () => { if (!S.graph || (S.graph.ground || '') === b.dataset.ground) return; if (b.dataset.ground) S.graph.ground = b.dataset.ground; else delete S.graph.ground; pushHistory(); drawExport(); sendGraph(); for (const o of $('grounds').children) o.classList.toggle('on', o === b); };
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
  const win = node.ownerDocument.defaultView || window;
  const mine = (f) => (m) => { if (m.pointerId === e.pointerId) f(m); };
  const go = mine((m) => { if (!over) move(m); });
  const stop = mine(() => {
    if (over) return;
    over = true;
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) win.removeEventListener(t, stop, true);
    win.removeEventListener('pointermove', go, true); win.removeEventListener('wheel', still, { capture: true });
    held--;
    try { end(); } finally { if (!held && panelDue) { panelDue = false; drawNodePanel(); } }
  });
  held++;
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) win.addEventListener(t, stop, true);
  win.addEventListener('pointermove', go, true); win.addEventListener('wheel', still, { capture: true, passive: false });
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
  field.ownerDocument.body.append(ladder);
  // Near the bottom of the window a shorter way down reaches the last row.
  const below = steps.length - 1 - start, down = below ? Math.min(rowH, Math.max(6, 2 * (field.ownerDocument.defaultView.innerHeight - 2 - e.clientY) / (2 * below - 1))) : rowH;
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

// A small number box that is also pulled, as the large fields are: drag in it, or hold the middle button for the ladder.
// A click still types. step(): the size of a step of a drag; live(v): called on the way. The end is a "change" of the box.
function pulls(inp, step = () => 0.01, live = () => {}) {
  const give = (v) => { inp.value = tidy(v); live(+inp.value); };
  const end = (moved) => { if (moved) inp.dispatchEvent(new Event('change')); };
  inp.title += '. Drag to change it (Shift: finer), or hold the middle button; click to type';
  inp.classList.add('pulls');
  inp.addEventListener('mousedown', (e) => { if (e.button === 1 || inp.ownerDocument.activeElement !== inp) e.preventDefault(); });
  inp.addEventListener('pointerdown', (e) => {
    if (inp.disabled || (e.button !== 1 && (e.button !== 0 || inp.ownerDocument.activeElement === inp))) return;
    const v0 = parseFloat(inp.value) || 0;
    if (e.button === 1) { inp.blur(); pullLadder(e, inp, { steps: [100, 10, 1, 0.1, 0.01, 0.001], start: Math.max(0, Math.min(5, 2 - Math.round(Math.log10(step() * 10)))), value: v0, put: give, done: end }); return; }
    const st = step(); let moved = false;
    holdValue(e, inp, (m) => {
      const dx = m.clientX - e.clientX;
      if (!moved && Math.abs(dx) < 3) return;
      moved = true; inp.classList.add('dragging');
      give(m.shiftKey ? v0 + Math.round(dx / 2) * st * 0.1 : Math.round((v0 + Math.round(dx / 2) * st) / st) * st);
    }, () => { inp.classList.remove('dragging'); if (moved) end(true); else { inp.focus({ preventScroll: true }); inp.select(); } });
  });
  return inp;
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
    shapeWire(wire, { delay: v }); port.late?.(was, finished); if (finished || inp.ownerDocument.activeElement !== inp) inp.value = wire.delay || 0;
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

function valueRow({ name, help, value, base, range, step, limit = null, put, done = () => {}, port = null, angle = null, grown = null, reset = null, anim = null, live = null }) {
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
    row.follow = (v) => { if (same(v, now) || text.ownerDocument.activeElement === text) return; now = v; pick.value = text.value = toHex(v); row.classList.toggle('changed', !same(now, base)); };
    row.set = (v) => { pick.value = text.value = toHex(v); set(v, true); };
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
    field.dataset.title = field.title;
    // live: past this number the value is render only. That part of the field is hatched in amber (graph/live.js).
    const zone = live === null ? null : el('i', { className: 'zone', title: `Render only past ${tidy(live)}` });
    if (zone) field.prepend(zone);
    const paint = () => {
      bar.style.width = plain ? '0' : Math.max(0, Math.min(1, (now - lo) / ((hi - lo) || 1))) * 100 + '%';
      if (!zone) return;
      const at = Math.max(0, Math.min(1, (live - lo) / ((hi - lo) || 1)));
      zone.hidden = plain || at >= 1; zone.style.left = at * 100 + '%';
      row.classList.toggle('beyond', now > live); field.title = now > live ? `Render only: live shows ${tidy(live)}` : field.dataset.title;
    };
    // Show a value (typed values may go outside the range: the bar then grows)
    const show = (v) => { const was = lo + '|' + hi; if (v < lo) lo = v; if (v > hi) hi = v; if (grown && was !== lo + '|' + hi) grown(lo, hi); num.value = tidy(v); paint(); dial?.draw(v); };
    const snap = (v) => { const st = stepOf(); return tidy(Math.round(v / st) * st); };
    const commit = (v, finished) => { if (limit) { v = Math.min(limit[1], Math.max(limit[0], Math.round(v))); if (v === now && !finished) return; } set(v, finished); show(v); };
    row.set = (v) => commit(v, true);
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
            inp.onchange = () => { const r = [...(port.wire.range || [0, 1])]; r[i] = +inp.value || 0; shapeWire(port.wire, { range: r }); port.rangeDone?.(); }; return pulls(inp, () => r.step); };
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
const infoOpen = new Set(); // node types whose explanation is kept open across redraws, until another node (or none) is chosen
let infoFor = null; // the node chosen when it was opened
function chosen() { const now = editor?.selected ?? null; if (now !== infoFor) { infoOpen.clear(); infoFor = now; } drawNodePanel(); }
function nodeInfo(type, d) {
  const text = el('div', { className: 'nodeinfo' }, el('p', { textContent: d.help }),
    d.in.length ? el('ul', { className: 'inputs' }, ...d.in.map((i) => el('li', { innerHTML: `<b>${escapeHtml(i.name)}</b>${i.help ? ' · ' + escapeHtml(i.help) : ''}` }))) : '', usedLine(type));
  const button = el('button', { type: 'button', className: 'infobtn', textContent: 'i', title: 'What this node does (click to keep it open)' });
  const show = () => { const open = infoOpen.has(type); text.classList.toggle('pinned', open); button.classList.toggle('on', open); };
  button.onclick = () => { infoOpen.has(type) ? infoOpen.delete(type) : infoOpen.add(type); show(); placeFloat(); };
  button.onmouseenter = () => text.classList.add('peek');
  button.onmouseleave = () => text.classList.remove('peek');
  show();
  return { text, button };
}

// Where the node is used: the recipes and examples with it (contents.js usedIn, counted from the library), the recipes and
// the smallest first. A name opens it, as the menu of examples does.
const USED_SHOWN = 6;
function usedLine(type) {
  const used = usedIn(type, startsAll());
  if (!used.length) return '';
  const all = used.every((e) => e.kind === used[0].kind) ? `${used[0].kind}${used.length > 1 ? 's' : ''}` : 'recipes and examples';
  const go = (e) => el('a', { href: '#', textContent: e.short || e.title, title: `${e.title}. Click to open it as a project (in place of this one)`, onclick: (ev) => {
    ev.preventDefault();
    const key = e.kind === 'example' ? e.id.slice(8) : '';
    window.bbCount?.(e.kind === 'example' ? e.id : 'open/' + e.id);
    openStart(openingOf(e.id, S.page?.library), key);
  } });
  const kids = [`Used in ${used.length} ${all}: `];
  used.slice(0, USED_SHOWN).forEach((e, i) => kids.push(...(i ? [', '] : []), go(e)));
  if (used.length > USED_SHOWN) kids.push(` and ${used.length - USED_SHOWN} more`);
  return el('p', { className: 'usedin' }, ...kids);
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
// What the destination costs, in the bar beside it (o-cost): the nodes past realtime, and a guess of what the grids take
// on the card (render.js memoryOf), worked out a moment after the graph was sent, never while it is being changed.
function costLater(graph, wait = 1500) {
  clearTimeout(costTimer);
  costTimer = setTimeout(async () => {
    if (!S.page || S.mode !== 'graph') return;
    if (S.building) { costLater(graph, 500); return; } // (the page is still building it: its answer has the grids)
    const [w, h] = canvasSize();
    // The page built this graph already: its grids.
    const p = S.page, built = p.grids && p.blendGrids && p.graph && JSON.stringify(p.graph) === JSON.stringify(graph) ? { grids: p.grids, blendGrids: p.blendGrids } : null;
    costBytes = (await memoryOf({ graph, target: S.page.quality || 'high', w, h, ratio: 1, built }).catch(() => 0)) || 0;
    drawCost();
  }, wait);
}
function drawCost() {
  const box = $('o-cost'), b = S.mode === 'graph' && S.page?.beyond, amber = b ? b.nodes.length : 0, gb = costBytes / 1e9;
  const text = [amber ? `\u25F7 ${amber}` : '', S.mode === 'graph' && gb >= 1 ? `${gb < 10 ? gb.toFixed(1) : Math.round(gb)} GB` : ''].filter(Boolean).join(' ');
  box.hidden = !text;
  if (!text) return;
  const t = ' \u00B7 ' + text;
  if (box.textContent !== t) box.textContent = t;
  box.classList.toggle('amber', !!amber);
  box.title = (amber ? `${amber} node${amber > 1 ? 's' : ''} past realtime (amber). ` : '') + (gb >= 0.05 ? `The grids take about ${gb.toFixed(2)} GB on the video card at this destination and size (a guess from the kernels).` : '');
}
// The bar of what plays past realtime: only on target Render with amber nodes. A pause or play, or the choice, that asks
// for the other build builds it again (from where the clock is).
function drawProxy() {
  const b = S.mode === 'graph' && S.page?.beyond, render = S.page?.quality === 'ultra';
  $('proxybar').hidden = !b || !render;
  if (!b || !render) return;
  $('t-proxy').classList.toggle('on', !UI.fullPlay); $('t-fullplay').classList.toggle('on', !!UI.fullPlay);
  $('t-differs').hidden = !b.proxied || !b.memory.length;
  if (!S.building && proxyWanted() !== !!b.proxied) sendGraph();
}
for (const [id, full] of [['t-proxy', false], ['t-fullplay', true]]) $(id).onclick = () => { if (!!UI.fullPlay === full) return; UI.fullPlay = full; keepUI(); drawProxy(); };
// The group of the chosen mesh node, tinted in the picture (sop.js): what a Mesh Group writes or a node reads with "only".
let tintSent = null, tintPicked = null;
function tintNow() {
  if (tintPicked) return tintPicked;
  const id = editor?.selected, n = id && editor.graph?.nodes?.[id], d = n && S.page?.library?.[n.type];
  if (!d || (n.type !== 'meshgroup' && !d.params?.only?.choice?.includes('name'))) return null; // (a node of the SOP layer that writes or reads a group)
  const get = (k) => n.params?.[k] ?? d.params?.[k]?.v;
  if (n.type === 'meshgroup') return get('then') !== 'group' ? null : String(get('called') || '').trim() || +get('bit') || 1;
  return get('only') === 'name' ? String(get('named') || '').trim() || null : get('only') === 'group' ? +get('bit') || 1 : null;
}
const tinted = (g, tint) => (tint == null ? g : { ...g, tint });
function retint() { if (S.page && editor && tintNow() !== tintSent) sendGraph(); }
// now: at once, not 120 ms later (the first graph the studio opens: openStart).
function sendGraph(now = false) {
  clearTimeout(graphTimer); drawLayers(); // (the layers there are to show: those of this graph)
  S.stuck = ''; S.stuckNodes = []; // what was wrong was wrong with the graph before
  // The clock carries on from where it is: a new wire does not send time back to 0.
  // building: until the page answers, a number goes along even when the page did not know its node yet.
  // was: a Drive that just became a node, so that what it remembers goes along.
  liveRoom?.changed();
  const go = () => {
    // The first material of a Model in its workspace makes the Work Light read the look of every part (looksOf), which
    // builds a heavier Work Light: that build goes quietly beside the picture (gently, as the view switch did), the plain
    // Work Light draws on meanwhile, and the material shows once it is there (plan/material-quiet-30-dec-2026.md).
    // (only in the same workspace whose last build had the plain Work Light: opening a Model is built as before)
    // The first dab of glow paint does the same (glowsOf: the Work Light reads the light of the parts), and so does the first
    // brushed dab of a material: a Work Light that reads more than the last one built quietly ("l" the look, "h" the light).
    const at = modelOpen() ? editor.level.path.join('/') : null, looks = !at ? '' : (looksOf(S.graph, editor.level.path) ? 'l' : '') + (glowsOf(S.graph, editor.level.path) ? 'h' : '');
    const grew = !!looks && looks !== (looksSent.looks || '') && [...(looksSent.looks || '')].every((k) => looks.includes(k));
    // (and a change in that workspace while the quiet build is on its way: it takes its place, quietly as well)
    const quiet = !!looks && looksSent.at === at && (grew || S.lookQuiet) && !S.building && !!S.page?.mounted && S.page.backend !== 'none' && !S.renamed;
    looksSent = { at, looks };
    if (!quiet) S.building = true;
    S.sent = (S.sent || 0) + 1; tintSent = tintNow();
    sendingGraph = true; try { say('mount', { floor: UI.floor, graph: tinted(viewed(S.graph), tintSent), awake: [...awake], quality: S.page.qualityAsked, frame: Math.floor(frameNow()), ...(S.renamed ? { was: S.renamed } : {}), ...(quiet ? { gently: true } : null) }); } finally { sendingGraph = false; }
    if (quiet) S.lookQuiet = true;
    S.renamed = null;
  };
  if (now) go(); else graphTimer = setTimeout(go, 120); // (edits that come one after another go as one)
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
  else if (S.problems?.length) { list = S.problems; text = list.map((w) => (w.node ? `${nodeName(w.node)}: ` : '') + w.message).join('\n'); }
  // What builds but is most likely not meant stands on the node only, in orange (advice.js).
  const soft = S.mode === 'graph' && S.graph && m.library ? advise(S.graph, m.library).filter((a) => !list.some((w) => w.node === a.flat)) : [];
  // A Slope or an Edge Detect behind a chain that is slow to build (compile.js keepable): orange too, with the way out.
  const keep = S.mode === 'graph' ? (S.lastStats?.keepable || []).filter((k) => !list.some((w) => w.node === k.node)).map(keptHint) : [];
  // A node that reads a chain at many places for every pixel (compile.js often): the whole chain runs that many times. Orange
  // on the node that reads, as the cost it multiplies (the node read says it quietly in its panel).
  const many = S.mode === 'graph' ? (S.lastStats?.often || []).filter((x) => !list.some((w) => w.node === x.by) && !keep.some((k) => k.node === x.by)).map(oftenHint) : [];
  const spots = editor.flag([...list, ...soft.map((a) => ({ node: a.flat, message: a.message, soft: true, ...(a.fix ? { fix: a.fix } : null) })), ...keep, ...many]).filter((s) => !s.soft), bar = $('g-error');
  bar.hidden = !text;
  // One quiet line. What does not fit on it opens with a click; the node itself says it in full as well.
  if (bar.dataset.said !== text) { bar.dataset.said = text; bar.classList.remove('open'); }
  // A button for every node it is about: to its level, with the node selected.
  bar.replaceChildren(el('span', { className: 'said', textContent: text, title: text, onclick: () => bar.classList.toggle('open') }), ...(spots.length ? [el('span', { className: 'spots' }, ...spots.slice(0, 8).map((s, i) =>
    el('button', { type: 'button', textContent: 'Go to ' + nodeName(s.flat), title: 'Show this node and what is wrong with it', onclick: () => editor.reveal(i) })))] : []));
  drawWrong();
}
// The same in the panel of the node (or of the subnet that holds it). Only this part is drawn again, so the code
// you are typing stays as it is.
// What runs lower than asked in this node, and why. Quiet: nothing is wrong, but the picture can be better elsewhere.
const WHY = { target: 'target', backend: 'backend', device: 'device', limit: 'limit', grid: 'soft', often: 'often' };
// How fine a node works, from the load (compile.js): " · on every pixel", " · on 1 in 4 pixels".
const sizeText = (at) => (!(at > 0) ? '' : at >= 0.95 ? ' · works on every pixel of the picture' : ` · works on 1 in ${Math.round(1 / at)} pixels of the picture`);
function drawLower() {
  drawLowerIn('pinpanel', pinHere()); drawLowerIn('nodepanel', editor?.selected);
  placeFloat();
}
function drawLowerIn(panel, id) {
  const host = $(panel).querySelector('.nodelower');
  if (!host) return;
  const list = id ? (S.lastStats?.fallbacks || []).filter((f) => f.node && editor.holds(id, f.node)) : [];
  // A chain worked out again and again at every place (compile.js often): quiet, as the rest here.
  if (id) for (const x of S.lastStats?.often || []) if (x.node === id) list.push({ why: 'often', message: `is worked out ${x.times} times for every place, because ${nodeName(x.by)} reads it at many places. A Cache between them works it out once.`, asked: 'once', runs: `${x.times} times` });
  // Softer than the screen because of the grid it keeps its picture on (hints.js softened): quiet, as the rest here.
  if (id && S.graph?.nodes?.[id] && S.page?.library) for (const [at, message] of softened(S.graph, S.page.library)) if (at === id) list.push({ why: 'grid', message, asked: 'the screen', runs: 'the grid' + sizeText(S.lastStats?.load?.sizes?.[id]) });
  const sig = JSON.stringify(list);
  if (host.dataset.sig === sig) return;
  host.dataset.sig = sig; host.hidden = !list.length;
  host.replaceChildren(...list.map((f) => el('p', { title: `Asked: ${f.asked}. Runs: ${f.runs}.` }, el('b', { textContent: f.why === 'target' ? TARGET[S.lastStats.quality] || WHY.target : WHY[f.why] || f.why }), ' ' + f.message)));
}
function drawWrong() {
  drawWrongIn('pinpanel', pinHere()); drawWrongIn('nodepanel', editor?.selected);
  placeFloat();
}
// The hint of compile.js often, on the node that multiplies what comes before it.
const oftenHint = (x) => ({ node: x.by, soft: true,
  message: `It reads ${nodeName(x.node)}, and everything before it, at ${x.times} places for every pixel: that chain runs ${x.times} times. A Cache right before this node works it out once` });
// The hint of compile.js keepable, with its way out: "kept" on fine.
const keptHint = (k) => ({ node: k.node, soft: true, fix: { label: 'Keep input: fine', key: 'kept', value: 'fine' },
  message: `It reads the chain in front of it ${k.reads} times at every place, ${(k.size / 1e6).toFixed(1)} million characters of kernel written out: slow to build, above all on WebGL2. "kept" on fine works the chain out once into a grid twice as sharp as the canvas (a little softer)` });
function drawWrongIn(panel, id) {
  const host = $(panel).querySelector('.nodewrong');
  if (!host) return;
  const list = id ? editor.wrongAt(id) : [];
  host.hidden = !list.length; host.classList.toggle('soft', list.every((w) => w.soft));
  host.replaceChildren(...list.map((w) => el('p', {}, el('span', { textContent: (w.inside ? nodeName(w.flat) + ': ' : '') + w.message }),
    w.inside ? el('button', { type: 'button', textContent: 'Go to it', title: 'Dive in to the node that has it', onclick: () => editor.reveal(w.index) }) : '',
    w.fix ? el('button', { type: 'button', className: 'fix', textContent: w.fix.label, title: `Set "${w.fix.key}" to ${w.fix.value}`, onclick: () => editor.setFlat(w.flat, w.fix.key, w.fix.value) }) : '')));
}

const past = { list: [], at: -1 }; // undo: the graph after every change
let batching = false; // a reset of many values at once is one step to go back
// A photo inside the graph is a long text, and every moment to go back to would hold it again: here each is kept once,
// and those moments hold its number.
const bigs = [], bigAt = new Map(), BIG = 'data:big;';
const thin = (_, v) => { if (typeof v !== 'string' || v.length < 4000 || !v.startsWith('data:')) return v; if (!bigAt.has(v)) { bigAt.set(v, bigs.length); bigs.push(v); } return BIG + bigAt.get(v); };
const whole = (_, v) => (typeof v === 'string' && v.startsWith(BIG) ? bigs[+v.slice(BIG.length)] : v);
function pushHistory() {
  if (batching) return;
  const now = JSON.stringify(S.graph, thin) + '\n' + JSON.stringify(project().style || null) + '\n' + (S.size === 'fit' ? 'fit' : '') + '\n' + (project().seed || 0) + '\n' + JSON.stringify(otherDetails()); // (JSON has no line ends of its own)
  if (past.list[past.at] === now) return;
  past.list.splice(past.at + 1);
  past.list.push(now);
  if (past.list.length > 200) past.list.shift();
  past.at = past.list.length - 1;
  liveRoom?.changed();
}
// The Detail of the other comps of the project: a step of the history of one comp can change them all ("All comps to
// Detail fine").
function otherDetails() { return Object.fromEntries(project().comps.filter((c) => c.id !== S.comp).map((c) => [c.id, c.graph?.detail || null])); }
function setOtherDetails(d) { for (const c of project().comps) if (c.id !== S.comp && c.graph && c.id in d) { if (d[c.id]) c.graph.detail = d[c.id]; else delete c.graph.detail; } }
// Every comp of the project that is worked out coarser than its pixels (no Detail of its own, which is "normal", or
// "draft") to Detail "fine": one step back with Undo. Nothing changes before it is pressed.
const COARSE = (g) => !g?.detail || g.detail === 'normal' || g.detail === 'draft';
function allCompsFine() {
  const p = project(), coarse = p.comps.filter((c) => COARSE(c.id === S.comp ? S.graph : c.graph));
  for (const c of coarse) (c.id === S.comp ? S.graph : c.graph).detail = 'fine';
  if (coarse.length) { pushHistory(); drawExport(); restart(); }
  showNote(`<p>${coarse.length ? `${coarse.length} of ${p.comps.length} comp${p.comps.length === 1 ? '' : 's'} to Detail fine.` : 'Every comp already has Detail fine or finer.'}</p>`, true);
  return coarse.length;
}
function travel(step) {
  const then = past.list[past.at + step];
  if (!then || S.mode !== 'graph') return;
  const [graph, style, fit, seed, details] = then.split('\n'), [, styleWas, fitWas, seedWas, detailsWas] = past.list[past.at].split('\n');
  past.at += step;
  S.graph = JSON.parse(graph, whole);
  // Back from an example to work from before: that has its own kind of Fit.
  if (fit !== fitWas && ['fit', 'x1080'].includes(S.size)) steady(fit || 'x1080');
  // The style is of all comps: it only goes along when this very step changed it.
  if (style !== styleWas) S.project = setStyle(project(), JSON.parse(style));
  if (seed !== seedWas) S.project = setSeed(project(), +seed);
  if (details && details !== detailsWas) setOtherDetails(JSON.parse(details)); // (like the style: only when this very step changed it)
  for (const c of project().comps) dressHere(c.graph, S.project.style);
  drawSeed(); styles.draw();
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
    if (cn.type === 'layout' && layoutsNow().some((l) => l.id === level.prefix + id + SEP + cid && motionOf(l, 0, l.flows))) continue; // (the masks at rest, over a picture in which they move)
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
// The Camera of a level around the one you are in: the one that is wired into the node you are inside, or the camera of the
// project. { id, at } with at its level, or null; a level of the library is only there to look at.
function cameraAround() {
  const lib = S.page.library, { path } = editor.level;
  const found = (at, id) => {
    if (!at || at.locked || !at.g.nodes[id]) return null;
    if (at.g.nodes[id].type === 'cameramix') id = at.g.wires.find((w) => w.to[0] === id && at.g.nodes[w.from[0]]?.type === 'cameraview')?.from[0];
    return editable(at.g.nodes[id]) ? { id, at } : null;
  };
  const editable = (n) => n && !n.bypass && lib[n.type]?.gizmo?.kind === 'camera';
  const names = String(S.graph.camera || '').split(PATH), project = () => S.graph.camera && names.length <= path.length ? found(levelOf(S.graph, names.slice(0, -1), lib), names[names.length - 1]) : null;
  // A shown node of points or a volume in here is drawn by a reader of the moment, which looks through that of the project.
  const shown = String(S.graph.view || '').split(PATH), last = shown.pop(), d = shown.join(PATH) === path.join(PATH) && editor.def(last);
  if (d && !d.sink && ['points', 'volume'].includes(d.outs?.[S.graph.viewOut && d.outs[S.graph.viewOut] ? S.graph.viewOut : d.out[0]]?.type)) return project();
  for (let i = path.length - 1; i >= 0; i--) {
    const at = levelOf(S.graph, path.slice(0, i), lib), cam = at && cameraFor(at.g, path[i], []).cam;
    if (cam) return found(at, cam);
  }
  return project();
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
    // what draws through a Camera: the renderers, and every node with an input "camera" (Render Mesh, Shade, Panorama…;
    // a Render Mesh missing here left the Island without Alt + drag and the wheel, 28 Dec 2026)
    else if (['renderpoints', 'renderlines', 'rendersheet', 'fluidsurface', 'volumesurface', 'volumerender', 'rendermesh', 'shade'].includes(type(id))
      || (!insideOf(g.nodes[id], S.page.library) && editor.def(id)?.in?.some((p) => p.name === 'camera' && p.type === 'camera'))) through(g.wires.find((w) => w.to[0] === id && w.to[1] === 'camera')?.from[0] || at(S.graph.camera));
    else if (insideOf(g.nodes[id], S.page.library)) { // a subnet or a recipe (Hair): what is drawn inside looks through the camera that is wired in, or that of the project
      const wired = g.wires.filter((w) => w.to[0] === id && (isCam(w.from[0]) || type(w.from[0]) === 'cameramix'));
      if (wired.length) wired.forEach((w) => through(w.from[0])); else through(at(S.graph.camera));
    }
  }
  // A shown node of points or a volume gets a reader of the moment (compile.js): it looks through the project camera.
  const sd = editor.def(shown), sk = shown && sd && !sd.sink ? sd.outs?.[S.graph.viewOut && sd.outs[S.graph.viewOut] ? S.graph.viewOut : sd.out[0]]?.type : '';
  if ((sk === 'points' || sk === 'volume') && S.graph.camera) through(at(S.graph.camera));
  return { direct: [...direct], blended: [...blended] };
}
// The camera that the node id of this level is seen through, for what stands in space (view3d.js): { cam } with its
// numbers at this moment (null: straight from the front), { lost } when a wire moves it and only the page knows where
// it is, { flat } when nothing behind the node looks at depth. Inside a subnet the camera can be in a level around it.
function viewOf(id, at) {
  const v = cameraView(id, at), p = viewCam?.params();
  // The view camera: what stands in space is drawn where the viewport shows it (viewcam.js).
  return p && (v.cam || v.lost || (!v.flat && viewDeep())) ? { ...v, cam: p, lost: false } : v;
}
function cameraView(id, at) {
  const lib = S.page.library, path = at || editor.level.path, parts = S.graph.view ? String(S.graph.view).split(PATH) : [];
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
  const kind = (spaceGizmo(editor.graph.nodes[id] || {}, editor.def(id))?.gizmo || promotedGizmo(id)?.def.gizmo)?.kind;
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
// The camera by hand. Alt + drag (or a grip of the Camera) on a camera whose slider moves by keys or a Drive changes only
// what you see now: the graph keeps its animation and is not changed, so the project, an export and a render stay as they
// were. The page gets a copy of the graph in which those sliders stand still at the numbers of the hand (viewed). While
// it plays the camera goes back to its animation when you let go; paused it stays until time moves (Play, a step, the
// timeline) or the button on the canvas gives it back. A slider that does not move is written as it always was.
let byEye = null; // { of: Map(node -> { param: value }), at: Map(key -> slider), hand: is it held now }
// The level of the graph a node stands in (also inside a subnet), and whether a wire moves one of its sliders.
function holderOf(node, g = S.graph) {
  for (const n of Object.values(g?.nodes || {})) { if (n === node) return g; const inner = n.graph && holderOf(node, n.graph); if (inner) return inner; }
  return null;
}
const wiredSlider = (node, k) => { const g = holderOf(node); return !!g && (g.wires || []).some((w) => g.nodes[w.to[0]] === node && w.to[1] === PORT + k); };
function lookByHand(t, v) {
  if (t.node?.type !== 'cameraview' || t.knob || t.state !== undefined || typeof v !== 'number') return false;
  const held = byEye?.of.get(t.node)?.[t.param] !== undefined;
  if (!held && !keys.awake(t) && !(driveOf(t.node, t.param) && !isMuted(t.node, t.param)) && !wiredSlider(t.node, t.param)) return false;
  byEye ||= { of: new Map(), at: new Map(), hand: true };
  byEye.hand = true;
  const vals = byEye.of.get(t.node) || byEye.of.set(t.node, {}).get(t.node);
  vals[t.param] = v; byEye.at.set(t.key, t);
  if (held) say('set', { params: { [t.key]: v } }); // (the copy the page has holds this slider already)
  else { sendGraph(); drawByEye(); }
  refreshPanel();
  return true;
}
// The graph the page shows: the graph itself, or a copy with the camera where the hand put it.
let viewedLast = null, viewedPlain = null; // (the copy stands for the comp it was made of: see say)
function viewed(g) {
  if (g !== S.graph) return g;
  const shaping = modelOpen() && needsShaping() ? editor.level.path : null, kinds = modelOpen() && livePartsIn(g) ? editor.level.path : null;
  const focus = modelOpen() ? focusOf(g) : null, mats = modelOpen() ? editor.level.path : null;
  const under = camUnder(); wasUnder = under;
  // (without a hand, a view and a Model to shape or focus: the graph itself, with the switch of the view camera once it has it)
  // (the switch goes in: so viewSoon knows the builds of this graph have it and does not build the same graph once more,
  // a whole build again on the slow laptop, 5-11 s after the first picture, and a quiet one: 31 Dec 2026)
  if (!byEye && !viewCam?.active && !shaping && !focus && !kinds && !under && !mats) {
    if (!((viewUpgraded || VIEW_FIRST && !viewRefused) && S.mode === 'graph' && hasType(g, VIEW_CAMS))) return g;
    viewUpgraded = true;
    return (viewedLast = viewedPlain = { ...g, viewLive: viewNumbers(null) });
  }
  const copy = viewedLast = structuredClone(g);
  // In the workspace the picture outside the Model is dimmed: a Model Focus in front of the Output (modelfocus.js).
  if (focus) {
    // (an id without two underscores in a row: GLSL keeps those for itself, and the kernels are named after the ids)
    let fid = 'modelfocus'; while (copy.nodes[fid]) fid += 'x';
    copy.nodes[fid] = { type: 'modelfocus', params: {} };
    copy.wires = [...copy.wires.filter((w) => !(w.to[0] === focus.o && w.to[1] === 'source')), { from: focus.from, to: [fid, 'source'] },
      { from: [focus.m, 'volume'], to: [fid, 'volume'] }, { from: [focus.vs, 'hit'], to: [fid, 'hit'] }, { from: [fid, 'out'], to: [focus.o, 'source'] }];
  }
  // … and while a hand works, a quick light instead of the Shade (worklight.js): the page switches it (index.js, work).
  if (focus) {
    let wid = 'worklight'; while (copy.nodes[wid]) wid += 'x';
    const fid = copy.wires.find((w) => w.to[0] === focus.o && w.to[1] === 'source').from[0], shade = copy.nodes[focus.from[0]];
    copy.nodes[wid] = { type: 'worklight', params: { soft: workGrid() === 'half' ? 2 : 1, ...(Array.isArray(shade?.params?.environment) ? { sky: shade.params.environment } : null) } };
    // (its own Volume Surface on the coarse grid, a ray for every second cell each way: the one of the Shade works on the
    // grid of the canvas whatever size the picture is made at, and sleeps with the Shade; the focus reads this one too)
    let vid = 'worksurface'; while (copy.nodes[vid]) vid += 'x';
    copy.nodes[vid] = { ...structuredClone(copy.nodes[focus.vs]), params: { ...copy.nodes[focus.vs].params, grid: workGrid(), dither: 'off' } };
    copy.wires = [...copy.wires.filter((w) => !(w.to[0] === fid && w.to[1] === 'source') && !(w.to[0] === fid && w.to[1] === 'hit')), { from: focus.from, to: [wid, 'source'] },
      ...copy.wires.filter((w) => w.to[0] === focus.vs).map((w) => ({ from: w.from, to: [vid, w.to[1]] })), { from: [vid, 'hit'], to: [fid, 'hit'] },
      ...['color', 'normal', 'hit', 'facing'].map((k) => ({ from: [vid, k], to: [wid, k] })), ...(looksOf(g, mats) ? [{ from: [vid, 'vlook'], to: [wid, 'look'] }] : []), ...(glowsOf(g, mats) ? [{ from: [vid, 'vheat'], to: [wid, 'heat'] }] : []), { from: [wid, 'out'], to: [fid, 'source'] }];
  }
  // In the workspace of a Model the joins of its parts stay rounded at a blend of 0 (volume.js, "shaping"): a hand that
  // takes a blend up from 0 then changes a number and builds nothing. Back out of it, the exact join comes back.
  if (shaping) { let at = copy; for (const id of shaping) at = at?.nodes?.[id]?.graph; (function mark(h) { for (const n of Object.values(h?.nodes || {})) { if (n.type === 'volumecombine') n.shaping = true; if (n.graph) mark(n.graph); } })(at); }
  // The parts of that Model have their kind as a number (volume.js liveKindOf): another kind, or a sphere that turns oval,
  // changes a number and builds nothing (choose, in the panel; the workspace).
  // The parts of that Model have their glow, and (matsLive) their material, as numbers (volume.js livemat): a click
  // there builds nothing.
  if (mats) { const mt = matsLive(copy, mats), gl = glowsLive(copy, mats); let at = copy; for (const id of mats) at = at?.nodes?.[id]?.graph; for (const [id, n] of Object.entries(at?.nodes || {})) { const m = mt && !at.wires?.some((w) => w.to[0] === id && MAT_NUMS.includes(w.to[1])) && liveMatOf(n); if (m) n.params = { ...n.params, material: 'own', ...m }; if (gl && n.type === 'shape3d' && !n.keys?.glow && !at.wires?.some((w) => w.to[0] === id && w.to[1] === 'glow')) n.params = { ...n.params, glow: +n.params?.glow || GLOW_AWAKE }; } }
  if (under) { const f = floorOf(copy); if (f) copy.wires = copy.wires.filter((w) => w.from[0] !== f.id); }
  if (kinds) { let at = copy; for (const id of kinds) at = at?.nodes?.[id]?.graph; for (const [id, n] of Object.entries(at?.nodes || {})) { if (!liveParts.has(kinds.join('/') + '/' + id)) continue; const k = n.type === 'shape3d' && liveKindOf(n.params?.shape ?? 'sphere', n.params?.oval); if (k > 0 && !n.keys?.shape) n.params = { ...n.params, shape: 'any', livekind: k }; } }
  if (byEye) (function walk(a, b) {
    for (const [id, n] of Object.entries(a?.nodes || {})) {
      const vals = byEye.of.get(n), m = b.nodes[id];
      if (vals && m) {
        m.params = { ...m.params, ...vals }; for (const k of Object.keys(vals)) setMute(m, k, true);
        b.wires = (b.wires || []).filter((w) => !(w.to[0] === id && w.to[1].startsWith(PORT) && w.to[1].slice(PORT.length) in vals)); // a wire that moves it waits too
      }
      if (n.graph && m?.graph) walk(n.graph, m.graph);
    }
  })(g, copy);
  // With a Camera the copy carries the view as live numbers (runtime/src/graph/viewswitch.js): moving it, going back to
  // the Camera and Flat build nothing. A copy of its own, with the Camera set to the view, only where the page could not
  // do that (a camera that turns points, or no Camera at all).
  // The first build of a graph has no switch (it would make that build slower on WebGL2): it comes a moment after the
  // first picture, in a quiet build of its own (viewSoon), and from then on in every build of that graph. The page puts
  // a switch only where a camera gives its parts to what draws with a depth.
  const cams = S.mode === 'graph' && hasType(g, VIEW_CAMS);
  if (cams && (viewUpgraded || VIEW_FIRST && !viewRefused || viewCam?.active)) { copy.viewLive = viewNumbers(viewCam?.active ? viewCam.params() : null); viewUpgraded = true; }
  viewAssumed = cams && !!viewCam?.active && viewLiveNow();
  viewKeys = viewCam?.active && !viewAssumed ? viewCopy(copy, viewCam.params(), { mute: setMute, port: PORT, sep: SEP, deep: viewDeep() }) : [];
  return copy;
}
// Give the camera back to its animation.
function letGo() {
  if (!byEye) return;
  byEye = null; sendGraph(); drawByEye(); refreshPanel();
}
// Keep the view: as a key at this moment (the Drive then swings around the keys, as with any first key), or as the
// value of the slider, with its keys and Drive put to sleep (the ~ on the node wakes them). A slider a wire moves is
// not kept: the wire stays what moves it.
function keepByEye(as) {
  if (!byEye) return;
  const list = [...byEye.at.values()].filter((t) => !wiredSlider(t.node, t.param)), vals = (t) => byEye.of.get(t.node)[t.param];
  if (!list.length) return;
  for (const t of list) {
    if (as === 'key') keys.keyAt(t, vals(t));
    else { (t.node.params ||= {})[t.param] = vals(t); setMute(t.node, t.param, true); }
  }
  byEye = null; drawByEye();
  graphChanged({ rebuild: true }); editor?.draw();
}
function drawByEye() {
  const box = $('byhand-box'), wired = byEye ? [...byEye.at.values()].every((t) => wiredSlider(t.node, t.param)) : false;
  box.hidden = !byEye;
  for (const b of box.querySelectorAll('.keep')) { b.disabled = wired; b.title = wired ? 'A wire moves this camera: change what goes into the wire, or take the wire away' : b.dataset.help; }
}
$('byhand').onclick = () => letGo();
for (const b of document.querySelectorAll('#byhand-box .keep')) { b.dataset.help = b.title; b.onclick = () => keepByEye(b.dataset.as); }
// The Layouts of the graph as it is now, also those inside a subnet, and the block a node stands in (runtime/src/graph/layout.js).
function layoutsNow() {
  const out = [];
  (function walk(g, prefix) {
    for (const [id, n] of Object.entries(g?.nodes || {})) {
      if (n.type === 'layout' && !n.bypass) { const p = { ...Object.fromEntries(Object.entries(S.page.library.layout.params).map(([k, q]) => [k, q.v])), ...atNow(id, n, prefix, g).params }; out.push({ ...p, id: prefix + id, wired: (g.wires || []).some((w) => w.to[0] === id && w.to[1] === PORT + 'arrange'), flows: !!n.keys?.flow || !!n.drives?.flow || (g.wires || []).some((w) => w.to[0] === id && w.to[1] === PORT + 'flow') }); }
      const inner = insideOf(n, S.page.library); if (inner) walk(inner, prefix + id + SEP);
    }
  })(S.graph, '');
  return out;
}
// The same as they are in the picture at this moment: what keys, a wire, a Drive or its own motion makes of them. The page
// tells that while a mask is drawn over it (askMasks); before it did, they are at rest.
let masksAsked = false;
function askMasks(on) { if (on === masksAsked) return; masksAsked = on; if (!on) S.masksNow = null; say('masks', { on }); }
// second: the text of the arrangement that is drawn when it is not the first one ("tall" or "tablet"); inTall is that
// text while it is drawn, else false (studio/maskedit.js).
const layoutsLive = () => layoutsNow().map((l) => { const c = screenOf(l), second = c === 'tablet' ? 'tablet' : 'tall'; return { ...l, second, inTall: c !== 'wide' && tallOf(l.rows, l[second]) ? second : false, ...S.masksNow?.[l.id] }; });
// Which arrangement is in the picture, 'wide', 'tablet' or 'tall': a wire that says it is only known by the picture itself.
const screenOf = (l, view = viewNow()) => (!l ? 'wide' : classOf(l.wired && l.choose === 'by slider' ? S.lastStats?.layouts?.[l.id] ?? 0 : wantedOf(l, view), hasTablet(l)));
const atOf = (c) => ({ wide: 0, tablet: 0.5, tall: 1 })[c];
// The screen the canvas is (core/screens.js): as the first Layout says, else by its shape (less wide than high is tall,
// less than 1.6 times as wide a tablet). On a tall screen or a tablet a slider with a value of its own for it shows and
// changes that one.
const screenNow = () => { if (S.mode !== 'graph' || !S.graph || !S.page?.library) return 'wide'; const l = layoutsNow()[0]; return l ? screenOf(l) : classOf(screenByShape(viewNow(), true), true); };
let tallWas = null; // (the panel is drawn again when the canvas becomes another screen)
const blockNames = () => [...new Set(layoutsNow().flatMap((l) => [readLayout(l.rows).root, tallOf(l.rows, l.tall)?.root, l.tablet ? tallOf(l.rows, l.tablet)?.root : null].filter(Boolean).flatMap(blocksOf)))];
// What "in" can say: a block that is there more than once as all of them, and each by itself.
const timesNow = (name) => timesOf(name, layoutsNow());
const placesNow = () => blockNames().filter((x) => x === x.trim() && !/ \d+$/.test(x)).flatMap((x) => { const n = timesNow(x); return n > 1 ? [x, ...Array.from({ length: n }, (_, i) => `${x} ${i + 1}`)] : [x]; });
const placeName = (x) => { const n = timesNow(x); return n > 1 ? `${x} (all ${n})` : / \d+$/.test(x) ? `${x} (only this one)` : x; };
// A node in a block that is there more than once: the sliders are for every copy, and here a copy gets values of its own.
const copyAt = new Map(); // node -> the copy its panel shows, 0 is all of them
function copyRows(id, node, d, shown, { val, tgt }) {
  const many = node.params?.in && !node.bypass ? timesNow(node.params.in) : 1;
  if (many < 2) return null;
  const at = Math.min(copyAt.get(editor.level.prefix + id) || 0, many), host = el('div', { className: 'copies' });
  const own = node.copies?.[at] || {}, pick = (i) => { copyAt.set(editor.level.prefix + id, i); drawNodePanel(); };
  host.append(el('div', { className: 'copyhead' }, el('span', { textContent: 'Copies', title: `"${node.params.in}" is there ${many} times. The sliders below are for every copy; choose one to give it values of its own` }),
    el('div', { className: 'seg' }, ...Array.from({ length: many + 1 }, (_, i) => el('button', { type: 'button', className: i === at ? 'on' : '', textContent: i || 'All', title: i ? `Values for copy ${i} alone` : 'The sliders below, for every copy', onclick: () => pick(i) }, ...(i && Object.keys(node.copies?.[i] || {}).length ? [el('i', { className: 'owned' })] : []))))));
  const inkOf = { toHex, fromHex: (h) => fromHex(h) };
  const keyOfCopy = (k, i) => { const key = tgt(k)?.key || `${editor.level.prefix}${id}_${k}`; return key.endsWith('_' + k) ? `${key.slice(0, -k.length - 1)}${AGAIN}${i}_${k}` : null; };
  if (!at) {
    host.append(varyRows({ node, many, list: shown.filter(([k]) => k !== STATE), value: val, io: { ...inkOf, valueRow, seed: () => project().seed || 0, graph: () => editor.graph, files: pickFiles, rebuild: () => sendGraph(), redraw: () => drawNodePanel(), done: () => { pushHistory(); drawExport(); if (layoutsNow().some((l) => l.flows || l.flow || l.speed)) sendGraph(); },
      live: (k, i, v) => { const p = d.params[k], key = keyOfCopy(k, i); if (!key || S.building || (p.choice && !p.dom) || p.wakes && !((`${editor.level.prefix}${id}_${k}`) in S.page.values) || !p.dom && !p.file && !((`${editor.level.prefix}${id}_${k}`) in S.page.values)) return false; say('set', { params: { [key]: v } }); return true; } } }));
    return host;
  }
  const wired = (k) => !!node.keys?.[k] || !!node.drives?.[k] || editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k);
  const store = (k, v) => {
    const all = { ...node.copies }, mine = { ...all[at] };
    if (v === undefined) delete mine[k]; else mine[k] = v;
    if (Object.keys(mine).length) all[at] = mine; else delete all[at];
    if (Object.keys(all).length) node.copies = all; else delete node.copies;
  };
  // The running graph takes a number, a colour or words of a copy as they are; anything else builds it again.
  const send = (k, p, v) => {
    const key = tgt(k)?.key || `${editor.level.prefix}${id}_${k}`, flat = key.slice(0, -k.length - 1);
    if (key.endsWith('_' + k) && !(p.choice && !p.dom) && !wired(k) && !p.wakes && (key in S.page.values || p.dom) && !S.building) say('set', { params: { [`${flat}${AGAIN}${at}_${k}`]: v } }); else sendGraph();
  };
  const can = shown.filter(([k, p]) => !p.blocks && !p.file && !p.code && !p.out && !p.fixed && !p.lines && !p.table && !p.states && k !== STATE), word = ([k, p]) => p.label || k;
  for (const [k, p] of can) {
    if (!(k in own)) continue;
    const base = val(k, p), drop = el('button', { type: 'button', className: 'undo follow', textContent: '×', title: 'Follow the slider of all copies again', onclick: () => { store(k, undefined); pushHistory(); sendGraph(); drawExport(); drawNodePanel(); } });
    const done = () => { pushHistory(); drawExport(); };
    let row;
    if (p.choice || p.text) {
      const field = p.choice ? el('select', {}, ...p.choice.map((c) => el('option', { value: c, textContent: c }))) : el('input', { type: 'text', spellcheck: false });
      field.value = own[k];
      if (p.choice) field.onchange = () => { store(k, field.value); send(k, p, field.value); done(); };
      else { field.oninput = () => { store(k, field.value); send(k, p, field.value); }; field.onchange = done; }
      row = el('div', { className: p.choice ? 'param choice' : 'param line' }, el('label', { textContent: word([k, p]), title: p.help || k }), field);
    } else {
      const isInk = isColour(startOf(d, k)), rgb = (v) => (isInk && typeof v === 'string' ? fromHex(v) : v);
      row = valueRow({ name: word([k, p]), help: p.help, value: rgb(own[k]), base: rgb(base), range: isInk ? null : node.ranges?.[k] || p.soft || [p.min, p.max], step: p.step,
        put: (v) => { v = isColour(v) ? v.map((x) => +x.toFixed(4)) : tidy(v); store(k, v); send(k, p, v); }, done });
    }
    row.dataset.copy = k; host.append(el('div', { className: 'copyrow' }, row, drop));
  }
  const left = can.filter(([k]) => !(k in own)), more = el('select', { className: 'copyadd' }, el('option', { value: '', textContent: `Give copy ${at} its own…` }), ...left.map((x) => el('option', { value: x[0], textContent: word(x) })));
  more.onchange = () => { const k = more.value, p = d.params[k], v = varyOf(node, k) ? variedValue(varyOf(node, k), p, at - 1, many, project().seed) : val(k, p); store(k, Array.isArray(v) ? [...v] : v); send(k, p, v); pushHistory(); drawExport(); drawNodePanel(); };
  if (left.length) host.append(more);
  return host;
}
// What the Texts in a block need (layout.js, "hug"), measured here as the page does it: also for a screen that is not there.
let hugRuler = null;
function hugNow(name, axis, across, view) {
  const found = [], d = S.page?.library?.text; if (!d) return null;
  const nth = +/ (\d+)$/.exec(name)?.[1] || 1, isIn = (n) => { const at = keyOf(n.params?.in); return at === name || at === baseOf(name); }; // (a repeat: with what that copy has of its own)
  (function walk(g, prefix) {
    for (const [id, n] of Object.entries(g?.nodes || {})) {
      if (n.type === 'text' && !n.bypass && isIn(n)) found.push({ ...Object.fromEntries(Object.entries(d.params).map(([k, q]) => [k, q.v])), ...atNow(id, n, prefix, g).params, ...n.copies?.[nth] });
      const inner = insideOf(n, S.page.library); if (inner) walk(inner, prefix + id + SEP);
    }
  })(S.graph, '');
  if (!found.length) return null;
  if (!hugRuler) { hugRuler = el('div', { className: 'gizmo-measure' }); document.body.append(hugRuler); }
  return Math.max(...found.map((p) => hugOf(hugRuler, p, axis, across, view)));
}
// The blocks on three screens beside each other: only lines and names, so it costs nothing. A click takes that format.
const SCREENS = [['16:9', 1920, 1080], ['4:3', 1440, 1080], ['1:1', 1080, 1080], ['9:16', 1080, 1920]];
const WALL_FIRST = ['16:9', '9:16', '4:3', '1:1'];
function layoutSketches(id) {
  const host = el('div', { className: 'sketches' });
  host.refresh = () => {
    const now = screen.k; screen.k = 1; // (each of these is shown at its own size)
    const l = layoutsNow().find((x) => x.id === editor.level.prefix + id), first = l && readLayout(l.rows).root, second = l && tallOf(l.rows, l.tall)?.root, mid = l && hasTablet(l) && tallOf(l.rows, l.tablet).root;
    host.replaceChildren(...(l ? SCREENS : []).map(([name, w, h]) => {
      const c = screenOf(l, [w, h]), tree = c === 'tall' ? second || mid || first : c === 'tablet' ? mid || first : first, tall = tree !== first ? c : '', high = 84, k = high / Math.max(w, h), safe = (t) => t.replace(/[<>&]/g, '');
      const rects = [...solveLayout(tree, [w, h], l.gap, l.pad, hugNow, l.inset).blocks].map(([n, r]) => { const [x, y, a, b] = r.map((v) => +(v * k).toFixed(1)), short = safe(n).slice(0, Math.max(0, Math.floor(a / 4.4)));
        return `<rect x="${x}" y="${y}" width="${a}" height="${b}" rx="1.5"><title>${safe(n)}</title></rect>` + (b > 9 && short.length > 1 ? `<text x="${x + a / 2}" y="${y + b / 2 + 3}">${short}</text>` : ''); }).join('');
      return el('button', { type: 'button', title: `${name}${second || mid ? (tall ? `, the ${tall} arrangement` : ', the first arrangement') : ''}. Click for this format`, innerHTML: `<svg width="${w * k}" height="${h * k}" viewBox="0 0 ${w * k} ${h * k}">${rects}</svg><small>${name}${tall ? ' · ' + tall : ''}</small>`,
        onclick: () => document.querySelector(`#sizes [data-size="${w}x${h}"]`)?.click() });
    }));
    screen.k = now;
  };
  host.refresh();
  return host;
}
function areaOf(node) {
  const name = node?.params?.in;
  if (!name || !S.page?.library?.layout) return null;
  // (what the page said, or for a moment what is known here: then without what a wire gives it)
  const got = blocksFor(layoutsLive().map((l) => (S.masksNow?.[l.id] ? l : { ...l, at: atOf(screenOf(l)), move: motionOf(l, frameNow() / 60, l.flows) })), viewNow(), hugNow).all.get(keyOf(name));
  return got ? { at: got.at, name, grow: got.grow[got.k] } : null;
}
// A new node follows the names of the project's style that its definition says ("style"), when the project has them.
function styleNew(node) {
  const names = Object.entries(S.page?.library?.[node.type]?.style || {}).filter(([k, name]) => partOf(node, k) === 'sizes' && name in (S.project?.style?.sizes || {}));
  if (names.length && !node.style) node.style = Object.fromEntries(names);
}
// What the nodes say in "in", as names in small letters, once for every node.
const inMasks = () => { const out = []; (function walk(g) { for (const n of Object.values(g?.nodes || {})) { if (n.params?.in && !n.bypass) out.push(keyOf(n.params.in)); const inner = insideOf(n, S.page.library); if (inner) walk(inner); } })(S.graph); return out; };
const masks = createMasks($('gizmos'), {
  editor: () => editor, graph: () => S.graph, library: () => S.page.library, hug: hugNow,
  view: () => viewNow(), frame: () => gizmos.frame(),
  layouts: layoutsLive, now: (id) => S.masksNow?.[editor.level.prefix + id] || null,
  taken: () => new Set(inMasks()), count: (name) => inMasks().filter((x) => x === name).length,
  placeable: () => Object.entries(editor.graph.nodes).map(([id, node]) => ({ id, node, def: editor.def(id) })).filter((q) => q.def?.params.in?.blocks === true),
  behind: () => UI.layout === 'behind', redraw: () => gizmos.draw(),
  live: (id, k, text) => gizmoSet(id, k, text), done: (id) => gizmoDone(id),
  commit: () => { pushHistory(); sendGraph(); drawExport(); editor.draw(); drawNodePanel(); gizmos.draw(); },
});
// Behind the nodes the graph lies over the picture: a press on an empty place there is for the masks of the selected Layout.
{
  const graph = $('graph'), open = () => S.mode === 'graph' && editor && !UI.play && !editor.level.locked;
  graph.addEventListener('pointerdown', (e) => {
    if (!open() || e.button !== 0) return;
    const badge = e.target.closest('.inblock');
    if (badge) { const id = badge.closest('.node').dataset.id; e.preventDefault(); e.stopImmediatePropagation(); graph.focus({ preventScroll: true }); editor.select(id); masks.carry(e, id, graph); return; }
    if (masks.take(e)) { e.preventDefault(); e.stopImmediatePropagation(); graph.focus({ preventScroll: true }); }
  }, true);
  graph.addEventListener('pointermove', (e) => { graph.classList.toggle('overmask', open() && masks.hover(e)); });
}
let exportLater = 0;
// A node that can stand in space by a choice (a Falloff "in space") gets the arrows of what stands in space then.
const spaceGizmo = (node, def) => (def?.gizmo?.inSpace && (node.params?.[def.gizmo.inSpace] ?? def.params[def.gizmo.inSpace]?.v) === 'space' ? { ...def, gizmo: { kind: 'space' } } : def);
// The Camera node that Alt + drag in the picture moves when the view is locked to it: always one the picture is seen
// through, never just the one that is selected. Through a Camera Blend there is no single one: then the drag takes a
// Camera of the Blend (the selected one, else the first) and looks through it (take), so what you move is what you see.
// aim(k): its slider k.
function realCamera() {
  if (S.mode !== 'graph' || !S.graph || !editor) return null;
  const { direct, blended } = editor.level.locked ? { direct: [], blended: [] } : seenThrough(), sel = editor.selected;
  const id = direct.includes(sel) || blended.includes(sel) ? sel : direct[0] || blended[0];
  const far = !id && editor.level.path.length ? cameraAround() : null;
  if (far) {
    const { g, prefix } = far.at, node = g.nodes[far.id], def = S.page.library[node.type];
    return { id: far.id, node: atNow(far.id, node, prefix, g), def, raw: node, aim: (k) => aim(far.id, k, prefix, g), set: (k, v) => put(aim(far.id, k, prefix, g), def.params[k], v) };
  }
  return id ? { id, node: atNow(id, editor.graph.nodes[id]), def: editor.def(id), raw: editor.graph.nodes[id], aim: (k) => aim(id, k), take: direct.includes(id) ? null : () => editor.setCamera(id) } : null;
}
function canPick() { return S.mode === 'graph' && !!S.graph && !!editor && !editor.level.locked && !modelOpen(); }
// What the handles know of node id (gizmo.js api.node): its numbers now, what is wired into it, where it stands.
function gizmoNode(id) {
  const node = S.mode === 'graph' && S.graph && id && editor.graph.nodes[id], def = node && spaceGizmo(node, editor.def(id));
  // The default light of a Light Cast has its arrow only while no Light is wired in.
  if (def?.gizmo?.kind === 'sun' && editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === 'light')) return null;
  // With the floor grid a flat picture stands in space as a card, so the handles of a flat node would be in the wrong place.
  if (UI.floor && camShown() && !['camera', 'sun', 'light', 'space'].includes((def?.gizmo || promotedGizmo(id)?.def.gizmo)?.kind)) return null;
  // wired: the inputs that have a wire (a Light whose "pos" is wired is not dragged by hand)
  if (!def || editor.level.locked) return null;
  const wired = new Set(editor.graph.wires.filter((w) => w.to[0] === id && !w.add).map((w) => w.to[1]));
  const found = def.gizmo ? { id, node: atNow(id, node), def } : promotedGizmo(id), n = found && { ...found, wired, area: areaOf(found.node), ...(found.node.type === 'layout' ? (({ inTall, second }) => ({ tall: inTall, second }))(layoutsLive().find((l) => l.id === editor.level.prefix + id) || {}) : null) };
  return n && hand?.id === id ? { ...n, node: { ...n.node, params: { ...n.node.params, ...hand.values } } } : n;
}
const gizmos = createGizmos($('gizmos'), {
  masks,
  frame: () => { const r = box.getBoundingClientRect(), v = canvasView(); return { left: r.left, top: r.top, width: r.width, height: r.height, cssWidth: v.w, cssHeight: v.h }; },
  // How high the block of an HTML node is on the page, in CSS pixels of the canvas (its height is what its HTML needs)
  htmlHeight: (id) => { try { return frame.contentDocument?.querySelector(`[data-live-html="${CSS.escape((editor?.level.prefix || '') + id)}"]`)?.offsetHeight || 0; } catch { return 0; } }, // (the page has the id of the flat graph: in a subnet with its prefix)
  node: () => gizmoNode(editor?.selected),
  // Any node of the level shown, as node() gives the selected one (for picking a shape in the picture: pickshape.js).
  nodeOf: (id) => gizmoNode(id),
  // Picking a shape in the picture (Ctrl/Cmd + click): in the graph, on a level that can be changed, not in the workspace
  // of a Model (it picks its parts with a plain click); over the picture: the empty graph over it, the handles, the stage.
  canPick,
  // While a handle is dragged the panels stay where they are (so they do not jump); a panel the handles come under goes
  // see-through and lets the pointer pass, until the drag ends (then placeFloat moves it aside).
  dragOver: (box) => {
    for (const id of ['nodefloat', 'pinfloat']) {
      const e = $(id), r = !e.hidden && box && e.getBoundingClientRect();
      e.classList.toggle('seethrough', !!r && r.left < box[2] && r.right > box[0] && r.top < box[3] && r.bottom > box[1]);
    }
  },
  snapping: () => UI.shapeSnap !== false, // (snapping of shapes to each other: the menu of the picture switches it)
  dotsOn: () => UI.shapeDots !== false, // (the faint dots of the shapes that are not selected: the menu of the picture)
  // Does the work feel a plain click (clicks.js)? Then a dot lets it pass. (Kept while the graph is the same object with
  // the same types of nodes and as many wires.)
  feelsClicks: () => {
    const g = S.graph, key = g && [Object.values(g.nodes).map((n) => n.type).join(), g.wires.length, (S.project?.comps || []).length].join();
    if (!g) return false;
    if (clickMemo.g !== g || clickMemo.key !== key) clickMemo = { g, key, on: feelsClicks(g, S.page?.library, S.project?.comps || []) };
    return clickMemo.on;
  },
  overPicture: (t) => !!t?.closest?.('#gizmos, #stage') || (UI.layout === 'behind' && (t === $('graph') || (!!t?.closest?.('#graph') && ['world', 'nodes', 'frames', 'wires', 'graph'].some((k) => t.classList?.contains(k))))),
  // (only what reaches the picture that is shown: a shape that goes nowhere is chosen by its node)
  levelIds: () => {
    if (!(S.mode === 'graph' && S.graph && editor && !editor.level.locked)) return [];
    const shown = editor.shownIds ? editor.shownIds(choosing) : null;
    return Object.keys(editor.graph.nodes).filter((id) => !editor.graph.nodes[id].bypass && (shown ? shown.has(id) : !editor.isIdle(id)));
  },
  view: viewOf, askMasks, masksNow: (n) => S.masksNow?.[editor.level.prefix + n.id],
  hug: hugNow,
  byHand: (id) => hand?.id === id,
  // The points of a Point Tracker (kind "places"): where they are now, whether a click makes one, and what a hand does to them.
  tracker: (id) => ({ now: trackerNow(id), placing: placing === id, still: S.paused || !!S.lastStats?.still }),
  placeAt: (id, x, y, i = -1) => setPlaces(id, (list, step) => (i < 0 ? [...list, { x, y, at: step }] : list.map((q, k) => (k === i ? { x, y, at: step } : q)))),
  placeGone: (id, i) => setPlaces(id, (list) => list.filter((_, k) => k !== i)),
  select: (id) => editor.select(id),
  // Every other Shape 3D, Extrude and lamp of this level that is in the picture, as far as its place is known here.
  spots: () => {
    if (S.mode !== 'graph' || !S.graph || !S.page?.library || !editor || editor.level.locked || modelOpen()) return []; // (in the workspace of a Model the hover shows them)
    const g = editor.graph, moved = (id) => g.wires.some((w) => w.to[0] === id && ['pos', ...['x', 'y', 'z', 'height'].map((k) => PORT + k)].includes(w.to[1]));
    return Object.entries(g.nodes).filter(([id, n]) => ['shape3d', 'meshin', 'extrude', 'lightsrc'].includes(n.type) && id !== editor.selected && !n.bypass && n.params?.kind !== 'sun' && !moved(id)).flatMap(([id, n]) => {
      const view = viewOf(id), def = editor.def(id);
      return view.seen && !view.flat && !view.lost ? [{ id, title: n.name || def.title, def, cam: view.cam, node: atNow(id, n) }] : [];
    });
  },
  // The Camera that Alt + drag in the picture moves: always one the picture is seen through, never just the
  // one that is selected. Through a Camera Blend there is no single one: then the drag takes a Camera of the
  // Blend (the selected one, else the first) and looks through it (take), so what you move is what you see.
  // A 3D graph without a Camera has the view camera to navigate (viewcam.js: the viewport only).
  camera: () => realCamera() || (viewDeep() && S.mode === 'graph' ? { id: VIEW_ID, view: true } : null),
  viewNav: (m) => viewCam.nav(m),
  lookThrough: (id) => { viewCam.back(); if (editor.graph.nodes[id]?.type === 'cameraview' && !seenThrough().direct.includes(id)) editor.setCamera(id); },
  visible: () => S.mode === 'graph' && UI.graph && !UI.play,
  // the workspace of a Model (modelspace.js): what the handles of the selected part show there
  shaping: () => (modelSpace && modelOpen() ? { arrows: modelSpace.arrows(), sizes: modelSpace.sizes(), rings: modelSpace.rings() } : null),
  set: gizmoSet, done: gizmoDone,
  pointPicked: () => drawNodePanel(),
});
function gizmoSet(id, k, v) {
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
    const t = aim(id, k);
    if (!t || byHand(id, k, t, typeof v === 'number' ? Math.round(v * 100) / 100 : v)) return;
    put(t, editor.def(id).params[k], v, editor.isIdle(id));
}
// A number from the canvas into its slider, on this level or on one around it.
function put(t, p, v, idle = false) {
    if (!t) return;
    const next = typeof v === 'number' ? Math.round(v * 100) / 100 : v;
    if (lookByHand(t, next)) return;
    if (keys.write(t, next)) { refreshPanel(); return; }
    writeParam(t, next); if (!idle) wakeUp(t); followTwins(t.node);
    if (t.key in S.page.values || S.building || ((p.dom || p.asset) && !idle)) say('set', { params: { [t.key]: next } });
    // While a handle or the camera is dragged only the picture has to keep up. Writing the
    // project down (drawExport keeps a copy in the browser) waits until the drag pauses or ends.
    clearTimeout(exportLater); exportLater = setTimeout(drawExport, 250);
    refreshPanel();
}
// Auto mirror (modelparts.js mirrorParams): a part of a Model with a twin across the middle ("mirrorOf" on the twin)
// takes it along, whatever moved it: a handle, the workspace or the panel. The twin follows; it leads nothing.
function followTwins(node) {
  const g = editor?.graph;
  if (!g || node?.type !== 'shape3d' || node.mirrorOf || editor.level.owner?.kind !== 'model') return;
  const id = Object.keys(g.nodes).find((k) => g.nodes[k] === node);
  if (!id) return;
  for (const [tid, n] of Object.entries(g.nodes)) {
    if (n.mirrorOf !== id) continue;
    for (const [k, v] of Object.entries(mirrorParams(node.params || {}))) if (JSON.stringify(n.params?.[k]) !== JSON.stringify(v) && editor.def(tid)?.params?.[k]) gizmoSet(tid, k, v);
  }
}
function gizmoDone(id) {
    if (hand) { for (const t of hand.lent.values()) keys.lend(t, false); hand = null; }
    if (byEye?.hand) { byEye.hand = false; if (!S.clock.paused) letGo(); } // playing: back to its animation
    floatSide.went = false;
    clearTimeout(exportLater); if (keys.finish()) { drawExport(); pushHistory(); } drawNodePanel();
}
// ---------------------------------------------------------------- the view camera (viewcam.js)
// The viewport looks through a camera of its own; the graph, an export, the Player and a render keep the Camera node.
// A 3D graph without a Camera has one too: a graph that draws a volume, a fluid surface, a mesh or a sheet.
const DEEP3D = ['volumesurface', 'volumerender', 'fluidsurface', 'rendermesh', 'rendersheet'];
const hasType = (g, list) => Object.values(g?.nodes || {}).some((n) => list.includes(n.type) || (n.graph && hasType(n.graph, list)));
function viewDeep() { return S.mode === 'graph' && !!S.graph && !!editor && !realCamera() && hasType(S.graph, DEEP3D); }
let viewKeys = []; // the names of the numbers of the Cameras in the copy the page has (viewCopy)
// The numbers of the view go to the page only when it has built the copy they belong to; else they wait for it.
let viewWaiting = null, viewAssumed = false;
// viewUpgraded: the builds of this graph carry the switch of the view camera; viewRefused: the page could not build it.
let viewUpgraded = false, viewRefused = false, viewLater = 0;
let sendingGraph = false, looksSent = { at: null, looks: '' }; // (the workspace of the last graph sent, and what its Work Light read: 'l' the materials, 'h' the light of the parts; sendGraph)
// A moment after the first picture of a graph with a camera, while nothing else is asked, the same graph is built once
// more with the switch, beside the picture that runs (the page keeps it running until the new kernels are there, and
// keeps what its blocks held). It hands the kernels to the browser one per picture (gently), and S.building stays as
// it is: a slider that is moved meanwhile still goes to the page. Moving the view before it is there builds a copy
// with the switch, as before.
const VIEW_SOON = 1500;
function viewSoon() {
  clearTimeout(viewLater);
  viewLater = setTimeout(() => {
    if (viewUpgraded || viewRefused || S.building || S.viewUpgrading || S.mode !== 'graph' || !S.graph || !S.page?.mounted || S.page.backend === 'none') return;
    if (!hasType(S.graph, VIEW_CAMS) || S.graph.nodes?.[VIEW_ID] || viewLiveNow()) return;
    if (document.hidden) { viewSoon(); return; }
    viewUpgraded = true; S.viewUpgrading = true;
    say('mount', { floor: UI.floor, graph: tinted(viewed(S.graph), tintSent), awake: [...awake], quality: S.page.qualityAsked, frame: Math.floor(frameNow()), gently: true });
  }, VIEW_SOON);
}
// The numbers of the View Switch: the view, or "on" 0 for the Camera itself.
const LIVE = /_vsw_([a-z]+)$/;
const VIEW_CAMS = ['cameraview', 'cameramix', 'camera'];
const liveKeys = () => Object.keys(S.page?.values || {}).filter((k) => LIVE.test(k));
// Does the page the studio has now move the view with live numbers?
function viewLiveNow() { return liveKeys().some((k) => k.endsWith('_vsw_on')); } // (while it builds: the page before, whose numbers wait)
function sendView() {
  if (!viewWaiting || S.building || !S.page?.values) return;
  if (viewLiveNow()) {
    const v = viewNumbers(viewWaiting.p); viewWaiting = null;
    say('set', { params: Object.fromEntries(liveKeys().map((k) => [k, v[LIVE.exec(k)[1]]]).filter(([, x]) => x !== undefined)) });
    return;
  }
  if (!viewWaiting.p) { viewWaiting = null; return; }
  const keys = viewKeys.filter((k) => k in S.page.values);
  if (!keys.length) return;
  const p = viewWaiting.p; viewWaiting = null;
  say('set', { params: Object.fromEntries(keys.map((k) => [k, p[k.slice(k.lastIndexOf('_') + 1)]])) });
}
// Does the work read the wheel itself? Then the plain wheel and two fingers stay its own, and Alt + wheel is the view's.
function workWheel(g) {
  if (/"source":"wheel"/.test(JSON.stringify(g?.nodes || {}))) return true; // a Drive or Modulate on the wheel
  return (function any(h) {
    return Object.entries(h?.nodes || {}).some(([id, n]) => (n.type === 'view' && +(n.params?.wheel ?? 1) !== 0) || (n.type === 'cameraview' && (n.params?.hand ?? 'off') !== 'off')
      || (n.type === 'scroll' && (h.wires || []).some((w) => w.from[0] === id && w.from[1] === 'wheel')) || (n.graph && any(n.graph)));
  })(g);
}
// What the studio knows of the solid things of this level that are in the picture: a ball or a box that turns, in the
// space of view3d.js. For "orbit around what is under the mouse" and F.
function viewThings(onlySelected = false) {
  if (S.mode !== 'graph' || !S.graph || !editor || !S.page?.library) return [];
  const g = editor.graph, b = box.getBoundingClientRect(), wh = b.width / Math.max(b.height, 1), out = [];
  for (const [id, n] of Object.entries(g.nodes)) {
    if (!['shape3d', 'extrude', 'meshin'].includes(n.type) || n.bypass || (onlySelected && id !== editor.selected)) continue;
    const view = cameraView(id);
    if (!view.seen || view.flat) continue;
    const q = atNow(id, n).params || {}, d = S.page.library[n.type].params, v = (k) => +(q[k] ?? d[k]?.v ?? 0);
    const P = [(v('x') - 50) * wh, v('y') - 50, v(d.z ? 'z' : 'height')];
    if (n.type !== 'shape3d') { out.push({ P, r: 25 }); continue; }
    const turn = { turn: v('turn'), tilt: v('tilt'), roll: v('roll') }, shape = q.shape ?? d.shape.v;
    if (shape === 'sphere') out.push({ P, r: v('width') / 2 });
    else out.push({ P, box: [v('width') / 2, v('height') / 2, v('depth') / 2], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => turned(a, turn)) });
  }
  return out;
}
const viewCam = createViewCam({
  real: () => realCamera(),
  locked: () => !!UI.viewLock,
  on: () => S.mode === 'graph' && !!S.graph && !!editor && !UI.play,
  rebuild: () => sendGraph(),
  set: (p) => { viewWaiting = { p }; sendView(); if (camUnder() !== wasUnder) { wasUnder = !wasUnder; sendGraph(); } }, // (p null: the Camera itself again; under the floor: built without it)
  live: () => viewLiveNow(),
  things: () => viewThings(), chosen: () => { const l = viewThings(true); return l.length ? l : null; },
  box: () => box.getBoundingClientRect(),
  drawn: () => { gizmos.draw(); drawViewLabel(); modelSpace?.draw(); },
  // Set Camera here: the numbers of the view go into the Camera node, as one step to go back. A slider with keys gets a
  // key at this moment, one with a Drive keeps the number and its Drive goes to sleep (as "Keep as value" does). A graph
  // without a Camera gets one, as the camera of the project.
  write: (r, p) => {
    const lib = S.page.library;
    batching = true;
    try {
      if (!r) {
        const at = levelOf(S.graph, [], lib), id = addNodeAt(at, 'cameraview', 0, 0, cameraHere(p, 'free'));
        S.graph.camera = id;
      } else {
        const node = r.raw, mode = node.params?.mode ?? r.def.params.mode?.v, lim = (k, v) => { const q = r.def.params[k]; return typeof v === 'number' ? Math.min(q?.max ?? Infinity, Math.max(q?.min ?? -Infinity, v)) : v; };
        for (const [k, v] of Object.entries(cameraHere(p, mode, lim))) {
          const t = r.aim(k);
          if (!t) continue;
          if (typeof v === 'number' && keys.awake(t)) { keys.keyAt(t, v); continue; }
          writeParam(t, v);
          if (typeof v === 'number' && driveOf(t.node, t.param) && !isMuted(t.node, t.param)) setMute(t.node, t.param, true);
        }
      }
    } finally { batching = false; }
    graphChanged({ rebuild: true }); editor?.draw();
  },
});
// ---------------------------------------------------------------- the workspace of a Model (modelspace.js)
// Open while a Model is the level shown, behind the nodes, with the nodes on and not playing.
function modelOpen() { return S.mode === 'graph' && !!editor && editor.level.owner?.kind === 'model' && !editor.level.locked && !UI.play && UI.layout === 'behind' && !!UI.graph; }
// Outside a Model (the studio as it is, the Model chosen on its level, the suite closed), its picture lets you pick a part,
// slide it over the surface, size it with the wheel and blend it at the seam ring, and nothing more (the suite, choice A:
// "minimal in the normal flow"); the panel stays the Model's, with "Open in Model". Everything else is inside (I).
let liteSel = null;
function modelLite() {
  if (S.mode !== 'graph' || !editor || !S.page?.library || editor.level.locked || UI.play || UI.layout !== 'behind' || !UI.graph || modelOpen()) return null;
  const id = editor.selected, n = id && editor.graph.nodes[id];
  if (n?.kind !== 'model' || !n.graph || n.bypass) return null;
  return { id, node: n, prefix: editor.level.prefix + id + SEP, path: [...editor.level.path, id] };
}
let liteOf = null, liteEd = null, liteId = null;
// What the workspace reads as its editor there: the graph inside the Model, with a selection of its own (the studio's
// stays the Model).
function liteEditor(L) {
  if (liteOf === L.node && liteEd) return liteEd;
  if (liteId !== L.prefix) liteSel = null; // (another Model; the same one after an undo keeps its part)
  liteOf = L.node; liteId = L.prefix;
  return (liteEd = {
    graph: L.node.graph, lite: true, shown: null, setView() {},
    level: { path: L.path, prefix: L.prefix, owner: L.node, locked: false, titles: [] },
    get selected() { return liteSel && liteOf?.graph?.nodes?.[liteSel] ? liteSel : null; },
    select: (id) => { liteSel = id; }, deselect: () => { liteSel = null; },
    def: (id) => defOf(liteOf.graph.nodes[id], S.page.library), isIdle: () => true,
    // (a double click on a part: into the Model, that part chosen)
    enter: (id) => openModelAt(id), leave: () => {},
  });
}
function openModelAt(part) { const L = modelLite(); if (!L) return; editor.enter(L.id); if (part && editor.graph.nodes[part]) editor.select(part); }
// Does a join inside the open Model have an op of its own at a blend of 0? Only then does the workspace draw another copy.
// A choice of a part from the workspace (its kind, "oval", its material): another kind or "oval" is a number in the page
// where it can be one; anything else is built again at once (a choice is no number of the page: it waited for the next
// build, so a material clicked in Paint was not seen).
function setKind(id, patch) {
  const node = editor?.graph?.nodes?.[id];
  if (!node || editor.level.locked) return;
  for (const [k, v] of Object.entries(patch)) { const t = aim(id, k); if (t) writeParam(t, v); }
  if (Object.keys(patch).every((k) => k === 'material') && liveMatSet(id, node)) { drawNodePanel(); return; }
  const lk = Object.keys(patch).every((k) => k === 'shape' || k === 'oval') && liveKindKey(aim(id, 'shape'), node, node.params?.shape ?? 'sphere', node.params?.oval);
  if (lk) say('set', { params: { [lk]: liveKindOf(node.params?.shape ?? 'sphere', node.params?.oval) } }); else { if (Object.keys(patch).some((k) => k === 'shape' || k === 'oval')) markLive(id); sendGraph(); }
  drawNodePanel();
}
// The parts of a Model whose kind was changed in its workspace: from then on their kind is a number there (the first
// change builds, the next are at once). Only those: every part as a number made the first build of the workspace under
// WebGL2 take about four times as long (the D3D compiler, 42 s for Figure as splats).
const liveParts = new Set();
// The floor of the scene around an open Model (the widest flat box at the top: modelparts.js reads it the same way), and
// whether the view camera is under it: then the workspace leaves it out, or from below the figure stood behind it and
// the picture looked empty (found in B's live test, 29 Dec).
function floorOf(g) {
  let best = null;
  for (const [id, n] of Object.entries(g?.nodes || {})) {
    if (n.type !== 'shape3d' || n.bypass || (n.params?.shape ?? 'sphere') !== 'box') continue;
    const q = n.params, w = +q.width || 0, h = +(q.height ?? 0), d = +(q.depth ?? 0);
    if (w >= 10 * h && d >= 10 * h && h > 0 && (!best || w > best.w)) best = { id, w, top: (+(q.y ?? 50) - 50) - h / 2 };
  }
  return best;
}
let wasUnder = false;
function camUnder() {
  const p = viewCam?.active && viewCam.pose, f = p && modelOpen() && editor.level.path.length === 1 ? floorOf(S.graph) : null;
  return !!(f && Array.isArray(p.pos) && p.pos[1] > f.top);
}
function markLive(id) {
  const node = editor?.graph?.nodes?.[id];
  if (modelOpen() && node?.type === 'shape3d') liveParts.add(editor.level.path.join('/') + '/' + id);
}
// Has the Model that is open parts whose kind can be a number (studio viewed)?
function livePartsIn(g) {
  let at = g; for (const id of editor.level.path) at = at?.nodes?.[id]?.graph;
  const path = editor.level.path.join('/');
  return Object.entries(at?.nodes || {}).some(([id, n]) => liveParts.has(path + '/' + id) && n.type === 'shape3d' && liveKindOf(n.params?.shape ?? 'sphere', n.params?.oval) > 0);
}
// The key of the kind as a number of a part in the page, when the page has it and the kind k can be one (else null: built).
function liveKindKey(t, node, k, oval) {
  const key = t?.key?.replace(/_(shape|oval)$/, '_livekind');
  return key && node.type === 'shape3d' && key in (S.page?.values || {}) && liveKindOf(k, oval) > 0 ? key : null;
}
// The material of a part as numbers, for the copy of the workspace: livemat (1 none, 2 the four numbers) and gloss, rough,
// metal and clear (volume.js livemat). Null where the part keeps its material as a choice: a material with keys, or "own"
// with a number on a wire or with keys.
const MAT_NUMS = ['gloss', 'rough', 'metal', 'clear'];
// (and its glow, glowsLive: a hair above 0 on the copy, so the row of its light is read and Glow in the bar is a number
// too; a written glow woke that row, and the Shade was built again, a minute under WebGL2)
const GLOW_AWAKE = 0.000001;
function liveMatOf(n) {
  if (n?.type !== 'shape3d' || n.keys?.material) return null;
  const m = n.params?.material ?? 'none';
  if (m === 'none') return { livemat: 1, gloss: 0, rough: 0.4, metal: 0, clear: 0 };
  if (MATERIALS[m]) return { livemat: 2, ...Object.fromEntries(MAT_NUMS.map((k, i) => [k, MATERIALS[m][i]])) };
  if (m === 'own' && !MAT_NUMS.some((k) => n.keys?.[k] || typeof n.params?.[k] === 'object')) return { livemat: 2, ...Object.fromEntries(MAT_NUMS.map((k) => [k, +(n.params?.[k] ?? MATERIAL[k].v)])) };
  return null;
}
// A material chosen in the workspace, as numbers of the page (true), when the copy has it so; else false and it is built.
// The Models whose materials are numbers in the workspace: those with a material on a part already (the Shade reads the
// materials anyway), and those where one was chosen there (that first one builds, the next are at once). Not every Model
// from the start: a Model without any made the first build of its workspace half as long again under WebGL2 (the jar,
// 38.7 to 59.7 s), as the Shade then reads the materials of every part.
const liveMats = new Set();
// Does the Work Light read the materials (worklight.js "look")? Only once a part of the Model has one, or paint with one:
// reading them made its own Volume Surface read the look of every part, and the first picture of the jar on a weak
// laptop came 2.7 s later (5.1 to 7.8 s, WebGL2) for a Model that had none. The first material builds once, as it did.
// … and the light of glow in paint (worklight.js "heat"): only once a part has a dab of it (paintglow).
function glowsOf(g, path) {
  if (!path) return false;
  let at = g; for (const id of path) at = at?.nodes?.[id]?.graph;
  return (function any(h) { return Object.values(h?.nodes || {}).some((n) => n.params?.paintglow === 'on' || (n.graph && any(n.graph))); })(at);
}
function looksOf(g, path) {
  if (!path) return false;
  let at = g; for (const id of path) at = at?.nodes?.[id]?.graph;
  return matsLive(g, path) || (function any(h) { return Object.values(h?.nodes || {}).some((n) => n.params?.paintmat === 'on' || (n.graph && any(n.graph))); })(at);
}
function matsLive(g, path) {
  let at = g; for (const id of path) at = at?.nodes?.[id]?.graph;
  return liveMats.has(path.join('/')) || Object.values(at?.nodes || {}).some((n) => n.type === 'shape3d' && (n.params?.material ?? 'none') !== 'none');
}
// The same for glow: as a number once a part of the Model glows (and from then on, also back at 0). Every Model from the
// start made the jar's first workspace build a tenth longer under WebGL2 (40.7 to 45.6 s).
const liveGlows = new Set();
function glowsLive(g, path) {
  let at = g; for (const id of path) at = at?.nodes?.[id]?.graph;
  const key = path.join('/');
  if (Object.values(at?.nodes || {}).some((n) => n.type === 'shape3d' && +(n.params?.glow || 0) > 0)) liveGlows.add(key);
  return liveGlows.has(key);
}
function liveMatSet(id, node) {
  const base = aim(id, 'shape')?.key?.replace(/_shape$/, ''), nums = liveMatOf(node);
  if (!base || !nums || !modelOpen()) return false;
  const vals = S.page?.values || {}, keys = Object.fromEntries(Object.keys(nums).map((k) => [k, base + '_' + k]));
  if (!Object.values(keys).every((k) => k in vals)) { liveMats.add(editor.level.path.join('/')); return false; } // (from now on: the build that follows has them)
  // (wired: a number on a wire of the part is read from the wire, not the page)
  if (MAT_NUMS.some((k) => editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === k))) return false;
  say('set', { params: Object.fromEntries(Object.entries(nums).map(([k, v]) => [keys[k], v])) });
  return true;
}
function needsShaping() {
  let at = S.graph; for (const id of editor.level.path) at = at?.nodes?.[id]?.graph;
  return (function any(h) { return Object.values(h?.nodes || {}).some((n) => (n.type === 'volumecombine' && Object.entries(n.params || {}).some(([k, v]) => /^op[b-l]$/.test(k) && ['union', 'subtract', 'intersect'].includes(v) && !(+(n.params['blend' + k.slice(2)] ?? 20) > 0))) || (n.graph && any(n.graph))); })(at);
}
let heldView = false, shapedCopy = false; // (the page has the rounded copy of the workspace)
const modelSpace = createModelSpace({
  host: $('gizmos'), graph: $('graph'),
  active: () => modelOpen() || (modelLite() ? 'lite' : false),
  editor: () => { const L = !modelOpen() && modelLite(); if (!L) { liteOf = liteEd = liteId = null; return editor; } return liteEditor(L); },
  def: (n) => defOf(n, S.page.library), frame: () => gizmos.frame(),
  view: (id) => { const L = !modelOpen() && modelLite(); return L ? viewOf(id, L.path) : viewOf(id); }, now: (id, n) => { const L = !modelOpen() && modelLite(); return L ? atNow(id, n, L.prefix, L.node.graph) : atNow(id, n); },
  clay: async (id) => { try { return await frame.contentWindow?.bbopsLive?.sculptClay?.(id); } catch { return null; } }, cooking: () => { try { return frame.contentWindow?.bbopsLive?.sculpting?.() || []; } catch { return []; } },
  set: (id, k, v) => { const L = !modelOpen() && modelLite(); if (!L) return gizmoSet(id, k, v); const n = L.node.graph.nodes[id]; if (n) put(aim(id, k, L.prefix, L.node.graph), defOf(n, S.page.library).params[k] || {}, v, true); }, kind: (id, patch) => setKind(id, patch), done: (id) => gizmoDone(id), kept: () => { pushHistory(); drawExport(); editor.draw(); }, // (a stroke of Clay is one undo)
  // (an agent at work on this file: one that follows it, ?follow=, and when it last looked or wrote)
  agent: () => (S.handle?.address ? { at: Math.max(agentSaw, agentWrote) } : null),
  snapping: () => UI.shapeSnap !== false, // (the menu of the picture: "Stop snapping shapes")
  wired: (id, k) => { const g = (!modelOpen() && modelLite()?.node.graph) || editor.graph, n = g.nodes[id]; return !n || g.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k) || !!(n.drives?.[k] && !n.drives[k].add); },
  nav: (m) => gizmos.nav({ ...m, h: box.offsetHeight }), building: () => !!S.building,
  changed: (on) => {
    // The view holds still while you shape: a Camera that turns by itself (a Drive on it) is taken over by the view
    // camera where it is, and given back on the way out (viewcam.js).
    if (on && !viewCam.active && !UI.viewLock) { const h = box.offsetHeight; for (const phase of ['start', 'move', 'end']) viewCam.nav({ phase, button: 0, dx: 0, dy: 0, h }); heldView = viewCam.active; }
    if (!on && heldView) { heldView = false; if (viewCam.active) viewCam.back(); }
    // … and the clock holds still: a picture that stands costs the card nothing (the Work Light, index.js), where a clock
    // that runs draws the whole scene again every frame. Play goes on as asked; on the way out it plays again if it did.
    // (only where the Work Light can stand in: a Model with a Volume Surface after it; else a held clock draws every
    // change with the real light settling again, and a running one is cheaper)
    say('work', { open: !!on }); // (every workspace: one picture at a time on the card, index.js gate)
    if (on && S.page && !S.paused && focusOf(S.graph)) { S.heldForModel = true; say('pause', { on: true }); }
    else if (!on && S.heldForModel) { S.heldForModel = false; if (S.paused) say('pause', { on: false }); }
    const need = on && (needsShaping() || !!focusOf(S.graph)); if (need || shapedCopy) sendGraph(); shapedCopy = need; gizmos.draw();
  },
  redraw: () => gizmos.draw(), rebuild: () => sendGraph(), viewLabel: () => drawViewLabel(),
  addPart: (node, how) => editor.addPart(node, how),
  swapParts: (gone, list) => editor.swapParts(gone, list),
  mapPart: (part, type, params) => editor.mapPart(part, type, params),
  addPose: () => editor.addPose(),
  behave: (name, ...args) => editor.behave(name, ...args),
  // (the nodes of a behaviour: the graph beside the picture, the first of them chosen)
  openNodes: (ids) => { if (UI.layout !== 'split') { UI.layout = 'split'; keepUI(); syncLayout(); } editor.focus(ids[0]); editor.select(ids[0]); },
  play: () => { if (S.page && S.paused) say('pause', { on: false }); }, // (a recording of Move plays at once)
  pause: () => { if (S.page && !S.paused) say('pause', { on: true }); }, paused: () => !!S.paused, // (Play and Stop in the list of the pins)
  addClay: () => editor.addClay(),
  workLock: (on) => say('work', { lock: !!on }), work: (m) => say('work', m),
  outer: () => { let g = S.graph; for (const id of editor.level.path.slice(0, -1)) g = g?.nodes?.[id]?.graph; return g; },
});
{ const tick = () => { if (S.mode === 'graph' && editor && S.page?.library) modelSpace.draw(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
// The corner of the picture: through which camera you look, and what you can do about it.
const viewBox = document.createElement('div');
viewBox.className = 'viewcam'; viewBox.hidden = true;
$('gizmos').append(viewBox);
{
  const b = (cls, text, title, run) => el('button', { type: 'button', className: cls, textContent: text, title, onclick: (e) => { e.stopPropagation(); run(); } });
  viewBox.append(
    el('span', { className: 'vcname' }),
    b('vcback', 'Back to Camera', 'Look through the Camera node again (the picture of an export and a render)', () => viewCam.back()),
    b('vcset', 'Set Camera here', 'The Camera node takes this view (one step to go back)', () => viewCam.setHere()),
    b('vclock', '', '', () => { UI.viewLock = !UI.viewLock; keepUI(); if (UI.viewLock) viewCam.back(); drawViewLabel(); }),
    el('span', { className: 'vcviews' },
      b('vcflat', '', '', () => viewCam.flat(!(viewCam.active ? viewCam.pose.flat : poseFlat()))),
      b('vcfront', 'Front', 'The view camera from the front', () => viewCam.view('front')),
      b('vctop', 'Top', 'The view camera from above', () => viewCam.view('top')),
      b('vcside', 'Side', 'The view camera from the side', () => viewCam.view('side')),
      b('vcframe', 'Frame', 'The selected shape, or the whole work, in view (F over the picture)', () => viewCam.frame()),
      // (how a drag turns the view: as Blender by default, or the other way round; kept in this browser)
      b('vcinvert', 'Invert orbit', '', () => { setOrbitInverted(!orbitInverted()); viewSaid = ''; drawViewLabel(); })));
  viewBox.addEventListener('pointerdown', (e) => e.stopPropagation());
}
// What the workspace dims by (viewed): a Model on the top level, a Volume Surface that shows it, and the Output. null: none.
function focusOf(g) {
  const path = editor?.level.path || [], m = path[0], wires = g?.wires || [];
  if (path.length !== 1 || g?.nodes?.[m]?.kind !== 'model') return null;
  const from = (id) => wires.filter((w) => w.to[0] === id).map((w) => w.from[0]);
  const holds = (id, seen = new Set()) => id === m || (!seen.has(id) && (seen.add(id), from(id).some((k) => holds(k, seen))));
  const o = Object.keys(g.nodes).find((id) => g.nodes[id].type === 'output'), w = o && wires.find((x) => x.to[0] === o && x.to[1] === 'source');
  // (of the Volume Surfaces of the Model, the one the Output shows; else the first)
  const shown = new Set(), at = w ? [w.from[0]] : [];
  for (const id of at) if (!shown.has(id)) { shown.add(id); at.push(...from(id)); }
  const all = Object.keys(g.nodes).filter((id) => g.nodes[id].type === 'volumesurface' && !g.nodes[id].bypass && holds(id));
  const vs = all.find((id) => shown.has(id)) || all[0];
  return vs && w ? { m, vs, o, from: w.from } : null;
}
// Whether the view, as it is before you navigate, is flat.
function poseFlat() { const r = realCamera(), p = r?.node.params || {}; return !r || ((p.mode ?? 'orbit') === 'free' ? p.ortho === 'on' : p.projection === 'flat'); }
let viewSaid = '';
function drawViewLabel() {
  const r = S.mode === 'graph' && !!S.graph && !!editor && !UI.play ? realCamera() : null, on = !!r || viewDeep();
  const host = $('gizmos').getBoundingClientRect(), f = box.getBoundingClientRect();
  const locked = !!UI.viewLock && !!r, flat = viewCam.active ? !!viewCam.pose.flat : poseFlat();
  const name = viewCam.active ? 'View camera' : r ? (r.raw?.name || r.def?.title || 'Camera') : 'Front, no camera';
  // (the strip of steps inside a Model, and a parameter panel over the left of the picture: the bar goes above and beside
  // them, B on bbops.live, 30 Dec: it lay over the strip)
  // (the strip of a Model, or in its Move the list of the pins in its place: the camera bar goes above it)
  const strip = [...document.querySelectorAll('.modelstrip, .modeltakes')].find((e) => !e.hidden && e.offsetParent), sr = strip ? strip.getBoundingClientRect() : null;
  const sig = JSON.stringify([on, name, viewCam.active, locked, flat, !!r, Math.round(f.left - host.left), Math.round(f.top - host.top), Math.round(f.bottom), Math.round($('timeline')?.getBoundingClientRect().top || 0), f.width > 160, sr && [Math.round(sr.top), Math.round(sr.left)], Math.floor(performance.now() / 500)]);
  if (sig === viewSaid) return;
  viewSaid = sig;
  viewBox.hidden = !on || f.width < 160 || f.height < 60;
  if (viewBox.hidden) return;
  // In the bottom left corner of the picture, over the timeline when that lies over the picture (behind the nodes, the top
  // left has the bars).
  const dock = $('timeline'), d = dock && !dock.hidden ? dock.getBoundingClientRect() : null;
  let low = Math.min(f.bottom, d && d.height && d.top > f.top + 60 ? d.top : Infinity);
  if (sr && sr.height && sr.top < low && sr.bottom > low - 60) low = Math.min(low, sr.top - 4);
  let left = f.left + 8;
  for (let x = left; x < f.left + f.width / 2; x += 8) { const e = document.elementFromPoint(x, low - 20); if (!e || viewBox.contains(e) || e.closest('#stage, #gizmos, #graph, .gizmos') && !e.closest('.modelstrip, .modeltakes')) { left = x; break; } }
  viewBox.style.left = Math.round(left - host.left) + 'px'; viewBox.style.top = 'auto'; viewBox.style.bottom = Math.round(host.bottom - low + 8) + 'px';
  viewBox.classList.toggle('active', viewCam.active); viewBox.classList.toggle('locked', locked);
  const q = (c) => viewBox.querySelector('.' + c);
  q('vcname').textContent = name;
  q('vcname').title = viewCam.active ? 'You look through the view camera of the studio: only this viewport. The graph, an export, the Player and a render look through the Camera node' : r ? 'You look through this Camera node. Navigating (Alt + drag, the wheel, two fingers, the right button with W A S D) moves the view camera, unless the lock is on' : 'This 3D graph has no Camera: you look straight from the front. Navigating moves the view camera of the studio';
  q('vcback').hidden = !viewCam.active; q('vcback').textContent = r ? 'Back to Camera' : 'Back to the front';
  q('vcset').hidden = !viewCam.active;
  q('vclock').hidden = !r; q('vclock').textContent = locked ? '🔒' : '🔓'; q('vclock').setAttribute('aria-pressed', String(locked));
  q('vclock').title = locked ? 'Locked: navigating moves the Camera node itself. Click to navigate a view camera of the studio instead' : 'Lock the view to the Camera: navigating then moves the Camera node itself';
  q('vcflat').textContent = flat ? 'Flat' : 'Perspective'; q('vcflat').title = flat ? 'The view camera without a vanishing point: click for perspective' : 'The view camera with perspective: click for flat (far is as large as near)';
  for (const c of ['vcflat', 'vcfront', 'vctop', 'vcside', 'vcframe']) q(c).disabled = locked;
  const inv = orbitInverted();
  q('vcinvert').setAttribute('aria-pressed', String(inv)); q('vcinvert').classList.toggle('on', inv);
  q('vcinvert').title = inv ? 'Orbit inverted: a drag to the right turns the work to the left, down shows its bottom. Click for the way Blender turns' : 'A drag turns the work as Blender does (as if you hold it: right turns it right, down shows the top). Click to invert';
}
setInterval(() => { drawViewLabel(); sendView(); }, 300);
// The right button held over the picture flies the view camera: W A S D, Q and E down and up (Shift faster), the mouse
// looks around, the wheel sets how fast. A right click that does not move and steers nothing still opens the menu.
let viewAte = 0; // when the right button last flew: its context menu is eaten
function viewFlew() { return performance.now() - viewAte < 600 || !!viewCam.flying; }
function flyKeys(win) {
  const key = (down) => (e) => {
    if (!viewCam.flying || e.ctrlKey || e.metaKey || e.altKey) return;
    if (viewCam.flyKey(e.key, down, e.shiftKey)) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  win.addEventListener('keydown', key(true), true); win.addEventListener('keyup', key(false), true);
}
flyKeys(window);
function flyFrom(win, at) {
  win.addEventListener('pointerdown', (e) => { if (e.button === 2) viewAte = 0; /* (a new press: its menu is its own) */ if (e.button === 2 && !e.altKey && !UI.play && gizmos.canNav() && at(e)) viewCam.flyStart(...at(e)); }, true);
  win.addEventListener('pointermove', (e) => { if (viewCam.flying && e.buttons & 2) viewCam.flyMove(...(at(e, true) || [e.clientX, e.clientY])); }, true);
  win.addEventListener('pointerup', (e) => { if (e.button === 2 && viewCam.flying && viewCam.flyEnd()) viewAte = performance.now(); }, true);
  win.addEventListener('contextmenu', (e) => { if (performance.now() - viewAte < 600 || viewCam.flying) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // (a window that loses the focus ends it; the graph losing it to the picture, as a press there does, does not)
  if ('document' in win) win.addEventListener('blur', () => { if (viewCam.flying && viewCam.flyEnd()) viewAte = performance.now(); });
}
frame.addEventListener('load', () => {
  try {
    const win = frame.contentWindow;
    flyFrom(win, (e) => { const f = frame.getBoundingClientRect(); return [f.left + e.clientX, f.top + e.clientY]; });
    flyKeys(win);
    // F over the picture: the selected shape, or the whole work, in view (the graph has F for itself).
    win.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 'f' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || UI.play || typing(e.target)) return;
      if (gizmos.canNav() && viewCam.frame()) e.preventDefault();
    });
  } catch { /* another address */ }
});
// The outlines and handles over the picture (studio/gizmo.js) take only the left button: the right one flies there too.
flyFrom($('gizmos'), (e, moving) => { const r = box.getBoundingClientRect(); return moving || (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) ? [e.clientX, e.clientY] : null; });
// Behind the nodes: the right button on the empty graph over the picture flies too.
{
  const graph = $('graph'), empty = (t) => t === graph || ['world', 'nodes', 'frames', 'wires'].some((k) => t.classList?.contains(k));
  flyFrom(graph, (e, moving) => { if (!moving && (UI.layout !== 'behind' || !empty(e.target))) return null; const r = box.getBoundingClientRect(); return moving || (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) ? [e.clientX, e.clientY] : null; });
  graph.addEventListener('wheel', (e) => { if (!viewCam.flying) return; e.preventDefault(); e.stopImmediatePropagation(); viewCam.flyWheel(e.deltaY); }, { capture: true, passive: false });
}
UI.play = false;
let panelAsked = false;
function refreshPanel(id) {
  if (panelAsked) return;
  panelAsked = true; // the numbers in the panel follow a drag ten times a second: building it on every frame costs the picture its smoothness
  // (in the workspace of a Model three times a second: a slow laptop spent 40 % of a drag drawing the panel again)
  setTimeout(() => { panelAsked = false; if (!panels.some((p) => $(p).contains($(p).ownerDocument.activeElement))) drawNodePanel(); }, modelOpen() ? 300 : 100);
}
new ResizeObserver(() => gizmos.draw()).observe(box);

// Play: the mouse goes to the work instead of the graph.
// Over the picture the wheel goes nearer and further, without Alt, while the studio does not play and there is a camera
// to look through (runtime/src/studio.js, "navplain"). Behind the nodes the wheel stays the graph's: Alt + wheel there.
let navPlain = null;
function sayNavPlain() {
  let on = false;
  try { on = S.mode === 'graph' && !UI.play && !!editor && !!gizmos.canNav() && !workWheel(S.graph); } catch { return; } // (a work that reads the wheel itself keeps it: Alt + wheel then) // (before the gizmos are made)
  if (on !== navPlain) { navPlain = on; say('navplain', { on }); }
}
function setPlay(on) {
  if (!on && T.recording) stopTake();
  UI.play = !!on && S.mode === 'graph';
  sayNavPlain();
  work.classList.toggle('playing', UI.play);
  $('b-play').classList.toggle('on', UI.play);
  $('playing').hidden = !UI.play;
  if (UI.play) { try { frame.contentWindow.focus(); } catch { /* another address */ } } // keys go to the canvas (Key node)
  gizmos.draw();
}
$('b-play').onclick = () => setPlay(!UI.play);

// ------------------------------------------------------------------- takes
// A take (runtime/src/core/take.js): the project starts again from 0, the mouse goes to the work, and what comes from
// outside is kept per step. Stopping puts it in the graph (graph.take), where it plays instead of the outside, exact in
// a render too. The knobs that were turned on the way (the camera too) become keys, a live Audio In reads the sound
// that was heard as a file, and a project shorter than the take gets as long as it.
function drawTake() {
  const take = S.mode === 'graph' && S.graph?.take, on = take && take.on !== false, b = $('t-take');
  b.hidden = S.mode !== 'graph' || !S.graph;
  b.textContent = T.recording ? '■ Stop take' : take ? '● Again' : '● Take';
  b.classList.toggle('rec', T.recording);
  $('t-takeuse').hidden = !take || T.recording;
  if (!take) return;
  const [use, off] = $('t-takeuse').querySelectorAll('button');
  use.textContent = `Take ${(take.steps / 60).toFixed(1)} s`; use.classList.toggle('on', !!on); off.classList.toggle('on', !on);
}
function startTake() {
  if (T.recording || S.mode !== 'graph' || !S.graph) return;
  T.recording = true; setRange(null);
  setPlay(true); say('takerec', { on: true }); drawTake();
}
function stopTake() { if (!T.recording) return; T.recording = false; say('takerec', { on: false }); drawTake(); }
// The numbers that were set while the take ran, as keys on their sliders: each holds until the next, as it did.
function knobsToKeys(knobs) {
  const lib = S.page.library, found = new Map();
  const walk = (g, prefix) => { for (const [id, n] of Object.entries(g?.nodes || {})) for (const k of Object.keys(lib[n.type]?.params || {})) { const t = target(prefix, g, id, k, lib); if (t && t.track === t.key && !found.has(t.key)) found.set(t.key, t); } };
  walk(S.graph, ''); if (editor && editor.graph !== S.graph) walk(editor.graph, editor.level.prefix);
  let n = 0;
  for (const [key, list] of Object.entries(knobs || {})) {
    const t = found.get(key);
    if (!t || t.node.keys?.[t.param]?.length || !list.length) continue; // (a slider with keys of its own keeps them)
    const keysOf = [];
    for (const [f, v] of list) if (!keysOf.length || JSON.stringify(keysOf[keysOf.length - 1].v) !== JSON.stringify(v)) keysOf.push({ f, v, to: 'constant' });
    if (keysOf.length < 2) continue;
    (t.node.keys ||= {})[t.param] = keysOf; n++;
  }
  return n;
}
function tookTakeRec(m) {
  if (m.on) { if (!m.ok) { T.recording = false; drawTake(); showNote('<p><b>The take could not start.</b></p><p>Only a graph can record a take.</p>', true); } return; }
  T.recording = false;
  if (!m.take) { drawTake(); return; }
  S.graph.take = m.take;
  const keyed = knobsToKeys(m.knobs);
  if (m.sound) (function walk(g) { for (const n of Object.values(g?.nodes || {})) { if (n.graph) walk(n.graph); if (['mic', 'page'].includes(n.params?.from)) { n.params.from = 'file'; n.params.src = m.sound; } } })(S.graph);
  const long = Math.ceil(m.take.steps / 60);
  if (long > seconds()) line().duration = Math.min(600, long);
  pushHistory(); sendGraph(); drawExport(); drawNodePanel(); drawLine(); editor?.draw();
  say('timeline', { duration: seconds(), loop: !!line().loop, range: playRange(S.graph) });
  seek(0);
  if (keyed) keys.draw?.();
}
$('t-take').onclick = () => (T.recording ? stopTake() : startTake());
$('t-takeuse').onclick = (e) => {
  const what = e.target.closest('button')?.dataset.take, take = S.graph?.take;
  if (!what || !take) return;
  if (what === 'drop') delete S.graph.take; else if (what === 'on') delete take.on; else take.on = false;
  pushHistory(); sendGraph(); drawExport(); drawTake(); seek(0);
};
$('playing').onclick = () => setPlay(false);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && UI.play) setPlay(false);
  else if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey && S.mode === 'graph' && !typing(e.target)) { setPlay(!UI.play); e.preventDefault(); }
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
  sayNavPlain(); context.states(); // (a Director came or went: the States view)
  dressHere(S.graph, project().style); // (what was pasted takes the style of this project)
  followTempo();
  markUntitled();
  pushHistory();
  if (rebuild) sendGraph();
  else showErrors(); // the marks follow the nodes
  drawNodePanel(); drawExport(); showViewing();
  drawPath(editor.level.titles);
  layout(); renders.draw(); // another Output may be shown now, with a format of its own
}

// Files from this computer, as many as you choose, as texts for in the graph.
const pickFiles = (accept) => new Promise((done, no) => {
  const input = el('input', { type: 'file', accept, multiple: true });
  input.onchange = () => Promise.all([...input.files].map((f) => embed(f, accept))).then(done, no); input.oncancel = () => done([]);
  input.click();
});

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
  if (/video|audio|gltf/.test(accept)) return keepFile(file); // too large for a project file: it stays in this browser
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
  // A Director in front: which of its states goes to which state here (linked by name, states.js directorInto).
  const dir = directorInto(editor.graph, id, S.page.library);
  if (dir) {
    const mine = node.states.map((st) => st.name), to = dir.names.map((nm, j) => (dir.link ? dir.link[j] : j)), by = (j) => dir.matched[j] >= 0;
    row.append(el('div', { className: 'stlink' + (dir.missing.length ? ' wrong' : ''), title: 'The Director in front goes to the state with the same name here; a state of it without one goes by its number',
      textContent: `${editor.graph.nodes[dir.from]?.name || 'Director ' + dir.from}: ` + dir.names.map((nm, j) => `${nm} → ${mine[to[j]] ?? '—'}${by(j) ? '' : ' (by number)'}`).join(', ') }));
  }
  // "+ Interaction" (edit.js, addInteraction): on hover, click, drag or a key, go to a state, on a spring or with a jump.
  // It writes a Button or a Key and a Director beside the node, which you can open and change.
  if (glides(node) && !g.locked) {
    const pick = (cls, list, v) => { const s = el('select', { className: cls }); for (const [val, text] of list) s.append(el('option', { value: val, textContent: text })); s.value = v; return s; };
    const open = el('button', { type: 'button', className: 'stint', textContent: '+ Interaction', title: 'On hover, a click, a drag or a key, go to one of these states: writes a Button or a Key and a Director beside this node' });
    open.onclick = () => {
      const on = pick('inon', [['hover', 'on hover'], ['click', 'on click'], ['drag', 'while dragged'], ['key', 'on a key']], 'hover');
      const which = pick('inkey', ['space', 'enter', 'left', 'right', 'up', 'down', 'w', 'a', 's', 'd'].map((k) => [k, k]), 'space'); which.hidden = true;
      const to = pick('into', node.states.map((st, i) => [String(i), 'go to ' + st.name]), String(Math.min(1, node.states.length - 1)));
      const how = pick('inhow', [['spring', 'on a spring'], ['jump', 'at once']], 'spring');
      on.onchange = () => { which.hidden = on.value !== 'key'; };
      const add = el('button', { type: 'button', className: 'inadd', textContent: 'Add', onclick: () => {
        const r = addInteraction(g, id, { on: on.value, to: +to.value, key: which.value, glide: how.value });
        if (!r) { add.textContent = on.value === 'key' ? 'No free input' : 'Nothing to feel: try a key'; return; }
        done(true);
      } });
      open.replaceWith(el('span', { className: 'stinter' }, on, which, to, how, add));
    };
    row.append(open);
  }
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
  retint();
  // Building the panel takes the field out of the page, and the pointer with it: that waits until the value is let go.
  if (held) { panelDue = true; return; }
  // A pinned node that is gone lets go of the pin: a new node can get the same id.
  if (S.pin && S.graph && S.page?.library && !levelAt(S.graph, S.pin.path ? S.pin.path.split(PATH) : [], S.page.library)?.g.nodes[S.pin.id]) S.pin = null;
  const pin = pinHere(), id = editor?.selected;
  context.selected(id);
  // A Blend Space of a graph from before gets places that are numbers once you look into it: without them the plane
  // does not know where the stick is, and cannot hold it. The picture stays the same.
  for (const n of [pin, id].map((k) => k && editor?.graph?.nodes[k])) if (n?.type === 'blendspace' && !editor.level.locked && n.params?.places !== 'live') { (n.params ||= {}).places = 'live'; sendGraph(); }
  keys.fresh(); keys.draw();
  drawPanel(pin, $('pinpanel'), $('pinfloat'));
  drawPanel(id === pin ? null : id, $('nodepanel'), $('nodefloat'));
  lookAlong();
  drawWrong(); drawLower();
  keys.follow(true); drives.paint();
  gizmosSoon(); // (in the next picture: see gizmosSoon)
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
    const nums = ['min', 'max'].map((f) => { const n = el('input', { type: 'number', step: 'any', value: c[f], title: f === 'min' ? 'the lowest it can be' : 'the highest it can be', onchange: () => { const x = parseFloat(n.value); if (Number.isFinite(x)) editor.conductor.set(id, c.name, { [f]: x, soft: undefined }); else n.value = c[f]; } }); return pulls(n, () => 10 ** Math.floor(Math.log10((Math.abs(c.max - c.min) || 1) / 200))); });
    const row = el('div', { className: 'endrow channel' }, el('span', { className: 'endtools' }, step('↑', c.name, -1, 'Up'), step('↓', c.name, 1, 'Down')), name, ...nums,
      el('button', { type: 'button', className: 'undo', textContent: '×', title: 'Take this channel away, with its wires', onclick: () => editor.conductor.set(id, c.name, null) }));
    row.dataset.channel = c.name;
    return row;
  });
  const fold = el('details', { className: 'chfold', open: openChannels.on }, el('summary', { textContent: 'Names and ranges' }), el('div', { className: 'endrow channel chhead' }, el('span'), el('span', { textContent: 'name' }), el('span', { textContent: 'min' }), el('span', { textContent: 'max' }), el('span')), ...rows);
  fold.ontoggle = () => { openChannels.on = fold.open; placeFloat(); };
  return [fold, tools];
}
// A field that is being typed in keeps the menu of the browser, for copy and paste.
const typingIn = (t) => t === t.ownerDocument.activeElement && t.matches('textarea, input:not([type=range]):not([type=checkbox]):not([type=color]):not([type=button])');
// A value copied from one parameter row, to paste on another, and the slider chosen as driver (by node and name).
let copied = null, driver = null;
// The point of a Draw that was touched on the canvas (studio/gizmo.js): its kind, a cut and a delete.
function penPoint() {
  const now = gizmos?.point();
  if (!now) return el('p', { className: 'nodehelp penpoint', textContent: 'Click a point on the canvas to make it smooth, corner or sharp.' });
  const button = (text, what, title, on, off) => el('button', { type: 'button', className: on ? 'on' : '', textContent: text, title, disabled: !!off, onclick: () => gizmos.pointDo(what) });
  return el('div', { className: 'penpoint' },
    el('div', { className: 'param line' }, el('label', { textContent: 'Point', title: 'The point you touched on the canvas' }), el('div', { className: 'seg wide' },
      button('Smooth', 'smooth', 'Two handles in one line: the path flows through', now.type === 'smooth'),
      button('Corner', 'corner', 'Two handles, each on its own', now.type === 'corner'),
      button('Sharp', 'sharp', 'No handles: straight lines meet here', now.type === 'sharp'))),
    el('div', { className: 'buttons' },
      button('Cut here', 'cut', 'Break the line at this point: a closed path opens, an open one falls apart in two', false, !now.cut),
      button('Delete point', 'delete', 'Take this point away (Delete)')));
}
// The menu of a right click on a parameter row. A click outside, Escape or a second one takes it away.
const rowMenu = (doc, x, y, items, opts) => showMenu(doc, x, y, items, opts);
function drawPanel(id, host, float) {
  let outInfo = null; // (an Output) writes the line that says what its render will be
  const node = S.mode === 'graph' && S.graph && editor && id && editor.graph.nodes[id], d = node && editor.def(id);
  float.hidden = !d || !UI.graph;
  if (!d) { host.replaceChildren(); return; }
  const level = editor.level, lib = S.page.library, end = node.type === 'subin' || node.type === 'subout';
  if (!level.locked) node.params ||= {};
  // A parameter of a subnet is a parameter of a node inside it (or a knob of
  // its Input): tgt says where its value is kept and what the runtime calls it.
  // Inside a subnet a parameter that the subnet shows is the same one as outside: a hand on it here changes it there.
  // A wire from the Input counts only when it passes the number as it is.
  const shownAs = (k) => {
    if (!level.owner || level.locked || end) return null;
    const wires = editor.graph.wires.filter((w) => w.to[0] === id && w.to[1] === PORT + k), w = wires.length === 1 ? wires[0] : null;
    if (w) return !w.add && !w.delay && (!w.range || (w.range[0] === 0 && w.range[1] === 1)) && editor.graph.nodes[w.from[0]]?.type === 'subin' ? w.from[1] : null;
    return (level.owner.refs || []).find((r) => r.node === id && r.param === k)?.name ?? null;
  };
  const outer = (k) => {
    const name = shownAs(k), up = name && levelOf(S.graph, level.path.slice(0, -1), lib), t = up && aim(level.path[level.path.length - 1], name, up.prefix, up.g);
    return t ? Object.assign(t, { outer: { name, up } }) : null;
  };
  // (what the subnet starts it with, when it has no value of its own for it)
  const knobOf = (name) => Object.values(editor.graph.nodes).find((n) => n.type === 'subin')?.knobs?.find((x) => x.name === name);
  const tgt = (k) => outer(k) || aim(id, k);
  const here = screenNow(); // (on a tall screen or a tablet a slider with a value of its own for it shows and changes that one)
  const tallOn = (t) => !!t && here !== 'wide' && t.node.screens?.[here]?.[t.param] !== undefined;
  const val = (k, p) => { const t = tgt(k); if (tallOn(t)) return t.node.screens[here][t.param]; if (t?.outer) return keys.value(t) ?? t.node.params?.[t.param] ?? knobOf(t.outer.name)?.v ?? node.params?.[k] ?? p.v; return (t && keys.value(t)) ?? node.params?.[k] ?? p.v; };
  let preset = null; // the row with the presets, which follows the sliders
  const put = (k, v) => { write(k, v); preset?.show(); };
  const write = (k, v) => { const t = tgt(k) || { node, param: k }; if (tallOn(t)) { writeScreen(t, here, v); return; } if (keys.awake(t) && (same(keys.value(t), v) || keys.write(t, v))) return; writeParam(t, v); followTwins(t.node); if (k === STATE) keys.follow(true); };
  // A choice: with keys the new word is a key at this time, else the kernels are built again with it.
  const choose = (k, v, build = true) => {
    const moves = !!keys.awake(tgt(k));
    put(k, v);
    // (another kind of a part in the workspace of a Model: a number, no new kernels)
    const lk = !moves && (k === 'shape' || k === 'oval') && liveKindKey(tgt(k), node, node.params?.shape ?? 'sphere', node.params?.oval);
    if (lk) { say('set', { params: { [lk]: liveKindOf(node.params?.shape ?? 'sphere', node.params?.oval) } }); pushHistory(); drawExport(); drawNodePanel(); gizmos.draw(); return; }
    if (!moves && (k === 'shape' || k === 'oval')) markLive(id);
    if (!moves && k === 'material' && !tgt(k)?.outer && liveMatSet(id, node)) { pushHistory(); drawExport(); drawNodePanel(); gizmos.draw(); return; }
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
  if (node.type === 'meshout') head.append(chip('Save file', '', false, 'The mesh that comes in, as a GLB or OBJ file (as "format" says)', async (e) => { e.target.textContent = 'Making…'; const ok = await askMeshFile(id); if (e.target.isConnected) e.target.textContent = ok ? 'Saved' : 'Save file'; setTimeout(() => { if (e.target.isConnected) e.target.textContent = 'Save file'; }, 1500); }));
  if (node.type === 'subnet' && !level.locked) head.append(chip('Save', '', false, 'Keep this subnet under "My nodes" in the Tab search, in this browser', (e) => { const t = editor.saveMine(id); if (t) { e.target.textContent = 'Saved'; setTimeout(() => { if (e.target.isConnected) e.target.textContent = 'Save'; }, 1500); } }));
  const states = !end && !level.locked && canState(d).length ? statesOf(id, node, d) : null;
  if (states?.button) head.append(states.button);
  // (a Model: its knobs here, and the way into its suite, where it is shaped in the picture: modelspace.js)
  if (node.kind === 'model' && !level.locked && !end) head.append(chip('Open in Model', 'openmodel', false, 'Shape it in the picture: its parts, clay, paint and pins, with the studio out of the way (I, or a double click; Esc comes back)', () => editor.enter(id)));
  if (!end && !level.locked && !d.sink && genesFor(id, node, d)) head.append(chip('Variants', '', evolve.id === id, 'Twelve variants of the sliders of this node on a contact sheet: pick, breed, use', () => { evolve.open(id, editor.level.path.join(PATH)); drawNodePanel(); }));
  if (!d.sink && !end && !level.locked) head.append(keys.headControl(id));
  if (!d.sink && !end) head.append(chip('Bypass', 'byp', !!node.bypass, 'Pass the first input on unchanged (Q)', () => editor.toggleBypass([id])));
  head.append(editor.inModel() ? '' : chip('Display', 'show', editor.shown === id, 'Show this node on the canvas (R)', () => editor.setView(id)), // (in a Model the whole model stays: graph.js)
    UI.float && id !== pinHere() && !floats?.isOut('params') ? chip('At node', '', false, 'Hang the parameters next to the node again', () => { UI.float = null; keepUI(); drawNodePanel(); }) : '');
  const pinned = id === pinHere();
  head.append(el('button', { type: 'button', className: 'pinbtn' + (pinned ? ' on' : ''), innerHTML: '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 7 4 4H6l4-4zM12 14v7"/></svg>', onclick: () => togglePin(id),
    title: pinned ? 'Pinned: these parameters stay here. Click to let go (Shift+P)' : 'Pin: keep these parameters here while you look for or add another node, to wire it into a slider (Shift+P)' }));
  if (float.id === 'nodefloat') {
    const out = floats?.isOut('params'), said = out ? 'Put the parameters back next to the node' : 'Open the parameters in a window of their own, for a second screen';
    head.append(el('button', { type: 'button', className: 'floatbtn', innerHTML: `<svg viewBox="0 0 24 24"><path d="${out ? 'M4 5h16v14H4zM10 5v14' : 'M13 5h6v6M19 5l-8 8M17 14v5H5V7h5'}"/></svg>`, title: said, ariaLabel: said, onclick: () => floats.toggle('params') }));
  }
  head.title = pinned ? 'Drag to put the parameters somewhere else, click to go to the node' : 'Drag to put the parameters somewhere else';
  const block = el('section', { className: 'block' }, head, el('div', { className: 'nodewrong', hidden: true }), info.text, el('div', { className: 'nodelower', hidden: true }));
  // One sentence of what this node does and why (U): yours to write; an agent reads a sentence you wrote as what this node should do.
  // Out of sight until the node has one: "Add note" in the ... menu opens it, and an empty one goes away again.
  const typing = whyBox?.isConnected && document.activeElement === whyBox && whyBox.dataset.id === id ? whyBox : null; // (a redraw while you write: it goes on in the new box)
  if (whyOpen && whyOpen.id !== id) whyOpen = null;
  if (whyOpen && !whyOpen.focus && !typing) whyOpen = null; // (opened, and left without a word)
  if (!end && !level.locked && (node.why || whyOpen || typing)) {
    const why = el('textarea', { className: 'why', rows: 2, maxLength: 300, spellcheck: true, placeholder: 'One sentence: what this node does and why', title: node.whyBy === 'person' ? 'Your sentence: an agent reads it as what this node should do' : 'What this node does and why. Change it, and an agent reads it as what this node should do', value: node.why || '' });
    why.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); why.blur(); } });
    const gone = () => { if (why.value.trim()) return; whyOpen = null; setTimeout(() => { if (!whyOpen && why.isConnected && document.activeElement !== why) drawNodePanel(); }); }; // (emptied, or opened and left empty)
    why.addEventListener('change', () => { editor.setWhy(id, why.value); gone(); });
    why.addEventListener('blur', gone);
    block.append(why);
    why.dataset.id = id; whyBox = why;
    if (typing) { why.value = typing.value; const at = typing.selectionStart; setTimeout(() => { if (why.isConnected) { why.focus(); why.setSelectionRange(at, at); } }); }
    else if (whyOpen?.focus) { whyOpen.focus = false; setTimeout(() => why.isConnected && why.focus()); }
  }
  block.addEventListener('contextmenu', (e) => { if (!typingIn(e.target)) e.preventDefault(); });
  // The head has the menu of the node, as a right click on the node itself (only this node, whatever is selected).
  if (!end) onMenu(head, () => editor.nodeMenu(id, true));
  if (editor.isIdle(id)) block.append(el('p', { className: 'nodehelp', innerHTML: '<span class="warn">Not on the way to the displayed node, so it does nothing.</span>' }));
  // Where the look of a surface is set: on the node that makes it, and the light on the Shade. Each panel says so.
  const go = (to) => el('button', { type: 'button', className: 'make', textContent: 'Go to ' + nodeName(editor.level.prefix + to), onclick: () => editor.focus(to) });
  const looked = node.type === 'shade' ? editor.looksOf(id) : null; // whose material it lights
  if (node.type === 'shade' || node.type === 'surface' || node.type === 'fluidsurface') {
    const at = editor.graph;
    if (looked?.own.length) block.append(el('p', { className: 'nodehelp looks' }, looked.plain ? 'A surface with a material of its own is set on its own node, and "Default material" here is for the others. ' : 'Everything in this light has a material of its own. This node is the light. ', ...looked.own.map(go)));
    const by = node.type !== 'shade' && at.wires.find((w) => w.from[0] === id && w.from[1] === 'surface' && at.nodes[w.to[0]]?.type === 'shade')?.to[0];
    if (by) block.append(el('p', { className: 'nodehelp looks' }, 'Its look is set here. The lamps and what is behind it are those of the Shade. ', go(by)));
  }
  // A Draw: what the point you touched on the canvas is, and what can be done with it.
  if (d.gizmo?.kind === 'pen' && !level.locked && id === editor.selected) block.append(penPoint());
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
  const blockNow = () => (node.type === 'layout' ? blockList(node.params?.rows ?? d.params.rows.v, node.params?.tall ?? '', node.params?.tablet ?? '').join().toLowerCase() : '');
  let blocksWere = blockNow();
  const columnsNow = () => (node.type === 'table' ? readTable(node.params?.rows ?? d.params.rows.v).columns.map((c) => c.kind + c.name).join() : '');
  let columnsWere = columnsNow();
  const spaceSig = () => JSON.stringify([outsOf(node.params), restOf(spacePoints(node))]);
  let spaceWas = node.type === 'blendspace' ? spaceSig() : '', walks = +node.params?.wander > 0;
  const live = (k, p, v) => { const key = tgt(k)?.key || `${id}_${k}`;
    // A Blend Space of a graph from before gets places that are numbers with the first slider that needs them; other
    // points or names, and points that begin to wander, need new kernels.
    if (node.type === 'blendspace') {
      const old = node.params.places !== 'live' && !['x', 'y'].includes(k), sig = spaceSig(), begins = k === 'wander' && v > 0 && !walks;
      if (old) node.params.places = 'live';
      if (begins) walks = true;
      if (old || begins || sig !== spaceWas) { spaceWas = sig; sendGraph(); return; }
    }
    // The place and scale of a Model in cm: every number inside it stands elsewhere on the canvas (graph/modelcm.js), so it
    // is built again (the same kernels, other numbers). One whose place follows its knobs (motion, a new Model) changes the
    // number of its knob once it has a place of its own, so what it hits knows how fast it is dragged (graph/modelcm.js).
    if (node.space === 'cm' && ['x', 'y', 'z', 'scale'].includes(k) && !(node.motion === 'always' && key in S.page.values)) { sendGraph(); return; }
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
    if (key in S.page.values || S.building || round || ((p.dom || p.asset) && !editor.isIdle(id))) say('set', { params: { [tallOn(tgt(k)) ? key + '@' + here : key]: v, ...round } }); };
  // A value of its own on tall screens or tablets (core/screens.js), for a number or a colour that changes without a new
  // build. It is given by a right click on the row, so the rows stay narrow; only a slider that has one shows a small dot
  // (on the screen it is for, a click on the dot takes it away).
  function screenItems(k, p) {
    const t = tgt(k);
    if (!t || level.locked || end || p.choice || p.text || p.code || p.file || keys.awake(t)) return []; // (keys go first: a value per screen would not be used)
    const key = t.key || `${id}_${k}`, own = (c) => t.node.screens?.[c]?.[t.param];
    if (!(key in S.page.values) && !p.dom) return [];
    const shown = (v) => (Array.isArray(v) ? toHex(v) : String(tidy(+v)));
    const WHO = { tall: ['tall screens', 'a phone held upright, 9:16', '9:16', '1080x1920'], tablet: ['tablets', 'between wide and tall, 4:3', '4:3', '1440x1080'] };
    // On a tall canvas or a tablet: that screen. On a wide one: every screen there is (a Layout without a "tablet" text has
    // no tablets), and giving a value there also shows the format it is for.
    const l = layoutsNow()[0];
    const all = ['tablet', 'tall'].filter((c) => own(c) !== undefined || c === 'tall' || !l || hasTablet(l));
    return (here === 'wide' ? all : [here]).map((c) => {
      const has = own(c) !== undefined, mine = here === c, [them, like, format, size] = WHO[c];
      return { c, has, mine,
        label: has ? `Same on ${them} as on the wide screen again` + (mine ? '' : ` (now ${shown(own(c))})`) : `Own value for ${them}` + (mine ? '' : ` (shows ${format})`),
        title: has ? `Other on ${them}: ${shown(own(c))} (see it with ${format}, or All formats side by side)` : `Give it a value of its own on ${them} (${like}): what you set there is only for them`,
        run: () => {
          if (has) { writeScreen(t, c, null); say('set', { params: { [`${key}@${c}`]: null } }); } else { const v = val(k, p); writeScreen(t, c, Array.isArray(v) ? [...v] : v); say('set', { params: { [`${key}@${c}`]: v } }); }
          pushHistory(); drawExport();
          if (!has && !mine) document.querySelector(`#sizes [data-size="${size}"]`)?.click();
          drawNodePanel();
        } };
    });
  }
  // A right click on a parameter row is the studio's, never the menu of the browser. It offers what the small buttons of the
  // row do (they are pressed for you), copy and paste, two sliders that are one, and a value per screen.
  function rowItems(row, k, p) {
    const items = [], press = (label, at, title) => { const b = row.querySelector(at); if (b && !b.disabled) items.push({ label, title: title ?? b.title, run: () => b.click() }); };
    const gap = () => { if (items.length && !items[items.length - 1].sep) items.push({ sep: true }); };
    const wired = row.classList.contains('driven'), still = !!row.querySelector('.field.off'), number = !!row.querySelector('.field');
    const gem = row.querySelector('.anim .gem');
    if (gem) {
      press(row.classList.contains('onkey') ? 'Remove the key here' : 'Set a key here', '.anim .gem');
      if (row.classList.contains('keyed') && !level.locked) items.push({ label: 'Remove all keys', run: () => gem.clearAll?.() });
    }
    press('Drive by a rule…', '.anim .tilde');
    gap();
    const value = () => { const v = val(k, p); return Array.isArray(v) ? [...v] : v; };
    items.push({ label: 'Copy value', run: () => { copied = value(); navigator.clipboard?.writeText(Array.isArray(copied) ? toHex(copied) : String(tidy(+copied))).catch(() => {}); } });
    if (row.set && !level.locked) items.push({ label: 'Paste value', off: still || copied === null || Array.isArray(copied) !== Array.isArray(value()), title: 'What "Copy value" took', run: () => row.set(Array.isArray(copied) ? [...copied] : copied) });
    if (row.classList.contains('changed') && !level.locked && !still) press('Reset to default', ':scope > .undo');
    if (number && !level.locked && !end && portable(p)) {
      gap();
      items.push({ label: 'Set as driver', title: 'Another slider of this level can then follow this one ("Set as driven" there)', run: () => { driver = { path: level.path.join(PATH), id, k }; } });
      const d = driver && driver.path === level.path.join(PATH) && editor.graph.nodes[driver.id] ? driver : null;
      if (d && (d.id !== id || d.k !== k)) items.push({ label: `Set as driven by ${nodeName(level.prefix + d.id)} · ${d.k}`, title: 'One number then feeds both: a Value node on the graph (or what already feeds the driver)',
        run: () => { if (editor.link([d.id, d.k], [id, k])) { pushHistory(); drawExport(); drawNodePanel(); } } });
      if (wired) press('Unlink (take the wire away)', ':scope > .toport', 'Take the wire and the port away: the slider counts again');
      else press(row.classList.contains('ported') ? 'Take the port away' : 'Make a port on the node', ':scope > .toport');
      press('Send to Conductor', '.chsend button');
    }
    press(level.owner ? (row.classList.contains('isout') ? 'Take back from the subnet panel' : 'Show on the subnet panel') : (row.classList.contains('isout') ? 'Take back inside this comp' : 'Show outside this comp'), ':scope > .toout');
    // In a comp opened from one of its Comp nodes: this slider differs in that instance alone (edit.js differInInstance).
    const via = S.via && S.via.comp === S.comp && compOf(project(), S.via.from) ? S.via : null;
    if (via && !level.path.length && !level.locked && !end && node.type !== 'comp' && !['subin', 'subout'].includes(node.type)) {
      gap();
      items.push({ label: `Different in ${via.title}`, title: `Publish this slider as a knob of the comp and give ${via.title} its own value; the other instances keep the value of the comp`, run: () => {
        const parent = { g: compOf(project(), via.from).graph, library: S.page.library, locked: false, path: [] };
        const r = differInInstance({ ...level, g: editor.graph, library: S.page.library }, id, k, parent, via.node);
        if (r) { pushHistory(); sendGraph(); drawExport(); editor.draw(); drawNodePanel(); }
      } });
    }
    const screens = screenItems(k, p);
    if (screens.length) { gap(); items.push(...screens); }
    while (items[items.length - 1]?.sep) items.pop();
    return items;
  }
  function paramMenu(row, k, p) {
    // (the dot of a value of its own; on a wide canvas it only says that there is one)
    for (const it of screenItems(k, p)) if (it.has) row.append(el('button', { type: 'button', className: 'tallmark on', textContent: it.c, title: it.title, ariaLabel: it.title, onclick: () => { if (it.mine) it.run(); } }));
    row.addEventListener('contextmenu', (e) => {
      if (e.defaultPrevented || typingIn(e.target)) return; // (the diamond, and a field being typed in)
      e.preventDefault(); rowMenu(row.ownerDocument, e.clientX, e.clientY, rowItems(row, k, p));
    });
  }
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
      block.append(el('div', { className: 'buttons' }, el('button', { type: 'button', textContent: `Open ${shown.name}`, title: 'Go to the comp this node shows. A right click on a slider there makes it "Different in" this node alone', onclick: () => { const from = S.comp, title = node.name || nodeName(editor.level.prefix + id) || id; openComp(shown.id); S.via = { from, node: id, comp: shown.id, title }; } })));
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
        // A default is seen while it is pulled, as long as the subnet has no value of its own for it.
        if (!level.locked) pulls(n, () => 10 ** Math.floor(Math.log10((Math.abs(it.max - it.min) || 1) / 200)), (x) => {
          if (f !== 'v' || level.owner?.params?.[it.name] !== undefined) return;
          const up = levelOf(S.graph, level.path.slice(0, -1), lib), t = up && aim(level.path[level.path.length - 1], it.name, up.prefix, up.g);
          if (t && t.key in S.page.values) say('set', { params: { [t.key]: x } });
        });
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
        const more = [el('label', { textContent: 'section' }), sect,
          el('label', { textContent: 'help' }), el('input', { type: 'text', value: p.help, placeholder: 'what it does, in a few words', onchange: (e) => editor.panel.set(p.name, { help: e.target.value.trim() }) })];
        // At the top of a comp this is what a page publishes: the words on its panel, a switch, or not on it at all.
        if (!level.owner) {
          more.push(el('label', { textContent: 'label' }), el('input', { type: 'text', value: p.label, placeholder: p.name, title: 'The words on the panel of a page, instead of the name', onchange: (e) => editor.panel.set(p.name, { label: e.target.value.trim() }) }));
          if (p.knob) more.push(el('label', { textContent: 'switch' }), el('input', { type: 'checkbox', checked: p.as === 'toggle', title: 'A switch on the panel: 0 or 1', onchange: (e) => editor.panel.set(p.name, { as: e.target.checked ? 'toggle' : '' }) }));
          more.push(el('label', { textContent: 'on the panel' }), el('input', { type: 'checkbox', checked: !p.hide, title: 'Shown on the panel of the Player and of a page', onchange: (e) => editor.panel.set(p.name, { hide: !e.target.checked }) }));
        }
        block.append(el('div', { className: 'endmore' }, ...more));
      }
      block.append(words);
    } else if (knobs.length) block.append(el('h3', { className: 'endhead', textContent: 'Parameters of the subnet · name, min, max, default' }), ...knobs.map((k) => row(k, true)));
    const top = node.type === 'subin' && !level.owner && !level.locked && shown.length;
    if (node.type === 'subin' && (node.presets?.length || top)) block.append(el('h3', { className: 'endhead', textContent: top ? 'Looks · presets on the panel of a page' : 'Presets of the subnet' }), ...(node.presets || []).map((s) => el('div', { className: 'endrow' },
      el('input', { type: 'text', value: s.name, spellcheck: false, title: 'The name of this preset', onchange: (e) => { editor.panel.preset(s.name, e.target.value); drawNodePanel(); } }),
      ...(top ? [el('button', { type: 'button', className: 'endmove', textContent: 'use', title: 'Set the published parameters to this look', onclick: () => { editor.panel.use(s.name); sendGraph(); drawNodePanel(); } })] : []),
      el('button', { type: 'button', className: 'undo', textContent: '×', title: 'Take this preset away', onclick: () => editor.panel.preset(s.name, null) }))),
      ...(top ? [el('div', { className: 'buttons' }, el('button', { type: 'button', textContent: 'Keep as a look', title: 'Keep how the published parameters stand now as a look on the panel', onclick: () => { editor.panel.save(''); drawNodePanel(); } }))] : []));
  }
  // One section per mechanism when the node names them (tab), so a node with
  // many parameters stays readable; with many rows there is a filter as well.
  // (a parameter with "when" only exists while a choice of the node has one of its values)
  const onPoints = editor.onPoints(id), onVolume = editor.onVolume(id);
  const shownParams = Object.entries(d.params).filter(([k, p]) => !p.hidden &&
    // "points": only while Points go into this Adjust node (which number of every point it works on)
    (!p.points || onPoints) &&
    // "volume", "picture": only while a volume goes into this node, or only while none does (a Cache)
    (!p.volume || onVolume || (p.pointsToo && onPoints)) && (!p.picture || !onVolume) &&
    // "onType", "offType": only while a type goes into it, or only while it does not (a node that stands for others, fronts.js)
    seenFor(p, editor.typeIn(id), (k) => val(k, d.params[k])) &&
    // "placed": only while it stands in a block of a Layout
    (!p.placed || val('in', d.params.in)) &&
    (!p.when || Object.entries(p.when).every(([k, vals]) => vals.includes(String(val(k, d.params[k]))))) &&
    // "free": only while nothing is wired into that input (the default light of a Light Cast)
    (!p.free || !editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === p.free)) &&
    // "needs": only while something is wired into that input, or into one of them (what a scene of a Scenes does when it comes back)
    (!p.without || !editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === p.without)) &&
    (!p.needs || editor.graph.wires.some((w) => w.to[0] === id && [].concat(p.needs).includes(w.to[1])) || [].concat(p.needs).some((k) => typeof d.params[k]?.v === 'string' && String(node.params?.[k] ?? '').trim())) &&
    !(d.panel === 'plane' && k === 'method') && // (its words are above the plane)
    // "look": only while it changes something (the material of a Shade, for what has none of its own)
    editor.looks(id, k, p) &&
    // "show" only tidies the panel (a parameter that is a port, or has a wire, stays)
    !p.inlist && (!p.show || node.ports?.includes(k) || Object.entries(p.show).every(([c, vals]) => vals.includes(String(val(c, d.params[c]))))))
    .sort(([, a], [, b]) => !!a.tab - !!b.tab); // the main parameters on top, whatever the order in the node
  const copies = !end && !level.locked && d.params.in?.blocks ? copyRows(id, node, d, shownParams, { val, tgt }) : null;
  if (copies) block.append(copies);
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
  const plane = d.panel === 'plane' ? planeOf(id, node, d, { put, live: (k, p, v) => live(k, p, v) }) : null;
  if (plane) { block.append(plane); planes.add(plane); }
  if (ramp) { block.append(ramp); if (node.keys) keys.also(() => ramp.refresh()); }
  // The files of the model a node works with: whether they are here, and a button to fetch them.
  const model = d.panel === 'model' ? createModel({ kind: d.model, which: () => (d.params.weights ? val('weights', d.params.weights) : 'full'), status: () => S.lastStats?.models?.find((m) => editor.flatOf(id).includes(m.node)), resized: placeFloat }) : null;
  if (model) block.append(model.box);
  const track = d.panel === 'track' ? createTrack({ kind: d.model, status: () => trackerNow(id), ask: (what) => askTracker(id, what), forget: () => keepTrack(node, ''), resized: placeFloat, count: () => readPlaces(node.params?.places).length,
    hand: d.model === 'point' && val('choose', d.params.choose) === 'by hand' ? { on: () => placing === id, set: (on) => setPlacing(on ? id : null) } : null }) : null;
  if (track) block.append(track.box);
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
  if (sketches) block.append(sketches, ...(level.locked ? [] : [masks.panel(id)]));
  let lastGroup = null, line = null; // line: the row of parameters that stand on one line (p.row)
  for (const [k, p] of shownParams) {
    // (the material of a Shade that only the rays see)
    let into = p.tab ? section(p.look === 'world' && looked?.own.length && !looked.plain ? 'World in mirror and glass' : p.tab) : block;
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
        const input = Object.assign(host.ownerDocument.createElement('input'), { type: 'file', accept: p.file }); // (made where the click is, or the browser opens no dialog)
        input.onchange = async () => {
          if (!input.files[0]) return;
          try { putFile(await embed(input.files[0], p.file)); } catch (e) { box.value = `this file could not be used: ${e.message || e}`; }
        };
        input.click();
      } });
      into.append(el('div', { className: 'param line' }, el('label', { textContent: p.label || k, title: p.help || k }), box), el('div', { className: 'buttons filepick' }, pick));
    } else if (p.blocks) {
      // The block of a Layout it stands in. One that is not there (any more) stays in the list, so nothing is lost.
      const now = val(k, p), names = node.type === 'layout' ? blockList(node.params?.rows ?? d.params.rows.v, node.params?.tall ?? '', node.params?.tablet ?? '') : placesNow(), known = names.find((x) => x.toLowerCase() === String(now).toLowerCase());
      const pick = el('select', {}, el('option', { value: '', textContent: typeof p.blocks === 'string' ? p.blocks : names.length || now ? 'canvas' : 'canvas (add a Layout for masks)' }), ...names.map((x) => el('option', { value: x, textContent: node.type === 'layout' ? x : placeName(x) })), ...(now && !known ? [el('option', { value: now, textContent: `${now} (not there)` })] : []));
      pick.value = known || now;
      pick.onchange = () => { put(k, pick.value); pushHistory(); sendGraph(); drawExport(); editor.draw(); drawNodePanel(); };
      into.append(el('div', { className: 'param choice' }, el('label', { textContent: p.label || k, title: `${p.label || k}: ${p.help}`, style: 'cursor:help' }), pick));
    } else if (p.menu) {
      // The choices of a Menu, as blocks.
      const g = editor.graph, scenes = () => Object.keys(g.nodes).filter((n) => g.nodes[n].type === 'scenes' && !g.wires.some((w) => w.to[0] === n && w.to[1] === PORT + 'pick')), sent = () => { sendGraph(); drawExport(); editor.draw(); };
      into.append(menuList({ id, get: () => val(k, p), start: () => val('start', d.params.start), scenes: () => scenesFor(g, id),
        put: (text, start, done) => { put(k, text); if (start !== val('start', d.params.start)) put('start', start); if (done) { pushHistory(); sent(); } },
        free: () => { const s = scenes()[0]; return s ? g.nodes[s].name || S.library?.[g.nodes[s].type]?.title || 'Scenes' : null; },
        connect: () => { const s = scenes()[0]; g.nodes[s].ports = [...new Set([...(g.nodes[s].ports || []), 'pick'])]; g.wires.push({ from: [id, 'scene'], to: [s, PORT + 'pick'] }); pushHistory(); sent(); drawNodePanel(); } }));
    } else if (p.modes) {
      // A mode of the style of the project (style.js).
      const list = Object.keys(S.project?.style?.modes || {}), now = val(k, p), pick = el('select', {}, el('option', { value: '', textContent: list.length ? 'choose…' : 'none yet: make one in Style' }), ...[...new Set([...list, ...(now ? [now] : [])])].map((c) => el('option', { value: c, textContent: list.includes(c) ? c : `${c} (not in the style)` })));
      pick.value = now;
      pick.onchange = () => { put(k, pick.value); pushHistory(); sendGraph(); drawExport(); editor.draw(); };
      into.append(el('div', { className: 'param choice' }, el('label', { textContent: k, title: `${k}: ${p.help}`, style: 'cursor:help' }), pick));
    } else if (p.text) {
      const box = el(p.lines ? 'textarea' : 'input', { value: val(k, p), spellcheck: false });
      if (!p.lines) box.type = 'text';
      let pickGroup = null;
      if (p.groups) { // the names of the groups that reach this node, to choose from (a new one can be typed)
        const names = groupsUp(editor.graph, id, S.page?.library), list = 'groups-' + id + '-' + k;
        box.setAttribute('list', list); box.placeholder = names.length ? names.join(', ') : 'a name';
        into.append(el('datalist', { id: list }, ...names.map((x) => el('option', { value: x }))));
        // A name that is read ("only" on name, "within"): picked from those that arrive, typed only for another one
        if (p.groups === true && names.length) {
          const now = String(val(k, p) ?? '').trim(), OTHER = '\u0000other';
          pickGroup = el('select', { className: 'groupspick', title: 'the groups that arrive here, made or named by the nodes before it' },
            el('option', { value: '', textContent: p.empty || 'none' }), ...[...new Set([...names, ...(now ? [now] : [])])].map((x) => el('option', { value: x, textContent: x })),
            el('option', { value: OTHER, textContent: 'another name…' }));
          pickGroup.value = now;
          box.style.display = 'none';
          pickGroup.onchange = () => {
            if (pickGroup.value === OTHER) { box.style.display = ''; box.focus(); return; }
            box.value = pickGroup.value; box.oninput(); box.onchange();
          };
        }
      }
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
        : el('div', { className: 'param line' }, el('label', { textContent: p.label || k, title: p.help ? `${p.label || k}: ${p.help}` : k }), ...(pickGroup ? [pickGroup] : []), box));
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
          const here = row.contains(row.ownerDocument.activeElement);
          drawNodePanel(); // a line for every stop
          if (here) host.querySelector('[data-k="stops"] .field')?.focus({ preventScroll: true });
        },
      });
      into.append(row);
    } else if (p.choice) {
      // per: what there is to choose from depends on another choice (the shapes of a Modulate on its source)
      const list = p.per?.lists[val(p.per.param, d.params[p.per.param])] || p.choice;
      // A choice past the "live" bound is render only: a clock after it, and the row in amber while it is chosen (graph/live.js).
      const pick = el('select', {}, ...list.map((c) => el('option', { value: c, textContent: renderOnly(p, c) ? `${c}  \u25F7 render only` : c })));
      pick.value = val(k, p);
      const row = el('div', { className: 'param choice' }, el('label', { textContent: p.label || k, title: p.help ? `${p.label || k}: ${p.help}` : (p.label || k), style: p.help ? 'cursor:help' : '' }), pick);
      let was = null;
      const mark = () => { const on = beyondLive(p, pick.value); row.classList.toggle('beyond', on); pick.title = on ? `Render only: live shows ${p.live}` : ''; if (was !== null && was !== on) editor?.draw(); was = on; }; // (the node shows it too)
      mark();
      pick.onchange = () => {
        mark();
        if (keys.awake(tgt(k))) { choose(k, pick.value); return; }
        put(k, pick.value);
        // (another kind of a part in the workspace of a Model: a number, no new kernels; the first change builds once)
        if (k === 'material' && !tgt(k)?.outer && liveMatSet(id, node)) { pushHistory(); drawExport(); drawNodePanel(); gizmos.draw(); return; }
        if (k === 'shape' || k === 'oval') {
          const lk = liveKindKey(tgt(k), node, node.params?.shape ?? 'sphere', node.params?.oval);
          if (lk) { say('set', { params: { [lk]: liveKindOf(node.params?.shape ?? 'sphere', node.params?.oval) } }); pushHistory(); drawExport(); drawNodePanel(); gizmos.draw(); return; }
          markLive(id);
        }
        for (const [q, o] of Object.entries(d.params)) if (o.per?.param === k && !o.per.lists[pick.value].includes(val(q, o))) put(q, o.per.lists[pick.value][0]);
        pushHistory(); sendGraph(); drawExport();
      };
      into.append(withKeys(row, k, p, (v) => { pick.value = v; mark(); }));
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
      const two = !!outer(k), base = two ? knobOf(shownAs(k))?.v ?? startOf(d, k) : startOf(d, k);
      let value = val(k, p);
      if (isColour(base) && typeof value === 'string') value = fromHex(value);
      const numRow = valueRow({
        // the range of the field: the one this node grew to, else the soft range of the parameter, else all of it
        name: p.label || k, help: p.help, value, base, range: isColour(base) ? null : node.ranges?.[k] || p.soft || [p.min, p.max], step: p.step,
        live: !isColour(base) && p.live !== undefined ? +p.live : null,
        grown: (lo, hi) => { if (!level.locked) { (node.ranges ||= {})[k] = [tidy(lo), tidy(hi)]; drawExport(); } },
        reset: () => { if (node.ranges?.[k]) { delete node.ranges[k]; if (!Object.keys(node.ranges).length) delete node.ranges; drawExport(); drawNodePanel(); } },
        angle: !isColour(base) && /^(turn|tilt|roll|direction|angle|pan|yaw|pitch)$/.test(k) && p.max - p.min >= 90 ? [p.min, p.max] : null,
        put: (v) => {
          const over = p.live !== undefined && beyondLive(p, val(k, p));
          put(k, isColour(v) ? v.map((x) => +x.toFixed(4)) : tidy(v)); numRow.restyle?.();
          if (p.live !== undefined && over !== beyondLive(p, val(k, p))) editor?.draw(); // the amber corner on the node (graph/live.js)
          live(k, p, v); // without a rebuild
          drives.paint();
          if (p.row) ramp?.refresh();
          drawExport();
          if (p.out) { outInfo?.(); layout(); renders.draw(); }
        },
        done: () => { if (keys.finish()) pushHistory(); },
        anim: !level.locked && !end && keys.keyable(p) && !two ? (row) => keys.controls(id, k, p, row) : null, // (keys of a shown one are set outside)
        port: !isColour(base) && portable(p) ? {
          on: !!node.ports?.includes(k), wired: !two && editor.graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k),
          toggle: () => editor.togglePort(id, k),
          wire: two ? undefined : editor.graph.wires.find((w) => w.to[0] === id && w.to[1] === PORT + k),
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
      if (two) { // moved outside by a wire or a Drive: here it only shows
        const t = tgt(k), up = t.outer.up;
        numRow.classList.add('outer');
        if ((drives.of(t) && !drives.of(t).add) || up.g.wires.some((w) => w.to[0] === level.path[level.path.length - 1] && w.to[1] === PORT + t.outer.name && !w.add)) numRow.still();
      }
      paramMenu(numRow, k, p);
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
    if (['text', 'menu'].includes(node.type) && k === 'font' && !level.locked) { const row = styles.typeRow(node); if (row) into.children[had].before(row); }
    if (styles.boxField(node) === k && !level.locked) { const row = styles.typeRow(node, 'box'); if (row) into.children[had].before(row); }
    const made = made1 ? [made1] : [...into.children].slice(had);
    if (varyOf(node, k) && copies) for (const row of made) { row.classList.add('varied'); row.title = 'Every copy has its own: see Copies above'; }
    for (const row of made) { row.dataset.k = (p.label && p.label !== k ? `${k} ${p.label}` : k).toLowerCase(); if (p.row) row.classList.add('at-' + k.replace(/(\d+|High)$/, '').replace(/^(low|high)$/, 'colour')); }
    // A Comp node with a value of its own for what its comp puts outside: marked, and one click back to the comp.
    if (node.type === 'comp' && made[0] && differsFromComp(node, k, d) && !level.locked) {
      made[0].classList.add('ownvalue');
      made[0].append(el('button', { type: 'button', className: 'tocomp', textContent: '↺ comp', title: `This node has its own value; the comp has ${JSON.stringify(d.params[k].v)}. Click: back to the value of the comp`, onclick: () => { if (resetToComp({ g: editor.graph, locked: false }, id, k)) { pushHistory(); sendGraph(); drawExport(); drawNodePanel(); } } }));
    }
    if (made[0] && !p.row && !level.locked && !end) { const t = tgt(k); if (t?.node && made[0].classList.contains('param')) styles.mark(made.find((r) => !r.querySelector('.pickstyle')) || made[0], t.node, t.param); }
    // Inside a subnet: the small arrow shows this parameter on the subnet itself.
    if (level.owner && !level.locked && !end && made[0] && !p.file) {
      const out = editor.promoted(id, k);
      made[0].classList.add('canout'); made[0].classList.toggle('isout', out);
      made[0].append(el('button', { type: 'button', className: 'toout', textContent: '↗', onclick: () => editor.promote(id, k),
        title: out ? `Shown on ${level.titles[level.titles.length - 1]}${outer(k) ? ': the same value here and there' : ''}. Click to take it back in.` : `Show this parameter on ${level.titles[level.titles.length - 1]}` + (portable(p) ? ' (a wire from its Input then drives it)' : '') }));
    }
    // At the top of a comp, in a project with more comps: the arrow puts a parameter outside the comp, where every Comp node that shows it has its own value
    // (a number as a knob of its Input node, a colour, a text or a choice by its name).
    // With one comp it publishes: the parameter stands on the panel of the Player and of a page (published.js).
    else if (!level.owner && !level.locked && !end && made[0] && (portable(p) || !((p.file && !/^(image|video)/.test(p.file)) || p.out || p.hidden || p.code || p.wire === false)) && node.type !== 'comp' && !['subin', 'subout'].includes(node.type)) {
      const out = editor.promoted(id, k), name = compOf(project(), S.comp)?.name || 'this comp', more = project().comps.length > 1;
      made[0].classList.add('canout'); made[0].classList.toggle('isout', out);
      made[0].append(el('button', { type: 'button', className: 'toout', textContent: '↗', onclick: () => editor.promote(id, k),
        title: more ? (out ? `A parameter of ${name}: every Comp node that shows it sets its own value, and it is on the panel of a page. Click to take it back in.` : `Make this a parameter of ${name}: every Comp node that shows it then sets its own value, and a page shows it on its panel`)
          : out ? 'Published: on the panel of the Player and of a page, for a client. Click to take it back in.' : 'Publish: show this on the panel of the Player and of a page, for a client' }));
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
      if (followed(tgt(k)?.node, k) && !followed(tgt(k).node, k).own) return false; // (it follows the style)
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
    const more = el('button', { type: 'button', className: 'morebtn', textContent: '⋯', title: 'More: a note, reset values, reset the width', 'aria-label': 'Panel options', onclick: (e) => {
      e.stopPropagation(); menu.hidden = !menu.hidden;
      if (!menu.hidden) {
        menu.replaceChildren(
          item('Reset values', 'Every changed value and choice of this node back to what a new node starts with (one step in Undo)', reset, level.locked || !(changed().length || others().length)),
          ...(sections.size ? [item('Close all sections', 'Fold every section', () => { for (const [n, sect] of sections) { sect.open = false; openGroups.set(node.type + '/' + n, false); } placeFloat(); }), item('Open all sections', 'Unfold every section', () => { for (const [n, sect] of sections) { sect.open = true; openGroups.set(node.type + '/' + n, true); } placeFloat(); })] : []),
          node.why ? item('Remove note', 'Take away the sentence of this node (one step in Undo)', () => { editor.setWhy(id, ''); drawNodePanel(); }, level.locked)
            : item('Add note', 'One sentence: what this node does and why. An agent reads a sentence you wrote as what this node should do', () => { whyOpen = { id, focus: true }; drawNodePanel(); }, level.locked),
          item('Reset width', 'The usual width of the panel again', () => { delete UI.floatWidth; keepUI(); placeFloat(); }, !wide));
        const win = more.ownerDocument.defaultView;
        const away = (m) => { if (menu.contains(m.target) || m.target === more) return; menu.hidden = true; win.removeEventListener('pointerdown', away, true); };
        win.addEventListener('pointerdown', away, true);
      }
    } });
    head.querySelector('.pinbtn')?.after(more);
    block.append(menu);
  }
  host.replaceChildren(block);
  if (node.keys || glides(node)) keys.also(() => gizmos.draw()); // the handles go along with the time
}

// The examples that read the roles of a page are only listed when there is such a page. The newest is first, and what came
// in the last day says so (a help while testing; one without a date in added.js is newer than all). Empty stays on top.
function drawExamples() {
  $('g-example').replaceChildren(el('option', { value: '', textContent: 'Choose an example…' }),
    ...Object.entries(SHOWN).filter(([, e]) => !e.page || S.roles?.length).map(([k, e]) => ({ k, e, at: k === 'empty' ? Infinity : ADDED[k] || e.added ? Date.parse(ADDED[k] || e.added) : Date.now() }))
      .sort((a, b) => (a.at === b.at ? 0 : b.at - a.at)).map(({ k, e, at }) => el('option', { value: k, title: e.title, textContent: shortOf(k) + (k !== 'empty' && Date.now() - at < 864e5 ? '  ·  new' : '') })));
}
drawExamples();
$('g-example').onpointerdown = drawExamples;
$('g-example').addEventListener('change', () => $('d-file').classList.remove('open')); // (a choice in the File menu closes it, like its buttons)
// Keys and mouse (View ▾): the list of every key, under the bar of the graph.
$('b-keys').onclick = () => { document.querySelector('details.keys').open = true; }; // (what is new changes while the studio is open)
$('g-example').onchange = () => {
  const pick = EXAMPLES[$('g-example').value];
  if (pick) window.bbCount?.('example/' + $('g-example').value);
  const key = $('g-example').value;
  $('g-example').value = '';
  openStart(pick, key);
};
// Something to begin from on the canvas, as a project of its own: an example ({ title, graph, comps, style }), or a recipe
// or the small graph around a node made into one (openingOf).
// first: the first thing the studio opens (straight, above): the graph goes to the page at once, before the editor and its
// panels are drawn (they take some 0.7 s on a slow computer, and the build of the page waits for nothing of them).
function openStart(pick, key = '', first = false) {
  if (!pick || !editor) return;
  setExample(key); setDoc(freshDoc(key ? 'example:' + key : 'new'));
  if (key && EXAMPLES[key]) S.posterNext = `demos/posters/${encodeURIComponent(key)}.webp`; // (shown only where the canvas has no picture yet)
  S.project = null; // an example is a project of its own
  S.handle = null; S.fileName = ''; // … and Save does not write it over the file that was open
  S.graph = fineByDefault(structuredClone(pick.graph));
  // … with the comps it brings, that its Comp nodes show.
  if (pick.comps) { S.project = readProject({ main: 'main', comps: [{ id: 'main', name: 'Main', graph: S.graph }, ...structuredClone(pick.comps).map((c) => ({ ...c, graph: fineByDefault(c.graph) }))] }); S.comp = S.project.main; pasts.clear(); } // (its comps too: an instance worked out at 3/4 of its pixels looked soft beside the page, B 29 Dec)
  if (pick.style) { S.project = setStyle(project(), structuredClone(pick.style)); for (const c of S.project.comps) dressHere(c.graph, pick.style); }
  if (isStage() && fits()) steady('x1080');
  S.wasFit = false;
  S.pin = null; context.clear(); motion?.clear();
  if (first) { editor.prepare(S.graph); sendGraph(true); editorLate(); } // (the page builds it while the editor waits: the graph comes in after the picture)
  else editor.set(S.graph);
  const named = key && EXAMPLES[key] ? shortOf(key) : pick.title; // (an example by its short name: the sentence that says what it is, is on hover; B, 1 Jan 2027)
  setScene(named); setStart(named);
  pushHistory(); if (!first) sendGraph(); drawExport();
}
// What the address asks to open (?open=…, from a page of the Library on the web): 'example/<key>', 'recipe/<title>', or
// a node by its type, which comes with the small graph of its library picture around it. null when there is no such thing.
function openingOf(id, library) {
  if (id.startsWith('example/')) return EXAMPLES[id.slice(8)] || null;
  // (a recipe and a small graph have no places of their own; a recipe is made for the light ground of a new project)
  const placed = (title, graph, ground = null) => { placeAll(graph, false, library); if (ground && !graph.ground) graph.ground = ground; return { title, graph }; };
  if (id.startsWith('recipe/')) { const r = startsHere().find((e) => e.id === id); return r ? placed(r.title, { format: 2, nodes: structuredClone(r.chain.nodes), wires: structuredClone(r.chain.wires) }, EXAMPLES.empty?.graph.ground) : null; }
  const d = library?.[id];
  if (!d || d.hidden) return null;
  const around = graphAround(id, d, library);
  return placed(d.title, around ? { format: 2, ...structuredClone(around) } : { format: 2, nodes: { n: { type: id, params: { ...(d.fresh || {}) } }, out: { type: 'output' } }, wires: d.out?.length ? [{ from: ['n', d.out[0]], to: ['out', 'source'] }] : [] });
}
$('g-add').onclick = () => { const r = $('graph').getBoundingClientRect(); editor?.openMenu(r.left + 60, r.top + 40); };
$('g-note').onclick = () => editor?.addNote('note');
$('g-frame').onclick = () => editor?.addNote('frame');
$('g-fit').onclick = () => editor?.fit();
$('g-tidy').onclick = () => editor?.tidy();
$('g-undo').onclick = () => travel(-1);
$('g-redo').onclick = () => travel(1);
addEventListener('keydown', (e) => {
  if (S.mode !== 'graph' || !(e.ctrlKey || e.metaKey) || typing(e.target)) return;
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
const pasts = new Map(); // undo, for every comp its own
let steady = () => {}; // Fit of the one or the other kind, for what is open now (set there too)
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
    const k = keptNow?.project;
    if (!k || !Array.isArray(k.comps)) return null;
    const p = readProject({ main: k.main, style: k.style, seed: k.seed, fresh: k.fresh, comps: k.comps.map((c) => (c.id === k.comp ? { ...c, graph } : c)) });
    return compOf(p, k.comp) ? { p, comp: k.comp } : null;
  } catch { return null; }
}
// The open graph and the project around it, as one version (keep.js). When that fails nothing is taken away: the
// studio says so, and what was kept before stays.
function keepCanvas() {
  const p = project();
  stillLater();
  keep.put(S.graph, isPlain(p) && !p.style && !p.seed && !p.fresh ? null
    : { main: p.main, comp: S.comp, style: p.style, seed: p.seed, fresh: p.fresh, comps: p.comps.map((c) => (c.id === S.comp ? { ...c, graph: 0 } : c)) }, S.doc);
}
// A still of the canvas as it stands, kept with its graph's sign a few seconds after it was kept (snapshot.js), 960 wide:
// the poster of this canvas when the studio opens it again. Only once the page has built this graph and drawn it.
let stillTimer = 0;
function stillLater(wait = 3000) {
  clearTimeout(stillTimer);
  stillTimer = setTimeout(async () => {
    if (!isStage() || S.mode !== 'graph' || !S.graph) return;
    if (S.building || !S.page || document.hidden || viewCam.active) { stillLater(); return; } // (not the picture of the view camera: the work looks through its Camera)
    const sign = signOf(S.graph), c = canvasNow();
    if (!c?.width) return;
    const k = Math.min(1, 960 / c.width), out = new OffscreenCanvas(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k)));
    out.getContext('2d').drawImage(c, 0, 0, out.width, out.height);
    try { if (signOf(S.graph) === sign) await writeSnapshot(sign, await out.convertToBlob({ type: 'image/webp', quality: 0.8 })); } catch { /* the next keep tries again */ }
  }, wait);
}
// The style of the project (style.js, runtime/src/graph/style.js). What follows a name is written in every comp; the
// picture takes it as it takes a slider, also in the comps that are shown in this one.
function restyle(style, done) {
  const cssMoved = (style?.css || '') !== (project().style?.css || ''); // (the HTML nodes take it when they are built)
  if (style !== project().style) S.project = setStyle(project(), style);
  for (const c of S.project.comps) {
    const here = c.id === S.comp, params = {};
    for (const t of dressHere(c.graph, S.project.style)) {
      if (t.node.keys?.[t.param]) continue; // (its keys say what it is)
      if (!here) params[`comp:${c.id}:${t.key}`] = t.value;
      else { wakeUp(t); if (t.key in S.page.values || S.building || S.page.library[t.node.type]?.params[t.param]?.dom) params[t.key] = t.value; else if (t.node.type === 'layout') params[t.key] = t.value; }
    }
    if (Object.keys(params).length) say('set', { params });
  }
  clearTimeout(exportLater);
  if (done) { pushHistory(); drawExport(); drawNodePanel(); if (S.mode === 'graph' && (cssMoved || JSON.stringify(S.project.comps.map((c) => c.graph)).includes('"type":"stylemode"'))) sendGraph(); } else { exportLater = setTimeout(drawExport, 250); gizmos.draw(); }
}
const seedBox = createSeed($('seedmenu'), { get: () => S.project || {}, put(seed, fresh) { S.project = setSeed(project(), seed, fresh); pushHistory(); drawExport(); if (S.mode === 'graph') sendGraph(); } });
function drawSeed() { $('d-seed').hidden = S.mode !== 'graph'; $('t-seed').textContent = S.project?.seed ? `Seed ${S.project.seed}` : 'Seed'; seedBox.draw(); }
$('seedmenu').addEventListener('seed', () => { $('t-seed').textContent = S.project?.seed ? `Seed ${S.project.seed}` : 'Seed'; });
const styles = createStyle($('stylepanel'), {
  get: () => S.project?.style || null, graphs: () => project().comps.map((c) => c.graph), put: restyle,
  applied: (done) => { restyle(S.project?.style, done); styles.draw(); },
  held: () => held > 0, valueRow, rgb: fromHex, hex: toHex, embed,
});
// Another comp on the canvas. It starts at time 0, with its own undo, its own format and its own timeline.
function openComp(id) {
  const p = project();
  if (id === S.comp || !compOf(p, id) || !editor || !S.page) return;
  clearTimeout(graphTimer);
  S.via = null; // (which Comp node it was opened through: the button of that node says so again)
  pasts.set(S.comp, { list: past.list, at: past.at });
  S.comp = id; S.graph = compOf(p, id).graph;
  const was = pasts.get(id); past.list = was?.list || []; past.at = was?.at ?? -1;
  S.pin = null; context.clear(); motion?.clear(); editor.set(S.graph); pushHistory();
  S.stuck = ''; S.stuckNodes = [];
  showSize(compOf(p, id).format || (S.size === 'x1080' ? '' : 'fit')); // (a comp without a format is in Fit: not in the size of the comp before)
  byEye = null; drawByEye(); // (another comp: the hand held a camera of the one before)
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
      el('span', { textContent: c.name }), el('i', { textContent: [c.id === p.main && p.comps.length > 1 ? 'main' : '', /^\d/.test(c.format || '') ? c.format.replace('x', ' × ') : ''].filter(Boolean).join(' · ') }));
  });
  const act = (text, title, onclick, off = false) => el('button', { type: 'button', textContent: text, title, onclick, disabled: off });
  menu.replaceChildren(...rows, el('hr'),
    act('New comp', 'An empty comp, in the format of this one', () => { const { project: next, id } = addComp(p, { format: cur.format }); fineByDefault(next.comps.find((c) => c.id === id)?.graph); close(); put(next, id); }),
    act('Duplicate', 'A copy of this comp, to change on its own', () => { const { project: next, id } = duplicateComp(p, S.comp); close(); put(next, id); }),
    act('Rename', 'Another name for this comp', () => drawComps(true)),
    act('All comps to Detail fine', 'Every comp without a Detail of its own (or on draft) is worked out at the pixels it is shown at. Undo takes it back.', () => { close(); allCompsFine(); drawComps(); }, !p.comps.some((c) => COARSE(c.id === S.comp ? S.graph : c.graph))),
    act('Make main', 'The main comp is the one a page shows when it opens this project', () => put(setMain(p, S.comp)), p.main === S.comp),
    act(menu.dataset.sure === S.comp ? 'Click again to delete' : 'Delete', 'Take this comp out of the project. That cannot be undone.', () => {
      if (menu.dataset.sure !== S.comp) { menu.dataset.sure = S.comp; drawComps(); return; }
      const gone = S.comp, to = p.comps.find((c) => c.id !== gone && c.id === p.main) || p.comps.find((c) => c.id !== gone);
      delete menu.dataset.sure; close(); openComp(to.id); pasts.delete(gone); put(removeComp(project(), gone));
    }, p.comps.length < 2));
  if (menu.dataset.sure && menu.dataset.sure !== S.comp) delete menu.dataset.sure;
}
$('g-comp').addEventListener('click', () => drawComps()); // (the list as the project is now: a file that was just opened brings its comps)
$('d-comp').addEventListener('pointerleave', () => { if ($('comp-menu').dataset.sure) { delete $('comp-menu').dataset.sure; drawComps(); } });

// ------------------------------------------------------------------ export
// The name of the project: the example it started from, else the file, else the canvas kept in this browser.
const SCENE = 'bbops-live-studio:scene';
try { S.scene = localStorage.getItem(SCENE) || ''; } catch { S.scene = ''; }
function setScene(title) { S.scene = title || ''; try { localStorage.setItem(SCENE, S.scene); } catch { /* no storage */ } }
// The built-in example this canvas started from ('' when none), for "Make this the example".
const EXAMPLE = 'bbops-live-studio:example';
try { S.exampleId = localStorage.getItem(EXAMPLE) || ''; } catch { S.exampleId = ''; }
function setExample(key) { S.exampleId = key || ''; try { localStorage.setItem(EXAMPLE, S.exampleId); } catch { /* no storage */ } }
// The work the canvas holds, as the versions kept in this browser name it (keep.js): a file by its name, an example or
// anything else opened as a new work of its own. Versions of other works are never compared with this one.
try { S.doc = localStorage.getItem('bbops-live-studio:doc') || ''; } catch { S.doc = ''; }
// Which work the canvas shows, for the runtime (mount option work: what it keeps, it keeps for this work): the document
// and its comp.
function workId() { return S.doc ? `${S.doc}/${S.comp || ''}` : ''; }
function setDoc(doc) {
  // (another work: its "stop here" marks are not those of the one before, stops.js, nor is the dot of a version with more comps)
  if ((doc || '') !== S.doc) { stops.clear(); if (S.keptMore || S.keptOpenId) { S.keptOpenId = null; S.keptMore = false; markKept(false); } }
  S.doc = doc || '';
  try { localStorage.setItem('bbops-live-studio:doc', S.doc); } catch { /* no storage */ } }
function freshDoc(kind) { return `${kind}:${Date.now().toString(36)}`; }
// The title of the example or recipe the canvas was opened with (kept, as the name is), for an emptied canvas.
const START = 'bbops-live-studio:start';
try { S.startTitle = localStorage.getItem(START) || ''; } catch { S.startTitle = ''; }
function setStart(title) { S.startTitle = title || ''; try { localStorage.setItem(START, S.startTitle); } catch { /* no storage */ } }
const startTitle = () => S.startTitle || (EXAMPLES[S.exampleId] ? shortOf(S.exampleId) : '');
// What a name says on hover: an example named by its short name says the whole sentence of its title.
const longName = (name) => (S.exampleId && EXAMPLES[S.exampleId] && name === shortOf(S.exampleId) ? EXAMPLES[S.exampleId].title : name);
// A canvas emptied of its nodes (Ctrl A, Delete) is no longer the example it was opened as: it is new work, without
// that name. The mark is in the graph (ui.untitled), so Ctrl Z, which brings the nodes back, brings the name back too,
// and a name typed after it shows. A name typed before it is not the title of the example, and stays.
function markUntitled() {
  const g = S.graph;
  if (S.mode !== 'graph' || !g?.ui || g.ui.untitled || !S.scene || S.scene !== startTitle()) return;
  if (Object.values(g.nodes || {}).every((n) => n.type === 'output')) g.ui.untitled = S.scene;
}
const sceneName = () => (S.graph?.ui?.untitled && S.graph.ui.untitled === S.scene ? '' : S.scene) || (S.fileName || '').replace(/(\.live)?\.json$/i, '') || 'Untitled';
let drawnName = '';
function drawScene() {
  const name = S.mode !== 'graph' ? '' : sceneName();
  if (name && name !== drawnName) { drawnName = name; floats?.sync(); } // (its panels stand where this project had them)
  $('scene2').textContent = name; if (name) $('scene2').title = longName(name);
  if (editor) drawPath(editor.level.titles);
}
// Click the name to rename it: Enter keeps it, Escape leaves it, an empty name goes back to the file's name.
function renameScene() {
  const host = $('scene'); if (host.querySelector('input') || !S.page) return;
  const was = sceneName(), field = el('input', { type: 'text', value: was, spellcheck: false, maxLength: 80, ariaLabel: 'Name of the project' });
  let done = false;
  const finish = (keep) => {
    if (done) return; done = true;
    const name = field.value.trim();
    if (keep && name !== was) { setScene(name); floats.renamed(was, sceneName()); }
    pathNow = ''; drawScene(); drawExport(); // (the field goes, also when the name stayed)
  };
  field.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); };
  field.onblur = () => finish(true);
  host.replaceChildren(field); field.focus(); field.select();
}
function drawExport() {
  if (!S.page) return;
  drawScene();
  const p = preset(), name = S.fileName || `${p.feature}.live.json`;
  // A graph does not fit in an attribute: it is always a file.
  for (const n of document.querySelectorAll('.nofile')) n.hidden = S.mode === 'graph';
  if (S.mode === 'graph' && S.graph && editor?.syncLinked?.()) sendGraph(); // (a linked block changed: its copies did too, linked.js)
  if (isStage() && S.mode === 'graph' && S.graph) keepCanvas();
  $('g-kept').hidden = !isStage();
  // Only in the studio on this computer, served by serve.py: there the example can be written into the code.
  $('g-asexample').hidden = !(isStage() && S.mode === 'graph' && onThisComputer(location.hostname) && EXAMPLES[S.exampleId]);
  if (!$('g-asexample').hidden) $('g-asexample').title = `Make this the example "${shortOf(S.exampleId)}": the built-in example becomes what is on the canvas now, for everyone after the next update of the site`;
  drawComps();
  const dirty = presetText() !== S.baseline;
  $('dirty').hidden = $('dirty2').hidden = !dirty;
  studioTitle ??= document.title.replace(/^● /, '') || 'bbops live studio'; // (the title of the page, which search engines read)
  document.title = (dirty ? '● ' : '') + studioTitle;
  $('file').textContent = S.fileName ? `${S.fileName}${dirty ? ', with changes that are not saved' : ', saved'}`
    : dirty ? 'Changes that are not saved yet.' : 'As the page has it now.';
  const pairs = Object.entries(p.params || {});
  const attr = [`data-live-feature="${p.feature}"`];
  if (p.quality !== 'auto') attr.push(`data-live-quality="${p.quality}"`);
  if (pairs.length) attr.push(`data-live-params="${pairs.map(([k, v]) => `${k}: ${v}`).join('; ')}"`);
  const js = [`feature: '${p.feature}'`];
  if (p.quality !== 'auto') js.push(`quality: '${p.quality}'`);
  if (pairs.length) js.push(`params: { ${pairs.map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v}'` : v}`).join(', ')} }`);
  const amber = S.mode === 'graph' ? editor?.beyondCount() || 0 : 0; // (past realtime: a page plays the live version, graph/live.js)
  $('s-src').textContent = (amber ? `${amber} node${amber > 1 ? 's go' : ' goes'} past realtime (amber). A page plays the live version, with ${amber > 1 ? 'them' : 'it'} at the live bound; for the full look, render a film (Renders) and put that on the page.\n\n` : '') + (isStage() ? `On its own, without the studio (the file next to stage.html):\n\n${new URL(STAGE, location.href).href}?src=${name}\n\nor on a page of your own:\n\n` : '') + `<html data-live-src="${name}">\n\nor, where the page calls mount() itself:\n\nconst live = await mount({ src: '${name}' });`;
  $('s-html').textContent = `<html ${attr.join('\n      ')}>`;
  $('s-js').textContent = `const live = await mount({\n  ${js.join(',\n  ')},\n});`;
  $('s-json').textContent = presetText();
}

// The same id for every file dialog: the browser then opens it in the folder
// you used last, so you do not have to find the way again.
const fileTypes = [{ description: 'bbops live preset', accept: { 'application/json': ['.json'] } }];
const picker = { id: 'bbops-live-preset', types: fileTypes };
// When someone saves for the first time, ask the browser to keep what the studio holds for good: it then does not clear the
// canvas and its versions when the disk runs full. Not before: a question on arrival only scares. Chrome answers by
// itself, Firefox asks once in a small panel of its own.
function keepForGood() {
  try { if (localStorage.getItem('bbops-live-studio:persist')) return; localStorage.setItem('bbops-live-studio:persist', '1'); } catch { return; }
  navigator.storage?.persist?.().catch(() => {});
}
async function save(as) {
  if (!S.page) return;
  const text = presetText();
  try {
    if (window.showSaveFilePicker) {
      if (!S.handle || as) {
        S.handle = await showSaveFilePicker({ ...picker, suggestedName: S.fileName || (S.scene ? S.scene.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() + '.live.json' : `${S.page.feature}.live.json`) });
        const was = sceneName();
        S.fileName = S.handle.name; setScene(''); floats.renamed(was, sceneName());
      }
      const w = await S.handle.createWritable();
      await w.write(text); await w.close();
      await follow.opened(await S.handle.getFile());
      // In a project folder: its picture, a version and the files it keeps in this browser (projects.js).
      if (projects.dir) await projects.saved(text).catch((e) => showNote(`<p><b>Saved, but the version or the picture could not be written.</b> ${escapeHtml(e.message)}</p>`, true));
    } else {
      // No direct file access in this browser: a download instead.
      S.fileName = S.fileName || `${S.page.feature}.live.json`;
      const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: S.fileName });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    keepForGood();
    if (S.mode === 'graph') rememberWork(S.fileName || 'canvas', JSON.parse(text)); // for the row "Yours" in the palette, from the next time the studio opens
    S.baseline = text;
  } catch (e) {
    if (e.changed) follow.refused(() => save());
    else if (e.name !== 'AbortError') showNote(`<p><b>Could not save.</b> ${escapeHtml(e.message)}</p>`, true);
  }
  if (S.handle?.kept) { showNote(`<p><b>Saved.</b> The version that was on disk is kept beside it: ${escapeHtml(S.handle.kept)}</p>`); S.handle.kept = null; }
  drawExport();
}

// With a page loaded, the preset goes onto that page. On an empty studio the
// preset brings its own page along (the "page" note in the file).
// The text of a file as a preset, or an error: said before the file is taken as the one Save writes to.
function presetIn(text) {
  const p = JSON.parse(text);
  if (!p || typeof p !== 'object' || !p.feature) throw new Error('this is not a bbops live preset');
  return p;
}
function applyPreset(p, name) {
  setExample(''); // (a file is no built-in example)
  setDoc(name ? 'file:' + name : freshDoc('work'));
  if (name) keep.anew();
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
    for (const c of S.project.comps) { placeAll(c.graph, false, S.page.library); dressHere(c.graph, S.project.style); } // written by hand it may have no places
    S.graph = null; S.asked = first.graph; S.wasFit = false; showSize(first.format || bare());
    viewCam.reset(); // (another work: the view of the one before is not its view)
    say('mount', { floor: UI.floor, graph: first.graph, quality: p.quality || 'auto' });
  }
  else remount(p.feature, p.quality || 'auto', p.params || {});
}
// The open file changed on disk (ondisk.js): the same project, with what is new in it. The view, the selection and the
// comp you are in stay, and the change is one step to undo in every comp that has a past here.
// What an agent changed in its last step, at the level shown (a file it wrote, taken over): the strip of a Model marks
// those steps in lilac; Ctrl+Z takes the whole step back, as one.
let agentStep = null;
const nodesAt = (g, path) => { for (const id of path) g = g?.nodes?.[id]?.graph; return new Map(Object.entries(g?.nodes || {}).map(([id, n]) => [id, JSON.stringify(n)])); };
function takeFile(p) {
  if (!p || typeof p !== 'object' || p.feature !== 'graph' || !(p.graph?.nodes || isProject(p))) throw new Error('there is no graph in it');
  if (p.quality && p.quality !== S.page.qualityAsked) { applyPreset(p, S.fileName); return; }
  const next = readProject(p), here = compOf(next, S.comp) || mainOf(next), lvl = editor.level.path.slice(), was = nodesAt(S.graph, lvl);
  for (const c of next.comps) { migrate(c.graph, S.page.library); placeAll(c.graph, false, S.page.library); dressHere(c.graph, next.style); }
  pushHistory();
  if (here.id !== S.comp) { pasts.set(S.comp, { list: past.list, at: past.at }); const was = pasts.get(here.id); past.list = was?.list || []; past.at = was?.at ?? -1; }
  S.project = next; S.comp = here.id; S.graph = here.graph;
  editor.set(S.graph, true); pushHistory();
  { const now = nodesAt(S.graph, lvl); agentStep = new Set([...now].filter(([id, t]) => was.get(id) !== t).map(([id]) => id)); agentWrote = performance.now(); modelSpace.flash?.([...agentStep]); modelStrip.draw(); }
  showSize(here.format || (here === mainOf(next) && bare())); sendGraph(); drawLine(); showViewing(); drawNodePanel(); gizmosSoon(); // (handles of the new numbers, also where an id stays)
  S.baseline = presetText(); drawExport();
}
// A file that says nothing about its size, opened after new work in Fit: it was made in pixels of the screen, and stays so.
const bare = () => (S.size === 'x1080' ? 'fit' : '');
const follow = createFollow({
  host: $('filebar'), handle: () => S.handle, take: takeFile,
  // (not while a hand is on the Model: the step of an agent waits until the drag is over, then lights what it changed)
  ready: () => !!S.page && S.mode === 'graph' && !!S.graph && !!editor && !S.fresh && !S.pending && !modelSpace.busy?.() && !$('graph').classList.contains('late'), dirty: () => presetText() !== S.baseline,
});
async function open() {
  try {
    let file;
    if (window.showOpenFilePicker) {
      const [handle] = await showOpenFilePicker(picker);
      file = await handle.getFile();
      // Only a file that is a preset becomes the file Save writes to: else Save would write the work that is open into it.
      const p = presetIn(await file.text());
      S.handle = handle; follow.opened(file);
      applyPreset(p, file.name);
      return;
    } else {
      file = await new Promise((done) => { const i = el('input', { type: 'file', accept: '.json' }); i.onchange = () => done(i.files[0]); i.click(); });
    }
    applyPreset(JSON.parse(await file.text()), file.name);
  } catch (e) {
    if (e.name !== 'AbortError') showNote(`<p><b>Could not open that file.</b> ${escapeHtml(e.message)}</p>`, true);
  }
}
// ?follow=/out/piece/work.live.json: the studio opens a graph that an agent is writing on this computer, and keeps up with it
// (ondisk.js). Save writes your changes back into that file, so the agent reads what you tuned.
async function followAddress(address) {
  try {
    const handle = addressHandle(address), file = await handle.getFile();
    S.handle = handle; follow.opened(file);
    applyPreset(JSON.parse(await file.text()), file.name); S.heldStart = false;
  } catch (e) { S.handle = null; buildHeld(`<p><b>Could not follow that file.</b> ${escapeHtml(e.message)}</p>`); }
}
// A work of someone else (#live=, #room=) in a studio on this computer, which can save to disk: said once per load.
const studioHere = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
let toldOthers = false;
function othersWork() {
  if (!studioHere || toldOthers) return '';
  toldOthers = true;
  return '<p>This is someone else\'s work. On this computer the studio can save to disk; links from others are safest on bbops.live.</p>';
}
// #live=…: a work that somebody shared by link (share.js). It opens as a work without a file; what was on the canvas
// before stays among the versions this browser kept.
async function openShared(code) {
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const p = JSON.parse(await readLink(code));
    if (!p.page && S.page) p.page = new URL(S.url, location.href).href;
    S.handle = null;
    S.told = '<p><b>A shared work is on your canvas.</b> It is yours to change; Save keeps it as a file. What you had before is among the versions this browser kept (⟲).</p>' + othersWork();
    applyPreset(p, ''); S.heldStart = false;
    window.bbCount?.('share/open');
  } catch (e) { S.told = ''; buildHeld(`<p><b>Could not open the shared work.</b> ${escapeHtml(e.message)}</p>`); }
}
// The canvas a fresh studio started with was held for a link or a file that could not be opened: it is built now.
// What went wrong is said when it is built (the answer of a build shows what was told), else at once.
function buildHeld(why) {
  if (!S.heldStart || !S.page || !S.graph) { showNote(why, true); return; }
  S.heldStart = false; S.told = why; S.building = true; say('mount', { floor: UI.floor, graph: S.graph, quality: S.page.qualityAsked || 'auto' });
}
addEventListener('hashchange', () => {
  const code = sharedIn(location.hash); if (code && S.page) openShared(code);
  if (roomIn(location.hash) && S.page) { const r = location.hash.slice(1 + ROOM_MARK.length); history.replaceState(null, '', location.pathname + location.search); liveRoom.join(r); }
});
// The project as it goes to someone else: the stage is left out, the studio that opens it knows its own.
function sharedText() { const p = preset(); if (isStage()) delete p.page; return JSON.stringify(p); }
// A live room (room.js): others watch along, one steers. What the pilot changes comes here as a project text.
liveRoom = createRoom({
  button: $('g-live'),
  io: {
    text: sharedText,
    take(text, first) {
      const p = JSON.parse(text);
      if (!p.page && S.page) p.page = new URL(S.url, location.href).href;
      if (first) S.told = (S.told || '') + othersWork();
      if (first || !editor || !S.graph || S.mode !== 'graph') { S.handle = null; applyPreset(p, ''); } else takeFile(p);
    },
    frame: () => Math.floor(frameNow()), playing: () => !!S.page && !S.paused,
    seek: (f) => seek(f), play: (on) => S.page && say('pause', { on: !on }),
    editor: () => editor, graphEl: () => $('graph'),
    say: (html) => showNote(html, true), copy: () => save(true),
  },
});

// A link to the work as it is now: the whole project is in the link, nothing goes to a server.
$('g-share').onclick = async () => {
  if (!S.page) return;
  const text = sharedText(), p = JSON.parse(text);
  const kb = (n) => `${Math.max(1, Math.round(n / 1024))} kB`;
  try {
    const { link, size, long, tooLong } = await linkOf(text, location.href);
    if (tooLong) { showNote(`<p><b>This work is too large for a link</b> (${kb(size)}), mostly through the pictures in it. Package it as a .live.zip (the box in this row) and send that file.</p>`, true); return; }
    let copied = false;
    try { await navigator.clipboard.writeText(link); copied = true; } catch { /* not allowed here: show it to copy by hand */ }
    const local = localFiles(p);
    showNote(`<p><b>${copied ? 'A link to this work is copied.' : 'A link to this work:'}</b> Whoever opens it gets the work as it is now, in a studio of their own. The work is in the link itself (${kb(size)}): nothing is kept on a server, and later changes here do not reach them.</p>` +
      (copied ? '' : `<p><input type="text" readonly class="sharelink" value="${escapeHtml(link)}"></p>`) +
      (long ? '<p>The link is long: some mail and chat programs cut it. A .live.zip is safer for a work this size.</p>' : '') +
      (local.length ? `<p>${local.length === 1 ? 'One file' : `${local.length} files`} (a film or a sound kept in this browser) ${local.length === 1 ? 'does' : 'do'} not go along. For those, send a .live.zip.</p>` : ''), true);
    note.querySelector('.sharelink')?.addEventListener('focus', (e) => e.target.select());
    window.bbCount?.('share/link');
  } catch (e) { showNote(`<p><b>Could not make a link.</b> ${escapeHtml(e.message)}</p>`, true); }
};
$('b-save').onclick = () => save(false);
$('b-saveas').onclick = () => save(true);
$('g-saveas').onclick = () => save(true);
// The canvas as the built-in example it started from (serve.py writes it into studio/examples/saved.js).
$('g-asexample').onclick = async () => {
  const key = S.exampleId, was = EXAMPLES[key];
  if (!was || !confirm(`Make this the example "${shortOf(key)}"?\n\nThe built-in example becomes what is on the canvas now. Everyone gets it with the next update of the site.`)) return;
  const p = project(), main = mainOf(p);
  const body = { id: key, graph: JSON.parse(JSON.stringify(main.graph)) };
  if (p.comps.length > 1) body.comps = p.comps.filter((c) => c !== main).map((c) => JSON.parse(JSON.stringify(c)));
  if (p.style) body.style = JSON.parse(JSON.stringify(p.style));
  try {
    const r = await fetch('/example', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const said = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(said.error || `the server said ${r.status} (is serve.py from before this button? start it again)`);
    Object.assign(was, { graph: body.graph, ...(body.comps ? { comps: body.comps } : {}), ...(body.style ? { style: body.style } : {}) });
    showNote(`<p><b>"${escapeHtml(shortOf(key))}" is now this.</b> ${said.committed ? 'It is in the code, and goes along with the next update of the site.' : 'It is written into the code (studio/examples/saved.js), but not yet committed: ' + escapeHtml(said.why || '') + '.'}</p>`, true);
  } catch (e) { showNote(`<p><b>Could not make this the example.</b> ${escapeHtml(e.message)}</p>`, true); }
};
$('b-open').onclick = open;

// ---------------------------------------------------------------- projects
// The Projects window (projects.js): the project folders with their pictures, and the versions of each.
const projects = createProjects({
  host: $('projects'),
  io: {
    text: () => presetText(), picture: () => canvasNow(), playing: () => !!S.page && !S.paused,
    dirty: () => !!S.page && presetText() !== S.baseline, name: () => sceneName() === 'Untitled' ? 'project' : sceneName(),
    handle: () => S.handle,
    open: (p, name, handle) => { S.handle = handle; if (handle) handle.getFile().then((f) => follow.opened(f)).catch(() => {}); applyPreset(p, name); },
    adopt: (handle, name) => { const was = sceneName(); S.handle = handle; S.fileName = name; setScene(''); floats?.renamed(was, sceneName()); },
    save: () => save(false),
    kept: () => keep.versions(), restore: (id) => restoreKept(id),
    said: (html) => showNote(html, true),
    destination: () => S.page?.qualityAsked || 'auto', destine: (q) => { if (S.page && q !== S.page.qualityAsked) restart(q); },
  },
});
$('g-projects').onclick = () => (projects.shown ? projects.hide() : projects.show());

// ---------------------------------------------------------- kept versions
// The bar that says when this browser could not keep the canvas (keep.js), and the versions it kept, to go back to one.
// A version opens as the studio opens: the page is loaded again on it, and what was open stays one of the versions.
// The files of the project (assets.js): Package, and Missing files to link again.
const assets = createAssets({
  bar: $('assetbar'), get: () => preset(), base: () => new URL(S.url || STAGE, location.href).href,
  put: (p) => { takeFile(p); },
  open: (p, name) => { S.handle = null; applyPreset({ ...p, page: p.page || new URL(STAGE, location.href).href }, name); },
  embed, whole: () => !!UI.webWhole, name: () => (S.scene || (S.fileName || '').replace(/(\.live)?\.json$/i, '') || 'project').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'project',
  saveAs: async (blob, suggestedName) => {
    if (window.showSaveFilePicker) { const h = await showSaveFilePicker({ id: 'bbops-live-package', suggestedName, types: [{ description: 'bbops live package', accept: { 'application/zip': ['.zip'] } }] }); const w = await h.createWritable(); await w.write(blob); await w.close(); return; }
    const a = el('a', { href: URL.createObjectURL(blob), download: suggestedName }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
});
$('b-web').onclick = () => assets.exportWeb();
// (with all nodes, or only those of the work: kept with the rest of the layout of the studio)
$('c-webwhole').checked = !!UI.webWhole;
$('c-webwhole').onchange = (e) => { UI.webWhole = e.target.checked; keepUI(); };
$('g-perpixel').onclick = () => {
  if (!editor) return;
  const ids = editor.fieldsPerPixel(), name = (id) => { const n = id.split('/').reduce((g, k, i, a) => (i < a.length - 1 ? g?.nodes?.[k]?.graph : g?.nodes?.[k]), S.graph); return n?.name || editor.def?.(id)?.title || id; };
  // (a change builds the graph again, and the note of that build would take the place of this one: it waits for it, as S.told)
  if (ids.length) S.told = `<p><b>${ids.length} ${ids.length === 1 ? 'node reads' : 'nodes read'} a field per pixel now:</b> ${ids.map((id) => escapeHtml(name(id))).join(', ')}. Ctrl Z undoes it.</p>`;
  showNote(ids.length ? S.told : '<p><b>Nothing to change.</b> No node reads a field at the middle of the canvas where it could read it at every pixel.</p>', true);
};
$('g-assets').onclick = () => { if (!$('assetbar').hidden) $('assetbar').hidden = true; else assets.check(); };
$('g-kept').onclick = () => {
  if (!$('keepbar').hidden && S.keptOpen) { S.keptOpen = false; drawKept(false); return; }
  drawKept(true, S.keptMore ? 'An earlier version of this work has more comps:' : '');
  markKept(false, true);
};
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(e.shiftKey); }
  // The destination with one key: Alt+1 Web, Alt+2 Screen, Alt+3 Render, Alt+0 Auto.
  const dest = e.altKey && !e.ctrlKey && !e.metaKey && S.page && { Digit0: 'auto', Digit1: 'low', Digit2: 'high', Digit3: 'ultra' }[e.code];
  if (dest && (dest === 'auto' || S.page.qualities.includes(dest))) { e.preventDefault(); if (dest !== S.page.qualityAsked) restart(dest); }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'o' && S.page) { e.preventDefault(); if (projects.shown) projects.hide(); else projects.show(); }
});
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
addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; shield(true); const on = S.mode === 'graph' && keys.rowAt(e.clientX, e.clientY), text = on ? 'Drop a film here: a new clip at the nearest cut' : modelOpen() ? 'Drop a picture here: its outline swells into a part of the Model, its colours into parts of their own' : 'Drop the preset file here'; drop.classList.toggle('onrow', on); if (drop.firstElementChild.textContent !== text) drop.firstElementChild.textContent = text; } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) shield(false); });
addEventListener('drop', async (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  shield(false);
  const item = [...e.dataTransfer.items].find((i) => i.kind === 'file');
  const media = item?.getAsFile();
  // (a file is kept in the browser first: a node is added only where the drop was, not in a work or comp opened meanwhile)
  const here = `${S.doc}\n${S.comp}\n${editor?.level?.prefix ?? ''}`, addKept = async (type) => {
    const src = await keepFile(media);
    if (here !== `${S.doc}\n${S.comp}\n${editor?.level?.prefix ?? ''}`) { showNote(`<p><b>${escapeHtml(media.name)}</b> is kept in this browser, but another work was opened meanwhile: drop it again.</p>`, true); return; }
    editor.add(type, { src }, { x: e.clientX, y: e.clientY });
  };
  // A 3D model becomes a Mesh In where it was dropped; it stays in this browser, as a film does.
  if (media && /\.(glb|gltf)$/i.test(media.name) && S.mode === 'graph' && editor) {
    if (/\.gltf$/i.test(media.name)) { showNote(`<p><b>${escapeHtml(media.name)}</b>: a .gltf usually needs the files beside it. Export a .glb (one file), or give the address of the .gltf in a Mesh In.</p>`, true); return; }
    await addKept('meshin');
    return;
  }
  // A splat capture becomes a Splat In.
  if (media && /\.(ply|splat|spz)$/i.test(media.name) && S.mode === 'graph' && editor) { await addKept('splatin'); return; }
  // A simulation from elsewhere becomes a Cache In.
  if (media && /\.bbcache(\.gz)?$/i.test(media.name) && S.mode === 'graph' && editor) { await addKept('cachein'); return; }
  // A picture on the workspace of a Model becomes parts of it: its outline a body, its colours parts (pictureoutline.js).
  if (media && /^image\//.test(media.type) && modelOpen()) { modelSpace.picture(media, { clientX: e.clientX, clientY: e.clientY }); return; }
  // A film or a picture over the row of scenes becomes a clip there.
  if (media && /^(video|image)\//.test(media.type) && S.mode === 'graph' && keys.rowAt(e.clientX, e.clientY)) { keys.dropOnRow(media, e.clientX); return; }
  // The handle lets Save write back to the very file that was dropped.
  openFile(media, item?.getAsFileSystemHandle ? item.getAsFileSystemHandle() : null);
});

// "Open…" in the menu: the same as a drop, from a file picker.
async function openFile(file, handle) {
  try {
    if (!file) return;
    if (/\.html?$/i.test(file.name)) throw new Error('that is a page, not a preset. A page has to be served: type its address (for example localhost:8000/…) in the bar above.');
    if (/\.zip$/i.test(file.name)) { await assets.openPackage(file); return; } // a package: the project with its files
    const p = presetIn(await file.text()); // (before the handle is taken: a file that is no preset is not written to)
    const h = await handle?.catch(() => null);
    S.handle = h?.kind === 'file' ? h : null; if (S.handle) follow.opened(file);
    applyPreset(p, file.name);
  } catch (err) {
    const text = `<p><b>Could not open ${escapeHtml(file?.name || 'that')}.</b> ${escapeHtml(err.message)}</p>`;
    if (S.page) showNote(text, true); else showNote('<h1>Start</h1>' + text + choices());
  }
}
$('g-open').addEventListener('click', async () => {
  if (window.showOpenFilePicker) {
    try {
      const [h] = await showOpenFilePicker({ types: [{ description: 'Preset or package', accept: { 'application/json': ['.json'], 'application/zip': ['.zip'] } }] });
      openFile(await h.getFile(), Promise.resolve(h));
    } catch { /* cancelled */ }
  } else $('g-open-file').click();
});
$('g-open-file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f, null); });

// ----------------------------------------------------------------- renders
// Every Output of the graph is a render: its node holds the format, the frames
// and the kind of file. The panel at the left renders them and keeps what was made.
const outputIds = () => (S.mode === 'graph' && S.graph && S.page?.library ? Object.keys(S.graph.nodes).filter((k) => S.page.library[S.graph.nodes[k].type]?.sink) : []);
const shownOutput = () => (S.graph && S.page?.library ? sinkOf(S.graph, S.page.library) : undefined);
// The format in the top bar: what an Output with format "canvas" gets.
const fits = () => S.size === 'fit' || S.size === 'x1080';
const canvasSize = () => { if (!fits()) return S.size.split('x').map(Number); const v = canvasOf(S.size, stage.clientWidth, stage.clientHeight); return [Math.round(v.w), Math.round(v.h)]; };
const settingsFor = (id) => settingsOf(S.graph.nodes[id], S.page.library[S.graph.nodes[id].type], canvasSize());
// The canvas the graph is made on, for the page: in full screen it shows that canvas larger, not another one.
const madeFor = () => ownFormat()?.join('x') || S.size;
// That canvas in the frame as it is now: its size in its own pixels, and how many pixels of the frame one of those takes.
const canvasView = () => canvasOf(madeFor(), box.offsetWidth, box.offsetHeight);
const viewNow = () => { const v = canvasView(); return [v.w, v.h]; };
const ownFormat = () => { const id = S.mode === 'graph' ? shownOutput() : null, s = id && settingsFor(id); return s?.own ? [s.w, s.h] : null; };
const frameAt = () => Math.max(0, Math.floor(frameNow()));
const projectName = () => (S.fileName || 'canvas').replace(/(\.live)?\.json$/i, '');
function outputLabel(id) {
  const ids = outputIds(), name = String(S.graph.nodes[id]?.params?.name || '').trim();
  return name || (ids.length > 1 ? 'Output ' + (ids.indexOf(id) + 1) : 'Output');
}
// The recipes and examples to begin from. The library opens an example as a project, so it lists them all; Tab places
// one as a chain in the graph, so there an example with comps (a project of its own, like Chips) is left out.
let begins = null, placeable = null;
function startsAll() { return S.page?.library ? (begins ||= starts(S.page.library, SHOWN).map((e) => (e.kind === 'example' ? { ...e, short: shortOf(e.id.slice(8)) } : e))) : []; }
function startsHere() { return S.page?.library ? (placeable ||= startsAll().filter((e) => !e.comps)) : []; }
// The library panel, and its small pictures: made once per entry, off screen, and never while a render runs.
const thumbs = createThumbs({ library: () => S.page?.library, backend: () => (!S.page || S.page.backend === 'none' ? 'auto' : S.page.backend), busy: () => renders.running, ready: () => shelves.pictures() });
// The contact sheet (evolve.js): twelve variants of a node, rendered small, off screen.
const genesFor = (id, node, d) => genesIn(d, node, editor.graph, id, S.page.library).length > 0;
// The sliders a variant moves are found again on the node it is written to (some are in a node inside a Subnet).
const genesOn = (g, id, node) => genesIn(defOf(node, S.page.library), node, g, id, S.page.library);
const reachesOutput = (id) => { // does the node (or the subnet it is in) lead to an Output?
  const g = S.graph, lib = S.page.library, seen = new Set(), todo = [editor.level.path[0] || id];
  while (todo.length) { const x = todo.pop(); if (seen.has(x)) continue; seen.add(x); if (lib[g.nodes[x]?.type]?.sink) return true; for (const w of g.wires) if (w.from[0] === x) todo.push(w.to[0]); }
  return false;
};
const evolve = createEvolve({ host: $('evolve'), thumbs, io: {
  subject: (id) => { const node = S.mode === 'graph' && editor?.graph.nodes[id], d = node && editor.def(id); return d ? { node, def: d, graph: editor.graph, title: d.title } : null; },
  job(id, values) {
    const lib = S.page.library, g = structuredClone(S.graph), at = levelAt(g, editor.level.path, lib), node = at?.g.nodes[id];
    if (!node) return null;
    const list = genesOn(at.g, id, node);
    for (const [k, v] of Object.entries(values)) {
      const gene = list.find((q) => q.k === k), inside = gene?.host && hostOf(gene, node);
      if (inside) { (inside.params ||= {})[gene.param] = structuredClone(v); continue; }
      const t = target(at.prefix, at.g, id, k, lib); if (t) (t.node.params ||= {})[t.param] = structuredClone(v);
    }
    if (!reachesOutput(id)) { // it leads nowhere: the node alone, on a test picture
      const alone = graphAround(node.type, lib[node.type], lib, { ...(node.params || {}) });
      return alone ? { graph: alone } : null;
    }
    const comps = JSON.stringify(g).includes('"type":"comp"') ? structuredClone(project().comps.filter((c) => c.id !== S.comp)) : undefined;
    return { graph: g, comps, look: structuredClone(S.project?.style || undefined), seed: S.project?.seed };
  },
  size() { const [w, h] = canvasSize(); return [260, Math.max(90, Math.min(260, Math.round(260 * h / w)))]; },
  frames: () => Math.min(90, Math.max(24, frameAt())),
  key: () => String(JSON.stringify(S.graph).length) + ':' + S.comp,
  seed: () => S.project?.seed || 0,
  library: () => S.page.library,
  use(id, change) {
    const node = editor.graph.nodes[id], list = genesOn(editor.graph, id, node);
    for (const [k, v] of Object.entries(change)) {
      const gene = list.find((q) => q.k === k), inside = gene?.host && hostOf(gene, node);
      if (inside) { writeParam({ node: inside, param: gene.param }, v); continue; }
      const t = aim(id, k) || { node, param: k }; writeParam(t, v);
    }
    pushHistory(); sendGraph(); drawExport(); editor.draw(); drawNodePanel();
  },
  canKeep: (id) => { const node = editor.graph.nodes[id], d = node && editor.def(id); return !!d && !editor.level.locked && canState(d).length > 0; },
  keep(id, change, name) {
    const node = editor.graph.nodes[id], d = editor.def(id), at = { g: editor.graph, library: S.page.library, locked: editor.level.locked };
    if (node.states?.length >= MOST_STATES) return false;
    if (!node.states && saveState(at, id, { name: 'Start' }) == null) return false;
    const can = canState(d), now = {};
    for (const [k, v] of Object.entries(change)) if (can.includes(k)) { const t = aim(id, k) || { node, param: k }; writeParam(t, v); now[k] = v; }
    if (!Object.keys(now).length) return false;
    const i = saveState(at, id, { name, now });
    if (i == null) return false;
    pushHistory(); sendGraph(); drawExport(); editor.draw(); drawNodePanel();
    return true;
  },
} });
const ask = createAsk({ editor: () => editor, library: () => S.page?.library || {}, thumbs, examples: () => SHOWN, undo: () => travel(-1), redraw: () => shelves.fill(), ground: () => S.graph?.ground || null });
const shelves = createLibrary({
  host: $('library'), thumbs, ask, starts: startsAll, editor: () => editor, back: () => $('graph').focus({ preventScroll: true }),
  onOpen(on) { context.pick(on ? 'browse' : null); }, said: () => context.now.next,
  openDemo: (id) => openStart(EXAMPLES[id.replace(/^example\//, '')], id.replace(/^example\//, '')),
  // (a texture dragged onto a part in the workspace of a Model lies on that part: modelspace.js)
  ontoPart: (e, at) => modelOpen() && !!modelSpace.mapOnto?.(e, at),
});
$('g-library').onclick = () => shelves.toggle();
// An agent looks through this canvas (serve.py /see, tools/agent.mjs studio --shot): only in a studio that follows a file by
// its address. Once a second it asks whether somebody wants to see it; then it hands in the picture as it stands here now
// (at most 1280 wide) and what is selected, shown and playing. Nothing is sent when nobody asks.
function canvasNow() {
  try {
    const win = frame.contentWindow, l = win.bbopsLive;
    let c = null;
    l.picture((canvas) => {
      c = new OffscreenCanvas(canvas.width, canvas.height);
      const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = win.getComputedStyle(win.document.documentElement).backgroundColor; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(canvas, 0, 0);
      l.drawText(x, canvas.width / (S.lastStats?.view?.[0] || win.innerWidth));
    });
    return c;
  } catch { return null; }
}
let seeing = false, agentSaw = 0, agentWrote = 0;
setInterval(async () => {
  const path = S.handle?.address && decodeURIComponent(S.handle.address);
  if (!path || seeing || !S.page || document.hidden && !S.lastStats) return;
  seeing = true;
  try {
    const { want } = await (await fetch('/see?path=' + encodeURIComponent(path), { cache: 'no-store' })).json();
    if (want) agentSaw = performance.now();
    if (!want) return;
    const c = canvasNow(), m = S.lastStats || {}, sel = S.mode === 'graph' && editor?.selected, node = sel && S.graph?.nodes?.[sel];
    let png = null, size = null;
    if (c) {
      const k = Math.min(1, 1280 / c.width), small = new OffscreenCanvas(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k)));
      small.getContext('2d').drawImage(c, 0, 0, small.width, small.height);
      const bytes = new Uint8Array(await (await small.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let text = ''; for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      png = btoa(text); size = [small.width, small.height];
    }
    const state = {
      file: S.fileName, comp: S.comp || null, frame: frameAt(), paused: !!S.paused, still: !!m.still, fps: m.fps ? Math.round(m.fps) : 0,
      backend: m.backend || S.page.backend, quality: m.quality || S.page.quality, canvas: c ? [c.width, c.height] : null, picture: size,
      selected: sel ? { id: sel, type: node?.type, title: node?.title || undefined, params: node?.params } : null,
      wire: wireNow ? (Array.isArray(wireNow) ? wireNow.join('.') : wireNow) : null,
      problems: (S.problems || []).map((p) => (p.node ? p.node + ': ' : '') + (p.message || p)).slice(0, 12),
      unsaved: presetText() !== S.baseline, hidden: document.hidden,
      model: (() => { const m2 = modelSpace.pointing(); return m2 && { ...m2, view: viewCam.active ? viewCam.pose : null }; })(),
    };
    await fetch('/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path, id: want, state, png }) });
  } catch { /* a server that is not serve.py of this checkout: nothing to see through */ } finally { seeing = false; }
}, 1000);
const renders = createRenders({
  host: $('renders'), play: $('playback'),
  outputs: () => outputIds().map((id) => ({ id, label: outputLabel(id), settings: settingsFor(id), frame: frameAt(), shown: id === shownOutput() })),
  // Everything one render needs: a copy of the graph as it is now, so working on does not change it.
  job(id) {
    if (!S.page || !S.graph?.nodes[id]) return null;
    const s = settingsFor(id), frame = frameAt();
    const name = s.name || projectName() + (outputIds().length > 1 ? '_' + outputLabel(id).replace(/\s+/g, '') : '');
    const comps = JSON.stringify(S.graph).includes('"type":"comp"') ? structuredClone(project().comps.filter((c) => c.id !== S.comp)) : undefined; // (what its Comp nodes show)
    const graph = structuredClone(S.graph);
    // (a film for social media: one job, or four of the same graph, each of its own format: jobsOf in render.js)
    return jobsOf(s, name + (isStill(s.file) ? '_f' + String(frame).padStart(4, '0') : '')).map((j) => ({ ...j, graph, comps, look: structuredClone(S.project?.style || undefined), seed: S.project?.seed, output: id, frame,
      backend: S.page.backend === 'none' ? 'auto' : S.page.backend, target: S.page.quality }));
  },
  // The picture on the canvas right now, with its text. Only the studio's own canvas can be read (a page of another address cannot).
  snapshot() {
    const c = canvasNow();
    return c ? { canvas: c, name: `${projectName()}_snapshot_f${String(frameAt()).padStart(4, '0')}` } : null;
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
  if (S.page && S.madeFor !== madeFor()) say('format', { format: S.madeFor = madeFor() });
  // The Output that is shown may have a format of its own: the canvas then is that format.
  const own = ownFormat();
  if (S.size === 'fit') S.wasFit = true;
  $('sizes').querySelector('[data-size="fit"]').hidden = !S.wasFit;
  $('size-own').hidden = !own;
  if (own) $('size-own').textContent = `Output: ${own[0]} × ${own[1]}`;
  const mine = own ? 'own' : UI.sizeOwn ? 'custom' : S.size;
  for (const o of $('sizes').querySelectorAll('[data-size]')) o.classList.toggle('on', o.dataset.size === mine);
  if ((fits() && !own) || document.fullscreenElement === stage) {
    Object.assign(box.style, { width: sw + 'px', height: sh + 'px', transform: 'none' });
    screen.k = canvasView().k; // (the limits in a block and "narrow" are pixels of the page)
    gizmos.draw();
    return;
  }
  const [w, h] = own || S.size.split('x').map(Number);
  const k = Math.min(1, (sw - 24) / w, (sh - 24) / h);
  Object.assign(box.style, { width: w + 'px', height: h + 'px',
    transform: `translate(${Math.round((sw - w * k) / 2)}px, ${Math.round((sh - h * k) / 2)}px) scale(${k})` });
  screen.k = canvasView().k;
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
    if (S.mode === 'graph' && S.graph && S.page) { S.project = setFormat(project(), S.comp, size); past.list = past.list.map((h) => { const l = h.split('\n'); l[2] = size === 'fit' ? 'fit' : ''; return l.join('\n'); }); drawExport(); }
  };
  // The format a comp was made in, when it has one: shown as if it was picked, without writing it again.
  showSize = (size) => {
    if (!size || (size !== 'fit' && size !== 'x1080' && !fixed(size)) || size === S.size) return;
    const own = !$('sizes').querySelector(`[data-size="${size}"]`);
    if (own) UI.custom = size.split('x').map(Number);
    S.size = UI.size = size; UI.sizeOwn = own; keepUI();
    show(); layout(); showViewing(); renders.draw();
  };
  steady = (size) => { showSize(size); if (S.graph) S.project = setFormat(project(), S.comp, size === 'fit' ? undefined : size); };
  const typed = () => {
    const n = (f, old) => (f.value.trim() && Number.isFinite(+f.value) ? Math.min(7680, Math.max(16, Math.round(+f.value))) : old);
    UI.custom = [n(W, UI.custom[0]), n(H, UI.custom[1])];
    pick(UI.custom.join('x'), true);
  };
  if (!Array.isArray(UI.custom) || UI.custom.length !== 2 || !UI.custom.every((v) => v >= 16 && v <= 7680)) UI.custom = [1200, 800];
  if (fixed(UI.size) || UI.size === 'x1080') S.size = UI.size; else UI.sizeOwn = false;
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
// The graph's bar and the bar at the top right keep clear of each other, however little room there is. Step by step, until
// they fit: without "early preview", the graph's bar on two lines, without the name, the graph's bar under the other one.
const fitBars = () => {
  const top = $('topbar'), bar = document.querySelector('.gbar'), pane = bar.offsetParent?.getBoundingClientRect(), root = document.documentElement;
  const kids = [...bar.children].filter((x) => x.offsetWidth), line = kids.reduce((n, x) => n + x.offsetWidth + 8, 0), stack = Math.max(0, ...kids.map((x) => x.offsetWidth)) + 8;
  const beside = pane && pane.top < 60; // (split, with the picture above: they never meet)
  root.style.setProperty('--room', $('work').offsetWidth - 20 + 'px');
  for (let step = 0; step < 5; step++) {
    root.dataset.bars = step;
    const room = !beside ? pane?.width ?? $('work').offsetWidth : top.getBoundingClientRect().left - pane.left - 10;
    root.style.setProperty('--gbar', Math.max(stack, step === 4 ? pane.width - 28 - $('gorg').offsetWidth : room - 8) + 'px');
    if (room >= (!beside ? 0 : step < 2 ? line : stack)) break;
  }
  // (in a graph too narrow for both, the buttons at its top right go under the bar of the graph)
  const gorg = $('gorg');
  root.style.removeProperty('--gorg-top'); root.style.removeProperty('--gorg-low');
  { const b = bar.getBoundingClientRect(), o = gorg.getBoundingClientRect(), at = gorg.offsetParent?.getBoundingClientRect();
    if (at && o.width && b.width && b.left < o.right && o.left < b.right && b.top < o.bottom && o.top < b.bottom) { root.style.setProperty('--gorg-top', b.bottom - at.top + 8 + 'px'); root.style.setProperty('--gorg-low', gorg.offsetTop + gorg.offsetHeight + 8 + 'px'); } }
  // (the path: just under the top edge of the graph, unless the bar of the graph or those buttons lie over it)
  { const g = $('graphpane').getBoundingClientRect(), b = bar.getBoundingClientRect(), o = root.style.getPropertyValue('--gorg-top') ? gorg.getBoundingClientRect() : null, low = Math.max(bar.offsetHeight ? b.bottom : 0, o ? o.bottom : 0); root.style.setProperty('--path', (low > g.top ? Math.max(10, low - g.top + 8) : 10) + 'px'); } root.style.setProperty('--under', top.offsetHeight + 18 + 'px'); root.style.setProperty('--low', top.offsetHeight + 28 + bar.offsetHeight + 'px');
};
{ const see = new ResizeObserver(fitBars); for (const x of [$('topbar'), $('work'), $('graphpane'), ...document.querySelectorAll('.gbar > *')]) see.observe(x); }

// The edge of the context panel: drag it to see more of a table; a double click puts it back.
{
  const edge = $('contextedge'), panel = $('context'), wide = (w) => { panel.style.width = w ? w + 'px' : ''; };
  wide(UI.contextWidth);
  edge.onpointerdown = (e) => { edge.setPointerCapture(e.pointerId); const from = e.clientX - panel.offsetWidth; edge.onpointermove = (q) => wide(UI.contextWidth = Math.round(Math.min(innerWidth * 0.6, Math.max(240, q.clientX - from)))); e.preventDefault(); };
  edge.onpointerup = edge.onpointercancel = () => { edge.onpointermove = null; keepUI(); };
  edge.ondblclick = () => { UI.contextWidth = 0; wide(0); keepUI(); };
}
// The panels that can float, or go to a second screen (float.js). The fields of the project and style panels are
// wired to this window, so those stay here.
floats = createFloats({
  panels: [
    { id: 'context', title: 'Library', el: $('context'), window: true, docked: () => { $('context').style.width = UI.contextWidth ? UI.contextWidth + 'px' : ''; } },
    { id: 'renders', title: 'Renders', el: $('renders'), window: true },
    { id: 'project', title: 'Project', el: $('panel') },
    { id: 'style', title: 'Style', el: $('stylepanel') },
    { id: 'params', title: 'Parameters', el: $('nodefloat'), window: true, only: 'window', stays: true, empty: 'Select a node in the studio to see its parameters here.' },
  ],
  project: () => sceneName(), store: () => (UI.floats ||= {}), keep: keepUI,
  changed: () => drawNodePanel(), // its button, and its place
});
floats.sync();
window.studio = { S, UI, setDoc: (d) => setDoc(d), markKept: (on) => markKept(on), drawNodePanel: () => drawNodePanel(), takeFile: (p) => takeFile(p), shelves, modelFile, viewCam, modelSpace, preset, load, say, seek, context, stops, sendGraph, applyPreset, renders, thumbs, keys, gizmos, compare, wall, sounds, motion, drives, keep, assets, projects, rememberWork, room: liveRoom, get editor() { return editor; }, get floats() { return floats; } };

// ------------------------------------------------------------------- start
$('address').onsubmit = (e) => { e.preventDefault(); load($('url').value); };
$('reload').onclick = () => S.url && load(S.url, true);
$('home').onclick = startScreen;
// An empty canvas, unless the address asks for a page (?page=…).
{
  const page = new URLSearchParams(location.search).get('page');
  S.opening = movedTo(new URLSearchParams(location.search).get('open')); // (an example or recipe taken out of the list opens what took its place: MOVED) // a recipe, an example or a node to begin with (openingOf)
  S.following = new URLSearchParams(location.search).get('follow'); // a graph on this server that somebody else writes (followAddress)
  S.sharing = sharedIn(location.hash); // a work in the link itself (openShared)
  S.rooming = roomIn(location.hash) ? location.hash.slice(1 + ROOM_MARK.length) : null; // a live room to join (room.js)
  if (page && !ownPage(page) && !recent().includes(page)) { startScreen(); $('url').value = page; } // filled in; you decide
  else load(page || STAGE);
}
