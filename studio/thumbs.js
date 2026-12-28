// bbops live studio — a small picture of what a node does, for the library panel (library.js).
//
// Each picture is rendered once, off screen, from a tiny graph around the node
// (a test picture into its inputs, the node, an Output), and kept in this
// browser (or comes made with the studio). So the panel shows what a node really makes, and nothing costs
// while you work: a picture is only made the first time its row is shown, one
// at a time, and never while a render runs.
//
//   const thumbs = createThumbs({ library, backend, busy, ready });
//   thumbs.of(entry)     the picture of an entry of the catalogue as a data address, or '' (none yet, or none for this node)
//   thumbs.film(id, graph)  a short film of a whole graph: one row of FRAMES pictures, '' (none yet) or null (there is none)
//   thumbs.only(ids)     drop what is still waiting, except these: what went out of view is not made
//   thumbs.sheet(id, job, done)   one picture of a whole graph for the contact sheet (evolve.js), made before the others: job is
//                        { graph, comps, look, seed, w, h, frames }; done(src) is called with it, or with '' when it could not be made
//   thumbs.drop(prefix)  forget the sheet pictures that are still waiting whose id begins with this

import { openStage } from './render.js';

const STORE = 'bbops-live-thumbs', VERSION = 8;       // a higher number makes every picture again
const W = 224, H = 160, KEEP = 2, FRAME = 40;         // rendered at this size, kept at a half: sharp on a tile
export const FRAMES = 12;
const EVERY = 8, FW = 160, FH = 100;                  // a film: so many frames, 8 steps of 1/60 s apart
const DEVICE = ['camerain', 'sound', 'filmin', 'handtracker', 'facetracker', 'bodytracker', 'livedepth', 'pointer', 'pointtracker', 'blobtracker', 'opticalflow', 'trackedlabels'];
const SLOW = ['smoke', 'smoke3d', 'fluid3d', 'pointsbegin', 'blockbegin', 'trail', 'accumulate']; // grows, so its film starts later // would ask for your camera, or shows nothing without you
const LATE = { letterwalk: 75 };                      // so many frames in, there is something to see
const w = (from, to, input) => ({ from: [from, 'out'], to: [to, input] });

