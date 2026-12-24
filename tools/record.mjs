// Record the phase 1 demo frame by frame into an MP4 file.
//
//   node tools/record.mjs [out.mp4] [url]
//
// The simulation is deterministic and has a fixed time step, so the video does
// not depend on how fast this machine is: each frame is stepped by hand
// (bbopsLive.run(1)), screenshotted with the page's HTML on top, and encoded
// in the browser with WebCodecs (H.264). Needs only Node 22+ and Chrome; the
// local server (python serve.py) must be running.

import { spawn } from 'node:child_process';
import { gpuSlot, PACE, owe, rested, lowerChrome, inTime, CALL } from './gpulock.mjs';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { webgpuCopies } from './copycheck.js';

const OUT = process.argv[2] || 'fase1.mp4';
const URL0 = process.argv[3] || 'http://localhost:8000/fase1/?paused=1&nogov=1';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// The size, the rate and the port can be set by the environment (WIDTH, HEIGHT, DPR, FPS, PORT, BITRATE), so a short clip of
// another page, as the review pages use, is not a 1280 x 720 one of 60 pictures a second.
const W = +process.env.WIDTH || 1280, H = +process.env.HEIGHT || 720, DPR = +process.env.DPR || 1.5, FPS = +process.env.FPS || 60, PORT = +process.env.PORT || 9333;
const STEP = +process.env.STEP || 1; // steps of the simulation for each picture of the video (2 at 30 a second is real time)
const BITRATE = +process.env.BITRATE || 14e6;
// frame number -> action in the page
const SCRIPT = process.env.SCRIPT ? JSON.parse(process.env.SCRIPT) : { 420: "document.body.classList.add('alt')", 720: "document.body.classList.remove('alt')" };
const FRAMES = +process.env.FRAMES || 960;

const profile = mkdtempSync(join(tmpdir(), 'bbops-rec-'));
const freeGpu = await gpuSlot('record.mjs'); // one Chrome that draws at a time on this machine (gpulock.mjs)
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=d3d11', '--hide-scrollbars', '--no-first-run',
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

