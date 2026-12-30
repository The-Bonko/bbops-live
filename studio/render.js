// bbops live studio — an offline render of one Output of a graph.
//
// The graph runs a second time, out of sight, on a page of exactly the format
// of the render (stage.html?render, the same page as the canvas you work on).
// It starts at time 0 and is stepped by hand with the fixed step of 1/60 s, so
// a render does not depend on how fast this computer is, and two renders of
// the same graph are the same file. Every picture is taken off the canvas, the
// Text nodes are drawn on top (a file has no HTML), and it goes to a PNG file,
// a folder of PNG files or an MP4 film (mp4.js). An Output that shows only
// curves can also be an SVG file, or a folder of them: lines, no pixels.
//
// What a render is made of:
//   format   w x h, in the units everything is laid out in (CSS pixels of the canvas)
//   pixels   how many pixels of the file per such unit. The grids of the
//            simulation follow the format, not the pixels: 1920 x 1080 at 2x
//            is the same picture as at 1x, drawn at 3840 x 2160.
//
//
// Nicer than the canvas, only when the Output asks for it:
//   samples     every pixel of the file is the average of 4, 9 or 16 drawn ones
//   motionblur  every picture is the average of so many moments while the shutter was open
//   alpha       no canvas behind it
// All three go through the mixer below. None of them changes the simulation. Without them a
// picture is taken off the canvas as it is.
//
// This file knows nothing of the studio's screen: renders.js is the panel, and
// tools/render.html uses it for the tests.

import { createFilm } from './mp4.js';
import { createWebm } from '../runtime/src/core/webm.js';
import { createSoundtrack, wavOf } from './soundtrack.js';

const STAGE = new URL('stage.html?render=1', import.meta.url).href;
// One picture (of the frame the timeline is at), and files that hold lines instead of pixels.
export const isStill = (file) => file === 'png' || file === 'svg';
export const isVector = (file) => file === 'svg' || file === 'svg sequence';
const LARGEST = 8192; // pixels along a side that every video card can draw
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+v) || lo));

// The films for social media an Output can be made for: format, and what goes after the name.
export const SOCIAL = { 'vertical 9:16': [1080, 1920, 'vertical'], 'feed 4:5': [1080, 1350, 'feed'], 'square 1:1': [1080, 1080, 'square'], 'wide 16:9': [1920, 1080, 'wide'] };
// The longest a film for these is best: Shorts take 3 minutes at most, and a longer Reel is only shown to followers.
export const SOCIAL_LONGEST = 180;

