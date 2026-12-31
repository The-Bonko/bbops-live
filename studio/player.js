// bbops live Player: a saved work (*.live.json) on a screen of its own, for hours, without the studio.
//
//   studio/player.html                    the last work it played, or a screen that asks for a file
//   studio/player.html?src=work.live.json a file at an address (relative to this page); a .live.zip too, or a package
//                                         unpacked there (its assets/… beside it)
//   studio/player.html?studio             the work the studio hands over ("Open in Player")
//   studio/player.html?demo=hair          a demo of the studio
//   studio/player.html?phone              on a computer: what a phone gets
//
// On a phone it opens on the demos (studio/phonedemos.js), and a button records a short clip to share (clip.js).
//
// Extra in the address: quiet (no hints), cursor=show|hide (else it hides after 3 s without moving),
// backend=webgpu|webgl2, watchdog=0 (no restart when the frames stop).
//
// It never gives up: when the GPU takes the device away it starts again, with a pause that grows to 30 s, as
// often as it takes. When the frames stop it starts again too. When something cannot be shown, the screen says
// what and why, instead of staying black. window.bbopsPlayer is there for tools/soak.mjs.

import { openDB } from '../runtime/src/core/idb.js';
import { typing } from './menu.js';
import { mount } from '../runtime/src/index.js';
import { readPackage, rebase, assetsIn } from '../runtime/src/core/package.js';
import { isLocal, localName, hasFile } from '../runtime/src/core/files.js';
import { pane } from '../runtime/src/core/pane.js';
import { MODELS, installModel, modelState, inMB } from '../runtime/src/core/models.js';
import { isPhone } from './phone.js';
import { CAMERA_DEMOS, TOUCH_DEMOS, WIDE, NAMES, UPRIGHT } from './phonedemos.js';
import { clipType, createClip, MOST_SECONDS } from './clip.js';
import { controls } from './controls.js';
import { published } from '../runtime/src/graph/published.js';
import { describe } from '../runtime/src/graph/nodes.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const PHONE = q.has('phone') || isPhone();
if (PHONE) document.body.classList.add('phone');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const P = {
  work: null, // the file as it plays: a Blob of a project (JSON) or of a package (.live.zip), so a restart never needs the network
  name: '', from: '', api: null, building: false,
  startedAt: Date.now(), playingSince: 0, mounts: 0, losses: 0, stalls: 0, tries: 0, timer: 0,
  wantFull: true, screen: null, errors: [], log: [],
  demo: '', format: undefined, into: undefined,
  panel: null, values: null, // the panel of what the work publishes (controls.js), and the values a change that builds asked for
};
const note = (what) => {
  P.log.push({ at: new Date().toISOString(), what });
  if (P.log.length > 300) P.log.shift();
  console.info('bbops player: ' + what);
};

// ------------------------------------------------------------------ the screen that talks
// One card in the middle: the start (no work yet), an error, or a restart that is waiting. Never a black screen.
function card(kind, title, body = '', detail = '') {
  const c = $('card');
  c.className = 'card ' + kind;
  c.innerHTML = `<h1>${esc(title)}</h1>${body ? `<p>${body}</p>` : ''}${detail ? `<pre>${esc(detail)}</pre>` : ''}` +
    (kind === 'wait' ? '' : '<div class="actions"><button type="button" id="c-open">Open a file…</button>' +
      (PHONE ? '<button type="button" id="c-demos">Demos</button></div>' : ('getScreenDetails' in window ? '<button type="button" id="c-screen">Choose the screen…</button>' : '') + '</div>' +
      '<p class="small">or drop a <code>.live.json</code> or <code>.live.zip</code> file on this screen</p>'));
  $('c-open')?.addEventListener('click', () => $('file').click());
  $('c-screen')?.addEventListener('click', chooseScreen);
  $('c-demos')?.addEventListener('click', gallery);
  $('cover').hidden = false;
  document.body.classList.remove('playing');
}
function uncover() { $('cover').hidden = true; $('demos').hidden = true; document.body.classList.add('playing'); }

