// bbops live — the letters a Render Type puts on points.
//
// Two ways to show them, from the same numbers:
//
//   drawn   always: the browser draws every letter once into a picture (the sheet), and the GPU puts them on
//           their points. This is what the graph goes on with.
//   HTML    on top of that, while the letters reach the picture in place: an element of the page per letter, so
//           they are as sharp as any text. Their places are read back from the GPU.
//
// The numbers of a step arrive a moment after it. So that letters and picture always show the same step, the
// picture waits: it is drawn into a texture, and goes to the canvas in the same task that sets the letters. That
// is one frame of delay, only while there are HTML letters. Nothing that is read back goes into the simulation.
//
// The text itself stays one element of the page (design.js), hidden but there for a screen reader; the letters
// are aria-hidden.
//
// Per letter, 3 texels in a grid of the rows of Curves to Points:
//   0  its place in the sheet: x, y, width, height in texels
//   1  that corner seen from its point (CSS pixels), texels per CSS pixel, the line it stands on seen from its point
//   2  the size its point has at rest, half its width

import { pane } from '../core/pane.js';
import { POINTS_W, TEXELS } from '../curves/nodes.js';
import { stretchWord } from './textfit.js';
import { bake, stepsBetween } from './typeaxes.js';
import { PAGE_ROWS } from './lines.js';

export const TYPE_ROWS = 4; // rows of 256 points that can be read back
// From here on the letters are only drawn (measured in the trial of step 0; the number for a phone is a guess).
const MOST = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 300 : 1000;
// Cards are one element each, like a letter, but far fewer change per picture: a phone shows as many as a computer
// (the graph home has 305; the home in code shows as many on a phone at 57 frames a second).
const MOST_CARDS = 1000;
// How a card of a Text looks while it is small on the screen ("detail" of a Render Type): its name, or a dot. The card
// keeps its box (so it turns and grows around the same middle); what is left of it stands in the middle of that box.
const LEVELS = `.bbops-live-type .bbops-live-front{z-index:3!important}
.bbops-live-type .bbops-live-card[data-lv]{background:transparent!important;border-color:transparent!important;box-shadow:none!important;overflow:visible!important;pointer-events:none!important}
.bbops-live-type .bbops-live-card[data-lv]>*{position:absolute;left:50%;top:50%;width:max-content;background:var(--bbops-fill,#fff);border-radius:.5em;overflow:hidden;pointer-events:auto;white-space:nowrap;padding:.25em .55em;font-size:.9em}
.bbops-live-type .bbops-live-card[data-lv=label]>*{border:var(--bbops-edge,0);box-shadow:var(--bbops-drop,none)}
.bbops-live-type [data-plain] .bbops-live-card[data-lv=label]>*{background:transparent;border:0;box-shadow:none;text-shadow:0 0 .2em var(--bbops-fill,#fff),0 0 .1em var(--bbops-fill,#fff)}
.bbops-live-type .bbops-live-card[data-lv] .bbops-live-pic,.bbops-live-type .bbops-live-card[data-lv] .bbops-live-sentence{display:none!important}
.bbops-live-type .bbops-live-card[data-lv] .bbops-live-title{display:inline!important;padding:0!important}
.bbops-live-type .bbops-live-card[data-lv] .bbops-live-band{display:inline-block!important;width:.55em!important;height:.55em!important;border-radius:50%;margin-right:.4em;vertical-align:.05em}
.bbops-live-type .bbops-live-card[data-lv=dot]>*{padding:0;width:1em;height:1em;border-radius:50%;font-size:1em}
.bbops-live-type .bbops-live-card[data-lv=dot] .bbops-live-title{display:none!important}
.bbops-live-type .bbops-live-card[data-lv=dot] .bbops-live-band{width:100%!important;height:100%!important;margin:0}
.bbops-live-type .bbops-live-card[data-card-of]:is([data-level=name],[data-level=dot]){pointer-events:none!important}
:where(.bbops-live-type .bbops-live-card[data-card-of]:is([data-level=name],[data-level=dot]))>*{position:absolute;left:50%;top:50%;width:max-content;pointer-events:auto}`;
// (the last two lines: a card with a "card html" of its own. What it shows at each level is in its own CSS, by
// data-level; here only that a name and a dot stand on the middle of their point, at their own size. In :where(), so
// that any rule of the card itself wins: the width of its dot.)
const PAGE_MOST = PAGE_ROWS * POINTS_W; // points of a Render Lines that are drawn on the page
// The lines through the points of a Render Lines (lines.js PAGE_ROW: per point x, y, width, line; and its colour), with
// canvas 2D: k pixels per CSS pixel. A point of width 0, or one on another line, ends the line before it.
// A line that lies wholly outside the canvas is not stroked: a curve through the middles between its points never leaves
// the box of its points, and a stroke reaches half its width beyond it (round caps and joins), so what is left out would
// not have reached a pixel. The same pixels, and on a phone that shows a part of the world, fewer strokes.
// lineCounts: how many lines were stroked and left out (for tools/phone/homes.html).
// (off: stroke them all, for tools/pagelines.mjs, which compares the pixels)
// (px: the canvas pixels a CSS pixel the page lines were drawn at last, ms: the time spent drawing them, both for homes.html)
export const lineCounts = { drawn: 0, out: 0, off: false, px: 0, ms: 0 };
if (typeof globalThis !== 'undefined') globalThis.bbopsLineCounts = lineCounts;
// moved (optional): (x, y) of a point in CSS pixels -> [dx, dy], how far the card on that point was drawn beside it (the
// life and steady of a Render Type, which only the page sees), or null: the ends of a line go with their cards, the
// points between them by their share of the way.
// only (optional): (x, y of its first point, x, y of its last) -> false leaves a line out.
export function strokeLines(ctx, L, data, n, time, k, moved, only) {
  const at = (i, r) => (((i % POINTS_W) + Math.floor(i / POINTS_W) * 2 * POINTS_W) + r * POINTS_W) * 4;
  const cw = ctx.canvas?.width ?? Infinity, ch = ctx.canvas?.height ?? Infinity, m = ctx.getTransform?.();
  const plain = !m || (m.a === 1 && m.b === 0 && m.c === 0 && m.d === 1 && m.e === 0 && m.f === 0); // (a drawing into another canvas may move it: then everything is stroked)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = L.add ? 'lighter' : 'source-over';
  const dashed = L.pattern !== 'solid', run = (L.speed || 0) * time;
  let first = 0;
  const stroke = (a, b) => { // the line from point a to point b
    if (b - a < 1) return;
    const o = at(a, 0), c = at(a, 1), alpha = Math.min(1, Math.max(0, data[c + 3])) * L.gain;
    if (!(alpha > 0)) return;
    if (only && !only(data[o], data[o + 1], data[at(b, 0)], data[at(b, 0) + 1])) return;
    const wide = L.px ? L.px / k : Math.max(0.5, data[o + 2] * ((L.start + L.end) / 2 || 1)); // (px: a width of its own, in CSS pixels)
    // through the middles between the points, with the points as handles: a smooth line, also from few points
    let x = (i) => data[at(i, 0)] * k, y = (i) => data[at(i, 0) + 1] * k;
    const ma = moved && moved(data[at(a, 0)], data[at(a, 0) + 1]), mb = moved && moved(data[at(b, 0)], data[at(b, 0) + 1]);
    if (ma || mb) {
      const [ax, ay] = ma || [0, 0], [bx, by] = mb || [0, 0], x0 = x, y0 = y, u = (i) => (b > a ? (i - a) / (b - a) : 0);
      x = (i) => x0(i) + (ax + (bx - ax) * u(i)) * k; y = (i) => y0(i) + (ay + (by - ay) * u(i)) * k;
    }
    if (plain && !lineCounts.off) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = a; i <= b; i++) { const px = x(i), py = y(i); if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
      const pad = wide * k / 2 + 2;
      if (x1 + pad < 0 || y1 + pad < 0 || x0 - pad > cw || y0 - pad > ch) { lineCounts.out++; return; } // (NaN: drawn, as before)
    }
    lineCounts.drawn++;
    const col = [0, 1, 2].map((j) => Math.round(Math.min(1, Math.max(0, data[c + j] / Math.max(data[c + 3], 1e-6))) * 255));
    ctx.beginPath();
    ctx.moveTo(x(a), y(a));
    for (let i = a + 1; i < b; i++) ctx.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
    ctx.lineTo(x(b), y(b));
    if (L.closed) ctx.closePath();
    ctx.lineWidth = wide * k; ctx.strokeStyle = L.ink || `rgb(${col})`; // (ink: a colour of its own)
    // "pulse": a soft line, with brighter dashes that run along it; "dash": only the dashes
    const shift = (run + (L.offset || 0) + (L.vary ? L.vary * 997 * ((data[o + 3] * 0.6180339) % 1) : 0)) * k;
    if (dashed) {
      if (L.pattern === 'pulse' && L.rest > 0) { ctx.setLineDash([]); ctx.globalAlpha = alpha * L.rest; ctx.stroke(); }
      ctx.setLineDash([Math.max(0.001, L.dash * k), Math.max(0, L.gap * k)]); ctx.lineDashOffset = -shift;
    } else ctx.setLineDash([]);
    ctx.globalAlpha = alpha; ctx.stroke();
  };
  for (let i = 1; i <= n; i++) {
    const end = i === n || !(data[at(i, 0) + 2] > 0) || data[at(i, 0) + 3] !== data[at(i - 1, 0) + 3];
    if (!end) continue;
    stroke(first, i - 1);
    first = data[at(i, 0) + 2] > 0 || i === n ? i : i + 1;
  }
  ctx.globalAlpha = 1; ctx.setLineDash([]); ctx.globalCompositeOperation = 'source-over';
}
const ROOM = 4e6;  // texels a sheet may take for letters that are finer than the Text
const RING = 4;   // pictures on their way
const REST = 30;  // pictures without a change before the letters count as at rest