// What the Render section of an Output asks for, with the defaults of the
// library filled in. canvas: [w, h] of the canvas as it is now, for format "canvas".
export function settingsOf(node, def, canvas) {
  const v = (k) => node?.params?.[k] ?? def.params[k].v;
  const social = def.params.social && String(v('file')) === 'mp4' ? String(v('social')) : 'own settings', pick = SOCIAL[social] || (social === 'all four' ? Object.values(SOCIAL)[0] : null);
  if (pick) { // a film for social media: its own format, an mp4 at 30, with the sound
    const own = settingsOf({ ...node, params: { ...node?.params, social: 'own settings', format: 'custom', width: pick[0], height: pick[1], file: 'mp4', fps: '30', sound: 'on' } }, def, canvas);
    const seconds = (own.to - own.from) / 60, all = social === 'all four' ? Object.keys(SOCIAL) : [social];
    return { ...own, social, all, long: pick[2] !== 'wide' && seconds > SOCIAL_LONGEST ? `${Math.round(seconds)} s is longer than the 3 minutes Shorts take, and a Reel that long is only shown to followers` : '' };
  }
  const f = String(v('format'));
  const [w, h] = f === 'canvas' ? canvas : f === 'custom' ? [v('width'), v('height')] : f.split('x').map(Number);
  const file = String(v('file')), ratio = isVector(file) ? 1 : int(parseInt(v('pixels'), 10), 1, 8);
  // "fine": how many pixels are drawn along each side of a pixel of the file, as far as that fits.
  const side = Math.max(int(w, 16, 8192), int(h, 16, 8192)) * ratio, asked = isVector(file) ? 1 : Math.round(Math.sqrt(+v('samples') || 1));
  const blur = isVector(file) ? 0 : parseInt(v('motionblur'), 10) || 0;
  // With motion blur every picture in between is shifted by another part of a pixel (jitter), so those pictures are the
  // samples of a smooth edge as well: only what they do not cover yet is drawn larger. 16 samples with a blur of 16 cost
  // the 16 pictures of the blur, not 16 times their pixels as well.
  const shared = blur > 1 && asked > 1 ? Math.max(1, Math.ceil(Math.sqrt((asked * asked) / blur))) : asked;
  const fine = Math.max(1, Math.min(shared, Math.floor(LARGEST / side)));
  const from = int(v('from'), 1, 1e6), to = Math.max(from, int(v('to'), 1, 1e6));
  return {
    w: int(w, 16, 8192), h: int(h, 16, 8192), ratio, file, from, to, fps: +v('fps') === 30 ? 30 : 60,
    sound: def.params.sound ? String(v('sound')) : 'on',
    quality: String(v('quality')), alpha: file !== 'mp4' && v('background') === 'transparent', name: String(v('name') || '').trim(),
    fine, fewer: fine < shared, // fewer: not as many samples as asked
    jitter: blur > 1 && asked > 1, // the pictures in between are shifted by a part of a pixel each (see shoot)
    passes: isVector(file) ? 1 : int(parseInt(v('passes'), 10), 1, 4096), // (only a project at target Render with paths of light draws them)
    blur, shutter: isStill(file) ? Math.min(60, Math.max(0, +v('exposure'))) : Math.min(1, Math.max(0, +v('shutter'))),
    own: f !== 'canvas', // the Output has a format of its own
  };
}
// The renders of one Output: one, or one for each of "all four", each with the format of its own and its name after the name.
export function jobsOf(s, name) {
  if (!s.social || s.all.length < 2) return [{ ...s, name: s.social ? `${name}_${SOCIAL[s.social][2]}` : name }];
  return s.all.map((k) => ({ ...s, w: SOCIAL[k][0], h: SOCIAL[k][1], social: k, name: `${name}_${SOCIAL[k][2]}`,
    long: SOCIAL[k][2] !== 'wide' ? s.long || '' : '' }));
}
// The size of the file in pixels (a film needs even numbers: one row or column may go).
export function pixelsOf(s) {
  const pw = Math.round(s.w * s.ratio), ph = Math.round(s.h * s.ratio);
  return s.file === 'mp4' || s.file === 'webm' ? [pw - (pw % 2), ph - (ph % 2)] : [pw, ph];
}
// first: the steps up to the first picture. A still is the picture the timeline is at, and that counts from 0: the picture
// of frame 100 is there after 101 steps. A film counts its pictures from 1: its first is frame 0 of the timeline.
export const framesOf = (s, frame = 0) => {
  if (isStill(s.file)) return { first: Math.max(0, frame) + 1, every: 1, count: 1 };
  const every = Math.round(60 / s.fps);
  return { first: s.from, every, count: Math.floor((s.to - s.from) / every) + 1 };
};
// The moments a picture at "frame" is made of, in steps before it: the last is the frame itself.
// shutter: how long it is open, as a part of the time between two pictures (a still: in frames).
export function momentsOf(s, frame) {
  const open = Math.min((s.shutter ?? 0.5) * (isStill(s.file) ? 1 : Math.round(60 / s.fps)), frame - 1); // nothing was before frame 1
  if (!(s.blur > 1) || !(open > 0)) return [0];
  return Array.from({ length: s.blur }, (_, j) => open * (1 - (j + 1) / s.blur));
}
// How good a film is: how coarse a picture may be (H.264's quantizer, lower is finer), and the bits
// per pixel per picture for an encoder that only takes a number of bits.
const FILM = { high: [18, 0.1], medium: [24, 0.05], low: [30, 0.025] };
const WEBM = { high: 16, medium: 26, low: 36 }; // VP9's quantizer, 0 to 63

