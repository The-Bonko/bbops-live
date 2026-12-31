// bbops live studio — the Renders panel, at the left.
//
// Three things under each other: the Outputs of the graph, each with a button
// that renders it (and the queue of what is rendering or waiting), and what
// was made so far, each with a small picture. A click on one plays it in the
// picture window. Snapshot keeps the picture that is on the canvas right now.
//
// Where the files go: a folder of this computer that is chosen once and
// remembered (the browser asks to confirm it again on a later visit). Until a
// folder is chosen the files are kept in the browser's own storage, from where
// each can be saved as a copy.
//
// The render itself is render.js; this file is only the panel around it.

import { openDB } from '../runtime/src/core/idb.js';
import { render, dirStore, pixelsOf, framesOf, isStill, isVector, memoryOf, MEMORY_ASK } from './render.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k !== null && k !== undefined && k !== '')); return n; };
const size = (b) => (b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' kB');
const clock = (s) => (s >= 90 ? Math.round(s / 60) + ' min' : s >= 10 ? Math.round(s) + ' s' : s.toFixed(1) + ' s');

// A small place to keep things between visits (the folder, the list of what was made).
const DB = 'bbops-live-studio';
function kept() {
  const open = openDB(DB, ['kv']);
  const run = (mode, fn) => open.then((db) => new Promise((done, fail) => { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => done(q.result); t.onerror = () => fail(t.error); }));
  return { get: (k) => run('readonly', (s) => s.get(k)).catch(() => undefined), set: (k, v) => run('readwrite', (s) => s.put(v, k)).catch(() => {}) };
}

// A line that says what a render of these settings will be.
export function describe(s, frame = 0) {
  const [pw, ph] = pixelsOf(s), f = framesOf(s, frame);
  const what = `${pw} × ${ph}` + (isVector(s.file) ? ' · lines' : ' px');
  const nicer = (s.fine > 1 || s.fewer ? ` · ${s.fine * s.fine} sample${s.fine > 1 ? 's' : ''}${s.fewer ? ' (more do not fit)' : ''}` : '') + (s.blur ? ` · motion blur ${s.blur}` : '');
  if (isStill(s.file)) return `${what} · frame ${frame}${nicer}`;
  if (s.social) return `${s.all.length > 1 ? 'all four formats, ' : ''}${what} · ${(f.count / s.fps).toFixed(1)} s at ${s.fps} with sound` + (s.long ? ` · too long: ${s.long}` : '');
  return `${what}${nicer} · ${f.count} picture${f.count > 1 ? 's' : ''} · ${(f.count / s.fps).toFixed(1)} s at ${s.fps}`;
}

