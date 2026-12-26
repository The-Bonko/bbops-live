// bbops live — moving pictures from outside: a film (Film In) and the camera
// of this computer (Camera In).
//
// Each has a texture of its own on the GPU; this file puts the right picture in
// it before a frame is drawn. Which picture that is belongs to the step of the
// graph, never to the clock of the browser:
//
//   while it plays     the film runs along and is nudged to stay with the steps
//   paused, scrubbing  the film goes to the picture of that step
//   run() and step()   the same, and they wait for it (exact): a render is exact
//
// A camera is live: it gives the last picture it made. While a take is made (core/take.js) every new picture of it
// goes into a WebM (core/webm.js) at the step it was first used; the take then holds that file, and in it the camera
// plays as a film that starts at step 0, the very pictures at the very steps (fixed below).

import { readFile, keepFile } from './files.js';
import { createWebm, blobSink } from './webm.js';

const DT = 1 / 60;

// The films and cameras that are open, by node and file. A graph that is built
// again finds them here as it left them: nothing loads again, and the camera
// does not blink. One that nobody asks for any more closes a moment later.
const open = new Map();
function take(key, make) {
  let it = open.get(key);
  if (!it) { it = make(); it.users = 0; open.set(key, it); }
  clearTimeout(it.closing); it.users++;
  return it;
}
function leave(key) {
  const it = open.get(key);
  if (it && --it.users <= 0) it.closing = setTimeout(() => { open.delete(key); it.close(); }, 4000);
}

function player() {
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.preload = 'auto';
  const it = { video, version: 0, problem: '', tell: new Set() }; // version: goes up with every new picture
  it.fresh = () => { it.version++; for (const f of it.tell) f(); };
  if (video.requestVideoFrameCallback) { const each = () => { it.fresh(); video.requestVideoFrameCallback(each); }; video.requestVideoFrameCallback(each); }
  video.addEventListener('seeked', it.fresh);
  return it;
}

function film(src) {
  const it = player(), { video } = it;
  let url = '', closed = false, seeking = null, next = null;
  it.at = NaN; // the time that was asked for last
  // Is the picture that stands there the one of second t? The browser can say that a search is done a few ms before the
  // picture is there, and then the one before it would be used. The picture itself knows from when to when it counts.
  // odd: pictures that stay although they do not cover what was asked (the sound goes on after the last one).
  const odd = new Set();
  const there = (t) => {
    let f;
    if (video.seeking || video.readyState < 2) return false;
    try { f = new VideoFrame(video); } catch { return true; } // an older browser, or the film was closed
    const { timestamp: from, duration: long } = f; f.close();
    it.shows = from;
    return !long || odd.has(from) || (from <= t * 1e6 + 1000 && t * 1e6 < from + long + 1000);
  };
  async function settle(t) {
    if (there(t)) return;
    let t0 = performance.now(); const began = t0;
    while (!there(t)) {
      const now = performance.now();
      if (closed || next !== null || video.error || now - began > 5000) return;
      if (video.seeking || video.readyState < 2) t0 = now; // (a large film takes its time)
      else if (now - t0 > 250) { odd.add(it.shows); return; }
      await new Promise((r) => setTimeout(r, 1));
    }
    it.fresh();
  }
  it.ready = (async () => {
    try {
      const blob = await readFile(src);
      if (closed) return;
      // From memory: every server can then be scrubbed, also one that cannot send a part of a file.
      url = URL.createObjectURL(blob);
      await new Promise((done, fail) => { video.onloadeddata = done; video.onerror = () => fail(new Error('this browser cannot play this film (mp4 with H.264 and webm work)')); video.src = url; });
      it.fresh();
    } catch (e) { it.problem = e.message; console.warn('bbops live: ' + e.message); for (const f of it.tell) f(); }
  })();
  // To a time. While one search runs only the last time asked for counts.
  it.seek = (t) => {
    it.at = t;
    if (seeking) { next = t; return seeking; }
    return (seeking = (async () => {
      for (next = t; next !== null;) {
        const to = next; next = null;
        await new Promise((done) => { const stop = () => { video.removeEventListener('seeked', stop); video.removeEventListener('error', stop); done(); };
          video.addEventListener('seeked', stop); video.addEventListener('error', stop); video.currentTime = to; });
        if (next === null) await settle(to);
      }
      seeking = null;
    })());
  };
  Object.defineProperty(it, 'busy', { get: () => !!seeking });
  it.close = () => { closed = true; video.pause(); video.removeAttribute('src'); video.load(); if (url) URL.revokeObjectURL(url); };
  return it;
}

