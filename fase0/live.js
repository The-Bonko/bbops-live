// bbops live — fase 0: het kleine script in de pagina.
//
// Leest elementen met data-live="…" (obstacle, source, light, target; meer
// rollen per element mogen, gescheiden door spaties), meet hun posities elke
// frame en geeft ze aan de simulatie. Tekent het masker: kaders, of in
// "letters"-modus de echte woorden in hetzelfde font.

import { createSim } from './sim.js';

const qs = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer: coarse)').matches;
const PRESETS = {
  low:  { particles: 40000,  cell: 4, iters: 32, scale: 0.5,  maxDpr: 2, pointSize: 1.6 },
  high: { particles: 160000, cell: 3, iters: 64, scale: 0.75, maxDpr: 2, pointSize: 1.3 },
};
const qName = qs.get('q') || (coarse ? 'low' : 'high');
const opt = {
  ...PRESETS[qName] || PRESETS.high,
  speed: 150, steer: 3.0, turb: 90, life: 9, intensity: 0.55,
};
for (const k of ['particles', 'cell', 'iters', 'scale', 'maxDpr', 'pointSize', 'speed', 'turb', 'life', 'intensity']) {
  if (qs.has(k)) opt[k] = parseFloat(qs.get(k));
}
let mode = qs.get('mode') === 'letters' ? 'letters' : 'boxes';

const canvas = document.createElement('canvas');
canvas.id = 'live';
Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '0', pointerEvents: 'none' });
document.body.prepend(canvas);

const $ = (id) => document.getElementById(id);
const statsEl = $('stats');

let sim;
try {
  await document.fonts.ready;
  sim = await createSim(canvas, opt);
} catch (e) {
  statsEl.textContent = 'WebGPU werkt hier niet: ' + e.message;
  throw e;
}

// ---------- rollen lezen ----------
function readRoles() {
  return [...document.querySelectorAll('[data-live]')].map((el) => ({
    el, roles: new Set(el.dataset.live.trim().split(/\s+/)), r: el.getBoundingClientRect(),
  }));
}
function signature(items) {
  let s = innerWidth + 'x' + innerHeight + mode;
  for (const it of items) s += '|' + it.r.left.toFixed(1) + ',' + it.r.top.toFixed(1) + ',' + it.r.width.toFixed(1) + ',' + it.r.height.toFixed(1);
  return s;
}
const hasBackground = (el) => {
  const cs = getComputedStyle(el);
  return cs.backgroundImage !== 'none' || !/rgba\(.*,\s*0\)$|transparent/.test(cs.backgroundColor);
};

// ---------- masker ----------
const PAD = 3; // css px marge rond hindernissen
const range = document.createRange();
let fontErr = { words: 0, mean: 0, max: 0 };

function drawLetters(ctx, el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const cs = getComputedStyle(node.parentElement);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const asc = ctx.measureText('Hg').fontBoundingBoxAscent;
    const text = node.textContent;
    for (const m of text.matchAll(/\S+/g)) {
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      const rects = range.getClientRects();
      if (!rects.length) continue;
      const r = rects[0];
      let word = m[0];
      if (cs.textTransform === 'uppercase') word = word.toUpperCase();
      ctx.fillText(word, r.left, r.top + asc);
      ctx.strokeText(word, r.left, r.top + asc);
      const err = Math.abs(ctx.measureText(word).width - r.width);
      fontErr.words++; fontErr.mean += err; fontErr.max = Math.max(fontErr.max, err);
    }
  }
}

function buildMask(items) {
  const cell = sim.cell;
  const gw = Math.ceil(innerWidth / cell), gh = Math.ceil(innerHeight / cell);
  const mc = sim.ensureGrid(gw, gh);
  const ctx = mc.getContext('2d', { willReadFrequently: false });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, mc.width, mc.height);
  ctx.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  ctx.textBaseline = 'alphabetic';
  fontErr = { words: 0, mean: 0, max: 0 };

  const sources = [];
  let lamp = null;
  const g = (r) => [r.left / cell, r.top / cell, r.right / cell, r.bottom / cell];
  for (const { el, roles, r } of items) {
    if (r.bottom < 0 || r.top > innerHeight) { if (!roles.has('light')) continue; }
    if (roles.has('target')) { ctx.fillStyle = '#00ff00'; ctx.fillRect(r.left, r.top, r.width, r.height); }
    if (roles.has('obstacle')) {
      ctx.fillStyle = ctx.strokeStyle = '#ff0000';
      if (mode === 'letters' && !hasBackground(el)) { ctx.lineWidth = PAD * 2; ctx.lineJoin = 'round'; drawLetters(ctx, el); }
      else ctx.fillRect(r.left - PAD, r.top - PAD, r.width + PAD * 2, r.height + PAD * 2);
    }
    if (roles.has('source')) sources.push(g(r));
    if (roles.has('light')) {
      lamp = { x: (r.left + r.width / 2) / cell, y: (r.top + r.height * 0.42) / cell,
               r: Math.hypot(r.width, r.height) * 0.45 / cell, rect: g(r) };
    }
  }
  if (fontErr.words) fontErr.mean /= fontErr.words;
  sim.setScene({ lamp, sources });
}

