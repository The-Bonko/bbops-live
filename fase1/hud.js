// Testpaneel voor fase 1. Leest alleen wat live.js op window.bbopsLive zet.
const $ = (id) => document.getElementById(id);
const live = await window.bbopsLive.ready;
const { st } = live;
const qs = new URLSearchParams(location.search);
const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))] || 0; };

function show() {
  if (st.backend === 'geen') {
    $('stats').textContent = 'geen WebGPU en geen WebGL2: de pagina draait zonder de levende laag\n' + st.tried.join('\n');
    return;
  }
  const ft = st.frameTimes.splice(0);
  const now = performance.now();
  const steps = st.steps.filter(([t]) => now - t < 1000).reduce((a, [, s]) => a + s, 0);
  const avg = ft.reduce((a, b) => a + b, 0) / (ft.length || 1);
  const o = st.opt;
  $('stats').textContent =
    (st.still ? `stil beeld (${st.stillWhy})${st.settled ? '' : ', rekent…'}\n`
      : `${(1000 / avg).toFixed(0)} fps  gem ${avg.toFixed(1)} ms  p95 ${pct(ft, 0.95).toFixed(1)} ms  max ${Math.max(0, ...ft).toFixed(1)} ms\nsimstappen/s ${steps} (doel 60)\n`) +
    `backend ${st.backend}  kwaliteit ${st.quality}\n` +
    `${(st.activeN / 1000).toFixed(0)}k van ${(o.particles / 1000).toFixed(0)}k deeltjes${st.drops ? `  (${st.drops}× verlaagd)` : ''}${st.govNote ? '  ' + st.govNote : ''}\n` +
    `raster ${st.gridW}×${st.gridH} (cel ${o.cell}px)  ${o.iters} it/frame\n` +
    `render ${st.renderW}×${st.renderH} (schaal ${o.scale}, dpr ${devicePixelRatio})\n` +
    `masker ${st.maskMs.toFixed(2)} ms  ${st.maskBuilds}× herbouwd  ${st.letterEls} element(en) als letters\n` +
    (st.fontErr.words ? `fontmatch ${st.fontErr.words} woorden, gem ${st.fontErr.mean.toFixed(2)} px, max ${st.fontErr.max.toFixed(2)} px\n` : '') +
    `gpu ${st.adapter}` + (st.tried.length ? '\nniet gelukt: ' + st.tried.join('; ') : '');
}
setInterval(show, 1000); show();

const go = (k, v) => { if (v === null) qs.delete(k); else qs.set(k, v); location.search = qs.toString(); };
$('b-mode').onclick = (e) => { live.setMode?.(st.mode === 'boxes' ? 'auto' : 'boxes'); e.target.textContent = st.mode === 'boxes' ? 'letters' : 'kaders'; };
$('b-mode').textContent = st.mode === 'boxes' ? 'letters' : 'kaders';
$('b-mask').onclick = () => live.setDebugMask?.(!st.debugMask);
$('b-jump').onclick = () => document.body.classList.toggle('alt');
$('b-still').onclick = () => live.setStill?.(!st.still);
$('b-q').textContent = 'kwaliteit: ' + st.quality;
$('b-q').onclick = () => go('q', st.quality === 'low' ? 'high' : 'low');
$('b-back').textContent = 'backend: ' + st.backend;
$('b-back').onclick = () => go('backend', st.backend === 'webgpu' ? 'webgl2' : st.backend === 'webgl2' ? 'none' : null);
$('b-hide').onclick = () => $('hud').classList.toggle('min');
