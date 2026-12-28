// bbops live — code as an agent writes it, made into the dialect of the kernels (core/dialect.js).
//
// A kernel is written once in WGSL and turned into GLSL for WebGL2, which works because kernels keep to a small dialect:
// every let and var has a type, every float has a point. Agents (and people) write `let r = 2 * radius;` and
// `if (x > 0) {`, which WGSL itself mostly takes and GLSL does not. plainCode() fills that in, so ordinary code runs on
// both backends:
//
//   - a let, var or const without a type gets the type of what it is given (`let r = 2 * radius;` -> `let r: f32 = …`);
//     a number without a point there is a float (shader code is floats), but the counter of a for loop is an i32
//   - a whole number where a float meets it (`x * 2`, `sin(2)`, `vec3f(1, 0, 0)`, `let a: f32 = 1;`, an argument of a
//     function that takes a float) gets its point; one in an index, with an i32 or u32, or in a bit operation stays
//   - vec3<f32> is vec3f, a name that WGSL or GLSL keeps for itself (out, input, filter, mod …) is renamed
//   - a name that is nowhere (a slip: "radus") is said with its line, before any browser sees the code
//
// Code that keeps to the dialect already comes out the same to the letter: only what is missing is added. What it does
// not understand it leaves as it is (the video card says the rest). It knows the names of the code around it from
// `around`: kernel text (the lines a node writes before the code, the shared library), read for its let, var, fn and struct.

import { RESERVED } from './reserved.js';
import { COMMON } from '../core/dialect.js';

