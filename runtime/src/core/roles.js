// bbops live — reading the roles of the page and drawing them into a mask.
//
// The contract is in ROLES.md. In short: an element gets one or more roles in
// data-live, and this script measures every frame where those elements are.
//
// The mask is a small canvas, one pixel per grid cell:
//   R  obstacle     G  target     B  source

import { pane } from './pane.js';
import { stretchWord } from '../graph/textfit.js';
import { PER_LAYER } from './letterlayers.js';

const LETTER_MIN_CELLS = 8; // text smaller than this many cells becomes a box
const PAD = 3;              // CSS px of margin around obstacles

export const ROLES = ['obstacle', 'source', 'target', 'light', 'trigger'];

export function readRoles() {
  const items = [];
  for (const el of document.querySelectorAll('[data-live]')) {
    const r = pane.rect(el.getBoundingClientRect());
    if (!r.width && !r.height) continue; // not laid out (display: none)
    items.push({ el, roles: new Set(el.dataset.live.trim().split(/\s+/)), r });
  }
  return items;
}

// Two signatures: where everything is in the viewport (decides the mask) and
// where in the document (decides whether the layout really changed).
export function signatures(items, extra) {
  let view = pane.w + 'x' + pane.h + (pane.k === 1 ? '' : '*' + pane.k) + extra, doc = view;
  for (const { r, roles, el } of items) {
    const size = ',' + r.width.toFixed(1) + ',' + r.height.toFixed(1) + [...roles].join('') + (el.dataset.liveShape || '');
    view += '|' + r.left.toFixed(1) + ',' + r.top.toFixed(1) + size;
    doc += '|' + (r.left + pane.scrollX).toFixed(0) + ',' + (r.top + pane.scrollY).toFixed(0) + size;
  }
  return { view, doc };
}

const hasBackground = (cs) => cs.backgroundImage !== 'none' || !/rgba\(.*,\s*0\)$|transparent/.test(cs.backgroundColor);