// ------------------------------------------------------------------ playing
async function play() {
  clearTimeout(P.timer);
  if (P.building) { P.again = true; return; } // (asked again while one is built: once it is there, see below)
  if (!P.work) return;
  P.building = true; P.again = false;
  const work = P.work;
  // Another work (or none, the gallery) was asked for while this one was built: this one goes, that one starts.
  const overtaken = () => { if (P.work === work) return false; const later = P.again; P.again = false; if (later) play(); return true; };
  const url = URL.createObjectURL(P.work); // (the runtime knows a package by its type, application/zip)
  let api;
  try {
    const opts = { src: url, onLost, varsKey: location.pathname + '#' + (P.name || '') }; // (the kept values of this work, not of every work the Player opened: graph/vars.js)
    if (P.format) opts.format = P.format;
    if (P.into) opts.into = P.into;
    if (P.poster) { opts.poster = P.poster; $('cover').hidden = true; } // (a demo: its still stands there until its kernels are built, not a card)
    $('box').hidden = !P.into;
    if (q.get('backend')) opts.backend = q.get('backend');
    if (q.get('looks') === 'serial') opts.trackerOverlap = false; // (tools/phone/camera.html: a tracker reads a picture only after the model looked at the one before)
    if (P.values) opts.values = P.values;
    api = await mount(opts);
  } catch (e) {
    P.building = false; URL.revokeObjectURL(url);
    if (overtaken()) return;
    const nodes = (e.nodes || []).length ? `\n\nNodes: ${e.nodes.join(', ')}` : '';
    note('could not build: ' + e.message);
    card('error', 'This work cannot be built', `${esc(P.name || 'The file')} has a graph that does not work in this version. Open it in the studio to see which node is wrong.`, e.message.replace(/^bbops live: /, '') + nodes);
    return;
  }
  P.building = false; URL.revokeObjectURL(url);
  if (P.work !== work) { api?.destroy?.(); overtaken(); return; }
  if (P.again) { P.again = false; api?.destroy?.(); play(); return; } // (the same work asked again meanwhile, as the panel does with new values)
  P.api = api; P.mounts++;
  if (api.backend === 'none') {
    note('no backend: ' + api.st.tried.join(' | '));
    again('There is no graphics card to draw with', 'WebGPU and WebGL2 both failed. This often passes after a driver reset; it tries again by itself.', api.st.tried.join('\n'));
    return;
  }
  note(`playing ${P.name || 'the work'} on ${api.backend}${api.st.adapter ? ' (' + api.st.adapter + ')' : ''}`);
  P.tries = 0; P.playingSince = Date.now(); seen = { at: Date.now(), mark: '' };
  uncover();
  showPanel(api);
  setTimeout(() => { if (P.api !== api) return; const p = api.problems(); if (p.length) toast(p[0].message); }, 4000);
  if (api.st.wrong.length) toast(`${api.st.wrong.length} node${api.st.wrong.length > 1 ? 's' : ''} could not be built here and ${api.st.wrong.length > 1 ? 'are' : 'is'} left out: ${api.st.wrong.map((w) => w.node).join(', ')}`);
  awake();
}
// What the work publishes, as a panel over the picture (?panel=0 leaves it off, ?panel=right puts it on the right, H hides it).
// A change that builds plays the work again with the values of the panel in it; the panel stays.
function showPanel(api) {
  if (P.panel || q.get('panel') === '0' || !api.graph) return;
  const panel = published(api.graph, describe());
  if (!panel) return;
  P.panel = controls({ panel, side: q.get('panel') === 'right' ? 'right' : 'left', title: P.name.replace(/\.live\.(json|zip)$/i, ''),
    // (a slider moved while the work is built again has no page to go to: it is built once more with what the panel says)
    set: (params) => { if (P.api) P.api.set(params); else if (P.building) P.again = true; },
    changed: (values) => { P.values = values; }, // (so a restart after a lost GPU has what the panel shows)
    build: async (values) => { P.values = values; note('built again for the panel'); P.api?.destroy(); P.api = null; await play(); } });
  if (P.panel) note(`panel with ${panel.controls.length} controls`);
}
function dropPanel() { P.panel?.destroy(); P.panel = null; P.values = null; }
// The GPU took the device away: the runtime has removed the picture. Start again, as often as it takes.
function onLost(backend) {
  P.losses++; P.api = null;
  note(`${backend} device lost (${P.losses} so far)`);
  again('The graphics card was reset', 'The picture starts again by itself.');
}
// Try again after a pause that doubles each time, up to 30 s.
function again(title, body, detail = '') {
  const wait = Math.min(30000, 1000 * 2 ** P.tries++), until = Date.now() + wait;
  clearTimeout(P.timer);
  const tickDown = () => {
    const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    card('wait', title, `${body} Trying again in ${left} s (try ${P.tries}).`, detail);
    if (left > 0) P.timer = setTimeout(tickDown, 1000); else P.timer = setTimeout(play, 0);
  };
  tickDown();
}

