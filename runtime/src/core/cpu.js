// bbops live — kernels on the processor, from the same WGSL (a proof, step C of plan/nodes-against-code-26-dec-2026.md).
//
// Nothing loads this by default: tools/cpuproof.mjs does, to see whether the kernels of a block of points can run on
// the CPU from the very text the GPU gets, and give the same numbers to the bit.
//
// toJS(wgsl, entries) reads the WGSL of a kernel (the shared library and the kernel, with its parameters already
// resolved to P[...], as dialect.js hands them to a backend) and writes JavaScript for the functions the entries reach.
// Every f32 sum is rounded to f32 (Math.fround: a sum of two f32 in a double, rounded once, is the f32 sum to the bit),
// u32 and i32 wrap as on the card. sin, cos and exp are worked out here from + - * only, so they repeat on every engine
// (and so are not the ones of a video card, which differ from card to card). A vector in a local variable becomes one
// JS variable per part; a vector in a struct, a parameter or a result is an array of its parts; a struct is an object.
// What it does not know (matrices, arrays other than P, pointers) it refuses with the name of the function.
//
// cpuWorld(prog) runs the cells passes of a program that write rows of points, as a backend's frame() does: the same
// list of passes, the same parameters, twin grids that swap, "keep" and "flips". Other passes (pictures) are left out.

// ------------------------------------------------------------------ reading WGSL
const TOKEN = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(0[xX][0-9a-fA-F]+[iu]?|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?[fhiu]?)|([A-Za-z_]\w*)|(->|<<=|>>=|<=|>=|==|!=|&&|\|\||<<|>>|\+\+|--|[-+*/%&|^]=|[-+*/%&|^!~<>=?:;,.(){}\[\]@])/y;
function lex(src) {
  const out = []; TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex, m = TOKEN.exec(src);
    if (!m) throw new Error(`cpu: cannot read "${src.slice(at, at + 20)}"`);
    if (m[1]) out.push({ k: 'num', v: m[1] }); else if (m[2]) out.push({ k: 'id', v: m[2] }); else if (m[3]) out.push({ k: 'op', v: m[3] });
  }
  out.push({ k: 'end', v: '' });
  return out;
}

function parse(src) {
  const t = lex(src); let i = 0;
  const peek = (o = 0) => t[i + o], is = (v, o = 0) => t[i + o].v === v && t[i + o].k !== 'num';
  const eat = (v) => { if (!is(v)) throw new Error(`cpu: "${v}" expected, not "${t[i].v}" (${t.slice(Math.max(0, i - 8), i + 4).map((x) => x.v).join(' ')})`); return t[i++]; };
  const name = () => { if (t[i].k !== 'id') throw new Error(`cpu: a name expected, not "${t[i].v}"`); return t[i++].v; };
  // a type: f32, vec3f, vec3<f32>, array<vec4f, 64>, a struct name
  const type = () => {
    const n = name();
    if (is('<')) { eat('<'); const args = []; while (!is('>')) { args.push(is('>') ? null : t[i].k === 'num' ? t[i++].v : type()); if (is(',')) eat(','); } eat('>'); return { n, args }; }
    return { n };
  };
  const items = [];
  while (peek().k !== 'end') {
    if (is('@')) { eat('@'); name(); if (is('(')) { let d = 0; do { if (is('(')) d++; if (is(')')) d--; i++; } while (d > 0); } continue; }
    if (is('struct')) {
      eat('struct'); const nm = name(), fields = []; eat('{');
      while (!is('}')) { if (is('@')) { eat('@'); name(); if (is('(')) { eat('('); while (!is(')')) i++; eat(')'); } } const f = name(); eat(':'); fields.push([f, type()]); if (is(',')) eat(','); }
      eat('}'); if (is(';')) eat(';'); items.push({ kind: 'struct', name: nm, fields }); continue;
    }
    if (is('const') || is('var') || is('override')) {
      const k = t[i++].v; if (is('<')) { eat('<'); while (!is('>')) i++; eat('>'); }
      const nm = name(); let ty = null, init = null; if (is(':')) { eat(':'); ty = type(); } if (is('=')) { eat('='); const s = i; while (!is(';')) i++; init = t.slice(s, i); } eat(';');
      items.push({ kind: k, name: nm, type: ty, init }); continue;
    }
    if (is('fn')) {
      eat('fn'); const nm = name(), params = []; eat('(');
      while (!is(')')) { if (is('@')) { eat('@'); name(); if (is('(')) { eat('('); while (!is(')')) i++; eat(')'); } } const p = name(); eat(':'); params.push([p, type()]); if (is(',')) eat(','); }
      eat(')'); let ret = null; if (is('->')) { eat('->'); if (is('@')) { eat('@'); name(); if (is('(')) { eat('('); while (!is(')')) i++; eat(')'); } } ret = type(); }
      const s = i; let d = 0; do { if (is('{')) d++; if (is('}')) d--; i++; } while (d > 0);
      items.push({ kind: 'fn', name: nm, params, ret, body: t.slice(s, i) }); continue;
    }
    if (is(';')) { i++; continue; }
    throw new Error(`cpu: cannot read "${peek().v}" at the top`);
  }
  return items;
}

