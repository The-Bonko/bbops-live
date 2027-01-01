// bbops live — the page's side of the studio.
//
// The studio shows the page in a frame and cannot reach into it (the page may
// live on another address), so the two talk with messages. This file is only
// loaded once a studio has said hello; index.js decides whether that studio
// is allowed. A visitor of the live page never downloads it.
//
// Every message is an object { bbopsLive: <type>, … }.
//
//   studio → page
//     hello                           (answered with "state")
//     set       { params }            change parameters while it runs
//     timeline  { tracks, duration, loop, range, late }   keys on sliders, by the name of the parameter (null: none
//                                     any more), the length of the project, and the part of it that plays
//                                     again and again ([from, to] in steps, or null); late: other delays of
//                                     wires, { name: seconds } (graph/delay.js)
//     mount     { feature, quality, params }   start again with these
//               { graph, quality }             … or with a graph of nodes
//               … with seek: step on to that step afterwards; with frame:
//               start the clock at that step, and keep what the blocks and
//               solvers of the running graph held; with floor: draw the
//               floor grid while the graph shows a Camera; with awake: numbers
//               that stay in the kernels (see mount() in index.js)
//     still     { on }                freeze or resume
//     pause     { on }                stop or start the clock
//     step      { n }                 n steps forward while paused
//     seek      { frame }             go to that step: at once when the graph has no memory, else by
//                                     stepping there, from 0 when it lies back (a built-in
//                                     feature can only go forward: the studio mounts it again)
//     previews  { on }                send a small picture of every node
//     inspect   { list: [{ node, out }] }  send what comes out of these outputs, a few times
//                                     a second, in turns ([] stops it; { node, out } is a list of one)
//     together  { list: [{ node, out, full }], at, pair }   send these outputs as they are at one and the same step
//                                     ("together" below); [] stops it
//     mask      { on }                show the mask of the roles
//     pulse     { index }             fire the trigger with that index
//     highlight { index | null, scroll }   outline one element with a role
//     hover     { x, y }              the mouse over empty space of the graph laid over the picture (0 to 1 over the page)
//     click     { x, y }              a click there: a press, and its release a few frames later
//     navplain  { on }                the wheel without Alt dollies the camera
//     work      { open, lock, settle }   the workspace of a Model: open (one picture at a time), the Work Light held
//     stops     { list }              "stop here" marks: the clock stops on the step where one happens
//     tracker   { what, id }          a Point Tracker or Blob Tracker: track, stop, take, keep (answered with "tracked")
//     take      { id, on }            the take of a node (answered with "take")
//     meshfile  { id, ask }           the mesh of a Mesh Out as a file (answered with "meshfile")
//     takerec   { on }                a take of everything from outside (answered with "takerec")
//     record    { on }                send "driven" at every picture
//     format    { format }            the canvas size of the project
//     masks     { on }                send the layouts of the masks ("masks")
//     timing    { on }                time every pass in the stats
//
//   page → studio
//     state     everything the panel needs (see state() below)
//     stats     a few numbers, twice a second (with the guessed load per node)
//     roles     the elements with a role, whenever that list changes
//     thumbs    the small pictures of the nodes: one bitmap of tiles
//     driven    { frame, values }   what every Modulate and Drive gives now, by its name in the flat graph
//     inspected the numbers of the wire asked for (see inspectTick() below)
//     together  { frame, paused, at, items, clip }   the outputs asked for with "together", all of one step
//     drag      a file is being dragged over the page
//     masks, sounds, vars, signals, stopped, midi, livesound, nav, spot, tracked, take, meshfile, takerec, error
//               what their names say, as the handlers below send them (send(...))
//
// The studio never changes the page itself: no text, no layout, no styles.

import { playRange } from './graph/tracks.js';
import { pane } from './core/pane.js';
import { driveAt, driveId } from './graph/modulate.js';

const PROTOCOL = 1;