// The frames stopped (the GPU hangs without saying it lost the device, or a loop stalls): start again.
let seen = { at: Date.now(), mark: '' };
if (q.get('watchdog') !== '0') setInterval(() => {
  const api = P.api, st = api?.st;
  if (!api || api.backend === 'none' || P.building || document.hidden || st.still || st.paused || !st.settled) { seen = { at: Date.now(), mark: '' }; return; }
  const mark = `${st.frame}:${st.drawn}`;
  if (mark !== seen.mark) { seen = { at: Date.now(), mark }; return; }
  if (Date.now() - seen.at < 20000) return;
  P.stalls++; note(`no new frame for 20 s at step ${st.frame}: starting again (${P.stalls} so far)`);
  seen = { at: Date.now(), mark: '' };
  api.destroy(); P.api = null; play();
}, 2000);

// ------------------------------------------------------------------ where the work comes from
// A project (.live.json) or a package (.live.zip). base: the address it came from, so a package unpacked in a
// folder finds its assets/… beside it.
async function take(blob, name, from, base = '') {
  const bad = (why, detail = '') => { card('error', 'This is not a bbops live file', `${esc(name || 'The file')} ${why}`, detail); return false; };
  P.preflight = null;
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  let work;
  if (head[0] === 0x50 && head[1] === 0x4b) { // "PK": a .live.zip
    try { await readPackage(blob); } catch (e) { return bad('is a zip, but not a package of the studio.', e.message); }
    work = blob.type === 'application/zip' ? blob : new Blob([blob], { type: 'application/zip' });
  } else {
    let p;
    try { p = JSON.parse(await blob.text()); } catch (e) { return bad('is not JSON.', e.message); }
    if (!p || typeof p !== 'object' || !(p.graph || p.comps || p.feature)) return bad('has no graph in it. Save it from the studio as a <code>.live.json</code> file.');
    work = new Blob([JSON.stringify(base ? rebase(p, base) : p)], { type: 'application/json' });
    if (!await preflight(p, name, from, () => go(work, name, from))) return false;
  }
  return go(work, name, from);
}
// Preflight: films and sound takes that were chosen in the studio stay in the storage of that browser (local:…).
// Missing here: a person who opened the file hears so before it plays, and can play it without them; a screen that
// starts by itself (the last work, an address) plays at once and says so for a moment. There, but only here: a hint
// that a .live.zip (Package in the studio) takes them along.
async function preflight(p, name, from, play) {
  const local = assetsIn(p).filter(isLocal);
  if (!local.length) return true;
  const missing = [];
  for (const src of local) if (!await hasFile(src).catch(() => false)) missing.push(src);
  P.preflight = { local: local.length, missing: missing.map(localName) };
  note(`preflight: ${local.length} file${local.length > 1 ? 's' : ''} kept in the browser, ${missing.length} not on this computer`);
  if (!missing.length) {
    if (from === 'file' || from === 'studio') toast(`${local.length} film${local.length > 1 ? 's or takes' : ' or take'} of this work ${local.length > 1 ? 'are' : 'is'} kept in this browser: it plays here, but not on another computer. Package it in the studio (.live.zip) to take it along.`);
    return true;
  }
  const list = missing.map(localName).join('\n');
  if (from === 'last' || from === 'address') { toast(`${missing.length} file${missing.length > 1 ? 's' : ''} of this work ${missing.length > 1 ? 'are' : 'is'} not on this computer and stay${missing.length > 1 ? '' : 's'} empty: ${missing.map(localName).join(', ')}`); return true; }
  card('error', 'Files of this work are not on this computer',
    `${esc(name || 'This work')} uses ${missing.length} film${missing.length > 1 ? 's or takes' : ' or take'} that ${missing.length > 1 ? 'were' : 'was'} kept in the browser of the studio, not in the file. Package it in the studio (a <code>.live.zip</code> holds them), or play it without them.`, list);
  const actions = $('card').querySelector('.actions'), anyway = document.createElement('button');
  anyway.type = 'button'; anyway.id = 'c-anyway'; anyway.textContent = 'Play without them';
  anyway.addEventListener('click', play);
  actions.append(anyway);
  return false;
}
async function go(work, name, from) {
  dropPanel(); P.work = work; P.name = name || ''; P.from = from; P.tries = 0;
  if (from !== 'demo') { P.demo = ''; P.format = undefined; P.into = undefined; P.poster = ''; }
  $('remix').hidden = from !== 'demo' || PHONE; // (the studio wants a computer: on a phone it says so itself)
  document.title = (P.name ? P.name.replace(/\.live\.(json|zip)$|\.json$/i, '') + ' · ' : '') + 'bbops live Player';
  if (from !== 'address' && from !== 'last' && from !== 'demo') keepLast(work, P.name);
  note(`took ${P.name || 'a work'} (${from})`);
  if (!await models()) return true; // (play() comes after the model)
  play();
  return true;
}
// A Hand or Face Tracker needs its model in this browser. It is fetched once, and only on a tap (core/models.js).
async function models() {
  let kinds;
  try {
    if (P.work.type === 'application/zip') return true;
    const text = await P.work.text();
    kinds = [['hand', 'handtracker'], ['face', 'facetracker'], ['body', 'bodytracker']].filter(([, type]) => text.includes(`"${type}"`)).map(([kind]) => kind);
  } catch { return true; }
  const missing = [];
  for (const kind of kinds) { const s = await modelState(kind, 'full').catch(() => null); if (s && !s.ready) missing.push({ kind, bytes: s.bytes }); }
  if (!missing.length) return true;
  const size = inMB(missing.reduce((n, m) => n + m.bytes, 0)), what = missing.map((m) => ({ hand: 'hands', face: 'faces', body: 'people' }[m.kind])).join(' and ');
  card('start', 'This uses your camera', `To see ${what} it needs a model (${size}), downloaded once and kept in this browser. The picture stays on your device.`);
  const actions = $('card').querySelector('.actions'), get = document.createElement('button');
  get.type = 'button'; get.id = 'c-model'; get.textContent = `Download ${size} and start`;
  actions.prepend(get);
  get.addEventListener('click', async () => {
    get.disabled = true; full();
    try {
      for (const m of missing) await installModel(m.kind, 'full', { progress: (got, all) => { get.textContent = `Downloading… ${Math.round(100 * got / all)}%`; } });
    } catch (e) { note('no model: ' + e.message); get.disabled = false; get.textContent = 'Try again'; toast(e.message); return; }
    play();
  });
  return false;
}
async function fromAddress(src) {
  try {
    const res = await fetch(src, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    await take(await res.blob(), decodeURIComponent(src.split('/').pop().split('?')[0]), 'address', res.url || new URL(src, location.href).href);
  } catch (e) {
    // The server may still be starting (a screen that boots): keep asking.
    note(`could not load ${src}: ${e.message}`);
    P.work = null;
    const wait = Math.min(30000, 2000 * 2 ** P.tries++);
    card('wait', 'The file could not be loaded', `<code>${esc(src)}</code> did not come. Trying again in ${Math.round(wait / 1000)} s.`, e.message);
    P.timer = setTimeout(() => fromAddress(src), wait);
  }
}
// A demo of the studio, as a project of its own (as the studio opens an example).
async function openDemo(key) {
  const { EXAMPLES, shortOf, movedTo } = await import('./examples.js');
  // (a demo taken out of the list plays the one that took its place; one that became a recipe or a node opens in the studio)
  const to = movedTo('example/' + key);
  if (!to.startsWith('example/')) { location.replace('./?open=' + encodeURIComponent(to)); return; }
  key = to.slice(8);
  const e = EXAMPLES[key];
  if (!e) { card('error', 'There is no such demo', `<code>${esc(key)}</code>`); return; }
  const upright = (PHONE && innerHeight > innerWidth && UPRIGHT[key]) || null, graph = structuredClone(e.graph); // (false?.() is not a call that does nothing: it throws)
  upright?.(graph);
  const project = e.comps || e.style ? { main: 'main', comps: [{ id: 'main', name: 'Main', graph }, ...(e.comps || [])], ...(e.style ? { style: e.style } : null) } : { graph };
  P.demo = key; P.format = 'x1080'; // (made on a canvas 1080 high, as "Fit" in the studio)
  $('remix').href = `./?open=example/${encodeURIComponent(key)}`; // a copy of the demo, to change in the studio
  P.poster = `demos/posters/${encodeURIComponent(key)}.webp`; // (tools/posters.mjs; a demo without one: the image fails and goes)
  P.into = PHONE && WIDE.has(key) && !upright ? '#box' : undefined;
  window.bbCount?.('phone/demo/' + key);
  await go(new Blob([JSON.stringify(project)], { type: 'application/json' }), NAMES[key] || shortOf(key), 'demo');
}
// The demos as pictures to tap.
async function gallery() {
  stopClip(false);
  P.api?.destroy(); P.api = null; P.work = null; clearTimeout(P.timer); P.demo = ''; $('box').hidden = true; $('remix').hidden = true;
  const { EXAMPLES, shortOf } = await import('./examples.js');
  const tile = (k) => `<button type="button" class="tile" data-k="${k}"><i class="pic"><img src="demos/${k}.webp" alt="" loading="lazy"></i><span>${esc(NAMES[k] || shortOf(k))}</span></button>`;
  const list = (title, keys) => `<h2>${title}</h2><div class="tiles">${keys.filter((k) => EXAMPLES[k]).map(tile).join('')}</div>`;
  const d = $('demos');
  d.innerHTML = '<a class="brand" href="../">bbops<i>.live</i></a>' + list('With your camera', CAMERA_DEMOS) + list('Touch them', TOUCH_DEMOS) + '<p class="small">The studio with its nodes is made for a computer: open bbops.live there.</p>';
  for (const i of d.querySelectorAll('img')) i.addEventListener('error', () => i.remove(), { once: true }); // (a demo without its picture)
  d.hidden = false; $('cover').hidden = true; document.body.classList.remove('playing');
  document.title = 'bbops live demos';
  history.replaceState(null, '', location.pathname + (q.has('phone') ? '?phone' : ''));
  d.querySelectorAll('.tile').forEach((b) => b.addEventListener('click', () => {
    d.hidden = true; card('wait', 'Opening', ''); full();
    history.replaceState(null, '', `${location.pathname}?demo=${b.dataset.k}${q.has('phone') ? '&phone' : ''}`);
    openDemo(b.dataset.k);
  }));
}

// ------------------------------------------------------------------ a clip to share
let clip = null, clipTimer = 0, clipFile = null;
function startClip() {
  const canvas = document.querySelector('canvas.bbops-live');
  clip = P.api && canvas && createClip({ api: P.api, pane, canvas });
  if (!clip) { toast(clipType() ? 'There is no picture to record yet.' : 'This browser cannot record.'); return; }
  clip.start();
  const t0 = Date.now(), b = $('rec');
  b.classList.add('on');
  const tickDown = () => { const s = Math.round((Date.now() - t0) / 1000); $('rectime').textContent = `${s} / ${MOST_SECONDS} s`; if (s >= MOST_SECONDS) stopClip(true); };
  tickDown(); clipTimer = setInterval(tickDown, 250);
  window.bbCount?.('phone/record');
}
async function stopClip(keep) {
  if (!clip) return;
  const c = clip; clip = null;
  clearInterval(clipTimer); $('rec').classList.remove('on'); $('rectime').textContent = '';
  const file = await c.stop();
  if (!keep || !file.size) return;
  clipFile = file;
  const v = $('clipvideo');
  URL.revokeObjectURL(v.src); v.src = URL.createObjectURL(file);
  $('clipsave').href = v.src; $('clipsave').download = file.name;
  $('clipshare').hidden = !navigator.canShare?.({ files: [file] });
  $('clipnote').textContent = file.type === 'video/webm' ? 'This browser makes WebM, which some apps do not take.' : '';
  $('clipsheet').hidden = false;
  v.play().catch(() => {});
}
$('rec').addEventListener('click', () => (clip ? stopClip(true) : startClip()));
$('back').addEventListener('click', gallery);
$('clipagain').addEventListener('click', () => { $('clipsheet').hidden = true; $('clipvideo').pause(); });
$('clipsave').addEventListener('click', () => window.bbCount?.('phone/save'));
$('clipshare').addEventListener('click', async () => {
  try { await navigator.share({ files: [clipFile], title: 'Made with bbops.live' }); window.bbCount?.('phone/share'); }
  catch (e) { if (e.name !== 'AbortError') toast('Sharing did not work: ' + e.message + '. Save it instead.'); }
});

async function fromFile(file) {
  if (!file) return;
  await take(file, file.name, 'file');
}
$('file').addEventListener('change', (e) => { fromFile(e.target.files[0]); e.target.value = ''; });
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('dragging'); fromFile(e.dataTransfer.files[0]); });
// The studio: the player says it is there, the studio sends the project as it stands.
addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.bbopsPlayer !== 'work' || typeof e.data.text !== 'string') return;
  take(new Blob([e.data.text], { type: 'application/json' }), e.data.name || 'from the studio', 'studio');
});