function camera(facing, height) {
  const it = player(), { video } = it;
  let closed = false;
  it.ready = (async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('this page may not use the camera (it needs https)');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing === 'back' ? 'environment' : 'user', height: { ideal: height }, width: { ideal: Math.round(height * 16 / 9) }, frameRate: { ideal: 60 } } });
      it.stream = stream;
      if (closed) { stream.getTracks().forEach((t) => t.stop()); return; }
      stream.getVideoTracks()[0].addEventListener('ended', () => { it.problem = 'the camera stopped'; });
      video.srcObject = stream;
      await video.play();
    } catch (e) {
      if (closed) return;
      it.problem = { NotAllowedError: 'the camera is blocked for this site: allow it in the address bar of the browser', NotFoundError: 'there is no camera on this computer', NotReadableError: 'another program is using the camera' }[e.name] || e.message;
      console.warn('bbops live: ' + it.problem); for (const f of it.tell) f();
    }
  })();
  it.close = () => { closed = true; it.stream?.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  return it;
}

// Which second of a film belongs to a step. Two thousandths later than the step
// itself: the pictures of a film change exactly on a step, and there a rounding
// would decide which of the two it is.
// clip: seconds since the clip of a montage that shows it began, counted from where that clip starts in it
// (graph/scenes.js); then that takes the place of the timeline. Left out or NaN: the timeline.
export function filmTime(step, { start, speed, clip }, end, length) {
  const t = start + (Number.isFinite(clip) ? clip : step * DT) * speed + 0.002, last = Math.max(0, length - 0.002);
  if (end === 'loop') return Math.min(((t % length) + length) % length, last);
  return Math.min(Math.max(t, 0), last);
}

// The picture of a camera, drawn once on a canvas of its own at an even size. A camera can give pictures of another
// size than its video says (WebGL2 then showed only a corner of it), WebGPU copies a video a moment after it is asked
// to (the picture can have moved on), and an encoder wants even sizes: this one picture goes on the video card, and in
// a take into its film as well.
function flat(it, from, fw, fh) {
  const w = Math.max(2, fw & ~1), h = Math.max(2, fh & ~1);
  const c = (it.flat ||= new OffscreenCanvas(w, h));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  c.getContext('2d').drawImage(from, 0, 0, w, h);
  return c;
}

// A new picture of a camera into the film of its take, at the step it is first used. When the encoder falls behind,
// a picture is left out: then the one before it stays a step longer, in the take as on the canvas of a slow device.
function keepPicture(it, c, step) {
  const r = it.rec, { width: w, height: h } = c;
  if (!r.made) { r.sink = blobSink(); r.made = createWebm({ width: w, height: h, fps: 60, quantizer: 20, keyEvery: 60, sink: r.sink, realtime: true }); r.w = w; r.h = h; }
  if (r.w !== w || r.h !== h) return; // (a camera that changes its size: the film keeps the first one)
  if (step <= r.last) return; // (two pictures in one step: the film keeps the first)
  if (r.n - r.done > 6) { r.lost++; return; }
  const own = new VideoFrame(c, { timestamp: Math.round(step * 1e6 / 60) });
  r.last = step; r.n++;
  r.tail = r.tail.then(async () => { try { await (await r.made).add(own, 0, step / 60); } finally { own.close(); r.done++; } }).catch((e) => { r.problem = e.message; });
}