// The graph on a page of its own, out of sight, ready to be stepped.
export async function openStage({ graph, output, w, h, ratio = 1, quality = 'auto', backend = 'auto', models, comps, look, seed, previews = false, chunk = 0, jitter = false }) {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, { position: 'fixed', left: '0', top: '0', width: '1px', height: '1px', overflow: 'hidden', opacity: '0', pointerEvents: 'none', zIndex: '-1' });
  const frame = document.createElement('iframe');
  frame.tabIndex = -1;
  Object.assign(frame.style, { width: w + 'px', height: h + 'px', border: '0', display: 'block', maxWidth: 'none' });
  host.append(frame); document.body.append(host);
  const close = () => { try { frame.contentWindow?.bbopsLive?.destroy(); } catch { /* gone already */ } host.remove(); };
  try {
    await new Promise((done, fail) => { frame.onload = done; frame.onerror = () => fail(new Error('the page of the render did not load')); frame.src = STAGE; });
    const win = frame.contentWindow;
    if (!win.bbopsMount) throw new Error('the page of the render has no runtime');
    const g = structuredClone(graph);
    // An older graph looked through a camera by showing it: that is the camera of the render too.
    if (g.camera === undefined && ['cameraview', 'cameramix'].includes(g.nodes[g.view]?.type)) g.camera = g.view;
    delete g.view; delete g.viewOut; // a render is the Output, whatever the display flag is on
    if (output) g.output = output;
    const live = await win.bbopsMount({ graph: g, quality, backend, offline: true, pixelRatio: ratio, models, comps, look, style: look, seed, previews, chunk, jitter }); // (style: so the fields that follow its names get its values, as on a page)
    // A kernel with a mistake in it is not a computer without a video card: say which node it is.
    if (live.st.wrong.length) throw Object.assign(new Error(live.st.wrong.map((w) => `${w.node}: ${w.message}`).join('\n')), { wrong: live.st.wrong });
    if (live.backend === 'none') throw new Error('no WebGPU and no WebGL2 for the render' + (live.st.tried.length ? ': ' + live.st.tried.join('; ') : ''));
    await live.loaded();
    // The letters of the page are drawn onto canvases of this document (drawText): they need its fonts too, or a font of
    // a Text (its file, the house font) falls back to another one, or to one of the computer that ignores the width.
    try { for (const face of win.document.fonts) if (!document.fonts.has(face)) document.fonts.add(face); } catch { /* a font of another page that this one does not take */ }
    const stuck = (live.models?.() || []).find((m) => !['on', 'idle'].includes(m.state));
    if (stuck) throw new Error(live.problems().find((p) => p.node === stuck.node)?.message || 'the model of a Live Depth is not ready');
    return { live, win, background: win.getComputedStyle(win.document.documentElement).backgroundColor, close };
  } catch (e) { close(); throw e; }
}

// Averages pictures into one, w x h pixels, each "fine" x "fine" drawn ones.
// The drawn pixels of one moment are averaged as the numbers they are, like the smooth edge of a
// letter or a shape on the canvas. Moments are averaged as light, like a shutter that is open: a bright dot
// that moves leaves a bright line. A pixel that is the same in all of them comes out exactly as it was.
function createMixer(w, h, fine, alpha) {
  const W = w * fine, H = h * fine, full = 255 * fine * fine, n = w * h;
  const toLight = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  const toNumber = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
  const light = Float64Array.from({ length: full + 1 }, (_, i) => toLight(i / full));
  const sum = new Float32Array(n * 3), cover = alpha ? new Float32Array(n) : null, row = new Uint32Array(w * 4);
  let count = 0;
  const context = () => new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  return {
    // The picture is drawn on these: on the canvas colour, or (alpha) on black for its colour and on nothing for its coverage.
    solid: context(), clear: alpha ? context() : null,
    add() {
      const c = this.solid.getImageData(0, 0, W, H).data, a = alpha ? this.clear.getImageData(0, 0, W, H).data : null;
      for (let y = 0, i = 0; y < h; y++) {
        row.fill(0);
        for (let j = 0; j < fine; j++) {
          let k = (y * fine + j) * W * 4;
          for (let x = 0; x < w; x++) for (let f = 0; f < fine; f++, k += 4) {
            row[x * 4] += c[k]; row[x * 4 + 1] += c[k + 1]; row[x * 4 + 2] += c[k + 2];
            // Light that was added without covering covers as much as it is bright, or a file could not hold it.
            if (a) row[x * 4 + 3] += Math.max(a[k + 3], c[k], c[k + 1], c[k + 2]);
          }
        }
        for (let x = 0; x < w; x++, i++) {
          const r = row[x * 4], g = row[x * 4 + 1], b = row[x * 4 + 2];
          if (!a) { sum[i * 3] += light[r]; sum[i * 3 + 1] += light[g]; sum[i * 3 + 2] += light[b]; continue; }
          const q = row[x * 4 + 3];
          if (!q) continue;
          cover[i] += q / full;
          sum[i * 3] += toLight(r / q) * q / full; sum[i * 3 + 1] += toLight(g / q) * q / full; sum[i * 3 + 2] += toLight(b / q) * q / full;
        }
      }
      count++;
    },
    // The average, put on a canvas, and ready for the next one. What falls between two of the 256 steps
    // is scattered over both, always the same way, so a soft gradient shows no bands.
    finish(ctx) {
      const out = new ImageData(w, h), d = out.data;
      for (let i = 0; i < n; i++) {
        let s = Math.imul(i + 1, 0x9e3779b1); s = Math.imul(s ^ (s >>> 15), 0x85ebca6b); s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35); s ^= s >>> 16;
        const scatter = ((s >>> 0) / 4294967296 - 0.5) * 0.99, all = alpha ? cover[i] : count;
        if (all > 0) for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.round(toNumber(Math.min(1, sum[i * 3 + k] / all)) * 255 + scatter);
        d[i * 4 + 3] = alpha ? Math.round(all / count * 255 + scatter) : 255;
      }
      ctx.putImageData(out, 0, 0);
      sum.fill(0); cover?.fill(0); count = 0;
    },
  };
}