// Statements and expressions of a function body (tokens), as a tree.
function body(tokens) {
  const t = [...tokens, { k: 'end', v: '' }]; let i = 0;
  const is = (v, o = 0) => t[i + o].v === v && t[i + o].k !== 'num';
  const eat = (v) => { if (!is(v)) throw new Error(`cpu: "${v}" expected, not "${t[i].v}" (${t.slice(Math.max(0, i - 8), i + 4).map((x) => x.v).join(' ')})`); return t[i++]; };
  const type = () => {
    const n = t[i++].v;
    if (is('<')) { eat('<'); const args = []; while (!is('>')) { args.push(t[i].k === 'num' ? t[i++].v : type()); if (is(',')) eat(','); } eat('>'); return { n, args }; }
    return { n };
  };
  const BIN = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
  const expr = (lv = 0) => {
    if (lv === BIN.length) return unary();
    let a = expr(lv + 1);
    while (t[i].k === 'op' && BIN[lv].includes(t[i].v)) { const op = t[i++].v; a = { e: 'bin', op, a, b: expr(lv + 1) }; }
    return a;
  };
  const unary = () => {
    if (is('-') || is('!') || is('~')) { const op = t[i++].v; return { e: 'un', op, a: unary() }; }
    if (is('&') || is('*')) throw new Error('cpu: pointers are not known here');
    return post(prim());
  };
  const prim = () => {
    const x = t[i];
    if (x.k === 'num') { i++; return { e: 'num', v: x.v }; }
    if (is('(')) { eat('('); const a = expr(); eat(')'); return a; }
    if (x.k === 'id') {
      if (x.v === 'true' || x.v === 'false') { i++; return { e: 'bool', v: x.v === 'true' }; }
      // a call or a constructor: name(...), vec3<f32>(...), array<f32, 4>(...)
      let ty = null;
      if (is('<', 1) && /^(vec[234]|array|mat\d(x\d)?)$/.test(x.v)) ty = type(); else i++;
      if (is('(')) { eat('('); const args = []; while (!is(')')) { args.push(expr()); if (is(',')) eat(','); } eat(')'); return { e: 'call', f: ty ? ty : { n: x.v }, args }; }
      if (ty) throw new Error('cpu: a type where a value was expected');
      return { e: 'id', v: x.v };
    }
    throw new Error(`cpu: a value expected, not "${x.v}"`);
  };
  const post = (a) => {
    for (;;) {
      if (is('.')) { eat('.'); a = { e: 'mem', a, f: t[i++].v }; continue; }
      if (is('[')) { eat('['); const k = expr(); eat(']'); a = { e: 'idx', a, k }; continue; }
      return a;
    }
  };
  const simple = () => { // a statement without its ";": a declaration, an assignment, k++, a call
    if (is('let') || is('var') || is('const')) {
      const k = t[i++].v, n = t[i++].v; let ty = null, init = null;
      if (is(':')) { eat(':'); ty = type(); } if (is('=')) { eat('='); init = expr(); }
      return { s: 'decl', k, n, ty, init };
    }
    if (is('_') && is('=', 1)) { i += 2; return { s: 'expr', a: expr() }; }
    const a = expr();
    if (is('++') || is('--')) { const op = t[i++].v; return { s: 'set', to: a, op: op === '++' ? '+' : '-', v: { e: 'num', v: '1' } }; }
    if (t[i].k === 'op' && /^([-+*/%&|^]|<<|>>)?=$/.test(t[i].v)) { const op = t[i++].v.slice(0, -1); return { s: 'set', to: a, op, v: expr() }; }
    return { s: 'expr', a };
  };
  const stmt = () => {
    if (is('{')) return block();
    if (is('if')) {
      eat('if'); const c = expr(), then = block(); let other = null;
      if (is('else')) { eat('else'); other = is('if') ? { s: 'block', list: [stmt()] } : block(); }
      return { s: 'if', c, then, other };
    }
    if (is('for')) {
      eat('for'); eat('('); const init = is(';') ? null : simple(); eat(';'); const c = is(';') ? null : expr(); eat(';'); const step = is(')') ? null : simple(); eat(')');
      return { s: 'for', init, c, step, b: block() };
    }
    if (is('while')) { eat('while'); const c = expr(); return { s: 'for', init: null, c, step: null, b: block() }; }
    if (is('loop')) { eat('loop'); return { s: 'for', init: null, c: null, step: null, b: block() }; }
    if (is('return')) { eat('return'); const a = is(';') ? null : expr(); eat(';'); return { s: 'return', a }; }
    if (is('break')) { eat('break'); if (is('if')) throw new Error('cpu: "break if" is not known here'); eat(';'); return { s: 'break' }; }
    if (is('continue')) { eat('continue'); eat(';'); return { s: 'continue' }; }
    if (is('switch') || is('discard')) throw new Error(`cpu: "${t[i].v}" is not known here`);
    if (is(';')) { eat(';'); return { s: 'block', list: [] }; }
    const s = simple(); eat(';'); return s;
  };
  const block = () => { eat('{'); const list = []; while (!is('}')) list.push(stmt()); eat('}'); return { s: 'block', list }; };
  return block();
}

// ------------------------------------------------------------------ types
// A type: { s: 'f32' | 'i32' | 'u32' | 'bool' | 'af' | 'ai', n } (n parts: 1 a scalar, 2 to 4 a vector) or { st: name }.
const SCALAR = { f32: 'f32', i32: 'i32', u32: 'u32', bool: 'bool', f16: 'f32' };
const SUFFIX = { f: 'f32', i: 'i32', u: 'u32', h: 'f32' };
function typeOf(ty, structs) {
  if (!ty) return null;
  if (SCALAR[ty.n]) return { s: SCALAR[ty.n], n: 1 };
  let m = /^vec([234])([fiuh])?$/.exec(ty.n);
  if (m) return { s: m[2] ? SUFFIX[m[2]] : SCALAR[ty.args[0].n], n: +m[1] };
  if (structs.has(ty.n)) return { st: ty.n };
  if (ty.n === 'array') return { arr: typeOf(ty.args[0], structs), len: +ty.args[1] };
  throw new Error(`cpu: the type ${ty.n} is not known here`);
}
const same = (a, b) => a.st ? a.st === b.st : a.s === b.s && a.n === b.n;
const concrete = (s) => (s === 'af' ? 'f32' : s === 'ai' ? 'i32' : s);
// the type two parts of a sum share: an abstract number takes the type of the other
const joined = (a, b) => (a === b ? a : a === 'ai' ? (b === 'af' ? 'af' : b) : b === 'ai' ? (a === 'af' ? 'af' : a) : a === 'af' ? b : b === 'af' ? a : a);

// ------------------------------------------------------------------ writing JS
const SW = { x: 0, y: 1, z: 2, w: 3, r: 0, g: 1, b: 2, a: 3 };
const ROUND = { f32: (c) => `F(${c})`, af: (c) => c, i32: (c) => `((${c}) | 0)`, u32: (c) => `((${c}) >>> 0)`, ai: (c) => c };
const plain = (c) => /^[\w.$]+$/.test(c) || /^-?[\d.]+(e[-+]?\d+)?$/.test(c) || /^\w+\[\d+\]$/.test(c) || /^[\w.]+\[\d+\]$/.test(c);
const numLit = (x) => { if (Object.is(x, -0)) return '-0'; const s = String(x); return x < 0 ? `(${s})` : s; };

