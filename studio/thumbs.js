// bbops live studio — a small picture of what a node does, for the library panel (library.js).
//
// Each picture is rendered once, off screen, from a tiny graph around the node
// (a test picture into its inputs, the node, an Output), and kept in this
// browser. So the panel shows what a node really makes, and nothing costs
// while you work: a picture is only made the first time its row is shown, one
// at a time, and never while a render runs.
//
//   const thumbs = createThumbs({ library, backend, busy, ready });
//   thumbs.of(entry)     the picture of an entry of the catalogue as a data address, or '' (none yet, or none for this node)
//   thumbs.film(id, graph)  a short film of a whole graph: one row of FRAMES pictures, '' (none yet) or null (there is none)
//   thumbs.only(ids)     drop what is still waiting, except these: what went out of view is not made

import { openStage } from './render.js';

const KEY = 'bbops-live-studio:thumbs', VERSION = 6; // a higher number makes every picture again
const W = 224, H = 160, FRAME = 40;                  // rendered at this size, kept at a quarter
export const FRAMES = 12;
const EVERY = 8, FW = 160, FH = 100;                  // a film: so many frames, 8 steps of 1/60 s apart
const DEVICE = ['camerain', 'sound', 'filmin', 'handtracker', 'facetracker', 'livedepth', 'pointer'];
const SLOW = ['smoke', 'smoke3d', 'fluid3d', 'pointsbegin', 'blockbegin', 'trail', 'accumulate']; // grows, so its film starts later // would ask for your camera, or shows nothing without you
const w = (from, to, input) => ({ from: [from, 'out'], to: [to, input] });

// What these do is a number per point, or something in time: one still picture does not show it, so they keep their icon.
const STILL = ['stagger', 'pointstyle', 'pointblend', 'pointattribute', 'trail'];
// The tiny graph around a node, or null when the node makes nothing to look at by itself.
// params: what differs from a new node (a choice or a preset).
export function graphAround(type, d, lib = {}, params = null) {
  if (!d || STILL.includes(type) || d.sink || d.net || d.begin || d.end || d.hidden || d.event || d.saved || !d.out?.length) return null;
  const kind = d.outs?.[d.out[0]]?.type;
  if (kind === 'value' || kind === 'camera' || kind === 'surface') return null;
  const nodes = { n: { type, params: { ...(d.fresh || {}), ...(params || {}) } }, out: { type: 'output' } }, wires = [];
  let pictures = 0;
  for (const i of d.in || []) {
    if (i.type === 'points') { nodes.pp = { type: 'pattern' }; wires.push(w('pp', 'n', i.name)); }
    else if (i.type === 'volume') { // a rounded box turned a little, and a sphere for a second one
      const id = 'vo' + i.name;
      nodes[id] = { type: 'shape3d', params: i.name === (d.in.find((x) => x.type === 'volume') || i).name ? { shape: 'box', width: 50, height: 50, depth: 50, round: 0.2, turn: 30, tilt: 20 } : { x: 62, y: 40, z: 15, width: 45 } };
      wires.push(w(id, 'n', i.name));
    }
    else if (i.type === 'curves') { // a disc, and a tall box for a second one
      const id = 'cu' + i.name;
      nodes[id] = { type: 'shape', params: i.name === (d.in[0] || i).name ? { width: 50, height: 50 } : { shape: 'box', width: 70, height: 30, turn: 20 } };
      wires.push({ from: [id, 'curves'], to: ['n', i.name] });
    }
    else if (i.type === 'mono' && i.name === 'source') { nodes.so = { type: 'shape', params: { y: 68, width: 36, height: 36 } }; wires.push(w('so', 'n', i.name)); } // what smoke wells up from, or points lie on
    else if (i.type === 'any' && pictures < 2 && d.group !== 'Generate' && d.group !== 'Input') { // (a generator's inputs steer it, they are no picture to work on)
      // The first picture: colours that run over the canvas with a white disc in it (something smooth,
      // something coloured and an edge). The second: the disc.
      nodes.sh = { type: 'shape' };
      if (pictures++ === 0) {
        nodes.po = { type: 'position' }; nodes.dm = { type: 'math', params: { op: 'multiply', value: 0.55 } }; nodes.ab = { type: 'math', params: { op: 'add' } };
        wires.push({ from: ['po', lib.position?.out[0] || 'out'], to: ['dm', 'a'] }, w('dm', 'ab', 'a'), w('sh', 'ab', 'b'), w('ab', 'n', i.name));
      }
      else wires.push(w('sh', 'n', i.name));
    }
  }
  if (kind === 'points') { nodes.rp = { type: 'renderpoints' }; wires.push(w('n', 'rp', 'points'), w('rp', 'out', 'source')); }
  else if (kind === 'volume') { nodes.vs = { type: type === 'cloud' || type === 'smoke3d' || type === 'volumedetail' || (type === 'pointstovolume' && params?.as === 'density') ? 'volumerender' : 'volumesurface' }; wires.push(w('n', 'vs', 'volume'), w('vs', 'out', 'source')); }
  else if (kind === 'curves') { nodes.ra = { type: 'rasterize' }; wires.push(w('n', 'ra', 'curves'), w('ra', 'out', 'source')); }
  else wires.push({ from: ['n', d.out[0]], to: ['out', 'source'] });
  return { format: 2, detail: 'fine', nodes, wires };
}

