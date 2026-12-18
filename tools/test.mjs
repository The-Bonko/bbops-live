// Test the runtime in a headless Chrome: every feature on every backend.
//
//   node tools/test.mjs [feature,feature] [backend,backend] [frames]
//
// For each case it loads the demo paused, steps the simulation by hand, takes
// a checksum of the whole state, does that a second time and compares
// (determinism), and saves a screenshot in out/. It also reports every
// console error. Needs only Node 22+ and Chrome; the local server
// (python serve.py) must be running.

import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FEATURES = (process.argv[2] || 'flow,smoke,spread').split(',');
const BACKENDS = (process.argv[3] || 'webgpu,webgl2').split(',');
const FRAMES = +process.argv[4] || 240;
const BASE = process.env.BASE || 'http://localhost:8000/runtime/demo/';
const EXTRA = process.env.EXTRA || '';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const W = 1280, H = 720, PORT = 9334;

const profile = mkdtempSync(join(tmpdir(), 'bbops-test-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=d3d11', '--hide-scrollbars', '--no-first-run',
  `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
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
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text);
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const n = ++id;
    waiting.set(n, (d) => d.error ? rej(new Error(method + ': ' + d.error.message)) : res(d.result));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  mkdirSync('out', { recursive: true });

  async function once(feature, backend) {
    await send('Page.navigate', { url: `${BASE}?feature=${feature}&backend=${backend}&paused=1&nogov=1${EXTRA}` });
    for (let i = 0; i < 100; i++) {
      await sleep(100);
      if (await evaluate(`!!(window.bbopsLive && window.bbopsLive.st.backend !== 'loading')`).catch(() => false)) break;
    }
    const st = await evaluate(`({ backend: bbopsLive.st.backend, tried: bbopsLive.st.tried, adapter: bbopsLive.st.adapter })`);
    if (st.backend !== backend) throw new Error(`wanted ${backend}, got ${st.backend}: ${st.tried.join('; ')}`);
    const t0 = Date.now();
    await evaluate(`bbopsLive.run(${FRAMES}).then(() => 1)`);
    const ms = (Date.now() - t0) / FRAMES;
    return { sum: await evaluate('bbopsLive.checksum()'), ms, adapter: st.adapter };
  }

  for (const feature of FEATURES) for (const backend of BACKENDS) {
    errors = [];
    try {
      const a = await once(feature, backend);
      const b = await once(feature, backend);
      await evaluate(`document.getElementById('hud').classList.add('min')`);
      await sleep(1000); // the canvas fades in
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(`out/test-${feature}-${backend}.png`, Buffer.from(shot.data, 'base64'));
      const same = a.sum === b.sum;
      if (!same || errors.length) failed++;
      console.log(`${same && !errors.length ? 'ok  ' : 'FAIL'} ${feature} ${backend}  checksum ${a.sum}${same ? ' (twice)' : ' vs ' + b.sum}  ${a.ms.toFixed(1)} ms/frame  ${a.adapter}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${feature} ${backend}  ${e.message}`);
    }
    for (const e of [...new Set(errors)].slice(0, 8)) console.log('     ' + String(e).slice(0, 400));
  }
  ws.close();
} finally {
  chrome.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.exit(failed ? 1 : 0);