export function toJS(src, entries) {
  const items = parse(src), structs = new Map(), fns = new Map(), consts = new Map(), privates = new Map();
  for (const it of items) {
    if (it.kind === 'struct') structs.set(it.name, it);
    else if (it.kind === 'fn') fns.set(it.name, it);
    else if (it.kind === 'const') consts.set(it.name, it);
    else if (it.kind === 'var') privates.set(it.name, it);
  }
  for (const s of structs.values()) s.types = s.fields.map(([f, ty]) => [f, typeOf(ty, structs)]);
  const want = [...entries], done = new Set(), out = [];
  const need = (n) => { if (fns.has(n) && !done.has(n) && !want.includes(n)) want.push(n); };
  // the functions a backend adds (the rows of the grids), given to the JS from outside: name -> type of what it gives
  const outside = new Map();
  for (const n of entries) need(n);
  const ret = (f) => (f.ret ? typeOf(f.ret, structs) : null);
  for (const [n, f] of fns) f.t = ret(f);
  let tmpN = 0;

  // a copy of a struct (structs are values in WGSL; here they are objects)
  const copyOf = (st, c) => `cp_${st}(${c})`;
  const usedCopies = new Set();

  function fnJS(f) {
    const scope = [new Map()]; // name -> { t, js, parts } : parts for a vector held in locals
    const find = (n) => { for (let k = scope.length - 1; k >= 0; k--) if (scope[k].has(n)) return scope[k].get(n); return null; };
    let pre = []; // statements that come before the one being written (values that are worked out once)
    const tmp = (c) => { const n = `t${tmpN++}`; pre.push(`const ${n} = ${c};`); return n; };
    const keep = (c) => (plain(c) ? c : tmp(c));
    const lit = (v) => {
      const m = /^(.*?)([fhiu])?$/.exec(v), digits = m[1], suf = m[2];
      if (/^0[xX]/.test(digits)) { const x = parseInt(digits, 16); return { t: { s: suf === 'u' ? 'u32' : suf === 'i' ? 'i32' : 'ai', n: 1 }, p: [String(x >>> 0)] }; }
      const isF = suf === 'f' || suf === 'h' || /[.eE]/.test(digits);
      if (isF) { const x = +digits; return { t: { s: suf ? 'f32' : 'af', n: 1 }, p: [suf ? numLit(Math.fround(x)) : numLit(x)] }; }
      const x = +digits; return { t: { s: suf === 'u' ? 'u32' : suf === 'i' ? 'i32' : 'ai', n: 1 }, p: [String(x)] };
    };
    // a value as the type to: abstract numbers become concrete, a scalar becomes a vector of n parts
    const as = (v, s, n = v.t.n) => {
      if (v.t.st) return v;
      let p = v.p;
      if (v.t.s !== s) p = p.map((c) => conv(c, v.t.s, s));
      if (n > 1 && p.length === 1) { const c = keep(p[0]); p = Array(n).fill(c); }
      return { t: { s, n }, p };
    };
    const conv = (c, from, to) => {
      if (from === to) return c;
      if (to === 'af' || to === 'ai') return c;
      if (to === 'f32') return from === 'af' ? numLitOrF(c) : from === 'bool' ? `(${c} ? 1 : 0)` : `F(${c})`;
      if (to === 'bool') return `(${c} !== 0)`;
      if (to === 'i32') return from === 'u32' ? `((${c}) | 0)` : from === 'bool' ? `(${c} ? 1 : 0)` : from === 'ai' ? c : `toI(${c})`;
      if (to === 'u32') return from === 'i32' || from === 'ai' ? `((${c}) >>> 0)` : from === 'bool' ? `(${c} ? 1 : 0)` : `toU(${c})`;
      throw new Error(`cpu: ${from} to ${to}`);
    };
    const numLitOrF = (c) => (/^\(?-?[\d.]+(e[-+]?\d+)?\)?$/.test(c) ? numLit(Math.fround(+c.replace(/[()]/g, ''))) : `F(${c})`);
    const vec = (t, p) => ({ t, p });
    const mat = (v) => (v.t.st ? v.c : v.t.n === 1 ? v.p[0] : `[${v.p.join(', ')}]`); // a value as one JS expression
    const parts = (c, t) => { if (t.st) return { t, c }; if (t.n === 1) return { t, p: [c] }; const k = keep(c); return { t, p: Array.from({ length: t.n }, (_, j) => `${k}[${j}]`) }; };

    function binary(op, a, b) {
      if (op === '&&' || op === '||') {
        const saved = pre; pre = []; const B = ex(b); const inner = pre; pre = saved;
        const bc = inner.length ? `(() => { ${inner.join(' ')} return ${B.p[0]}; })()` : B.p[0];
        return vec({ s: 'bool', n: 1 }, [`(${a.p[0]} ${op} ${bc})`]);
      }
      const n = Math.max(a.t.n, b.t.n);
      if (['<<', '>>'].includes(op)) { const s = concrete(a.t.s), A = as(a, s, n), Bv = as(b, 'u32', n); return vec({ s, n }, A.p.map((x, j) => (op === '<<' ? ROUND[s](`${x} << (${Bv.p[j]} & 31)`) : s === 'u32' ? `(${x} >>> (${Bv.p[j]} & 31))` : `(${x} >> (${Bv.p[j]} & 31))`))); }
      const s = joined(a.t.s, b.t.s), A = as(a, s, n), Bv = as(b, s, n);
      if (['==', '!=', '<', '>', '<=', '>='].includes(op)) { const o = op === '==' ? '===' : op === '!=' ? '!==' : op; return vec({ s: 'bool', n }, A.p.map((x, j) => `(${x} ${o} ${Bv.p[j]})`)); }
      if (s === 'bool') return vec({ s, n }, A.p.map((x, j) => `(${x} ${op === '&' ? '&&' : op === '|' ? '||' : '!=='} ${Bv.p[j]})`));
      const one = (x, y) => {
        if (s === 'af' || s === 'ai') return s === 'ai' && op === '/' ? `Math.trunc(${x} / ${y})` : `(${x} ${op} ${y})`;
        if (s === 'f32') return op === '%' ? `fmod(${x}, ${y})` : `F(${x} ${op} ${y})`;
        if (op === '*') return ROUND[s](`Math.imul(${x}, ${y})`);
        if (op === '/') return s === 'u32' ? `udiv(${x}, ${y})` : `idiv(${x}, ${y})`;
        if (op === '%') return s === 'u32' ? `umod(${x}, ${y})` : `imod(${x}, ${y})`;
        return ROUND[s](`${x} ${op} ${y}`);
      };
      return vec({ s, n }, A.p.map((x, j) => one(x, Bv.p[j])));
    }

    function call(f, args) {
      const n = f.n;
      // constructors: vec3f(...), f32(...), Struct(...)
      let m = /^vec([234])([fiuh])?$/.exec(n);
      if (m || SCALAR[n]) {
        const size = m ? +m[1] : 1, s = m ? (m[2] ? SUFFIX[m[2]] : f.args ? SCALAR[f.args[0].n] : null) : SCALAR[n];
        const vals = args.map(ex);
        if (!vals.length) return vec({ s, n: size }, Array(size).fill(s === 'bool' ? 'false' : '0'));
        const kind = s || concrete(vals.reduce((x, v) => joined(x, v.t.s), vals[0].t.s));
        if (vals.length === 1 && vals[0].t.n === 1 && size > 1) return as(vals[0], kind, size);
        const p = vals.flatMap((v) => v.p.map((c) => conv(c, v.t.s, kind)));
        if (p.length !== size) throw new Error(`cpu: ${n} with ${p.length} parts`);
        return vec({ s: kind, n: size }, p);
      }
      if (structs.has(n)) {
        const st = structs.get(n), vals = args.map(ex);
        const fields = st.types.map(([fn, ft], j) => `${fn}: ${mat(ft.st ? vals[j] : as(vals[j], ft.s, ft.n))}`);
        return { t: { st: n }, c: `{ ${fields.join(', ')} }` };
      }
      if (fns.has(n)) {
        need(n); const g = fns.get(n);
        const vals = args.map((a, j) => { const pt = typeOf(g.params[j][1], structs), v = ex(a); return pt.st ? v.c : mat(as(v, pt.s, pt.n)); });
        if (!g.t) { pre.push(`f_${n}(${vals.join(', ')});`); return null; }
        return parts(`f_${n}(${vals.join(', ')})`, g.t);
      }
      if (outside.has(n)) { const vals = args.map((a) => mat(as(ex(a), 'i32'))); return parts(`${n}(${vals.join(', ')})`, outside.get(n)); }
      return builtin(n, args.map(ex));
    }

    // the functions of WGSL, part by part
    function builtin(n, v) {
      const fl = (x, k = Math.max(...v.map((y) => y.t.n))) => as(x, concrete(x.t.s) === 'f32' || x.t.s === 'af' ? 'f32' : concrete(x.t.s), k);
      const each = (f, kind = null) => { const k = Math.max(...v.map((y) => y.t.n)), s = kind || concrete(v.reduce((x, y) => joined(x, y.t.s), v[0].t.s)), w = v.map((x) => as(x, s, k)); return vec({ s, n: k }, Array.from({ length: k }, (_, j) => f(...w.map((x) => x.p[j]), s))); };
      const F1 = { floor: 'Math.floor', ceil: 'Math.ceil', trunc: 'Math.trunc' };
      switch (n) {
        case 'floor': case 'ceil': case 'trunc': return each((x) => `${F1[n]}(${x})`, 'f32');
        case 'round': return each((x) => `rint(${x})`, 'f32');
        case 'fract': return each((x) => { const k = keep(x); return `F(${k} - Math.floor(${k}))`; }, 'f32');
        case 'abs': return each((x, s) => (s === 'f32' ? `Math.abs(${x})` : s === 'i32' ? `(Math.abs(${x}) | 0)` : x));
        case 'sign': return each((x) => `Math.sign(${x})`, 'f32');
        case 'sqrt': return each((x) => `F(Math.sqrt(${x}))`, 'f32');
        case 'inverseSqrt': return each((x) => `F(1 / Math.sqrt(${x}))`, 'f32');
        case 'sin': return each((x) => `fsin(${x})`, 'f32');
        case 'cos': return each((x) => `fcos(${x})`, 'f32');
        case 'exp': return each((x) => `fexp(${x})`, 'f32');
        case 'exp2': return each((x) => `fexp2(${x})`, 'f32');
        case 'tan': case 'asin': case 'acos': case 'atan': case 'log': case 'log2': case 'sinh': case 'cosh': case 'tanh': return each((x) => `F(Math.${n}(${x}))`, 'f32'); // (the engine's: not the same everywhere)
        case 'atan2': case 'pow': return each((y, x) => `F(Math.${n}(${y}, ${x}))`, 'f32');
        case 'radians': return each((x) => `F(${x} * ${numLit(Math.fround(Math.PI / 180))})`, 'f32');
        case 'degrees': return each((x) => `F(${x} * ${numLit(Math.fround(180 / Math.PI))})`, 'f32');
        case 'min': return each((a, b) => `Math.min(${a}, ${b})`);
        case 'max': return each((a, b) => `Math.max(${a}, ${b})`);
        case 'clamp': return each((x, lo, hi) => `Math.min(Math.max(${x}, ${lo}), ${hi})`);
        case 'step': return each((e, x) => `(${x} >= ${e} ? 1 : 0)`, 'f32');
        case 'mix': { const k = Math.max(...v.map((y) => y.t.n)), [a, b, t] = v.map((x) => as(x, 'f32', k)); return vec({ s: 'f32', n: k }, a.p.map((x, j) => { const tt = keep(t.p[j]); return `F(F(${x} * F(1 - ${tt})) + F(${b.p[j]} * ${tt}))`; })); }
        case 'smoothstep': return each((lo, hi, x) => { const l = keep(lo); return `smooth(${l}, ${hi}, ${x})`; }, 'f32');
        case 'select': { const c = v[2], k = Math.max(v[0].t.n, v[1].t.n), s = concrete(joined(v[0].t.s, v[1].t.s)), a = as(v[0], s, k), b = as(v[1], s, k); return vec({ s, n: k }, a.p.map((x, j) => `(${c.t.n > 1 ? c.p[j] : c.p[0]} ? ${b.p[j]} : ${x})`)); }
        case 'dot': { const a = fl(v[0]), b = fl(v[1]); let s = `F(${a.p[0]} * ${b.p[0]})`; for (let j = 1; j < a.p.length; j++) s = `F(${s} + F(${a.p[j]} * ${b.p[j]}))`; return vec({ s: 'f32', n: 1 }, [s]); }
        case 'length': { const a = fl(v[0]); if (a.p.length === 1) return vec({ s: 'f32', n: 1 }, [`Math.abs(${a.p[0]})`]); return builtin('sqrt', [builtin('dot', [a, a])]); }
        case 'distance': return builtin('length', [binary('-', v[0], v[1])]);
        case 'normalize': { const a = fl(v[0]), l = keep(builtin('length', [a]).p[0]); return vec({ s: 'f32', n: a.p.length }, a.p.map((x) => `F(${x} / ${l})`)); }
        case 'cross': { const a = fl(v[0], 3), b = fl(v[1], 3), [x, y, z] = a.p.map(keep), [p, q, r] = b.p.map(keep); return vec({ s: 'f32', n: 3 }, [`F(F(${y} * ${r}) - F(${z} * ${q}))`, `F(F(${z} * ${p}) - F(${x} * ${r}))`, `F(F(${x} * ${q}) - F(${y} * ${p}))`]); }
        case 'any': return vec({ s: 'bool', n: 1 }, [`(${v[0].p.join(' || ')})`]);
        case 'all': return vec({ s: 'bool', n: 1 }, [`(${v[0].p.join(' && ')})`]);
        case 'bitcast': throw new Error('cpu: bitcast is not known here');
        default: throw new Error(`cpu: the function ${n} is not known here`);
      }
    }

    // a value of the tree, as { t, p } (parts) or { t: { st }, c } (a struct)
    function ex(a) {
      switch (a.e) {
        case 'num': return lit(a.v);
        case 'bool': return vec({ s: 'bool', n: 1 }, [String(a.v)]);
        case 'id': {
          const l = find(a.v);
          if (l) return l.t.st ? { t: l.t, c: l.js } : vec(l.t, l.parts);
          if (privates.has(a.v)) { const ty = typeOf(privates.get(a.v).type, structs); return ty.st ? { t: ty, c: `g.${a.v}` } : vec(ty, ty.n === 1 ? [`g.${a.v}`] : Array.from({ length: ty.n }, (_, j) => `g.${a.v}[${j}]`)); }
          if (consts.has(a.v)) { const c = consts.get(a.v), ty = typeOf(c.type, structs); const v = ex(body([...c.init.slice(0), { k: 'op', v: ';' }].length ? [{ k: 'op', v: '{' }, { k: 'id', v: 'return' }, ...c.init, { k: 'op', v: ';' }, { k: 'op', v: '}' }] : []).list[0].a); return ty ? as(v, ty.s, ty.n) : v; }
          if (a.v === 'P') return { t: { arr: true }, c: 'P' };
          throw new Error(`cpu: ${a.v} is not known here`);
        }
        case 'un': {
          const v = ex(a.a);
          if (a.op === '!') return vec(v.t, v.p.map((x) => `!${x}`));
          if (a.op === '~') return vec(v.t, v.p.map((x) => ROUND[concrete(v.t.s)](`~${x}`)));
          return vec(v.t, v.p.map((x) => (v.t.s === 'f32' || v.t.s === 'af' ? (/^\(?-?[\d.]/.test(x) ? numLit(-(+x.replace(/[()]/g, ''))) : `(-${x})`) : ROUND[v.t.s](`-${x}`))));
        }
        case 'bin': return binary(a.op, ex(a.a), a.op === '&&' || a.op === '||' ? a.b : ex(a.b)); // (the right side of && and || is worked out only when it counts)
        case 'call': { const v = call(a.f, a.args); if (!v) throw new Error('cpu: a function without a result in a sum'); return v; }
        case 'mem': {
          const v = ex(a.a);
          if (v.t.st) { const st = structs.get(v.t.st), ft = st.types.find(([fn]) => fn === a.f)?.[1]; if (!ft) throw new Error(`cpu: ${v.t.st} has no ${a.f}`); return ft.st ? { t: ft, c: `${v.c}.${a.f}` } : vec(ft, ft.n === 1 ? [`${v.c}.${a.f}`] : Array.from({ length: ft.n }, (_, j) => `${v.c}.${a.f}[${j}]`)); }
          if (!/^[xyzwrgba]{1,4}$/.test(a.f)) throw new Error(`cpu: .${a.f}`);
          return vec({ s: v.t.s, n: a.f.length }, [...a.f].map((ch) => v.p[SW[ch]]));
        }
        case 'idx': {
          const base = ex(a.a), k = as(ex(a.k), 'i32');
          if (base.t.arr && base.c === 'P') { const at = /^\d+$/.test(k.p[0]) ? null : keep(k.p[0]); return vec({ s: 'f32', n: 4 }, [0, 1, 2, 3].map((j) => (at ? `P[${at} * 4 + ${j}]` : `P[${+k.p[0] * 4 + j}]`))); }
          if (base.t.n > 1) { if (/^\d+$/.test(k.p[0])) return vec({ s: base.t.s, n: 1 }, [base.p[+k.p[0]]]); const at = keep(k.p[0]); return vec({ s: base.t.s, n: 1 }, [`[${base.p.join(', ')}][${at}]`]); }
          throw new Error('cpu: an array other than P is not known here');
        }
      }
      throw new Error(`cpu: ${a.e}`);
    }

    // a place that is written: a local (its parts), a part of a struct, a private
    function setTo(to, op, v) {
      const cur = op ? binary(op, ex(to), v) : v;
      if (to.e === 'id' || (to.e === 'mem' && /^[xyzwrgba]$/.test(to.f) && (to.a.e === 'id'))) {
        const n = to.e === 'id' ? to.v : to.a.v, l = find(n);
        if (l && !l.t.st) {
          if (!l.mutable) throw new Error(`cpu: ${n} is a let`);
          if (to.e === 'id') { const w = as(cur, l.t.s, l.t.n); if (l.t.n === 1) return [`${l.parts[0]} = ${w.p[0]};`]; const tm = w.p.map((c) => keep(c)); return l.parts.map((p, j) => `${p} = ${tm[j]};`); }
          const w = as(cur, l.t.s, 1); return [`${l.parts[SW[to.f]]} = ${w.p[0]};`];
        }
      }
      // a struct (all of it, or a field of it), or a private
      const place = (x) => {
        if (x.e === 'id') { const l = find(x.v); if (l) { if (!l.mutable) throw new Error(`cpu: ${x.v} is a let`); return { t: l.t, c: l.js }; } if (privates.has(x.v)) return { t: typeOf(privates.get(x.v).type, structs), c: `g.${x.v}` }; throw new Error(`cpu: ${x.v} is not known here`); }
        if (x.e === 'mem') { const b = place(x.a); if (b.t.st) { const ft = structs.get(b.t.st).types.find(([fn]) => fn === x.f)[1]; return { t: ft, c: `${b.c}.${x.f}` }; } return { t: { s: b.t.s, n: 1 }, c: `${b.c}[${SW[x.f]}]` }; }
        throw new Error('cpu: this is not a place to write to');
      };
      const p = place(to);
      if (p.t.st) { usedCopies.add(p.t.st); return [`${p.c} = ${lvalue(to.e === 'id' ? to : null) ? '' : ''}${fresh(cur)};`]; }
      return [`${p.c} = ${mat(as(cur, p.t.s, p.t.n))};`];
    }
    const lvalue = () => false;
    // a struct value that may be held by another name: a copy, so writing to one does not change the other
    const fresh = (v) => (/^[\w.$]+$/.test(v.c) ? (usedCopies.add(v.t.st), copyOf(v.t.st, v.c)) : v.c);

    const declare = (n, t, mutable) => {
      if (t.st) { const js = `s_${n}_${tmpN++}`; scope[scope.length - 1].set(n, { t, js, mutable }); return js; }
      const base = `v_${n}_${tmpN++}`, parts = t.n === 1 ? [base] : Array.from({ length: t.n }, (_, j) => `${base}_${j}`);
      scope[scope.length - 1].set(n, { t, parts, mutable });
      return parts;
    };

    function st(s, lines, ind) {
      const put = (x) => lines.push(ind + x);
      const flush = () => { for (const x of pre) put(x); pre = []; };
      switch (s.s) {
        case 'block': { put('{'); scope.push(new Map()); for (const x of s.list) st(x, lines, ind + '  '); scope.pop(); put('}'); return; }
        case 'decl': {
          let v = s.init ? ex(s.init) : null, t = s.ty ? typeOf(s.ty, structs) : null;
          if (!t) { if (!v) throw new Error(`cpu: ${s.n} without a type`); t = v.t.st ? v.t : { s: concrete(v.t.s), n: v.t.n }; }
          if (t.st) { const c = v ? fresh(v) : `zero_${t.st}()`; if (!v) usedCopies.add(t.st); flush(); const js = declare(s.n, t, s.k === 'var'); put(`let ${js} = ${c};`); return; }
          const w = v ? as(v, t.s, t.n) : { p: Array(t.n).fill(t.s === 'bool' ? 'false' : '0') };
          const vals = w.p.map((c) => c); flush();
          const parts = declare(s.n, t, s.k === 'var');
          put(`let ${parts.map((p, j) => `${p} = ${vals[j]}`).join(', ')};`);
          return;
        }
        case 'set': { const out = setTo(s.to, s.op, ex(s.v)); flush(); out.forEach(put); return; }
        case 'expr': { if (s.a.e !== 'call') throw new Error('cpu: a sum on its own'); const v = call(s.a.f, s.a.args); if (v) { if (v.c) pre.push(`${v.c};`); } flush(); return; }
        case 'if': { const c = ex(s.c); flush(); put(`if (${c.p[0]})`); st(s.then, lines, ind); if (s.other) { put('else'); st(s.other, lines, ind); } return; }
        case 'for': {
          put('{'); scope.push(new Map());
          if (s.init) st(s.init, lines, ind + '  ');
          let step = [];
          if (s.step) { const was = pre; pre = []; const o = s.step.s === 'set' ? setTo(s.step.to, s.step.op, ex(s.step.v)) : null; if (pre.length || !o) throw new Error('cpu: a step of a loop that is not simple'); pre = was; step = o; }
          put(`  for (;; ${step.map((x) => x.replace(/;$/, '')).join(', ')}) {`);
          if (s.c) { const c = ex(s.c); for (const x of pre) put('    ' + x); pre = []; put(`    if (!(${c.p[0]})) break;`); }
          st(s.b, lines, ind + '    ');
          put('  }'); scope.pop(); put('}');
          return;
        }
        case 'return': {
          if (!s.a) { put('return;'); return; }
          const v = ex(s.a), rt = f.t;
          const c = rt.st ? (/^[\w.$]+$/.test(v.c) && !locals(s.a) ? (usedCopies.add(rt.st), copyOf(rt.st, v.c)) : v.c) : mat(as(v, rt.s, rt.n));
          flush(); put(`return ${c};`); return;
        }
        case 'break': put('break;'); return;
        case 'continue': put('continue;'); return;
      }
      throw new Error(`cpu: ${s.s}`);
    }
    // is a struct that is given back a variable of this function itself (then it needs no copy)?
    const locals = (a) => a.e === 'id' && !!find(a.v) && !paramsOf.has(a.v);
    const paramsOf = new Set(f.params.map(([n]) => n));

    const head = [], lines = [];
    const args = f.params.map(([n, ty], j) => {
      const t = typeOf(ty, structs);
      if (t.st) { scope[0].set(n, { t, js: `a${j}`, mutable: false }); return `a${j}`; }
      if (t.n === 1) { scope[0].set(n, { t, parts: [`a${j}`], mutable: false }); return `a${j}`; }
      const parts = Array.from({ length: t.n }, (_, k) => `a${j}_${k}`); head.push(`  const [${parts.join(', ')}] = a${j};`);
      scope[0].set(n, { t, parts, mutable: false }); return `a${j}`;
    });
    const b = body(f.body);
    for (const x of b.list) st(x, lines, '  ');
    return `function f_${f.name}(${args.join(', ')}) {\n${head.join('\n')}${head.length ? '\n' : ''}${lines.join('\n')}\n}`;
  }

  return {
    outside, // name -> type, of functions the caller gives (the rows of the grids): fill before write()
    write() {
      while (want.length) {
        const n = want.shift(); if (done.has(n)) continue; done.add(n);
        try { out.push(fnJS(fns.get(n))); } catch (e) { if (process.env.CPUDEBUG) console.error(e.stack); throw new Error(`${e.message} (in fn ${n})`); }
      }
      const copies = [], made = new Set(), copy = (stn) => {
        if (made.has(stn)) return; made.add(stn);
        const s = structs.get(stn);
        copies.push(`function cp_${stn}(x) { return { ${s.types.map(([fn, t]) => `${fn}: ${t.st ? `cp_${t.st}(x.${fn})` : t.n > 1 ? `x.${fn}.slice()` : `x.${fn}`}`).join(', ')} }; }`);
        copies.push(`function zero_${stn}() { return { ${s.types.map(([fn, t]) => `${fn}: ${t.st ? `zero_${t.st}()` : t.n > 1 ? `[${Array(t.n).fill(t.s === 'bool' ? 'false' : '0').join(', ')}]` : t.s === 'bool' ? 'false' : '0'}`).join(', ')} }; }`);
        for (const [, t] of s.types) if (t.st) copy(t.st);
      };
      for (const stn of usedCopies) copy(stn);
      const g = [...privates].map(([n, p]) => { const t = typeOf(p.type, structs); return `${n}: ${t.n > 1 ? `[${Array(t.n).fill(0).join(', ')}]` : '0'}`; });
      return { code: [...copies, ...out].join('\n'), privates: `{ ${g.join(', ')} }`, functions: [...done] };
    },
  };
}

// ------------------------------------------------------------------ the numbers it needs
// sin, cos and exp from + - * only, in f32, the same on every engine: a whole number of quarter turns (or of ln 2) off,
// then a short polynomial.
const F = Math.fround;
const PIO2_HI = F(1.5703125), PIO2_LO = F(4.837512969970703e-4), PIO2_LO2 = F(7.549789948768648e-8), TWO_OVER_PI = F(0.6366197723675814);
const S3 = F(-1 / 6), S5 = F(1 / 120), S7 = F(-1 / 5040), C2 = F(-0.5), C4 = F(1 / 24), C6 = F(-1 / 720), C8 = F(1 / 40320);
function quarter(x) { // x = k * pi / 2 + r, with r within a quarter turn
  const k = Math.round(F(x * TWO_OVER_PI));
  const r = F(F(F(x - F(k * PIO2_HI)) - F(k * PIO2_LO)) - F(k * PIO2_LO2));
  return [((k % 4) + 4) % 4, r];
}
const sinp = (r) => { const r2 = F(r * r); return F(r + F(F(r * r2) * F(S3 + F(r2 * F(S5 + F(r2 * S7)))))); };
const cosp = (r) => { const r2 = F(r * r); return F(1 + F(r2 * F(C2 + F(r2 * F(C4 + F(r2 * F(C6 + F(r2 * C8)))))))); };
export function fsin(x) { if (!Number.isFinite(x)) return NaN; const [q, r] = quarter(x); return q === 0 ? sinp(r) : q === 1 ? cosp(r) : q === 2 ? -sinp(r) : -cosp(r); }
export function fcos(x) { if (!Number.isFinite(x)) return NaN; const [q, r] = quarter(x); return q === 0 ? cosp(r) : q === 1 ? -sinp(r) : q === 2 ? -cosp(r) : sinp(r); }
const LN2_HI = F(0.693145751953125), LN2_LO = F(1.428606765330187e-6), LOG2E = F(1.4426950408889634);
const E = [1, 1, 1 / 2, 1 / 6, 1 / 24, 1 / 120, 1 / 720].map(F);
export function fexp(x) {
  if (x !== x) return NaN; if (x > 88.8) return Infinity; if (x < -103.9) return 0;
  const k = Math.round(F(x * LOG2E)), r = F(F(x - F(k * LN2_HI)) - F(k * LN2_LO));
  let p = E[6]; for (let j = 5; j >= 0; j--) p = F(F(p * r) + E[j]);
  return F(p * 2 ** k);
}
export const fexp2 = (x) => fexp(F(x * F(Math.LN2)));
const HELP = {
  F,
  toI: (x) => (x !== x ? 0 : x >= 2147483647 ? 2147483647 : x <= -2147483648 ? -2147483648 : Math.trunc(x) | 0),
  toU: (x) => (x !== x || x <= 0 ? 0 : x >= 4294967295 ? 4294967295 : Math.trunc(x) >>> 0),
  udiv: (a, b) => (b === 0 ? a : Math.floor(a / b) >>> 0), idiv: (a, b) => (b === 0 ? a : Math.trunc(a / b) | 0),
  umod: (a, b) => (b === 0 ? 0 : a % b), imod: (a, b) => (b === 0 ? 0 : (a % b) | 0),
  fmod: (a, b) => F(a - F(b * Math.trunc(F(a / b)))),
  rint: (x) => { const r = Math.round(x); return Math.abs(x % 1) === 0.5 && r % 2 ? r - 1 : r; },
  smooth: (lo, hi, x) => { const t = Math.min(Math.max(F(F(x - lo) / F(hi - lo)), 0), 1); return F(F(t * t) * F(3 - F(2 * t))); },
  fsin, fcos, fexp, fexp2,
};

// ------------------------------------------------------------------ a backend of cells passes on the processor
// prog: what dialect.compile gave a backend. which(name, pass): whether this pass runs here (by default: a cells pass
// that writes rows of points). Grids are Float32Arrays of w * h * 4, a twin grid has two.
// Besides cells passes it runs a splat without a pool (free) that keeps the nearest point of a cell (blend 'nearest'):
// the neighbour grid of Point Relax and Link Focus. Its square is given as its four corners, every cell whose middle is
// in it gets the point when it is nearer than what the cell has (the depth in steps of 2^-24, as a 24-bit depth buffer).
// lenient: a pass that does not translate is said in failed, not thrown.
const DEPTH = 2 ** 24 - 1;
export function cpuWorld(prog, which = (n, p) => p.kind === 'cells' && prog.grids[p.to]?.points, { lenient = false } = {}) {
  const grids = {}, kernels = {}, failed = {}, ms = {};
  for (const [n, g] of Object.entries(prog.grids)) {
    if (!g.size) continue;
    const [w, h] = g.size, make = () => { const d = new Float32Array(w * h * 4); if (g.init && g.prec !== 'f16') for (let i = 0; i < w * h; i++) d.set(g.init, i * 4); return d; };
    grids[n] = { w, h, tex: g.twin ? [make(), make()] : [make()], cur: 0, make };
  }
  for (const [name, p] of Object.entries(prog.passes)) {
    if (!which(name, p)) continue;
    const splat = p.kind === 'splat';
    try {
      if (splat && !(p.free && p.blend === 'nearest' && !p.z && !p.more && !p.cols)) throw new Error(`cpu: a splat of blend ${p.blend}${p.free ? '' : ' with a pool'} is not done here`);
      if (!grids[p.to]) throw new Error(`cpu: ${p.to} has the size of the page`);
      if (p.reads.some((r) => !grids[r])) throw new Error('cpu: it reads a grid of the size of the page');
      const t = toJS((p.also || []).map((_, k) => `var<private> more${k + 1}: vec4f;\n`).join('') + prog.common + p.code, splat ? [p.fn, p.frag] : [p.fn]); // (the outputs a backend declares)
      for (const r of p.reads) t.outside.set(`${r}Raw`, { s: 'f32', n: 4 });
      const w = t.write(), outs = (p.also || []).map((_, k) => `more${k + 1}`);
      const src = `"use strict";\nconst { ${Object.keys(HELP).join(', ')} } = H;\nconst g = ${w.privates};\n${p.reads.map((r, k) => `const ${r}Raw = R[${k}];`).join('\n')}\n${w.code}\n` +
        (splat ? `return { vert: f_${p.fn}, frag: f_${p.frag} };` : `return (c, out) => { const v = f_${p.fn}(c); out[0] = v; ${outs.map((o, k) => `out[${k + 1}] = g.${o};`).join(' ')} };`);
      // the rows of a grid as a backend reads them: a point that came out as something else is held at 1e30 (webgpu.js)
      const readers = p.reads.map((r) => { const G = grids[r], pts = prog.grids[r].points; return (c) => { const x = c[0], y = c[1]; if (x < 0 || y < 0 || x >= G.w || y >= G.h) return [0, 0, 0, 0]; const d = G.read, o = (y * G.w + x) * 4; return pts ? [Math.min(d[o], 1e30), Math.min(d[o + 1], 1e30), Math.min(d[o + 2], 1e30), Math.min(d[o + 3], 1e30)] : [d[o], d[o + 1], d[o + 2], d[o + 3]]; }; });
      let fn;
      try { fn = new Function('H', 'R', 'P', src); } catch (e) { throw new Error(`cpu: the JS of ${name} does not read: ${e.message}`); }
      kernels[name] = { p, src, readers, fn };
    } catch (e) { if (!lenient) throw e; failed[name] = e.message; }
  }
  const cells = (k, U) => {
    const p = k.p, to = grids[p.to], all = [p.to, ...(p.also || [])].map((g) => grids[g]);
    const kernel = k.fn(HELP, k.readers, U), out = [];
    // a twin that this pass reads is written into its other half
    const dst = all.map((G, j) => G.tex[G.tex.length > 1 && p.reads.includes([p.to, ...(p.also || [])][j]) ? 1 - G.cur : G.cur]);
    for (let y = 0; y < to.h; y++) for (let x = 0; x < to.w; x++) {
      kernel([x, y], out);
      const o = (y * to.w + x) * 4;
      for (let j = 0; j < dst.length; j++) { const v = out[j], d = dst[j]; d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; d[o + 3] = v[3]; }
    }
    if (!p.keep) for (const g of [p.to, ...(p.also || [])]) { const G = grids[g]; if (G.tex.length > 1 && p.reads.includes(g)) G.cur = 1 - G.cur; }
    for (const g of p.flips || []) if (grids[g]?.tex.length > 1) grids[g].cur = 1 - grids[g].cur;
  };
  const splats = (k, U, count) => {
    const p = k.p, G = grids[p.to], d = G.tex[G.cur], { vert, frag } = k.fn(HELP, k.readers, U);
    d.fill(0);
    const depth = new Float64Array(G.w * G.h).fill(DEPTH);
    for (let i = 0; i < count; i++) {
      const a = vert(i >>> 0, [-1, -1]), b = vert(i >>> 0, [1, 1]);
      if (!(a.pos[2] >= 0.5) || !(b.pos[2] >= 0.5)) continue;
      const z = Math.round(Math.min(Math.max(a.pos[3], 0), 1) * DEPTH);
      const x0 = a.pos[0] * G.w, x1 = b.pos[0] * G.w, y0 = a.pos[1] * G.h, y1 = b.pos[1] * G.h;
      const lx = Math.min(x0, x1), hx = Math.max(x0, x1), ly = Math.min(y0, y1), hy = Math.max(y0, y1);
      for (let y = Math.max(0, Math.ceil(ly - 0.5)); y < G.h && y + 0.5 < hy; y++) for (let x = Math.max(0, Math.ceil(lx - 0.5)); x < G.w && x + 0.5 < hx; x++) {
        const c = y * G.w + x; if (!(z < depth[c])) continue;
        const uv = [F(-1 + (2 * (x + 0.5 - x0)) / (x1 - x0)), F(-1 + (2 * (y + 0.5 - y0)) / (y1 - y0))], o = frag(uv, a.col, a.fw);
        if (o[3] < 0) continue;
        depth[c] = z; d[c * 4] = o[0]; d[c * 4 + 1] = o[1]; d[c * 4 + 2] = o[2]; d[c * 4 + 3] = o[3];
      }
    }
  };
  const run = (name, U, it) => {
    const k = kernels[name];
    for (const r of k.p.reads) grids[r].read = grids[r].tex[grids[r].cur];
    if (k.p.kind === 'splat') splats(k, U, Math.max(0, Math.round(it.count || 0))); else cells(k, U);
  };
  return {
    grids, kernels, failed, ms,
    // One frame of a backend: f = { params, run } as index.js gives it. Says which passes ran here.
    frame(f) {
      const ran = [];
      for (const it of f.run) {
        if (it.clear) { const G = grids[it.clear]; if (G) G.tex = G.tex.map(() => G.make()); continue; }
        if (!kernels[it.pass]) continue;
        const t = performance.now();
        for (let k = 0; k < (it.repeat || 1); k++) run(it.pass, f.params[it.slot || 0], it);
        ms[it.pass] = (ms[it.pass] || 0) + performance.now() - t;
        ran.push(it.pass);
      }
      return ran;
    },
    // What a grid holds now, as a backend's readGrid gives it.
    read: (name) => grids[name].tex[grids[name].cur],
    // A grid that no pass here writes (what the page or the GPU gave it): its numbers from outside.
    load(name, data) { const G = grids[name]; if (G) for (const x of G.tex) x.set(data.subarray(0, x.length)); },
  };
}
