// bbops live — a text with holes in it: "{name}", "{price:0.00}", "{left:mm:ss}", "{state:home | smoke}".
//
// What stands before the colon says what goes there, what stands behind it how it is written:
//
//   {v:1}  {v:0.0}     one digit behind the point        {v:000}   at least three before it: 007
//   {v:mm:ss}          seconds as a time; also HH:mm, HH:mm:ss, m:ss, ss.0. The first unit takes all that is left
//   {v:home | smoke}   the number picks a word: 0 is the first, and a number past the last one gives the last
//   {v=nobody}         what stands there as long as there is nothing; before a colon: {v=0:0.0}
//
// Plain code, without a page. Used by design.js (what a Text says) and advice.js (what it asks for).

export const SAYS = ['a', 'b', 'c', 'd']; // the inputs of a Text that take a number
const HOLE = /\{([^{}:=|]+)(?:=([^{}:]*))?(?::([^{}]+))?\}/g;
const TIME = /^(HH?|mm?|ss?)(?::(mm?|ss?))?(?::(ss?))?(\.0+)?$/;
const IN = { H: 3600, m: 60, s: 1 };

const fixed = (v, n) => { const s = v.toFixed(n); return +s === 0 ? s.replace('-', '') : s; }; // (never -0)
// A number as "how" says, or null when "how" is not understood. digits: without it.
export function written(v, how, digits = 0) {
  if (how === undefined) return fixed(v, digits);
  const h = how.trim();
  if (h.includes('|')) { const words = h.split('|').map((w) => w.trim()); return words[Math.min(words.length - 1, Math.max(0, Math.round(v)))] ?? ''; }
  if (/^\d$/.test(h) && h !== '0') return fixed(v, +h);
  if (/^0+(\.0*)?$/.test(h)) {
    const [whole, part = ''] = h.split('.'), s = fixed(Math.abs(v), part.length), need = whole.length + (part.length ? part.length + 1 : 0);
    return (v < 0 && +s !== 0 ? '-' : '') + s.padStart(need, '0');
  }
  const t = TIME.exec(h);
  if (!t) return null;
  const units = [t[1], t[2], t[3]].filter(Boolean), kinds = units.map((u) => u[0]);
  if (kinds.some((k, i) => i && IN[k] * 60 !== IN[kinds[i - 1]]) || t[4] && kinds[kinds.length - 1] !== 's') return null;
  const part = t[4] ? t[4].length - 1 : 0, fine = 10 ** part, least = IN[kinds[kinds.length - 1]];
  // Cut off, not rounded, as a clock does (the sums of a computer are a hair off: 59.9999999 is 60).
  let left = Math.floor(Math.abs(v) / least * fine + 1e-6) / fine * least;
  const out = units.map((u, i) => {
    const k = IN[u[0]], n = u[0] === 's' && part ? Math.floor(left * fine + 1e-6) / fine : Math.floor(left / k + 1e-9);
    left -= n * k;
    const s = u[0] === 's' && part ? n.toFixed(part) : String(n);
    return s.padStart(u.length + (u[0] === 's' && part ? part + 1 : 0), '0');
  });
  return (v < 0 && /[1-9]/.test(out.join('')) ? '-' : '') + out.join(':');
}

// The names a text asks for.
export const holesOf = (text) => [...new Set([...String(text ?? '').matchAll(HOLE)].map((m) => m[1].trim()))];

// q: what is known, by name. In a row of a Table (q.digits: its columns) {label} is the first column of words, {value}
// the first of numbers, {row} which row it is and {share} its part of the whole in %. What nobody knows stays as it stands
// (keep), or goes when q comes from points without names.
export function fillIn(text, q) {
  const cols = q.digits || [], first = (kind) => cols.find((c) => c.kind === kind);
  return String(text).replace(HOLE, (all, name, other, how) => {
    const n = name.trim(), own = q.wired && n in q.wired, col = own ? null : cols.find((c) => c.name === n) || (n === 'label' ? first('text') : n === 'value' ? first('number') : null);
    const v = own ? q.wired[n] : col ? q[col.name] : n === 'row' && q.row !== undefined ? q.row + 1 : n === 'share' && q.row !== undefined ? (q.share ?? 0) * 100 : q[n] ?? q.word?.(n);
    if (v === undefined || v === null || v === '' && other !== undefined) return other !== undefined ? other : col || q.names || q.keep ? all : '';
    const number = typeof v === 'number' ? v : how !== undefined && String(v).trim() !== '' && Number.isFinite(+v) ? +v : null;
    return number === null ? String(v) : written(number, how, col?.digits ?? 0) ?? all;
  });
}