// What these do is a number per point, or something in time: one still picture does not show it, so they keep their icon.
const STILL = ['stagger', 'pointstyle', 'pointblend', 'pointattribute', 'trail', 'followcurve', 'pressure'];
// These work on letters, so they get the letters of a Text instead of a grid of points.
const LETTERS = ['rendertype', 'letterwalk', 'letterswap', 'pointarrange', 'textoncurve', 'hangingletters'];
// These make a mass of points into one body: a loose ball of them says more than a grid.
const BODY = ['fluidsurface', 'pointstovolume', 'pointfield'];
// These show nothing by themselves: a file of your own (an SVG, a Lottie, a model, a picture), a place in a Points block,
// rows of data, links that only Link Lines draws, or sound.
const ALONE_NOT = ['holdtogether', 'holdshape', 'links', 'table', 'audioin', 'lottiein', 'svgin', 'meshin', 'splatin', 'cachein', 'image'];
// The tiny graph around a node, or null when the node makes nothing to look at by itself.
// params: what differs from a new node (a choice or a preset).
export function graphAround(type, d, lib = {}, params = null) {
  if (!d || STILL.includes(type) || ALONE_NOT.includes(type) || DEVICE.includes(type) || d.sink || d.net || d.begin || d.end || d.hidden || d.event || d.saved || !d.out?.length) return null;
  const kind = d.outs?.[d.out[0]]?.type;
  if (kind === 'value' || kind === 'camera' || kind === 'surface') return null;
  const nodes = { n: { type, params: { ...(d.fresh || {}), ...(params || {}) } }, out: { type: 'output' } }, wires = [];
  if (type === 'text' && params?.size < 10) nodes.n.params.size = 9; // (small letters are still letters on a tile)
  let pictures = 0;
  for (const i of d.in || []) {
    if (i.aside || type === 'rampgen') continue; // an extra: the node shows what it is without it
    if (i.type === 'points' && LETTERS.includes(type)) {
      if (type === 'rendertype' && i.name !== 'points') continue;
      const id = 'tx' + i.name;
      nodes[id] = { type: 'text', params: { text: i.name === 'points' ? 'Type' : 'Walk', size: 30, weight: 800 } }; wires.push({ from: [id, 'points'], to: ['n', i.name] });
    }
    else if (i.type === 'mesh' && kind === 'mesh') { // a mesh node (mesh in, mesh out): a closed box with sharp edges, turned, and a sphere through it for a second one
      const id = 'me' + i.name, first = i.name === (d.in.find((x) => x.type === 'mesh') || i).name;
      nodes[id] = { type: 'shape3d', params: first ? { shape: 'box', width: 46, height: 46, depth: 46, turn: 30, tilt: 20, columns: 4 } : { shape: 'sphere', x: 62, y: 40, z: 15, width: 40, height: 40, depth: 40 } };
      wires.push({ from: [id, 'mesh'], to: ['n', i.name] });
    }
    else if (i.type === 'mesh') { // a model that ships with the studio: a tree to copy onto points, else the avocado
      const copy = type === 'copytopoints';
      nodes.me = { type: 'meshin', params: copy ? { src: 'meshes/tree.glb', size: 30, tilt: -70 } : { src: 'meshes/avocado.glb', x: 50, y: 48, z: 6, size: 62, tilt: -8 } };
      wires.push({ from: ['me', 'mesh'], to: ['n', i.name] });
    }
    else if (i.type === 'points' && type === 'copytopoints') { nodes.pp = { type: 'pattern', params: { columns: 4, rows: 2, width: 70, height: 40 } }; wires.push(w('pp', 'n', i.name)); }
    else if (i.type === 'cells') { nodes.ce = { type: 'tiles' }; wires.push({ from: ['ce', 'cells'], to: ['n', i.name] }); }
    else if (i.type === 'points' && type === 'rendercells') { nodes.ce = { type: 'tiles' }; nodes.cp = { type: 'cellpoints' }; wires.push({ from: ['ce', 'cells'], to: ['cp', 'cells'] }, w('cp', 'n', i.name)); }
    else if (i.type === 'points') { nodes.pp = { type: 'pattern', params: BODY.includes(type) ? { pattern: 'ball', count: 900, width: 60, height: 60, size: 6 } : type === 'fluid3d' ? {} : { columns: 14, rows: 9, size: 5 } }; wires.push(w('pp', 'n', i.name)); }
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
    else if (type === 'extrude') { nodes.tx = { type: 'text', params: { text: 'A', size: 60, weight: 800 } }; wires.push(w('tx', 'n', i.name)); }
    else if (i.type === 'mono' && (i.name === 'source' || i.name === 'seed')) { nodes.so = { type: 'shape', params: { y: 68, width: 36, height: 36 } }; wires.push(w('so', 'n', i.name)); } // what smoke wells up from, or points lie on
    else if ((i.type === 'any' || i.type === 'color') && pictures < 2 && d.group !== 'Generate' && d.group !== 'Input') { // (a generator's inputs steer it, they are no picture to work on)
      // The first picture: blue that runs into orange with a white disc in it (something smooth,
      // something coloured and an edge). The second: a white box that
      // lies partly over the disc.
      nodes.sh = { type: 'shape' };
      if (pictures++ === 0) {
        nodes.ra0 = { type: 'rampgen', params: { low: [0.05, 0.12, 0.42], high: [0.95, 0.42, 0.16], turn: 25 } }; nodes.ab = { type: 'math', params: { op: 'max' } };
        wires.push(w('ra0', 'ab', 'a'), w('sh', 'ab', 'b'), w('ab', 'n', i.name));
      }
      else { nodes.s2 = { type: 'shape', params: { shape: 'box', x: 64, y: 62, width: 34, height: 34 } }; wires.push(w('s2', 'n', i.name)); }
    }
  }
  if (kind === 'points' && LETTERS.includes(type)) { nodes.rt = { type: 'rendertype' }; wires.push(w('n', 'rt', 'points'), w('rt', 'out', 'source')); }
  else if (kind === 'points') { nodes.rp = { type: 'renderpoints' }; wires.push(w('n', 'rp', 'points'), w('rp', 'out', 'source')); }
  else if (kind === 'volume') { nodes.vs = { type: type === 'cloud' || type === 'smoke3d' || type === 'volumedetail' || (type === 'pointstovolume' && params?.as === 'density') ? 'volumerender' : 'volumesurface' }; wires.push(w('n', 'vs', 'volume'), w('vs', 'out', 'source')); }
  else if (kind === 'mesh') { nodes.rm = { type: 'rendermesh' }; wires.push({ from: ['n', 'mesh'], to: ['rm', 'mesh'] }, w('rm', 'out', 'source')); }
  else if (kind === 'curves') { nodes.ra = { type: 'rasterize' }; wires.push(w('n', 'ra', 'curves'), w('ra', 'out', 'source')); }
  else wires.push({ from: ['n', d.out[0]], to: ['out', 'source'] });
  return { format: 2, detail: 'fine', nodes, wires };
}

