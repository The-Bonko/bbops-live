// Test the runtime in a headless Chrome: every feature on every backend.
//
//   node tools/test.mjs [feature,feature] [backend,backend] [frames]
//
// A feature "graph:<name>" is a graph of nodes: one of tools/graphs.js, or an
// example of the studio (graph:start, graph:ink, graph:spread).
// "example:<name>" is an example of the studio and nothing else: use it for an
// example that has the name of a graph. A name that is neither fails.
//
// For each case it loads the demo paused, steps the simulation by hand, takes
// a checksum of the whole state, does that a second time and compares
// (determinism), and saves a screenshot in out/. It also reports every
// console error. Needs only Node 22+ and Chrome; the local server
// (python serve.py) must be running.

import { spawn } from 'node:child_process';
import { gpuSlot, PACE, owe, rested, lowerChrome, inTime, CALL } from './gpulock.mjs';
import { writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { createHash } from 'node:crypto';
import { ownBase } from './own.mjs';
import { webgpuCopies } from './copycheck.js';
import { camfeed, hasCamera } from './camfeed.mjs';
import { GRAPHS } from './graphs.js';
import { EXAMPLES } from '../studio/examples.js';

const FEATURES = (process.argv[2] || 'flow,smoke,spread').split(',');
const BACKENDS = (process.argv[3] || 'webgpu,webgl2').split(',');
const FRAMES = +process.argv[4] || 240;
const BASE = await ownBase('/runtime/demo/');
const EXTRA = process.env.EXTRA || '';
// BBOPS_ANGLE=vulkan: WebGL2 drawn by ANGLE on Vulkan instead of Direct3D 11, as on an Android phone (to see what a phone does)
const ANGLE = process.env.BBOPS_ANGLE || 'd3d11';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// The debug port of its Chrome: PORT when it is set, else a free one that the system picks, so that runs of several
// threads at once never talk to each other's Chrome.
// A graph that looks through a camera looks at a film (camstand.js): it has to be there, and the models that look at it.
const graphNamed = (f) => (f.startsWith('example:') ? EXAMPLES[f.slice(8)]?.graph : GRAPHS[f.slice(6)] || EXAMPLES[f.slice(6)]?.graph);
const needsCamera = (f) => /^(graph|example):/.test(f) && !!graphNamed(f) && hasCamera({ graph: graphNamed(f) });
const stand = FEATURES.some(needsCamera) ? camfeed() : null;
const freePort = () => new Promise((r) => { const q = createServer().listen(0, '127.0.0.1', () => { const { port } = q.address(); q.close(() => r(port)); }); });
const W = 1280, H = 720, PORT = +process.env.PORT || await freePort();

const profile = mkdtempSync(join(tmpdir(), 'bbops-test-'));
const freeGpu = await gpuSlot('test.mjs'); // one Chrome that draws at a time on this machine (gpulock.mjs)
// No shader cache on disk: the second load of a page took its kernels from it, and on an NVIDIA card a kernel from
// that cache can round a few numbers otherwise than one compiled afresh (meltgrid, 22 Dec 2026). Each run compiles afresh.
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu-shader-disk-cache', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--enable-unsafe-webgpu', '--enable-gpu', `--use-angle=${ANGLE}`, '--hide-scrollbars', '--no-first-run',
  `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' }); lowerChrome(chrome.pid);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error('Chrome did not start');
}

let failed = 0;
try {
  const ws = new WebSocket(await target());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const waiting = new Map(); let errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); }
    if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) errors.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    // (not a file of models/ that is not there: the runtime asks the local copy first and then fetches it from its CDN, models.js;
    // a checkout without models/manifold/ failed every example with a cooked mesh on that alone, with the right checksum)
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/\/models\/[^?#]+$/.test(d.params.entry.url || '')) errors.push(d.params.entry.text);
  };
  ws.onclose = () => { for (const [, f] of waiting) f({ error: { message: 'the browser went away' } }); waiting.clear(); };
  const send = (method, params = {}) => inTime(new Promise((res, rej) => { // (it has to answer in time: gpulock.mjs)
    const n = ++id;
    waiting.set(n, (d) => d.error ? rej(new Error(method + ': ' + d.error.message)) : res(d.result));
    ws.send(JSON.stringify({ id: n, method, params }));
  }), method === 'Runtime.evaluate' ? 'evaluate ' + String(params.expression).replace(/\s+/g, ' ').slice(0, 80) : method, CALL);
  const evaluate = async (expression) => {
    await rested(); const t0 = Date.now(), r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); owe(Date.now() - t0); // (gpulock.mjs)
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); if (PACE) await send('Page.addScriptToEvaluateOnNewDocument', { source: PACE }); // (room for the rest of the machine: gpulock.mjs)
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  mkdirSync('out', { recursive: true });

  let copies; // (copycheck.js, asked once)
  // In these three the video card computes one number of the Living Paint swarm (the pressure of one brush) one last bit
  // otherwise in about one load in eight, with the same kernels and the same inputs: most likely the driver that makes a
  // kernel again while it runs. The paint carries it on, so the state never repeats for certain; the picture, of 8 bits, does.
  const BY_PICTURE = new Set(['example:handpaint', 'example:selfpaint', 'example:paintwindow']);

  // A graph with no memory has no state to check: then it is the picture on the screen. Taken until two in a row are
  // the same, so a canvas that still fades in or a light that is still refining is not caught halfway.
  async function screenSum() {
    let was = '';
    for (let i = 0; i < 20; i++) {
      await sleep(i ? 150 : 700);
      const shot = await send('Page.captureScreenshot', { format: 'png' }), now = createHash('sha1').update(shot.data).digest('hex').slice(0, 8);
      if (now === was) return 's' + now;
      was = now;
    }
    throw new Error('the picture on the screen does not stand still');
  }

  async function once(feature, backend) {
    if (needsCamera(feature) && !stand) throw new Error(`no camera stand-in: ${camfeed.why}`);
    // "graph:<name>" is a graph from tools/graphs.js or an example of the studio.
    // "example:<name>" is an example and nothing else (an example with the name of a graph is not found by "graph:").
    const isGraph = /^(graph|example):/.test(feature), base = isGraph ? new URL('/tools/graph.html', BASE).href : BASE;
    await send('Page.navigate', { url: `${base}?feature=${feature}&backend=${backend}&paused=1&nogov=1&fixedclock=1${EXTRA}` });
    for (let i = 0; i < 600; i++) { // (a first build on WebGL2 can take more than ten seconds)
      await sleep(100);
      if (await evaluate(`!!(window.bbopsLive && window.bbopsLive.st.backend !== 'loading')`).catch(() => false)) break;
    }
    const st = await evaluate(`({ backend: bbopsLive.st.backend, tried: bbopsLive.st.tried, adapter: bbopsLive.st.adapter, feature: bbopsLive.st.feature })`);
    if (st.backend !== backend) throw new Error(`wanted ${backend}, got ${st.backend}: ${st.tried.join('; ')}`);
    if (st.backend === 'webgpu' && copies === undefined && (copies = await evaluate(`(${webgpuCopies})()`))) console.log(`WARNING  ${copies}: the pictures of WebGPU in out/ are empty here (the checksums are read from the video card and stay right)`);
    // The demo shows "flow" for a name it does not know: that would be a checksum of something else.
    if (!isGraph && st.feature !== feature) throw new Error(`no feature "${feature}" (the demo showed "${st.feature}"); a graph is "graph:<name>", an example "example:<name>"`);
    await evaluate('Promise.resolve(bbopsLive.loaded?.()).then(() => 1)');
    // ("paused" in the address only leaves out the first picture; a sound that comes in or a jump would start the clock, and it would run on while the checksum is read)
    if (await evaluate('!!bbopsLive.sounds?.() && (bbopsLive.setPaused(true), true)')) await sleep(1500); // (until the pictures it draws by itself are done)
    // A tracker looks once by itself at the paused picture. A step made while it still looks would take its answer for the
    // step before it, or not, by how fast the machine is: wait until it has nothing left to do.
    if (await evaluate('!!window.__camfeed')) for (let was = null, same = 0, i = 0; same < 4 && i < 60; i++) {
      await sleep(500);
      const now = await evaluate('JSON.stringify(bbopsLive.models().map((m) => [m.state, m.looks, m.shown]))');
      same = now === was ? same + 1 : 0; was = now;
    }
    const away = () => evaluate('window.__bbopsAway?.() || 0'), a0 = await away(); await rested(); // (the rests that leave room for the rest of the machine do not count: gpulock.mjs)
    const t0 = Date.now(); // (with a sound file from the start again: a step made before the file was there is a step without it)
    await evaluate(`(bbopsLive.sounds?.() && bbopsLive.jump(0), window.bbopsScripted ? bbopsScripted(${FRAMES}) : bbopsLive.run(${FRAMES})).then(() => 1)`);
    const t1 = Date.now(), ms = (t1 - t0 - ((await away()) - a0)) / FRAMES;
    // A model that did not run would leave a checksum of a picture without it.
    const lame = await evaluate(`window.__camfeed ? [...bbopsLive.models().filter((m) => m.state !== 'on').map((m) => m.node + ' is ' + m.state), ...bbopsLive.problems().map((p) => p.message || String(p))] : []`);
    if (lame.length) throw new Error('the camera stand-in does not work: ' + lame.join('; '));
    // A graph with previews can also say what runs through each of its wires:
    // read every one of them once and see that the numbers are there.
    let sum = await evaluate('bbopsLive.checksum()'); // before the probes step the clock
    if (isGraph && (!sum || BY_PICTURE.has(feature))) sum = await screenSum();
    let probed = '';
    if (feature.startsWith('graph:') && EXTRA.includes('previews')) {
      const r = await evaluate(`(async () => {
        const l = bbopsLive, n = (l.probes || []).length; let ok = 0, bad = [], finite = 0;
        for (let i = 0; i < n; i++) {
          l.inspect(i); await l.run(1);
          const r = await l.readProbe(), [id, out] = l.probes[i];
          if (!r || r.data.length !== r.w * r.h * 4) { bad.push(id + '.' + out); continue; }
          ok++; if (r.data.every(Number.isFinite)) finite++;
        }
        l.inspect(-1);
        // The guessed load: every share is a number, and they add up to 1.
        const o = l.opt, ld = l._feature.load({ cell: o.cell, scale: o.scale, iters: o.iters, dpr: 1, w: innerWidth, h: innerHeight });
        const shares = Object.values(ld.nodes).map((u) => u / ld.total), sum = shares.reduce((a, b) => a + b, 0);
        if (!shares.every(Number.isFinite) || Math.abs(sum - 1) > 1e-6) bad.push('load');
        return { n, ok, finite, bad, load: Object.keys(ld.nodes).length };
      })()`);
      probed = `  probes ${r.ok}/${r.n} (${r.finite} finite), load for ${r.load} nodes` + (r.bad.length ? ' MISSING ' + r.bad.join(',') : '');
    }
    return { sum, ms, adapter: st.adapter, probed };
  }

  for (const feature of FEATURES) for (const backend of BACKENDS) {
    errors = [];
    try {
      const a = await once(feature, backend);
      const b = await once(feature, backend);
      await evaluate(`document.getElementById('hud').classList.add('min')`);
      await sleep(1000); // the canvas fades in
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(`out/test-${feature.replace(/[:/]+/g, '-')}-${backend}.png`, Buffer.from(shot.data, 'base64'));
      const same = a.sum === b.sum;
      if (!same || errors.length) failed++;
      console.log(`${same && !errors.length ? 'ok  ' : 'FAIL'} ${feature} ${backend}  checksum ${a.sum}${same ? ' (twice)' : ' vs ' + b.sum}  ${a.ms.toFixed(1)} ms/frame  ${a.adapter}${a.probed}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${feature} ${backend}  ${e.message}`);
    }
    for (const e of [...new Set(errors)].slice(0, 8)) console.log('     ' + String(e).slice(0, 400));
  }
  ws.close();
} finally {
  chrome.kill(); freeGpu();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.exit(failed ? 1 : 0);
