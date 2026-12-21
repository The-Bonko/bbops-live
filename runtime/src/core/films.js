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
// A camera is live: it gives the last picture it made.

import { readFile } from './files.js';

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
export function filmTime(step, { start, speed }, end, length) {
  const t = start + step * DT * speed + 0.002, last = Math.max(0, length - 0.002);
  if (end === 'loop') return Math.min(((t % length) + length) % length, last);
  return Math.min(Math.max(t, 0), last);
}

// The films and cameras of one running graph.
// list: [{ id, texture, kind: 'film', src, end } or { id, texture, kind: 'camera', facing, size }]
// opt: the numbers of the graph now. changed(): a new picture is there while the clock stands still.
export function createFilms(list, { opt, backend, changed, offline }) {
  const items = list.map((l) => ({ ...l, seen: -1, key: '', it: null }));
  const hear = () => changed();
  function attach(x) {
    if (x.key) { x.it.tell.delete(hear); leave(x.key); }
    x.seen = -1; x.it = null; x.key = '';
    opt[x.id + '_iw'] = opt[x.id + '_ih'] = 0; // 0: there is no picture (yet)
    if (x.kind === 'film' ? !x.src : offline) return;
    x.key = [x.id, x.kind, x.kind === 'film' ? x.src : x.facing + x.size].join('|');
    x.it = take(x.key, () => (x.kind === 'film' ? film(x.src) : camera(x.facing, x.size)));
    x.it.tell.add(hear);
  }
  items.forEach(attach);
  const numbers = (x) => ({ start: opt[x.id + '_start'], speed: opt[x.id + '_speed'] });
  const known = (x) => x.it && x.it.video.readyState >= 2 && x.it.video.videoWidth > 0;

  return {
    has: (key) => items.some((x) => x.kind === 'film' && key === x.id + '_src'),
    load(key, src) { const x = items.find((y) => key === y.id + '_src'); if (x.src === src) return; x.src = src; attach(x); changed(); },
    srcOf: (id) => items.find((x) => x.id === id)?.src || '',
    get problems() { return items.filter((x) => x.it?.problem).map((x) => [x.id, x.it.problem]); },
    loaded: () => Promise.all(items.filter((x) => x.kind === 'film').map((x) => x.it?.ready)),
    // Every film at the picture of this step, and there before this is done.
    async exact(step) {
      for (const x of items) if (x.kind === 'film' && x.it) {
        await x.it.ready;
        if (!known(x)) continue;
        x.it.video.pause();
        const t = filmTime(step, numbers(x), x.end, x.it.video.duration);
        if (x.it.at !== t || x.it.busy) await x.it.seek(t);
      }
    },
    // Right before a frame is drawn. playing: the clock runs by itself.
    // inView: with a Scenes, what is in view (a film nobody sees stops).
    update(step, playing, inView = null) {
      for (const x of items) {
        if (inView && !inView.has('f:' + x.id)) { if (x.kind === 'film' && x.it && !x.it.video.paused) { x.it.video.pause(); x.it.at = NaN; } continue; }
        if (!known(x)) continue;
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
            if (video.paused && !x.it.busy) video.play().catch(() => {});
            video.loop = x.end === 'loop';
          } else {
            if (!video.paused) video.pause();
            if (x.it.at !== t) x.it.seek(t);
          }
        }
        if (x.seen === x.it.version) continue;
        x.seen = x.it.version;
        const w = video.videoWidth, h = video.videoHeight;
        try { backend.uploadSheet(x.texture, video, w, h); opt[x.id + '_iw'] = w; opt[x.id + '_ih'] = h; } catch (e) { x.it.problem = 'this picture could not be put on the video card: ' + e.message; }
      }
    },
    destroy() { for (const x of items) if (x.key) { x.it.tell.delete(hear); if (x.kind === 'film') x.it.video.pause(); leave(x.key); x.key = ''; } },
  };
}