// The last work that was opened by hand stays, so a screen that starts again (a reboot, a crash of the browser)
// plays it again. In IndexedDB of its own, not in localStorage: a work with pictures in it is large.
const db = () => openDB('bbops-live-player', ['last']);
async function keepLast(blob, name) {
  try { const d = await db(); d.transaction('last', 'readwrite').objectStore('last').put({ blob, name, at: Date.now() }, 'work'); }
  catch (e) { note('could not keep the work for next time: ' + e.message); toast('This work is not kept for next time (the browser has no room). It plays now.'); }
}
async function readLast() {
  try { const d = await db(); return await new Promise((ok) => { const r = d.transaction('last').objectStore('last').get('work'); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); }
  catch { return null; }
}

// ------------------------------------------------------------------ the screen
// Which screen: with the Window Management API (Chrome, Edge) the work can go full screen on another one. The
// choice is kept by its name and place, so it holds after a restart.
const SCREEN = 'bbops-live-player:screen';
async function screens(ask) {
  if (!('getScreenDetails' in window)) return null;
  if (!ask) { try { if ((await navigator.permissions.query({ name: 'window-management' })).state !== 'granted') return null; } catch { return null; } }
  try { return await getScreenDetails(); } catch (e) { note('no screen details: ' + e.message); return null; }
}
async function pickKept() {
  const kept = JSON.parse(localStorage.getItem(SCREEN) || 'null'), all = kept && await screens(false);
  P.screen = all?.screens.find((s) => s.label === kept.label && s.left === kept.left && s.top === kept.top) || all?.screens.find((s) => s.left === kept.left && s.top === kept.top) || null;
}
async function chooseScreen() {
  const all = await screens(true), list = $('screens');
  if (!all) { toast('This browser cannot choose a screen. Drag the window to the screen you want, then press F.'); return; }
  list.innerHTML = '<h2>Which screen?</h2>' + all.screens.map((s, i) => `<button type="button" data-i="${i}">${esc(s.label || 'Screen ' + (i + 1))} <span>${s.width} × ${s.height}${s.isPrimary ? ', main' : ''}${s === all.currentScreen ? ', this one' : ''}</span></button>`).join('') +
    '<p class="small">The work goes full screen there. Esc comes back.</p>';
  list.hidden = false;
  list.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    const s = all.screens[+b.dataset.i];
    P.screen = s; localStorage.setItem(SCREEN, JSON.stringify({ label: s.label, left: s.left, top: s.top }));
    list.hidden = true; P.wantFull = true; full();
  }));
}
async function full() {
  if (document.fullscreenElement && !P.screen) return;
  try {
    await document.documentElement.requestFullscreen(P.screen ? { screen: P.screen, navigationUI: 'hide' } : { navigationUI: 'hide' });
  } catch (e) { note('no fullscreen yet: ' + e.message); }
}
// Full screen needs a click or a key the first time (unless the browser allows it, as in --kiosk); after that it
// stays. Esc leaves it, and then it waits for F.
addEventListener('pointerdown', (e) => { if (P.wantFull && !document.fullscreenElement && $('screens').hidden && $('cover').hidden && $('demos').hidden && !e.target.closest?.('#phonebar, #clipsheet, .bbc')) full(); }, true);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) P.wantFull = false; awake(); });