// The same graph without the node: what went in, drawn the same way. Null when what comes out is another kind of thing.
function without(g) {
  const w = g.wires.find((x) => x.to[0] === 'n'), out = g.wires.filter((x) => x.from[0] === 'n');
  if (!w || out.length !== 1 || g.nodes[w.from[0]].type === 'text' && w.from[1] !== 'points') return null;
  const { n, ...nodes } = g.nodes;
  return { ...g, nodes, wires: [...g.wires.filter((x) => x.to[0] !== 'n' && x.from[0] !== 'n'), { from: w.from, to: out[0].to }] };
}

export function createThumbs({ library, backend = () => 'auto', busy = () => false, ready = () => {} }) {
  const cache = {};
  // Kept in a database of this browser: hundreds of pictures would crowd your projects out of the local storage.
  let db = null;
  // Most pictures come made, in thumbs-baked.json (tools/bakethumbs.mjs makes it): only what is not in it is rendered here.
  const baked = new URLSearchParams(location.search).has('fresh-thumbs') ? Promise.resolve() : fetch(new URL('./thumbs-baked.json', import.meta.url))
    .then((r) => (r.ok ? r.json() : null))
    .then((b) => { if (b?.version === VERSION) for (const [id, src] of Object.entries(b.pictures)) cache[id] = src; })
    .catch(() => { /* not there: they are made here */ });
  const kept = baked.then(() => new Promise((done) => {
    try {
      localStorage.removeItem('bbops-live-studio:thumbs'); // where they were kept before
      const open = indexedDB.open(STORE, VERSION);
      open.onupgradeneeded = () => { const d = open.result; if (d.objectStoreNames.contains('pictures')) d.deleteObjectStore('pictures'); d.createObjectStore('pictures'); };
      open.onerror = open.onblocked = () => done();
      open.onsuccess = () => {
        db = open.result; db.onversionchange = () => { db.close(); db = null; };
        const all = db.transaction('pictures').objectStore('pictures').openCursor();
        all.onerror = () => done();
        all.onsuccess = () => { const c = all.result; if (!c) return done(); if (!Object.hasOwn(cache, c.key)) cache[c.key] = c.value; c.continue(); };
      };
    } catch { done(); } // private mode: they are made again next time
  }));
  kept.then(() => ready());
  const queue = [];
  let running = false, told = 0;
  const keep = (id) => { try { db?.transaction('pictures', 'readwrite').objectStore('pictures').put(cache[id], id); } catch { /* no room: it is made again next time */ } };

  async function make({ type, params }) {
    const g = graphAround(type, library()?.[type], library(), params);
    if (!g) return '';
    // Points have a size in pixels: on a larger canvas they are dots and not a block.
    const big = library()[type].group === 'Points' && type !== 'fluidsurface' ? 2 : 1, late = LATE[type] || FRAME, now = await shot(g, big, late);
    // A picture that is one flat tone says nothing (a node that needs the mouse, or a page): none then.
    let lo = 765, hi = 0;
    for (let i = 0; i < now.px.length; i += 4) { const v = now.px[i] + now.px[i + 1] + now.px[i + 2]; if (v < lo) lo = v; if (v > hi) hi = v; }
    if (hi - lo < 36 && type !== 'colour') return '';
    // Neither does one that is still what went in (a Clamp, a Switch): the icon says more.
    const bare = without(g);
    if (bare) {
      const key = JSON.stringify([bare, big, late]);
      if (!plain.has(key)) plain.set(key, await shot(bare, big, late).then((s) => s.px, () => null)); // (it does not fit there: nothing to compare with)
      const was = plain.get(key); let off = 0;
      if (was) { for (let i = 0; i < was.length; i++) off += Math.abs(was[i] - now.px[i]); if (off / was.length < 0.6) return ''; }
    }
    const blob = await now.small.convertToBlob({ type: 'image/webp', quality: 0.8 });
    return await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => done(''); r.readAsDataURL(blob); });
  }
  const plain = new Map(); // what goes in, by itself
  async function shot(graph, big, frames) {
    const stage = await openStage({ graph, w: W * big, h: H * big, ratio: 1, quality: 'high', backend: backend() });
    try {
      const small = new OffscreenCanvas(W / KEEP, H / KEEP), x = small.getContext('2d', { willReadFrequently: true });
      x.fillStyle = stage.background; x.fillRect(0, 0, small.width, small.height);
      await stage.live.step(frames, (canvas) => { x.imageSmoothingQuality = 'high'; x.drawImage(canvas, 0, 0, small.width, small.height); });
      return { small, px: x.getImageData(0, 0, small.width, small.height).data };
    } finally { stage.close(); }
  }
  // A picture of a whole graph, small, for a contact sheet. Not kept: it is made again when it is asked for.
  async function sheetShot({ graph, comps, look, seed, w, h, frames = FRAME }) {
    const stage = await openStage({ graph, comps, look, seed, w, h, ratio: 1, quality: 'auto', backend: backend() });
    try {
      const small = new OffscreenCanvas(w, h), x = small.getContext('2d', { willReadFrequently: true });
      await stage.live.step(frames, (canvas) => {
        x.imageSmoothingQuality = 'high'; x.fillStyle = stage.background; x.fillRect(0, 0, w, h); x.drawImage(canvas, 0, 0, w, h);
        try { stage.live.drawText(x, w / (canvas.width || w)); } catch { /* no text on this one */ }
      });
      const blob = await small.convertToBlob({ type: 'image/webp', quality: 0.85 });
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
      for (let i = 0; i < FRAMES; i++) await stage.live.step(i ? EVERY : first, (canvas) => {
        x.imageSmoothingQuality = 'high'; x.drawImage(canvas, i * FW, 0, FW, FH);
        // the real letters of a Text are on the page, not on the canvas (as in the small pictures above)
        x.save(); x.beginPath(); x.rect(i * FW, 0, FW, FH); x.clip(); x.translate(i * FW, 0);
        try { stage.live.drawText(x, FW / (canvas.width || FW)); } catch { /* no text on this one */ }
        x.restore();
      });
      const px = x.getImageData(0, 0, strip.width, FH).data;
      let lo = 765, hi = 0;
      for (let i = 0; i < px.length; i += 4) { const v = px[i] + px[i + 1] + px[i + 2]; if (v < lo) lo = v; if (v > hi) hi = v; }
      return hi - lo < 36 ? null : URL.createObjectURL(await strip.convertToBlob({ type: 'image/webp', quality: 0.85 }));
    } finally { stage.close(); }
  }
  async function run() {
    if (running) return;
    running = true;
    await kept;
    while (queue.length) {
      if (busy()) { await new Promise((r) => setTimeout(r, 500)); continue; }
      const e = queue.shift();
      if (e.job) { let src = ''; try { src = await sheetShot(e.job); } catch { src = ''; } try { e.done(src); } catch { /* the sheet is gone */ } continue; }
      if (e.graph) { try { films.set(e.id, await shoot(e.graph)); } catch { films.set(e.id, null); } clearTimeout(told); told = setTimeout(ready, 60); continue; }
      if (Object.hasOwn(cache, e.id)) { clearTimeout(told); told = setTimeout(ready, 60); continue; }
      try { cache[e.id] = await make(e); } catch { cache[e.id] = ''; } // a node that cannot stand alone has no picture
      keep(e.id);
      // tell the panel, but not for every single one
      clearTimeout(told); told = setTimeout(ready, 60);
    }
    running = false;
  }
  return {
    cache,
    of(e) {
      if (Object.hasOwn(cache, e.id)) return cache[e.id];
      if (!graphAround(e.type, library()?.[e.type], library(), e.params)) { cache[e.id] = ''; return ''; }
      if (!queue.some((q) => q.id === e.id)) { queue.push({ id: e.id, type: e.type, params: e.params }); run(); }
      return '';
    },
    film(id, graph) {
      if (films.has(id)) return films.get(id);
      if (Object.values(graph.nodes).some((n) => DEVICE.includes(n.type) || n.type === 'image' && !n.params?.src)) { films.set(id, null); return null; }
      if (!queue.some((q) => q.id === id)) { const at = queue.findIndex((q) => !q.graph); queue.splice(at < 0 ? queue.length : at, 0, { id, graph }); run(); /* before the small pictures, in the order they are asked for */ }
      return '';
    },
    only(ids) { for (let i = queue.length; i--;) if (!queue[i].graph && !queue[i].job && !ids.has(queue[i].id)) queue.splice(i, 1); },
    sheet(id, job, done) { const at = queue.findIndex((q) => !q.job); queue.splice(at < 0 ? queue.length : at, 0, { id, job, done }); run(); },
    drop(prefix) { for (let i = queue.length; i--;) if (queue[i].job && queue[i].id.startsWith(prefix)) queue.splice(i, 1); },
  };
}
