// bbops live studio — the Audio view of the context panel: the sound of an Audio In over the timeline.
//
// From top to bottom: the waveform; the spectrum (low at the bottom, high at the top, spaced as the ear hears); and a
// lane with the ticks of every Onset, the beats and bars of a Beat, and the parts of a Sections. Every Band that
// listens to this Audio In is a box over the spectrum, between its two frequencies, with its curve in it. The blocks
// can sit inside a subnet: they are found through its inputs (sound.js).
//
//   over the spectrum   drag over an empty part to make a Band of that range; drag a box to move it, or its upper or
//                       lower edge to move one frequency; a click on a box selects its node
//   in the lane         drag a border of a part to move it; double-click to split a part there, or on a border to
//                       join the two parts beside it; a click selects the Sections
//
// The view only sets nodes: the blocks are in the graph, and the numbers are those of the page (sound.js).

import { BANDS, FPS, bandAt, hzAt } from '../runtime/src/core/audiotable.js';
import { hubIn, listenersOf, sourceOf } from './sound.js';
import { token } from './tokens.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const LEFT = 34, WAVE = 46, SPEC = 230, LANE = 34, GAP = 6, EDGE = 5, AUDIO = '#ff9a3c', BAND = '#7bd88f', MARK = '#c9a7ff';
const nice = (hz) => (hz >= 1000 ? +(hz / 1000).toPrecision(2) + 'k' : String(Math.round(hz)));
const round = (hz) => { const k = 10 ** Math.max(0, Math.floor(Math.log10(hz)) - 1); return Math.round(hz / k) * k; };
// A colour for a loudness of 0 to 1: from the panel to orange to white.
const heat = (v) => [Math.min(255, 30 + v * 420), Math.min(255, 22 + Math.max(0, v - 0.25) * 330), Math.min(255, 28 + Math.max(0, v - 0.6) * 560)];
const TOP = WAVE + GAP, LANE_Y = WAVE + GAP + SPEC + GAP;

