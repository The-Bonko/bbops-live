// bbops live — phase 1: the small script in the page.
//
// The page gives elements a role: data-live="obstacle | source | light |
// target" (several roles per element are fine, separated by spaces). Every
// frame this script measures where those elements are, draws a mask of them
// and hands it to the simulation. The text itself stays plain HTML above the
// canvas.
//
// Fallback order:
//   1. WebGPU
//   2. WebGL2, with the same kernels
//   3. nothing: the page just keeps working, <html> gets class "live-none"
// With reduced motion (prefers-reduced-motion), or when the device cannot
// keep up, it becomes a still image that still follows the layout.

import { DT, PRESETS, LOOK, packParams } from './kernels.js';

const qs = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer: coarse)').matches;
const qName = PRESETS[qs.get('q')] ? qs.get('q') : (coarse ? 'low' : 'high');
const opt = { ...PRESETS[qName], ...LOOK };
for (const k of Object.keys(opt)) if (qs.has(k)) opt[k] = parseFloat(qs.get(k));

const SETTLE_FIRST = 540;  // simulation steps before the first still image (9 s)
const SETTLE_AGAIN = 150;  // and after a layout change
const LETTER_MIN_CELLS = 8; // text smaller than this many cells becomes a box
const PAD = 3;             // css px margin around obstacles

const st = {
  quality: qName, opt, backend: 'loading', adapter: '', tried: [],
  mode: qs.get('mode') === 'boxes' ? 'boxes' : 'auto',
  still: false, stillWhy: '', settled: false,
  activeN: 0, targetN: 0, drops: 0, govNote: '',
  frame: 0, gridW: 1, gridH: 1, renderW: 0, renderH: 0,
  maskMs: 0, maskBuilds: 0, letterEls: 0, fontErr: { words: 0, mean: 0, max: 0 },
  debugMask: false, frameTimes: [], steps: [],
};
let resolveReady;
const api = window.bbopsLive = { st, ready: new Promise((r) => { resolveReady = r; }) };

// ---------------------------------------------------------------- backend
async function pickBackend() {
  const want = qs.get('backend');
  for (const name of want ? [want] : ['webgpu', 'webgl2']) {
    if (name !== 'webgpu' && name !== 'webgl2') continue;
    const canvas = document.createElement('canvas');
    try {
      const { create } = await import(`./${name}.js`);
      return { backend: await create(canvas, opt), canvas };
    } catch (e) {
      st.tried.push(`${name}: ${e.message}`);
    }
  }
  return {};
}

await document.fonts.ready;
const { backend, canvas } = await pickBackend();
if (!backend) {
  document.documentElement.classList.add('live-none');
  st.backend = 'none';
  resolveReady(api);
} else {
  start(backend, canvas);
}