// host: the panel; play: the place that covers the work area while something plays.
// outputs(): [{ id, label, settings }] of the graph now;  job(id): everything render() needs for that Output (a list: one job for each film it makes);
// snapshot(): { canvas, name } of the picture on the canvas now, or null;  busy(on): a render starts or the last one ended.
export function createRenders({ host, play, outputs, job, snapshot, busy = () => {}, onOpen = () => {} }) {
  const db = kept();
  let folder = null;      // the chosen folder (a handle), when the browser still lets us write there
  let asked = null;       // a folder chosen on an earlier visit, not confirmed yet
  let made = [];          // what was made, newest first
  const queue = [];       // { id, label, job, state, done, total, t0, error, stop }
  let running = false, seq = 0;
  const canPick = !!window.showDirectoryPicker;

  const own = async () => dirStore(await (await navigator.storage.getDirectory()).getDirectoryHandle('renders', { create: true }));
  const storeOf = async (where) => (where === 'folder' ? (folder ? dirStore(folder) : null) : own());
  const keep = () => db.set('made', made.slice(0, 200));

  // ----------------------------------------------------------------- folder
  async function restore() {
    made = (await db.get('made')) || [];
    const h = await db.get('folder');
    if (h) { try { if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') folder = h; else asked = h; } catch { /* gone */ } }
    draw();
  }
  // Must run from a click: the browser only asks then.
  async function confirmFolder() {
    if (folder || !asked) return;
    try { if ((await asked.requestPermission({ mode: 'readwrite' })) === 'granted') { folder = asked; asked = null; } } catch { /* said no */ }
  }
  async function chooseFolder() {
    try {
      folder = await host.ownerDocument.defaultView.showDirectoryPicker({ id: 'bbops-live-renders', mode: 'readwrite' });
      asked = null; await db.set('folder', folder);
    } catch (e) { if (e.name !== 'AbortError') note('Could not use that folder: ' + e.message); }
    draw();
  }

  // ------------------------------------------------------------------ queue
  let message = '';
  const note = (text) => { message = text; draw(); };
  async function add(outputId) {
    await confirmFolder(); // while this is still the click
    const js = [].concat(job(outputId) || []); // (a film for social media "all four": four of them)
    if (!js.length) return;
    // How much of the video card it takes: above MEMORY_ASK it asks first (a card with less may give up halfway).
    const bytes = await memoryOf(js[0]).catch(() => 0);
    if (bytes > MEMORY_ASK && !host.ownerDocument.defaultView.confirm(`This render takes about ${size(bytes)} of the memory of the video card. A card with less may stop halfway (a sequence of pictures can then go on from where it stopped). Render it?`)) return;
    for (const j of js) queue.push({ id: ++seq, label: j.name, job: j, state: 'waiting', done: 0, total: framesOf(j, j.frame).count, where: folder ? 'folder' : 'browser', bytes });
    message = js.find((j) => j.long) ? `${js.find((j) => j.long).name}: ${js.find((j) => j.long).long}.` : '';
    open(true); draw(); next();
  }
  async function next() {
    if (running) return;
    const q = queue.find((x) => x.state === 'waiting');
    if (!q) { busy(false); return; }
    running = true; q.state = 'running'; q.t0 = performance.now();
    busy(true); draw();
    try {
      const store = await storeOf(q.where);
      const r = await render(q.job, { store, stopped: () => q.stop, progress: (p) => { q.done = p.done; q.last = p.frame; q.every = p.every; q.made = p.name; drawQueue(); } });
      if (r.frames) {
        made.unshift({ id: Date.now() + '-' + q.id, name: r.name, kind: r.kind, w: r.w, h: r.h, fps: r.fps, frames: r.frames, bytes: r.bytes, ms: r.ms, thumb: r.thumb,
          where: q.where, folder: q.where === 'folder' ? folder.name : '', stopped: r.stopped, codec: r.codec || '', sound: r.sound || '', at: Date.now() });
        keep();
      }
      queue.splice(queue.indexOf(q), 1);
    } catch (e) {
      q.state = 'failed'; q.error = String(e.message || e);
      // A sequence of pictures goes on from the last one it wrote, in the same folder (a film starts again).
      if (q.job.file.endsWith(' sequence') && q.last && q.last < q.job.to) q.goOn = { ...q.job, from: q.last + (q.every || 1), into: q.made };
    }
    running = false; draw(); next();
  }

  // --------------------------------------------------------------- snapshot
  async function snap() {
    await confirmFolder();
    const s = snapshot();
    if (!s) { note('There is no picture to keep yet.'); return; }
    try {
      const where = folder ? 'folder' : 'browser', store = await storeOf(where);
      let name = s.name + '.png';
      for (let n = 2; await store.exists(name); n++) name = `${s.name}_${n}.png`;
      const blob = await s.canvas.convertToBlob({ type: 'image/png' }), sink = await store.file(name);
      await sink.write(new Uint8Array(await blob.arrayBuffer())); await sink.close();
      const k = Math.min(1, 240 / Math.max(s.canvas.width, s.canvas.height)), t = new OffscreenCanvas(Math.max(1, Math.round(s.canvas.width * k)), Math.max(1, Math.round(s.canvas.height * k)));
      t.getContext('2d').drawImage(s.canvas, 0, 0, t.width, t.height);
      const thumb = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); t.convertToBlob({ type: 'image/jpeg', quality: 0.8 }).then((b) => r.readAsDataURL(b)); });
      made.unshift({ id: Date.now() + '-s', name, kind: 'png', w: s.canvas.width, h: s.canvas.height, fps: 0, frames: 1, bytes: blob.size, ms: 0, thumb, where, folder: folder?.name || '', snapshot: true, at: Date.now() });
      keep(); message = ''; draw();
    } catch (e) { note('Could not keep the snapshot: ' + e.message); }
  }

  // ------------------------------------------------------------------- play
  let stopPlay = null;
  function closePlay() { stopPlay?.(); stopPlay = null; play.hidden = true; play.replaceChildren(); }
  async function show(item) {
    closePlay();
    try {
      if (item.where === 'folder') await confirmFolder();
      const store = await storeOf(item.where);
      if (!store) throw new Error(`it is in the folder "${item.folder}", which the browser has to be allowed again: click "Choose folder…" and pick it`);
      const urls = [];
      const picture = (file, kind) => (isVector(kind) ? new Blob([file], { type: 'image/svg+xml' }) : file); // a browser shows an SVG only when it is called one
      const url = (file) => { const u = URL.createObjectURL(file); urls.push(u); return u; };
      const head = el('div', { className: 'playhead' }, el('b', { textContent: item.name }), el('span', { textContent: about(item) }),
        el('span', { className: 'grow' }), el('button', { type: 'button', textContent: 'Back to the canvas', title: 'Esc', onclick: closePlay }));
      let body, timer = 0, closed = false, shown = '', cleanup = () => {};
      if (item.kind === 'mp4' || item.kind === 'webm') body = el('video', { src: url(await store.read(item.name)), controls: true, loop: true, autoplay: true, muted: true });
      else if (isStill(item.kind)) body = el('img', { src: url(picture(await store.read(item.name), item.kind)), alt: item.name });
      else {
        // A folder of pictures: shown one after the other, each read from the folder when it is its turn.
        // (only its pictures: the sound of a render, base.wav, sorts before base_00001.png)
        const all = await store.list(item.name), ext = isVector(item.kind) ? /\.svg$/i : /\.png$/i;
        const list = { ...all, names: all.names.filter((n) => ext.test(n)), read: (n) => all.read(n) }, img = el('img', { alt: item.name });
        const bar = el('input', { type: 'range', min: 0, max: Math.max(0, list.names.length - 1), step: 1, value: 0 }), label = el('span', { className: 'pframe' });
        const btn = el('button', { type: 'button', textContent: '⏸' });
        let at = 0, on = true, loading = false;
        cleanup = () => { closed = true; if (shown) URL.revokeObjectURL(shown); };
        const go = async (i) => {
          if (loading || !list.names.length) return;
          loading = true; at = (i + list.names.length) % list.names.length;
          const old = img.src, file = await list.read(list.names[at]);
          if (closed) { loading = false; return; } // (closed while it was read)
          const u = URL.createObjectURL(picture(file, item.kind));
          img.src = u; shown = u; bar.value = at; label.textContent = `${at + 1} / ${list.names.length}`;
          if (old) setTimeout(() => URL.revokeObjectURL(old), 200);
          loading = false;
        };
        timer = setInterval(() => { if (on) go(at + 1); }, 1000 / (item.fps || 60));
        bar.oninput = () => { on = false; btn.textContent = '▶'; go(+bar.value); };
        btn.onclick = () => { on = !on; btn.textContent = on ? '⏸' : '▶'; };
        await go(0);
        body = el('div', { className: 'pseq' }, img, el('div', { className: 'pbar' }, btn, bar, label));
      }
      stopPlay = () => { clearInterval(timer); cleanup(); for (const u of urls) URL.revokeObjectURL(u); };
      play.replaceChildren(head, el('div', { className: 'pbody' }, body));
      play.hidden = false;
    } catch (e) { note(`Could not open ${item.name}: ${e.message}`); }
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !play.hidden) closePlay(); });

  async function saveCopy(item) {
    try {
      const file = await (await storeOf(item.where)).read(item.name);
      const a = el('a', { href: URL.createObjectURL(file), download: item.name });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { note(`Could not read ${item.name}: ${e.message}`); }
  }
  async function forget(item) {
    made = made.filter((m) => m !== item); keep();
    if (item.where === 'browser') { try { await (await own()).remove(item.name); } catch { /* gone already */ } }
    draw();
  }

  // ------------------------------------------------------------------- draw
  const about = (m) => `${m.w} × ${m.h}` + (isStill(m.kind) ? '' : ` · ${(m.frames / (m.fps || 60)).toFixed(1)} s`) + (m.sound ? ' · with sound' : '') + ` · ${size(m.bytes)}`;
  const qHost = el('div', { className: 'rqueue' });
  function drawQueue() {
    qHost.replaceChildren(...queue.map((q) => {
      const part = q.total ? q.done / q.total : 0, spent = q.t0 ? (performance.now() - q.t0) / 1000 : 0;
      // After ten pictures the whole render is known well enough to say how long it takes in all.
      const left = q.state === 'running' && q.done > 2 ? ' · ' + clock(spent / q.done * (q.total - q.done)) + ' left' + (q.done >= 10 ? ` of about ${clock(spent / q.done * q.total)}` : '') : '';
      const row = el('div', { className: 'rjob ' + q.state },
        el('div', { className: 'rline' }, el('b', { textContent: q.label, title: q.label }),
          el('button', { type: 'button', textContent: q.state === 'failed' ? '×' : 'Stop', title: q.state === 'failed' ? 'Take this away' : q.state === 'running' ? 'Stop here and keep what is made so far' : 'Take it out of the queue',
            onclick: () => { if (q.state === 'running') q.stop = true; else { queue.splice(queue.indexOf(q), 1); draw(); } } })),
        q.state === 'failed' ? el('p', { className: 'rerr' }, q.error, q.goOn ? el('button', { type: 'button', textContent: `Go on from frame ${q.goOn.from}`, title: `Render the rest into ${q.made}, after the ${q.done} pictures that are there`,
          onclick: () => { queue.splice(queue.indexOf(q), 1, { id: ++seq, label: q.label, job: q.goOn, state: 'waiting', done: 0, total: framesOf(q.goOn, q.goOn.frame).count, where: q.where, bytes: q.bytes }); draw(); next(); } })
          : q.job.file === 'mp4' || q.job.file === 'webm' ? el('button', { type: 'button', textContent: 'Again', onclick: () => { queue.splice(queue.indexOf(q), 1, { ...q, id: ++seq, state: 'waiting', done: 0, error: '', t0: 0 }); draw(); next(); } }) : '')
          : el('div', { className: 'rprog' }, el('i', { style: `width:${(part * 100).toFixed(1)}%` })),
        q.state === 'failed' ? '' : el('small', { textContent: (q.state === 'waiting' ? 'waiting' : `${q.done} of ${q.total}${left}`) + (q.bytes > 1e9 ? ` · about ${size(q.bytes)} on the video card` : '') }));
      return row;
    }));
  }
  function draw() {
    if (host.hidden) return;
    const outs = outputs();
    const where = folder ? el('span', {}, 'Files go to the folder ', el('b', { textContent: folder.name }), '.')
      : asked ? el('span', {}, 'The folder ', el('b', { textContent: asked.name }), ' is asked for again at the next render.')
        : el('span', { textContent: canPick ? 'No folder chosen: files are kept in this browser, and each can be saved as a copy.' : 'This browser cannot write to a folder: files are kept in the browser, and each can be saved as a copy.' });
    drawQueue();
    host.replaceChildren(
      el('div', { className: 'rhead' }, el('h2', { textContent: 'Renders' }), el('span', { className: 'grow' }),
        el('button', { type: 'button', textContent: 'Snapshot', title: 'Keep the picture that is on the canvas now, as a PNG file', onclick: snap }),
        el('button', { type: 'button', className: 'rclose', textContent: '×', title: 'Close this panel', onclick: () => open(false) })),
      el('p', { className: 'hint rwhere' }, where, ' ', canPick ? el('button', { type: 'button', textContent: folder || asked ? 'Another folder…' : 'Choose folder…', onclick: chooseFolder }) : ''),
      message ? el('p', { className: 'rerr', textContent: message }) : '',
      el('h3', { textContent: outs.length > 1 ? 'Outputs' : 'Output' }),
      ...(outs.length ? outs.map((o) => el('div', { className: 'rout' + (o.shown ? ' shown' : '') },
        el('div', {}, el('b', { textContent: o.label }), el('small', { textContent: `${o.settings.file} · ${describe(o.settings, o.frame)}` })),
        el('button', { type: 'button', className: 'primary', textContent: 'Render', title: 'Render this Output with the settings on its node', onclick: () => add(o.id) })))
        : [el('p', { className: 'hint', textContent: 'This graph has no Output node.' })]),
      qHost,
      el('h3', { textContent: 'Made' }),
      ...(made.length ? made.map((m) => el('div', { className: 'rmade', title: 'Click to play it in the picture window' },
        el('button', { type: 'button', className: 'rthumb', onclick: () => show(m) }, m.thumb ? el('img', { src: m.thumb, alt: '' }) : '', el('i', { textContent: isStill(m.kind) ? '' : '▶' })),
        el('div', { className: 'rinfo' },
          el('b', { textContent: m.name + (m.kind.endsWith(' sequence') ? '/' : ''), title: m.name }),
          el('small', { textContent: about(m) }),
          el('small', { textContent: (m.where === 'folder' ? 'in ' + m.folder : 'in this browser') + (m.stopped ? ' · stopped early' : '') + (m.ms ? ' · took ' + clock(m.ms / 1000) : '') }),
          el('span', { className: 'ract' },
            m.where === 'browser' && !m.kind.endsWith(' sequence') ? el('button', { type: 'button', textContent: 'Save a copy', onclick: () => saveCopy(m) }) : '',
            el('button', { type: 'button', textContent: 'Forget', title: m.where === 'folder' ? 'Take it off this list. The file stays in its folder.' : 'Take it off this list and out of the browser', onclick: () => forget(m) })))))
        : [el('p', { className: 'hint', textContent: 'Nothing yet. Choose the file type and the frames on the Output node, then Render.' })]));
  }
  function open(on) {
    if (host.hidden === !on) { draw(); return; }
    host.hidden = !on; onOpen(on); draw();
  }
  setInterval(() => { if (running && !host.hidden) drawQueue(); }, 1000);
  restore();

  return { add, draw, open, snap, closePlay, get isOpen() { return !host.hidden; }, get running() { return running; }, get made() { return made; }, get message() { return message; } };
}