// One render. job: { graph, output, w, h, ratio, file, from, to, fps, quality, alpha, fine, blur, shutter, name, frame, backend, target }
//   file     'png' or 'svg' (the one frame "frame"), 'png sequence', 'svg sequence' or 'mp4' (from … to)
//   target   the quality of the runtime the project runs at (low, high, ultra)
//   models   a folder with copies of the model files of Live Depth, instead of the ones in this browser
// store: where the files go (dirStore or memoryStore below).
// progress({ done, total, frame, canvas }) after every picture; stopped() true ends it early.
export async function render(job, { store, progress = () => {}, stopped = () => false } = {}) {
  const t0 = performance.now();
  const webm = job.file === 'webm', film = job.file === 'mp4' || webm, seq = job.file.endsWith(' sequence'), vector = isVector(job.file), ext = vector ? '.svg' : '.png';
  const { first, every, count } = framesOf(job, job.frame);
  const [cw, ch] = pixelsOf(job);
  const fine = job.fine || 1, blur = !vector && job.blur > 1;
  const stage = await openStage({ ...job, ratio: job.ratio * fine, quality: job.target || 'auto', jitter: !!job.jitter && blur });
  // A canvas in memory, not one of the video card: the picture is then copied off the page's canvas
  // at once. A canvas of the video card may put that off until the page's picture is gone, and the
  // file is then empty (seen now and then, with nothing in the console).
  const out = new OffscreenCanvas(cw, ch), ctx = out.getContext('2d', { willReadFrequently: true });
  const grab = (canvas) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    if (!job.alpha) { ctx.fillStyle = stage.background; ctx.fillRect(0, 0, cw, ch); }
    ctx.drawImage(canvas, 0, 0);
    stage.live.drawText(ctx, job.ratio);
    if (!job.alpha && ctx.getImageData(0, 0, 1, 1).data[3] !== 255) throw new Error('the picture could not be read from the canvas');
  };
  const mixer = !vector && (fine > 1 || blur || job.alpha) ? createMixer(cw, ch, fine, job.alpha) : null;
  const result0 = {};
  const put = (x, canvas, behind) => {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, cw * fine, ch * fine);
    if (behind) { x.fillStyle = behind; x.fillRect(0, 0, cw * fine, ch * fine); }
    x.drawImage(canvas, 0, 0);
    stage.live.drawText(x, job.ratio * fine);
  };
  const mix = (canvas) => {
    put(mixer.solid, canvas, job.alpha ? '#000' : stage.background);
    if (mixer.clear) put(mixer.clear, canvas);
    if (mixer.solid.getImageData(0, 0, 1, 1).data[3] !== 255) throw new Error('the picture could not be read from the canvas');
    mixer.add();
  };
  // The Render target follows whole paths of light: the picture of a step is drawn "light passes" times, each adding
  // paths to the mean (runtime/src/graph/pathtrace.js). Any other project is drawn once, as it was.
  const passes = stage.live.passes ? Math.max(1, job.passes || 1) : 1;
  result0.passes = passes;
  // A Sculpt on bricks works out at most 256 strokes a picture (graph/sculpt.js COOK_PASSES): while one still has strokes
  // to do, the picture is drawn again in place, without a step, so a frame is taken only once all of its clay is there.
  const cooking = () => !!stage.live.sculpting?.().length;
  const cookAll = () => { for (let i = 0; i < 400 && cooking(); i++) if (!stage.live.picture(() => {})) break; };
  const step = async (n, take = null, remember = false) => {
    let missed = false;
    await stage.live.step(n, take && ((c) => { if (cooking()) missed = true; else take(c); }), remember);
    if (!cooking() && !missed) return;
    cookAll();
    if (missed) stage.live.picture(take);
  };
  // One picture after "steps" steps, handed to take.
  const draw = async (steps, take) => {
    if (passes < 2) return step(steps, take);
    await step(steps);
    for (let i = 1; i < passes; i += 16) { if (stopped()) return; await stage.live.refine(Math.min(16, passes - i), i + 16 >= passes ? take : null, i); }
  };
  // "steps" steps on, to the picture at "frame". Says false when it was stopped halfway the picture.
  async function shoot(steps, frame) {
    // What blurs by itself (a Render Points with streaks "blur") has the shutter open as long as a picture of this
    // file says: of a film at 30 a second twice as long as on the canvas.
    const alone = isStill(job.file) ? null : Math.min(1, Math.max(0, job.shutter ?? 0.5)) * every;
    stage.live.shutter?.(alone);
    if (!mixer) { await draw(steps, grab); return !stopped() || passes < 2; }
    const moments = blur ? momentsOf(job, frame) : [0];
    // jitter: the k-th picture of a frame is shifted by the k-th place of a sequence that fills a pixel evenly (R2), in
    // pixels of the stage; the simulation steps without it.
    const shift = (k) => stage.live.jitter?.(jittered ? ((0.5 + k * 0.7548776662) % 1) - 0.5 : 0, jittered ? ((0.5 + k * 0.5698402910) % 1) - 0.5 : 0);
    const jittered = !!job.jitter && blur && !!stage.live.jitter;
    if (moments.length === 1 && jittered) {
      // (the first picture of a film has no time before it: the same moment, shifted as often as the others are drawn)
      await step(steps);
      for (let k = 0; k < job.blur; k++) { if (stopped()) { shift(0); return false; } shift(k); await stage.live.between(1, mix, Math.ceil(passes / job.blur)); }
      shift(0);
    } else if (moments.length === 1) { await draw(steps, mix); if (passes > 1 && stopped()) return false; }
    else {
      // Every picture in between smears over its own part of the time the shutter is open, up to the next one: so all
      // of them together are one unbroken smear, and few of them are enough.
      stage.live.shutter?.((moments[0] - moments[1]));
      let back = Math.floor(moments[0]) + 1, j = 0; // the steps the shutter is open in
      if (steps > back) await step(steps - back);
      while (back--) {
        await step(1, null, true);
        for (; j < moments.length && moments[j] >= back; j++) { if (stopped()) { shift(0); return false; } shift(j); await stage.live.between(1 - (moments[j] - back), mix, Math.ceil(passes / moments.length)); }
        shift(0); // (the next step is simulated as it is)
      }
    }
    mixer.finish(ctx);
    return true;
  }
  // into: a folder of pictures of an earlier render that stopped (the card gave up): it goes on in that folder.
  const ending = webm ? '.webm' : '.mp4', base = seq && job.into ? job.into : await free(store, job.name || 'render', film ? ending : seq ? '' : ext);
  const result = { kind: job.file, name: base + (film ? ending : seq ? '' : ext), w: cw, h: ch, fps: film || seq ? job.fps : 0, first, every, frames: 0, bytes: 0, stopped: false, backend: stage.live.backend, passes: result0.passes };
  let movie = null, thumb = null;
  try {
    const why = vector && stage.live.notVector();
    if (why) throw new Error(why);
    const folder = seq ? await store.folder(base) : null;
    let sum = 2166136261;
    // A WebM (webm.js) holds the coverage too, when the background is transparent; an mp4 cannot.
    if (webm) movie = await createWebm({ width: cw, height: ch, fps: job.fps, alpha: !!job.alpha, quantizer: (WEBM[job.quality] || WEBM.high), sink: await store.file(result.name) });
    else if (film) movie = await createFilm({ width: cw, height: ch, fps: job.fps, quantizer: (FILM[job.quality] || FILM.high)[0], bitrate: Math.round(cw * ch * job.fps * (FILM[job.quality] || FILM.high)[1]), sink: await store.file(result.name) });
    if (movie) result.codec = movie.codec;
    // The sound the project hears (soundtrack.js): into the film, or beside a sequence as a WAV file. sound "off" leaves it out.
    const track = ((film && !webm) || seq) && job.sound !== 'off' ? createSoundtrack(stage.live) : null;
    for (let i = 0; i < count; i++) {
      if (stopped()) { result.stopped = true; break; }
      const frame = first + i * every;
      if (!(await shoot(i ? every : first, frame))) { result.stopped = true; break; }
      if (stage.live.st.frame !== frame) throw new Error(`the render is at step ${stage.live.st.frame} where frame ${frame} was asked`);
      track?.at(frame);
      if (film) {
        const rgba = ctx.getImageData(0, 0, cw, ch).data;
        // job.sum: a checksum over the pictures that go into the film (for tests: the pictures of
        // two renders are the same, but a video card may pack them into different bytes)
        if (job.sum) { let h = sum; const u = new Uint32Array(rgba.buffer, 0, rgba.length >> 2); for (let j = 0; j < u.length; j++) h = Math.imul(h ^ u[j], 16777619); sum = h; }
        await movie.add(rgba, i);
      }
      else {
        const bytes = vector ? new TextEncoder().encode(stage.live.svg(job.alpha ? '' : stage.background))
          : new Uint8Array(await (await out.convertToBlob({ type: 'image/png' })).arrayBuffer());
        const sink = await (folder || store).file(seq ? `${base}_${String(frame).padStart(5, '0')}${ext}` : result.name);
        await sink.write(bytes); await sink.close();
        result.bytes += bytes.length;
      }
      result.frames = i + 1; result.banded = stage.live.banded?.() || 0; result.card = stage.live.times?.() || null; // (ms on the card per pass, a mean over the pictures)
      if (i === Math.floor((count - 1) / 2)) thumb = await small(out);
      progress({ done: i + 1, total: count, frame, canvas: out, name: result.name, every });
    }
    if (film && job.sum) result.sum = (sum >>> 0).toString(16).padStart(8, '0');
    const sound = track && result.frames ? await track.mix(first, result.frames * every) : null;
    if (sound) { result.soundOf = track.names; if (job.soundCodecs) sound.codecs = job.soundCodecs; }
    if (movie) {
      if (result.frames) { const done = await movie.finish(sound); result.bytes = done.bytes; result.sound = done.sound; } else await movie.abort();
      movie = null;
    }
    if (seq && sound) {
      const bytes = wavOf(sound), sink = await folder.file(base + '.wav');
      await sink.write(bytes); await sink.close();
      result.bytes += bytes.length; result.sound = 'WAV';
    }
    if (!thumb && result.frames) thumb = await small(out);
  } catch (e) {
    await movie?.abort();
    throw e;
  } finally { await stage.live.saved().catch(() => {}); stage.close(); }
  result.thumb = thumb; result.ms = performance.now() - t0;
  return result;
}

