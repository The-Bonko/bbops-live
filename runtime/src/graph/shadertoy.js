// bbops live — Shadertoy-style GLSL as the code of a Kernel. fromShadertoy(glsl) gives the lines a Kernel runs (in the
// plain WGSL that codebody.js and plaincode.js fill in) and what it could not carry over, with the line it is on.
//
// What it does: mainImage(out vec4 fragColor, in vec2 fragCoord) becomes the body; the other functions become functions
// of the node; GLSL types become WGSL types (float f32, vec3 vec3f, ivec2 vec2i, mat2 mat2x2f); a declaration
// "float a = 1., b;" becomes "var a: f32 = 1.; var b: f32 = 0.0;"; a const of the top level is put in where it is used;
// #define with or without arguments is put in where it is used; c ? a : b becomes select(b, a, c); mod, atan(y, x),
// inversesqrt, dFdx, texture are put the WGSL way; v.xy = … (more than one letter) is written a letter at a time; a
// parameter a function changes gets a var of its own.
//   fragCoord   the place in CSS pixels, y up from the bottom (as on Shadertoy)
//   iResolution the canvas in CSS pixels (vec3f(U.view, 1.0))
//   iTime, iTimeDelta, iFrame   the seconds, the step, the step number (of the fixed step, never the wall clock)
//   iMouse      xy the pointer, zw where it went down (negative while it is up), in CSS pixels, y up
//   iChannel0…3 the inputs a…d: texture(iChannel0, uv) reads a at uv (0…1, y up)
// What it does not carry over (said, with the line): a struct, an array, out and inout parameters, #if and #ifdef,
// switch, do … while, iDate (the wall clock: a graph runs on a fixed step), texelFetch, iChannelResolution, the other
// passes of a Shadertoy (Buffer A … D: build those as nodes, a Feedback for a buffer that reads itself).

import { lex, join } from './plaincode.js';

const TYPE = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool', vec2: 'vec2f', vec3: 'vec3f', vec4: 'vec4f', ivec2: 'vec2i', ivec3: 'vec3i', ivec4: 'vec4i', uvec2: 'vec2u', uvec3: 'vec3u', uvec4: 'vec4u', bvec2: 'vec2<bool>', bvec3: 'vec3<bool>', bvec4: 'vec4<bool>', mat2: 'mat2x2f', mat3: 'mat3x3f', mat4: 'mat4x4f', mat2x2: 'mat2x2f', mat3x3: 'mat3x3f', mat4x4: 'mat4x4f', void: 'void' };
const ZERO = (t) => (t === 'f32' ? '0.0' : t === 'i32' ? '0' : t === 'u32' ? '0u' : t === 'bool' ? 'false' : /^mat(\d)x\d/.test(t) ? `${t}(${Array.from({ length: +t[3] }, () => `vec${t[3]}f(0.0)`).join(', ')})` : `${t}(0)`);
const RENAMED = { inversesqrt: 'inverseSqrt', dFdx: 'dpdx', dFdy: 'dpdy', fwidth: 'fwidth' };
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=']);
// Names the Kernel keeps for itself: a name of the code that is one of these gets a _ (U the uniforms, A … D the inputs).
const KEPT = new Set(['U', 'A', 'B', 'C', 'D', 'P']);
const NOT = { iDate: 'iDate (the wall clock: a graph runs on a fixed step; use iTime)', texelFetch: 'texelFetch (use texture with a place from 0 to 1)', iChannelResolution: 'iChannelResolution (the inputs are as large as the canvas: iResolution)', iSampleRate: 'iSampleRate (sound is a node of its own)', iChannelTime: 'iChannelTime' };