// The screen stays on (Screen Wake Lock), also after the tab was away.
let lock = null;
async function awake() {
  if (lock && !lock.released) return;
  try { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { if (!document.hidden) setTimeout(awake, 1000); }); }
  catch (e) { if (!document.hidden) note('no wake lock: ' + e.message); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopClip(true); else awake(); });

// The cursor hides after 3 s without moving, and comes back when the mouse moves (a touch screen never shows it).
const cursor = q.get('cursor') || 'idle';
let idle = 0;
function moved() {
  document.body.classList.toggle('nocursor', cursor === 'hide');
  if (cursor !== 'idle') return;
  document.body.classList.remove('nocursor');
  clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('nocursor'), 3000);
  if (!q.has('quiet')) hint();
}
addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') moved(); }, { passive: true });

// ------------------------------------------------------------------ keys, hints and the info
let hintTimer = 0;
function hint() {
  $('hint').classList.add('on');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => $('hint').classList.remove('on'), 3000);
}
let toastTimer = 0;
function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 8000);
}
const fps = (st) => { const t = st.frameTimes.slice(-120); return t.length ? 1000 / (t.reduce((a, b) => a + b, 0) / t.length) : 0; };
const hms = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function state() {
  const st = P.api?.st;
  return {
    name: P.name, from: P.from, backend: P.api?.backend || 'none', adapter: st?.adapter || '',
    up: Date.now() - P.startedAt, playing: P.playingSince && P.api ? Date.now() - P.playingSince : 0,
    frame: st?.frame ?? 0, fps: st ? +fps(st).toFixed(1) : 0, drops: st?.drops ?? 0,
    scale: st?.opt?.scale ?? 0, // the part of the pixels of the screen the picture is drawn at
    mounts: P.mounts, losses: P.losses, stalls: P.stalls, errors: P.errors.length,
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    missing: P.preflight?.missing || [], hidden: document.hidden, settled: !!st?.settled, full: !!document.fullscreenElement, awake: !!lock && !lock.released, covered: !$('cover').hidden,
  };
}
function drawInfo() {
  if ($('info').hidden) return;
  const s = state();
  $('info').textContent = [`${s.name || 'no work'}  ·  ${s.backend}${s.adapter ? ' · ' + s.adapter : ''}`,
    `${s.fps} fps  ·  step ${s.frame}  ·  up ${hms(s.up)}  ·  this run ${hms(s.playing)}`,
    `started ${s.mounts}×  ·  GPU lost ${s.losses}×  ·  stalled ${s.stalls}×  ·  errors ${s.errors}${s.heapMB !== null ? '  ·  ' + s.heapMB + ' MB' : ''}`,
    `${s.full ? 'full screen' : 'in a window'}  ·  screen ${s.awake ? 'kept on' : 'may sleep'}`,
    '', ...P.log.slice(-6).map((l) => l.at.slice(11, 19) + '  ' + l.what)].join('\n');
}
setInterval(drawInfo, 500);
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
  const k = e.key.toLowerCase();
  if (k === 'f') { P.wantFull = !document.fullscreenElement; if (P.wantFull) full(); else document.exitFullscreen(); }
  else if (k === 'o') $('file').click();
  else if (k === 's') chooseScreen();
  else if (k === 'i') { $('info').hidden = !$('info').hidden; drawInfo(); }
  else if (k === 'r' && P.work) { note('started again by hand'); P.api?.destroy(); P.api = null; P.tries = 0; play(); }
  else if (k === 'escape') $('screens').hidden = true;
  else return;
  e.preventDefault();
});

