// The letters of Text nodes reach the kernels as pictures: "text" (one texel per cell) and "fine" (one per CSS pixel),
// with a Text in each of the red, green and blue channels. Three Texts fill one picture; the 4th to 6th are in "text1"
// and "fine1", and so on (29 Dec 2026, plan/game-round-29-dec-2026.md). A graph with three Texts or fewer reads only
// "text" and "fine", as it always did.
export const PER_LAYER = 3;
export const MOST_TEXTS = 12;
export const layerName = (base, layer) => (layer ? base + layer : base);
// Which layer a read name is of ("text" 0, "text1" 1), or -1 when it is not one of base.
export const layerOf = (r, base) => (r === base ? 0 : r.startsWith(base) && /^\d+$/.test(r.slice(base.length)) ? +r.slice(base.length) : -1);
// How many layers the passes of a program read (at least 1).
export const layersOf = (prog) => {
  let n = 1;
  for (const p of Object.values(prog.passes || {})) for (const r of p.reads || []) n = Math.max(n, layerOf(r, 'text') + 1, layerOf(r, 'fine') + 1);
  return n;
};
