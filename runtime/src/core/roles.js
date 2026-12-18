// bbops live — reading the roles of the page and drawing them into a mask.
//
// The contract is in ROLES.md. In short: an element gets one or more roles in
// data-live, and this script measures every frame where those elements are.
//
// The mask is a small canvas, one pixel per grid cell:
//   R  obstacle     G  target     B  source

const LETTER_MIN_CELLS = 8; // text smaller than this many cells becomes a box
const PAD = 3;              // CSS px of margin around obstacles

export const ROLES = ['obstacle', 'source', 'target', 'light', 'trigger'];

export function readRoles() {
  const items = [];
  for (const el of document.querySelectorAll('[data-live]')) {
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) continue; // not laid out (display: none)
    items.push({ el, roles: new Set(el.dataset.live.trim().split(/\s+/)), r });
  }
  return items;
}

// Two signatures: where everything is in the viewport (decides the mask) and
// where in the document (decides whether the layout really changed).
export function signatures(items, extra) {
  let view = innerWidth + 'x' + innerHeight + extra, doc = view;
  for (const { r, roles, el } of items) {
    const size = ',' + r.width.toFixed(1) + ',' + r.height.toFixed(1) + [...roles].join('') + (el.dataset.liveShape || '');
    view += '|' + r.left.toFixed(1) + ',' + r.top.toFixed(1) + size;
    doc += '|' + (r.left + scrollX).toFixed(0) + ',' + (r.top + scrollY).toFixed(0) + size;
  }
  return { view, doc };
}

const hasBackground = (cs) => cs.backgroundImage !== 'none' || !/rgba\(.*,\s*0\)$|transparent/.test(cs.backgroundColor);

export function createMask() {
  const canvas = document.createElement('canvas');
  const range = document.createRange();
  const stats = { letterEls: 0, fontErr: { words: 0, mean: 0, max: 0 } };

  // Letters as obstacle: redraw every word in the font of the page.
  function drawLetters(ctx, el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const cs = getComputedStyle(node.parentElement);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      const asc = ctx.measureText('Hg').fontBoundingBoxAscent;
      for (const m of node.textContent.matchAll(/\S+/g)) {
        range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
        const r = range.getClientRects()[0];
        if (!r) continue;
        const word = cs.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0];
        ctx.fillText(word, r.left, r.top + asc);
        ctx.strokeText(word, r.left, r.top + asc);
        const err = Math.abs(ctx.measureText(word).width - r.width);
        stats.fontErr.words++; stats.fontErr.mean += err; stats.fontErr.max = Math.max(stats.fontErr.max, err);
      }
    }
  }

  // Draws the mask and returns what the kernels get as numbers: the lamp and
  // the source rects, in cells. mode 'boxes' turns letter shapes off.
  function build(items, cell, w, h, mode) {
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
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
      if ((r.bottom < 0 || r.top > innerHeight) && !roles.has('light')) continue;
      if (roles.has('target')) { ctx.fillStyle = '#00ff00'; ctx.fillRect(r.left, r.top, r.width, r.height); }
      if (roles.has('source')) { ctx.fillStyle = '#0000ff'; ctx.fillRect(r.left, r.top, r.width, r.height); sources.push(g(r)); }
      if (roles.has('obstacle')) {
        ctx.fillStyle = ctx.strokeStyle = '#ff0000';
        const cs = getComputedStyle(el);
        const shape = el.dataset.liveShape || 'auto';
        const letters = shape === 'text' || (shape === 'auto' && mode !== 'boxes' && !hasBackground(cs) &&
          parseFloat(cs.fontSize) >= LETTER_MIN_CELLS * cell);
        if (letters) { ctx.lineWidth = PAD * 2; ctx.lineJoin = 'round'; drawLetters(ctx, el); stats.letterEls++; }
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

  return { canvas, build, stats };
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
