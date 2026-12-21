// bbops live — the random numbers of the kernels (pcg and rnd in dialect.js), in plain code.
// Three whole numbers give a number from 0 to 1, always the same one.

const pcg = (v) => {
  const s = (Math.imul(v, 747796405) + 2891336453) >>> 0, w = Math.imul((s >>> ((s >>> 28) + 4)) ^ s, 277803737) >>> 0;
  return ((w >>> 22) ^ w) >>> 0;
};
export const rnd = (a, b, c) => (pcg(a ^ pcg(b ^ pcg(c))) >>> 8) / 16777216;
