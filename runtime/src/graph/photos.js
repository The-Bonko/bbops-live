// bbops live — the photos of comps that are shown by Comp nodes (instances.js).
//
// One comp can stand on the page twelve times, each time with a photo of its own. A photo that more of them show is on
// the video card once. Every photo is kept in a few sizes, each half of the one before, and an instance takes the
// smallest that still has a pixel for each of its own: a large photo in a small card would flicker as the card moves.

const MOST = 2048, ROOM = 32e6, LEAST = 160; // the longest side, the pixels of all photos together, and where halving stops

// The sizes a photo of w x h is kept in, when there are n of them. Pure, for the tests.
export function sizesOf(w, h, n = 1) {
  const k = Math.min(1, MOST / Math.max(w, h), Math.sqrt(ROOM / Math.max(1, n) / (w * h)));
  const list = [[Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]];
  for (let [a, b] = list[0]; Math.max(a, b) / 2 >= LEAST && Math.min(a, b) >= 4;) list.push([a, b] = [Math.round(a / 2), Math.round(b / 2)]);
  return list;
}
// Which of those a canvas of W x H (in pixels of the screen) needs: 0 is the largest.
export function levelFor(sizes, W, H) {
  let l = 0;
  while (l + 1 < sizes.length && sizes[l + 1][0] >= W && sizes[l + 1][1] >= H) l++;
  return l;
}

// backend: that of the comp. count(): how many photos there are to be, so they share the room. changed(): one is there.
export function createPhotos(backend, { count, changed }) {
  const all = new Map(); // address -> { ready, sizes, wrong }
  let dead = false;
  function load(src) {
    if (!src) return Promise.resolve();
    if (all.has(src)) return all.get(src).ready;
    const it = { sizes: null, wrong: '', ready: null };
    all.set(src, it);
    return (it.ready = (async () => {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous'; img.src = src;
        await img.decode();
        if (dead) return;
        const sizes = sizesOf(img.naturalWidth, img.naturalHeight, count());
        let from = img;
        sizes.forEach(([w, h], l) => {
          const c = document.createElement('canvas'), ctx = (c.width = w, c.height = h, c.getContext('2d'));
          ctx.imageSmoothingQuality = 'high'; ctx.drawImage(from, 0, 0, w, h);
          backend.keepPicture(`${l} ${src}`, c, w, h); from = c;
        });
        it.sizes = sizes;
      } catch (e) {
        it.wrong = `the picture "${src.slice(0, 80)}" could not be loaded`;
        console.warn(`bbops live: ${it.wrong} (${e.message})`);
      }
      if (!dead) changed(src);
    })());
  }
  return {
    load,
    // The photo for an instance of W x H pixels, put in place for its kernels: its size, or null while it is not there.
    use(src, W, H) {
      const it = all.get(src);
      if (!it?.sizes) { backend.usePicture(null); return null; }
      const l = levelFor(it.sizes, W, H);
      backend.usePicture(`${l} ${src}`);
      return it.sizes[l];
    },
    wrong: (src) => all.get(src)?.wrong || '',
    // Only these stay on the video card.
    keep(list) { const on = new Set(list); for (const [src, it] of all) if (!on.has(src) && (it.sizes || it.wrong)) { it.sizes?.forEach((_, l) => backend.dropPicture(`${l} ${src}`)); all.delete(src); } },
    loaded: () => Promise.all([...all.values()].map((it) => it.ready)),
    size: () => all.size,
    destroy() { dead = true; },
  };
}
