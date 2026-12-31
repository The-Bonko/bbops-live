// bbops live — a value per screen: a slider that is other on a tall screen (a phone held upright, a 9:16 film, a kiosk
// on its side), as Framer has a value per breakpoint.
//
// A node keeps them beside its parameters: node.screens = { tall: { size: 0.6 }, tablet: { size: 0.8 } }. Nothing else
// changes, so a graph without them is what it was, to the letter. A tablet lies between the two: as in Framer, a value
// it does not have is the one of the wide screen, and one a tall screen does not have is that of the tablet. What is tall is what the Layout says, so the blocks and the values go
// together: the first Layout of the graph, with its "ratio", "narrow", "arrange" and "glide". A graph without a Layout
// counts a screen as tall when it is less wide than high, as a tablet when it is less than 1.6 times as wide as high
// (only when a slider has a tablet value), and glides 0.6 seconds from one to the next. The glide is in steps, as everything:
// at the start, after a jump back and while the clock stands it is there at once.
//
// Only what goes without a new build can differ: numbers and colours, and the numbers of a Text on the page. Keys on
// a slider go first: its tall value then is not used.
//
//   const screens = createScreens(feature.screens, { put, base, keyed })
//   screens.has(key)            a slider that is other on a tall screen
//   screens.base(key, v)        the slider was set (the value of every other screen)
//   screens.tall(key, v)        its value on a tall screen; null: the same as the others again
//   screens.tablet(key, v)      the same on a tablet
//   screens.apply({ frame, still, view, narrowAt, layoutNow })   once per step, after the Layouts
//   screens.now                 how far it is towards tall now, 0 to 1 (a tablet is 0.5 when there is one)

const STEPS = 60, GLIDE = 0.6, TABLET = 1.6;
const ease = (k) => k * k * (3 - 2 * k);
const easeWay = (k, mid) => (mid ? (k <= 0.5 ? ease(k * 2) / 2 : 0.5 + ease(k * 2 - 1) / 2) : ease(k));
const mix = (a, b, k) => (Array.isArray(a) && Array.isArray(b) ? a.map((x, i) => mix(x, b[i] ?? x, k)) : typeof a === 'number' && typeof b === 'number' ? a + (b - a) * k : k < 0.5 ? a : b);
const same = (a, b) => (Array.isArray(a) ? Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]) : a === b);
export const SCREEN_CLASSES = ['tablet', 'tall'];
const given = (v) => v !== null && v !== undefined;

// What a graph says about its screens (compile.js): the sliders with a value of their own on a tall screen or a tablet,
// the Layout that says what those are, and whether there is a tablet at all ("mid").
export function screensOf(nodes, layouts = []) {
  const list = new Map();
  for (const [id, n] of Object.entries(nodes || {})) {
    if (n.bypass || !n.screens) continue;
    for (const c of SCREEN_CLASSES) for (const [k, v] of Object.entries(n.screens[c] || {})) if (given(v)) { const key = `${id}_${k}`; list.set(key, { key, ...list.get(key), [c]: v }); }
  }
  if (!list.size) return null;
  const layout = layouts[0] ?? null, mid = layout ? !!String(nodes[layout]?.params?.tablet ?? '').trim() : [...list.values()].some((e) => given(e.tablet));
  return { list: [...list.values()], layout, ...(mid ? { mid } : null) };
}
// Without a Layout: tall when less wide than high, a tablet (when there is one) below 1.6 times as wide.
export const screenByShape = (view, mid) => (view[0] / view[1] < 1 ? 1 : mid && view[0] / view[1] < TABLET ? 0.5 : 0);

export function createScreens(info, { put, base: first, keyed = () => null }) {
  // Is there a tablet: as the Layout says, else as soon as a slider has a tablet value (also one set live).
  const all = new Map(), midNow = () => (info?.layout ? !!info.mid : [...all.values()].some((e) => given(e.tablet)));
  let mid = false;
  for (const e of info?.list || []) all.set(e.key, { tall: e.tall, tablet: e.tablet, base: first(e.key) });
  let way = null, now = 0;
  const along = (w, f) => { const n = GLIDE * STEPS * (mid ? 2 : 1), far = n > 0 ? Math.max(0, f - w.since) / n : 1; return w.to > w.from ? Math.min(w.to, w.from + far) : Math.max(w.to, w.from - far); };
  // The value at k: from the wide one to the tablet one and on to the tall one, each as far as it is there.
  const at = (b, e, k) => {
    if (!mid) return mix(b, given(e.tall) ? e.tall : b, k);
    const tab = given(e.tablet) ? e.tablet : b, tall = given(e.tall) ? e.tall : tab;
    return k <= 0.5 ? mix(b, tab, k * 2) : mix(tab, tall, k * 2 - 1);
  };
  // (keys go first, as above: a slider with keys is what its keys say, on every screen; its tall value waits until the keys go)
  const write = (key, e, k) => { if (keyed(key) != null) { e.shown = undefined; return; } const b = e.base, v = at(b, e, k); if (!same(e.shown, v)) { e.shown = v; put(key, v); } };
  const own = (c) => (key, v) => {
    const e = all.get(key);
    if (!given(v)) { if (!e) return; delete e[c]; e.shown = undefined; if (!given(e.tall) && !given(e.tablet)) { all.delete(key); put(key, e.base); } return; }
    if (e) { e[c] = v; e.shown = undefined; } else all.set(key, { [c]: v, base: first(key) });
  };
  return {
    get now() { return now; },
    get size() { return all.size; },
    has: (key) => all.has(key),
    base(key, v) { const e = all.get(key); if (e) { e.base = v; e.shown = undefined; } },
    tall: own('tall'),
    tablet: own('tablet'),
    // layoutNow: how far the first Layout is towards its tall arrangement (it glides itself), or undefined.
    apply({ frame = 0, still = false, view, layoutNow }) {
      if (!all.size) return;
      mid = midNow();
      if (given(layoutNow)) now = easeWay(layoutNow, mid);
      else {
        const to = screenByShape(view, mid);
        if (!way || still && way.to !== to || frame < way.since - 12) way = { from: to, to, since: frame };
        else if (way.to !== to) way = { from: along(way, frame), to, since: frame };
        now = easeWay(along(way, frame), mid);
      }
      for (const [key, e] of all) write(key, e, now);
    },
  };
}
