// The demo: mounts one feature and shows a test panel. The feature comes
// from the address (?feature=smoke); so do quality and backend. The demo starts on "flow" by its own choice;
// ?feature=none is a page that names nothing, which the runtime gives an empty graph.
import { mount, features } from '../src/index.js';

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const go = (k, v) => { if (v === null) qs.delete(k); else qs.set(k, v); location.search = qs.toString(); };
const name = qs.get('feature') === 'none' ? 'none' : features[qs.get('feature')] ? qs.get('feature') : 'flow';

// ?theme=light gives the page a light background. bbops live sees that by
// itself and draws as ink instead of as light.
if (qs.get('theme') === 'light') document.documentElement.classList.add('light');

const live = await mount({ ...(name === 'none' ? null : { feature: name }), urlParams: true });
const { st } = live;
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
    `feature ${st.feature}  backend ${st.backend}  quality ${st.quality}  tone ${st.tone}\n` +
    (o.particles ? `${(st.activeN / 1000).toFixed(0)}k of ${(o.particles / 1000).toFixed(0)}k particles${st.drops ? `  (${st.drops}× lowered)` : ''}${st.govNote ? '  ' + st.govNote : ''}\n` : '') +
    `grid ${st.gridW}×${st.gridH} (cell ${o.cell}px)  ${o.iters} it/frame\n` +
    `render ${st.renderW}×${st.renderH} (scale ${o.scale}, dpr ${devicePixelRatio})\n` +
    `mask ${st.maskMs.toFixed(2)} ms  rebuilt ${st.maskBuilds}×  ${st.letterEls} element(s) as letters\n` +
    (live.audio?.active ? `sound ${[...live.audio.levels].map((x) => x.toFixed(2)).join(' ')}\n` : live.audio?.error ? `sound: ${live.audio.error}\n` : '') +
    `gpu ${st.adapter}` + (st.tried.length ? '\nfailed: ' + st.tried.join('; ') : '');
}
setInterval(show, 1000); show();

for (const b of document.querySelectorAll('[data-feature]')) {
  b.classList.toggle('on', b.dataset.feature === name);
  b.onclick = () => go('feature', b.dataset.feature);
}
$('b-mode').onclick = (e) => { live.setMode?.(st.mode === 'boxes' ? 'auto' : 'boxes'); e.target.textContent = st.mode === 'boxes' ? 'letters' : 'boxes'; };
$('b-mode').textContent = st.mode === 'boxes' ? 'letters' : 'boxes';
$('b-mask').onclick = () => live.setDebugMask?.(!st.debugMask);
$('b-jump').onclick = () => document.body.classList.toggle('alt');
$('b-still').onclick = () => live.setStill?.(!st.still);
$('b-q').textContent = 'quality: ' + st.quality;
$('b-q').onclick = () => go('q', { low: 'high', high: 'ultra', ultra: 'low' }[st.quality]);
$('b-back').textContent = 'backend: ' + st.backend;
$('b-back').onclick = () => go('backend', st.backend === 'webgpu' ? 'webgl2' : st.backend === 'webgl2' ? 'none' : null);
$('b-theme').onclick = () => go('theme', qs.get('theme') === 'light' ? null : 'light');
$('b-hide').onclick = () => $('hud').classList.toggle('min');

// The page reacts to the feature: a wave of "spread" that reaches the button.
document.addEventListener('bbops-live:arrive', (e) => console.debug('arrived at', e.target, e.detail));

// Sound: the button says what happened, so a blocked microphone is not silent.
const mic = document.querySelector('button[data-live-audio]');
if (mic) {
  const label = mic.textContent;
  if (st.backend === 'none') mic.hidden = true;
  document.addEventListener('bbops-live:audio', (e) => {
    mic.textContent = e.detail.active ? 'Listening · tap to stop' : e.detail.error ? 'No microphone: ' + e.detail.error : label;
  });
}