export function createThumbs({ library, backend = () => 'auto', busy = () => false, ready = () => {} }) {
  let cache = {};
  try { const kept = JSON.parse(localStorage.getItem(KEY)); if (kept?.version === VERSION) cache = kept.pictures || {}; } catch { /* none kept */ }
  const queue = [];
  let running = false, told = 0;
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ version: VERSION, pictures: cache })); } catch { /* no room: they are made again next time */ } };

  async function make({ type, params }) {
    const g = graphAround(type, library()?.[type], library(), params);
    if (!g) return '';
    const stage = await openStage({ graph: g, w: W, h: H, ratio: 1, quality: 'high', backend: backend() });
    try {
      const small = new OffscreenCanvas(W / 4, H / 4), x = small.getContext('2d', { willReadFrequently: true });
      x.fillStyle = stage.background; x.fillRect(0, 0, small.width, small.height);
      await stage.live.step(FRAME, (canvas) => { x.imageSmoothingQuality = 'high'; x.drawImage(canvas, 0, 0, small.width, small.height); });
      // A picture that is one flat tone says nothing (a node that needs the mouse, or a page): none then.
      const px = x.getImageData(0, 0, small.width, small.height).data;
      let lo = 765, hi = 0;
      for (let i = 0; i < px.length; i += 4) { const v = px[i] + px[i + 1] + px[i + 2]; if (v < lo) lo = v; if (v > hi) hi = v; }
      if (hi - lo < 36) return '';
      const blob = await small.convertToBlob({ type: 'image/webp', quality: 0.8 });
      return await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => done(''); r.readAsDataURL(blob); });
    } finally { stage.close(); }
  }
  const films = new Map(); // not kept: an answer is asked again when you come back
  async function shoot(graph) {
    const stage = await openStage({ graph, w: FW * 4, h: FH * 4, ratio: 1, quality: 'low', backend: backend() });
    try {
      const first = Object.values(graph.nodes).some((n) => SLOW.includes(n.type)) ? FRAME + 80 : FRAME;
      const strip = new OffscreenCanvas(FW * FRAMES, FH), x = strip.getContext('2d', { willReadFrequently: true });
      x.fillStyle = stage.background; x.fillRect(0, 0, strip.width, FH);
      for (let i = 0; i < FRAMES; i++) await stage.live.step(i ? EVERY : first, (canvas) => { x.imageSmoothingQuality = 'high'; x.drawImage(canvas, i * FW, 0, FW, FH); });
      const px = x.getImageData(0, 0, strip.width, FH).data;
      let lo = 765, hi = 0;
      for (let i = 0; i < px.length; i += 4) { const v = px[i] + px[i + 1] + px[i + 2]; if (v < lo) lo = v; if (v > hi) hi = v; }
      return hi - lo < 36 ? null : URL.createObjectURL(await strip.convertToBlob({ type: 'image/webp', quality: 0.85 }));
    } finally { stage.close(); }
  }
  async function run() {
    if (running) return;
    running = true;
    while (queue.length) {
      if (busy()) { await new Promise((r) => setTimeout(r, 500)); continue; }
      const e = queue.shift();
      if (e.graph) { try { films.set(e.id, await shoot(e.graph)); } catch { films.set(e.id, null); } clearTimeout(told); told = setTimeout(ready, 60); continue; }
      try { cache[e.id] = await make(e); } catch { cache[e.id] = ''; } // a node that cannot stand alone has no picture
      keep();
      // tell the panel, but not for every single one
      clearTimeout(told); told = setTimeout(ready, 60);
    }
    running = false;
  }
  return {
    of(e) {
      if (Object.hasOwn(cache, e.id)) return cache[e.id];
      if (!graphAround(e.type, library()?.[e.type], library(), e.params)) { cache[e.id] = ''; return ''; }
      if (!queue.some((q) => q.id === e.id)) { queue.push({ id: e.id, type: e.type, params: e.params }); run(); }
      return '';
    },
    film(id, graph) {
      if (films.has(id)) return films.get(id);
      if (Object.values(graph.nodes).some((n) => DEVICE.includes(n.type) || n.type === 'image' && !n.params?.src)) { films.set(id, null); return null; }
      if (!queue.some((q) => q.id === id)) { queue.unshift({ id, graph }); run(); }
      return '';
    },
    only(ids) { for (let i = queue.length; i--;) if (!queue[i].graph && !ids.has(queue[i].id)) queue.splice(i, 1); },
  };
}
