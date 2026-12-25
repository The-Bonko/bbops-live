// bbops live — remedy: the way out of a mistake, said beside the mistake.
//
//   bridge(from, to, library)                  the nodes that turn a wire of type `from` into type `to`, as a sentence
//   wrongType(graph, wire, from, to, library)  what to do with a wire whose types do not fit: another output of the
//                                              node it comes from, another input of the node it goes to, or a node
//                                              between them
//   outputFix(graph, library)                  how to give a graph without an Output its Output, as changes for --do
//
// An agent learns fastest from a mistake that names its way out (the right port, the node that is missing), so every
// mistake of validate() in edit.js ends with one. Reads the library and the graph and changes neither.

const KINDS = ['points', 'camera', 'light', 'surface', 'cells', 'curves', 'volume', 'audio']; // the rest are pictures and numbers, which turn into each other by themselves
const field = (t) => !KINDS.includes(t);
// The usual node between two kinds: [from, to, types]. 'field' is any picture or number.
const BRIDGES = [
  ['points', 'field', ['renderpoints', 'renderlines']],
  ['points', 'curves', ['pointstocurves']],
  ['points', 'volume', ['pointstovolume']],
  ['points', 'cells', ['pointcells']],
  ['points', 'surface', ['renderpoints']],
  ['curves', 'field', ['rasterize']],
  ['curves', 'points', ['curvestopoints']],
  ['volume', 'field', ['volumerender', 'volumesurface']],
  ['volume', 'surface', ['volumesurface']],
  ['surface', 'field', ['shade']],
  ['cells', 'field', ['rendercells']],
  ['cells', 'points', ['cellpoints']],
  ['audio', 'field', ['band', 'spectrum']],
  ['field', 'points', ['scatter', 'edgepoints']],
  ['field', 'curves', ['trace']],
  ['field', 'volume', ['extrude']],
  ['field', 'surface', ['surface']],
];
const kindOf = (t) => (field(t) ? 'field' : t);
const titled = (library, t) => `${library[t].title} (${t})`;

export function bridge(from, to, library) {
  const row = BRIDGES.find(([a, b]) => a === kindOf(from) && b === kindOf(to));
  const types = (row?.[2] || []).filter((t) => library[t] && !library[t].hidden);
  if (types.length) return `put ${types.map((t) => titled(library, t)).join(' or ')} between them`;
  if (to === 'camera') return 'only a Camera (camera) or a Camera Blend goes in here';
  if (to === 'light') return 'only a Light (lightsrc) goes in here';
  if (from === 'camera' || from === 'light') return `a ${from === 'camera' ? 'Camera' : 'Light'} goes into an input named "${from}", such as the one of Shade or Render Points`;
  return '';
}
// The types an output gives, as the library says them without the graph (an output that gives what comes in has none).
const outType = (d, port) => (typeof d?.outs?.[port]?.type === 'string' ? d.outs[port].type : '');
const fitsKind = (a, b) => (field(a) && field(b)) || a === b;

export function wrongType(nodes, w, from, to, library) {
  const da = library[nodes[w.from[0]]?.type], db = library[nodes[w.to[0]]?.type];
  if (!da || !db) return '';
  // Another output of the same node that gives what is asked.
  const other = Object.keys(da.outs || {}).filter((k) => k !== w.from[1] && fitsKind(outType(da, k), to));
  if (other.length && !field(to)) return `${da.title} gives ${to} in "${other[0]}": wire ${w.from[0]}.${other[0]}>${w.to.join('.')}`;
  // Another input of the node it goes to that takes what comes.
  const into = db.in.filter((i) => i.name !== w.to[1] && (i.type === from || [].concat(i.takes || []).includes(from)));
  if (into.length && !field(from)) return `${db.title} takes ${from} in "${into[0].name}": wire ${w.from.join('.')}>${w.to[0]}.${into[0].name}`;
  return bridge(from, to, library);
}
// The changes that give a graph its Output: the node that nobody reads, wired into it.
export function outputFix(g, library) {
  const nodes = g?.nodes || {}, wires = g?.wires || [], read = new Set(wires.map((w) => w.from[0]));
  const last = Object.entries(nodes).find(([id, n]) => !read.has(id) && field(outType(library[n.type], 'out') || 'color') && library[n.type]?.out?.includes('out'));
  const id = Object.hasOwn(nodes, 'o') ? 'out' : 'o';
  return `add one: --do "add ${id} output; wire ${last ? last[0] : '<the last node>'}.out>${id}.source"`;
}

