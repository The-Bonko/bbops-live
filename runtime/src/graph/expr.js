// The small expression language of the Math node and of a Drive ("expression"): the inputs a to d,
// t (the seconds of the clock), aspect (width over height of the canvas), pi and tau, numbers, + - * / %, brackets and the functions below. It turns
// the text into the one piece of kernel text that both backends build (WGSL; the WebGL2 kernel is
// made from that same text), and says in plain words what is wrong when it
// cannot. Everything is a vec4f: a Value and a field combine the same way.
//
// It gives the same thing a second time as plain code (run), for Curves and for the wave the studio draws.

import { rnd } from '../core/random.js';

// How many numbers a function takes, its kernel text (x: the texts of those numbers) and the same in plain code.
// Where the two backends may differ (a negative root, a whole half) the text leaves no choice.
const call = (name) => (...x) => `${name}(${x.join(', ')})`;
const ease = (x) => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };
const at = (i, s) => rnd((i + 1000000) >>> 0, Math.floor(Math.max(s, 0) + 0.5), 11);
const FUNCS = {
  min: { n: 2, code: call('min'), run: Math.min },
  max: { n: 2, code: call('max'), run: Math.max },
  abs: { n: 1, code: call('abs'), run: Math.abs },
  sin: { n: 1, code: call('sin'), run: Math.sin },
  cos: { n: 1, code: call('cos'), run: Math.cos },
  floor: { n: 1, code: call('floor'), run: Math.floor },
  ceil: { n: 1, code: call('ceil'), run: Math.ceil },
  round: { n: 1, code: (x) => `floor(${x} + vec4f(0.5))`, run: (x) => Math.floor(x + 0.5) },
  fract: { n: 1, code: call('fract'), run: (x) => x - Math.floor(x) },
  sign: { n: 1, code: call('sign'), run: Math.sign },
  sqrt: { n: 1, code: (x) => `sqrt(max(${x}, vec4f(0.0)))`, run: (x) => Math.sqrt(Math.max(x, 0)) },
  // exp(-k * x) is the decay of a spring or a glow; log its opposite. (Asked for by an agent in round 5.)
  exp: { n: 1, code: (x) => `exp(min(${x}, vec4f(80.0)))`, run: (x) => Math.exp(Math.min(x, 80)) },
  log: { n: 1, code: (x) => `log(max(${x}, vec4f(0.000001)))`, run: (x) => Math.log(Math.max(x, 0.000001)) },
  tan: { n: 1, code: call('tan'), run: Math.tan },
  atan: { n: 2, code: (y, x) => `atan2(${y}, ${x})`, run: (y, x) => Math.atan2(y, x) },
  pow: { n: 2, code: (x, y) => `pow(max(${x}, vec4f(0.000001)), ${y})`, run: (x, y) => Math.max(x, 0.000001) ** y },
  step: { n: 2, code: call('step'), run: (edge, x) => (x < edge ? 0 : 1) },
  clamp: { n: 3, code: (x, lo, hi) => `min(max(${x}, ${lo}), ${hi})`, run: (x, lo, hi) => Math.min(Math.max(x, lo), hi) },
  mix: { n: 3, code: call('mix'), run: (a, b, k) => a + (b - a) * k },
  mod: { n: 2, lib: true, code: call('exprMod'), run: (x, y) => { const q = Math.abs(y) < 0.0001 ? 0.0001 : y; return x - q * Math.floor(x / q); } },
  smoothstep: { n: 3, lib: true, code: call('exprSmooth'), run: (lo, hi, x) => ease((x - lo) / Math.max(hi - lo, 0.0001)) },
  // A new random number at every whole number, and the same eased in between: from 0 to 1. The second number is a seed.
  random: { n: 1, seed: true, lib: true, code: call('exprRandom'), run: (x, s = 0) => at(Math.floor(x + 0.0001), s) },
  noise: { n: 1, seed: true, lib: true, code: call('exprNoise'), run: (x, s = 0) => { const i = Math.floor(x), a = at(i, s); return a + (at(i + 1, s) - a) * ease(x - i); } },
};
const WORDS = { aspect: { code: 'vec4f(U.grid.x / max(U.grid.y, 1.0))', run: (env) => env.aspect ?? 1 }, t: { code: 'vec4f(U.time)', run: (env) => env.t }, time: { code: 'vec4f(U.time)', run: (env) => env.t }, pi: { code: 'vec4f(3.1415927)', run: () => Math.PI }, tau: { code: 'vec4f(6.2831853)', run: () => Math.PI * 2 } };
export const EXPR_INPUTS = ['a', 'b', 'c', 'd'];
export const EXPR_HELP = `t (seconds), aspect (the width of the canvas over its height), pi, tau, numbers, + - * / %, brackets, and ${Object.keys(FUNCS).join(', ')}`;

