// bbops live — the part of the page everything happens in: the whole window, or one element (mount({ into })).
//
// Every size and place in the runtime is a part of this pane, in CSS pixels from its left top corner. In the window
// the canvas is fixed and the page scrolls over it; in an element the canvas lies in that element and goes along with it.

let el = null, before = null;
const NONE = { left: 0, top: 0 };
const corner = () => { if (!el) return NONE; const r = el.getBoundingClientRect(); return { left: r.left + el.clientLeft, top: r.top + el.clientTop }; };

export const pane = {
  get w() { return el ? Math.max(1, el.clientWidth) : innerWidth; },
  get h() { return el ? Math.max(1, el.clientHeight) : innerHeight; },
  // How far the page scrolled under the canvas.
  get scrollX() { return el ? 0 : scrollX; },
  get scrollY() { return el ? 0 : scrollY; },
  get el() { return el; },
  host: () => el || document.body,
  position: () => (el ? 'absolute' : 'fixed'),
  // A rectangle or a point of the window, as a place in the pane.
  rect(r) {
    if (!el) return r;
    const { left: x, top: y } = corner();
    return { left: r.left - x, top: r.top - y, right: r.right - x, bottom: r.bottom - y, x: r.left - x, y: r.top - y, width: r.width, height: r.height };
  },
  point(x, y) { if (!el) return [x, y]; const c = corner(); return [x - c.left, y - c.top]; },
  // into: an element, a selector, or nothing for the window. What this changes in its style goes back afterwards.
  use(into) {
    const next = typeof into === 'string' ? document.querySelector(into) : into || null;
    if (into && !(next instanceof Element)) throw new Error(`bbops live: there is no element "${into}" on this page to run in`);
    if (next === el) return;
    this.leave();
    el = next;
    if (!el) return;
    before = { position: el.style.position, isolation: el.style.isolation };
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.isolation = 'isolate'; // "behind the content" stays inside the element
  },
  leave() { if (el) Object.assign(el.style, before); el = before = null; },
};