// ------------------------------------------------------------------ reading
const LEX = /(\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(0[xX][0-9a-fA-F]+[iu]?|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?[fhiu]?)|([A-Za-z_]\w*)|(->|<<=|>>=|<=|>=|==|!=|&&|\|\||<<|>>|\+\+|--|[-+*/%&|^]=|[-+*/%&|^!~<>=?:;,.(){}\[\]@])|(.)/gy;
export function lex(src) {
  const out = []; let space = ''; LEX.lastIndex = 0; let line = 1;
  for (let m; LEX.lastIndex < src.length && (m = LEX.exec(src));) {
    if (m[1] !== undefined) { space += m[1]; line += (m[1].match(/\n/g) || []).length; continue; }
    const v = m[2] ?? m[3] ?? m[4] ?? m[5];
    out.push({ k: m[2] !== undefined ? 'num' : m[3] !== undefined ? 'id' : 'op', v, space, line });
    space = ''; line += 0;
  }
  out.push({ k: 'end', v: '', space, line });
  return out;
}
export const join = (t) => t.map((x) => x.space + x.v).join('');

// ------------------------------------------------------------------ types
const VEC = /^vec([234])([fiuh]?)$/;
const norm = (t) => {
  if (!t) return '?';
  const m = /^vec([234])<\s*(f32|i32|u32|bool)\s*>$/.exec(t); if (m) return m[2] === 'bool' ? `vec${m[1]}b` : `vec${m[1]}${m[2][0]}`;
  const v = VEC.exec(t); if (v) return `vec${v[1]}${v[2] || 'f'}`;
  if (/^mat([234])x([234])(<f32>)?f?$/.test(t)) return t.replace(/<f32>$/, '').replace(/([234])$/, '$1') + (t.endsWith('f') ? '' : 'f');
  return t;
};
const isFloat = (t) => t === 'f32' || t === 'AF' || /^vec[234]f$/.test(t) || /^mat/.test(t);
const isInt = (t) => t === 'i32' || t === 'u32' || /^vec[234][iu]$/.test(t);
const width = (t) => { const m = /^vec([234])/.exec(t); return m ? +m[1] : 1; };
const scalarOf = (t) => (/^vec[234]f$/.test(t) ? 'f32' : /^vec[234]i$/.test(t) ? 'i32' : /^vec[234]u$/.test(t) ? 'u32' : /^vec[234]b$/.test(t) ? 'bool' : t);
const vecOf = (s, n) => (n === 1 ? s : `vec${n}${s === 'f32' ? 'f' : s === 'i32' ? 'i' : s === 'u32' ? 'u' : 'b'}`);

// The functions of WGSL: what they give back. same: the type of their arguments (unified); f32: a float.
const SAME = 'sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh exp exp2 log log2 sqrt inverseSqrt abs floor ceil round fract sign trunc saturate normalize radians degrees fwidth dpdx dpdy dpdxFine dpdyFine pow min max clamp mix smoothstep step atan2 fma reflect faceForward refract ldexp quantizeToF16'.split(' ');
const FLOATY = new Set('sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh exp exp2 log log2 sqrt inverseSqrt floor ceil round fract trunc saturate normalize radians degrees fwidth dpdx dpdy pow mix smoothstep step atan2 fma reflect faceForward refract length distance dot cross determinant'.split(' '));
const WIDEN = new Set(['min', 'max', 'clamp', 'step', 'smoothstep', 'mix']);
const TO_F32 = new Set('length distance dot determinant'.split(' '));
const BUILTIN = new Set([...SAME, ...TO_F32, 'cross', 'select', 'all', 'any', 'arrayLength', 'bitcast', 'countOneBits', 'countLeadingZeros', 'countTrailingZeros', 'reverseBits', 'extractBits', 'insertBits', 'firstLeadingBit', 'firstTrailingBit',
  'pack4x8unorm', 'unpack4x8unorm', 'pack2x16float', 'unpack2x16float', 'transpose', 'modf', 'frexp', 'textureSample', 'textureSampleLevel', 'textureLoad', 'textureDimensions', 'workgroupBarrier', 'storageBarrier']);
const TYPES = new Set(['f32', 'i32', 'u32', 'bool', 'f16', 'vec2f', 'vec3f', 'vec4f', 'vec2i', 'vec3i', 'vec4i', 'vec2u', 'vec3u', 'vec4u', 'vec2', 'vec3', 'vec4', 'mat2x2f', 'mat3x3f', 'mat4x4f', 'mat2x2', 'mat3x3', 'mat4x4', 'array', 'ptr', 'atomic']);
const KEYWORDS = new Set(['let', 'var', 'const', 'fn', 'return', 'if', 'else', 'for', 'while', 'loop', 'break', 'continue', 'discard', 'switch', 'case', 'default', 'true', 'false', 'struct', 'continuing']);

// What kernel text declares: { names: name -> type, fns: name -> { params, ret }, structs: name -> { field: type } }.
export function declared(text) {
  const names = new Map(), fns = new Map(), structs = new Map();
  const src = String(text || '').replace(/\/\/[^\n]*/g, '');
  for (const m of src.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g)) structs.set(m[1], Object.fromEntries(m[2].split(/[,;]/).map((f) => /^\s*(\w+)\s*:\s*([\w<>]+)/.exec(f)).filter(Boolean).map((x) => [x[1], norm(x[2])])));
  for (const m of src.matchAll(/\bfn\s+(\w+)\s*\(([^)]*)\)\s*(?:->\s*([\w<>]+))?/g)) {
    const params = m[2].split(',').map((p) => /^\s*(\w+)\s*:\s*([\w<>]+)/.exec(p)).filter(Boolean);
    fns.set(m[1], { params: params.map((p) => norm(p[2])), ret: norm(m[3] || 'void') });
    for (const p of params) if (!names.has(p[1])) names.set(p[1], norm(p[2]));
  }
  for (const m of src.matchAll(/\b(?:let|var(?:<\w+>)?|const)\s+(\w+)\s*:\s*([\w<>]+)/g)) names.set(m[1], norm(m[2]));
  return { names, fns, structs };
}