// The films and cameras of one running graph.
// list: [{ id, texture, kind: 'film', src, end } or { id, texture, kind: 'camera', facing, size }]
// opt: the numbers of the graph now. changed(): a new picture is there while the clock stands still.
// who: for a comp that is shown more than once (graph/instances.js), which of them this is. They share one player for a
// film as long as they want the same second of it; one that wants another second gets a player of its own.
// room(id): how many pixels of the screen it is shown in, [w, h]: a film that is much larger is made smaller first.
export function createFilms(list, { opt, backend, changed, offline, who = '', room = null }) {
  const items = list.map((l) => ({ ...l, seen: -1, key: '', it: null }));
  const hear = () => changed();
  function attach(x) {
    if (x.key) { x.it.tell.delete(hear); leave(x.key); }
    x.seen = -1; x.it = null; x.key = '';
    opt[x.id + '_iw'] = opt[x.id + '_ih'] = 0; // 0: there is no picture (yet)
    if (x.kind === 'film' ? !x.src : offline) return;
    x.key = [x.id, x.kind, x.kind === 'film' ? x.src : x.facing + x.size].join('|') + (x.alone ? '|' + who : '');
    x.it = take(x.key, () => (x.kind === 'film' ? film(x.src) : camera(x.facing, x.size)));
    x.it.tell.add(hear);
  }
  items.forEach(attach);
  const held = []; // players that stay open for a film that comes later
  // Two that share a player want another second in the same turn: this one goes on by itself.
  function apart(x, t, turn) {
    if (!who || x.alone) return false;
    const was = x.it.asked;
    if (was && was.turn === turn && was.by !== who && Math.abs(was.t - t) > 0.004) { // (what it showed stays until its own player has a picture)
      const [w, h] = [opt[x.id + '_iw'], opt[x.id + '_ih']];
      x.alone = true; attach(x); opt[x.id + '_iw'] = w; opt[x.id + '_ih'] = h;
      return true;
    }
    x.it.asked = { by: who, t, turn };
    return false;
  }
  // The picture a video shows now, not much larger than it is seen: halved as often as fits. Shared by all that show it.
  function fitted(x, w, h) {
    const video = x.it.video, seen = room?.(x.id);
    let k = 1;
    while (seen && w * k / 2 >= seen[0] && h * k / 2 >= seen[1] && Math.min(w, h) * k >= 128) k /= 2;
    if (k === 1) return [video, w, h];
    const small = (x.it.small ||= new Map()), s = small.get(k) || { c: document.createElement('canvas'), version: -1 };
    small.set(k, s);
    if (s.version !== x.it.version || s.c.width !== Math.round(w * k)) {
      s.c.width = Math.round(w * k); s.c.height = Math.round(h * k); s.version = x.it.version;
      const ctx = s.c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(video, 0, 0, s.c.width, s.c.height);
    }
    return [s.c, s.c.width, s.c.height];
  }
  const numbers = (x) => (x.fixed ? { start: 0, speed: 1, clip: NaN } : { start: opt[x.id + '_start'], speed: opt[x.id + '_speed'], clip: opt[x.id + '_clip'] });
  const known = (x) => x.it && x.it.video.readyState >= 2 && x.it.video.videoWidth > 0;

  return {
    has: (key) => items.some((x) => x.kind === 'film' && key === x.id + '_src'),
    load(key, src) { const x = items.find((y) => key === y.id + '_src'); if (x.src === src) return; x.src = src; x.alone = false; attach(x); changed(); },
    // Films that a copy shows later: open and at their first picture already.
    hold(id, srcs) { for (const src of srcs) if (src) { const key = [id, 'film', src].join('|'); take(key, () => film(src)); held.push(key); } },
    holding: () => Promise.all(held.map((k) => open.get(k)?.ready)),
    forget() { for (const x of items) x.seen = -1; }, // (the textures were given back)
    rest() { for (const x of items) if (x.kind === 'film' && x.it && !x.it.video.paused) { x.it.video.pause(); x.it.at = NaN; } },
    srcOf: (id) => items.find((x) => x.id === id)?.src || '',
    get problems() { return items.filter((x) => x.it?.problem).map((x) => [x.id, x.it.problem]); },
    loaded: () => Promise.all(items.filter((x) => x.kind === 'film').map((x) => x.it?.ready)),
    // Every film at the picture of this step, and there before this is done.
    async exact(step, turn = 0) {
      for (const x of items) if (x.kind === 'film' && x.it) {
        await x.it.ready;
        // (a film that is searching says it has no picture: it is waited for, not passed over)
        if (!known(x) && !x.it.busy) continue;
        x.it.video.pause();
        const t = filmTime(step, numbers(x), x.end, x.it.video.duration);
        if (apart(x, t, turn)) { await x.it.ready; if (!known(x)) continue; x.it.video.pause(); }
        if (x.it.at !== t || x.it.busy) await x.it.seek(t);
      }
    },
    // A take of the cameras: record(true) starts, record(false) stops and gives { id: 'local:…' } of the films it made.
    // The recorder lives on the camera itself, so it goes on when the graph is built again in the meantime.
    async record(on) {
      const cams = items.filter((x) => x.kind === 'camera' && x.it);
      if (on) { for (const x of cams) x.it.rec = { made: null, tail: Promise.resolve(), n: 0, done: 0, last: -1, lost: 0 }; return; }
      const got = {};
      for (const x of cams) {
        const r = x.it.rec; x.it.rec = null;
        if (!r?.made) continue;
        await r.tail;
        try {
          const film = await r.made; await film.finish();
          const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
          got[x.id] = await keepFile(new File([r.sink.blob()], `camera-${x.id}-${stamp}.webm`, { type: 'video/webm' }));
        } catch (e) { console.warn('bbops live: the picture of the camera could not be kept: ' + e.message); }
      }
      return got;
    },
    // Right before a frame is drawn. playing: the clock runs by itself.
    // inView: with a Scenes, what is in view (a film nobody sees stops).
    // first: the first step this picture is for (a frame can take several steps; step is the last).
    update(step, playing, inView = null, turn = 0, first = step) {
      for (const x of items) {
        if (inView && !inView.has('f:' + x.id)) { if (x.kind === 'film' && x.it && !x.it.video.paused) { x.it.video.pause(); x.it.at = NaN; } continue; }
        if (!known(x)) continue;
        if (x.kind === 'film' && apart(x, filmTime(step, numbers(x), x.end, x.it.video.duration), turn) && !known(x)) continue;
        const { video } = x.it;
        if (x.kind === 'film') {
          const n = numbers(x), t = filmTime(step, n, x.end, video.duration);
          const runs = playing && n.speed >= 0.1 && n.speed <= 8 && !(x.end === 'hold' && (t <= 0 || t >= video.duration - 0.05));
          if (runs) {
            x.it.at = NaN;
            let off = t - video.currentTime;
            if (x.end === 'loop' && Math.abs(off) > video.duration / 2) off -= Math.sign(off) * video.duration; // round the end
            if (Math.abs(off) > 0.25 * Math.max(1, n.speed)) { if (!x.it.busy) x.it.seek(t).then(() => { x.it.at = NaN; }); }
            else { const rate = n.speed * (1 + Math.max(-0.15, Math.min(0.15, off))); if (Math.abs(video.playbackRate - rate) > 0.01) video.playbackRate = rate; }
            const loud = offline ? 0 : Math.max(0, +opt[x.id + '_volume'] || 0) * (Number.isFinite(opt[x.id + '_loud']) ? opt[x.id + '_loud'] : 1); // its sound, times that of its clip (a render mixes it itself: studio/soundtrack.js)
            if (video.muted !== !(loud > 0)) video.muted = !(loud > 0);
            if (loud > 0 && Math.abs(video.volume - Math.min(1, loud)) > 0.01) video.volume = Math.min(1, loud);
            if (video.paused && !x.it.busy) video.play().catch(() => { video.muted = true; video.play().catch(() => {}); });
            video.loop = x.end === 'loop';
          } else {
            if (!video.paused) video.pause();
            if (x.it.at !== t) x.it.seek(t);
          }
        }
        let [source, w, h] = fitted(x, video.videoWidth, video.videoHeight);
        if (x.kind === 'camera') { w = Math.max(2, w & ~1); h = Math.max(2, h & ~1); } // (see flat)
        if (x.seen === x.it.version && opt[x.id + '_iw'] === w) continue;
        x.seen = x.it.version;
        if (x.kind === 'camera') { source = flat(x.it, source, w, h); if (x.it.rec) keepPicture(x.it, source, first); }
        try { backend.uploadSheet(x.texture, source, w, h); opt[x.id + '_iw'] = w; opt[x.id + '_ih'] = h; } catch (e) { x.it.problem = 'this picture could not be put on the video card: ' + e.message; }
      }
    },
    destroy() { for (const x of items) if (x.key) { x.it.tell.delete(hear); if (x.kind === 'film') x.it.video.pause(); leave(x.key); x.key = ''; } for (const k of held.splice(0)) leave(k); },
  };
}
