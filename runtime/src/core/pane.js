// bbops live — the part of the page everything happens in: the whole window, or one element (mount({ into })).
//
// Every size and place in the runtime is a part of this pane, in CSS pixels from its left top corner. In the window
// the canvas is fixed and the page scrolls over it; in an element the canvas lies in that element and goes along with it.
//
// A format ('1920x1080': the canvas a graph was made on) makes those pixels the ones of that canvas: the pane is always
// as high as the format, and the page shows it "k" times as large. So a blur, a noise and the cells of a simulation keep
// their size beside everything that is a part of the height, on a phone as on a wall. Only the shape of the pane follows
// the page: a wider one shows more at the sides. 'x1080' says only the height: as wide as the place it is shown in, which
// is what "Fit" in the studio gives new work. Without a format a pixel is a CSS pixel of the page, and k is 1.

let el = null, before = null, made = null;
const MOST = 4; // at most this many times the pixels of the format: a tall design on a very wide page would cost too much
// '1920x1080' or 'x1080' as [width, height], or null for anything else. (Without a width the cost is counted as of 16:9.)
const sizeOf = (f) => { const m = /^(\d{2,4})?x(\d{2,4})$/.exec(f || ''); return m && (m[1] === undefined || +m[1]) && +m[2] ? [m[1] ? +m[1] : +m[2] * 16 / 9, +m[2]] : null; };
const scaleOf = (made, w, h) => (made ? Math.max(h / made[1], Math.sqrt(w * h / (MOST * made[0] * made[1]))) || 1 : 1);
// The canvas of a format in a place of w x h CSS pixels: { w, h, k }. The studio asks it for its own frame.
export const viewOf = (format, w, h) => { const made = sizeOf(format), k = scaleOf(made, w, h); return { w: w / k, h: made && k === h / made[1] ? made[1] : h / k, k }; };
const NONE = { left: 0, top: 0 };
// s: how much larger the page shows the element than its own size, when a CSS transform scales it (home/stepin.js scales
// a demo down into a window and back up to the whole screen; the pointer has to land on the same place of the picture).
const corner = () => { if (!el) return NONE; const r = el.getBoundingClientRect(), s = el.offsetWidth > 0 ? r.width / el.offsetWidth : 1; return { left: r.left + el.clientLeft * s, top: r.top + el.clientTop * s, s: s > 0 ? s : 1 }; };

let size = null;
const sized = () => { if (!size) { size = [Math.max(1, el.clientWidth), Math.max(1, el.clientHeight)]; queueMicrotask(() => { size = null; }); } return size; };
export const pane = {
  // What the pane takes of the page, in CSS pixels of the page.
  // (Asked of the page once in a turn of the page: a picture asks many times, between writing the places of its cards,
  // and each time the page laid itself out again for the answer. On a phone that was a fifth of a picture.)
  get cssW() { return el ? sized()[0] : innerWidth; },
  get cssH() { return el ? sized()[1] : innerHeight; },
  get k() { return made ? scaleOf(made, this.cssW, this.cssH) : 1; },
  get w() { return this.cssW / this.k; },
  get h() { const h = this.cssH, k = this.k; return made && k === h / made[1] ? made[1] : h / k; },
  // '1920x1080', 'x1080', or anything else for none.
  format(f) { made = sizeOf(f); },
  // How far the page scrolled under the canvas.
  get scrollX() { return el ? 0 : scrollX / this.k; },
  get scrollY() { return el ? 0 : scrollY / this.k; },
  get el() { return el; },
  host: () => el || document.body,
  position: () => (el ? 'absolute' : 'fixed'),
  // A rectangle or a point of the window, as a place in the pane.
  rect(r) {
    const k = this.k;
    if (!el && k === 1) return r;
    const { left: x, top: y, s = 1 } = corner(), q = k * s, left = (r.left - x) / q, top = (r.top - y) / q;
    return { left, top, right: (r.right - x) / q, bottom: (r.bottom - y) / q, x: left, y: top, width: r.width / q, height: r.height / q };
  },
  point(x, y) { const k = this.k; if (!el && k === 1) return [x, y]; const c = corner(), q = k * (c.s || 1); return [(x - c.left) / q, (y - c.top) / q]; },
  // A layer of the page over the pane, whose own pixels are those of the pane: the browser sets its letters as sharp as the
  // page shows them. w, h: the size of the layer in those pixels.
  lay(layer, w = this.w, h = this.h) {
    const k = this.k, as = k === 1 ? '' : `${w} ${h} ${k}`;
    if ((layer.laid || '') === as) return;
    layer.laid = as;
    Object.assign(layer.style, k === 1 ? { inset: '0', width: '', height: '', transform: '', transformOrigin: '' } : { inset: '0 auto auto 0', width: w + 'px', height: h + 'px', transform: `scale(${k})`, transformOrigin: '0 0' });
  },
  // into: an element, a selector, or nothing for the window. What this changes in its style goes back afterwards.
  use(into) {
    const next = typeof into === 'string' ? document.querySelector(into) : into || null;
    if (into && !(next instanceof Element)) throw new Error(`bbops live: there is no element "${into}" on this page to run in`);
    if (next === el) return;
    this.leave();
    el = next; size = null;
    if (!el) return;
    before = { position: el.style.position, isolation: el.style.isolation };
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.isolation = 'isolate'; // "behind the content" stays inside the element
  },
  leave() { if (el) Object.assign(el.style, before); el = before = null; size = null; },
};