const canvasFont = (ctx, cs, weight = cs.fontWeight, stretch = stretchWord(cs.fontStretch)) => {
  ctx.font = `${cs.fontStyle} ${weight} ${cs.fontSize} ${cs.fontFamily}`;
  ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
  ctx.fontStretch = stretch;
  if (cs.fontVariantLigatures === 'none' && parseFloat(ctx.letterSpacing) === 0) ctx.letterSpacing = '0.001px'; // (see roles.js)
  ctx.textBaseline = 'alphabetic';
  return ctx.measureText('Hg').fontBoundingBoxAscent;
};

// The sheet of a Text and the rows that say where each letter is in it. list, size: what design.letters() measured.
// k: texels per CSS pixel it would like to have, most: the largest a side may be.
// Drawn by the processor (willReadFrequently): the graphics card gives letters other edges from one load of the page to the next.
function drawSheet(canvas, el, list, size, k, most, least) {
  const cs = getComputedStyle(el), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const asc = canvasFont(ctx, cs), glyphs = new Map();
  for (const { text } of list) if (!glyphs.has(text)) {
    const m = ctx.measureText(text);
    glyphs.set(text, { left: -m.actualBoundingBoxLeft, top: -m.actualBoundingBoxAscent, w: Math.max(0, m.actualBoundingBoxRight + m.actualBoundingBoxLeft), h: Math.max(0, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) });
  }
  const order = [...glyphs.values()].sort((a, b) => b.h - a.h);
  // Letters may be drawn far larger than the Text itself is ("least": the texels their size has at least), but not when there are very many, and not so fine that small letters get rough.
  const px = parseFloat(cs.fontSize) || 16, many = order.reduce((s, g) => s + g.w * g.h, 0);
  k = Math.max(k, Math.min(least / px, k * 3, Math.sqrt(ROOM / Math.max(many, 1))));
  let w = 1, h = 1, PAD = 4;
  // On shelves, the tall ones first; coarser when they do not fit.
  const pack = () => {
    PAD = Math.max(4, Math.ceil(k * 0.7)); // clear texels around a letter, so none shows a part of its neighbour: more for large ones, which were measured small
    const area = order.reduce((s, g) => s + (g.w * k + PAD * 2 + 1) * (g.h * k + PAD * 2 + 1), 0);
    const wide = Math.max(256, Math.ceil(Math.sqrt(area) * 1.1), ...order.map((g) => Math.ceil(g.w * k) + PAD * 2 + 1));
    let x = 0, y = 0, shelf = 0; w = 1;
    for (const g of order) {
      g.tw = Math.ceil(g.w * k) + PAD * 2 + 1; g.th = Math.ceil(g.h * k) + PAD * 2 + 1;
      if (x + g.tw > wide) { x = 0; y += shelf; shelf = 0; }
      g.x = x; g.y = y; x += g.tw; shelf = Math.max(shelf, g.th); w = Math.max(w, x);
    }
    h = Math.max(1, y + shelf);
    return w <= most && h <= most;
  };
  while (!pack() && k > 0.05) k *= 0.8;
  canvas.width = w; canvas.height = h; // (this clears it, and its settings)
  canvasFont(ctx, cs); ctx.fillStyle = '#fff';
  for (const [text, g] of glyphs) {
    // Its ink begins a whole number of texels from the corner; the part that is left over goes into the offset below.
    ctx.setTransform(k, 0, 0, k, g.x + PAD - g.left * k, g.y + PAD - g.top * k);
    ctx.fillText(text, 0, 0);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const dpr = devicePixelRatio || 1; // (the browser puts the line a text stands on at a whole pixel)
  const rows = Math.ceil(list.length / POINTS_W) * TEXELS, row = POINTS_W * 4, data = new Float32Array(rows * row);
  list.forEach((q, i) => {
    const g = glyphs.get(q.text), o = ((i % POINTS_W) + Math.floor(i / POINTS_W) * TEXELS * POINTS_W) * 4, base = q.top + asc - q.y;
    data.set([g.x, g.y, g.tw, g.th], o);
    data.set([q.left - q.x + g.left - PAD / k, Math.round((q.top + asc) * dpr) / dpr - q.y + g.top - PAD / k, k, base], o + row);
    data.set([size / 2, q.x - q.left, 0, 0], o + row * 2);
  });
  return { w, h, rows, data, asc };
}

// Letters the text does not have (of a Letter Swap, or of the text it becomes), as if they stood on its first line: their middle on the point.
function besides(el, list, extra) {
  if (!extra.length) return list;
  const cs = getComputedStyle(el), ctx = document.createElement('canvas').getContext('2d'), [{ y, top }] = list;
  canvasFont(ctx, cs);
  return [...list, ...extra.map((text) => ({ text, x: 0, y, top, left: -(ctx.measureText(text).width - (parseFloat(ctx.letterSpacing) || 0)) / 2 }))];
}

// list: the Render Types of a graph ("type" in compile.js): [{ id, text, grid, pivot, html, count }].
// later(f): do f right before the next picture of the browser.
export function createType(list, { backend, opt, sharp = 1, most = 4096, missed, fit = () => {}, clock = () => 0 }) {
  const layer = document.createElement('div');
  layer.className = 'bbops-live-type';
  if (!document.getElementById('bbops-live-levels')) document.head.append(Object.assign(document.createElement('style'), { id: 'bbops-live-levels', textContent: LEVELS }));
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, { position: pane.position(), inset: '0', overflow: 'hidden', pointerEvents: 'none', userSelect: 'none', zIndex: '0' });
  pane.lay(layer); pane.host().append(layer);
  const fine = new Set(list.filter((t) => t.fine).map((t) => t.text)); // Texts whose letters become larger than they are ("grid" of a Render Type)
  const nodes = list.filter((t) => t.html).map((t) => {
    // (the lines of a Render Lines on the page: one canvas, under the letters and cards)
    const el = document.createElement(t.lines ? 'canvas' : 'div');
    el.dataset.liveType = t.id; el.style.display = 'none'; if (t.detail?.plain) el.dataset.plain = '';
    if (t.lines) { Object.assign(el.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%' }); layer.prepend(el); } else layer.append(el);
    return { ...t, el, spans: [], last: null, layout: null, n: 0, still: 0, moving: false };
  });
  // A weight or a width per letter: a picture and a table of their own, made again when the font or one of the ends changes.
  const axed = list.filter((t) => t.vary), made = new Map();
  const weights = (t) => (t.vary === 'width' ? [] : ['weight0', 'weight1'].map((k) => opt[`${t.id}_${k}`]));
  function layAxes(t, item, list, size) {
    const cs = getComputedStyle(item.el), weight = +cs.fontWeight || 400, stretch = stretchWord(cs.fontStretch), [w0, w1] = t.vary === 'width' ? [weight, weight] : weights(t);
    const word = stretch.replace('-', ' '), steps = stepsBetween(w0, w1, ...(t.vary === 'weight' ? [word, word] : t.ends));
    const b = bake(made.get(t.id) || made.set(t.id, document.createElement('canvas')).get(t.id), list, { set: (ctx, w, s) => canvasFont(ctx, cs, w, s), own: { weight, stretch }, steps, size, tracking: parseFloat(cs.letterSpacing) || 0, align: item.params.align, k: 2 * sharp, most, area: most > 4096 ? 8e6 : 2.5e6 });
    backend.uploadSheet('type_' + t.id, made.get(t.id), b.w, b.h);
    backend.writeRows('glyphs_' + t.id, b.rows, b.data);
  }
  const sheet = document.createElement('canvas'), range = document.createRange();
  const layouts = new Map(); // text -> what its letters are now
  const slots = Array.from({ length: RING }, (_, i) => ({ i, state: 'free' }));
  let shown = null, age = 0, waits = false, asked = false, dead = false;

  const many = (t) => Math.round(t.count(opt));
  // Over the limit the real letters are left out. That is said once, in the console (as a note, since it is a limit and no fault): left unsaid, a page that works on a
  // computer shows drawn letters (or no cards at all) on a phone, and nothing tells why.
  const told = new Set();
  const showing = (t, inView) => { if (t.lines) { const n = many(t); if (n > PAGE_MOST && !told.has(t.id)) { told.add(t.id); console.info(`bbops live: Render Lines (${t.id}) has ${n} points on the page, more than the ${PAGE_MOST} it draws there: fewer "segments" on the lines, or fewer lines, bring them back`); } return n > 0 && n <= PAGE_MOST && (!inView || inView.has(t.id)); } const n = many(t); const lay = layouts.get(t.text), most = lay?.list[0]?.card ? MOST_CARDS : MOST;
    if (n > most && !told.has(t.id)) { told.add(t.id); console.info(`bbops live: Render Type (${t.id}) has ${n} ${lay?.list[0]?.card ? 'cards' : 'letters'}, more than the ${most} that are put on the page as real HTML here${lay?.list[0]?.card ? ', so none of them shows' : ', so they are drawn in the picture instead'}`); }
    return n > 0 && n <= most && !!lay?.list.length && (!inView || inView.has(t.id)); };
  const hide = (t) => { if (t.el.style.display !== 'none') t.el.style.display = 'none'; t.last = null; };

  // The elements of a Render Type for a layout: one per point, each with the place of its point in its own box. That is
  // counted from the left: next to another letter (kerning) the same letter has a narrower box, so another middle.
  function dress(t, layout, n) {
    const { css, list, own } = layout, tops = new Map();
    Object.assign(t.el.style, css);
    t.spans = Array.from({ length: n }, (_, i) => {
      // a card of a Text (design.js) comes as a copy of itself, with its picture and its link
      const c = list[i % own].card, e = c ? c.cloneNode(true) : document.createElement('span');
      if (c?.dataset.cardOf) { e.dataset.level = 'card'; if (e.firstElementChild) e.firstElementChild.dataset.level = 'card'; }
      if (c) { e.querySelectorAll('a').forEach((a) => { a.tabIndex = -1; }); e.querySelectorAll('a, img').forEach((a) => { a.draggable = false; }); } // (the cards of the Text itself are the ones to reach with Tab; a card is grabbed, not its link dragged away)
      if (!c) e.textContent = list[i % own].text;
      Object.assign(e.style, { position: 'absolute', left: '0', top: '0', margin: '0', transform: '' }, c ? { display: '' } : { whiteSpace: 'pre' });
      return e;
    });
    t.el.replaceChildren(...t.spans);
    t.el.style.display = '';
    const middle = (e, k) => {
      const { text, base, half, card, high } = list[k];
      if (card) return [half, high / 2, 0];
      if (!tops.has(text)) { range.selectNodeContents(e); const r = pane.rect(range.getBoundingClientRect()); tops.set(text, [r.left, (r.top + r.bottom) / 2]); }
      const [left, mid] = tops.get(text);
      return [left + half, mid, t.pivot === 'baseline' ? base : 0];
    };
    t.middle = t.spans.map((e, i) => middle(e, i % own));
    t.shows = t.spans.map((e, i) => i % own); // which letter of the list it shows
    // With a Letter Swap any letter can come anywhere: where the middle of each is has to be known before they move.
    if (t.swaps) {
      const probe = t.spans[0].cloneNode(); t.el.append(probe);
      t.middles = list.map((q, k) => { probe.textContent = q.text; return middle(probe, k); });
      probe.remove();
    }
    t.spans.forEach((e, i) => { const [x, y, down] = t.middle[i]; e.style.transformOrigin = `${x}px ${y + down}px`; });
    t.layout = layout; t.n = n; t.last = null; t.moving = false; t.still = 0; t.levels = []; t.measure = new Map(); t.wrote = null; t.said = null; t.over = null; t.asDot = null; t.dotCss = null; t.dotsDone = false;
  }
  // "layer: page" of a Render Lines: its lines on a canvas of the page, at every pixel of the screen.
  // On a phone (a coarse pointer, as for the Web level and PHONE_RATIO in index.js) at 2 pixels a CSS pixel, not 3: every
  // line is stroked twice every picture, and on a phone at 3x that was most of a picture (plan/graph-home-against-code-
  // home-27-dec-2026.md, 9-11 frames a second with them, 40-44 without). A screen at 2x or less draws as before, so does
  // every computer; widths and dashes stay in CSS pixels (k), so only the sharpness changes. ?linepx=1|2|3 asks for it.
  const LINE_PX = (() => {
    const asked = typeof location !== 'undefined' ? +new URLSearchParams(location.search).get('linepx') : 0;
    if (asked >= 1 && asked <= 3) return asked;
    return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 2 : 3;
  })();
  const LINE_NUMS = ['width', 'start', 'end', 'dash', 'gap', 'rest', 'speed', 'offset', 'vary', 'gain', 'soft'];
  function pageLines(t, data, n, time) {
    // (k: pixels of the canvas per pixel of the pane, where the points are. With a format the pane is shown pane.k times
    // as large as its own pixels (the studio's Fit), and the canvas covers the layer of the pane: without pane.k in k the
    // lines were drawn pane.k times too small or too large beside the cards, 27 Dec 2026)
    const c = t.el, px = Math.min(devicePixelRatio || 1, LINE_PX), k = px * pane.k, w = Math.round(pane.w * k), h = Math.round(pane.h * k);
    if (c.style.display) c.style.display = '';
    // (only drawn again when something on it changed: the points, the size, or the time where its dashes run)
    // (its numbers are sliders that change without a new build: read where they are now, and a change draws again)
    const L = { ...t.lines }; for (const q of LINE_NUMS) { const v = opt[t.id + '_' + q]; if (Number.isFinite(v)) L[q] = v; }
    const sig = LINE_NUMS.map((q) => L[q]).join(), runs = L.pattern !== 'solid' && !!L.speed;
    if (c.width === w && c.height === h && t.n === n && t.last && t.sig === sig && (!runs || t.time === time) && same(t.last, data) && !nodes.some((q) => q.offs && q.offsNew)) { t.last = data; return; }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d'), t0 = performance.now();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    const mv = movedOf();
    strokeLines(ctx, L, data, n, time, k, mv);
    // (the lines between two cards that stand in front of a frost: once more, on a canvas over the frost, twice as wide and whole)
    const front = mv?.front && nodes.some((q) => q.fronts?.size);
    if (front || t.frontEl) {
      const f = t.frontEl ||= (() => { const d = document.createElement('canvas'); d.className = 'bbops-live-lines-front'; Object.assign(d.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', zIndex: '2', pointerEvents: 'none' }); layer.append(d); return d; })();
      if (f.width !== w || f.height !== h) { f.width = w; f.height = h; }
      const fx = f.getContext('2d'); fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, w, h);
      // "frost ropes: ink": dark dashes that run along them, over a soft line, as the ropes of the focus in the code home
      const ink = nodes.find((q) => q.fronts?.size && q.frost?.ropes === 'ink');
      const look = ink ? { ...L, gain: 1, ink: ink.frost.ink, px: 1.6, pattern: 'pulse', dash: 7, gap: 5, rest: 0.3, speed: 24, offset: 0, vary: 0 } : { ...L, gain: 1, start: (L.start || 1) * 2, end: (L.end || 1) * 2 };
      if (front) strokeLines(fx, look, data, n, time, k, mv, (ax, ay, bx, by) => mv.front(ax, ay) && mv.front(bx, by));
    }
    lineCounts.px = px; lineCounts.ms += performance.now() - t0;
    t.last = data; t.n = n; t.time = time; t.sig = sig; t.L = L;
  }
  // "page code": a few lines of JavaScript of the maker that move each card a little more, per frame, on the page only.
  // It never runs on this page: a graph can come from anybody (a shared link), so it runs in the sandbox of
  // runtime/src/core/sandbox.js (a frame without an origin, a worker, no network), and sees only plain numbers. The code
  // defines function frame(input) and returns one card per point, in the order of the points:
  //   input: { time, pointer: { x, y, down }, params: { a, b, c, d }, points: x, y, size, first number for each, count }
  //   card:  { x, y, grow, fade, mark }, each 0 when it is left out: x and y are added to where the card is, in CSS pixels;
  //          its size is 1 + grow times as large; fade 1 hides it; mark 1 to 4 puts the class bbops-live-mark1 … 4 on it)
  // It answers one picture later; while it is busy a picture is left out.
  const PAGE_MARKS = ['', 'bbops-live-mark1', 'bbops-live-mark2', 'bbops-live-mark3', 'bbops-live-mark4'], PAGE_NUMBERS = ['x', 'y', 'grow', 'fade', 'mark'];
  function askCode(t, data, n, time) {
    if (t.codeMade !== t.pagecode.code) {
      t.codeMade = t.pagecode.code; t.codeRun?.dispose(); t.codeOut = null; t.codeSaid = false;
      t.codeRun = null;
      runners.add(t.codeRun);
    }
    const run = t.codeRun;
    if (!run || run.state !== 'ready') { if (run && (run.state === 'failed' || run.state === 'stopped') && !t.codeSaid) { t.codeSaid = true; console.warn(`bbops live: the page code of ${t.id} does not run: ${run.error}${run.line ? ` (line ${run.line})` : ''}`); } return; }
    const rows = (t.flat ? 3 : 2) + (t.vars ? 1 : 0), points = t.codeIn?.length === 4 * n ? t.codeIn : (t.codeIn = new Float32Array(4 * n));
    for (let i = 0; i < n; i++) {
      const o = ((i % POINTS_W) + Math.floor(i / POINTS_W) * rows * POINTS_W) * 4;
      points[4 * i] = data[o]; points[4 * i + 1] = data[o + 1]; points[4 * i + 2] = data[o + 3]; points[4 * i + 3] = t.vars ? data[o + (t.flat ? 3 : 2) * POINTS_W * 4] : 0;
    }
    const params = Object.fromEntries(['a', 'b', 'c', 'd'].map((k) => { const v = opt[t.id + '_code' + k]; return [k, Number.isFinite(v) ? v : t.pagecode.knobs[k]]; })); // (the knobs are sliders that change without a new build)
    run.ask({ time, pointer: { x: ptr.px === ptr.px ? ptr.px : 0, y: ptr.py === ptr.py ? ptr.py : 0, down: false }, params, points, count: n }).then((r) => {
      if (r.ok) { const by = new Map(); r.cards.forEach((c, i) => by.set(i, c)); t.codeOut = by; }
      else if (!r.busy && !t.codeSaid) { t.codeSaid = true; console.warn(`bbops live: the page code of ${t.id}: ${r.error}${r.line ? ` (line ${r.line})` : ''}`); }
    });
  }
  const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  function byCode(t, i, e, X, Y, sx, sy) {
    const c = t.codeOut?.get(i);
    const inner = e.firstElementChild || e, mark = c ? PAGE_MARKS[num(c.mark, 0, 4, 0) | 0] : '';
    for (const m of PAGE_MARKS) if (m && inner.classList.contains(m) !== (m === mark)) inner.classList.toggle(m, m === mark);
    if (!c) return [X, Y, sx, sy];
    const f = num(c.fade, 0, 1, 0), op = f ? String(1 - f) : ''; if (inner.style.opacity !== op) inner.style.opacity = op;
    const k = Math.max(0, 1 + num(c.grow, -1, 10, 0));
    return [X + num(c.x, -4000, 4000, 0), Y + num(c.y, -4000, 4000, 0), sx * k, sy * k];
  }
  // "frost": while a card's first number (a Link Focus, say) is at "frost above" or more, those cards come to the front
  // and the rest of the page goes under one frosted layer: a blur, and the colour of the page over it by "frost light".
  function frostOn(t, data, n) {
    const f = t.frost; if (t.frostEl && !t.frostEl.isConnected) t.el.prepend(t.frostEl); const el = t.frostEl ||= (() => { const d = document.createElement('div'); d.className = 'bbops-live-frost'; Object.assign(d.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', zIndex: '2', pointerEvents: 'none', opacity: '0', transition: 'opacity .45s ease' }); t.el.prepend(d); return d; })();
    const look = `blur(${f.blur}px) saturate(.7)`;
    if (el.style.backdropFilter !== look) {
      // (the colour: the one the node names, else the first background behind the cards that is not see-through, else white)
      let tint = '';
      if (f.colour) { el.style.background = f.colour; const m = /rgba?\(([^)]*)\)/.exec(getComputedStyle(el).backgroundColor); tint = m ? m[1].split(',').slice(0, 3).join(',') : ''; }
      for (let e = t.el; !tint && e; e = e.parentElement) { const m = /rgba?\(([^)]*)\)/.exec(getComputedStyle(e).backgroundColor); if (m && !/,\s*0\s*$/.test(m[1])) tint = m[1].split(',').slice(0, 3).join(','); }
      el.style.backdropFilter = look; el.style.webkitBackdropFilter = look; el.style.background = `rgba(${tint || '255,255,255'},${f.light})`;
    }
    let any = false; const fronts = (t.fronts ||= new Set()); fronts.clear();
    for (let i = 0; i < Math.min(n, t.spans.length); i++) { const e = t.spans[i], x = t.said?.[4 * i]; const on = x >= f.above && e.style.visibility !== 'hidden'; if (on) { any = true; fronts.add(i); } if (e.classList.contains('bbops-live-front') !== on) e.classList.toggle('bbops-live-front', on); }
    const o = any ? '1' : '0'; if (el.style.opacity !== o) el.style.opacity = o;
  }
  // Where the cards of the Render Types were drawn beside their points (life, steady): a grid of cells of 4 CSS pixels with
  // the point and the offset of each card, so the end of a page line on a card's point goes where the card is drawn.
  function movedOf() {
    const by = nodes.filter((q) => q.offs && !q.lines); if (!by.length) return null;
    const cells = new Map(), C = 4;
    for (const q of by) { q.offsNew = false; const o = q.offs; for (let j = 0; j < o.length; j += 4) if (o[j] === o[j] && (o[j + 2] || o[j + 3] || q.fronts?.has(j / 4))) { const key = Math.floor(o[j] / C) * 65536 + Math.floor(o[j + 1] / C); let l = cells.get(key); if (!l) cells.set(key, (l = [])); l.push(o[j], o[j + 1], o[j + 2], o[j + 3], q.fronts?.has(j / 4) ? 1 : 0); } }
    if (!cells.size) return null;
    const find = (x, y) => {
      const cx = Math.floor(x / C), cy = Math.floor(y / C); let best = -1, near = 1.5, in_ = null;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = cells.get((cx + i) * 65536 + cy + j); if (l) for (let m = 0; m < l.length; m += 5) { const d = Math.abs(l[m] - x) + Math.abs(l[m + 1] - y); if (d < near) { near = d; best = m; in_ = l; } } }
      return best < 0 ? null : in_.slice(best + 2, best + 5);
    };
    const moved = (x, y) => { const f = find(x, y); return f && (f[0] || f[1]) ? [f[0], f[1]] : null; };
    // (a card in front: a line end within 24 CSS pixels of its point, as a wire leaves its card a little beside the point)
    const fronts = []; for (const q of by) if (q.fronts?.size) for (const i of q.fronts) if (q.offs[4 * i] === q.offs[4 * i]) fronts.push(q.offs[4 * i], q.offs[4 * i + 1]);
    moved.front = (x, y) => { for (let j = 0; j < fronts.length; j += 2) if (Math.abs(fronts[j] - x) + Math.abs(fronts[j + 1] - y) < 24) return true; return false; };
    return moved;
  }
  const same = (a, b) => { if (a === b) return true; if (!a || !b || a.length !== b.length) return false; for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) return false; return true; };
  // "detail: by size" (cards only): less of a card the smaller it is on the screen. wide: its width there, in CSS pixels.
  // A name is never drawn smaller than it can be read, and a dot keeps one size, so both are scaled back up (inside the card).
  // A name that would stick out of the picture is moved inside it (at, where its card is, in CSS pixels of the canvas).
  const levelOf = (t, i, wide) => { const ov = t.over?.[i] || 0; return ov === 3 ? '' : ov === 2 ? 'dot' : ov === 1 && wide >= t.detail.label ? 'label' : ov === 4 ? 'label' : wide < t.detail.dot ? 'dot' : wide < t.detail.label ? 'label' : ''; }; // (ov: what the budget made of it)
  // "dots: drawn": the cards that are a dot, on one canvas under the others. Their elements are hidden and left alone
  // (that is what it is for: a phone composes thirty moving elements easily and four hundred not). The colour of a dot is
  // what its own CSS gives the dot, read once per card, with its opacity; a ring where that CSS gives it a shadow.
  function dotsOn(t, dots) {
    const c = t.dotsEl ||= (() => { const el = document.createElement('canvas'); el.className = 'bbops-live-dots'; Object.assign(el.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none' }); t.el.before(el); return el; })();
    // (t.pw: CSS pixels of the page; k: pixels of the canvas per pixel of the pane, where the dots are: see pageLines)
    const dpr = Math.min(devicePixelRatio || 1, 3), k = dpr * pane.k, w = Math.round(t.pw * dpr), h = Math.round(t.ph * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    t.dotCss ||= [];
    // A card that has just become a dot may still be in a CSS transition from its card look (a ring of the card fading
    // out): the style of the dot is read with the transition stopped, so a dot is what its CSS says, whenever it came.
    const fresh = [];
    for (let j = 0; j < dots.length; j += 4) if (!t.dotCss[dots[j]]) { const e = t.spans[dots[j]], inner = e.firstElementChild || e, el = e.dataset.cardOf !== undefined ? inner : (inner.querySelector('.bbops-live-band') || inner); fresh.push([dots[j], e, el, el.style.transition]); el.style.transition = 'none'; }
    for (const [i, e, el] of fresh) { // (first every style that is not known yet, then the drawing: one look at the styles of the page)
      const cs = getComputedStyle(el), ring = /rgba?\([^)]*\)|#[0-9a-f]{3,8}/i.exec(cs.boxShadow === 'none' ? '' : cs.boxShadow);
      t.dotCss[i] = { fill: cs.backgroundColor, a: Math.min(1, parseFloat(cs.opacity) || 1), ring: ring ? ring[0] : '', r: e.dataset.cardOf !== undefined ? (parseFloat(cs.width) || 7) / 2 : 3.5 };
    }
    for (const [, , el, was] of fresh) el.style.transition = was;
    for (let j = 0; j < dots.length; j += 4) {
      const s = t.dotCss[dots[j]], a = dots[j + 3]; if (!(a > 0)) continue;
      ctx.globalAlpha = a * s.a; ctx.fillStyle = s.fill; ctx.beginPath(); ctx.arc(dots[j + 1] * k, dots[j + 2] * k, s.r * k, 0, 6.2832); ctx.fill();
      if (s.ring) { ctx.strokeStyle = s.ring; ctx.lineWidth = k; ctx.stroke(); }
    }
  }
  function level(t, e, i, wide, grow, layout, at) {
    const ov = t.over?.[i] || 0, lv = levelOf(t, i, wide);
    if ((e.style.zIndex === '1') !== (ov === 3)) e.style.zIndex = ov === 3 ? '1' : '';
    t.levels ??= []; t.wides ??= []; t.measure ??= new Map();
    const inner = e.firstElementChild, mine = e.dataset.cardOf !== undefined; // (mine: a card of its own HTML, that says in its CSS what each level shows)
    if (mine && t.levels[i] !== lv) { const word = lv === 'label' ? 'name' : lv || 'card'; e.dataset.level = word; if (inner) inner.dataset.level = word; }
    if (t.levels[i] !== lv) { t.levels[i] = lv; if (mine) { /* said above */ } else if (lv) e.dataset.lv = lv; else delete e.dataset.lv; t.wides[i] = null; t.measure.delete(i); if (lv === 'label' && inner) t.measure.set(i, null); }
    if (!inner) return;
    // A name whose size is not known yet is measured after every card of this picture has its level: one layout of the
    // page for all of them (measured per card, right after writing its level, it was a layout per card)
    if (t.measure.has(i)) { t.measure.set(i, [e, wide, grow, layout, at]); return; }
    place(t, e, i, lv, grow, layout, at);
  }
  // The names that changed level in this picture: first all their sizes (one read), then where each stands.
  function measured(t) {
    if (!t.measure.size) return;
    const got = [...t.measure];
    t.measure.clear();
    for (const [i, a] of got) { const inner = a?.[0].firstElementChild; t.wides[i] = inner && t.levels[i] === 'label' ? [inner.offsetWidth, inner.offsetHeight] : null; }
    for (const [i, a] of got) if (a) place(t, a[0], i, t.levels[i], a[2], a[3], a[4]);
  }
  function place(t, e, i, lv, grow, layout, at) {
    const ov = t.over?.[i] || 0, size = parseFloat(layout.css.fontSize) || 16, inner = e.firstElementChild, mine = e.dataset.cardOf !== undefined;
    const more = ov === 3 && t.ups?.[i] > 1 ? t.ups[i] : 0; // (a card of the budget that is small: drawn larger than its point)
    const k = mine ? (lv ? 1 / grow : 0) : lv === 'dot' ? 7 / (size * grow) : lv === 'label' ? Math.max(1, t.detail.name / (size * 0.9 * grow)) : 0;
    let shift = '';
    if (lv === 'label' && t.wides[i] && at) {
      const m = 6, hw = (t.wides[i][0] * k * grow) / 2, hh = (t.wides[i][1] * k * grow) / 2, W = t.pw ?? pane.cssW, H = t.ph ?? pane.cssH;
      const into = (v, h, most) => (2 * h + 2 * m > most ? 0 : Math.max(m + h - v, 0) - Math.max(v + h - (most - m), 0));
      const dx = into(at[0], hw, W), dy = into(at[1], hh, H);
      if (dx || dy) shift = `translate(${(dx / grow).toFixed(2)}px, ${(dy / grow).toFixed(2)}px) `;
    }
    const tf = k ? `${shift}translate(-50%, -50%) scale(${k.toFixed(4)})` : more ? `scale(${more.toFixed(4)})` : '';
    if (inner.style.transform !== tf) inner.style.transform = tf;
  }
  // "life" of a Render Type, drawn only (the points stay where the simulation put them, so a kernel never sees it): every
  // card breathes on its own, leans towards a pointer that comes near, gives a little along its way when it moves fast
  // and comes up while the pointer is on it. "enter" lets every card grow in when it first shows, one after the other.
  const ptr = { cx: NaN, cy: NaN, over: null }, gone = new AbortController();
  if (list.some((t) => t.life)) {
    addEventListener('pointermove', (e) => { ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.over = e.target; }, { passive: true, signal: gone.signal });
    document.addEventListener('pointerout', (e) => { if (!e.relatedTarget) { ptr.cx = NaN; ptr.over = null; } }, { passive: true, signal: gone.signal });
  }
  // Life between pictures: a frame in which no new picture came (its numbers are still on their way back from the video
  // card) moves the cards on as well, from the numbers they have, on the clock of life (set).
  let flushed = 0;
  const runners = new Set(); // (the sandboxes of page code, taken away with the layer)
  const posterAt = typeof document !== 'undefined' && !!document.querySelector('.bbops-live-poster');
  if (list.some((t) => t.life)) {
    const idle = (now) => {
      if (dead) return;
      if (now - flushed > 4) for (const t of nodes) {
        if (!t.life || t.lines || !t.got || t.got.data !== t.last || t.el.style.display === 'none') continue;
        set(t, t.got, true);
      }
      requestAnimationFrame(idle);
    };
    requestAnimationFrame(idle);
  }
  // "hover name": which card the pointer is on, as it is drawn, for a Page In of that name (row + 1, 0 for none). It picks
  // after the pointer has stayed on a card 120 ms and lets go 240 ms after it left (a sweep over many cards picks none).
  const hovers = nodes.filter((t) => t.hovername);
  if (hovers.length) {
    const said = new Map(), wait = new Map();
    const give = (t, v) => { if (dead || said.get(t) === v) return; /* (a timer of a work that is gone says nothing to the next one) */ said.set(t, v); document.dispatchEvent(new CustomEvent('bbops-live:input', { detail: { name: t.hovername, value: v } })); };
    // (through what lies over the cards without being seen, such as the cards of the Text itself, which take the pointer)
    const look = (x, y) => {
      const at = x === x ? document.elementsFromPoint(x, y) : [];
      for (const t of hovers) {
        let i = -1;
        for (const target of at) { let e = target; while (e && e !== t.el && i < 0) { if (e.parentElement === t.el) i = t.spans.indexOf(e); e = e.parentElement; } if (i >= 0 || target === t.el) break; }
        const v = i >= 0 && t.spans[i].style.visibility !== 'hidden' ? i + 1 : 0;
        if (wait.get(t)?.v === v || (said.get(t) ?? 0) === v && !wait.get(t)) continue;
        clearTimeout(wait.get(t)?.timer);
        if ((said.get(t) ?? 0) === v) { wait.delete(t); continue; }
        wait.set(t, { v, timer: setTimeout(() => { wait.delete(t); give(t, v); }, v ? 120 : 240) });
      }
    };
    let px = NaN, py = NaN, asked = false;
    // (only a pointer that moved: the browser also sends a move when what is under a pointer that rests changes, as a card
    // that drifts away, and the focus has to stay where it was picked while the hand stays still)
    addEventListener('pointermove', (e) => { if (e.clientX === px && e.clientY === py) return; px = e.clientX; py = e.clientY; if (!asked) { asked = true; requestAnimationFrame(() => { asked = false; look(px, py); }); } }, { passive: true, signal: gone.signal });
    document.addEventListener('pointerout', (e) => { if (!e.relatedTarget) { px = NaN; look(NaN, NaN); } }, { passive: true, signal: gone.signal });
  }
  // A card that was dragged further than a few pixels (grabbed and thrown with a Point Grab) does not follow its link.
  const down = { x: 0, y: 0 };
  addEventListener('pointerdown', (e) => { down.x = e.clientX; down.y = e.clientY; }, { passive: true, capture: true, signal: gone.signal });
  addEventListener('click', (e) => { if (layer.contains(e.target) && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { e.preventDefault(); e.stopPropagation(); } }, { capture: true, signal: gone.signal });
  // Is the pointer on it? A card that takes the pointer knows it itself; letters do not take it (the layer lets it
  // through to the canvas), so for them it is the box of the word around the place where it is drawn.
  const boxes = new WeakMap();
  const under = (e, x, y) => {
    if (ptr.over instanceof Node && e.contains(ptr.over)) return true;
    if (ptr.px !== ptr.px) return false;
    let b = boxes.get(e);
    if (!b) boxes.set(e, (b = getComputedStyle(e).pointerEvents === 'none' ? [e.offsetWidth / 2, e.offsetHeight / 2] : null));
    return !!b && Math.abs(ptr.px - x) < b[0] && Math.abs(ptr.py - y) < b[1];
  };
  function life(t, i, e, X, Y, time, now) {
    const L = t.life, j = 4 * i, m = t.alive?.length === 4 * t.n ? t.alive : (t.alive = new Float32Array(4 * t.n).fill(NaN)), ph = i * 2.39996;
    let x = X, y = Y;
    if (L.breathe) { x += L.breathe * (Math.sin(time * 0.9 + ph) * 0.4 + Math.sin(time * 0.37 + ph * 1.7) * 0.6); y += L.breathe * (Math.cos(time * 0.7 + ph) * 0.4 + Math.cos(time * 0.29 + ph * 1.3) * 0.6); }
    if (L.lean && ptr.px === ptr.px) { const dx = ptr.px - x, dy = ptr.py - y, d = Math.hypot(dx, dy); if (d < 220) { const k = (1 - d / 220) ** 2 * L.lean / (d + 1); x += dx * k; y += dy * k; } }
    let sx = 1, sy = 1;
    if (L.give) {
      // (the speed as it is drawn, in pixels in a sixtieth of a second, whatever the screen)
      const dt = Math.max(1, Math.min(4, (now - (t.lifeAt || now - 16.7)) / 16.7)), mx = m[j] === m[j] ? (x - m[j]) / dt : 0, my = m[j] === m[j] ? (y - m[j + 1]) / dt : 0, sp = Math.hypot(mx, my);
      const st = (m[j + 2] === m[j + 2] ? m[j + 2] : 0) + (L.give * Math.min(1, sp / 18) - (m[j + 2] || 0)) * 0.25; m[j + 2] = st;
      const ux = sp ? Math.abs(mx) / sp : 0, uy = sp ? Math.abs(my) / sp : 0; sx = 1 + st * (ux - uy * 0.5); sy = 1 + st * (uy - ux * 0.5);
    }
    m[j] = x; m[j + 1] = y;
    if (L.enter) {
      // (coming in: from the moment the card first shows, plus its place in the line of cards that showed in that picture)
      // (the clock went back, a Restart or the timeline: they come in again from then, as on a new visit)
      if (t.bornAt != null && time < t.bornAt) { t.born = null; t.bornAt = null; }
      const born = t.born?.length === t.n ? t.born : (t.born = new Float32Array(t.n).fill(NaN));
      // (behind a poster the first picture is already there, cards and all: those do not come in a second time)
      if (born[i] !== born[i]) { if (t.bornAt !== time) { t.bornFirst = t.bornAt === undefined; t.bornAt = time; t.bornN = 0; } born[i] = t.bornFirst && posterAt ? -Infinity : time + (t.bornN++) * L.enterstep; }
      const u = Math.min(1, Math.max(0, (time - born[i]) / L.enter));
      if (u < 1) { const c = 1 + L.overshoot * 7, v = u - 1, g = 1 + v * v * ((c + 1) * v + c); sx *= Math.max(0, g); sy *= Math.max(0, g); } // (a back-out ease: past 1 by about the overshoot, then 1)
    }
    if (L.lift) { const up = under(e, x, y) ? L.lift : 0, z = (m[j + 3] === m[j + 3] ? m[j + 3] : 0) + (up - (m[j + 3] || 0)) * 0.12; m[j + 3] = z; sx *= 1 + z; sy *= 1 + z; }
    return [x, y, sx, sy];
  }
  function drawCard(ctx, card, k) {
    const L = layer.getBoundingClientRect(), u = (L.width ? layer.offsetWidth / L.width : 1) * k, at = (r) => [(r.left - L.left) * u, (r.top - L.top) * u, r.width * u, r.height * u];
    const R = card.getBoundingClientRect(), grow = card.offsetWidth ? R.width / card.offsetWidth : 1;
    if (!(R.width > 0)) return;
    const box = (e, r, cs) => {
      const [x, y, w, h] = at(r), rad = Math.min(w, h) / 2;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(rad, (parseFloat(cs.borderTopLeftRadius) || 0) * grow * u)); return [x, y, w, h];
    };
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = +getComputedStyle(card).opacity || 1;
    const cs = getComputedStyle(card);
    if (cs.boxShadow !== 'none') { ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 12 * u; ctx.shadowOffsetY = 3 * u; }
    box(card, R, cs); ctx.fillStyle = cs.backgroundColor; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.save(); box(card, R, cs); ctx.clip();
    for (const e of card.querySelectorAll('*')) {
      const es = getComputedStyle(e), r = e.getBoundingClientRect();
      if (!(r.width > 0) || es.visibility === 'hidden' || es.display === 'none') continue;
      if (es.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(es.backgroundColor)) { box(e, r, es); ctx.fillStyle = es.backgroundColor; ctx.fill(); }
      if (e.tagName === 'IMG' && e.complete && e.naturalWidth) try { const [x, y, w, h] = at(r); ctx.drawImage(e, x, y, w, h); } catch { /* (a picture from elsewhere) */ }
    }
    // the words, each where the page put it (so the lines break as they do there)
    const range = document.createRange(), walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const es = getComputedStyle(n.parentElement); if (es.visibility === 'hidden') continue;
      canvasFont(ctx, es); ctx.font = ctx.font.replace(/(\d+(?:\.\d+)?)px/, (m, v) => `${(+v * grow * u).toFixed(2)}px`); ctx.fillStyle = es.color; ctx.textBaseline = 'middle';
      for (const m of n.data.matchAll(/\S+/g)) {
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
        const r = range.getBoundingClientRect(); if (!(r.width > 0)) continue;
        const [x, y, , h] = at(r); ctx.fillText(m[0], x, y + h / 2);
      }
    }
    ctx.restore(); ctx.restore();
  }
  // "budget" and "clear" of a Render Type: who is a whole card, who a name and who a dot, when not everything can be.
  // The cards on the screen are gone through from the one that counts most ("rank", a column of the rows; with a pick, a
  // part of two columns). budget: only so many are whole cards. clear: a card or a name that would lie over one that
  // counts more steps down, to a name or a dot, as the names on a map do. "card least": a card within the budget is drawn
  // at least so wide, where there is room. What shows now keeps a little ahead, so two that count alike do not change
  // places at every picture. Worked out a few times a second: who shows changes slowly.
  // over[i]: 0 as its size says, 1 a name at most, 2 a dot, 3 a whole card (drawn larger than its point when it is small),
  // 4 a name whatever its size ("clear": what has room is readable).
  function budget(t, data, n, layout) {
    const b = t.budget, most = ((t.pw ?? pane.cssW) < 640 && b.narrow) || b.most || b.narrow || Infinity;
    if ((t.budgetAt = (t.budgetAt || 0) + 1) % 6 !== 1 && t.over?.length === n) return;
    const rows = (t.flat ? 3 : 2) + (t.vars ? 1 : 0), W = t.pw ?? pane.cssW, H = t.ph ?? pane.cssH, over = t.over?.length === n ? t.over : (t.over = new Uint8Array(n)), found = [];
    const pick = b.pick && n ? data[(rows - 1) * POINTS_W * 4 + 3] || 0 : 0, c0 = Math.min(b.by.length - 1, Math.max(0, Math.floor(pick))), c1 = Math.min(b.by.length - 1, c0 + 1), part = Math.min(1, Math.max(0, pick - c0));
    const of = (row, k) => { const v = +row?.[b.by[k]]; return v === v ? v : 0; };
    const namew = t.namew?.length === n ? t.namew : (t.namew = new Float32Array(n)), ups = t.ups?.length === n ? t.ups : (t.ups = new Float32Array(n));
    for (let i = 0; i < n; i++) {
      const o = ((i % POINTS_W) + Math.floor(i / POINTS_W) * rows * POINTS_W) * 4, grow = data[o + 3], it = layout.list[t.shows[i] ?? i % layout.own];
      if (!it?.card || !(grow > 0)) { over[i] = 0; continue; }
      const wide = (it.wide || it.half * 2) * grow, high = it.high ? it.high * grow : wide, x = data[o], y = data[o + 1], reach = Math.max(wide, b.least) / 2;
      if ((wide < t.detail.dot && !b.clear && !b.least) || x + reach < 0 || x - reach > W || y + reach < 0 || y - reach > H) { if (over[i]) found.push({ i, gone: true, wide, grow, x, y }); continue; } // (a dot anyway, or not in view: it takes no room and none of the budget)
      if (t.wides?.[i]) namew[i] = t.wides[i][0];
      const row = it.card.liveRow, a = Math.min(1, Math.max(0, data[o + POINTS_W * 4 + 3])), was = t.levels?.[i];
      const box = it.half * 2 * grow; // (the width its Text gives a card: a card that is narrower by its own CSS, as a name on a pill, grows by the same)
      const counts = b.by.length ? of(row, c0) * (1 - part) + of(row, c1) * part : 1 - i / n; // (a row that counts for nothing, 0, is never drawn larger than its point)
      found.push({ i, wide, high, grow, x, y, was, up: b.least > box && counts > 0 ? b.least / box : 1, none: !(counts > 0), s: counts * (0.25 + 0.75 * a) + (was === '' ? 0.04 : was === 'label' ? 0.02 : 0) });
    }
    found.sort((p, q) => (q.s ?? -1) - (p.s ?? -1));
    const put = [], free = (x0, y0, x1, y1) => { for (let k = 0; k < put.length; k += 4) if (x0 < put[k + 2] && x1 > put[k] && y0 < put[k + 3] && y1 > put[k + 1]) return false; return true; };
    const room = (c, w, h, held) => { const m = held ? 0.45 : 0.5, x0 = c.x - w * m, y0 = c.y - h * m, x1 = c.x + w * m, y1 = c.y + h * m; if (b.clear && !free(x0, y0, x1, y1)) return false; put.push(c.x - w / 2, c.y - h / 2, c.x + w / 2, c.y + h / 2); return true; };
    // (the cards first, all of them, and then the names in what is left: a name of one that counts more does not keep
    // a card away, since the cards are what an overview is read by)
    let cards = 0;
    for (const c of found) {
      if (c.gone) { c.want = 0; continue; }
      const large = c.wide >= t.detail.label;
      if ((large || (b.least > 0 && !c.none)) && cards < most && room(c, c.wide * c.up, c.high * c.up, c.was === '')) { cards++; c.want = large && c.up === 1 ? 0 : 3; }
      else c.want = -1;
    }
    for (const c of found) {
      if (c.want === -1) c.want = !b.clear ? (c.wide >= t.detail.label ? 1 : 0) : room(c, namew[c.i] || 64, t.wides?.[c.i]?.[1] || 12, c.was === 'label') ? 4 : 2;
      if (over[c.i] === c.want && (c.want !== 3 || ups[c.i] === c.up)) continue;
      over[c.i] = c.want; ups[c.i] = c.up;
      level(t, t.spans[c.i], c.i, c.wide, c.grow, layout, [c.x, c.y]);
    }
  }
  const glow = (t, on) => { t.moving = on; for (const e of t.spans) e.style.willChange = on ? 'transform' : ''; };
  // Put the letters where the numbers of a picture say.
  function set(t, got, again) {
    const { data, n, layout, time } = got;
    if (!again) { t.got = got; t.gotAt = performance.now(); flushed = t.gotAt; }
    if (t.lines) { pageLines(t, data, n, time); return; }
    if (t.layout !== layout || t.n !== n || !t.last) dress(t, layout, n);
    const last = t.last; let moved = false;
    t.pw = pane.cssW; t.ph = pane.cssH; // (asked once a picture, before anything is written: asked per card it made the page lay itself out per card)
    if (t.budget && t.detail && t.spans.length === n) budget(t, data, n, layout);
    const dots = t.drawn && t.detail ? [] : null, asDot = dots && (t.asDot?.length === n ? t.asDot : (t.asDot = new Uint8Array(n)));
    if (t.life) { const q = ptr.cx === ptr.cx ? pane.point(ptr.cx, ptr.cy) : [NaN, NaN]; ptr.px = q[0]; ptr.py = q[1]; }
    const now = performance.now();
    // The clock of life runs with the frames, smoothly, also in a frame that has no step of its own (a screen faster than
    // the step, a picture still on its way), but never more than 50 ms past the time of the graph: a graph that stands
    // stands with it. Behind by more than a quarter of a second (a jump of the clock) it takes the graph's time again.
    let lifeTime = time || 0;
    if (t.life) { const g = time || 0; let l = (t.lifeT ?? g) + Math.min(50, Math.max(0, now - (t.lifeNow ?? now))) / 1000; if (l > g + 0.05) l = g + 0.05; if (l < g - 0.25) l = g; t.lifeT = lifeTime = l; t.lifeNow = now; }
    // (on a phone half a pixel of the screen; with a mouse a fiftieth of a CSS pixel, so a card that drifts slowly, as
    // breathe makes it, glides every picture instead of standing still and then hopping half a pixel)
    t.pixel = MOST === 300 ? 0.5 / Math.max(1, (devicePixelRatio || 1) * (pane.k || 1)) : 0.004 / Math.max(0.25, pane.k || 1);
    for (let i = 0; i < n; i++) {
      const o = ((i % POINTS_W) + Math.floor(i / POINTS_W) * ((t.flat ? 3 : 2) + (t.vars ? 1 : 0)) * POINTS_W) * 4, p = o + POINTS_W * 4, f = p + POINTS_W * 4;
      const which = t.swaps ? Math.floor(data[p + 3] / 2) : 0, show = which ? which - 1 : i % layout.own, other = show !== t.shows[i];
      if (other) { t.shows[i] = show; t.middle[i] = t.middles[show]; t.spans[i].textContent = layout.list[show].text; t.spans[i].style.transformOrigin = `${t.middle[i][0]}px ${t.middle[i][1] + t.middle[i][2]}px`; }
      const at = !other && last && [0, 1, 2, 3].every((k) => last[o + k] === data[o + k] && (!t.flat || last[f + k] === data[f + k])), same = last && [0, 1, 2, 3].every((k) => last[p + k] === data[p + k]);
      const e = t.spans[i], [x, y] = t.middle[i];
      let back = false;
      if (dots && layout.list[show].card) {
        const wide = (layout.list[show].wide || layout.list[show].half * 2) * data[o + 3];
        if (data[o + 3] > 0 && levelOf(t, i, wide) === 'dot') {
          if (!asDot[i]) { asDot[i] = 1; moved = true; if (e.dataset.cardOf !== undefined) { e.dataset.level = 'dot'; if (e.firstElementChild) e.firstElementChild.dataset.level = 'dot'; } else e.dataset.lv = 'dot'; e.style.visibility = 'hidden'; t.levels[i] = 'dot'; if (t.wrote) t.wrote[5 * i] = NaN; }
          else if (!at) moved = true;
          const a = Math.min(1, Math.max(0, data[p + 3] - which * 2));
          dots.push(i, data[o], data[o + 1], a);
          if (t.offs?.length === 4 * n) { t.offs[4 * i + 2] = 0; t.offs[4 * i + 3] = 0; } // (a dot stands on its point)
          continue;
        }
        if (asDot[i]) { asDot[i] = 0; back = true; if (t.wrote) t.wrote[5 * i] = NaN; t.levels[i] = undefined; }
      }
      // "steady": half the way to the point at every picture, so one step and then two look like one and a half each time.
      // At rest, for another letter or after a jump (a new order, a first picture) it goes straight to the point.
      let X = data[o], Y = data[o + 1], behind = false;
      if (t.steady) {
        const h = t.held?.length === 2 * n ? t.held : (t.held = new Float32Array(2 * n).fill(NaN)), j = 2 * i, dx = X - h[j], dy = Y - h[j + 1];
        if (at || other || !(Math.abs(dx) + Math.abs(dy) < 80)) { behind = at && (h[j] !== X || h[j + 1] !== Y); h[j] = X; h[j + 1] = Y; }
        else if (dx || dy) { h[j] += dx * 0.35; h[j + 1] += dy * 0.35; X = h[j]; Y = h[j + 1]; }
      }
      let sx = 1, sy = 1;
      if (t.life && !t.flat) [X, Y, sx, sy] = life(t, i, e, X, Y, lifeTime, now);
      if (t.pagecode && !t.flat) [X, Y, sx, sy] = byCode(t, i, e, X, Y, sx, sy, data, o);
      if (t.life || t.steady) { const of = t.offs?.length === 4 * n ? t.offs : (t.offs = new Float32Array(4 * n).fill(NaN)), q4 = 4 * i; of[q4] = data[o]; of[q4 + 1] = data[o + 1]; of[q4 + 2] = X - data[o]; of[q4 + 3] = Y - data[o + 1]; t.offsNew = true; }
      // A letter or card that moved less than a pixel of the screen keeps its place on the page: a new transform for every
      // card at every picture was half the time of a frame on a phone (305 cards), and half a pixel of the screen (a sixth of a CSS pixel there) is not seen.
      const w5 = t.wrote?.length === 5 * n ? t.wrote : (t.wrote = new Float32Array(5 * n).fill(NaN)), q5 = 5 * i;
      const still = !other && !t.flat && Math.abs(X - w5[q5]) < t.pixel && Math.abs(Y - w5[q5 + 1]) < t.pixel && Math.abs((data[o + 2] || 0) - w5[q5 + 2]) < 0.002 && Math.abs(data[o + 3] * sx - w5[q5 + 3]) < 0.002 && Math.abs(data[o + 3] * sy - w5[q5 + 4]) < 0.002;
      if ((!at || behind || t.life || t.pagecode) && still) moved = true;
      else if (!at || behind || t.life || t.pagecode || back) {
        moved = true;
        const grow = data[o + 3];
        w5[q5] = X; w5[q5 + 1] = Y; w5[q5 + 2] = data[o + 2] || 0; w5[q5 + 3] = grow * sx; w5[q5 + 4] = grow * sy;
        const seen = grow > 0 ? '' : 'hidden'; if (e.style.visibility !== seen) e.style.visibility = seen;
        // (a letter that lies in its plane: the way across it and down it, as they are seen, make a matrix)
        if (grow > 0 && t.flat) e.style.transform = `translate(${(X - x).toFixed(3)}px,${(Y - y).toFixed(3)}px) matrix(${[0, 1, 2, 3].map((k) => (data[f + k] * grow).toFixed(5)).join(',')},0,0)`;
        else if (grow > 0) e.style.transform = `translate(${(X - x).toFixed(3)}px,${(Y - y).toFixed(3)}px)` + (data[o + 2] ? ` rotate(${data[o + 2].toFixed(5)}rad)` : '') + (sx !== 1 || sy !== 1 ? ` scale(${(grow * sx).toFixed(5)},${(grow * sy).toFixed(5)})` : Math.abs(grow - 1) > 1e-4 ? ` scale(${grow.toFixed(5)})` : '');        if (t.detail && grow > 0 && layout.list[show].card) level(t, e, i, (layout.list[show].wide || layout.list[show].half * 2) * grow, grow, layout, [X, Y]);
      }
      // "numbers": what the point carries, as variables of its card, in steps of 1/32 and only when one changed
      if (t.vars) {
        const v = o + (t.flat ? 3 : 2) * POINTS_W * 4, m = t.said?.length === 4 * n ? t.said : (t.said = new Float32Array(4 * n).fill(NaN));
        for (let k = 0; k < t.vars.length; k++) { const x = Math.round(data[v + k] * 32) / 32; if (x !== m[4 * i + k]) { m[4 * i + k] = x; e.style.setProperty('--' + t.vars[k], String(x)); } }
      }
      if (!same) {
        const a = Math.min(1, Math.max(0, data[p + 3] - which * 2)), c = [0, 1, 2].map((k) => Math.round(Math.min(1, Math.max(0, a > 0 ? data[p + k] / a : 0)) * 255));
        if (!layout.list[show].card) e.style.color = `rgb(${c})`; e.style.opacity = a < 1 ? a.toFixed(4) : ''; // (a card keeps the colours of its Text)
      }
    }
    if (t.pagecode) askCode(t, data, n, lifeTime);
    if (t.frost && t.vars) frostOn(t, data, n);
    if (t.measure) measured(t);
    // (the dots are drawn again only when one of them moved, came or went, or the canvas changed size)
    if (dots) { if (dots.length || t.dotsEl) { const size = `${t.pw} ${t.ph} ${devicePixelRatio}`; if (!t.dotsDone || t.dotsSize !== size || !same(t.dotsLast, dots)) dotsOn(t, dots); t.dotsDone = true; t.dotsLast = dots; t.dotsSize = size; } }
    // A layer of its own for every letter while they move keeps it fast; at rest the browser sets them as plain text.
    if (moved && last) { t.still = 0; if (!t.moving) glow(t, true); } else if (!moved && t.moving && ++t.still > REST) glow(t, false);
    t.last = data; if (t.life) t.lifeAt = now;
  }

  // The newest picture whose numbers are here goes to the canvas, with its letters.
  function flush() {
    asked = false;
    if (dead) return;
    let next = null;
    for (const s of slots) if (s.state === 'ready' && (!next || s.order > next.order)) next = s;
    if (!next) return;
    for (const s of slots) if ((s.state === 'ready' && s !== next) || s.state === 'shown') s.state = 'free';
    backend.show(next.i); fit(...next.page); pane.lay(layer);
    next.state = 'shown'; shown = next;
    for (const t of nodes) { const got = next.got.get(t); if (got) set(t, got); else hide(t); }
    if (waits) { waits = false; missed(); }
  }

  let order = 0, going = [];
  return {
    // The letters of a Text were measured again. extra: letters it does not have itself, that it has to show as well.
    layout(item, { list, size }, extra) {
      if (!list.length) { layouts.delete(item.id); return; }
      for (const t of axed) if (t.text === item.id) layAxes(t, item, list, size);
      if (!item.typed) return;
      const own = list.length;
      list = besides(item.el, list, extra);
      const s = drawSheet(sheet, item.el, list, size, (fine.has(item.id) ? 6 : 2) * sharp, most, (fine.has(item.id) ? 192 : 128) * sharp);
      backend.uploadSheet('type_' + item.id, sheet, s.w, s.h);
      backend.writeRows('glyphs_' + item.id, s.rows, s.data);
      const cs = getComputedStyle(item.el), css = {};
      for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch', 'letterSpacing', 'fontVariantLigatures']) css[k] = cs[k];
      layouts.set(item.id, { list: list.map((q) => ({ text: q.text, base: q.card ? 0 : q.top + s.asc - q.y, half: q.x - q.left, card: q.card || null, high: q.high || 0, wide: q.wide || 0 })), own, css });
    },
    // Changes when the letters have to be drawn in other weights.
    ends: () => axed.map((t) => weights(t).join()).join(' '),
    // Does the next picture have HTML letters? Then it has to wait for them.
    wants(inView) {
      const on = nodes.some((t) => showing(t, inView));
      if (!on && (shown || going.length)) { // from here on the picture goes straight to the canvas
        age++; shown = null; going = []; slots.forEach((s) => { s.state = 'free'; }); nodes.forEach(hide);
      }
      return on;
    },
    // A texture for the next picture; null when all of them are still on their way.
    take() { const s = slots.find((x) => x.state === 'free'); if (!s) waits = true; return s || null; },
    // That picture went to the GPU: ask for its numbers. byHand: the caller waits for them (settle).
    sent(s, inView, byHand) {
      const mine = age, on = nodes.filter((t) => showing(t, inView)), time = clock();
      s.state = 'busy'; s.order = ++order; s.got = new Map(); s.page = [pane.cssW, pane.cssH];
      const all = Promise.all(on.map(async (t) => {
        const n = many(t), layout = t.lines ? null : layouts.get(t.text), { data } = await backend.readLater(t.grid, Math.ceil(n / POINTS_W) * ((t.flat ? 3 : 2) + (t.vars ? 1 : 0)));
        s.got.set(t, { data, n, layout, time });
      })).then(() => {
        if (dead || mine !== age) return;
        s.state = 'ready';
        if (!byHand && !asked) { asked = true; requestAnimationFrame(flush); }
      }, () => { if (mine === age) s.state = 'free'; }).then(() => { going = going.filter((p) => p !== all); });
      going.push(all);
    },
    flush,
    async settle() { while (going.length) await Promise.all(going); flush(); },
    // The picture that is on the canvas again (after something else was drawn there). Says whether there is one.
    again() { if (!shown) return false; backend.show(shown.i); fit(...shown.page); return true; },
    // The letters as they stand on the page, drawn into a picture: k pixels of it per CSS pixel.
    // Draws the page into a picture (a look of an agent, a still): a card is a box of HTML, so it is drawn as the page
    // shows it, from where its parts are on the page: its ground, the band, a picture and its words, word by word.
    draw(ctx, k) {
      for (const t of nodes) if (t.lines && shown && t.last && t.el.style.display !== 'none') { ctx.save(); strokeLines(ctx, t.L || t.lines, t.last, t.n, t.time, k); ctx.restore(); }
      ctx.save();
      for (const t of nodes) if (!t.lines && shown && t.last && t.el.style.display !== 'none') {
        canvasFont(ctx, getComputedStyle(t.el));
        const data = t.last, { list } = t.layout;
        for (let i = 0; i < t.n; i++) {
          const o = ((i % POINTS_W) + Math.floor(i / POINTS_W) * ((t.flat ? 3 : 2) + (t.vars ? 1 : 0)) * POINTS_W) * 4, p = o + POINTS_W * 4, f = p + POINTS_W * 4, grow = data[o + 3], a = Math.min(1, Math.max(0, data[p + 3] - (t.swaps ? Math.floor(data[p + 3] / 2) * 2 : 0)));
          if (!(grow > 0) || !(a > 0)) continue;
          if (list[t.shows[i]].card) { drawCard(ctx, t.spans[i], k); continue; }
          const { text, base, half } = list[t.shows[i]], down = t.pivot === 'baseline' ? base : 0, c = Math.cos(data[o + 2]) * grow * k, s = Math.sin(data[o + 2]) * grow * k;
          if (t.flat) ctx.setTransform(data[f] * grow * k, data[f + 1] * grow * k, data[f + 2] * grow * k, data[f + 3] * grow * k, data[o] * k, (data[o + 1] + down) * k);
          else ctx.setTransform(c, s, -s, c, data[o] * k, (data[o + 1] + down) * k);
          ctx.globalAlpha = a; ctx.fillStyle = t.spans[i].style.color;
          ctx.fillText(text, -half, base - down);
        }
      }
      ctx.restore();
    },
    destroy() { dead = true; gone.abort(); for (const r of runners) r.dispose(); layer.remove(); },
  };
}