// The letters of a picture as distances: every texel of the channels named how far it is from the edge of the letters,
// in texels, reach at most each way: 0.5 - d / (2 reach) as a byte, so 128 is the edge, 0 far outside and 255 deep
// inside. A texel the edge runs through says how far by how much of it is covered; the others by the nearest texel on
// the other side (squared distances of Felzenszwalb and Huttenlocher, row by row and column by column). Only the
// rectangle the letters are in is worked out: the rest stays 0, far outside.
const FAR = 1e20;
function line1(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -FAR; z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
function squared(grid, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; line1(f, h, d, v, z); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; line1(f, w, d, v, z); for (let x = 0; x < w; x++) grid[y * w + x] = d[x]; }
}
// draw(ctx, x0, y0, k): draws the letters again, k times as fine, with the texel (x0, y0) at the top left. The distances
// are worked out on that finer picture and taken back to the texels of this one, so a corner stays a corner when the
// letters are made larger: the picture of a small font at one texel per pixel holds blobs, not letters.
const FINEST = 4, MOST_FINE = 1.5e6; // how much finer, and the most texels that finer picture may have (about 40 ms a Text on a desktop)
export function toDistance(canvas, w, h, channels, reach, draw) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true }), img = ctx.getImageData(0, 0, w, h), px = img.data;
  const used = [...new Set(channels)].filter((ch) => ch >= 0 && ch <= 2);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (used.some((ch) => px[i + ch])) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return;
  const m = reach + 2; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const k = Math.max(1, Math.min(FINEST, Math.floor(Math.sqrt(MOST_FINE / (bw * bh))))), fw = bw * k, fh = bh * k;
  let hi = null;
  if (k > 1 && draw) {
    const c2 = document.createElement('canvas'); c2.width = fw; c2.height = fh;
    const x2 = c2.getContext('2d', { willReadFrequently: true });
    x2.fillStyle = '#000'; x2.fillRect(0, 0, fw, fh);
    draw(x2, x0, y0, k);
    hi = x2.getImageData(0, 0, fw, fh).data;
  }
  const K = hi ? k : 1, W = hi ? fw : bw, H = hi ? fh : bh;
  const at = hi ? (x, y, ch) => hi[(y * fw + x) * 4 + ch] : (x, y, ch) => px[((y + y0) * w + x + x0) * 4 + ch];
  const cov = new Float32Array(W * H), toIn = new Float64Array(W * H), toOut = new Float64Array(W * H);
  for (const ch of used) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = at(x, y, ch) / 255, i = y * W + x; cov[i] = c; toIn[i] = c >= 0.5 ? 0 : FAR; toOut[i] = c >= 0.5 ? FAR : 0; }
    squared(toIn, W, H); squared(toOut, W, H);
    // Back to the texels of this picture: the finer texel in the middle of each, its distance in texels of this one.
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const i = Math.min(H - 1, y * K + (K >> 1)) * W + Math.min(W - 1, x * K + (K >> 1)), c = cov[i];
      const d = (c > 0 && c < 1 ? 0.5 - c : c >= 0.5 ? 0.5 - Math.sqrt(toOut[i]) : Math.sqrt(toIn[i]) - 0.5) / K;
      px[((y + y0) * w + x + x0) * 4 + ch] = Math.round(Math.min(Math.max(0.5 - d / (2 * reach), 0), 1) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function createMask() {
  const canvas = document.createElement('canvas');
  const range = document.createRange();
  const stats = { letterEls: 0, fontErr: { words: 0, mean: 0, max: 0 } };

  // Letters as obstacle: redraw every word in the font of the page.
  // own: pixels of its style per pixel of the pane (a page has pixels of its own, a layer of the pane has those of the pane).
  function drawLetters(ctx, el, margin = true, own = 1) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const cs = getComputedStyle(node.parentElement);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${own === 1 ? cs.fontSize : parseFloat(cs.fontSize) / own + 'px'} ${cs.fontFamily}`;
      ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : own === 1 ? cs.letterSpacing : parseFloat(cs.letterSpacing) / own + 'px';
      ctx.fontStretch = stretchWord(cs.fontStretch);
      // A canvas has no switch for ligatures; any space between the letters turns them off as well.
      if (cs.fontVariantLigatures === 'none' && parseFloat(ctx.letterSpacing) === 0) ctx.letterSpacing = '0.001px';
      const asc = ctx.measureText('Hg').fontBoundingBoxAscent;
      for (const m of node.textContent.matchAll(/\S+/g)) {
        range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
        const on = range.getClientRects()[0];
        if (!on) continue;
        const r = pane.rect(on);
        const word = cs.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0];
        ctx.fillText(word, r.left, r.top + asc);
        if (margin) ctx.strokeText(word, r.left, r.top + asc);
        const err = Math.abs(ctx.measureText(word).width - r.width);
        stats.fontErr.words++; stats.fontErr.mean += err; stats.fontErr.max = Math.max(stats.fontErr.max, err);
      }
    }
  }

  // Draws the mask and returns what the kernels get as numbers: the lamp and
  // the source rects, in cells. mode 'boxes' turns letter shapes off.
  function build(items, cell, w, h, mode) {
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    ctx.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.textBaseline = 'alphabetic';
    stats.fontErr = { words: 0, mean: 0, max: 0 }; stats.letterEls = 0;

    const sources = [];
    let lamp = null;
    const g = (r) => [r.left / cell, r.top / cell, r.right / cell, r.bottom / cell];
    for (const { el, roles, r } of items) {
      if ((r.bottom < 0 || r.top > pane.h) && !roles.has('light')) continue;
      if (roles.has('target')) { ctx.fillStyle = '#00ff00'; ctx.fillRect(r.left, r.top, r.width, r.height); }
      if (roles.has('source')) { ctx.fillStyle = '#0000ff'; ctx.fillRect(r.left, r.top, r.width, r.height); sources.push(g(r)); }
      if (roles.has('obstacle')) {
        ctx.fillStyle = ctx.strokeStyle = '#ff0000';
        const cs = getComputedStyle(el);
        const shape = el.dataset.liveShape || 'auto';
        const letters = shape === 'text' || (shape === 'auto' && mode !== 'boxes' && !hasBackground(cs) &&
          parseFloat(cs.fontSize) / pane.k >= LETTER_MIN_CELLS * cell);
        if (letters) { ctx.lineWidth = PAD * 2; ctx.lineJoin = 'round'; drawLetters(ctx, el, true, pane.k); stats.letterEls++; }
        else ctx.fillRect(r.left - PAD, r.top - PAD, r.width + PAD * 2, r.height + PAD * 2);
      }
      if (roles.has('light')) {
        // The rect is where the walk to the lamp ends. It is a little larger
        // than the element, so that the margin of an element that is an
        // obstacle too does not shade its own light.
        const e = PAD + cell;
        lamp = { x: (r.left + r.width / 2) / cell, y: (r.top + r.height * 0.42) / cell,
                 r: Math.hypot(r.width, r.height) * 0.45 / cell,
                 rect: [(r.left - e) / cell, (r.top - e) / cell, (r.right + e) / cell, (r.bottom + e) / cell] };
      }
    }
    if (stats.fontErr.words) stats.fontErr.mean /= stats.fontErr.words;
    return { lamp, sources };
  }

  // The letters of the Text nodes of a graph, one colour channel per node:
  // the plain shape of the letters, without the margin obstacles get.
  // fine: the same letters at one texel per CSS pixel (w and h are then in
  // pixels and cell is 1), for the picture itself: a kernel that draws the
  // picture reads these, so letters under a Warp or a Transform stay sharp.
  const textCanvas = document.createElement('canvas'), fineCanvas = document.createElement('canvas');
  // part: [w, h] of the corner that is used, when that is not all of it: only that is wiped (and sent, by the caller).
  // reach: the letters as distances (compile.js FINE_TEXT_DISTANCE), that many texels each way.
  // The 4th Text and on are in pictures of their own, three a picture (letterlayers.js): canvasOf(fine, layer).
  const more = [];
  const canvasOf = (fine, layer = 0) => {
    if (!layer) return fine ? fineCanvas : textCanvas;
    more[layer] ||= { text: document.createElement('canvas'), fine: document.createElement('canvas') };
    return fine ? more[layer].fine : more[layer].text;
  };
  // layer: which three Texts are drawn (0: channels 0 to 2, 1: 3 to 5, ...), each in the colour of its channel in there.
  function buildText(all, cell, w, h, fine = false, part = null, reach = 0, layer = 0) {
    const to = canvasOf(fine, layer);
    const texts = layer || all.some((t) => t.channel >= PER_LAYER) ? all.filter((t) => Math.floor(t.channel / PER_LAYER) === layer).map((t) => ({ ...t, channel: t.channel % PER_LAYER })) : all;
    if (part) { if (to.width < part[0] || to.height < part[1]) { to.width = Math.max(to.width, part[0]); to.height = Math.max(to.height, part[1]); } }
    else if (to.width !== w || to.height !== h) { to.width = w; to.height = h; }
    const ctx = to.getContext('2d', { willReadFrequently: true });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, part ? part[0] : w, part ? part[1] : h);
    ctx.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.textBaseline = 'alphabetic';
    for (const { el, channel } of texts) {
      ctx.fillStyle = ['#ff0000', '#00ff00', '#0000ff'][channel];
      drawLetters(ctx, el, false);
    }
    if (fine && reach > 0) toDistance(to, part ? part[0] : w, part ? part[1] : h, texts.map((t) => t.channel), reach, (c2, x0, y0, k) => {
      c2.setTransform(k / cell, 0, 0, k / cell, -x0 * k, -y0 * k);
      c2.globalCompositeOperation = 'lighter';
      c2.textBaseline = 'alphabetic';
      for (const { el, channel } of texts) { c2.fillStyle = ['#ff0000', '#00ff00', '#0000ff'][channel]; drawLetters(c2, el, false); }
    });
  }

  // The Text nodes as the page shows them, drawn into a picture: each in its own colour and
  // as visible as it is on the page. k: pixels of the picture per CSS pixel.
  function drawTexts(ctx, texts, k) {
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.textBaseline = 'alphabetic';
    for (const { el } of texts) {
      const cs = getComputedStyle(el), a = parseFloat(cs.opacity);
      if (!(a > 0)) continue;
      ctx.globalAlpha = a; ctx.fillStyle = cs.color;
      drawLetters(ctx, el, false);
    }
    ctx.restore();
  }

  return { canvas, build, textCanvas, fineCanvas, canvasOf, buildText, drawTexts, stats };
}

// Is the page light or dark? Decides whether a feature draws as light or ink.
export function pageIsLight() {
  for (const el of [document.body, document.documentElement]) {
    const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
    if (!m || (m.length > 3 && +m[3] === 0)) continue;
    return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2] > 140;
  }
  // No background at all: white, unless the page follows a dark colour scheme.
  return !(matchMedia('(prefers-color-scheme: dark)').matches &&
    getComputedStyle(document.documentElement).colorScheme.includes('dark'));
}
