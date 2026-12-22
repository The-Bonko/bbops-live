// bbops live — the sliders a Volume Code names in its code (volumecode.js). On its own, so the editor can read them too.

export const CODE_SLIDERS = 8;
const TOKEN = /\{\s*([A-Za-z_]\w*)\s+(-?\d+(?:\.\d+)?)(?:\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?))?\s*\}/g;

// The sliders a code names: [{ name, v, min, max }], at most eight, and the code with each of them as a number (of(k, i)).
export function codeSliders(code, of = null) {
  const list = [];
  const text = String(code ?? '').replace(TOKEN, (all, name, v, lo, hi) => {
    let i = list.findIndex((s) => s.name === name);
    if (i < 0) {
      if (list.length >= CODE_SLIDERS) return (+v).toFixed(4); // (a ninth one stays the number it is)
      const n = +v, wide = Math.max(Math.abs(n) * 2, 1);
      i = list.push({ name, v: n, min: lo !== undefined ? Math.min(+lo, +hi) : n < 0 ? -wide : 0, max: lo !== undefined ? Math.max(+lo, +hi) : wide }) - 1;
    }
    return of ? of(`k${i + 1}`, i) : all;
  });
  return { list, text };
}
// The parameters of one Volume Code on top of those of its type: its sliders, with the names and numbers of its code.
export function codeParams(node, base) {
  const { list } = codeSliders(node?.params?.code ?? base?.code?.v ?? ''), out = {};
  list.forEach((s, i) => { out[`k${i + 1}`] = { late: true, label: s.name, v: s.v, min: Math.min(s.min, s.v), max: Math.max(s.max, s.v), help: `"${s.name}" of your code: {${s.name} ${s.v}} there says where it starts` }; });
  return out;
}