// Errors of the page itself: counted and kept for the info and the soak test. When no picture runs, they show.
const caught = (message) => {
  P.errors.push({ at: new Date().toISOString(), message: String(message).slice(0, 500) });
  if (P.errors.length > 200) P.errors.shift();
  if (!P.api && !P.building && $('cover').hidden) card('error', 'Something went wrong', 'The work stopped. Press R to start it again.', String(message));
};
addEventListener('error', (e) => caught(e.message || e.error));
addEventListener('unhandledrejection', (e) => caught(e.reason?.message || e.reason));

// Hooks for tools/soak.mjs: what runs, and a lost GPU on purpose.
window.bbopsPlayer = {
  state, openDemo, gallery, log: () => P.log.slice(), errors: () => P.errors.slice(),
  api: () => P.api, panel: () => P.panel, // (for tools/controls.mjs)
  async loseGpu() {
    const api = P.api; if (!api) return false;
    if (api.backend === 'webgpu') { const { gpu } = await import('../runtime/src/core/webgpu.js'); (await gpu()).device.destroy(); return true; }
    const canvas = document.querySelector('canvas'), gl = canvas?.getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_lose_context'); if (!ext) return false;
    ext.loseContext(); return true;
  },
};

// ------------------------------------------------------------------ start
// Installed (studio/player.webmanifest): a .live.json or .live.zip opened from the desktop comes in here.
let launched = false;
window.launchQueue?.setConsumer(async (params) => {
  const handle = params.files?.[0]; if (!handle) return;
  launched = true; const file = await handle.getFile(); await take(file, file.name, 'file');
});
$('hint').textContent = 'F full screen  ·  S screen  ·  O open  ·  I info  ·  R restart  ·  H panel';
await pickKept();
if (q.get('demo')) openDemo(q.get('demo'));
else if (q.get('src')) fromAddress(q.get('src'));
else if (q.has('studio') && window.opener) { card('wait', 'Waiting for the studio', 'The studio sends the work.'); window.opener.postMessage({ bbopsPlayer: 'ready' }, location.origin); }
else if (PHONE && !launched) gallery();
else {
  const last = await readLast();
  if (launched) { /* a file from the desktop plays instead */ }
  else if (last?.blob) take(last.blob, last.name, 'last');
  else card('start', 'bbops live Player', 'Open a work that was saved in the studio. It plays on this screen, full screen, for as long as it runs.');
}
awake();
moved(); // (the cursor goes after 3 s, and the hint shows)
full(); // (only works where the browser allows it without a click, as with --kiosk)
