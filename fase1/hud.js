// Test panel for phase 1. Only reads what live.js puts on window.bbopsLive.
const $ = (id) => document.getElementById(id);
const live = await window.bbopsLive.ready;
const { st } = live;
const qs = new URLSearchParams(location.search);
const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))] || 0; };

function show() {
  if (st.backend === 'none') {
    $('stats').textContent = 'no WebGPU and no WebGL2: the page runs without the live layer\n' + st.tried.join('\n');
    return;
  }
  const ft = st.frameTimes.splice(0);
  const now = performance.now();
  const steps = st.steps.filter(([t]) => now - t < 1000).reduce((a, [, s]) => a + s, 0);
  const avg = ft.reduce((a, b) => a + b, 0) / (ft.length || 1);
  const o = st.opt;
  $('stats').textContent =
    (st.still ? `still image (${st.stillWhy})${st.settled ? '' : ', computing…'}\n`
      : `${(1000 / avg).toFixed(0)} fps  avg ${avg.toFixed(1)} ms  p95 ${pct(ft, 0.95).toFixed(1)} ms  max ${Math.max(0, ...ft).toFixed(1)} ms\nsim steps/s ${steps} (target 60)\n`) +
    `backend ${st.backend}  quality ${st.quality}\n` +
    `${(st.activeN / 1000).toFixed(0)}k of ${(o.particles / 1000).toFixed(0)}k particles${st.drops ? `  (${st.drops}× lowered)` : ''}${st.govNote ? '  ' + st.govNote : ''}\n` +
    `grid ${st.gridW}×${st.gridH} (cell ${o.cell}px)  ${o.iters} it/frame\n` +
    `render ${st.renderW}×${st.renderH} (scale ${o.scale}, dpr ${devicePixelRatio})\n` +
    `mask ${st.maskMs.toFixed(2)} ms  rebuilt ${st.maskBuilds}×  ${st.letterEls} element(s) as letters\n` +
    (st.fontErr.words ? `fontmatch ${st.fontErr.words} words, avg ${st.fontErr.mean.toFixed(2)} px, max ${st.fontErr.max.toFixed(2)} px\n` : '') +
    `gpu ${st.adapter}` + (st.tried.length ? '\nfailed: ' + st.tried.join('; ') : '');
}
setInterval(show, 1000); show();

const go = (k, v) => { if (v === null) qs.delete(k); else qs.set(k, v); location.search = qs.toString(); };
$('b-mode').onclick = (e) => { live.setMode?.(st.mode === 'boxes' ? 'auto' : 'boxes'); e.target.textContent = st.mode === 'boxes' ? 'letters' : 'boxes'; };
$('b-mode').textContent = st.mode === 'boxes' ? 'letters' : 'boxes';
$('b-mask').onclick = () => live.setDebugMask?.(!st.debugMask);
$('b-jump').onclick = () => document.body.classList.toggle('alt');
$('b-still').onclick = () => live.setStill?.(!st.still);
$('b-q').textContent = 'quality: ' + st.quality;
$('b-q').onclick = () => go('q', st.quality === 'low' ? 'high' : 'low');
$('b-back').textContent = 'backend: ' + st.backend;
$('b-back').onclick = () => go('backend', st.backend === 'webgpu' ? 'webgl2' : st.backend === 'webgl2' ? 'none' : null);
$('b-hide').onclick = () => $('hud').classList.toggle('min');
