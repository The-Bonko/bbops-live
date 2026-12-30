// bbops live — the pictures of the Image nodes after the first one (feature.pics). The first Image has the texture
// "image" (index.js, and graph/photos.js in comps); every other one a texture of its own, "pic_<id>", which is a sheet
// in both backends and is read like the picture of a film.
//
//   const pics = createPics(feature.pics, { backend, opt, max, changed })
//   pics.has(key) / pics.load(key, src)   a new file for "<id>_src"
//   pics.loaded()                           a promise: every picture asked for is in, or could not be read
//   pics.problems()                         [[id, text]] for the pictures that could not be loaded
//
// In a comp every instance has a createPics of its own, so each can show another picture (instances.js); a file is read and
// scaled once for all of them (read below), and the instances that show the same file read one texture on the video
// card (backend.shareSheet, given back when the last of them shows another file or goes).

// A file read and scaled down to max texels on its longest side: a canvas, once per page for every instance that asks it.
const KEEP = 24, read = new Map();
function canvasOf(src, max) {
  const key = max + ' ' + src;
  if (!read.has(key)) {
    read.set(key, (async () => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = src;
      await img.decode();
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c;
    })());
    read.get(key).catch(() => read.delete(key)); // (asked again, it is tried again)
    while (read.size > KEEP) read.delete(read.keys().next().value);
  }
  return read.get(key);
}

export function createPics(list, { backend, opt, max = 2048, changed = () => {}, gone = () => false }) {
  const all = new Map((list || []).map((x) => [x.id, { ...x, at: null, wrong: '', load: null }]));
  const load = (x, src) => (x.load = (async () => {
    x.at = src; x.wrong = '';
    if (!src) return;
    try {
      const c = await canvasOf(src, max);
      if (gone() || x.at !== src) return;
      if (backend.shareSheet) backend.shareSheet(x.texture, max + ' ' + src, c, c.width, c.height);
      else backend.uploadSheet(x.texture, c, c.width, c.height);
      opt[x.id + '_iw'] = c.width; opt[x.id + '_ih'] = c.height;
      changed();
    } catch (e) {
      if (x.at === src) x.wrong = `the picture "${src.slice(0, 80)}" could not be loaded`;
      console.warn(`bbops live: could not load the picture "${src.slice(0, 80)}" (${e.message})`);
    }
  })());
  for (const x of all.values()) load(x, x.src);
  const of = (key) => (key.endsWith('_src') ? all.get(key.slice(0, -4)) : null);
  return {
    has: (key) => !!of(key),
    load: (key, src) => load(of(key), src),
    loaded: () => Promise.all([...all.values()].map((x) => x.load)),
    // (its sheets were given back, a comp that starts again: the pictures go up again, from what was read already)
    forget() { for (const x of all.values()) if (x.at) load(x, x.at); },
    problems: () => [...all.values()].filter((x) => x.wrong).map((x) => [x.id, x.wrong]),
  };
}