// A name nothing in the store has yet: name, name_2, name_3, …
// About how much memory of the video card a render takes, in bytes, before it starts: every grid of the graph at the target
// of the render, both its halves. A grid of a fixed size (the box of a volume) is what it is; one that follows the canvas
// is worked out from the format. It is the grids that make it large: 384 cells each way in a Volume Grow are 1.9 GB.
// (A guess on the high side: not every grid has two halves.)
// job.built: { grids, blendGrids } of a build of this graph at this target that the page already made: then it is not
// compiled again here.
export async function memoryOf(job) {
  const level = ['low', 'high', 'ultra'].includes(job.target) ? job.target : 'high';
  const f = job.built ? { grids: job.built.grids, blends: job.built.blendGrids.map((grid) => ({ grid })) } : (await import('../runtime/src/graph/compile.js')).compileGraph(structuredClone(job.graph), { level });
  const cell = { low: 4, high: 3, ultra: 2 }[level], gw = Math.ceil(job.w / cell), gh = Math.ceil(job.h / cell);
  // With motion blur, what moves inside a step is kept twice more: as it was one step ago, and mixed ("blends").
  const mixed = job.blur > 1 ? new Set((f.blends || []).map((x) => x.grid)) : new Set();
  let bytes = 0;
  for (const [name, g] of Object.entries(f.grids || {})) {
    const o = typeof g === 'object' ? g : { prec: g }, texel = o.prec === 'f16' ? 8 : o.prec === 'r32' ? 4 : 16;
    const cells = o.size ? o.size[0] * o.size[1] : Math.ceil(gw / (o.scale || 1)) * Math.ceil(gh / (o.scale || 1));
    bytes += cells * texel * (mixed.has(name) ? 4 : 2);
  }
  const [pw, ph] = pixelsOf(job);
  return bytes + pw * ph * 4 * 4 * (job.fine || 1) ** 2; // (and the pictures)
}
// Past this a render asks first: a card with less memory than the studio's may give up halfway.
export const MEMORY_ASK = 8e9;