// { code, uses: [input names], clock: does it use t, lib: does it need the kernel functions of "expr",
//   run({ t, a, b, c, d }) -> number }, or throws an Error whose message says what is wrong.
export function parseExpression(text) {
  const src = String(text ?? '');
  if (!src.trim()) throw new Error('type an expression, for example a + b * c');
  if (src.length > 300) throw new Error('the expression is too long');
  const tokens = [];
  for (let i = 0; i < src.length;) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    let m;
    if ((m = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i)))) { tokens.push({ t: 'num', v: m[1], at: i }); i += m[1].length; continue; }
    if ((m = /^[A-Za-z_]\w*/.exec(src.slice(i)))) { tokens.push({ t: 'name', v: m[0].toLowerCase(), at: i }); i += m[0].length; continue; }
    if ('+-*/%(),'.includes(ch)) { tokens.push({ t: ch, at: i }); i++; continue; }
    throw new Error(`"${ch}" is not allowed (use a b c d, ${EXPR_HELP})`);
  }
  const uses = new Set();
  let clock = false, lib = false;
  let n = 0;
  const peek = () => tokens[n], take = () => tokens[n++];
  const where = (tok) => (tok ? `at "${src.slice(tok.at, tok.at + 6).trim()}"` : 'at the end');
  const want = (t) => { const k = take(); if (!k || k.t !== t) throw new Error(`expected "${t}" ${where(k)}`); };
  // Every part is { code, run }.
  const num = (s) => { const v = +s, x = String(v); return { code: `vec4f(${/[.e]/.test(x) ? x : x + '.0'})`, run: () => v }; };
  const add = (l, r) => ({ code: `(${l.code} + ${r.code})`, run: (e) => l.run(e) + r.run(e) });
  const less = (l, r) => ({ code: `(${l.code} - ${r.code})`, run: (e) => l.run(e) - r.run(e) });
  const times = (l, r) => ({ code: `(${l.code} * ${r.code})`, run: (e) => l.run(e) * r.run(e) });
  const over = (l, r) => ({ code: `(${l.code} / max(${r.code}, vec4f(0.0001)))`, run: (e) => l.run(e) / Math.max(r.run(e), 0.0001) }); // as the divide of Math
  const apply = (f, args) => { lib ||= !!f.lib; const full = f.seed && args.length === 1 ? [...args, num('0')] : args; return { code: f.code(...full.map((x) => x.code)), run: (e) => f.run(...full.map((x) => x.run(e))) }; };
  function sum() {
    let l = product();
    while (peek() && (peek().t === '+' || peek().t === '-')) l = take().t === '+' ? add(l, product()) : less(l, product());
    return l;
  }
  function product() {
    let l = unary();
    while (peek() && '*/%'.includes(peek().t)) {
      const op = take().t, r = unary();
      l = op === '*' ? times(l, r) : op === '/' ? over(l, r) : apply(FUNCS.mod, [l, r]);
    }
    return l;
  }
  function unary() { if (peek()?.t === '-') { take(); const x = unary(); return { code: `(-${x.code})`, run: (e) => -x.run(e) }; } return atom(); }
  function atom() {
    const k = take();
    if (!k) throw new Error('the expression ends too early');
    if (k.t === 'num') return num(k.v);
    if (k.t === '(') { const e = sum(); want(')'); return e; }
    if (k.t === 'name') {
      if (peek()?.t === '(') {
        const f = Object.hasOwn(FUNCS, k.v) && FUNCS[k.v];
        if (!f) throw new Error(`"${k.v}" is not a function (there are ${Object.keys(FUNCS).join(', ')})`);
        take();
        const args = [sum()];
        while (peek()?.t === ',') { take(); args.push(sum()); }
        want(')');
        if (args.length !== f.n && !(f.seed && args.length === 2)) throw new Error(`${k.v} takes ${f.n} number${f.n > 1 ? 's' : ''}${f.seed ? ' (and a seed)' : ''}, not ${args.length}`);
        return apply(f, args);
      }
      if (Object.hasOwn(WORDS, k.v)) { clock ||= k.v[0] === 't' && k.v !== 'tau'; return WORDS[k.v]; }
      if (Object.hasOwn(FUNCS, k.v)) throw new Error(`"${k.v}" needs brackets: ${k.v}(…)`);
      if (!EXPR_INPUTS.includes(k.v)) throw new Error(`"${k.v}" is not known (t is the time in seconds; the inputs are a, b, c and d)`);
      uses.add(k.v);
      const name = k.v;
      return { code: name, run: (e) => e[name] };
    }
    throw new Error(`unexpected "${k.t}" ${where(k)}`);
  }
  const { code, run } = sum();
  if (n < tokens.length) throw new Error(`unexpected "${tokens[n].t === 'num' || tokens[n].t === 'name' ? tokens[n].v : tokens[n].t}" ${where(tokens[n])}`);
  return { code, uses: [...uses], clock, lib, run };
}
// What is wrong with the expression of a Drive: it has no inputs. Empty when it is good.
export function driveProblem(text) {
  try { const { uses } = parseExpression(text); return uses.length ? `"${uses[0]}" is an input of a Math node; here there is only t, the time in seconds` : ''; } catch (e) { return e.message; }
}
// Does this Math move by itself?
const clocks = new Map();
export function onClock(text) {
  if (!clocks.has(text)) { if (clocks.size > 500) clocks.clear(); let on = false; try { on = parseExpression(text).clock; } catch { /* it says so when it is built */ } clocks.set(text, on); }
  return clocks.get(text);
}
