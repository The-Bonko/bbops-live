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

import { DT, P_COUNT, compile, packCommon } from './core/dialect.js';
import { readRoles, signatures, createMask, pageIsLight } from './core/roles.js';
import { createInput } from './core/input.js';
import { flow } from './features/flow.js';
import { smoke } from './features/smoke.js';
import { spread } from './features/spread.js';

export const CONTRACT = '0.1'; // version of the roles contract in ROLES.md
export const features = { flow, smoke, spread };

const SETTLE_AGAIN = 150; // simulation steps before a new still image after a layout change
const backends = {
  webgpu: () => import('./core/webgpu.js'),
  webgl2: () => import('./core/webgl2.js'),
};

let current = null;

const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
function setParam(opt, k, v) {
  if (!(k in opt)) { console.warn(`bbops live: unknown parameter "${k}"`); return false; }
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
//   feature    'flow' | 'smoke' | 'spread', or a feature object      ('flow')
//   quality    'auto' | 'low' | 'high' | 'ultra'                      ('auto')
//   params     numbers and colours of the feature, by name
//   layer      'behind' (under the content) | 'front' (over it)       ('behind')
//   tone       'auto' | 'dark' | 'light': draw as light or as ink     ('auto')
//   backend    'auto' | 'webgpu' | 'webgl2' | 'none'                  ('auto')
//   still      true: always a still image
//   paused     true: no frames until run() is called
//   urlParams  true: let ?q=, ?backend=, ?still=1 and feature parameters
//              in the address override the above (for testing)
export async function mount(options = {}) {
  if (current) current.destroy();
  const feature = typeof options.feature === 'object' ? options.feature : features[options.feature || 'flow'];
  if (!feature) throw new Error(`bbops live: no feature "${options.feature}" (there is ${Object.keys(features).join(', ')})`);

  const qs = new URLSearchParams(options.urlParams ? location.search : '');
  const coarse = matchMedia('(pointer: coarse)').matches;
  let qName = qs.get('q') || options.quality || 'auto';
  if (!feature.quality[qName]) qName = coarse ? 'low' : 'high';
  const tone = options.tone === 'dark' || options.tone === 'light' ? options.tone : (pageIsLight() ? 'light' : 'dark');
  const opt = { ...feature.quality[qName], ...feature.look, ...(tone === 'light' ? feature.lookOnLight : null) };
  for (const [k, v] of Object.entries(options.params || {})) setParam(opt, k, v);
  for (const k of Object.keys(opt)) if (qs.has(k)) setParam(opt, k, qs.get(k));

  const st = {
    feature: feature.name, quality: qName, tone, opt, backend: 'loading', adapter: '', tried: [],
    mode: qs.get('mode') === 'boxes' ? 'boxes' : 'auto',
    still: false, stillWhy: '', settled: false,
    activeN: 0, targetN: 0, drops: 0, govNote: '',
    frame: 0, gridW: 1, gridH: 1, renderW: 0, renderH: 0,
    maskMs: 0, maskBuilds: 0, letterEls: 0, fontErr: { words: 0, mean: 0, max: 0 },
    debugMask: false, frameTimes: [], steps: [],
  };
  const root = document.documentElement;
  // The whole API exists from the start and does nothing until a backend
  // runs, so a page never has to ask whether there is a GPU before it calls.
  const noAudio = { mic: async () => false, element: () => false, stop() {} };
  const api = {
    contract: CONTRACT, feature: feature.name, backend: 'none', st, opt, audio: noAudio,
    set() {}, setStill() {}, pulse() {}, setMode() {}, setDebugMask() {},
    async run() {}, async checksum() { return ''; }, destroy() {},
  };
  current = api;
  window.bbopsLive = api;

  await document.fonts.ready;
  const prog = compile(feature, opt);
  const want = qs.get('backend') || options.backend || 'auto';
  let backend = null, canvas = null;
  for (const name of want === 'auto' ? ['webgpu', 'webgl2'] : [want]) {
    if (!backends[name]) continue;
    const c = document.createElement('canvas');
    try {
      const { create } = await backends[name]();
      backend = await create(c, prog, opt); canvas = c;
      break;
    } catch (e) {
      st.tried.push(`${name}: ${e.message}`);
    }
  }
  if (current !== api) { backend?.destroy(); return api; } // replaced while loading
  if (!backend) {
    root.classList.add('live-none');
    st.backend = 'none';
    api.destroy = () => { root.classList.remove('live-none'); if (current === api) current = null; };
    document.dispatchEvent(new CustomEvent('bbops-live:ready', { detail: api }));
    return api;
  }

  // ---------------------------------------------------------------- canvas
  const front = options.layer === 'front';
  canvas.className = 'bbops-live';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%',
    zIndex: front ? '2147483000' : '-1', pointerEvents: 'none', opacity: '0', transition: 'opacity 0.8s ease' });
  document.body.prepend(canvas);
  root.classList.add('live-on');
  st.backend = backend.name; st.adapter = backend.adapterName;
  st.activeN = st.targetN = backend.N;

  const off = [];
  const on = (target, type, fn, o) => { target.addEventListener(type, fn, o); off.push(() => target.removeEventListener(type, fn, o)); };
  let dead = false;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (options.still || qs.has('still')) { st.still = true; st.stillWhy = 'requested'; }
  else if (reduce.matches) { st.still = true; st.stillWhy = 'reduced motion'; }
  on(reduce, 'change', () => api.setStill(reduce.matches, 'reduced motion'));

  const mask = createMask();
  const input = createInput();
  let scene = { lamp: null, sources: [] };
  let pulses = input.pulses, levels = input.audio.level, lastItems = [];

  function buildMask(items) {
    const cell = opt.cell;
    const gw = Math.ceil(innerWidth / cell), gh = Math.ceil(innerHeight / cell);
    backend.ensureGrid(gw, gh);
    scene = mask.build(items, cell, backend.allocW, backend.allocH, st.mode);
    backend.uploadMask(mask.canvas, gw, gh);
    st.gridW = gw; st.gridH = gh;
    st.letterEls = mask.stats.letterEls; st.fontErr = mask.stats.fontErr;
  }

  // ----------------------------------------------------------- one frame
  let pendingShift = 0;
  const pool = Array.from({ length: backend.maxSteps }, () => new Float32Array(P_COUNT * 4));

  // steps simulation steps of dt seconds. dt = 0 only shifts (scrolling).
  function simFrame(steps, dt, present) {
    const dpr = Math.min(devicePixelRatio || 1, opt.maxDpr);
    const rw = Math.max(1, Math.round(innerWidth * dpr * opt.scale));
    const rh = Math.max(1, Math.round(innerHeight * dpr * opt.scale));
    const n = backend.N ? Math.max(1, Math.round(st.activeN)) : 0;
    const params = [];
    for (let s = 0; s < Math.max(steps, 1); s++) {
      const U = packCommon(pool[s], {
        cell: opt.cell, dt, gridW: st.gridW, gridH: st.gridH,
        frame: st.frame + (dt > 0 ? s : 0), activeN: n, totalN: backend.N,
        viewW: innerWidth, viewH: innerHeight, rw, rh,
        shiftX: 0, shiftY: s === 0 && steps > 0 ? -pendingShift : 0,
        debugMask: st.debugMask, lamp: scene.lamp, sources: scene.sources,
        pointer: input.pointer, scrollVel: input.scrollVel, audio: levels, pulses,
        scrollX, scrollY, ink: tone === 'light' ? 1 : 0,
      });
      prog.lay.pack(U, opt, opt.cell);
      params.push(U);
    }
    if (steps > 0) pendingShift = 0;
    backend.frame({ params, run: feature.plan({ steps, present, o: opt }), gridW: st.gridW, gridH: st.gridH, activeN: n, rw, rh });
    if (dt > 0) st.frame += steps;
    st.renderW = rw; st.renderH = rh;
    if (present && canvas.style.opacity !== '1') canvas.style.opacity = '1';
  }

  // ------------------------------------------------------------ governor
  // If the device cannot hold 60, first fewer particles. If that no longer
  // helps and it stays under 30 fps, a still image.
  const gov = { win: [], seen: 0, base: 0, slow: 0, off: qs.has('nogov') || options.governor === false, floor: backend.N * 0.25 };
  function govern(ms) {
    if (gov.off || (manual && !manualGoverned) || !(ms > 0) || ms > 250) return;
    if (++gov.seen <= 45) return; // start-up does not count
    gov.win.push(ms);
    if (gov.win.length < 90) return;
    const avg = gov.win.reduce((a, b) => a + b, 0) / gov.win.length;
    gov.win.length = 0;
    if (avg <= 21) { gov.slow = 0; return; }
    if (!gov.base) gov.base = avg; // this slow at full quality
    if (backend.N && st.targetN > gov.floor) {
      st.targetN = Math.max(gov.floor, st.targetN * 0.7); st.drops++;
    } else if (avg > 34) {
      if (++gov.slow >= 2) api.setStill(true, 'too slow');
    } else if (backend.N && avg > gov.base * 0.9) {
      // Fewer particles made no difference: the display or the browser caps
      // the fps (power saving, for example). Turn everything back on.
      st.targetN = backend.N; gov.off = true; st.govNote = 'fps capped by the device';
    }
  }

  // ---------------------------------------------------------------- loop
  let sigView = '', sigDoc = '', lastNow = 0, acc = 0, redraw = false;
  let settle = 0, scrolledAt = 0, scheduled = false, manual = false, manualGoverned = false;
  const schedule = () => { if (!scheduled && !manual && !dead) { scheduled = true; requestAnimationFrame(tick); } };

  function tick(now) {
    scheduled = false;
    if (dead || backend.lost) return;
    const elapsed = lastNow ? Math.min((now - lastNow) / 1000, 0.1) : DT;
    const dy = input.sample(st.still ? DT : elapsed);
    if (dy) { pendingShift += dy; scrolledAt = now; }
    const items = lastItems = readRoles();
    const sig = signatures(items, st.mode);
    const maskChanged = sig.view !== sigView, layoutChanged = sig.doc !== sigDoc;
    if (maskChanged) {
      const t0 = performance.now();
      buildMask(items);
      st.maskMs = performance.now() - t0; st.maskBuilds++;
      sigView = sig.view; sigDoc = sig.doc;
    }
    pulses = input.updatePulses(items, st.frame, opt.cell);
    levels = input.readAudio();
    feature.observe?.({ backend, items, pulses, st, opt, DT });

    if (!st.still) {
      if (lastNow) { govern(now - lastNow); st.frameTimes.push(now - lastNow); if (st.frameTimes.length > 600) st.frameTimes.shift(); }
      lastNow = now; acc += elapsed;
      let steps = 0;
      while (acc >= DT && steps < 4) { acc -= DT; steps++; }
      if (steps === 4) acc = Math.min(acc, DT);
      st.activeN += (st.targetN - st.activeN) * 0.05;
      simFrame(steps, DT, true);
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
      const n = Math.min(settle, 8);
      settle -= n;
      simFrame(n, DT, settle === 0);
      if (settle === 0) st.settled = true;
      schedule();
    } else if (dy || maskChanged || redraw) {
      redraw = false;
      simFrame(dy ? 1 : 0, 0, true);
    }
    if (scrolledAt) schedule();
  }
  // No rAF runs in a still image. Check now and then that the layout still fits.
  const watch = setInterval(() => { if (st.still) schedule(); }, 250);
  on(window, 'resize', schedule);
  on(window, 'scroll', schedule, { passive: true });

  // The GPU can take the context away (driver reset, too many tabs). Start
  // again once; if that fails too, the page carries on without the layer.
  backend.onLost = () => {
    const retry = (options._retry || 0) + 1;
    api.destroy();
    if (retry <= 2) setTimeout(() => mount({ ...options, _retry: retry }), 800);
  };

  // ----------------------------------------------------------------- api
  Object.assign(api, {
    backend: backend.name,
    audio: input.api,
    // Change numbers and colours of the feature while it runs.
    set(params) {
      for (const [k, v] of Object.entries(params)) {
        if (['particles', 'cell', 'scale', 'maxDpr'].includes(k)) console.warn(`bbops live: "${k}" needs a new mount()`);
        else setParam(opt, k, v);
      }
      redraw = true; schedule();
    },
    setStill(still, why = 'requested') {
      st.still = still; st.stillWhy = still ? why : '';
      root.classList.toggle('live-still', still);
      if (!still) { gov.off = gov.off || why === 'requested'; }
      redraw = true; schedule();
    },
    // Fire a trigger by hand: the element must have data-live="trigger".
    pulse(el) { input.fire(el); schedule(); },
    // For testing: obstacles as boxes instead of letters, and the mask on screen.
    setMode(mode) { st.mode = mode; sigView = ''; redraw = true; schedule(); },
    setDebugMask(show) { st.debugMask = show; redraw = true; schedule(); },
    // n frames by hand, for a hidden tab where rAF stands still, for
    // measurements and for offline rendering: time is then fixed, so every
    // run is the same. governed = true lets the governor watch, to test it
    // with a simulated slow device.
    async run(n, msPerFrame = 1000 / 60, governed = false) {
      manual = true; manualGoverned = governed;
      let t = lastNow || 1000;
      for (let i = 0; i < n && !dead; i++) { t += msPerFrame; tick(t); await backend.done(); }
      manual = false;
    },
    // Checksum over the whole state: two equal runs give the same number.
    async checksum() {
      const u = await backend.readState(feature.state);
      let h = 2166136261;
      for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619);
      return (h >>> 0).toString(16).padStart(8, '0');
    },
    destroy() {
      if (dead) return;
      dead = true;
      clearInterval(watch);
      off.forEach((f) => f());
      input.destroy();
      backend.destroy();
      canvas.remove();
      root.classList.remove('live-on', 'live-still', 'live-audio');
      if (current === api) current = null;
    },
  });
  root.classList.toggle('live-still', st.still);
  if (!front) warnIfHidden();
  if (!options.paused && !qs.has('paused')) schedule();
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