// ---------------------------------------------------------------- the code of a Kernel, a Point Code, a Volume Code
// What a backend says of a line of code (WGSL on WebGPU, the GLSL made of it on WebGL2), and what to do about it.
const BUILTIN = 'abs acos acosh all any asin asinh atan atan2 atanh ceil clamp cos cosh cross degrees determinant distance dot exp exp2 faceForward floor fma fract length log log2 max min mix modf normalize pow radians reflect refract round saturate select sign sin sinh smoothstep sqrt step tan tanh transpose trunc vec2f vec3f vec4f vec2i vec2u f32 i32 u32 bool mat2x2f mat3x3f'.split(' ');
const near = (w, list) => { // (a slip of the pen: one letter off, or one holds the other)
  const x = w.toLowerCase();
  return list.find((n) => n.toLowerCase() !== x && (n.toLowerCase().startsWith(x.slice(0, -1)) && Math.abs(n.length - x.length) <= 2 || x.startsWith(n.toLowerCase()) && x.length - n.length <= 2)) || '';
};
const GIVEN = 'a, b, c, d (and the names in "names"), A(q) to D(q), p, px, t, k1, k2, the sliders you named with {name 40}, and U.grid, U.cell, U.pointer, U.pointerDown, U.dt';
const RULES = [
  [/redeclaration of '(\w+)'/, (m) => `"${m[1]}" is a name the code is given already (${GIVEN}): call your own one otherwise, such as my_${m[1]}`],
  [/cannot assign to '(?:let )?(\w+)'/, (m) => `a let keeps its value: write var ${m[1]}: f32 = … for a value that changes`],
  [/unresolved call target '(\w+)'|'(\w+)' : no matching overloaded function/, (m) => { const f = m[1] || m[2], n = near(f, BUILTIN); return BUILTIN.includes(f) ? `${f} is there, and the numbers given to it are of another type: write 1.0 for 1, and the same vector size on both sides` : n ? `there is no function ${f}: did you mean ${n}?` : `there is no function ${f} in WGSL: write it as fn ${f}(…) in the code, or use one that is there (${BUILTIN.slice(0, 16).join(', ')} …)`; }],
  [/unresolved (?:value|identifier) '(\w+)'|'(\w+)' : undeclared identifier/, (m) => { const w = m[1] || m[2], n = near(w, BUILTIN); return n && n !== w ? `"${w}" is not known: did you mean ${n}?` : `"${w}" is not known here. The code is given ${GIVEN}; for a number of your own write {${w} 0.5}, which becomes a slider`; }],
  [/no matching overload for 'operator .*(?:i32|u32|abstract-int)|cannot convert from 'const (?:u?int)'|operand of type 'highp u?int'/, () => 'WGSL does not mix whole numbers and fractions: write 1.0 for 1, and f32(i) for a whole number i'],
  [/no matching overload|wrong operand types/, () => 'the two sides are not of one type (a vec4f and a vec2f, say): make them alike, such as a.xy, or vec4f(x) for one number'],
  [/cannot convert value of type '.*' to type 'vec4<f32>'|function return is not matching type/, () => 'the code returns a vec4f: return vec4f(x) for one number, vec4f(v, 0.0, 1.0) for a vec2f'],
  [/array<|WebGL2 asks for a type here[\s\S]*array/, () => 'a WGSL array does not go to WebGL2: write the values as lets, or work them out with a formula'],
  [/WebGL2 asks for a type here/, () => 'give the let or var its type, as in let x: f32 = 1.0'],
  [/expected ';'|syntax error|expected '\)'|expected '\}'/, () => 'a ; is missing at the end of a line, or a bracket is left open'],
  [/missing return|does not return/, () => 'end the code with return vec4f(…)'],
];
// The fix of one message of a backend, or ''.
export function codeRemedy(message) {
  const text = String(message || '');
  for (const [re, say] of RULES) { const m = re.exec(text); if (m) return say(m); }
  return '';
}
// A message of a backend, short (the list of candidate operators of WGSL is left out) and with its fix.
export function withRemedy(message) {
  const text = String(message || '').replace(/\n\n\d+ candidate (?:operators|functions):[\s\S]*?(?=\nin: |$)/, '');
  const fix = codeRemedy(text);
  return fix && !text.includes('\nfix: ') ? `${text}\nfix: ${fix}` : text;
}