export function fromShadertoy(glsl) {
  const not = [];
  const say = (line, what) => { if (!not.some((n) => n.line === line && n.what === what)) not.push({ line, what }); };
  let src = String(glsl ?? '').replace(/\r\n?/g, '\n');
  // ---------------------------------------------------------------- the preprocessor
  const defines = {};
  src = src.split('\n').map((line, k) => {
    const m = /^\s*#\s*(\w+)\s*(.*)$/.exec(line);
    if (!m) return line;
    if (m[1] === 'define') {
      const d = /^([A-Za-z_]\w*)(\(([^)]*)\))?\s*(.*)$/.exec(m[2]);
      if (d) defines[d[1]] = { args: d[2] ? d[3].split(',').map((s) => s.trim()).filter(Boolean) : null, body: d[4].replace(/\/\/.*$/, '').trim() };
    } else if (!['version', 'extension', 'pragma'].includes(m[1])) say(k + 1, `#${m[1]}`);
    return ''; // (the line stays, empty, so the lines of what is said stay right)
  }).join('\n');
  let t = lex(src);
  // #define put in, again until nothing changes (a define may use another)
  for (let round = 0; round < 8 && Object.keys(defines).length; round++) {
    let changed = false; const out = [];
    for (let i = 0; i < t.length; i++) {
      const d = t[i].k === 'id' && defines[t[i].v];
      if (!d || t[i - 1]?.v === '.') { out.push(t[i]); continue; }
      if (!d.args) { const body = lex(d.body).slice(0, -1); if (body[0]) body[0].space = t[i].space; body.forEach((b) => { b.line = t[i].line; }); out.push(...body); changed = true; continue; }
      if (t[i + 1]?.v !== '(') { out.push(t[i]); continue; }
      const args = [[]]; let j = i + 2, depth = 1;
      for (; j < t.length && depth; j++) { const v = t[j].v; if (v === '(') depth++; else if (v === ')' && !--depth) break; if (v === ',' && depth === 1) args.push([]); else args.at(-1).push(t[j]); }
      const body = lex(d.body).slice(0, -1), filled = [];
      for (const b of body) { const at = d.args.indexOf(b.v); if (b.k === 'id' && at >= 0) { filled.push({ k: 'op', v: '(', space: b.space, line: t[i].line }, ...(args[at] || []).map((x) => ({ ...x, line: t[i].line })), { k: 'op', v: ')', space: '', line: t[i].line }); } else filled.push({ ...b, line: t[i].line }); }
      if (filled[0]) filled[0].space = t[i].space;
      out.push({ k: 'op', v: '(', space: t[i].space, line: t[i].line }, ...filled, { k: 'op', v: ')', space: '', line: t[i].line });
      i = j; changed = true;
    }
    t = out; if (!changed) break;
  }
  const end = t.at(-1)?.k === 'end' ? t.pop() : { k: 'end', v: '', space: '', line: 0 };
  // WGSL wants braces where GLSL may leave them out: if (…) x; else y; for (…) x; while (…) x;
  {
    const paren = (i) => { let depth = 0; for (let j = i; j < t.length; j++) { if (t[j].v === '(') depth++; else if (t[j].v === ')' && !--depth) return j; } return t.length - 1; };
    const brace = (i) => { let depth = 0; for (let j = i; j < t.length; j++) { if (t[j].v === '{') depth++; else if (t[j].v === '}' && !--depth) return j; } return t.length - 1; };
    const stmtEnd = (i) => {
      const v = t[i]?.v;
      if (v === '{') return brace(i);
      if (v === 'if') { const e = stmtEnd(paren(i + 1) + 1); return t[e + 1]?.v === 'else' ? stmtEnd(e + 2) : e; }
      if (v === 'for' || v === 'while') return stmtEnd(paren(i + 1) + 1);
      let depth = 0; for (let j = i; j < t.length; j++) { const w = t[j].v; if ('([{'.includes(w)) depth++; else if (')]}'.includes(w)) depth--; else if (w === ';' && !depth) return j; } return t.length - 1;
    };
    const wrap = (from) => { const e = stmtEnd(from); t.splice(e + 1, 0, { k: 'op', v: '}', space: ' ', line: t[e].line }); t.splice(from, 0, { k: 'op', v: '{', space: ' ', line: t[from].line }); };
    for (let i = 0; i < t.length; i++) {
      const v = t[i].k === 'id' ? t[i].v : '';
      if ((v === 'if' || v === 'for' || v === 'while') && t[i + 1]?.v === '(') { const j = paren(i + 1); if (t[j + 1] && t[j + 1].v !== '{') wrap(j + 1); }
      else if (v === 'else' && t[i + 1] && t[i + 1].v !== '{' && t[i + 1].v !== 'if') wrap(i + 1);
    }
  }

  // ---------------------------------------------------------------- the top level: functions and constants
  const fns = [], consts = {};
  let main = null;
  const close = (i, open = '{', shut = '}') => { let depth = 0; for (let j = i; j < t.length; j++) { if (t[j].v === open) depth++; else if (t[j].v === shut && !--depth) return j; } return t.length - 1; };
  for (let i = 0; i < t.length;) {
    const v = t[i].v;
    if (v === 'precision' || v === 'uniform') { while (i < t.length && t[i].v !== ';') i++; if (v === 'uniform') say(t[i - 1]?.line, 'a uniform of its own (use a slider: {name 0.5})'); i++; continue; }
    if (v === 'struct') { say(t[i].line, 'a struct'); i = close(i) + 1; while (i < t.length && t[i].v !== ';') i++; i++; continue; }
    const isConst = v === 'const';
    const ti = isConst ? i + 1 : i;
    if (t[ti]?.k === 'id' && (TYPE[t[ti].v] || t[ti].v === 'highp' || t[ti].v === 'mediump' || t[ti].v === 'lowp')) {
      let k = ti; if (/^(highp|mediump|lowp)$/.test(t[k].v)) k++;
      const type = TYPE[t[k].v], name = t[k + 1];
      if (name?.k === 'id' && t[k + 2]?.v === '(') {
        const shut = close(k + 2, '(', ')');
        if (t[shut + 1]?.v === ';') { i = shut + 2; continue; } // (a prototype: WGSL needs none)
        const bodyAt = shut + 1, bodyEnd = close(bodyAt);
        const fn = { name: name.v, type, line: name.line, params: [], open: bodyAt, end: bodyEnd, space: t[i].space };
        // parameters: [in] type name
        let j = k + 3;
        while (j < shut) {
          const q = []; while (j < shut && t[j].v !== ',') q.push(t[j++]); j++;
          const words = q.filter((x) => x.k === 'id' && !/^(in|out|inout|const|highp|mediump|lowp)$/.test(x.v));
          if (q.some((x) => x.v === 'out' || x.v === 'inout')) { if (name.v !== 'mainImage') say(q[0].line, `an out or inout parameter (${name.v})`); }
          if (words.length >= 2) fn.params.push({ type: TYPE[words[0].v] || words[0].v, name: words[1].v, out: q.some((x) => x.v === 'out' || x.v === 'inout') });
          if (q.some((x) => x.v === '[')) say(q[0].line, 'an array');
        }
        (name.v === 'mainImage' ? (main = fn) : fns.push(fn));
        i = bodyEnd + 1; continue;
      }
      // a variable or constant of the top level: put in where it is used
      let j = k + 1;
      while (j < t.length && t[j].v !== ';') {
        const n = t[j]; let e = j + 1; const val = [];
        if (t[e]?.v === '[') { say(n.line, 'an array'); }
        if (t[e]?.v === '=') { e++; let depth = 0; while (e < t.length && !(depth === 0 && (t[e].v === ',' || t[e].v === ';'))) { if ('([{'.includes(t[e].v)) depth++; if (')]}'.includes(t[e].v)) depth--; val.push(t[e++]); } }
        consts[n.v] = { type, val, line: n.line, isConst };
        j = t[e]?.v === ',' ? e + 1 : e;
      }
      i = j + 1; continue;
    }
    i++;
  }
  if (!main) return { code: '', not: [{ line: 1, what: 'no mainImage(out vec4 fragColor, in vec2 fragCoord)' }, ...not] };
  // A global that the code changes cannot be put in.
  for (const [n, c] of Object.entries(consts)) for (let i = 0; i < t.length; i++) if (t[i].v === n && t[i - 1]?.v !== '.' && (ASSIGN.has(t[i + 1]?.v) || t[i + 1]?.v === '++' || t[i + 1]?.v === '--') && !(t[i - 1]?.k === 'id' && TYPE[t[i - 1].v])) { say(t[i].line, `a global that changes (${n}): declare it inside mainImage`); c.changes = true; }

  // ---------------------------------------------------------------- statements
  const [outName, inName] = [main.params.find((p) => p.out)?.name || 'fragColor', main.params.find((p) => !p.out)?.name || 'fragCoord'];
  let tmp = 0;
  // A run of tokens [a, b) as WGSL text.
  function convert(a, b, { inMain = false, fn = null } = {}) {
    const s = t.slice(a, b).map((x) => ({ ...x }));
    const out = [];
    const atStart = (k) => { const p = out.length ? out[out.length - 1].v : ''; return !out.length || p === '{' || p === '}' || p === ';' || p === '(' && /^for$/.test(out[out.length - 2]?.v || ''); };
    for (let i = 0; i < s.length; i++) {
      const x = s[i];
      // a declaration
      let k = i, isConst = false;
      if (x.v === 'const' && atStart()) { isConst = true; k++; }
      if (/^(highp|mediump|lowp)$/.test(s[k]?.v)) k++;
      if (s[k]?.k === 'id' && TYPE[s[k].v] && s[k + 1]?.k === 'id' && atStart() && s[k + 1].v !== '(') {
        const type = TYPE[s[k].v]; let j = k + 1; const parts = [];
        while (j < s.length && s[j].v !== ';' && !(s[j].v === ')' )) {
          const n = s[j]; let e = j + 1; let val = null;
          if (s[e]?.v === '[') { say(n.line, 'an array'); }
          if (s[e]?.v === '=') { e++; val = []; let depth = 0; while (e < s.length && !(depth === 0 && (s[e].v === ',' || s[e].v === ';' || s[e].v === ')'))) { if ('([{'.includes(s[e].v)) depth++; if (')]}'.includes(s[e].v)) depth--; val.push(s[e++]); } }
          parts.push({ n, val });
          j = s[e]?.v === ',' ? e + 1 : e;
        }
        parts.forEach((p, q) => {
          const v = p.val ? exprText(p.val) : ZERO(type);
          out.push({ k: 'id', v: `${q ? ' ' : ''}${isConst && p.val ? 'let' : 'var'} ${safe(p.n.v)}: ${type} = ${v.trim()}`, space: q ? '' : x.space, line: p.n.line });
          if (q < parts.length - 1) out.push({ k: 'op', v: ';', space: '', line: p.n.line });
        });
        i = j - 1; continue;
      }
      // v.xy = …: a letter at a time
      if (x.k === 'id' && s[i + 1]?.v === '.' && /^[xyzwrgbastpq]{2,4}$/.test(s[i + 2]?.v || '') && ASSIGN.has(s[i + 3]?.v) && atStart()) {
        let e = i + 4; const val = []; let depth = 0; while (e < s.length && !(depth === 0 && s[e].v === ';')) { if ('([{'.includes(s[e].v)) depth++; if (')]}'.includes(s[e].v)) depth--; val.push(s[e++]); }
        const letters = s[i + 2].v.replace(/[rs]/g, 'x').replace(/[gt]/g, 'y').replace(/[bp]/g, 'z').replace(/[aq]/g, 'w'), n = letters.length, name = `sw_${tmp++}`;
        const op = s[i + 3].v, rhs = exprText(val).trim(), now = op === '=' ? `vec${n}f(${rhs})` : `${safe(x.v)}.${letters} ${op.slice(0, -1)} (${rhs})`; // (v.xz *= m: the pair times a matrix, then a letter at a time)
        out.push({ k: 'id', v: `{ let ${name}: vec${n}f = ${now};${[...letters].map((l, q) => ` ${safe(x.v)}.${l} = ${name}.${'xyzw'[q]};`).join('')} }`, space: x.space, line: x.line });
        i = e; continue;
      }
      if (x.v === 'return' && inMain) { const e = s.slice(i + 1).findIndex((y) => y.v === ';'); out.push({ ...x, v: `return vec4f((${safe(outName)}).rgb, 1.0)` }); i += e + 1; out.push({ k: 'op', v: ';', space: '', line: x.line }); continue; }
      if (x.v === 'switch') say(x.line, 'switch');
      if (x.v === 'do' && x.k === 'id') say(x.line, 'do … while');
      if (x.v === 'discard') { out.push({ ...x, v: inMain ? 'return vec4f(0.0)' : 'return' }); continue; }
      out.push(x);
    }
    return exprText(out);
  }
  // Inside an expression: names, calls, the ternary. tokens -> text
  function exprText(tokens) {
    let s = tokens.map((x) => ({ ...x }));
    for (let i = 0; i < s.length; i++) {
      const x = s[i]; if (x.k !== 'id' || s[i - 1]?.v === '.') continue;
      const call = s[i + 1]?.v === '(';
      if (TYPE[x.v] && call) { x.v = TYPE[x.v]; continue; }
      if (RENAMED[x.v] && call) { x.v = RENAMED[x.v]; continue; }
      if (NOT[x.v]) { say(x.line, NOT[x.v]); continue; }
      if (call && (x.v === 'atan' || x.v === 'mod' || x.v === 'texture' || x.v === 'textureLod' || x.v === 'texture2D')) {
        const shut = closeIn(s, i + 1), args = splitArgs(s.slice(i + 2, shut));
        let v = null;
        if (x.v === 'atan' && args.length === 2) v = `atan2(${args[0]}, ${args[1]})`;
        else if (x.v === 'mod' && args.length === 2) v = `((${args[0]}) - (${args[1]}) * floor((${args[0]}) / (${args[1]})))`;
        else if (x.v !== 'atan' && x.v !== 'mod') {
          const ch = /^iChannel([0-3])$/.exec(args[0] || '');
          if (!ch) say(x.line, `${x.v} of something else than iChannel0 … 3`);
          else v = `${'ABCD'[+ch[1]]}(vec2f((${args[1]}).x, 1.0 - (${args[1]}).y) * U.grid)`;
        }
        if (v !== null) { s.splice(i, shut - i + 1, { k: 'id', v, space: x.space, line: x.line }); }
        continue;
      }
      if (x.v === inName) { x.v = 'fragCoord_'; continue; }
      if (x.v === 'iTime' || x.v === 'iGlobalTime') { x.v = 'U.time'; continue; }
      if (x.v === 'iTimeDelta') { x.v = 'U.dt'; continue; }
      if (x.v === 'iFrame') { x.v = 'i32(U.frame)'; continue; }
      if (x.v === 'iResolution') { x.v = 'vec3f(U.view, 1.0)'; continue; }
      if (x.v === 'iMouse') { x.v = 'vec4f(U.pointer.x * U.cell, U.view.y - U.pointer.y * U.cell, select(-1.0, 1.0, U.pointerDown > 0.5) * U.pressX * U.cell, select(-1.0, 1.0, U.pointerDown > 0.5) * (U.view.y - U.pressY * U.cell))'; continue; }
      const c = consts[x.v];
      if (c && !c.changes) { x.v = `(${exprText(c.val.length ? c.val : lex(ZERO(c.type)).slice(0, -1)).trim()})`; continue; }
      x.v = safe(x.v);
    }
    // c ? a : b -> select(b, a, c), the innermost first (after the names: what it joins is WGSL already)
    for (let guard = 0; guard < 64; guard++) {
      const q = s.map((x) => x.v).lastIndexOf('?'); if (q < 0) break;
      let depth = 0, l = q - 1;
      for (; l >= 0; l--) { const v = s[l].v; if (')]'.includes(v)) depth++; else if ('(['.includes(v)) { if (!depth) break; depth--; } else if (!depth && (v === ',' || v === '=' || ASSIGN.has(v) || v === ';' || v === '{' || v === 'return' || v === '?' || v === ':')) break; }
      let c = q + 1; depth = 0; for (; c < s.length; c++) { const v = s[c].v; if ('(['.includes(v)) depth++; else if (')]'.includes(v)) depth--; else if (!depth && v === ':') break; }
      let r = c + 1; depth = 0; for (; r < s.length; r++) { const v = s[r].v; if ('(['.includes(v)) depth++; else if (')]'.includes(v)) { if (!depth) break; depth--; } else if (!depth && (v === ',' || v === ';' || v === '}' || v === '{')) break; }
      const text = (a, b) => join(s.slice(a, b)).trim();
      const sel = { k: 'id', v: `select(${text(c + 1, r)}, ${text(q + 1, c)}, ${text(l + 1, q)})`, space: s[l + 1]?.space || ' ', line: s[q].line };
      s = [...s.slice(0, l + 1), sel, ...s.slice(r)];
    }
    return join(s);
  }
  const safe = (n) => (KEPT.has(n) ? n + '_' : n);
  const closeIn = (s, i) => { let depth = 0; for (let j = i; j < s.length; j++) { if (s[j].v === '(') depth++; else if (s[j].v === ')' && !--depth) return j; } return s.length - 1; };
  const splitArgs = (s) => { const parts = [[]]; let depth = 0; for (const x of s) { if ('([{'.includes(x.v)) depth++; if (')]}'.includes(x.v)) depth--; if (x.v === ',' && !depth) parts.push([]); else parts.at(-1).push(x); } return parts.map((p) => exprText(p).trim()); };

  // ---------------------------------------------------------------- the code
  // (each piece stands on the line it stood on, so a line said later is a line of the GLSL)
  let text = '';
  const at = (line) => { const now = (text.match(/\n/g) || []).length + 1; if (line > now) text += '\n'.repeat(line - now); };
  for (const f of fns) {
    const changed = new Set(f.params.filter((p) => { for (let i = f.open; i < f.end; i++) if (t[i].v === p.name && t[i - 1]?.v !== '.' && (ASSIGN.has(t[i + 1]?.v) || t[i + 1]?.v === '++' || t[i + 1]?.v === '--' || t[i + 1]?.v === '.' && ASSIGN.has(t[i + 3]?.v))) return true; return false; }).map((p) => p.name));
    const head = `fn ${safe(f.name)}(${f.params.map((p) => `${changed.has(p.name) ? p.name + '_in' : safe(p.name)}: ${p.type}`).join(', ')})${f.type === 'void' ? '' : ` -> ${f.type}`} {`;
    const copies = [...changed].map((n) => ` var ${safe(n)}: ${f.params.find((p) => p.name === n).type} = ${n}_in;`).join('');
    at(t[f.open].line); text += `${head}${copies}${convert(f.open + 1, f.end, { fn: f })}}`;
  }
  const body = convert(main.open + 1, main.end, { inMain: true });
  at(t[main.open].line); text += `{ let fragCoord_: vec2f = vec2f(px.x, U.view.y - px.y); var ${safe(outName)}: vec4f = vec4f(0.0, 0.0, 0.0, 1.0);${body}\nreturn vec4f((${safe(outName)}).rgb, 1.0);\n}`;
  void end;
  return { code: text, not: not.sort((a, b) => a.line - b.line) };
}