// ---------- lus ----------
let lastSig = '', lastScrollY = scrollY, maskMs = 0, maskBuilds = 0;
const frameTimes = [];
let lastNow = 0, stepsWindow = [];

function tick(now) {
  const dy = scrollY - lastScrollY;
  if (dy) { sim.scroll(dy); lastScrollY = scrollY; }
  const items = readRoles();
  const sig = signature(items);
  if (sig !== lastSig) {
    const t0 = performance.now();
    buildMask(items);
    maskMs = performance.now() - t0;
    maskBuilds++;
    lastSig = sig;
  }
  const steps = sim.frame(now);
  if (lastNow) frameTimes.push(now - lastNow);
  stepsWindow.push([now, steps]);
  lastNow = now;
  if (!manual) requestAnimationFrame(tick);
}
let manual = false;
requestAnimationFrame(tick);

// ---------- testpaneel ----------
function pct(arr, p) { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))] || 0; }
setInterval(() => {
  const ft = frameTimes.splice(0);
  const now = performance.now();
  stepsWindow = stepsWindow.filter(([t]) => now - t < 1000);
  const avg = ft.reduce((a, b) => a + b, 0) / (ft.length || 1);
  const gw = Math.ceil(innerWidth / sim.cell), gh = Math.ceil(innerHeight / sim.cell);
  const convFrames = Math.ceil(Math.hypot(gw, gh) / opt.iters);
  statsEl.textContent =
    `${(1000 / avg).toFixed(0)} fps  gem ${avg.toFixed(1)} ms  p95 ${pct(ft, 0.95).toFixed(1)} ms  max ${Math.max(0, ...ft).toFixed(1)} ms\n` +
    `simstappen/s ${stepsWindow.reduce((a, [, s]) => a + s, 0)} (doel 60)  kwaliteit ${qName}\n` +
    `${(sim.N / 1000).toFixed(0)}k deeltjes  raster ${gw}×${gh} (cel ${sim.cell}px)  ${opt.iters} it/frame\n` +
    `render ${sim.state.renderW}×${sim.state.renderH} (schaal ${opt.scale}, dpr ${devicePixelRatio})\n` +
    `masker ${mode === 'letters' ? 'letters' : 'kaders'}  ${maskMs.toFixed(2)} ms  ${maskBuilds}× herbouwd  veld ≤${convFrames} frames\n` +
    (mode === 'letters' ? `fontmatch ${fontErr.words} woorden, gem ${fontErr.mean.toFixed(2)} px, max ${fontErr.max.toFixed(2)} px\n` : '') +
    `gpu ${sim.adapterName}`;
}, 1000);

$('b-mode').onclick = (e) => { mode = mode === 'letters' ? 'boxes' : 'letters'; e.target.textContent = mode === 'letters' ? 'kaders' : 'letters'; lastSig = ''; };
$('b-mode').textContent = mode === 'letters' ? 'kaders' : 'letters';
$('b-mask').onclick = () => { sim.state.debugMask = !sim.state.debugMask; };
$('b-jump').onclick = () => document.body.classList.toggle('alt');
$('b-q').textContent = 'kwaliteit: ' + qName;
$('b-q').onclick = () => { qs.set('q', qName === 'low' ? 'high' : 'low'); location.search = qs.toString(); };
$('b-hide').onclick = () => $('hud').classList.toggle('min');

// Voor metingen vanuit de console.
// run(n): n frames met de hand, voor een verborgen tabblad waar rAF stilstaat.
window.bbopsLive = {
  sim, opt, get mode() { return mode; }, get fontErr() { return fontErr; }, get maskMs() { return maskMs; },
  async run(n, msPerFrame = 1000 / 60) {
    manual = true; let t = performance.now();
    for (let i = 0; i < n; i++) { t += msPerFrame; tick(t); await sim.gpuDone(); }
    manual = false;
  },
};