// io: { sounds (sound.js), level() → { g, prefix, root, path }, library(), frame(), duration() in seconds,
//       addBand(input id, low, high) → id, moveBand(block, low, high, done), setCuts(block, text, done), select(block),
//       take(input, on): record a take of a live Audio In, or stop and keep it }
// An Audio In that listens live (the microphone, the page) has no file to draw: the view says what it hears and has a
// button to record a take, which becomes the file of that Audio In.
//   a block: { id, path, prefix, g, node } of sound.js
export function createAudioView(root, io) {
  const head = el('p', { className: 'hint' }), cv = el('canvas', { className: 'audioview' });
  const help = el('p', { className: 'hint', textContent: 'Drag over the spectrum to make a Band of that range; drag a box to move it, or its edge to move one frequency. In the lane below: drag a border of a part, double-click to split a part or to join two.' });
  const rec = el('button', { type: 'button', className: 'take', hidden: true });
  root.append(head, rec, cv, help);
  let subject = null, on = false, drag = null, sig = '', spec = null, last = null;
  const lib = () => io.library();

  // The Audio In this view is about: { id, path, flat, node }: the one selected, the one a selected block listens to
  // (also from inside a subnet), else the first of the level.
  function input() {
    const { g, prefix, root: top, path } = io.level(), flat = subject?.flat?.[0], id = flat && flat.startsWith(prefix) ? flat.slice(prefix.length) : null, n = id && g.nodes[id];
    if (n?.type === 'audioin') return { id, path, flat: prefix + id, node: n };
    if (n?.type === 'audiohub') return hubIn(top, path, id, lib());
    if (n) { const s = sourceOf(top, path, id, lib()); if (s) return s; }
    const first = Object.keys(g.nodes).find((k) => ['audioin', 'audiohub'].includes(g.nodes[k].type));
    if (first && g.nodes[first].type === 'audiohub') return hubIn(top, path, first, lib());
    return first ? { id: first, path, flat: prefix + first, node: g.nodes[first] } : null;
  }
  const blocks = (src) => (src ? listenersOf(io.level().root, src.path, src.id, lib()) : []);
  const range = (b) => { const p = lib().band.params; return [+(b.node.params?.low ?? p.low.v), +(b.node.params?.high ?? p.high.v)]; };
  const Y = (hz) => TOP + (1 - bandAt(hz) / BANDS) * SPEC, HZ = (y) => hzAt(Math.min(BANDS, Math.max(0, (1 - (y - TOP) / SPEC) * BANDS)));
  const same = (a, b) => a && b && a.flat === b.flat;
  const picked = (b) => io.selected?.() === b.id && b.path.join() === io.level().path.join();

  function paint() {
    if (!on || !root.isConnected || root.hidden) return;
    const src = input(), node = src?.node, t = src && io.sounds.table(src.flat);
    const w = Math.max(120, root.clientWidth - 8), h = LANE_Y + LANE + 14, f = io.frame(), end = Math.max(1, Math.round(io.duration() * 60));
    const live = node && node.params?.from && node.params.from !== 'file' ? io.sounds.live(src.flat) || { from: node.params.from } : null;
    rec.hidden = !live;
    if (live) {
      head.textContent = `${live.from === 'mic' ? 'The microphone' : 'The sound of the page'}, live: ${live.hears ? 'it hears something' : live.from === 'mic' ? 'waiting for the microphone (the browser asks first)' : 'waiting for an <audio> or <video> with data-live-audio to play'}. Play the timeline to listen.`;
      rec.textContent = live.recording ? '■ Stop, and keep the take' : '● Record a take';
      rec.title = live.recording ? 'The take becomes a sound file in this browser, and this Audio In reads it from now on: exact again' : 'Keep what it hears from now on, as a sound file';
      rec.disabled = !live.hears && !live.recording;
      rec.onclick = () => io.take?.(src, !live.recording);
      help.hidden = true;
      paintLive(src, w, h);
      return;
    }
    head.textContent = !src ? 'No Audio In on this level. Add one (Tab, "Audio In") and choose a sound file.' : !node.params?.src ? `Choose a sound file in the panel of the ${src.owner ? 'Audio Hub' : 'Audio In'}.` : !t ? 'Reading the file…' : `${decodeURIComponent(String(node.params.src).split('/').pop()).slice(0, 48)} · ${t.seconds.toFixed(1)} s` +
      (src.owner ? '. An Audio Hub: its Bands follow its sliders; press I to see them, and Make editable to move them here.' : '');
    help.hidden = !t || !!src.owner;
    const list = blocks(src), now = [w, h, f, end, src?.flat, t?.src, t?.steps, io.sounds.version, JSON.stringify(node?.params), list.map((b) => b.flat + JSON.stringify(b.node.params)).join(), io.selected?.(), drag && JSON.stringify(drag.show)].join('|');
    if (now === sig) return;
    sig = now;
    const dpr = devicePixelRatio || 1;
    cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d'), wide = w - LEFT, X = (q) => LEFT + (q / end) * wide;
    c.scale(dpr, dpr); c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.04)'; c.fillRect(LEFT, 0, wide, WAVE); c.fillRect(LEFT, TOP, wide, SPEC); c.fillRect(LEFT, LANE_Y, wide, LANE);
    last = null;
    if (!t) return;
    const step = (q) => io.sounds.fileStep(q, node, lib(), t.steps);
    const at = Array.from({ length: Math.ceil(wide) + 1 }, (_, x) => step(Math.min(end - 1, Math.floor(x / wide * end)))); // the step of the file under every pixel
    last = { src, t, wide, end, at, list, locked: !!src.owner };
    // The waveform.
    c.fillStyle = AUDIO;
    for (let x = 0; x < wide; x++) {
      let lo = 0, hi = 0;
      for (let q = Math.floor(x / wide * end); q < Math.max(Math.floor(x / wide * end) + 1, Math.floor((x + 1) / wide * end)); q++) { const k = step(q); lo = Math.min(lo, t.wave[k * 2]); hi = Math.max(hi, t.wave[k * 2 + 1]); }
      c.fillRect(LEFT + x, WAVE / 2 - hi * (WAVE / 2 - 2), 1, Math.max(1, (hi - lo) * (WAVE / 2 - 2)));
    }
    // The spectrum: drawn again only when the file, the width or the way it is heard changed.
    const key = [t.src, t.steps, wide, end, node.params?.start, node.params?.end].join();
    if (spec?.key !== key) {
      const img = new ImageData(Math.max(1, Math.round(wide)), SPEC), most = 1e-10;
      for (let x = 0; x < img.width; x++) {
        const k = step(Math.floor(x / img.width * end));
        for (let y = 0; y < SPEC; y++) {
          const b = Math.min(BANDS - 1, Math.floor((1 - (y + 0.5) / SPEC) * BANDS)), p = t.bands[k * BANDS + b];
          const v = Math.min(1, Math.max(0, (10 * Math.log10(p + most) + 70) / 70)), [r, gg, bb] = heat(v), o = (y * img.width + x) * 4;
          img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = bb; img.data[o + 3] = 255;
        }
      }
      spec = { key, bitmap: null }; createImageBitmap(img).then((b) => { if (spec.key === key) { spec.bitmap = b; sig = ''; paint(); } });
    }
    if (spec.bitmap) c.drawImage(spec.bitmap, LEFT, TOP, wide, SPEC);
    // The frequencies.
    c.font = '10px ui-monospace, Consolas, monospace'; c.fillStyle = 'rgba(255,255,255,0.5)'; c.textAlign = 'right'; c.textBaseline = 'middle';
    for (const hz of [50, 100, 250, 500, 1000, 2500, 5000, 10000]) { c.fillText(nice(hz), LEFT - 4, Y(hz)); c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(LEFT, Math.round(Y(hz)), wide, 1); c.fillStyle = 'rgba(255,255,255,0.5)'; }
    c.textAlign = 'left';
    // A column of a block along the pixels; where it changes from one pixel to the next.
    const col = (b, out) => io.sounds.column(b.flat, out);
    const changes = (v) => { const xs = []; if (!v) return xs; for (let x = 1; x < at.length; x++) if (at[x] >= 0 && at[x - 1] >= 0 && v[at[x]] !== v[at[x - 1]]) xs.push(x); return xs; };
    // The Bands as boxes, with their curve.
    for (const b of list.filter((q) => q.node.type === 'band')) {
      const [lo, hi] = drag?.band && same(drag.band, b) ? drag.show : range(b), y0 = Y(Math.max(lo, hi)), y1 = Y(Math.min(lo, hi)), sel = picked(b), v = col(b, 'out');
      c.fillStyle = sel ? 'rgba(123,216,143,0.16)' : 'rgba(123,216,143,0.07)'; c.fillRect(LEFT, y0, wide, y1 - y0);
      c.strokeStyle = sel ? BAND : 'rgba(123,216,143,0.6)'; c.lineWidth = sel ? 2 : 1; c.strokeRect(LEFT + 0.5, y0 + 0.5, wide - 1, Math.max(1, y1 - y0 - 1));
      if (v && y1 - y0 > 8) {
        c.beginPath(); c.lineWidth = 1.3;
        for (let x = 0; x <= wide; x += 2) { const k = at[Math.min(at.length - 1, x)], y = y1 - 3 - Math.min(1, k < 0 ? 0 : v[k]) * (y1 - y0 - 6); x ? c.lineTo(LEFT + x, y) : c.moveTo(LEFT + x, y); }
        c.stroke();
      }
      c.fillStyle = BAND; c.fillText(`${b.node.title || 'Band'} ${nice(Math.min(lo, hi))}–${nice(Math.max(lo, hi))}`, LEFT + 4, y0 + 8);
    }
    if (drag?.kind === 'new') { const [lo, hi] = drag.show; c.strokeStyle = '#fff'; c.setLineDash([4, 3]); c.strokeRect(LEFT + 0.5, Y(Math.max(lo, hi)), wide - 1, Y(Math.min(lo, hi)) - Y(Math.max(lo, hi))); c.setLineDash([]); }
    // The lane: beats and bars, the ticks of every Onset, the parts of a Sections.
    for (const b of list.filter((q) => q.node.type === 'beat')) {
      const beats = changes(col(b, 'beat')), bars = new Set(changes(col(b, 'bar')));
      if (beats.length > wide / 3) { for (const x of bars) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(LEFT + x, LANE_Y, 1, LANE); } continue; }
      for (const x of beats) { c.fillStyle = bars.has(x) ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)'; c.fillRect(LEFT + x, bars.has(x) ? LANE_Y : LANE_Y + LANE / 2, 1, bars.has(x) ? LANE : LANE / 2); }
      const m = io.sounds.marks(b.flat);
      if (m) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.textAlign = 'right'; c.fillText(`${m.tempo.toFixed(1)} bpm`, w - 4, LANE_Y + LANE - 7); c.textAlign = 'left'; }
    }
    for (const b of list.filter((q) => q.node.type === 'onset')) {
      c.fillStyle = picked(b) ? '#fff' : AUDIO;
      for (const x of changes(col(b, 'count'))) c.fillRect(LEFT + x, LANE_Y + 2, 1.5, LANE / 2 - 2);
    }
    const secs = list.find((q) => q.node.type === 'sections' && picked(q)) || list.find((q) => q.node.type === 'sections');
    if (secs) {
      const idx = col(secs, 'index'), sel = picked(secs);
      if (idx) {
        let from = 0;
        const span = (a, b2, i) => { c.fillStyle = i % 2 ? 'rgba(201,167,255,0.10)' : 'rgba(201,167,255,0.20)'; c.fillRect(LEFT + a, LANE_Y + LANE / 2, b2 - a, LANE / 2); c.fillStyle = MARK; if (b2 - a > 14) c.fillText(String(i), LEFT + a + 3, LANE_Y + LANE - 8); };
        const xs = changes(idx);
        for (const x of xs) { span(from, x, idx[at[x - 1]]); from = x; }
        span(from, wide, idx[at[Math.max(0, Math.floor(wide) - 1)]] ?? 0);
        for (const x of drag?.kind === 'cut' ? [] : xs) { c.fillStyle = sel ? MARK : 'rgba(201,167,255,0.6)'; c.fillRect(LEFT + x - 0.5, TOP, 1.5, SPEC + GAP + LANE); }
      }
      if (drag?.kind === 'cut') for (const s of drag.show) for (let x = 1; x < at.length; x++) if (at[x] >= 0 && at[x - 1] >= 0 && at[x - 1] / FPS < s && at[x] / FPS >= s) { c.fillStyle = '#fff'; c.fillRect(LEFT + x - 0.5, TOP, 1.5, SPEC + GAP + LANE); }
    }
    // Where the timeline stands.
    c.fillStyle = token('--playhead'); c.fillRect(X(f % end), 0, 1.5, LANE_Y + LANE);
  }

  // A live Audio In: the last seconds it heard, now at the right, as the page tells them ten times a second (sound.js).
  // The Bands are boxes over it as with a file, and can be dragged and made in the same way.
  function paintLive(src, w, h) {
    const L = io.sounds.lately(src.flat), list = blocks(src);
    const now = ['live', w, h, src.flat, L?.k, list.map((b) => b.flat + JSON.stringify(b.node.params)).join(), io.selected?.(), drag && JSON.stringify(drag.show)].join('|');
    if (now === sig) return;
    sig = now;
    const dpr = devicePixelRatio || 1, wide = w - LEFT;
    cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d');
    c.scale(dpr, dpr); c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.04)'; c.fillRect(LEFT, 0, wide, WAVE); c.fillRect(LEFT, TOP, wide, SPEC); c.fillRect(LEFT, LANE_Y, wide, LANE);
    last = { src, t: null, wide, end: 1, at: [], list, live: true, locked: !!src.owner };
    c.font = '10px ui-monospace, Consolas, monospace'; c.fillStyle = 'rgba(255,255,255,0.5)'; c.textAlign = 'right'; c.textBaseline = 'middle';
    for (const hz of [50, 100, 250, 500, 1000, 2500, 5000, 10000]) { c.fillText(nice(hz), LEFT - 4, Y(hz)); c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(LEFT, Math.round(Y(hz)), wide, 1); c.fillStyle = 'rgba(255,255,255,0.5)'; }
    c.textAlign = 'left';
    if (!L) return;
    const n = L.steps, X = (i) => LEFT + (i + 1) / n * wide, at = (x) => Math.min(n - 1, Math.floor((x / wide) * n)); // (step i of the last n under pixel x)
    c.fillStyle = AUDIO;
    let most = 1e-3; for (let i = 0; i < n * 2; i++) most = Math.max(most, Math.abs(L.wave[i]));
    for (let x = 0; x < wide; x++) { const i = at(x), lo = L.wave[i * 2] / most, hi = L.wave[i * 2 + 1] / most; c.fillRect(LEFT + x, WAVE / 2 - hi * (WAVE / 2 - 2), 1, Math.max(1, (hi - lo) * (WAVE / 2 - 2))); }
    const img = new ImageData(n, SPEC);
    for (let i = 0; i < n; i++) for (let y = 0; y < SPEC; y++) {
      const b = Math.min(BANDS - 1, Math.floor((1 - (y + 0.5) / SPEC) * BANDS)), p = L.bands[i * BANDS + b] / Math.max(L.top, 1e-12);
      const v = Math.min(1, Math.max(0, (10 * Math.log10(p + 1e-10) + 60) / 60)), [r, gg, bb] = heat(v), o = (y * n + i) * 4;
      img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = bb; img.data[o + 3] = 255;
    }
    const tmp = el('canvas', { width: n, height: SPEC }); tmp.getContext('2d').putImageData(img, 0, 0);
    c.imageSmoothingEnabled = false; c.drawImage(tmp, LEFT, TOP, wide, SPEC);
    for (const b of list.filter((q) => q.node.type === 'band')) {
      const [lo, hi] = drag?.band && same(drag.band, b) ? drag.show : range(b), y0 = Y(Math.max(lo, hi)), y1 = Y(Math.min(lo, hi)), sel = picked(b), v = L.columns[b.flat + '.out'];
      c.fillStyle = sel ? 'rgba(123,216,143,0.16)' : 'rgba(123,216,143,0.07)'; c.fillRect(LEFT, y0, wide, y1 - y0);
      c.strokeStyle = sel ? BAND : 'rgba(123,216,143,0.6)'; c.lineWidth = sel ? 2 : 1; c.strokeRect(LEFT + 0.5, y0 + 0.5, wide - 1, Math.max(1, y1 - y0 - 1));
      if (v && y1 - y0 > 8) { c.beginPath(); c.lineWidth = 1.3; for (let x = 0; x <= wide; x += 2) { const y = y1 - 3 - Math.min(1, v[at(x)]) * (y1 - y0 - 6); x ? c.lineTo(LEFT + x, y) : c.moveTo(LEFT + x, y); } c.stroke(); }
      c.fillStyle = BAND; c.fillText(`${b.node.title || 'Band'} ${nice(Math.min(lo, hi))}–${nice(Math.max(lo, hi))}`, LEFT + 4, y0 + 8);
    }
    if (drag?.kind === 'new') { const [lo, hi] = drag.show; c.strokeStyle = '#fff'; c.setLineDash([4, 3]); c.strokeRect(LEFT + 0.5, Y(Math.max(lo, hi)), wide - 1, Y(Math.min(lo, hi)) - Y(Math.max(lo, hi))); c.setLineDash([]); }
    // The lane: the beats of a Beat and the ticks of an Onset, where their column changes.
    const changes = (v) => { const xs = []; if (v) for (let i = 1; i < n; i++) if (v[i] !== v[i - 1]) xs.push(X(i - 1)); return xs; };
    for (const b of list.filter((q) => q.node.type === 'beat')) {
      for (const x of changes(L.columns[b.flat + '.beat'])) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, LANE_Y + LANE / 2, 1, LANE / 2); }
      const t = L.columns[b.flat + '.tempo']; if (t) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.textAlign = 'right'; c.fillText(`${t[n - 1].toFixed(1)} bpm`, w - 4, LANE_Y + LANE - 7); c.textAlign = 'left'; }
    }
    for (const b of list.filter((q) => q.node.type === 'onset')) { c.fillStyle = picked(b) ? '#fff' : AUDIO; for (const x of changes(L.columns[b.flat + '.count'])) c.fillRect(x, LANE_Y + 2, 1.5, LANE / 2 - 2); }
    c.fillStyle = token('--playhead'); c.fillRect(LEFT + wide - 1.5, 0, 1.5, LANE_Y + LANE); // now
  }

  // ------------------------------------------------------------ dragging
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // The second of the file under a place in the lane, and the parts of the Sections it is about.
  const second = (x) => { const k = last.at[Math.max(0, Math.min(last.at.length - 1, Math.round(x - LEFT)))]; return k < 0 ? null : k / FPS; };
  const sectionsOf = () => last && (last.list.find((q) => q.node.type === 'sections' && picked(q)) || last.list.find((q) => q.node.type === 'sections'));
  const startsOf = (b) => [...(io.sounds.marks(b.flat)?.starts || [])];
  const perPixel = () => io.duration() / last.wide;
  const nearCut = (b, x) => { const s = second(x); if (s === null) return -1; const list = startsOf(b); let best = -1, d = EDGE * perPixel(); list.forEach((v, i) => { if (Math.abs(v - s) <= d) { d = Math.abs(v - s); best = i; } }); return best; };
  const text = (list) => list.filter((v) => v > 0).sort((a, b) => a - b).map((v) => v.toFixed(2)).join(' ') || 'none';
  cv.addEventListener('pointerdown', (e) => {
    const [x, y] = pos(e);
    if (!last || x < LEFT || last.locked) return; // (the blocks of an Audio Hub are its own: Make editable to move them)
    if (y >= LANE_Y && y <= LANE_Y + LANE) { // the lane
      if (last.live) return;
      const b = sectionsOf();
      if (!b) return;
      e.preventDefault(); cv.setPointerCapture(e.pointerId);
      const i = nearCut(b, x);
      drag = { kind: 'cut', block: b, i, x, moved: false, list: startsOf(b), show: startsOf(b) };
      return;
    }
    if (y < TOP || y > TOP + SPEC) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    let hit = null;
    for (const b of last.list.filter((q) => q.node.type === 'band').reverse()) {
      const [lo, hi] = range(b), top = Y(Math.max(lo, hi)), bottom = Y(Math.min(lo, hi));
      if (Math.abs(y - top) <= EDGE) { hit = { band: b, part: 'high' }; break; }
      if (Math.abs(y - bottom) <= EDGE) { hit = { band: b, part: 'low' }; break; }
      if (y > top && y < bottom) { hit = { band: b, part: 'both' }; break; }
    }
    drag = hit ? { kind: 'band', ...hit, y, was: range(hit.band), show: range(hit.band), moved: false } : { kind: 'new', y, show: [HZ(y), HZ(y)], moved: false };
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = pos(e);
    if (!drag) {
      if (last?.locked) { cv.style.cursor = 'default'; return; }
      let cur = 'crosshair';
      if (last && y >= LANE_Y) { const b = sectionsOf(); cur = b && nearCut(b, x) >= 0 ? 'ew-resize' : b ? 'pointer' : 'default'; }
      else if (last) for (const b of last.list.filter((q) => q.node.type === 'band')) { const [lo, hi] = range(b); if (Math.abs(y - Y(Math.max(lo, hi))) <= EDGE || Math.abs(y - Y(Math.min(lo, hi))) <= EDGE) cur = 'ns-resize'; else if (y > Y(Math.max(lo, hi)) && y < Y(Math.min(lo, hi)) && cur === 'crosshair') cur = 'grab'; }
      cv.style.cursor = cur;
      return;
    }
    if (drag.kind === 'cut') {
      if (Math.abs(x - drag.x) > 3) drag.moved = true;
      if (!drag.moved || drag.i < 0) return;
      const s = second(x);
      if (s === null) return;
      drag.show = drag.list.map((v, i) => (i === drag.i ? Math.max(0.05, s) : v));
      paint(); return;
    }
    if (Math.abs(y - drag.y) > 3) drag.moved = true;
    if (!drag.moved) return;
    if (drag.kind === 'new') drag.show = [round(HZ(Math.max(y, drag.y))), round(HZ(Math.min(y, drag.y)))];
    else {
      const [lo, hi] = drag.was, d = (drag.y - y) / SPEC * BANDS; // in bands: up is higher
      const move = (hz) => round(hzAt(Math.min(BANDS, Math.max(0, bandAt(hz) + d))));
      drag.show = drag.part === 'both' ? [move(lo), move(hi)] : drag.part === 'high' ? [lo, round(HZ(y))] : [round(HZ(y)), hi];
      io.moveBand(drag.band, Math.min(...drag.show), Math.max(...drag.show), false);
    }
    paint();
  });
  const up = () => {
    const d = drag;
    drag = null;
    if (!d) return;
    if (d.kind === 'cut') {
      if (d.moved && d.i >= 0) io.setCuts(d.block, text(d.show), true);
      else io.select(d.block);
    } else if (d.kind === 'band' && !d.moved) io.select(d.band);
    else if (d.kind === 'band') io.moveBand(d.band, Math.min(...d.show), Math.max(...d.show), true);
    else if (d.moved && Math.abs(Y(d.show[0]) - Y(d.show[1])) > 6 && last?.src) io.addBand(last.src, Math.min(...d.show), Math.max(...d.show));
    sig = ''; paint();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  // A double-click in the lane: on a border joins the two parts beside it, elsewhere splits the part there.
  cv.addEventListener('dblclick', (e) => {
    const [x, y] = pos(e), b = y >= LANE_Y && !last?.live && !last?.locked && sectionsOf();
    if (!b) return;
    const list = startsOf(b), i = nearCut(b, x), s = second(x);
    if (i >= 0) list.splice(i, 1); else if (s !== null && s > 0.05) list.push(s); else return;
    io.setCuts(b, text(list), true);
    sig = ''; paint();
  });

  return {
    follow(s) { subject = s; sig = ''; },
    show(v) { on = v; sig = ''; if (on) requestAnimationFrame(paint); },
    paint,
  };
}