try {
  const ws = new WebSocket(await target());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
  ws.onclose = () => { for (const [, f] of waiting) f({ error: { message: 'the browser went away' } }); waiting.clear(); };
  const send = (method, params = {}) => inTime(new Promise((res, rej) => { // (it has to answer in time: gpulock.mjs)
    const n = ++id;
    waiting.set(n, (d) => d.error ? rej(new Error(method + ': ' + d.error.message)) : res(d.result));
    ws.send(JSON.stringify({ id: n, method, params }));
  }), method === 'Runtime.evaluate' ? 'evaluate ' + String(params.expression).replace(/\s+/g, ' ').slice(0, 80) : method, CALL * 4);
  const evaluate = async (expression) => {
    await rested(); const t0 = Date.now(), r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); owe(Date.now() - t0); // (gpulock.mjs)
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };

  await send('Page.enable'); if (PACE) await send('Page.addScriptToEvaluateOnNewDocument', { source: PACE }); // (room for the rest of the machine: gpulock.mjs)
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
  await send('Page.navigate', { url: URL0 });
  await sleep(1500);

  const info = await evaluate(`(async () => {
    for (let i = 0; i < 300 && !window.mounted && !window.bbopsLive; i++) await new Promise((r) => setTimeout(r, 100));
    // (tools/graph.html gives window.mounted, the fase1 page gives bbopsLive.ready)
    const live = window.mounted ? (await window.mounted, window.bbopsLive) : await window.bbopsLive.ready;
    const s = document.createElement('style');
    s.textContent = '#hud{display:none!important} #live{transition:none!important}';
    document.head.append(s);
    const R = window.__rec = { chunks: [], error: null };
    R.enc = new VideoEncoder({
      output: (c, meta) => {
        if (meta?.decoderConfig?.description) R.avcC = new Uint8Array(meta.decoderConfig.description);
        const b = new Uint8Array(c.byteLength); c.copyTo(b); R.chunks.push({ key: c.type === 'key', t: c.timestamp, b });
      },
      error: (e) => { R.error = String(e); },
    });
    const base = { width: ${W * DPR}, height: ${H * DPR}, bitrate: ${BITRATE}, framerate: ${FPS}, latencyMode: 'realtime', avc: { format: 'avc' } };
    let cfg = null;
    for (const codec of ['avc1.64002A', 'avc1.4D002A', 'avc1.42002A']) {
      const c = { ...base, codec };
      if ((await VideoEncoder.isConfigSupported(c)).supported) { cfg = c; break; }
    }
    if (!cfg) throw new Error('no H.264 encoder in this browser');
    R.enc.configure(cfg); R.codec = cfg.codec;
    R.add = async (b64, i) => {
      const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
      const f = new VideoFrame(bmp, { timestamp: Math.round(i * 1e6 / ${FPS}) });
      R.enc.encode(f, { keyFrame: i % ${FPS * 2} === 0 });
      f.close(); bmp.close();
      while (R.enc.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 2));
      if (R.error) throw new Error(R.error);
    };
    return R.codec + ' / ' + live.st.backend + ' / ' + live.st.adapter + (live.st.tried.length ? ' / failed: ' + live.st.tried.join('; ') : '');
  })()`);
  console.log('backend:', info);
  const copies = / webgpu \//.test(info) && await evaluate(`(${webgpuCopies})()`).catch(() => null); // (copycheck.js)
  if (copies) console.log(`WARNING  ${copies}: this recording will be empty; run it on WebGL2`);

  for (let i = 0; i < FRAMES; i++) {
    if (SCRIPT[i]) await evaluate(SCRIPT[i]);
    await evaluate(`window.bbopsLive.run(${STEP}).then(() => 1)`);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await evaluate(`window.__rec.add(${JSON.stringify(shot.data)}, ${i}).then(() => 1)`);
    if (i % 60 === 0) console.log(`frame ${i}/${FRAMES}`);
  }

  // Mux to MP4 in the page (one video track, one chunk, moov in front),
  // then hand the bytes back in pieces.
  const size = await evaluate(`(async () => {
    const R = window.__rec; await R.enc.flush(); R.enc.close();
    if (!R.avcC) throw new Error('encoder gave no avcC');
    for (let i = 1; i < R.chunks.length; i++) if (R.chunks[i].t <= R.chunks[i - 1].t) throw new Error('frames out of order (B-frames?)');
    const cat = (parts) => { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; };
    const u32 = (...v) => { const o = new Uint8Array(v.length * 4); const d = new DataView(o.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return o; };
    const u16 = (...v) => { const o = new Uint8Array(v.length * 2); const d = new DataView(o.buffer); v.forEach((x, i) => d.setUint16(i * 2, x)); return o; };
    const str = (s) => new TextEncoder().encode(s);
    const box = (type, ...parts) => { const p = cat(parts); return cat([u32(p.length + 8), str(type), p]); };
    const full = (type, version, flags, ...parts) => box(type, u32(version * 16777216 + flags), ...parts);
    const N = R.chunks.length, W = ${W * DPR}, H = ${H * DPR}, FPS = ${FPS};
    const matrix = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
    const keys = []; R.chunks.forEach((c, i) => { if (c.key) keys.push(i + 1); });
    const ftyp = box('ftyp', str('isom'), u32(0x200), str('isomiso2avc1mp41'));
    const moov = (dataOffset) => box('moov',
      full('mvhd', 0, 0, u32(0, 0, 1000, Math.round(N * 1000 / FPS), 0x10000), u16(0x100, 0), u32(0, 0), matrix, u32(0, 0, 0, 0, 0, 0, 2)),
      box('trak',
        full('tkhd', 0, 3, u32(0, 0, 1, 0, Math.round(N * 1000 / FPS), 0, 0), u16(0, 0, 0, 0), matrix, u32(W * 65536, H * 65536)),
        box('mdia',
          full('mdhd', 0, 0, u32(0, 0, FPS, N), u16(0x55C4, 0)),
          full('hdlr', 0, 0, u32(0), str('vide'), u32(0, 0, 0), str('bbops live\\0')),
          box('minf',
            full('vmhd', 0, 1, u16(0, 0, 0, 0)),
            box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
            box('stbl',
              full('stsd', 0, 0, u32(1), box('avc1', u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(W, H), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(0x18, 0xFFFF), box('avcC', R.avcC))),
              full('stts', 0, 0, u32(1, N, 1)),
              full('stss', 0, 0, u32(keys.length, ...keys)),
              full('stsc', 0, 0, u32(1, 1, N, 1)),
              full('stsz', 0, 0, u32(0, N, ...R.chunks.map((c) => c.b.length))),
              full('stco', 0, 0, u32(1, dataOffset)))))));
    const head = ftyp.length + moov(0).length + 8;
    R.file = cat([ftyp, moov(head), box('mdat', ...R.chunks.map((c) => c.b))]);
    return R.file.length;
  })()`);
  const bufs = [];
  for (let o = 0; o < size; o += 3 << 20) {
    bufs.push(Buffer.from(await evaluate(`(() => { const s = window.__rec.file.subarray(${o}, ${o + (3 << 20)}); let t = ''; for (let i = 0; i < s.length; i += 32768) t += String.fromCharCode.apply(null, s.subarray(i, i + 32768)); return btoa(t); })()`), 'base64'));
  }
  writeFileSync(OUT, Buffer.concat(bufs));
  console.log(`wrote ${OUT}: ${(size / 1e6).toFixed(1)} MB, ${FRAMES} frames, ${W * DPR}x${H * DPR} @ ${FPS} fps`);
  ws.close();
} finally {
  chrome.kill(); freeGpu();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