export function connect({ origin, mount, features, contract, live, options }) {
  document.documentElement.dataset.liveStudioOpen = '1'; // (links open beside the studio: menu.js)
  const send = (type, data) => window.parent.postMessage({ bbopsLive: type, ...data }, origin);
  // The nodes this runtime knows, so the studio draws exactly those. An older
  // runtime has none, and the studio then leaves its node editor closed.
  let library = null;
  const ready = import('./graph/nodes.js').then((m) => { library = m.describe(); }, () => {});
  // The library (1.2 MB of descriptions) goes to the studio once: copied into every state, at every build, it held the
  // studio a good part of a tenth of a second each time (tools/editorcalm.mjs). The studio keeps the one it heard; it says
  // hello when it wants all of it again.
  let told = false;
  const sendState = () => ready.then(() => { const m = state(); if (told && m.library) { delete m.library; m.sameLibrary = true; } else if (m.library) told = true; send('state', m); });
  let roleEls = [], roleSig = '';

  function readRoles() {
    roleEls = [...document.querySelectorAll('[data-live]')];
    return roleEls.map((el, index) => ({
      index,
      roles: el.dataset.live.trim().split(/\s+/),
      tag: el.tagName.toLowerCase() + (el.id ? '#' + el.id : ''),
      text: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60),
      shape: el.dataset.liveShape || '',
      on: el.dataset.liveOn || '',
      hidden: !el.getClientRects().length,
    }));
  }

  function state() {
    const l = live();
    if (!l) return { protocol: PROTOCOL, contract, mounted: false, library, features: Object.keys(features), url: location.href, title: document.title };
    const f = l._feature;
    return {
      protocol: PROTOCOL, contract, mounted: true,
      url: location.href, title: document.title,
      features: Object.keys(features),
      feature: l.feature,
      custom: !features[l.feature] || features[l.feature] !== f, // a feature object of the page's own
      qualities: Object.keys(f.quality),
      quality: l.st.quality,                    // the one in use
      qualityAsked: options().quality || 'auto', // what the page asked for
      fixed: Object.keys(Object.values(f.quality)[0] || {}), // belong to the quality, not to the look
      backend: l.backend, tone: l.st.tone, tried: l.st.tried, wrong: l.st.wrong,
      values: { ...f.curves?.values, ...l.opt }, defaults: { ...f.curves?.values, ...l.defaults },
      ui: f.ui || {}, asleep: f.asleep || [], words: f.words || {}, // the words of a choice with keys that are in the kernels
      cuts: (f.scenes?.list || []).filter((s) => s.each).map((s) => s.id), // the Scenes whose kernels hold every kind of transition
      behind: f.delays ? { seen: [...f.delays.seen], keys: f.delays.tracks.map((t) => t.from), wires: Object.keys(f.delays.wires) } : null, // wires with a delay (graph/delay.js)
      graph: l.graph, style: options().style, library, answered,
      still: l.st.still, stillWhy: l.st.stillWhy, mask: l.st.debugMask, paused: l.st.paused,
      frame: l.shown(),
      beyond: f.beyond || null, // the nodes past the "live" bound, and whether they play at it (graph/live.js)
      // The grids of this build and the ones a motion blur keeps twice more, for the studio's guess of memory (render.js
      // memoryOf), so it does not compile the same graph a second time. Without those only the studio itself has (its probe,
      // tables and watches, and the volumes of models its node pictures read): so the same as a build of its own (all
      // examples, 28 Dec 2026), but for the sound of an Audio In, which is as large as this page hears it.
      grids: Object.fromEntries(Object.entries(f.grids || {}).filter(([k]) => !/^(probe|table|watch(_\d+)?|mesh_.*)$|Watch/.test(k)).map(([k, g]) => [k, typeof g === 'object' ? { prec: g.prec, size: g.size, scale: g.scale } : { prec: g }])),
      blendGrids: (f.blends || []).map((x) => x.grid),
      // what keeps something from one step to the next, by the ids of the flat graph: the studio marks those nodes
      memory: [...new Set([...Object.keys(f.memory || {}), ...(f.directors || []).map((d) => d.id), ...(f.eventNodes || []).map((d) => d.id)])],
      // what moves and why, by the ids of the flat graph (stillness.js): every other node stands still
      moves: f.moves || null, built: f.moves ? Object.keys(f.flat?.nodes || {}) : null,
    };
  }

  // Only counted while the studio shows it.
  // What the studio holds for the page beside the graph: the workspace of a Model open (one picture at a time, index.js
  // gate), its Work Light held by key L (lock), a hand down or a build of it under way (hand: the Work Light stays),
  // every Pose straight outside Move (rest), and View, "Lighter while moving" (lighter). It goes with every build as
  // _held, and the page gives it on to the builds it makes of its own (the governor, a lost context, a Model in cm on
  // another size, a mesh that looks again), so each starts with it (index.js, at the end of mountNow).
  const held = { open: false, lock: false, hand: false, rest: false, lighter: true, viewport: 'auto' };
  let wantTimes = false, tracking = null; // tracking: stops the Track of a tracker
  // Paused, the times are measured warm now and then: a few steps back to back, and back to the same step (index.js
  // warmTimes). Playing, a fast card rests between pictures and its times count its lower clock.
  let warm = null, warming = false, lastTimes = null; // warm: { l, frame, times, steps }
  const warmFor = (l) => (warm && warm.l === l && warm.frame === l.shown() && l.st.paused ? warm : null);
  function warmUp(l) {
    if (warming || !wantTimes || !l.warmTimes || !l.st.paused || warmFor(l) || (warm?.l === l && warm.frame === l.shown() && !warm.times)) return;
    const frame = l.shown(); warming = true;
    setTimeout(async () => { // (after the pause has lasted a moment: stepping by hand comes first)
      try { if (live() === l && l.st.paused && l.shown() === frame) { const r = await l.warmTimes(32); warm = { l, frame: l.shown(), times: r?.times || null, steps: r?.steps || 0 }; } }
      finally { warming = false; } stats();
    }, 1000);
  }
  const timeIt = (l) => { if (warming) return wantTimes ? lastTimes : null; const w = wantTimes && warmFor(l); if (w?.times) return w.times; l.timing?.(wantTimes); warmUp(l); return (lastTimes = (wantTimes && l.times?.()) || null); };
  // Where the masks of the Layouts are, every frame they moved, while the studio draws them.
  let wantMasks = false, masksSig = '', masksRaf = 0;
  function tellMasks() {
    masksRaf = wantMasks ? requestAnimationFrame(tellMasks) : 0;
    const layouts = wantMasks && live()?.layoutMoment?.(), sig = layouts ? JSON.stringify(layouts) : '';
    if (sig && sig !== masksSig) { masksSig = sig; send('masks', { layouts }); }
  }
  // (worked out again only when another kernel is done, or another graph runs)
  let builtOf = null, builtSig = '', builtWas = null;
  function builtNow(l) {
    const spans = l._builds?.();
    if (!spans) return null;
    const sig = Object.keys(spans).length + '|' + Object.values(spans).reduce((a, x) => a + x.done, 0);
    if (l !== builtOf || sig !== builtSig) { builtOf = l; builtSig = sig; builtWas = l._feature.built?.(spans) || null; }
    return builtWas;
  }
  let soundSig = '', soundOf = null;
  function stats() {
    const l = live();
    if (!l) return;
    const { st } = l;
    const ft = st.frameTimes.slice(-90);
    const avg = ft.reduce((a, b) => a + b, 0) / (ft.length || 1);
    send('stats', {
      fps: ft.length > 10 && !st.still ? 1000 / avg : 0, ms: avg, worst: ft.length > 10 ? Math.max(...ft) : 0,
      backend: st.backend, adapter: st.adapter, quality: st.quality, working: !!l.working?.(), shownAs: l.viewMode?.().shown || 'full',
      still: st.still, stillWhy: st.stillWhy, paused: st.paused, frame: l.shown(), stateless: !!l.stateless, catchable: !!l.catchable,
      catching: st.catching ?? null, // on its way, unseen, to the start of the range that plays
      cached: l.cache?.steps || [], cacheWhy: l.cache?.why ?? '', // the steps the sim cache keeps a copy of (core/simcache.js)
      grid: [st.gridW, st.gridH], render: [st.renderW, st.renderH],
      particles: st.opt.particles ? [Math.round(st.activeN), st.opt.particles] : null,
      view: [pane.w, pane.h],
      layouts: l.layouts?.() || {}, // how far every Layout is towards its tall arrangement
      models: l.models?.() || [], // how every Live Depth is doing
      cooks: l.cooks?.() || [], // the cooked mesh nodes: cooking now, how long the last cook took (core/cooks.js)
      fallbacks: l.fallbacks?.() || [], // what runs lower than asked, and why
      often: l._feature.often || [], // chains asked for many times at every place (compile.js)
      keepable: l._feature.keepable || [], // a Slope or an Edge Detect behind a chain that is slow to build: "kept" would help (compile.js)
      problems: l.problems?.() || [], // what went wrong in a node while it runs: [{ node, message }]
      // Where the work of a graph is, per node (see "the load" in compile.js): in ms of the video card where the browser can
      // say that (measured), else a guess.
      warm: warmFor(l)?.times ? warmFor(l).steps : 0, // the times of the load were measured warm, over so many steps back to back
      // How long the kernels took to build, per node (cost.js built): what holds up the first picture, above all on WebGL2.
      built: builtNow(l),
      load: l._feature.load?.({ cell: st.opt.cell, scale: st.opt.scale, iters: st.opt.iters, dpr: Math.min(devicePixelRatio || 1, st.opt.maxDpr) * pane.k, w: pane.w, h: pane.h, view: l.inView?.() }, timeIt(l)) || null,
    });
    const roles = readRoles(), sig = JSON.stringify(roles);
    if (sig !== roleSig) { roleSig = sig; send('roles', { roles }); }
    // The sound of the Audio In nodes and the numbers of their Bands, for the Audio view: again when they changed (the
    // tables of the files only when another file is there, they are large).
    if (soundOf !== l) { soundOf = l; soundSig = ''; } // (a new mount counts from 0 again)
    const sounds = l.sounds?.() || { version: -1, tables: {}, columns: {} }, files = Object.entries(sounds.tables).map(([k, t]) => k + t.src + t.steps).join();
    const heard = JSON.stringify(Object.entries(sounds.live || {}).map(([k, x]) => [k, x.from, x.recording, x.hears])); // (not how far it is: that changes every step)
    if (`${sounds.version}|${heard}|${files}` !== soundSig) {
      const fresh = !soundSig.endsWith('|' + files) || !soundSig;
      soundSig = `${sounds.version}|${heard}|${files}`;
      send('sounds', { columns: sounds.columns, marks: sounds.marks, live: sounds.live || {}, ...(fresh ? { tables: sounds.tables } : null) });
    }
  }

  // The outline around an element the studio points at. It lives on top of
  // the page and is removed again; the element itself is not touched.
  let marker = null, marked = null, raf = 0;
  function place() {
    if (!marker || !marked) return;
    const r = marked.getBoundingClientRect();
    Object.assign(marker.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px' });
    raf = requestAnimationFrame(place);
  }
  function highlight(index, scroll) {
    cancelAnimationFrame(raf);
    marked = index == null ? null : roleEls[index] || null;
    if (!marked) { marker?.remove(); marker = null; return; }
    if (!marker) {
      marker = document.createElement('div');
      marker.setAttribute('aria-hidden', 'true');
      Object.assign(marker.style, { position: 'fixed', zIndex: '2147483600', pointerEvents: 'none', boxSizing: 'border-box',
        border: '2px solid #ffb45c', borderRadius: '6px', boxShadow: '0 0 0 1px rgba(0,0,0,0.6), 0 0 24px rgba(255,180,92,0.5)' });
      document.body.append(marker);
    }
    if (scroll) marked.scrollIntoView({ block: 'center', behavior: 'smooth' });
    place();
  }

  // To the picture of a step, with the clock held while it gets there. The studio counts pictures, from 0, and the page
  // the steps it took: the picture of step 100 is there after 101 steps.
  // Only the last time asked for counts: a drag along the line asks for many.
  // quick: a time under a drag along the line (a graph that catchTo can take, index.js). Then the steps go for about a
  // frame at a time, a picture of where they got to between (so a far time shows it is on its way), and a newer time
  // stops them: there is never more than one picture a frame, and never a queue. Every picture is one of playing.
  let seekBusy = false, seekNext = null, seekQuick = false;
  async function seekTo(frame, quick = false) {
    seekNext = frame; seekQuick = quick;
    if (seekBusy) return;
    seekBusy = true;
    try {
      while (seekNext !== null) {
        const l = live(), f = seekNext, q = seekQuick && !!l?.catchable;
        seekNext = null;
        if (!l || l.jump(f + 1)) { if (l) stats(); continue; }
        if (!(l.cache?.reach ? await l.cache.reach(f + 1) : l.cache?.restore(f + 1)) && f + 1 < l.st.frame && live() === l) l.jump(0); // (the nearest copy of the simulation, in memory or on disk, or the start)
        if (live() !== l) continue;
        await forward(l, f + 1, q);
        if (q && seekNext === null && live() === l && l.st.frame < f + 1) { // not there yet: on after this frame (the hand, the line and the picture have their turn; on WebGL2 the steps would else hold the page)
          await new Promise((r) => { const t = setTimeout(r, 50); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); });
          if (seekNext === null) { seekNext = f; seekQuick = true; }
        }
      }
    } finally { seekBusy = false; }
  }
  // The steps between two pictures of a drag take as long as the last such picture took, from 24 ms (a frame, where a
  // picture is cheap) to 250 ms: where a picture costs 300 ms (smoke on a small card) most of the time went to pictures,
  // and the far time came about 6x later (fix H, plan/speed-top10-31-dec-2026.md). A newer time still stops them at once.
  let pictureCost = { l: null, ms: 0 };
  async function forward(l, frame, quick = false) { // frame: how many steps it has to have taken
    const was = l.st.paused;
    l.setPaused(true);
    const ms = Math.min(250, Math.max(24, pictureCost.l === l ? pictureCost.ms : 0));
    if (frame - l.st.frame > 2) await l.catchTo?.(frame - 1, quick ? { ms, stop: () => seekNext !== null } : undefined); // the steps between unseen, where the graph allows it (index.js catchTo)
    if (quick && l.st.frame < frame - 1) { if (seekNext === null) { const t = performance.now(); await l.run(1); pictureCost = { l, ms: performance.now() - t }; } } // (on its way: one picture of where it got to)
    else for (let tries = 0; tries < 4 && l.st.frame < frame; tries++) await l.run(frame - l.st.frame);
    l.setPaused(was);
    stats();
  }

  // The small pictures on the nodes, a few times a second while the studio asks.
  // They cost the GPU a good part of a frame each time (a Points tile looks at every point in every pixel),
  // so how often they come follows what they cost: never more than about a tenth of the time.
  let range = null; // the part of the timeline that plays again and again (graph.ui.range), or null
  let wantThumbs = false, thumbBusy = false, thumbWait = 0, thumbEvery = 200;
  // (what the last set was made from: the page and how many pictures it had drawn. A page that drew nothing since has the
  // same tiles, so none are made: in a paused workspace a set came every 200 ms and worked every result out again, the
  // splats of a figure too, on the card the whole time; B's laptop, 31 Dec. The studio asks again (previews, again) when
  // the graph view has nodes without a picture, such as another level)
  let thumbKey = '', thumbFor = null;
  // (The studio sends its graphs with the style already in them: the style the page began with is an old one by then.)
  let proxied = false; // the studio plays the nodes past their "live" bound at that bound (graph/live.js)
  const again = (extra) => mount({ ...options(), _held: held, src: undefined, style: undefined, previews: true, watch: true, later: true, hold: !!live()?.st.paused, _instant: true, stale: undefined, held: false, poster: undefined, proxy: proxied, ...extra });
  setInterval(() => {
    const l = live();
    if (!wantThumbs || thumbBusy || late || !l?.graph) return; // late: another graph is on its way, this one is not started again
    if ((thumbWait -= 200) > 0) return;
    if (l.working?.()) return; // (a hand works in a Model: the card draws what it does first, index.js work)
    const key = typeof l.st?.drawn === 'number' ? `${l.st.drawn} ${l.st.frame}` : '';
    if (key && l === thumbFor && key === thumbKey) return;
    if (!l._feature.atlas) { // the page started this graph itself, without previews
      thumbBusy = true;
      again({ graph: l.graph, quality: options().quality }).then(() => { if (range) live()?.setTimeline({ range }); }).catch(() => {}).finally(() => { thumbBusy = false; });
      return;
    }
    // (thumbsLater: on WebGL2 the tiles are made small on the video card and come a moment later, see index.js)
    const t0 = performance.now();
    thumbBusy = true;
    // (a page made before thumbsLater, or one that is not a mount of index.js, has only thumbs)
    Promise.resolve(l.thumbsLater ? l.thumbsLater() : l.thumbs?.()).then((t) => { if (t) { window.parent.postMessage({ bbopsLive: 'thumbs', ...t }, origin, [t.bitmap]); thumbKey = key; thumbFor = l; } return t && l._done(); }).catch(() => {}).finally(() => { thumbBusy = false; thumbEvery = Math.min(4000, Math.max(200, (performance.now() - t0) * 10)); thumbWait = thumbEvery - 200; });
  }, 200);

  // What runs through a wire. The runtime draws the wire's values into a
  // coarse grid and reads it back; here that becomes a summary (lowest, highest,
  // mean per channel, and how many numbers are not finite) and a picture of at
  // most 160 cells across, for the studio to draw. A value is one number.
  // More than one wire is read by taking turns: the probe holds one at a time.
  let wants = [], turn = 0, tries = 0, readAt = 0, inspectBusy = false;
  // A mesh wire has no numbers at a place: the graph is built once more with graph.meshLook (compile.js), a pass that
  // draws its triangles only when it is read, and that is read again only when something was drawn since (index.js meshLook).
  let looking = null, grouping = false; // grouping: the points of a Mesh to Points are inspected, so every group needs a bit (graph.groupLook)
  const lookOf = (g) => (g && (looking || grouping) ? { ...g, ...(looking ? { meshLook: looking } : null), ...(grouping ? { groupLook: true } : null) } : g);
  async function lookMesh(l, want, next) {
    const now = l.graph?.meshLook;
    if (!now || now[0] !== want.node || now[1] !== want.out) {
      looking = [want.node, want.out];
      await again({ graph: lookOf(l.graph), quality: options().quality }).then(() => { if (range) live()?.setTimeline({ range }); }).catch(() => {});
      return;
    }
    if (!l._feature.meshLook) { next(); send('inspected', { node: want.node, out: want.out, missing: true }); return; }
    if (!l.st.settled || !l.st.drawn) { if (++tries > 40) next(); return; } // (not drawn yet: what it reads is not there)
    const sig = `${l.st.drawn} ${l.st.frame} ${JSON.stringify(l.cooks().map((c) => [c.node, c.cooking, c.tris]))}`;
    if (want.sig === sig || performance.now() - (want.at || 0) < 300) { next(); return; } // (nothing new, or read a moment ago)
    const r = await l.meshLook();
    next();
    if (!r || !wants.includes(want)) return;
    if (!r.real && !want.empty) { want.empty = true; return; } // (just after a build the first read can come before its triangles: only twice nothing is nothing)
    want.empty = false;
    want.sig = r.real ? sig : ''; want.at = performance.now(); // (none at all: asked again, a cook may still bring them)
    send('inspected', { node: want.node, out: want.out, type: 'mesh', frame: l.shown(), paused: l.st.paused, mesh: r });
  }
  const FIELD = 160;
  async function inspectTick() {
    const l = live();
    if (!wants.length || inspectBusy || late || !l?.graph) return;
    if (performance.now() - readAt < Math.max(50, 190 / wants.length)) return; // each about five times a second
    const want = wants[turn % wants.length], next = () => { turn++; tries = 0; readAt = performance.now(); };
    inspectBusy = true;
    try {
      if (!l._feature.probe) { // started without previews: start again with them
        await again({ graph: l.graph, quality: options().quality }).then(() => { if (range) live()?.setTimeline({ range }); }).catch(() => {});
        return;
      }
      // (a picture whose kernels did not build has no outputs to read: say so instead of failing on them)
      if (!l.probes) { next(); send('inspected', { node: want.node, out: want.out, error: 'Nothing is drawn: the kernels did not build (see the message on the picture).' }); return; }
      if (l._feature.types?.(want.node, want.out)?.type === 'mesh') { await lookMesh(l, want, next); return; }
      const index = l.probes.findIndex(([id, out]) => id === want.node && out === want.out);
      const type = index >= 0 ? l._feature.types(want.node, want.out) : null;
      if (index < 0) { next(); send('inspected', { node: want.node, out: want.out, missing: true }); return; }
      l.inspect(index);
      const r = await l.readProbe(type.type === 'value');
      if (!r) { if (++tries > 20) next(); return; } // not drawn yet; one that never is does not hold up the others
      next();
      if (!wants.includes(want)) return;
      const { data } = r;
      if (r.points?.fromMesh && !l.graph?.groupLook) { grouping = true; await again({ graph: lookOf(l.graph), quality: options().quality }).then(() => { if (range) live()?.setTimeline({ range }); }).catch(() => {}); return; }
      if (r.points) { // a table: a row of 24 numbers for every point, as the kernels have them (lengths in cells of "cell" pixels)
        const msg = { node: want.node, out: want.out, type: 'points', label: type.label || null, frame: r.frame, paused: l.st.paused, page: [pane.w, pane.h], cell: r.cell, points: { ...r.points, data } };
        window.parent.postMessage({ bbopsLive: 'inspected', ...msg }, origin, [data.buffer]);
        return;
      }
      const msg = { ...summary(want, type, r), frame: l.shown(), paused: l.st.paused, page: [pane.w, pane.h], precision: 'float32' };
      window.parent.postMessage({ bbopsLive: 'inspected', ...msg }, origin, msg.picture ? [msg.picture.data.buffer] : []);
    } catch (err) {
      next();
      send('inspected', { node: want.node, out: want.out, error: String(err.message || err) });
    } finally { inspectBusy = false; }
  }
  setInterval(inspectTick, 50);
  // A grid of numbers in short: lowest, highest and mean per channel, how many are not finite, and a small picture.
  function summary(want, type, { w, h, data }) {
      const n = w * h;
      const lo = [Infinity, Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity, -Infinity], sum = [0, 0, 0, 0];
      let bad = 0, len = [Infinity, -Infinity];
      for (let i = 0; i < n; i++) {
        let finite = true;
        for (let k = 0; k < 4; k++) {
          const v = data[i * 4 + k];
          if (!Number.isFinite(v) || Math.abs(v) > 1e8) { finite = false; continue; } // 1e9: "not reached"
          if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; sum[k] += v;
        }
        if (!finite) bad++;
        else if (type.type === 'vector') { const m = Math.hypot(data[i * 4], data[i * 4 + 1]); if (m < len[0]) len[0] = m; if (m > len[1]) len[1] = m; }
      }
      const ok = n - bad;
      const stride = Math.max(1, Math.ceil(Math.max(w, h) / FIELD));
      const pw = Math.ceil(w / stride), ph = Math.ceil(h / stride);
      let picture = null;
      if (n > 1) {
        picture = new Float32Array(pw * ph * 4);
        for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) picture.set(data.subarray((y * stride * w + x * stride) * 4, (y * stride * w + x * stride) * 4 + 4), (y * pw + x) * 4);
      }
      return {
        node: want.node, out: want.out, type: type.type, label: type.label || null,
        cells: [w, h], scale: stride * 4, // one number of the picture is this many cells of the page
        lo, hi, mean: sum.map((v) => (ok ? v / ok : 0)), bad, total: n, length: type.type === 'vector' ? len : null,
        value: n === 1 ? data[0] : null, picture: picture ? { w: pw, h: ph, data: picture } : null,
      };
  }
  // Several outputs of one step, for the summary of a node and the probe on the picture (studio/now.js). at: a place,
  // in parts of the page; every output says what it is there. full: also its picture and how its numbers are spread.
  // pair: the first two are what goes into a node and what comes out of it: on one scale, and how much of it was cut off.
  let set = null, setBusy = false, setAt = 0, setSig = '', got = null; // got: what was read last, to answer for another place at once
  const spotOf = (r, { w, h, data }, at) => { const k = [0, 1].map((i) => Math.max(0, Math.min((i ? h : w) - 1, Math.floor(at[i] * r.page[i] / r.cell)))); return [...data.subarray((k[1] * w + k[0]) * 4, (k[1] * w + k[0]) * 4 + 4)]; };
  const spots = () => got && set.at ? got.r.list.map((g) => g && spotOf(got.r, g, set.at)) : null;
  async function togetherTick() {
    const l = live();
    if (!set?.list.length || setBusy || inspectBusy || late || !l?.graph || performance.now() - setAt < (set.at ? 95 : 190)) return;
    const mine = set, sig = `${l.st.drawn} ${l.st.frame} ${mounting}`;
    if (l.st.paused && sig === setSig) return; // nothing was drawn since
    setBusy = true;
    try {
      if (!l._feature.probe) { inspectBusy = true; try { await again({ graph: l.graph, quality: options().quality }).then(() => { if (range) live()?.setTimeline({ range }); }); } finally { inspectBusy = false; } return; }
      const index = mine.list.map(({ node, out }) => l.probes.findIndex(([id, o]) => id === node && o === out)), known = index.filter((i) => i >= 0);
      const types = mine.list.map((w, k) => (index[k] >= 0 ? l._feature.types(w.node, w.out) : null));
      const r = known.length ? await l.readTogether(known) : { frame: l.shown(), list: [] };
      if (!r || mine !== set) return; // not built yet, or something else is asked for by now
      setAt = performance.now(); setSig = sig;
      r.list = index.map((i) => (i >= 0 ? r.list[known.indexOf(i)] : null));
      got = { r };
      const items = mine.list.map((w, k) => (!r.list[k] ? { node: w.node, out: w.out, missing: true } : w.full ? summary(w, types[k], r.list[k]) : { node: w.node, out: w.out, type: types[k].type, label: types[k].label || null }));
      const clip = mine.pair && r.list[0] && r.list[1] && types[0].type === types[1].type ? clipped(r.list[0].data, r.list[1].data, types[0].type) : null;
      const full = items.filter((m) => m.picture), sizes = full.map((m) => spanOf(m)), axis = full.length && axisOf(Math.min(...sizes.map((s) => s[0])), Math.max(...sizes.map((s) => s[1])));
      items.forEach((m, k) => { if (m.picture) m.bars = barsOf(r.list[k].data, m.type, axis); });
      const values = spots(); items.forEach((m, k) => { m.at = values?.[k] || null; });
      window.parent.postMessage({ bbopsLive: 'together', frame: r.frame, paused: l.st.paused, at: mine.at, items, clip, axis: axis || null }, origin, full.map((m) => m.picture.data.buffer));
    } catch { /* started again in the meantime */ } finally { setBusy = false; }
  }
  setInterval(togetherTick, 25);
  // What the Directors and Events did (graph/director.js): the state each one is in, the cue that fired last, the
  // steps they fired, for the States view, the wires that flash and the ticks on the timeline. Sent when it changed.
  let signalsSig = '', stopsAsked = [], stoppedSeen = null, varsSig = '';
  setInterval(() => {
    const l = live(), d = l?._directors;
    // (the values of the project as they are now, graph/vars.js: for the Values view)
    const vars = l?.vars?.() || {}, vs = JSON.stringify(vars);
    if (vs !== varsSig) { varsSig = vs; send('vars', { values: vars }); }
    // (a graph that was built again keeps the stops the studio asked for; one that stopped says where)
    if (l && l.stops !== undefined && stopsAsked.length && !l.stopsAsked?.length) l.setStops(stopsAsked);
    if (l?.st.stopped && l.st.stopped !== stoppedSeen && l.st.stopped.held) { stoppedSeen = l.st.stopped; send('stopped', { ...l.st.stopped }); stats(); }
    // (and those inside the comps that Comp nodes show: each instance on its own time, instances.js)
    const comps = l?._instances?.signals() || null, any = comps && Object.keys(comps).length;
    if (!d && !any) { if (signalsSig) { signalsSig = ''; send('signals', { frame: 0, nodes: {} }); } return; }
    const frame = Math.max(0, l.shown()), nodes = d ? d.signals(frame) : {}, sig = JSON.stringify([nodes, comps]) + frame;
    if (sig === signalsSig) return;
    signalsSig = sig; send('signals', { frame, nodes, ...(any ? { comps } : null) });
  }, 66);
  const channels = { mono: [0], value: [0], color: [0, 1, 2] }; // a vector counts by its length
  const fine = (v) => Number.isFinite(v) && Math.abs(v) <= 1e8;
  const spanOf = (m) => (m.type === 'vector' ? m.length : [Math.min(...channels[m.type].map((k) => m.lo[k])), Math.max(...channels[m.type].map((k) => m.hi[k]))]);
  // Round ends for the scale, so it does not tremble while the picture moves.
  const axisOf = (lo, hi) => {
    if (!(hi >= lo)) return [0, 1];
    const span = hi - lo || Math.abs(hi) || 1, step = 10 ** Math.floor(Math.log10(span)) / (span / 10 ** Math.floor(Math.log10(span)) < 4 ? 5 : 2);
    const a = Math.floor(lo / step + 1e-4) * step, b = Math.ceil(hi / step - 1e-4) * step;
    return b > a ? [a, b] : [a - step, a + step];
  };
  const BARS = 48;
  function barsOf(data, type, [lo, hi]) {
    const rows = type === 'vector' ? [null] : channels[type], out = rows.map(() => new Array(BARS).fill(0)), k = BARS / (hi - lo);
    for (let i = 0; i < data.length; i += 4) rows.forEach((c, row) => {
      const v = c === null ? Math.hypot(data[i], data[i + 1]) : data[i + c];
      if (fine(v)) out[row][Math.max(0, Math.min(BARS - 1, Math.floor((v - lo) * k)))]++;
    });
    return out;
  }
  // Does this node cut off, and how much: everything that comes out is what went in, or lies on the lowest or highest
  // number that comes out. That says what a Clamp does, and any other node that does the same, from the numbers alone.
  function clipped(a, b, type) {
    if (type === 'vector') return null;
    const n = a.length / 4, cs = channels[type], own = (d, i, c) => (type === 'color' ? (d[i + 3] > 1e-4 ? d[i + c] / d[i + 3] : 0) : d[i + c]); // (a colour is kept times its A)
    let lo = Infinity, hi = -Infinity, low = 0, high = 0, all = 0;
    for (let i = 0; i < b.length; i += 4) for (const c of cs) { const v = own(b, i, c); if (fine(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }
    const near = Math.max(1e-6, Math.max(Math.abs(lo), Math.abs(hi)) * 1e-5);
    for (let i = 0; i < n * 4; i += 4) {
      let under = false, above = false, there = false;
      for (const c of cs) {
        const x = own(a, i, c), y = own(b, i, c);
        if (!Number.isFinite(x) || !fine(y)) continue;
        there = true;
        if (Math.abs(x - y) <= near) continue;
        if (x < y && y - lo <= near) under = true; else if (x > y && hi - y <= near) above = true; else return null; // it does something else
      }
      if (there) { all++; if (under) low++; else if (above) high++; }
    }
    return all && hi > lo ? { low: low / all, high: high / all, lo, hi } : null;
  }
  // What every Drive gives now, for the number beside its slider and its wave in the timeline.
  // While the Motion view is open (recording) it is asked at every picture, a few questions at a time.
  // Always read later (on WebGL2 a pixel buffer and a fence): the numbers are those of the frame they were asked at, and
  // reading them at once waited on the video card sixteen times a second (tools/editorcalm.mjs, 28 Dec 2026).
  let watching = 0, watchedAt = '', recording = false, askedAt = -1, askedWhen = 0;
  const look = async () => {
    const l = live();
    if (watching >= (recording ? 4 : 1) || !l?._feature?.watch || recording && askedAt === l.st.frame && performance.now() - askedWhen < 60) return;
    watching++; askedAt = l.st.frame; askedWhen = performance.now();
    try {
      const frame = l.shown(), values = await l.readWatch(recording || 'calm'), sig = frame + JSON.stringify(values);
      if (values && sig !== watchedAt) { watchedAt = sig; send('driven', { frame, values }); }
    } catch { /* started again in the meantime */ }
    watching--;
  };
  // Only the page knows what a Drive gives that listens to something (a sound, the mouse, a wire): those are read 16 times
  // a second. One on the clock alone the studio works out itself (driveAt in drive.js): then once a second is enough.
  // (Each reading costs a turn to the video card's process, also with a pixel buffer: tools/editorcalm.mjs, 28 Dec 2026.)
  const steady = new WeakMap(), lookedAt = { at: 0 };
  const onTheClock = (l) => {
    const f = l?._feature;
    if (!f?.watch) return false;
    if (!steady.has(f)) {
      const g = l.graph, nodes = g?.nodes || {}, into = new Set((g?.wires || []).map((w) => w.to[0])), drives = new Map();
      for (const [id, n] of Object.entries(nodes)) for (const [k, d] of Object.entries(n.drives || {})) drives.set(driveId(id, k), d);
      const known = (name) => {
        const base = name.endsWith('I') && !nodes[name] && !drives.has(name) ? name.slice(0, -1) : name;
        const d = drives.get(base) || (nodes[base]?.type === 'modulate' && !into.has(base) ? nodes[base].params || {} : null);
        return !!d && driveAt(d, 0, 4) !== null;
      };
      steady.set(f, f.watch.grids.every(({ list }) => list.every(known)));
    }
    return steady.get(f);
  };
  setInterval(() => { if (recording) return; const l = live(), now = performance.now(); if (onTheClock(l) && now - lookedAt.at < 1000) return; lookedAt.at = now; look(); }, 60);
  // A live Audio In: what it heard lately, ten times a second, for its wave on the node and the Audio view.
  document.addEventListener('bbops-live:midi', (e) => send('midi', e.detail));
  let liveAt = -1;
  setInterval(() => {
    const l = live(), got = l?.heardLately?.(300);
    if (!got || !Object.keys(got).length) return;
    const sig = Object.values(got).map((x) => x.k).join();
    if (sig === liveAt) return;
    liveAt = sig; send('livesound', { inputs: got });
  }, 100);
  const record = () => { if (!recording) return; look(); requestAnimationFrame(record); };

  let answered = false, begun = null; // answered: what runs is what the studio asked for, not what the page began with (begun)
  let mounting = 0, late = null; // late: numbers and keys that came while a graph was being built; the new one gets them too
  window.addEventListener('message', async (e) => {
    if (e.source !== window.parent || e.origin !== origin) return;
    const m = e.data, l = live();
    switch (m?.bbopsLive) {
      case 'hello': told = false; sendState(); roleSig = ''; soundSig = ''; stats(); break;
      case 'set': {
        if (late) Object.assign(late.params, m.params);
        // (a hand changes it: a lighter picture where a picture is slow, index.js. Only told when the studio wants it: a build
        // of the page's own, such as the governor's, starts with it on and never heard the studio's "off")
        l?.set(m.params || {}, !!late); if (held.lighter) l?.moved?.();
        break;
      }
      // The mouse over the empty space of a graph that lies over the picture: it moves the pointer of the work, as a
      // mouse over the picture itself would (x, y: 0 to 1 over the page). A drag stays the graph's.
      case 'hover': window.dispatchEvent(new PointerEvent('pointermove', { clientX: m.x * innerWidth, clientY: m.y * innerHeight, pointerType: 'mouse', isPrimary: true, bubbles: true })); break;
      // A click there: a press and, a few frames later, its release, so they are stamped on steps of their own.
      case 'click': {
        const at = { clientX: m.x * innerWidth, clientY: m.y * innerHeight, pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true, button: 0 };
        window.dispatchEvent(new PointerEvent('pointermove', at));
        window.dispatchEvent(new PointerEvent('pointerdown', { ...at, buttons: 1 }));
        setTimeout(() => window.dispatchEvent(new PointerEvent('pointerup', { ...at, buttons: 0 })), 60);
        break;
      }
      case 'acting': window.dispatchEvent(new Event('bbops-acted')); break; // (a hand on the studio: index.js waits with a build for the Web level)
      case 'navplain': plainNav = !!m.on; break; // the wheel without Alt dollies the camera (the studio, while it does not play)
      case 'still': l?.setStill(!!m.on); break;
      case 'work': if (m.open !== undefined) { held.open = !!m.open; l?.gate?.(held.open); } if (m.lock !== undefined) { held.lock = !!m.lock; l?.work?.({ lock: held.lock }); } if (m.settle) l?.work?.({ settle: true }); if (m.rest !== undefined) { held.rest = !!m.rest; l?.work?.({ rest: held.rest }); } if (m.hand !== undefined) { held.hand = !!m.hand; l?.work?.({ hand: held.hand }); } break; // (the Work Light of the workspace of a Model: key L holds it, index.js)
      case 'mask': l?.setDebugMask(!!m.on); break;
      case 'pause': if (late) late.paused = !!m.on; l?.setPaused(!!m.on); stats(); break;
      case 'stops': stopsAsked = Array.isArray(m.list) ? m.list : []; l?.setStops(stopsAsked); break; // (stop here: the clock stops on the step where it happens)
      case 'step': if (l?.st.paused) { await l.run(Math.max(1, m.n | 0)); stats(); } break;
      case 'seek': await seekTo(Math.max(0, m.frame | 0), !!m.live); break;
      case 'timeline': {
        if (late) late.timeline = { ...late.timeline, ...m, tracks: { ...late.timeline?.tracks, ...m.tracks }, late: { ...late.timeline?.late, ...m.late } };
        if (m.range !== undefined) range = m.range;
        l?.setTimeline(m);
        break;
      }
      // A Point Tracker or a Blob Tracker (core/pixeltrackers.js): track, stop, take, keep.
      case 'tracker': {
        if (m.what === 'stop') { tracking?.abort(); break; }
        if (!l?.track) break;
        try {
          if (m.what === 'take') { await l.take(m.id, true); stats(); break; }
          if (m.what === 'track') { tracking = new AbortController(); let told = 0; const text = await l.track(m.id, { signal: tracking.signal, progress: () => { if (performance.now() - told > 200) { told = performance.now(); stats(); } } }); send('tracked', { id: m.id, text }); }
          if (m.what === 'keep') send('tracked', { id: m.id, text: await l.take(m.id, false) });
        } catch (e) { send('tracked', { id: m.id, wrong: e.message }); }
        stats(); break;
      }
      case 'take': { const src = await l?.take?.(!!m.on); send('take', { id: m.id, on: !!m.on, src: m.on ? null : src }); soundSig = ''; break; }
      case 'meshfile': { try { const f = await l?.meshFile?.(m.id, m.ask || {}); send('meshfile', f ? { file: f } : { wrong: 'there is no Mesh Out with a mesh wired into it' }); } catch (e) { send('meshfile', { wrong: String(e?.message || e) }); } break; } // (Mesh Out: the mesh as a GLB or OBJ)
      // A take of everything from outside (core/take.js): on starts again from step 0, off gives what was kept.
      case 'takerec': {
        const r = await l?.recordTake?.(!!m.on);
        send('takerec', m.on ? { on: true, ok: !!r } : { on: false, ...(r || {}) }); stats(); break;
      }
      case 'record': { const was = recording; recording = !!m.on; if (recording && !was) record(); break; }
      case 'previews': wantThumbs = !!m.on; if (m.again || !m.on) thumbKey = ''; break;
      case 'format': options().format = m.format; l?.setFormat?.(m.format); break;
      case 'masks': wantMasks = !!m.on; masksSig = ''; if (wantMasks && !masksRaf) masksRaf = requestAnimationFrame(tellMasks); break;
      case 'timing': wantTimes = !!m.on; stats(); break;
      case 'lighter': held.lighter = m.on !== false; l?.lighter?.(held.lighter); break; // (handLight alone, index.js: tests)
      // (the switch above the picture, Viewport / Auto / Full: viewport.js and index.js viewMode; Full also ends the lighter
      // picture of a hand, which Auto and Viewport keep)
      case 'viewport': held.viewport = ['viewport', 'full'].includes(m.mode) ? m.mode : 'auto'; held.lighter = held.viewport !== 'full'; l?.viewMode?.(held.viewport); break;
      case 'inspect':
        wants = (m.list || (m.node ? [m] : [])).map(({ node, out }) => wants.find((w) => w.node === node && w.out === out) || { node, out });
        readAt = 0;
        if (looking && !wants.some((w) => w.node === looking[0] && w.out === looking[1])) looking = null;
        if (!wants.length) grouping = false; // (the pass stays in the graph until the next one: it is not drawn)
        if (!wants.length) l?.inspect?.(-1); // (a picture that did not build has no inspect)
        break;
      case 'together': {
        const list = (m.list || []).map(({ node, out, full }) => ({ node, out, full: !!full })), same = set && JSON.stringify([list, !!m.pair]) === JSON.stringify([set.list, set.pair]);
        if (!same) { set = { list, at: m.at || null, pair: !!m.pair }; setSig = ''; setAt = 0; got = null; break; }
        set.at = m.at || null; // only the place moved: what was read last knows it too
        if (got && set.at) send('spot', { frame: got.r.frame, at: set.at, values: spots() });
        break;
      }
      case 'pulse': if (roleEls[m.index]) l?.pulse(roleEls[m.index]); break;
      case 'highlight': highlight(m.index, m.scroll); break;
      case 'mount': {
        // Start again from what the page asked for, with the studio's choice
        // of feature, quality and parameters on top. The preset file is not
        // read again: the studio now holds the values.
        const own = typeof options().feature === 'object' ? options().feature : null;
        const feature = own && own.name === m.feature ? own : m.feature;
        const id = ++mounting;
        late = { params: {}, timeline: null };
        range = playRange(m.graph);
        if (!answered) begun = l;
        try {
          // A graph that was built again while the clock ran (frame, no seek)
          // keeps what its blocks and solvers held.
          const keep = !!m.graph && m.frame !== undefined && m.seek === undefined;
          const ran = keep && !!live()?.graph;
          await again({ feature, work: m.work || undefined, held: !!m.held, poster: m.poster || undefined, graph: lookOf(m.graph) || undefined, comps: m.comps || undefined, look: m.look || undefined, seed: m.seed || undefined, fresh: false, ...('format' in m ? { format: m.format } : null), quality: m.quality, proxy: (proxied = !!m.proxy), params: m.params || {}, keep, was: m.was, floor: !!m.floor, awake: m.awake || [], gently: !!m.gently,
            stale: () => id !== mounting }); // a newer graph came while this one waited or was built: only that one is built
          const was = ran && live() ? live().st.from : null; // the step it really was at when it went: it ran on while this one was built
          if (id === mounting) {
            const p = late; late = null;
            if (Object.keys(p.params).length) live()?.set(p.params, true);
            if (p.timeline) live()?.setTimeline(p.timeline);
            if (p.paused !== undefined) live()?.setPaused(p.paused);
          }
          if (id === mounting && m.seek > 0 && live()) await forward(live(), (m.seek | 0) + 1);
          // The graph was built again while the clock ran: carry on from that
          // time, so nothing jumps back to time 0.
          // A paused graph without memory takes one step for its first picture: that step ends where it was, and
          // the studio hears it at once, so a key that is put down right after it lands on the same frame.
          else if (id === mounting && (was ?? m.frame) > 0 && live()) { // (was: steps, m.frame: the picture that was there)
            const l = live(), f = was ?? (m.frame | 0) + 1;
            if (l.stateless && l.st.paused && !l.st.settled) { l.st.frame = f - 1; await l.run(1); } else l.st.frame = f;
            if (live() === l) stats();
          }
          // Last, when it stands at its step: before that it would be on its way to the start of the range.
          if (id === mounting && range) live()?.setTimeline({ range });
        } catch (err) {
          if (id === mounting) late = null;
          if (id === mounting) send('error', { message: String(err.message || err), nodes: err.nodes, running: !!live() && live().st.backend !== 'none' }); // running: what ran before still does
        }
        break; // "bbops-live:ready" sends the new state
      }
    }
  });
  // A file dragged over the page would be dropped on the page. Tell the
  // studio, so it can catch the drop itself (a preset file from the explorer).
  // The studio says when a plain wheel is for the camera too: in a graph with a camera to look through, while it does not
  // play (Play gives the work the wheel).
  let plainNav = false;
  // Looking through a Camera as in Houdini and Maya: Alt + left drag tumbles, Alt + middle drag pans,
  // Alt + right drag (or the wheel with Alt) dollies. The page only reports the drag; the studio knows
  // which Camera it is for and writes its parameters.
  {
    let nav = null;
    // (cx, cy: where the mouse is on the page, for the view camera of the studio, which turns around what is under it)
    const sendNav = (phase, e, extra) => send('nav', { phase, button: nav?.button, dx: nav ? e.clientX - nav.x : 0, dy: nav ? e.clientY - nav.y : 0, h: innerHeight, cx: nav ? nav.x : e.clientX, cy: nav ? nav.y : e.clientY, shift: e.shiftKey, ...extra });
    window.addEventListener('pointerdown', (e) => {
      if (!e.altKey) return;
      e.preventDefault(); e.stopPropagation();
      nav = { button: e.button, x: e.clientX, y: e.clientY };
      try { document.documentElement.setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ }
      sendNav('start', e);
    }, true);
    window.addEventListener('pointermove', (e) => { if (nav) { e.stopPropagation(); sendNav('move', e); } }, true);
    const stop = (e) => { if (!nav) return; e.stopPropagation(); sendNav('end', e); nav = null; };
    window.addEventListener('pointerup', stop, true); window.addEventListener('pointercancel', stop, true);
    window.addEventListener('contextmenu', (e) => { if (e.altKey || nav) e.preventDefault(); }, true);
    // A pinch on a trackpad comes as the wheel with Ctrl: it dollies too, and the browser does not zoom the page for it
    // (in Play the work hears it as the wheel: a Camera hand). Two fingers sideways (deltaX) turn. The studio tells a mouse
    // wheel from two fingers on a trackpad (they turn the view camera, viewcam.js); cx, cy: where the mouse is.
    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey) e.preventDefault();
      if (!e.altKey && !plainNav) return;
      e.preventDefault(); send('nav', { phase: 'wheel', deltaY: e.deltaY, deltaX: e.deltaX, pinch: e.ctrlKey, line: e.deltaMode === 1, deltaMode: e.deltaMode, shift: e.shiftKey, alt: e.altKey, h: innerHeight, cx: e.clientX, cy: e.clientY });
    }, { capture: true, passive: false });
  }

  window.addEventListener('dragenter', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) send('drag'); });
  // The page (or the studio) mounted again: tell the studio what runs now.
  document.addEventListener('bbops-live:ready', (e) => { if (late && e.detail !== begun) answered = true; sendState(); });
  setInterval(stats, 500);
  // The start and the end of such an unseen stretch are told at once, so the line does not run on meanwhile.
  let wasCatching = null;
  setInterval(() => { const c = live()?.st.catching ?? null; if (c !== wasCatching) { wasCatching = c; stats(); } }, 50);
  sendState();
  roleSig = ''; stats();
}