async function free(store, name, ext) {
  const clean = name.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_').replace(/^\.+/, '') || 'render';
  for (let n = 1; ; n++) { const base = n > 1 ? `${clean}_${n}` : clean; if (!(await store.exists(base + ext))) return base; }
}

// A small picture of a canvas, as text (for the gallery).
async function small(canvas, box = 240) {
  const k = Math.min(1, box / Math.max(canvas.width, canvas.height));
  const c = new OffscreenCanvas(Math.max(1, Math.round(canvas.width * k)), Math.max(1, Math.round(canvas.height * k)));
  c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
  return new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(blob); });
}

// ------------------------------------------------------------------ stores
// A folder of this computer (or of the browser's own storage): files are written as they come.
export function dirStore(dir) {
  const has = async (name) => { try { await dir.getFileHandle(name); return true; } catch { try { await dir.getDirectoryHandle(name); return true; } catch { return false; } } };
  return {
    dir,
    exists: has,
    async file(name) {
      const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
      return { write: (bytes) => w.write(bytes), patch: (position, data) => w.write({ type: 'write', position, data }), close: () => w.close() };
    },
    async folder(name) { return dirStore(await dir.getDirectoryHandle(name, { create: true })); },
    // The file, or the files of a folder in order of name.
    async read(name) { return (await dir.getFileHandle(name)).getFile(); },
    async list(name) {
      const d = await dir.getDirectoryHandle(name), files = [];
      for await (const [n, h] of d.entries()) if (h.kind === 'file') files.push(n);
      return { names: files.sort(), read: async (n) => (await d.getFileHandle(n)).getFile() };
    },
    remove: (name) => dir.removeEntry(name, { recursive: true }),
  };
}
// In memory, for a test (and for a browser without folders).
export function memoryStore(files = new Map(), prefix = '') {
  return {
    files,
    exists: async (name) => files.has(prefix + name) || [...files.keys()].some((k) => k.startsWith(prefix + name + '/')),
    async file(name) {
      const parts = [], patches = [];
      return {
        write: async (bytes) => { parts.push(bytes); },
        patch: async (position, data) => { patches.push([position, data]); },
        close: async () => {
          let n = 0; for (const p of parts) n += p.length;
          const all = new Uint8Array(n); let k = 0; for (const p of parts) { all.set(p, k); k += p.length; }
          for (const [at, d] of patches) all.set(d, at);
          files.set(prefix + name, all);
        },
      };
    },
    folder: async (name) => memoryStore(files, prefix + name + '/'),
    read: async (name) => new Blob([files.get(prefix + name)]),
    list: async (name) => { const p = prefix + name + '/'; return { names: [...files.keys()].filter((k) => k.startsWith(p)).map((k) => k.slice(p.length)).sort(), read: async (n) => new Blob([files.get(p + n)]) }; },
    remove: async (name) => { for (const k of [...files.keys()]) if (k === prefix + name || k.startsWith(prefix + name + '/')) files.delete(k); },
  };
}