// ------------------------------------------------------------------ the pass
// code: the code of a node. around: kernel text whose names the code may use. given: more names with their types (the
// sliders a node puts in, as name -> type). Gives { text, wrong: [{ line, message }], renamed }.
// The type of U.<name>: what it reads of the uniforms (dialect.js), a number of a node else.
const uniformType = (f) => { const at = COMMON[f]; if (!at) return 'f32'; const m = /\.([xyzw]+)\)?$/.exec(at); return m ? (m[1].length === 1 ? 'f32' : `vec${m[1].length}f`) : 'vec4f'; };
export function plainCode(code, { around = '', given = {} } = {}) {
  const t = lex(String(code ?? '')), env = declared(around), wrong = [];
  const scopes = [new Map(Object.entries(given))], fnsHere = new Map(env.fns), renamed = {};
  const lookup = (n) => { for (let s = scopes.length - 1; s >= 0; s--) if (scopes[s].has(n)) return scopes[s].get(n); return env.names.get(n); };
  // Functions of the code itself: known before they are used.
  for (let i = 0; i < t.length; i++) if (t[i].v === 'fn' && t[i + 1]?.k === 'id') {
    const name = t[i + 1].v, params = []; let j = i + 3;
    while (j < t.length && t[j].v !== ')') { if (t[j].k === 'id' && t[j + 1]?.v === ':') { params.push(norm(typeAt(j + 2)[0])); } j++; }
    const ret = t[j + 1]?.v === '->' ? norm(typeAt(j + 2)[0]) : 'void';
    fnsHere.set(name, { params, ret, own: true });
  }
  // Names the code gives that WGSL or GLSL keeps for itself: renamed everywhere in the code (not after a ".").
  for (let i = 0; i < t.length; i++) {
    if (!/^(let|var|const|fn)$/.test(t[i].v) || t[i + 1]?.k !== 'id') continue;
    const n = t[i + 1].v; if (RESERVED.has(n) && !KEYWORDS.has(n)) renamed[n] = n + '_';
  }
  for (let i = 0; i < t.length; i++) if (t[i].k === 'id' && renamed[t[i].v] && t[i - 1]?.v !== '.') t[i].v = renamed[t[i].v];
  for (const [a, b] of Object.entries(renamed)) if (fnsHere.has(a)) { fnsHere.set(b, fnsHere.get(a)); fnsHere.delete(a); }

  // A type written at i: [text, next index]. vec3<f32> becomes vec3f.
  function typeAt(i) {
    if (t[i]?.k !== 'id') return ['?', i];
    if (t[i + 1]?.v === '<') {
      let j = i + 2, depth = 1; while (j < t.length && depth) { if (t[j].v === '<') depth++; else if (t[j].v === '>') depth--; else if (t[j].v === '>>') depth -= 2; j++; }
      const whole = t.slice(i, j).map((x) => x.v).join('');
      const n = norm(whole);
      if (n !== whole && /^vec[234][fiub]$/.test(n)) { t[i].v = n; for (let k = i + 1; k < j; k++) { t[k].v = ''; t[k].space = ''; } }
      return [n, j];
    }
    return [norm(t[i].v), i + 1];
  }

  // ---------------------------------------------------------------- expressions
  // Each gives { type, lits }: lits are the whole-number literals an abstract int is made of (to give a point to when
  // a float meets it).
  let i = 0;
  const peek = () => t[i], is = (v) => t[i].v === v && t[i].k !== 'num';
  const floatLits = (e, to = 'f32') => { if (e.type === 'AI' && isFloat(to)) { for (const k of e.lits) if (!/[.eE]/.test(t[k].v) && !/[iu]$/.test(t[k].v)) t[k].v += '.0'; e.type = scalarOf(to) === 'f32' ? 'f32' : e.type; } return e; };
  const intLits = (e, to) => { if (e.type === 'AI' && (to === 'u32' || /^vec[234]u$/.test(to))) { /* (an abstract int meets a u32: WGSL makes it one; GLSL wants the u) */ for (const k of e.lits) if (/^\d+$/.test(t[k].v)) t[k].v += 'u'; e.type = 'u32'; } return e; };
  const unify = (a, b) => {
    if (a.type === 'AI' && b.type !== 'AI') { if (isFloat(b.type)) floatLits(a, scalarOf(b.type)); else if (b.type !== '?') intLits(a, scalarOf(b.type)); }
    if (b.type === 'AI' && a.type !== 'AI') { if (isFloat(a.type)) floatLits(b, scalarOf(a.type)); else if (a.type !== '?') intLits(b, scalarOf(a.type)); }
    if (a.type === '?' || b.type === '?') return '?';
    if (a.type === 'AI' && b.type === 'AI') return 'AI';
    if (/^mat/.test(a.type) && /^vec/.test(b.type)) return b.type;
    if (/^vec/.test(a.type) && /^mat/.test(b.type)) return a.type;
    return width(a.type) >= width(b.type) ? (a.type === 'AF' ? 'f32' : a.type) : b.type;
  };
  const BIN = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
  function expr(level = 0) {
    if (level === BIN.length) return unary();
    let a = expr(level + 1);
    while (BIN[level].includes(peek().v) && peek().k === 'op') {
      const op = t[i++].v, b = expr(level + 1);
      if (level <= 1) a = { type: 'bool', lits: [] };
      else if (level <= 4 || level === 7) a = { type: a.type === 'AI' && b.type === 'AI' ? 'AI' : (a.type !== 'AI' ? a.type : b.type), lits: [...a.lits, ...b.lits] }; // (bits: ints as they are)
      else if (level <= 6) { unify(a, b); a = { type: 'bool', lits: [] }; }
      else { const ty = unify(a, b); a = { type: ty, lits: ty === 'AI' ? [...a.lits, ...b.lits] : [] }; void op; }
    }
    return a;
  }
  function unary() {
    if (['-', '!', '~', '&', '*'].includes(peek().v) && peek().k === 'op') { const op = t[i++].v, e = unary(); return op === '!' ? { type: 'bool', lits: [] } : e; }
    return postfix(primary());
  }
  function args() {
    const list = []; if (!is('(')) return list; i++;
    while (!is(')') && peek().k !== 'end') { const from = i, e = expr(); list.push(Object.assign(e, { from, to: i })); if (is(',')) i++; else break; }
    if (is(')')) i++;
    return list;
  }
  function call(name, list) {
    if (/^(vec[234][fiuh]?|vec[234]<\w+>|f32|i32|u32|bool|mat[234]x[234]f?)$/.test(name)) {
      const ty = norm(name === 'vec2' || name === 'vec3' || name === 'vec4' ? (list.some((a) => isFloat(a.type)) || list.every((a) => a.type === 'AI') ? name + 'f' : name + (scalarOf(list.find((a) => a.type !== 'AI')?.type || 'f32')[0])) : name);
      if (isFloat(ty)) list.forEach((a) => floatLits(a, 'f32')); else if (scalarOf(ty) === 'u32') list.forEach((a) => intLits(a, 'u32'));
      return { type: ty, lits: [] };
    }
    const own = fnsHere.get(name);
    if (own) { list.forEach((a, k) => { const p = own.params[k]; if (p && isFloat(p)) floatLits(a, scalarOf(p)); else if (p) intLits(a, scalarOf(p)); }); return { type: own.ret, lits: [] }; }
    if (name === 'select') { if (list.length >= 2) { const ty = unify(list[0], list[1]); return { type: ty, lits: ty === 'AI' ? [...list[0].lits, ...list[1].lits] : [] }; } return { type: '?', lits: [] }; }
    if (name === 'cross') { list.forEach((a) => floatLits(a)); return { type: 'vec3f', lits: [] }; }
    if (TO_F32.has(name)) { list.forEach((a) => floatLits(a)); return { type: 'f32', lits: [] }; }
    // GLSL lets a number stand beside a vector in these (max(v, 0.0), step(0.5, v), clamp(v, 0.0, 1.0)); WGSL wants a vector
    if (WIDEN.has(name)) {
      const n = Math.max(...list.slice(0, name === 'mix' ? 2 : 3).map((a) => (/^vec[234]f$/.test(a.type) ? width(a.type) : 1)));
      if (n > 1) list.slice(0, name === 'mix' ? 2 : 3).forEach((a) => { if ((a.type === 'f32' || a.type === 'AF' || a.type === 'AI') && a.to > a.from) { floatLits(a); t[a.from].v = `vec${n}f(` + t[a.from].v; t[a.to - 1].v += ')'; a.type = `vec${n}f`; } });
    }
    if (SAME.includes(name)) {
      if (FLOATY.has(name) || list.some((a) => isFloat(a.type)) || list.every((a) => a.type === 'AI') && !['abs', 'min', 'max', 'clamp', 'sign'].includes(name)) {
        let ty = 'f32'; for (const a of list) if (isFloat(a.type) && width(a.type) > width(ty)) ty = a.type;
        for (const a of list) floatLits(a, 'f32');
        return { type: name === 'step' || name === 'smoothstep' ? (list.reduce((w, a) => Math.max(w, width(a.type)), 1) > 1 ? vecOf('f32', list.reduce((w, a) => Math.max(w, width(a.type)), 1)) : 'f32') : ty, lits: [] };
      }
      const known = list.find((a) => a.type !== 'AI');
      if (known) list.forEach((a) => unify(a, known));
      return known ? { type: known.type, lits: [] } : { type: 'AI', lits: list.flatMap((a) => a.lits) };
    }
    if (!BUILTIN.has(name) && !env.fns.has(name) && !env.structs.has(name) && !TYPES.has(name) && name !== 'array') wrong.push({ line: callLine, name, fn: true });
    return { type: '?', lits: [] };
  }
  let callLine = 0;
  function primary() {
    const tok = peek();
    if (tok.k === 'num') { i++; const v = tok.v; return /[.eE]|f$|h$/.test(v) && !/^0[xX]/.test(v) ? { type: 'f32', lits: [] } : /u$/.test(v) ? { type: 'u32', lits: [] } : /i$/.test(v) ? { type: 'i32', lits: [] } : { type: 'AI', lits: [i - 1] }; }
    if (is('(')) { i++; const e = expr(); if (is(')')) i++; return e; }
    if (is('@') && t[i + 1]?.k === 'id') { i += 2; return { type: 'f32', lits: [] }; } // (a named number of a point, Point Code)
    if (tok.k === 'id') {
      i++;
      if (tok.v === 'true' || tok.v === 'false') return { type: 'bool', lits: [] };
      if (is('<') && /^(vec[234]|mat[234]x[234]|array)$/.test(tok.v)) { i--; const [ty, j] = typeAt(i); i = j; const list = args(); return call(ty, list); }
      if (is('(')) { const line = tok.line, list = args(); callLine = line; return call(tok.v, list); }
      const ty = lookup(tok.v);
      if (ty === undefined && tok.v !== 'U' && !TYPES.has(tok.v) && !fnsHere.has(tok.v)) wrong.push({ line: tok.line, name: tok.v });
      return { type: tok.v === 'U' ? 'U' : ty ?? '?', lits: [] };
    }
    i++; return { type: '?', lits: [] };
  }
  function postfix(e) {
    for (;;) {
      if (is('.')) {
        i++; if (is('@')) { i += 2; e = { type: 'f32', lits: [] }; continue; } // (q.@hover: a named number of a point)
        const f = t[i++]?.v || '';
        if (e.type === 'U') e = { type: uniformType(f), lits: [] };
        else if (/^vec/.test(e.type) && /^[xyzwrgba]{1,4}$/.test(f)) e = { type: vecOf(scalarOf(e.type), f.length), lits: [] };
        else if (env.structs.has(e.type)) e = { type: env.structs.get(e.type)[f] ?? '?', lits: [] };
        else e = { type: '?', lits: [] };
      } else if (is('[')) { i++; expr(); if (is(']')) i++; e = { type: /^vec/.test(e.type) ? scalarOf(e.type) : /^mat(\d)x(\d)f$/.test(e.type) ? `vec${e.type[5]}f` : '?', lits: [] }; }
      else if (is('(') && e.type === '?') { args(); }
      else return e;
    }
  }

  // ---------------------------------------------------------------- statements
  const rets = [];
  const skip = () => { let depth = 0; while (peek().k !== 'end') { const v = peek().v; if (v === '{' || v === '(') depth++; if ((v === '}' || v === ')') && depth-- === 0) return; if (v === ';' && depth === 0) { i++; return; } i++; } };
  function declaration(inFor = false) {
    const kw = t[i++].v; void kw; if (t[i]?.v === '<') { while (!is('>')) i++; i++; }
    const nameTok = t[i]; if (nameTok?.k !== 'id') return skip(); i++;
    let ty = null, at = null;
    if (is(':')) { i++; const [x, j] = typeAt(i); ty = x; i = j; }
    else at = i; // (where a type goes)
    let e = null;
    if (is('=')) { i++; e = expr(); }
    if (e) {
      if (ty) { if (isFloat(ty)) floatLits(e, scalarOf(ty)); else intLits(e, scalarOf(ty)); }
      else {
        let found = e.type;
        if (found === 'AI') { if (inFor) found = 'i32'; else { floatLits(e, 'f32'); found = 'f32'; } }
        if (found === 'AF') found = 'f32';
        if (found !== '?' && found !== 'void' && found !== 'U') { t[at].space = ': ' + found + t[at].space.replace(/^ ?/, ' '); ty = found; t[at].space = t[at].space.replace(/ {2,}/, ' '); }
      }
    }
    scopes[scopes.length - 1].set(nameTok.v, ty || '?');
  }
  function assignment() {
    const start = i, lhs = postfix(primary());
    if (peek().k === 'op' && /^([-+*/%&|^]|<<|>>)?=$/.test(peek().v)) { i++; const e = expr(); if (isFloat(lhs.type)) floatLits(e, scalarOf(lhs.type)); else if (lhs.type !== '?') intLits(e, scalarOf(lhs.type)); }
    else if (is('++') || is('--')) i++;
    else if (i === start) i++;
  }
  function block() {
    while (peek().k !== 'end' && !is('}')) statement();
  }
  function statement() {
    const v = peek().v;
    if (peek().k === 'end') return;
    if (v === ';') { i++; return; }
    if (v === '{') { i++; scopes.push(new Map()); block(); scopes.pop(); if (is('}')) i++; return; }
    if (v === 'let' || v === 'var' || v === 'const') { declaration(); if (is(';')) i++; return; }
    if (v === 'return') { i++; if (!is(';')) { const e = expr(); const r = rets[rets.length - 1]; if (r && isFloat(r)) floatLits(e, scalarOf(r)); } if (is(';')) i++; return; }
    if (v === 'if' || v === 'while') { i++; expr(); if (is('{')) statement(); if (is('else')) { i++; statement(); } return; }
    if (v === 'else') { i++; statement(); return; }
    if (v === 'for') {
      i++; if (!is('(')) return skip(); i++; scopes.push(new Map());
      if (is('var') || is('let')) declaration(true); else if (!is(';')) assignment();
      if (is(';')) i++; if (!is(';')) expr(); if (is(';')) i++; if (!is(')')) assignment(); if (is(')')) i++;
      statement(); scopes.pop(); return;
    }
    if (v === 'loop' || v === 'continuing') { i++; statement(); return; }
    if (v === 'break' || v === 'continue' || v === 'discard') { i++; if (is('if')) { i++; expr(); } if (is(';')) i++; return; }
    if (v === 'fn') {
      i++; const name = t[i++]?.v; void name; scopes.push(new Map());
      if (is('(')) { i++; while (!is(')') && peek().k !== 'end') { if (peek().k === 'id' && t[i + 1]?.v === ':') { const n = t[i].v; const [ty, j] = typeAt(i + 2); scopes[scopes.length - 1].set(n, ty); i = j; } else i++; } i++; }
      let ret = 'void'; if (is('->')) { i++; const [ty, j] = typeAt(i); ret = ty; i = j; }
      rets.push(ret); statement(); rets.pop(); scopes.pop(); return;
    }
    const at = i; assignment(); if (is(';')) i++; else if (i === at) i++;
  }
  // The code of a node is a function body that returns what the node gives: around says what (its "-> type" last).
  const ret = /->\s*([\w<>]+)\s*\{?\s*$/.exec(String(around).trim());
  rets.push(ret ? norm(ret[1]) : '?');
  try { while (peek().k !== 'end') { const before = i; statement(); if (i === before) i++; } } catch { /* what it cannot read stays as it is */ }
  const seen = new Set(), said = [];
  for (const w of wrong) if (!seen.has(w.name)) { seen.add(w.name); said.push({ line: w.line, name: w.name, message: w.fn ? `line ${w.line}: "${w.name}" is no function here${near(w.name, [...BUILTIN, ...env.fns.keys(), ...fnsHere.keys()])}` : `line ${w.line}: "${w.name}" is no name here${near(w.name, [...scopes[0].keys(), ...env.names.keys(), ...fnsHere.keys()])}` }); }
  return { text: join(t), wrong: said, renamed };
}
// "did you mean"
function near(name, names) {
  let best = null, bd = 3;
  for (const n of new Set(names)) { const d = dist(name.toLowerCase(), n.toLowerCase()); if (d < bd && n.length > 1) { bd = d; best = n; } }
  return best ? ` (did you mean "${best}"?)` : '';
}
function dist(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, k) => [k]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let k = 1; k <= a.length; k++) for (let j = 1; j <= b.length; j++) m[k][j] = Math.min(m[k - 1][j] + 1, m[k][j - 1] + 1, m[k - 1][j - 1] + (a[k - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}
