// bbops live — the sliders a code names in its code: a Volume Code (volumecode.js), a Kernel and a Point Code. On its own,
// so the editor can read them too. A number written as {name 40} is a slider with that name; {name 40 0 200} gives it a range.
// A Volume Code keeps them in k1 … k8; a Kernel and a Point Code had a k1 and a k2 of their own already, so theirs are n1 … n8.

export const CODE_SLIDERS = 8;
// The node types with such sliders, and the first letter of the sliders that hold them.
export const CODED = { volumecode: 'k', kernel: 'n', pointcode: 'n' };
// The hidden sliders of such a type, for its params.
export const codeSlots = (letter) => Object.fromEntries(Array.from({ length: CODE_SLIDERS }, (_, i) => [`${letter}${i + 1}`, { late: true, hidden: true, v: 0, min: -100000, max: 100000, help: 'a slider of your code' }]));
export const isCodeSlot = (type, k) => !!CODED[type] && k.length === 2 && k[0] === CODED[type] && k[1] >= '1' && k[1] <= '8';
const TOKEN = /\{\s*([A-Za-z_]\w*)\s+(-?\d+(?:\.\d+)?)(?:\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?))?\s*\}/g;

// The sliders a code names: [{ name, v, min, max }], at most eight, and the code with each of them as a number (of(k, i)).
export function codeSliders(code, of = null, letter = 'k') {
  const list = [];
  const text = String(code ?? '').replace(TOKEN, (all, name, v, lo, hi) => {
    let i = list.findIndex((s) => s.name === name);
    if (i < 0) {
      if (list.length >= CODE_SLIDERS) return (+v).toFixed(4); // (a ninth one stays the number it is)
      const n = +v, wide = Math.max(Math.abs(n) * 2, 1);
      i = list.push({ name, v: n, min: lo !== undefined ? Math.min(+lo, +hi) : n < 0 ? -wide : 0, max: lo !== undefined ? Math.max(+lo, +hi) : wide }) - 1;
    }
    return of ? of(`${letter}${i + 1}`, i) : all;
  });
  return { list, text };
}
// The parameters of one such node on top of those of its type: its sliders, with the names and numbers of its code.
export function codeParams(node, base, letter = 'k') {
  const { list } = codeSliders(node?.params?.code ?? base?.code?.v ?? ''), out = {};
  list.forEach((s, i) => { out[`${letter}${i + 1}`] = { late: true, label: s.name, v: s.v, min: Math.min(s.min, s.v), max: Math.max(s.max, s.v), help: `"${s.name}" of your code: {${s.name} ${s.v}} there says where it starts` }; });
  return out;
}