function start(backend, canvas) {
  canvas.id = 'live';
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%',
    zIndex: '0', pointerEvents: 'none', opacity: '0', transition: 'opacity 0.8s ease' });
  document.body.prepend(canvas);
  document.documentElement.classList.add('live-on');
  st.backend = backend.name; st.adapter = backend.adapterName;
  st.activeN = st.targetN = backend.N;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (qs.has('still')) { st.still = true; st.stillWhy = 'requested'; }
  else if (reduce.matches) { st.still = true; st.stillWhy = 'reduced motion'; }
  reduce.addEventListener('change', () => api.setStill(reduce.matches, 'reduced motion'));

  // ------------------------------------------------------------- roles
  function readRoles() {
    return [...document.querySelectorAll('[data-live]')].map((el) => ({
      el, roles: new Set(el.dataset.live.trim().split(/\s+/)), r: el.getBoundingClientRect(),
    }));
  }
  // Two signatures: where everything is in the viewport (decides the mask)
  // and where in the document (decides whether the layout really changed).
  function signatures(items) {
    let view = innerWidth + 'x' + innerHeight + st.mode, doc = view;
    for (const { r } of items) {
      const size = ',' + r.width.toFixed(1) + ',' + r.height.toFixed(1);
      view += '|' + r.left.toFixed(1) + ',' + r.top.toFixed(1) + size;
      doc += '|' + (r.left + scrollX).toFixed(0) + ',' + (r.top + scrollY).toFixed(0) + size;
    }
    return { view, doc };
  }
  const hasBackground = (cs) => cs.backgroundImage !== 'none' || !/rgba\(.*,\s*0\)$|transparent/.test(cs.backgroundColor);

  // ------------------------------------------------------------- mask
  const maskCanvas = document.createElement('canvas');
  const range = document.createRange();
  let scene = { lamp: null, sources: [] };

  // Letters as obstacle: redraw every word in the font of the page.
  function drawLetters(ctx, el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const cs = getComputedStyle(node.parentElement);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      const asc = ctx.measureText('Hg').fontBoundingBoxAscent;
      for (const m of node.textContent.matchAll(/\S+/g)) {
        range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
        const r = range.getClientRects()[0];
        if (!r) continue;
        const word = cs.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0];
        ctx.fillText(word, r.left, r.top + asc);
        ctx.strokeText(word, r.left, r.top + asc);
        const err = Math.abs(ctx.measureText(word).width - r.width);
        st.fontErr.words++; st.fontErr.mean += err; st.fontErr.max = Math.max(st.fontErr.max, err);
      }
    }
  }

  function buildMask(items) {
    const cell = opt.cell;
    const gw = Math.ceil(innerWidth / cell), gh = Math.ceil(innerHeight / cell);
    backend.ensureGrid(gw, gh, Math.max(2, opt.nearPx / cell));
    if (maskCanvas.width !== backend.allocW || maskCanvas.height !== backend.allocH) {
      maskCanvas.width = backend.allocW; maskCanvas.height = backend.allocH;
    }
    const ctx = maskCanvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
    ctx.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.textBaseline = 'alphabetic';
    st.fontErr = { words: 0, mean: 0, max: 0 }; st.letterEls = 0;

    const sources = [];
    let lamp = null;
    const g = (r) => [r.left / cell, r.top / cell, r.right / cell, r.bottom / cell];
    for (const { el, roles, r } of items) {
      if ((r.bottom < 0 || r.top > innerHeight) && !roles.has('light')) continue;
      if (roles.has('target')) { ctx.fillStyle = '#00ff00'; ctx.fillRect(r.left, r.top, r.width, r.height); }
      if (roles.has('obstacle')) {
        ctx.fillStyle = ctx.strokeStyle = '#ff0000';
        const cs = getComputedStyle(el);
        const letters = st.mode !== 'boxes' && !hasBackground(cs) && parseFloat(cs.fontSize) >= LETTER_MIN_CELLS * cell;
        if (letters) { ctx.lineWidth = PAD * 2; ctx.lineJoin = 'round'; drawLetters(ctx, el); st.letterEls++; }
        else ctx.fillRect(r.left - PAD, r.top - PAD, r.width + PAD * 2, r.height + PAD * 2);
      }
      if (roles.has('source')) sources.push(g(r));
      if (roles.has('light')) {
        lamp = { x: (r.left + r.width / 2) / cell, y: (r.top + r.height * 0.42) / cell,
                 r: Math.hypot(r.width, r.height) * 0.45 / cell, rect: g(r) };
      }
    }
    if (st.fontErr.words) st.fontErr.mean /= st.fontErr.words;
    backend.uploadMask(maskCanvas, gw, gh);
    st.gridW = gw; st.gridH = gh;
    scene = { lamp, sources };
  }

  // -------------------------------------------------------- one frame
  let pendingShift = 0;
  const pool = Array.from({ length: backend.maxSteps }, () => new Float32Array(64));

  // steps simulation steps of dt seconds. dt = 0 only shifts (scrolling).
  function simFrame(steps, dt, present) {
    const dpr = Math.min(devicePixelRatio || 1, opt.maxDpr);
    const rw = Math.max(1, Math.round(innerWidth * dpr * opt.scale));
    const rh = Math.max(1, Math.round(innerHeight * dpr * opt.scale));
    const n = Math.max(1, Math.round(st.activeN));
    const params = [];
    for (let s = 0; s < Math.max(steps, 1); s++) {
      params.push(packParams(pool[s], {
        ...opt, ...scene, dt, gridW: st.gridW, gridH: st.gridH, stride: backend.allocW,
        frame: st.frame + (dt > 0 ? s : 0), activeN: n,
        shiftY: s === 0 && steps > 0 ? -pendingShift / opt.cell : 0,
        rw, rh, viewW: innerWidth, viewH: innerHeight,
        pointSize: opt.pointSize * dpr * opt.scale,
        intensity: opt.intensity * backend.N / n, // fewer particles, same brightness
        debugMask: st.debugMask,
      }));
    }
    if (steps > 0) pendingShift = 0;
    backend.frame({ params, steps, gridW: st.gridW, gridH: st.gridH, activeN: n, iters: opt.iters, rw, rh, present });
    if (dt > 0) st.frame += steps;
    st.renderW = rw; st.renderH = rh;
    if (present && canvas.style.opacity !== '1') canvas.style.opacity = '1';
  }

  // ------------------------------------------------------- governor
  // If the device cannot hold 60, first fewer particles. If that no longer
  // helps and it stays under 30 fps, a still image.
  const gov = { win: [], seen: 0, base: 0, slow: 0, off: qs.has('nogov'), floor: backend.N * 0.25 };
  function govern(ms) {
    if (gov.off || (manual && !manualGoverned) || !(ms > 0) || ms > 250) return;
    if (++gov.seen <= 45) return; // start-up does not count
    gov.win.push(ms);
    if (gov.win.length < 90) return;
    const avg = gov.win.reduce((a, b) => a + b, 0) / gov.win.length;
    gov.win.length = 0;
    if (avg <= 21) { gov.slow = 0; return; }
    if (!gov.base) gov.base = avg; // this slow with all particles
    if (st.targetN > gov.floor) {
      st.targetN = Math.max(gov.floor, st.targetN * 0.7); st.drops++;
    } else if (avg > 34) {
      if (++gov.slow >= 2) api.setStill(true, 'too slow');
    } else if (avg > gov.base * 0.9) {
      // Fewer particles made no difference: the display or the browser caps
      // the fps (power saving, for example). Turn everything back on.
      st.targetN = backend.N; gov.off = true; st.govNote = 'fps capped by the device';
    }
  }

  // ------------------------------------------------------------ loop
  let sigView = '', sigDoc = '', lastScrollY = scrollY, lastNow = 0, acc = 0;
  let settle = 0, scrolledAt = 0, scheduled = false, manual = false, manualGoverned = false;
  const schedule = () => { if (!scheduled && !manual) { scheduled = true; requestAnimationFrame(tick); } };

  function tick(now) {
    scheduled = false;
    if (backend.lost) return;
    const dy = scrollY - lastScrollY;
    if (dy) { pendingShift += dy; lastScrollY = scrollY; scrolledAt = now; }
    const items = readRoles();
    const sig = signatures(items);
    const maskChanged = sig.view !== sigView, layoutChanged = sig.doc !== sigDoc;
    if (maskChanged) {
      const t0 = performance.now();
      buildMask(items);
      st.maskMs = performance.now() - t0; st.maskBuilds++;
      sigView = sig.view; sigDoc = sig.doc;
    }

    if (!st.still) {
      const el = lastNow ? Math.min((now - lastNow) / 1000, 0.1) : DT;
      if (lastNow) { govern(now - lastNow); st.frameTimes.push(now - lastNow); if (st.frameTimes.length > 600) st.frameTimes.shift(); }
      lastNow = now; acc += el;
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
    if (!st.settled) { if (!settle) settle = SETTLE_FIRST; }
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
  let redraw = false;
  // No rAF runs in a still image. Check now and then that the layout still fits.
  setInterval(() => { if (st.still) schedule(); }, 250);
  addEventListener('resize', schedule);
  addEventListener('scroll', schedule, { passive: true });
  if (!qs.has('paused')) schedule();

  // ------------------------------------------------------------ api
  Object.assign(api, {
    backendApi: backend,
    setStill(on, why = 'requested') {
      st.still = on; st.stillWhy = on ? why : '';
      if (!on) { gov.off = gov.off || why === 'requested'; }
      redraw = true; schedule();
    },
    setMode(mode) { st.mode = mode; sigView = ''; redraw = true; schedule(); },
    setDebugMask(on) { st.debugMask = on; redraw = true; schedule(); },
    // n frames by hand, for a hidden tab where rAF stands still, and for
    // measurements: time is then fixed, so every run is the same.
    // governed = true lets the governor watch, to test it with a simulated
    // slow device.
    async run(n, msPerFrame = 1000 / 60, governed = false) {
      manual = true; manualGoverned = governed;
      let t = lastNow || 1000;
      for (let i = 0; i < n; i++) { t += msPerFrame; tick(t); await backend.done(); }
      manual = false;
    },
    // Checksum over all particles: two equal runs give the same number.
    async checksum() {
      const u = new Uint32Array((await backend.readParticles()).buffer);
      let h = 2166136261;
      for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619);
      return (h >>> 0).toString(16).padStart(8, '0');
    },
  });
  resolveReady(api);
}
