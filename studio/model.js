// bbops live studio: the model of a node that needs one (Live Depth, Hand Tracker, Face Tracker), in its panel.
//
// Says whether the files are in this browser, fetches them after a click (never by itself), shows how far that is, and
// takes them away again. The same for the depths of films that were kept. A download goes on when another node is selected: it belongs to the page, not to the panel.

import { MODELS, bytesOf, inMB, installModel, modelFiles, modelState, onModels, removeModel } from '../runtime/src/core/models.js';
import { depthFiles, removeDepths } from '../runtime/src/core/depthstore.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const busy = new Map(); // "depth full" -> { stop, got, all }
const wrong = new Map(); // -> what went wrong the last time
const panels = new Set();
const all = () => { for (const p of panels) { if (p.box.isConnected || !p.seen) p.draw(); else panels.delete(p); } };
onModels(all);
export const drawModels = all; // when the running graph has news about them

async function fetchIt(kind, which) {
  const key = `${kind} ${which}`, stop = new AbortController(), it = { stop, got: 0, all: 0 };
  if (busy.has(key)) return;
  busy.set(key, it); wrong.delete(key); all();
  let told = 0;
  try { await installModel(kind, which, { signal: stop.signal, progress: (got, size) => { it.got = got; it.all = size; if (performance.now() - told > 100) { told = performance.now(); all(); } } }); }
  catch (e) { if (e.name !== 'AbortError') wrong.set(key, String(e.message || e)); }
  busy.delete(key); all();
}

// which(): the file the node asks for now. status(): how the running node is doing (models() of the runtime), or nothing.
export function createModel({ kind, which, status, resized }) {
  const box = el('div', { className: 'modelbox' });
  const me = { box, seen: false, draw };
  let turn = 0;
  async function draw() {
    if (!box.isConnected && me.seen) return;
    const mine = ++turn, w = which(), key = `${kind} ${w}`, m = MODELS[kind], now = busy.get(key);
    const state = await modelState(kind, w).catch((e) => ({ ready: false, bytes: 0, error: e })), files = await modelFiles().catch(() => []), depths = await depthFiles().catch(() => ({ count: 0 }));
    if (mine !== turn) return;
    const rows = [], button = (textContent, title, onclick) => el('button', { type: 'button', textContent, title, onclick });
    if (now) {
      const bar = el('progress', { max: now.all || 1, value: now.got });
      rows.push(el('p', { textContent: `Downloading ${m.title}: ${inMB(now.got)} of ${inMB(now.all)}` }), bar, el('div', { className: 'buttons' }, button('Cancel', 'Stop: nothing of the file that was coming in is kept', () => now.stop.abort())));
    } else if (!state.ready) {
      rows.push(el('p', { textContent: `${m.title} is not in this browser yet. It is ${inMB(state.bytes)} (the model and what runs it), from ${new URL(m.from).host} and ${new URL(m.engine.from).host}, one time. It then works without the internet, and no picture leaves this computer.` }),
        el('div', { className: 'buttons' }, button(`Download ${inMB(state.bytes)}`, `License: ${m.licence}`, () => fetchIt(kind, w))));
    } else {
      const s = status?.();
      const how = s?.state === 'on' ? (s.size ? `Runs at ${s.size.join(' x ')}${s.ms ? `, ${s.ms.toFixed(0)} ms a ${m.per}` : ''}${s.perSecond > 1 ? `, ${s.perSecond.toFixed(0)} a second` : ''}` : 'Ready') : s?.state === 'preparing' ? 'Getting ready…' : s?.state === 'idle' ? 'Waits for a picture in "source"' : 'In this browser';
      rows.push(el('p', { textContent: `${m.title}: ${how}` }));
      if (s?.kept) rows.push(el('p', { textContent: s.kept.count ? `${s.kept.count} pictures of this film have their depth already (${inMB(s.kept.bytes)}): they are not worked out again` : 'The depth of every picture of this film is kept, so it is worked out once' }));
    }
    const own = files.filter((f) => Object.values(m.files).some((q) => q.sha256 === f.sha256) || Object.values(m.engine.files).some((q) => q.sha256 === f.sha256));
    if (own.length && !busy.size) rows.push(el('div', { className: 'buttons' }, button(`Remove the files (${inMB(bytesOf(own))})`, 'Take the files of this model out of this browser. The node asks for them again. What runs the model stays while another model needs it', async () => { for (const f of Object.keys(m.files)) await removeModel(kind, f); })));
    if (kind === 'depth' && depths.count && !busy.size) rows.push(el('div', { className: 'buttons' }, button(`Forget the depths of films (${inMB(depths.bytes)})`, `Take the depths of ${depths.films === 1 ? 'one film' : depths.films + ' films'} out of this browser. They are made again when they are needed`, async () => { await removeDepths().catch(() => {}); all(); })));
    if (wrong.has(key)) rows.push(el('p', { className: 'bad', textContent: wrong.get(key) }));
    box.replaceChildren(...rows); me.seen ||= box.isConnected; resized?.();
  }
  panels.add(me); draw();
  return { box, draw };
}
